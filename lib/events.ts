"use client";

import { apiUrl as _apiUrl, API_BASE as API_BASE_URL, API_ORIGIN } from "./api";
import { parseMeta, type Paged } from "./pagination";
import { buildListQuery } from "./list-query";

/** Única imagen local cuando el evento no trae foto (sin genéricas externas). */
export const FALLBACK_IMAGES = ["/images/hero-sogamoso.jpg"];

/** Una sola foto para eventos sin portada ni fotos (como Atractivos). */
export const EVENT_FALLBACK_IMAGE = "/images/hero-sogamoso.jpg";

export const FALLBACK_IMAGE = EVENT_FALLBACK_IMAGE;

/** Tipos canonizados (ortografía normalizada). Se mandan verbatim (?tipo= exacto). */
export const EVENT_TIPOS = [
  "Festival Gastronómico",
  "Festival Cultural",
  "Turismo Religioso",
  "Deportivo y Recreativo",
  "Educativo y Académico",
] as const;

/** Filtros ?estado= combinables (server, America/Bogota). */
export const EVENT_ESTADOS = [
  { value: "programado", label: "Programado" },
  { value: "en_curso", label: "En curso" },
  { value: "finalizado", label: "Finalizado" },
  { value: "cancelado", label: "Cancelado" },
  { value: "sin_fecha", label: "Fecha por confirmar" },
] as const;

export type EventEstadoFilter = (typeof EVENT_ESTADOS)[number]["value"];

/** Normaliza un tipo al canónico de EVENT_TIPOS ignorando mayúsculas, tildes y espacios extra. */
export function normalizeTipo(tipo: unknown): string {
  const raw = String(tipo ?? "").trim().replace(/\s+/g, " ")
  if (!raw) return ""
  const fold = (s: string) =>
    s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
  const target = fold(raw)
  const match = (EVENT_TIPOS as readonly string[]).find((t) => fold(t) === target)
  return match ?? raw
}

function extractTipoString(event: Record<string, unknown>): string {
  // El detalle GET /event/{id} puede nombrar el campo distinto al listado
  // (tipo, tipo_evento, categoria...) o traerlo como objeto {nombre}.
  const candidates = [
    event.tipo,
    (event as Record<string, unknown>).tipo_evento,
    (event as Record<string, unknown>).type,
    (event as Record<string, unknown>).categoria,
    (event as Record<string, unknown>).category,
    (event as Record<string, unknown>).nombre_tipo,
  ]
  for (const c of candidates) {
    if (typeof c === "string" && c.trim()) return c.trim()
    if (c && typeof c === "object") {
      const o = c as Record<string, unknown>
      const n = o.nombre ?? o.name ?? o.tipo ?? o.label
      if (typeof n === "string" && n.trim()) return n.trim()
    }
  }
  return "General"
}

export type BackendEvent = {
  id_evento?: string | number;
  id?: string | number;
  nombre?: string;
  descripcion?: string;
  tipo?: string | { nombre?: string; name?: string };
  organizador?: string;
  contacto?: string;
  fecha_inicio?: string;
  fecha_fin?: string;
  asistentes_estimados?: string | number;
  impacto_economico?: string | number;
  estado?: string;
  cancelado?: boolean | number | string;
  motivo_cancelacion?: string | null;
  url_foto?: string;
  observaciones?: string;
  direccion?: string | { direccion?: string; [key: string]: unknown };
  latitud?: string | number;
  longitud?: string | number;
  google_place_id?: string;
  fotos?: Array<{
    id_foto?: string | number;
    id?: string | number;
    url_foto?: string;
    is_portada?: boolean | number | string;
    [key: string]: unknown;
  }>;
  [key: string]: unknown;
};

export type EventStatus = "Programado" | "En curso" | "Finalizado" | "Cancelado" | "Sin fecha";

export type EventRecord = {
  id: string;
  nombre: string;
  descripcion: string;
  tipo: string;
  organizador: string;
  contacto: string;
  fechaInicio: string;
  fechaFin: string;
  asistentesEstimados: string;
  impactoEconomico: string;
  estado: EventStatus;
  observaciones: string;
  direccion: string;
  latitud: string;
  longitud: string;
  googlePlaceId: string;
  imageUrl: string;
  fotos: Array<{ id: string; url: string; is_portada: boolean }>;
  /** URL real de la API (url_foto con prioridad sobre fotos[0]). "" si no hay foto. Sin fallback. */
  urlFotoOriginal: string;
  /** Visibilidad en vitrina (solo la trae el endpoint admin o el shape con el campo) */
  isVisible: boolean;
  /** Cancelación (back): precede a todo; el evento sigue visible con su marca. */
  cancelado: boolean;
  motivoCancelacion: string;
};

export type EventPayload = {
  id_evento?: string;
  nombre: string;
  descripcion: string;
  tipo: string;
  organizador: string;
  contacto: string;
  fechaInicio: string;
  fechaFin: string;
  asistentesEstimados: string;
  impactoEconomico: string;
  observaciones: string;
  direccion: string;
  latitud: string;
  longitud: string;
  googlePlaceId: string;
  fotos?: File[];
  fotosAEliminar?: string[];
  idFotoPortada?: string | number | null;
};

export function isFallbackImage(url: string): boolean {
  return url === EVENT_FALLBACK_IMAGE || FALLBACK_IMAGES.includes(url);
}

/** Día-calendario actual en America/Bogota (YYYY-MM-DD). */
export function bogotaToday(): string {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Bogota",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date());
    const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
    return `${get("year")}-${get("month")}-${get("day")}`;
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function dayOnly(value: unknown): string {
  const s = String(value || "").trim().slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : "";
}

export function isCanceladoFlag(value: unknown): boolean {
  return value === true || value === 1 || value === "1" || String(value).toLowerCase() === "true";
}

/**
 * Prefijo público para nombres sueltos del gestor de archivos
 * (formato slug_uuid.ext). Ajustar si el backend expone otra ruta pública.
 */
export const ARCHIVOS_PUBLIC_PREFIX = "/storage/archivos";

/**
 * Resuelve una ruta de archivo del backend a URL absoluta:
 * - http(s), data:, blob: -> tal cual.
 * - rutas relativas (/storage/..., archivos/...) -> origen de la API + ruta.
 * - nombre suelto (slug_uuid.ext) -> origen + ARCHIVOS_PUBLIC_PREFIX + nombre.
 */
export function backendFileUrl(path: string): string {
  if (!path) return "";
  const raw = path.trim();
  if (/^(https?:)?\/\//i.test(raw) || raw.startsWith("data:") || raw.startsWith("blob:")) {
    return raw;
  }
  if (raw.startsWith("/")) {
    return `${API_ORIGIN}${raw}`;
  }
  return `${API_ORIGIN}${ARCHIVOS_PUBLIC_PREFIX}/${raw.replace(/^\/+/, "")}`;
}

function isDriveUrl(url: string): boolean {
  return /drive\.google\.com|docs\.google\.com|googleusercontent\.com/i.test(url);
}

/**
 * Normaliza la URL de una imagen para <img>:
 * - URLs reales de Drive -> thumbnail de Drive (tamaño `size`).
 * - URLs del backend / rutas relativas / nombres del gestor -> URL absoluta
 *   sin transformar (ya no todo vive en Drive).
 */
export function gdriveUrl(url: string, size = "w1000"): string {
  if (!url) return "";

  if (!isDriveUrl(url)) {
    return backendFileUrl(url);
  }

  let fileId: string | null = null;

  const m1 = url.match(/\/d\/([a-zA-Z0-9_-]{10,})/);
  if (m1) fileId = m1[1];

  if (!fileId) {
    const m2 = url.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
    if (m2) fileId = m2[1];
  }

  if (!fileId) {
    const m3 = url.match(/googleusercontent\.com\/d\/([a-zA-Z0-9_-]{10,})/);
    if (m3) fileId = m3[1];
  }

  if (fileId) {
    return `https://drive.google.com/thumbnail?id=${fileId}&sz=${size}`;
  }

  return backendFileUrl(url);
}

function apiUrl(path: string) {
  return _apiUrl(path);
}

async function readJsonResponse(response: Response) {
  const contentType = response.headers.get("content-type") || "";

  if (!contentType.includes("application/json")) {
    return null;
  }

  return response.json();
}

function getResponseMessage(data: unknown, fallback: string) {
  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;
    const message = record.message || record.error || record.mensaje;

    if (typeof message === "string" && message.trim()) {
      return message;
    }
    // Validación Laravel 400: {success:false, errors:{campo:[...]}}
    if (record.errors && typeof record.errors === "object") {
      const first = Object.values(record.errors as Record<string, unknown>)[0];
      const detail = Array.isArray(first) ? first[0] : first;
      if (typeof detail === "string" && detail.trim()) {
        return typeof message === "string" && message.trim() ? `${message}: ${detail}` : detail;
      }
    }
  }

  return fallback;
}

function extractEventList(data: unknown): BackendEvent[] {
  if (Array.isArray(data)) {
    return data as BackendEvent[];
  }

  if (!data || typeof data !== "object") {
    return [];
  }

  const record = data as Record<string, unknown>;
  const candidates = [record.data, record.events, record.eventos, record.event];
  const list = candidates.find(Array.isArray);

  return Array.isArray(list) ? (list as BackendEvent[]) : [];
}

function extractEvent(data: unknown): BackendEvent | null {
  if (!data || typeof data !== "object") {
    return null;
  }

  const record = data as Record<string, unknown>;
  const candidates = [record.data, record.event, record.evento, record];
  const event = candidates.find(
    (value) => value && typeof value === "object" && !Array.isArray(value),
  );

  return event ? (event as BackendEvent) : null;
}

function normalizeUrl(url: unknown) {
  if (typeof url !== "string" || !url.trim()) {
    return "";
  }

  const cleanUrl = url.trim();

  if (/^https?:\/\//i.test(cleanUrl)) {
    return cleanUrl;
  }

  const origin = API_ORIGIN;
  return `${origin}/${cleanUrl.replace(/^\/+/, "")}`;
}

/**
 * Estado automático por fechas en America/Bogota (el badge sale del server;
 * esto es el fallback cuando el item no trae estado):
 * cancelado (precede a todo) · sin_fecha (sin fechas) · programado (inicio futuro)
 * · en_curso (dentro del rango; fin nulo = abierto) · finalizado (fin pasado).
 */
export function normalizeStatus(
  value: unknown,
  fechaInicio?: string,
  fechaFin?: string,
  cancelado?: unknown,
): EventStatus {
  if (isCanceladoFlag(cancelado)) return "Cancelado";
  const raw = String(value || "").toLowerCase().trim();
  if (raw === "cancelado" || raw.includes("cancel")) return "Cancelado";
  if (raw === "sin_fecha" || raw === "sin fecha") return "Sin fecha";
  // Valores legacy con espacio ("En curso") se respetan si vienen del server.
  if (raw === "finalizado" || raw.includes("final")) return "Finalizado";
  if (raw === "en_curso" || raw === "en curso" || raw.includes("curso")) return "En curso";
  if (raw === "programado") return "Programado";

  const start = dayOnly(fechaInicio);
  const end = dayOnly(fechaFin);
  if (!start && !end) return "Sin fecha";
  const today = bogotaToday();
  if (end && end < today) return "Finalizado";
  if (start && start > today) return "Programado";
  if (start && end && start <= today && today <= end) return "En curso";
  if (start && !end && start <= today) return "En curso";
  if (start && !end) return "Programado";
  return "Programado";
}

function getAddress(value: BackendEvent["direccion"]) {
  if (typeof value === "string") {
    return value;
  }

  if (value && typeof value === "object" && typeof value.direccion === "string") {
    return value.direccion;
  }

  return "Sogamoso, Boyaca";
}

function isPortadaFlag(value: unknown): boolean {
  return value === true || value === 1 || value === "1";
}

export function mapBackendEvent(event: BackendEvent, index = 0): EventRecord {
  const fotos = (event.fotos || [])
    .map((foto) => ({
      id: String(foto.id_foto ?? foto.id ?? foto.url_foto ?? ""),
      url: normalizeUrl(foto.url_foto),
      is_portada: isPortadaFlag(foto.is_portada),
    }))
    .filter((foto) => foto.url);

  // Prioridad: url_foto top-level de la API sobre fotos[].portada (como Atractivos).
  // Si la portada top-level no viene en fotos[], se inyecta como sintética (id -1).
  const topUrl = normalizeUrl(event.url_foto);
  if (topUrl && !fotos.some((f) => f.url === topUrl)) {
    fotos.unshift({ id: "-1", url: topUrl, is_portada: true });
  }
  if (topUrl && !fotos.some((f) => f.is_portada)) {
    const found = fotos.find((f) => f.url === topUrl);
    if (found) found.is_portada = true;
  }
  const portada = fotos.find((f) => f.is_portada) || fotos[0];
  const rawUrl = topUrl || portada?.url || "";
  const imageUrl = rawUrl || "";
  const fechaInicio = String(event.fecha_inicio || "");
  const fechaFin = String(event.fecha_fin || "");
  const cancelado = isCanceladoFlag(event.cancelado);

  const rawVisible = (event as Record<string, unknown>).is_visible ?? (event as Record<string, unknown>).isvisible;

  // La ubicación vive en la relación `direccion` (DireccionGoogle): el detalle
  // GET /event/{id} la trae anidada y sin top-level. Se eleva aquí para que el
  // formulario de edición (y el mapa público) reciban el pin existente.
  const dirObj = event.direccion && typeof event.direccion === "object"
    ? (event.direccion as Record<string, unknown>)
    : null;
  const latitud = String(event.latitud ?? dirObj?.latitud ?? dirObj?.lat ?? "");
  const longitud = String(event.longitud ?? dirObj?.longitud ?? dirObj?.lng ?? dirObj?.lon ?? "");

  return {
    id: String(event.id_evento || event.id || ""),
    nombre: String(event.nombre || "Evento sin nombre"),
    descripcion: String(event.descripcion || ""),
    tipo: normalizeTipo(extractTipoString(event as unknown as Record<string, unknown>)),
    organizador: String(event.organizador || ""),
    contacto: String(event.contacto || ""),
    fechaInicio,
    fechaFin,
    asistentesEstimados: String(event.asistentes_estimados ?? ""),
    impactoEconomico: String(event.impacto_economico ?? ""),
    estado: normalizeStatus(event.estado, fechaInicio, fechaFin, cancelado),
    observaciones: String(event.observaciones || ""),
    direccion: getAddress(event.direccion),
    latitud,
    longitud,
    googlePlaceId: String(event.google_place_id || ""),
    imageUrl,
    fotos,
    urlFotoOriginal: rawUrl,
    isVisible: rawVisible === undefined ? true : rawVisible === true || rawVisible === 1 || rawVisible === "1",
    cancelado,
    motivoCancelacion: String(event.motivo_cancelacion ?? ""),
  };
}

export async function getEvents(opts?: { page?: number; perPage?: number; search?: string; tipo?: string; estado?: string }): Promise<Paged<EventRecord>> {
  const page = Math.max(Math.floor(Number(opts?.page) || 1), 1);
  const perPage = Math.min(Math.max(Math.floor(Number(opts?.perPage) || 15), 1), 50);
  // Contrato B — search en nombre/descripcion/organizador + ?tipo= + ?estado=. Pública: NUNCA is_visible.
  const qs = buildListQuery({ page, perPage, search: opts?.search, filters: { tipo: opts?.tipo, estado: opts?.estado } });
  const response = await fetch(apiUrl(`/event${qs}`), {
    headers: { Accept: "application/json" },
  });
  const data = await readJsonResponse(response);

  if (!response.ok) {
    throw new Error(getResponseMessage(data, "No se pudieron cargar los eventos."));
  }

  return {
    data: extractEventList(data).map((e, i) => mapBackendEvent(e, i)),
    meta: parseMeta(data, page, perPage),
  };
}

/**
 * Todos los eventos públicos (vitrina, sin filtros) para el carrusel y el
 * banner de próximos: deben considerar SIEMPRE el catálogo completo, no la
 * página actual del listado. Recorre páginas de 50 (tope 40).
 */
export async function fetchAllPublicEvents(): Promise<EventRecord[]> {
  const all: EventRecord[] = [];
  let page = 1;
  const MAX_PAGES = 40;
  for (;;) {
    const paged = await getEvents({ page, perPage: 50 });
    all.push(...paged.data);
    if (paged.data.length === 0 || page >= paged.meta.last_page || page >= MAX_PAGES) break;
    page += 1;
  }
  return all;
}

/**
 * Todos los IDs de evento (admin, sin filtro de visibilidad) para calcular el
 * consecutivo global: el sugerido al crear es uno más que el último registrado,
 * no el máximo de la página actual. Recorre páginas de 50 (tope 40).
 */
export async function fetchAllEventIds(): Promise<string[]> {
  const { getAuthHeaders } = await import("./api");
  const ids: string[] = [];
  let page = 1;
  const MAX_PAGES = 40;
  for (;;) {
    const qs = buildListQuery({ page, perPage: 50 });
    const response = await fetch(apiUrl(`/admin/event${qs}`), {
      headers: { Accept: "application/json", ...getAuthHeaders() },
    });
    if (!response.ok) break;
    const data = await readJsonResponse(response);
    const list = extractEventList(data);
    for (const e of list) {
      const id = String(e.id_evento ?? e.id ?? "");
      if (id) ids.push(id);
    }
    const meta = parseMeta(data, page, 50);
    if (page >= meta.last_page || page >= MAX_PAGES) break;
    page += 1;
  }
  return ids;
}

export async function getEventById(id: string) {
  const { getAuthHeaders } = await import("./api");
  const response = await fetch(apiUrl(`/event/${encodeURIComponent(id)}`), {
    headers: { Accept: "application/json", ...getAuthHeaders() },
  });
  const data = await readJsonResponse(response);

  if (!response.ok) {
    throw new Error(getResponseMessage(data, "No se pudo cargar el evento."));
  }

  const event = extractEvent(data);
  return event ? mapBackendEvent(event) : null;
}

/**
 * Lista admin: GET /admin/event (con token + permiso del módulo Eventos,
 * trae visibles y ocultos + contacto e is_visible). Acepta
 * ?is_visible=true|false y ?page&per_page. Sin token: 401.
 * Fallback a vitrina pública solo si el backend no expone /admin/* (404/405).
 */
export async function getAdminEvents(opts?: { isVisible?: boolean; page?: number; perPage?: number; search?: string; tipo?: string; estado?: string }): Promise<Paged<EventRecord>> {
  const { getAuthHeaders } = await import("./api");

  const page = Math.max(Math.floor(Number(opts?.page) || 1), 1);
  const perPage = Math.min(Math.max(Math.floor(Number(opts?.perPage) || 15), 1), 50);
  // Contrato B + solo admin acepta ?is_visible=true|false. ?estado= combinable.
  const qs = buildListQuery({ page, perPage, isVisible: opts?.isVisible, search: opts?.search, filters: { tipo: opts?.tipo, estado: opts?.estado } });

  try {
    const adminResponse = await fetch(apiUrl(`/admin/event${qs}`), {
      headers: { Accept: "application/json", ...getAuthHeaders() },
    });

    if (adminResponse.ok) {
      const adminData = await readJsonResponse(adminResponse);
      return {
        data: extractEventList(adminData).map((e, i) => mapBackendEvent(e, i)),
        meta: parseMeta(adminData, page, perPage),
      };
    }
    if (adminResponse.status === 401) {
      throw new Error("Sesión expirada o sin permiso del módulo Eventos (401).");
    }
    if (adminResponse.status !== 404 && adminResponse.status !== 405) {
      const errData = await readJsonResponse(adminResponse);
      throw new Error(getResponseMessage(errData, "No se pudieron cargar los eventos."));
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes("401")) throw err;
    if (err instanceof Error && err.message.includes("No se pudieron cargar")) throw err;
    // Sin red hacia /admin/event: se usa la vitrina pública
  }

  return getEvents({ page, perPage, search: opts?.search, tipo: opts?.tipo, estado: opts?.estado });
}

/**
 * Switch Estado del panel: PATCH /event/{id}/visibility
 * Body {is_visible: bool}. Responde {success, data:{id_evento, is_visible}}.
 */
export async function toggleEventVisibility(id: string, isVisible: boolean) {
  const { getAuthHeaders } = await import("./api");
  const headers = { Accept: "application/json", ...getAuthHeaders() };

  const patchResponse = await fetch(apiUrl(`/event/${encodeURIComponent(id)}/visibility`), {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify({ is_visible: isVisible }),
  });
  const patchData = await readJsonResponse(patchResponse);
  if (!patchResponse.ok || (patchData && typeof patchData === "object" && (patchData as Record<string, unknown>).success === false)) {
    throw new Error(getResponseMessage(patchData, "No se pudo cambiar la visibilidad del evento."));
  }
  return patchData;
}

/**
 * Cancelar / reactivar: PATCH /api/event/{id}/cancel (Bearer + permiso Eventos).
 * Cancelar: {cancelado: true, motivo_cancelacion}. Reactivar: {cancelado: false}
 * (sin motivo limpia el anterior). El cancelado sigue visible con su marca.
 */
export async function cancelEvent(id: string, opts: { cancelado: boolean; motivo?: string }) {
  const { getAuthHeaders } = await import("./api");
  const headers = { Accept: "application/json", ...getAuthHeaders() };
  const body: Record<string, unknown> = { cancelado: opts.cancelado };
  if (opts.cancelado) {
    body.motivo_cancelacion = (opts.motivo || "").trim();
  }
  const response = await fetch(apiUrl(`/event/${encodeURIComponent(id)}/cancel`), {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
  const data = await readJsonResponse(response);
  if (!response.ok || (data && typeof data === "object" && (data as Record<string, unknown>).success === false)) {
    throw new Error(getResponseMessage(data, opts.cancelado ? "No se pudo cancelar el evento." : "No se pudo reactivar el evento."));
  }
  return data;
}

function appendEventPayload(formData: FormData, payload: EventPayload, isUpdate: boolean) {
  // Doc API Evento §4-5 (multipart):
  // - Crear: id_evento requerido (PK manual, máx 15); fotos[] (la 1ª queda portada).
  // - Actualizar: id_evento NO viaja (inmutable; si difiere → 422); nuevas_fotos[] +
  //   fotos_a_eliminar[] + id_foto_portada (debe pertenecer y no ir en eliminar).
  // - Sin url_foto ni estado: no existen en el contrato.
  if (!isUpdate && payload.id_evento) {
    formData.append("id_evento", payload.id_evento);
  }
  formData.append("nombre", payload.nombre);
  formData.append("descripcion", payload.descripcion);
  formData.append("tipo", payload.tipo);
  formData.append("organizador", payload.organizador);
  formData.append("contacto", payload.contacto);
  formData.append("fecha_inicio", payload.fechaInicio);
  formData.append("fecha_fin", payload.fechaFin);
  formData.append("asistentes_estimados", payload.asistentesEstimados || "0");
  formData.append("impacto_economico", payload.impactoEconomico || "0");
  formData.append("observaciones", payload.observaciones);
  formData.append("direccion", payload.direccion);
  formData.append("latitud", payload.latitud);
  formData.append("longitud", payload.longitud);
  formData.append("google_place_id", payload.googlePlaceId);

  payload.fotos?.forEach((foto) => {
    formData.append(isUpdate ? "nuevas_fotos[]" : "fotos[]", foto);
  });

  const eliminar = (payload.fotosAEliminar || []).map(String).filter((s) => s !== "" && s !== "-1");
  eliminar.forEach((fotoId) => {
    formData.append("fotos_a_eliminar[]", fotoId);
  });

  // id_foto_portada solo si es foto existente real y no va a eliminarse (sintética -1 = url_foto top-level).
  const portada = payload.idFotoPortada !== undefined && payload.idFotoPortada !== null ? String(payload.idFotoPortada) : "";
  if (portada !== "" && portada !== "-1" && !eliminar.includes(portada)) {
    formData.append("id_foto_portada", portada);
  }

  // Nota: Eventos no maneja redes sociales (el back no las expone para este módulo).
}

export async function createEvent(payload: EventPayload) {
  const { getAuthHeaders } = await import("./api");
  // Spec: id_evento VARCHAR(15) manual requerido (EV-XXX consecutivo). Sin fallback de
  // timestamp: medía 17 caracteres y el backend lo rechaza por max:15.
  if (!payload.id_evento?.trim()) {
    throw new Error("El ID del evento (EV-XXX) es obligatorio.");
  }
  const formData = new FormData();
  appendEventPayload(formData, payload, false);

  const response = await fetch(apiUrl("/event/register"), {
    method: "POST",
    headers: { Accept: "application/json", ...getAuthHeaders() },
    body: formData,
  });
  const data = await readJsonResponse(response);

  if (!response.ok) {
    const msg = getResponseMessage(data, "No se pudo crear el evento.");
    const err = new Error(response.status === 400 ? `400 ${msg}` : msg) as Error & { status?: number; data?: unknown };
    err.status = response.status;
    (err as any).data = data;
    const fields = (data as any)?.errors;
    if (fields && typeof fields === "object" && Object.keys(fields).length > 0) {
      (err as any).fields = fields;
    }
    throw err;
  }

  return data;
}

export async function updateEvent(id: string, payload: EventPayload) {
  const { getAuthHeaders } = await import("./api");
  const formData = new FormData();
  formData.append("_method", "PUT");
  appendEventPayload(formData, payload, true);

  const response = await fetch(apiUrl(`/event/${encodeURIComponent(id)}`), {
    method: "POST",
    headers: { Accept: "application/json", ...getAuthHeaders() },
    body: formData,
  });
  const data = await readJsonResponse(response);

  if (!response.ok) {
    const msg = getResponseMessage(data, "No se pudo actualizar el evento.");
    const err = new Error(response.status === 400 ? `400 ${msg}` : msg) as Error & { status?: number; data?: unknown };
    (err as any).status = response.status;
    (err as any).data = data;
    const fields = (data as any)?.errors;
    if (fields && typeof fields === "object" && Object.keys(fields).length > 0) {
      (err as any).fields = fields;
    }
    throw err;
  }

  return data;
}

export async function deleteEvent(id: string) {
  const { getAuthHeaders } = await import("./api");
  const response = await fetch(apiUrl(`/event/${encodeURIComponent(id)}`), {
    method: "DELETE",
    headers: { Accept: "application/json", ...getAuthHeaders() },
  });
  const data = await readJsonResponse(response);

  if (!response.ok) {
    throw new Error(getResponseMessage(data, "No se pudo eliminar el evento."));
  }

  return data;
}
