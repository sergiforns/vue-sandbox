import { createClient } from "@supabase/supabase-js";

// Contraparte del middleware de vite.config.js (dev, fs local), pero
// para el deploy en Vercel: el filesystem ahí no es persistente entre
// peticiones, así que aquí el documento vive en la tabla `agent_state`
// de Supabase (una sola fila, id='default'). El contrato con el
// cliente (src/lib/storage.js) es idéntico: GET/POST sobre un único
// recurso.
const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const ROW_ID = "default";

export default async function handler(req, res) {
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    res.status(500).json({
      error:
        "Faltan variables de entorno de Supabase (SUPABASE_URL/NEXT_PUBLIC_SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY/SUPABASE_ANON_KEY)",
    });
    return;
  }
  const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

  if (req.method === "GET") {
    const { data, error } = await supabase
      .from("agent_state")
      .select("data")
      .eq("id", ROW_ID)
      .maybeSingle();
    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    if (!data) {
      res.status(404).json({ error: "not_found" });
      return;
    }
    res.status(200).json(data.data);
    return;
  }

  if (req.method === "POST" || req.method === "PUT") {
    const { error } = await supabase
      .from("agent_state")
      .upsert({ id: ROW_ID, data: req.body, updated_at: new Date().toISOString() });
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.status(200).json({ ok: true });
    return;
  }

  res.status(405).end();
}
