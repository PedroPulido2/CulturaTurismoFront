"use client";

import { useSyncExternalStore } from "react";

/**
 * Ruta de navegación (migas de pan) del panel admin.
 * Cada página publica su tramo: [{ etiqueta del módulo, volver }] +
 * opcionales (registro en edición, subcarpeta actual...). El shell
 * antepone siempre "Inicio" y lo renderiza arriba del contenido.
 */
export type AdminCrumb = {
  /** Texto visible del tramo. */
  label: string;
  /** Acción al hacer clic. Sin definir = tramo actual (no clicable). */
  onSelect?: () => void;
};

let trail: AdminCrumb[] = [];
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

/** Reemplaza el tramo publicado por la sección activa. */
export function setAdminTrail(items: AdminCrumb[]): void {
  trail = items;
  emit();
}

/** Tramo actual publicado (lectura puntual, fuera de React). */
export function getAdminTrail(): AdminCrumb[] {
  return trail;
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

/** Suscripción React al tramo publicado. */
export function useAdminTrail(): AdminCrumb[] {
  return useSyncExternalStore(subscribe, getAdminTrail, getAdminTrail);
}
