import { put, head } from "@vercel/blob";

// Contraparte del middleware de vite.config.js (dev, fs local), pero
// para el deploy en Vercel: el filesystem ahí no es persistente entre
// peticiones, así que aquí el documento vive en Vercel Blob. El
// contrato con el cliente (src/lib/storage.js) es idéntico: GET/POST
// sobre un único recurso.
const BLOB_PATH = "agent-state.json";

export default async function handler(req, res) {
  if (req.method === "GET") {
    try {
      const info = await head(BLOB_PATH);
      const blobRes = await fetch(info.url);
      const text = await blobRes.text();
      res.setHeader("Content-Type", "application/json");
      res.status(200).send(text);
    } catch (err) {
      if (err?.name === "BlobNotFoundError") {
        res.status(404).json({ error: "not_found" });
      } else {
        res.status(500).json({ error: String(err) });
      }
    }
    return;
  }

  if (req.method === "POST" || req.method === "PUT") {
    try {
      await put(BLOB_PATH, JSON.stringify(req.body, null, 2), {
        access: "public",
        addRandomSuffix: false,
        allowOverwrite: true,
        contentType: "application/json",
      });
      res.status(200).json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: String(err) });
    }
    return;
  }

  res.status(405).end();
}
