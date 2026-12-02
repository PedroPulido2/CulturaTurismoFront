"use client";

import { apiUrl, getAuthHeaders } from "./api";
import { coverImage } from "./cover-image";
import { parseMeta, type Paged } from "./pagination";
import { buildListQuery } from "./list-query";

export type TourismItem = Record<string, unknown> & {
  id_atractivo_turistico?: number | string;
  nombre?: string;
  tipo?: string;
  descripcion?: string | null;
  horario?: string | null;
  url_foto?: string;
  is_visible?: boolean | number | string;
  direccion?: { direccion?: string } | string;
  fotos?: Array<{ url_foto?: string; is_portada?: boolean | number | string }>;
};

export function tourismCover(item: TourismItem): string {
  return coverImage(item as unknown as Record<string, unknown>);
}

async function readJson(response: Response) {
  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) return null;
  return response.json();
}

/**
 * Contrato B — search en nombre/descripcion + ?tipo= exacto, siempre antes del paginate().
 * Pública: GET /tourism?search=&tipo=&page=&per_page= (NUNCA is_visible).
 * Admin: GET /admin/tourism?search=&tipo=&page=&per_page=[&is_visible=].
 */
export async function getTourismPage(opts?: {
  page?: number;
  perPage?: number;
  search?: string;
  tipo?: string;
  isVisible?: boolean;
  admin?: boolean;
}): Promise<Paged<TourismItem>> {
  const page = Math.max(Math.floor(Number(opts?.page) || 1), 1);
  const perPage = Math.min(Math.max(Math.floor(Number(opts?.perPage) || 15), 1), 50);

  if (opts?.admin) {
    const qs = buildListQuery({
      page,
      perPage,
      isVisible: opts?.isVisible,
      search: opts?.search,
      filters: { tipo: opts?.tipo },
    });
    try {
      const adminResponse = await fetch(apiUrl(`/admin/tourism${qs}`), {
        headers: { Accept: "application/json", ...getAuthHeaders() },
      });
      if (adminResponse.ok) {
        const adminData = await readJson(adminResponse);
        const list = Array.isArray((adminData as { data?: unknown })?.data)
          ? ((adminData as { data: TourismItem[] }).data)
          : [];
        return { data: list, meta: parseMeta(adminData, page, perPage) };
      }
      if (adminResponse.status === 401) {
        throw new Error("Sesión expirada o sin permiso del módulo Atractivos Turísticos (401).");
      }
      if (adminResponse.status !== 404 && adminResponse.status !== 405) {
        throw new Error("Error en el servidor");
      }
    } catch (err) {
      if (err instanceof Error && /401|Error en el servidor/.test(err.message)) throw err;
    }
  }

  const qs = buildListQuery({ page, perPage, search: opts?.search, filters: { tipo: opts?.tipo } });
  const response = await fetch(apiUrl(`/tourism${qs}`));
  if (!response.ok) throw new Error("Error en la red");
  const result = await response.json();
  const list: TourismItem[] = Array.isArray(result?.data) ? result.data : [];
  return { data: list, meta: parseMeta(result, page, perPage) };
}

/**
 * Barrido público completo (todas las páginas de 50, tope 40) para
 * orden aleatorio en la vitrina: se mezcla en cliente y se pagina localmente. */
export async function fetchAllTourism(): Promise<TourismItem[]> {
  const all: TourismItem[] = [];
  const MAX_PAGES = 40;
  for (let page = 1; page <= MAX_PAGES; page++) {
    const paged = await getTourismPage({ page, perPage: 50 });
    if (!Array.isArray(paged.data) || paged.data.length === 0) break;
    all.push(...paged.data);
    if (paged.meta.last_page > 0 && page >= paged.meta.last_page) break;
  }
  return all;
}

/**
 * Todos los IDs de atractivo (admin, sin filtros) para calcular el consecutivo
 * global: el sugerido al crear es uno más que el último registrado, no el
 * máximo de la página actual. Recorre páginas de 50 (tope 40).
 */
export async function fetchAllTourismIds(): Promise<string[]> {
  const ids: string[] = [];
  let page = 1;
  const MAX_PAGES = 40;
  for (;;) {
    const qs = buildListQuery({ page, perPage: 50 });
    const response = await fetch(apiUrl(`/admin/tourism${qs}`), {
      headers: { Accept: "application/json", ...getAuthHeaders() },
    });
    if (!response.ok) break;
    const data = await readJson(response);
    const list: TourismItem[] = Array.isArray((data as { data?: unknown })?.data)
      ? ((data as { data: TourismItem[] }).data)
      : [];
    for (const item of list) {
      const id = String(item.id_atractivo_turistico ?? "");
      if (id) ids.push(id);
    }
    const meta = parseMeta(data, page, 50);
    if (page >= meta.last_page || page >= MAX_PAGES) break;
    page += 1;
  }
  return ids;
}
