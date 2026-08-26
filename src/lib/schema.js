import { generateId } from "./id.js";

// Documento único versionado. Si cambias esta forma (campo nuevo,
// renombrado o eliminado) hay que tocar a la vez: SCHEMA_VERSION,
// createEmptyDocument(), las funciones de storage.js que la consumen,
// y la UI que renderiza esa sección. Nunca uno sin los otros.
export const SCHEMA_VERSION = 6;

export const SECTIONS = [
  "holdings",
  "reminders",
  "importantDates",
  "importantEmails",
  "calendarEvents",
];

export function createEmptyDocument() {
  return {
    schemaVersion: SCHEMA_VERSION,
    holdings: [],
    reminders: [],
    importantDates: [],
    importantEmails: [],
    calendarEvents: [],
  };
}

// Normaliza un documento leído de disco/import: rellena secciones que
// falten y descarta campos de nivel superior desconocidos.
export function normalizeDocument(raw) {
  const base = createEmptyDocument();
  if (!raw || typeof raw !== "object") return base;
  for (const section of SECTIONS) {
    if (Array.isArray(raw[section])) base[section] = raw[section];
  }
  base.holdings = base.holdings.map(normalizeHolding);
  return base;
}

// Compatibilidad con el formato plano anterior (units/costBasis a nivel
// de holding, sin lotes): si un holding no trae "lots", envuelve sus
// campos antiguos en un único lote. Los holdings ya migrados a
// lots/priceMode pasan sin tocar.
function normalizeHolding(h) {
  if (!h || typeof h !== "object") return h;
  if (Array.isArray(h.lots) && h.lots.length > 0) return h;
  const { units, costBasis, since, ...rest } = h;
  return {
    ...rest,
    priceMode: h.priceMode ?? (h.type === "fund" ? "totalValue" : "perUnit"),
    lots: [{ id: generateId(), date: since ?? "", note: "", units: units ?? "", costBasis: costBasis ?? "" }],
  };
}

export const HOLDING_TYPES = ["fund", "crypto"];
export const RECURRING_TYPES = ["once", "yearly"];
