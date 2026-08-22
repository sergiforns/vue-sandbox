const API_BASE = "https://api.coingecko.com/api/v3";

// Mapeo fijo de los símbolos más comunes. Evita una llamada a /search
// para el caso habitual.
const KNOWN_IDS = {
  BTC: "bitcoin",
  ETH: "ethereum",
  SOL: "solana",
  ADA: "cardano",
  XRP: "ripple",
  DOGE: "dogecoin",
  DOT: "polkadot",
  LTC: "litecoin",
  BNB: "binancecoin",
  MATIC: "matic-network",
  POL: "polygon-ecosystem-token",
  AVAX: "avalanche-2",
  LINK: "chainlink",
  USDT: "tether",
  USDC: "usd-coin",
  TRX: "tron",
  ATOM: "cosmos",
  XLM: "stellar",
  ALGO: "algorand",
  NEAR: "near",
  ARB: "arbitrum",
  OP: "optimism",
  SHIB: "shiba-inu",
  UNI: "uniswap",
  ETC: "ethereum-classic",
  XMR: "monero",
};

// Caché en memoria de símbolo -> id de CoinGecko, vive mientras dure
// la sesión del navegador (no hace falta persistirla en disco).
const idCache = new Map(Object.entries(KNOWN_IDS));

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
// mapa símbolo -> { usd, usd_24h_change } | null si falló la resolución.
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

  const url = `${API_BASE}/simple/price?ids=${ids.join(",")}&vs_currencies=usd&include_24hr_change=true`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`CoinGecko /simple/price -> ${res.status}`);
  const data = await res.json();

  for (const [id, symbol] of Object.entries(idToSymbol)) {
    const entry = data[id];
    if (entry) {
      result[symbol] = { usd: entry.usd, usd24hChange: entry.usd_24h_change ?? 0 };
    }
  }
  return result;
}
