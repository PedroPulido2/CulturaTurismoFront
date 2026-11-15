"use client";

/**
 * Utilidades para mostrar los errores de validación del backend (Laravel)
 * sobre los campos del formulario que los provocaron, con mensajes en español.
 */

export type BackendFieldTarget = {
  /** Clave del estado `errors` del formulario (omitir si no hay campo visible). */
  formKey?: string;
  /** Etiqueta legible para el mensaje global. */
  label: string;
  /** id del elemento al que hacer scroll/foco. */
  elementId?: string;
};

/** Traduce un mensaje de validación de Laravel a algo legible en español. */
export function traducirMensajeLaravel(mensaje: string): string {
  const m = mensaje || "";
  let match: RegExpMatchArray | null;
  if (/is required\.?$/i.test(m) || /\bfield is required\.?$/i.test(m)) return "es obligatorio";
  if ((match = m.match(/must not be greater than (\d+) characters/i))) return `supera el máximo permitido de ${match[1]} caracteres`;
  if ((match = m.match(/may not be greater than (\d+) (kilobytes|characters)?/i))) return `supera el tamaño máximo permitido (${match[1]} ${match[2] || ""})`.trim();
  if (/must be an integer|must be numeric|must be a number/i.test(m)) return "debe ser un valor numérico";
  if (/has already been taken/i.test(m)) return "ya está en uso, elige otro valor";
  if (/must be a valid email/i.test(m)) return "no es un correo válido";
  if (/The .* is invalid/i.test(m) || /selected .* is invalid/i.test(m)) return "tiene un valor no válido";
  if (/must be an image|must be a file/i.test(m)) return "el archivo no es una imagen válida";
  if (/must be a file of type|must be one of the following types/i.test(m)) return "el formato no está permitido (usa jpg, png o webp)";
  if (/must be true or false|must be a boolean/i.test(m)) return "tiene un valor no válido";
  if (/must be a string/i.test(m)) return "debe ser texto";
  if (/must be an array/i.test(m)) return "tiene un formato no válido";
  return m || "valor no válido";
}

/** Extrae el mapa campo->[mensajes] que el backend adjunta al Error. */
export function extraerCamposError(err: unknown): Record<string, string[]> | null {
  const fields = (err as any)?.fields;
  if (fields && typeof fields === "object" && !Array.isArray(fields) && Object.keys(fields).length > 0) {
    const out: Record<string, string[]> = {};
    for (const [k, v] of Object.entries(fields as Record<string, unknown>)) {
      out[k] = Array.isArray(v) ? (v as string[]) : [String(v)];
    }
    return out;
  }
  return null;
}

export type AlertFn = (kind: "success" | "error" | "warning" | "info", title: string, message: string) => void;

function claveNormalizada(clave: string): string {
  // Laravel devuelve claves con índices de arreglo (`redes_sociales.0.url`,
  // `fotos.0`) o corchetes (`redes_sociales[0][url]`): se reducen a la base.
  return clave
    .toLowerCase()
    .replace(/\[\d+\]/g, "")
    .replace(/\.\d+/g, "");
}

/** Orden en que el servicio envió `redes_sociales[]`: posición -> campo del form. */
export type OrdenRedes = Array<{ formKey: string; etiqueta: string }>;

/**
 * Réplica del control de errores de Atracciones para Prestadores/Eventos:
 * marca en rojo los campos que rechazó Laravel y muestra un resumen en español.
 * `mapaClaves` traduce claves del backend (p. ej. `id_tipo_agencia`) a claves
 * del estado `errors` del formulario. Devuelve true si aplicó errores.
 */
export function aplicarErroresBackend(
  err: unknown,
  opts: {
    setErrors: (fn: (prev: Record<string, boolean>) => Record<string, boolean>) => void;
    showAlert: AlertFn;
    /** backendKey (minúsculas) -> formKey. Sin entrada se usa la clave tal cual. */
    mapaClaves?: Record<string, string>;
    /** backendKey (minúsculas) -> etiqueta legible para el resumen. */
    etiquetas?: Record<string, string>;
    /** backendKey (minúsculas) -> id de elemento para scroll/foco. */
    elementos?: Record<string, string>;
    /** Posición de `redes_sociales[N]` -> campo del form (lo adjunta el servicio en `err.ordenRedes`). */
    ordenRedes?: OrdenRedes;
  },
): boolean {
  const fields = extraerCamposError(err);
  if (!fields) return false;
  const orden: OrdenRedes | undefined = opts.ordenRedes ?? (err as any)?.ordenRedes;
  const nuevosErrores: Record<string, boolean> = {};
  const detalles: string[] = [];
  let primerElementoId: string | null = null;
  for (const [clave, lista] of Object.entries(fields)) {
    // `redes_sociales.0.url` -> red exacta (Facebook, Instagram, ...) usando el
    // orden real en que se envió el arreglo, para marcar el input correcto.
    const mRed = clave.match(/^redes_sociales[.\[](\d+)[.\]]\[?(url|id_redes_sociales)\]?$/i);
    if (mRed && orden) {
      const idx = Number(mRed[1]);
      const entrada = orden[idx];
      if (entrada) {
        const texto = traducirMensajeLaravel(lista[0] ?? "");
        detalles.push(`${entrada.etiqueta}: ${texto}`);
        nuevosErrores[entrada.formKey] = true;
        if (!primerElementoId && opts.elementos?.[entrada.formKey]) primerElementoId = opts.elementos[entrada.formKey];
        continue;
      }
    }
    const norm = claveNormalizada(clave);
    const formKey = opts.mapaClaves?.[norm] ?? opts.mapaClaves?.[clave] ?? norm;
    const etiqueta = opts.etiquetas?.[norm] ?? opts.etiquetas?.[clave] ?? norm.replace(/_/g, " ");
    const texto = traducirMensajeLaravel(lista[0] ?? "");
    detalles.push(`${etiqueta}: ${texto}`);
    nuevosErrores[formKey] = true;
    const elId = opts.elementos?.[norm] ?? opts.elementos?.[clave];
    if (!primerElementoId && elId) primerElementoId = elId;
  }
  opts.setErrors((prev) => ({ ...prev, ...nuevosErrores }));
  const resumen = detalles.slice(0, 4).join(" • ");
  opts.showAlert(
    "error",
    "Revisa los campos marcados",
    detalles.length > 4 ? `${resumen} • (+${detalles.length - 4} más)` : resumen || "El servidor rechazó los datos enviados.",
  );
  if (primerElementoId) {
    const id = primerElementoId;
    requestAnimationFrame(() => {
      const el = document.getElementById(id);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      if (el instanceof HTMLElement && ["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(el.tagName)) {
        el.focus({ preventScroll: true });
      }
    });
  }
  return true;
}
