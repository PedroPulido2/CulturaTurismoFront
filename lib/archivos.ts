"use client";

import { apiUrl, getAuthHeaders } from "./api";
import { parseMeta, type Paged } from "./pagination";
import { buildListQuery } from "./list-query";

export type ArchivoInfo = {
  nombre: string;
  size_bytes: number;
  mime: string;
  modificado: number;
};

function getResponseMessage(data: unknown, fallback: string): string {
  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;
    if (typeof record.message === "string" && record.message) return record.message;
    const errors = record.errors;
    if (errors && typeof errors === "object") {
      const first = Object.values(errors as Record<string, unknown>)[0];
      const detail = Array.isArray(first) ? first[0] : first;
      if (typeof detail === "string") return detail;
    }
  }
  return fallback;
}

async function readJson(response: Response) {
  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) return null;
  return response.json();
}

function authHeaders(): HeadersInit {
  return { Accept: "application/json", ...getAuthHeaders() };
}

function throwForStatus(status: number, data: unknown, fallback: string): never {
  if (status === 401) {
    throw new Error("Sesión expirada o sin permiso (401). Vuelve a iniciar sesión.");
  }
  throw new Error(getResponseMessage(data, fallback));
}

/**
 * Sube un archivo al gestor (POST /api/archivos, campo `archivo`).
 * NO se fija Content-Type: el navegador pone el boundary del multipart.
 * Devuelve el `nombre` (slug_uuid.ext) para referenciarlo después.
 */
export async function uploadArchivo(file: File): Promise<ArchivoInfo> {
  const formData = new FormData();
  formData.append("archivo", file);

  const response = await fetch(apiUrl("/archivos"), {
    method: "POST",
    headers: authHeaders(),
    body: formData,
  });
  const data = await readJson(response);

  if (response.status === 201 || response.ok) {
    const info = (data as any)?.data as ArchivoInfo | undefined;
    if (info?.nombre) return info;
    throw new Error(getResponseMessage(data, "El servidor no devolvió el nombre del archivo."));
  }
  throwForStatus(response.status, data, "No se pudo subir el archivo.");
}

/** Lista archivos del gestor (GET /api/archivos?search=&page=&per_page=). */
export async function listArchivos(opts?: {
  search?: string;
  page?: number;
  perPage?: number;
}): Promise<Paged<ArchivoInfo>> {
  const page = Math.max(Math.floor(Number(opts?.page) || 1), 1);
  const perPage = Math.min(Math.max(Math.floor(Number(opts?.perPage) || 15), 1), 50);
  const qs = buildListQuery({ page, perPage, search: opts?.search });

  const response = await fetch(apiUrl(`/archivos${qs}`), { headers: authHeaders() });
  const data = await readJson(response);

  if (!response.ok) {
    throwForStatus(response.status, data, "No se pudieron listar los archivos.");
  }
  const list = Array.isArray((data as any)?.data) ? ((data as any).data as ArchivoInfo[]) : [];
  return { data: list, meta: parseMeta(data, page, perPage) };
}

/** Descarga el binario de un archivo (GET /api/archivos/{nombre}/descargar). */
export async function downloadArchivo(nombre: string): Promise<Blob> {
  const response = await fetch(apiUrl(`/archivos/${encodeURIComponent(nombre)}/descargar`), {
    headers: authHeaders(),
  });
  if (!response.ok) {
    const data = await readJson(response);
    if (response.status === 404) {
      throw new Error("Archivo no encontrado en el servidor.");
    }
    throwForStatus(response.status, data, "No se pudo descargar el archivo.");
  }
  return response.blob();
}

/**
 * Descarga y abre el archivo en una pestaña/objeto temporal.
 * Devuelve la object URL creada (el llamador debe revocarla con
 * URL.revokeObjectURL cuando ya no la necesite).
 */
export async function openArchivoUrl(nombre: string): Promise<string> {
  const blob = await downloadArchivo(nombre);
  return URL.createObjectURL(blob);
}

/** Elimina un archivo del gestor (DELETE /api/archivos/{nombre}). */
export async function deleteArchivo(nombre: string): Promise<void> {
  const response = await fetch(apiUrl(`/archivos/${encodeURIComponent(nombre)}`), {
    method: "DELETE",
    headers: authHeaders(),
  });
  const data = await readJson(response);
  if (!response.ok) {
    if (response.status === 404) {
      throw new Error("Archivo no encontrado en el servidor.");
    }
    throwForStatus(response.status, data, "No se pudo eliminar el archivo.");
  }
}
