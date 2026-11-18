// Tipos y capa de datos para Servicios Culturales (vista admin).
// El panel se diseñó con nombres legacy (nombre_artistico, id_tipo_perfil_sc,
// "tipos de perfil"); el backend real expone nombre, id_tipo_servicio,
// id_area_artistica, id_publico_dirigido y el catálogo /tipos-servicio.
// Este módulo mapea entre ambos para que la UI existente funcione sin cambios.
"use client"

import { apiUrl, getAuthHeaders } from "./api"
import { bustQuery, cachedQuery } from "./query-cache"
import { bustCatalog } from "./catalogs"
import { parseMeta, type Paged } from "./pagination"
import { buildListQuery } from "./list-query"

// Tipos TypeScript para Servicios Culturales
// Basado en los modelos de Laravel: ServicioCultural, TipoServicio, PublicoDirigido, AreaArtistica

export type ArtisticArea = {
  id: number
  id_area_artistica: number
  nombre: string
}

export type TipoServicio = {
  id_tipo_servicio: number
  nombre: string
}

export type PublicoDirigido = {
  id_publico_dirigido: number
  nombre: string
}

export type Foto = {
  id_foto: number
  url_foto: string
  is_portada: boolean
  id_servicio_cultural: number
}

// "Tipo de perfil" del panel = TipoServicio del backend
export type ProfileTypeSc = {
  id: number
  id_tipo_perfil_sc: number
  nombre: string
}

export type CulturalService = {
  id: number
  id_servicio_cultural: number
  id_tipo_servicio: number | null
  id_publico_dirigido: number | null
  id_area_artistica: number | null
  nit: number | null
  nombre: string | null
  telefono: number | string | null
  correo: string
  contacto: string
  biografia: string
  reconocimientos: string
  is_visible: boolean
  tipo_servicio?: TipoServicio
  publico_dirigido?: PublicoDirigido
  area_artistica?: ArtisticArea
  fotos?: Foto[]
  url_foto?: string
  // Aliases legacy que usa el panel admin (siempre string, nunca null)
  nombre_artistico: string
  id_tipo_perfil_sc: number | null
  tipo_perfil_sc?: { nombre: string }
  tipo_servicio_nombre?: string
  publico_objetivo: string
}

async function readJson(response: Response) {
  const contentType = response.headers.get("content-type") || ""
  if (!contentType.includes("application/json")) return null
  return response.json()
}

function getMessage(data: unknown, fallback: string) {
  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>
    const message = record.message || record.error || record.mensaje
    if (typeof message === "string") return message
    if (record.errors && typeof record.errors === "object") {
      const first = Object.values(record.errors as Record<string, unknown>)[0]
      const detail = Array.isArray(first) ? first[0] : first
      if (typeof detail === "string") return detail
    }
  }
  return fallback
}

function extractList(data: unknown): Record<string, unknown>[] {
  if (Array.isArray(data)) return data as Record<string, unknown>[]
  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>
    for (const key of ["data", "services", "servicios", "items"]) {
      if (Array.isArray(record[key])) return record[key] as Record<string, unknown>[]
    }
  }
  return []
}

function toFkId(value: unknown, fallback?: unknown): number | null {
  const pick = value ?? fallback
  if (pick === null || pick === undefined || pick === "") return null
  const n = Number(pick)
  return Number.isFinite(n) ? n : null
}

/** Mapea un registro crudo del backend a CulturalService (acepta tipo/área/público como objeto o string plano). */
export function mapService(raw: Record<string, unknown>): CulturalService {
  const id = Number(raw.id_servicio_cultural ?? raw.id ?? 0)
  const fotosRaw = Array.isArray(raw.fotos) ? (raw.fotos as Record<string, unknown>[]) : []
  const fotos: Foto[] = fotosRaw.map((f, index) => ({
    id_foto: Number(f.id_foto ?? f.id ?? index),
    url_foto: String(f.url_foto ?? ""),
    is_portada: f.is_portada === true || f.is_portada === 1 || f.is_portada === "1",
    id_servicio_cultural: Number(f.id_servicio_cultural ?? id),
  }))
  const portada = fotos.find((f) => f.is_portada) || fotos[0]
  const nombre = String(raw.nombre ?? "")
  const tipoServicioObj =
    raw.tipo_servicio && typeof raw.tipo_servicio === "object"
      ? (raw.tipo_servicio as TipoServicio)
      : undefined
  const areaObj =
    raw.area_artistica && typeof raw.area_artistica === "object"
      ? (raw.area_artistica as Record<string, unknown>)
      : undefined
  const publicoObj =
    raw.publico_dirigido && typeof raw.publico_dirigido === "object"
      ? (raw.publico_dirigido as Record<string, unknown>)
      : undefined
  const idTipoServicio = toFkId(
    raw.id_tipo_servicio ?? raw.id_tipo_perfil_sc,
    tipoServicioObj?.id_tipo_servicio
  )
  const idArea = toFkId(
    raw.id_area_artistica,
    areaObj?.id_area_artistica ?? areaObj?.id
  )
  const idPublico = toFkId(
    raw.id_publico_dirigido ?? raw.id_tipo_publico,
    publicoObj?.id_publico_dirigido ?? publicoObj?.id_tipo_publico
  )
  const tipoNombre =
    typeof raw.tipo_servicio === "string"
      ? raw.tipo_servicio
      : (tipoServicioObj?.nombre ?? "")
  const publicoNombre =
    typeof raw.publico_dirigido === "string"
      ? raw.publico_dirigido
      : (typeof publicoObj?.nombre === "string" ? (publicoObj.nombre as string) : "")
  const rawVisible = raw.is_visible ?? raw.isvisible ?? raw.isVisible
  // El backend puede devolver tipo/área/público como string plano
  // ("Danza") en vez de objeto: se construye el objeto para que los
  // .nombre de tablas y tarjetas no queden en "N/A".
  const tipoServicioStr = typeof raw.tipo_servicio === "string" ? raw.tipo_servicio.trim() : ""
  const areaStr = typeof raw.area_artistica === "string" ? raw.area_artistica.trim() : ""
  const publicoStr = typeof raw.publico_dirigido === "string" ? raw.publico_dirigido.trim() : ""

  return {
    id,
    id_servicio_cultural: id,
    id_tipo_servicio: idTipoServicio,
    id_publico_dirigido: idPublico,
    id_area_artistica: idArea,
    nit: raw.nit === null || raw.nit === undefined || raw.nit === "" ? null : Number(raw.nit),
    nombre: nombre || null,
    telefono: raw.telefono === null || raw.telefono === undefined || raw.telefono === "" ? "" : (raw.telefono as number | string),
    correo: String(raw.correo ?? ""),
    contacto: String(raw.contacto ?? ""),
    biografia: String(raw.biografia ?? ""),
    reconocimientos: String(raw.reconocimientos ?? ""),
    is_visible: rawVisible === undefined ? true : rawVisible === true || rawVisible === 1 || rawVisible === "1",
    tipo_servicio: tipoServicioObj ?? (tipoServicioStr ? { id_tipo_servicio: idTipoServicio ?? 0, nombre: tipoServicioStr } : undefined),
    publico_dirigido:
      raw.publico_dirigido && typeof raw.publico_dirigido === "object"
        ? (raw.publico_dirigido as PublicoDirigido)
        : (publicoStr ? { id_publico_dirigido: idPublico ?? 0, nombre: publicoStr } : undefined),
    area_artistica:
      raw.area_artistica && typeof raw.area_artistica === "object"
        ? ({ ...(raw.area_artistica as object), id: Number((raw.area_artistica as Record<string, unknown>).id_area_artistica) } as ArtisticArea)
        : (areaStr ? { id: idArea ?? 0, id_area_artistica: idArea ?? 0, nombre: areaStr } as ArtisticArea : undefined),
    fotos,
    // Prioridad: url_foto top-level de la API sobre fotos[].portada
    url_foto: String(raw.url_foto || portada?.url_foto || ""),
    // Aliases legacy del panel
    nombre_artistico: nombre,
    id_tipo_perfil_sc: idTipoServicio,
    tipo_perfil_sc: tipoNombre ? { nombre: tipoNombre } : undefined,
    tipo_servicio_nombre: tipoNombre,
    publico_objetivo: publicoNombre,
  }
}

/* ------------------------- Colores por área artística ------------------------- */

type AreaColorScheme = { soft: string; solid: string };

const AREA_COLOR_MAP: Record<string, AreaColorScheme> = {
  "artes visuales": { soft: "bg-violet-100 text-violet-800 border-violet-200", solid: "bg-violet-600 text-white border-0" },
  "artesanias": { soft: "bg-amber-100 text-amber-800 border-amber-200", solid: "bg-amber-600 text-white border-0" },
  "audiovisuales": { soft: "bg-sky-100 text-sky-800 border-sky-200", solid: "bg-sky-600 text-white border-0" },
  "danza": { soft: "bg-rose-100 text-rose-800 border-rose-200", solid: "bg-rose-600 text-white border-0" },
  "modelaje": { soft: "bg-fuchsia-100 text-fuchsia-800 border-fuchsia-200", solid: "bg-fuchsia-600 text-white border-0" },
  "gastronomia": { soft: "bg-orange-100 text-orange-800 border-orange-200", solid: "bg-orange-600 text-white border-0" },
  "gestion cultural": { soft: "bg-emerald-100 text-emerald-800 border-emerald-200", solid: "bg-emerald-600 text-white border-0" },
  "literatura": { soft: "bg-indigo-100 text-indigo-800 border-indigo-200", solid: "bg-indigo-600 text-white border-0" },
  "actor de voz": { soft: "bg-cyan-100 text-cyan-800 border-cyan-200", solid: "bg-cyan-600 text-white border-0" },
  "musica": { soft: "bg-red-100 text-red-800 border-red-200", solid: "bg-red-600 text-white border-0" },
  "patrimonio": { soft: "bg-lime-100 text-lime-800 border-lime-200", solid: "bg-lime-600 text-white border-0" },
  "teatro": { soft: "bg-teal-100 text-teal-800 border-teal-200", solid: "bg-teal-600 text-white border-0" },
};

const AREA_COLOR_FALLBACK: AreaColorScheme[] = [
  { soft: "bg-slate-100 text-slate-700 border-slate-200", solid: "bg-slate-600 text-white border-0" },
  { soft: "bg-violet-100 text-violet-800 border-violet-200", solid: "bg-violet-600 text-white border-0" },
  { soft: "bg-amber-100 text-amber-800 border-amber-200", solid: "bg-amber-600 text-white border-0" },
  { soft: "bg-sky-100 text-sky-800 border-sky-200", solid: "bg-sky-600 text-white border-0" },
  { soft: "bg-rose-100 text-rose-800 border-rose-200", solid: "bg-rose-600 text-white border-0" },
  { soft: "bg-emerald-100 text-emerald-800 border-emerald-200", solid: "bg-emerald-600 text-white border-0" },
];

function normalizarNombreArea(nombre: string | null | undefined): string {
  return String(nombre ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/**
 * Color distintivo por área artística (como las categorías de prestadores).
 * `soft` para tablas claras, `solid` para tarjetas oscuras/hero.
 * Áreas nuevas reciben un color determinista de la reserva.
 */
export function areaArtisticaColors(nombre?: string | null): AreaColorScheme {
  const key = normalizarNombreArea(nombre);
  if (key && AREA_COLOR_MAP[key]) return AREA_COLOR_MAP[key];
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0;
  return AREA_COLOR_FALLBACK[Math.abs(h) % AREA_COLOR_FALLBACK.length];
}

/* ------------------------------- Lecturas ------------------------------- */

/**
 * Lista admin: GET /admin/cultural-services (visibles + ocultos, con token).
 * Acepta ?is_visible=true|false y ?page&per_page. Sin token: 401.
 * Si el backend aún no expone esa ruta (404/405), usa la vitrina pública como respaldo.
 */
/**
 * Contrato B — search en nombre/biografia + exactos, siempre antes del paginate().
 * Pública: GET /cultural-services?search=&id_area_artistica=&id_tipo_servicio=&id_publico_dirigido=&page=&per_page= (NUNCA is_visible).
 * Admin: GET /admin/cultural-services?...[&is_visible=].
 * Retorna {data, meta}; last_page/total SOLO desde meta.
 */
export async function getCulturalServicesPage(opts?: {
  isVisible?: boolean;
  page?: number;
  perPage?: number;
  admin?: boolean;
  search?: string;
  id_area_artistica?: string;
  id_tipo_servicio?: string;
  id_publico_dirigido?: string;
}): Promise<Paged<CulturalService>> {
  const page = Math.max(Math.floor(Number(opts?.page) || 1), 1);
  const perPage = Math.min(Math.max(Math.floor(Number(opts?.perPage) || 15), 1), 50);
  const filters = {
    id_area_artistica: opts?.id_area_artistica,
    id_tipo_servicio: opts?.id_tipo_servicio,
    id_publico_dirigido: opts?.id_publico_dirigido,
  };

  if (opts?.admin) {
    const qs = buildListQuery({ page, perPage, isVisible: opts?.isVisible, search: opts?.search, filters });
    try {
      const adminResponse = await fetch(apiUrl(`/admin/cultural-services${qs}`), {
        headers: { Accept: "application/json", ...getAuthHeaders() },
      });
      if (adminResponse.ok) {
        const adminData = await readJson(adminResponse);
        return {
          data: extractList(adminData).map((r) => mapService(r as Record<string, unknown>)),
          meta: parseMeta(adminData, page, perPage),
        };
      }
      if (adminResponse.status === 401) {
        throw new Error("Sesión expirada o sin permiso del módulo Servicios Culturales (401).");
      }
      if (adminResponse.status !== 404 && adminResponse.status !== 405) {
        throw new Error(getMessage(await readJson(adminResponse), "No se pudieron cargar los servicios culturales."));
      }
    } catch (err) {
      if (err instanceof Error && err.message.includes("401")) throw err;
      if (err instanceof Error && err.message.includes("No se pudieron cargar")) throw err;
    }
  }

  const qs = buildListQuery({ page, perPage, search: opts?.search, filters });
  const response = await fetch(apiUrl(`/cultural-services${qs}`), {
    headers: { Accept: "application/json" },
  });
  const data = await readJson(response);
  if (!response.ok) {
    throw new Error(getMessage(data, "No se pudieron cargar los servicios culturales."));
  }
  return {
    data: extractList(data).map((r) => mapService(r as Record<string, unknown>)),
    meta: parseMeta(data, page, perPage),
  };
}

/** Barrido público completo (todas las páginas de 50, tope 40) para
 * orden aleatorio en la vitrina: se mezcla en cliente y se pagina localmente. */
export async function fetchAllCulturalServices(): Promise<CulturalService[]> {
  const all: CulturalService[] = [];
  const MAX_PAGES = 40;
  for (let page = 1; page <= MAX_PAGES; page++) {
    const paged = await getCulturalServicesPage({ page, perPage: 50 });
    if (!Array.isArray(paged.data) || paged.data.length === 0) break;
    all.push(...paged.data);
    if (paged.meta.last_page > 0 && page >= paged.meta.last_page) break;
  }
  return all;
}

/** Compat: lista completa legacy (admin sin paginar). Preferir getCulturalServicesPage. */
export async function getCulturalServices(opts?: { isVisible?: boolean; page?: number; perPage?: number }): Promise<CulturalService[]> {
  const paged = await getCulturalServicesPage({ ...opts, admin: true });
  return paged.data;
}

/**
 * Todos los IDs de servicio cultural (admin, sin filtros) para calcular el
 * consecutivo global: el sugerido al crear es uno más que el último registrado,
 * no el máximo de la página actual. Recorre páginas de 50 (tope 40).
 */
export async function fetchAllCulturalServiceIds(): Promise<number[]> {
  const ids: number[] = [];
  let page = 1;
  const MAX_PAGES = 40;
  for (;;) {
    const paged = await getCulturalServicesPage({ page, perPage: 50, admin: true });
    for (const s of paged.data) {
      if (typeof s.id_servicio_cultural === "number" && !Number.isNaN(s.id_servicio_cultural)) {
        ids.push(s.id_servicio_cultural);
      }
    }
    if (page >= paged.meta.last_page || page >= MAX_PAGES) break;
    page += 1;
  }
  return ids;
}

export async function getCulturalServiceById(id: number | string): Promise<CulturalService | null> {
  const response = await fetch(apiUrl(`/cultural-services/${encodeURIComponent(String(id))}`), {
    headers: { Accept: "application/json", ...getAuthHeaders() },
  })
  const data = await readJson(response)
  if (!response.ok) {
    throw new Error(getMessage(data, "No se pudo cargar el servicio cultural."))
  }
  if (!data || typeof data !== "object") return null
  const record = data as Record<string, unknown>
  const raw = (record.data && typeof record.data === "object" ? record.data : record) as Record<string, unknown>
  return mapService(raw)
}

export async function getArtisticAreas(): Promise<ArtisticArea[]> {
  return cachedQuery(
    "admin:areas-artisticas",
    async () => {
      const response = await fetch(apiUrl("/areas-artisticas"), {
        headers: { Accept: "application/json" },
      })
      const data = await readJson(response)
      if (!response.ok) {
        throw new Error(getMessage(data, "No se pudieron cargar las áreas artísticas."))
      }
      return extractList(data).map((r) => ({
        id: Number(r.id_area_artistica ?? r.id ?? 0),
        id_area_artistica: Number(r.id_area_artistica ?? r.id ?? 0),
        nombre: String(r.nombre ?? ""),
      }))
    },
    5 * 60_000,
  )
}

/** "Tipos de perfil" del panel = catálogo /tipos-servicio del backend. */
export async function getProfileTypesSc(): Promise<ProfileTypeSc[]> {
  return cachedQuery(
    "admin:tipos-servicio",
    async () => {
      const response = await fetch(apiUrl("/tipos-servicio"), {
        headers: { Accept: "application/json" },
      })
      const data = await readJson(response)
      if (!response.ok) {
        throw new Error(getMessage(data, "No se pudieron cargar los tipos de servicio."))
      }
      return extractList(data).map((r) => ({
        id: Number(r.id_tipo_servicio ?? r.id ?? 0),
        id_tipo_perfil_sc: Number(r.id_tipo_servicio ?? r.id ?? 0),
        nombre: String(r.nombre ?? ""),
      }))
    },
    5 * 60_000,
  )
}

/* ------------------------------- Escritura ------------------------------ */

/**
 * Traduce las claves legacy del formulario al esquema real del backend.
 * Fotos al crear: fotos[] ; al editar: nuevas_fotos[] + fotos_a_eliminar[] +
 * id_foto_portada.
 */
function translateServiceForm(formData: FormData, isUpdate = false): FormData {
  const out = new FormData()
  const get = (key: string) => {
    const value = formData.get(key)
    return value === null ? undefined : value
  }

  const nombre = get("nombre_artistico") ?? get("nombre")
  if (nombre !== undefined && String(nombre) !== "") out.append("nombre", nombre as string)

  const tipo = get("id_tipo_perfil_sc") ?? get("id_tipo_servicio")
  if (tipo !== undefined && String(tipo) !== "") out.append("id_tipo_servicio", String(tipo))

  const idDirecto = get("id_servicio_cultural")
  if (idDirecto !== undefined && String(idDirecto) !== "") out.append("id_servicio_cultural", String(idDirecto))

  for (const key of [
    "id_area_artistica",
    "id_publico_dirigido",
    "nit",
    "telefono",
    "correo",
    "contacto",
    "biografia",
    "reconocimientos",
    "is_visible",
  ]) {
    const value = get(key)
    if (value !== undefined && String(value) !== "") out.append(key, value as string)
  }

  const foto = formData.get("url_foto")
  if (foto instanceof File && foto.size > 0) {
    out.append(isUpdate ? "nuevas_fotos[]" : "fotos[]", foto, foto.name)
  }

  // Múltiples fotos nuevas (campo imageFiles del form admin)
  const multi = formData.getAll("imageFiles").concat(formData.getAll("nuevas_fotos[]"))
  for (const f of multi) {
    if (f instanceof File && f.size > 0) {
      out.append(isUpdate ? "nuevas_fotos[]" : "fotos[]", f, f.name)
    }
  }
  for (const f of formData.getAll("fotos[]")) {
    if (f instanceof File && f.size > 0 && f !== foto) {
      out.append(isUpdate ? "nuevas_fotos[]" : "fotos[]", f, (f as File).name)
    }
  }

  // Fotos a eliminar + portada
  for (const id of formData.getAll("fotosAEliminar").concat(formData.getAll("fotos_a_eliminar[]"))) {
    if (id !== null && id !== undefined && String(id) !== "") out.append("fotos_a_eliminar[]", String(id))
  }
  const portada = get("id_foto_portada")
  if (portada !== undefined && String(portada) !== "") out.append("id_foto_portada", String(portada))

  return out
}

export async function createCulturalService(formData: FormData) {
  const payload = translateServiceForm(formData)

  // El backend exige id_servicio_cultural entero manual: si el formulario no
  // lo trae, se asigna max(id existentes) + 1.
  if (!payload.get("id_servicio_cultural")) {
    const existentes = await getCulturalServices()
    const maxId = existentes.reduce((max, s) => Math.max(max, s.id_servicio_cultural || 0), 0)
    payload.append("id_servicio_cultural", String(maxId + 1))
  }

  const response = await fetch(apiUrl("/cultural-services/register"), {
    method: "POST",
    headers: { Accept: "application/json", ...getAuthHeaders() },
    body: payload,
  })
  const data = await readJson(response)
  if (!response.ok) {
    const msg = getMessage(data, "No se pudo crear el servicio cultural.")
    const err = new Error(response.status === 400 ? `400 ${msg}` : msg) as Error & { status?: number }
    err.status = response.status
    const fields = (data as any)?.errors
    if (fields && typeof fields === "object" && Object.keys(fields).length > 0) {
      (err as any).fields = fields
    }
    throw err
  }
  return data
}

export async function updateCulturalService(id: number | string, formData: FormData) {
  const payload = translateServiceForm(formData, true)
  payload.append("_method", "PUT")

  const response = await fetch(apiUrl(`/cultural-services/${encodeURIComponent(String(id))}`), {
    method: "POST",
    headers: { Accept: "application/json", ...getAuthHeaders() },
    body: payload,
  })
  const data = await readJson(response)
  if (!response.ok) {
    const msg = getMessage(data, "No se pudo actualizar el servicio cultural.")
    const err = new Error(response.status === 400 ? `400 ${msg}` : msg) as Error & { status?: number }
    err.status = response.status
    const fields = (data as any)?.errors
    if (fields && typeof fields === "object" && Object.keys(fields).length > 0) {
      (err as any).fields = fields
    }
    throw err
  }
  return data
}

export async function deleteCulturalService(id: number | string) {
  const response = await fetch(apiUrl(`/cultural-services/${encodeURIComponent(String(id))}`), {
    method: "DELETE",
    headers: { Accept: "application/json", ...getAuthHeaders() },
  })
  const data = await readJson(response)
  if (!response.ok) {
    throw new Error(getMessage(data, "No se pudo eliminar el servicio cultural."))
  }
  return data
}

/**
 * Switch Estado del panel: PATCH /cultural-services/{id}/visibility
 * Body {is_visible: bool}. Responde {success, data:{id_servicio_cultural, is_visible}}.
 */
export async function toggleCulturalServiceVisibility(id: number | string, isVisible: boolean) {
  const response = await fetch(apiUrl(`/cultural-services/${encodeURIComponent(String(id))}/visibility`), {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Accept: "application/json", ...getAuthHeaders() },
    body: JSON.stringify({ is_visible: isVisible }),
  })
  const data = await readJson(response)
  if (!response.ok || (data && typeof data === "object" && (data as Record<string, unknown>).success === false)) {
    throw new Error(getMessage(data, "No se pudo cambiar la visibilidad del servicio cultural."))
  }
  return data
}

export async function createArtisticArea(nombre: string) {
  const response = await fetch(apiUrl("/areas-artisticas/register"), {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json", ...getAuthHeaders() },
    body: JSON.stringify({ nombre }),
  })
  const data = await readJson(response)
  if (!response.ok) {
    throw new Error(getMessage(data, "No se pudo crear el área artística."))
  }
  bustQuery("admin:areas-artisticas")
  bustCatalog("areas-artisticas")
  return data
}

export async function deleteArtisticArea(id: number | string) {
  const response = await fetch(apiUrl(`/areas-artisticas/${encodeURIComponent(String(id))}`), {
    method: "DELETE",
    headers: { Accept: "application/json", ...getAuthHeaders() },
  })
  const data = await readJson(response)
  if (!response.ok) {
    throw new Error(getMessage(data, "No se pudo eliminar el área artística."))
  }
  bustQuery("admin:areas-artisticas")
  bustCatalog("areas-artisticas")
  return data
}

export async function createProfileTypeSc(nombre: string) {
  const response = await fetch(apiUrl("/tipos-servicio/register"), {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json", ...getAuthHeaders() },
    body: JSON.stringify({ nombre }),
  })
  const data = await readJson(response)
  if (!response.ok) {
    throw new Error(getMessage(data, "No se pudo crear el tipo de servicio."))
  }
  bustQuery("admin:tipos-servicio")
  bustCatalog("tipos-servicio")
  return data
}

export async function deleteProfileTypeSc(id: number | string) {
  const response = await fetch(apiUrl(`/tipos-servicio/${encodeURIComponent(String(id))}`), {
    method: "DELETE",
    headers: { Accept: "application/json", ...getAuthHeaders() },
  })
  const data = await readJson(response)
  if (!response.ok) {
    throw new Error(getMessage(data, "No se pudo eliminar el tipo de servicio."))
  }
  bustQuery("admin:tipos-servicio")
  bustCatalog("tipos-servicio")
  return data
}
