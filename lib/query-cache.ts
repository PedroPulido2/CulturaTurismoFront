"use client"

/**
 * Caché en memoria con deduplicación de peticiones en vuelo.
 * Sirve para catálogos casi estáticos (TTL largo) y estadísticas (TTL corto),
 * evitando ráfagas de peticiones idénticas al montar secciones o por StrictMode.
 * Las mutaciones deben invalidar con bustQuery() para ver datos frescos.
 */

type Entry = { at: number; value: unknown }

const cache = new Map<string, Entry>()
const inflight = new Map<string, Promise<unknown>>()

export async function cachedQuery<T>(
  key: string,
  fetcher: () => Promise<T>,
  ttlMs = 60_000,
): Promise<T> {
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < ttlMs) {
    return hit.value as T
  }

  const ongoing = inflight.get(key)
  if (ongoing) {
    return ongoing as Promise<T>
  }

  const promise = fetcher().then(
    (value) => {
      cache.set(key, { at: Date.now(), value })
      inflight.delete(key)
      return value
    },
    (error) => {
      inflight.delete(key)
      throw error
    },
  )
  inflight.set(key, promise)
  return promise
}

/** Invalida una clave exacta. Sin argumentos limpia toda la caché. */
export function bustQuery(key?: string): void {
  if (key === undefined) {
    cache.clear()
    inflight.clear()
    return
  }
  cache.delete(key)
  inflight.delete(key)
}

/** Invalida todas las claves que empiecen por el prefijo dado. */
export function bustQueryPrefix(prefix: string): void {
  for (const key of [...cache.keys()]) {
    if (key.startsWith(prefix)) {
      cache.delete(key)
      inflight.delete(key)
    }
  }
}
