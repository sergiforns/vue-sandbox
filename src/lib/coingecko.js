const API_BASE = "https://api.coingecko.com/api/v3";

// Mapeo fijo de los símbolos más comunes. Evita una llamada a /search
// para el caso habitual y alimenta el autocompletado sin red.
const KNOWN_COINS = [
  { symbol: "BTC", id: "bitcoin", name: "Bitcoin" },
  { symbol: "ETH", id: "ethereum", name: "Ethereum" },
  { symbol: "SOL", id: "solana", name: "Solana" },
  { symbol: "ADA", id: "cardano", name: "Cardano" },
  { symbol: "XRP", id: "ripple", name: "XRP" },
  { symbol: "DOGE", id: "dogecoin", name: "Dogecoin" },
  { symbol: "DOT", id: "polkadot", name: "Polkadot" },
  { symbol: "LTC", id: "litecoin", name: "Litecoin" },
  { symbol: "BNB", id: "binancecoin", name: "BNB" },
  { symbol: "MATIC", id: "matic-network", name: "Polygon (MATIC)" },
  { symbol: "POL", id: "polygon-ecosystem-token", name: "Polygon (POL)" },
  { symbol: "AVAX", id: "avalanche-2", name: "Avalanche" },
  { symbol: "LINK", id: "chainlink", name: "Chainlink" },
  { symbol: "USDT", id: "tether", name: "Tether" },
  { symbol: "USDC", id: "usd-coin", name: "USD Coin" },
  { symbol: "TRX", id: "tron", name: "Tron" },
  { symbol: "ATOM", id: "cosmos", name: "Cosmos" },
  { symbol: "XLM", id: "stellar", name: "Stellar" },
  { symbol: "ALGO", id: "algorand", name: "Algorand" },
  { symbol: "NEAR", id: "near", name: "NEAR Protocol" },
  { symbol: "ARB", id: "arbitrum", name: "Arbitrum" },
  { symbol: "OP", id: "optimism", name: "Optimism" },
  { symbol: "SHIB", id: "shiba-inu", name: "Shiba Inu" },
  { symbol: "UNI", id: "uniswap", name: "Uniswap" },
  { symbol: "ETC", id: "ethereum-classic", name: "Ethereum Classic" },
  { symbol: "XMR", id: "monero", name: "Monero" },
];

// Caché en memoria de símbolo -> id de CoinGecko, vive mientras dure
// la sesión del navegador (no hace falta persistirla en disco).
const idCache = new Map(KNOWN_COINS.map((c) => [c.symbol, c.id]));

export function getKnownCoins() {
  return KNOWN_COINS;
}

// Autocompletado del símbolo: sugerencias en vivo de CoinGecko /search
// (mismo endpoint que resolveId, así que también alimenta esa caché).
export async function searchCoins(query) {
  const q = query.trim();
  if (q.length < 2) return [];
  const res = await fetch(`${API_BASE}/search?query=${encodeURIComponent(q)}`);
  if (!res.ok) throw new Error(`CoinGecko /search -> ${res.status}`);
  const data = await res.json();
  const coins = (data.coins ?? [])
    .filter((c) => c.symbol)
    .slice(0, 8)
    .map((c) => ({ symbol: c.symbol.toUpperCase(), id: c.id, name: c.name }));
  for (const c of coins) idCache.set(c.symbol, c.id);
  return coins;
}

async function resolveId(symbol) {
  const key = symbol.trim().toUpperCase();
  if (idCache.has(key)) return idCache.get(key);

  const res = await fetch(`${API_BASE}/search?query=${encodeURIComponent(key)}`);
  if (!res.ok) throw new Error(`CoinGecko /search -> ${res.status}`);
  const data = await res.json();
  const match = data.coins?.find((c) => c.symbol?.toUpperCase() === key) ?? data.coins?.[0];
  if (!match) throw new Error(`No se encontró "${symbol}" en CoinGecko`);
  idCache.set(key, match.id);
  return match.id;
}

// Recibe una lista de símbolos (p.ej. ["BTC", "ETH"]) y devuelve un
// mapa símbolo -> { eur, eur24hChange } | null si falló la resolución.
// La UI trabaja siempre en euros (ver formatCurrency en portfolio.js).
export async function fetchCryptoPrices(symbols) {
  const uniqueSymbols = [...new Set(symbols.map((s) => s.trim().toUpperCase()).filter(Boolean))];
  if (uniqueSymbols.length === 0) return {};

  const idToSymbol = {};
  await Promise.all(
    uniqueSymbols.map(async (symbol) => {
      try {
        const id = await resolveId(symbol);
        idToSymbol[id] = symbol;
      } catch (err) {
        console.warn(`CoinGecko: no se pudo resolver ${symbol}`, err);
      }
    })
  );

  const ids = Object.keys(idToSymbol);
  const result = {};
  for (const symbol of uniqueSymbols) result[symbol] = null;
  if (ids.length === 0) return result;

  const url = `${API_BASE}/simple/price?ids=${ids.join(",")}&vs_currencies=eur&include_24hr_change=true`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`CoinGecko /simple/price -> ${res.status}`);
  const data = await res.json();

  for (const [id, symbol] of Object.entries(idToSymbol)) {
    const entry = data[id];
    if (entry) {
      result[symbol] = { eur: entry.eur, eur24hChange: entry.eur_24h_change ?? 0 };
    }
  }
  return result;
}
