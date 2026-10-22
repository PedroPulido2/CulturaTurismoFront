"use client"

import { Suspense, useEffect, useMemo, useState } from "react"
import { useSearchParams } from "next/navigation"
import { Search, Hotel, Utensils, BriefcaseBusiness, UserRound, X, SlidersHorizontal, Sparkles, Building2 } from "lucide-react"

import { apiUrl } from "@/lib/api"
import { ProviderCard, type Provider } from "@/app/(public)/prestadores_servicios/provider-card"
import { fetchAllProviders, PRESTADOR_ENDPOINTS, type PrestadorTab } from "@/lib/prestadores"
import { MuiscaSunIcon } from "@/components/icon-sol"

interface TipoCocina {
  id_tipo_cocina: number
  nombre: string
}

const categories: { value: PrestadorTab; label: string; icon: any }[] = [
  { value: "hoteles", label: "Hoteles", icon: Hotel },
  { value: "restaurantes", label: "Restaurantes", icon: Utensils },
  { value: "agencias", label: "Agencias", icon: BriefcaseBusiness },
  { value: "guias", label: "Guías turísticos", icon: UserRound },
]

const DEFAULT_TAB: PrestadorTab = "hoteles"

export default function PrestadoresPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-gray-50">
          <div className="text-center">
            <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-4 border-gray-200 border-t-[#6b1d1d]" />
            <p className="text-sm text-gray-500">Cargando prestadores...</p>
          </div>
        </div>
      }
    >
      <PrestadoresContent />
    </Suspense>
  )
}

function PrestadoresContent() {
  const searchParams = useSearchParams()

  const [providers, setProviders] = useState<Provider[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [selectedCategory, setSelectedCategory] = useState<PrestadorTab>(DEFAULT_TAB)
  const [searchQuery, setSearchQuery] = useState("")
  const [currentPage, setCurrentPage] = useState(1)
  const itemsPerPage = 20

  const [tiposCocina, setTiposCocina] = useState<TipoCocina[]>([])
  const [selectedTipoCocina, setSelectedTipoCocina] = useState<string>("all")

  /* Obtener catálogo de tipos de cocina */
  useEffect(() => {
    const fetchCocinas = async () => {
      try {
        const res = await fetch(apiUrl("tipos-cocina"))
        if (res.ok) {
          const json = await res.json()
          if (json.success && Array.isArray(json.data)) {
            const mappedTipos = json.data.map((t: any) => ({
              ...t,
              id_tipo_cocina: t.id_Tipo_Cocina ?? t.id_tipo_cocina,
            }))
            setTiposCocina(mappedTipos)
          }
        }
      } catch (err) {
        console.error("Error al obtener los tipos de cocina:", err)
      }
    }
    fetchCocinas()
  }, [])

  /* Leer categoría desde URL (acepta ?categoria= y ?category=) */
  useEffect(() => {
    const rawParam = searchParams.get("categoria") ?? searchParams.get("category")
    if (rawParam && rawParam in PRESTADOR_ENDPOINTS) {
      setSelectedCategory(rawParam as PrestadorTab)
    }
  }, [searchParams])

  /* Obtener prestadores de la categoría activa (una API por módulo) */
  useEffect(() => {
    let cancelled = false

    const fetchPrestadores = async () => {
      try {
        setIsLoading(true)
        setError(null)

        const data = await fetchAllProviders(selectedCategory)
        if (!cancelled) setProviders(data)
      } catch (err: any) {
        if (!cancelled) setError(err.message || "Error de conexión con el servidor municipal.")
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    fetchPrestadores()

    return () => {
      cancelled = true
    }
  }, [selectedCategory])

  /* Al cambiar de categoría, cocina o búsqueda se vuelve a la primera página */
  useEffect(() => {
    setCurrentPage(1)
  }, [selectedCategory, selectedTipoCocina, searchQuery])

  /* Aplicar Filtros combinados (los datos ya vienen de la categoría activa) */
  const filteredProviders = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()

    // Buscar el objeto del catálogo seleccionado
    const selectedCocinaObj = tiposCocina.find(
      (t) => String(t.id_tipo_cocina) === String(selectedTipoCocina)
    )

    return providers.filter((provider) => {
      // 1. Filtro por Tipo de Cocina (solo aplica en restaurantes con un tipo específico)
      let matchesTipoCocina = true
      if (selectedTipoCocina !== "all" && provider.category === "restaurante") {
        const pIdCocina = provider.id_tipo_cocina ?? (typeof provider.tipo_cocina === "object" ? provider.tipo_cocina?.id_tipo_cocina : null)
        const pNombreCocina = typeof provider.tipo_cocina === "string"
          ? provider.tipo_cocina
          : (typeof provider.tipo_cocina === "object" ? provider.tipo_cocina?.nombre : undefined)

        // Coincidencia por ID
        const matchesById = pIdCocina !== null && pIdCocina !== undefined && String(pIdCocina) === String(selectedTipoCocina)

        // Coincidencia por Nombre (respaldo si id_tipo_cocina viene nulo pero tiene nombre)
        const matchesByName = Boolean(
          selectedCocinaObj?.nombre &&
          pNombreCocina &&
          pNombreCocina.toLowerCase().trim() === selectedCocinaObj.nombre.toLowerCase().trim()
        )

        matchesTipoCocina = matchesById || matchesByName
      }

      // 2. Búsqueda por Texto
      const fullName = `${provider.name || ""} ${provider.apellido || ""}`.trim().toLowerCase()
      const matchesSearch =
        query === "" ||
        fullName.includes(query) ||
        (provider.direccion || "").toLowerCase().includes(query)

      return matchesTipoCocina && matchesSearch
    })
  }, [providers, selectedTipoCocina, searchQuery, tiposCocina])


  /* Hoteles destacados: los 8 con mejor calificación de salud */
  const featuredProviders = useMemo(() => {
    return providers
      .filter((provider) => {
        if (provider.category !== "hotel") return false
        const score = (provider as any).calificacion_salud ?? provider.calificacion_salud
        if (score === null || score === undefined || score === "") return false

        return Number.isFinite(Number(score))
      })
      .sort((a, b) => {
        const scoreA = Number((a as any).calificacion_salud ?? a.calificacion_salud)
        const scoreB = Number((b as any).calificacion_salud ?? b.calificacion_salud)

        return scoreB - scoreA
      })
      .slice(0, 8)
  }, [providers])

  /* Paginación de 20 en 20 (como servicios culturales) */
  const totalPages = Math.ceil(filteredProviders.length / itemsPerPage)

  const paginatedProviders = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage
    return filteredProviders.slice(startIndex, startIndex + itemsPerPage)
  }, [filteredProviders, currentPage, itemsPerPage])

  const handlePageChange = (page: number) => {
    setCurrentPage(page)
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  // Mostrar la sección especial únicamente en Hoteles, sin búsqueda y en la primera página
  const showFeaturedSection =
    selectedCategory === "hoteles" && !searchQuery.trim() && currentPage === 1

  // Los badges "Recomendado" de la lista se mantienen en todas las páginas
  const showFeaturedBadges =
    selectedCategory === "hoteles" && !searchQuery.trim()


  /* Limpiar Filtros */
  const clearFilters = () => {
    setSearchQuery("")
    setSelectedCategory(DEFAULT_TAB)
    setSelectedTipoCocina("all")
    setCurrentPage(1)
  }

  const selectedCategoryLabel = categories.find((c) => c.value === selectedCategory)?.label

  return (
    <div className="min-h-screen bg-gray-50">
      <main className="mx-auto max-w-[1650px] px-4 pb-10 pt-28 sm:px-6 lg:px-6">

        {/* ENCABEZADO */}
        <section className="relative mb-7 overflow-hidden rounded-3xl bg-[#6b1d1d] px-5 py-7 text-white shadow-lg sm:px-10 sm:py-10">
          <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-white/5" />
          <div className="pointer-events-none absolute -bottom-24 -left-20 h-56 w-56 rounded-full bg-[#c9a227]/10" />
          <div className="relative z-10 max-w-4xl">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 backdrop-blur-sm">
              <MuiscaSunIcon className="h-4 w-4 text-[#e1bd45]" />
              <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-white/90 sm:text-xs sm:tracking-[0.18em]">Sogamoso · Ciudad del Sol</span>
            </div>

            <h1 className="max-w-3xl break-words text-3xl font-bold leading-tight tracking-tight sm:text-4xl lg:text-5xl">
              Descubre los servicios <span className="block text-[#e1bd45]">turísticos de Sogamoso</span>
            </h1>

            <p className="mt-4 max-w-4xl text-sm leading-relaxed text-white/80 sm:text-base">
              Encuentra hoteles, restaurantes, agencias y guías turísticos autorizados para disfrutar Sogamoso y sus alrededores.
            </p>
          </div>
        </section>

        {/* CONTENIDO PRINCIPAL */}
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[230px_minmax(0,1fr)] xl:grid-cols-[245px_minmax(0,1fr)]">

          {/* FILTROS */}
          <aside className="min-w-0 rounded-2xl border border-gray-200 bg-white shadow-sm lg:sticky lg:top-24">
            <div className="hidden border-b border-gray-100 p-4 lg:block">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#6b1d1d]/10">
                  <SlidersHorizontal className="h-4 w-4 text-[#6b1d1d]" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-gray-900">Explorar</h2>
                  <p className="text-[11px] text-gray-500">Encuentra lo que buscas</p>
                </div>
              </div>
            </div>

            <div className="p-3 space-y-3 lg:p-4 lg:space-y-5">
              {/* BUSCADOR */}
              <div>
                <label className="mb-2 hidden text-xs font-semibold uppercase tracking-wide text-gray-500 lg:block">Buscar</label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Nombre del prestador..."
                    className="h-9 lg:h-10 w-full rounded-lg border border-gray-200 bg-gray-50 pl-9 pr-8 text-sm outline-none transition placeholder:text-gray-400 focus:border-[#6b1d1d] focus:bg-white focus:ring-2 focus:ring-[#6b1d1d]/10"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-gray-400 hover:bg-gray-200 hover:text-gray-700"
                      aria-label="Limpiar búsqueda"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* CATEGORÍAS */}
              <div>
                <label className="mb-2 hidden text-xs font-semibold uppercase tracking-wide text-gray-500 lg:block">Categoría</label>
                <div className="-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-1 lg:mx-0 lg:block lg:space-y-1 lg:overflow-visible lg:px-0 lg:pb-0">
                  {categories.map((category) => {
                    const Icon = category.icon
                    const isActive = selectedCategory === category.value

                    return (
                      <div key={category.value} className="contents lg:block lg:space-y-1">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCategory(isActive ? DEFAULT_TAB : category.value)
                            if (isActive || category.value !== "restaurantes") setSelectedTipoCocina("all")
                          }}
                          className={`group flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs transition-all lg:w-full lg:justify-start lg:gap-2.5 lg:rounded-lg lg:px-3 lg:py-2.5 lg:text-left lg:text-sm ${isActive
                            ? "bg-[#6b1d1d] font-medium text-white shadow-sm"
                            : "text-gray-600 hover:bg-gray-50 hover:text-[#6b1d1d]"
                            }`}
                        >
                          <Icon className={`h-4 w-4 shrink-0 ${isActive ? "text-white" : "text-gray-400 group-hover:text-[#6b1d1d]"}`} />
                          <span className="truncate">{category.label}</span>
                        </button>

                        {/* DESPLEGABLE DE TIPOS DE COCINA */}
                        {category.value === "restaurantes" && selectedCategory === "restaurantes" && (
                          <div className="hidden ml-3 my-1 space-y-1 border-l-2 border-[#6b1d1d]/20 pl-2 transition-all lg:block">
                            <button
                              type="button"
                              onClick={() => setSelectedTipoCocina("all")}
                              className={`flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs transition-all ${selectedTipoCocina === "all"
                                ? "bg-[#6b1d1d]/10 font-semibold text-[#6b1d1d]"
                                : "text-gray-500 hover:bg-gray-100 hover:text-gray-900"
                                }`}
                            >
                              <span className={`h-1.5 w-1.5 rounded-full ${selectedTipoCocina === "all" ? "bg-[#6b1d1d]" : "bg-gray-300"}`} />
                              Todas las cocinas
                            </button>

                            {tiposCocina.map((tipo) => {
                              const isCocinaActive = selectedTipoCocina === String(tipo.id_tipo_cocina)
                              return (
                                <button
                                  key={tipo.id_tipo_cocina}
                                  type="button"
                                  onClick={() => setSelectedTipoCocina(isCocinaActive ? "all" : String(tipo.id_tipo_cocina))}
                                  className={`flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs transition-all ${isCocinaActive
                                    ? "bg-[#6b1d1d]/10 font-semibold text-[#6b1d1d]"
                                    : "text-gray-500 hover:bg-gray-100 hover:text-gray-900"
                                    }`}
                                >
                                  <span className={`h-1.5 w-1.5 rounded-full ${isCocinaActive ? "bg-[#6b1d1d]" : "bg-gray-300"}`} />
                                  <span className="truncate">{tipo.nombre}</span>
                                </button>
                              )
                            })}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* TIPOS DE COCINA (vista móvil, chips horizontales) */}
              {selectedCategory === "restaurantes" && (
                <div className="-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-1 lg:hidden">
                  <button
                    type="button"
                    onClick={() => setSelectedTipoCocina("all")}
                    className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-all ${selectedTipoCocina === "all"
                      ? "bg-[#6b1d1d]/10 font-semibold text-[#6b1d1d]"
                      : "text-gray-500 hover:bg-gray-100 hover:text-gray-900"
                      }`}
                  >
                    Todas las cocinas
                  </button>

                  {tiposCocina.map((tipo) => {
                    const isCocinaActive = selectedTipoCocina === String(tipo.id_tipo_cocina)
                    return (
                      <button
                        key={tipo.id_tipo_cocina}
                        type="button"
                        onClick={() => setSelectedTipoCocina(isCocinaActive ? "all" : String(tipo.id_tipo_cocina))}
                        className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-all ${isCocinaActive
                          ? "bg-[#6b1d1d]/10 font-semibold text-[#6b1d1d]"
                          : "text-gray-500 hover:bg-gray-100 hover:text-gray-900"
                          }`}
                      >
                        {tipo.nombre}
                      </button>
                    )
                  })}
                </div>
              )}

              {/* LIMPIAR FILTROS */}
              {(searchQuery || selectedCategory !== DEFAULT_TAB || selectedTipoCocina !== "all") && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="w-full rounded-lg border border-gray-200 px-3 py-2 text-xs font-medium text-gray-600 transition hover:border-[#6b1d1d]/30 hover:bg-[#6b1d1d]/5 hover:text-[#6b1d1d]"
                >
                  Limpiar filtros
                </button>
              )}
            </div>
          </aside>

          {/* RESULTADOS */}
          <section className="min-w-0">

            {/* ESTADOS DE CARGA Y CONTENIDO */}
            {isLoading ? (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <div key={n} className="overflow-hidden rounded-2xl bg-white shadow-sm">
                    <div className="h-[300px] animate-pulse bg-gray-200 sm:h-80" />
                  </div>
                ))}
              </div>
            ) : error ? (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center text-red-800">
                <p className="font-semibold">Error institucional</p>
                <p className="mt-1 text-sm">{error}</p>
              </div>
            ) : (
              <>
                {/* RECOMENDADOS */}
                {featuredProviders.length > 0 && showFeaturedSection && (
                  <div className="mb-9">
                    <div className="mb-4 flex items-end justify-between">
                      <div>
                        <div className="mb-1 flex items-center gap-2">
                          <Sparkles className="h-4 w-4 text-[#c9a227]" />
                          <span className="text-xs font-semibold uppercase tracking-wider text-[#6b1d1d]">Selección especial</span>
                        </div>
                        <h3 className="text-lg font-bold text-gray-900">Hoteles  recomendados</h3>
                        <p className="mt-0.5 text-sm text-gray-500">Hoteles destacados de sogamoso.</p>
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                      {featuredProviders.map((provider) => (
                        <div key={provider.id} className="relative">
                          <div className="absolute left-3 top-3 z-10 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-[#6b1d1d] shadow-md backdrop-blur-sm">
                            <Sparkles className="h-3 w-3 text-[#c9a227]" />
                            Recomendado
                          </div>
                          <ProviderCard provider={provider} />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* DIVISOR ENTRE DESTACADOS Y CATÁLOGO */}
                {featuredProviders.length > 0 && showFeaturedSection && filteredProviders.length > 0 && (
                  <div className="my-2 flex items-center gap-4" aria-hidden="true">
                    <div className="h-px flex-1 bg-gradient-to-r from-transparent via-gray-300 to-gray-300" />
                    <span className="rounded-full border border-gray-200 bg-white px-4 py-1 text-[11px] font-semibold uppercase tracking-widest text-gray-500 shadow-sm">
                      Catálogo completo
                    </span>
                    <div className="h-px flex-1 bg-gradient-to-l from-transparent via-gray-300 to-gray-300" />
                  </div>
                )}

                {/* TODOS LOS PRESTADORES */}
                {filteredProviders.length > 0 ? (
                  <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
                    <div className="mb-6 flex w-full flex-wrap items-center justify-between gap-3">
                      {/* Encabezado de prestadores a la izquierda */}
                      <div className="flex items-center gap-3 border-b border-gray-100 pb-4">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#6b1d1d]/10">
                          <Building2 className="h-5 w-5 text-[#6b1d1d]" />
                        </div>

                        <div>
                          <h3 className="text-lg font-bold text-gray-900">
                            Todos los prestadores
                          </h3>
                          <p className="text-sm text-gray-500">
                            {filteredProviders.length}{" "}
                            {filteredProviders.length === 1
                              ? "opción disponible"
                              : "opciones disponibles"}{" "}
                            en esta categoría
                          </p>
                        </div>
                      </div>

                      {/* Categoría a la derecha */}
                      {selectedCategoryLabel && (
                        <div className="ml-auto flex items-center gap-2 rounded-full border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 shadow-sm">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#6b1d1d]" />

                          {selectedCategoryLabel}

                          {selectedTipoCocina !== "all" && (
                            <span className="text-gray-400">
                              •{" "}
                              {
                                tiposCocina.find(
                                  (t) => String(t.id_tipo_cocina) === selectedTipoCocina
                                )?.nombre
                              }
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div id="todos-prestadores" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                      {paginatedProviders.map((provider) => {
                        const isFeatured = showFeaturedBadges && featuredProviders.some((featured) => featured.id === provider.id)
                        return (
                          <div key={provider.id} className="group relative">
                            {isFeatured && (
                              <div className="absolute left-3 top-3 z-10 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-semibold text-[#6b1d1d] shadow-sm backdrop-blur-sm">
                                <Sparkles className="h-3 w-3 text-[#c9a227]" />
                                Recomendado
                              </div>
                            )}
                            <ProviderCard provider={provider} />
                          </div>
                        )
                      })}
                    </div>

                    {/* PAGINACIÓN */}
                    {totalPages > 1 && (
                      <div className="mt-8 flex items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => handlePageChange(currentPage - 1)}
                          disabled={currentPage === 1}
                          className="px-4 py-2 rounded-lg border border-gray-200 bg-white text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                        >
                          Anterior
                        </button>

                        {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                          <button
                            key={page}
                            type="button"
                            onClick={() => handlePageChange(page)}
                            className={`w-10 h-10 rounded-lg text-sm font-medium transition-colors ${currentPage === page
                              ? "bg-[#6b1d1d] text-white"
                              : "border border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
                              }`}
                          >
                            {page}
                          </button>
                        ))}

                        <button
                          type="button"
                          onClick={() => handlePageChange(currentPage + 1)}
                          disabled={currentPage === totalPages}
                          className="px-4 py-2 rounded-lg border border-gray-200 bg-white text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                        >
                          Siguiente
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  /* SIN RESULTADOS */
                  <div className="rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-16 text-center">
                    <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-gray-100">
                      <Search className="h-5 w-5 text-gray-400" />
                    </div>
                    <h3 className="text-base font-semibold text-gray-900">No se encontraron resultados</h3>
                    <p className="mx-auto mt-1.5 max-w-md text-sm text-gray-500">Intenta cambiar el nombre, la especialidad gastronómica o la categoría seleccionada.</p>
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="mt-4 rounded-lg bg-[#6b1d1d] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#551717]"
                    >
                      Limpiar filtros
                    </button>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      </main>
    </div>
  )
}