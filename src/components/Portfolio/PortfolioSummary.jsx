import React from "react";
import { Wallet, ArrowRight } from "lucide-react";
import Section from "../ui/Section.jsx";
import PortfolioChart from "./PortfolioChart.jsx";
import { summarizePortfolio, formatCurrency, formatPercent } from "../../lib/portfolio.js";

// Vista resumida para el Dashboard: totales + gráfico general. La
// gestión de posiciones (alta/edición/borrado) vive en Inversiones.
export default function PortfolioSummary({ holdings, livePrices, onOpenInvestments }) {
  const { rows, totalValue, totalGain, totalGainPct } = summarizePortfolio(holdings, livePrices);
  const gainPositive = totalGain >= 0;

  return (
    <Section
      icon={Wallet}
      title="Portafolio"
      action={
        <button
          type="button"
          onClick={onOpenInvestments}
          className="flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-medium text-slate-950 hover:bg-amber-400"
        >
          Ver inversiones <ArrowRight size={14} />
        </button>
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
    </Section>
  );
}
