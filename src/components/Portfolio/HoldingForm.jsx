import React, { useState } from "react";
import Modal from "../ui/Modal.jsx";
import { Field, TextInput, Select } from "../ui/Field.jsx";
import { generateId } from "../../lib/id.js";

const emptyForm = {
  type: "fund",
  name: "",
  symbol: "",
  units: "",
  costBasis: "",
  manualPrice: "",
  since: "",
};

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

export default function HoldingForm({ initial, onSave, onClose }) {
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

  function update(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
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
        />
      </Field>

      <Field
        label={form.type === "crypto" ? "Símbolo (obligatorio)" : "Símbolo (opcional)"}
        error={errors.symbol}
      >
        <TextInput
          value={form.symbol}
          onChange={(e) => update("symbol", e.target.value.toUpperCase())}
          placeholder="Ej. BTC"
          error={errors.symbol}
        />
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
    </Modal>
  );
}
