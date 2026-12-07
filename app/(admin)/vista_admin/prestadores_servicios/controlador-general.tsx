// prestadores-service.ts
import type { Prestador, Guia, TipoCocina } from "./types"
import { useAlert } from "@/components/global-alert"
import { extractCoords, extractDireccionTexto } from "@/lib/coordenadas"
import { apiUrl, API_BASE as API_URL, getAuthHeaders } from "@/lib/api"
import { cachedQuery } from "@/lib/query-cache"
import { RED_SOCIAL_IDS, mapearRedesSociales } from "@/lib/redes-sociales"
import type { OrdenRedes } from "@/lib/form-errors"
import { ordenRedesDesdeIds } from "@/lib/form-errors"
import { parseMeta, type PageMeta, type Paged } from "@/lib/pagination"
import { buildListQuery } from "@/lib/list-query"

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

function withSyntheticFotos(fotos: any[] | undefined, topUrl: string) {
    return (fotos && fotos.length > 0)
        ? fotos
        : (topUrl ? [{ id_foto: -1, url_foto: topUrl, is_portada: true }] : []);
}

export function mapHotelItem(h: any): Prestador {
    const topUrl: string = h.url_foto || "";
    const fotoPortada = h.fotos?.find((f: any) => f.is_portada) || h.fotos?.[0];
    // Las coords vienen anidadas: direccion: { direccion, latitud, longitud }.
    // Se exponen top-level para que los forms (hotel-form) las lean sin rebuscar.
    const coords = extractCoords(h);
    // Las redes llegan como arreglo `redes_sociales[]`: se aplanan a los campos
    // que leen los formularios de edición (si no, los inputs quedan vacíos).
    const redesMap = mapearRedesSociales(h.redes_sociales ?? h.redesSociales ?? h.redes);
    const website = redesMap.website || h.web || h.website || "";
    return {
        ...h,
        latitud: coords?.lat ?? h.latitud ?? h.lat ?? null,
        longitud: coords?.lng ?? h.longitud ?? h.lng ?? null,
        id: `hotel-${h.id_hotel || h.id}`,
        rawId: h.id_hotel || h.id,
        nombre: h.nombre,
        descripcion: h.observaciones || h.observacion || h.descripcion || "Hotel en Sogamoso",
        categoria: "Hotel",
        imageUrl: topUrl || fotoPortada?.url_foto || "",
        direccion: extractDireccionTexto(h),
        telefono: h.celular?.toString() || "N/A",
        email: h.correo || "",
        nombre_contacto: h.nombre_contacto || "",
        rnt: h.rnt || "",
        facebook: redesMap.facebook || h.facebook || "",
        instagram: redesMap.instagram || h.instagram || "",
        whatsapp: redesMap.whatsapp || h.whatsapp || "",
        web: website,
        website,
        fotosOriginales: withSyntheticFotos(h.fotos, topUrl),
        is_visible: parseBoolean(h.is_visible ?? h.isvisible),
        isvisible: parseBoolean(h.is_visible ?? h.isvisible),
    } as Prestador;
}

export function mapRestaurantItem(r: any): Prestador {
    const topUrl: string = r.url_foto || "";
    const fotoPortada = r.fotos?.find((f: any) => f.is_portada) || r.fotos?.[0];
    const coords = extractCoords(r);
    const redesMap = mapearRedesSociales(r.redes_sociales ?? r.redesSociales ?? r.redes);
    const website = redesMap.website || r.web || r.website || "";
    return {
        ...r,
        latitud: coords?.lat ?? r.latitud ?? r.lat ?? null,
        longitud: coords?.lng ?? r.longitud ?? r.lng ?? null,
        id: `restaurante-${r.id_restaurante || r.id}`,
        rawId: r.id_restaurante || r.id,
        nombre: r.nombre,
        descripcion: r.tipo_cocina || r.descripcion || "Restaurante local",
        categoria: "Restaurante",
        imageUrl: topUrl || fotoPortada?.url_foto || "",
        direccion: extractDireccionTexto(r),
        telefono: r.celular?.toString() || "N/A",
        email: r.correo || "",
        facebook: redesMap.facebook || r.facebook || "",
        instagram: redesMap.instagram || r.instagram || "",
        whatsapp: redesMap.whatsapp || r.whatsapp || "",
        web: website,
        website,
        fotosOriginales: withSyntheticFotos(r.fotos, topUrl),
        is_visible: parseBoolean(r.is_visible ?? r.isvisible),
        isvisible: parseBoolean(r.is_visible ?? r.isvisible),
    } as Prestador;
}

export function mapAgencyItem(a: any): Prestador {
    const topUrl: string = a.url_foto || "";
    const fotoPortada = a.fotos?.find((f: any) => f.is_portada) || a.fotos?.[0];
    const coords = extractCoords(a);
    const redesMap = mapearRedesSociales(a.redes_sociales ?? a.redesSociales ?? a.redes);
    const website = redesMap.website || a.web || a.website || "";
    // El tipo puede venir plano (`tipo`, `id_tipo_agencia`) o como relación
    // anidada (`tipo_agencia`/`tipoAgencia`): se resuelven ambas formas para
    // que los selects del formulario de edición carguen el valor actual.
    const tipoAnidado = a.tipo_agencia ?? a.tipoAgencia ?? null;
    const tipoNombre = a.tipo ?? tipoAnidado?.nombre ?? "";
    const tipoId = a.id_tipo_agencia ?? tipoAnidado?.id_tipo_agencia ?? tipoAnidado?.id ?? "";
    // Las especialidades pueden venir como arreglo de objetos/string (nuevo
    // esquema) o como texto legacy: se exponen ambas formas.
    const espRaw = Array.isArray(a.especialidades) ? a.especialidades : [];
    const espNombres = espRaw
        .map((e: any) => (typeof e === "string" ? e : e?.nombre))
        .filter((n: any) => typeof n === "string" && n.trim())
        .map((n: string) => n.trim());
    return {
        ...a,
        latitud: coords?.lat ?? a.latitud ?? a.lat ?? null,
        longitud: coords?.lng ?? a.longitud ?? a.lng ?? null,
        id: `agencia-${a.id_agencia || a.id}`,
        rawId: a.id_agencia || a.id,
        nombre: a.nombre,
        descripcion: a.especialidad_turistica || a.descripcion || "Agencia de viajes",
        categoria: "Agencia",
        imageUrl: topUrl || fotoPortada?.url_foto || "",
        direccion: extractDireccionTexto(a),
        telefono: a.celular?.toString() || "N/A",
        email: a.correo || "",
        representante_legal: a.representante_legal || "",
        nit: a.nit || "",
        rnt: a.rnt || "",
        tipo: typeof tipoNombre === "string" ? tipoNombre : "",
        id_tipo_agencia: tipoId != null && tipoId !== "" ? tipoId : "",
        especialidad_turistica: espNombres.join(", ") || a.especialidad_turistica || "",
        especialidades: espNombres.length > 0 ? espNombres : a.especialidades,
        facebook: redesMap.facebook || a.facebook || "",
        instagram: redesMap.instagram || a.instagram || "",
        whatsapp: redesMap.whatsapp || a.whatsapp || "",
        web: website,
        website,
        fotosOriginales: withSyntheticFotos(a.fotos, topUrl),
        is_visible: parseBoolean(a.is_visible ?? a.isvisible),
        isvisible: parseBoolean(a.is_visible ?? a.isvisible),
    } as Prestador;
}

export function mapGuiaItem(g: any): Guia {
    return {
        ...g,
        id: (g.id_guia || g.id).toString(),
        rawId: g.id_guia || g.id,
        nombre: g.nombre || "",
        apellido: "",
        documento: g.n_cedula?.toString() || "",
        tipo_documento: "CC",
        telefono: g.celular?.toString() || "",
        email: g.correo || "",
        imageUrl: String(g.url_foto || g.fotos?.find((f: any) => f.is_portada)?.url_foto || g.fotos?.[0]?.url_foto || ""),
        fotosOriginales: withSyntheticFotos(g.fotos, String(g.url_foto || "")),
        isvisible: parseBoolean(g.is_visible ?? g.isvisible),
        idiomas: typeof g.idiomas === 'string' ? g.idiomas.split(',').map((s: string) => s.trim()).filter(Boolean) : (Array.isArray(g.idiomas) ? g.idiomas : []),
        // El backend no tiene columna de texto: la especialidad viene como
        // relación {id_especialidad, nombre} del detalle.
        especialidades: Array.isArray(g.especialidades)
            ? g.especialidades
            : (typeof g.especialidad === 'string'
                ? g.especialidad.split(',').map((s: string) => s.trim()).filter(Boolean)
                : (g.especialidad?.nombre ? [g.especialidad.nombre] : [])),
        fecha_registro: g.created_at || new Date().toISOString(),
        numero_tarjeta: g.num_tarjeta_profesional ?? g.rnt ?? "",
        genero: g.genero ?? g.sexo ?? "",
    } as Guia;
}

function extractDetailRaw(data: any): any | null {
    if (!data || typeof data !== "object") return null;
    const candidates = [data.data, data.hotel, data.restaurant, data.restaurante, data.agency, data.agencia, data.guide, data.guia, data.tourism, data.atractivo];
    const found = candidates.find((v) => v && typeof v === "object" && !Array.isArray(v));
    if (found) return found;
    // Si el body ya es el modelo (sin envoltura)
    if ((data as any).nombre || (data as any).id_hotel || (data as any).id_restaurante || (data as any).id_agencia || (data as any).id_guia) return data;
    return null;
}

async function fetchDetail(path: string) {
    const response = await fetch(`${API_URL}/${path}`, {
        headers: { Accept: "application/json", ...getAuthHeaders() },
    });
    if (!response.ok) throw new Error("No se pudo obtener el detalle.");
    const json = await response.json().catch(() => null);
    return extractDetailRaw(json);
}

export async function getHotelDetail(rawId: string | number) {
    const raw = await fetchDetail(`hotel/${encodeURIComponent(String(rawId))}`);
    return raw ? mapHotelItem(raw) : null;
}
export async function getRestaurantDetail(rawId: string | number) {
    const raw = await fetchDetail(`restaurant/${encodeURIComponent(String(rawId))}`);
    return raw ? mapRestaurantItem(raw) : null;
}
export async function getAgencyDetail(rawId: string | number) {
    const raw = await fetchDetail(`agency/${encodeURIComponent(String(rawId))}`);
    return raw ? mapAgencyItem(raw) : null;
}
export async function getGuiaDetail(rawId: string | number) {
    const raw = await fetchDetail(`guide/${encodeURIComponent(String(rawId))}`);
    return raw ? mapGuiaItem(raw) : null;
}
export async function getPrestadorDetail(categoria: string, rawId: string | number) {
    const key = (categoria || "").toLowerCase();
    if (key.includes("hotel")) return getHotelDetail(rawId);
    if (key.includes("restaurante") || key.includes("restaurant")) return getRestaurantDetail(rawId);
    if (key.includes("agencia") || key.includes("agency")) return getAgencyDetail(rawId);
    throw new Error(`Categoría no válida para detalle: ${categoria}`);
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
/**
 * UNA PÁGINA por ruta admin: GET /api/admin/{hotel|restaurant|agency|guide}?page=&per_page=[&is_visible=].
 * Solo admin acepta is_visible; el front nunca lo manda a rutas públicas.
 * Retorna {data, meta} por ruta; last_page/total SOLO desde meta.
 */
export async function fetchPrestadoresPageAdmin(
    route: "hotel" | "restaurant" | "agency" | "guide",
    opts?: {
        page?: number;
        perPage?: number;
        isVisible?: boolean;
        search?: string;
        id_tipo_cocina?: string;
        id_tipo_agencia?: string;
        id_especialidad?: string;
        id_disponibilidad?: string;
        id_tipo_publico?: string;
    },
): Promise<Paged<unknown>> {
    const page = Math.max(Math.floor(Number(opts?.page) || 1), 1);
    const perPage = Math.min(Math.max(Math.floor(Number(opts?.perPage) || 15), 1), 50);
    const filters = {
        id_tipo_cocina: route === "restaurant" ? opts?.id_tipo_cocina : undefined,
        id_tipo_agencia: route === "agency" ? opts?.id_tipo_agencia : undefined,
        id_especialidad: route === "guide" ? opts?.id_especialidad : undefined,
        id_disponibilidad: route === "guide" ? opts?.id_disponibilidad : undefined,
        id_tipo_publico: route === "guide" ? opts?.id_tipo_publico : undefined,
    };
    const qs = buildListQuery({ page, perPage, isVisible: opts?.isVisible, search: opts?.search, filters });
    const json = await authFetchJson(`${API_URL}/admin/${route}${qs}`);
    if (json.success && Array.isArray(json.data)) {
        return { data: json.data, meta: parseMeta(json, page, perPage) };
    }
    if (json.status === 404 || json.status === 405) {
        const pubQs = buildListQuery({ page, perPage, search: opts?.search, filters });
        const pub = await safeFetchJson(`${API_URL}/${route}${pubQs}`);
        if (pub.success && Array.isArray(pub.data)) {
            return { data: pub.data, meta: parseMeta(pub, page, perPage) };
        }
    }
    return { data: [], meta: parseMeta(json, page, perPage) };
}

/**
 * Todos los IDs crudos (HOT-/REST-/AG-/GUI-XXX) de una ruta admin, sin filtros,
 * para calcular el consecutivo global: el sugerido al crear es uno más que el
 * último registrado, no el máximo de la página actual. Recorre páginas de 50.
 */
export async function fetchAllPrestadorIds(
    route: "hotel" | "restaurant" | "agency" | "guide",
): Promise<string[]> {
    const idKey = { hotel: "id_hotel", restaurant: "id_restaurante", agency: "id_agencia", guide: "id_guia" }[route];
    const ids: string[] = [];
    let page = 1;
    const MAX_PAGES = 40;
    for (;;) {
        const qs = buildListQuery({ page, perPage: 50 });
        const json = await authFetchJson(`${API_URL}/admin/${route}${qs}`);
        const list = json.success && Array.isArray(json.data) ? json.data : [];
        for (const item of list) {
            const id = String(item?.[idKey] ?? item?.id ?? "");
            if (id) ids.push(id);
        }
        const meta = parseMeta(json, page, 50);
        if (list.length === 0 || page >= meta.last_page || page >= MAX_PAGES) break;
        page += 1;
    }
    return ids;
}

/**
 * Barrido completo de una ruta admin (todas las páginas de 50, hasta 40)
 * para estadísticas globales y consecutivos reales: el ID sugerido al crear
 * es uno más que el último registrado en TODA la tabla, no solo la página 1.
 */
export async function fetchAllItems(
    route: "hotel" | "restaurant" | "agency" | "guide",
): Promise<unknown[]> {
    const items: unknown[] = [];
    const MAX_PAGES = 40;
    for (let page = 1; page <= MAX_PAGES; page++) {
        const paged = await fetchPrestadoresPageAdmin(route, { page, perPage: 50 });
        const list = Array.isArray(paged.data) ? paged.data : [];
        items.push(...list);
        if (list.length === 0) break;
        if (paged.meta.last_page > 0 && page >= paged.meta.last_page) break;
    }
    return items;
}

export async function fetchAllPrestadoresYGuias() {
    try {
        // Listas admin (visibles + ocultos, con token + permiso Prestadores Servicios).
        // Si el backend anterior no expone /admin/* (404/405), se usa la vitrina pública como respaldo.
        const [jsonGuiasAdmin, jsonHotelesAdmin, jsonRestosAdmin, jsonAgenciasAdmin] = await Promise.all([
            authFetchJson(`${API_URL}/admin/guide`),
            authFetchJson(`${API_URL}/admin/hotel?per_page=50`),
            authFetchJson(`${API_URL}/admin/restaurant?per_page=50`),
            authFetchJson(`${API_URL}/admin/agency?per_page=50`),
        ])

        let jsonGuias = jsonGuiasAdmin
        if (!jsonGuias.success && (jsonGuias.status === 404 || jsonGuias.status === 405)) {
            jsonGuias = await safeFetchJson(`${API_URL}/guide`)
        }
        let jsonHoteles = jsonHotelesAdmin
        if (!jsonHoteles.success && (jsonHoteles.status === 404 || jsonHoteles.status === 405)) {
            jsonHoteles = await safeFetchJson(`${API_URL}/hotel`)
        }
        let jsonRestos = jsonRestosAdmin
        if (!jsonRestos.success && (jsonRestos.status === 404 || jsonRestos.status === 405)) {
            jsonRestos = await safeFetchJson(`${API_URL}/restaurant`)
        }
        let jsonAgencias = jsonAgenciasAdmin
        if (!jsonAgencias.success && (jsonAgencias.status === 404 || jsonAgencias.status === 405)) {
            jsonAgencias = await safeFetchJson(`${API_URL}/agency`)
        }

        const unifiedPrestadores: Prestador[] = []

        if (jsonHoteles.success && jsonHoteles.data) {
            unifiedPrestadores.push(...jsonHoteles.data.map((h: any) => mapHotelItem(h)))
        }

        if (jsonRestos.success && jsonRestos.data) {
            unifiedPrestadores.push(...jsonRestos.data.map((r: any) => mapRestaurantItem(r)))
        }

        if (jsonAgencias.success && jsonAgencias.data) {
            unifiedPrestadores.push(...jsonAgencias.data.map((a: any) => mapAgencyItem(a)))
        }

        let normalizedGuias: Guia[] = []
        if (jsonGuias.success && jsonGuias.data) {
            normalizedGuias = jsonGuias.data.map((g: any) => mapGuiaItem(g))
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
    const keysToIgnore = ['imageFiles', 'fotosAEliminar', 'fotos_a_eliminar', 'id', 'rawId', 'pkId', 'categoria', 'fotosOriginales', 'id_foto_portada', 'redes_sociales', 'redesSociales', 'especialidades', 'isvisible', 'is_visible', 'imageUrl']

    // PK manual requerida al crear (VARCHAR(15)): id_hotel / id_restaurante / id_agencia.
    // En editar no se envía (el ID va en la URL y cambiarlo da 422).
    const pkFieldMap: Record<string, string> = { Hotel: "id_hotel", Restaurante: "id_restaurante", Agencia: "id_agencia" }
    if (!isEditing) {
        const pkField = pkFieldMap[data.categoria]
        const pkValue = String(data.pkId || "").trim()
        if (!pkValue) throw new Error("El ID del registro (HOT-/REST-/AG-XXX) es obligatorio.")
        formData.append(pkField, pkValue)
    }

    Object.keys(data).forEach((key) => {
        if (!keysToIgnore.includes(key)) {
            let value = data[key]
            if (typeof value === 'boolean') {
                value = value ? '1' : '0'
            } else if (value === null || value === undefined) {
                value = ''
            } else if (typeof value === 'object') {
                return
            }
            formData.append(key, value.toString())
        }
    })

    // Compat: el campo de descripción del hotel/agencia es `observaciones`
    // (el backend lo expone también como `observacion` en singular según la
    // ruta). Se envían ambas grafías con el mismo valor; Laravel ignora extras.
    const observaciones = data.observaciones ?? data.observacion ?? ""
    if (observaciones && !data.observaciones) {
        formData.append("observaciones", String(observaciones))
    }
    if (observaciones && !data.observacion) {
        formData.append("observacion", String(observaciones))
    }

    // Alta masiva de especialidades turísticas (agencias, modo crear):
    // especialidades: string[] con reemplazo total en el backend. Solo se
    // envía si el formulario la incluyó; en edición se usa el CRUD granular.
    const especialidadesBulk = (data as any).especialidades;
    if (Array.isArray(especialidadesBulk)) {
        especialidadesBulk
            .filter((n: unknown) => typeof n === "string" && (n as string).trim())
            .forEach((n: string) => formData.append("especialidades[]", n.trim()));
    }

    if (isEditing) {
        formData.append("_method", "PUT")
    }

    // Fotos a eliminar: formato fotos_a_eliminar[] (doc sección 4)
    const fotosAEliminar = data.fotosAEliminar || data.fotos_a_eliminar || []
    if (Array.isArray(fotosAEliminar) && fotosAEliminar.length > 0) {
        const idsValidos = fotosAEliminar.filter((id: any) => id !== undefined && id !== null && id !== "");
        idsValidos.forEach((idFoto: any) => {
            formData.append("fotos_a_eliminar[]", idFoto.toString());
        });
    }

    // Fotos: fotos[] al crear (máx 5MB c/u), nuevas_fotos[] al editar
    if (data.imageFiles && data.imageFiles.length > 0) {
        const fieldName = isEditing ? "nuevas_fotos[]" : "fotos[]"
        data.imageFiles.forEach((file: File) => {
            formData.append(fieldName, file)
        })
    }

    // Imagen de portada (usando PortadaService del backend)
    if (data.id_foto_portada !== undefined && data.id_foto_portada !== null && String(data.id_foto_portada) !== "") {
        formData.append("id_foto_portada", String(data.id_foto_portada))
    }

    // Redes sociales: redes_sociales[{id_redes_sociales, url}]
    // Se registra qué campo del form se envió en cada posición para que los
    // errores `redes_sociales.N.url` marquen el input exacto (Facebook, ...).
    let ordenRedes: OrdenRedes | undefined
    const redes = data.redes_sociales || data.redesSociales
    if (Array.isArray(redes)) {
        ordenRedes = []
        redes.forEach((rs: any, index: number) => {
            const url = typeof rs === "string" ? rs : (rs?.url || rs?.pivot?.url || "")
            const idRed = typeof rs === "object" ? (rs?.id_redes_sociales ?? rs?.id ?? "") : ""
            if (url) {
                formData.append(`redes_sociales[${index}][id_redes_sociales]`, String(idRed))
                formData.append(`redes_sociales[${index}][url]`, String(url))
                // Se resuelve qué red va en cada posición (Facebook, Instagram...)
                // para nombrar el input exacto si el backend la rechaza.
                ordenRedes![index] = ordenRedesDesdeIds([idRed])[0]
            }
        })
        if (ordenRedes.length === 0) ordenRedes = undefined
    } else if (data.facebook || data.instagram || data.web || data.whatsapp) {
        // Compat: campos individuales del form legacy. Se usan IDs reales de la
        // tabla redes_sociales (1-8; WhatsApp reutiliza el slot genérico "Otro"=3)
        // porque el backend valida exists y rechaza IDs vacíos/inexistentes (400).
        const legacy: Array<{ id: number; url: unknown; formKey: string; formKeys: string[]; etiqueta: string }> = [
            { id: RED_SOCIAL_IDS.FACEBOOK, url: data.facebook, formKey: "facebook", formKeys: ["facebook"], etiqueta: "Facebook" },
            { id: RED_SOCIAL_IDS.INSTAGRAM, url: data.instagram, formKey: "instagram", formKeys: ["instagram"], etiqueta: "Instagram" },
            { id: RED_SOCIAL_IDS.WEBSITE, url: data.web, formKey: "web", formKeys: ["web", "website"], etiqueta: "Sitio web" },
            { id: RED_SOCIAL_IDS.WHATSAPP, url: data.whatsapp, formKey: "whatsapp", formKeys: ["whatsapp"], etiqueta: "WhatsApp" },
        ]
        let idx = 0
        ordenRedes = []
        for (const item of legacy) {
            if (item.url) {
                formData.append(`redes_sociales[${idx}][id_redes_sociales]`, String(item.id))
                formData.append(`redes_sociales[${idx}][url]`, String(item.url))
                ordenRedes.push({ formKey: item.formKey, formKeys: item.formKeys, etiqueta: item.etiqueta })
                idx += 1
            }
        }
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
        const fields = (errorData as any)?.errors;
        if (fields && typeof fields === "object" && Object.keys(fields).length > 0) {
            // Validación de Laravel: se adjuntan por campo para que el formulario
            // marque en rojo el campo exacto que falló (réplica de Atracciones).
            // Se conserva el prefijo "400" para no romper retryOnDuplicateId.
            const firstKey = Object.keys(fields)[0];
            const rawFirst = (fields as Record<string, unknown>)[firstKey];
            const firstMsg = Array.isArray(rawFirst) ? rawFirst[0] : String(rawFirst ?? "");
            const msg = (errorData as any)?.message || "Error al guardar prestador en el servidor";
            const err = new Error(response.status === 400 ? `400 ${firstMsg || msg}` : (firstMsg || msg));
            (err as any).fields = fields;
            (err as any).status = response.status;
            if (ordenRedes && ordenRedes.length > 0) (err as any).ordenRedes = ordenRedes;
            throw err;
        }
        const msg = (errorData as any)?.message || "Error al guardar prestador en el servidor";
        throw new Error(response.status === 400 ? `400 ${msg}` : msg);
    }
    return await response.json()
}

// =========================================================================
// 3. GUARDAR / ACTUALIZAR GUÍA (multipart: POST /guide/register, edición con _method=PUT)
// =========================================================================
export async function saveGuiaService(data: any, editingGuia: any | null) {
    const isEditing = !!editingGuia
    const url = isEditing
        ? `${API_URL}/guide/${editingGuia.rawId || editingGuia.id}`
        : `${API_URL}/guide/register`

    const formData = new FormData()
    const payload = { ...data }

    if (Array.isArray(payload.idiomas)) {
        payload.idiomas = payload.idiomas.join(', ')
    }
    if (Array.isArray(payload.especialidad)) {
        payload.especialidad = payload.especialidad.join(', ')
    }
    if (Array.isArray(payload.especialidades)) {
        payload.especialidad = payload.especialidades.join(', ')
        delete payload.especialidades
    }

    const keysToIgnore = ['id', 'rawId', 'pkId', 'imageFiles', 'fotosAEliminar', 'fotos_a_eliminar', 'fotosOriginales', 'id_foto_portada', 'redes_sociales', 'redesSociales', 'isvisible', 'imageUrl']

    // PK manual requerida al crear (VARCHAR(15)): id_guia. En editar va en la URL.
    if (!isEditing) {
        const pkValue = String(data.pkId || payload.pkId || "").trim()
        if (!pkValue) throw new Error("El ID del guía (GUI-XXX) es obligatorio.")
        formData.append("id_guia", pkValue)
    }

    Object.keys(payload).forEach((key) => {
        if (keysToIgnore.includes(key)) return
        let value = payload[key]
        if (typeof value === 'boolean') value = value ? '1' : '0'
        else if (value === null || value === undefined) value = ''
        else if (typeof value === 'object') return
        formData.append(key, String(value))
    })

    if (isEditing) formData.append("_method", "PUT")

    const fotosAEliminar = payload.fotosAEliminar || payload.fotos_a_eliminar || data.fotosAEliminar || []
    if (Array.isArray(fotosAEliminar)) {
        fotosAEliminar.filter((id: any) => id !== undefined && id !== null && id !== "").forEach((idFoto: any) => {
            formData.append("fotos_a_eliminar[]", String(idFoto))
        })
    }
    const imageFiles = data.imageFiles || payload.imageFiles || []
    if (Array.isArray(imageFiles)) {
        imageFiles.forEach((file: File) => {
            if (file instanceof File && file.size > 0) formData.append(isEditing ? "nuevas_fotos[]" : "fotos[]", file)
        })
    }
    const portadaId = data.id_foto_portada ?? payload.id_foto_portada
    if (portadaId !== undefined && portadaId !== null && String(portadaId) !== "") {
        formData.append("id_foto_portada", String(portadaId))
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
        console.error("Error de validación en Laravel (Guías):", errorData);
        const fields = (errorData as any)?.errors;
        if (fields && typeof fields === "object" && Object.keys(fields).length > 0) {
            const firstKey = Object.keys(fields)[0];
            const rawFirst = (fields as Record<string, unknown>)[firstKey];
            const firstMsg = Array.isArray(rawFirst) ? rawFirst[0] : String(rawFirst ?? "");
            const msg = (errorData as any)?.message || "Error al guardar el guía en el servidor";
            const err = new Error(response.status === 400 ? `400 ${firstMsg || msg}` : (firstMsg || msg));
            (err as any).fields = fields;
            (err as any).status = response.status;
            throw err;
        }
        const msg = (errorData as any)?.message || "Error al guardar el guía en el servidor";
        throw new Error(response.status === 400 ? `400 ${msg}` : msg);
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
        // Doc sección 4: body {is_visible: bool}
        body: JSON.stringify({
            is_visible: isvisible,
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
// 5b. MODIFICAR VISIBILIDAD DE GUÍA (PATCH /guide/{id}/visibility, doc sección 4)
// =========================================================================
export async function toggleGuiaVisibilityService(
    rawId: number | string,
    isVisible: boolean
) {
    const url = `${API_URL}/guide/${rawId}/visibility`

    const response = await fetch(url, {
        method: "PATCH",
        headers: {
            "Content-Type": "application/json",
            "Accept": "application/json",
            ...getAuthHeaders()
        },
        body: JSON.stringify({ is_visible: isVisible }),
    })

    const result = await response.json().catch(() => ({}))

    if (!response.ok || result.success === false) {
        console.error(`Error del backend en visibilidad de guía (${response.status}):`, result)
        throw new Error(result.message || `Error HTTP: ${response.status}`)
    }

    return result
}
export async function fetchTiposCocina(): Promise<TipoCocina[]> {
    return cachedQuery(
        "cat:tipos-cocina",
        async () => {
            const authed = await authFetchJson(`${API_URL}/tipos-cocina`)
            if (authed.success && Array.isArray(authed.data)) {
                return authed.data
            }
            const json = await safeFetchJson(`${API_URL}/tipos-cocina`)
            if (json.success && Array.isArray(json.data)) {
                return json.data
            }
            return []
        },
        5 * 60_000,
    )
}