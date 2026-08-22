const DAY_MS = 24 * 60 * 60 * 1000;

export function startOfDay(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function daysUntil(dateStr) {
  const target = startOfDay(dateStr);
  const today = startOfDay(new Date());
  return Math.round((target.getTime() - today.getTime()) / DAY_MS);
}

// Para fechas recurrentes anuales, proyecta la próxima ocurrencia
// (este año si aún no ha pasado, si no el que viene). Para "once"
// devuelve la fecha tal cual.
export function nextOccurrence(item) {
  if (item.recurring !== "yearly") return item.date;
  const original = new Date(item.date);
  const today = startOfDay(new Date());
  const candidate = new Date(original);
  candidate.setFullYear(today.getFullYear());
  if (startOfDay(candidate).getTime() < today.getTime()) {
    candidate.setFullYear(today.getFullYear() + 1);
  }
  return candidate.toISOString().slice(0, 10);
}

export function sortByNextOccurrence(items) {
  return [...items].sort((a, b) => {
    const da = daysUntil(nextOccurrence(a));
    const db = daysUntil(nextOccurrence(b));
    return da - db;
  });
}

export function formatDate(dateStr) {
  if (!dateStr) return "";
  try {
    return new Date(dateStr).toLocaleDateString("es-ES", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return dateStr;
  }
}

export function formatDateTime(dateStr) {
  if (!dateStr) return "";
  try {
    return new Date(dateStr).toLocaleString("es-ES", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return dateStr;
  }
}
