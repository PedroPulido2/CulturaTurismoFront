"use client"

import { apiUrl } from "@/lib/api"
import { gdriveUrl } from "@/lib/events"
import { parseMeta, type Paged } from "@/lib/pagination"
import { buildListQuery } from "@/lib/list-query"
import type { Provider, ProviderCategory } from "@/app/(public)/prestadores_servicios/provider-card"

/** Categoría de la UI (tabs/filtros) */
export type PrestadorTab = "hoteles" | "restaurantes" | "agencias" | "guias"

/** Endpoint público del backend por categoría */
export const PRESTADOR_ENDPOINTS: Record<PrestadorTab, { route: string; category: ProviderCategory }> = {
  hoteles: { route: "hotel", category: "hotel" },
  restaurantes: { route: "restaurant", category: "restaurante" },
  agencias: { route: "agency", category: "agencia" },
  guias: { route: "guide", category: "guia" },
}

/** Respuesta paginada de la nueva API vitrina */
interface PaginatedResponse {
  success: boolean
  data: any[]
  meta?: {
    current_page: number
    per_page: number
    total: number
    last_page: number
  }
}

const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1566073771259-6a8506099945?w=800"

function pickSocialUrl(redes: any[], ...keywords: string[]): string {
  const found = redes.find((r: any) =>
    keywords.some((k) => r?.nombre?.toLowerCase().includes(k))
  )
  return found?.url ?? found?.pivot?.url ?? ""
}

/**
 * Normaliza un registro del backend (shape nuevo vitrina o shape viejo
 * con fotos[]/pivot) al tipo Provider que consume el ProviderCard.
 */
export function normalizeProvider(item: any, category: ProviderCategory): Provider {
  const redes: any[] = Array.isArray(item.redes)
    ? item.redes
    : Array.isArray(item.redes_sociales)
      ? item.redes_sociales
      : Array.isArray(item.redesSociales)
        ? item.redesSociales
        : []

  // Foto: url_foto (nuevo) -> portada de fotos[] -> primera foto -> fallback
  const fotoPortada =
    item.fotos?.find?.((f: any) => f.is_portada) ?? item.fotos?.[0]
  const imageUrl = gdriveUrl(item.url_foto || fotoPortada?.url_foto || "") || FALLBACK_IMAGE

  // Tipo de cocina: objeto nuevo, string u objeto viejo, u otras variantes
  const idTipoCocina =
    item.id_tipo_cocina ??
    item.id_Tipo_Cocina ??
    item.tipo_cocina_id ??
    item.tipo_cocina?.id_tipo_cocina ??
    item.tipo_cocina?.id_Tipo_Cocina ??
    item.tipoCocina?.id_tipo_cocina ??
    item.tipoCocina?.id_Tipo_Cocina ??
    item.tipoCocina?.id ??
    null

  const nombreCocina =
    typeof item.tipo_cocina === "string"
      ? item.tipo_cocina
      : (
          item.tipo_cocina?.nombre ??
          item.tipoCocina?.nombre ??
          item.tipo_cocina_nombre ??
          ""
        )

  const objetoCocina =
    idTipoCocina !== null && idTipoCocina !== undefined
      ? { id_tipo_cocina: idTipoCocina, nombre: nombreCocina || undefined }
      : nombreCocina
        ? { id_tipo_cocina: null, nombre: nombreCocina }
        : undefined

  // Idiomas: string separado por comas -> array
  const idiomas = Array.isArray(item.idiomas)
    ? item.idiomas
    : typeof item.idiomas === "string" && item.idiomas.trim() !== ""
      ? item.idiomas.split(",").map((s: string) => s.trim()).filter(Boolean)
      : []

  // Especialidad singular (nueva API) -> especialidades[] del card
  const especialidadNombre =
    typeof item.especialidad === "string"
      ? item.especialidad
      : (item.especialidad?.nombre ?? "")
  const especialidades = Array.isArray(item.especialidades)
    ? item.especialidades
    : especialidadNombre
      ? [especialidadNombre]
      : []

  return {
    ...item,
    id: String(
      item.id_hotel ??
      item.id_restaurante ??
      item.id_agencia ??
      item.id_guia ??
      item.id ??
      ""
    ),
    name: item.nombre ?? item.name ?? "Prestador Turístico",
    category,
    isvisible: item.is_visible ?? item.isvisible ?? item.isVisible ?? true,
    id_tipo_cocina: idTipoCocina,
    tipo_cocina: objetoCocina,
    direccion:
      typeof item.direccion === "object"
        ? (item.direccion?.direccion ?? "")
        : (item.direccion ?? ""),
    celular: item.celular != null ? String(item.celular) : undefined,
    correo: item.correo ?? item.email ?? undefined,
    documento: item.n_cedula != null ? String(item.n_cedula) : (item.documento ?? undefined),
    imageUrl,
    instagram: pickSocialUrl(redes, "instagram") || undefined,
    facebook: pickSocialUrl(redes, "facebook") || undefined,
    website:
      pickSocialUrl(redes, "web", "sitio", "pagina", "página", "page") || undefined,
    calificacion_salud: item.calificacion_salud ?? undefined,
    apellido: item.apellido ?? undefined,
    numero_tarjeta:
      item.numero_tarjeta ??
      item.num_tarjeta_profesional ??
      item.tarjeta ??
      undefined,
    genero: item.genero ?? item.sexo ?? undefined,
    idiomas,
    especialidades,
  } as Provider
}

export type ProviderFilters = {
  page?: number;
  perPage?: number;
  search?: string;
  sort?: string;
  id_tipo_cocina?: string;
  id_tipo_agencia?: string;
  id_especialidad?: string;
  id_disponibilidad?: string;
  id_tipo_publico?: string;
};

/**
 * Contrato B — una sola página por categoría, filtros server-side antes del paginate().
 * - hotel: ?search= (nombre) [+ ?sort=, ej. "-calificacion_salud,nombre"]
 * - restaurant: ?search= (nombre, platos_principales) + ?id_tipo_cocina=
 * - agency: ?search= (nombre, destinos_principales) + ?id_tipo_agencia=
 * - guide: ?search= (nombre, idiomas, principales_atractivos, descripcion)
 *   + ?id_especialidad=, ?id_disponibilidad=, ?id_tipo_publico=
 * Pública: NUNCA manda is_visible. Retorna {data, meta}; last_page/total SOLO desde meta.
 * Ordenables hotel: calificacion_salud, nombre, id_hotel. Sort inválido -> el back
 * lo ignora (200 con orden por defecto).
 */
export async function fetchProvidersPage(
  tab: PrestadorTab,
  opts?: ProviderFilters,
): Promise<Paged<Provider>> {
  const { route, category } = PRESTADOR_ENDPOINTS[tab];
  const page = Math.max(Math.floor(Number(opts?.page) || 1), 1);
  const perPage = Math.min(Math.max(Math.floor(Number(opts?.perPage) || 15), 1), 50);

  const qs = buildListQuery({
    page,
    perPage,
    search: opts?.search,
    sort: opts?.sort,
    filters: {
      id_tipo_cocina: tab === "restaurantes" ? opts?.id_tipo_cocina : undefined,
      id_tipo_agencia: tab === "agencias" ? opts?.id_tipo_agencia : undefined,
      id_especialidad: tab === "guias" ? opts?.id_especialidad : undefined,
      id_disponibilidad: tab === "guias" ? opts?.id_disponibilidad : undefined,
      id_tipo_publico: tab === "guias" ? opts?.id_tipo_publico : undefined,
    },
  });

  const res = await fetch(apiUrl(`${route}${qs}`));
  if (!res.ok) {
    throw new Error("No se pudo obtener la información de los prestadores.");
  }
  const json: PaginatedResponse & { message?: string } = await res.json();
  if (json.success === false || !Array.isArray(json.data)) {
    throw new Error(json.message || "Error inesperado del servidor.");
  }
  return {
    data: json.data.map((item) => normalizeProvider(item, category)),
    meta: parseMeta(json, page, perPage),
  };
}

/**
 * Recomendados globales — ranking del back, NO de la página actual.
 * GET /api/hotel/destacados?per_page=limit (default 8, tope 50).
 * Solo visibles, ya ordenados (mejor calificacion_salud primero, null al final).
 * Acepta ?search= y ?page= en el back, pero el front lo llama sin search, page 1.
 * No admite ?sort= (ranking fijo por diseño).
 * Fallback equivalente si destacados no estuviera disponible:
 * GET /api/hotel?sort=-calificacion_salud&per_page=limit&page=1
 * calificacion_salud: numérico nullable 0-5 con 2 decimales, puede venir como
 * string ("4.90") o null; normalizeProvider lo preserva tal cual.
 */
export async function fetchHotelesRecomendados(limit = 8): Promise<Provider[]> {
  const perPage = Math.min(Math.max(Math.floor(Number(limit) || 8), 1), 50);
  const res = await fetch(apiUrl(`hotel/destacados?per_page=${perPage}`));
  if (!res.ok) {
    throw new Error("No se pudo obtener los hoteles recomendados.");
  }
  const json: PaginatedResponse & { message?: string } = await res.json();
  if (json.success === false || !Array.isArray(json.data)) {
    throw new Error(json.message || "Error inesperado del servidor.");
  }
  return json.data.map((item) => normalizeProvider(item, "hotel"));
}

/**
 * LEGACY: descarga TODAS las páginas (para destacados). No usar para listados:
 * los listados deben pedir una sola página con fetchProvidersPage.
 * Para recomendados globales usar fetchHotelesRecomendados().
 */
export async function fetchAllProviders(tab: PrestadorTab): Promise<Provider[]> {
  const { route, category } = PRESTADOR_ENDPOINTS[tab]
  const all: any[] = []
  let page = 1
  // Tope de seguridad por si meta viniera malformado
  const MAX_PAGES = 20

  for (;;) {
    const res = await fetch(apiUrl(`${route}?per_page=50&page=${page}`))
    if (!res.ok) {
      throw new Error("No se pudo obtener la información de los prestadores.")
    }
    const json: PaginatedResponse & { message?: string } = await res.json()
    if (json.success === false || !Array.isArray(json.data)) {
      throw new Error(json.message || "Error inesperado del servidor.")
    }

    all.push(...json.data)

    const lastPage = json.meta?.last_page
    if (!lastPage || !Number.isFinite(lastPage) || page >= lastPage) break
    page += 1
    if (page > MAX_PAGES) break
  }

  // La vitrina nueva ya filtra is_visible=true; el shape viejo puede traer ocultos.
  // Excepción: agencias (el back filtra por visibilidad): se muestran sin
  // filtrar en el front. Cuando el back normalice las banderas, basta con
  // quitar la categoría de esta lista.
  const SKIP_VISIBILITY_FILTER: PrestadorTab[] = ["agencias"]
  const applyVisibilityFilter = !SKIP_VISIBILITY_FILTER.includes(tab)
  return all
    .filter((item) => {
      if (!item) return false
      if (!applyVisibilityFilter) return true
      const v = item.is_visible ?? item.isvisible ?? item.isVisible
      return v === undefined || v === true || v === 1 || v === "1"
    })
    .map((item) => normalizeProvider(item, category))
}
