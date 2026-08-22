import React, { useEffect, useMemo, useState } from "react";
import { ImagePlus, X } from "lucide-react";
import Modal from "../ui/Modal.jsx";
import { Field, TextInput, Select } from "../ui/Field.jsx";
import { generateId } from "../../lib/id.js";
import { getKnownCoins, searchCoins } from "../../lib/coingecko.js";

// Límite generoso para un pantallazo de móvil, sin disparar el tamaño
// del documento (se guarda como data URI dentro del propio holding).
const MAX_SCREENSHOT_BYTES = 4 * 1024 * 1024;

const emptyForm = {
  type: "fund",
  name: "",
  symbol: "",
  units: "",
  costBasis: "",
  manualPrice: "",
  since: "",
};

// Sin API fiable gratuita para fondos indexados (ver README): la lista
// es solo un punto de partida para el autocompletado, no datos en vivo.
const FUND_SUGGESTIONS = [
  "MSCI World",
  "S&P 500",
  "Nasdaq 100",
  "FTSE All-World",
  "Euro Stoxx 50",
  "Vanguard FTSE All-World UCITS ETF",
  "iShares Core MSCI World UCITS ETF",
  "Vanguard S&P 500 UCITS ETF",
  "SPDR S&P 500 UCITS ETF",
  "Vanguard Total World Stock",
];

function validate(form) {
  const errors = {};
  if (!form.name.trim()) errors.name = "El nombre es obligatorio";

  const units = Number(form.units);
  if (form.units === "" || Number.isNaN(units) || units <= 0) {
    errors.units = "Las unidades son obligatorias y deben ser > 0";
  }

  if (form.type === "crypto" && !form.symbol.trim()) {
    errors.symbol = "El símbolo es obligatorio para cripto";
  }

  if (form.costBasis !== "") {
    const cb = Number(form.costBasis);
    if (Number.isNaN(cb) || cb < 0) errors.costBasis = "Debe ser un número ≥ 0";
  }

  if (form.manualPrice !== "") {
    const mp = Number(form.manualPrice);
    if (Number.isNaN(mp) || mp < 0) errors.manualPrice = "Debe ser un número ≥ 0";
  }

  return errors;
}

export default function HoldingForm({ initial, existingHoldings = [], onSave, onClose }) {
  const [form, setForm] = useState(() =>
    initial
      ? {
          type: initial.type,
          name: initial.name ?? "",
          symbol: initial.symbol ?? "",
          units: initial.units ?? "",
          costBasis: initial.costBasis ?? "",
          manualPrice: initial.manualPrice ?? "",
          since: initial.since ?? "",
        }
      : emptyForm
  );
  const [errors, setErrors] = useState({});
  const [submitFailed, setSubmitFailed] = useState(false);
  const [cryptoResults, setCryptoResults] = useState([]);
  const [screenshot, setScreenshot] = useState(initial?.screenshot ?? null);
  const [screenshotError, setScreenshotError] = useState("");

  const fundSuggestions = useMemo(() => {
    const usedNames = existingHoldings.filter((h) => h.type === "fund").map((h) => h.name);
    return [...new Set([...FUND_SUGGESTIONS, ...usedNames])];
  }, [existingHoldings]);

  const cryptoSuggestions = useMemo(() => {
    const bysymbol = new Map(getKnownCoins().map((c) => [c.symbol, c]));
    for (const c of cryptoResults) bysymbol.set(c.symbol, c);
    return [...bysymbol.values()];
  }, [cryptoResults]);

  // Autocompletado del símbolo de cripto: busca en CoinGecko con
  // debounce mientras el usuario escribe (mínimo 2 caracteres).
  useEffect(() => {
    if (form.type !== "crypto" || form.symbol.trim().length < 2) {
      setCryptoResults([]);
      return;
    }
    const timer = setTimeout(() => {
      searchCoins(form.symbol)
        .then(setCryptoResults)
        .catch((err) => console.warn("Autocompletado de cripto falló:", err));
    }, 300);
    return () => clearTimeout(timer);
  }, [form.type, form.symbol]);

  function update(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  function updateSymbol(value) {
    const upper = value.toUpperCase();
    setForm((f) => {
      const match = cryptoSuggestions.find((c) => c.symbol === upper);
      const shouldFillName = match && !f.name.trim();
      return { ...f, symbol: upper, name: shouldFillName ? match.name : f.name };
    });
  }

  function handleScreenshotChange(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setScreenshotError("El archivo debe ser una imagen");
      return;
    }
    if (file.size > MAX_SCREENSHOT_BYTES) {
      setScreenshotError("La imagen pesa demasiado (máx. 4 MB)");
      return;
    }
    setScreenshotError("");
    const reader = new FileReader();
    reader.onload = () => setScreenshot(reader.result);
    reader.onerror = () => setScreenshotError("No se pudo leer la imagen");
    reader.readAsDataURL(file);
  }

  function handleSubmit() {
    const validationErrors = validate(form);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      setSubmitFailed(true);
      return;
    }
    onSave({
      id: initial?.id ?? generateId(),
      type: form.type,
      name: form.name.trim(),
      symbol: form.symbol.trim().toUpperCase(),
      units: form.units,
      costBasis: form.costBasis,
      manualPrice: form.manualPrice,
      since: form.since,
      screenshot,
    });
  }

  return (
    <Modal
      title={initial ? "Editar posición" : "Nueva posición"}
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-4 py-2 text-sm text-slate-400 hover:bg-slate-800"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            className={`rounded-lg px-4 py-2 text-sm font-medium ${
              submitFailed && Object.keys(errors).length > 0
                ? "bg-red-600/90 text-white hover:bg-red-600"
                : "bg-amber-500 text-slate-950 hover:bg-amber-400"
            }`}
          >
            {submitFailed && Object.keys(errors).length > 0 ? "Revisa los campos" : "Guardar"}
          </button>
        </>
      }
    >
      <Field label="Tipo">
        <Select value={form.type} onChange={(e) => update("type", e.target.value)}>
          <option value="fund">Fondo indexado</option>
          <option value="crypto">Criptomoneda</option>
        </Select>
      </Field>

      <Field label="Nombre" error={errors.name}>
        <TextInput
          value={form.name}
          onChange={(e) => update("name", e.target.value)}
          placeholder="Ej. MSCI World, Bitcoin"
          error={errors.name}
          list={form.type === "fund" ? "fund-name-suggestions" : undefined}
        />
        {form.type === "fund" && (
          <datalist id="fund-name-suggestions">
            {fundSuggestions.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
        )}
      </Field>

      <Field
        label={form.type === "crypto" ? "Símbolo (obligatorio)" : "Símbolo (opcional)"}
        error={errors.symbol}
      >
        <TextInput
          value={form.symbol}
          onChange={(e) => updateSymbol(e.target.value)}
          placeholder="Ej. BTC"
          error={errors.symbol}
          list={form.type === "crypto" ? "crypto-symbol-suggestions" : undefined}
        />
        {form.type === "crypto" && (
          <datalist id="crypto-symbol-suggestions">
            {cryptoSuggestions.map((c) => (
              <option key={c.symbol} value={c.symbol}>
                {c.name}
              </option>
            ))}
          </datalist>
        )}
      </Field>

      <Field label="Unidades" error={errors.units}>
        <TextInput
          type="number"
          step="any"
          value={form.units}
          onChange={(e) => update("units", e.target.value)}
          placeholder={form.type === "fund" ? "1 (convención: usa manualPrice como valor total)" : "0.00"}
          error={errors.units}
        />
      </Field>

      <Field label="Coste invertido (total)" error={errors.costBasis}>
        <TextInput
          type="number"
          step="any"
          value={form.costBasis}
          onChange={(e) => update("costBasis", e.target.value)}
          placeholder="0.00"
          error={errors.costBasis}
        />
      </Field>

      <Field
        label={form.type === "crypto" ? "Precio manual (respaldo si falla la API)" : "Precio manual por unidad"}
        error={errors.manualPrice}
      >
        <TextInput
          type="number"
          step="any"
          value={form.manualPrice}
          onChange={(e) => update("manualPrice", e.target.value)}
          placeholder="0.00"
          error={errors.manualPrice}
        />
      </Field>

      <Field label="Desde (año o fecha de compra)">
        <TextInput
          value={form.since}
          onChange={(e) => update("since", e.target.value)}
          placeholder="2023"
        />
      </Field>

      <Field label="Captura de la app de inversión (opcional)" error={screenshotError}>
        {screenshot ? (
          <div className="flex items-center gap-3">
            <img
              src={screenshot}
              alt="Captura de la posición"
              className="h-20 w-20 rounded-lg border border-slate-700 object-cover"
            />
            <button
              type="button"
              onClick={() => setScreenshot(null)}
              className="flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs text-slate-400 hover:bg-slate-800 hover:text-red-400"
            >
              <X size={14} /> Quitar
            </button>
          </div>
        ) : (
          <label className="flex w-fit cursor-pointer items-center gap-2 rounded-lg border border-dashed border-slate-700 px-3 py-2 text-xs text-slate-400 hover:border-amber-500 hover:text-amber-400">
            <ImagePlus size={16} />
            Adjuntar pantallazo
            <input type="file" accept="image/*" onChange={handleScreenshotChange} className="hidden" />
          </label>
        )}
        <p className="mt-1 text-[11px] text-slate-500">
          Solo de referencia visual — no se lee automáticamente, sigue rellenando los campos a mano.
        </p>
      </Field>
    </Modal>
  );
}
