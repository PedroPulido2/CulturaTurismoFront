"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { Search, X, SlidersHorizontal, CalendarDays, Sparkles } from "lucide-react"
import { EventCard, type EventStatus } from "@/app/(public)/eventos/event-card"
import { EventCarousel } from "@/app/(public)/eventos/event-carousel"
import { EVENT_ESTADOS, EVENT_TIPOS, getEvents, fetchAllPublicEvents, type EventRecord } from "@/lib/events"
import { MuiscaSunIcon } from "@/components/icon-sol"
import { Paginator, PerPageSelector } from "@/components/pagination"
import { DEFAULT_PER_PAGE, EMPTY_META, type PageMeta } from "@/lib/pagination"
import { useDebouncedValue } from "@/lib/list-query"

function toPublicStatus(status: EventRecord["estado"]): EventStatus {
  if (status === "Cancelado") {
    return "cancelled"
  }

  if (status === "Sin fecha") {
    return "nodate"
  }

  if (status === "Finalizado") {
    return "finished"
  }

  if (status === "En curso") {
    return "ongoing"
  }

  return "upcoming"
}

function formatDate(dateString: string) {
  if (!dateString) {
    return "Fecha por confirmar"
  }

  const date = new Date(`${dateString}T00:00:00`)

  if (Number.isNaN(date.getTime())) {
    return dateString
  }

  return new Intl.DateTimeFormat("es-CO", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date)
}

export default function EventsPage() {
  const [events, setEvents] = useState<EventRecord[]>([])
  const [meta, setMeta] = useState<PageMeta>(EMPTY_META)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState("")
  const [searchQuery, setSearchQuery] = useState("")
  const [activeCategory, setActiveCategory] = useState("Todos")
  const [activeEstado, setActiveEstado] = useState("all")
  const [currentPage, setCurrentPage] = useState(1)
  const [perPage, setPerPage] = useState<number>(DEFAULT_PER_PAGE)
  const listRef = useRef<HTMLDivElement>(null)

  // Catálogo completo (sin paginar ni filtrar) para el carrusel y el banner
  // de próximos: siempre consideran TODOS los eventos, no la página actual.
  const [allEvents, setAllEvents] = useState<EventRecord[]>([])
  const [allLoading, setAllLoading] = useState(true)

  useEffect(() => {
    let isMounted = true
    fetchAllPublicEvents()
      .then((data) => {
        if (isMounted) setAllEvents(data)
      })
      .catch(() => {
        if (isMounted) setAllEvents([])
      })
      .finally(() => {
        if (isMounted) setAllLoading(false)
      })
    return () => {
      isMounted = false
    }
  }, [])

  const scrollToList = () => {
    listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  const debouncedSearch = useDebouncedValue(searchQuery, 400)

  // Contrato B: 1 query paginada por cambio (?search=&tipo=&estado=&page=&per_page=).
  // El back filtra (nombre/descripcion/organizador + tipo y estado exactos) ANTES del paginate().
  useEffect(() => {
    let isMounted = true

    async function loadEvents() {
      try {
        setIsLoading(true)
        setError("")
        const paged = await getEvents({
          page: currentPage,
          perPage,
          search: debouncedSearch,
          tipo: activeCategory === "Todos" ? undefined : activeCategory,
          estado: activeEstado === "all" ? undefined : activeEstado,
        })

        if (isMounted) {
          setEvents(paged.data)
          setMeta(paged.meta)
        }
      } catch (err) {
        if (isMounted) {
          setError(err instanceof Error ? err.message : "No se pudieron cargar los eventos.")
        }
      } finally {
        if (isMounted) {
          setIsLoading(false)
        }
      }
    }

    loadEvents()

    return () => {
      isMounted = false
    }
  }, [currentPage, perPage, debouncedSearch, activeCategory, activeEstado])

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
  }, [debouncedSearch, activeCategory, activeEstado])

  // Tipos canonizados (verbatim ?tipo= exacto). Sin derivar de la página.
  const categories = EVENT_TIPOS

  // Carrusel: los 7 eventos con fecha de inicio más reciente (catálogo completo).
  // Solo Programados o En curso.
  const carouselEvents = useMemo(() => {
    if (!allEvents || allEvents.length === 0) return []

    return [...allEvents]
      .filter((e) => e.estado === "Programado" || e.estado === "En curso")
      .sort((a, b) => {
        const timeA = new Date(`${a.fechaInicio}T00:00:00`).getTime()
        const timeB = new Date(`${b.fechaInicio}T00:00:00`).getTime()
        const valueA = Number.isNaN(timeA) ? -Infinity : timeA
        const valueB = Number.isNaN(timeB) ? -Infinity : timeB
        return valueB - valueA
      })
      .slice(0, 7)
  }, [allEvents])

  // Eventos para el banner: Hoy, Mañana y los más próximos a la fecha actual
  // (catálogo completo). Solo Programados o En curso.
  const upcomingEventsSummary = useMemo(() => {
    if (!allEvents || allEvents.length === 0) return []

    const now = new Date()
    const todayStr = now.toISOString().split("T")[0]

    const tom = new Date(now)
    tom.setDate(tom.getDate() + 1)
    const tomorrowStr = tom.toISOString().split("T")[0]

    // Ordenar eventos por fecha más cercana a la actual
    const sorted = [...allEvents]
      .filter((e) => e.estado === "Programado" || e.estado === "En curso")
      .sort((a, b) => {
      const dateA = new Date(`${a.fechaInicio}T00:00:00`).getTime() || 0
      const dateB = new Date(`${b.fechaInicio}T00:00:00`).getTime() || 0
      return Math.abs(dateA - now.getTime()) - Math.abs(dateB - now.getTime())
    })

    return sorted.slice(0, 4).map((event) => {
      let timeLabel = "Próximo"
      if (
        event.fechaInicio === todayStr ||
        (event.fechaInicio <= todayStr && (event.fechaFin || "") >= todayStr)
      ) {
        timeLabel = "Hoy"
      } else if (event.fechaInicio === tomorrowStr) {
        timeLabel = "Mañana"
      } else if (event.fechaInicio) {
        const d = new Date(`${event.fechaInicio}T00:00:00`)
        if (!Number.isNaN(d.getTime())) {
          timeLabel = new Intl.DateTimeFormat("es-CO", {
            day: "numeric",
            month: "short",
          }).format(d)
        }
      }

      return {
        id: event.id,
        nombre: event.nombre,
        tipo: event.tipo || "General",
        timeLabel,
      }
    })
  }, [allEvents])

  // Sin filtro en cliente: el back ya filtró (search + tipo) antes del paginate().
  // Las categorías del sidebar se derivan de la página actual (sin catálogo dedicado).
  const filteredEvents = events

  return (
    <section
      className="relative min-h-screen overflow-x-clip bg-white py-28"
      aria-labelledby="events-title"
    >
      {/* =====================================================
          DECORACIÓN DE FONDO
      ====================================================== */}
      <div
        className="pointer-events-none absolute right-0 top-0 overflow-hidden opacity-[0.025]"
        aria-hidden="true"
      >
        <MuiscaSunIcon className="h-72 w-72 text-[#6b1d1d]" />
      </div>

      {/* =====================================================
          CONTENEDOR PRINCIPAL
      ====================================================== */}
      <div className="mx-auto max-w-[1650px] px-4 sm:px-6 lg:px-6">
        {/* ===================================================
            ENCABEZADO
        ==================================================== */}
        <section className="relative mb-7 overflow-hidden rounded-3xl bg-[#6b1d1d] px-5 py-7 text-white shadow-lg sm:px-10 sm:py-10">
          {/* Decoración */}
          <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-white/5" />
          <div className="pointer-events-none absolute -bottom-24 -left-20 h-56 w-56 rounded-full bg-[#c9a227]/10" />
          <div className="relative z-10 max-w-4xl">
            {/* Marca */}
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 backdrop-blur-sm">
              <MuiscaSunIcon className="h-4 w-4 text-[#e1bd45]" />
              <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-white/90 sm:text-xs sm:tracking-[0.18em]">
                Sogamoso · Ciudad del Sol
              </span>
            </div>

            {/* Título */}
            <h1
              id="events-title"
              className="max-w-3xl break-words text-3xl font-bold leading-tight tracking-tight sm:text-4xl lg:text-5xl"
            >
              Eventos y Festividades
              <span className="block text-[#e1bd45]"> de Sogamoso </span>
            </h1>

            {/* Descripción */}
            <p className="mt-4 max-w-4xl text-sm leading-relaxed text-white/80 sm:text-base">
              Descubre la agenda cultural, ferias, festivales, celebraciones tradicionales
              y las principales actividades que llenan de alegría a la Ciudad del Sol.
            </p>
          </div>
        </section>

        {/* =====================================================
            CARRUSEL DE EVENTOS
        ====================================================== */}
        <EventCarousel events={carouselEvents} isLoading={allLoading} />

        {/* =====================================================
            BANNER DEGRADADO EN EXTREMOS (Hoy, Mañana y Próximos)
            Full-bleed: ocupa todo el ancho de la pantalla.
        ====================================================== */}
        {!allLoading && upcomingEventsSummary.length > 0 && (
          <section className="relative left-1/2 my-6 w-screen -translate-x-1/2 border-y border-[#6b1d1d]/10 bg-[#6b1d1d] shadow-sm">
            <div className="mx-auto flex max-w-[1650px] flex-col gap-2 px-4 py-2 text-white sm:px-6 lg:flex-row lg:items-center">
              {/* Etiqueta / Icono */}
              <div className="flex items-center gap-2 shrink-0">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/15 backdrop-blur-sm border border-white/20">
                  <CalendarDays className="h-3.5 w-3.5 text-[#e1bd45]" />
                </div>
                <div className="leading-tight">
                  <span className="block text-[9px] font-semibold uppercase tracking-wider text-[#e1bd45]">
                    En Cartelera
                  </span>
                  <h3 className="text-xs font-bold text-white">
                    Próximos Eventos
                  </h3>
                </div>
              </div>

              {/* Lista de eventos: mismo tamaño, pegados a la derecha; en móvil solo los 2 más próximos */}
              <div className="grid w-full flex-1 grid-cols-2 gap-2 lg:flex lg:flex-wrap lg:justify-end">
                {upcomingEventsSummary.map((item, idx) => (
                  <Link
                    key={item.id}
                    href={`/eventos/${item.id}`}
                    className={`group flex h-8 w-full min-w-0 items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-2.5 backdrop-blur-md transition-all duration-300 hover:bg-white hover:text-[#6b1d1d] hover:scale-[1.02] lg:w-72 lg:shrink-0 ${idx >= 2 ? "hidden lg:flex" : ""}`}
                  >
                    <span className="shrink-0 rounded-full bg-[#e1bd45] px-1.5 py-px text-[8px] font-bold text-[#6b1d1d] uppercase tracking-wide">
                      {item.timeLabel}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[11px] font-semibold text-white group-hover:text-[#6b1d1d]">
                      {item.nombre}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* ===================================================
            CONTENIDO PRINCIPAL (Filtros a la izquierda, 4 eventos a la derecha)
        ==================================================== */}
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[230px_minmax(0,1fr)] xl:grid-cols-[245px_minmax(0,1fr)]">
          {/* SIDEBAR / FILTROS */}
          <aside className="min-w-0 rounded-2xl border border-gray-200 bg-white shadow-sm lg:sticky lg:top-24">
            {/* Encabezado */}
            <div className="hidden border-b border-gray-100 px-4 py-4 lg:block">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#6b1d1d]/10">
                  <SlidersHorizontal className="h-4 w-4 text-[#6b1d1d]" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-gray-900">
                    Explorar
                  </h2>
                  <p className="text-[11px] text-gray-500">
                    Encuentra lo que buscas
                  </p>
                </div>
              </div>
            </div>

            {/* Filtros */}
            <div className="p-3 lg:p-4">
              {/* BUSCADOR */}
              <div className="mb-3 lg:mb-5">
                <label className="mb-2 hidden text-xs font-semibold uppercase tracking-wide text-gray-500 lg:block">
                  Buscar
                </label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Nombre del evento..."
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

              {/* TIPO (canonizado, verbatim ?tipo= exacto) */}
              <div className="mb-3 lg:mb-5">
                <p className="mb-2 hidden text-xs font-semibold uppercase tracking-wide text-gray-500 lg:block">
                  Tipo de evento
                </p>
                <div className="-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-1 lg:mx-0 lg:block lg:space-y-1 lg:overflow-visible lg:px-0 lg:pb-0">
                  {categories.map((category) => (
                    <button
                      key={category}
                      type="button"
                      onClick={() => setActiveCategory((prev) => (prev === category ? "Todos" : category))}
                      className={`flex shrink-0 items-center justify-center whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-all lg:w-full lg:justify-between lg:rounded-lg lg:px-3 lg:py-2 lg:text-left lg:text-sm ${activeCategory === category
                        ? "bg-[#6b1d1d] text-white shadow-sm"
                        : "text-gray-600 hover:bg-gray-50 hover:text-[#6b1d1d]"
                        }`}
                    >
                      <span>{category}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* ESTADO (chips ?estado= combinable; default: todo mezclado) */}
              <div>
                <p className="mb-2 hidden text-xs font-semibold uppercase tracking-wide text-gray-500 lg:block">
                  Estado
                </p>
                <div className="-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-1 lg:mx-0 lg:block lg:space-y-1 lg:overflow-visible lg:px-0 lg:pb-0">
                  <button
                    key="all"
                    type="button"
                    onClick={() => setActiveEstado("all")}
                    className={`flex shrink-0 items-center justify-center whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-all lg:w-full lg:justify-between lg:rounded-lg lg:px-3 lg:py-2 lg:text-left lg:text-sm ${activeEstado === "all"
                      ? "bg-[#6b1d1d] text-white shadow-sm"
                      : "text-gray-600 hover:bg-gray-50 hover:text-[#6b1d1d]"
                      }`}
                  >
                    <span>Todos</span>
                  </button>
                  {EVENT_ESTADOS.map((e) => (
                    <button
                      key={e.value}
                      type="button"
                      onClick={() => setActiveEstado((prev) => (prev === e.value ? "all" : e.value))}
                      className={`flex shrink-0 items-center justify-center whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-all lg:w-full lg:justify-between lg:rounded-lg lg:px-3 lg:py-2 lg:text-left lg:text-sm ${activeEstado === e.value
                        ? "bg-[#6b1d1d] text-white shadow-sm"
                        : "text-gray-600 hover:bg-gray-50 hover:text-[#6b1d1d]"
                        }`}
                    >
                      <span>{e.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </aside>

          {/* =================================================
              RESULTADOS (4 eventos a la derecha)
          ================================================== */}
          <div className="min-w-0" ref={listRef}>
            {/* ENCABEZADO DE RESULTADOS */}
            <div className="mb-6">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-[#6b1d1d]">
                    Agenda Cultural
                  </p>
                  <h3 className="text-xl font-bold tracking-tight text-gray-900 sm:text-2xl">
                    Eventos y Actividades
                  </h3>
                  <p className="mt-1 text-sm text-gray-500">
                    {!isLoading && (
                      <>
                        {meta.total}{" "}
                        {meta.total === 1
                          ? "evento disponible"
                          : "eventos disponibles"}
                      </>
                    )}
                  </p>
                </div>

                <PerPageSelector value={perPage} onChange={handlePerPageChange} disabled={isLoading} />
              </div>
            </div>

            {/* ERROR */}
            {!isLoading && error && (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
                {error}
              </div>
            )}

            {/* ESTADO DE CARGA (Animación de carga idéntica a atractivos) */}
            {isLoading ? (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <div
                    key={n}
                    className="overflow-hidden rounded-3xl bg-white shadow-sm border border-gray-100"
                  >
                    <div className="h-[320px] animate-pulse bg-gray-200 sm:h-[390px]" />
                  </div>
                ))}
              </div>
            ) : filteredEvents.length === 0 ? (
              <div className="rounded-2xl border border-gray-200 bg-white p-12 text-center text-sm text-gray-600 shadow-sm">
                No se encontraron eventos que coincidan con los filtros de esta página.
              </div>
            ) : (
              /* =================================================
                 TARJETAS DE EVENTOS (página actual del servidor)
              ================================================== */
              <>
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  {filteredEvents.map((event, index) => (
                    <div key={event.id} className="group min-w-0">
                      <EventCard
                        index={index}
                        title={event.nombre}
                        date={formatDate(event.fechaInicio)}
                        endDate={event.fechaFin ? formatDate(event.fechaFin) : undefined}
                        location={event.direccion}
                        description={event.descripcion}
                        imageUrl={event.imageUrl}
                        status={toPublicStatus(event.estado)}
                        detailHref={`/eventos/${event.id}`}
                        organizer={event.organizador}
                        contact={event.contacto}
                        category={event.tipo}
                      />
                    </div>
                  ))}
                </div>
                <div className="mt-6 overflow-hidden rounded-2xl border border-gray-200 bg-white">
                  <Paginator meta={meta} onPage={handlePageChange} disabled={isLoading} />
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
