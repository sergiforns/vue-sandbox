import React, { useEffect, useState } from "react";
import { Link2, RefreshCw, CheckCircle2 } from "lucide-react";
import Section from "../ui/Section.jsx";

export default function GoogleSyncPanel({ onSynced }) {
  const [connected, setConnected] = useState(null); // null (cargando) | true | false
  const [syncing, setSyncing] = useState(false);
  const [result, setResult] = useState(null); // { imported } | { error }

  useEffect(() => {
    fetch("/api/google/status")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => setConnected(!!d.connected))
      .catch(() => setConnected(false));
  }, []);

  async function handleSync() {
    setSyncing(true);
    setResult(null);
    try {
      const res = await fetch("/api/google/sync", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        if (data.error === "not_connected") {
          setConnected(false);
          setResult({ error: "Se desconectó tu cuenta de Google — vuelve a conectarla." });
        } else {
          setResult({ error: data.error ?? "Error desconocido" });
        }
        return;
      }
      setResult({ imported: data.imported });
      onSynced?.();
    } catch (err) {
      setResult({ error: String(err) });
    } finally {
      setSyncing(false);
    }
  }

  return (
    <Section icon={Link2} title="Sincronizar con Google">
      <p className="mb-3 text-xs text-slate-500">
        Solo lectura (Gmail y Calendar). Cada sincronización reemplaza por completo "Correos
        importantes" y "Agenda" con lo último de tu cuenta — es un espejo puntual, no un
        histórico. Solo funciona en el deploy de Vercel, no en <code>npm run dev</code>.
      </p>

      {connected === false && (
        <a
          href="/api/auth/google/start"
          className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-medium text-slate-950 hover:bg-amber-400"
        >
          <Link2 size={14} /> Conectar con Google
        </a>
      )}

      {connected === true && (
        <button
          type="button"
          onClick={handleSync}
          disabled={syncing}
          className="flex items-center gap-2 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-medium text-slate-950 hover:bg-amber-400 disabled:opacity-50"
        >
          <RefreshCw size={14} className={syncing ? "animate-spin" : ""} />
          {syncing ? "Sincronizando..." : "Sincronizar ahora"}
        </button>
      )}

      {result?.imported && (
        <p className="mt-2 flex items-center gap-1 text-xs text-emerald-400">
          <CheckCircle2 size={14} />
          {result.imported.importantEmails} correos, {result.imported.calendarEvents} eventos actualizados.
        </p>
      )}
      {result?.error && <p className="mt-2 text-xs text-red-400">{result.error}</p>}
    </Section>
  );
}
