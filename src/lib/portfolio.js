// Clave de búsqueda en livePrices para un fondo/ETF. Prefijo "FUND:"
// para no colisionar con el mismo símbolo si existiera también como
// cripto. El ticker de Yahoo ya incluye la bolsa como sufijo (ej.
// "VWCE.DE"), así que no hace falta nada más. Compartida entre
// valuateHolding y lib/funds.js para que ambos calculen la misma clave.
export function fundPriceKey(holding) {
  return `FUND:${(holding.symbol || "").trim().toUpperCase()}`;
}

// Suma las unidades y el coste invertido de todos los lotes de compra
// de una posición. "costBasis" vacío en un lote cuenta como 0 (lotes
// migrados sin coste original registrado).
function sumLots(holding) {
  const lots = Array.isArray(holding.lots) ? holding.lots : [];
  let totalUnits = 0;
  let totalCostBasis = 0;
  for (const lot of lots) {
    totalUnits += Number(lot.units) || 0;
    totalCostBasis += Number(lot.costBasis) || 0;
  }
  return { totalUnits, totalCostBasis };
}

// Deriva el precio, si viene de la API en vivo o del respaldo manual,
// y calcula valor/ganancia de una posición. "priceMode" decide cómo se
// interpreta ese precio:
// - "perUnit" (cripto): precio por unidad; el valor es unidades * precio.
// - "totalValue" (fondos, sin API fiable de participaciones reales):
//   el precio YA es el valor total de la posición, no se multiplica
//   por unidades — es la convención "units=1, precio=valor total" del
//   README, formalizada como campo explícito.
export function valuateHolding(holding, livePrices) {
  const { totalUnits, totalCostBasis } = sumLots(holding);
  const manualPrice = Number(holding.manualPrice) || 0;
  const priceMode = holding.priceMode === "totalValue" ? "totalValue" : "perUnit";

  let livePricePerUnit = null;
  let priceChange24h = null;

  if (holding.type === "crypto") {
    const live = livePrices?.[holding.symbol?.toUpperCase()];
    if (live && typeof live.eur === "number") {
      livePricePerUnit = live.eur;
      priceChange24h = live.eur24hChange ?? null;
    }
  } else if (holding.type === "fund" && holding.symbol) {
    const live = livePrices?.[fundPriceKey(holding)];
    if (live && typeof live.eur === "number") {
      livePricePerUnit = live.eur;
      priceChange24h = live.eur24hChange ?? null;
    }
  }

  let value;
  let pricePerUnit;
  let isManual;
  if (priceMode === "totalValue") {
    isManual = livePricePerUnit == null;
    value = isManual ? manualPrice : livePricePerUnit;
    pricePerUnit = totalUnits > 0 ? value / totalUnits : value;
  } else {
    isManual = livePricePerUnit == null;
    pricePerUnit = isManual ? manualPrice : livePricePerUnit;
    value = totalUnits * pricePerUnit;
  }
  if (isManual) priceChange24h = null;

  const gain = value - totalCostBasis;
  const gainPct = totalCostBasis > 0 ? (gain / totalCostBasis) * 100 : null;

  return { units: totalUnits, costBasis: totalCostBasis, pricePerUnit, isManual, priceChange24h, value, gain, gainPct };
}

export function summarizePortfolio(holdings, livePrices) {
  let totalValue = 0;
  let totalCost = 0;
  const rows = holdings.map((h) => {
    const v = valuateHolding(h, livePrices);
    totalValue += v.value;
    totalCost += v.costBasis;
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
