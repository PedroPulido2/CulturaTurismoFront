"use client";

import { apiUrl, getAuthHeaders } from "./api";

export interface EspecialidadTuristica {
  id_especialidad_turistica: number | string;
  nombre: string;
  id_agencia?: string | number | null;
  agencia?: { id_agencia?: string | number; nombre?: string } | null;
}

/** Catálogo fijo de especialidades turísticas (selectores multi en crear/editar). */
export const ESPECIALIDADES_TURISTICAS_OPCIONES = [
  "Turismo Nacional",
  "Turismo Vacacional",
  "Turismo religioso",
  "Turismo cultural",
  "Turismo de Sol y Playa",
  "Turismo de Naturaleza",
  "Turismo de Aventura",
  "Senderismo y Trekking de Alta Montaña",
  "Ecoturismo",
  "Turismo de Grupos Empresariales",
  "Turismo luna de miel",
  "Turismo Local-Regional",
  "Turismo Comunitario",
  "Aviturismo",
  "Turismo Rural",
  "Otro",
];

async function readJsonResponse(response: Response) {
  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) return null;
  return response.json().catch(() => null);
}

function lanzarError(datos: unknown, status: number, fallback: string): never {
  const fields = (datos as any)?.errors;
  if (fields && typeof fields === "object" && Object.keys(fields).length > 0) {
    const firstKey = Object.keys(fields)[0];
    const rawFirst = (fields as Record<string, unknown>)[firstKey];
    const firstMsg = Array.isArray(rawFirst) ? rawFirst[0] : String(rawFirst ?? "");
    const msg = (datos as any)?.message || fallback;
    const err = new Error(status === 400 ? `400 ${firstMsg || msg}` : (firstMsg || msg));
    (err as any).fields = fields;
    (err as any).status = status;
    throw err;
  }
  const msg = (datos as any)?.message || fallback;
  throw new Error(msg);
}

/** GET /especialidades-turistica?id_agencia=X[&search=...] */
export async function listarEspecialidadesPorAgencia(
  idAgencia: string | number,
  search?: string,
): Promise<EspecialidadTuristica[]> {
  const qs = new URLSearchParams({ id_agencia: String(idAgencia) });
  if (search?.trim()) qs.set("search", search.trim());
  const response = await fetch(apiUrl(`especialidades-turistica?${qs.toString()}`), {
    headers: { Accept: "application/json", ...getAuthHeaders() },
  });
  const data = await readJsonResponse(response);
  if (!response.ok) lanzarError(data, response.status, "No se pudieron cargar las especialidades turísticas.");
  const arr = (data as any)?.data;
  return Array.isArray(arr) ? (arr as EspecialidadTuristica[]) : [];
}

/** POST /especialidades-turistica/register */
export async function crearEspecialidadTuristica(
  id_agencia: string | number,
  nombre: string,
): Promise<EspecialidadTuristica> {
  const response = await fetch(apiUrl("especialidades-turistica/register"), {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json", ...getAuthHeaders() },
    body: JSON.stringify({ id_agencia: String(id_agencia), nombre: nombre.trim() }),
  });
  const data = await readJsonResponse(response);
  if (!response.ok) lanzarError(data, response.status, "No se pudo crear la especialidad turística.");
  return ((data as any)?.data ?? data) as EspecialidadTuristica;
}

/** PUT /especialidades-turistica/{id} (renombrar o mover de agencia) */
export async function actualizarEspecialidadTuristica(
  id: string | number,
  body: { nombre?: string; id_agencia?: string | number },
): Promise<EspecialidadTuristica> {
  const response = await fetch(apiUrl(`especialidades-turistica/${encodeURIComponent(String(id))}`), {
    method: "PUT",
    headers: { Accept: "application/json", "Content-Type": "application/json", ...getAuthHeaders() },
    body: JSON.stringify(body),
  });
  const data = await readJsonResponse(response);
  if (!response.ok) lanzarError(data, response.status, "No se pudo actualizar la especialidad turística.");
  return ((data as any)?.data ?? data) as EspecialidadTuristica;
}

/** DELETE /especialidades-turistica/{id} */
export async function eliminarEspecialidadTuristica(id: string | number): Promise<void> {
  const response = await fetch(apiUrl(`especialidades-turistica/${encodeURIComponent(String(id))}`), {
    method: "DELETE",
    headers: { Accept: "application/json", ...getAuthHeaders() },
  });
  const data = await readJsonResponse(response);
  if (!response.ok) lanzarError(data, response.status, "No se pudo eliminar la especialidad turística.");
}
