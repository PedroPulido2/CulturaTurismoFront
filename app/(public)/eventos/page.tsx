"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { Search, X, SlidersHorizontal, CalendarDays, Sparkles } from "lucide-react"
import { EventCard, type EventStatus } from "@/app/(public)/eventos/event-card"
import { EventCarousel } from "@/app/(public)/eventos/event-carousel"
import { getEvents, type EventRecord } from "@/lib/events"
import { MuiscaSunIcon } from "@/components/icon-sol"

function toPublicStatus(status: EventRecord["estado"]): EventStatus {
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
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState("")
  const [searchQuery, setSearchQuery] = useState("")
  const [activeCategory, setActiveCategory] = useState("Todos")

  useEffect(() => {
    let isMounted = true

    async function loadEvents() {
      try {
        setIsLoading(true)
        setError("")
        const data = await getEvents()

        if (isMounted) {
          setEvents(data)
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
  }, [])

  const categories = useMemo(() => {
    const list = Array.from(new Set(events.map((event) => event.tipo).filter(Boolean))).sort()
    return ["Todos", ...list]
  }, [events])

  // Filtrado para el carrusel:
  // Solo eventos que no hayan finalizado. Si no hay más de 5, completar con los que tengan fecha de finalización más cercana a la actual.
  const carouselEvents = useMemo(() => {
    if (!events || events.length === 0) return []

    const now = new Date()
    now.setHours(0, 0, 0, 0)
    const todayStr = now.toISOString().split("T")[0]

    // 1. Eventos no finalizados
    const activeEvents = events.filter((event) => {
      if (event.estado === "Finalizado") return false
      const endStr = event.fechaFin || event.fechaInicio
      if (!endStr) return true
      return endStr >= todayStr
    })

    // Ordenar no finalizados por fecha de inicio más próxima
    activeEvents.sort((a, b) => {
      const dateA = new Date(`${a.fechaInicio}T00:00:00`).getTime() || 0
      const dateB = new Date(`${b.fechaInicio}T00:00:00`).getTime() || 0
      return Math.abs(dateA - now.getTime()) - Math.abs(dateB - now.getTime())
    })

    // Si hay 5 o más eventos activos, mostrarlos
    if (activeEvents.length >= 5) {
      return activeEvents
    }

    // Si no hay más de 5, completar con los eventos cuya fecha de finalización sea la más cercana a la actual
    const remaining = events.filter((e) => !activeEvents.some((ae) => ae.id === e.id))

    remaining.sort((a, b) => {
      const endA = new Date(`${a.fechaFin || a.fechaInicio}T23:59:59`).getTime() || 0
      const endB = new Date(`${b.fechaFin || b.fechaInicio}T23:59:59`).getTime() || 0
      return Math.abs(endA - now.getTime()) - Math.abs(endB - now.getTime())
    })

    const combined = [...activeEvents, ...remaining]
    return combined.slice(0, Math.max(activeEvents.length, 5, 4))
  }, [events])

  // Eventos para el banner: Hoy, Mañana y los más próximos a la fecha actual (nombre y categoría)
  const upcomingEventsSummary = useMemo(() => {
    if (!events || events.length === 0) return []

    const now = new Date()
    const todayStr = now.toISOString().split("T")[0]

    const tom = new Date(now)
    tom.setDate(tom.getDate() + 1)
    const tomorrowStr = tom.toISOString().split("T")[0]

    // Ordenar eventos por fecha más cercana a la actual
    const sorted = [...events].sort((a, b) => {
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
  }, [events])

  const filteredEvents = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()

    return events.filter((event) => {
      const matchesSearch =
        !query ||
        event.nombre.toLowerCase().includes(query) ||
        event.descripcion.toLowerCase().includes(query) ||
        event.direccion.toLowerCase().includes(query) ||
        event.organizador.toLowerCase().includes(query)
      const matchesCategory =
        activeCategory === "Todos" || event.tipo === activeCategory

      return matchesSearch && matchesCategory
    })
  }, [events, searchQuery, activeCategory])

  return (
    <section
      className="relative min-h-screen bg-white py-28"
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
        <section className="relative mb-7 overflow-hidden rounded-3xl bg-[#6b1d1d] px-6 py-8 text-white shadow-lg sm:px-10 sm:py-10">
          {/* Decoración */}
          <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-white/5" />
          <div className="pointer-events-none absolute -bottom-24 -left-20 h-56 w-56 rounded-full bg-[#c9a227]/10" />
          <div className="relative z-10 max-w-4xl">
            {/* Marca */}
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 backdrop-blur-sm">
              <MuiscaSunIcon className="h-4 w-4 text-[#e1bd45]" />
              <span className="text-xs font-semibold uppercase tracking-[0.18em] text-white/90">
                Sogamoso · Ciudad del Sol
              </span>
            </div>

            {/* Título */}
            <h1
              id="events-title"
              className="max-w-3xl text-3xl font-bold leading-tight tracking-tight sm:text-4xl lg:text-5xl"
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
        <EventCarousel events={carouselEvents} isLoading={isLoading} />

        {/* =====================================================
            BANNER DEGRADADO EN EXTREMOS (Hoy, Mañana y Próximos)
        ====================================================== */}
        {!isLoading && upcomingEventsSummary.length > 0 && (
          <div className="my-8 w-full overflow-hidden rounded-2xl py-3 px-4 sm:px-6 shadow-sm border-y border-[#6b1d1d]/10 bg-[#6b1d1d]">
            <div className="mx-auto flex flex-col items-center justify-between gap-3 text-white lg:flex-row">
              {/* Etiqueta / Icono */}
              <div className="flex items-center gap-2.5 shrink-0">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 backdrop-blur-sm border border-white/20">
                  <CalendarDays className="h-4 w-4 text-[#e1bd45]" />
                </div>
                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#e1bd45]">
                    En Cartelera
                  </span>
                  <h3 className="text-xs sm:text-sm font-bold text-white">
                    Próximos Eventos
                  </h3>
                </div>
              </div>

              {/* Lista de eventos con nombre y categoría */}
              <div className="flex flex-wrap items-center justify-center gap-2.5 lg:justify-end">
                {upcomingEventsSummary.map((item) => (
                  <Link
                    key={item.id}
                    href={`/eventos/${item.id}`}
                    className="group flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 backdrop-blur-md transition-all duration-300 hover:bg-white hover:text-[#6b1d1d] hover:scale-105"
                  >
                    <span className="rounded-full bg-[#e1bd45] px-2 py-0.5 text-[9px] font-bold text-[#6b1d1d] uppercase tracking-wide">
                      {item.timeLabel}
                    </span>
                    <span className="text-xs font-semibold text-white group-hover:text-[#6b1d1d] max-w-[150px] sm:max-w-[200px] truncate">
                      {item.nombre}
                    </span>
                    <span className="text-[10px] text-white/75 group-hover:text-[#6b1d1d]/80 border-l border-white/25 group-hover:border-[#6b1d1d]/30 pl-2">
                      {item.tipo}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ===================================================
            CONTENIDO PRINCIPAL (Filtros a la izquierda, 4 eventos a la derecha)
        ==================================================== */}
        <div className="grid items-start gap-5 lg:grid-cols-[230px_minmax(0,1fr)] xl:grid-cols-[245px_minmax(0,1fr)]">
          {/* SIDEBAR / FILTROS */}
          <aside className="sticky top-24 rounded-2xl border border-gray-200 bg-white shadow-sm">
            {/* Encabezado */}
            <div className="border-b border-gray-100 px-4 py-4">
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
            <div className="p-4">
              {/* BUSCADOR */}
              <div className="mb-5">
                <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Buscar
                </label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Nombre del evento..."
                    className="h-10 w-full rounded-lg border border-gray-200 bg-gray-50 pl-9 pr-3 text-sm outline-none transition placeholder:text-gray-400 focus:border-[#6b1d1d] focus:bg-white focus:ring-2 focus:ring-[#6b1d1d]/10"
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
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Categoría
                </p>
                <div className="space-y-1">
                  {categories.map((category) => (
                    <button
                      key={category}
                      type="button"
                      onClick={() => setActiveCategory(category)}
                      className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm font-medium transition-all ${activeCategory === category
                        ? "bg-[#6b1d1d] text-white shadow-sm"
                        : "text-gray-600 hover:bg-gray-50 hover:text-[#6b1d1d]"
                        }`}
                    >
                      <span>{category}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </aside>

          {/* =================================================
              RESULTADOS (4 eventos a la derecha)
          ================================================== */}
          <div className="min-w-0">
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
                        {filteredEvents.length}{" "}
                        {filteredEvents.length === 1
                          ? "evento disponible"
                          : "eventos disponibles"}
                      </>
                    )}
                  </p>
                </div>

                {/* CATEGORÍA ACTIVA */}
                {activeCategory !== "Todos" && (
                  <div className="flex items-center gap-2 rounded-full border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 shadow-sm">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#6b1d1d]" />
                    {activeCategory}
                  </div>
                )}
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
                    <div className="h-[390px] animate-pulse bg-gray-200" />
                  </div>
                ))}
              </div>
            ) : filteredEvents.length === 0 ? (
              <div className="rounded-2xl border border-gray-200 bg-white p-12 text-center text-sm text-gray-600 shadow-sm">
                No se encontraron eventos que coincidan con los filtros seleccionados.
              </div>
            ) : (
              /* =================================================
                 TARJETAS DE EVENTOS (4 columnas)
              ================================================== */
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
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
