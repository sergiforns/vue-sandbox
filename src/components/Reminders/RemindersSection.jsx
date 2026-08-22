import React, { useState } from "react";
import { Bell, Plus, Trash2, Check } from "lucide-react";
import Section from "../ui/Section.jsx";
import ConfirmDialog from "../ui/ConfirmDialog.jsx";
import { TextInput } from "../ui/Field.jsx";
import { generateId } from "../../lib/id.js";
import { formatDate } from "../../lib/dates.js";

export default function RemindersSection({ reminders, onAdd, onUpdate, onDelete }) {
  const [content, setContent] = useState("");
  const [dueAt, setDueAt] = useState("");
  const [deleting, setDeleting] = useState(null); // reminder | null

  function handleAdd() {
    if (!content.trim()) return;
    onAdd({
      id: generateId(),
      content: content.trim(),
      dueAt: dueAt || null,
      done: false,
      createdAt: new Date().toISOString(),
    });
    setContent("");
    setDueAt("");
  }

  const pending = reminders.filter((r) => !r.done);
  const done = reminders.filter((r) => r.done);

  return (
    <Section icon={Bell} title="Recordatorios">
      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <TextInput
          value={content}
          onChange={(e) => setContent(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleAdd()}
          placeholder="Nuevo recordatorio..."
          className="flex-1"
        />
        <TextInput
          type="date"
          value={dueAt}
          onChange={(e) => setDueAt(e.target.value)}
          className="sm:w-40"
        />
        <button
          type="button"
          onClick={handleAdd}
          className="flex items-center justify-center gap-1 rounded-lg bg-amber-500 px-3 py-2 text-xs font-medium text-slate-950 hover:bg-amber-400"
        >
          <Plus size={14} /> Añadir
        </button>
      </div>

      <div className="space-y-1">
        {reminders.length === 0 && <p className="py-4 text-center text-sm text-slate-500">Sin recordatorios.</p>}
        {[...pending, ...done].map((r) => (
          <div key={r.id} className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-slate-800/50">
            <button
              type="button"
              onClick={() => onUpdate({ ...r, done: !r.done })}
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                r.done ? "border-amber-500 bg-amber-500 text-slate-950" : "border-slate-600 text-transparent"
              }`}
              aria-label="Marcar como hecho"
            >
              <Check size={12} />
            </button>
            <div className="min-w-0 flex-1">
              <p className={`truncate text-sm ${r.done ? "text-slate-500 line-through" : "text-slate-100"}`}>
                {r.content}
              </p>
              {r.dueAt && <p className="text-xs text-slate-500">{formatDate(r.dueAt)}</p>}
            </div>
            <button
              type="button"
              onClick={() => setDeleting(r)}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-red-900/40 hover:text-red-400"
              aria-label="Eliminar"
            >
              <Trash2 size={14} />
            </button>
          </div>
        ))}
      </div>

      {deleting && (
        <ConfirmDialog
          title="Eliminar recordatorio"
          message={`¿Seguro que quieres eliminar "${deleting.content}"? No se puede deshacer.`}
          confirmLabel="Eliminar"
          danger
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            onDelete(deleting.id);
            setDeleting(null);
          }}
        />
      )}
    </Section>
  );
}
