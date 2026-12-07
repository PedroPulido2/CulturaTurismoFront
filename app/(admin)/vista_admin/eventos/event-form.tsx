"use client"

import { useEffect, useState, useCallback } from "react"
import dynamic from "next/dynamic"
import { CheckCircle2, Loader2, X, ArrowLeft, Save, Upload, CalendarDays, MapPin, User, Phone, Users, Landmark, FileText, ClipboardList, Images, Star, Download } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { motion } from "framer-motion"
import { useAlert } from "@/components/global-alert"
import { useConfirmation } from "@/components/confirmacion-alert"
import { gdriveUrl, normalizeStatus, normalizeTipo, EVENT_TIPOS, type EventPayload, type EventRecord } from "@/lib/events"
import { downloadSavedImage } from "@/lib/download-image"
import { extraerCamposError, traducirMensajeLaravel, traducirMensajeServidor, etiquetaCampoBackend } from "@/lib/form-errors"
import type { Coordinates } from "@/app/(admin)/vista_admin/components/interactive-map-picker"
import { extractCoords } from "@/lib/coordenadas"

// El mapa (Leaflet) es pesado: se carga solo en el cliente y bajo demanda para
// no frenar la apertura del formulario.
const InteractiveMapPicker = dynamic(
  () => import("@/app/(admin)/vista_admin/components/interactive-map-picker").then((m) => m.InteractiveMapPicker),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-64 items-center justify-center rounded-2xl border border-gray-200 bg-gray-50">
        <Loader2 className="h-6 w-6 animate-spin text-[#6b1d1d]" />
        <span className="ml-2 text-sm text-gray-500">Cargando mapa...</span>
      </div>
    ),
  }
)

export type EventFormState = Omit<EventPayload, "fotos" | "fotosAEliminar" | "idFotoPortada"> & {
  fotos: File[]
  fotosAEliminar: string[]
  idFotoPortada: string | number | null
}

interface ImageFile {
  id: string
  file: File
  preview: string
}

const IMAGE_ACCEPT = ["image/jpeg", "image/png", "image/jpg", "image/webp"]
const IMAGE_MAX_BYTES = 5 * 1024 * 1024

function filterValidImages(files: File[]): { valid: File[]; rejected: number } {
  const valid = files.filter((f) => IMAGE_ACCEPT.includes(f.type) && f.size <= IMAGE_MAX_BYTES)
  return { valid, rejected: files.length - valid.length }
}

const emptyForm: EventFormState = {
  nombre: "", descripcion: "", tipo: "", organizador: "", contacto: "",
  fechaInicio: "", fechaFin: "", asistentesEstimados: "", impactoEconomico: "",
  observaciones: "", direccion: "", latitud: "",
  longitud: "", googlePlaceId: "",
  fotos: [], fotosAEliminar: [], idFotoPortada: null,
}

function normalizeTipoToList(tipo: unknown): string {
  return normalizeTipo(tipo)
}

function resolverTipoEvento(event: Record<string, unknown>): unknown {
  // El registro ya normalizado trae `tipo`; se aceptan claves crudas por si el
  // detalle llega sin mapear (tipo_evento, categoria...), para no perder el valor.
  return event.tipo ?? event.tipo_evento ?? event.type ?? event.categoria ?? event.category ?? event.nombre_tipo ?? ""
}

function toFormState(event: EventRecord): EventFormState {
  const { imageUrl: _imageUrl, urlFotoOriginal: _urlFotoOriginal, estado: _estado, isVisible: _isVisible, cancelado: _cancelado, motivoCancelacion: _motivo, ...rest } = event as EventRecord & Record<string, unknown>
  void _imageUrl; void _urlFotoOriginal; void _estado; void _isVisible; void _cancelado; void _motivo
  const base = rest as unknown as EventFormState
  return {
    ...base,
    tipo: normalizeTipoToList(resolverTipoEvento(base as unknown as Record<string, unknown>)),
    fotos: [],
    fotosAEliminar: [],
    idFotoPortada: null,
  }
}

interface EventFormProps {
  editingEvent: EventRecord | null
  nextIdNum?: string
  existingIds?: string[]
  onSave: (payload: EventPayload) => Promise<void>
  isSaving: boolean
  onBack: () => void
}

export function EventForm({ editingEvent, nextIdNum, existingIds, onSave, isSaving, onBack }: EventFormProps) {
  // El formulario siempre se monta con el evento ya cargado (edición) o null
  // (nuevo): inicializar el estado directamente evita depender del efecto para
  // la primera pintura y garantiza que el tipo/fecha/dirección se vean de inicio.
  const [form, setForm] = useState<EventFormState>(() => editingEvent ? toFormState(editingEvent) : emptyForm)
  const [dragActive, setDragActive] = useState(false)
  const [idNum, setIdNum] = useState(nextIdNum || "")
  const isEditing = !!editingEvent

  // Estado para coordenadas del mapa (obligatorio: sin pin no se guarda)
  const [coords, setCoords] = useState<Coordinates | null>(null)
  const [mapError, setMapError] = useState(false)

  // Alertas y Confirmaciones
  const { showAlert } = useAlert()
  const { confirm } = useConfirmation()

  // Galería unificada (mismo diseño de Atractivos): una sola subida + portada seleccionable
  const [newImages, setNewImages] = useState<ImageFile[]>([])
  const [existingImages, setExistingImages] = useState<any[]>([])
  const [portadaId, setPortadaId] = useState<string | null>(null)
  const isPortada = (idFoto: unknown) => portadaId !== null && String(portadaId) === String(idFoto)
  const togglePortada = (idFoto: unknown) => setPortadaId((prev) => (prev !== null && String(prev) === String(idFoto) ? null : String(idFoto)))

  // Estado automático por fechas (America/Bogota); la cancelación la marca el server.
  const derivedEstado = normalizeStatus("", form.fechaInicio, form.fechaFin, editingEvent?.cancelado)
  const tipoFueraDeLista = String(form.tipo ?? "").trim() !== "" && !(EVENT_TIPOS as readonly string[]).includes(form.tipo)

  useEffect(() => {
    if (!editingEvent && nextIdNum) setIdNum(nextIdNum)
  }, [nextIdNum, editingEvent])

  useEffect(() => {
    if (editingEvent) {
      setForm(toFormState(editingEvent))
      const fotos = editingEvent.fotos || []
      setExistingImages(fotos)
      const portada = fotos.find((f: any) => f.is_portada)
      setPortadaId(portada ? String(portada.id) : null)
      // Cargar coordenadas existentes (top-level o direccion.{latitud,longitud})
      setCoords(extractCoords(editingEvent) as Coordinates | null)
    } else {
      setForm(emptyForm)
      setExistingImages([])
      setPortadaId(null)
      setCoords(null)
    }
    setNewImages([])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingEvent])

  const updateField = (key: keyof EventFormState, value: any) => {
    setForm((current) => ({ ...current, [key]: value }))
  }

  // --- LÓGICA DE GALERÍA UNIFICADA (Mismo diseño que Atractivos) ---
  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === "dragenter" || e.type === "dragover") setDragActive(true)
    else if (e.type === "dragleave") setDragActive(false)
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)

    const allFiles = Array.from(e.dataTransfer.files)
    const { valid, rejected } = filterValidImages(allFiles)

    if (rejected > 0) {
      showAlert("warning", "Archivos omitidos", "Solo jpeg/png/jpg/webp de máx 5 MB. Se ignoraron los no válidos.")
    }

    if (valid.length > 0) {
      addGalleryImages(valid)
    }
  }, [showAlert])

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const { valid, rejected } = filterValidImages(Array.from(e.target.files))
      if (rejected > 0) {
        showAlert("warning", "Archivos omitidos", "Solo jpeg/png/jpg/webp de máx 5 MB. Se ignoraron los no válidos.")
      }
      if (valid.length > 0) addGalleryImages(valid)
      e.target.value = ""
    }
  }

  const addGalleryImages = (files: File[]) => {
    const newFiles = files.map((file) => ({
      id: Math.random().toString(36).substring(7),
      file,
      preview: URL.createObjectURL(file),
    }))
    setNewImages((prev) => [...prev, ...newFiles])
  }

  const removeNewImage = (id: string) => {
    setNewImages((prev) => {
      const imageToRemove = prev.find((img) => img.id === id)
      if (imageToRemove) URL.revokeObjectURL(imageToRemove.preview)
      return prev.filter((img) => img.id !== id)
    })
  }

  const removeExistingImage = async (idFoto: string) => {
    const ok = await confirm({
      title: "Eliminar fotografía",
      message: "Esta imagen se eliminará permanentemente al guardar los cambios.",
      confirmText: "Eliminar",
      cancelText: "Cancelar",
      variant: "danger",
    })

    if (!ok) return

    setExistingImages((prev) => prev.filter((img) => String(img.id) !== String(idFoto)))
    // Sintética -1 (url_foto top-level): solo se quita de la vista, no viaja al backend.
    if (String(idFoto) !== "-1") {
      updateField("fotosAEliminar", [...form.fotosAEliminar, idFoto])
    }
    if (portadaId !== null && String(portadaId) === String(idFoto)) setPortadaId(null)
    showAlert("info", "Fotografía seleccionada", "La imagen se marcará para eliminar al guardar el evento.")
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    // Validación de campos obligatorios (doc API Evento §4-5)
    if (!form.nombre.trim() || !form.tipo.trim() || !form.fechaInicio || !form.fechaFin || !form.direccion.trim()) {
      showAlert("warning", "Campos obligatorios", "Por favor completa todos los campos requeridos marcados con asterisco (*).")
      return
    }
    if (form.nombre.trim().length > 80) {
      showAlert("warning", "Nombre muy largo", "El nombre admite máx 80 caracteres.")
      return
    }
    if (!(EVENT_TIPOS as readonly string[]).includes(form.tipo)) {
      showAlert("warning", "Tipo inválido", "Elige uno de los 5 tipos del listado.")
      return
    }
    if (form.organizador && form.organizador.trim().length > 45) {
      showAlert("warning", "Organizador muy largo", "El organizador admite máx 45 caracteres.")
      return
    }
    if (form.contacto && !/^\d+$/.test(form.contacto.trim())) {
      showAlert("warning", "Contacto inválido", "El contacto debe ser numérico (integer).")
      return
    }
    if (form.asistentesEstimados && !/^\d+$/.test(String(form.asistentesEstimados).trim())) {
      showAlert("warning", "Asistentes inválido", "Asistentes estimados debe ser integer.")
      return
    }
    if (form.impactoEconomico && Number.isNaN(Number(form.impactoEconomico))) {
      showAlert("warning", "Impacto inválido", "El impacto económico debe ser numérico.")
      return
    }
    if (form.fechaFin < form.fechaInicio) {
      showAlert("warning", "Fechas inválidas", "La fecha fin no puede ser anterior a la fecha inicio.")
      return
    }
    if (!coords) {
      setMapError(true)
      showAlert("warning", "Ubicación obligatoria", "Selecciona la ubicación del evento en el mapa.")
      requestAnimationFrame(() => {
        document.getElementById("mapa-ubicacion-evento")?.scrollIntoView({ behavior: "smooth", block: "center" })
      })
      return
    }

    // Confirmación al editar
    if (editingEvent) {
      const isConfirmed = await confirm({
        title: "Actualizar evento",
        message: "Se guardarán todos los cambios realizados en la información del evento.",
        confirmText: "Actualizar",
        cancelText: "Cancelar",
        variant: "warning",
      })
      if (!isConfirmed) return
    }

    // Extraemos los archivos físicos de la galería
    const imageFiles = newImages.map((img) => img.file)

    const payload: EventPayload = {
      ...form,
      // ID visible: EV-XXX consecutivo (auto + editable) solo al crear (inmutable después)
      ...(editingEvent ? {} : { id_evento: `EV-${idNum.trim().padStart(3, "0")}` }),
      fotos: imageFiles,
      fotosAEliminar: form.fotosAEliminar,
      idFotoPortada: portadaId,
      latitud: coords?.lat !== null && coords?.lat !== undefined ? String(coords.lat) : "",
      longitud: coords?.lng !== null && coords?.lng !== undefined ? String(coords.lng) : "",
    }
    try {
      await onSave(payload)
    } catch (err) {
      // Errores 400 de Laravel: resumen en español con el campo exacto
      // (p. ej. "Foto 2: solo se aceptan..."). Réplica de Atracciones.
      const fields = extraerCamposError(err)
      if (fields) {
        const detalles = Object.entries(fields).map(([k, lista]) => {
          return `${etiquetaCampoBackend(k)}: ${traducirMensajeLaravel(lista[0] ?? "")}`
        })
        const resumen = detalles.slice(0, 4).join(" • ")
        showAlert(
          "error",
          "Revisa los campos marcados",
          detalles.length > 4 ? `${resumen} • (+${detalles.length - 4} más)` : resumen,
        )
        return
      }
      showAlert("error", "Error al guardar", traducirMensajeServidor(err instanceof Error ? err.message : "Ocurrió un error al guardar el evento."))
    }
  }

  const container = {
    hidden: { opacity: 0 },
    show: { opacity: 1, transition: { staggerChildren: 0.08 } }
  }

  const item = {
    hidden: { opacity: 0, y: 15 },
    show: { opacity: 1, y: 0 }
  }

  return (
    <div className="bg-slate-50 rounded-2xl border shadow-lg overflow-hidden">
      {/* HEADER */}
      <div className="relative bg-gradient-to-br from-[#651b1b] via-[#842828] to-[#b83d3d] p-6 overflow-hidden">
        <div className="absolute -top-10 -right-10 w-40 h-40 bg-white/10 blur-3xl rounded-full" />
        <div className="absolute -bottom-10 -left-10 w-40 h-40 bg-white/10 blur-3xl rounded-full" />
        <div className="flex flex-col gap-3 sm:flex-row sm:justify-between sm:items-center relative z-10">
          <div className="min-w-0">
            <h2 className="text-2xl sm:text-3xl font-bold text-white flex items-center gap-2 break-words">
              <CalendarDays className="h-7 w-7" />
              {editingEvent ? "Editar Evento" : "Nuevo Evento"}
            </h2>
            <p className="text-white/80">
              {editingEvent
                ? "Modifica la información y multimedia del evento"
                : "Registra un nuevo evento en la agenda municipal"}
            </p>
          </div>
          <Button type="button" onClick={onBack} className="bg-white/10 hover:bg-white/20 text-white rounded-xl shrink-0 self-start sm:self-center">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Volver
          </Button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="p-6 space-y-8">


        {/* 1. INFORMACIÓN PRINCIPAL */}
        <motion.section
          variants={container}
          initial="hidden"
          animate="show"
          className="bg-white p-6 rounded-2xl border shadow-sm"
        >
          <div className="flex items-center gap-3 mb-4">
            <span className="w-8 h-8 rounded-full bg-[#d4a84b]/20 text-[#d4a84b] flex items-center justify-center text-sm font-bold">1</span>
            <h3 className="text-lg font-semibold">Información Principal</h3>
          </div>
          <p className="text-sm text-gray-500 mb-6">
            Completa la información básica del evento
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <motion.div variants={item} className="space-y-2 md:col-span-2">
              <Label htmlFor="nombre" className="flex items-center gap-1.5 text-sm font-medium">
                <CalendarDays className="h-4 w-4 text-[#6b1d1d]" />
                Nombre del Evento
                <span className="text-red-500">*</span></Label>
              <Input id="nombre" required value={form.nombre} onChange={(e) => updateField("nombre", e.target.value)} placeholder="Ej: Festival del Sol y del Acero" className="h-11 rounded-xl placeholder:text-gray-300" />
            </motion.div>

            <motion.div variants={item} className="w-full min-w-0 space-y-2">
              <Label htmlFor="tipo" className="flex items-center gap-1.5 text-sm font-medium">
                <Star className="h-4 w-4 text-[#6b1d1d]" />
                Tipo de Evento
                <span className="text-red-500">*</span>
              </Label>

              <Select
                key={`tipo-${editingEvent?.id ?? "nuevo"}`}
                value={form.tipo ?? ""}
                onValueChange={(value) => updateField("tipo", value)}
              >
                <SelectTrigger className="h-12 w-full rounded-xl bg-white">
                  <SelectValue placeholder="Selecciona un tipo de evento" />
                </SelectTrigger>

                <SelectContent>
                  {tipoFueraDeLista && (
                    <SelectItem key={`actual-${form.tipo}`} value={form.tipo}>
                      {form.tipo} (actual)
                    </SelectItem>
                  )}

                  {EVENT_TIPOS.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {tipoFueraDeLista && (
                <p className="text-xs font-medium text-amber-600">Este evento trae un tipo antiguo (“{form.tipo}”). Elige uno del listado para normalizarlo.</p>
              )}
            </motion.div>

            <motion.div variants={item} className="space-y-2">
              <Label className="flex items-center gap-1.5 text-sm font-medium">
                <CheckCircle2 className="h-4 w-4 text-[#6b1d1d]" /> Estado (automático por fechas)</Label>
              <div className="flex min-w-0 flex-wrap items-center gap-2 rounded-xl border border-gray-200 bg-slate-50 px-3 py-2.5 min-h-11">
                <Badge className={cn(
                  "border-0",
                  derivedEstado === "Cancelado" ? "bg-red-600 text-white" :
                    derivedEstado === "En curso" ? "bg-emerald-600 text-white" :
                      derivedEstado === "Finalizado" ? "bg-gray-500 text-white" :
                        derivedEstado === "Sin fecha" ? "bg-gray-300 text-gray-700" :
                          "bg-sky-600 text-white",
                )}>
                  {derivedEstado === "Sin fecha" ? "Fecha por confirmar" : derivedEstado}
                </Badge>
                {editingEvent?.cancelado && editingEvent?.motivoCancelacion && (
                  <span className="truncate min-w-0 flex-1 text-xs text-gray-500" title={editingEvent.motivoCancelacion}>
                    Motivo: {editingEvent.motivoCancelacion}
                  </span>
                )}
              </div>
            </motion.div>
          </div>
        </motion.section>

        {/* 2. FECHAS Y DIRECCIÓN */}
        <motion.section
          variants={container}
          initial="hidden"
          animate="show"
          className="bg-white p-6 rounded-2xl border shadow-sm"
        >
          <div className="flex items-center gap-3 mb-4">
            <span className="w-8 h-8 rounded-full bg-[#d4a84b]/20 text-[#d4a84b] flex items-center justify-center text-sm font-bold">2</span>
            <h3 className="text-lg font-semibold">Fechas y Dirección</h3>
          </div>
          <p className="text-sm text-gray-500 mb-6">
            Define cuándo y dónde se realizará el evento
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <motion.div variants={item} className="space-y-2">
              <Label htmlFor="fechaInicio" className="flex items-center gap-1.5 text-sm font-medium">
                <CalendarDays className="h-4 w-4 text-[#6b1d1d]" /> Fecha Inicio <span className="text-red-500">*</span></Label>
              <Input id="fechaInicio" required type="date"
                value={form.fechaInicio}
                max={form.fechaFin || undefined}
                onChange={(e) => updateField("fechaInicio", e.target.value)}
                className="h-11 rounded-xl" />
            </motion.div>
            <motion.div variants={item} className="space-y-2">
              <Label htmlFor="fechaFin" className="flex items-center gap-1.5 text-sm font-medium">
                <CalendarDays className="h-4 w-4 text-[#6b1d1d]" /> Fecha Fin <span className="text-red-500">*</span></Label>
              <Input id="fechaFin" required type="date"
                value={form.fechaFin}
                min={form.fechaInicio || undefined}
                onChange={(e) => updateField("fechaFin", e.target.value)}
                className="h-11 rounded-xl" />
            </motion.div>
            <motion.div variants={item} className="space-y-2 md:col-span-2">
              <Label htmlFor="direccion" className="flex items-center gap-1.5 text-sm font-medium">
                <MapPin className="h-4 w-4 text-[#6b1d1d]" /> Dirección / Lugar <span className="text-red-500">*</span></Label>
              <Input id="direccion" required value={form.direccion}
                onChange={(e) => updateField("direccion", e.target.value)}
                placeholder="Ej: Plaza de la Villa" className="h-11 rounded-xl placeholder:text-gray-300" />
            </motion.div>
          </div>
        </motion.section>

        {/* 3. DETALLES Y CONTACTO */}
        <motion.section
          variants={container}
          initial="hidden"
          animate="show"
          className="bg-white p-6 rounded-2xl border shadow-sm"
        >
          <div className="flex items-center gap-3 mb-4">
            <span className="w-8 h-8 rounded-full bg-[#d4a84b]/20 text-[#d4a84b] flex items-center justify-center text-sm font-bold">3</span>
            <h3 className="text-lg font-semibold">Detalles y Contacto</h3>
          </div>
          <p className="text-sm text-gray-500 mb-6">
            Información administrativa y de contacto del evento
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

            {/* Organizador */}
            <motion.div variants={item} className="space-y-2">
              <Label htmlFor="organizador" className="flex items-center gap-1.5 text-sm font-medium">
                <User className="h-4 w-4 text-[#6b1d1d]" />Organizador</Label>
              <Input id="organizador" placeholder="Secretaría de Cultura" value={form.organizador}
                onChange={(e) => updateField("organizador", e.target.value)} className="h-11 rounded-xl placeholder:text-gray-300" />
            </motion.div>

            {/* Contacto */}
            <motion.div variants={item} className="space-y-2">
              <Label htmlFor="contacto" className="flex items-center gap-1.5 text-sm font-medium">
                <Phone className="h-4 w-4 text-[#6b1d1d]" />Número de Contacto</Label>
              <Input id="contacto" inputMode="numeric" maxLength={10}
                placeholder="3001234567" value={form.contacto}
                onChange={(e) => updateField("contacto", e.target.value.replace(/\D/g, ""))}
                className="h-11 rounded-xl placeholder:text-gray-300" />
            </motion.div>

            {/* Asistentes */}
            <motion.div variants={item} className="space-y-2">
              <Label htmlFor="asistentes" className="flex items-center gap-1.5 text-sm font-medium">
                <Users className="h-4 w-4 text-[#6b1d1d]" />
                Asistentes Estimados
              </Label>

              <Input
                id="asistentes"
                type="text"
                inputMode="numeric"
                placeholder="0"
                value={
                  form.asistentesEstimados
                    ? Number(form.asistentesEstimados).toLocaleString("es-CO")
                    : ""
                }
                onChange={(e) => {
                  const value = e.target.value.replace(/\D/g, "");
                  updateField("asistentesEstimados", Number(value));
                }}
                className="h-11 rounded-xl"
              />
            </motion.div>

            {/* Impacto */}
            <motion.div variants={item} className="space-y-2">
              <Label htmlFor="impacto" className="flex items-center gap-1.5 text-sm font-medium">
                <Landmark className="h-4 w-4 text-[#6b1d1d]" />
                Impacto Económico
              </Label>

              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">$</span>

                <Input
                  id="impacto"
                  type="text"
                  inputMode="numeric"
                  placeholder="0"
                  className="h-11 rounded-xl pl-7"
                  value={
                    form.impactoEconomico
                      ? Number(form.impactoEconomico).toLocaleString("es-CO")
                      : ""
                  }
                  onChange={(e) => {
                    const value = e.target.value.replace(/\D/g, "");
                    updateField("impactoEconomico", Number(value));
                  }}
                />
              </div>
            </motion.div>

            {/* Descripción */}
            <motion.div variants={item} className="md:col-span-2 space-y-2">
              <Label htmlFor="descripcion" className="flex items-center gap-1.5 text-sm font-medium">
                <FileText className="h-4 w-4 text-[#6b1d1d]" />Descripción del Evento
                <span className="text-red-500">*</span>
              </Label>
              <Textarea id="descripcion" rows={4} maxLength={500} required
                placeholder="Describe brevemente el evento, su propósito, las actividades que se realizarán y los aspectos más importantes que los asistentes deben conocer."
                value={form.descripcion}
                onChange={(e) => updateField("descripcion", e.target.value)}
                className="rounded-xl resize-none placeholder:text-gray-300" />
              <div className="flex justify-between mt-2 text-xs text-gray-500">
                <span>Describe brevemente el evento.</span>
                <span>{form.descripcion.length}/500</span>
              </div>
            </motion.div>

            {/* Observaciones */}
            <motion.div variants={item} className="md:col-span-2 space-y-2">
              <Label htmlFor="observaciones" className="flex items-center gap-1.5 text-sm font-medium"><ClipboardList className="h-4 w-4 text-[#6b1d1d]" />Observaciones Adicionales</Label>
              <Textarea id="observaciones" rows={3} maxLength={300}
                placeholder="Agrega información complementaria sobre la organización, recomendaciones para los asistentes, requisitos de participación o cualquier detalle que consideres importante."
                value={form.observaciones}
                onChange={(e) => updateField("observaciones", e.target.value)}
                className="rounded-xl resize-none placeholder:text-gray-300" />
            </motion.div>
          </div>
        </motion.section>

        {/* 4. UBICACIÓN EN MAPA */}
        <motion.section
          variants={container}
          initial="hidden"
          animate="show"
          className="bg-white p-6 rounded-2xl border shadow-sm"
        >
          <div className="flex items-center gap-3 mb-4">
            <span className="w-8 h-8 rounded-full bg-[#d4a84b]/20 text-[#d4a84b] flex items-center justify-center text-sm font-bold">4</span>
            <h3 className="text-lg font-semibold flex items-center gap-2">
              <MapPin className="h-5 w-5 text-[#6b1d1d]" />
              Ubicación en el mapa <span className="text-red-500">*</span>
            </h3>
          </div>
          <p className="text-sm text-gray-500 mb-5">
            Haz clic en cualquier punto del mapa para seleccionar la ubicación exacta. También puedes buscar por dirección.
          </p>
          <div id="mapa-ubicacion-evento" className={mapError ? "rounded-2xl ring-2 ring-red-500 ring-offset-2" : "rounded-2xl"}>
            <InteractiveMapPicker
              value={coords}
              onChange={(c) => {
                setCoords(c.lat === 0 && c.lng === 0 ? null : c)
                if (mapError) setMapError(false)
              }}
              addressHint={form.direccion || form.nombre}
            />
          </div>
          {mapError && (
            <p className="text-red-500 text-xs mt-2">Selecciona la ubicación del evento en el mapa.</p>
          )}
        </motion.section>

        {/* 5. MULTIMEDIA DEL EVENTO */}
        <motion.section
          variants={container}
          initial="hidden"
          animate="show"
          className="bg-white p-6 rounded-2xl border shadow-sm"
        >
          <div className="flex items-center gap-3 mb-4">
            <span className="w-8 h-8 rounded-full bg-[#d4a84b]/20 text-[#d4a84b] flex items-center justify-center text-sm font-bold">5</span>
            <h3 className="text-lg font-semibold">Multimedia del Evento</h3>
          </div>
          <p className="text-sm text-gray-500 mb-5">
            Sube las imágenes del evento. Solo jpeg/png/jpg/webp de máx 5 MB c/u.
          </p>

          <div>
            <Label className="flex items-center gap-1.5 text-sm font-medium mb-4">
              <Images className="h-4 w-4 text-[#6b1d1d]" />
              Galería de Imágenes
            </Label>
            <p className="text-xs text-gray-500 mb-3">
              {isEditing
                ? "Sube nuevas fotos y elige la principal con “Hacer portada”. La portada viaja como id_foto_portada; las bajas como fotos_a_eliminar[]."
                : "Al crear, todas viajan como fotos[] y la primera queda como portada. Sube primero la que será portada."}
            </p>

            <div
              onDragEnter={handleDrag} onDragLeave={handleDrag} onDragOver={handleDrag} onDrop={handleDrop}
              className={`relative border-2 border-dashed rounded-lg p-6 sm:p-8 text-center transition-colors ${dragActive ? "border-[#10b981] bg-[#10b981]/5" : "border-gray-300 hover:border-gray-400"}`}
            >
              <input
                type="file" multiple accept="image/jpeg,image/png,image/jpg,image/webp" onChange={handleFileSelect}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                aria-label="Seleccionar imágenes"
              />
              <div className="flex flex-col items-center gap-2">
                <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center">
                  <Upload className="h-6 w-6 text-gray-400" />
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-700">Arrastra y suelta imágenes aquí</p>
                  <p className="text-xs text-gray-500 mt-1">o haz clic para seleccionar múltiples archivos</p>
                </div>
              </div>
            </div>

            {(existingImages.length > 0 || newImages.length > 0) && (
              <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 bg-slate-50 p-4 border border-gray-200 rounded-lg">

                {/* 1. Existentes (portada seleccionable como Atractivos) */}
                {existingImages.map((img: any) => {
                  const esPortada = isPortada(img.id)
                  return (
                    <div key={`existing-${img.id}`} className={`relative group aspect-square rounded-lg overflow-hidden border shadow-sm transition-all ${esPortada ? "border-amber-400 ring-2 ring-amber-300" : "border-gray-200"}`}>
                      <img
                        src={gdriveUrl(img.url || "")}
                        alt="Imagen guardada"
                        className="w-full h-full object-cover"
                        loading="lazy"
                        referrerPolicy="no-referrer"
                      />
                      {esPortada && (
                        <div className="absolute top-1.5 left-1.5 flex items-center gap-0.5 bg-amber-500 text-white text-[10px] font-semibold px-2 py-0.5 rounded-full shadow z-10">
                          <Star className="h-2.5 w-2.5 fill-white" /> Portada
                        </div>
                      )}
                      <div className="absolute inset-0 bg-black/40 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity flex flex-col items-end justify-between p-2">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => downloadSavedImage(gdriveUrl(img.url || ""), `evento-${img.id}.jpg`)}
                            aria-label="Descargar imagen guardada"
                            title="Descargar imagen"
                            className="w-7 h-7 bg-white/90 text-gray-700 rounded-full flex items-center justify-center hover:bg-white transition-colors shadow-lg"
                          >
                            <Download className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeExistingImage(String(img.id))}
                            className="w-7 h-7 bg-red-500 text-white rounded-full flex items-center justify-center hover:bg-red-600 transition-colors shadow-lg"
                            title="Eliminar de la base de datos"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => togglePortada(img.id)}
                          className={`flex items-center gap-1 text-[10px] font-semibold px-2 py-1 rounded-full shadow transition ${esPortada ? "bg-amber-500 text-white" : "bg-white/90 text-gray-700 hover:bg-amber-100"}`}
                        >
                          <Star className={`h-3 w-3 ${esPortada ? "fill-white" : "text-amber-500"}`} />
                          {esPortada ? "Portada" : "Hacer portada"}
                        </button>
                      </div>
                    </div>
                  )
                })}

                {/* 2. Nuevas a subir */}
                {newImages.map((image, index) => (
                  <div key={`new-${image.id}-${index}`} className="relative group aspect-square rounded-lg overflow-hidden border-2 border-[#10b981] shadow-sm">
                    <div className="absolute top-1 left-1 bg-[#10b981] text-white text-[10px] font-bold px-2 py-0.5 rounded-sm z-10">
                      NUEVA{!isEditing && index === 0 ? " · PORTADA" : ""}
                    </div>
                    <img
                      src={image.preview}
                      alt={`Preview nueva ${index + 1}`}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-black/40 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity flex items-start justify-end p-2">
                      <button
                        type="button"
                        onClick={() => removeNewImage(image.id)}
                        className="w-7 h-7 bg-red-500 text-white rounded-full flex items-center justify-center hover:bg-red-600 transition-colors shadow-lg"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </motion.section>

        {/* ACCIONES */}
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 sm:gap-4">
          <Button type="button" variant="outline" onClick={onBack} className="w-full sm:w-auto">
            Cancelar
          </Button>
          <Button
            type="submit"
            disabled={isSaving}
            className="bg-green-600 hover:bg-green-700 text-white rounded-xl px-6 w-full sm:w-auto"
          >
            {isSaving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4 mr-2" />
            )}
            {editingEvent ? "Actualizar" : "Guardar"}
          </Button>
        </div>
      </form>
    </div>
  )
}