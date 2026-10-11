"use client"

import { useCallback } from "react"
import { Label } from "@/components/ui/label"
import { Upload, X, ImageIcon, Star } from "lucide-react"
import { useAlert } from "@/components/global-alert"
import { useConfirmation } from "@/components/confirmacion-alert"

export interface ImageFile {
    id: string
    file: File
    preview: string
}

export interface GaleriaFormProps {
    newImages: ImageFile[]
    setNewImages: React.Dispatch<React.SetStateAction<ImageFile[]>>
    existingImages: any[]
    setExistingImages: React.Dispatch<React.SetStateAction<any[]>>
    fotosAEliminar: number[]
    setFotosAEliminar: React.Dispatch<React.SetStateAction<number[]>>
    /**
     * Identifica la imagen de portada.
     * - Si es un string que empieza con "new-", es el `id` de un ImageFile nuevo.
     * - Si es un número, es el `id_foto*` de una imagen existente en la BD.
     * - null = sin portada definida (se usará la primera).
     */
    portadaKey: string | number | null
    setPortadaKey: React.Dispatch<React.SetStateAction<string | number | null>>
}

export function GaleriaForm({
    newImages,
    setNewImages,
    existingImages,
    setExistingImages,
    fotosAEliminar,
    setFotosAEliminar,
    portadaKey,
    setPortadaKey,
}: GaleriaFormProps) {
    const { showAlert } = useAlert()
    const { confirm } = useConfirmation()

    // 🛠️ Convierte URLs de Google Drive a miniaturas de alta calidad
    const getDriveImage = (url: string) => {
        if (!url) return "";
        const match = url.match(/[-\w]{25,}/);
        if (!match) return url;
        return `https://drive.google.com/thumbnail?id=${match[0]}&sz=w2000`;
    };

    // Extrae dinámicamente el ID real de la BD
    const getFotoId = (img: any): number | undefined => {
        const idVal = img.id || img.id_foto || img.id_foto_hotel || img.id_foto_restaurante || img.id_foto_atractivo;
        return idVal ? Number(idVal) : undefined;
    }

    const onDropImages = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files) {
            const filesArray = Array.from(e.target.files)

            if (existingImages.length + newImages.length + filesArray.length > 8) {
                showAlert("error", "Límite de imágenes superado", "Puedes subir un máximo de 8 imágenes promocionales.")
                return
            }

            const validFiles: ImageFile[] = []
            for (const file of filesArray) {
                if (file.size > 5 * 1024 * 1024) {
                    showAlert("error", "Archivo muy pesado", `La imagen ${file.name} supera el límite de 5MB.`)
                    continue
                }
                validFiles.push({
                    id: Math.random().toString(36).substring(2, 9),
                    file,
                    preview: URL.createObjectURL(file)
                })
            }

            if (validFiles.length > 0) {
                setNewImages((prev) => [...prev, ...validFiles])
            }
        }
    }, [existingImages, newImages, showAlert, setNewImages])

    const removeNewImage = (id: string) => {
        setNewImages((prev) => prev.filter((img) => img.id !== id))
        // Si era la portada, limpiar
        if (portadaKey === `new-${id}`) setPortadaKey(null)
    }

    const removeExistingImage = async (img: any, index: number) => {
        const fotoId = getFotoId(img)

        const isConfirmed = await confirm({
            title: "¿Eliminar imagen existente?",
            message: "Esta acción quitará la foto inmediatamente de la galería pública al guardar los cambios.",
            variant: "danger"
        })

        if (isConfirmed) {
            if (fotoId !== undefined) {
                setFotosAEliminar((prev) => [...prev, fotoId])
                // Si era la portada, limpiar
                if (portadaKey === fotoId) setPortadaKey(null)
            }

            setExistingImages((prev) => prev.filter((item, i) => {
                const itemId = getFotoId(item)
                return itemId !== undefined && fotoId !== undefined ? itemId !== fotoId : i !== index;
            }))

            showAlert("success", "Imagen removida", "La imagen se ha programado para ser eliminada.")
        }
    }

    const isPortada = (key: string | number) => portadaKey === key

    const togglePortadaExisting = (img: any) => {
        const fotoId = getFotoId(img)
        if (fotoId === undefined) return
        setPortadaKey(isPortada(fotoId) ? null : fotoId)
    }

    const togglePortadaNew = (imgId: string) => {
        const key = `new-${imgId}`
        setPortadaKey(isPortada(key) ? null : key)
    }

    const totalImages = existingImages.length + newImages.length
    const portadaLabel = portadaKey === null
        ? totalImages > 0
            ? "Se usará la primera imagen como portada"
            : "Sin imágenes"
        : "Portada seleccionada ✓"

    return (
        <section className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-6 mt-6">

            {/* HEADER */}
            <div className="flex items-start justify-between">
                <div>
                    <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                        <ImageIcon className="h-5 w-5 text-[#6b1d1d]" />
                        Galería del Establecimiento
                    </h3>
                    <p className="text-sm text-gray-500 mt-1 max-w-xl">
                        Sube las imágenes del lugar. Haz clic en{" "}
                        <span className="inline-flex items-center gap-0.5 font-medium text-amber-600">
                            <Star className="h-3 w-3 fill-amber-500 text-amber-500" /> Portada
                        </span>{" "}
                        sobre cualquier imagen para marcarla como imagen principal.
                    </p>
                </div>
            </div>

            {/* ESTADO DE PORTADA */}
            <div className={`rounded-lg px-4 py-2.5 text-sm flex items-center gap-2 ${portadaKey !== null ? "bg-amber-50 text-amber-800 border border-amber-200" : "bg-gray-50 text-gray-500 border border-gray-100"}`}>
                <Star className={`h-4 w-4 ${portadaKey !== null ? "fill-amber-500 text-amber-500" : "text-gray-400"}`} />
                {portadaLabel}
            </div>

            {/* DROPZONE */}
            <div className="relative border-2 border-dashed border-gray-200 rounded-2xl p-10 text-center cursor-pointer transition-all hover:border-[#6b1d1d]/50 hover:bg-gray-50 group">
                <input
                    type="file"
                    multiple
                    accept="image/*"
                    onChange={onDropImages}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
                <div className="flex flex-col items-center justify-center gap-3">
                    <div className="p-4 rounded-full bg-red-50 text-[#6b1d1d] group-hover:scale-110 transition-transform shadow-sm">
                        <Upload className="h-6 w-6" />
                    </div>
                    <div>
                        <p className="text-sm font-semibold text-gray-700">
                            Arrastra o selecciona imágenes
                        </p>
                        <p className="text-xs text-gray-400 mt-1">
                            JPG, PNG o WEBP · Máximo recomendado 5MB · Máx. 8 imágenes
                        </p>
                    </div>
                    {newImages.length > 0 && (
                        <div className="mt-2 px-3 py-1 rounded-full bg-green-50 text-green-600 text-xs font-medium">
                            {newImages.length} imagen{newImages.length !== 1 ? "es" : ""} listas para subir
                        </div>
                    )}
                </div>
            </div>

            {/* EXISTENTES */}
            {existingImages.length > 0 && (
                <div className="space-y-3">
                    <Label className="text-xs font-bold text-gray-400 uppercase tracking-wider">
                        Imágenes actuales
                    </Label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-4">
                        {existingImages.map((img, index) => {
                            const fotoId = getFotoId(img) ?? index
                            const srcUrl = img.url_foto || img.url || img.ruta || ""
                            const esPortada = isPortada(typeof fotoId === "number" ? fotoId : index)

                            return (
                                <div
                                    key={fotoId}
                                    className={`relative aspect-video rounded-xl overflow-hidden border group shadow-sm bg-gray-50 transition-all ${esPortada ? "border-amber-400 ring-2 ring-amber-300" : "border-gray-100"}`}
                                >
                                    <img
                                        src={getDriveImage(srcUrl)}
                                        alt="Establecimiento"
                                        className="w-full h-full object-cover"
                                        loading="lazy"
                                        referrerPolicy="no-referrer"
                                    />

                                    {/* Badge portada */}
                                    {esPortada && (
                                        <div className="absolute top-1.5 left-1.5 flex items-center gap-0.5 bg-amber-500 text-white text-[10px] font-semibold px-2 py-0.5 rounded-full shadow">
                                            <Star className="h-2.5 w-2.5 fill-white" /> Portada
                                        </div>
                                    )}

                                    {/* Overlay con acciones */}
                                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-end justify-between p-2">
                                        <button
                                            type="button"
                                            onClick={() => removeExistingImage(img, index)}
                                            className="w-7 h-7 bg-red-500 text-white rounded-full flex items-center justify-center hover:bg-red-600 transition-colors shadow-md"
                                        >
                                            <X className="h-4 w-4" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => togglePortadaExisting(img)}
                                            className={`flex items-center gap-1 text-[10px] font-semibold px-2 py-1 rounded-full shadow transition ${esPortada ? "bg-amber-500 text-white" : "bg-white/90 text-gray-700 hover:bg-amber-100"}`}
                                        >
                                            <Star className={`h-3 w-3 ${esPortada ? "fill-white" : "text-amber-500"}`} />
                                            {esPortada ? "Portada" : "Hacer portada"}
                                        </button>
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                </div>
            )}

            {/* NUEVAS */}
            {newImages.length > 0 && (
                <div className="space-y-3">
                    <Label className="text-xs font-bold text-green-600 uppercase tracking-wider">
                        Nuevas imágenes
                    </Label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-4">
                        {newImages.map((image, index) => {
                            const key = `new-${image.id}`
                            const esPortada = isPortada(key)

                            return (
                                <div
                                    key={image.id}
                                    className={`relative aspect-video rounded-xl overflow-hidden border group shadow-sm bg-gray-50 transition-all ${esPortada ? "border-amber-400 ring-2 ring-amber-300" : "border-green-100"}`}
                                >
                                    <img
                                        src={image.preview}
                                        alt={`preview-${index}`}
                                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                    />

                                    {/* Badge portada */}
                                    {esPortada ? (
                                        <div className="absolute top-1.5 left-1.5 flex items-center gap-0.5 bg-amber-500 text-white text-[10px] font-semibold px-2 py-0.5 rounded-full shadow">
                                            <Star className="h-2.5 w-2.5 fill-white" /> Portada
                                        </div>
                                    ) : (
                                        <div className="absolute top-1.5 left-1.5 bg-green-500 text-white text-[10px] px-2 py-0.5 rounded-full">
                                            Nueva
                                        </div>
                                    )}

                                    {/* Overlay con acciones */}
                                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-end justify-between p-2">
                                        <button
                                            type="button"
                                            onClick={() => removeNewImage(image.id)}
                                            className="w-7 h-7 bg-red-500 text-white rounded-full flex items-center justify-center hover:bg-red-600"
                                        >
                                            <X className="h-4 w-4" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => togglePortadaNew(image.id)}
                                            className={`flex items-center gap-1 text-[10px] font-semibold px-2 py-1 rounded-full shadow transition ${esPortada ? "bg-amber-500 text-white" : "bg-white/90 text-gray-700 hover:bg-amber-100"}`}
                                        >
                                            <Star className={`h-3 w-3 ${esPortada ? "fill-white" : "text-amber-500"}`} />
                                            {esPortada ? "Portada" : "Hacer portada"}
                                        </button>
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                </div>
            )}
        </section>
    )
}
