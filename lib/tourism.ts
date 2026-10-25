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
