const API_BASE = "https://api.twelvedata.com";

// Precio en vivo de un fondo/ETF vía Twelve Data, convertido a EUR si
// cotiza en otra divisa (un UCITS ETF puede cotizar en USD o GBX según
// la bolsa). Si algo falla — sin API key, símbolo no encontrado, fallo
// de red — responde eur:null y la UI cae al precio manual, igual que
// con CoinGecko para cripto.
export default async function handler(req, res) {
  const apiKey = process.env.TWELVE_DATA_API_KEY;
  if (!apiKey) {
    res.status(200).json({ eur: null });
    return;
  }

  const symbol = typeof req.query.symbol === "string" ? req.query.symbol.trim() : "";
  const exchange = typeof req.query.exchange === "string" ? req.query.exchange.trim() : "";
  if (!symbol) {
    res.status(400).json({ error: "Falta el parámetro symbol" });
    return;
  }

  try {
    const quoteParams = new URLSearchParams({ symbol, apikey: apiKey });
    if (exchange) quoteParams.set("exchange", exchange);
    const quoteRes = await fetch(`${API_BASE}/quote?${quoteParams.toString()}`);
    const quote = await quoteRes.json();

    const price = Number(quote?.close);
    const percentChange = Number(quote?.percent_change);
    const currency = typeof quote?.currency === "string" ? quote.currency.toUpperCase() : "";

    if (!price || Number.isNaN(price) || !currency) {
      res.status(200).json({ eur: null });
      return;
    }

    if (currency === "EUR") {
      res.status(200).json({ eur: price, eur24hChange: Number.isNaN(percentChange) ? 0 : percentChange });
      return;
    }

    const fxRes = await fetch(`${API_BASE}/exchange_rate?symbol=${currency}/EUR&apikey=${apiKey}`);
    const fx = await fxRes.json();
    const rate = Number(fx?.rate);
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
