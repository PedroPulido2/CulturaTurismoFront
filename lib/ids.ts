"use client"

// Helpers para IDs manuales con prefijo (ATR-, HOT-, RES-, AGE-, GUI-, EV-).
// Regla backend: texto max 15 caracteres, único. Duplicado/ausente en crear -> 400.

export function splitIdNumber(id: unknown, prefix: string): number | null {
  if (typeof id !== "string") return null
  const match = id.match(new RegExp(`^${prefix}-(\\d+)$`, "i"))
  return match ? parseInt(match[1], 10) : null
}

export function nextPrefixedId(
  existingIds: (string | number | null | undefined)[],
  prefix: string,
  digits = 3,
): { full: string; num: string } {
  const nums = existingIds
    .map((id) => (typeof id === "number" ? id : splitIdNumber(id, prefix)))
    .filter((n): n is number => typeof n === "number" && !isNaN(n))
  const next = (nums.length > 0 ? Math.max(...nums) : 0) + 1
  const num = String(next).padStart(digits, "0")
  return { full: `${prefix}-${num}`, num }
}

export function nextIntId(existingIds: (string | number | null | undefined)[]): number {
  const nums = existingIds
    .map((id) => (typeof id === "number" ? id : parseInt(String(id ?? ""), 10)))
    .filter((n) => !isNaN(n))
  return (nums.length > 0 ? Math.max(...nums) : 0) + 1
}

export function isDuplicateId(id: string, existingIds: (string | number | null | undefined)[]): boolean {
  const norm = id.trim().toLowerCase()
  return existingIds.some((e) => String(e ?? "").trim().toLowerCase() === norm)
}

/** Detecta error 400 por id_* duplicado/ausente a partir del Error lanzado por la capa lib. */
export function isDuplicateIdError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err ?? "").toLowerCase()
  return /400/.test(msg) && /id_|duplic|unique|ya existe/.test(msg)
}

/** Suma 1 al consecutivo numérico de un ID con prefijo (ATR-009 -> ATR-010). */
export function bumpPrefixedId(pk: string): string {
  const m = pk.match(/^(.*?-)(\d+)$/)
  if (!m) return pk
  const [, prefix, num] = m
  return `${prefix}${String(parseInt(num, 10) + 1).padStart(num.length, "0")}`
}

/**
 * Reintenta una creación ante 400 por ID duplicado: incrementa el consecutivo
 * y vuelve a intentar hasta `maxAttempts` veces. Devuelve el resultado, el ID
 * finalmente usado y si hubo reintento (para avisar en el alert de éxito).
 */
export async function retryOnDuplicateId<T>(
  initialId: string,
  run: (id: string) => Promise<T>,
  maxAttempts = 5,
): Promise<{ result: T; usedId: string; retried: boolean }> {
  let id = initialId
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const result = await run(id)
      return { result, usedId: id, retried: id !== initialId }
    } catch (err) {
      if (attempt < maxAttempts - 1 && isDuplicateIdError(err)) {
        id = bumpPrefixedId(id)
        continue
      }
      throw err
    }
  }
  throw new Error(`El ID ${initialId} ya existe. Usa el siguiente consecutivo.`)
}
