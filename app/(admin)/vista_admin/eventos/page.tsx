"use client"

import { useState, useEffect } from "react"
import { EventsTable } from "./events-table"
import { EventForm } from "./event-form"
import { PostEventForm } from "./post-event-form"
import { type EventRecord, type EventPayload, getAdminEvents, toggleEventVisibility } from "@/lib/events"
import { useAlert } from "@/components/global-alert"

export default function AdminEventsPage() {
  const [view, setView] = useState<"table" | "form" | "post-event">("table")
  const [events, setEvents] = useState<EventRecord[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState("")

  const { showAlert } = useAlert()

  // Estados de edición
  const [currentEvent, setCurrentEvent] = useState<EventRecord | null>(null)

  const loadEvents = async () => {
    try {
      setIsLoading(true)
      setError("")
      const data = await getAdminEvents()
      setEvents(data)
    } catch (err) {
      const msg = err instanceof Error ? err.message : "No se pudieron cargar los eventos."
      setError(msg)
      showAlert("error", "Error al cargar eventos", msg)
    } finally {
      setIsLoading(false)
    }
  }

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
      loadEvents()
      const msg = err instanceof Error ? err.message : "No se pudo cambiar la visibilidad del evento."
      showAlert("error", "Error de visibilidad", msg)
    }
  }

  useEffect(() => {
    loadEvents()
  }, [])

  const handleDeleteEvent = async (event: EventRecord) => {
    try {
      // Optimistic UI update
      setEvents(prev => prev.filter(e => e.id !== event.id))
      // await deleteEventService(event.id)
      showAlert("success", "Evento eliminado", `El evento "${event.nombre}" fue eliminado exitosamente.`)
    } catch (error) {
      loadEvents() // Revert on failure
      showAlert("error", "Error al eliminar", "No se pudo eliminar el evento. Inténtalo de nuevo.")
    }
  }

  const handleSaveEvent = async (payload: EventPayload) => {
    setIsSaving(true)
    try {
      // await saveEventService(payload, currentEvent)
      await loadEvents()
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
      showAlert("error", "Error al guardar", "Ocurrió un error al guardar el evento.")
    } finally {
      setIsSaving(false)
    }
  }

  const handleSavePostEvent = async (asistentes: string, impacto: string) => {
    try {
      // await savePostEventService(currentEvent?.id, asistentes, impacto)
      await loadEvents()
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
    <div className="container mx-auto p-6 space-y-6">
      <EventsTable
        events={events}
        isLoading={isLoading}
        onAdd={() => {
          setCurrentEvent(null)
          setView("form")
        }}
        onEdit={(event) => {
          setCurrentEvent(event)
          setView("form")
        }}
        onDelete={handleDeleteEvent}
        onToggleVisibility={handleToggleVisibility}
        onPostEvent={(event) => {
          setCurrentEvent(event)
          setView("post-event")
        }}
      />
    </div>
  )
}