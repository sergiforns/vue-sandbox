import React, { useEffect, useMemo, useState } from "react";
import { ImagePlus, X } from "lucide-react";
import Modal from "../ui/Modal.jsx";
import { Field, TextInput, Select } from "../ui/Field.jsx";
import { generateId } from "../../lib/id.js";
import { getKnownCoins, searchCoins, fetchCryptoPrices } from "../../lib/coingecko.js";
import { searchFunds, fetchFundPrices } from "../../lib/funds.js";

// Límite generoso para un pantallazo de móvil, sin disparar el tamaño
// del documento (se guarda como data URI dentro del propio holding).
const MAX_SCREENSHOT_BYTES = 4 * 1024 * 1024;

const emptyForm = {
  type: "fund",
  name: "",
  symbol: "",
  exchange: "",
  units: "",
  costBasis: "",
  manualPrice: "",
  since: "",
};

// Punto de partida offline para el autocompletado de fondos cuando no
// hay red o no hay TWELVE_DATA_API_KEY configurada: solo nombres de
// instrumentos reales (no índices genéricos, que no tienen ticker
// propio). El ticker/bolsa reales llegan de la búsqueda en vivo.
const FUND_SUGGESTIONS = [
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
          exchange: initial.exchange ?? "",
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
  const [fundResults, setFundResults] = useState([]);
  const [screenshot, setScreenshot] = useState(initial?.screenshot ?? null);
  const [screenshotError, setScreenshotError] = useState("");

  const cryptoSuggestions = useMemo(() => {
    const bysymbol = new Map(getKnownCoins().map((c) => [c.symbol, c]));
    for (const c of cryptoResults) bysymbol.set(c.symbol, c);
    return [...bysymbol.values()];
  }, [cryptoResults]);

  // Fondos ya usados antes (con su ticker/bolsa reales si se
  // guardaron) + sugerencias estáticas + resultados en vivo de Twelve
  // Data, todo indexado por nombre para que autocompletar el nombre
  // también rellene el ticker/bolsa cuando se conocen.
  const fundSuggestions = useMemo(() => {
    const byName = new Map();
    for (const name of FUND_SUGGESTIONS) byName.set(name, { name });
    for (const h of existingHoldings) {
      if (h.type === "fund") byName.set(h.name, { name: h.name, symbol: h.symbol, exchange: h.exchange });
    }
    for (const r of fundResults) byName.set(r.name, r);
    return [...byName.values()];
  }, [existingHoldings, fundResults]);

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

  // Autocompletado del nombre de fondo: busca en Twelve Data con
  // debounce (mínimo 2 caracteres). Sin API key configurada devuelve
  // lista vacía y el campo sigue funcionando con las sugerencias
  // estáticas/ya usadas.
  useEffect(() => {
    if (form.type !== "fund" || form.name.trim().length < 2) {
      setFundResults([]);
      return;
    }
    const timer = setTimeout(() => {
      searchFunds(form.name)
        .then(setFundResults)
        .catch((err) => console.warn("Autocompletado de fondos falló:", err));
    }, 300);
    return () => clearTimeout(timer);
  }, [form.type, form.name]);

  // Precio manual de respaldo: en cuanto el símbolo (cripto) o el
  // ticker+bolsa (fondo) coinciden con un instrumento real, se
  // precarga el precio actual como valor por defecto — el usuario
  // sigue pudiendo editarlo, y si ya escribió algo no se sobrescribe.
  useEffect(() => {
    if (form.manualPrice !== "") return;
    if (form.type === "crypto") {
      const upper = form.symbol.trim().toUpperCase();
      if (!cryptoSuggestions.some((c) => c.symbol === upper)) return;
      let cancelled = false;
      const timer = setTimeout(() => {
        fetchCryptoPrices([upper])
          .then((prices) => {
            if (cancelled) return;
            const p = prices[upper];
            if (p && typeof p.eur === "number") {
              setForm((f) => (f.manualPrice === "" ? { ...f, manualPrice: String(p.eur.toFixed(4)) } : f));
            }
          })
          .catch(() => {});
      }, 400);
      return () => {
        cancelled = true;
        clearTimeout(timer);
      };
    }
    if (form.type === "fund" && form.symbol.trim()) {
      let cancelled = false;
      const timer = setTimeout(() => {
        fetchFundPrices([{ type: "fund", symbol: form.symbol, exchange: form.exchange }])
          .then((prices) => {
            if (cancelled) return;
            const key = `${form.symbol.trim().toUpperCase()}:${form.exchange.trim().toUpperCase()}`;
            const p = prices[key];
            if (p && typeof p.eur === "number") {
              setForm((f) => (f.manualPrice === "" ? { ...f, manualPrice: String(p.eur.toFixed(2)) } : f));
            }
          })
          .catch(() => {});
      }, 400);
      return () => {
        cancelled = true;
        clearTimeout(timer);
      };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.type, form.symbol, form.exchange, cryptoSuggestions]);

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

  function updateFundName(value) {
    setForm((f) => {
      const match = fundSuggestions.find((s) => s.name === value);
      const shouldFillSymbol = match?.symbol && !f.symbol.trim();
      return {
        ...f,
        name: value,
        symbol: shouldFillSymbol ? match.symbol : f.symbol,
        exchange: shouldFillSymbol ? match.exchange || f.exchange : f.exchange,
      };
    });
  }

  function updateFundSymbol(value) {
    const upper = value.toUpperCase();
    setForm((f) => {
      const match = fundSuggestions.find((s) => s.symbol === upper);
      const shouldFillExchange = match?.exchange && !f.exchange.trim();
      return { ...f, symbol: upper, exchange: shouldFillExchange ? match.exchange : f.exchange };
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
      exchange: form.exchange.trim().toUpperCase(),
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
          onChange={(e) => (form.type === "fund" ? updateFundName(e.target.value) : update("name", e.target.value))}
          placeholder="Ej. MSCI World, Bitcoin"
          error={errors.name}
          list={form.type === "fund" ? "fund-name-suggestions" : undefined}
        />
        {form.type === "fund" && (
          <datalist id="fund-name-suggestions">
            {fundSuggestions.map((s) => (
              <option key={s.name} value={s.name} />
            ))}
          </datalist>
        )}
      </Field>

      <Field
        label={form.type === "crypto" ? "Símbolo (obligatorio)" : "Ticker (opcional, para precio en vivo)"}
        error={errors.symbol}
      >
        <TextInput
          value={form.symbol}
          onChange={(e) => (form.type === "crypto" ? updateSymbol(e.target.value) : updateFundSymbol(e.target.value))}
          placeholder={form.type === "crypto" ? "Ej. BTC" : "Ej. VWCE"}
          error={errors.symbol}
          list={form.type === "crypto" ? "crypto-symbol-suggestions" : "fund-symbol-suggestions"}
        />
        {form.type === "crypto" ? (
          <datalist id="crypto-symbol-suggestions">
            {cryptoSuggestions.map((c) => (
              <option key={c.symbol} value={c.symbol}>
                {c.name}
              </option>
            ))}
          </datalist>
        ) : (
          <datalist id="fund-symbol-suggestions">
            {fundSuggestions
              .filter((s) => s.symbol)
              .map((s) => (
                <option key={s.symbol} value={s.symbol}>
                  {s.name}
                </option>
              ))}
          </datalist>
        )}
      </Field>

      {form.type === "fund" && (
        <Field label="Bolsa / MIC (opcional, para precio en vivo)">
          <TextInput
            value={form.exchange}
            onChange={(e) => update("exchange", e.target.value.toUpperCase())}
            placeholder="Ej. XETR"
          />
          <p className="mt-1 text-[11px] text-slate-500">
            Solo hace falta si el ticker cotiza en varias bolsas. Se autocompleta al elegir una sugerencia.
          </p>
        </Field>
      )}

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
        label={form.type === "crypto" ? "Precio manual (respaldo si falla la API)" : "Precio manual por unidad (respaldo si falla la API)"}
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
        <p className="mt-1 text-[11px] text-slate-500">
          Se precarga solo si el símbolo/ticker se reconoce y hay conexión con la API de precios. Sigue siendo editable.
        </p>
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
