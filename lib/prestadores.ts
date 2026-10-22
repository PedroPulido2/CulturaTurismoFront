"use client"

import { apiUrl } from "@/lib/api"
import { gdriveUrl } from "@/lib/events"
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
    idiomas,
    especialidades,
  } as Provider
}

/**
 * Descarga TODAS las páginas de una categoría (?per_page=50) para que el
 * buscador, el filtro de cocina y la paginación de 20 operen sobre el
 * conjunto completo del lado del cliente. Compatible con el shape viejo
 * (lista sin meta).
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
