import React from "react";
import { CalendarDays, MapPin } from "lucide-react";
import Section from "../ui/Section.jsx";
import { formatDateTime } from "../../lib/dates.js";

export default function CalendarSection({ calendarEvents }) {
  const sorted = [...calendarEvents].sort((a, b) => new Date(a.start ?? 0) - new Date(b.start ?? 0));

  return (
    <Section icon={CalendarDays} title="Agenda">
      <p className="mb-3 text-xs text-slate-500">
        Instantánea de solo lectura, sin espejo en vivo con Google Calendar. Actualízala desde Importar/Exportar.
      </p>
      <div className="space-y-1">
        {sorted.length === 0 && <p className="py-4 text-center text-sm text-slate-500">Sin eventos guardados.</p>}
        {sorted.map((ev) => (
          <div key={ev.id} className="rounded-lg px-2 py-2 hover:bg-slate-800/50">
            <span className="text-sm font-medium text-slate-100">{ev.title}</span>
            <p className="text-xs text-slate-500">
              {formatDateTime(ev.start)}
              {ev.end ? ` – ${formatDateTime(ev.end)}` : ""}
              {ev.calendarName ? ` · ${ev.calendarName}` : ""}
            </p>
            {ev.location && (
              <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                <MapPin size={12} /> {ev.location}
              </p>
            )}
            {ev.notes && <p className="mt-0.5 text-xs text-slate-400">{ev.notes}</p>}
          </div>
        ))}
      </div>
    </Section>
  );
}
