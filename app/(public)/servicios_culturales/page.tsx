"use client"

import { useState, useMemo, useEffect } from "react"
import { MuiscaSunIcon } from "@/components/icon-sol"
import { Search, X, SlidersHorizontal, Palette } from "lucide-react"
import { apiUrl } from "@/lib/api"
import {
  type CulturalService,
  type ArtisticArea,
  type TipoServicio,
} from "@/lib/cultural-services"
import { CulturalServiceCard } from "./cultural-service-card"
import { useAlert } from "@/components/global-alert"

export default function CulturalServicesPublicPage() {
  const [services, setServices] = useState<CulturalService[]>([])
  const [areas, setAreas] = useState<ArtisticArea[]>([])
  const [tipos, setTipos] = useState<TipoServicio[]>([])

  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedArea, setSelectedArea] = useState<string | null>(null)
  const [selectedTipo, setSelectedTipo] = useState<string | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const itemsPerPage = 20

  const { showAlert } = useAlert()

  const handleAreaClick = (areaId: string) => {
    setSelectedArea(prev => prev === areaId ? null : areaId)
  }

  const handleTipoClick = (tipoId: string) => {
    setSelectedTipo(prev => prev === tipoId ? null : tipoId)
  }

  const loadData = async () => {
    try {
      setIsLoading(true)
      const [servicesResponse, areasResponse, tiposResponse] = await Promise.all([
        fetch(apiUrl("cultural-services"), { headers: { Accept: "application/json" } }),
        fetch(apiUrl("areas-artisticas"), { headers: { Accept: "application/json" } }),
        fetch(apiUrl("tipos-servicio"), { headers: { Accept: "application/json" } }),
      ])

      const servicesData = await servicesResponse.json()
      const areasData = await areasResponse.json()
      const tiposData = await tiposResponse.json()

      setServices(servicesData.data || servicesData || [])
      setAreas(areasData.data || areasData || [])
      setTipos(tiposData.data || tiposData || [])
    } catch (err: any) {
      console.error(err)
      showAlert("error", "Error", "No se pudieron obtener los servicios culturales de Sogamoso.")
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const filteredServices = useMemo(() => {
    return services.filter((item) => {
      const matchesSearch =
        searchQuery === "" ||
        (item.nombre || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
        (item.biografia || "").toLowerCase().includes(searchQuery.toLowerCase())

      const matchesArea = !selectedArea || String(item.id_area_artistica) === selectedArea
      const matchesTipo = !selectedTipo || String(item.id_tipo_servicio) === selectedTipo

      return matchesSearch && matchesArea && matchesTipo
    })
  }, [services, searchQuery, selectedArea, selectedTipo])

  const paginatedServices = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage
    const endIndex = startIndex + itemsPerPage
    return filteredServices.slice(startIndex, endIndex)
  }, [filteredServices, currentPage])

  const totalPages = Math.ceil(filteredServices.length / itemsPerPage)

  const handlePageChange = (page: number) => {
    setCurrentPage(page)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  useEffect(() => {
    setCurrentPage(1)
  }, [searchQuery, selectedArea, selectedTipo])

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
              <div>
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
            </div>
          </aside>

          {/* RESULTADOS */}
          <div className="min-w-0">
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
                    {filteredServices.length}{" "}
                    {filteredServices.length === 1
                      ? "servicio disponible"
                      : "servicios disponibles"}
                  </p>
                </div>

                {/* FILTROS ACTIVOS */}
                {(selectedArea !== null || selectedTipo !== null) && (
                  <div className="flex items-center gap-2">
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
                  </div>
                )}
              </div>
            </div>

            {/* ESTADO DE CARGA */}
            {isLoading ? (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <div key={n} className="overflow-hidden rounded-2xl bg-white shadow-sm">
                    <div className="h-[300px] animate-pulse bg-gray-200 sm:h-80" />
                  </div>
                ))}
              </div>
            ) : (
              <>
                {/* TARJETAS */}
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  {paginatedServices.map((service) => (
                    <CulturalServiceCard key={service.id_servicio_cultural} service={service} />
                  ))}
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
                        className={`w-10 h-10 rounded-lg text-sm font-medium transition-colors ${
                          currentPage === page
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
              </>
            )}

            {/* SIN RESULTADOS */}
            {!isLoading && filteredServices.length === 0 && (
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