"use client"

import { useState, useEffect } from "react"
import { Loader2, Save, Settings, Hash, ArrowLeft, Palette, User, Phone, Mail, Star, FileText, Award, Briefcase, Users } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { motion } from "framer-motion"
import { useAlert } from "@/components/global-alert"
import { useConfirmation } from "@/components/confirmacion-alert"
import { ordenarPublicoDirigido } from "@/lib/catalogs"
import { aplicarErroresBackend, traducirMensajeServidor } from "@/lib/form-errors"
import type { CulturalService, ArtisticArea, ProfileTypeSc } from "@/lib/cultural-services"
import type { CatalogItem } from "@/lib/catalogs"
import { GaleriaForm, type ImageFile } from "../prestadores_servicios/components/galeria-form"

type FormState = {
  id_servicio_cultural: string
  id_area_artistica: string
  id_tipo_perfil_sc: string
  nombre_artistico: string
  telefono: string
  correo: string
  contacto: string
  biografia: string
  id_publico_dirigido: string
  reconocimientos: string
  nit: string
}

const emptyForm: FormState = {
  id_servicio_cultural: "", id_area_artistica: "", id_tipo_perfil_sc: "", nombre_artistico: "", telefono: "", correo: "",
  contacto: "", biografia: "", id_publico_dirigido: "", reconocimientos: "",
  nit: ""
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
    id_publico_dirigido: publicoId !== null && publicoId !== undefined ? String(publicoId) : "",
    reconocimientos: initialData.reconocimientos || "",
    nit: initialData.nit !== null && initialData.nit !== undefined ? String(initialData.nit) : "",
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
  const [charCount, setCharCount] = useState(() => initialData?.biografia?.length ?? 0)

  // Galería múltiple (igual que Atractivos/Hoteles): nuevas + existentes + portada.
  const [newImages, setNewImages] = useState<ImageFile[]>([])
  const [existingImages, setExistingImages] = useState<any[]>([])
  const [fotosAEliminar, setFotosAEliminar] = useState<number[]>([])
  const [portadaId, setPortadaId] = useState<number | null>(() => {
    const fotos = initialData?.fotos ?? []
    const portada = fotos.find((f: any) => f?.is_portada)
    const id = portada ? Number((portada as any).id_foto ?? (portada as any).id) : NaN
    return Number.isFinite(id) ? id : null
  })

  useEffect(() => {
    const fotos = initialData?.fotos ?? []
    if (fotos.length > 0) {
      setExistingImages(fotos)
    } else if (initialData?.url_foto) {
      // Solo hay portada top-level: se sintetiza para mostrarla y poder reemplazarla.
      setExistingImages([{ id_foto: -1, url_foto: initialData.url_foto, is_portada: true }])
      setPortadaId(-1)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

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
    if (!form.id_tipo_perfil_sc) marcar("id_tipo_perfil_sc", "Tipo de servicio")
    if (!form.contacto.trim()) marcar("contacto", "Nombre de contacto")
    if (!form.telefono.trim()) marcar("telefono", "Teléfono")
    if (!form.correo.trim()) {
      marcar("correo", "Correo electrónico")
    } else if (!/^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/.test(form.correo.trim())) {
      marcar("correo", "Correo electrónico (formato inválido)")
    }
    if (!form.biografia.trim()) marcar("biografia", "Biografía")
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
      formData.append(key, form[key as keyof FormState] as string)
    })

    // Galería múltiple (translateServiceForm los mapea a fotos[]/nuevas_fotos[]).
    newImages.forEach((img) => formData.append("imageFiles", img.file))
    fotosAEliminar.forEach((id) => formData.append("fotosAEliminar", String(id)))
    if (portadaId !== null) formData.append("id_foto_portada", String(portadaId))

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
          id_tipo_servicio: "Tipo de servicio", nombre: "Nombre artístico",
          telefono: "Teléfono", correo: "Correo", contacto: "Contacto",
          biografia: "Biografía", reconocimientos: "Reconocimientos",
          id_area_artistica: "Área artística",
          id_publico_dirigido: "Público objetivo",
          fotos: "Foto", nit: "NIT",
        },
        elementos: {
          nombre_artistico: "nombre_artistico",
          id_area_artistica: "campo-area-artistica",
          id_tipo_perfil_sc: "campo-tipo-servicio",
          id_publico_dirigido: "campo-publico-objetivo",
          contacto: "contacto", telefono: "telefono", correo: "correo",
          biografia: "biografia",
          reconocimientos: "reconocimientos", nit: "nit",
        },
      })
      if (!aplicado) showAlert("error", "Error al guardar", traducirMensajeServidor((err as Error)?.message || "Ocurrió un error al guardar el servicio cultural."))
    } finally {
      setIsSubmitting(false)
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
              <Palette className="h-7 w-7" />
              {initialData ? "Editar Ficha Cultural" : "Nuevo Servicio Cultural"}
            </h2>
            <p className="text-white/80">
              {initialData
                ? "Modifica la información artística y de contacto"
                : "Registra un nuevo actor cultural en el directorio"}
            </p>
          </div>
          <Button type="button" onClick={onBack} className="bg-white/10 hover:bg-white/20 text-white rounded-xl shrink-0 self-start sm:self-center">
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
            <motion.div variants={item} className="w-full min-w-0 space-y-2" id="campo-tipo-servicio">
              <Label htmlFor="id_tipo_perfil_sc" className="flex items-center gap-1.5 text-sm font-medium">
                <Briefcase className="h-4 w-4 text-[#6b1d1d]" /> Tipo de Servicio
                <span className="text-red-500">*</span>
              </Label>
              <div className="flex w-full gap-2">
                <Select
                  value={form.id_tipo_perfil_sc || undefined}
                  onValueChange={(val) => updateField("id_tipo_perfil_sc", val)}
                >
                  <SelectTrigger className={`h-12 w-full flex-1 min-w-0 rounded-xl bg-white ${errors.id_tipo_perfil_sc ? "border-red-500" : ""}`}>
                    <SelectValue placeholder="Seleccione un tipo de servicio" />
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

        {/* 4. GALERÍA DE FOTOS */}
        <GaleriaForm
          newImages={newImages}
          setNewImages={setNewImages}
          existingImages={existingImages}
          setExistingImages={setExistingImages}
          fotosAEliminar={fotosAEliminar}
          setFotosAEliminar={setFotosAEliminar}
          portadaId={portadaId}
          setPortadaId={setPortadaId}
        />

        {/* ACCIONES */}
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 sm:gap-4">
          <Button type="button" variant="outline" onClick={onBack} className="w-full sm:w-auto">
            Cancelar
          </Button>
          <Button
            type="submit"
            disabled={isSubmitting}
            className="bg-green-600 hover:bg-green-700 text-white rounded-xl px-6 w-full sm:w-auto"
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