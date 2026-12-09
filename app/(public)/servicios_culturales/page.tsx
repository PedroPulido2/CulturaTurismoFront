"use client"

import { useState, useMemo, useEffect, useRef } from "react"
import { MuiscaSunIcon } from "@/components/icon-sol"
import { Search, X, SlidersHorizontal, Palette } from "lucide-react"
import { apiUrl } from "@/lib/api"
import {
  getCulturalServicesPage,
  fetchAllCulturalServices,
  type CulturalService,
  type ArtisticArea,
  type TipoServicio,
} from "@/lib/cultural-services"
import { CulturalServiceCard } from "./cultural-service-card"
import { useAlert } from "@/components/global-alert"
import { Paginator, PerPageSelector } from "@/components/pagination"
import { DEFAULT_PER_PAGE, EMPTY_META, type PageMeta } from "@/lib/pagination"
import { useDebouncedValue } from "@/lib/list-query"
import { getPublicoDirigidoCatalog, ordenarPublicoDirigido, type CatalogItem } from "@/lib/catalogs"

export default function CulturalServicesPublicPage() {
  const [services, setServices] = useState<CulturalService[]>([])
  const [meta, setMeta] = useState<PageMeta>(EMPTY_META)
  const [areas, setAreas] = useState<ArtisticArea[]>([])
  const [tipos, setTipos] = useState<TipoServicio[]>([])

  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState("")
  const debouncedSearch = useDebouncedValue(searchQuery, 400)
  const [selectedArea, setSelectedArea] = useState<string | null>(null)
  const [selectedTipo, setSelectedTipo] = useState<string | null>(null)
  const [selectedPublico, setSelectedPublico] = useState<string | null>(null)
  const [publicos, setPublicos] = useState<CatalogItem[]>([])
  const [currentPage, setCurrentPage] = useState(1)
  const [perPage, setPerPage] = useState<number>(DEFAULT_PER_PAGE)
  const listRef = useRef<HTMLDivElement>(null)

  const { showAlert } = useAlert()

  // Pool aleatorio: sin búsqueda ni filtros se muestra todo mezclado.
  // Se (re)mezcla al cambiar búsqueda/filtros; paginar o cambiar perPage
  // solo rebana el mismo pool (no remezcla).
  const poolActivo =
    !debouncedSearch.trim() &&
    selectedArea === null &&
    selectedTipo === null &&
    selectedPublico === null
  const [pool, setPool] = useState<CulturalService[]>([])

  useEffect(() => {
    if (!poolActivo) {
      setPool([])
      return
    }
    let cancelled = false
    const cargarPool = async () => {
      try {
        setIsLoading(true)
        setError(null)
        setServices([])
        setMeta(EMPTY_META)
        const all = await fetchAllCulturalServices()
        if (cancelled) return
        // Fisher-Yates
        const mezclados = [...all]
        for (let i = mezclados.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1))
          ;[mezclados[i], mezclados[j]] = [mezclados[j], mezclados[i]]
        }
        setPool(mezclados)
        setCurrentPage((prev) => (prev === 1 ? prev : 1))
      } catch (err: unknown) {
        if (!cancelled) {
          setPool([])
          const msg = err instanceof Error ? err.message : "No se pudieron obtener los servicios culturales de Sogamoso."
          setError(msg)
          showAlert("error", "Error", msg)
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
  }, [poolActivo, debouncedSearch, selectedArea, selectedTipo, selectedPublico])

  const scrollToList = () => {
    listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  const handleAreaClick = (areaId: string) => {
    setSelectedArea(prev => prev === areaId ? null : areaId)
  }

  const handleTipoClick = (tipoId: string) => {
    setSelectedTipo(prev => prev === tipoId ? null : tipoId)
  }

  // Catálogos (no paginan)
  useEffect(() => {
    const loadCatalogs = async () => {
      try {
        const [areasResponse, tiposResponse, publicosData] = await Promise.all([
          fetch(apiUrl("areas-artisticas"), { headers: { Accept: "application/json" } }),
          fetch(apiUrl("tipos-servicio"), { headers: { Accept: "application/json" } }),
          getPublicoDirigidoCatalog(),
        ])
        const areasData = await areasResponse.json()
        const tiposData = await tiposResponse.json()
        setAreas(areasData.data || areasData || [])
        setTipos(tiposData.data || tiposData || [])
        setPublicos(publicosData)
      } catch (err: unknown) {
        console.error(err)
      }
    }
    loadCatalogs()
  }, [])

  // Contrato B: 1 query paginada por cambio (?search=&ids=&page=&per_page=).
  // El back filtra en nombre/biografia + ids exactos ANTES del paginate().
  // Con pool aleatorio activo solo se rebana por página (el otro efecto carga y mezcla).
  useEffect(() => {
    if (poolActivo) {
      if (pool.length === 0) return
      setServices(pool.slice((currentPage - 1) * perPage, currentPage * perPage))
      setMeta({
        current_page: currentPage,
        per_page: perPage,
        total: pool.length,
        last_page: Math.max(1, Math.ceil(pool.length / perPage)),
      })
      return
    }
    let cancelled = false
    const loadPage = async () => {
      try {
        setIsLoading(true)
        setError(null)
        const paged = await getCulturalServicesPage({
          page: currentPage,
          perPage: perPage,
          search: debouncedSearch,
          id_area_artistica: selectedArea ?? undefined,
          id_tipo_servicio: selectedTipo ?? undefined,
          id_publico_dirigido: selectedPublico ?? undefined,
        })
        if (cancelled) return
        setServices(paged.data)
        setMeta(paged.meta)
      } catch (err: unknown) {
        if (cancelled) return
        const msg = err instanceof Error ? err.message : "No se pudieron obtener los servicios culturales de Sogamoso."
        setError(msg)
        showAlert("error", "Error", msg)
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }
    loadPage()
    return () => { cancelled = true }
  }, [currentPage, perPage, debouncedSearch, selectedArea, selectedTipo, selectedPublico, showAlert, poolActivo, pool])

  // Sin filtro en cliente: el back ya filtró antes del paginate().
  const filteredServices = services

  const handlePageChange = (page: number) => {
    setCurrentPage(page)
    scrollToList()
  }

  const handlePerPageChange = (n: number) => {
    setPerPage(n)
    setCurrentPage(1)
    scrollToList()
  }

  // Al cambiar search (debounced) o filtro exacto → page=1 + scroll arriba.
  useEffect(() => {
    setCurrentPage(1)
  }, [debouncedSearch, selectedArea, selectedTipo, selectedPublico])

  return (
    <section
      className="relative min-h-screen bg-gray-50 py-28"
      aria-labelledby="cultural-services-title"
    >
      {/* DECORACIÓN DE FONDO */}
      <div
        className="pointer-events-none absolute right-0 top-0 overflow-hidden opacity-[0.025]"
        aria-hidden="true"
      >
        <MuiscaSunIcon className="h-72 w-72 text-[#6b1d1d]" />
      </div>

      {/* CONTENEDOR PRINCIPAL */}
      <div className="mx-auto max-w-[1650px] px-4 sm:px-6 lg:px-6">

        {/* ENCABEZADO */}
        <section className="relative mb-7 overflow-hidden rounded-3xl bg-[#6b1d1d] px-5 py-7 text-white shadow-lg sm:px-10 sm:py-10">
          {/* Decoración */}
          <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-white/5" />
          <div className="pointer-events-none absolute -bottom-24 -left-20 h-56 w-56 rounded-full bg-[#c9a227]/10" />
          <div className="relative z-10 max-w-4xl">

            {/* Marca */}
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 backdrop-blur-sm">
              <MuiscaSunIcon className="h-4 w-4 text-[#e1bd45]" />
              <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-white/90 sm:text-xs sm:tracking-[0.18em]"> Sogamoso · Ciudad del Sol </span>
            </div>

            {/* Título */}
            <h1 className="max-w-3xl break-words text-3xl font-bold leading-tight tracking-tight sm:text-4xl lg:text-5xl">
              Servicios Culturales
              <span className="block text-[#e1bd45]">y Artistas</span>
            </h1>

            {/* Descripción */}
            <p className="mt-4 max-w-4xl text-sm leading-relaxed text-white/80 sm:text-base">
              Descubre el talento local de Sogamoso. Explora muralistas, músicos, colectivos de danza, artesanos y formadores que enriquecen nuestra identidad cultural.
            </p>
          </div>
        </section>

        {/* CONTENIDO PRINCIPAL */}
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[230px_minmax(0,1fr)] xl:grid-cols-[245px_minmax(0,1fr)]">

          {/* SIDEBAR / FILTROS */}
          <aside className="min-w-0 rounded-2xl border border-gray-200 bg-white shadow-sm lg:sticky lg:top-24 lg:max-h-[calc(100vh-120px)] lg:overflow-y-auto">
            {/* Encabezado */}
            <div className="hidden border-b border-gray-100 px-4 py-4 sticky top-0 bg-white z-10 lg:block">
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

            {/* Filtros */}
            <div className="p-3 lg:p-4">
              {/* BUSCADOR */}
              <div className="mb-3 lg:mb-5">
                <label className="mb-2 hidden text-xs font-bold uppercase tracking-wide text-gray-700 lg:block">
                  Buscar
                </label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Nombre del servicio..."
                    className="h-9 lg:h-10 w-full rounded-lg border border-gray-200 bg-gray-50 pl-9 pr-3 text-sm outline-none transition placeholder:text-gray-400 focus:border-[#6b1d1d] focus:bg-white focus:ring-2 focus:ring-[#6b1d1d]/10"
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

              {/* ÁREA ARTÍSTICA */}
              <div className="mb-3 lg:mb-5">
                <p className="mb-2 hidden text-xs font-bold uppercase tracking-wide text-gray-700 lg:block">
                  Área Artística
                </p>
                <div className="-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-1 lg:mx-0 lg:block lg:space-y-1 lg:overflow-visible lg:px-0 lg:pb-0">
                  {areas.map((area) => (
                    <button
                      key={area.id_area_artistica}
                      type="button"
                      onClick={() => handleAreaClick(String(area.id_area_artistica))}
                      className={`flex shrink-0 items-center justify-center whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-all lg:w-full lg:justify-between lg:rounded-lg lg:px-3 lg:py-2 lg:text-left lg:text-sm ${
                        selectedArea === String(area.id_area_artistica)
                          ? "bg-[#6b1d1d] text-white shadow-sm"
                          : "text-gray-600 hover:bg-gray-50 hover:text-[#6b1d1d]"
                      }`}
                    >
                      <span>{area.nombre}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* TIPO DE SERVICIO */}
              <div className="mb-3 lg:mb-5">
                <p className="mb-2 hidden text-xs font-bold uppercase tracking-wide text-gray-700 lg:block">
                  Tipo de Servicio
                </p>
                <div className="-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-1 lg:mx-0 lg:block lg:space-y-1 lg:overflow-visible lg:px-0 lg:pb-0">
                  {tipos.map((tipo) => (
                    <button
                      key={tipo.id_tipo_servicio}
                      type="button"
                      onClick={() => handleTipoClick(String(tipo.id_tipo_servicio))}
                      className={`flex shrink-0 items-center justify-center whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-all lg:w-full lg:justify-between lg:rounded-lg lg:px-3 lg:py-2 lg:text-left lg:text-sm ${
                        selectedTipo === String(tipo.id_tipo_servicio)
                          ? "bg-[#d4a84b] text-white shadow-sm"
                          : "text-gray-600 hover:bg-gray-50 hover:text-[#d4a84b]"
                      }`}
                    >
                      <span>{tipo.nombre}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* PÚBLICO DIRIGIDO (?id_publico_dirigido=) */}
              {publicos.length > 0 && (
                <div>
                  <p className="mb-2 hidden text-xs font-bold uppercase tracking-wide text-gray-700 lg:block">
                    Público Dirigido
                  </p>
                  <div className="-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-1 lg:mx-0 lg:block lg:space-y-1 lg:overflow-visible lg:px-0 lg:pb-0">
                    {ordenarPublicoDirigido(publicos).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setSelectedPublico((prev) => (prev === p.id ? null : p.id))}
                        className={`flex shrink-0 items-center justify-center whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-all lg:w-full lg:justify-between lg:rounded-lg lg:px-3 lg:py-2 lg:text-left lg:text-sm ${
                          selectedPublico === p.id
                            ? "bg-[#176b50] text-white shadow-sm"
                            : "text-gray-600 hover:bg-gray-50 hover:text-[#176b50]"
                        }`}
                      >
                        <span>{p.nombre}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </aside>

          {/* RESULTADOS */}
          <div className="min-w-0" ref={listRef}>
            {/* ENCABEZADO DE RESULTADOS */}
            <div className="mb-6">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-[#6b1d1d]">
                    Explora Sogamoso
                  </p>
                  <h3 className="text-xl font-bold tracking-tight text-gray-900 sm:text-2xl">
                    Servicios Culturales
                  </h3>
                  <p className="mt-1 text-sm text-gray-500">
                    {meta.total}{" "}
                    {meta.total === 1
                      ? "servicio disponible"
                      : "servicios disponibles"}
                  </p>
                </div>
                <PerPageSelector value={perPage} onChange={handlePerPageChange} disabled={isLoading} />

                {/* FILTROS ACTIVOS */}
                {(selectedArea !== null || selectedTipo !== null || selectedPublico !== null) && (
                  <div className="flex flex-wrap items-center gap-2">
                    {selectedArea !== null && (
                      <div className="flex items-center gap-2 rounded-full border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 shadow-sm">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#6b1d1d]" />
                        {areas.find((a) => String(a.id_area_artistica) === selectedArea)?.nombre}
                      </div>
                    )}
                    {selectedTipo !== null && (
                      <div className="flex items-center gap-2 rounded-full border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 shadow-sm">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#d4a84b]" />
                        {tipos.find((t) => String(t.id_tipo_servicio) === selectedTipo)?.nombre}
                      </div>
                    )}
                    {selectedPublico !== null && (
                      <div className="flex items-center gap-2 rounded-full border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 shadow-sm">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#176b50]" />
                        {publicos.find((p) => p.id === selectedPublico)?.nombre}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* ESTADO DE CARGA */}
            {isLoading ? (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {Array.from({ length: perPage > 8 ? 8 : perPage }).map((_, n) => (
                  <div key={n} className="overflow-hidden rounded-2xl bg-white shadow-sm">
                    <div className="h-[300px] animate-pulse bg-gray-200 sm:h-80" />
                  </div>
                ))}
              </div>
            ) : error ? (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center text-sm text-red-700">
                {error}
              </div>
            ) : (
              <>
                {/* TARJETAS (página actual del servidor) */}
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  {filteredServices.map((service) => (
                    <CulturalServiceCard key={service.id_servicio_cultural} service={service} />
                  ))}
                </div>

                {/* PAGINADOR server-side desde meta */}
                <div className="mt-6 overflow-hidden rounded-2xl border border-gray-200 bg-white">
                  <Paginator meta={meta} onPage={handlePageChange} disabled={isLoading} />
                </div>
              </>
            )}

            {/* SIN RESULTADOS */}
            {!isLoading && !error && filteredServices.length === 0 && (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <div className="size-16 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-4">
                  <Palette className="size-8" />
                </div>
                <h3 className="text-lg font-bold text-gray-900">No se encontraron resultados</h3>
                <p className="text-sm text-gray-500 max-w-sm mt-1 leading-relaxed">
                  Intenta cambiar los términos de búsqueda o los selectores de los filtros.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}