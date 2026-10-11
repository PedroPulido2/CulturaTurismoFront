"use client"

import { Suspense, useEffect, useMemo, useState } from "react"
import { useSearchParams } from "next/navigation"
import { Search, Hotel, Utensils, BriefcaseBusiness, UserRound, LayoutGrid, X, SlidersHorizontal, Sparkles, ArrowRight } from "lucide-react"

import { gdriveUrl } from "@/lib/events"
import { apiUrl } from "@/lib/api"
import { ProviderCard, type Provider, type ProviderCategory } from "@/app/(public)/prestadores_servicios/provider-card"
import { MuiscaSunIcon } from "@/components/icon-sol"

interface TipoCocina {
  id_tipo_cocina: number
  nombre: string
}

const categories = [
  { value: "all", label: "Todos", icon: LayoutGrid },
  { value: "hoteles", label: "Hoteles", icon: Hotel },
  { value: "restaurantes", label: "Restaurantes", icon: Utensils },
  { value: "agencias", label: "Agencias", icon: BriefcaseBusiness },
  { value: "guias", label: "Guías turísticos", icon: UserRound },
]

// Mapeo entre las pestañas de la UI y los valores normalizados
const categoryValueMap: Record<string, ProviderCategory> = {
  hoteles: "hotel",
  restaurantes: "restaurante",
  agencias: "agencia",
  guias: "guia",
}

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

  const [selectedCategory, setSelectedCategory] = useState("all")
  const [searchQuery, setSearchQuery] = useState("")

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

  /* Leer categoría desde URL */
  useEffect(() => {
    const categoryParam = searchParams.get("categoria")
    if (categoryParam && categoryValueMap[categoryParam]) {
      setSelectedCategory(categoryParam)
    }
  }, [searchParams])

  /* Obtener y normalizar prestadores */
  useEffect(() => {
    const fetchPrestadores = async () => {
      try {
        setIsLoading(true)
        setError(null)

        const response = await fetch(apiUrl("prestadores-turisticos"))
        if (!response.ok) throw new Error("No se pudo obtener la información de los prestadores.")

        const json = await response.json()
        if (!json.success || !json.data) throw new Error(json.message || "Error inesperado del servidor.")

        const visibleProviders = json.data.filter((item: any) => {
          if (!item) return false
          const visibleValue = item.isvisible !== undefined ? item.isvisible : item.isVisible
          return visibleValue === undefined || visibleValue === true || visibleValue === 1 || visibleValue === "1"
        })

        // Mapeo de datos
        const mapped: Provider[] = visibleProviders.map((item: any) => {
          const fotoPortada = item.fotos?.find((f: any) => f.is_portada) || item.fotos?.[0]
          const redes = Array.isArray(item.redes) ? item.redes : (item.redes_sociales || [])

          const instagramRed = redes.find((r: any) => r.nombre?.toLowerCase().includes("instagram"))
          const facebookRed = redes.find((r: any) => r.nombre?.toLowerCase().includes("facebook"))
          const webRed = redes.find((r: any) => r.nombre?.toLowerCase().includes("web") || r.nombre?.toLowerCase().includes("sitio"))

          // Categoría
          const rawCat = (item.categoria || item.category || "").toLowerCase().trim()
          let category: ProviderCategory = "hotel"
          if (rawCat.includes("restauran") || item.id_restaurante) category = "restaurante"
          else if (rawCat.includes("agencia") || item.id_agencia) category = "agencia"
          else if (rawCat.includes("gui") || item.id_guia) category = "guia"
          else if (rawCat.includes("hotel") || item.id_hotel) category = "hotel"

          const id = String(item.id || item.id_restaurante || item.id_hotel || item.id_agencia || item.id_guia || "")
          const name = item.name || item.nombre || "Prestador Turístico"

          // Extracción exhaustiva del ID del tipo de cocina (soportando camelCase y snake_case)
          const idTipoCocina =
            item.id_tipo_cocina ??
            item.id_Tipo_Cocina ??
            item.tipo_cocina_id ??
            item.tipo_cocina?.id_tipo_cocina ??
            item.tipo_cocina?.id_Tipo_Cocina ??
            item.tipoCocina?.id_tipo_cocina ??
            item.tipoCocina?.id_Tipo_Cocina ??
            null

          // Extracción exhaustiva del Nombre del tipo de cocina
          const nombreCocina =
            typeof item.tipo_cocina === "string"
              ? item.tipo_cocina
              : (item.tipo_cocina?.nombre ?? item.tipoCocina?.nombre ?? item.tipo_cocina_nombre ?? "")

          // Construcción del objeto estandarizado
          const objetoCocina = (idTipoCocina !== null || nombreCocina !== "")
            ? { id_tipo_cocina: idTipoCocina, nombre: nombreCocina }
            : undefined

          return {
            ...item,
            id,
            name,
            category,
            id_tipo_cocina: idTipoCocina,
            tipo_cocina: objetoCocina,
            direccion: typeof item.direccion === "object" ? item.direccion?.direccion : (item.direccion || ""),
            imageUrl: gdriveUrl(fotoPortada?.url_foto || item.imageUrl || ""),
            instagram: instagramRed?.pivot?.url || item.instagram,
            facebook: facebookRed?.pivot?.url || item.facebook,
            website: webRed?.pivot?.url || item.website,
          }
        })

        setProviders(mapped)
      } catch (err: any) {
        setError(err.message || "Error de conexión con el servidor municipal.")
      } finally {
        setIsLoading(false)
      }
    }

    fetchPrestadores()
  }, [])

  /* Aplicar Filtros combinados */
  const filteredProviders = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()

    // Buscar el objeto del catálogo seleccionado
    const selectedCocinaObj = tiposCocina.find(
      (t) => String(t.id_tipo_cocina) === String(selectedTipoCocina)
    )

    return providers.filter((provider) => {
      const item = provider as any

      // 1. Visibilidad
      const isVisibleValue = provider.isvisible !== undefined ? provider.isvisible : item.isVisible
      if (isVisibleValue === false || isVisibleValue === 0 || isVisibleValue === "0") return false

      // 2. Filtro por Categoría
      const matchesCategory =
        selectedCategory === "all" || provider.category === categoryValueMap[selectedCategory]

      // 3. Filtro por Tipo de Cocina (Solo aplica si seleccionaron un tipo de cocina específico)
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

      // 4. Búsqueda por Texto
      const fullName = `${provider.name || ""} ${provider.apellido || ""}`.trim().toLowerCase()
      const matchesSearch =
        query === "" ||
        fullName.includes(query) ||
        (provider.direccion || "").toLowerCase().includes(query)

      return matchesCategory && matchesTipoCocina && matchesSearch
    })
  }, [providers, selectedCategory, selectedTipoCocina, searchQuery, tiposCocina])


  /* 5. Hoteles recomendados, ordenados por calificación de salud */
  const featuredProviders = useMemo(() => {
    return filteredProviders
      .filter((provider) => {
        const item = provider as any
        const score = item.calificacion_salud

        // Solo hoteles con una calificación válida
        if (provider.category !== "hotel") return false
        if (score === null || score === undefined || score === "") return false

        return Number.isFinite(Number(score))
      })
      .sort((a, b) => {
        const scoreA = Number((a as any).calificacion_salud)
        const scoreB = Number((b as any).calificacion_salud)

        return scoreB - scoreA
      })
  }, [filteredProviders])

  // Mostrar la sección especial únicamente en Hoteles
  const showFeaturedSection =
    selectedCategory === "hoteles" && !searchQuery.trim()


  /* Limpiar Filtros */
  const clearFilters = () => {
    setSearchQuery("")
    setSelectedCategory("all")
    setSelectedTipoCocina("all")
  }

  const selectedCategoryLabel = categories.find((c) => c.value === selectedCategory)?.label

  return (
    <div className="min-h-screen bg-gray-50">
      <main className="mx-auto max-w-[1650px] px-4 pb-10 pt-28 sm:px-6 lg:px-6">

        {/* ENCABEZADO */}
        <section className="relative mb-7 overflow-hidden rounded-3xl bg-[#6b1d1d] px-6 py-8 text-white shadow-lg sm:px-10 sm:py-10">
          <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-white/5" />
          <div className="pointer-events-none absolute -bottom-24 -left-20 h-56 w-56 rounded-full bg-[#c9a227]/10" />
          <div className="relative z-10 max-w-4xl">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 backdrop-blur-sm">
              <MuiscaSunIcon className="h-4 w-4 text-[#e1bd45]" />
              <span className="text-xs font-semibold uppercase tracking-[0.18em] text-white/90">Sogamoso · Ciudad del Sol</span>
            </div>

            <h1 className="max-w-3xl text-3xl font-bold leading-tight tracking-tight sm:text-4xl lg:text-5xl">
              Descubre los servicios <span className="block text-[#e1bd45]">turísticos de Sogamoso</span>
            </h1>

            <p className="mt-4 max-w-4xl text-sm leading-relaxed text-white/80 sm:text-base">
              Encuentra hoteles, restaurantes, agencias y guías turísticos autorizados para disfrutar Sogamoso y sus alrededores.
            </p>
          </div>
        </section>

        {/* CONTENIDO PRINCIPAL */}
        <div className="grid items-start gap-5 lg:grid-cols-[230px_minmax(0,1fr)] xl:grid-cols-[245px_minmax(0,1fr)]">

          {/* FILTROS */}
          <aside className="rounded-2xl border border-gray-200 bg-white shadow-sm lg:sticky lg:top-24">
            <div className="border-b border-gray-100 p-4">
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

            <div className="p-4 space-y-5">
              {/* BUSCADOR */}
              <div>
                <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-gray-500">Buscar</label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Nombre del prestador..."
                    className="h-10 w-full rounded-lg border border-gray-200 bg-gray-50 pl-9 pr-8 text-sm outline-none transition placeholder:text-gray-400 focus:border-[#6b1d1d] focus:bg-white focus:ring-2 focus:ring-[#6b1d1d]/10"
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
                <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-gray-500">Categoría</label>
                <div className="space-y-1">
                  {categories.map((category) => {
                    const Icon = category.icon
                    const isActive = selectedCategory === category.value

                    return (
                      <div key={category.value} className="space-y-1">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCategory(category.value)
                            if (category.value !== "restaurantes") setSelectedTipoCocina("all")
                          }}
                          className={`group flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm transition-all ${isActive
                            ? "bg-[#6b1d1d] font-medium text-white shadow-sm"
                            : "text-gray-600 hover:bg-gray-50 hover:text-[#6b1d1d]"
                            }`}
                        >
                          <Icon className={`h-4 w-4 shrink-0 ${isActive ? "text-white" : "text-gray-400 group-hover:text-[#6b1d1d]"}`} />
                          <span className="truncate">{category.label}</span>
                        </button>

                        {/* DESPLEGABLE DE TIPOS DE COCINA */}
                        {category.value === "restaurantes" && selectedCategory === "restaurantes" && (
                          <div className="ml-3 my-1 space-y-1 border-l-2 border-[#6b1d1d]/20 pl-2 transition-all">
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

              {/* LIMPIAR FILTROS */}
              {(searchQuery || selectedCategory !== "all" || selectedTipoCocina !== "all") && (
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
            <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-[#6b1d1d]">Directorio turístico</p>
                <h2 className="text-xl font-bold tracking-tight text-gray-900 sm:text-2xl">Explora nuestros prestadores</h2>
                <p className="mt-1 text-sm text-gray-500">
                  {filteredProviders.length} {filteredProviders.length === 1 ? "opción disponible" : "opciones disponibles"}
                </p>
              </div>

              {selectedCategory !== "all" && (
                <div className="flex items-center gap-2 rounded-full border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 shadow-sm">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#6b1d1d]" />
                  {selectedCategoryLabel}
                  {selectedTipoCocina !== "all" && (
                    <span className="text-gray-400">
                      • {tiposCocina.find((t) => String(t.id_tipo_cocina) === selectedTipoCocina)?.nombre}
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* ESTADOS DE CARGA Y CONTENIDO */}
            {isLoading ? (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <div key={n} className="overflow-hidden rounded-2xl bg-white shadow-sm">
                    <div className="h-80 animate-pulse bg-gray-200" />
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
                        <p className="mt-0.5 text-sm text-gray-500">Hoteles destacados según su calificación de salud.</p>
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                      {featuredProviders.slice(0, 3).map((provider) => (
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

                {/* TODOS LOS PRESTADORES */}
                {filteredProviders.length > 0 ? (
                  <div>
                    <div className="mb-4 flex items-center justify-between">
                      <h3 className="text-base font-semibold text-gray-900">Todos los prestadores</h3>
                      {featuredProviders.length > 0 && showFeaturedSection && (
                        <button
                          type="button"
                          onClick={() => document.getElementById("todos-prestadores")?.scrollIntoView({ behavior: "smooth", block: "start" })}
                          className="hidden items-center gap-1 text-xs font-medium text-[#6b1d1d] sm:flex"
                        >
                          Ver todos
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      )}
                    </div>

                    <div id="todos-prestadores" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                      {filteredProviders.map((provider) => {
                        const item = provider as any
                        const isFeatured = showFeaturedSection && featuredProviders.slice(0, 4).some((featured) => featured.id === provider.id)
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