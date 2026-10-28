"use client";

import { apiUrl } from "./api";
import { bustQuery, bustQueryPrefix, cachedQuery } from "./query-cache";

export type CatalogItem = {
  id: string;
  nombre: string;
};

function pickId(raw: Record<string, unknown>): string {
  const candidates = [
    raw.id,
    raw.id_tipo_cocina,
    raw.id_Tipo_Cocina,
    raw.id_area_artistica,
    raw.id_tipo_servicio,
    raw.id_publico_dirigido,
    raw.id_tipo_agencia,
    raw.id_especialidad,
    raw.id_disponibilidad,
    raw.id_tipo_publico,
  ];
  for (const c of candidates) {
    if (c !== null && c !== undefined && String(c).trim() !== "") return String(c);
  }
  return "";
}

function normalizeList(json: unknown): CatalogItem[] {
  const arr = Array.isArray(json)
    ? json
    : Array.isArray((json as { data?: unknown })?.data)
      ? ((json as { data: unknown[] }).data)
      : [];
  return (arr as Record<string, unknown>[])
    .map((r) => ({ id: pickId(r), nombre: String(r.nombre ?? "") }))
    .filter((i) => i.id && i.nombre);
}

/** Catálogos de lectura pública (sin token). Fallback [] si el back no los expone.
 * Se cachean 5 minutos (con vuelos compartidos) porque casi no cambian. */
async function fetchCatalog(route: string): Promise<CatalogItem[]> {
  return cachedQuery(
    `cat:${route}`,
    async () => {
      try {
        const res = await fetch(apiUrl(route), { headers: { Accept: "application/json" } });
        if (!res.ok) return [];
        return normalizeList(await res.json().catch(() => null));
      } catch {
        return [];
      }
    },
    5 * 60_000,
  );
}

/** Invalida el caché de un catálogo (o todos si no se indica ruta). */
export function bustCatalog(route?: string): void {
  if (route) bustQuery(`cat:${route}`)
  else bustQueryPrefix("cat:")
}

export const getTiposCocinaCatalog = () => fetchCatalog("tipos-cocina");
export const getAreasArtisticasCatalog = () => fetchCatalog("areas-artisticas");
export const getTiposServicioCatalog = () => fetchCatalog("tipos-servicio");
export const getTiposAgenciaCatalog = () => fetchCatalog("tipos-agencia");
export const getEspecialidadesCatalog = () => fetchCatalog("especialidades");
export const getDisponibilidadesCatalog = () => fetchCatalog("disponibilidades");
export const getTiposPublicoCatalog = () => fetchCatalog("tipos-publico");
// Singular confirmado por el usuario.
export const getPublicoDirigidoCatalog = () => fetchCatalog("publico-dirigido");
