import React, { useState } from "react";
import { FileJson, Copy, Check, Upload } from "lucide-react";
import Section from "../ui/Section.jsx";
import ConfirmDialog from "../ui/ConfirmDialog.jsx";
import { TextArea } from "../ui/Field.jsx";
import { SECTIONS, SCHEMA_VERSION } from "../../lib/schema.js";
import { generateId } from "../../lib/id.js";

const SECTION_LABELS = {
  holdings: "Portafolio",
  reminders: "Recordatorios",
  importantDates: "Fechas importantes",
  importantEmails: "Correos importantes",
  calendarEvents: "Agenda",
};

export default function ImportExportPanel({ doc, onImport }) {
  const [copied, setCopied] = useState(false);
  const [importText, setImportText] = useState("");
  const [mode, setMode] = useState("merge"); // "merge" | "replace"
  const [result, setResult] = useState(null); // { imported: {}, errors: [] }
  const [pendingReplace, setPendingReplace] = useState(null); // { patch, imported, errors } | null

  const exportText = JSON.stringify(doc, null, 2);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(exportText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setResult({ imported: {}, errors: ["No se pudo copiar al portapapeles del navegador"] });
    }
  }

  function parseImport() {
    let parsed;
    try {
      parsed = JSON.parse(importText);
    } catch (err) {
      setResult({ imported: {}, errors: [`JSON inválido: ${err.message}`] });
      return null;
    }

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      setResult({ imported: {}, errors: ["El JSON debe ser un objeto (documento completo o parcial)"] });
      return null;
    }

    const errors = [];
    const imported = {};
    const patch = {};
    let foundAny = false;

    for (const section of SECTIONS) {
      if (!(section in parsed)) continue;
      foundAny = true;
      const value = parsed[section];
      if (!Array.isArray(value)) {
        errors.push(`"${section}" (${SECTION_LABELS[section]}) debería ser una lista y no lo es`);
        continue;
      }
      const withIds = value.map((item) =>
        item && typeof item === "object" ? { ...item, id: item.id ?? generateId() } : item
      );
      patch[section] = withIds;
      imported[section] = withIds.length;
    }

    if (!foundAny) {
      errors.push(
        `No se reconoce ninguna sección válida. Claves esperadas: ${SECTIONS.join(", ")}`
      );
    }

    return { patch, imported, errors };
  }

  function handleImport() {
    const parsedResult = parseImport();
    if (!parsedResult) return;
    const { patch, imported, errors } = parsedResult;

    if (Object.keys(patch).length === 0) {
      setResult({ imported, errors });
      return;
    }

    // "Reemplazar" sustituye secciones enteras: pide confirmación antes de
    // aplicar, es la única operación de este panel que puede tirar datos.
    if (mode === "replace") {
      setPendingReplace({ patch, imported, errors });
      return;
    }

    onImport(patch, mode);
    setResult({ imported, errors });
  }

  function confirmReplace() {
    onImport(pendingReplace.patch, "replace");
    setResult({ imported: pendingReplace.imported, errors: pendingReplace.errors });
    setPendingReplace(null);
  }

  return (
    <Section icon={FileJson} title="Importar / Exportar">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-xs font-medium text-slate-400">
              Exportar (schemaVersion {SCHEMA_VERSION})
            </h3>
            <button
              type="button"
              onClick={handleCopy}
              className="flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-700"
            >
              {copied ? <Check size={12} /> : <Copy size={12} />}
              {copied ? "Copiado" : "Copiar"}
            </button>
          </div>
          <TextArea readOnly rows={10} value={exportText} className="scrollbar-thin font-mono text-xs" />
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-xs font-medium text-slate-400">Importar (completo o parcial)</h3>
            <div className="flex items-center gap-1 text-xs text-slate-400">
              <button
                type="button"
                onClick={() => setMode("merge")}
                className={`rounded px-2 py-1 ${mode === "merge" ? "bg-amber-500 text-slate-950" : "bg-slate-800"}`}
              >
                Añadir
              </button>
              <button
                type="button"
                onClick={() => setMode("replace")}
                className={`rounded px-2 py-1 ${mode === "replace" ? "bg-amber-500 text-slate-950" : "bg-slate-800"}`}
              >
                Reemplazar
              </button>
            </div>
          </div>
          <TextArea
            rows={10}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder='{ "holdings": [...] } o el documento completo'
            className="scrollbar-thin font-mono text-xs"
          />
          <button
            type="button"
            onClick={handleImport}
            className="mt-2 flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-medium text-slate-950 hover:bg-amber-400"
          >
            <Upload size={14} /> Importar
          </button>

          {result && (
            <div className="mt-3 space-y-1 text-xs">
              {Object.entries(result.imported).map(([section, count]) => (
                <p key={section} className="text-emerald-400">
                  {SECTION_LABELS[section]}: {count} elemento(s) {mode === "replace" ? "reemplazados" : "añadidos"}
                </p>
              ))}
              {result.errors.map((err, i) => (
                <p key={i} className="text-red-400">
                  {err}
                </p>
              ))}
            </div>
          )}
        </div>
      </div>

      {pendingReplace && (
        <ConfirmDialog
          title="Reemplazar datos"
          message={`Vas a sustituir por completo: ${Object.keys(pendingReplace.patch)
            .map((s) => `${SECTION_LABELS[s]} (${pendingReplace.imported[s]})`)
            .join(", ")}. Todo lo que tuvieras antes en esas secciones se pierde. No se puede deshacer.`}
          confirmLabel="Reemplazar"
          danger
          onCancel={() => setPendingReplace(null)}
          onConfirm={confirmReplace}
        />
      )}
    </Section>
  );
}
