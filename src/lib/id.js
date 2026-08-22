// crypto.randomUUID() no está disponible en todos los entornos
// (contextos no seguros, navegadores antiguos). Fallback propio.
export function generateId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    try {
      return crypto.randomUUID();
    } catch {
      // sigue al fallback
    }
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
