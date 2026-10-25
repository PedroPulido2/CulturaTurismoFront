"use client";

import { gdriveUrl } from "@/lib/events";

type FotoLike = {
  url_foto?: unknown;
  url?: unknown;
  is_portada?: unknown;
  id_foto?: unknown;
  id?: unknown;
};

type ItemLike = {
  url_foto?: unknown;
  fotos?: unknown;
};

function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function asFotos(value: unknown): FotoLike[] {
  return Array.isArray(value) ? (value as FotoLike[]) : [];
}

function isPortada(foto: FotoLike): boolean {
  return foto.is_portada === true || foto.is_portada === 1 || foto.is_portada === "1";
}

/**
 * Portada para tarjetas/listas/home:
 * url_foto (top-level) > foto con is_portada > fotos[0].
 * Usa || para que "" no bloquee el fallback.
 */
export function coverImage(item: ItemLike | null | undefined): string {
  if (!item) return "";
  const top = str(item.url_foto);
  const fotos = asFotos(item.fotos);
  const marcada = fotos.find(isPortada);
  const primera = fotos[0];
  const raw =
    top ||
    str(marcada?.url_foto) ||
    str(marcada?.url) ||
    str(primera?.url_foto) ||
    str(primera?.url) ||
    "";
  return raw ? gdriveUrl(raw) : "";
}

/**
 * Galería para el detalle:
 * normaliza fotos[] a {id,url,is_portada} e inyecta url_foto como
 * portada cuando no viene dentro de fotos[].
 */
export function galleryImages(
  data: ItemLike | null | undefined,
  altPrefix = "Fotografía",
): Array<{ id: string | number; url: string; alt: string; is_portada: boolean }> {
  const fotos = asFotos(data?.fotos);
  const top = str((data as ItemLike | undefined)?.url_foto);

  const mapped = fotos
    .map((foto, index) => ({
      id: str(foto.id_foto) || str(foto.id) || String(index),
      url: gdriveUrl(str(foto.url_foto) || str(foto.url)),
      alt: altPrefix,
      is_portada: isPortada(foto),
    }))
    .filter((f) => Boolean(f.url));

  if (top) {
    const topUrl = gdriveUrl(top);
    const alreadyIncluded = mapped.some((f) => f.url === topUrl);
    if (!alreadyIncluded) {
      mapped.unshift({ id: "portada", url: topUrl, alt: altPrefix, is_portada: true });
    } else if (!mapped.some((f) => f.is_portada)) {
      const found = mapped.find((f) => f.url === topUrl);
      if (found) found.is_portada = true;
    }
  }

  return mapped;
}

/** Portada ya resuelta desde una galería normalizada. */
export function posterFromGallery(
  gallery: Array<{ url: string; is_portada?: unknown }>,
): string {
  return gallery.find((f) => isPortada(f as FotoLike))?.url || gallery[0]?.url || "";
}
