"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Loader2, ArrowLeft, Save, Compass, Plus, User, IdCard, Phone, Mail, Users, Award, Calendar, Briefcase, Languages, MapPin, FileText } from "lucide-react"
import type { Guia } from "../types"
import { motion } from "framer-motion"
import { useAlert } from "@/components/global-alert"
import { useConfirmation } from "@/components/confirmacion-alert"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { getEspecialidadesCatalog, getDisponibilidadesCatalog, getTiposPublicoCatalog, type CatalogItem } from "@/lib/catalogs"
import { aplicarErroresBackend, traducirMensajeServidor } from "@/lib/form-errors"

interface GuiaFormProps {
    guia?: Guia | null
    nextIdNum?: string
    existingIds?: (string | number)[]
    onBack: () => void
    onSave: (data: Partial<Guia> & { pkId?: string }) => Promise<void>
}

const idiomasDisponibles = ["Español", "Inglés", "Francés", "Alemán", "Italiano", "Portugués", "Japones", "Mandarin", "Hindi", "Lengua de Señas Colombiana"]

const rangosExperiencia = ["Menos de 1 año", "1 a 3 años", "4 a 6 años", "Más de 6 años"]

export function GuiaForm({ guia, nextIdNum, existingIds, onBack, onSave }: GuiaFormProps) {
    const { showAlert } = useAlert()
    const { confirm } = useConfirmation()

    const [isSubmitting, setIsSubmitting] = useState(false)
    const [errors, setErrors] = useState<Record<string, boolean>>({})
    const [idNum, setIdNum] = useState(nextIdNum || "")

    // Catálogos para los selects de clasificación (requeridos por el backend)
    const [especialidadesCat, setEspecialidadesCat] = useState<CatalogItem[]>([])
    const [disponibilidadesCat, setDisponibilidadesCat] = useState<CatalogItem[]>([])
    const [tiposPublicoCat, setTiposPublicoCat] = useState<CatalogItem[]>([])

    useEffect(() => {
        let cancelled = false
        const loadCatalogs = async () => {
            try {
                const [esp, disp, pub] = await Promise.all([
                    getEspecialidadesCatalog().catch(() => []),
                    getDisponibilidadesCatalog().catch(() => []),
                    getTiposPublicoCatalog().catch(() => []),
                ])
                if (cancelled) return
                setEspecialidadesCat(Array.isArray(esp) ? esp : [])
                setDisponibilidadesCat(Array.isArray(disp) ? disp : [])
                setTiposPublicoCat(Array.isArray(pub) ? pub : [])
            } catch { /* catálogos opcionales; la validación avisa si faltan */ }
        }
        loadCatalogs()
        return () => { cancelled = true }
    }, [])

    useEffect(() => {
        if (!guia && nextIdNum) setIdNum(nextIdNum)
    }, [nextIdNum, guia])

    // Mapeo exacto a las columnas de la tabla `guia` de la BD.
    const [data, setData] = useState({
        nombre: guia?.nombre || "",
        n_cedula: (guia as any)?.n_cedula || (guia as any)?.documento || "",
        rnt: (guia as any)?.rnt || "",
        num_tarjeta_profesional: (guia as any)?.num_tarjeta_profesional != null && (guia as any)?.num_tarjeta_profesional !== "" ? String((guia as any).num_tarjeta_profesional) : "",
        celular: guia?.telefono || "",
        correo: guia?.correo || (guia as any)?.email || "",
        rango_anios_experiencia: (guia as any)?.rango_anios_experiencia || "",

        // Idiomas: varchar(255) separados por coma.
        idiomas: Array.isArray(guia?.idiomas) ? guia.idiomas : (typeof guia?.idiomas === 'string' ? (guia.idiomas as string).split(',').map((x: string) => x.trim()).filter(Boolean) : []),

        // FKs requeridas (catálogos).
        id_especialidad: (guia as any)?.id_especialidad != null && (guia as any)?.id_especialidad !== "" ? String((guia as any).id_especialidad) : "",
        id_disponibilidad: (guia as any)?.id_disponibilidad != null && (guia as any)?.id_disponibilidad !== "" ? String((guia as any).id_disponibilidad) : "",
        id_tipo_publico: (guia as any)?.id_tipo_publico != null && (guia as any)?.id_tipo_publico !== "" ? String((guia as any).id_tipo_publico) : "",

        principales_atractivos: (guia as any)?.principales_atractivos || "",
        asociacion: (guia as any)?.asociacion || "",
        genero: (guia as any)?.genero || (guia as any)?.sexo || "",
        descripcion: (guia as any)?.descripcion || "",
    })

    type DataKeys = keyof typeof data

    const setField = <K extends DataKeys>(key: K, value: typeof data[K]) => {
        setData((prev) => ({ ...prev, [key]: value }))
        if (errors[key]) setErrors((prev) => ({ ...prev, [key]: false }))
    }

    const toggleArrayField = (field: 'idiomas', item: string) => {
        setData(prev => ({
            ...prev,
            [field]: prev[field].includes(item)
                ? (prev[field] as string[]).filter(i => i !== item)
                : [...(prev[field] as string[]), item]
        }))
        if (errors[field]) setErrors((prev) => ({ ...prev, [field]: false }))
    }

    const getString = (key: DataKeys) => String(data[key] ?? "")

    const validate = () => {
        const newErrors: Record<string, boolean> = {}

        if (!getString("nombre").trim()) newErrors.nombre = true
        if (!getString("n_cedula").trim()) newErrors.n_cedula = true
        if (!getString("celular").trim()) newErrors.celular = true
        if (!getString("correo").trim()) newErrors.correo = true
        if (data.idiomas.length === 0) newErrors.idiomas = true
        if (!getString("id_especialidad").trim()) newErrors.id_especialidad = true
        if (!getString("genero").trim()) newErrors.genero = true
        if (!getString("id_disponibilidad").trim()) newErrors.id_disponibilidad = true
        if (!getString("id_tipo_publico").trim()) newErrors.id_tipo_publico = true

        setErrors(newErrors)
        const isValid = Object.keys(newErrors).length === 0
        if (!isValid) {
            showAlert("warning", "Campos obligatorios", "Por favor completa todos los campos requeridos marcados en rojo.")
        }
        return isValid
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!validate()) return

        if (guia) {
            const isConfirmed = await confirm({
                title: "Actualizar guía turismo",
                message: "Se guardarán todos los cambios realizados en el perfil del guía.",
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
                categoria: "Guia" as const,
                ...(guia ? {} : { pkId: `GUI-${(idNum || nextIdNum || "001").trim().padStart(3, "0")}` }),
            } as any)
        } catch (err) {
            const aplicado = aplicarErroresBackend(err, {
                setErrors,
                showAlert,
                mapaClaves: {
                    nombre: "nombre", n_cedula: "n_cedula", rnt: "rnt",
                    num_tarjeta_profesional: "num_tarjeta_profesional", celular: "celular",
                    correo: "correo", genero: "genero", rango_anios_experiencia: "rango_anios_experiencia",
                    idiomas: "idiomas", id_especialidad: "id_especialidad",
                    id_disponibilidad: "id_disponibilidad", id_tipo_publico: "id_tipo_publico",
                    descripcion: "descripcion", principales_atractivos: "principales_atractivos",
                    asociacion: "asociacion",
                },
                etiquetas: {
                    nombre: "Nombre", n_cedula: "Cédula", rnt: "RNT",
                    num_tarjeta_profesional: "Tarjeta profesional", celular: "Celular",
                    correo: "Correo", genero: "Género", rango_anios_experiencia: "Experiencia",
                    idiomas: "Idiomas", id_especialidad: "Especialidad",
                    id_disponibilidad: "Disponibilidad", id_tipo_publico: "Público dirigido",
                    descripcion: "Descripción", principales_atractivos: "Atractivos",
                    asociacion: "Asociación",
                },
            })
            if (!aplicado) showAlert("error", "Error al guardar", traducirMensajeServidor((err as Error)?.message || "Ocurrió un error al guardar el guía."))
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
                            <Compass className="h-7 w-7" />
                            {guia ? "Editar Guía Turismo" : "Nuevo Guía Turismo"}
                        </h2>
                        <p className="text-white/80 mt-1">
                            Gestión del talento humano y guianzas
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

                {/* 1. INFORMACIÓN PERSONAL Y LEGAL */}
                <motion.section
                    variants={container}
                    initial="hidden"
                    animate="show"
                    className="bg-white p-6 rounded-2xl border shadow-sm"
                >
                    <div className="flex items-center gap-3 mb-4">
                        <span className="w-8 h-8 rounded-full bg-[#d4a84b]/20 text-[#d4a84b] flex items-center justify-center text-sm font-bold">1</span>
                        <h3 className="text-lg font-semibold">Información Personal</h3>
                    </div>

                    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">

                        <motion.div variants={item} className="space-y-2">
                            <Label className="flex items-center gap-1.5 text-sm font-medium"><User className="h-4 w-4 text-[#6b1d1d]" /> Nombres y Apellidos <span className="text-red-500">*</span></Label>
                            <Input
                                placeholder="Juan Pérez"
                                value={getString("nombre")}
                                onChange={(e) => setField("nombre", e.target.value)}
                                className={`h-11 rounded-xl placeholder:text-gray-300 ${errors.nombre ? "border-red-500" : ""}`}
                            />
                        </motion.div>

                        <motion.div variants={item} className="space-y-2">
                            <Label className="flex items-center gap-1.5 text-sm font-medium"><IdCard className="h-4 w-4 text-[#6b1d1d]" /> N° Cédula / Documento <span className="text-red-500">*</span></Label>
                            <Input
                                placeholder="1234567890"
                                value={getString("n_cedula")}
                                onChange={(e) => {
                                    const value = e.target.value.replace(/\D/g, "")
                                    setField("n_cedula", value)
                                }}
                                className={`h-11 rounded-xl placeholder:text-gray-300 ${errors.n_cedula ? "border-red-500" : ""}`}
                            />
                        </motion.div>

                        <motion.div variants={item} className="space-y-2">
                            <Label className="flex items-center gap-1.5 text-sm font-medium"><Award className="h-4 w-4 text-[#6b1d1d]" /> RNT (Registro Nacional de Turismo)</Label>
                            <Input
                                placeholder="12345"
                                value={getString("rnt")}
                                onChange={(e) => {
                                    const value = e.target.value.replace(/\D/g, "")
                                    setField("rnt", value)
                                }}
                                className="h-11 rounded-xl placeholder:text-gray-300"
                            />
                        </motion.div>

                        <motion.div variants={item} className="space-y-2">
                            <Label className="flex items-center gap-1.5 text-sm font-medium"><IdCard className="h-4 w-4 text-[#6b1d1d]" /> N° Tarjeta Profesional</Label>
                            <Input
                                placeholder="67890"
                                value={getString("num_tarjeta_profesional")}
                                onChange={(e) => {
                                    const value = e.target.value.replace(/\D/g, "")
                                    setField("num_tarjeta_profesional", value)
                                }}
                                className="h-11 rounded-xl placeholder:text-gray-300"
                            />
                        </motion.div>

                        <motion.div variants={item} className="space-y-2">
                            <Label className="flex items-center gap-1.5 text-sm font-medium"><Phone className="h-4 w-4 text-[#6b1d1d]" /> Celular <span className="text-red-500">*</span></Label>
                            <Input
                                placeholder="3001234567"
                                value={getString("celular")}
                                onChange={(e) => {
                                    const value = e.target.value.replace(/\D/g, "")
                                    setField("celular", value)
                                }}
                                className={`h-11 rounded-xl placeholder:text-gray-300 ${errors.celular ? "border-red-500" : ""}`}
                            />
                        </motion.div>

                        <motion.div variants={item} className="space-y-2">
                            <Label className="flex items-center gap-1.5 text-sm font-medium"><Mail className="h-4 w-4 text-[#6b1d1d]" /> Correo Electrónico <span className="text-red-500">*</span></Label>
                            <Input
                                type="email"
                                placeholder="guia@email.com"
                                value={getString("correo")}
                                onChange={(e) => setField("correo", e.target.value)}
                                className={`h-11 rounded-xl placeholder:text-gray-300 ${errors.correo ? "border-red-500" : ""}`}
                            />
                        </motion.div>

                        <motion.div variants={item} className="space-y-2">
                            <Label className="flex items-center gap-1.5 text-sm font-medium"><Users className="h-4 w-4 text-[#6b1d1d]" /> Género <span className="text-red-500">*</span></Label>
                            <Select
                                value={getString("genero") || undefined}
                                onValueChange={(v) => setField("genero", v)}
                            >
                                <SelectTrigger className={`h-11 w-full rounded-xl bg-white border px-3 text-sm ${errors.genero ? "border-red-500" : "border-gray-200"}`}>
                                    <SelectValue placeholder="Seleccione Masculino o Femenino" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="Masculino">Masculino</SelectItem>
                                    <SelectItem value="Femenino">Femenino</SelectItem>
                                </SelectContent>
                            </Select>
                            {errors.genero && (
                                <p className="text-red-500 text-xs">Seleccione el género.</p>
                            )}
                        </motion.div>

                        <motion.div variants={item} className="space-y-2">
                            <Label className="flex items-center gap-1.5 text-sm font-medium"><Users className="h-4 w-4 text-[#6b1d1d]" /> Asociación o Gremio</Label>
                            <Input
                                placeholder="Ej: Corpoguias, Anato..."
                                value={getString("asociacion")}
                                onChange={(e) => setField("asociacion", e.target.value)}
                                className="h-11 rounded-xl placeholder:text-gray-300"
                            />
                        </motion.div>

                    </div>
                </motion.section>

                {/* 2. PERFIL PROFESIONAL */}

                <motion.section
                    variants={container}
                    initial="hidden"
                    animate="show"
                    className="bg-white p-6 rounded-2xl border shadow-sm"
                >
                    {/* Encabezado */}
                    <div className="flex items-center gap-3 mb-6">
                        <span className="w-8 h-8 rounded-full bg-[#d4a84b]/20 text-[#d4a84b] flex items-center justify-center text-sm font-bold">
                            2
                        </span>
                        <h3 className="text-lg font-semibold">Perfil Profesional</h3>
                    </div>

                    {/* Campos: dos filas y dos columnas */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">

                        {/* Fila 1 - Experiencia */}
                        <motion.div variants={item} className="space-y-2">
                            <Label className="flex items-center gap-2 text-sm font-semibold text-gray-700">
                                <Briefcase className="h-4 w-4 text-[#6b1d1d]" />
                                Rango de Años de Experiencia
                            </Label>

                            <Select
                                value={getString("rango_anios_experiencia") || undefined}
                                onValueChange={(v) => setField("rango_anios_experiencia", v)}
                            >
                                <SelectTrigger className="h-12 w-full rounded-xl bg-gray-50 border-gray-200 px-4 text-sm">
                                    <SelectValue placeholder="Seleccione el rango de experiencia" />
                                </SelectTrigger>
                                <SelectContent>
                                    {rangosExperiencia.map((r) => (
                                        <SelectItem key={r} value={r}>{r}</SelectItem>
                                    ))}
                                    {getString("rango_anios_experiencia") &&
                                        !rangosExperiencia.includes(getString("rango_anios_experiencia")) && (
                                            <SelectItem value={getString("rango_anios_experiencia")}>
                                                Actual: {getString("rango_anios_experiencia")}
                                            </SelectItem>
                                        )}
                                </SelectContent>
                            </Select>
                        </motion.div>

                        {/* Fila 1 - Especialidad */}
                        <motion.div variants={item} className="space-y-2">
                            <Label className="flex items-center gap-2 text-sm font-semibold text-gray-700">
                                <Award className="h-4 w-4 text-[#6b1d1d]" />
                                Especialidad <span className="text-red-500">*</span>
                            </Label>

                            <Select
                                value={getString("id_especialidad") || undefined}
                                onValueChange={(v) => setField("id_especialidad", v)}
                            >
                                <SelectTrigger className={`h-12 w-full rounded-xl bg-gray-50 border-gray-200 px-4 text-sm ${errors.id_especialidad ? "border-red-500" : ""}`}>
                                    <SelectValue placeholder="Seleccione su especialidad" />
                                </SelectTrigger>
                                <SelectContent>
                                    {especialidadesCat.map((t) => (
                                        <SelectItem key={t.id} value={String(t.id)}>{t.nombre}</SelectItem>
                                    ))}
                                    {getString("id_especialidad") &&
                                        !especialidadesCat.some((t) => String(t.id) === getString("id_especialidad")) && (
                                            <SelectItem value={getString("id_especialidad")}>
                                                Actual: {getString("id_especialidad")}
                                            </SelectItem>
                                        )}
                                </SelectContent>
                            </Select>

                            {errors.id_especialidad && (
                                <p className="text-red-500 text-xs">Seleccione una especialidad</p>
                            )}
                        </motion.div>

                        {/* Fila 2 - Disponibilidad */}
                        <motion.div variants={item} className="space-y-2">
                            <Label className="flex items-center gap-2 text-sm font-semibold text-gray-700">
                                <Calendar className="h-4 w-4 text-[#6b1d1d]" />
                                Disponibilidad <span className="text-red-500">*</span>
                            </Label>

                            <Select
                                value={getString("id_disponibilidad") || undefined}
                                onValueChange={(v) => setField("id_disponibilidad", v)}
                            >
                                <SelectTrigger className={`h-12 w-full rounded-xl bg-gray-50 border-gray-200 px-4 text-sm ${errors.id_disponibilidad ? "border-red-500" : ""}`}>
                                    <SelectValue placeholder="Seleccione su disponibilidad" />
                                </SelectTrigger>
                                <SelectContent>
                                    {disponibilidadesCat.map((t) => (
                                        <SelectItem key={t.id} value={String(t.id)}>{t.nombre}</SelectItem>
                                    ))}
                                    {getString("id_disponibilidad") &&
                                        !disponibilidadesCat.some((t) => String(t.id) === getString("id_disponibilidad")) && (
                                            <SelectItem value={getString("id_disponibilidad")}>
                                                Actual: {getString("id_disponibilidad")}
                                            </SelectItem>
                                        )}
                                </SelectContent>
                            </Select>

                            {errors.id_disponibilidad && (
                                <p className="text-red-500 text-xs">Seleccione una disponibilidad</p>
                            )}
                        </motion.div>

                        {/* Fila 2 - Tipo de público */}
                        <motion.div variants={item} className="space-y-2">
                            <Label className="flex items-center gap-2 text-sm font-semibold text-gray-700">
                                <Users className="h-4 w-4 text-[#6b1d1d]" />
                                Tipo de Público <span className="text-red-500">*</span>
                            </Label>

                            <Select
                                value={getString("id_tipo_publico") || undefined}
                                onValueChange={(v) => setField("id_tipo_publico", v)}
                            >
                                <SelectTrigger className={`h-12 w-full rounded-xl bg-gray-50 border-gray-200 px-4 text-sm ${errors.id_tipo_publico ? "border-red-500" : ""}`}>
                                    <SelectValue placeholder="Seleccione el tipo de público" />
                                </SelectTrigger>
                                <SelectContent>
                                    {tiposPublicoCat.map((t) => (
                                        <SelectItem key={t.id} value={String(t.id)}>{t.nombre}</SelectItem>
                                    ))}
                                    {getString("id_tipo_publico") &&
                                        !tiposPublicoCat.some((t) => String(t.id) === getString("id_tipo_publico")) && (
                                            <SelectItem value={getString("id_tipo_publico")}>
                                                Actual: {getString("id_tipo_publico")}
                                            </SelectItem>
                                        )}
                                </SelectContent>
                            </Select>

                            {errors.id_tipo_publico && (
                                <p className="text-red-500 text-xs">Seleccione un tipo de público</p>
                            )}
                        </motion.div>

                    </div>
                </motion.section>

                {/* 3. IDIOMAS */}
                <motion.section className="bg-white p-6 rounded-2xl border">
                    <div className="flex items-center gap-3 mb-4">
                        <span className="w-8 h-8 rounded-full bg-[#d4a84b]/20 text-[#d4a84b] flex items-center justify-center text-sm font-bold">3</span>
                        <h3 className="text-lg font-semibold">Idiomas</h3>
                    </div>

                    <div className="space-y-6">
                        {/* IDIOMAS */}
                        <div className="space-y-2">
                            <Label className={`flex items-center gap-1.5 text-sm font-medium ${errors.idiomas ? "text-red-500" : "text-gray-700"}`}>
                                <Languages className="h-4 w-4 text-[#6b1d1d]" /> Idiomas Dominados <span className="text-red-500">*</span>
                            </Label>
                            <div className="flex flex-wrap gap-2 mt-3">
                                {idiomasDisponibles.map((idioma) => {
                                    const isSelected = data.idiomas.includes(idioma)
                                    return (
                                        <Badge
                                            key={idioma}
                                            onClick={() => toggleArrayField('idiomas', idioma)}
                                            className={`cursor-pointer px-4 py-2 rounded-xl transition-all duration-200 border-transparent ${isSelected
                                                ? "bg-blue-600 hover:bg-blue-700 text-white shadow-md scale-105"
                                                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                                                }`}
                                        >
                                            <span className="flex items-center gap-1 text-sm">
                                                {isSelected && <Plus className="h-3 w-3 rotate-45 transition-transform" />}
                                                {idioma}
                                            </span>
                                        </Badge>
                                    )
                                })}
                            </div>
                            {errors.idiomas && <p className="text-red-500 text-xs mt-2">Debe seleccionar al menos un idioma.</p>}
                        </div>

                    </div>
                </motion.section>

                {/* 4. OPERACIÓN Y COMPETENCIAS (TEXTAREAS) */}
                <motion.section
                    variants={container}
                    initial="hidden"
                    animate="show"
                    className="bg-white p-6 rounded-2xl border shadow-sm"
                >
                    <div className="flex items-center gap-3 mb-4">
                        <span className="w-8 h-8 rounded-full bg-[#d4a84b]/20 text-[#d4a84b] flex items-center justify-center text-sm font-bold">4</span>
                        <h3 className="text-lg font-semibold">Operación Turística</h3>
                    </div>

                    <div className="grid md:grid-cols-2 gap-6">
                        <motion.div variants={item} className="space-y-2">
                            <Label className="flex items-center gap-1.5 text-sm font-medium"><MapPin className="h-4 w-4 text-[#6b1d1d]" /> Principales Atractivos o Rutas</Label>
                            <Textarea
                                placeholder="Menciona las rutas o atractivos en los que más opera..."
                                value={getString("principales_atractivos")}
                                onChange={(e) => setField("principales_atractivos", e.target.value)}
                                rows={4}
                                className="rounded-xl resize-none placeholder:text-gray-300"
                            />
                        </motion.div>

                        <motion.div variants={item} className="space-y-2">
                            <Label className="flex items-center gap-1.5 text-sm font-medium"><FileText className="h-4 w-4 text-[#6b1d1d]" /> Descripción / Competencias</Label>
                            <Textarea
                                placeholder="Ej: Primeros auxilios, RCP, interpretación del patrimonio..."
                                value={getString("descripcion")}
                                onChange={(e) => setField("descripcion", e.target.value)}
                                rows={4}
                                className="rounded-xl resize-none placeholder:text-gray-300"
                            />
                        </motion.div>
                    </div>
                </motion.section>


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
                        Guardar
                    </Button>
                </div>

            </form>
        </div>
    )
}