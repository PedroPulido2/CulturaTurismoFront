"use client"

import { Skeleton } from "@/components/ui/skeleton"

/**
 * Esqueleto de carga para las vistas públicas por ID
 * (atractivos, prestadores, eventos y servicios culturales).
 * Replica la estructura del detalle (hero + contenido + sidebar)
 * para evitar la pantalla de carga con spinner.
 */
export function DetailSkeleton() {
  return (
    <div className="min-h-screen bg-white" aria-busy="true" aria-label="Cargando detalle">
      {/* HERO */}
      <section className="relative min-h-[620px] w-full overflow-hidden bg-neutral-900 pt-24 pb-12 lg:min-h-[680px]">
        <div className="relative z-10 mx-auto max-w-[1600px] px-4 sm:px-6 lg:px-8">
          {/* Breadcrumb */}
          <div className="mb-6 flex items-center gap-2">
            <Skeleton className="h-4 w-14 bg-white/15" />
            <Skeleton className="h-4 w-4 rounded-full bg-white/10" />
            <Skeleton className="h-4 w-32 bg-white/15" />
            <Skeleton className="h-4 w-4 rounded-full bg-white/10" />
            <Skeleton className="h-4 w-40 bg-white/15" />
          </div>

          <div className="grid items-center gap-8 translate-y-4 lg:translate-y-12 lg:grid-cols-[480px_1fr] xl:grid-cols-[520px_1fr]">
            {/* Póster */}
            <div className="flex flex-col items-center lg:items-start">
              <Skeleton className="aspect-[4/3] w-full max-w-[480px] rounded-2xl border-2 border-white/20 bg-white/10" />
              <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                {[1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} className="h-11 w-11 rounded-full bg-white/10" />
                ))}
              </div>
            </div>

            {/* Info */}
            <div className="flex flex-col items-start space-y-6">
              <div className="flex flex-wrap items-center gap-2.5">
                <Skeleton className="h-8 w-36 rounded-full bg-white/10" />
                <Skeleton className="h-8 w-28 rounded-full bg-white/10" />
              </div>
              <Skeleton className="h-12 w-3/4 rounded-xl bg-white/15 sm:h-16" />
              <Skeleton className="h-6 w-1/2 rounded-lg bg-white/10" />
              <Skeleton className="h-[76px] w-72 rounded-2xl bg-white/10" />
              <Skeleton className="h-10 w-40 rounded-xl bg-white/10" />
            </div>
          </div>
        </div>
      </section>

      {/* CONTENIDO */}
      <main className="mx-auto max-w-[1600px] px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[1fr_380px]">
          <div className="space-y-12">
            {/* Galería */}
            <div className="rounded-3xl border border-gray-100 bg-white p-8 shadow-sm">
              <Skeleton className="mb-4 h-4 w-44 rounded bg-gray-200" />
              <Skeleton className="mb-6 h-8 w-64 rounded-lg bg-gray-200" />
              <Skeleton className="aspect-[16/9] w-full rounded-xl bg-gray-200" />
            </div>
            {/* Descripción */}
            <div className="rounded-3xl border border-gray-100 bg-white p-8 shadow-sm">
              <Skeleton className="mb-6 h-8 w-56 rounded-lg bg-gray-200" />
              <div className="space-y-3">
                <Skeleton className="h-4 w-full rounded bg-gray-200" />
                <Skeleton className="h-4 w-full rounded bg-gray-200" />
                <Skeleton className="h-4 w-5/6 rounded bg-gray-200" />
                <Skeleton className="h-4 w-4/6 rounded bg-gray-200" />
              </div>
            </div>
            {/* Fichas */}
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <Skeleton className="h-36 rounded-3xl bg-gray-100" />
              <Skeleton className="h-36 rounded-3xl bg-gray-100" />
            </div>
          </div>

          {/* Sidebar */}
          <aside>
            <div className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
              <Skeleton className="mb-4 h-6 w-48 rounded-lg bg-gray-200" />
              <div className="space-y-4">
                {[1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} className="h-[68px] rounded-2xl bg-gray-100" />
                ))}
              </div>
              <Skeleton className="mt-6 h-11 w-full rounded-xl bg-gray-200" />
            </div>
          </aside>
        </div>
      </main>
    </div>
  )
}
