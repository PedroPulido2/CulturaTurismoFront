"use client";

import { apiUrl, getAuthHeaders } from "./api";
import { parseMeta, type Paged } from "./pagination";
import { buildListQuery } from "./list-query";

export type ArchivoInfo = {
  nombre: string;
  size_bytes: number;
  mime: string;
  modificado: number;
  /** Carpeta contenedora normalizada ("" = raíz). Solo presente en gestor con carpetas. */
  carpeta?: string;
  /** Ruta completa carpeta/nombre (o solo nombre en raíz). */
  ruta?: string;
};

export type CarpetaInfo = {
  nombre: string;
  ruta: string;
};

export type ExploradorContenido = {
  padre: string;
  carpetas: CarpetaInfo[];
  archivos: ArchivoInfo[];
};

/** Extensiones aceptadas por el backend (POST /archivos). */
export const ARCHIVO_EXT_PERMITIDAS = [
  "jpg",
  "jpeg",
  "png",
  "webp",
  "pdf",
  "doc",
  "docx",
  "xls",
  "xlsx",
  "mp4",
  "mov",
  "avi",
] as const;

/** Tamaño máximo aceptado por el backend: 2 GB. */
export const ARCHIVO_MAX_BYTES = 2 * 1024 * 1024 * 1024;

const SEGMENTO_RE = /^[a-z0-9][a-z0-9-_]{0,59}$/;
export const RUTA_MAX_LEN = 500;

/** Normaliza una ruta: trim, \ → /, colapsar //, minúsculas, sin / en bordes. */
export function normalizeRuta(value: unknown): string {
  let s = typeof value === "string" ? value : String(value ?? "");
  s = s.trim().replace(/\\/g, "/").toLowerCase();
  s = s.replace(/\/{2,}/g, "/");
  s = s.replace(/^\/+|\/+$/g, "");
  return s;
}

export function validarSegmento(nombre: unknown): string | null {
  const s = typeof nombre === "string" ? nombre.trim().toLowerCase() : "";
  if (!s) return "El nombre es obligatorio.";
  if (!SEGMENTO_RE.test(s)) {
    return "Solo minúsculas, números, - y _ (inicia con letra o número, máx. 60 caracteres).";
  }
  return null;
}

export function validarRuta(ruta: unknown): string | null {
  const s = normalizeRuta(ruta);
  if (!s) return null; // "" = raíz, siempre válida
  if (s.length > RUTA_MAX_LEN) return "La ruta supera los 500 caracteres.";
  for (const seg of s.split("/")) {
    const err = validarSegmento(seg);
    if (err) return `Segmento inválido "${seg}": ${err}`;
  }
  return null;
}

/** Codifica cada segmento por separado para no romper las / en PUT/DELETE /carpetas/{ruta}. */
export function encodeRuta(ruta: string): string {
  const s = normalizeRuta(ruta);
  if (!s) return "";
  return s
    .split("/")
    .map((seg) => encodeURIComponent(seg))
    .join("/");
}

export function ultimoSegmento(ruta: string): string {
  const s = normalizeRuta(ruta);
  const parts = s.split("/");
  return parts[parts.length - 1] ?? "";
}

export function rutaPadre(ruta: string): string {
  const s = normalizeRuta(ruta);
  const parts = s.split("/");
  parts.pop();
  return parts.join("/");
}

export function extensionDe(nombre: string): string {
  const base = String(nombre ?? "").split("/").pop() ?? "";
  const i = base.lastIndexOf(".");
  if (i <= 0) return "";
  return base.slice(i + 1).toLowerCase();
}

export function validarArchivoLocal(file: File): string | null {
  const ext = extensionDe(file.name);
  if (!(ARCHIVO_EXT_PERMITIDAS as readonly string[]).includes(ext)) {
    return `Tipo no permitido (.${ext || "?"}). Usa: ${(ARCHIVO_EXT_PERMITIDAS as readonly string[]).join(", ")}.`;
  }
  if (file.size > ARCHIVO_MAX_BYTES) {
    return "El archivo supera el máximo de 2 GB.";
  }
  return null;
}

export function formatBytes(bytes: number): string {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n < 0) return "—";
  if (n < 1024) return `${n} B`;
  const units = ["KB", "MB", "GB"];
  let v = n / 1024;
  let u = 0;
  while (v >= 1024 && u < units.length - 1) {
    v /= 1024;
    u++;
  }
  return `${v >= 100 ? Math.round(v) : v.toFixed(1)} ${units[u]}`;
}

export function formatModificado(modificado: number): string {
  const n = Number(modificado);
  if (!Number.isFinite(n) || n <= 0) return "—";
  try {
    // El backend devuelve segundos Unix → *1000 para Date.
    return new Date(n * 1000).toLocaleString("es-CO", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
}

export class ArchivosApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "ArchivosApiError";
    this.status = status;
  }
}

export function esNoAutorizado(err: unknown): boolean {
  return err instanceof ArchivosApiError && err.status === 401;
}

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
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function authHeaders(): HeadersInit {
  return { Accept: "application/json", ...getAuthHeaders() };
}

function throwForStatus(status: number, data: unknown, fallback: string): never {
  if (status === 401) {
    throw new ArchivosApiError(401, "Sesión expirada o sin permiso (401). Vuelve a iniciar sesión.");
  }
  throw new ArchivosApiError(status, getResponseMessage(data, fallback));
}

/* ------------------------------- Carpetas ------------------------------- */

/** Explorador de un nivel (GET /carpetas?padre=). padre "" = raíz. */
export async function listExplorador(padre: string = ""): Promise<ExploradorContenido> {
  const p = normalizeRuta(padre);
  const errRuta = validarRuta(p);
  if (errRuta) throw new Error(errRuta);

  const qs = p ? `?padre=${encodeURIComponent(p)}` : "";
  const response = await fetch(apiUrl(`/carpetas${qs}`), { headers: authHeaders() });
  const data = await readJson(response);

  if (!response.ok) {
    throwForStatus(response.status, data, "No se pudo cargar la carpeta.");
  }
  const d = (data as any)?.data ?? {};
  return {
    padre: typeof d.padre === "string" ? d.padre : p,
    carpetas: Array.isArray(d.carpetas) ? (d.carpetas as CarpetaInfo[]) : [],
    archivos: Array.isArray(d.archivos) ? (d.archivos as ArchivoInfo[]) : [],
  };
}

/** Crea una carpeta (POST /carpetas {nombre, padre}). Autocrea padres. */
export async function createCarpeta(nombre: string, padre: string = ""): Promise<CarpetaInfo> {
  const cleanNombre = typeof nombre === "string" ? nombre.trim().toLowerCase() : "";
  const cleanPadre = normalizeRuta(padre);

  const errNombre = validarSegmento(cleanNombre);
  if (errNombre) throw new Error(errNombre);
  const errPadre = validarRuta(cleanPadre);
  if (errPadre) throw new Error(errPadre);

  const response = await fetch(apiUrl("/carpetas"), {
    method: "POST",
    headers: { ...authHeaders(), "Content-Type": "application/json" },
    body: JSON.stringify({ nombre: cleanNombre, padre: cleanPadre }),
  });
  const data = await readJson(response);

  if (response.status === 201 || response.ok) {
    const d = (data as any)?.data;
    if (d?.ruta) return { nombre: String(d.nombre ?? cleanNombre), ruta: String(d.ruta) };
    throw new Error(getResponseMessage(data, "El servidor no devolvió la carpeta creada."));
  }
  if (response.status === 409) {
    throw new ArchivosApiError(409, getResponseMessage(data, "La carpeta ya existe."));
  }
  throwForStatus(response.status, data, "No se pudo crear la carpeta.");
}

/** Renombra solo el último segmento (PUT /carpetas/{ruta} {nuevo_nombre}). */
export async function renameCarpeta(ruta: string, nuevoNombre: string): Promise<CarpetaInfo> {
  const cleanRuta = normalizeRuta(ruta);
  const cleanNombre = typeof nuevoNombre === "string" ? nuevoNombre.trim().toLowerCase() : "";

  if (!cleanRuta) throw new Error("No se puede renombrar la raíz.");
  const errNombre = validarSegmento(cleanNombre);
  if (errNombre) throw new Error(errNombre);

  const response = await fetch(apiUrl(`/carpetas/${encodeRuta(cleanRuta)}`), {
    method: "PUT",
    headers: { ...authHeaders(), "Content-Type": "application/json" },
    body: JSON.stringify({ nuevo_nombre: cleanNombre }),
  });
  const data = await readJson(response);

  if (!response.ok) {
    if (response.status === 404) {
      throw new ArchivosApiError(404, "Carpeta no encontrada en el servidor.");
    }
    if (response.status === 409) {
      throw new ArchivosApiError(409, getResponseMessage(data, "Ya existe una carpeta con ese nombre."));
    }
    throwForStatus(response.status, data, "No se pudo renombrar la carpeta.");
  }
  const d = (data as any)?.data ?? {};
  return {
    nombre: String(d.nombre ?? cleanNombre),
    ruta: String(d.ruta ?? `${rutaPadre(cleanRuta) ? `${rutaPadre(cleanRuta)}/` : ""}${cleanNombre}`),
  };
}

/** Elimina una carpeta solo si está vacía (DELETE /carpetas/{ruta}). */
export async function deleteCarpeta(ruta: string): Promise<void> {
  const cleanRuta = normalizeRuta(ruta);
  if (!cleanRuta) throw new Error("No se puede eliminar la raíz.");

  const response = await fetch(apiUrl(`/carpetas/${encodeRuta(cleanRuta)}`), {
    method: "DELETE",
    headers: authHeaders(),
  });
  const data = await readJson(response);

  if (!response.ok) {
    if (response.status === 404) {
      throw new ArchivosApiError(404, "Carpeta no encontrada en el servidor.");
    }
    if (response.status === 409) {
      throw new ArchivosApiError(
        409,
        getResponseMessage(data, "La carpeta no está vacía. Vacíela primero."),
      );
    }
    throwForStatus(response.status, data, "No se pudo eliminar la carpeta.");
  }
}

/* ------------------------------- Archivos ------------------------------- */

/**
 * Sube un archivo al gestor (POST /archivos multipart, campos `archivo` + `carpeta`).
 * NO se fija Content-Type: el navegador pone el boundary del multipart.
 * `carpeta` omitida (undefined) = comportamiento anterior (raíz por defecto del back).
 */
export async function uploadArchivo(file: File, carpeta?: string): Promise<ArchivoInfo> {
  return uploadArchivoFetch(file, carpeta);
}

async function uploadArchivoFetch(file: File, carpeta?: string): Promise<ArchivoInfo> {
  const formData = new FormData();
  formData.append("archivo", file);
  if (carpeta !== undefined) {
    formData.append("carpeta", normalizeRuta(carpeta));
  }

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

/**
 * Sube con progreso (XHR) para mostrar % en la UI.
 * Misma API que uploadArchivo + onProgress(0..100).
 */
export function uploadArchivoConProgreso(
  file: File,
  carpeta: string,
  onProgress?: (pct: number) => void,
): Promise<ArchivoInfo> {
  const cleanCarpeta = normalizeRuta(carpeta);
  const errCarpeta = validarRuta(cleanCarpeta);
  if (errCarpeta) return Promise.reject(new Error(errCarpeta));

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", apiUrl("/archivos"));
    const headers = authHeaders() as Record<string, string>;
    for (const [k, v] of Object.entries(headers)) {
      xhr.setRequestHeader(k, v);
    }
    xhr.responseType = "text";

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && onProgress) {
        onProgress(Math.min(100, Math.round((ev.loaded / ev.total) * 100)));
      }
    };

    xhr.onload = () => {
      let data: unknown = null;
      try {
        data = xhr.responseText ? JSON.parse(xhr.responseText) : null;
      } catch {
        data = null;
      }
      if (xhr.status === 201 || (xhr.status >= 200 && xhr.status < 300)) {
        const info = (data as any)?.data as ArchivoInfo | undefined;
        if (info?.nombre) {
          onProgress?.(100);
          resolve(info);
          return;
        }
        reject(new Error(getResponseMessage(data, "El servidor no devolvió el nombre del archivo.")));
        return;
      }
      if (xhr.status === 401) {
        reject(new ArchivosApiError(401, "Sesión expirada o sin permiso (401). Vuelve a iniciar sesión."));
        return;
      }
      reject(
        new ArchivosApiError(xhr.status, getResponseMessage(data, "No se pudo subir el archivo.")),
      );
    };
    xhr.onerror = () => reject(new Error("Error de red al subir el archivo."));
    xhr.onabort = () => reject(new Error("Subida cancelada."));

    const formData = new FormData();
    formData.append("archivo", file);
    formData.append("carpeta", cleanCarpeta);
    onProgress?.(0);
    xhr.send(formData);
  });
}

/**
 * Lista archivos del gestor (GET /archivos?carpeta=&search=&page=&per_page=).
 * `carpeta` undefined = sin filtro (compat. con uso anterior); "" = raíz.
 */
export async function listArchivos(opts?: {
  search?: string;
  page?: number;
  perPage?: number;
  carpeta?: string;
}): Promise<Paged<ArchivoInfo>> {
  const page = Math.max(Math.floor(Number(opts?.page) || 1), 1);
  const perPage = Math.min(Math.max(Math.floor(Number(opts?.perPage) || 15), 1), 50);
  const qs = buildListQuery({ page, perPage, search: opts?.search });

  const params = new URLSearchParams(qs.replace(/^\?/, ""));
  if (opts?.carpeta !== undefined) {
    params.set("carpeta", normalizeRuta(opts.carpeta));
  }

  const response = await fetch(apiUrl(`/archivos?${params.toString()}`), {
    headers: authHeaders(),
  });
  const data = await readJson(response);

  if (!response.ok) {
    throwForStatus(response.status, data, "No se pudieron listar los archivos.");
  }
  const list = Array.isArray((data as any)?.data) ? ((data as any).data as ArchivoInfo[]) : [];
  return { data: list, meta: parseMeta(data, page, perPage) };
}

/** Descarga el binario de un archivo (GET /archivos/{nombre}/descargar?carpeta=). */
export async function downloadArchivo(nombre: string, carpeta?: string): Promise<Blob> {
  const cleanCarpeta = carpeta === undefined ? undefined : normalizeRuta(carpeta);
  const qs =
    cleanCarpeta !== undefined && cleanCarpeta !== ""
      ? `?carpeta=${encodeURIComponent(cleanCarpeta)}`
      : cleanCarpeta === ""
        ? `?carpeta=`
        : "";
  const response = await fetch(apiUrl(`/archivos/${encodeURIComponent(nombre)}/descargar${qs}`), {
    headers: authHeaders(),
  });
  if (!response.ok) {
    const data = await readJson(response);
    if (response.status === 404) {
      throw new ArchivosApiError(404, "Archivo no encontrado en el servidor.");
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
export async function openArchivoUrl(nombre: string, carpeta?: string): Promise<string> {
  const blob = await downloadArchivo(nombre, carpeta);
  return URL.createObjectURL(blob);
}

/** Elimina un archivo del gestor (DELETE /archivos/{nombre}?carpeta=). */
export async function deleteArchivo(nombre: string, carpeta?: string): Promise<void> {
  const cleanCarpeta = carpeta === undefined ? undefined : normalizeRuta(carpeta);
  const qs =
    cleanCarpeta !== undefined && cleanCarpeta !== ""
      ? `?carpeta=${encodeURIComponent(cleanCarpeta)}`
      : cleanCarpeta === ""
        ? `?carpeta=`
        : "";
  const response = await fetch(apiUrl(`/archivos/${encodeURIComponent(nombre)}${qs}`), {
    method: "DELETE",
    headers: authHeaders(),
  });
  const data = await readJson(response);
  if (!response.ok) {
    if (response.status === 404) {
      throw new ArchivosApiError(404, "Archivo no encontrado en el servidor.");
    }
    throwForStatus(response.status, data, "No se pudo eliminar el archivo.");
  }
}
