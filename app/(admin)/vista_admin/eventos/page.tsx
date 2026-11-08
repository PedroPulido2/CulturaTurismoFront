"use client"

export const dynamic = "force-dynamic"

import { useState, useEffect, useRef, useCallback } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import dynamicImport from "next/dynamic"
import { EventsTable } from "./events-table"
import { PostEventForm } from "./post-event-form"
import { type EventRecord, type EventPayload, getAdminEvents, getEventById, toggleEventVisibility, cancelEvent, createEvent, updateEvent, deleteEvent, fetchAllEventIds } from "@/lib/events"
import { nextPrefixedId, retryOnDuplicateId } from "@/lib/ids"
import { useAlert } from "@/components/global-alert"
import { Paginator, TableToolbar, type VisibilityFilter } from "@/components/pagination"
import { DEFAULT_PER_PAGE, EMPTY_META, clampPage, clampPerPage, type PageMeta } from "@/lib/pagination"
import { useDebouncedValue } from "@/lib/list-query"
import { bustQuery, bustQueryPrefix, cachedQuery } from "@/lib/query-cache"

// El formulario (con mapa Leaflet y galería) pesa mucho: se carga bajo demanda
// para no frenar la tabla ni la apertura.
const EventForm = dynamicImport(() => import("./event-form").then((m) => m.EventForm), {
  ssr: false,
  loading: () => (
    <div className="container mx-auto p-6">
      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="h-24 animate-pulse bg-gradient-to-br from-[#651b1b] via-[#842828] to-[#b83d3d]" />
        <div className="space-y-4 p-6">
          <div className="h-8 animate-pulse rounded-xl bg-gray-100" />
          <div className="h-8 animate-pulse rounded-xl bg-gray-100" />
          <div className="h-40 animate-pulse rounded-xl bg-gray-100" />
        </div>
      </div>
    </div>
  ),
})

export default function AdminEventsPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [view, setView] = useState<"table" | "form" | "post-event">("table")
  const [events, setEvents] = useState<EventRecord[]>([])
  const [meta, setMeta] = useState<PageMeta>(EMPTY_META)
  const [page, setPage] = useState(() => clampPage(searchParams.get("page")))
  const [perPage, setPerPage] = useState(() => clampPerPage(searchParams.get("per_page") ?? DEFAULT_PER_PAGE))
  const [visibility, setVisibility] = useState<VisibilityFilter>(() => {
    const v = searchParams.get("is_visible")
    return v === "true" ? "visible" : v === "false" ? "hidden" : "all"
  })
  const [searchQuery, setSearchQuery] = useState(() => searchParams.get("search") ?? "")
  const debouncedSearch = useDebouncedValue(searchQuery, 400)
  const [activeTipo, setActiveTipo] = useState<string>(() => searchParams.get("tipo") ?? "all")
  const [activeEstado, setActiveEstado] = useState<string>(() => searchParams.get("estado") ?? "all")
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [fetchingEventId, setFetchingEventId] = useState<string | null>(null)
  const [cancellingId, setCancellingId] = useState<string | null>(null)
  const [error, setError] = useState("")
  const listRef = useRef<HTMLDivElement>(null)
  // P0: token incremental para ignorar respuestas de consultas viejas.
  const listRequestId = useRef(0)
  // P1: marcado por el efecto de reseteo; el efecto de carga lo consume
  // para no disparar la consulta con la página anterior.
  const resetPending = useRef(false)

  // Estadísticas globales (todos los registros, sin página ni filtros).
  // Se cachean 60s: las mutaciones usan loadStats (fresco + invalida).
  const [stats, setStats] = useState<{
    total: number
    programados: number
    enCurso: number
    finalizados: number
    cancelados: number
  } | null>(null)

  const fetchStats = useCallback(async () => {
    try {
      const [t, p, c, f, x] = await Promise.all([
        getAdminEvents({ page: 1, perPage: 1 }),
        getAdminEvents({ page: 1, perPage: 1, estado: "programado" }),
        getAdminEvents({ page: 1, perPage: 1, estado: "en_curso" }),
        getAdminEvents({ page: 1, perPage: 1, estado: "finalizado" }),
        getAdminEvents({ page: 1, perPage: 1, estado: "cancelado" }),
      ])
      setStats({
        total: t.meta.total,
        programados: p.meta.total,
        enCurso: c.meta.total,
        finalizados: f.meta.total,
        cancelados: x.meta.total,
      })
    } catch {
      // Estadísticas opcionales: la tabla usa el respaldo por página.
    }
  }, [])

  const loadStats = useCallback(async () => {
    bustQuery("stats:eventos")
    await fetchStats()
  }, [fetchStats])

  const { showAlert } = useAlert()

  const syncUrl = useCallback((p: number, pp: number, vis: VisibilityFilter, search?: string, tipo?: string, estado?: string) => {
    const qs = new URLSearchParams()
    qs.set("page", String(p))
    qs.set("per_page", String(pp))
    if (vis === "visible") qs.set("is_visible", "true")
    else if (vis === "hidden") qs.set("is_visible", "false")
    if (search && search.trim()) qs.set("search", search.trim())
    if (tipo && tipo !== "all") qs.set("tipo", tipo)
    if (estado && estado !== "all") qs.set("estado", estado)
    router.replace(`?${qs.toString()}`, { scroll: false })
  }, [router])

  // Estados de edición
  const [currentEvent, setCurrentEvent] = useState<EventRecord | null>(null)

  const handleEditEvent = async (event: EventRecord) => {
    try {
      setFetchingEventId(event.id)
      // Consulta detallada GET /event/{id} (modelo completo) para cargar el formulario
      const detail = await getEventById(event.id)
      // El detalle puede venir sin `tipo` (u otro nombre de campo): no dejar que
      // pise el tipo que ya trae la fila de la tabla.
      if (detail) {
        const tipoDetail = String(detail.tipo ?? "").trim()
        const tipoRow = String(event.tipo ?? "").trim()
        setCurrentEvent({
          ...event,
          ...detail,
          tipo: tipoDetail && tipoDetail !== "General" ? tipoDetail : (tipoRow || tipoDetail || "General"),
        })
      } else {
        setCurrentEvent(event)
      }
      setView("form")
    } catch (err) {
      const msg = err instanceof Error ? err.message : "No se pudo obtener el detalle del evento."
      showAlert("error", "Error al cargar", msg)
    } finally {
      setFetchingEventId(null)
    }
  }

  // Contrato B: GET /api/admin/event?search=&tipo=&estado=&page=&per_page=[&is_visible=]
  // P3: listados cacheados 20s por combinación exacta de filtros.
  const loadEvents = useCallback(async (p: number, pp: number, vis: VisibilityFilter, search?: string, tipo?: string, estado?: string) => {
    const reqId = ++listRequestId.current
    try {
      setIsLoading(true)
      setError("")
      const key = `events:list:p=${p}&pp=${pp}&vis=${vis}&q=${search ?? ""}&tipo=${tipo ?? "all"}&estado=${estado ?? "all"}`
      const paged = await cachedQuery(key, () => getAdminEvents({
        page: p,
        perPage: pp,
        isVisible: vis === "all" ? undefined : vis === "visible",
        search,
        tipo: !tipo || tipo === "all" ? undefined : tipo,
        estado: !estado || estado === "all" ? undefined : estado,
      }), 20_000)
      // P0: si ya salió otra consulta después, esta respuesta se ignora.
      if (listRequestId.current !== reqId) return
      setEvents(paged.data)
      setMeta(paged.meta)
    } catch (err) {
      if (listRequestId.current !== reqId) return
      const msg = err instanceof Error ? err.message : "No se pudieron cargar los eventos."
      setError(msg)
      showAlert("error", "Error al cargar eventos", msg)
    } finally {
      if (listRequestId.current === reqId) setIsLoading(false)
    }
  }, [showAlert])

  // Sin refetch: solo PATCH + ajuste optimista local (fila y resúmenes).
  const handleToggleVisibility = async (id: string, isVisible: boolean) => {
    setEvents((prev) => prev.map((e) => (e.id === id ? { ...e, isVisible } : e)))
    try {
      await toggleEventVisibility(id, isVisible)
      showAlert(
        "success",
        "Visibilidad actualizada",
        isVisible ? "El evento ahora es visible en la vitrina." : "El evento ahora está oculto en la vitrina."
      )
    } catch (err) {
      setEvents((prev) => prev.map((e) => (e.id === id ? { ...e, isVisible: !isVisible } : e)))
      const msg = err instanceof Error ? err.message : "No se pudo cambiar la visibilidad del evento."
      showAlert("error", "Error de visibilidad", msg)
    }
  }

  // P1: este efecto va ANTES que el de carga. Al cambiar filtros marca el
  // reseteo y baja a página 1; la carga con página vieja se omite.
  // Se omite el primer render para no pisar ?page= de un link compartido.
  const firstReset = useRef(true)
  useEffect(() => {
    if (firstReset.current) { firstReset.current = false; return }
    resetPending.current = true
    setPage(1)
    syncUrl(1, perPage, visibility, debouncedSearch, activeTipo, activeEstado)
    listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch, activeTipo, activeEstado, visibility, perPage])

  useEffect(() => {
    if (resetPending.current) {
      resetPending.current = false
      // Si la página no era la 1, el render con page=1 hará la única consulta.
      if (page !== 1) return
    }
    loadEvents(page, perPage, visibility, debouncedSearch, activeTipo, activeEstado)
  }, [page, perPage, visibility, debouncedSearch, activeTipo, activeEstado, loadEvents])

  // Estadísticas globales: se cargan una vez (con caché de 60s).
  useEffect(() => {
    cachedQuery("stats:eventos", fetchStats, 60_000).catch(() => {})
  }, [fetchStats])

  const handlePageChange = (p: number) => {
    setPage(p)
    syncUrl(p, perPage, visibility, debouncedSearch, activeTipo, activeEstado)
    listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  const handlePerPageChange = (pp: number) => {
    setPerPage(pp)
    setPage(1)
    syncUrl(1, pp, visibility, debouncedSearch, activeTipo, activeEstado)
    listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  const handleVisibilityChange = (vis: VisibilityFilter) => {
    setVisibility(vis)
    setPage(1)
    syncUrl(1, perPage, vis, debouncedSearch, activeTipo, activeEstado)
    listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  const handleTipoChange = (v: string) => {
    setActiveTipo(v)
    setPage(1)
    syncUrl(1, perPage, visibility, debouncedSearch, v, activeEstado)
    listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  const handleEstadoChange = (v: string) => {
    setActiveEstado(v)
    setPage(1)
    syncUrl(1, perPage, visibility, debouncedSearch, activeTipo, v)
    listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  const handleCancelEvent = async (event: EventRecord, cancelado: boolean, motivo?: string) => {
    setCancellingId(event.id)
    try {
      await cancelEvent(event.id, { cancelado, motivo })
      showAlert(
        "success",
        cancelado ? "Evento cancelado" : "Evento reactivado",
        cancelado ? `“${event.nombre}” ahora muestra su marca de cancelado.` : `“${event.nombre}” volvió al estado automático por fechas.`,
      )
      bustQueryPrefix("events:list:")
      await loadEvents(page, perPage, visibility, debouncedSearch, activeTipo, activeEstado)
      loadStats()
    } catch (err) {
      const msg = err instanceof Error ? err.message : "No se pudo cambiar la cancelación del evento."
      showAlert("error", "Error de cancelación", msg)
    } finally {
      setCancellingId(null)
    }
  }

  const handleDeleteEvent = async (event: EventRecord) => {
    try {
      // Optimistic UI update
      setEvents(prev => prev.filter(e => e.id !== event.id))
      await deleteEvent(event.id)
      showAlert("success", "Evento eliminado", `El evento "${event.nombre}" fue eliminado exitosamente.`)
      bustQueryPrefix("events:list:")
      loadStats()
    } catch (error) {
      loadEvents(page, perPage, visibility, debouncedSearch, activeTipo, activeEstado) // Revert on failure
      const msg = error instanceof Error ? error.message : "No se pudo eliminar el evento. Inténtalo de nuevo."
      showAlert("error", "Error al eliminar", msg)
    }
  }

  // Consecutivo global: uno más que el ÚLTIMO registrado (todos los IDs del
  // servidor), no el máximo de la página actual. Se calcula al abrir "Nuevo".
  const [allEventIds, setAllEventIds] = useState<string[]>([])
  const nextEventId = nextPrefixedId(allEventIds.length > 0 ? allEventIds : events.map((e) => e.id), "EV", 3)

  // El formulario se abre de inmediato; el consecutivo global se refresca en
  // segundo plano (el guardado reintenta ante 400 por duplicado).
  const handleAddEvent = useCallback(() => {
    setCurrentEvent(null)
    setView("form")
    void fetchAllEventIds()
      .then((ids) => {
        if (ids.length > 0) setAllEventIds(ids)
      })
      .catch(() => {
        // Sin red para el barrido: se usa la página actual como respaldo.
      })
  }, [])

  const handleSaveEvent = async (payload: EventPayload) => {
    setIsSaving(true)
    try {
      if (currentEvent) {
        await updateEvent(currentEvent.id, payload)
      } else {
        // id_evento VARCHAR(15) manual requerido (EV-XXX consecutivo del form).
        // Consecutivo global + reintentos ante 400 por duplicado (hasta 5).
        if (!payload.id_evento?.trim()) {
          showAlert("warning", "ID requerido", "El ID del evento (EV-XXX) es obligatorio.")
          return
        }
        const { usedId, retried } = await retryOnDuplicateId(payload.id_evento, (id) =>
          createEvent({ ...payload, id_evento: id })
        )
        if (retried) {
          showAlert("success", "Evento creado", `El ID estaba duplicado. Se registró con ${usedId}.`)
          bustQueryPrefix("events:list:")
          await loadEvents(page, perPage, visibility, debouncedSearch, activeTipo, activeEstado)
          loadStats()
          setView("table")
          setCurrentEvent(null)
          return
        }
      }
      bustQueryPrefix("events:list:")
      await loadEvents(page, perPage, visibility, debouncedSearch, activeTipo, activeEstado)
      loadStats()
      setView("table")
      showAlert(
        "success",
        currentEvent ? "Evento actualizado" : "Evento creado",
        currentEvent
          ? `El evento "${payload.nombre}" fue modificado exitosamente.`
          : `El evento "${payload.nombre}" fue registrado exitosamente.`
      )
      setCurrentEvent(null)
    } catch (error) {
      console.error(error)
      const msg = error instanceof Error ? error.message : "Ocurrió un error al guardar el evento."
      showAlert("error", "Error al guardar", msg)
    } finally {
      setIsSaving(false)
    }
  }

  const handleSavePostEvent = async (asistentes: string, impacto: string) => {
    try {
      // await savePostEventService(currentEvent?.id, asistentes, impacto)
      await loadEvents(page, perPage, visibility, debouncedSearch, activeTipo, activeEstado)
      setView("table")
      showAlert("success", "Registro post-evento", "Los resultados del evento han sido guardados exitosamente.")
      setCurrentEvent(null)
    } catch (error) {
      console.error(error)
      showAlert("error", "Error al guardar", "No se pudo guardar el registro post-evento.")
    }
  }

  // Renderizado del Formulario de Creación/Edición
  if (view === "form") {
    return (
      <div className="container mx-auto p-6">
        <EventForm
          editingEvent={currentEvent}
          nextIdNum={nextEventId.num}
          existingIds={allEventIds.length > 0 ? allEventIds : events.map((e) => e.id)}
          onSave={handleSaveEvent}
          isSaving={isSaving}
          onBack={() => {
            setView("table")
            setCurrentEvent(null)
          }}
        />
      </div>
    )
  }

  // Renderizado del Formulario Post-Evento
  if (view === "post-event") {
    return (
      <div className="container mx-auto p-6">
        <PostEventForm
          isOpen={true}
          onOpenChange={(open) => {
            if (!open) {
              setView("table")
              setCurrentEvent(null)
            }
          }}
          selectedEvent={currentEvent}
          onSave={handleSavePostEvent}
        />
      </div>
    )
  }

  // Renderizado de la Tabla Principal con el nuevo diseño
  return (
    <div className="container mx-auto p-6 space-y-6" ref={listRef}>
      <EventsTable
        events={events}
        isLoading={isLoading}
        fetchingEventId={fetchingEventId}
        serverSearch={searchQuery}
        onServerSearchChange={setSearchQuery}
        serverTipo={activeTipo}
        onServerTipoChange={handleTipoChange}
        serverEstado={activeEstado}
        onServerEstadoChange={handleEstadoChange}
        onCancel={handleCancelEvent}
        cancellingId={cancellingId}
        metaTotal={meta.total}
        stats={stats}
        toolbar={
          <TableToolbar
            perPage={perPage}
            onPerPage={handlePerPageChange}
            visibility={visibility}
            onVisibility={handleVisibilityChange}
            showVisibility
            disabled={isLoading}
            compactSecondary
          />
        }
        onAdd={() => {
          void handleAddEvent()
        }}
        onEdit={handleEditEvent}
        onDelete={handleDeleteEvent}
        onToggleVisibility={handleToggleVisibility}
        onPostEvent={(event) => {
          setCurrentEvent(event)
          setView("post-event")
        }}
      />
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        <Paginator meta={meta} onPage={handlePageChange} disabled={isLoading} />
      </div>
      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-center text-sm text-red-700">
          {error}
        </div>
      )}
    </div>
  )
}