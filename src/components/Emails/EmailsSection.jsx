import React, { useState } from "react";
import { Mail, ExternalLink, X, Clock } from "lucide-react";
import Section from "../ui/Section.jsx";
import Modal from "../ui/Modal.jsx";
import ConfirmDialog from "../ui/ConfirmDialog.jsx";
import { TextInput } from "../ui/Field.jsx";
import { formatDateTime } from "../../lib/dates.js";

export default function EmailsSection({ importantEmails, onDismiss, onSnooze }) {
  const [dismissing, setDismissing] = useState(null); // email | null
  const [snoozing, setSnoozing] = useState(null); // email | null
  const [snoozeDate, setSnoozeDate] = useState("");

  const sorted = [...importantEmails].sort(
    (a, b) => new Date(b.receivedAt ?? 0) - new Date(a.receivedAt ?? 0)
  );

  function openSnooze(email) {
    setSnoozing(email);
    setSnoozeDate("");
  }

  function confirmSnooze() {
    onSnooze(snoozing, snoozeDate || null);
    setSnoozing(null);
  }

  return (
    <Section icon={Mail} title="Correos importantes">
      <p className="mb-3 text-xs text-slate-500">
        Lista de solo lectura sobre el contenido. Añade o actualiza entradas desde el panel de
        Importar/Exportar; puedes descartarlas o pasarlas a un recordatorio.
      </p>
      <div className="space-y-1">
        {sorted.length === 0 && <p className="py-4 text-center text-sm text-slate-500">Sin correos guardados.</p>}
        {sorted.map((m) => (
          <div key={m.id} className="rounded-lg px-2 py-2 hover:bg-slate-800/50">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-sm font-medium text-slate-100">{m.subject}</span>
              <div className="flex shrink-0 items-center gap-1">
                {m.link && (
                  <a
                    href={m.link}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-amber-400"
                    aria-label="Abrir correo"
                  >
                    <ExternalLink size={14} />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => openSnooze(m)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-amber-400"
                  aria-label="Recordar más adelante"
                  title="Recordar más adelante"
                >
                  <Clock size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => setDismissing(m)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-red-900/40 hover:text-red-400"
                  aria-label="Descartar de la lista"
                  title="Descartar de la lista"
                >
                  <X size={14} />
                </button>
              </div>
            </div>
            <p className="text-xs text-slate-500">
              {m.from} · {formatDateTime(m.receivedAt)}
            </p>
            {m.snippet && <p className="mt-0.5 text-xs text-slate-400">{m.snippet}</p>}
          </div>
        ))}
      </div>

      {dismissing && (
        <ConfirmDialog
          title="Descartar correo"
          message={`¿Descartar "${dismissing.subject}" de la lista? No se puede deshacer.`}
          confirmLabel="Descartar"
          danger
          onCancel={() => setDismissing(null)}
          onConfirm={() => {
            onDismiss(dismissing.id);
            setDismissing(null);
          }}
        />
      )}

      {snoozing && (
        <Modal
          title="Recordar más adelante"
          onClose={() => setSnoozing(null)}
          footer={
            <>
              <button
                type="button"
                onClick={() => setSnoozing(null)}
                className="rounded-lg px-4 py-2 text-sm text-slate-400 hover:bg-slate-800"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmSnooze}
                className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-medium text-slate-950 hover:bg-amber-400"
              >
                Crear recordatorio
              </button>
            </>
          }
        >
          <p className="mb-3 text-sm text-slate-300">
            Se creará un recordatorio para "{snoozing.subject}" y el correo se quitará de esta
            lista.
          </p>
          <label className="mb-1 block text-xs font-medium text-slate-400">Fecha (opcional)</label>
          <TextInput type="date" value={snoozeDate} onChange={(e) => setSnoozeDate(e.target.value)} />
        </Modal>
      )}
    </Section>
  );
}
