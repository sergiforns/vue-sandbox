import React from "react";

export default function Section({ icon: Icon, title, action, children }) {
  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          {Icon && <Icon size={18} className="text-amber-500" />}
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-300">{title}</h2>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
