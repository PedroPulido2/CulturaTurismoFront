"use client"

import { useState } from "react"
import { Search, Plus, Pencil, Trash2, CalendarCheck, ImageIcon, MapPin, CalendarDays, Loader2, Ban, RotateCcw, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { useConfirmation } from "@/components/confirmacion-alert"
import { EVENT_ESTADOS, EVENT_TIPOS, type EventRecord } from "@/lib/events"

// Función auxiliar para optimizar imágenes de Google Drive
const getDriveImage = (url: string) => {
  if (!url) return "";
  const match = url.match(/[-\w]{25,}/);
  if (!match) return url;
  return `https://drive.google.com/thumbnail?id=${match[0]}&sz=w400`;
};


interface EventsTableProps {
  events: EventRecord[]
  isLoading: boolean
  fetchingEventId?: string | null
  onEdit: (event: EventRecord) => void
  onDelete: (event: EventRecord) => void
  onToggleVisibility: (id: string, isVisible: boolean) => void
  onCancel: (event: EventRecord, cancelado: boolean, motivo?: string) => Promise<void>
  cancellingId?: string | null
  onPostEvent: (event: EventRecord) => void
  onAdd: () => void
  // Contrato B: search + tipo + estado exactos controlados por el padre (server-side).
  serverSearch?: string
  onServerSearchChange?: (v: string) => void
  serverTipo?: string
  onServerTipoChange?: (v: string) => void
  serverEstado?: string
  onServerEstadoChange?: (v: string) => void
  metaTotal?: number
  // Toolbar (Mostrar por página + Estado) y estadísticas globales: se renderizan
  // DENTRO del contenedor para mantener la estética del módulo.
  toolbar?: React.ReactNode
  stats?: {
    total: number
    programados: number
    enCurso: number
    finalizados: number
    cancelados: number
  } | null
}

function getStatusBadge(estado: string) {
  const normalizedStatus = estado?.toLowerCase() || ""

  switch (normalizedStatus) {
    case "programado":
      return <Badge variant="outline" className="bg-gradient-to-r from-sky-100 to-blue-200 text-blue-900 border border-blue-300 shadow-sm">Programado</Badge>
    case "en curso":
      return <Badge variant="outline" className="bg-gradient-to-r from-cyan-100 to-teal-200 text-teal-900 border border-cyan-300 shadow-sm">En curso</Badge>
    case "finalizado":
      return <Badge variant="secondary" className="bg-gradient-to-r from-orange-100 to-red-200 text-red-900 border border-red-300 shadow-sm">Finalizado</Badge>
    case "cancelado":
      return <Badge variant="destructive" className="bg-red-600 text-white border border-red-700 shadow-sm">Cancelado</Badge>
    case "sin fecha":
      return <Badge variant="outline" className="bg-gray-200 text-gray-600 border border-gray-300 shadow-sm">Fecha por confirmar</Badge>
    default:
      return <Badge variant="outline">{estado}</Badge>
  }
}

function formatDate(dateString: string) {
  if (!dateString) return "Sin fecha"
  const date = new Date(`${dateString}T00:00:00`)
  if (Number.isNaN(date.getTime())) return dateString

  return new Intl.DateTimeFormat("es-CO", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date)
}

export function EventsTable({ events, isLoading, fetchingEventId, onEdit, onDelete, onToggleVisibility, onCancel, cancellingId, onPostEvent, onAdd, serverSearch, onServerSearchChange, serverTipo, onServerTipoChange, serverEstado, onServerEstadoChange, metaTotal, toolbar, stats }: EventsTableProps) {
  const [localSearch, setLocalSearch] = useState("")
  const { confirm } = useConfirmation()

  // Contrato B: search + tipo + estado van al servidor (filtra antes del paginate()).
  const searchQuery = serverSearch ?? localSearch
  const setSearchQuery = onServerSearchChange ?? setLocalSearch
  const tipoFilter = serverTipo ?? "all"
  const estadoFilter = serverEstado ?? "all"

  // Métricas globales: se prefiere el conteo del servidor (backend con
  // paginación); si el servidor no devuelve meta (total 0), los datos en
  // estado ya están completos y se calculan localmente.
  const serverOk = !!stats && stats.total > 0
  const s = serverOk ? (stats as NonNullable<typeof stats>) : null
  const countTotal = s ? s.total : events.length
  const countProgramados = s ? s.programados : events.filter((e) => e.estado === "Programado").length
  const countEnCurso = s ? s.enCurso : events.filter((e) => e.estado === "En curso").length
  const countFinalizados = s ? s.finalizados : events.filter((e) => e.estado === "Finalizado").length
  const countCancelados = s ? s.cancelados : events.filter((e) => e.estado === "Cancelado").length

  const filteredEvents = events

  // Modal cancelar / reactivar
  const [cancelTarget, setCancelTarget] = useState<EventRecord | null>(null)
  const [motivo, setMotivo] = useState("")
  const [savingCancel, setSavingCancel] = useState(false)

  const openCancelModal = (event: EventRecord) => {
    setCancelTarget(event)
    setMotivo(event.estado === "Cancelado" ? "" : (event.motivoCancelacion || ""))
  }

  const submitCancelModal = async () => {
    if (!cancelTarget) return
    const toCancel = cancelTarget.estado !== "Cancelado"
    if (toCancel && !motivo.trim()) return
    setSavingCancel(true)
    try {
      await onCancel(cancelTarget, toCancel, toCancel ? motivo.trim() : undefined)
      setCancelTarget(null)
      setMotivo("")
    } finally {
      setSavingCancel(false)
    }
  }

  const handleDeleteClick = async (event: EventRecord) => {
    const isConfirmed = await confirm({
      title: "Eliminar evento",
      message: `¿Estás seguro de que deseas eliminar el evento "${event.nombre}"? Esta acción no se puede deshacer.`,
      confirmText: "Eliminar",
      cancelText: "Cancelar",
      variant: "danger",
    })

    if (isConfirmed) {
      onDelete(event)
    }
  }

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
      {/* Encabezado Institucional */}
      <div className="bg-gradient-to-r from-[#6b1d1d] to-[#8b2d2d] px-6 py-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-white">Gestión de Eventos</h2>
            <p className="text-white/70 text-sm">
              Administra la agenda cultural, institucional y turística
            </p>
          </div>
          <Button
            onClick={onAdd}
            className="bg-[#d4a84b] hover:bg-[#c49a3d] text-white font-semibold shadow-lg"
          >
            <Plus className="mr-2 h-4 w-4" />
            Nuevo Evento
          </Button>
        </div>
      </div>

      {toolbar}

      {/* Tarjetas de Métricas (globales: todos los registros) */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-5 mr-5 ml-5 mt-5">
        <div className="bg-white rounded-xl p-4 border border-gray-200 shadow-sm transition-all hover:shadow-md">
          <p className="text-sm font-medium text-gray-500 mb-1">Total Eventos</p>
          <p className="text-2xl font-bold text-gray-900">{isLoading ? "..." : countTotal}</p>
        </div>
        <div className="bg-white rounded-xl p-4 border border-gray-200 shadow-sm transition-all hover:shadow-md">
          <p className="text-sm font-medium text-gray-500 mb-1">Programados</p>
          <p className="text-2xl font-bold text-blue-600">{isLoading ? "..." : countProgramados}</p>
        </div>
        <div className="bg-white rounded-xl p-4 border border-gray-200 shadow-sm transition-all hover:shadow-md">
          <p className="text-sm font-medium text-gray-500 mb-1">En Curso</p>
          <p className="text-2xl font-bold text-emerald-600">{isLoading ? "..." : countEnCurso}</p>
        </div>
        <div className="bg-white rounded-xl p-4 border border-gray-200 shadow-sm transition-all hover:shadow-md">
          <p className="text-sm font-medium text-gray-500 mb-1">Finalizados</p>
          <p className="text-2xl font-bold text-gray-500">{isLoading ? "..." : countFinalizados}</p>
        </div>
        <div className="bg-white rounded-xl p-4 border border-gray-200 shadow-sm transition-all hover:shadow-md">
          <p className="text-sm font-medium text-gray-500 mb-1">Cancelados</p>
          <p className="text-2xl font-bold text-red-600">{isLoading ? "..." : countCancelados}</p>
        </div>
      </div>

      {/* Barra de Búsqueda y Filtros (?search= + ?tipo= + ?estado= van al servidor) */}
      <div className="p-4 border-b border-gray-200 bg-gray-50">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              placeholder="Buscar por nombre, descripción u organizador..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 bg-white"
            />
          </div>
          {onServerTipoChange && (
            <Select value={tipoFilter} onValueChange={onServerTipoChange}>
              <SelectTrigger className="w-full sm:w-[220px] bg-white">
                <SelectValue placeholder="Tipo (servidor)" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos los tipos</SelectItem>
                {EVENT_TIPOS.map((t) => (
                  <SelectItem key={t} value={t}>{t}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          {onServerEstadoChange && (
            <Select value={estadoFilter} onValueChange={onServerEstadoChange}>
              <SelectTrigger className="w-full sm:w-[220px] bg-white">
                <SelectValue placeholder="Estado (servidor)" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos los estados</SelectItem>
                {EVENT_ESTADOS.map((e) => (
                  <SelectItem key={e.value} value={e.value}>{e.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      </div>

      {/* Tabla Principal */}
      <div className="overflow-x-auto">
        <Table className="table-fixed w-full">
          <TableHeader>
            <TableRow className="bg-gray-50 hover:bg-gray-50">
              <TableHead className="w-[70px]">Imagen</TableHead>
              <TableHead className="w-[200px]">Nombre</TableHead>
              <TableHead className="hidden md:table-cell w-[140px]">Dirección</TableHead>
              <TableHead className="hidden lg:table-cell w-[180px]">Fechas</TableHead>
              <TableHead className="w-[120px]">Estado</TableHead>
              <TableHead className="w-[110px] text-center">Visible</TableHead>
              <TableHead className="text-right w-[140px] pr-12">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 6 }).map((_, index) => (
                <TableRow key={index}>
                  <TableCell><Skeleton className="h-12 w-12 rounded-lg" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-full max-w-[200px]" /></TableCell>
                  <TableCell className="hidden md:table-cell"><Skeleton className="h-4 w-30 rounded-full" /></TableCell>
                  <TableCell className="hidden lg:table-cell"><Skeleton className="h-4 w-32" /></TableCell>
                  <TableCell><Skeleton className="h-6 w-20 rounded-full" /></TableCell>
                  <TableCell><div className="flex flex-col items-center gap-2"><Skeleton className="h-6 w-11 rounded-full" /></div></TableCell>
                  <TableCell><Skeleton className="h-8 w-16 rounded-md ml-14" /></TableCell>
                </TableRow>
              ))
            ) : filteredEvents.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="h-32 text-center">
                  <div className="flex flex-col items-center justify-center text-gray-500">
                    <CalendarDays className="h-10 w-10 mb-2 text-gray-300" />
                    <p className="font-medium">No se encontraron eventos</p>
                    <p className="text-sm">Intenta con otros términos de búsqueda o filtros</p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              filteredEvents.map((event) => {
                const isFinalizado = event.estado?.toLowerCase() === "finalizado";
                // Igual que Atractivos: url_foto con prioridad, "" si no hay foto -> placeholder
                const mainImage =
                  event.urlFotoOriginal ||
                  event.imageUrl ||
                  (event.fotos?.length > 0 ? event.fotos[0].url : "");

                return (
                  <TableRow key={event.id} className="group hover:bg-gray-50 transition-colors">
                    <TableCell>
                      <div className="relative w-12 h-12 rounded-lg overflow-hidden bg-gray-100 flex-shrink-0 border border-gray-200 flex items-center justify-center">
                        {mainImage ? (
                          <img
                            src={getDriveImage(mainImage)}
                            alt={event.nombre}
                            loading="lazy"
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              // Fallback en caso de que tarde en responder (igual que Atractivos)
                              (e.target as HTMLImageElement).src = "https://images.unsplash.com/photo-1590001155093-a3c66ab0c3ff?q=80&w=800";
                            }}
                          />
                        ) : (
                          <ImageIcon className="h-5 w-5 text-gray-400" />
                        )}
                      </div>
                    </TableCell>

                    <TableCell>
                      <div className="flex flex-col">
                        <span className="font-medium text-gray-900 max-w-[200px] md:max-w-[240px] truncate" title={event.nombre}>
                          {event.nombre}
                        </span>
                        <span className="text-sm text-gray-600 md:hidden">{event.tipo}</span>
                        {event.estado === "Cancelado" && event.motivoCancelacion && (
                          <span className="max-w-[200px] md:max-w-[240px] truncate text-xs text-red-600" title={event.motivoCancelacion}>
                            Motivo: {event.motivoCancelacion}
                          </span>
                        )}
                      </div>
                    </TableCell>

                    <TableCell className="hidden md:table-cell">
                      <div className="flex items-center gap-1 text-gray-500 mt-0.5">
                        <MapPin className="h-3 w-3 text-[#d4a84b]" />
                        <span className="text-xs truncate max-w-[180px] ">{event.direccion}</span>
                      </div>
                    </TableCell>

                    <TableCell className="hidden lg:table-cell">
                      <div className="flex flex-col text-sm text-gray-600">
                        <span><strong className="font-medium">Inicio:</strong> {formatDate(event.fechaInicio)}</span>
                        <span><strong className="font-medium">Fin:</strong> {formatDate(event.fechaFin)}</span>
                      </div>
                    </TableCell>

                    <TableCell>
                      {getStatusBadge(event.estado)}
                    </TableCell>

                    <TableCell>
                      <div className="flex flex-col items-center justify-center gap-1">
                        <Switch
                          checked={!!event.isVisible}
                          onCheckedChange={(checked) => onToggleVisibility(event.id, checked)}
                          aria-label={`${event.isVisible ? "Ocultar" : "Mostrar"} ${event.nombre}`}
                        />
                        <span className={`text-[10px] font-medium uppercase tracking-wider ${event.isVisible ? "text-emerald-600" : "text-gray-400"}`}>
                          {event.isVisible ? "Visible" : "Oculto"}
                        </span>
                      </div>
                    </TableCell>

                    <TableCell>
                      <div className="flex items-center justify-end gap-1 pr-4">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => onEdit(event)}
                          disabled={fetchingEventId === event.id}
                          className="size-8 text-gray-600 hover:text-[#6b1d1d] hover:bg-[#6b1d1d]/10 disabled:opacity-60"
                          title={`Editar ${event.nombre}`}
                        >
                          {fetchingEventId === event.id ? <Loader2 className="size-4 animate-spin" /> : <Pencil className="size-4" />}
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openCancelModal(event)}
                          disabled={cancellingId === event.id}
                          className="size-8 text-gray-600 hover:text-red-700 hover:bg-red-50 cursor-pointer disabled:opacity-60"
                          title={event.estado === "Cancelado" ? `Reactivar ${event.nombre}` : `Cancelar ${event.nombre}`}
                        >
                          {cancellingId === event.id
                            ? <Loader2 className="size-4 animate-spin" />
                            : event.estado === "Cancelado"
                              ? <RotateCcw className="size-4" />
                              : <Ban className="size-4" />}
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDeleteClick(event)}
                          className="size-8 text-gray-600 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                          title={`Eliminar ${event.nombre}`}
                        >
                          <Trash2 className="size-4" />
                        </Button>
                        {isFinalizado && (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => onPostEvent(event)}
                            className="size-8 text-gray-700 hover:bg-blue-100 hover:text-blue-700 cursor-pointer"
                            title={`Registro post-evento`}
                          >
                            <CalendarCheck className="size-4" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Contador Inferior */}
      {!isLoading && (
        <div className="px-6 py-3 border-t border-gray-200 bg-gray-50">
          <p className="text-sm text-gray-600">
            Mostrando <span className="font-medium">{filteredEvents.length}</span> de <span className="font-medium">{countTotal}</span> eventos (filtro del servidor)
          </p>
        </div>
      )}

      {/* Modal Cancelar / Reactivar (PATCH /event/:id/cancel) */}
      {cancelTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between">
              <h3 className="text-lg font-bold text-gray-900">
                {cancelTarget.estado === "Cancelado" ? "Reactivar evento" : "Cancelar evento"}
              </h3>
              <button type="button" onClick={() => { setCancelTarget(null); setMotivo("") }} className="rounded-full p-1 text-gray-400 hover:bg-gray-100" aria-label="Cerrar">
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-1 text-sm text-gray-600">
              <span className="font-medium">{cancelTarget.nombre}</span>
              {cancelTarget.estado === "Cancelado"
                ? ". Se reactivará y volverá al estado automático por fechas."
                : ". El evento seguirá visible con su marca de cancelado."}
            </p>
            {cancelTarget.estado !== "Cancelado" && (
              <div className="mt-4">
                <label htmlFor="motivo-cancelacion" className="mb-1 block text-sm font-medium text-gray-700">
                  Motivo de cancelación <span className="text-red-500">*</span>
                </label>
                <Textarea
                  id="motivo-cancelacion"
                  rows={3}
                  maxLength={300}
                  value={motivo}
                  onChange={(e) => setMotivo(e.target.value)}
                  placeholder="Ej: Tormenta eléctrica"
                  className="resize-none"
                />
                <p className="mt-1 text-xs text-gray-400">{motivo.length}/300</p>
              </div>
            )}
            <div className="mt-5 flex items-center justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => { setCancelTarget(null); setMotivo("") }} disabled={savingCancel}>
                Volver
              </Button>
              <Button
                type="button"
                disabled={savingCancel || (cancelTarget.estado !== "Cancelado" && !motivo.trim())}
                onClick={submitCancelModal}
                className={cancelTarget.estado === "Cancelado" ? "bg-emerald-600 hover:bg-emerald-700 text-white" : "bg-red-600 hover:bg-red-700 text-white"}
              >
                {savingCancel ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                {cancelTarget.estado === "Cancelado" ? "Reactivar" : "Cancelar evento"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}