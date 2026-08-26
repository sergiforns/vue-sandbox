const API_BASE = "https://api.twelvedata.com";

// Proxy servidor de Twelve Data para buscar fondos/ETFs por nombre o
// ticker. La API key nunca se expone al cliente (igual que las de
// Supabase/Google). Sin TWELVE_DATA_API_KEY configurada, responde una
// lista vacía en vez de error, para no romper el formulario.
export default async function handler(req, res) {
  const apiKey = process.env.TWELVE_DATA_API_KEY;
  if (!apiKey) {
    res.status(200).json({ results: [], configured: false });
    return;
  }

  const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
  if (q.length < 2) {
    res.status(200).json({ results: [], configured: true });
    return;
  }

  try {
    const url = `${API_BASE}/symbol_search?symbol=${encodeURIComponent(q)}&apikey=${apiKey}`;
    const twelveRes = await fetch(url);
    const data = await twelveRes.json();

    const raw = Array.isArray(data.data) ? data.data : [];
    const results = raw
      .filter((d) => !d.instrument_type || /fund|etf|index/i.test(d.instrument_type))
      .slice(0, 8)
      .map((d) => ({
        symbol: d.symbol,
        name: d.instrument_name,
        exchange: d.mic_code || d.exchange || "",
        country: d.country || "",
        currency: d.currency || "",
      }))
      .filter((d) => d.symbol && d.name);

    res.status(200).json({ results, configured: true });
  } catch (err) {
    res.status(200).json({ results: [], configured: true, error: String(err) });
  }
}
