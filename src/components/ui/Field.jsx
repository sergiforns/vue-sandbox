import React from "react";

export function Field({ label, error, children }) {
  return (
    <label className="mb-3 block">
      <span className="mb-1 block text-xs font-medium text-slate-400">{label}</span>
      {children}
      {error && <span className="mt-1 block text-xs text-red-400">{error}</span>}
    </label>
  );
}

const baseInput =
  "w-full rounded-lg border bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:ring-1";

export function TextInput({ error, className = "", ...props }) {
  return (
    <input
      className={`${baseInput} ${
        error ? "border-red-500 focus:ring-red-500" : "border-slate-700 focus:border-amber-500 focus:ring-amber-500"
      } ${className}`}
      {...props}
    />
  );
}

export function TextArea({ error, className = "", ...props }) {
  return (
    <textarea
      className={`${baseInput} ${
        error ? "border-red-500 focus:ring-red-500" : "border-slate-700 focus:border-amber-500 focus:ring-amber-500"
      } ${className}`}
      {...props}
    />
  );
}

export function Select({ error, className = "", children, ...props }) {
  return (
    <select
      className={`${baseInput} ${
        error ? "border-red-500 focus:ring-red-500" : "border-slate-700 focus:border-amber-500 focus:ring-amber-500"
      } ${className}`}
      {...props}
    >
      {children}
    </select>
  );
}
