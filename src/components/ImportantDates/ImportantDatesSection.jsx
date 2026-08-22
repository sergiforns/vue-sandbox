import React, { useState } from "react";
import { CalendarClock, Plus, Trash2 } from "lucide-react";
import Section from "../ui/Section.jsx";
import Modal from "../ui/Modal.jsx";
import ConfirmDialog from "../ui/ConfirmDialog.jsx";
import { Field, TextInput, Select, TextArea } from "../ui/Field.jsx";
import { generateId } from "../../lib/id.js";
import { nextOccurrence, daysUntil, sortByNextOccurrence, formatDate } from "../../lib/dates.js";

const emptyForm = { label: "", date: "", recurring: "once", notes: "" };

export default function ImportantDatesSection({ importantDates, onAdd, onDelete }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(null); // date | null

  function update(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  function handleSave() {
    if (!form.label.trim() || !form.date) {
      setError("La etiqueta y la fecha son obligatorias");
      return;
    }
    onAdd({
      id: generateId(),
      label: form.label.trim(),
      date: form.date,
      recurring: form.recurring,
      notes: form.notes.trim(),
      createdAt: new Date().toISOString(),
    });
    setForm(emptyForm);
    setError("");
    setOpen(false);
  }

  const sorted = sortByNextOccurrence(importantDates);

  return (
    <Section
      icon={CalendarClock}
      title="Fechas importantes"
      action={
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-medium text-slate-950 hover:bg-amber-400"
        >
          <Plus size={14} /> Añadir
        </button>
      }
    >
      <div className="space-y-1">
        {sorted.length === 0 && <p className="py-4 text-center text-sm text-slate-500">Sin fechas guardadas.</p>}
        {sorted.map((d) => {
          const occ = nextOccurrence(d);
          const days = daysUntil(occ);
          const soon = days >= 0 && days <= 14;
          return (
            <div
              key={d.id}
              className={`flex items-center justify-between gap-3 rounded-lg px-2 py-2 ${soon ? "bg-amber-500/10" : "hover:bg-slate-800/50"}`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-medium text-slate-100">{d.label}</span>
                  {d.recurring === "yearly" && (
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-400">anual</span>
                  )}
                </div>
                <p className="text-xs text-slate-500">
                  {formatDate(occ)} {soon && <span className="text-amber-400">· en {days} días</span>}
                </p>
                {d.notes && <p className="mt-0.5 text-xs text-slate-500">{d.notes}</p>}
              </div>
              <button
                type="button"
                onClick={() => setDeleting(d)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-red-900/40 hover:text-red-400"
                aria-label="Eliminar"
              >
                <Trash2 size={14} />
              </button>
            </div>
          );
        })}
      </div>

      {deleting && (
        <ConfirmDialog
          title="Eliminar fecha importante"
          message={`¿Seguro que quieres eliminar "${deleting.label}"? No se puede deshacer.`}
          confirmLabel="Eliminar"
          danger
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            onDelete(deleting.id);
            setDeleting(null);
          }}
        />
      )}

      {open && (
        <Modal
          title="Nueva fecha importante"
          onClose={() => setOpen(false)}
          footer={
            <>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg px-4 py-2 text-sm text-slate-400 hover:bg-slate-800"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-medium text-slate-950 hover:bg-amber-400"
              >
                Guardar
              </button>
            </>
          }
        >
          <Field label="Etiqueta" error={error && !form.label ? error : ""}>
            <TextInput value={form.label} onChange={(e) => update("label", e.target.value)} placeholder="Cumpleaños de..." />
          </Field>
          <Field label="Fecha" error={error && !form.date ? error : ""}>
            <TextInput type="date" value={form.date} onChange={(e) => update("date", e.target.value)} />
          </Field>
          <Field label="Repetición">
            <Select value={form.recurring} onChange={(e) => update("recurring", e.target.value)}>
              <option value="once">Solo una vez</option>
              <option value="yearly">Cada año</option>
            </Select>
          </Field>
          <Field label="Notas (opcional)">
            <TextArea rows={3} value={form.notes} onChange={(e) => update("notes", e.target.value)} />
          </Field>
        </Modal>
      )}
    </Section>
  );
}
