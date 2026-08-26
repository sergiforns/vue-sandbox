// Clave de búsqueda en livePrices para un fondo/ETF: símbolo + bolsa
// (MIC), porque un mismo ticker puede cotizar en varias bolsas con
// precios distintos. Compartida entre valuateHolding y lib/funds.js
// para que ambos calculen la misma clave.
export function fundPriceKey(holding) {
  const symbol = (holding.symbol || "").trim().toUpperCase();
  const exchange = (holding.exchange || "").trim().toUpperCase();
  return `${symbol}:${exchange}`;
}

// Deriva el precio por unidad, si viene de la API en vivo o del
// respaldo manual, y calcula valor/ganancia de una posición.
export function valuateHolding(holding, livePrices) {
  const units = Number(holding.units) || 0;
  const costBasis = Number(holding.costBasis) || 0;
  const manualPrice = Number(holding.manualPrice) || 0;

  let pricePerUnit = manualPrice;
  let isManual = true;
  let priceChange24h = null;

  if (holding.type === "crypto") {
    const live = livePrices?.[holding.symbol?.toUpperCase()];
    if (live && typeof live.eur === "number") {
      pricePerUnit = live.eur;
      isManual = false;
      priceChange24h = live.eur24hChange ?? null;
    }
  } else if (holding.type === "fund" && holding.symbol) {
    const live = livePrices?.[fundPriceKey(holding)];
    if (live && typeof live.eur === "number") {
      pricePerUnit = live.eur;
      isManual = false;
      priceChange24h = live.eur24hChange ?? null;
    }
  }

  const value = units * pricePerUnit;
  const gain = value - costBasis;
  const gainPct = costBasis > 0 ? (gain / costBasis) * 100 : null;

  return { pricePerUnit, isManual, priceChange24h, value, gain, gainPct };
}

export function summarizePortfolio(holdings, livePrices) {
  let totalValue = 0;
  let totalCost = 0;
  const rows = holdings.map((h) => {
    const v = valuateHolding(h, livePrices);
    totalValue += v.value;
    totalCost += Number(h.costBasis) || 0;
    return { ...h, ...v };
  });
  const totalGain = totalValue - totalCost;
  const totalGainPct = totalCost > 0 ? (totalGain / totalCost) * 100 : null;
  return { rows, totalValue, totalCost, totalGain, totalGainPct };
}

export function formatCurrency(n) {
  if (typeof n !== "number" || Number.isNaN(n)) return "—";
  return n.toLocaleString("es-ES", { style: "currency", currency: "EUR", maximumFractionDigits: 2 });
}

export function formatPercent(n) {
  if (typeof n !== "number" || Number.isNaN(n)) return "—";
  const sign = n > 0 ? "+" : "";
  return `${sign}${n.toFixed(2)}%`;
}
