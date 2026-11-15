"use client"

import { useState, useEffect, useCallback } from "react"
import { Loader2, Save, Settings, Hash, Upload, X, ArrowLeft, ImageIcon, Palette, User, Phone, Mail, Star, FileText, Award, Briefcase, Users } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { motion } from "framer-motion"
import { useAlert } from "@/components/global-alert"
import { useConfirmation } from "@/components/confirmacion-alert"
import { ordenarPublicoDirigido } from "@/lib/catalogs"
import { aplicarErroresBackend } from "@/lib/form-errors"
import type { CulturalService, ArtisticArea, ProfileTypeSc } from "@/lib/cultural-services"
import type { CatalogItem } from "@/lib/catalogs"
import { gdriveUrl } from "@/lib/events"

type FormState = {
  id_servicio_cultural: string
  id_area_artistica: string
  id_tipo_perfil_sc: string
  nombre_artistico: string
  telefono: string
  correo: string
  contacto: string
  biografia: string
  tipo_servicio: string
  id_publico_dirigido: string
  reconocimientos: string
  nit: string
  fotoFile: File | null
  fotoUrlExistente: string
  previewUrl: string | null
}

const emptyForm: FormState = {
  id_servicio_cultural: "", id_area_artistica: "", id_tipo_perfil_sc: "", nombre_artistico: "", telefono: "", correo: "",
  contacto: "", biografia: "", tipo_servicio: "", id_publico_dirigido: "", reconocimientos: "",
  nit: "", fotoFile: null, fotoUrlExistente: "", previewUrl: null
}

/** Construye el estado inicial del formulario desde el detalle (edición) o vacío (nuevo). */
function toFormState(initialData: CulturalService | null, nextId?: number): FormState {
  if (!initialData) {
    return { ...emptyForm, id_servicio_cultural: nextId !== undefined ? String(nextId) : "" }
  }
  const areaId =
    initialData.id_area_artistica ?? initialData.area_artistica?.id_area_artistica ?? null
  const perfilId =
    initialData.id_tipo_perfil_sc ?? initialData.id_tipo_servicio ?? initialData.tipo_servicio?.id_tipo_servicio ?? null
  const publicoId =
    initialData.id_publico_dirigido ?? initialData.publico_dirigido?.id_publico_dirigido ?? null
  return {
    id_servicio_cultural: String(initialData.id_servicio_cultural ?? ""),
    id_area_artistica: areaId !== null && areaId !== undefined ? String(areaId) : "",
    id_tipo_perfil_sc: perfilId !== null && perfilId !== undefined ? String(perfilId) : "",
    nombre_artistico: initialData.nombre_artistico ?? initialData.nombre ?? "",
    telefono: initialData.telefono !== null && initialData.telefono !== undefined ? String(initialData.telefono) : "",
    correo: initialData.correo ?? "",
    contacto: initialData.contacto ?? "",
    biografia: initialData.biografia ?? "",
    tipo_servicio: initialData.tipo_servicio_nombre || "",
    id_publico_dirigido: publicoId !== null && publicoId !== undefined ? String(publicoId) : "",
    reconocimientos: initialData.reconocimientos || "",
    nit: initialData.nit !== null && initialData.nit !== undefined ? String(initialData.nit) : "",
    fotoFile: null,
    fotoUrlExistente: initialData.url_foto || "",
    previewUrl: null,
  }
}

interface CulturalServiceFormProps {
  initialData: CulturalService | null
  areas: ArtisticArea[]
  profiles: ProfileTypeSc[]
  publicos: CatalogItem[]
  nextId?: number
  existingIds?: (number | string)[]
  onSave: (formData: FormData) => Promise<void>
  onBack: () => void
  onManageAreas: () => void
  onManageProfiles: () => void
}

export function CulturalServiceForm({
  initialData,
  areas,
  profiles,
  publicos,
  nextId,
  existingIds,
  onSave,
  onBack,
  onManageAreas,
  onManageProfiles,
}: CulturalServiceFormProps) {
  // El formulario se monta ya con el registro a editar (o null al crear):
  // inicializar el estado en el montaje para que los selects muestren el
  // valor guardado desde la primera pintura. El efecto re-sincroniza si
  // cambian los props.
  const [form, setForm] = useState<FormState>(() => toFormState(initialData, nextId))
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errors, setErrors] = useState<Record<string, boolean>>({})
  const [dragActive, setDragActive] = useState(false)
  const [charCount, setCharCount] = useState(() => initialData?.biografia?.length ?? 0)

  const { showAlert } = useAlert()
  const { confirm } = useConfirmation()

  const isEditing = !!initialData

  // El form se monta con key por registro (ver page.tsx): initialData no
  // cambia sin remontar. Cuando el barrido de IDs termina y llega un nuevo
  // `nextId`, solo se actualiza el consecutivo sin borrar lo digitado.
  useEffect(() => {
    if (!initialData && nextId !== undefined) {
      setForm((prev) => ({ ...prev, id_servicio_cultural: String(nextId) }))
    }
  }, [nextId]) // eslint-disable-line react-hooks/exhaustive-deps

  // Si el valor guardado no está en el catálogo (dato antiguo), se muestra
  // igual para no dejar el campo aparentemente vacío al editar.
  const areaFueraDeLista = form.id_area_artistica !== "" && !areas.some((a) => String(a.id) === form.id_area_artistica)
  const perfilFueraDeLista = form.id_tipo_perfil_sc !== "" && !profiles.some((p) => String(p.id) === form.id_tipo_perfil_sc)
  const publicoFueraDeLista = form.id_publico_dirigido !== "" && !(publicos ?? []).some((p) => String(p.id) === form.id_publico_dirigido)

  const updateField = (field: keyof FormState, value: any) => {
    setForm((prev) => ({ ...prev, [field]: value }))
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: false }))
    if (field === "biografia") setCharCount(value.length)
  }

  // --- LÓGICA DE DRAG & DROP (1 Sola Imagen) ---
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

    const file = e.dataTransfer.files?.[0]
    if (file && file.type.startsWith("image/")) {
      handleImageSelection(file)
    } else if (file) {
      showAlert("warning", "Formato inválido", "Solo se permiten archivos de imagen.")
    }
  }, [showAlert])

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) handleImageSelection(file)
  }

  const handleImageSelection = (file: File) => {
    if (file.size > 5 * 1024 * 1024) {
      showAlert("warning", "Imagen muy pesada", "La foto del artista no puede superar los 5 MB.")
      return
    }
    if (form.previewUrl) URL.revokeObjectURL(form.previewUrl)
    setForm(prev => ({
      ...prev,
      fotoFile: file,
      previewUrl: URL.createObjectURL(file)
    }))
  }

  const removeImage = () => {
    if (form.previewUrl) URL.revokeObjectURL(form.previewUrl)
    setForm(prev => ({ ...prev, fotoFile: null, previewUrl: null, fotoUrlExistente: "" }))
  }

  // --- VALIDACIÓN Y ENVÍO ---
  const validateForm = () => {
    const newErrors: Record<string, boolean> = {}
    const detalle: string[] = []
    const marcar = (key: string, etiqueta: string) => {
      newErrors[key] = true
      detalle.push(etiqueta)
    }
    if (!form.nombre_artistico.trim()) marcar("nombre_artistico", "Nombre artístico")
    if (!form.id_area_artistica) marcar("id_area_artistica", "Área artística")
    if (!form.id_tipo_perfil_sc) marcar("id_tipo_perfil_sc", "Tipo de perfil")
    if (!form.contacto.trim()) marcar("contacto", "Nombre de contacto")
    if (!form.telefono.trim()) marcar("telefono", "Teléfono")
    if (!form.correo.trim()) {
      marcar("correo", "Correo electrónico")
    } else if (!/^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/.test(form.correo.trim())) {
      marcar("correo", "Correo electrónico (formato inválido)")
    }
    if (!form.biografia.trim()) marcar("biografia", "Biografía")
    if (!form.tipo_servicio.trim()) marcar("tipo_servicio", "Tipo de servicio")
    if (!form.id_publico_dirigido) marcar("id_publico_dirigido", "Público objetivo")

    setErrors(newErrors)

    const isValid = Object.keys(newErrors).length === 0
    if (!isValid) {
      showAlert("warning", "Campos obligatorios", `Completa o corrige: ${detalle.join(" • ")}.`)
    }
    return isValid
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validateForm()) return

    if (initialData) {
      const seguro = await confirm({
        title: "Actualizar Ficha Cultural",
        message: "Se guardarán todos los cambios realizados.",
        confirmText: "Actualizar",
        cancelText: "Cancelar",
        variant: "warning",
      })
      if (!seguro) return
    }

    setIsSubmitting(true)
    const formData = new FormData()
    Object.keys(form).forEach(key => {
      if (!['fotoFile', 'fotoUrlExistente', 'previewUrl'].includes(key)) {
        formData.append(key, form[key as keyof FormState] as string)
      }
    })

    if (form.fotoFile) {
      formData.append("url_foto", form.fotoFile)
    } else if (form.fotoUrlExistente) {
      formData.append("url_foto", form.fotoUrlExistente)
    }

    try {
      await onSave(formData)
    } catch (err) {
      // Errores 400 de Laravel: marcar el campo exacto (réplica de Prestadores/Eventos).
      // La página re-lanza `fields`; si los hay, se consumen aquí sin duplicar alerta.
      const aplicado = aplicarErroresBackend(err, {
        setErrors,
        showAlert,
        mapaClaves: {
          id_servicio_cultural: "id_servicio_cultural",
          id_tipo_servicio: "id_tipo_perfil_sc",
          nombre: "nombre_artistico",
          telefono: "telefono", correo: "correo", contacto: "contacto",
          biografia: "biografia", reconocimientos: "reconocimientos",
          id_area_artistica: "id_area_artistica",
          id_publico_dirigido: "id_publico_dirigido",
          nit: "nit",
        },
        etiquetas: {
          id_servicio_cultural: "ID",
          id_tipo_servicio: "Tipo de perfil", nombre: "Nombre artístico",
          telefono: "Teléfono", correo: "Correo", contacto: "Contacto",
          biografia: "Biografía", reconocimientos: "Reconocimientos",
          id_area_artistica: "Área artística",
          id_publico_dirigido: "Público objetivo",
          fotos: "Foto", nit: "NIT",
        },
        elementos: {
          nombre_artistico: "nombre_artistico",
          id_area_artistica: "campo-area-artistica",
          id_tipo_perfil_sc: "campo-tipo-perfil",
          id_publico_dirigido: "campo-publico-objetivo",
          contacto: "contacto", telefono: "telefono", correo: "correo",
          tipo_servicio: "tipo_servicio", biografia: "biografia",
          reconocimientos: "reconocimientos", nit: "nit",
        },
      })
      if (!aplicado) showAlert("error", "Error al guardar", (err as Error)?.message || "Ocurrió un error al guardar el servicio cultural.")
    } finally {
      setIsSubmitting(false)
    }
  }

  // Centralizado en lib/events (Drive o almacenamiento del backend).
  const getDriveImage = (url: string) => gdriveUrl(url, "w800")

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
        <div className="flex justify-between items-center relative z-10">
          <div>
            <h2 className="text-3xl font-bold text-white flex items-center gap-2">
              <Palette className="h-7 w-7" />
              {initialData ? "Editar Ficha Cultural" : "Nuevo Servicio Cultural"}
            </h2>
            <p className="text-white/80">
              {initialData
                ? "Modifica la información artística y de contacto"
                : "Registra un nuevo actor cultural en el directorio"}
            </p>
          </div>
          <Button type="button" onClick={onBack} className="bg-white/10 hover:bg-white/20 text-white rounded-xl">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Volver
          </Button>
        </div>
      </div>

      <form onSubmit={handleSubmit} noValidate className="p-6 space-y-8">

        {/* 1. INFORMACIÓN ARTÍSTICA */}
        <motion.section
          variants={container}
          initial="hidden"
          animate="show"
          className="bg-white p-6 rounded-2xl border shadow-sm"
        >
          <div className="flex items-center gap-3 mb-4">
            <span className="w-8 h-8 rounded-full bg-[#d4a84b]/20 text-[#d4a84b] flex items-center justify-center text-sm font-bold">1</span>
            <h3 className="text-lg font-semibold">Información Artística</h3>
          </div>
          <p className="text-sm text-gray-500 mb-6">
            Completa la información artística del actor cultural
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <motion.div variants={item} className="space-y-2 md:col-span-2">
              <Label htmlFor="nombre_artistico" className="flex items-center gap-1.5 text-sm font-medium">
                <Star className="h-4 w-4 text-[#6b1d1d]" />
                Nombre Artístico / Colectivo <span className="text-red-500">*</span>
              </Label>
              <Input
                id="nombre_artistico"
                value={form.nombre_artistico}
                onChange={(e) => updateField("nombre_artistico", e.target.value)}
                placeholder="Ej: Colectivo Teatral Sogamoso"
                className={`h-11 rounded-xl placeholder:text-gray-300 ${errors.nombre_artistico ? "border-red-500" : ""}`}
              />
            </motion.div>


            {/* Área Artística */}
            <motion.div variants={item} className="w-full min-w-0 space-y-2" id="campo-area-artistica">
              <Label htmlFor="id_area_artistica" className="flex items-center gap-1.5 text-sm font-medium">
                <Palette className="h-4 w-4 text-[#6b1d1d]" />
                Área Artística <span className="text-red-500">*</span>
              </Label>

              <div className="flex w-full gap-2">
                <Select
                  value={form.id_area_artistica || undefined}
                  onValueChange={(val) => updateField("id_area_artistica", val)}
                >
                  <SelectTrigger className={`h-12 w-full flex-1 min-w-0 rounded-xl bg-white ${errors.id_area_artistica ? "border-red-500" : ""}`}>
                    <SelectValue placeholder="Seleccione un área artística" />
                  </SelectTrigger>

                  <SelectContent>
                    {areaFueraDeLista && (
                      <SelectItem value={form.id_area_artistica}>
                        Actual: {form.id_area_artistica}
                      </SelectItem>
                    )}
                    {areas.map((a) => (
                      <SelectItem key={a.id} value={String(a.id)}>
                        {a.nombre}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={onManageAreas}
                  className="h-9 w-9 shrink-0 rounded-xl cursor-pointer"
                >
                  <Settings className="size-4 text-gray-500" />
                </Button>
              </div>
            </motion.div>

            {/* Tipo de Perfil */}
            <motion.div variants={item} className="w-full min-w-0 space-y-2" id="campo-tipo-perfil">
              <Label htmlFor="id_tipo_perfil_sc" className="flex items-center gap-1.5 text-sm font-medium">
                <Briefcase className="h-4 w-4 text-[#6b1d1d]" />
                Tipo de Perfil <span className="text-red-500">*</span>
              </Label>

              <div className="flex w-full gap-2">
                <Select
                  value={form.id_tipo_perfil_sc || undefined}
                  onValueChange={(val) => updateField("id_tipo_perfil_sc", val)}
                >
                  <SelectTrigger className={`h-12 w-full flex-1 min-w-0 rounded-xl bg-white ${errors.id_tipo_perfil_sc ? "border-red-500" : ""}`}>
                    <SelectValue placeholder="Seleccione un tipo de perfil" />
                  </SelectTrigger>

                  <SelectContent>
                    {perfilFueraDeLista && (
                      <SelectItem value={form.id_tipo_perfil_sc}>
                        Actual: {form.id_tipo_perfil_sc}
                      </SelectItem>
                    )}
                    {profiles.map((p) => (
                      <SelectItem key={p.id} value={String(p.id)}>
                        {p.nombre}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={onManageProfiles}
                  className="h-9 w-9 shrink-0 rounded-xl cursor-pointer"
                >
                  <Settings className="size-4 text-gray-500" />
                </Button>
              </div>
            </motion.div>


            <motion.div variants={item} className="space-y-2 md:col-span-2">
              <Label htmlFor="biografia" className="flex items-center gap-1.5 text-sm font-medium">
                <FileText className="h-4 w-4 text-[#6b1d1d]" /> Biografía / Trayectoria <span className="text-red-500">*</span>
              </Label>
              <Textarea
                id="biografia"
                value={form.biografia}
                onChange={(e) => updateField("biografia", e.target.value)}
                placeholder="Describe los años de experiencia, influencia artística, etc."
                rows={4}
                className={`rounded-xl resize-none placeholder:text-gray-300 ${errors.biografia ? "border-red-500" : ""}`}
              />
            </motion.div>
          </div>
        </motion.section>

        {/* 2. CONTACTO ADMINISTRATIVO */}
        <motion.section
          variants={container}
          initial="hidden"
          animate="show"
          className="bg-white p-6 rounded-2xl border shadow-sm"
        >
          <div className="flex items-center gap-3 mb-4">
            <span className="w-8 h-8 rounded-full bg-[#d4a84b]/20 text-[#d4a84b] flex items-center justify-center text-sm font-bold">2</span>
            <h3 className="text-lg font-semibold">Contacto Administrativo</h3>
          </div>
          <p className="text-sm text-gray-500 mb-6">
            Datos de contacto administrativo del artista o colectivo
          </p>
          <div className="grid md:grid-cols-3 gap-4">
            <motion.div variants={item} className="space-y-2">
              <Label htmlFor="contacto" className="flex items-center gap-1.5 text-sm font-medium">
                <User className="h-4 w-4 text-[#6b1d1d]" /> Nombre de Contacto <span className="text-red-500">*</span>
              </Label>
              <Input id="contacto" value={form.contacto} onChange={(e) => updateField("contacto", e.target.value)} placeholder="Nombre del representante" className={`h-11 rounded-xl placeholder:text-gray-300 ${errors.contacto ? "border-red-500" : ""}`} />
            </motion.div>
            <motion.div variants={item} className="space-y-2">
              <Label htmlFor="telefono" className="flex items-center gap-1.5 text-sm font-medium">
                <Phone className="h-4 w-4 text-[#6b1d1d]" /> Teléfono (Solo números) <span className="text-red-500">*</span>
              </Label>
              <Input id="telefono" value={form.telefono} onChange={(e) => updateField("telefono", e.target.value.replace(/\D/g, ""))} placeholder="3001234567" className={`h-11 rounded-xl placeholder:text-gray-300 ${errors.telefono ? "border-red-500" : ""}`} />
            </motion.div>
            <motion.div variants={item} className="space-y-2">
              <Label htmlFor="correo" className="flex items-center gap-1.5 text-sm font-medium">
                <Mail className="h-4 w-4 text-[#6b1d1d]" /> Correo Electrónico <span className="text-red-500">*</span>
              </Label>
              <Input id="correo" type="email" value={form.correo} onChange={(e) => updateField("correo", e.target.value)} placeholder="correo@ejemplo.com" className={`h-11 rounded-xl placeholder:text-gray-300 ${errors.correo ? "border-red-500" : ""}`} />
            </motion.div>
            <motion.div variants={item} className="space-y-2">
              <Label htmlFor="nit" className="flex items-center gap-1.5 text-sm font-medium">
                <Hash className="h-4 w-4 text-[#6b1d1d]" /> NIT
              </Label>
              <Input id="nit" value={form.nit} onChange={(e) => updateField("nit", e.target.value.replace(/\D/g, ""))} placeholder="Ej: 900123456" className="h-11 rounded-xl placeholder:text-gray-300" />
            </motion.div>
          </div>
        </motion.section>

        {/* 3. SERVICIOS Y REDES */}
        <motion.section
          variants={container}
          initial="hidden"
          animate="show"
          className="bg-white p-6 rounded-2xl border shadow-sm"
        >
          <div className="flex items-center gap-3 mb-4">
            <span className="w-8 h-8 rounded-full bg-[#d4a84b]/20 text-[#d4a84b] flex items-center justify-center text-sm font-bold">3</span>
            <h3 className="text-lg font-semibold">Servicios y Reconocimientos</h3>
          </div>
          <p className="text-sm text-gray-500 mb-6">
            Servicios ofrecidos, público objetivo y reconocimientos
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <motion.div variants={item} className="space-y-2">
              <Label htmlFor="tipo_servicio" className="flex items-center gap-1.5 text-sm font-medium">
                <Briefcase className="h-4 w-4 text-[#6b1d1d]" /> Tipo de Servicio Ofrecido
                <span className="text-red-500">*</span>
              </Label>
              <Input id="tipo_servicio" value={form.tipo_servicio}
                onChange={(e) => updateField("tipo_servicio", e.target.value)}
                placeholder="Ej: Muralismo, Talleres, Conciertos"
                className={`h-9 rounded-xl placeholder:text-gray-300 ${errors.tipo_servicio ? "border-red-500" : ""}`} />
            </motion.div>

            <motion.div variants={item} className="w-full min-w-0 space-y-2" id="campo-publico-objetivo">
              <Label htmlFor="id_publico_dirigido" className="flex items-center gap-1.5 text-sm font-medium">
                <Users className="h-4 w-4 text-[#6b1d1d]" />
                Público Objetivo
                <span className="text-red-500">*</span>
              </Label>

              <Select
                value={form.id_publico_dirigido || undefined}
                onValueChange={(val) => updateField("id_publico_dirigido", val)}
              >
                <SelectTrigger className={`h-12 w-full rounded-xl bg-white ${errors.id_publico_dirigido ? "border-red-500" : ""}`}>
                  <SelectValue placeholder="Seleccione el público objetivo" />
                </SelectTrigger>

                <SelectContent>
                  {publicoFueraDeLista && (
                    <SelectItem value={form.id_publico_dirigido}>
                      Actual: {form.id_publico_dirigido}
                    </SelectItem>
                  )}

                  {ordenarPublicoDirigido(publicos).map((p) => (
                    <SelectItem key={p.id} value={String(p.id)}>
                      {p.nombre}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </motion.div>

            <motion.div variants={item} className="space-y-2 md:col-span-2">
              <Label htmlFor="reconocimientos" className="flex items-center gap-1.5 text-sm font-medium">
                <Award className="h-4 w-4 text-[#6b1d1d]" /> Reconocimientos (Opcional)
              </Label>
              <Textarea id="reconocimientos" value={form.reconocimientos} onChange={(e) => updateField("reconocimientos", e.target.value)} rows={2} placeholder="Premios ganados, becas..." className="rounded-xl resize-none placeholder:text-gray-300" />
            </motion.div>
          </div>
        </motion.section>

        {/* 4. FOTO DEL ARTISTA O LOGO */}
        <motion.section
          variants={container}
          initial="hidden"
          animate="show"
          className="bg-white p-6 rounded-2xl border shadow-sm"
        >
          <div className="flex items-center gap-3 mb-4">
            <span className="w-8 h-8 rounded-full bg-[#d4a84b]/20 text-[#d4a84b] flex items-center justify-center text-sm font-bold">4</span>
            <h3 className="text-lg font-semibold">Foto del Artista o Logo</h3>
          </div>
          <p className="text-sm text-gray-500 mb-5">
            Sube la foto del artista o el logo del colectivo. Solo imágenes de máx 5 MB.
          </p>
          <div className="grid gap-6 md:grid-cols-2">
            {/* Dropzone */}
            <div
              onDragEnter={handleDrag} onDragLeave={handleDrag} onDragOver={handleDrag} onDrop={handleDrop}
              className={`relative border-2 border-dashed rounded-lg p-8 text-center transition-colors flex flex-col items-center justify-center min-h-[200px] ${dragActive ? "border-[#10b981] bg-[#10b981]/5" : "border-gray-300 hover:border-gray-400"}`}
            >
              <input type="file" accept="image/*" onChange={handleFileSelect} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
              <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center mb-3">
                <Upload className="h-6 w-6 text-gray-400" />
              </div>
              <p className="text-sm font-medium text-gray-700">Arrastra y suelta una imagen aquí</p>
              <p className="text-xs text-gray-500 mt-1">o haz clic para buscar en tu equipo</p>
            </div>

            {/* Preview Area */}
            <div className="border border-gray-200 rounded-lg p-4 bg-slate-50 flex items-center justify-center min-h-[200px]">
              {(form.previewUrl || form.fotoUrlExistente) ? (
                <div className="relative group w-full h-full max-h-[250px] rounded-lg overflow-hidden shadow-sm">
                  {form.previewUrl && <div className="absolute top-2 left-2 bg-[#10b981] text-white text-[10px] font-bold px-2 py-0.5 rounded-sm z-10">NUEVA</div>}
                  {!form.previewUrl && form.fotoUrlExistente && <div className="absolute top-2 left-2 bg-gray-700 text-white text-[10px] font-bold px-2 py-0.5 rounded-sm z-10">GUARDADA</div>}
                  <img
                    src={form.previewUrl || getDriveImage(form.fotoUrlExistente)}
                    alt="Foto del artista (url_foto)"
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                    onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none" }}
                  />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <button type="button" onClick={removeImage} className="bg-red-500 text-white rounded-full p-2 hover:bg-red-600 transition-colors shadow-lg">
                      <X className="h-5 w-5" />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="text-center text-gray-400">
                  <ImageIcon className="h-10 w-10 mx-auto mb-2 opacity-50" />
                  <p className="text-sm font-medium">Sin imagen</p>
                  <p className="text-xs mt-1">No hay foto cargada desde la API</p>
                </div>
              )}
            </div>
          </div>
        </motion.section>

        {/* ACCIONES */}
        <div className="flex justify-end gap-4">
          <Button type="button" variant="outline" onClick={onBack}>
            Cancelar
          </Button>
          <Button
            type="submit"
            disabled={isSubmitting}
            className="bg-green-600 hover:bg-green-700 text-white rounded-xl px-6"
          >
            {isSubmitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4 mr-2" />
            )}
            {initialData ? "Actualizar" : "Guardar"}
          </Button>
        </div>
      </form>
    </div>
  )
}