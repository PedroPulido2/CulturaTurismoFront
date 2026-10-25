"use client";

export const PER_PAGE_OPTIONS = [10, 15, 25, 50] as const;
export const DEFAULT_PER_PAGE = 15;
export const MIN_PER_PAGE = 1;
export const MAX_PER_PAGE = 50;

export type PageMeta = {
  current_page: number;
  per_page: number;
  total: number;
  last_page: number;
};

export type Paged<T> = {
  data: T[];
  meta: PageMeta;
};

export const EMPTY_META: PageMeta = {
  current_page: 1,
  per_page: DEFAULT_PER_PAGE,
  total: 0,
  last_page: 1,
};

export function clampPerPage(value: unknown): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return DEFAULT_PER_PAGE;
  return Math.min(Math.max(Math.floor(n), MIN_PER_PAGE), MAX_PER_PAGE);
}

export function clampPage(value: unknown): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 1) return 1;
  return Math.floor(n);
}

/**
 * Construye ?page=&per_page=[&is_visible=].
 * is_visible SOLO se agrega cuando se pasa explícito (vistas admin /api/admin/*).
 * El front nunca debe mandarlo a rutas públicas.
 */
export function buildPageParams(
  page: unknown,
  perPage: unknown = DEFAULT_PER_PAGE,
  isVisible?: boolean,
): string {
  const params = new URLSearchParams();
  params.set("page", String(clampPage(page)));
  params.set("per_page", String(clampPerPage(perPage)));
  if (isVisible !== undefined) params.set("is_visible", String(isVisible));
  return `?${params.toString()}`;
}

function num(value: unknown, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : fallback;
}

/** Lee last_page/total SOLO desde meta. Sin meta -> EMPTY_META con total 0. */
export function parseMeta(json: unknown, page: number, perPage: number): PageMeta {
  if (json && typeof json === "object") {
    const meta = (json as Record<string, unknown>).meta;
    if (meta && typeof meta === "object") {
      const m = meta as Record<string, unknown>;
      const total = num(m.total, 0);
      const last = num(m.last_page, 1);
      return {
        current_page: num(m.current_page, page) || 1,
        per_page: num(m.per_page, perPage) || perPage,
        total,
        last_page: Math.max(last, 1),
      };
    }
  }
  return { current_page: page, per_page: perPage, total: 0, last_page: 1 };
}

export function extractDataArray(json: unknown): Record<string, unknown>[] {
  if (Array.isArray(json)) return json as Record<string, unknown>[];
  if (json && typeof json === "object") {
    const record = json as Record<string, unknown>;
    for (const key of ["data", "items", "results", "services", "servicios", "events", "eventos"]) {
      if (Array.isArray(record[key])) return record[key] as Record<string, unknown>[];
    }
  }
  return [];
}

/** Ventana de 5 alrededor de current_page. */
export function pageWindow(current: number, last: number, size = 5): number[] {
  const total = Math.max(last, 1);
  const cur = Math.min(Math.max(current, 1), total);
  let start = Math.max(cur - Math.floor(size / 2), 1);
  const end = Math.min(start + size - 1, total);
  start = Math.max(end - size + 1, 1);
  const out: number[] = [];
  for (let p = start; p <= end; p++) out.push(p);
  return out;
}

export function pageRangeText(meta: PageMeta): { from: number; to: number } {
  if (meta.total <= 0) return { from: 0, to: 0 };
  const from = (meta.current_page - 1) * meta.per_page + 1;
  return { from, to: Math.min(meta.current_page * meta.per_page, meta.total) };
}
