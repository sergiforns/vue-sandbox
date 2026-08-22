import { createEmptyDocument, normalizeDocument } from "./schema.js";

export async function loadDocument() {
  try {
    const res = await fetch("/api/state");
    if (res.status === 404) return createEmptyDocument();
    if (!res.ok) throw new Error(`GET /api/state -> ${res.status}`);
    const raw = await res.json();
    return normalizeDocument(raw);
  } catch (err) {
    console.error("No se pudo leer data/agent-state.json:", err);
    return createEmptyDocument();
  }
}

export async function saveDocument(doc) {
  const res = await fetch("/api/state", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(doc),
  });
  if (!res.ok) throw new Error(`POST /api/state -> ${res.status}`);
  return res.json();
}
