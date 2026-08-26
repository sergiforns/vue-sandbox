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
import { HOLDING_TYPES } from "../../lib/schema.js";

// Paleta diferenciada por tipo: ámbar (fondos) vs. azul cielo (cripto).
// Separa visualmente las dos clases de activo en cualquier gráfico,
// aunque estén mezcladas en la lista de posiciones.
export const TYPE_META = {
  fund: { label: "Fondos", colors: ["#f59e0b", "#fbbf24", "#fcd34d", "#d97706", "#b45309", "#92400e"] },
  crypto: { label: "Cripto", colors: ["#38bdf8", "#0ea5e9", "#7dd3fc", "#0284c7", "#0369a1", "#075985"] },
};

const CHART_TYPES = [
  { id: "donut", label: "Donut", icon: PieIcon },
  { id: "bar", label: "Barras", icon: BarChart3 },
  { id: "treemap", label: "Treemap", icon: LayoutGrid },
];

function buildFlatData(rows) {
  const data = [];
  for (const type of HOLDING_TYPES) {
    const items = rows.filter((r) => r.type === type && r.value > 0);
    const colors = TYPE_META[type].colors;
    items.forEach((r, i) => {
      data.push({ name: r.name, value: r.value, type, fill: colors[i % colors.length] });
    });
  }
  return data;
}

function buildTreemapData(rows) {
  return HOLDING_TYPES.map((type) => {
    const items = rows.filter((r) => r.type === type && r.value > 0);
    if (items.length === 0) return null;
    const colors = TYPE_META[type].colors;
    return {
      name: TYPE_META[type].label,
      children: items.map((r, i) => ({ name: r.name, value: r.value, fill: colors[i % colors.length] })),
    };
  }).filter(Boolean);
}

function typeTotals(rows, totalValue) {
  return HOLDING_TYPES.map((type) => {
    const items = rows.filter((r) => r.type === type && r.value > 0);
    const total = items.reduce((sum, r) => sum + r.value, 0);
    return { type, label: TYPE_META[type].label, total, color: TYPE_META[type].colors[0] };
  }).filter((t) => t.total > 0 && totalValue > 0);
}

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

// Recharts invoca este render tanto para los grupos (Fondos/Cripto,
// depth=1) como para las hojas (depth=2): dibuja los grupos como
// contenedores punteados con etiqueta, y las hojas rellenas del color
// de su tipo. Así el treemap queda partido en dos regiones bien
// diferenciadas en vez de un mosaico mezclado.
function TreemapCell({ x, y, width, height, depth, name, payload }) {
  if (width < 1 || height < 1) return null;

  if (depth === 1) {
    return (
      <g>
        <rect x={x} y={y} width={width} height={height} fill="none" stroke="#475569" strokeWidth={2} strokeDasharray="4 3" rx={8} />
        {width > 60 && (
          <text x={x + 8} y={y + 16} fill="#94a3b8" fontSize={11} fontWeight={700} letterSpacing={0.5}>
            {name.toUpperCase()}
          </text>
        )}
      </g>
    );
  }

  const fill = payload?.fill ?? "#f59e0b";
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
  const data = buildFlatData(rows);
  const totalValue = data.reduce((sum, d) => sum + d.value, 0);
  const totals = typeTotals(rows, totalValue);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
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

        {totals.length > 0 && (
          <div className="flex items-center gap-3">
            {totals.map((t) => (
              <div key={t.type} className="flex items-center gap-1.5 text-xs">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: t.color }} />
                <span className="text-slate-300">{t.label}</span>
                <span className="text-slate-500">
                  {formatCurrency(t.total)} · {((t.total / totalValue) * 100).toFixed(0)}%
                </span>
              </div>
            ))}
          </div>
        )}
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
                  {data.map((d, i) => (
                    <Cell key={i} fill={d.fill} stroke="#0f172a" strokeWidth={2} />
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
                  {data.map((d, i) => (
                    <Cell key={i} fill={d.fill} />
                  ))}
                </Bar>
              </BarChart>
            ) : (
              <Treemap data={buildTreemapData(rows)} dataKey="value" nameKey="name" stroke="#0f172a" content={<TreemapCell />}>
                <Tooltip content={<ChartTooltip totalValue={totalValue} />} />
              </Treemap>
            )}
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
