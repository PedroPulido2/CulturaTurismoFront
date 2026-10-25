"use client";

import { apiUrl as _apiUrl, API_BASE as API_BASE_URL, API_ORIGIN } from "./api";
import { parseMeta, type Paged } from "./pagination";
import { buildListQuery } from "./list-query";

export const FALLBACK_IMAGES = [
  "https://images.unsplash.com/photo-1533174072545-7a4b6ad7a6c3?w=800&h=1000&fit=crop", // Festividad dorada / ámbar
  "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=800&h=1000&fit=crop", // Concierto rojo vino / borgoña
  "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=800&h=1000&fit=crop", // Luces neón violeta / púrpura
  "https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?w=800&h=1000&fit=crop", // Parque verde esmeralda / naturaleza
  "https://images.unsplash.com/photo-1501281668745-f7f57925c3b4?w=800&h=1000&fit=crop", // Festival nocturno azul medianoche
  "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=800&h=1000&fit=crop", // Noche cálida ocre / dorada
  "https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=800&h=1000&fit=crop", // Carnaval cultural carmesí
  "https://images.unsplash.com/photo-1506157786151-b8491531f063?w=800&h=1000&fit=crop", // Atardecer turquesa y naranja
];

export const FALLBACK_IMAGE = FALLBACK_IMAGES[0];

export type BackendEvent = {
  id_evento?: string | number;
  id?: string | number;
  nombre?: string;
  descripcion?: string;
  tipo?: string;
  organizador?: string;
  contacto?: string;
  fecha_inicio?: string;
  fecha_fin?: string;
  asistentes_estimados?: string | number;
  impacto_economico?: string | number;
  estado?: string;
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
    [key: string]: unknown;
  }>;
  [key: string]: unknown;
};

export type EventStatus = "Programado" | "En curso" | "Finalizado";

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
  fotos: Array<{ id: string; url: string }>;
  /** URL real de la API (url_foto con prioridad sobre fotos[0]). "" si no hay foto. Sin fallback. */
  urlFotoOriginal: string;
  /** Visibilidad en vitrina (solo la trae el endpoint admin o el shape con el campo) */
  isVisible: boolean;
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
  estado: string;
  observaciones: string;
  direccion: string;
  latitud: string;
  longitud: string;
  googlePlaceId: string;
  urlFoto?: File | string | null;
  fotos?: File[];
  fotosAEliminar?: string[];
  idFotoPortada?: string | number | null;
  redesSociales?: Array<{ id_redes_sociales?: number | string; url: string }>;
};

export function isFallbackImage(url: string): boolean {
  return FALLBACK_IMAGES.includes(url);
}

export function gdriveUrl(url: string): string {
  if (!url) return "";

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
    return `https://drive.google.com/thumbnail?id=${fileId}&sz=w1000`;
  }

  return url;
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

    if (typeof message === "string") {
      return message;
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

function normalizeStatus(value: unknown, fechaInicio?: string, fechaFin?: string): EventStatus {
  const status = String(value || "").toLowerCase();

  if (status.includes("final")) {
    return "Finalizado";
  }

  if (status.includes("curso") || status.includes("activo")) {
    return "En curso";
  }

  const today = new Date();
  const start = fechaInicio ? new Date(fechaInicio) : null;
  const end = fechaFin ? new Date(fechaFin) : null;

  if (end && !Number.isNaN(end.getTime()) && end < today) {
    return "Finalizado";
  }

  if (
    start &&
    end &&
    !Number.isNaN(start.getTime()) &&
    !Number.isNaN(end.getTime()) &&
    start <= today &&
    end >= today
  ) {
    return "En curso";
  }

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

export function mapBackendEvent(event: BackendEvent, index = 0): EventRecord {
  const fotos = (event.fotos || [])
    .map((foto) => ({
      id: String(foto.id_foto || foto.id || foto.url_foto || ""),
      url: normalizeUrl(foto.url_foto),
    }))
    .filter((foto) => foto.url);

  // Prioridad: url_foto top-level de la API sobre fotos[0].url_foto
  // Admin: "" = sin foto -> placeholder (como Atractivos). La vitrina pública hace fallback local.
  const topUrl = normalizeUrl(event.url_foto);
  const galleryUrl = fotos[0]?.url || "";
  const rawUrl = topUrl || galleryUrl || "";
  const imageUrl = rawUrl || "";
  const fechaInicio = String(event.fecha_inicio || "");
  const fechaFin = String(event.fecha_fin || "");

  const rawVisible = (event as Record<string, unknown>).is_visible ?? (event as Record<string, unknown>).isvisible;

  return {
    id: String(event.id_evento || event.id || ""),
    nombre: String(event.nombre || "Evento sin nombre"),
    descripcion: String(event.descripcion || ""),
    tipo: String(event.tipo || "General"),
    organizador: String(event.organizador || ""),
    contacto: String(event.contacto || ""),
    fechaInicio,
    fechaFin,
    asistentesEstimados: String(event.asistentes_estimados || ""),
    impactoEconomico: String(event.impacto_economico || ""),
    estado: normalizeStatus(event.estado, fechaInicio, fechaFin),
    observaciones: String(event.observaciones || ""),
    direccion: getAddress(event.direccion),
    latitud: String(event.latitud || ""),
    longitud: String(event.longitud || ""),
    googlePlaceId: String(event.google_place_id || ""),
    imageUrl,
    fotos,
    urlFotoOriginal: rawUrl,
    isVisible: rawVisible === undefined ? true : rawVisible === true || rawVisible === 1 || rawVisible === "1",
  };
}

export async function getEvents(opts?: { page?: number; perPage?: number; search?: string; tipo?: string }): Promise<Paged<EventRecord>> {
  const page = Math.max(Math.floor(Number(opts?.page) || 1), 1);
  const perPage = Math.min(Math.max(Math.floor(Number(opts?.perPage) || 15), 1), 50);
  // Contrato B — search en nombre/descripcion/organizador + ?tipo=. Pública: NUNCA is_visible.
  const qs = buildListQuery({ page, perPage, search: opts?.search, filters: { tipo: opts?.tipo } });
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
export async function getAdminEvents(opts?: { isVisible?: boolean; page?: number; perPage?: number; search?: string; tipo?: string }): Promise<Paged<EventRecord>> {
  const { getAuthHeaders } = await import("./api");

  const page = Math.max(Math.floor(Number(opts?.page) || 1), 1);
  const perPage = Math.min(Math.max(Math.floor(Number(opts?.perPage) || 15), 1), 50);
  // Contrato B + solo admin acepta ?is_visible=true|false.
  const qs = buildListQuery({ page, perPage, isVisible: opts?.isVisible, search: opts?.search, filters: { tipo: opts?.tipo } });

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

  return getEvents({ page, perPage, search: opts?.search, tipo: opts?.tipo });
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

function appendEventPayload(formData: FormData, payload: EventPayload, isUpdate: boolean) {
  // id_evento string único requerido al crear (doc sección 4, ya no existe codigo)
  if (payload.id_evento) {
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
  formData.append("estado", payload.estado);
  formData.append("observaciones", payload.observaciones);
  formData.append("direccion", payload.direccion);
  formData.append("latitud", payload.latitud);
  formData.append("longitud", payload.longitud);
  formData.append("google_place_id", payload.googlePlaceId);

  if (payload.urlFoto) {
    formData.append("url_foto", payload.urlFoto);
  }

  payload.fotos?.forEach((foto) => {
    formData.append(isUpdate ? "nuevas_fotos[]" : "fotos[]", foto);
  });

  payload.fotosAEliminar?.forEach((fotoId) => {
    formData.append("fotos_a_eliminar[]", fotoId);
  });

  if (payload.idFotoPortada !== undefined && payload.idFotoPortada !== null && String(payload.idFotoPortada) !== "") {
    formData.append("id_foto_portada", String(payload.idFotoPortada));
  }

  payload.redesSociales?.forEach((rs, index) => {
    if (rs?.url) {
      formData.append(`redes_sociales[${index}][id_redes_sociales]`, String(rs.id_redes_sociales ?? ""));
      formData.append(`redes_sociales[${index}][url]`, rs.url);
    }
  });
}

export async function createEvent(payload: EventPayload) {
  const { getAuthHeaders } = await import("./api");
  // Spec: id_evento VARCHAR(15) manual requerido (EVT-XXX consecutivo). Sin fallback de
  // timestamp: medía 17 caracteres y el backend lo rechaza por max:15.
  if (!payload.id_evento?.trim()) {
    throw new Error("El ID del evento (EVT-XXX) es obligatorio.");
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
    throw new Error(getResponseMessage(data, "No se pudo actualizar el evento."));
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
