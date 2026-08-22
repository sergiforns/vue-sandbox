import React, { useEffect } from "react";
import { X } from "lucide-react";

// Bloquea solo el overflow del <body> mientras el modal está abierto
// (nunca el <html>, para no romper el reajuste cuando el teclado
// aparece en móvil). overscroll-contain evita que el scroll del
// contenido se "escape" hacia la página de fondo.
export default function Modal({ title, onClose, children, footer }) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full flex-col overscroll-contain rounded-t-2xl sm:rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl sm:max-w-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <h3 className="text-base font-semibold text-slate-100">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            aria-label="Cerrar"
          >
            <X size={18} />
          </button>
        </div>

        <div className="scrollbar-thin flex-1 overflow-y-auto overscroll-contain px-5 py-4">
          {children}
        </div>

        {footer && (
          <div className="sticky bottom-0 flex justify-end gap-2 border-t border-slate-800 bg-slate-900 px-5 py-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
