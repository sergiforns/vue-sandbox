import React from "react";
import { Mail, ExternalLink } from "lucide-react";
import Section from "../ui/Section.jsx";
import { formatDateTime } from "../../lib/dates.js";

export default function EmailsSection({ importantEmails }) {
  const sorted = [...importantEmails].sort(
    (a, b) => new Date(b.receivedAt ?? 0) - new Date(a.receivedAt ?? 0)
  );

  return (
    <Section icon={Mail} title="Correos importantes">
      <p className="mb-3 text-xs text-slate-500">
        Lista de solo lectura. Añade o actualiza entradas desde el panel de Importar/Exportar.
      </p>
      <div className="space-y-1">
        {sorted.length === 0 && <p className="py-4 text-center text-sm text-slate-500">Sin correos guardados.</p>}
        {sorted.map((m) => (
          <div key={m.id} className="rounded-lg px-2 py-2 hover:bg-slate-800/50">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-sm font-medium text-slate-100">{m.subject}</span>
              {m.link && (
                <a
                  href={m.link}
                  target="_blank"
                  rel="noreferrer"
                  className="shrink-0 text-slate-400 hover:text-amber-400"
                  aria-label="Abrir correo"
                >
                  <ExternalLink size={14} />
                </a>
              )}
            </div>
            <p className="text-xs text-slate-500">
              {m.from} · {formatDateTime(m.receivedAt)}
            </p>
            {m.snippet && <p className="mt-0.5 text-xs text-slate-400">{m.snippet}</p>}
          </div>
        ))}
      </div>
    </Section>
  );
}
