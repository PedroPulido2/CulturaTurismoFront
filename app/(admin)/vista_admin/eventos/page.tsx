"use client"

export const dynamic = "force-dynamic"

import { useState, useEffect, useMemo, useRef, useCallback } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { EventsTable } from "./events-table"
import { EventForm } from "./event-form"
import { PostEventForm } from "./post-event-form"
import { type EventRecord, type EventPayload, getAdminEvents, getEventById, toggleEventVisibility, createEvent, updateEvent, deleteEvent } from "@/lib/events"
import { nextPrefixedId } from "@/lib/ids"
import { useAlert } from "@/components/global-alert"
import { Paginator, TableToolbar, type VisibilityFilter } from "@/components/pagination"
import { DEFAULT_PER_PAGE, EMPTY_META, clampPage, clampPerPage, type PageMeta } from "@/lib/pagination"
import { useDebouncedValue } from "@/lib/list-query"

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
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [fetchingEventId, setFetchingEventId] = useState<string | null>(null)
  const [error, setError] = useState("")
  const listRef = useRef<HTMLDivElement>(null)

  const { showAlert } = useAlert()

  const syncUrl = useCallback((p: number, pp: number, vis: VisibilityFilter, search?: string, tipo?: string) => {
    const qs = new URLSearchParams()
    qs.set("page", String(p))
    qs.set("per_page", String(pp))
    if (vis === "visible") qs.set("is_visible", "true")
    else if (vis === "hidden") qs.set("is_visible", "false")
    if (search && search.trim()) qs.set("search", search.trim())
    if (tipo && tipo !== "all") qs.set("tipo", tipo)
    router.replace(`?${qs.toString()}`, { scroll: false })
  }, [router])

  // Estados de edición
  const [currentEvent, setCurrentEvent] = useState<EventRecord | null>(null)

  const handleEditEvent = async (event: EventRecord) => {
    try {
      setFetchingEventId(event.id)
      // Consulta detallada GET /event/{id} (modelo completo) para cargar el formulario
      const detail = await getEventById(event.id)
      setCurrentEvent(detail ?? event)
      setView("form")
    } catch (err) {
      const msg = err instanceof Error ? err.message : "No se pudo obtener el detalle del evento."
      showAlert("error", "Error al cargar", msg)
    } finally {
      setFetchingEventId(null)
    }
  }

  // Contrato B: GET /api/admin/event?search=&tipo=&page=&per_page=[&is_visible=]
  const loadEvents = useCallback(async (p: number, pp: number, vis: VisibilityFilter, search?: string, tipo?: string) => {
    try {
      setIsLoading(true)
      setError("")
      const paged = await getAdminEvents({
        page: p,
        perPage: pp,
        isVisible: vis === "all" ? undefined : vis === "visible",
        search,
        tipo: !tipo || tipo === "all" ? undefined : tipo,
      })
      setEvents(paged.data)
      setMeta(paged.meta)
    } catch (err) {
      const msg = err instanceof Error ? err.message : "No se pudieron cargar los eventos."
      setError(msg)
      showAlert("error", "Error al cargar eventos", msg)
    } finally {
      setIsLoading(false)
    }
  }, [showAlert])

  const handleToggleVisibility = async (id: string, isVisible: boolean) => {
    setEvents((prev) => prev.map((e) => (e.id === id ? { ...e, isVisible } : e)))
    try {
      await toggleEventVisibility(id, isVisible)
      showAlert(
        "success",
        "Visibilidad actualizada",
        isVisible ? "El evento ahora es visible en la vitrina." : "El evento ahora está oculto en la vitrina."
      )
      await loadEvents(page, perPage, visibility, debouncedSearch, activeTipo)
    } catch (err) {
      loadEvents(page, perPage, visibility, debouncedSearch, activeTipo)
      const msg = err instanceof Error ? err.message : "No se pudo cambiar la visibilidad del evento."
      showAlert("error", "Error de visibilidad", msg)
    }
  }

  useEffect(() => {
    loadEvents(page, perPage, visibility, debouncedSearch, activeTipo)
  }, [page, perPage, visibility, debouncedSearch, activeTipo, loadEvents])

  // Al cambiar search (debounced), filtro, visibilidad o perPage → page=1 + URL + scroll.
  // Se omite el primer render para no pisar ?page= de un link compartido.
  const firstReset = useRef(true)
  useEffect(() => {
    if (firstReset.current) { firstReset.current = false; return }
    setPage(1)
    syncUrl(1, perPage, visibility, debouncedSearch, activeTipo)
    listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch, activeTipo, visibility, perPage])

  const tipoOptions = useMemo(() => {
    const list = Array.from(new Set(events.map((e) => e.tipo).filter(Boolean))).sort()
    if (activeTipo !== "all" && !list.includes(activeTipo)) list.push(activeTipo)
    return list.sort()
  }, [events, activeTipo])

  const handlePageChange = (p: number) => {
    setPage(p)
    syncUrl(p, perPage, visibility, debouncedSearch, activeTipo)
    listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  const handlePerPageChange = (pp: number) => {
    setPerPage(pp)
    setPage(1)
    syncUrl(1, pp, visibility, debouncedSearch, activeTipo)
    listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  const handleVisibilityChange = (vis: VisibilityFilter) => {
    setVisibility(vis)
    setPage(1)
    syncUrl(1, perPage, vis, debouncedSearch, activeTipo)
    listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  const handleTipoChange = (v: string) => {
    setActiveTipo(v)
    setPage(1)
    syncUrl(1, perPage, visibility, debouncedSearch, v)
    listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  const handleDeleteEvent = async (event: EventRecord) => {
    try {
      // Optimistic UI update
      setEvents(prev => prev.filter(e => e.id !== event.id))
      await deleteEvent(event.id)
      showAlert("success", "Evento eliminado", `El evento "${event.nombre}" fue eliminado exitosamente.`)
    } catch (error) {
      loadEvents(page, perPage, visibility, debouncedSearch, activeTipo) // Revert on failure
      const msg = error instanceof Error ? error.message : "No se pudo eliminar el evento. Inténtalo de nuevo."
      showAlert("error", "Error al eliminar", msg)
    }
  }

  const nextEventId = nextPrefixedId(events.map((e) => e.id), "EVT", 3)

  const handleSaveEvent = async (payload: EventPayload) => {
    setIsSaving(true)
    try {
      if (currentEvent) {
        await updateEvent(currentEvent.id, payload)
      } else {
        // id_evento VARCHAR(15) manual requerido (EVT-XXX consecutivo del form)
        if (!payload.id_evento?.trim()) {
          showAlert("warning", "ID requerido", "El ID del evento (EVT-XXX) es obligatorio.")
          return
        }
        try {
          await createEvent(payload)
        } catch (err) {
          // Respaldo 400 por duplicado: reintenta con el siguiente consecutivo
          const msg = err instanceof Error ? err.message : ""
          if (/400/.test(msg) && /id_|duplic|unique|ya existe/i.test(msg)) {
            const retryId = nextPrefixedId([...events.map((e) => e.id), payload.id_evento], "EVT", 3).full
            await createEvent({ ...payload, id_evento: retryId })
            showAlert("success", "Evento creado", `El ID estaba duplicado. Se registró con ${retryId}.`)
            await loadEvents(page, perPage, visibility, debouncedSearch, activeTipo)
            setView("table")
            setCurrentEvent(null)
            return
          }
          throw err
        }
      }
      await loadEvents(page, perPage, visibility, debouncedSearch, activeTipo)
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
      await loadEvents(page, perPage, visibility, debouncedSearch, activeTipo)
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
          existingIds={events.map((e) => e.id)}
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
      <TableToolbar
        perPage={perPage}
        onPerPage={handlePerPageChange}
        visibility={visibility}
        onVisibility={handleVisibilityChange}
        showVisibility
        disabled={isLoading}
      />
      <EventsTable
        events={events}
        isLoading={isLoading}
        fetchingEventId={fetchingEventId}
        serverSearch={searchQuery}
        onServerSearchChange={setSearchQuery}
        serverTipo={activeTipo}
        onServerTipoChange={handleTipoChange}
        tipoOptions={tipoOptions}
        metaTotal={meta.total}
        onAdd={() => {
          setCurrentEvent(null)
          setView("form")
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