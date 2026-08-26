const SEARCH_URL = "https://query1.finance.yahoo.com/v1/finance/search";
const HEADERS = { "User-Agent": "Mozilla/5.0 (compatible; AgentePersonalDashboard/1.0)" };

// Proxy servidor del buscador público (no oficial, sin API key) de
// Yahoo Finance. Se llama desde el servidor porque el endpoint no
// permite CORS desde el navegador y a veces exige una cabecera
// User-Agent de navegador. Si Yahoo cambia o bloquea el endpoint,
// responde lista vacía y el formulario sigue funcionando en manual.
export default async function handler(req, res) {
  const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
  if (q.length < 2) {
    res.status(200).json({ results: [] });
    return;
  }

  try {
    const url = `${SEARCH_URL}?q=${encodeURIComponent(q)}&quotesCount=8&newsCount=0`;
    const yahooRes = await fetch(url, { headers: HEADERS });
    const data = await yahooRes.json();

    const raw = Array.isArray(data?.quotes) ? data.quotes : [];
    const results = raw
      .filter((item) => ["ETF", "MUTUALFUND", "INDEX"].includes(item.quoteType))
      .slice(0, 8)
      .map((item) => ({
        symbol: item.symbol,
        name: item.longname || item.shortname || item.symbol,
        exchange: item.exchDisp || item.exchange || "",
      }))
      .filter((r) => r.symbol && r.name);

    res.status(200).json({ results });
  } catch (err) {
    res.status(200).json({ results: [], error: String(err) });
  }
}
