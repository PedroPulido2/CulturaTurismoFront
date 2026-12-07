"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Loader2, ArrowLeft, Save, Utensils, MapPin, User, Users, Phone, Mail, MessageCircle, Instagram, Facebook, Globe, ChefHat, Clock } from "lucide-react"
import { GaleriaForm, type ImageFile } from "../components/galeria-form"
import { InteractiveMapPicker, type Coordinates } from "@/app/(admin)/vista_admin/components/interactive-map-picker"
import { extractCoords } from "@/lib/coordenadas"
import type { Restaurante, TipoCocina } from "../types"
import { fetchTiposCocina } from "../controlador-general"
import { motion } from "framer-motion"
import { useAlert } from "@/components/global-alert"
import { useConfirmation } from "@/components/confirmacion-alert"
import { aplicarErroresBackend, traducirMensajeServidor } from "@/lib/form-errors"

interface RestauranteFormProps {
    restaurante?: (Restaurante & { fotosOriginales?: any[] }) | null
    nextIdNum?: string
    existingIds?: (string | number)[]
    onBack: () => void
    onSave: (data: Partial<Restaurante> & {
        imageFiles?: File[]
        fotosAEliminar?: number[]
        id_foto_portada?: number | null
        latitud?: number | null
        longitud?: number | null
        pkId?: string
    }) => Promise<void>
}

export function RestauranteForm({ restaurante, nextIdNum, existingIds, onBack, onSave }: RestauranteFormProps) {
    const { showAlert } = useAlert()
    const { confirm } = useConfirmation()

    const [isSubmitting, setIsSubmitting] = useState(false)
    const [errors, setErrors] = useState<Record<string, boolean>>({})

    const [tiposCocina, setTiposCocina] = useState<TipoCocina[]>([])
    const [loadingTipos, setLoadingTipos] = useState(true)

    const [newImages, setNewImages] = useState<ImageFile[]>([])
    const [existingImages, setExistingImages] = useState<any[]>([])
    const [fotosAEliminar, setFotosAEliminar] = useState<number[]>([])
    const [portadaId, setPortadaId] = useState<number | null>(null)
    const [idNum, setIdNum] = useState(nextIdNum || "")

    useEffect(() => {
        if (!restaurante && nextIdNum) setIdNum(nextIdNum)
    }, [nextIdNum, restaurante])

    const [coords, setCoords] = useState<Coordinates | null>(
        () => extractCoords(restaurante) as Coordinates | null
    )

    useEffect(() => {
        fetchTiposCocina()
            .then(setTiposCocina)
            .catch((err) => console.error("Error al obtener tipos de cocina:", err))
            .finally(() => setLoadingTipos(false))
    }, [])

    useEffect(() => {
        if (restaurante?.fotosOriginales) {
            setExistingImages(restaurante.fotosOriginales)
            // Inicializar portada con la foto marcada como portada en la base de datos
            const portadaExistente = restaurante.fotosOriginales.find((f: any) => f.is_portada)
            setPortadaId(portadaExistente?.id_foto || portadaExistente?.id || null)
        }
    }, [restaurante])

    // Actualizar coordenadas cuando cambia el restaurante (lee top-level y direccion.{latitud,longitud})
    useEffect(() => {
        setCoords(extractCoords(restaurante) as Coordinates | null)
    }, [restaurante])

    const [data, setData] = useState({
        nombre: restaurante?.nombre || "",
        celular: restaurante?.telefono || "",
        correo: restaurante?.correo || "",
        direccion: restaurante?.direccion || "",
        id_tipo_cocina: restaurante?.id_tipo_cocina ? String(restaurante.id_tipo_cocina) : "",
        horarios: restaurante?.horarios || "",
        propietario: restaurante?.propietario || "",
        capacidad: restaurante?.capacidad !== null && restaurante?.capacidad !== undefined ? Number(restaurante.capacidad) : 0,
        platos_principales: restaurante?.platos_principales || "",
        instagram: restaurante?.instagram || "",
        facebook: restaurante?.facebook || "",
        whatsapp: restaurante?.whatsapp || "",
        web: restaurante?.web || "",
    })

    type DataKeys = keyof typeof data
    const setField = <K extends DataKeys>(key: K, value: typeof data[K]) => {
        setData((prev) => ({ ...prev, [key]: value }))
        if (errors[key]) setErrors((prev) => ({ ...prev, [key]: false }))
    }
    const getString = (key: DataKeys) => String(data[key] ?? "")
    const getNumber = (key: DataKeys) => {
        const val = data[key]
        if (val === null || val === undefined || val === "") return ""
        const num = Number(val)
        return isNaN(num) ? "" : num
    }

    const validate = () => {
        const e: Record<string, boolean> = {}
        if (!getString("nombre").trim()) e.nombre = true
        if (!getString("celular").trim()) e.celular = true
        if (!getString("direccion").trim()) e.direccion = true
        if (!getString("id_tipo_cocina").trim()) e.id_tipo_cocina = true
        if (!coords) e.ubicacion = true
        setErrors(e)
        const isValid = Object.keys(e).length === 0
        if (!isValid) {
            showAlert("warning", "Campos obligatorios", "Por favor completa todos los campos requeridos marcados en rojo, incluida la ubicación en el mapa.")
            if (e.ubicacion) {
                requestAnimationFrame(() => {
                    document.getElementById("mapa-ubicacion-restaurante")?.scrollIntoView({ behavior: "smooth", block: "center" })
                })
            }
        }
        return isValid
    }

    const resolvePortada = () => {
        if (portadaId === null) return {}
        return { id_foto_portada: portadaId }
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!validate()) return

        if (restaurante) {
            const isConfirmed = await confirm({
                title: "Actualizar restaurante",
                message: "Se guardarán todos los cambios realizados en el restaurante.",
                confirmText: "Actualizar",
                cancelText: "Cancelar",
                variant: "warning",
            })
            if (!isConfirmed) return
        }

        setIsSubmitting(true)
        try {
            await onSave({
                ...data,
                id_tipo_cocina: Number(data.id_tipo_cocina),
                categoria: "Restaurante" as const,
                ...(restaurante ? {} : { pkId: `REST-${idNum.trim().padStart(3, "0")}` }),
                latitud: coords?.lat ?? null,
                longitud: coords?.lng ?? null,
                imageFiles: newImages.map((img) => img.file),
                fotosAEliminar,
                ...resolvePortada(),
            } as any)
        } catch (err) {
            const aplicado = aplicarErroresBackend(err, {
                setErrors,
                showAlert,
                mapaClaves: {
                    nombre: "nombre", celular: "celular", correo: "correo",
                    direccion: "direccion", id_tipo_cocina: "id_tipo_cocina",
                    fotos: "__galeria__", "fotos.0": "__galeria__",
                    redes_sociales: "web", latitud: "ubicacion", longitud: "ubicacion",
                },
                etiquetas: {
                    nombre: "Nombre", celular: "Celular", correo: "Correo",
                    direccion: "Dirección", id_tipo_cocina: "Tipo de cocina",
                    fotos: "Galería", redes_sociales: "Redes sociales",
                    latitud: "Ubicación en el mapa", longitud: "Ubicación en el mapa",
                },
                elementos: {
                    ubicacion: "mapa-ubicacion-restaurante",
                    facebook: "restaurante-facebook", instagram: "restaurante-instagram",
                    web: "restaurante-web", whatsapp: "restaurante-whatsapp",
                },
            })
            if (!aplicado) showAlert("error", "Error al guardar", traducirMensajeServidor((err as Error)?.message || "Ocurrió un error al guardar el restaurante."))
        } finally {
            setIsSubmitting(false)
        }
    }

    const anim = {
        container: { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.08 } } },
        item: { hidden: { opacity: 0, y: 15 }, show: { opacity: 1, y: 0 } },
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
                            <Utensils className="h-7 w-7" />
                            {restaurante ? "Editar Restaurante" : "Nuevo Restaurante"}
                        </h2>
                        <p className="text-white/80 mt-1">Gestión profesional de la oferta gastronómica</p>
                    </div>
                    <Button type="button" onClick={onBack} className="bg-white/10 hover:bg-white/20 text-white rounded-xl shrink-0 self-start sm:self-center">
                        <ArrowLeft className="w-4 h-4 mr-2" />Volver
                    </Button>
                </div>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-8">

                {/* 1. INFORMACIÓN GENERAL */}
                <motion.section variants={anim.container} initial="hidden" animate="show" className="bg-white p-6 rounded-2xl border shadow-sm">
                    <div className="flex items-center gap-3 mb-4">
                        <span className="w-8 h-8 rounded-full bg-[#d4a84b]/20 text-[#d4a84b] flex items-center justify-center text-sm font-bold">1</span>
                        <h3 className="text-lg font-semibold">Información Comercial</h3>
                    </div>
                    <p className="text-sm text-gray-500 mb-6">Completa la información básica del establecimiento</p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <motion.div variants={anim.item} className="space-y-2">
                            <Label className="flex items-center gap-1.5 text-sm font-medium"><Utensils className="h-4 w-4 text-[#6b1d1d]" /> Nombre <span className="text-red-500">*</span></Label>
                            <Input placeholder="Restaurante La Casona" value={getString("nombre")} onChange={(e) => setField("nombre", e.target.value)} className={`h-11 rounded-xl placeholder:text-gray-300 ${errors.nombre ? "border-red-500" : ""}`} />
                        </motion.div>
                        <motion.div variants={anim.item} className="space-y-2">
                            <Label className="flex items-center gap-1.5 text-sm font-medium"><User className="h-4 w-4 text-[#6b1d1d]" /> Propietario / Representante</Label>
                            <Input placeholder="María Gómez" value={getString("propietario")} onChange={(e) => setField("propietario", e.target.value)} className="h-11 rounded-xl placeholder:text-gray-300" />
                        </motion.div>
                        <motion.div variants={anim.item} className="space-y-2">
                            <Label className="flex items-center gap-1.5 text-sm font-medium"><MapPin className="h-4 w-4 text-[#6b1d1d]" /> Dirección <span className="text-red-500">*</span></Label>
                            <Input placeholder="Cra 14 #12-30 Sogamoso" value={getString("direccion")} onChange={(e) => setField("direccion", e.target.value)} className={`h-11 rounded-xl placeholder:text-gray-300 ${errors.direccion ? "border-red-500" : ""}`} />
                        </motion.div>
                        <motion.div variants={anim.item} className="space-y-2">
                            <Label className="flex items-center gap-1.5 text-sm font-medium"><Users className="h-4 w-4 text-[#6b1d1d]" /> Capacidad (Personas)</Label>
                            <Input type="number" placeholder="50" value={getNumber("capacidad")} onChange={(e) => setField("capacidad", e.target.value ? Math.max(0, Number(e.target.value)) : 0)} className="h-11 rounded-xl placeholder:text-gray-300" />
                        </motion.div>
                    </div>
                </motion.section>

                {/* 2. GASTRONOMÍA */}

                <motion.section
                    variants={anim.container}
                    initial="hidden"
                    animate="show"
                    className="bg-white p-6 rounded-2xl border shadow-sm"
                >
                    <div className="flex items-center gap-3 mb-5">
                        <span className="w-8 h-8 rounded-full bg-[#d4a84b]/20 text-[#d4a84b] flex items-center justify-center text-sm font-bold">
                            2
                        </span>
                        <h3 className="text-lg font-semibold">Gastronomía y Operación</h3>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">

                        {/* Tipo de Cocina - 50% */}
                        <motion.div variants={anim.item} className="w-full min-w-0 space-y-2">
                            <Label className="flex items-center gap-1.5 text-sm font-medium">
                                <ChefHat className="h-4 w-4 text-[#6b1d1d]" />
                                Tipo de Cocina <span className="text-red-500">*</span>
                            </Label>

                            <Select
                                value={getString("id_tipo_cocina") || undefined}
                                onValueChange={(val) => setField("id_tipo_cocina", val)}
                                disabled={loadingTipos}
                            >
                                <SelectTrigger className={`h-12 w-full rounded-xl bg-white ${errors.id_tipo_cocina ? "border-red-500" : ""}`}>
                                    <SelectValue placeholder={loadingTipos ? "Cargando..." : "Selecciona un tipo de cocina"} />
                                </SelectTrigger>

                                <SelectContent>
                                    {getString("id_tipo_cocina") &&
                                        !tiposCocina.some((t) => String(t.id_tipo_cocina) === getString("id_tipo_cocina")) && (
                                            <SelectItem value={getString("id_tipo_cocina")}>
                                                Actual: {getString("id_tipo_cocina")}
                                            </SelectItem>
                                        )}

                                    {tiposCocina.map((tipo) => (
                                        <SelectItem
                                            key={tipo.id_tipo_cocina}
                                            value={String(tipo.id_tipo_cocina)}
                                        >
                                            {tipo.nombre}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>

                            {errors.id_tipo_cocina && (
                                <p className="text-red-500 text-xs">Seleccione un tipo de cocina</p>
                            )}
                        </motion.div>

                        {/* Horarios de Atención */}
                        <motion.div variants={anim.item} className="w-full min-w-0 space-y-2">
                            <Label className="flex items-center gap-1.5 text-sm font-medium">
                                <Clock className="h-4 w-4 text-[#6b1d1d]" />
                                Horarios de Atención
                            </Label>

                            <Input
                                placeholder="Ej: Lunes a Sábado 11:00 AM - 9:00 PM"
                                value={getString("horarios")}
                                onChange={(e) => setField("horarios", e.target.value)}
                                className="h-9 w-full rounded-xl placeholder:text-gray-300"
                            />
                        </motion.div>

                        {/* Platos Principales - 100% */}
                        <motion.div variants={anim.item} className="md:col-span-2 w-full min-w-0 space-y-2">
                            <Label className="flex items-center gap-1.5 text-sm font-medium">
                                <Utensils className="h-4 w-4 text-[#6b1d1d]" />
                                Platos Principales / Especialidades
                            </Label>

                            <Textarea
                                placeholder="Describe los platos característicos..."
                                value={getString("platos_principales")}
                                onChange={(e) => setField("platos_principales", e.target.value)}
                                rows={3}
                                className="w-full rounded-xl resize-none placeholder:text-gray-300"
                            />
                        </motion.div>

                    </div>
                </motion.section>


                {/* 3. CONTACTO Y REDES */}
                <section className="bg-white p-6 rounded-2xl border">
                    <div className="flex items-center gap-3 mb-4">
                        <span className="w-8 h-8 rounded-full bg-[#d4a84b]/20 text-[#d4a84b] flex items-center justify-center text-sm font-bold">3</span>
                        <h3 className="text-lg font-semibold">Contacto y Redes Digitales</h3>
                    </div>
                    <div className="grid md:grid-cols-3 gap-4">
                        <div className="space-y-2">
                            <Label className="flex items-center gap-1.5 text-sm font-medium"><Phone className="h-4 w-4 text-[#6b1d1d]" /> Celular <span className="text-red-500">*</span></Label>
                            <Input value={getString("celular")} onChange={(e) => setField("celular", e.target.value.replace(/\D/g, ""))} className={`h-11 rounded-xl placeholder:text-gray-300 ${errors.celular ? "border-red-500" : ""}`} placeholder="3001234567" />
                        </div>
                        <div className="space-y-2">
                            <Label className="flex items-center gap-1.5 text-sm font-medium"><Mail className="h-4 w-4 text-[#6b1d1d]" /> Correo</Label>
                            <Input placeholder="restaurante@email.com" value={getString("correo")} onChange={(e) => setField("correo", e.target.value)} className="h-11 rounded-xl placeholder:text-gray-300" />
                        </div>
                        <div className="space-y-2">
                            <Label className="flex items-center gap-1.5 text-sm font-medium"><MessageCircle className="h-4 w-4 text-[#6b1d1d]" /> WhatsApp</Label>
                            <Input id="restaurante-whatsapp" value={getString("whatsapp")} onChange={(e) => setField("whatsapp", e.target.value.replace(/\D/g, ""))} className={`h-11 rounded-xl placeholder:text-gray-300 ${errors.whatsapp ? "border-red-500" : ""}`} placeholder="3001234567" />
                        </div>
                        <div className="space-y-2">
                            <Label className="flex items-center gap-1.5 text-sm font-medium"><Instagram className="h-4 w-4 text-[#6b1d1d]" /> Instagram</Label>
                            <Input id="restaurante-instagram" placeholder="@restaurante_ejemplo" value={getString("instagram")} onChange={(e) => setField("instagram", e.target.value)} className={`h-11 rounded-xl placeholder:text-gray-300 ${errors.instagram ? "border-red-500" : ""}`} />
                        </div>
                        <div className="space-y-2">
                            <Label className="flex items-center gap-1.5 text-sm font-medium"><Facebook className="h-4 w-4 text-[#6b1d1d]" /> Facebook</Label>
                            <Input id="restaurante-facebook" placeholder="https://facebook.com/restaurante" value={getString("facebook")} onChange={(e) => setField("facebook", e.target.value)} className={`h-11 rounded-xl placeholder:text-gray-300 ${errors.facebook ? "border-red-500" : ""}`} />
                        </div>
                        <div className="space-y-2">
                            <Label className="flex items-center gap-1.5 text-sm font-medium"><Globe className="h-4 w-4 text-[#6b1d1d]" /> Sitio Web</Label>
                            <Input id="restaurante-web" placeholder="https://restaurante-ejemplo.com" value={getString("web")} onChange={(e) => setField("web", e.target.value)} className={`h-11 rounded-xl placeholder:text-gray-300 ${errors.web ? "border-red-500" : ""}`} />
                        </div>
                    </div>
                </section>

                {/* 4. UBICACIÓN EN MAPA */}
                <section className="bg-white p-6 rounded-2xl border shadow-sm">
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
                    <div id="mapa-ubicacion-restaurante" className={errors.ubicacion ? "rounded-2xl ring-2 ring-red-500 ring-offset-2" : "rounded-2xl"}>
                        <InteractiveMapPicker
                            value={coords}
                            onChange={(c) => {
                                setCoords(c.lat === 0 && c.lng === 0 ? null : c)
                                if (errors.ubicacion) setErrors((prev) => ({ ...prev, ubicacion: false }))
                            }}
                            addressHint={getString("direccion") || getString("nombre")}
                        />
                    </div>
                    {errors.ubicacion && (
                        <p className="text-red-500 text-xs mt-2">Selecciona la ubicación del restaurante en el mapa.</p>
                    )}
                </section>

                {/* 5. GALERÍA */}
                <GaleriaForm
                    newImages={newImages} setNewImages={setNewImages}
                    existingImages={existingImages} setExistingImages={setExistingImages}
                    fotosAEliminar={fotosAEliminar} setFotosAEliminar={setFotosAEliminar}
                    portadaId={portadaId} setPortadaId={setPortadaId}
                />

                {/* ACCIONES */}
                <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 sm:gap-4">
                    <Button type="button" variant="outline" onClick={onBack} className="w-full sm:w-auto">Cancelar</Button>
                    <Button type="submit" disabled={isSubmitting} className="bg-green-600 hover:bg-green-700 text-white rounded-xl px-6 w-full sm:w-auto">
                        {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
                        Guardar
                    </Button>
                </div>
            </form>
        </div>
    )
}
