"use client";

/** Coordenadas normalizadas (siempre number). */
export interface LatLng {
  lat: number;
  lng: number;
}

function toNum(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/** Valida rango geográfico y descarta el (0,0) que el front usa como "sin ubicación". */
export function isValidCoords(lat: unknown, lng: unknown): boolean {
  const la = toNum(lat);
  const ln = toNum(lng);
  if (la === null || ln === null) return false;
  if (la === 0 && ln === 0) return false;
  return la >= -90 && la <= 90 && ln >= -180 && ln <= 180;
}

/**
 * Extrae coords de cualquier shape del back:
 * top-level (latitud/longitud, lat/lng) o anidadas
 * (direccion.latitud/longitud, direccion_obj, ubicacion...).
 * El back de prestadores devuelve:
 *   direccion: { id_direccion, direccion, latitud, longitud }
 * mientras el front guarda latitud/longitud top-level.
 */
export function extractCoords(item: any): LatLng | null {
  if (!item || typeof item !== "object") return null;
  const nested = [
    item.direccion,
    item.direccion_obj,
    item.direccionObj,
    item.ubicacion,
    item.location,
    item.coords,
    item.coordenadas,
  ].find((v) => v && typeof v === "object");

  const lat =
    toNum(item.latitud) ??
    toNum(item.lat) ??
    toNum(item.latitude) ??
    (nested ? toNum((nested as any).latitud ?? (nested as any).lat) : null);
  const lng =
    toNum(item.longitud) ??
    toNum(item.lng) ??
    toNum(item.lon) ??
    toNum(item.longitude) ??
    (nested ? toNum((nested as any).longitud ?? (nested as any).lng) : null);

  if (lat === null || lng === null) return null;
  if (!isValidCoords(lat, lng)) return null;
  return { lat, lng };
}

/** Extrae la dirección en texto sin importar si viene como string u objeto. */
export function extractDireccionTexto(item: any, fallback = "Sogamoso"): string {
  const d = item?.direccion;
  if (typeof d === "string" && d.trim()) return d;
  if (d && typeof d === "object" && typeof (d as any).direccion === "string" && (d as any).direccion.trim()) {
    return (d as any).direccion;
  }
  if (typeof item?.address === "string" && item.address.trim()) return item.address;
  return fallback;
}
