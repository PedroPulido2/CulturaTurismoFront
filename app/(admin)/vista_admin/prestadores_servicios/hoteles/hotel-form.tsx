import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Loader2, ArrowLeft, Save, Building2, MapPin, User, Phone, Mail, MessageCircle, Instagram, Facebook, Globe, BedDouble, FileText } from "lucide-react"
import { GaleriaForm, type ImageFile } from "../components/galeria-form"
import { InteractiveMapPicker, type Coordinates } from "@/app/(admin)/vista_admin/components/interactive-map-picker"
import { extractCoords } from "@/lib/coordenadas"
import type { Hotel } from "../types"
import { motion } from "framer-motion"
import { useAlert } from "@/components/global-alert"
import { useConfirmation } from "@/components/confirmacion-alert"
import { aplicarErroresBackend, traducirMensajeServidor } from "@/lib/form-errors"

interface HotelFormProps {
    hotel?: Hotel & { fotosOriginales?: any[] } | null
    nextIdNum?: string
    existingIds?: (string | number)[]
    onBack: () => void
    onSave: (data: Partial<Hotel> & {
        imageFiles?: File[]
        fotosAEliminar?: number[]
        id_foto_portada?: number | null
        latitud?: number | null
        longitud?: number | null
        pkId?: string
    }) => Promise<void>
}

export function HotelForm({ hotel, nextIdNum, existingIds, onBack, onSave }: HotelFormProps) {
    const { showAlert } = useAlert()
    const { confirm } = useConfirmation()

    const [isSubmitting, setIsSubmitting] = useState(false)
    const [errors, setErrors] = useState<Record<string, boolean>>({})

    const [newImages, setNewImages] = useState<ImageFile[]>([])
    const [existingImages, setExistingImages] = useState<any[]>([])
    const [fotosAEliminar, setFotosAEliminar] = useState<number[]>([])
    const [portadaId, setPortadaId] = useState<number | null>(null)
    const [idNum, setIdNum] = useState(nextIdNum || "")

    useEffect(() => {
        if (!hotel && nextIdNum) setIdNum(nextIdNum)
    }, [nextIdNum, hotel])

    const [coords, setCoords] = useState<Coordinates | null>(
        () => extractCoords(hotel) as Coordinates | null
    )

    useEffect(() => {
        if (hotel?.fotosOriginales) {
            setExistingImages(hotel.fotosOriginales)
            // Inicializar portada con la foto marcada como portada en la base de datos
            const portadaExistente = hotel.fotosOriginales.find((f: any) => f.is_portada)
            setPortadaId(portadaExistente?.id_foto || portadaExistente?.id || null)
        }
    }, [hotel])

    // Actualizar coordenadas cuando cambia el hotel (lee top-level y direccion.{latitud,longitud})
    useEffect(() => {
        setCoords(extractCoords(hotel) as Coordinates | null)
    }, [hotel])

    const [data, setData] = useState({
        nombre: hotel?.nombre || "",
        celular: hotel?.telefono || "",
        correo: hotel?.correo || "",
        rnt: hotel?.rnt || "",
        direccion: hotel?.direccion || "",
        nombre_contacto: hotel?.nombre_contacto || "",

        n_habitaciones_totales: hotel?.n_habitaciones_totales !== null && hotel?.n_habitaciones_totales !== undefined ? Number(hotel.n_habitaciones_totales) : 0,
        n_habitaciones_simples: hotel?.n_habitaciones_simples !== null && hotel?.n_habitaciones_simples !== undefined ? Number(hotel.n_habitaciones_simples) : 0,
        n_habitaciones_dobles: hotel?.n_habitaciones_dobles !== null && hotel?.n_habitaciones_dobles !== undefined ? Number(hotel.n_habitaciones_dobles) : 0,
        n_habitaciones_suites: hotel?.n_habitaciones_suites !== null && hotel?.n_habitaciones_suites !== undefined ? Number(hotel.n_habitaciones_suites) : 0,

        petfriendly: hotel?.petfriendly || false,
        acceso_discapacidad: hotel?.acceso_discapacidad || false,
        parqueadero: hotel?.parqueadero || false,
        restaurante: hotel?.restaurante || false,

        calificacion_salud: hotel?.calificacion_salud,
        visita_inspeccion_turismo: !!hotel?.visita_inspeccion_turismo,

        observaciones: hotel?.observaciones || (hotel as any)?.observacion || (hotel as any)?.descripcion || "",

        instagram: hotel?.instagram || "",
        facebook: hotel?.facebook || "",
        whatsapp: hotel?.whatsapp || "",
        web: hotel?.web || "",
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
    const getBoolean = (key: DataKeys) => Boolean(data[key])

    const validate = () => {
        const newErrors: Record<string, boolean> = {}

        if (!getString("nombre").trim()) newErrors.nombre = true
        if (!getString("celular").trim()) newErrors.celular = true
        if (!getString("rnt").trim()) newErrors.rnt = true
        if (!getString("direccion").trim()) newErrors.direccion = true
        if (!coords) newErrors.ubicacion = true

        setErrors(newErrors)
        const isValid = Object.keys(newErrors).length === 0
        if (!isValid) {
            showAlert("warning", "Campos obligatorios", "Por favor completa todos los campos requeridos marcados en rojo, incluida la ubicación en el mapa.")
            if (newErrors.ubicacion) {
                requestAnimationFrame(() => {
                    document.getElementById("mapa-ubicacion-hotel")?.scrollIntoView({ behavior: "smooth", block: "center" })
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

        if (hotel) {
            const isConfirmed = await confirm({
                title: "Actualizar hotel",
                message: "Se guardarán todos los cambios realizados en el hotel.",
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
                categoria: "Hotel" as const,
                ...(hotel ? {} : { pkId: `HOT-${idNum.trim().padStart(3, "0")}` }),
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
                    nombre: "nombre", celular: "celular", correo: "correo", rnt: "rnt",
                    direccion: "direccion", nombre_contacto: "nombre_contacto",
                    n_habitaciones_totales: "n_habitaciones_totales",
                    calificacion_salud: "calificacion_salud",
                    fotos: "__galeria__", "fotos.0": "__galeria__",
                    redes_sociales: "web", latitud: "ubicacion", longitud: "ubicacion",
                },
                etiquetas: {
                    nombre: "Nombre", celular: "Celular", correo: "Correo", rnt: "RNT",
                    direccion: "Dirección", nombre_contacto: "Contacto",
                    n_habitaciones_totales: "Habitaciones",
                    calificacion_salud: "Concepto sanitario", fotos: "Galería",
                    redes_sociales: "Redes sociales", latitud: "Ubicación en el mapa", longitud: "Ubicación en el mapa",
                },
                elementos: {
                    ubicacion: "mapa-ubicacion-hotel",
                    facebook: "hotel-facebook", instagram: "hotel-instagram",
                    web: "hotel-web", whatsapp: "hotel-whatsapp",
                },
            })
            if (!aplicado) showAlert("error", "Error al guardar", traducirMensajeServidor((err as Error)?.message || "Ocurrió un error al guardar el hotel."))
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
                            <Building2 className="h-7 w-7" />
                            {hotel ? "Editar Hotel" : "Nuevo Hotel"}
                        </h2>
                        <p className="text-white/80">
                            Gestión profesional del alojamiento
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

                {/* 1. INFORMACIÓN GENERAL */}
                <motion.section
                    variants={container}
                    initial="hidden"
                    animate="show"
                    className="bg-white p-6 rounded-2xl border shadow-sm"
                >
                    <div className="flex items-center gap-3 mb-4">
                        <span className="w-8 h-8 rounded-full bg-[#d4a84b]/20 text-[#d4a84b] flex items-center justify-center text-sm font-bold">1</span>
                        <h3 className="text-lg font-semibold">Información General</h3>
                    </div>
                    <p className="text-sm text-gray-500 mb-6">
                        Completa la información básica del establecimiento
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

                        {[
                            { label: "Nombre", key: "nombre", placeholder: "Hotel Los Alpes", icon: Building2, required: true },
                            { label: "RNT", key: "rnt", placeholder: "12345", icon: FileText, required: true },
                            { label: "Dirección", key: "direccion", placeholder: "Cra 14 #12-30 Sogamoso", icon: MapPin, required: true },
                            { label: "Nombre Contacto", key: "nombre_contacto", placeholder: "Juan Pérez", icon: User, required: false }
                        ].map((f) => (
                            <motion.div key={f.key} variants={item} className="space-y-2">
                                <Label className="flex items-center gap-1.5 text-sm font-medium"><f.icon className="h-4 w-4 text-[#6b1d1d]" /> {f.label} {f.required && <span className="text-red-500">*</span>}</Label>
                                <Input
                                    placeholder={f.placeholder}
                                    value={getString(f.key as DataKeys)}
                                    onChange={(e) => {
                                        let value = e.target.value

                                        // Si es RNT → solo números
                                        if (f.key === "rnt") {
                                            value = value.replace(/\D/g, "")
                                        }

                                        setField(f.key as DataKeys, value)
                                    }}
                                    className="h-11 rounded-xl placeholder:text-gray-300"
                                />
                            </motion.div>
                        ))}
                    </div>
                </motion.section>

                {/* 2. HABITACIONES */}
                <motion.section
                    variants={container}
                    initial="hidden"
                    animate="show"
                    className="bg-white p-6 rounded-2xl border shadow-sm"
                >
                    <div className="flex items-center gap-3 mb-4">
                        <span className="w-8 h-8 rounded-full bg-[#d4a84b]/20 text-[#d4a84b] flex items-center justify-center text-sm font-bold">2</span>
                        <h3 className="text-lg font-semibold">Habitaciones</h3>
                    </div>

                    <div className="grid md:grid-cols-4 gap-4">
                        {[
                            { label: "Totales", key: "n_habitaciones_totales" },
                            { label: "Simples", key: "n_habitaciones_simples" },
                            { label: "Dobles", key: "n_habitaciones_dobles" },
                            { label: "Suites", key: "n_habitaciones_suites" }
                        ].map((f) => (
                            <motion.div key={f.key} variants={item} className="space-y-2">
                                <Label className="flex items-center gap-1.5 text-sm font-medium"><BedDouble className="h-4 w-4 text-[#6b1d1d]" /> {f.label}</Label>
                                <Input
                                    type="number"
                                    value={getNumber(f.key as DataKeys)}
                                    onChange={(e) => {
                                        const value = e.target.value ? Math.max(0, Number(e.target.value)) : 0
                                        setField(f.key as DataKeys, value)
                                    }}
                                    className="h-11 rounded-xl"
                                />
                            </motion.div>
                        ))}
                    </div>
                </motion.section>

                {/* 3. SERVICIOS */}
                <motion.section className="bg-white p-6 rounded-2xl border">
                    <div className="flex items-center gap-3 mb-4">
                        <span className="w-8 h-8 rounded-full bg-[#d4a84b]/20 text-[#d4a84b] flex items-center justify-center text-sm font-bold">3</span>
                        <h3 className="text-lg font-semibold">Servicios</h3>
                    </div>

                    <div className="grid md:grid-cols-4 gap-4">

                        {[
                            { label: "Pet Friendly", key: "petfriendly" },
                            { label: "Discapacidad", key: "acceso_discapacidad" },
                            { label: "Parqueadero", key: "parqueadero" },
                            { label: "Restaurante", key: "restaurante" }
                        ].map((f) => (
                            <motion.div
                                key={f.key}
                                whileHover={{ scale: 1.03 }}
                                whileTap={{ scale: 0.97 }}
                                onClick={() =>
                                    setField(
                                        f.key as DataKeys,
                                        !getBoolean(f.key as DataKeys)
                                    )
                                }
                                className={`cursor-pointer p-4 rounded-xl border transition duration-200 hover:shadow-md ${getBoolean(f.key as DataKeys)
                                    ? "bg-green-50 border-green-500 shadow-sm"
                                    : "bg-white hover:bg-slate-50"
                                    }`}
                            >
                                <p className="font-medium">{f.label}</p>
                            </motion.div>
                        ))}
                    </div>
                </motion.section>


                {/* 4. INSPECCIONES */}
                <motion.section className="bg-white p-6 rounded-2xl border">
                    <div className="flex items-center gap-3 mb-4">
                        <span className="w-8 h-8 rounded-full bg-[#d4a84b]/20 text-[#d4a84b] flex items-center justify-center text-sm font-bold">4</span>
                        <h3 className="text-lg font-semibold">Inspecciones</h3>
                    </div>

                    <div className="grid md:grid-cols-2 gap-4">

                        {/* SANIDAD */}
                        <motion.div
                            className="p-5 rounded-xl border bg-white transition duration-200"
                        >
                            <div className="flex flex-col gap-3">
                                <div>
                                    <label
                                        htmlFor="calificacion_salud"
                                        className="block font-semibold text-gray-800"
                                    >
                                        Concepto Sanitario
                                    </label>

                                    <p className="text-sm text-gray-500 mt-1">
                                        Ingresa la calificación numérica obtenida según
                                        los indicadores de sanidad del establecimiento.
                                    </p>
                                </div>

                                <input
                                    id="calificacion_salud"
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    max="100.00"
                                    value={getNumber("calificacion_salud" as DataKeys) ?? ""}
                                    onKeyDown={(e) => {
                                        if (e.key === ",") {
                                            e.preventDefault();
                                        }
                                    }}
                                    onChange={(e) => {
                                        const value = e.target.value;

                                        setField(
                                            "calificacion_salud" as DataKeys,
                                            value === "" ? "" : Number(value)
                                        );
                                    }}
                                    placeholder="Ingresa la calificación"
                                    className="w-full rounded-lg border border-gray-300 bg-gray-50 px-3 py-2 text-sm outline-none transition focus:border-[#6b1d1d] focus:bg-white focus:ring-2 focus:ring-[#6b1d1d]/10"
                                />
                            </div>
                        </motion.div>

                        {/* TURISMO */}
                        <motion.div
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.98 }}
                            onClick={() =>
                                setField(
                                    "visita_inspeccion_turismo" as DataKeys,
                                    !getBoolean("visita_inspeccion_turismo" as DataKeys)
                                )
                            }
                            className={`cursor-pointer p-5 rounded-xl border transition duration-200 ${getBoolean("visita_inspeccion_turismo" as DataKeys)
                                ? "bg-green-50 border-green-500 shadow-sm"
                                : "bg-white hover:bg-slate-50"
                                }`}
                        >
                            <div className="flex items-start justify-between gap-4">

                                <div>
                                    <p className="font-semibold text-gray-800">
                                        Inspección de Turismo
                                    </p>
                                    <p className="text-sm text-gray-500 mt-1">
                                        Registra si el establecimiento ha recibido y aprobado una
                                        visita oficial de inspección turística por parte de las autoridades.
                                    </p>
                                </div>
                            </div>
                        </motion.div>

                    </div>
                </motion.section>

                {/* 5. CONTACTO */}
                <motion.section className="bg-white p-6 rounded-2xl border">
                    <div className="flex items-center gap-3 mb-4">
                        <span className="w-8 h-8 rounded-full bg-[#d4a84b]/20 text-[#d4a84b] flex items-center justify-center text-sm font-bold">5</span>
                        <h3 className="text-lg font-semibold">Contacto y Redes</h3>
                    </div>

                    <div className="grid md:grid-cols-3 gap-4">

                        <div className="space-y-2">
                            <Label className="flex items-center gap-1.5 text-sm font-medium"><Phone className="h-4 w-4 text-[#6b1d1d]" /> Celular <span className="text-red-500">*</span></Label>
                            <Input
                                value={getString("celular")}
                                onChange={(e) => {
                                    const value = e.target.value.replace(/\D/g, "")
                                    setField("celular" as DataKeys, value)
                                }}
                                className="h-11 rounded-xl placeholder:text-gray-300"
                                placeholder="3001234567"
                            />
                        </div>

                        <div className="space-y-2">
                            <Label className="flex items-center gap-1.5 text-sm font-medium"><Mail className="h-4 w-4 text-[#6b1d1d]" /> Correo</Label>
                            <Input
                                placeholder="hotel@email.com"
                                value={getString("correo" as DataKeys)}
                                onChange={(e) =>
                                    setField("correo" as DataKeys, e.target.value)
                                }
                                className="h-11 rounded-xl placeholder:text-gray-300"
                            />
                        </div>

                        <div className="space-y-2">
                            <Label className="flex items-center gap-1.5 text-sm font-medium"><MessageCircle className="h-4 w-4 text-[#6b1d1d]" /> WhatsApp</Label>
                            <Input
                                id="hotel-whatsapp"
                                value={getString("whatsapp")}
                                onChange={(e) => {
                                    const value = e.target.value.replace(/\D/g, "")
                                    setField("whatsapp" as DataKeys, value)
                                }}
                                className={`h-11 rounded-xl placeholder:text-gray-300 ${errors.whatsapp ? "border-red-500" : ""}`}
                                placeholder="3001234567"
                            />
                        </div>

                        <div className="space-y-2">
                            <Label className="flex items-center gap-1.5 text-sm font-medium"><Instagram className="h-4 w-4 text-[#6b1d1d]" /> Instagram</Label>
                            <Input
                                id="hotel-instagram"
                                placeholder="@hotel_ejemplo"
                                value={getString("instagram" as DataKeys)}
                                onChange={(e) =>
                                    setField("instagram" as DataKeys, e.target.value)
                                }
                                className={`h-11 rounded-xl placeholder:text-gray-300 ${errors.instagram ? "border-red-500" : ""}`}
                            />
                        </div>

                        <div className="space-y-2">
                            <Label className="flex items-center gap-1.5 text-sm font-medium"><Facebook className="h-4 w-4 text-[#6b1d1d]" /> Facebook</Label>
                            <Input
                                id="hotel-facebook"
                                placeholder="Https://facebook.com/hotel.ejemplo"
                                value={getString("facebook" as DataKeys)}
                                onChange={(e) =>
                                    setField("facebook" as DataKeys, e.target.value)
                                }
                                className={`h-11 rounded-xl placeholder:text-gray-300 ${errors.facebook ? "border-red-500" : ""}`}
                            />
                        </div>

                        <div className="space-y-2">
                            <Label className="flex items-center gap-1.5 text-sm font-medium"><Globe className="h-4 w-4 text-[#6b1d1d]" /> Sitio Web</Label>
                            <Input
                                id="hotel-web"
                                placeholder="https://hotel-ejemplo.com"
                                value={getString("web" as DataKeys)}
                                onChange={(e) =>
                                    setField("web" as DataKeys, e.target.value)
                                }
                                className={`h-11 rounded-xl placeholder:text-gray-300 ${errors.web ? "border-red-500" : ""}`}
                            />
                        </div>

                    </div>
                </motion.section>
                {/* 6. DESCRIPCIÓN / OBSERVACIONES */}
                <motion.section
                    variants={container}
                    initial="hidden"
                    animate="show"
                    className="bg-white p-6 rounded-2xl border shadow-sm"
                >
                    <div className="flex items-center gap-3 mb-4">
                        <span className="w-8 h-8 rounded-full bg-[#d4a84b]/20 text-[#d4a84b] flex items-center justify-center text-sm font-bold">6</span>
                        <h3 className="text-lg font-semibold">Descripción del Alojamiento</h3>
                    </div>

                    <p className="text-sm text-gray-500 mb-4">
                        Agrega una breve descripción del hotel, su ambiente, servicios destacados
                        o cualquier información importante que ayude a los usuarios a conocerlo mejor.
                    </p>

                    <motion.div variants={item} className="space-y-2">
                        <Textarea
                            placeholder="Ej: Hotel ubicado en zona central, ideal para turismo familiar. Cuenta con ambiente tranquilo, servicio 24h y desayuno incluido..."
                            value={getString("observaciones" as DataKeys)}
                            onChange={(e) =>
                                setField("observaciones" as DataKeys, e.target.value)
                            }
                            rows={4}
                            className="rounded-xl mt-2 resize-none placeholder:text-gray-300"
                        />
                    </motion.div>
                </motion.section>

                {/*7. UBICACIÓN EN MAPA */}
                <section className="bg-white p-6 rounded-2xl border shadow-sm">
                    <div className="flex items-center gap-3 mb-4">
                        <span className="w-8 h-8 rounded-full bg-[#d4a84b]/20 text-[#d4a84b] flex items-center justify-center text-sm font-bold">7</span>
                        <h3 className="text-lg font-semibold flex items-center gap-2">
                            <MapPin className="h-5 w-5 text-[#6b1d1d]" />
                            Ubicación en el mapa <span className="text-red-500">*</span>
                        </h3>
                    </div>
                    <p className="text-sm text-gray-500 mb-5">
                        Haz clic en cualquier punto del mapa para seleccionar la ubicación exacta. También puedes buscar por dirección.
                    </p>
                    <div id="mapa-ubicacion-hotel" className={errors.ubicacion ? "rounded-2xl ring-2 ring-red-500 ring-offset-2" : "rounded-2xl"}>
                        <InteractiveMapPicker
                            value={coords}
                            onChange={(c) => {
                                setCoords(c.lat === 0 && c.lng === 0 ? null : c)
                                if (errors.ubicacion) setErrors((prev) => ({ ...prev, ubicacion: false }))
                            }}
                            addressHint={(data as any).direccion || (data as any).nombre}
                        />
                    </div>
                    {errors.ubicacion && (
                        <p className="text-red-500 text-xs mt-2">Selecciona la ubicación del hotel en el mapa.</p>
                    )}
                </section>

                {/* 8. GALERÍA */}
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