"use client"

import { Suspense, useEffect, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import { Search, Hotel, Utensils, BriefcaseBusiness, UserRound, X, SlidersHorizontal, Sparkles, Building2 } from "lucide-react"

import { ProviderCard, type Provider } from "@/app/(public)/prestadores_servicios/provider-card"
import { fetchHotelesRecomendados, fetchProvidersPage, fetchAllProviders, PRESTADOR_ENDPOINTS, type PrestadorTab } from "@/lib/prestadores"
import { MuiscaSunIcon } from "@/components/icon-sol"
import { Paginator, PerPageSelector } from "@/components/pagination"
import { DEFAULT_PER_PAGE, EMPTY_META, type PageMeta } from "@/lib/pagination"
import { useDebouncedValue } from "@/lib/list-query"
import {
  getTiposCocinaCatalog,
  getTiposAgenciaCatalog,
  getEspecialidadesCatalog,
  getDisponibilidadesCatalog,
  getTiposPublicoCatalog,
  type CatalogItem,
} from "@/lib/catalogs"

interface TipoCocina {
  id_tipo_cocina: number
  nombre: string
}

const categories: { value: PrestadorTab; label: string; icon: any }[] = [
  { value: "hoteles", label: "Hoteles", icon: Hotel },
  { value: "restaurantes", label: "Restaurantes", icon: Utensils },
  { value: "agencias", label: "Agencias", icon: BriefcaseBusiness },
  { value: "guias", label: "Guía Turismo", icon: UserRound },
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
  // Paginación server-side por tab (cada ruta pagina independiente)
  const [pages, setPages] = useState<Record<PrestadorTab, number>>({
    hoteles: 1,
    restaurantes: 1,
    agencias: 1,
    guias: 1,
  })
  const [perPage, setPerPage] = useState<number>(DEFAULT_PER_PAGE)
  const [metas, setMetas] = useState<Record<PrestadorTab, PageMeta>>({
    hoteles: EMPTY_META,
    restaurantes: EMPTY_META,
    agencias: EMPTY_META,
    guias: EMPTY_META,
  })
  const currentPage = pages[selectedCategory]
  const meta = metas[selectedCategory]
  const listRef = useRef<HTMLDivElement>(null)
  const scrollToList = () => {
    listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  const [tiposCocina, setTiposCocina] = useState<TipoCocina[]>([])
  const [selectedTipoCocina, setSelectedTipoCocina] = useState<string>("all")
  const [tiposAgencia, setTiposAgencia] = useState<CatalogItem[]>([])
  const [selectedTipoAgencia, setSelectedTipoAgencia] = useState<string>("all")
  const [especialidades, setEspecialidades] = useState<CatalogItem[]>([])
  const [selectedEspecialidad, setSelectedEspecialidad] = useState<string>("all")
  const [disponibilidades, setDisponibilidades] = useState<CatalogItem[]>([])
  const [selectedDisponibilidad, setSelectedDisponibilidad] = useState<string>("all")
  const [tiposPublico, setTiposPublico] = useState<CatalogItem[]>([])
  const [selectedTipoPublico, setSelectedTipoPublico] = useState<string>("all")
  const debouncedSearch = useDebouncedValue(searchQuery, 400)

  // Pool aleatorio por tab: sin búsqueda ni filtros exactos se muestra todo
  // mezclado (igual que servicios culturales y atractivos). Se (re)mezcla al
  // entrar al tab o cambiar búsqueda/filtros; paginar o cambiar perPage solo
  // rebana el mismo pool (no remezcla). Recomendados no se tocan.
  const poolActivo =
    selectedCategory === "hoteles"
      ? !debouncedSearch.trim()
      : selectedCategory === "restaurantes"
        ? !debouncedSearch.trim() && selectedTipoCocina === "all"
        : selectedCategory === "agencias"
          ? !debouncedSearch.trim() && selectedTipoAgencia === "all"
          : !debouncedSearch.trim() &&
            selectedEspecialidad === "all" &&
            selectedDisponibilidad === "all" &&
            selectedTipoPublico === "all"
  const [pools, setPools] = useState<Record<PrestadorTab, Provider[]>>({
    hoteles: [],
    restaurantes: [],
    agencias: [],
    guias: [],
  })
  const activePool = pools[selectedCategory]

  useEffect(() => {
    if (!poolActivo) {
      return
    }
    let cancelled = false
    const tab = selectedCategory
    const cargarPool = async () => {
      try {
        setIsLoading(true)
        setError(null)
        setProviders([])
        setMetas((prev) => ({ ...prev, [tab]: EMPTY_META }))
        const all = await fetchAllProviders(tab)
        if (cancelled) return
        // Fisher-Yates
        const mezclados = [...all]
        for (let i = mezclados.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1))
          ;[mezclados[i], mezclados[j]] = [mezclados[j], mezclados[i]]
        }
        setPools((prev) => ({ ...prev, [tab]: mezclados }))
        setPages((prev) => (prev[tab] === 1 ? prev : { ...prev, [tab]: 1 }))
      } catch (err: unknown) {
        if (!cancelled) {
          setPools((prev) => ({ ...prev, [tab]: [] }))
          setError(err instanceof Error ? err.message : "Error de conexión con el servidor municipal.")
        }
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }
    void cargarPool()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [poolActivo, selectedCategory, debouncedSearch, selectedTipoCocina, selectedTipoAgencia, selectedEspecialidad, selectedDisponibilidad, selectedTipoPublico])

  /* Catálogos públicos (sin token) para los filtros exactos */
  useEffect(() => {
    let cancelled = false
    const fetchCatalogs = async () => {
      try {
        const [cocinas, agencias, esps, disps, pubs] = await Promise.all([
          getTiposCocinaCatalog(),
          getTiposAgenciaCatalog(),
          getEspecialidadesCatalog(),
          getDisponibilidadesCatalog(),
          getTiposPublicoCatalog(),
        ])
        if (cancelled) return
        setTiposCocina(cocinas.map((c) => ({ id_tipo_cocina: Number(c.id), nombre: c.nombre })))
        setTiposAgencia(agencias)
        setEspecialidades(esps)
        setDisponibilidades(disps)
        setTiposPublico(pubs)
      } catch (err) {
        console.error("Error al obtener los catálogos:", err)
      }
    }
    fetchCatalogs()
    return () => { cancelled = true }
  }, [])

  /* Leer categoría desde URL (acepta ?categoria= y ?category=) */
  useEffect(() => {
    const rawParam = searchParams.get("categoria") ?? searchParams.get("category")
    if (rawParam && rawParam in PRESTADOR_ENDPOINTS) {
      setSelectedCategory(rawParam as PrestadorTab)
    }
  }, [searchParams])

  // Contrato B: 1 query paginada por cambio con ?search= + filtros exactos del tab.
  // hotel: search(nombre) · restaurant: +id_tipo_cocina · agency: +id_tipo_agencia
  // guide: +id_especialidad/id_disponibilidad/id_tipo_publico. Nunca is_visible.
  // Con pool aleatorio activo solo se rebana por página.
  useEffect(() => {
    if (poolActivo) {
      if (activePool.length === 0) return
      setProviders(activePool.slice((currentPage - 1) * perPage, currentPage * perPage))
      setMetas((prev) => ({
        ...prev,
        [selectedCategory]: {
          current_page: currentPage,
          per_page: perPage,
          total: activePool.length,
          last_page: Math.max(1, Math.ceil(activePool.length / perPage)),
        },
      }))
      return
    }
    let cancelled = false

    const fetchPrestadores = async () => {
      try {
        setIsLoading(true)
        setError(null)

        const paged = await fetchProvidersPage(selectedCategory, {
          page: currentPage,
          perPage,
          search: debouncedSearch,
          id_tipo_cocina: selectedCategory === "restaurantes" ? selectedTipoCocina : undefined,
          id_tipo_agencia: selectedCategory === "agencias" ? selectedTipoAgencia : undefined,
          id_especialidad: selectedCategory === "guias" ? selectedEspecialidad : undefined,
          id_disponibilidad: selectedCategory === "guias" ? selectedDisponibilidad : undefined,
          id_tipo_publico: selectedCategory === "guias" ? selectedTipoPublico : undefined,
        })
        if (cancelled) return
        setProviders(paged.data)
        setMetas((prev) => ({ ...prev, [selectedCategory]: paged.meta }))
      } catch (err: unknown) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Error de conexión con el servidor municipal.")
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    fetchPrestadores()

    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCategory, currentPage, perPage, debouncedSearch, selectedTipoCocina, selectedTipoAgencia, selectedEspecialidad, selectedDisponibilidad, selectedTipoPublico, poolActivo, activePool])

  // Al cambiar search (debounced), tab o filtro exacto → page=1 de ese tab + scroll.
  useEffect(() => {
    setPages((prev) => ({ ...prev, [selectedCategory]: 1 }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch, selectedTipoCocina, selectedTipoAgencia, selectedEspecialidad, selectedDisponibilidad, selectedTipoPublico])

  const handlePageChange = (page: number) => {
    setPages((prev) => ({ ...prev, [selectedCategory]: page }))
    scrollToList()
  }

  const handlePerPageChange = (n: number) => {
    setPerPage(n)
    setPages((prev) => ({ ...prev, [selectedCategory]: 1 }))
    scrollToList()
  }

  const handleCategoryChange = (tab: PrestadorTab) => {
    setSelectedCategory(tab)
    setSelectedTipoCocina("all")
    setSelectedTipoAgencia("all")
    setSelectedEspecialidad("all")
    setSelectedDisponibilidad("all")
    setSelectedTipoPublico("all")
    setPages((prev) => ({ ...prev, [tab]: 1 }))
    scrollToList()
  }

  // Sin filtro en cliente: el back ya filtró (search + exactos del tab) antes del paginate().
  const filteredProviders = providers


  /* Recomendados GLOBALES: ranking del back (GET hotel/destacados), no de la página actual.
     Independiente de currentPage/perPage/search del catálogo. */
  const [featuredProviders, setFeaturedProviders] = useState<Provider[]>([])
  const [featuredLoading, setFeaturedLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    const fetchFeatured = async () => {
      try {
        const destacados = await fetchHotelesRecomendados(8)
        if (!cancelled) setFeaturedProviders(destacados)
      } catch (err) {
        // No romper el catálogo si falla destacados; solo ocultar la sección.
        console.error("Error al obtener hoteles recomendados:", err)
        if (!cancelled) setFeaturedProviders([])
      } finally {
        if (!cancelled) setFeaturedLoading(false)
      }
    }
    fetchFeatured()
    return () => { cancelled = true }
  }, [])

  /* Filtros en cliente SOBRE la página actual (no hay ?search= en el back) */
  const paginatedProviders = filteredProviders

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
    setSelectedTipoAgencia("all")
    setSelectedEspecialidad("all")
    setSelectedDisponibilidad("all")
    setSelectedTipoPublico("all")
    setPages({ hoteles: 1, restaurantes: 1, agencias: 1, guias: 1 })
    scrollToList()
  }

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    selectedCategory !== DEFAULT_TAB ||
    selectedTipoCocina !== "all" ||
    selectedTipoAgencia !== "all" ||
    selectedEspecialidad !== "all" ||
    selectedDisponibilidad !== "all" ||
    selectedTipoPublico !== "all"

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
              Encuentra hoteles, restaurantes, agencias y guía turismo autorizado para disfrutar Sogamoso y sus alrededores.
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
                            handleCategoryChange(isActive ? DEFAULT_TAB : category.value)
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

              {/* FILTROS EXACTOS POR TAB (server-side, siempre antes del paginate()) */}
              {selectedCategory === "agencias" && (
                <div>
                  <label className="mb-2 hidden text-xs font-semibold uppercase tracking-wide text-gray-500 lg:block">Tipo de agencia</label>
                  <div className="-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-1 lg:mx-0 lg:block lg:space-y-1 lg:overflow-visible lg:px-0 lg:pb-0">
                    <button type="button" onClick={() => setSelectedTipoAgencia("all")} className={`flex shrink-0 items-center whitespace-nowrap rounded-full px-3 py-1.5 text-xs transition-all lg:w-full lg:rounded-lg lg:px-3 lg:py-2 lg:text-left ${selectedTipoAgencia === "all" ? "bg-[#6b1d1d]/10 font-semibold text-[#6b1d1d]" : "text-gray-500 hover:bg-gray-100 hover:text-gray-900"}`}>
                      Todos los tipos
                    </button>
                    {tiposAgencia.map((t) => (
                      <button key={t.id} type="button" onClick={() => setSelectedTipoAgencia(selectedTipoAgencia === t.id ? "all" : t.id)} className={`flex shrink-0 items-center whitespace-nowrap rounded-full px-3 py-1.5 text-xs transition-all lg:w-full lg:rounded-lg lg:px-3 lg:py-2 lg:text-left ${selectedTipoAgencia === t.id ? "bg-[#6b1d1d]/10 font-semibold text-[#6b1d1d]" : "text-gray-500 hover:bg-gray-100 hover:text-gray-900"}`}>
                        <span className="truncate">{t.nombre}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {selectedCategory === "guias" && (
                <div className="space-y-3">
                  {[
                    { label: "Especialidad", value: selectedEspecialidad, set: setSelectedEspecialidad, items: especialidades, all: "Todas las especialidades" },
                    { label: "Disponibilidad", value: selectedDisponibilidad, set: setSelectedDisponibilidad, items: disponibilidades, all: "Toda disponibilidad" },
                    { label: "Tipo de público", value: selectedTipoPublico, set: setSelectedTipoPublico, items: tiposPublico, all: "Todo público" },
                  ].map((group) => (
                    <div key={group.label}>
                      <label className="mb-2 hidden text-xs font-semibold uppercase tracking-wide text-gray-500 lg:block">{group.label}</label>
                      <div className="-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-1 lg:mx-0 lg:block lg:space-y-1 lg:overflow-visible lg:px-0 lg:pb-0">
                        <button type="button" onClick={() => group.set("all")} className={`flex shrink-0 items-center whitespace-nowrap rounded-full px-3 py-1.5 text-xs transition-all lg:w-full lg:rounded-lg lg:px-3 lg:py-2 lg:text-left ${group.value === "all" ? "bg-[#6b1d1d]/10 font-semibold text-[#6b1d1d]" : "text-gray-500 hover:bg-gray-100 hover:text-gray-900"}`}>
                          {group.all}
                        </button>
                        {group.items.map((t) => (
                          <button key={t.id} type="button" onClick={() => group.set(group.value === t.id ? "all" : t.id)} className={`flex shrink-0 items-center whitespace-nowrap rounded-full px-3 py-1.5 text-xs transition-all lg:w-full lg:rounded-lg lg:px-3 lg:py-2 lg:text-left ${group.value === t.id ? "bg-[#6b1d1d]/10 font-semibold text-[#6b1d1d]" : "text-gray-500 hover:bg-gray-100 hover:text-gray-900"}`}>
                            <span className="truncate">{t.nombre}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* LIMPIAR FILTROS */}
              {hasActiveFilters && (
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
          <section className="min-w-0" ref={listRef}>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-gray-500">
                {meta.total} {meta.total === 1 ? "opción disponible" : "opciones disponibles"} en esta categoría
              </p>
              <PerPageSelector value={perPage} onChange={handlePerPageChange} disabled={isLoading} />
            </div>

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
                {/* RECOMENDADOS GLOBALES (GET hotel/destacados, top 8 por calificacion_salud) */}
                {featuredLoading && showFeaturedSection && (
                  <div className="mb-9">
                    <div className="mb-4 flex items-end justify-between">
                      <div>
                        <div className="mb-1 flex items-center gap-2">
                          <Sparkles className="h-4 w-4 text-[#c9a227]" />
                          <span className="text-xs font-semibold uppercase tracking-wider text-[#6b1d1d]">Selección especial</span>
                        </div>
                        <h3 className="text-lg font-bold text-gray-900">Hoteles recomendados</h3>
                        <p className="mt-0.5 text-sm text-gray-500">Hoteles destacados de Sogamoso.</p>
                      </div>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                      {[1, 2, 3, 4].map((n) => (
                        <div key={n} className="overflow-hidden rounded-2xl bg-white shadow-sm">
                          <div className="h-[300px] animate-pulse bg-gray-200 sm:h-80" />
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {!featuredLoading && featuredProviders.length > 0 && showFeaturedSection && (
                  <div className="mb-9">
                    <div className="mb-4 flex items-end justify-between">
                      <div>
                        <div className="mb-1 flex items-center gap-2">
                          <Sparkles className="h-4 w-4 text-[#c9a227]" />
                          <span className="text-xs font-semibold uppercase tracking-wider text-[#6b1d1d]">Selección especial</span>
                        </div>
                        <h3 className="text-lg font-bold text-gray-900">Hoteles recomendados</h3>
                        <p className="mt-0.5 text-sm text-gray-500">Hoteles destacados de Sogamoso.</p>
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
                {!featuredLoading && featuredProviders.length > 0 && showFeaturedSection && paginatedProviders.length > 0 && (
                  <div className="my-2 flex items-center gap-4" aria-hidden="true">
                    <div className="h-px flex-1 bg-gradient-to-r from-transparent via-gray-300 to-gray-300" />
                    <span className="rounded-full border border-gray-200 bg-white px-4 py-1 text-[11px] font-semibold uppercase tracking-widest text-gray-500 shadow-sm">
                      Catálogo completo
                    </span>
                    <div className="h-px flex-1 bg-gradient-to-l from-transparent via-gray-300 to-gray-300" />
                  </div>
                )}

                {/* TODOS LOS PRESTADORES (página actual del servidor) */}
                {paginatedProviders.length > 0 ? (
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
                            {meta.total}{" "}
                            {meta.total === 1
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

                          {selectedTipoCocina !== "all" && selectedCategory === "restaurantes" && (
                            <span className="text-gray-400">
                              •{" "}
                              {
                                tiposCocina.find(
                                  (t) => String(t.id_tipo_cocina) === selectedTipoCocina
                                )?.nombre
                              }
                            </span>
                          )}
                          {selectedTipoAgencia !== "all" && selectedCategory === "agencias" && (
                            <span className="text-gray-400">
                              • {tiposAgencia.find((t) => t.id === selectedTipoAgencia)?.nombre}
                            </span>
                          )}
                          {selectedCategory === "guias" && selectedEspecialidad !== "all" && (
                            <span className="text-gray-400">
                              • {especialidades.find((t) => t.id === selectedEspecialidad)?.nombre}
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

                    {/* PAGINADOR server-side desde meta */}
                    <div className="mt-6 overflow-hidden rounded-xl border border-gray-200">
                      <Paginator meta={meta} onPage={handlePageChange} disabled={isLoading} />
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