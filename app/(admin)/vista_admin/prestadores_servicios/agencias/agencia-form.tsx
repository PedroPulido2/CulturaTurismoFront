"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Loader2, ArrowLeft, Save, Briefcase, Phone, Mail, User, Users, Award, Building2, IdCard, Globe, MessageCircle, Instagram, Facebook, X, Plus } from "lucide-react"
import { GaleriaForm, type ImageFile } from "../components/galeria-form"
import { EspecialidadesManager } from "./especialidades-manager"
import { ESPECIALIDADES_TURISTICAS_OPCIONES } from "@/lib/especialidades-turistica"
import type { Agencia } from "../types"
import { motion } from "framer-motion"
import { useAlert } from "@/components/global-alert"
import { useConfirmation } from "@/components/confirmacion-alert"
import { getTiposAgenciaCatalog, type CatalogItem } from "@/lib/catalogs"
import { aplicarErroresBackend, traducirMensajeServidor } from "@/lib/form-errors"

interface AgenciaFormProps {
    agencia?: Agencia & { fotosOriginales?: any[] } | null
    nextIdNum?: string
    existingIds?: (string | number)[]
    onBack: () => void
    onSave: (data: Partial<Agencia> & {
        imageFiles?: File[]
        fotosAEliminar?: number[]
        id_foto_portada?: number | null
        pkId?: string
    }) => Promise<void>
}

export function AgenciaForm({ agencia, nextIdNum, existingIds, onBack, onSave }: AgenciaFormProps) {
    const { showAlert } = useAlert()
    const { confirm } = useConfirmation()

    const [isSubmitting, setIsSubmitting] = useState(false)
    const [errors, setErrors] = useState<Record<string, boolean>>({})

    const [newImages, setNewImages] = useState<ImageFile[]>([])
    const [existingImages, setExistingImages] = useState<any[]>([])
    const [fotosAEliminar, setFotosAEliminar] = useState<number[]>([])
    const [portadaId, setPortadaId] = useState<number | null>(null)
    const [idNum, setIdNum] = useState(nextIdNum || "")

    // Catálogo de tipos de agencia (requerido por el backend: id_tipo_agencia)
    const [tiposAgenciaCat, setTiposAgenciaCat] = useState<CatalogItem[]>([])

    useEffect(() => {
        let cancelled = false
        getTiposAgenciaCatalog()
            .then((tipos) => { if (!cancelled) setTiposAgenciaCat(Array.isArray(tipos) ? tipos : []) })
            .catch(() => { /* opcional; la validación avisa si falta */ })
        return () => { cancelled = true }
    }, [])

    useEffect(() => {
        if (!agencia && nextIdNum) setIdNum(nextIdNum)
    }, [nextIdNum, agencia])

    useEffect(() => {
        if (agencia?.fotosOriginales) {
            setExistingImages(agencia.fotosOriginales)
            // Inicializar portada con la foto marcada como portada en la base de datos
            const portadaExistente = agencia.fotosOriginales.find((f: any) => f.is_portada)
            setPortadaId(portadaExistente?.id_foto || portadaExistente?.id || null)
        }
    }, [agencia])

    const [data, setData] = useState({
        nombre: agencia?.nombre || "",
        celular: agencia?.telefono || "",
        correo: agencia?.correo || "",
        nit: agencia?.nit || "",
        rnt: agencia?.rnt || "",
        tipo: agencia?.tipo || "",
        // FK requerido por el backend (catálogo tipos-agencia)
        id_tipo_agencia: (agencia as any)?.id_tipo_agencia != null && (agencia as any)?.id_tipo_agencia !== ""
            ? String((agencia as any).id_tipo_agencia)
            : "",
        representante_legal: agencia?.representante_legal || "",
        n_empleados_asociados: agencia?.n_empleados_asociados || 0,
        destinos_principales: agencia?.destinos_principales || "",
        observaciones: agencia?.observaciones || (agencia as any)?.observacion || (agencia as any)?.descripcion || "",
        instagram: agencia?.instagram || "",
        facebook: agencia?.facebook || "",
        whatsapp: agencia?.whatsapp || "",
        web: agencia?.web || "",
    })

    type DataKeys = keyof typeof data

    const setField = <K extends DataKeys>(key: K, value: typeof data[K]) => {
        setData((prev) => ({ ...prev, [key]: value }))
        if (errors[key]) setErrors((prev) => ({ ...prev, [key]: false }))
    }

    const getString = (key: DataKeys) => String(data[key] ?? "")
    const getNumber = (key: DataKeys) => Number(data[key] ?? 0)

    // Alta masiva (modo crear): la agencia puede tener varias especialidades.
    // Se editan como etiquetas y se envían como `especialidades: string[]`.
    const [especialidadesNombres, setEspecialidadesNombres] = useState<string[]>([])
    const [nuevaEspecialidad, setNuevaEspecialidad] = useState("")
    const agregarEspecialidad = () => {
        const nombre = nuevaEspecialidad.trim()
        if (!nombre) return
        if (especialidadesNombres.some((n) => n.toLowerCase() === nombre.toLowerCase())) {
            setNuevaEspecialidad("")
            return
        }
        setEspecialidadesNombres((prev) => [...prev, nombre])
        setNuevaEspecialidad("")
        if (errors.especialidades) setErrors((prev) => ({ ...prev, especialidades: false }))
    }
    const quitarEspecialidad = (nombre: string) => {
        setEspecialidadesNombres((prev) => prev.filter((n) => n !== nombre))
    }

    const validate = () => {
        const newErrors: Record<string, boolean> = {}

        if (!getString("nombre").trim()) newErrors.nombre = true
        if (!getString("nit").trim()) newErrors.nit = true
        if (!getString("rnt").trim()) newErrors.rnt = true
        if (!getString("celular").trim()) newErrors.celular = true
        if (!getString("tipo")) newErrors.tipo = true
        if (!getString("id_tipo_agencia").trim()) newErrors.id_tipo_agencia = true

        setErrors(newErrors)
        const isValid = Object.keys(newErrors).length === 0
        if (!isValid) {
            showAlert("warning", "Campos obligatorios", "Por favor completa todos los campos requeridos marcados en rojo.")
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

        if (agencia) {
            const isConfirmed = await confirm({
                title: "Actualizar agencia",
                message: "Se guardarán todos los cambios realizados en la agencia de viajes.",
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
                categoria: "Agencia" as const,
                ...(agencia ? {} : { pkId: `AG-${(idNum || nextIdNum || "001").trim().padStart(3, "0")}` }),
                // Alta masiva simple (solo al crear): en edición se usa el CRUD granular.
                ...(agencia ? {} : { especialidades: especialidadesNombres }),
                imageFiles: newImages.map((img) => img.file),
                fotosAEliminar,
                ...resolvePortada(),
            } as any)
        } catch (err) {
            // Errores 400 de Laravel: marcar el campo exacto (réplica de Atracciones).
            // La página re-lanza `fields`; si los hay, se consumen aquí sin duplicar alerta.
            const aplicado = aplicarErroresBackend(err, {
                setErrors,
                showAlert,
                mapaClaves: {
                    nombre: "nombre", nit: "nit", rnt: "rnt", celular: "celular", correo: "correo",
                    representante_legal: "representante_legal",
                    n_empleados_asociados: "n_empleados_asociados",
                    destinos_principales: "destinos_principales", observaciones: "observaciones",
                    id_tipo_agencia: "id_tipo_agencia", especialidades: "especialidades",
                    "especialidades.0": "especialidades",
                    fotos: "__galeria__", "fotos.0": "__galeria__",
                    redes_sociales: "web",
                },
                etiquetas: {
                    nombre: "Nombre", nit: "NIT", rnt: "RNT", celular: "Celular", correo: "Correo",
                    representante_legal: "Representante legal",
                    n_empleados_asociados: "N.º empleados", destinos_principales: "Destinos principales",
                    observaciones: "Descripción", id_tipo_agencia: "Tipo de agencia",
                    especialidades: "Especialidad turística", fotos: "Galería",
                    redes_sociales: "Redes sociales",
                },
                elementos: {
                    facebook: "agencia-facebook", instagram: "agencia-instagram",
                    web: "agencia-web", whatsapp: "agencia-whatsapp",
                    especialidades: "agencia-especialidades",
                },
            })
            if (!aplicado) showAlert("error", "Error al guardar", traducirMensajeServidor((err as Error)?.message || "Ocurrió un error al guardar la agencia."))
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
                            <Briefcase className="h-7 w-7" />
                            {agencia ? "Editar Agencia" : "Nueva Agencia"}
                        </h2>
                        <p className="text-white/80 mt-1">
                            Gestión del registro legal, operación y destinos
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

                {/* 1. INFORMACIÓN LEGAL Y COMERCIAL */}
                <motion.section
                    variants={container}
                    initial="hidden"
                    animate="show"
                    className="bg-white p-6 rounded-2xl border shadow-sm"
                >
                    <div className="flex items-center gap-3 mb-4">
                        <span className="w-8 h-8 rounded-full bg-[#d4a84b]/20 text-[#d4a84b] flex items-center justify-center text-sm font-bold">1</span>
                        <h3 className="text-lg font-semibold">Información Legal</h3>
                    </div>

                    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">

                        <motion.div variants={item} className="space-y-2">
                            <Label className="flex items-center gap-1.5 text-sm font-medium"><Briefcase className="h-4 w-4 text-[#6b1d1d]" /> Nombre Comercial <span className="text-red-500">*</span></Label>
                            <Input
                                placeholder="Agencia Viajes El Sol"
                                value={getString("nombre")}
                                onChange={(e) => setField("nombre", e.target.value)}
                                className={`h-11 rounded-xl placeholder:text-gray-300 ${errors.nombre ? "border-red-500" : ""}`}
                            />
                        </motion.div>

                        <motion.div variants={item} className="space-y-2">
                            <Label className="flex items-center gap-1.5 text-sm font-medium"><IdCard className="h-4 w-4 text-[#6b1d1d]" /> NIT <span className="text-red-500">*</span></Label>
                            <Input
                                placeholder="900123456-7"
                                value={getString("nit")}
                                onChange={(e) => setField("nit", e.target.value)}
                                className={`h-11 rounded-xl placeholder:text-gray-300 ${errors.nit ? "border-red-500" : ""}`}
                            />
                        </motion.div>

                        <motion.div variants={item} className="space-y-2">
                            <Label className="flex items-center gap-1.5 text-sm font-medium"><Award className="h-4 w-4 text-[#6b1d1d]" /> RNT (Registro Nacional de Turismo) <span className="text-red-500">*</span></Label>
                            <Input
                                placeholder="12345"
                                value={getString("rnt")}
                                onChange={(e) => {
                                    const value = e.target.value.replace(/\D/g, "")
                                    setField("rnt", value)
                                }}
                                className={`h-11 rounded-xl placeholder:text-gray-300 ${errors.rnt ? "border-red-500" : ""}`}
                            />
                        </motion.div>

                        <motion.div variants={item} className="space-y-2">
                            <Label className="flex items-center gap-1.5 text-sm font-medium"><User className="h-4 w-4 text-[#6b1d1d]" /> Representante Legal</Label>
                            <Input
                                placeholder="Carlos Ruiz"
                                value={getString("representante_legal")}
                                onChange={(e) => setField("representante_legal", e.target.value)}
                                className="h-11 rounded-xl placeholder:text-gray-300"
                            />
                        </motion.div>

                        <motion.div variants={item} className="space-y-2">
                            <Label className="flex items-center gap-1.5 text-sm font-medium"><Building2 className="h-4 w-4 text-[#6b1d1d]" /> Tipo de Agencia <span className="text-red-500">*</span></Label>
                            <Select
                                value={getString("tipo")}
                                onValueChange={(value) => setField("tipo", value)}
                            >
                                <SelectTrigger className={`h-11 rounded-xl ${errors.tipo ? "border-red-500" : ""}`}>
                                    <SelectValue placeholder="Seleccione el tipo" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="Operadora">Agencia Operadora</SelectItem>
                                    <SelectItem value="Viajes">Agencia de Viajes y Turismo</SelectItem>
                                    <SelectItem value="Mayorista">Agencia Mayorista</SelectItem>
                                    {getString("tipo") && !["Operadora", "Viajes", "Mayorista"].includes(getString("tipo")) && (
                                        <SelectItem value={getString("tipo")}>{getString("tipo")} (actual)</SelectItem>
                                    )}
                                </SelectContent>
                            </Select>
                        </motion.div>

                        <motion.div variants={item} className="space-y-2">
                            <Label className="flex items-center gap-1.5 text-sm font-medium"><Award className="h-4 w-4 text-[#6b1d1d]" /> Tipo de Agencia (catálogo) <span className="text-red-500">*</span></Label>
                            <Select value={getString("id_tipo_agencia") || undefined} onValueChange={(value) => setField("id_tipo_agencia", value)}>
                                <SelectTrigger className={`h-11 rounded-xl bg-white ${errors.id_tipo_agencia ? "border-red-500" : ""}`}>
                                    <SelectValue placeholder="Seleccione el tipo" />
                                </SelectTrigger>
                                <SelectContent>
                                    {tiposAgenciaCat.map((t) => <SelectItem key={t.id} value={String(t.id)}>{t.nombre}</SelectItem>)}
                                    {getString("id_tipo_agencia") && !tiposAgenciaCat.some((t) => String(t.id) === getString("id_tipo_agencia")) && (
                                        <SelectItem value={getString("id_tipo_agencia")}>Actual: {getString("id_tipo_agencia")}</SelectItem>
                                    )}
                                </SelectContent>
                            </Select>
                            {errors.id_tipo_agencia && <p className="text-red-500 text-xs">Seleccione un tipo de agencia</p>}
                        </motion.div>

                        <motion.div variants={item} className="space-y-2">
                            <Label className="flex items-center gap-1.5 text-sm font-medium"><Users className="h-4 w-4 text-[#6b1d1d]" /> N° de Empleados / Asociados</Label>
                            <Input
                                type="number"
                                placeholder="5"
                                value={getNumber("n_empleados_asociados")}
                                onChange={(e) => {
                                    const value = Math.max(0, Number(e.target.value))
                                    setField("n_empleados_asociados", value)
                                }}
                                className="h-11 rounded-xl placeholder:text-gray-300"
                            />
                        </motion.div>

                    </div>
                </motion.section>

                {/* 2. OPERACIÓN Y DESTINOS */}
                <motion.section
                    variants={container}
                    initial="hidden"
                    animate="show"
                    className="bg-white p-6 rounded-2xl border shadow-sm"
                >
                    <div className="flex items-center gap-3 mb-4">
                        <span className="w-8 h-8 rounded-full bg-[#d4a84b]/20 text-[#d4a84b] flex items-center justify-center text-sm font-bold">2</span>
                        <h3 className="text-lg font-semibold">Especialidad y Cobertura</h3>
                    </div>

                    <div className="grid md:grid-cols-2 gap-4">
                        <motion.div variants={item} className="space-y-2 md:col-span-2">
                            <Label className="flex items-center gap-1.5 text-sm font-medium"><Award className="h-4 w-4 text-[#6b1d1d]" /> Especialidades Turísticas</Label>
                            {agencia && (agencia as any)?.rawId ? (
                                <EspecialidadesManager idAgencia={String((agencia as any).rawId)} />
                            ) : (
                                <div id="agencia-especialidades" className={`rounded-xl border p-3 ${errors.especialidades ? "border-red-500 ring-1 ring-red-500" : "border-gray-200 bg-gray-50"}`}>
                                    {especialidadesNombres.length > 0 && (
                                        <div className="flex flex-wrap gap-2 mb-3">
                                            {especialidadesNombres.map((nombre) => (
                                                <span key={nombre} className="inline-flex items-center gap-1.5 rounded-full bg-[#6b1d1d]/10 px-3 py-1 text-sm font-medium text-[#6b1d1d]">
                                                    {nombre}
                                                    <button type="button" onClick={() => quitarEspecialidad(nombre)} aria-label={`Quitar ${nombre}`} className="rounded-full hover:bg-[#6b1d1d]/20 p-0.5">
                                                        <X className="h-3.5 w-3.5" />
                                                    </button>
                                                </span>
                                            ))}
                                        </div>
                                    )}
                                    <div className="flex gap-2">
                                        <Select value={nuevaEspecialidad || undefined} onValueChange={setNuevaEspecialidad}>
                                            <SelectTrigger className="h-11 w-full flex-1 min-w-0 rounded-xl bg-white">
                                                <SelectValue placeholder="Seleccione una especialidad" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {ESPECIALIDADES_TURISTICAS_OPCIONES
                                                    .filter((op) => !especialidadesNombres.includes(op))
                                                    .map((op) => (
                                                        <SelectItem key={op} value={op}>{op}</SelectItem>
                                                    ))}
                                            </SelectContent>
                                        </Select>
                                        <Button type="button" onClick={agregarEspecialidad} disabled={!nuevaEspecialidad.trim()} className="bg-[#6b1d1d] hover:bg-[#8b2d2d] text-white rounded-xl px-4 shrink-0">
                                            <Plus className="h-4 w-4 mr-1" /> Agregar
                                        </Button>
                                    </div>
                                    <p className="text-xs text-gray-400 mt-2">Puedes agregar varias. Se guardan todas al crear la agencia.</p>
                                </div>
                            )}
                        </motion.div>

                        <motion.div variants={item} className="space-y-2">
                            <Label className="flex items-center gap-1.5 text-sm font-medium"><Globe className="h-4 w-4 text-[#6b1d1d]" /> Destinos Principales</Label>
                            <Input
                                placeholder="Ej: Sugamuxi, Laguna de Tota, Páramo de Ocetá..."
                                value={getString("destinos_principales")}
                                onChange={(e) => setField("destinos_principales", e.target.value)}
                                className="h-11 rounded-xl placeholder:text-gray-300"
                            />
                        </motion.div>
                    </div>
                </motion.section>

                {/* 3. CONTACTO Y REDES */}
                <motion.section className="bg-white p-6 rounded-2xl border">
                    <div className="flex items-center gap-3 mb-4">
                        <span className="w-8 h-8 rounded-full bg-[#d4a84b]/20 text-[#d4a84b] flex items-center justify-center text-sm font-bold">3</span>
                        <h3 className="text-lg font-semibold">Contacto y Redes Digitales</h3>
                    </div>

                    <div className="grid md:grid-cols-3 gap-4">

                        <div className="space-y-2">
                            <Label className="flex items-center gap-1.5 text-sm font-medium"><Phone className="h-4 w-4 text-[#6b1d1d]" /> Celular <span className="text-red-500">*</span></Label>
                            <Input
                                value={getString("celular")}
                                onChange={(e) => {
                                    const value = e.target.value.replace(/\D/g, "")
                                    setField("celular", value)
                                }}
                                className={`h-11 rounded-xl placeholder:text-gray-300 ${errors.celular ? "border-red-500" : ""}`}
                                placeholder="3001234567"
                            />
                        </div>

                        <div className="space-y-2">
                            <Label className="flex items-center gap-1.5 text-sm font-medium"><Mail className="h-4 w-4 text-[#6b1d1d]" /> Correo</Label>
                            <Input
                                placeholder="agencia@email.com"
                                value={getString("correo")}
                                onChange={(e) => setField("correo", e.target.value)}
                                className="h-11 rounded-xl placeholder:text-gray-300"
                            />
                        </div>

                        <div className="space-y-2">
                            <Label className="flex items-center gap-1.5 text-sm font-medium"><MessageCircle className="h-4 w-4 text-[#6b1d1d]" /> WhatsApp</Label>
                            <Input
                                id="agencia-whatsapp"
                                value={getString("whatsapp")}
                                onChange={(e) => {
                                    const value = e.target.value.replace(/\D/g, "")
                                    setField("whatsapp", value)
                                }}
                                className={`h-11 rounded-xl placeholder:text-gray-300 ${errors.whatsapp ? "border-red-500" : ""}`}
                                placeholder="3001234567"
                            />
                        </div>

                        <div className="space-y-2">
                            <Label className="flex items-center gap-1.5 text-sm font-medium"><Instagram className="h-4 w-4 text-[#6b1d1d]" /> Instagram</Label>
                            <Input
                                id="agencia-instagram"
                                placeholder="@agencia_ejemplo"
                                value={getString("instagram")}
                                onChange={(e) => setField("instagram", e.target.value)}
                                className={`h-11 rounded-xl placeholder:text-gray-300 ${errors.instagram ? "border-red-500" : ""}`}
                            />
                        </div>

                        <div className="space-y-2">
                            <Label className="flex items-center gap-1.5 text-sm font-medium"><Facebook className="h-4 w-4 text-[#6b1d1d]" /> Facebook</Label>
                            <Input
                                id="agencia-facebook"
                                placeholder="https://facebook.com/agencia"
                                value={getString("facebook")}
                                onChange={(e) => setField("facebook", e.target.value)}
                                className={`h-11 rounded-xl placeholder:text-gray-300 ${errors.facebook ? "border-red-500" : ""}`}
                            />
                        </div>

                        <div className="space-y-2">
                            <Label className="flex items-center gap-1.5 text-sm font-medium"><Globe className="h-4 w-4 text-[#6b1d1d]" /> Sitio Web</Label>
                            <Input
                                id="agencia-web"
                                placeholder="https://agencia-ejemplo.com"
                                value={getString("web")}
                                onChange={(e) => setField("web", e.target.value)}
                                className={`h-11 rounded-xl placeholder:text-gray-300 ${errors.web ? "border-red-500" : ""}`}
                            />
                        </div>

                    </div>
                    {/* 4. DESCRIPCIÓN / OBSERVACIONES */}
                </motion.section>
                <motion.section
                    variants={container}
                    initial="hidden"
                    animate="show"
                    className="bg-white p-6 rounded-2xl border shadow-sm"
                >
                    <div className="flex items-center gap-3 mb-2">
                        <span className="w-8 h-8 rounded-full bg-[#d4a84b]/20 text-[#d4a84b] flex items-center justify-center text-sm font-bold">4</span>
                        <h3 className="text-lg font-semibold">Observaciones / Descripción</h3>
                    </div>

                    <p className="text-sm text-gray-500 mb-4">
                        Agrega una breve descripción de la agencia de viajes, sus servicios principales, tipos de destinos que ofrece, el tipo de experiencia que brinda a los viajeros y cualquier información relevante que ayude a los usuarios a conocerla mejor.
                    </p>

                    <motion.div variants={item} className="space-y-2">
                        <Textarea
                            placeholder="Ej: Agencia de Viajes con servicios de turismo. Ofrecemos viajes a lugares turiísticos, playas, parques, montañas, etc. Nuestros servicios son personalizados y adaptados a las necesidades de cada viajero."
                            value={getString("observaciones" as DataKeys)}
                            onChange={(e) =>
                                setField("observaciones" as DataKeys, e.target.value)
                            }
                            rows={4}
                            className="rounded-xl resize-none placeholder:text-gray-300"
                        />
                    </motion.div>
                </motion.section>

                {/* 5. GALERÍA (las agencias no manejan ubicación: la BD no tiene campos de mapa) */}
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
                        Guardar
                    </Button>
                </div>

            </form>
        </div>
    )
}