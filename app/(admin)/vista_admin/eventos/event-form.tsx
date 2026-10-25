"use client"

import { useEffect, useState, useCallback } from "react"
import { CheckCircle2, Loader2, X, ArrowLeft, Upload, CalendarDays, MapPin, User, Phone, Users, Landmark, FileText, ClipboardList, Images, Star } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useAlert } from "@/components/global-alert"
import { useConfirmation } from "@/components/confirmacion-alert"
import { gdriveUrl, normalizeStatus, normalizeTipo, EVENT_TIPOS, type EventPayload, type EventRecord } from "@/lib/events"
import { InteractiveMapPicker, type Coordinates } from "@/app/(admin)/vista_admin/components/interactive-map-picker"
import { extractCoords } from "@/lib/coordenadas"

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

function toFormState(event: EventRecord): EventFormState {
  const { imageUrl: _imageUrl, urlFotoOriginal: _urlFotoOriginal, estado: _estado, isVisible: _isVisible, cancelado: _cancelado, motivoCancelacion: _motivo, ...rest } = event as EventRecord & Record<string, unknown>
  void _imageUrl; void _urlFotoOriginal; void _estado; void _isVisible; void _cancelado; void _motivo
  const base = rest as unknown as EventFormState
  return {
    ...base,
    tipo: normalizeTipoToList((base as { tipo?: unknown }).tipo),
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
  const [form, setForm] = useState<EventFormState>(emptyForm)
  const [dragActive, setDragActive] = useState(false)
  const [idNum, setIdNum] = useState(nextIdNum || "")
  const isEditing = !!editingEvent
  const idDuplicate =
    !isEditing && idNum.trim() !== "" && (existingIds || []).some(
      (e) => String(e).trim().toLowerCase() === `ev-${idNum.trim().padStart(3, "0")}`.toLowerCase()
    )

  // Estado para coordenadas del mapa
  const [coords, setCoords] = useState<Coordinates | null>(null)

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

    if (!editingEvent) {
      if (!/^\d{1,11}$/.test(idNum.trim())) {
        showAlert("warning", "ID inválido", "El consecutivo del evento debe ser numérico (máx. 15 caracteres con EV-).")
        return
      }
      const cleanNum = idNum.trim().padStart(3, "0")
      if ((existingIds || []).some((x) => String(x).trim().toLowerCase() === `ev-${cleanNum}`.toLowerCase())) {
        showAlert("warning", "ID duplicado", `El ID EV-${cleanNum} ya existe. Usa el siguiente sugerido.`)
        return
      }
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
    await onSave(payload)
  }

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
      {/* Header Institucional */}
      <div className="bg-gradient-to-r from-[#6b1d1d] to-[#8b2d2d] px-6 py-4">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="sm" onClick={onBack} className="text-white hover:bg-white/10 cursor-pointer">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Volver
          </Button>
          <div>
            <h2 className="text-xl font-bold text-white">
              {editingEvent ? "Editar Evento" : "Registro de Evento"}
            </h2>
            <p className="text-white/70 text-sm">
              {editingEvent
                ? "Modifica la información y multimedia del evento"
                : "Registra un nuevo evento en la agenda municipal"}
            </p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="p-6 space-y-8">

        {/* Section 0: Identificador */}
        <section className="rounded-xl border border-gray-200 bg-slate-50 p-4">
          <h3 className="text-sm font-semibold text-gray-900 mb-3">Identificador del evento</h3>
          {isEditing ? (
            <div className="inline-flex items-center gap-2 rounded-lg bg-white border border-gray-200 px-3 py-2 text-sm font-mono font-semibold text-gray-800">
              {editingEvent?.id}
            </div>
          ) : (
            <div>
              <Label htmlFor="id_evento" className="text-gray-700">
                ID Evento <span className="text-red-500">*</span>
              </Label>
              <div className="mt-1 flex max-w-xs items-center gap-2">
                <span className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-mono font-semibold text-gray-700">EV-</span>
                <Input
                  id="id_evento"
                  inputMode="numeric"
                  value={idNum}
                  onChange={(e) => setIdNum(e.target.value.replace(/\D/g, "").slice(0, 11))}
                  placeholder={nextIdNum || "001"}
                  className="font-mono"
                />
              </div>
              <p className="mt-1 text-xs text-gray-500">
                Consecutivo automático sugerido: <span className="font-mono font-semibold">EV-{nextIdNum}</span>. Puedes editarlo.
              </p>
              {idDuplicate && <p className="mt-1 text-xs font-medium text-red-600">Ese ID ya existe. Usa otro consecutivo.</p>}
            </div>
          )}
        </section>

        {/* Section 1: Información Básica */}
        <section>
          <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <span className="w-8 h-8 rounded-full bg-[#d4a84b]/20 text-[#d4a84b] flex items-center justify-center text-sm font-bold">1</span>
            Información Principal
          </h3>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="nombre" className="text-gray-700">Nombre del Evento <span className="text-red-500">*</span></Label>
              <Input id="nombre" required value={form.nombre} onChange={(e) => updateField("nombre", e.target.value)} placeholder="Ej: Festival del Sol y del Acero" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="tipo" className="text-gray-700">Tipo de Evento <span className="text-red-500">*</span></Label>
              <Select key={`tipo-${editingEvent?.id ?? "nuevo"}`} value={form.tipo ?? ""} onValueChange={(value) => updateField("tipo", value)}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Selecciona un tipo" />
                </SelectTrigger>
                <SelectContent>
                  {tipoFueraDeLista && (
                    <SelectItem key={`actual-${form.tipo}`} value={form.tipo}>
                      {form.tipo} (actual)
                    </SelectItem>
                  )}
                  {EVENT_TIPOS.map((t) => (
                    <SelectItem key={t} value={t}>{t}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {tipoFueraDeLista && (
                <p className="text-xs font-medium text-amber-600">Este evento trae un tipo antiguo (“{form.tipo}”). Elige uno del listado para normalizarlo.</p>
              )}
              <p className="text-xs text-gray-500">Se manda verbatim (?tipo= exacto, máx 50).</p>
            </div>
            <div className="space-y-2">
              <Label className="text-gray-700">Estado (automático por fechas)</Label>
              <div className="flex items-center gap-2 rounded-lg border border-gray-200 bg-slate-50 px-3 py-2.5">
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
                  <span className="truncate text-xs text-gray-500" title={editingEvent.motivoCancelacion}>
                    Motivo: {editingEvent.motivoCancelacion}
                  </span>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: Fechas y Ubicación */}
        <section>
          <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <span className="w-8 h-8 rounded-full bg-[#d4a84b]/20 text-[#d4a84b] flex items-center justify-center text-sm font-bold">2</span>
            Fechas y Ubicación
          </h3>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="fechaInicio" className="flex items-center gap-1.5 text-gray-700"><CalendarDays className="size-4 text-blue-500" /> Fecha Inicio <span className="text-red-500">*</span></Label>
              <Input id="fechaInicio" required type="date" value={form.fechaInicio} onChange={(e) => updateField("fechaInicio", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="fechaFin" className="flex items-center gap-1.5 text-gray-700"><CalendarDays className="size-4 text-red-500" /> Fecha Fin <span className="text-red-500">*</span></Label>
              <Input id="fechaFin" required type="date" value={form.fechaFin} onChange={(e) => updateField("fechaFin", e.target.value)} />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="direccion" className="flex items-center gap-1.5 text-gray-700"><MapPin className="size-4 text-green-500" /> Dirección / Lugar <span className="text-red-500">*</span></Label>
              <Input id="direccion" required value={form.direccion} onChange={(e) => updateField("direccion", e.target.value)} placeholder="Ej: Plaza de la Villa" />
            </div>
          </div>

          {/* Mapa interactivo para seleccionar ubicación */}
          <div className="mt-4 pt-4 border-t border-gray-200">
            <p className="text-sm text-gray-600 mb-3">
              Selecciona la ubicación exacta en el mapa (opcional):
            </p>
            <InteractiveMapPicker
              value={coords}
              onChange={(c) => setCoords(c.lat === 0 && c.lng === 0 ? null : c)}
              addressHint={form.direccion || form.nombre}
            />
          </div>
        </section>

        {/* Section 3: Detalles y Datos Administrativos */}
        <section className="space-y-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <span className="w-8 h-8 rounded-full bg-[#d4a84b]/20 text-[#d4a84b] flex items-center justify-center text-sm font-bold">3</span>
            Detalles y Contacto
          </h3>
          <div className="grid gap-5 md:grid-cols-2">
            {/* Organizador */}
            <div className="rounded-xl border bg-white p-4 shadow-sm hover:shadow-md transition-all">
              <Label htmlFor="organizador" className="flex items-center gap-2 mb-2"><User className="w-4 h-4 text-[#d4a84b]" />Organizador</Label>
              <Input id="organizador" placeholder="Secretaría de Cultura" value={form.organizador} onChange={(e) => updateField("organizador", e.target.value)} className="focus-visible:ring-[#d4a84b]" />
            </div>
            {/* Contacto */}
            <div className="rounded-xl border bg-white p-4 shadow-sm hover:shadow-md transition-all">
              <Label htmlFor="contacto" className="flex items-center gap-2 mb-2"><Phone className="w-4 h-4 text-green-600" />Número de Contacto</Label>
              <Input id="contacto" inputMode="numeric" maxLength={10} placeholder="3001234567" value={form.contacto} onChange={(e) => updateField("contacto", e.target.value.replace(/\D/g, ""))} className="focus-visible:ring-green-500" />
              <p className="text-xs text-gray-500 mt-1">Solo números.</p>
            </div>
            {/* Asistentes */}
            <div className="rounded-xl border bg-white p-4 shadow-sm hover:shadow-md transition-all">
              <Label htmlFor="asistentes" className="flex items-center gap-2 mb-2"><Users className="w-4 h-4 text-blue-500" />Asistentes Estimados</Label>
              <Input id="asistentes" type="number" min={0} step={1} value={form.asistentesEstimados} onChange={(e) => updateField("asistentesEstimados", Math.max(0, Number(e.target.value)))} className="focus-visible:ring-blue-500" />
            </div>
            {/* Impacto */}
            <div className="rounded-xl border bg-white p-4 shadow-sm hover:shadow-md transition-all">
              <Label htmlFor="impacto" className="flex items-center gap-2 mb-2"><Landmark className="w-4 h-4 text-emerald-600" />Impacto Económico</Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">$</span>
                <Input id="impacto" type="number" min={0} className="pl-7 focus-visible:ring-emerald-500" value={form.impactoEconomico} onChange={(e) => updateField("impactoEconomico", Math.max(0, Number(e.target.value)))} />
              </div>
            </div>
            {/* Descripción */}
            <div className="md:col-span-2 rounded-xl border bg-white p-4 shadow-sm hover:shadow-md transition-all">
              <Label htmlFor="descripcion" className="flex items-center gap-2 mb-2"><FileText className="w-4 h-4 text-[#d4a84b]" />Descripción del Evento <span className="text-red-500">*</span></Label>
              <Textarea id="descripcion" rows={4} maxLength={500} required value={form.descripcion} onChange={(e) => updateField("descripcion", e.target.value)} className="resize-none focus-visible:ring-[#d4a84b]" />
              <div className="flex justify-between mt-2 text-xs text-gray-500">
                <span>Describe brevemente el evento.</span>
                <span>{form.descripcion.length}/500</span>
              </div>
            </div>
            {/* Observaciones */}
            <div className="md:col-span-2 rounded-xl border bg-white p-4 shadow-sm hover:shadow-md transition-all">
              <Label htmlFor="observaciones" className="flex items-center gap-2 mb-2"><ClipboardList className="w-4 h-4 text-indigo-500" />Observaciones Adicionales</Label>
              <Textarea id="observaciones" rows={3} maxLength={300} value={form.observaciones} onChange={(e) => updateField("observaciones", e.target.value)} className="resize-none focus-visible:ring-indigo-500" />
            </div>
          </div>
        </section>

        {/* Section 4: Multimedia unificada (como Atractivos): una subida + portada seleccionable */}
        <section>
          <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <span className="w-8 h-8 rounded-full bg-[#d4a84b]/20 text-[#d4a84b] flex items-center justify-center text-sm font-bold">4</span>
            Multimedia del Evento
          </h3>

          <div>
            <Label className="flex items-center gap-2 text-base font-semibold text-gray-800 mb-4">
              <Images className="w-5 h-5 text-indigo-500" />
              Galería de Imágenes
            </Label>
            <p className="text-xs text-gray-500 mb-3">
              {isEditing
                ? "Sube nuevas fotos y elige la principal con “Hacer portada”. La portada viaja como id_foto_portada; las bajas como fotos_a_eliminar[]."
                : "Al crear, todas viajan como fotos[] y la primera queda como portada. Sube primero la que será portada."}
              {" "}Solo jpeg/png/jpg/webp de máx 5 MB c/u.
            </p>

            <div
              onDragEnter={handleDrag} onDragLeave={handleDrag} onDragOver={handleDrag} onDrop={handleDrop}
              className={`relative border-2 border-dashed rounded-lg p-8 text-center transition-colors ${dragActive ? "border-[#10b981] bg-[#10b981]/5" : "border-gray-300 hover:border-gray-400"}`}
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
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-end justify-between p-2">
                        <button
                          type="button"
                          onClick={() => removeExistingImage(String(img.id))}
                          className="w-7 h-7 bg-red-500 text-white rounded-full flex items-center justify-center hover:bg-red-600 transition-colors shadow-lg"
                          title="Eliminar de la base de datos"
                        >
                          <X className="h-4 w-4" />
                        </button>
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
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-start justify-end p-2">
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
        </section>

        {/* Acciones Finales */}
        <div className="flex items-center justify-end gap-4 pt-6 border-t border-gray-200">
          <Button type="button" variant="outline" onClick={onBack} className="cursor-pointer">
            Cancelar
          </Button>
          <Button type="submit" disabled={isSaving} className="bg-[#10b981] hover:bg-[#059669] text-white min-w-[140px] cursor-pointer">
            {isSaving ? (
              <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Guardando...</>
            ) : (
              <><CheckCircle2 className="mr-2 h-4 w-4" /> {editingEvent ? "Actualizar Evento" : "Crear Registro"}</>
            )}
          </Button>
        </div>
      </form>
    </div>
  )
}