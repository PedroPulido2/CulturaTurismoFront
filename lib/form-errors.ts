"use client";

import { RED_SOCIAL_IDS } from "./redes-sociales";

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

/** Si la clave trae índice (fotos.2) y la etiqueta es genérica de grupo,
 * precisa cuál elemento falló: "Galería (foto 2)". */
function etiquetaConIndice(norm: string, etiqueta: string, clave: string): string {
  const m = String(clave).match(/[.\[](\d+)(?:[\].]|$)/);
  if (!m) return etiqueta;
  if (/^(fotos?|nuevas_fotos|imagen(es)?|galeria|archivos?)$/.test(norm)) {
    return `${etiqueta} (foto ${Number(m[1]) + 1})`;
  }
  return etiqueta;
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

/** Etiquetas legibles para las claves más comunes del backend y del front. */
const ETIQUETAS_CAMPOS: Record<string, string> = {
  id: "ID", id_servicio_cultural: "ID", id_atractivo_turistico: "ID",
  id_evento: "ID del evento", id_hotel: "ID", id_restaurante: "ID",
  id_agencia: "ID", id_guia: "ID",
  nombre: "Nombre", nombre_artistico: "Nombre artístico",
  tipo: "Tipo", tipo_servicio: "Tipo de servicio",
  celular: "Celular", telefono: "Teléfono", whatsapp: "WhatsApp",
  correo: "Correo", correo_publicar: "Correo visible",
  contacto: "Contacto", nombre_contacto: "Contacto",
  direccion: "Dirección", latitud: "Ubicación en el mapa", longitud: "Ubicación en el mapa",
  descripcion: "Descripción", observaciones: "Observaciones",
  biografia: "Biografía", reconocimientos: "Reconocimientos",
  organizador: "Organizador", principales_atractivos: "Atractivos principales",
  asociacion: "Asociación", rango_anios_experiencia: "Experiencia", idiomas: "Idiomas",
  id_tipo_agencia: "Tipo de agencia", id_tipo_cocina: "Tipo de cocina",
  id_especialidad: "Especialidad", id_disponibilidad: "Disponibilidad",
  id_tipo_publico: "Público objetivo", id_area_artistica: "Área artística",
  id_tipo_perfil_sc: "Tipo de perfil", id_tipo_servicio: "Tipo de servicio",
  id_publico_dirigido: "Público objetivo",
  id_redes_sociales: "Red social",
  fotos: "Fotos", nuevas_fotos: "Fotos", fotos_a_eliminar: "Fotos a eliminar",
  id_foto_portada: "Foto de portada",
  redes_sociales: "Redes sociales",
  fecha_inicio: "Fecha de inicio", fecha_fin: "Fecha de fin",
  asistentes_estimados: "Asistentes estimados", asistentes_reales: "Asistentes reales",
  impacto_economico: "Impacto económico",
  rnt: "RNT", nit: "NIT", n_cedula: "Cédula",
  num_tarjeta_profesional: "Tarjeta profesional",
  n_empleados_asociados: "N.º de empleados",
  representante_legal: "Representante legal",
  destinos_principales: "Destinos principales",
  n_habitaciones_totales: "Habitaciones",
  calificacion_salud: "Concepto sanitario",
  especialidad_turistica: "Especialidad turística",
  instagram: "Instagram", facebook: "Facebook",
  sitio_web: "Sitio web", web: "Sitio web",
  is_visible: "Visibilidad", cancelado: "Cancelación",
  motivo_cancelacion: "Motivo de cancelación",
  estado: "Estado", precio: "Precio", horario: "Horario",
  categoria: "Categoría", precio_entrada: "Precio",
};

/**
 * Etiqueta legible para cualquier clave del backend (`fotos.0`,
 * `redes_sociales.2.url`, `id_tipo_servicio`...). Los índices se vuelven
 * "N.º N" en lenguaje humano (Foto 2, Red social 3).
 */
export function etiquetaCampoBackend(clave: string): string {
  const original = String(clave);
  const mIdx = original.match(/[.\[](\d+)(?:[\].]|$)/);
  const idx = mIdx ? Number(mIdx[1]) : null;
  // Base sin índices ni subcampos: redes_sociales.0.url -> redes_sociales
  const sinIndices = original.toLowerCase().replace(/\[\d+\]/g, "").replace(/\.\d+/g, "");
  const raiz = sinIndices.split(".")[0];
  const claveDict = ETIQUETAS_CAMPOS[raiz] !== undefined ? raiz : sinIndices;
  const etiquetaBase =
    ETIQUETAS_CAMPOS[claveDict] ??
    claveDict.replace(/[_.]/g, " ").replace(/^\w/, (c) => c.toUpperCase());
  if (idx === null || idx === undefined) return etiquetaBase;
  const n = idx + 1;
  if (raiz === "fotos" || raiz === "nuevas_fotos") return `Foto ${n}`;
  if (raiz === "redes_sociales") return `Red social ${n}`;
  return `${etiquetaBase} ${n}`;
}

/** Traduce un mensaje suelto del servidor (sin `fields`) a español no técnico. */
export function traducirMensajeServidor(mensaje: unknown): string {
  let m = String(mensaje ?? "").trim();
  if (!m) return "Ocurrió un error en el servidor.";
  // Quita prefijos de estado que agrega el front ("400 ...", "422 ...").
  m = m.replace(/^\s*(400|401|403|404|409|422|429|500|502|503)\s+/, "").trim();
  if (!m) return "Ocurrió un error en el servidor.";
  // Sufijo de conteo de Laravel: "(and 2 more errors)" -> "(y 2 más)".
  m = m.replace(/\(and (\d+) more errors?\)\s*\.?$/i, "(y $1 más)");
  // Mensaje genérico de validación fallida (422 sin campo).
  if (/^the given data (was|is) invalid\.?$/i.test(m)) return "Los datos enviados no son válidos.";
  // Fallos de red del fetch (sin respuesta del servidor).
  if (/failed to fetch|network\s?error|load failed|network request failed|fetch failed/i.test(m)) {
    return "No se pudo conectar con el servidor. Revisa tu conexión a internet.";
  }

  // Forma típica de validación: "The <campo> [field] <regla>".
  const conCampo =
    m.match(/^the\s+selected\s+([\w.\[\]-]+)\s+(.+)$/i) ||
    m.match(/^the\s+([\w.\[\]-]+?)(?:\s+field)?\s+(must be|must not be|may not be|has already been|is|are|failed)(.*)$/i);
  let etiqueta = "";
  let resto = m;
  if (conCampo) {
    const crudo = String(conCampo[1] ?? "").toLowerCase();
    etiqueta = /^datas?$/.test(crudo) ? "" : etiquetaCampoBackend(conCampo[1]);
    resto = `${conCampo[2]}${conCampo[3] ?? ""}`.trim();
  }
  const r = resto;
  let match: RegExpMatchArray | null;
  const traducido =
    /must be an image\.?$/i.test(r) ? "el archivo no es una imagen válida"
    : (match = r.match(/must be a file of type:\s*(.+?)\.?$/i))
      ? `el formato no está permitido (solo se aceptan: ${formatearListaFormatos(match[1])})`
      : (match = r.match(/must be one of the following types:\s*(.+?)\.?$/i))
        ? `el formato no está permitido (solo se aceptan: ${formatearListaFormatos(match[1])})`
        : (match = r.match(/must not be greater than (\d+) characters\.?$/i)) ? `supera el máximo permitido de ${match[1]} caracteres`
        : (match = r.match(/may not be greater than (\d+)\s*(kilobytes?|kb|characters?)\.?$/i)) ? `supera el tamaño máximo permitido (${formatearTamano(Number(match[1]), match[2])})`
        : /must be an integer\.?|must be numeric\.?|must be a number\.?/i.test(r) ? "debe ser un valor numérico"
        : /has already been taken\.?/i.test(r) ? "ya está en uso, elige otro valor"
        : /must be a valid email( address)?\.?/i.test(r) ? "no es un correo válido"
        : /must be a valid date\.?/i.test(r) ? "no es una fecha válida"
        : /must be a file\.?/i.test(r) ? "el archivo no es válido"
        : /failed to upload\.?/i.test(r) ? "no se pudo subir el archivo (revisa el tamaño máximo permitido)"
        : /is required\.?$/i.test(r) || /\bfield is required\.?$/i.test(r) ? "es obligatorio"
        : /^is invalid\.?$/i.test(r) ? "tiene un valor no válido"
        : /must be true or false\.?|must be a boolean\.?/i.test(r) ? "tiene un valor no válido"
        : /must be a string\.?/i.test(r) ? "debe ser texto"
        : /must be an array\.?/i.test(r) ? "tiene un formato no válido"
        : /the .* is invalid\.?|selected .* is invalid\.?/i.test(r) ? "tiene un valor no válido"
        : null;
  if (traducido) return etiqueta ? `${etiqueta}: ${traducido}` : traducido;
  // Sin patrón conocido: intenta la traducción por fragmentos; si no cambia nada, devuelve el original.
  const porFragmentos = traducirMensajeLaravel(m);
  if (porFragmentos !== m) return porFragmentos;
  return m || "Ocurrió un error en el servidor.";
}

/** "jpeg, png, jpg" -> "jpeg, png o jpg". */
function formatearListaFormatos(lista: string): string {
  const partes = lista.split(",").map((s) => s.trim().replace(/\.$/, "").replace(/^(?:file of type:?|the following types:?)/i, "").trim()).filter(Boolean);
  if (partes.length === 0) return "jpg, png o webp";
  if (partes.length === 1) return partes[0];
  return `${partes.slice(0, -1).join(", ")} o ${partes[partes.length - 1]}`;
}

/** 5120 kilobytes -> "5 MB"; si no es exacto, deja "N KB". */
function formatearTamano(cantidad: number, unidad: string): string {
  const u = (unidad || "").toLowerCase();
  if ((u.startsWith("kilo") || u === "kb") && cantidad >= 1024 && cantidad % 1024 === 0) {
    return `${cantidad / 1024} MB`;
  }
  if (u.startsWith("kilo") || u === "kb") return `${cantidad} KB`;
  return `${cantidad} ${unidad || ""}`.trim();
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

/** Orden en que el servicio envió `redes_sociales[]`: posición -> campo(s) del form. */
export type OrdenRedes = Array<{ formKey?: string; formKeys?: string[]; etiqueta: string }>;

/** Resuelve qué input corresponde a cada posición de `redes_sociales[]` según su id. */
export function ordenRedesDesdeIds(ids: Array<number | string | null | undefined>): OrdenRedes {
  const porId: Record<number, { formKeys: string[]; etiqueta: string }> = {
    [RED_SOCIAL_IDS.FACEBOOK]: { formKeys: ["facebook"], etiqueta: "Facebook" },
    [RED_SOCIAL_IDS.INSTAGRAM]: { formKeys: ["instagram"], etiqueta: "Instagram" },
    [RED_SOCIAL_IDS.WHATSAPP]: { formKeys: ["whatsapp"], etiqueta: "WhatsApp" },
    [RED_SOCIAL_IDS.WEBSITE]: { formKeys: ["website", "web"], etiqueta: "Sitio web" },
  };
  return ids.map((id) => {
    const entrada = porId[Number(id)];
    if (entrada) return { formKey: entrada.formKeys[0], formKeys: entrada.formKeys, etiqueta: entrada.etiqueta };
    return { formKey: `red_${String(id ?? "?")}`, etiqueta: `Red social (id ${String(id ?? "?")})` };
  });
}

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
        const claves = [...(entrada.formKeys ?? []), ...(entrada.formKey ? [entrada.formKey] : [])];
        if (claves.length === 0) claves.push(claveNormalizada(clave));
        for (const fk of claves) nuevosErrores[fk] = true;
        if (!primerElementoId) {
          for (const fk of claves) {
            if (opts.elementos?.[fk]) { primerElementoId = opts.elementos[fk]; break }
          }
        }
        continue;
      }
      // Sin entrada registrada para ese índice: igual se nombra la red por posición.
      const texto = traducirMensajeLaravel(lista[0] ?? "");
      detalles.push(`${etiquetaCampoBackend(clave)}: ${texto}`);
      nuevosErrores[claveNormalizada(clave)] = true;
      continue;
    }
    const norm = claveNormalizada(clave);
    const formKey = opts.mapaClaves?.[norm] ?? opts.mapaClaves?.[clave] ?? norm;
    const etiquetaExplicita = opts.etiquetas?.[norm] ?? opts.etiquetas?.[clave];
    // Etiqueta explícita del formulario (+ "Galería (foto 2)" si hay índice)
    // o etiqueta genérica en español ("Foto 2", "Red social 1"...).
    const etiqueta = etiquetaExplicita
      ? etiquetaConIndice(norm, etiquetaExplicita, clave)
      : etiquetaCampoBackend(clave);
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
