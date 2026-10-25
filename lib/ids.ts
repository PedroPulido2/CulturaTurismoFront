"use client"

// Helpers para IDs manuales con prefijo (ATR-, HOT-, RES-, AGE-, GUI-, EVT-).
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
