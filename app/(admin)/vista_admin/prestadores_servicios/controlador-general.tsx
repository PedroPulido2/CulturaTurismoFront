// prestadores-service.ts
import type { Prestador, Guia, TipoCocina } from "./types"
import { useAlert } from "@/components/global-alert"
import { apiUrl, API_BASE as API_URL, getAuthHeaders } from "@/lib/api"

async function safeFetchJson(url: string) {
    try {
        const response = await fetch(url, { cache: "no-store" })
        if (!response.ok) {
            console.error(`Error HTTP ${response.status} en la ruta: ${url}`)
            return { success: false, data: [] }
        }
        const contentType = response.headers.get("content-type")
        if (contentType && contentType.includes("application/json")) {
            return await response.json()
        } else {
            console.error(`La ruta ${url} devolvió HTML en lugar de JSON. Verifica routes/api.php`)
            return { success: false, data: [] }
        }
    } catch (error) {
        console.error(`Error de conexión con ${url}:`, error)
        return { success: false, data: [] }
    }
}

/**
 * Convierte de forma segura valores booleanos, numéricos (1/0) o string ('1'/'0') a booleano real.
 */
function parseBoolean(val: any): boolean {
    if (val === true || val === 1 || val === "1" || val === "true") return true;
    if (val === false || val === 0 || val === "0" || val === "false") return false;
    return val === undefined ? true : Boolean(val);
}

/**
 * GET con autenticación para las listas admin (/admin/* exigen token +
 * permiso del módulo). Devuelve {success:false,data:[]} si falla.
 */
async function authFetchJson(url: string) {
    try {
        const response = await fetch(url, {
            headers: { Accept: "application/json", ...getAuthHeaders() },
        })
        if (!response.ok) {
            // 404/405 = el backend anterior no expone la ruta: es un caso
            // esperado (hay respaldo) y no debe reportarse como error.
            if (response.status !== 404 && response.status !== 405) {
                console.error(`Error HTTP ${response.status} en la ruta: ${url}`)
            }
            return { success: false, status: response.status, data: [] }
        }
        const contentType = response.headers.get("content-type")
        if (contentType && contentType.includes("application/json")) {
            const json = await response.json()
            return { ...json, status: response.status }
        }
        console.error(`La ruta ${url} devolvió HTML en lugar de JSON.`)
        return { success: false, status: response.status, data: [] }
    } catch (error) {
        console.error(`Error de conexión con ${url}:`, error)
        return { success: false, status: 0, data: [] }
    }
}

// =========================================================================
// 1. OBTENER Y NORMALIZAR TODOS LOS PRESTADORES Y GUÍAS
// =========================================================================
export async function fetchAllPrestadoresYGuias() {
    try {
        // Guías: lista admin (trae visibles y ocultos). Si el backend aún no
        // expone /admin/guide (404), se usa la vitrina pública como respaldo.
        let jsonGuias = await authFetchJson(`${API_URL}/admin/guide`)
        if (!jsonGuias.success && (jsonGuias.status === 404 || jsonGuias.status === 405)) {
            jsonGuias = await safeFetchJson(`${API_URL}/guide`)
        }

        const [jsonHoteles, jsonRestos, jsonAgencias] = await Promise.all([
            safeFetchJson(`${API_URL}/hotel`),
            safeFetchJson(`${API_URL}/restaurant`),
            safeFetchJson(`${API_URL}/agency`),
        ])

        const unifiedPrestadores: Prestador[] = []

        if (jsonHoteles.success && jsonHoteles.data) {
            unifiedPrestadores.push(...jsonHoteles.data.map((h: any) => {
                const fotoPortada = h.fotos?.find((f: any) => f.is_portada) || h.fotos?.[0]
                return {
                    ...h,
                    id: `hotel-${h.id_hotel || h.id}`,
                    rawId: h.id_hotel || h.id,
                    nombre: h.nombre,
                    descripcion: h.observaciones || h.descripcion || "Hotel en Sogamoso",
                    categoria: "Hotel",
                    imageUrl: fotoPortada?.url_foto || "",
                    direccion: h.direccion?.direccion || h.direccion || "Sogamoso",
                    telefono: h.celular || "N/A",
                    email: h.correo || "",
                    fotosOriginales: h.fotos || [],
                    isvisible: parseBoolean(h.isvisible),
                }
            }))
        }

        if (jsonRestos.success && jsonRestos.data) {
            unifiedPrestadores.push(...jsonRestos.data.map((r: any) => {
                const fotoPortada = r.fotos?.find((f: any) => f.is_portada) || r.fotos?.[0]
                return {
                    ...r,
                    id: `restaurante-${r.id_restaurante || r.id}`,
                    rawId: r.id_restaurante || r.id,
                    nombre: r.nombre,
                    descripcion: r.tipo_cocina || r.descripcion || "Restaurante local",
                    categoria: "Restaurante",
                    imageUrl: fotoPortada?.url_foto || "",
                    direccion: r.direccion?.direccion || r.direccion || "Sogamoso",
                    telefono: r.celular || "N/A",
                    email: r.correo || "",
                    fotosOriginales: r.fotos || [],
                    isvisible: parseBoolean(r.isvisible),
                }
            }))
        }

        if (jsonAgencias.success && jsonAgencias.data) {
            unifiedPrestadores.push(...jsonAgencias.data.map((a: any) => {
                const fotoPortada = a.fotos?.find((f: any) => f.is_portada) || a.fotos?.[0]
                return {
                    ...a,
                    id: `agencia-${a.id_agencia || a.id}`,
                    rawId: a.id_agencia || a.id,
                    nombre: a.nombre,
                    descripcion: a.especialidad_turistica || a.descripcion || "Agencia de viajes",
                    categoria: "Agencia",
                    imageUrl: fotoPortada?.url_foto || "",
                    direccion: "Sogamoso",
                    telefono: a.celular || "N/A",
                    email: a.correo || "",
                    fotosOriginales: a.fotos || [],
                    isvisible: parseBoolean(a.isvisible),
                }
            }))
        }

        let normalizedGuias: Guia[] = []
        if (jsonGuias.success && jsonGuias.data) {
            normalizedGuias = jsonGuias.data.map((g: any) => ({
                ...g,
                id: (g.id_guia || g.id).toString(),
                rawId: g.id_guia || g.id,
                nombre: g.nombre || "",
                apellido: "",
                documento: g.n_cedula?.toString() || "",
                tipo_documento: "CC",
                telefono: g.celular?.toString() || "",
                email: g.correo || "",
                isvisible: parseBoolean(g.is_visible ?? g.isvisible),

                idiomas: typeof g.idiomas === 'string'
                    ? g.idiomas.split(',').map((s: string) => s.trim())
                    : [],
                especialidades: typeof g.especialidad === 'string'
                    ? g.especialidad.split(',').map((s: string) => s.trim())
                    : [],

                fecha_registro: g.created_at || new Date().toISOString(),
                numero_tarjeta: g.rnt || ""
            }))
        }

        return { prestadores: unifiedPrestadores, guias: normalizedGuias }
    } catch (error) {
        console.error("Error crítico en fetchAllPrestadoresYGuias:", error)
        throw error
    }
}

// =========================================================================
// 2. GUARDAR / ACTUALIZAR PRESTADOR (Hotel, Restaurante, Agencia)
// =========================================================================
export async function savePrestadorService(
    data: any,
    editingPrestador: any | null
) {
    const isEditing = !!editingPrestador
    const endpointMap: Record<string, string> = {
        Hotel: "hotel",
        Restaurante: "restaurant",
        Agencia: "agency"
    }

    const rutaBase = endpointMap[data.categoria]
    if (!rutaBase) throw new Error("Categoría de prestador no válida")

    const url = isEditing
        ? `${API_URL}/${rutaBase}/${editingPrestador.rawId}`
        : `${API_URL}/${rutaBase}/register`

    const formData = new FormData()
    const keysToIgnore = ['imageFiles', 'fotosAEliminar', 'id', 'rawId', 'categoria', 'fotosOriginales', 'id_foto_portada']

    Object.keys(data).forEach((key) => {
        if (!keysToIgnore.includes(key)) {
            let value = data[key]
            if (typeof value === 'boolean') {
                value = value ? '1' : '0'
            } else if (value === null || value === undefined) {
                value = ''
            }
            formData.append(key, value.toString())
        }
    })

    if (isEditing) {
        formData.append("_method", "PUT")
    }

    if (data.fotosAEliminar && data.fotosAEliminar.length > 0) {
        const idsValidos = data.fotosAEliminar.filter((id: any) => id !== undefined && id !== null && id !== "");
        idsValidos.forEach((idFoto: any, index: number) => {
            formData.append(`fotos_a_eliminar[${index}]`, idFoto.toString());
        });
    }

    if (data.imageFiles && data.imageFiles.length > 0) {
        const fieldName = isEditing ? "nuevas_fotos" : "fotos"
        data.imageFiles.forEach((file: File, index: number) => {
            formData.append(`${fieldName}[${index}]`, file)
        })
    }

    // Imagen de portada (usando PortadaService del backend)
    if (data.id_foto_portada !== undefined && data.id_foto_portada !== null) {
        formData.append("id_foto_portada", String(data.id_foto_portada))
    }

    const response = await fetch(url, {
        method: "POST",
        headers: { 
            "Accept": "application/json",
            ...getAuthHeaders()
        },
        body: formData,
    })

    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        console.error("Detalles del error de Laravel:", errorData);
        throw new Error(errorData.message || "Error al guardar prestador en el servidor");
    }
    return await response.json()
}

// =========================================================================
// 3. GUARDAR / ACTUALIZAR GUÍA
// =========================================================================
export async function saveGuiaService(data: any, editingGuia: any | null) {
    const isEditing = !!editingGuia
    const url = isEditing
        ? `${API_URL}/guide/${editingGuia.rawId}`
        : `${API_URL}/guide`

    const payload = { ...data }

    if (Array.isArray(payload.idiomas)) {
        payload.idiomas = payload.idiomas.join(', ')
    }
    if (Array.isArray(payload.especialidad)) {
        payload.especialidad = payload.especialidad.join(', ')
    }

    const response = await fetch(url, {
        method: isEditing ? "PUT" : "POST",
        headers: {
            "Content-Type": "application/json",
            "Accept": "application/json",
            ...getAuthHeaders()
        },
        body: JSON.stringify(payload),
    })

    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        console.error("Error de validación en Laravel (Guías):", errorData);
        throw new Error(errorData.message || "Error al guardar el guía en el servidor");
    }

    return await response.json()
}

// =========================================================================
// 4. ELIMINAR PRESTADOR O GUÍA
// =========================================================================
export async function deletePrestadorService(prestador: Prestador) {
    const endpointMap = {
        Hotel: "hotel",
        Restaurante: "restaurant",
        Agencia: "agency"
    }
    const rutaBase = endpointMap[prestador.categoria as "Hotel" | "Restaurante" | "Agencia"]
    const rawId = (prestador as any).rawId

    const response = await fetch(`${API_URL}/${rutaBase}/${rawId}`, {
        method: "DELETE",
        headers: { 
            "Accept": "application/json",
            ...getAuthHeaders()
        }
    })
    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        console.error(`Error del backend al eliminar prestador (${response.status}):`, errorData);
        throw new Error(errorData.message || "No se pudo eliminar el prestador debido a un error en el servidor.");
    }

    return await response.json().catch(() => ({ success: true }))
}

export async function deleteGuiaService(guia: Guia) {
    const rawId = (guia as any).rawId || guia.id

    const response = await fetch(`${API_URL}/guide/${rawId}`, {
        method: "DELETE",
        headers: { 
            "Accept": "application/json",
            ...getAuthHeaders()
        }
    })

    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        console.error(`Error del backend al eliminar guía (${response.status}):`, errorData);
        throw new Error(errorData.message || "No se pudo eliminar el guía debido a un error en el servidor.");
    }

    return await response.json().catch(() => ({ success: true }))
}

// =========================================================================
// 5. MODIFICAR VISIBILIDAD (PATCH) - CORREGIDO Y ROBUSTO
// =========================================================================
export async function togglePrestadorVisibilityService(
    rawId: number | string,
    categoria: string,
    isvisible: boolean
) {
    const endpointMap: Record<string, string> = {
        hotel: "hotel",
        restaurante: "restaurant",
        agencia: "agency",
        guia: "guide",
        Hotel: "hotel",
        Restaurante: "restaurant",
        Agencia: "agency",
        Guia: "guide"
    }

    const categoriaKey = categoria?.trim() || ""
    const rutaBase = endpointMap[categoriaKey] || endpointMap[categoriaKey.toLowerCase()]

    if (!rutaBase) {
        throw new Error(`Categoría no válida para actualizar visibilidad: ${categoria}`)
    }

    const url = `${API_URL}/${rutaBase}/${rawId}/visibility`

    const response = await fetch(url, {
        method: "PATCH",
        headers: {
            "Content-Type": "application/json",
            "Accept": "application/json",
            ...getAuthHeaders()
        },
        // CORRECCIÓN: Enviamos 'is_visible' que es lo que el validador de Laravel exige, 
        // y dejamos 'isvisible' por si acaso.
        body: JSON.stringify({ 
            is_visible: isvisible,
            isvisible: isvisible 
        }),
    })

    const textData = await response.text()

    if (!response.ok) {
        console.error(`Error del backend en visibilidad (${response.status}):`, textData)
        throw new Error(`Error HTTP: ${response.status}`)
    }

    try {
        const result = textData ? JSON.parse(textData) : { success: true }
        if (result.success === false) {
            throw new Error(result.message || "El servidor rechazó el cambio lógico.")
        }
        return result
    } catch (parseError) {
        return { success: true }
    }
}

// =========================================================================
// 5b. MODIFICAR VISIBILIDAD DE GUÍA (PUT parcial, ambos backends)
// No existe PATCH /guide/{id}/visibility: se usa updateGuia con is_visible,
// que ambos backends aceptan (requiere token + permiso Prestadores Servicios).
// =========================================================================
export async function toggleGuiaVisibilityService(
    rawId: number | string,
    isVisible: boolean
) {
    const url = `${API_URL}/guide/${rawId}`

    const formData = new FormData()
    formData.append("_method", "PUT")
    formData.append("is_visible", isVisible ? "1" : "0")

    const response = await fetch(url, {
        method: "POST",
        headers: {
            "Accept": "application/json",
            ...getAuthHeaders()
        },
        body: formData,
    })

    const result = await response.json().catch(() => ({}))

    if (!response.ok || result.success === false) {
        console.error(`Error del backend en visibilidad de guía (${response.status}):`, result)
        throw new Error(result.message || `Error HTTP: ${response.status}`)
    }

    return result
}
export async function fetchTiposCocina(): Promise<TipoCocina[]> {
    const json = await safeFetchJson(`${API_URL}/tipos-cocina`)
    if (json.success && Array.isArray(json.data)) {
        return json.data
    }
    return []
}