import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const MAX_EMAILS = 15;
const MAX_EVENTS = 15;
const CALENDAR_WINDOW_DAYS = 30;

async function getAccessToken(supabase) {
  const { data, error } = await supabase
    .from("google_tokens")
    .select("refresh_token")
    .eq("id", "default")
    .maybeSingle();
  if (error) throw new Error(`Supabase: ${error.message}`);
  if (!data) throw new Error("not_connected");

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID,
      client_secret: process.env.GOOGLE_CLIENT_SECRET,
      refresh_token: data.refresh_token,
      grant_type: "refresh_token",
    }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`Google (refresh de token): ${json.error_description ?? json.error ?? JSON.stringify(json)}`);
  return json.access_token;
}

// Correos con etiqueta "importante" o destacados, los más recientes.
// Solo metadata (asunto/remitente/snippet), nunca el cuerpo del correo.
async function fetchImportantEmails(accessToken) {
  const listRes = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?q=${encodeURIComponent(
      "is:important OR is:starred"
    )}&maxResults=${MAX_EMAILS}`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  const listJson = await listRes.json();
  if (!listRes.ok) throw new Error(`Gmail: ${listJson.error?.message ?? JSON.stringify(listJson)}`);
  const messages = listJson.messages ?? [];

  return Promise.all(
    messages.map(async (m) => {
      const res = await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${m.id}?format=metadata&metadataHeaders=Subject&metadataHeaders=From`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      const json = await res.json();
      const headers = json.payload?.headers ?? [];
      const subject = headers.find((h) => h.name === "Subject")?.value ?? "(sin asunto)";
      const from = headers.find((h) => h.name === "From")?.value ?? "";
      return {
        id: `gmail-${m.id}`,
        subject,
        from,
        snippet: json.snippet ?? "",
        receivedAt: json.internalDate ? new Date(Number(json.internalDate)).toISOString() : null,
        link: `https://mail.google.com/mail/u/0/#all/${m.id}`,
        source: "gmail",
        addedAt: new Date().toISOString(),
      };
    })
  );
}

// Próximos eventos del calendario principal, ventana de 30 días.
async function fetchUpcomingEvents(accessToken) {
  const timeMin = new Date().toISOString();
  const timeMax = new Date(Date.now() + CALENDAR_WINDOW_DAYS * 24 * 60 * 60 * 1000).toISOString();
  const params = new URLSearchParams({
    timeMin,
    timeMax,
    maxResults: String(MAX_EVENTS),
    singleEvents: "true",
    orderBy: "startTime",
  });
  const res = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events?${params.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`Google Calendar: ${json.error?.message ?? JSON.stringify(json)}`);
  const items = json.items ?? [];

  return items.map((ev) => ({
    id: `gcal-${ev.id}`,
    title: ev.summary ?? "(sin título)",
    start: ev.start?.dateTime ?? ev.start?.date ?? null,
    end: ev.end?.dateTime ?? ev.end?.date ?? null,
    location: ev.location ?? "",
    notes: ev.description ?? "",
    calendarName: "Google Calendar",
    addedAt: new Date().toISOString(),
  }));
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).end();
    return;
  }
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    res.status(500).json({ error: "Faltan variables de entorno de Supabase" });
    return;
  }
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
    res.status(500).json({ error: "Faltan GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET" });
    return;
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

  try {
    const accessToken = await getAccessToken(supabase);
    const [importantEmails, calendarEvents] = await Promise.all([
      fetchImportantEmails(accessToken),
      fetchUpcomingEvents(accessToken),
    ]);

    const { data: current, error: readError } = await supabase
      .from("agent_state")
      .select("data")
      .eq("id", "default")
      .maybeSingle();
    if (readError) throw new Error(`Supabase: ${readError.message}`);

    const doc = current?.data ?? {
      schemaVersion: 3,
      holdings: [],
      reminders: [],
      importantDates: [],
      importantEmails: [],
      calendarEvents: [],
    };
    // El sync reemplaza estas dos secciones por completo: son un espejo
    // de Google, no un histórico acumulativo.
    const nextDoc = { ...doc, importantEmails, calendarEvents };

    const { error: writeError } = await supabase
      .from("agent_state")
      .upsert({ id: "default", data: nextDoc, updated_at: new Date().toISOString() });
    if (writeError) throw new Error(`Supabase: ${writeError.message}`);

    res.status(200).json({
      ok: true,
      imported: { importantEmails: importantEmails.length, calendarEvents: calendarEvents.length },
    });
  } catch (err) {
    if (err.message === "not_connected") {
      res.status(409).json({ error: "not_connected" });
      return;
    }
    res.status(500).json({ error: String(err.message ?? err) });
  }
}
