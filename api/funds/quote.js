const QUOTE_URL = "https://query1.finance.yahoo.com/v7/finance/quote";
const HEADERS = { "User-Agent": "Mozilla/5.0 (compatible; AgentePersonalDashboard/1.0)" };

async function fetchYahooQuote(symbol) {
  const url = `${QUOTE_URL}?symbols=${encodeURIComponent(symbol)}`;
  const res = await fetch(url, { headers: HEADERS });
  const data = await res.json();
  return data?.quoteResponse?.result?.[0] ?? null;
}

// Precio en vivo de un fondo/ETF vía la cotización pública (no
// oficial, sin API key) de Yahoo Finance. El ticker de Yahoo ya
// incluye la bolsa como sufijo (ej. "VWCE.DE"), así que no hace falta
// un campo de bolsa aparte. Convierte a EUR si el instrumento cotiza
// en otra divisa, con el par de cambio de Yahoo (ej. "USDEUR=X"). Si
// algo falla — endpoint caído, símbolo no encontrado — responde
// eur:null y la UI cae al precio manual, igual que con CoinGecko.
export default async function handler(req, res) {
  const symbol = typeof req.query.symbol === "string" ? req.query.symbol.trim() : "";
  if (!symbol) {
    res.status(400).json({ error: "Falta el parámetro symbol" });
    return;
  }

  try {
    const quote = await fetchYahooQuote(symbol);
    const price = Number(quote?.regularMarketPrice);
    const percentChange = Number(quote?.regularMarketChangePercent);
    const currency = typeof quote?.currency === "string" ? quote.currency.toUpperCase() : "";

    if (!price || Number.isNaN(price) || !currency) {
      res.status(200).json({ eur: null });
      return;
    }

    if (currency === "EUR") {
      res.status(200).json({ eur: price, eur24hChange: Number.isNaN(percentChange) ? 0 : percentChange });
      return;
    }

    const fxQuote = await fetchYahooQuote(`${currency}EUR=X`);
    const rate = Number(fxQuote?.regularMarketPrice);
    if (!rate || Number.isNaN(rate)) {
      res.status(200).json({ eur: null });
      return;
    }

    res.status(200).json({
      eur: price * rate,
      eur24hChange: Number.isNaN(percentChange) ? 0 : percentChange,
    });
  } catch (err) {
    res.status(200).json({ eur: null, error: String(err) });
  }
}
