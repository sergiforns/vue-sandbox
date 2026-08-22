// Documento único versionado. Si cambias esta forma (campo nuevo,
// renombrado o eliminado) hay que tocar a la vez: SCHEMA_VERSION,
// createEmptyDocument(), las funciones de storage.js que la consumen,
// y la UI que renderiza esa sección. Nunca uno sin los otros.
export const SCHEMA_VERSION = 2;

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
  return base;
}

export const HOLDING_TYPES = ["fund", "crypto"];
export const RECURRING_TYPES = ["once", "yearly"];
