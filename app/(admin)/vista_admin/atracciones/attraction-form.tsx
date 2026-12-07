"use client"

import { useState, useCallback, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useAlert } from "@/components/global-alert"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { X, Upload, ArrowLeft, Loader2, ImageIcon, Star, MapPin, Landmark, Phone, Clock, Tag, FileText, Globe, Instagram, Facebook, MessageCircle, Download } from "lucide-react"
import { useConfirmation } from "@/components/confirmacion-alert"
import type { OrdenRedes } from "@/lib/form-errors"
import { traducirMensajeServidor } from "@/lib/form-errors"
import { Attraction } from "./page"
import { Coordinates, InteractiveMapPicker } from "../components/interactive-map-picker"
import { extractCoords } from "@/lib/coordenadas"
import { mapearRedesSociales, redesMapeadasToBackend, RED_SOCIAL_IDS } from "@/lib/redes-sociales"
import { gdriveUrl } from "@/lib/events"
import { downloadSavedImage } from "@/lib/download-image"


// Ajustamos la interfaz para recibir fotos previas, redes sociales y el array de eliminación
interface AttractionFormProps {
  attraction?: any | null
  nextIdNum?: string
  existingIds?: string[]
  onBack: () => void
  onSave: (data: Partial<Attraction> & {
    imageFiles?: File[],
    fotosAEliminar?: number[],
    redes_sociales?: Array<{ id_redes_sociales: number; url: string }>,
    id_foto_portada?: number | null
  }) => Promise<void>
}

interface ImageFile {
  id: string
  file: File
  preview: string
}

const categories = [
  "Arqueología",
  "Museo",
  "Parque Tematico",
  "Patrimonio",
  "Sitio Turistico Cultural",
  "Sitio Turistico Natural",
]

export function AttractionForm({ attraction, nextIdNum, existingIds, onBack, onSave }: AttractionFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errors, setErrors] = useState<Record<string, boolean>>({})
  const [dragActive, setDragActive] = useState(false)
  const [charCount, setCharCount] = useState(attraction?.description?.length || 0)
  const [idNum, setIdNum] = useState(nextIdNum || "")
  const isEditing = !!attraction

  //Alertas
  const { showAlert } = useAlert()
  const { confirm } = useConfirmation()

  // 1. ESTADOS PARA LAS IMÁGENES
  // Imágenes que el usuario acaba de seleccionar desde su PC
  const [newImages, setNewImages] = useState<ImageFile[]>([])

  // Imágenes que ya vienen de la base de datos (pasadas desde la tabla)
  const [existingImages, setExistingImages] = useState<any[]>(attraction?.fotosOriginales || [])

  // IDs de las imágenes existentes que el usuario quiere eliminar
  const [fotosAEliminar, setFotosAEliminar] = useState<number[]>([])

  // Portada: ID de la foto existente seleccionada como portada (solo fotos existentes)
  const [portadaId, setPortadaId] = useState<number | null>(null)

  const isPortada = (idFoto: number) => portadaId === idFoto
  const togglePortada = (idFoto: number) => setPortadaId(isPortada(idFoto) ? null : idFoto)

  // 2. ESTADOS PARA LA UBICACIÓN (lee top-level y direccion.{latitud,longitud})
  const [coords, setCoords] = useState<Coordinates | null>(
    () => extractCoords(attraction) as Coordinates | null
  )

  useEffect(() => {
    setCoords(extractCoords(attraction) as Coordinates | null)
  }, [attraction])

  // En attraction-form.tsx:

  // Función para obtener la URL según el ID de la red social (usando utilidades)
  const getRedSocialUrl = (idRedes: number[], fallback: string = "") => {
    const rawRedes = attraction?.redesSociales || attraction?.redes_sociales;
    if (!rawRedes || !Array.isArray(rawRedes)) return fallback;

    const red = rawRedes.find((r: any) => idRedes.includes(Number(r.id_redes_sociales)));
    return red ? (red.pivot?.url || red.url || fallback) : fallback;
  };

  // Inicialización del estado formData
  const [formData, setFormData] = useState({
    name: attraction?.name || "",
    description: attraction?.description || "",
    category: attraction?.category || "",
    schedule: attraction?.schedule || "",
    price: attraction?.price || "",
    phone: attraction?.phone || "",
    whatsapp: getRedSocialUrl([9, 3], attraction?.whatsapp || ""), // Busca primero en ID 9, luego ID 3
    instagram: getRedSocialUrl([2], attraction?.instagram || ""),
    facebook: getRedSocialUrl([1], attraction?.facebook || ""),
    website: getRedSocialUrl([4], attraction?.website || attraction?.web || ""),
    address: attraction?.address || "",
    coordinates: attraction?.coordinates || "",
    mapsLink: attraction?.mapsLink || "",
  });

  // Siguiente consecutivo al crear (ATR-XXX auto + editable)
  useEffect(() => {
    if (!attraction && nextIdNum) setIdNum(nextIdNum)
  }, [nextIdNum, attraction])

  // Actualizar formData cuando cambia el attraction (por ejemplo, al editar)
  useEffect(() => {
    if (attraction) {
      // Mapear redes sociales usando la utilidad centralizada
      const rawRedes = attraction.redesSociales || attraction.redes_sociales;
      const redesMap = mapearRedesSociales(rawRedes);

      // Inicializar portada con la foto marcada como portada en la base de datos
      const fotosOriginales = attraction.fotosOriginales || [];
      const portadaExistente = fotosOriginales.find((f: any) => f.is_portada);
      setPortadaId(portadaExistente?.id_foto || null);

      setFormData({
        name: attraction.name || "",
        description: attraction.description || "",
        category: attraction.category || "",
        schedule: attraction.schedule || "",
        price: attraction.price || "",
        phone: attraction.phone || "",
        whatsapp: redesMap.whatsapp || attraction.whatsapp || "",
        instagram: redesMap.instagram || attraction.instagram || "",
        facebook: redesMap.facebook || attraction.facebook || "",
        website: redesMap.website || attraction.website || attraction.web || "",
        address: attraction.address || "",
        coordinates: attraction.coordinates || "",
        mapsLink: attraction.mapsLink || "",
      });
    }
  }, [attraction]);

  // Función para empaquetar las redes antes de guardar (usando utilidad centralizada)
  const mapRedesSociales = () => {
    return redesMapeadasToBackend({
      facebook: formData.facebook,
      instagram: formData.instagram,
      whatsapp: formData.whatsapp,
      website: formData.website,
    });
  }

  // Mensaje de error por campo devuelto por el servidor (para mostrarlo bajo el campo).
  const [fieldMessages, setFieldMessages] = useState<Record<string, string>>({})

  const handleInputChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: false }))
    }
    setFieldMessages((prev) => {
      if (!(field in prev)) return prev
      const next = { ...prev }
      delete next[field]
      return next
    })
    if (field === "description") {
      setCharCount(value.length)
    }
  }

  type BackendFieldTarget = { formKey?: string; label: string; elementId?: string }

  // Laravel devuelve claves como "nombre" o "redes_sociales.2.url".
  // Se traducen al campo del formulario para marcarlo en rojo.
  const mapearErrorBackend = (clave: string): BackendFieldTarget => {
    const k = clave.toLowerCase()
    if (k === "id_atractivo_turistico") return { label: "Identificador" }
    if (k === "nombre") return { formKey: "name", label: "Nombre", elementId: "name" }
    if (k === "tipo") return { formKey: "category", label: "Categoría", elementId: "category" }
    if (k === "descripcion") return { formKey: "description", label: "Descripción", elementId: "description" }
    if (k === "telefono") return { formKey: "phone", label: "Teléfono", elementId: "phone" }
    if (k === "horario") return { formKey: "schedule", label: "Horario", elementId: "schedule" }
    if (k === "precio") return { formKey: "price", label: "Precio", elementId: "price" }
    if (k === "direccion") return { formKey: "address", label: "Dirección", elementId: "address" }
    if (k === "latitud" || k === "longitud") return { label: "Ubicación en el mapa", elementId: "seccion-mapa" }
    if (k === "is_visible") return { label: "Visibilidad" }
    if (k === "redes_sociales" || k.startsWith("redes_sociales.")) return { formKey: "__redes__", label: "Redes sociales", elementId: "seccion-redes" }
    if (k === "fotos" || k.startsWith("fotos.") || k === "nuevas_fotos" || k.startsWith("nuevas_fotos.") || k.startsWith("fotos_a_eliminar") || k === "id_foto_portada") {
      return { formKey: "__galeria__", label: "Galería de imágenes", elementId: "seccion-galeria" }
    }
    return { label: clave }
  }

  // Los mensajes de Laravel vienen en inglés: se traducen a algo legible.
  const traducirMensajeLaravel = (mensaje: string): string => {
    const m = mensaje || ""
    let m2: RegExpMatchArray | null
    if (/is required\.?$/i.test(m) || /\bfield is required\.?$/i.test(m)) return "es obligatorio"
    if ((m2 = m.match(/must not be greater than (\d+) characters/i))) return `supera el máximo permitido de ${m2[1]} caracteres`
    if ((m2 = m.match(/may not be greater than (\d+) kilobytes/i))) return `supera el tamaño máximo de ${m2[1]} KB`
    if (/must be an integer|must be numeric|must be a number/i.test(m)) return "debe ser un valor numérico"
    if (/has already been taken/i.test(m)) return "ya está en uso, elige otro valor"
    if (/must be a valid email/i.test(m)) return "no es un correo válido"
    if (/the selected .* is invalid/i.test(m)) return "tiene un valor no válido"
    if (/must be an image|must be a file/i.test(m)) return "el archivo no es una imagen válida"
    if (/must be one of the following types|must be a file of type/i.test(m)) return "el formato no está permitido (usa jpg, png o webp)"
    return m
  }

  // Marca en rojo los campos que rechazó el backend y avisa con global-alert.
  const aplicarErroresServidor = (fields: Record<string, string[] | string>, ordenRedes?: OrdenRedes) => {
    const nuevosErrores: Record<string, boolean> = {}
    const mensajes: Record<string, string> = {}
    const detalles: string[] = []
    let primerElementoId: string | null = null

    for (const [clave, valor] of Object.entries(fields)) {
      const lista = Array.isArray(valor) ? valor : [String(valor)]
      // `redes_sociales.0.url` -> red exacta (Facebook, Instagram...) usando el
      // orden real en que se envió el arreglo, para marcar el input correcto.
      const mRed = String(clave).match(/^redes_sociales[.\[](\d+)[.\]]\[?(url|id_redes_sociales)\]?$/i)
      const entradaRed = mRed ? ordenRedes?.[Number(mRed[1])] : undefined
      if (mRed && entradaRed) {
        const texto = traducirMensajeLaravel(lista[0] ?? "")
        const formKey = (entradaRed.formKeys?.[0] ?? entradaRed.formKey ?? "__redes__") as string
        detalles.push(`${entradaRed.etiqueta}: ${texto}`)
        nuevosErrores[formKey] = true
        nuevosErrores["__redes__"] = true
        mensajes[formKey] = mensajes[formKey] ? `${mensajes[formKey]} • ${texto}` : texto
        if (!primerElementoId) {
          const elId = { facebook: "facebook", instagram: "instagram", whatsapp: "whatsapp", website: "website", web: "website" }[formKey]
          if (elId) primerElementoId = elId
        }
        continue
      }
      const target = mapearErrorBackend(clave)
      const texto = traducirMensajeLaravel(lista[0] ?? "")
      // "Galería de imágenes" + índice -> "Galería de imágenes (foto 2)".
      let etiqueta = target.label
      const mFoto = String(clave).match(/[.\[](\d+)(?:[\].]|$)/)
      if (mFoto && (target.formKey === "__galeria__" || /^fotos|nuevas_fotos|imagen|galeria/i.test(String(clave)))) {
        etiqueta = `${target.label} (foto ${Number(mFoto[1]) + 1})`
      }
      detalles.push(`${etiqueta}: ${texto}`)
      if (target.formKey) {
        nuevosErrores[target.formKey] = true
        mensajes[target.formKey] = mensajes[target.formKey] ? `${mensajes[target.formKey]} • ${texto}` : texto
      }
      if (!primerElementoId && target.elementId) primerElementoId = target.elementId
    }

    setErrors((prev) => ({ ...prev, ...nuevosErrores }))
    setFieldMessages((prev) => ({ ...prev, ...mensajes }))

    const resumen = detalles.slice(0, 4).join(" • ")
    showAlert(
      "error",
      "Revisa los campos marcados",
      detalles.length > 4 ? `${resumen} • (+${detalles.length - 4} más)` : resumen || "El servidor rechazó los datos enviados."
    )

    if (primerElementoId) {
      const id = primerElementoId
      requestAnimationFrame(() => {
        const el = document.getElementById(id)
        el?.scrollIntoView({ behavior: "smooth", block: "center" })
        if (el instanceof HTMLElement && ["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(el.tagName)) {
          el.focus({ preventScroll: true })
        }
      })
    }
  }

  // Texto de error bajo cada campo: prioriza el mensaje devuelto por el servidor.
  const FieldError = ({ name, fallback = "Este campo es obligatorio" }: { name: string; fallback?: string }) => {
    const msg = fieldMessages[name] ?? (errors[name] ? fallback : null)
    if (!msg) return null
    return <p className="text-red-500 text-xs">{msg}</p>
  }

  // --- LÓGICA DE DRAG & DROP ---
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
    const validFiles = allFiles.filter((file) => file.type.startsWith("image/"))

    if (validFiles.length < allFiles.length) {
      showAlert("warning", "Archivos omitidos", "Solo se permiten imágenes. Se ignoraron los formatos no válidos.")
    }

    if (validFiles.length > 0) {
      addImages(validFiles)
    }
  }, [showAlert])

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      addImages(Array.from(e.target.files))
    }
  }

  const addImages = (files: File[]) => {
    const newFiles = files.map((file) => ({
      id: Math.random().toString(36).substring(7),
      file,
      preview: URL.createObjectURL(file),
    }))
    setNewImages((prev) => [...prev, ...newFiles])
  }

  // --- LÓGICA DE ELIMINACIÓN ---
  const removeNewImage = (id: string) => {
    setNewImages((prev) => {
      const imageToRemove = prev.find((img) => img.id === id)
      if (imageToRemove) URL.revokeObjectURL(imageToRemove.preview)
      return prev.filter((img) => img.id !== id)
    })
  }

  const removeExistingImage = async (idFoto: number) => {
    const ok = await confirm({
      title: "Eliminar fotografía",
      message:
        "Esta imagen se eliminará permanentemente al guardar los cambios.",
      confirmText: "Eliminar",
      cancelText: "Cancelar",
      variant: "danger",
    })

    if (!ok) return

    setExistingImages((prev) =>
      prev.filter((img) => img.id_foto !== idFoto)
    )

    // Foto sintética de url_foto top-level (id -1): solo se quita de la vista, no se envía al backend
    if (idFoto >= 0) setFotosAEliminar((prev) => [...prev, idFoto])
    // Si se elimina la portada, el backend asignará automáticamente otra portada
    if (portadaId === idFoto) setPortadaId(null)
  }


  // --- VALIDACIÓN Y ENVÍO ---
  const validateForm = () => {
    const newErrors: Record<string, boolean> = {}
    if (!formData.name.trim()) newErrors.name = true
    if (!formData.description.trim()) newErrors.description = true
    if (!formData.category) newErrors.category = true
    if (!formData.address.trim()) newErrors.address = true
    // El teléfono es opcional: varios atractivos no tienen número telefónico.
    // La ubicación en el mapa es obligatoria: sin punto marcado no se guarda.
    if (!coords) newErrors.mapa = true

    setErrors(newErrors)

    const isValid = Object.keys(newErrors).length === 0

    if (!isValid) {
      showAlert("warning", "Campos obligatorios", "Por favor, completa todos los campos marcados en rojo, incluida la ubicación en el mapa.")
    }

    return isValid
  }

  const handleCoordsChange = (c: Coordinates) => {
    setCoords(c.lat === 0 && c.lng === 0 ? null : c)
    if (errors.mapa) {
      setErrors((prev) => {
        const next = { ...prev }
        delete next.mapa
        return next
      })
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validateForm()) return

    // Advertencia al momento de actualizar la información (solo cuando existe attraction)
    if (attraction) {
      const seguroActualizar = await confirm({
        title: "Actualizar atractivo",
        message:
          "Se guardarán todos los cambios realizados, incluyendo las fotografías eliminadas.",
        confirmText: "Actualizar",
        cancelText: "Cancelar",
        variant: "warning",
      })
      if (!seguroActualizar) return
    }

    setIsSubmitting(true)
    try {
      const imageFiles = newImages.map((img) => img.file)

      // Preparar estructura de redes sociales asociadas a Atractivo_RedesSociales
      const redesSocialesPayload = mapRedesSociales()

      await onSave({
        ...formData,
        // ID visible: en crear usa el consecutivo del campo (ATR-XXX auto + editable)
        ...(attraction ? {} : { id: `ATR-${idNum.trim().padStart(3, "0")}` }),
        redes_sociales: redesSocialesPayload,
        imageFiles,
        fotosAEliminar,
        id_foto_portada: portadaId, // ID de la foto existente seleccionada como portada
        latitud: coords?.lat ?? null,
        longitud: coords?.lng ?? null,
      })
    } catch (error) {
      console.error("Error al guardar el atractivo:", error)
      const fields = (error as any)?.fields as Record<string, string[] | string> | undefined
      if (fields && typeof fields === "object" && Object.keys(fields).length > 0) {
        // El backend indicó exactamente qué campos fallaron: se marcan en rojo.
        aplicarErroresServidor(fields, (error as any)?.ordenRedes as OrdenRedes | undefined)
      } else {
        showAlert("error", "Error al guardar", traducirMensajeServidor(error instanceof Error ? error.message : "Ocurrió un error al guardar el atractivo."))
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  // Centralizado en lib/events (Drive o almacenamiento del backend).
  const getDriveImage = (url: string) => gdriveUrl(url, "w2000");


  return (
    <div className="bg-slate-50 rounded-2xl border shadow-lg overflow-hidden">
      {/* Form Header */}
      <div className="relative bg-gradient-to-br from-[#651b1b] via-[#842828] to-[#b83d3d] p-6 overflow-hidden">
        <div className="absolute -top-10 -right-10 w-40 h-40 bg-white/10 blur-3xl rounded-full" />
        <div className="absolute -bottom-10 -left-10 w-40 h-40 bg-white/10 blur-3xl rounded-full" />
        <div className="flex flex-col gap-3 sm:flex-row sm:justify-between sm:items-center relative z-10">
          <div className="min-w-0">
            <h2 className="text-2xl sm:text-3xl font-bold text-white flex items-center gap-2 break-words">
              <Landmark className="h-7 w-7" />
              {attraction ? "Editar Atractivo" : "Nuevo Atractivo"}
            </h2>
            <p className="text-white/80 mt-1">
              {attraction
                ? "Modifica la información del atractivo turístico"
                : "Registra un nuevo atractivo turístico para el portal"}
            </p>
          </div>
          <Button
            type="button"
            onClick={onBack}
            className="bg-white/10 hover:bg-white/20 text-white rounded-xl shrink-0 self-start sm:self-center"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Volver
          </Button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="p-6 space-y-8">
        {/* Section 1: Basic Info */}
        <section>
          <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <span className="w-8 h-8 rounded-full bg-[#d4a84b]/20 text-[#d4a84b] flex items-center justify-center text-sm font-bold">
              1
            </span>
            Información Básica
          </h3>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="name" className="flex items-center gap-1.5 text-sm font-medium text-gray-700">
                <Landmark className="h-4 w-4 text-[#6b1d1d]" />
                Nombre del Atractivo <span className="text-red-500">*</span>
              </Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => handleInputChange("name", e.target.value)}
                placeholder="Ej: Museo Arqueológico de Sogamoso"
                maxLength={255}
                className={errors.name || fieldMessages.name ? "border-red-500 focus-visible:ring-red-500" : ""}
              />
              <div className="flex items-center justify-between gap-2">
                <FieldError name="name" />
                <span className="ml-auto text-xs text-gray-500">{formData.name.length}/255</span>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="category" className="flex items-center gap-1.5 text-sm font-medium text-gray-700">
                <Tag className="h-4 w-4 text-[#6b1d1d]" />
                Categoría <span className="text-red-500">*</span>
              </Label>
              <Select
                value={formData.category}
                onValueChange={(value) => handleInputChange("category", value)}
              >
                <SelectTrigger
                id="category"
                  className={errors.category || fieldMessages.category ? "border-red-500 focus:ring-red-500" : ""}
                >
                  <SelectValue placeholder="Selecciona una categoría" />
                </SelectTrigger>
                <SelectContent>
                  {formData.category && !categories.includes(formData.category) && (
                    <SelectItem key={`actual-${formData.category}`} value={formData.category}>
                      {formData.category} (actual)
                    </SelectItem>
                  )}
                  {categories.map((cat) => (
                    <SelectItem key={cat} value={cat}>
                      {cat}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {formData.category && !categories.includes(formData.category) && (
                <p className="text-xs font-medium text-amber-600">Este registro trae una categoría antigua (“{formData.category}”). Elige una del listado para normalizarla.</p>
              )}
              {errors.category && !fieldMessages.category && (
                <p className="text-red-500 text-xs">Selecciona una categoría</p>
              )}
              <FieldError name="category" fallback="" />
            </div>

            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="description" className="flex items-center gap-1.5 text-sm font-medium text-gray-700">
                <FileText className="h-4 w-4 text-[#6b1d1d]" />
                Descripción <span className="text-red-500">*</span>
              </Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => handleInputChange("description", e.target.value)}
                placeholder="Describe el atractivo turístico de manera detallada..."
                rows={4}
                maxLength={500}
                className={errors.description ? "border-red-500 focus-visible:ring-red-500" : ""}
              />
              <div className="flex justify-between text-xs">
                {fieldMessages.description ? (
                  <p className="text-red-500">{fieldMessages.description}</p>
                ) : errors.description ? (
                  <p className="text-red-500">Este campo es obligatorio</p>
                ) : (
                  <span />
                )}
                <span className="text-gray-500">{charCount}/500 caracteres</span>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="schedule" className="flex items-center gap-1.5 text-sm font-medium text-gray-700">
                <Clock className="h-4 w-4 text-[#6b1d1d]" />
                Horarios de Atención
              </Label>
              <Input
                id="schedule"
                value={formData.schedule}
                onChange={(e) => handleInputChange("schedule", e.target.value)}
                placeholder="Ej: Lunes a Viernes 8:00 AM - 5:00 PM"
                className={fieldMessages.schedule ? "border-red-500 focus-visible:ring-red-500" : ""}
              />
              <FieldError name="schedule" fallback="" />
            </div>

            <div className="space-y-2">
              <Label htmlFor="price" className="flex items-center gap-1.5 text-sm font-medium text-gray-700">
                <Tag className="h-4 w-4 text-[#6b1d1d]" />
                Precios / Tarifas
              </Label>
              <Input
                id="price"
                value={formData.price}
                onChange={(e) => handleInputChange("price", e.target.value)}
                placeholder="Ej: Entrada general $10.000 COP"
                className={fieldMessages.price ? "border-red-500 focus-visible:ring-red-500" : ""}
              />
              <FieldError name="price" fallback="" />
            </div>
          </div>
        </section>

        {/* Section 2: Contact & Social */}
        <section id="seccion-redes" className="scroll-mt-24">
          <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <span className="w-8 h-8 rounded-full bg-[#d4a84b]/20 text-[#d4a84b] flex items-center justify-center text-sm font-bold">
              2
            </span>
            Contacto y Redes Sociales
          </h3>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="phone" className="flex items-center gap-1.5 text-sm font-medium text-gray-700">
                <Phone className="h-4 w-4 text-[#6b1d1d]" />
                Teléfono <span className="text-xs font-normal text-gray-400">(opcional)</span>
              </Label>
              <Input
                id="phone"
                value={formData.phone}
                onChange={(e) => {
                  const limpio = e.target.value.replace(/[^0-9]/g, "")
                  handleInputChange("phone", limpio)
                }}
                placeholder="Ej: 6087700000"
                className={errors.phone || fieldMessages.phone ? "border-red-500 focus-visible:ring-red-500" : ""}
              />
              <FieldError name="phone" />
            </div>

            <div className="space-y-2">
              <Label htmlFor="whatsapp" className="flex items-center gap-1.5 text-sm font-medium text-gray-700">
                <MessageCircle className="h-4 w-4 text-[#6b1d1d]" />
                WhatsApp
              </Label>
              <Input
                id="whatsapp"
                value={formData.whatsapp}
                onChange={(e) => {
                  const limpio = e.target.value.replace(/[^0-9]/g, "")
                  handleInputChange("whatsapp", limpio)
                }}
                placeholder="Ej: 3100000000"
                className={errors.whatsapp ? "border-red-500" : ""}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="instagram" className="flex items-center gap-1.5 text-sm font-medium text-gray-700">
                <Instagram className="h-4 w-4 text-[#6b1d1d]" />
                Instagram
              </Label>
              <Input
                id="instagram"
                value={formData.instagram}
                onChange={(e) => handleInputChange("instagram", e.target.value)}
                placeholder="@usuario"
                maxLength={255}
                className={errors.instagram ? "border-red-500" : ""}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="facebook" className="flex items-center gap-1.5 text-sm font-medium text-gray-700">
                <Facebook className="h-4 w-4 text-[#6b1d1d]" />
                Facebook
              </Label>
              <Input
                id="facebook"
                value={formData.facebook}
                onChange={(e) => handleInputChange("facebook", e.target.value)}
                placeholder="https://www.facebook.com/pagina"
                maxLength={255}
                className={errors.facebook ? "border-red-500" : ""}
              />
            </div>

            <div className="space-y-2 lg:col-span-2">
              <Label htmlFor="website" className="flex items-center gap-1.5 text-sm font-medium text-gray-700">
                <Globe className="h-4 w-4 text-[#6b1d1d]" />
                Sitio Web
              </Label>
              <Input
                id="website"
                value={formData.website}
                onChange={(e) => handleInputChange("website", e.target.value)}
                placeholder="https://www.ejemplo.com"
                maxLength={255}
                className={errors.website ? "border-red-500" : ""}
              />
            </div>
          </div>
        <div className="mt-3">
          <FieldError name="__redes__" fallback="" />
        </div>
        </section>

        {/* Section 3: Location */}

        <section>
          <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <span className="w-8 h-8 rounded-full bg-[#d4a84b]/20 text-[#d4a84b] flex items-center justify-center text-sm font-bold">
              3
            </span>
            Ubicación Geográfica
          </h3>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="address" className="flex items-center gap-1.5 text-sm font-medium text-gray-700">
                <MapPin className="h-4 w-4 text-[#6b1d1d]" />
                Dirección Física <span className="text-red-500">*</span>
              </Label>
              <Input
                id="address"
                value={formData.address}
                onChange={(e) => handleInputChange("address", e.target.value)}
                placeholder="Ej: Carrera 9 # 6-45, Centro, Sogamoso"
                className={errors.address || fieldMessages.address ? "border-red-500 focus-visible:ring-red-500" : ""}
              />
              <FieldError name="address" />
            </div>
          </div>
        </section>

        <section id="seccion-mapa" className={`bg-white p-6 rounded-2xl border shadow-sm scroll-mt-24 ${errors.mapa ? "border-red-500" : ""}`}>
          <h3 className="text-lg font-semibold mb-1 flex items-center gap-2">
            <MapPin className="h-5 w-5 text-[#6b1d1d]" />
            Ubicación en el mapa <span className="text-red-500 text-sm font-medium">*</span>
          </h3>
          <p className="text-sm text-gray-500 mb-5">
            Haz clic en cualquier punto del mapa para seleccionar la ubicación exacta. También puedes buscar por dirección.
          </p>
          <InteractiveMapPicker
            value={coords}
            onChange={handleCoordsChange}
            addressHint={(formData as any).direccion || (formData as any).nombre}
          />
          {errors.mapa && (
            <p className="text-red-500 text-xs mt-3">Debes marcar un punto en el mapa antes de guardar.</p>
          )}
        </section>

        {/* Section 4: Image Gallery */}
        <section id="seccion-galeria" className="scroll-mt-24">
          <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <span className="w-8 h-8 rounded-full bg-[#d4a84b]/20 text-[#d4a84b] flex items-center justify-center text-sm font-bold">4</span>
            Galería de Imágenes
          </h3>

          {/* Dropzone */}
          <div
            onDragEnter={handleDrag} onDragLeave={handleDrag} onDragOver={handleDrag} onDrop={handleDrop}
            className={`relative border-2 border-dashed rounded-lg p-6 sm:p-8 text-center transition-colors ${dragActive ? "border-[#10b981] bg-[#10b981]/5" : "border-gray-300 hover:border-gray-400"}`}
          >
            <input
              type="file" multiple accept="image/*" onChange={handleFileSelect}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              aria-label="Seleccionar imágenes"
            />
            <div className="flex flex-col items-center gap-2">
              <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center">
                <Upload className="h-6 w-6 text-gray-400" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-700">Arrastra y suelta imágenes aquí</p>
                <p className="text-xs text-gray-500 mt-1">o haz clic para seleccionar archivos</p>
              </div>
            </div>
          </div>

          {/* GALERÍA UNIFICADA */}
          {(existingImages.length > 0 || newImages.length > 0) && (
            <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">

              {/* 1. Renderizar imágenes que vienen de la Base de Datos */}
              {existingImages.map((img) => {
                const esPortada = isPortada(img.id_foto)
                return (
                  <div key={`existing-${img.id_foto}`} className={`relative group aspect-square rounded-lg overflow-hidden border shadow-sm transition-all ${esPortada ? "border-amber-400 ring-2 ring-amber-300" : "border-gray-200"}`}>
                    <img
                      src={getDriveImage(img.url_foto || img.url || "")}
                      alt="Imagen"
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
                          onClick={() => downloadSavedImage(getDriveImage(img.url_foto || img.url || ""), `atractivo-${img.id_foto}.jpg`)}
                          aria-label="Descargar imagen guardada"
                          title="Descargar imagen"
                          className="w-7 h-7 bg-white/90 text-gray-700 rounded-full flex items-center justify-center hover:bg-white transition-colors shadow-lg"
                        >
                          <Download className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeExistingImage(img.id_foto)}
                          className="w-7 h-7 bg-red-500 text-white rounded-full flex items-center justify-center hover:bg-red-600 transition-colors shadow-lg"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => togglePortada(img.id_foto)}
                        className={`flex items-center gap-1 text-[10px] font-semibold px-2 py-1 rounded-full shadow transition ${esPortada ? "bg-amber-500 text-white" : "bg-white/90 text-gray-700 hover:bg-amber-100"}`}
                      >
                        <Star className={`h-3 w-3 ${esPortada ? "fill-white" : "text-amber-500"}`} />
                        {esPortada ? "Portada" : "Hacer portada"}
                      </button>
                    </div>
                  </div>
                )
              })}

              {/* 2. Renderizar imágenes nuevas a subir */}
              {newImages.map((image, index) => {
                return (
                  <div key={`new-${image.id}-${index}`} className="relative group aspect-square rounded-lg overflow-hidden border-2 border-[#10b981] shadow-sm transition-all">
                    <div className="absolute top-1 left-1 bg-[#10b981] text-white text-[10px] font-bold px-2 py-0.5 rounded-sm z-10">
                      NUEVA
                    </div>
                    <img
                      src={image.preview}
                      alt={`Preview nueva ${index + 1}`}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-black/40 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity flex flex-col items-end justify-between p-2">
                      <button
                        type="button"
                        onClick={() => removeNewImage(image.id)}
                        className="w-7 h-7 bg-red-500 text-white rounded-full flex items-center justify-center hover:bg-red-600 transition-colors shadow-lg"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
          <div className="mt-1">
            <FieldError name="__galeria__" fallback="" />
          </div>
        </section>

        {/* Form Actions */}
        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3 sm:gap-4 pt-6 border-t border-gray-200">
          <Button type="button" variant="outline" onClick={onBack} className="w-full sm:w-auto">Cancelar</Button>
          <Button type="submit" disabled={isSubmitting} className="bg-[#10b981] hover:bg-[#059669] text-white sm:min-w-[140px] w-full sm:w-auto">
            {isSubmitting ? (
              <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Guardando...</>
            ) : (
              <><ImageIcon className="mr-2 h-4 w-4" /> {attraction ? "Actualizar" : "Crear Atractivo"}</>
            )}
          </Button>
        </div>
      </form>
    </div>
  )
}