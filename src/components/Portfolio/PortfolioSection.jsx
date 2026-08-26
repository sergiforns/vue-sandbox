import React, { useState } from "react";
import { Wallet, Plus, Pencil, Trash2, RefreshCw } from "lucide-react";
import Section from "../ui/Section.jsx";
import Modal from "../ui/Modal.jsx";
import ConfirmDialog from "../ui/ConfirmDialog.jsx";
import HoldingForm from "./HoldingForm.jsx";
import PortfolioChart, { TYPE_META } from "./PortfolioChart.jsx";
import { summarizePortfolio, formatCurrency, formatPercent } from "../../lib/portfolio.js";
import { HOLDING_TYPES } from "../../lib/schema.js";

export default function PortfolioSection({ holdings, livePrices, onAdd, onUpdate, onDelete, onRefreshPrices, isRefreshing }) {
  const [editing, setEditing] = useState(null); // null | "new" | holding
  const [viewingScreenshot, setViewingScreenshot] = useState(null); // holding | null
  const [deleting, setDeleting] = useState(null); // holding | null
  const { rows, totalValue, totalGain, totalGainPct } = summarizePortfolio(holdings, livePrices);

  function handleSave(holding) {
    if (holdings.some((h) => h.id === holding.id)) onUpdate(holding);
    else onAdd(holding);
    setEditing(null);
  }

  const gainPositive = totalGain >= 0;

  return (
    <Section
      icon={Wallet}
      title="Inversiones"
      action={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onRefreshPrices}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            title="Actualizar precios"
          >
            <RefreshCw size={16} className={isRefreshing ? "animate-spin" : ""} />
          </button>
          <button
            type="button"
            onClick={() => setEditing("new")}
            className="flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-medium text-slate-950 hover:bg-amber-400"
          >
            <Plus size={14} /> Añadir
          </button>
        </div>
      }
    >
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="rounded-xl bg-slate-950/60 p-3">
          <div className="text-xs text-slate-500">Valor total</div>
          <div className="text-lg font-semibold text-slate-100">{formatCurrency(totalValue)}</div>
        </div>
        <div className="rounded-xl bg-slate-950/60 p-3">
          <div className="text-xs text-slate-500">Ganancia/pérdida</div>
          <div className={`text-lg font-semibold ${gainPositive ? "text-emerald-400" : "text-red-400"}`}>
            {formatCurrency(totalGain)}
          </div>
        </div>
        <div className="rounded-xl bg-slate-950/60 p-3">
          <div className="text-xs text-slate-500">% total</div>
          <div className={`text-lg font-semibold ${gainPositive ? "text-emerald-400" : "text-red-400"}`}>
            {formatPercent(totalGainPct)}
          </div>
        </div>
      </div>

      <PortfolioChart rows={rows} />

      {rows.length === 0 ? (
        <p className="py-6 text-center text-sm text-slate-500">Aún no hay posiciones. Añade la primera.</p>
      ) : (
        <div className="mt-4 space-y-5">
          {HOLDING_TYPES.map((type) => {
            const items = rows.filter((r) => r.type === type);
            if (items.length === 0) return null;
            const groupValue = items.reduce((sum, r) => sum + r.value, 0);
            return (
              <div key={type}>
                <div className="mb-1 flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: TYPE_META[type].colors[0] }}
                  />
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                    {TYPE_META[type].label}
                  </h3>
                  <span className="text-xs text-slate-600">
                    {items.length} · {formatCurrency(groupValue)}
                  </span>
                </div>
                <div className="divide-y divide-slate-800">
                  {items.map((r) => {
                    const positive = r.gain >= 0;
                    return (
                      <div key={r.id} className="flex items-center gap-3 py-3">
                        {r.screenshot && (
                          <button
                            type="button"
                            onClick={() => setViewingScreenshot(r)}
                            className="shrink-0 overflow-hidden rounded-lg border border-slate-700"
                            aria-label="Ver captura"
                          >
                            <img src={r.screenshot} alt="" className="h-10 w-10 object-cover" />
                          </button>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-sm font-medium text-slate-100">{r.name}</span>
                            {r.symbol && (
                              <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-400">
                                {r.symbol}
                              </span>
                            )}
                            {r.isManual && (
                              <span className="rounded bg-amber-500/10 px-1.5 py-0.5 text-[10px] text-amber-400">
                                manual
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500">
                            {r.units} uds ·{" "}
                            {r.lots?.length > 1 ? `${r.lots.length} lotes` : r.lots?.[0]?.date || "—"}
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="text-right">
                            <div className="text-sm font-medium text-slate-100">{formatCurrency(r.value)}</div>
                            <div className={`text-xs ${positive ? "text-emerald-400" : "text-red-400"}`}>
                              {formatCurrency(r.gain)} ({formatPercent(r.gainPct)})
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setEditing(r)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                            aria-label="Editar"
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleting(r)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-red-900/40 hover:text-red-400"
                            aria-label="Eliminar"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {editing && (
        <HoldingForm
          initial={editing === "new" ? null : editing}
          existingHoldings={holdings}
          onSave={handleSave}
          onClose={() => setEditing(null)}
        />
      )}

      {viewingScreenshot && (
        <Modal title={`Captura — ${viewingScreenshot.name}`} onClose={() => setViewingScreenshot(null)}>
          <img
            src={viewingScreenshot.screenshot}
            alt={`Captura de ${viewingScreenshot.name}`}
            className="w-full rounded-lg"
          />
        </Modal>
      )}

      {deleting && (
        <ConfirmDialog
          title="Eliminar posición"
          message={`¿Seguro que quieres eliminar "${deleting.name}" del portafolio? No se puede deshacer.`}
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
