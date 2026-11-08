"use client";

import { apiUrl, getAuthHeaders } from "./api";
import { parseMeta, type Paged } from "./pagination";

export type LogEntry = {
  id: number | string;
  fecha: string;
  num_documento: string | null;
  activity: string;
  ip: string | null;
  server_name: string | null;
  modulo: string;
  estado: string;
  detalle: string | null;
};

export type LogFilters = {
  modulo?: string;
  estado?: string;
  desde?: string;
  hasta?: string;
  num_documento?: string;
  page?: number;
  perPage?: number;
};

export const LOG_MODULOS = [
  "Atractivos Turísticos",
  "Prestadores Servicios",
  "Servicios Culturales",
  "Eventos",
  "Perfiles",
  "Auth",
] as const;

export const LOG_ESTADOS = ["OK"] as const;

function buildLogsQuery(opts: {
  page?: number;
  perPage?: number | null;
  modulo?: string;
  estado?: string;
  desde?: string;
  hasta?: string;
  num_documento?: string;
}): string {
  const params = new URLSearchParams();
  const clean = (v: unknown) => {
    const s = typeof v === "string" ? v.trim() : "";
    return !s || s.toLowerCase() === "all" || s.toLowerCase() === "todos" ? "" : s;
  };
  // page/per_page siempre presentes (el back los usa para el meta); per_page máx 100.
  const page = Math.max(Math.floor(Number(opts.page) || 1), 1);
  params.set("page", String(page));
  if (opts.perPage !== null && opts.perPage !== undefined) {
    params.set("per_page", String(Math.min(Math.max(Math.floor(Number(opts.perPage) || 15), 1), 100)));
  }
  const modulo = clean(opts.modulo);
  const estado = clean(opts.estado);
  const desde = clean(opts.desde);
  const hasta = clean(opts.hasta);
  const doc = clean(opts.num_documento);
  if (modulo) params.set("modulo", modulo);
  if (estado) params.set("estado", estado);
  if (desde) params.set("desde", desde);
  if (hasta) params.set("hasta", hasta);
  if (doc) params.set("num_documento", doc);
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

function readJson(response: Response) {
  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) return null;
  return response.json();
}

function getResponseMessage(data: unknown, fallback: string) {
  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;
    if (typeof record.message === "string" && record.message) return record.message;
  }
  return fallback;
}

/**
 * Auditoría (solo superadmin): GET /api/logs?modulo=&estado=&desde=&hasta=
 * &num_documento=&page=&per_page=. Registros desencriptados, fecha desc.
 */
export async function getLogs(filters?: LogFilters): Promise<Paged<LogEntry>> {
  const page = Math.max(Math.floor(Number(filters?.page) || 1), 1);
  const perPage = Math.min(Math.max(Math.floor(Number(filters?.perPage) || 15), 1), 100);

  const qs = buildLogsQuery({
    page,
    perPage,
    modulo: filters?.modulo,
    estado: filters?.estado,
    desde: filters?.desde,
    hasta: filters?.hasta,
    num_documento: filters?.num_documento,
  });

  const response = await fetch(apiUrl(`/logs${qs}`), {
    headers: { Accept: "application/json", ...getAuthHeaders() },
  });
  const data = await readJson(response);

  if (!response.ok) {
    if (response.status === 404 || response.status === 405) {
      throw new Error("El módulo de auditoría (GET /api/logs) no está disponible en el servidor.");
    }
    if (response.status === 401) {
      throw new Error("Sesión expirada o sin permiso (401). Vuelve a iniciar sesión.");
    }
    if (response.status === 403) {
      throw new Error("No tienes permiso para ver los logs de auditoría (solo superadministradores).");
    }
    throw new Error(getResponseMessage(data, "No se pudieron cargar los logs de auditoría."));
  }

  const raw = (data as { data?: unknown })?.data;
  const list: LogEntry[] = Array.isArray(raw) ? (raw as LogEntry[]) : [];
  return { data: list, meta: parseMeta(data, page, perPage) };
}

/**
 * Descarga el CSV de auditoría (GET /api/logs/descargar con los mismos
 * filtros, sin paginación, hasta 5000 filas). Devuelve el blob listo para
 * guardar con un <a download>.
 */
export async function downloadLogsCsv(filters?: Omit<LogFilters, "page" | "perPage">): Promise<Blob> {
  // Descarga sin paginación: perPage null => no se envía page/per_page.
  const qs = buildLogsQuery({
    page: 1,
    perPage: null,
    modulo: filters?.modulo,
    estado: filters?.estado,
    desde: filters?.desde,
    hasta: filters?.hasta,
    num_documento: filters?.num_documento,
  });

  const response = await fetch(apiUrl(`/logs/descargar${qs}`), {
    headers: { Accept: "text/csv", ...getAuthHeaders() },
  });

  if (!response.ok) {
    const data = await readJson(response);
    if (response.status === 404 || response.status === 405) {
      throw new Error("La descarga de auditoría (GET /api/logs/descargar) no está disponible en el servidor.");
    }
    if (response.status === 401) {
      throw new Error("Sesión expirada o sin permiso (401). Vuelve a iniciar sesión.");
    }
    if (response.status === 403) {
      throw new Error("No tienes permiso para descargar los logs (solo superadministradores).");
    }
    throw new Error(getResponseMessage(data, "No se pudo descargar el CSV de auditoría."));
  }

  return response.blob();
}

/** Nombre sugerido logs-auditoria-YYYYMMDD-HHmmss.csv (respaldo si el backend no manda filename). */
export function defaultCsvFilename(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `logs-auditoria-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}.csv`;
}
