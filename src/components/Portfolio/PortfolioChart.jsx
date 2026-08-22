import React, { useState } from "react";
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Treemap,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import { PieChart as PieIcon, BarChart3, LayoutGrid } from "lucide-react";
import { formatCurrency } from "../../lib/portfolio.js";

const COLORS = ["#f59e0b", "#fbbf24", "#fcd34d", "#d97706", "#b45309", "#78716c", "#a8a29e", "#57534e"];

const CHART_TYPES = [
  { id: "donut", label: "Donut", icon: PieIcon },
  { id: "bar", label: "Barras", icon: BarChart3 },
  { id: "treemap", label: "Treemap", icon: LayoutGrid },
];

// Tooltip propio con buen contraste sobre el tema oscuro: el estilo por
// defecto de recharts no adapta bien el color de texto y quedaba casi
// ilegible sobre fondo oscuro.
function ChartTooltip({ active, payload, totalValue }) {
  if (!active || !payload?.length) return null;
  const item = payload[0];
  const value = item.value;
  const name = item.payload?.name ?? item.name;
  const pct = totalValue > 0 ? (value / totalValue) * 100 : 0;
  return (
    <div className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 shadow-xl">
      <p className="text-sm font-semibold text-slate-100">{name}</p>
      <p className="text-sm text-slate-200">{formatCurrency(value)}</p>
      <p className="text-xs text-slate-400">{pct.toFixed(1)}% del total</p>
    </div>
  );
}

function TreemapCell({ x, y, width, height, index, name }) {
  if (width < 1 || height < 1) return null;
  const fill = COLORS[index % COLORS.length];
  const showLabel = width > 55 && height > 22;
  return (
    <g>
      <rect x={x} y={y} width={width} height={height} rx={4} fill={fill} stroke="#0f172a" strokeWidth={2} />
      {showLabel && (
        <text x={x + 8} y={y + 20} fill="#0f172a" fontSize={11} fontWeight={700}>
          {name}
        </text>
      )}
    </g>
  );
}

export default function PortfolioChart({ rows }) {
  const [chartType, setChartType] = useState("donut");
  const data = rows.filter((r) => r.value > 0).map((r) => ({ name: r.name, value: r.value }));
  const totalValue = data.reduce((sum, d) => sum + d.value, 0);

  return (
    <div>
      <div className="mb-3 flex items-center gap-1">
        {CHART_TYPES.map((t) => {
          const Icon = t.icon;
          const active = chartType === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setChartType(t.id)}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs ${
                active ? "bg-amber-500 text-slate-950" : "bg-slate-800 text-slate-400 hover:text-slate-200"
              }`}
            >
              <Icon size={13} /> {t.label}
            </button>
          );
        })}
      </div>

      {data.length === 0 ? (
        <div className="flex h-56 items-center justify-center text-sm text-slate-500">
          Añade posiciones para ver la distribución
        </div>
      ) : (
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            {chartType === "donut" ? (
              <PieChart>
                <Pie data={data} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90} paddingAngle={2}>
                  {data.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} stroke="#0f172a" strokeWidth={2} />
                  ))}
                </Pie>
                <Tooltip content={<ChartTooltip totalValue={totalValue} />} />
              </PieChart>
            ) : chartType === "bar" ? (
              <BarChart data={data} layout="vertical" margin={{ left: 8, right: 16, top: 4, bottom: 4 }}>
                <CartesianGrid stroke="#1e293b" horizontal={false} />
                <XAxis type="number" hide />
                <YAxis type="category" dataKey="name" width={110} tick={{ fill: "#94a3b8", fontSize: 11 }} />
                <Tooltip content={<ChartTooltip totalValue={totalValue} />} cursor={{ fill: "rgba(148,163,184,0.08)" }} />
                <Bar dataKey="value" radius={[0, 6, 6, 0]}>
                  {data.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            ) : (
              <Treemap data={data} dataKey="value" nameKey="name" stroke="#0f172a" content={<TreemapCell />}>
                <Tooltip content={<ChartTooltip totalValue={totalValue} />} />
              </Treemap>
            )}
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
