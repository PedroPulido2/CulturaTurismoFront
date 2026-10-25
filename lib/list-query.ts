"use client";

import { useEffect, useState } from "react";
import { DEFAULT_PER_PAGE, MAX_PER_PAGE, MIN_PER_PAGE } from "./pagination";

export function cleanSearch(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function cleanFilterValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  const s = String(value).trim();
  if (!s || s.toLowerCase() === "all" || s.toLowerCase() === "todos") return "";
  return s;
}

/**
 * Construye ?page=&per_page=[&is_visible=][&search=][&sort=][&filtros...].
 * - is_visible SOLO se agrega cuando se pasa explícito (vistas admin /api/admin/*).
 *   El front NUNCA lo manda a rutas públicas.
 * - search y filtros exactos se omiten cuando están vacíos / "all".
 * - sort se serializa tal cual (ej. "-calificacion_salud,nombre"). Un sort inválido
 *   lo ignora el back (200 con orden por defecto), nunca 500.
 * Contrato B: siempre antes del paginate() del back; el meta no cambia de forma.
 */
export function buildListQuery(opts: {
  page?: unknown;
  perPage?: unknown;
  isVisible?: boolean;
  search?: unknown;
  sort?: unknown;
  filters?: Record<string, unknown>;
}): string {
  const pageNum = Number(opts.page);
  const perNum = Number(opts.perPage);
  const page = Number.isFinite(pageNum) && pageNum >= 1 ? Math.floor(pageNum) : 1;
  const perPage = Number.isFinite(perNum)
    ? Math.min(Math.max(Math.floor(perNum), MIN_PER_PAGE), MAX_PER_PAGE)
    : DEFAULT_PER_PAGE;

  const params = new URLSearchParams();
  params.set("page", String(page));
  params.set("per_page", String(perPage));
  if (opts.isVisible !== undefined) params.set("is_visible", String(opts.isVisible));

  const search = cleanSearch(opts.search);
  if (search) params.set("search", search);

  const sort = typeof opts.sort === "string" ? opts.sort.trim() : "";
  if (sort) params.set("sort", sort);

  if (opts.filters) {
    for (const [key, value] of Object.entries(opts.filters)) {
      const clean = cleanFilterValue(value);
      if (clean) params.set(key, clean);
    }
  }
  return `?${params.toString()}`;
}

/** Search con debounce 400ms: el input escribe instantáneo, la query viaja debounced. */
export function useDebouncedValue<T>(value: T, delayMs = 400): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}
