import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

// Vuelta del login de Google: intercambia el código por tokens y guarda
// el refresh_token en Supabase (tabla google_tokens, fila única).
export default async function handler(req, res) {
  const { code, error } = req.query;
  if (error) {
    res.status(400).send(`Google devolvió un error: ${error}`);
    return;
  }
  if (!code) {
    res.status(400).send("Falta el parámetro code");
    return;
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI || `https://${req.headers.host}/api/auth/google/callback`;

  if (!clientId || !clientSecret) {
    res.status(500).send("Faltan GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET");
    return;
  }

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });
  const tokenData = await tokenRes.json();

  if (!tokenRes.ok || !tokenData.refresh_token) {
    res
      .status(400)
      .send(
        `No se pudo conectar con Google: ${tokenData.error_description ?? tokenData.error ?? JSON.stringify(tokenData)}. ` +
          `Si el error menciona "refresh_token", revoca el acceso previo en https://myaccount.google.com/permissions y vuelve a intentarlo.`
      );
    return;
  }

  if (!SUPABASE_URL || !SUPABASE_KEY) {
    res.status(500).send("Faltan variables de entorno de Supabase");
    return;
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
  const { error: dbError } = await supabase
    .from("google_tokens")
    .upsert({ id: "default", refresh_token: tokenData.refresh_token, updated_at: new Date().toISOString() });

  if (dbError) {
    res.status(500).send(`No se pudo guardar el token: ${dbError.message}`);
    return;
  }

  res.writeHead(302, { Location: "/?google=connected" });
  res.end();
}
