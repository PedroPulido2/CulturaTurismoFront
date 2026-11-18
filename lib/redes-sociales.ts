/**
 * Utilidades para manejar redes sociales
 * Centraliza la lógica de mapeo para mejorar escalabilidad y mantenibilidad
 */

export interface RedSocialItem {
  id_redes_sociales: number;
  pivot?: {
    url: string;
  };
  url?: string;
}

export interface RedesMapeadas {
  facebook?: string;
  instagram?: string;
  whatsapp?: string;
  website?: string;
}

/**
 * Mapeo de IDs de redes sociales a sus nombres
 * Basado en la tabla redes_sociales de la base de datos (solo existen 1-8):
 * 1 Facebook, 2 Instagram, 3 Otro, 4 Sitio web, 5 Spotify, 6 TikTok, 7 X, 8 YouTube.
 * NO existe fila de WhatsApp: se reutiliza el slot genérico "Otro" (3) para
 * no romper la regla exists del backend. Si el back agrega WhatsApp (id 9),
 * basta con cambiar WHATSAPP a 9 (las lecturas ya aceptan [9, 3]).
 */
export const RED_SOCIAL_IDS = {
  FACEBOOK: 1,
  INSTAGRAM: 2,
  OTRO: 3,
  WEBSITE: 4,
  SPOTIFY: 5,
  TIKTOK: 6,
  X: 7,
  YOUTUBE: 8,
  WHATSAPP: 3,
} as const;

/**
 * Extrae la URL de una red social del objeto retornado por Laravel
 * Laravel con belongsToMany y withPivot devuelve la URL en pivot.url
 */
export function extractRedSocialUrl(red: RedSocialItem): string | undefined {
  return red.pivot?.url || red.url;
}

/**
 * Mapea un array de redes sociales a un objeto con las URLs por tipo
 */
export function mapearRedesSociales(rawRedes: RedSocialItem[] | undefined): RedesMapeadas {
  const redesMap: RedesMapeadas = {};

  if (!Array.isArray(rawRedes)) {
    return redesMap;
  }

  rawRedes.forEach((rs) => {
    const id = Number(rs.id_redes_sociales);
    const url = extractRedSocialUrl(rs);

    if (!url) return;

    switch (id) {
      case RED_SOCIAL_IDS.FACEBOOK:
        redesMap.facebook = url;
        break;
      case RED_SOCIAL_IDS.INSTAGRAM:
        redesMap.instagram = url;
        break;
      case RED_SOCIAL_IDS.OTRO:
      case RED_SOCIAL_IDS.WHATSAPP:
        redesMap.whatsapp = url;
        break;
      case RED_SOCIAL_IDS.WEBSITE:
        redesMap.website = url;
        break;
    }
  });

  return redesMap;
}

/**
 * Normaliza una URL de red social / sitio web guardada como texto libre.
 * - Si ya trae esquema (http/https) se usa tal cual.
 * - Si parece dominio (tiene punto antes del primer `/`: ej. `www.facebook.com/yo`)
 *   se le antepone `https://` (sin esto el navegador la trata como ruta relativa).
 * - Si es un handle suelto (`mihotel`, `@mihotel`) se construye con `handleBase`
 *   (ej. `facebook.com` -> `https://facebook.com/mihotel`).
 */
export function normalizeSocialUrl(value: unknown, handleBase?: string): string | undefined {
  if (typeof value !== "string") return undefined;
  const v = value.trim();
  if (!v) return undefined;
  if (/^https?:\/\//i.test(v)) return v;
  if (v.startsWith("//")) return `https:${v}`;
  const hostPart = v.split("/")[0];
  if (hostPart.includes(".")) return `https://${v.replace(/^@/, "")}`;
  const handle = v.replace(/^@/, "");
  if (handleBase) return `https://${handleBase}/${handle}`;
  return `https://${handle}`;
}
/**
 * Convierte un objeto de redes mapeadas al formato que espera el backend
 */
export function redesMapeadasToBackend(redes: RedesMapeadas): Array<{ id_redes_sociales: number; url: string }> {
  const result: Array<{ id_redes_sociales: number; url: string }> = [];

  if (redes.facebook?.trim()) {
    result.push({ id_redes_sociales: RED_SOCIAL_IDS.FACEBOOK, url: redes.facebook.trim() });
  }
  if (redes.instagram?.trim()) {
    result.push({ id_redes_sociales: RED_SOCIAL_IDS.INSTAGRAM, url: redes.instagram.trim() });
  }
  if (redes.whatsapp?.trim()) {
    result.push({ id_redes_sociales: RED_SOCIAL_IDS.WHATSAPP, url: redes.whatsapp.trim() });
  }
  if (redes.website?.trim()) {
    result.push({ id_redes_sociales: RED_SOCIAL_IDS.WEBSITE, url: redes.website.trim() });
  }

  return result;
}

/**
 * Obtiene la URL de una red social específica por sus IDs
 */
export function getRedSocialUrlPorId(
  rawRedes: RedSocialItem[] | undefined,
  ids: number[],
  fallback: string = ""
): string {
  if (!Array.isArray(rawRedes)) return fallback;

  const red = rawRedes.find((r) => ids.includes(Number(r.id_redes_sociales)));
  return red ? (extractRedSocialUrl(red) || fallback) : fallback;
}
