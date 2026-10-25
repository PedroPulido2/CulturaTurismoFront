"use client"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

interface IdFieldProps {
  /** Etiqueta, ej. "ID Hotel" */
  label: string
  /** Prefijo fijo, ej. "HOT" */
  prefix: string
  /** Solo lectura (editar): muestra el ID real */
  editId?: string | null
  /** Consecutivo sugerido (solo dígitos) al crear */
  nextIdNum?: string
  /** IDs existentes para aviso de duplicado */
  existingIds?: (string | number)[]
  value: string
  onChange: (num: string) => void
  inputId: string
}

/** Bloque reutilizable: PREFIJO- + input numérico (crear) o badge (editar). */
export function IdField({ label, prefix, editId, nextIdNum, existingIds, value, onChange, inputId }: IdFieldProps) {
  if (editId) {
    return (
      <section className="rounded-xl border border-gray-200 bg-slate-50 p-4">
        <h3 className="text-sm font-semibold text-gray-900 mb-3">Identificador</h3>
        <div className="inline-flex items-center gap-2 rounded-lg bg-white border border-gray-200 px-3 py-2 text-sm font-mono font-semibold text-gray-800">
          {editId}
        </div>
      </section>
    )
  }

  const clean = value.trim().padStart(3, "0")
  const duplicate = value.trim() !== "" && (existingIds || []).some(
    (e) => String(e).trim().toLowerCase() === `${prefix}-${clean}`.toLowerCase()
  )

  return (
    <section className="rounded-xl border border-gray-200 bg-slate-50 p-4">
      <h3 className="text-sm font-semibold text-gray-900 mb-3">Identificador</h3>
      <div>
        <Label htmlFor={inputId} className="text-gray-700">
          {label} <span className="text-red-500">*</span>
        </Label>
        <div className="mt-1 flex max-w-xs items-center gap-2">
          <span className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-mono font-semibold text-gray-700">{prefix}-</span>
          <Input
            id={inputId}
            inputMode="numeric"
            value={value}
            onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 11))}
            placeholder={nextIdNum || "001"}
            className="font-mono"
          />
        </div>
        <p className="mt-1 text-xs text-gray-500">
          Consecutivo automático sugerido: <span className="font-mono font-semibold">{prefix}-{nextIdNum}</span>. Puedes editarlo.
        </p>
        {duplicate && <p className="mt-1 text-xs font-medium text-red-600">Ese ID ya existe. Usa otro consecutivo.</p>}
      </div>
    </section>
  )
}
