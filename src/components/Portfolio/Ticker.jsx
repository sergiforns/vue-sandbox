import React from "react";
import { TrendingUp, TrendingDown } from "lucide-react";
import { formatCurrency, formatPercent } from "../../lib/portfolio.js";

export default function Ticker({ rows }) {
  const priced = rows.filter((r) => r.value > 0);
  if (priced.length === 0) return null;

  // Duplicamos la lista para que la animación CSS pueda desplazar
  // -50% y encadenar sin salto visible (scroll infinito).
  const items = [...priced, ...priced];

  return (
    <div className="overflow-hidden border-b border-slate-800 bg-slate-900/80">
      <div className="animate-ticker flex w-max gap-8 whitespace-nowrap px-4 py-2">
        {items.map((r, i) => {
          const up = (r.priceChange24h ?? 0) >= 0;
          return (
            <div key={`${r.id}-${i}`} className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-slate-200">{r.symbol || r.name}</span>
              <span className="text-slate-400">{formatCurrency(r.pricePerUnit)}</span>
              {r.priceChange24h != null && (
                <span className={`flex items-center gap-0.5 ${up ? "text-emerald-400" : "text-red-400"}`}>
                  {up ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                  {formatPercent(r.priceChange24h)}
                </span>
              )}
              {r.isManual && r.type === "crypto" && (
                <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-400">manual</span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
