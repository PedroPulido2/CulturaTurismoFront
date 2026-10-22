"use client";

import { apiUrl as _apiUrl, API_BASE as API_BASE_URL, API_ORIGIN } from "./api";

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
  /** Visibilidad en vitrina (solo la trae el endpoint admin o el shape con el campo) */
  isVisible: boolean;
};

export type EventPayload = {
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
};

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

  const rawUrl = normalizeUrl(event.url_foto) || fotos[0]?.url;
  const rawId = event.id_evento || event.id;
  const parsedId = typeof rawId === "number" ? rawId : parseInt(String(rawId || "").replace(/\D/g, "") || String(index), 10);
  const fallbackImg = FALLBACK_IMAGES[Math.abs(Number.isNaN(parsedId) ? index : parsedId) % FALLBACK_IMAGES.length];
  const imageUrl = rawUrl || fallbackImg;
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
    isVisible: rawVisible === undefined ? true : rawVisible === true || rawVisible === 1 || rawVisible === "1",
  };
}

export async function getEvents() {
  const response = await fetch(apiUrl("/event"), {
    headers: { Accept: "application/json" },
  });
  const data = await readJsonResponse(response);

  if (!response.ok) {
    throw new Error(getResponseMessage(data, "No se pudieron cargar los eventos."));
  }

  return extractEventList(data).map(mapBackendEvent);
}

export async function getEventById(id: string) {
  const response = await fetch(apiUrl(`/event/${encodeURIComponent(id)}`), {
    headers: { Accept: "application/json" },
  });
  const data = await readJsonResponse(response);

  if (!response.ok) {
    throw new Error(getResponseMessage(data, "No se pudo cargar el evento."));
  }

  const event = extractEvent(data);
  return event ? mapBackendEvent(event) : null;
}

/**
 * Lista admin: intenta GET /admin/event (con token + permiso del módulo
 * Eventos, trae visibles y ocultos). Si el backend aún no expone esa ruta
 * (404), usa la vitrina pública como respaldo.
 */
export async function getAdminEvents() {
  const { getAuthHeaders } = await import("./api");

  try {
    const adminResponse = await fetch(apiUrl("/admin/event"), {
      headers: { Accept: "application/json", ...getAuthHeaders() },
    });

    if (adminResponse.ok) {
      const adminData = await readJsonResponse(adminResponse);
      return extractEventList(adminData).map(mapBackendEvent);
    }
  } catch {
    // Sin red hacia /admin/event: se usa la vitrina pública
  }

  return getEvents();
}

/**
 * Cambia la visibilidad: PATCH /event/{id}/visibility (backend nuevo).
 * Si la ruta no existe (backend anterior), usa PUT /event/{id} {is_visible}.
 */
export async function toggleEventVisibility(id: string, isVisible: boolean) {
  const { getAuthHeaders } = await import("./api");
  const headers = { Accept: "application/json", ...getAuthHeaders() };

  // 1. Backend nuevo: endpoint dedicado (responde {success, data:{id_evento, is_visible}})
  try {
    const patchResponse = await fetch(apiUrl(`/event/${encodeURIComponent(id)}/visibility`), {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify({ is_visible: isVisible }),
    });

    if (patchResponse.status !== 404 && patchResponse.status !== 405) {
      const patchData = await readJsonResponse(patchResponse);
      if (!patchResponse.ok) {
        throw new Error(getResponseMessage(patchData, "No se pudo cambiar la visibilidad del evento."));
      }
      return patchData;
    }
    // 404/405: el backend anterior no expone la ruta -> usar el fallback PUT
  } catch (err) {
    // Error de red en el PATCH: se intenta el fallback PUT antes de fallar
    if (err instanceof Error && err.message !== "Failed to fetch" && !(err instanceof TypeError)) {
      throw err;
    }
  }

  // 2. Fallback (ambos backends): PUT parcial con is_visible

  const fallbackResponse = await fetch(apiUrl(`/event/${encodeURIComponent(id)}`), {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify({ is_visible: isVisible }),
  });
  const fallbackData = await readJsonResponse(fallbackResponse);

  if (!fallbackResponse.ok) {
    throw new Error(getResponseMessage(fallbackData, "No se pudo cambiar la visibilidad del evento."));
  }

  return fallbackData;
}

function appendEventPayload(formData: FormData, payload: EventPayload, isUpdate: boolean) {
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
}

export async function createEvent(payload: EventPayload) {
  const formData = new FormData();
  appendEventPayload(formData, payload, false);

  const response = await fetch(apiUrl("/event/register"), {
    method: "POST",
    headers: { Accept: "application/json" },
    body: formData,
  });
  const data = await readJsonResponse(response);

  if (!response.ok) {
    throw new Error(getResponseMessage(data, "No se pudo crear el evento."));
  }

  return data;
}

export async function updateEvent(id: string, payload: EventPayload) {
  const formData = new FormData();
  formData.append("_method", "PUT");
  appendEventPayload(formData, payload, true);

  const response = await fetch(apiUrl(`/event/${encodeURIComponent(id)}`), {
    method: "POST",
    headers: { Accept: "application/json" },
    body: formData,
  });
  const data = await readJsonResponse(response);

  if (!response.ok) {
    throw new Error(getResponseMessage(data, "No se pudo actualizar el evento."));
  }

  return data;
}

export async function deleteEvent(id: string) {
  const response = await fetch(apiUrl(`/event/${encodeURIComponent(id)}`), {
    method: "DELETE",
    headers: { Accept: "application/json" },
  });
  const data = await readJsonResponse(response);

  if (!response.ok) {
    throw new Error(getResponseMessage(data, "No se pudo eliminar el evento."));
  }

  return data;
}
