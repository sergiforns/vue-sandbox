import { fundPriceKey } from "./portfolio.js";

// Autocompletado y precios en vivo de fondos/ETFs vía la cotización
// pública (no oficial, sin API key ni cuenta) de Yahoo Finance, a
// través de los proxies serverless en api/funds/* (evita el bloqueo
// de CORS del navegador y permite mandar cabeceras de user-agent). Es
// un endpoint no documentado que puede cambiar o fallar sin aviso: si
// eso pasa, degrada a listas/precios vacíos y el formulario sigue
// funcionando en manual. Solo funciona en el deploy de Vercel — en
// local (`npm run dev`) no hay backend que haga de proxy.
export async function searchFunds(query) {
  const q = query.trim();
  if (q.length < 2) return [];
  try {
    const res = await fetch(`/api/funds/search?q=${encodeURIComponent(q)}`);
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data.results) ? data.results : [];
  } catch (err) {
    console.warn("Yahoo Finance: búsqueda de fondos falló:", err);
    return [];
  }
}

// Recibe holdings de tipo "fund" con symbol y devuelve un mapa
// "FUND:SYMBOL" -> { eur, eur24hChange } | null si falló.
export async function fetchFundPrices(holdings) {
  const items = holdings.filter((h) => h.type === "fund" && h.symbol);
  const unique = [...new Map(items.map((h) => [fundPriceKey(h), h])).values()];
  if (unique.length === 0) return {};

  const entries = await Promise.all(
    unique.map(async (h) => {
      const key = fundPriceKey(h);
      try {
        const res = await fetch(`/api/funds/quote?symbol=${encodeURIComponent(h.symbol)}`);
        if (!res.ok) return [key, null];
        const data = await res.json();
        if (typeof data.eur !== "number") return [key, null];
        return [key, { eur: data.eur, eur24hChange: data.eur24hChange ?? 0 }];
      } catch (err) {
        console.warn(`Yahoo Finance: no se pudo obtener el precio de ${key}:`, err);
        return [key, null];
      }
    })
  );
  return Object.fromEntries(entries);
}
