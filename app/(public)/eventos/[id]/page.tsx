"use client"

import { useEffect, useState, useMemo } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import {
  ArrowLeft,
  CalendarDays,
  Clock,
  DollarSign,
  Heart,
  Info,
  Expand,
  MapPin,
  Navigation,
  Phone,
  Share2,
  AlertTriangle,
  Sparkles,
  Tag,
  UserRound,
  Users,
  ChevronRight,
  ExternalLink,
  X,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { EventCard, type EventStatus } from "@/app/(public)/eventos/event-card"
import { ImageGallery } from "@/app/(public)/image-gallery"
import { DetailSkeleton } from "@/app/(public)/detail-skeleton"
import ShareModal from "@/components/share-section"
import { MuiscaSunIcon } from "@/components/icon-sol"
import {
  gdriveUrl,
  getEventById,
  getEvents,
  type EventRecord,
  EVENT_FALLBACK_IMAGE,
} from "@/lib/events"
import { cn } from "@/lib/utils"
import { extractCoords } from "@/lib/coordenadas"

function toPublicStatus(status: EventRecord["estado"]): EventStatus {
  if (status === "Cancelado") return "cancelled"
  if (status === "Sin fecha") return "nodate"
  if (status === "Finalizado") return "finished"
  if (status === "En curso") return "ongoing"
  return "upcoming"
}

function formatDate(dateString: string) {
  if (!dateString) return "Fecha por confirmar"
  const date = new Date(`${dateString}T00:00:00`)
  if (Number.isNaN(date.getTime())) return dateString

  return new Intl.DateTimeFormat("es-CO", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date)
}

function formatCurrency(value: string) {
  const amount = Number(value)
  if (!Number.isFinite(amount) || amount <= 0) return ""

  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(amount)
}

function parseDateBadge(startDateStr: string, endDateStr?: string) {
  if (!startDateStr) {
    return {
      day: "25",
      month: "DIC",
      relative: "Próximamente",
      timeLabel: "Horario por confirmar",
    }
  }

  const d = new Date(`${startDateStr}T00:00:00`)
  if (Number.isNaN(d.getTime())) {
    return {
      day: "—",
      month: "—",
      relative: "Confirmado",
      timeLabel: startDateStr,
    }
  }

  const day = d.getDate().toString().padStart(2, "0")
  const month = new Intl.DateTimeFormat("es-CO", { month: "short" })
    .format(d)
    .toUpperCase()
    .replace(".", "")

  const now = new Date()
  now.setHours(0, 0, 0, 0)
  const diffTime = d.getTime() - now.getTime()
  const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24))

  let relative = "Próximamente"
  if (diffDays === 0) relative = "Hoy"
  else if (diffDays === 1) relative = "Mañana"
  else if (diffDays > 1 && diffDays <= 7) relative = `En ${diffDays} días`
  else if (diffDays < 0) relative = "Realizado"

  let timeLabel = "Todo el día"
  if (endDateStr && endDateStr !== startDateStr) {
    const endD = new Date(`${endDateStr}T00:00:00`)
    if (!Number.isNaN(endD.getTime())) {
      timeLabel = `Hasta el ${endD.getDate()} de ${new Intl.DateTimeFormat("es-CO", {
        month: "short",
      }).format(endD)}`
    }
  }

  return { day, month, relative, timeLabel }
}

export default function EventDetailPage() {
  const params = useParams<{ id: string }>()
  const [event, setEvent] = useState<EventRecord | null>(null)
  const [allEvents, setAllEvents] = useState<EventRecord[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState("")
  const [isLiked, setIsLiked] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)
  const [posterOpen, setPosterOpen] = useState(false)
  const [showInfoAlert, setShowInfoAlert] = useState(false)

  // Cerrar modal de foto con Escape
  useEffect(() => {
    if (!posterOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPosterOpen(false)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [posterOpen])

  useEffect(() => {
    let isMounted = true

    async function loadData() {
      try {
        setIsLoading(true)
        setError("")

        const [eventData, eventsPaged] = await Promise.all([
          getEventById(params.id),
          getEvents({ page: 1, perPage: 15 }),
        ])

        if (isMounted) {
          setEvent(eventData)
          setAllEvents(eventsPaged.data)
        }
      } catch (err) {
        if (isMounted) {
          setError(
            err instanceof Error ? err.message : "No se pudo cargar el evento."
          )
        }
      } finally {
        if (isMounted) {
          setIsLoading(false)
        }
      }
    }

    if (params.id) {
      loadData()
    }

    return () => {
      isMounted = false
    }
  }, [params.id])

  // Filtrar más eventos de la misma categoría
  const relatedEvents = useMemo(() => {
    if (!event) return []
    const sameCategory = allEvents.filter(
      (e) => e.id !== event.id && e.tipo === event.tipo
    )
    if (sameCategory.length >= 4) {
      return sameCategory.slice(0, 4)
    }
    // Si hay menos de 4, rellenar con otros eventos disponibles
    const others = allEvents.filter(
      (e) => e.id !== event.id && e.tipo !== event.tipo
    )
    return [...sameCategory, ...others].slice(0, 4)
  }, [event, allEvents])

  // Ubicación para Google Maps
  const ubicacionBusqueda = useMemo(() => {
    if (!event) return "Sogamoso, Boyacá"
    return event.direccion?.trim()
      ? `${event.nombre}, ${event.direccion}, Sogamoso, Boyacá`
      : `${event.nombre || "Sogamoso"}, Boyacá`
  }, [event])

  // Coordenadas exactas del pin marcado en el admin (top-level o direccion.{latitud,longitud});
  // sin coords se cae al fallback por texto (zona aproximada, sin pin exacto).
  const coordsDetalle = useMemo(() => extractCoords(event), [event])
  const hasCoords = coordsDetalle !== null
  const mapaEmbedUrl = useMemo(() => {
    if (!event) return ""
    if (coordsDetalle) {
      return `https://www.google.com/maps?q=${coordsDetalle.lat},${coordsDetalle.lng}&z=17&hl=es&output=embed`
    }
    return `https://www.google.com/maps?q=${encodeURIComponent(ubicacionBusqueda)}&output=embed`
  }, [event, coordsDetalle, ubicacionBusqueda])
  const comoLlegarUrl = hasCoords && coordsDetalle
    ? `https://www.google.com/maps/dir/?api=1&destination=${coordsDetalle.lat},${coordsDetalle.lng}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ubicacionBusqueda)}`

  // Galería formateada para ImageGallery
  // Portada: url_foto (event.imageUrl/urlFotoOriginal) + fotos[].
  const galleryImages = useMemo(() => {
    if (!event) return []
    const portada = gdriveUrl(event.imageUrl || event.urlFotoOriginal || "")
    const fromFotos = (event.fotos || [])
      .map((f, i) => ({
        id: (f as { id?: string }).id ?? i,
        url: gdriveUrl((f as { url?: string }).url || ""),
        alt: `${event.nombre} - Foto ${i + 1}`,
      }))
      .filter((f) => Boolean(f.url))
    if (portada && !fromFotos.some((f) => f.url === portada)) {
      fromFotos.unshift({ id: "portada", url: portada, alt: `${event.nombre} - Portada` })
    }
    if (fromFotos.length > 0) return fromFotos
    // Sin portada ni fotos: una sola foto (como Atractivos).
    return [{ id: 0, url: EVENT_FALLBACK_IMAGE, alt: `${event.nombre} - Imagen` }]
  }, [event])

  if (isLoading) {
    return <DetailSkeleton />
  }

  if (error || !event) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-6 pt-24 text-center">
        <div className="max-w-md rounded-3xl bg-white p-8 shadow-xl border border-gray-100">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-600">
            <AlertTriangle className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">
            Evento no encontrado
          </h1>
          <p className="text-sm text-gray-600 mb-6">
            {error || "El evento solicitado no está disponible o ha sido eliminado."}
          </p>
          <Button asChild className="w-full bg-[#6b1d1d] hover:bg-[#8b2d2d] text-white">
            <Link href="/eventos">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Volver a eventos
            </Link>
          </Button>
        </div>
      </div>
    )
  }

  const { day, month, relative, timeLabel } = parseDateBadge(
    event.fechaInicio,
    event.fechaFin
  )
  const impactFormatted = formatCurrency(event.impactoEconomico)
  const posterImage = gdriveUrl(event.imageUrl) || EVENT_FALLBACK_IMAGE
  const handlePosterError = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget
    if (img.dataset.fbk || img.src === EVENT_FALLBACK_IMAGE) return
    img.dataset.fbk = "1"
    img.src = EVENT_FALLBACK_IMAGE
  }

  return (
    <div className="min-h-screen bg-white">
      {/* =========================================================================
          HERO SECTION
      ========================================================================= */}
      <section className="relative min-h-[620px] w-full overflow-hidden bg-black text-white pt-24 pb-12 lg:min-h-[680px]">

        <div className="relative z-10 mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-10">
          {/* Breadcrumbs en la parte superior izquierda */}
          <nav className="mb-6 flex items-center gap-2 text-xs font-medium text-white/70">
            <Link href="/" className="hover:text-white transition-colors">
              Inicio
            </Link>
            <ChevronRight className="h-3.5 w-3.5 text-white/40" />
            <Link href="/eventos" className="hover:text-white transition-colors">
              Eventos
            </Link>
            <ChevronRight className="h-3.5 w-3.5 text-white/40" />
            <span className="truncate max-w-[200px] text-[#e1bd45]">
              {event.nombre}
            </span>
          </nav>

        </div>

        {/* Fondo dinámico basado en el cartel del evento */}
        <div className="absolute inset-0 z-0 overflow-hidden bg-neutral-900">
          {/* Imagen ampliada para crear el ambiente de color */}
          <img
            src={posterImage}
            alt=""
            aria-hidden="true"
            onError={handlePosterError}
            className="absolute inset-0 h-full w-full scale-110 object-cover blur-2xl opacity-100"
          />

          {/* Oscurecimiento moderado, sin ocultar los colores */}
          <div className="absolute inset-0 bg-black/60" />

          {/* Viñeta suave para mejorar la lectura */}
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_0%,rgba(0,0,0,0.25)_100%)]" />

          {/* Protección adicional detrás del contenido */}
          <div className="absolute inset-0 bg-gradient-to-r from-black/25 via-black/10 to-black/25" />
        </div>



        <div className="relative z-10 mx-auto w-full max-w-6xl px-5 sm:px-8 lg:px-10">


          {/* Grid de 2 Columnas: Póster a la izquierda y Detalles a la derecha */}
          <div className="grid items-center gap-8 md:grid-cols-[280px_minmax(0,1fr)] md:gap-10 lg:grid-cols-[340px_minmax(0,1fr)] lg:gap-14 xl:grid-cols-[380px_minmax(0,1fr)]">
            {/* COLUMNA IZQUIERDA: PÓSTER Y BOTONES DE ACCIÓN */}
            <div className="flex flex-col items-center lg:items-start">
              {/* Contenedor del Póster (clic = ver en grande) */}
              <button
                type="button"
                onClick={() => setPosterOpen(true)}
                aria-label={`Ver foto de ${event.nombre} en grande`}
                className="group relative aspect-[3/4] w-full max-w-[380px] overflow-hidden rounded-2xl border border-white/20 shadow-2xl shadow-black/50 transition-transform duration-500 hover:scale-[1.015] cursor-zoom-in"
              >
                <img
                  src={posterImage}
                  alt={event.nombre}
                  onError={handlePosterError}
                  className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-80" />
                <div className="absolute top-4 right-4 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white opacity-0 backdrop-blur-md transition-opacity group-hover:opacity-100">
                  <Expand className="h-4 w-4" />
                </div>
                <div className="absolute bottom-4 left-4 right-4 text-center">
                  <span className="inline-block rounded-full bg-white/20 backdrop-blur-md px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-white border border-white/30">
                    Fecha Confirmada: {event.fechaInicio}
                  </span>
                </div>
              </button>

              {/* Botón Compartir */}
              <div className="mt-4 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setShareOpen(true)}
                  aria-label="Compartir evento"
                  className="flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-black/50 text-white backdrop-blur-md transition-all duration-300 hover:scale-110 hover:bg-white/20 active:scale-95"
                >
                  <Share2 className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* COLUMNA DERECHA: INSIGNIAS, TÍTULO MASIVO, UBICACIÓN Y TICKET FECHA */}
            <div className="flex flex-col items-start space-y-6">
              {/* Fila superior de insignias redondeadas estilo píldora */}
              <div className="flex flex-wrap items-center justify-between w-full gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  {/* Badge 1: Categoría / Festival */}
                  <div className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-black/40 px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-white backdrop-blur-md shadow-sm">
                    <Sparkles className="h-3.5 w-3.5 text-[#e1bd45]" />
                    <span>{event.tipo || "FESTIVAL"}</span>
                  </div>

                  {/* Badge 2: Estado (server: programado/en_curso/finalizado/cancelado/sin_fecha) */}
                  <div className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-black/40 px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-white backdrop-blur-md shadow-sm">
                    <span
                      className={cn(
                        "h-2 w-2 rounded-full",
                        event.estado === "Cancelado"
                          ? "bg-red-600"
                          : event.estado === "Finalizado"
                            ? "bg-red-500"
                            : event.estado === "En curso"
                              ? "bg-yellow-400"
                              : event.estado === "Sin fecha"
                                ? "bg-gray-400"
                                : "bg-emerald-400"
                      )}
                    />
                    <span>{event.estado === "Sin fecha" ? "Fecha por confirmar" : event.estado}</span>
                  </div>
                  {event.estado === "Cancelado" && (
                    <div className="w-full rounded-xl border border-red-400/40 bg-red-950/60 px-4 py-3 text-sm text-red-100 backdrop-blur-md">
                      <p className="font-bold uppercase tracking-wider text-xs text-red-300">Evento cancelado</p>
                      {event.motivoCancelacion && (
                        <p className="mt-1">Motivo: {event.motivoCancelacion}</p>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* TÍTULO MASIVO EN MAYÚSCULAS */}
              <div className="flex items-center gap-3">
                <h1 className="text-3xl font-black uppercase tracking-tight text-white sm:text-4xl lg:text-5xl xl:text-6xl leading-[1.05] break-words [overflow-wrap:anywhere] drop-shadow-lg">
                  {event.nombre}
                </h1>
                <div
                  title="Información oficial del evento"
                  className="hidden sm:flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-sm shrink-0"
                >
                  <Info className="h-4 w-4" />
                </div>
              </div>

              {/* Fila de Ubicación */}
              <div className="flex items-center gap-2.5 text-sm sm:text-base font-bold uppercase tracking-wide text-white/90">
                <MapPin className="h-5 w-5 text-[#e1bd45] shrink-0" />
                <span className="line-clamp-2">
                  {event.direccion || "PLAZA DE LA VILLA · SOGAMOSO, BOYACÁ"}
                </span>
              </div>

              {/* WIDGET / TICKET DE FECHA Y HORA */}
              <div className="inline-flex items-center gap-4 rounded-2xl border border-white/20 bg-white/10 p-3 sm:p-4 backdrop-blur-xl shadow-2xl">
                {/* Cuadrado azul marino con día y mes */}
                <div className="flex h-14 w-14 flex-col items-center justify-center rounded-xl bg-[#1e293b] border border-white/15 text-white shadow-inner shrink-0">
                  <span className="text-xl font-black leading-none">{day}</span>
                  <span className="text-[10px] font-bold text-blue-300 uppercase leading-none mt-1">
                    {month}
                  </span>
                </div>

                {/* Texto de día relativo y hora */}
                <div className="flex flex-col pr-2">
                  <span className="text-sm sm:text-base font-bold text-white capitalize">
                    {relative}
                  </span>
                  <span className="text-xs text-white/80 font-medium">
                    {timeLabel}
                  </span>
                </div>

                {/* Botón/Ícono de Calendario a la derecha */}
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0f172a] border border-white/15 text-blue-400 shrink-0">
                  <CalendarDays className="h-5 w-5" />
                </div>
              </div>

              {/* Botón rápido para Cómo Llegar */}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => window.open(comoLlegarUrl, "_blank")}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#6b1d1d] hover:bg-[#8b2d2d] px-5 py-2.5 text-xs sm:text-sm font-semibold uppercase tracking-wider text-white shadow-lg transition-all duration-300 hover:scale-105"
                >
                  <Navigation className="h-4 w-4" />
                  Cómo Llegar
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          CONTENIDO INFERIOR: DESCRIPCIÓN, FICHA TÉCNICA, GALERÍA Y GOOGLE MAPS
      ========================================================================= */}
      <main className="mx-auto max-w-[1600px] px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[1fr_380px]">
          {/* COLUMNA PRINCIPAL */}
          <div className="space-y-12">

            {/* 1. Galería de Fotos del Evento */}
            <section className="rounded-3xl border border-gray-100 bg-white p-8 shadow-sm">
              <div className="mb-4 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#6b1d1d]">
                <Sparkles className="h-4 w-4 text-[#e1bd45]" />
                <span>Memorias visuales</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-gray-900 mb-6">
                Fotografías del Evento
              </h2>
              <ImageGallery images={galleryImages} nombre={event.nombre} />
            </section>

            {/* 2. Descripción del Evento */}
            <section className="rounded-3xl border border-gray-100 bg-white p-8 shadow-sm">
              <div className="mb-4 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#6b1d1d]">
                <MuiscaSunIcon className="h-4 w-4 text-[#e1bd45]" />
                <span>Acerca de este evento</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-gray-900 mb-6">
                Descripción del Evento
              </h2>
              <div className="prose prose-gray max-w-none text-base leading-relaxed text-gray-700 whitespace-pre-line">
                {event.descripcion ||
                  "Este evento no cuenta con una descripción detallada en este momento. Te invitamos a comunicarte con el organizador o revisar los detalles en la ficha técnica."}
              </div>

              {event.observaciones && (
                <div className="mt-8 rounded-2xl border border-amber-200/60 bg-amber-50/60 p-5">
                  <h3 className="text-sm font-bold uppercase tracking-wide text-amber-900 mb-2">
                    Observaciones importantes
                  </h3>
                  <p className="text-sm leading-relaxed text-amber-800 whitespace-pre-line">
                    {event.observaciones}
                  </p>
                </div>
              )}
            </section>



            {/* 3. Ubicación Interactiva Google Maps */}
            <section className="rounded-3xl border border-gray-100 bg-white p-8 shadow-sm">
              <div className="mb-4 inline-flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#6b1d1d]">
                <MapPin className="h-4 w-4 text-[#e1bd45]" />
                <span>Geolocalización</span>
                {hasCoords && coordsDetalle && (
                  <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold normal-case tracking-normal text-emerald-700">
                    Ubicación exacta · {coordsDetalle.lat}, {coordsDetalle.lng}
                  </span>
                )}
                {!hasCoords && (
                  <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-semibold normal-case tracking-normal text-amber-700">
                    Ubicación aproximada
                  </span>
                )}
              </div>
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center mb-6">
                <div>
                  <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-gray-900">
                    Ubicación en Google Maps
                  </h2>
                  <p className="mt-1 text-sm text-gray-600">
                    {event.direccion || "Sogamoso, Boyacá, Colombia"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => window.open(comoLlegarUrl, "_blank")}
                  className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-gray-50 px-4 py-2 text-xs font-semibold text-gray-800 transition-all hover:bg-[#6b1d1d] hover:text-white"
                >
                  <ExternalLink className="h-4 w-4" />
                  Abrir en Google Maps
                </button>
              </div>

              <div className="overflow-hidden rounded-2xl border border-gray-200 shadow-inner h-[380px] w-full">
                <iframe
                  title={`Ubicación de ${event.nombre}`}
                  width="100%"
                  height="100%"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  src={mapaEmbedUrl}
                  className="w-full h-full border-0"
                />
              </div>
            </section>
          </div>

          {/* ASIDE / FICHA TÉCNICA */}
          <aside className="space-y-6">
            <div className="sticky top-28 space-y-6">
              {/* Tarjeta de Ficha Técnica */}
              <div className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
                <div className="mb-4 flex items-center justify-between border-b border-gray-100 pb-4">
                  <h3 className="text-lg font-bold text-gray-900">
                    Detalles del Evento
                  </h3>
                  <Badge className="bg-[#6b1d1d] text-white">
                    {event.tipo || "General"}
                  </Badge>
                </div>

                <div className="space-y-4">
                  <InfoItem
                    icon={<CalendarDays className="h-4 w-4 text-[#e1bd45]" />}
                    label="Fecha de Inicio"
                    value={formatDate(event.fechaInicio)}
                  />

                  {event.fechaFin && (
                    <InfoItem
                      icon={<Clock className="h-4 w-4 text-[#e1bd45]" />}
                      label="Fecha de Finalización"
                      value={formatDate(event.fechaFin)}
                    />
                  )}

                  <InfoItem
                    icon={<MapPin className="h-4 w-4 text-emerald-600" />}
                    label="Lugar / Dirección"
                    value={event.direccion}
                  />

                  {event.organizador && (
                    <InfoItem
                      icon={<UserRound className="h-4 w-4 text-[#6b1d1d]" />}
                      label="Organizador"
                      value={event.organizador}
                    />
                  )}

                  {event.contacto && (
                    <InfoItem
                      icon={<Phone className="h-4 w-4 text-blue-600" />}
                      label="Teléfono / Contacto"
                      value={event.contacto}
                    />
                  )}

                </div>

                <div className="mt-6 pt-4 border-t border-gray-100 flex flex-col gap-2.5">
                  <Button
                    onClick={() => setShareOpen(true)}
                    variant="outline"
                    className="w-full rounded-xl gap-2 border-gray-200"
                  >
                    <Share2 className="h-4 w-4" />
                    Compartir este evento
                  </Button>
                </div>
              </div>
            </div>
          </aside>
        </div>

        {/* =========================================================================
            SECCIÓN: MÁS EVENTOS DE ESTA CATEGORÍA
        ========================================================================= */}
        {relatedEvents.length > 0 && (
          <section className="mt-24 border-t border-gray-200 pt-16">
            <div className="mb-8 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <div>
                <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-[#6b1d1d]/15 bg-[#6b1d1d]/5 px-3 py-1">
                  <Tag className="h-3.5 w-3.5 text-[#6b1d1d]" />
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#6b1d1d]">
                    Categoría: {event.tipo || "General"}
                  </span>
                </div>
                <h2 className="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
                  Más eventos parecidos
                </h2>
                <p className="mt-1 text-sm text-gray-600">
                  Descubre otras actividades y celebraciones afines en Sogamoso
                </p>
              </div>

              <Button
                asChild
                variant="ghost"
                className="self-start sm:self-auto text-[#6b1d1d] hover:text-[#8b2d2d]"
              >
                <Link href="/eventos" className="gap-1.5 font-semibold">
                  Ver todos los eventos
                  <ChevronRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>

            {/* Cuadrícula de 4 EventCards */}
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {relatedEvents.map((relEvent, idx) => (
                <EventCard
                  key={relEvent.id}
                  index={idx}
                  title={relEvent.nombre}
                  date={formatDate(relEvent.fechaInicio)}
                  endDate={relEvent.fechaFin ? formatDate(relEvent.fechaFin) : undefined}
                  location={relEvent.direccion}
                  description={relEvent.descripcion}
                  imageUrl={relEvent.imageUrl}
                  status={toPublicStatus(relEvent.estado)}
                  detailHref={`/eventos/${relEvent.id}`}
                  organizer={relEvent.organizador}
                  contact={relEvent.contacto}
                  category={relEvent.tipo}
                />
              ))}
            </div>
          </section>
        )}
      </main>

      {/* Modal de Compartir */}
      <ShareModal
        isOpen={shareOpen}
        onClose={() => setShareOpen(false)}
        shareUrl={typeof window !== 'undefined' ? window.location.href : ''}
        title={event.nombre}
        message={event.descripcion || `Descubre ${event.nombre} en Sogamoso`}
      />

      {/* Modal Foto Portada en grande */}
      {posterOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 sm:p-8"
          onClick={() => setPosterOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label={`Foto de ${event.nombre} en grande`}
        >
          <button
            type="button"
            onClick={() => setPosterOpen(false)}
            aria-label="Cerrar foto"
            className="absolute top-4 right-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-md transition hover:bg-white/30"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={posterImage}
            alt={event.nombre}
            referrerPolicy="no-referrer"
            onError={handlePosterError}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[85vh] w-auto max-w-full rounded-2xl object-contain shadow-2xl"
          />
          <p className="absolute bottom-5 left-1/2 -translate-x-1/2 rounded-full bg-white/15 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-white backdrop-blur-md">
            {event.nombre}
          </p>
        </div>
      )}
    </div>
  )
}

function InfoItem({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode
  label: string
  value: string
}) {
  if (!value) return null

  return (
    <div className="flex items-start gap-3 rounded-2xl bg-gray-50/80 p-3.5 transition-colors hover:bg-gray-100/80">
      <div className="mt-0.5 shrink-0">{icon}</div>
      <div className="min-w-0">
        <p className="text-xs font-medium text-gray-500">{label}</p>
        <p className="mt-0.5 text-sm font-semibold text-gray-900 truncate">
          {value}
        </p>
      </div>
    </div>
  )
}
