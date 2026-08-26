import { fundPriceKey } from "./portfolio.js";

// Autocompletado y precios en vivo de fondos/ETFs vía Twelve Data, a
// través de los proxies serverless en api/funds/* (la API key nunca
// llega al cliente). Solo funciona en el deploy de Vercel con
// TWELVE_DATA_API_KEY configurada; sin eso, o en local, degrada a
// listas/precios vacíos y el formulario sigue funcionando en manual.
export async function searchFunds(query) {
  const q = query.trim();
  if (q.length < 2) return [];
  try {
    const res = await fetch(`/api/funds/search?q=${encodeURIComponent(q)}`);
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data.results) ? data.results : [];
  } catch (err) {
    console.warn("Twelve Data: búsqueda de fondos falló:", err);
    return [];
  }
}

// Recibe holdings de tipo "fund" con symbol y devuelve un mapa
// "SYMBOL:EXCHANGE" -> { eur, eur24hChange } | null si falló.
export async function fetchFundPrices(holdings) {
  const items = holdings.filter((h) => h.type === "fund" && h.symbol);
  const unique = [...new Map(items.map((h) => [fundPriceKey(h), h])).values()];
  if (unique.length === 0) return {};

  const entries = await Promise.all(
    unique.map(async (h) => {
      const key = fundPriceKey(h);
      try {
        const params = new URLSearchParams({ symbol: h.symbol });
        if (h.exchange) params.set("exchange", h.exchange);
        const res = await fetch(`/api/funds/quote?${params.toString()}`);
        if (!res.ok) return [key, null];
        const data = await res.json();
        if (typeof data.eur !== "number") return [key, null];
        return [key, { eur: data.eur, eur24hChange: data.eur24hChange ?? 0 }];
      } catch (err) {
        console.warn(`Twelve Data: no se pudo obtener el precio de ${key}:`, err);
        return [key, null];
      }
    })
  );
  return Object.fromEntries(entries);
}
