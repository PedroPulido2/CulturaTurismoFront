"use client"

import { useState, useEffect } from "react"
import { AttractionsTable, Attraction } from "../atracciones/page"
import { AttractionForm } from "../atracciones/attraction-form"
import { useAlert } from "@/components/global-alert"
import { apiUrl, getAuthHeaders } from "@/lib/api"
import { mapearRedesSociales } from "@/lib/redes-sociales"

export default function AdminTourismPage() {
    const [view, setView] = useState<"table" | "form">("table")
    const [currentAttraction, setCurrentAttraction] = useState<Attraction | null>(null)
    const [attractions, setAttractions] = useState<Attraction[]>([])
    const [isLoading, setIsLoading] = useState(true)

    const { showAlert } = useAlert()

    // 1. Modificar Visibilidad (PATCH /api/tourism/{id}/visibility)
    const handleToggleActive = async (id: string, is_visible: boolean) => {
        setAttractions((prev) =>
            prev.map((attr) =>
                attr.id === id ? { ...attr, is_visible: is_visible } : attr
            )
        );

        try {
            const response = await fetch(apiUrl(`tourism/${id}/visibility`), {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json",
                    "Accept": "application/json",
                    ...getAuthHeaders()
                },
                body: JSON.stringify({ is_visible: is_visible }),
            });

            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(result.message || "Error al actualizar en el servidor");
            }

            showAlert("success", "Visibilidad actualizada", is_visible ? "El atractivo ahora es visible al público." : "El atractivo ahora está oculto.")
        } catch (error) {
            console.error("Error al cambiar visibilidad:", error);

            setAttractions((prev) =>
                prev.map((attr) =>
                    attr.id === id ? { ...attr, is_visible: !is_visible } : attr
                )
            );

            showAlert("error", "Error de actualización", "No se pudo cambiar la visibilidad. Verifica tu conexión.");
        }
    };

    // 2. CARGAR TODOS LOS ATRACTIVOS (GET /api/tourism)
    const fetchAttractions = async () => {
        setIsLoading(true)
        try {
            const response = await fetch(apiUrl("tourism"))
            if (!response.ok) throw new Error("Error en el servidor")
            const result = await response.json()

            if (result.success && result.data) {
                const mapped: Attraction[] = result.data.map((item: any) => {
                    let finalImageUrl = "";

                    if (item.fotos && item.fotos.length > 0) {
                        const portadaFoto = item.fotos.find((f: any) => f.is_portada) || item.fotos[0]
                        const rawUrl = portadaFoto.url_foto;

                        if (rawUrl && rawUrl.includes("drive.google.com")) {
                            const matches = rawUrl.match(/(?:id=|\/d\/)([a-zA-Z0-9_-]+)/);
                            if (matches && matches[1]) {
                                finalImageUrl = `https://drive.google.com/uc?export=view&id=${matches[1]}`;
                            } else {
                                finalImageUrl = rawUrl;
                            }
                        } else {
                            finalImageUrl = rawUrl || "";
                        }
                    }

                    // Detectar el arreglo de redes sociales independientemente del nombre del atributo en el backend
                    const rawRedes = item.redesSociales || item.redes_sociales || item.Atractivo_RedesSociales || item.redes || [];

                    // Mapeo de redes sociales usando utilidad centralizada
                    const redesMap = mapearRedesSociales(rawRedes);
                    return {
                        id: String(item.id_atractivo_turistico),
                        name: item.nombre,
                        description: item.descripcion || "",
                        category: item.tipo || "Patrimonio",
                        imageUrl: finalImageUrl,
                        address: item.direccion ? (typeof item.direccion === "object" ? item.direccion.direccion : item.direccion) : "Sogamoso, Boyacá",
                        schedule: item.horario || "",
                        price: item.precio || "",
                        phone: item.telefono || "",
                        whatsapp: redesMap.whatsapp || item.whatsapp || "",
                        instagram: redesMap.instagram || item.instagram || "",
                        facebook: redesMap.facebook || item.facebook || "",
                        website: redesMap.website || item.web || "",
                        coordinates: "",
                        mapsLink: "",
                        fotosOriginales: item.fotos || [],
                        redes_sociales: rawRedes,
                        is_visible: item.is_visible === undefined ? true : Boolean(item.is_visible),
                        latitud: item.direccion?.latitud ?? null,
                        longitud: item.direccion?.longitud ?? null,
                        
                    };
                })
                
                setAttractions(mapped)
            }
        } catch (error) {
            console.error("Error al cargar atractivos:", error)
            showAlert("error", "Error de conexión", "No se pudieron cargar los datos del servidor.")
        } finally {
            setIsLoading(false)
        }
    }

    useEffect(() => {
        fetchAttractions()
    }, [])

    // 3. CREAR O EDITAR ATRACTIVO (POST / PUT a Laravel)
    const handleSave = async (data: Partial<Attraction> & {
        imageFiles?: File[],
        fotosAEliminar?: number[],
        redes_sociales?: Array<{ id_redes_sociales: number; url: string }>,
        id_foto_portada?: number | null,
        latitud?: number | null,
        longitud?: number | null
    }) => {
        try {
            const formData = new FormData()

            // 1. Clave Primaria VARCHAR(15): Generar ID único si es creación
            if (currentAttraction) {
                formData.append("id_atractivo_turistico", currentAttraction.id)
            } else {
                // 1. Obtener todos los números de los IDs existentes que sigan el patrón ATR-XXX
                const idNumbers = attractions
                    .map((item) => {
                        const match = item.id.match(/^ATR-(\d+)$/i)
                        return match ? parseInt(match[1], 10) : 0
                    })
                    .filter((num) => !isNaN(num))

                // 2. Encontrar el número máximo actual (si no hay ninguno, inicia en 0)
                const maxNumber = idNumbers.length > 0 ? Math.max(...idNumbers) : 0

                // 3. Generar el siguiente número formateado a 3 dígitos (ej. 1 -> "001")
                const nextNumber = String(maxNumber + 1).padStart(3, "0")
                const newId = `ATR-${nextNumber}`

                formData.append("id_atractivo_turistico", newId)
            }

            // 2. Campos de la tabla 'atractivoturistico'
            formData.append("nombre", data.name || "")
            formData.append("tipo", data.category || "Patrimonio")
            formData.append("descripcion", data.description || "")
            formData.append("horario", data.schedule || "")
            formData.append("precio", data.price || "")
            formData.append("telefono", data.phone || "")

            // 3. Dirección y Ubicación (DireccionGoogle)
            formData.append("direccion", data.address || "Sogamoso, Boyacá")
            if (data.latitud !== undefined && data.latitud !== null) {
                formData.append("latitud", String(data.latitud))
            }
            if (data.longitud !== undefined && data.longitud !== null) {
                formData.append("longitud", String(data.longitud))
            }

            // 4. Redes Sociales (Atractivo_RedesSociales)
            if (data.redes_sociales && data.redes_sociales.length > 0) {
                data.redes_sociales.forEach((rs, index) => {
                    formData.append(`redes_sociales[${index}][id_redes_sociales]`, String(rs.id_redes_sociales))
                    formData.append(`redes_sociales[${index}][url]`, rs.url)
                })
            }

            // Mantenemos también los campos individuales por compatibilidad
            formData.append("whatsapp", data.whatsapp || "")
            formData.append("instagram", data.instagram || "")
            formData.append("facebook", data.facebook || "")
            formData.append("web", data.website || "")

            // 5. Adjuntar las fotos
            if (data.imageFiles && data.imageFiles.length > 0) {
                const nombreCampoFoto = currentAttraction ? "nuevas_fotos[]" : "fotos[]";
                data.imageFiles.forEach((imageFile) => {
                    formData.append(nombreCampoFoto, imageFile);
                })
            }

            // 6. Fotos a eliminar
            if (data.fotosAEliminar && data.fotosAEliminar.length > 0) {
                data.fotosAEliminar.forEach((id) => {
                    formData.append("fotos_a_eliminar[]", String(id));
                });
            }

            // 7. Imagen de portada (usando PortadaService del backend)
            if (data.id_foto_portada !== undefined && data.id_foto_portada !== null) {
                formData.append("id_foto_portada", String(data.id_foto_portada));
            }

            let response;
            if (currentAttraction) {
                // EDICIÓN
                formData.append("_method", "PUT")
                response = await fetch(apiUrl(`tourism/${currentAttraction.id}`), {
                    method: "POST",
                    headers: getAuthHeaders(),
                    body: formData,
                })
            } else {
                // CREACIÓN
                response = await fetch(apiUrl("tourism/register"), {
                    method: "POST",
                    headers: getAuthHeaders(),
                    body: formData,
                })
            }

            if (!response.ok) {
                const errorData = await response.json().catch(() => null)
                console.error("Detalles del error devuelto por Laravel:", errorData)

                if (errorData?.errors) {
                    const tieneErrorDeSubida = Object.values(errorData.errors).some((mensajes: any) =>
                        mensajes.some((msg: string) => msg.toLowerCase().includes("failed to upload"))
                    );

                    if (tieneErrorDeSubida) {
                        throw new Error("Una o más imágenes superan el límite permitido. El tamaño máximo por foto es de 2 MB.");
                    }
                }

                throw new Error(errorData?.message || "Error al guardar en el servidor")
            }

            const result = await response.json()
            if (result.success) {
                await fetchAttractions()
                setView("table")
                showAlert(
                    "success",
                    currentAttraction ? "Atractivo actualizado" : "Atractivo registrado",
                    currentAttraction
                        ? "Los cambios en el atractivo turístico fueron guardados correctamente."
                        : "El nuevo atractivo turístico fue registrado exitosamente."
                )
                setCurrentAttraction(null)
            }
        } catch (error: any) {
            console.error("Error en la operación:", error)
            showAlert("error", "Error al guardar", error.message)
        }
    }

    // 4. ELIMINAR ATRACTIVO (DELETE /api/tourism/{id})
    const handleDelete = async (id: string) => {
        try {
            const response = await fetch(apiUrl(`tourism/${id}`), {
                method: "DELETE",
                headers: {
                    "Accept": "application/json",
                    "Content-Type": "application/json",
                    ...getAuthHeaders()
                }
            });

            if (!response.ok) throw new Error("Error en la respuesta del servidor");

            const result = await response.json();

            if (result.success) {
                setAttractions((prev) => prev.filter((item) => item.id !== id));
                showAlert("success", "Eliminado", "El atractivo fue eliminado por completo.")
            } else {
                throw new Error(result.message || "No se pudo completar la eliminación");
            }
        } catch (error: any) {
            console.error("Error al eliminar:", error);
            const errorMsg = error.message || "No se pudo eliminar el atractivo. Intenta nuevamente.";
            showAlert("error", "Error en eliminación", errorMsg);
        }
    };

    return (
        <div className="p-6 max-w-7xl mx-auto space-y-6">
            {view === "table" ? (
                <AttractionsTable
                    attractions={attractions}
                    isLoading={isLoading}
                    onEdit={(attraction) => {
                        setCurrentAttraction(attraction)
                        setView("form")
                    }}
                    onDelete={handleDelete}
                    onToggleActive={handleToggleActive}
                    onAddClick={() => {
                        setCurrentAttraction(null)
                        setView("form")
                    }}
                />
            ) : (
                <AttractionForm
                    attraction={currentAttraction}
                    onBack={() => {
                        setView("table")
                        setCurrentAttraction(null)
                    }}
                    onSave={handleSave}
                />
            )}
        </div>
    )
}