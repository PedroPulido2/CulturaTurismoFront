"use client"

export const dynamic = "force-dynamic"

import { useState, useEffect, useRef, useCallback } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import dynamicImport from "next/dynamic"
import { AttractionsTable, Attraction } from "../atracciones/page"
import { useAlert } from "@/components/global-alert"
import { apiUrl, getAuthHeaders } from "@/lib/api"
import { mapearRedesSociales } from "@/lib/redes-sociales"
import { extractCoords } from "@/lib/coordenadas"
import { nextPrefixedId, bumpPrefixedId } from "@/lib/ids"
import { getTourismPage, fetchAllTourismIds } from "@/lib/tourism"
import { Paginator, TableToolbar, type VisibilityFilter } from "@/components/pagination"
import { DEFAULT_PER_PAGE, EMPTY_META, clampPage, clampPerPage, type PageMeta } from "@/lib/pagination"
import { useDebouncedValue } from "@/lib/list-query"
import { bustQuery, bustQueryPrefix, cachedQuery } from "@/lib/query-cache"
import { ordenRedesDesdeIds, traducirMensajeServidor } from "@/lib/form-errors"
import { setAdminTrail } from "@/lib/admin-trail"

// El formulario (con mapa Leaflet y galería) pesa mucho: se carga bajo demanda
// para no frenar la tabla ni la apertura.
const AttractionForm = dynamicImport(() => import("../atracciones/attraction-form").then((m) => m.AttractionForm), {
  ssr: false,
  loading: () => (
    <div className="mx-auto max-w-7xl p-6">
      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="h-24 animate-pulse bg-gradient-to-br from-[#651b1b] via-[#842828] to-[#b83d3d]" />
        <div className="space-y-4 p-6">
          <div className="h-8 animate-pulse rounded-xl bg-gray-100" />
          <div className="h-8 animate-pulse rounded-xl bg-gray-100" />
          <div className="h-40 animate-pulse rounded-xl bg-gray-100" />
        </div>
      </div>
    </div>
  ),
})

function mapAttractionItem(item: any): Attraction {
    // Prioridad: url_foto top-level de la API sobre fotos[].portada (mapeo actual)
    const topUrl: string = item.url_foto || "";
    let finalImageUrl = topUrl;

    if (!finalImageUrl && item.fotos && item.fotos.length > 0) {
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

    const fotosOriginales = (item.fotos && item.fotos.length > 0)
        ? item.fotos
        : (topUrl ? [{ id_foto: -1, url_foto: topUrl, is_portada: true }] : []);

    const rawRedes = item.redesSociales || item.redes_sociales || item.Atractivo_RedesSociales || item.redes || [];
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
        fotosOriginales,
        redes_sociales: rawRedes,
        is_visible: item.is_visible === undefined || item.is_visible === null
            ? true
            : item.is_visible === true || item.is_visible === 1 || item.is_visible === "1",
        latitud: extractCoords(item)?.lat ?? item.direccion?.latitud ?? item.latitud ?? null,
        longitud: extractCoords(item)?.lng ?? item.direccion?.longitud ?? item.longitud ?? null,
    };
}

export async function getAttractionDetail(id: string): Promise<Attraction | null> {
    const response = await fetch(apiUrl(`tourism/${encodeURIComponent(id)}`), {
        headers: { Accept: "application/json", ...getAuthHeaders() },
    });
    if (!response.ok) throw new Error("No se pudo obtener el detalle del atractivo.");
    const data = await response.json().catch(() => null);
    const raw = (data as any)?.data ?? (data as any)?.tourism ?? (data as any)?.atractivo ?? data;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    return mapAttractionItem(raw);
}

export default function AdminTourismPage() {
    const router = useRouter()
    const searchParams = useSearchParams()
    const [view, setView] = useState<"table" | "form">("table")
    const [currentAttraction, setCurrentAttraction] = useState<Attraction | null>(null)
    const [attractions, setAttractions] = useState<Attraction[]>([])
    const [meta, setMeta] = useState<PageMeta>(EMPTY_META)
    const [page, setPage] = useState(() => clampPage(searchParams.get("page")))
    const [perPage, setPerPage] = useState(() => clampPerPage(searchParams.get("per_page") ?? DEFAULT_PER_PAGE))
    const [visibility, setVisibility] = useState<VisibilityFilter>(() => {
        const v = searchParams.get("is_visible")
        return v === "true" ? "visible" : v === "false" ? "hidden" : "all"
    })
    const [searchQuery, setSearchQuery] = useState(() => searchParams.get("search") ?? "")
    const debouncedSearch = useDebouncedValue(searchQuery, 400)
    const [activeTipo, setActiveTipo] = useState<string>(() => searchParams.get("tipo") ?? "all")
    const [isLoading, setIsLoading] = useState(true)
    const [fetchingId, setFetchingId] = useState<string | null>(null)
    const listRef = useRef<HTMLDivElement>(null)
    // P0: token incremental para ignorar respuestas de consultas viejas
    // (evita que una petición lenta pise resultados más recientes).
    const listRequestId = useRef(0)
    // P1: marcado por el efecto de reseteo; el efecto de carga lo consume
    // para no disparar la consulta con la página anterior.
    const resetPending = useRef(false)

    // Consecutivo global (todos los IDs del servidor) + estadísticas globales
    // (no limitadas por la página actual ni por los filtros de búsqueda).
    const [allIds, setAllIds] = useState<string[]>([])
    const [stats, setStats] = useState<{
        total: number
        visible: number
        hidden: number
        byTipo: Record<string, number>
    } | null>(null)

    const ATTRACTION_TYPES = [
        "Arqueología",
        "Museo",
        "Parque Tematico",
        "Patrimonio",
        "Sitio Turistico Cultural",
        "Sitio Turistico Natural",
    ]

    // Migas de pan: Inicio > Atractivos Turísticos (> nombre en edición).
    const backToTable = useCallback(() => {
        setView("table")
        setCurrentAttraction(null)
    }, [])
    useEffect(() => {
        if (view === "form") {
            const nombre = currentAttraction?.name?.trim() || "Nuevo atractivo"
            setAdminTrail([
                { label: "Atractivos Turísticos", onSelect: backToTable },
                { label: nombre },
            ])
        } else {
            setAdminTrail([{ label: "Atractivos Turísticos" }])
        }
        return () => { setAdminTrail([]) }
    }, [view, currentAttraction, backToTable])

    // Estadísticas globales (9 consultas en paralelo). Se cachean 60s:
    // las mutaciones usan loadStats (fresco + invalida).
    const fetchStats = useCallback(async () => {
        try {
            const [t, v, h, ...tipos] = await Promise.all([
                getTourismPage({ page: 1, perPage: 1, admin: true }),
                getTourismPage({ page: 1, perPage: 1, admin: true, isVisible: true }),
                getTourismPage({ page: 1, perPage: 1, admin: true, isVisible: false }),
                ...ATTRACTION_TYPES.map((tipo) =>
                    getTourismPage({ page: 1, perPage: 1, admin: true, tipo })
                ),
            ])
            const byTipo: Record<string, number> = {}
            ATTRACTION_TYPES.forEach((tipo, i) => { byTipo[tipo] = tipos[i].meta.total })
            setStats({ total: t.meta.total, visible: v.meta.total, hidden: h.meta.total, byTipo })
        } catch {
            // Estadísticas opcionales: la tabla usa el respaldo por página.
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    const loadStats = useCallback(async () => {
        bustQuery("stats:atractivos")
        await fetchStats()
    }, [fetchStats])

    const { showAlert } = useAlert()

    const syncUrl = useCallback((p: number, pp: number, vis: VisibilityFilter, search?: string, tipo?: string) => {
        const qs = new URLSearchParams()
        qs.set("page", String(p))
        qs.set("per_page", String(pp))
        if (vis === "visible") qs.set("is_visible", "true")
        else if (vis === "hidden") qs.set("is_visible", "false")
        if (search && search.trim()) qs.set("search", search.trim())
        if (tipo && tipo !== "all") qs.set("tipo", tipo)
        router.replace(`?${qs.toString()}`, { scroll: false })
    }, [router])

    const handleEdit = async (attraction: Attraction) => {
        try {
            setFetchingId(attraction.id)
            // Consulta detallada GET /tourism/{id} (modelo completo) para el formulario
            const detail = await getAttractionDetail(attraction.id)
            setCurrentAttraction(detail ?? attraction)
            setView("form")
        } catch (error) {
            console.error("Error al cargar detalle:", error)
            showAlert("error", "Error al cargar", "No se pudo obtener el detalle del atractivo.")
        } finally {
            setFetchingId(null)
        }
    }

    // 1. Modificar Visibilidad (PATCH /api/tourism/{id}/visibility).
    // Solo se envía el PATCH: NO se recarga la lista (optimista local + ajuste
    // de estadísticas) para evitar la demora de una nueva consulta al servidor.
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
            // Sin refetch: se invalida la caché para que la próxima consulta
            // traiga datos frescos, sin pagar una consulta ahora.
            bustQueryPrefix("tourism:list:")
            setStats((prev) =>
                prev
                    ? {
                        ...prev,
                        visible: prev.visible + (is_visible ? 1 : -1),
                        hidden: prev.hidden + (is_visible ? -1 : 1),
                    }
                    : prev
            )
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

    // 2. Contrato B: GET /api/admin/tourism?search=&tipo=&page=&per_page=[&is_visible=]
    // P3: listados cacheados 20s por combinación exacta de filtros (clave con
    // todos los params). Las mutaciones invalidan con bustQueryPrefix.
    const fetchAttractions = useCallback(async (p: number, pp: number, vis: VisibilityFilter, search?: string, tipo?: string) => {
        const reqId = ++listRequestId.current
        setIsLoading(true)
        try {
            const key = `tourism:list:p=${p}&pp=${pp}&vis=${vis}&q=${search ?? ""}&tipo=${tipo ?? "all"}`
            const paged = await cachedQuery(key, () => getTourismPage({
                page: p,
                perPage: pp,
                isVisible: vis === "all" ? undefined : vis === "visible",
                search,
                tipo: !tipo || tipo === "all" ? undefined : tipo,
                admin: true,
            }), 20_000)
            // P0: si ya salió otra consulta después, esta respuesta se ignora.
            if (listRequestId.current !== reqId) return
            const mapped: Attraction[] = paged.data.map((item: unknown) => mapAttractionItem(item))
            setAttractions(mapped)
            setMeta(paged.meta)
        } catch (error) {
            if (listRequestId.current !== reqId) return
            console.error("Error al cargar atractivos:", error)
            showAlert("error", "Error de conexión", "No se pudieron cargar los datos del servidor.")
        } finally {
            if (listRequestId.current === reqId) setIsLoading(false)
        }
    }, [showAlert])

    // P1: este efecto va ANTES que el de carga. Al cambiar filtros marca el
    // reseteo y baja a página 1; la carga con página vieja se omite.
    // Se omite el primer render para no pisar ?page= de un link compartido.
    const firstReset = useRef(true)
    useEffect(() => {
        if (firstReset.current) { firstReset.current = false; return }
        resetPending.current = true
        setPage(1)
        syncUrl(1, perPage, visibility, debouncedSearch, activeTipo)
        listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
    }, [debouncedSearch, activeTipo, visibility, perPage, syncUrl])

    useEffect(() => {
        if (resetPending.current) {
            resetPending.current = false
            // Si la página no era la 1, el render con page=1 hará la única consulta.
            if (page !== 1) return
        }
        fetchAttractions(page, perPage, visibility, debouncedSearch, activeTipo)
    }, [page, perPage, visibility, debouncedSearch, activeTipo, fetchAttractions])

    // Estadísticas globales: una vez por sesión (caché 60s).
    useEffect(() => {
        cachedQuery("stats:atractivos", fetchStats, 60_000).catch(() => {})
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    const handlePageChange = (p: number) => {
        setPage(p)
        syncUrl(p, perPage, visibility, debouncedSearch, activeTipo)
        listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
    }

    const handlePerPageChange = (pp: number) => {
        setPerPage(pp)
        setPage(1)
        syncUrl(1, pp, visibility, debouncedSearch, activeTipo)
        listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
    }

    const handleVisibilityChange = (vis: VisibilityFilter) => {
        setVisibility(vis)
        setPage(1)
        syncUrl(1, perPage, vis, debouncedSearch, activeTipo)
        listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
    }

    const handleSearchChange = (v: string) => {
        setSearchQuery(v)
    }

    const handleTipoChange = (v: string) => {
        setActiveTipo(v)
        setPage(1)
        syncUrl(1, perPage, visibility, debouncedSearch, v)
        listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
    }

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

            // 1. Clave Primaria VARCHAR(15): ID visible del form (ATR-XXX auto + editable)
            let newId = ""
            if (currentAttraction) {
                newId = currentAttraction.id
                formData.append("id_atractivo_turistico", newId)
            } else {
                const fromForm = String((data as any).id || "").trim()
                newId = /^ATR-\d{1,11}$/i.test(fromForm)
                    ? `ATR-${fromForm.replace(/^ATR-/i, "").padStart(3, "0")}`
                    : nextPrefixedId(attractions.map((a) => a.id), "ATR", 3).full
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

            let response: Response | null = null
            let errorData: any = null
            // ID con el que finalmente se registró (puede cambiar por reintentos 400)
            const firstAttemptId = newId
            let finalId = newId
            if (currentAttraction) {
                // EDICIÓN
                formData.append("_method", "PUT")
                response = await fetch(apiUrl(`tourism/${currentAttraction.id}`), {
                    method: "POST",
                    headers: getAuthHeaders(),
                    body: formData,
                })
                if (!response.ok) errorData = await response.json().catch(() => null)
            } else {
                // CREACIÓN: el ID es consecutivo global (todos los registros, no la
                // página actual). Ante 400 por duplicado (carrera u otro filtro), se
                // reintenta con el siguiente consecutivo hasta 5 veces.
                let attemptId = newId
                for (let attempt = 0; attempt < 5; attempt++) {
                    formData.set("id_atractivo_turistico", attemptId)
                    const res = await fetch(apiUrl("tourism/register"), {
                        method: "POST",
                        headers: getAuthHeaders(),
                        body: formData,
                    })
                    if (res.ok) {
                        response = res
                        finalId = attemptId
                        break
                    }
                    const err = await res.json().catch(() => null)
                    const errText = JSON.stringify(err || "").toLowerCase()
                    const esDupId = res.status === 400 && /id_atractivo|duplic|unique|ya existe/.test(errText)
                    if (esDupId && attempt < 4) {
                        attemptId = bumpPrefixedId(attemptId)
                        continue
                    }
                    response = res
                    errorData = err
                    break
                }
                newId = finalId
            }

            if (!response) throw new Error("Sin respuesta del servidor")

            if (!response.ok) {
                console.error("Detalles del error devuelto por Laravel:", errorData)

                if (errorData?.errors) {
                    const tieneErrorDeSubida = Object.values(errorData.errors).some((mensajes: any) =>
                        mensajes.some((msg: string) => msg.toLowerCase().includes("failed to upload"))
                    );

                    if (tieneErrorDeSubida) {
                        throw new Error("Una o más imágenes superan el límite permitido. El tamaño máximo por foto es de 5 MB.");
                    }
                }

                // Errores de validación de Laravel: se adjuntan por campo para
                // que el formulario marque en rojo el campo exacto que falló.
                if (errorData?.errors && typeof errorData.errors === "object") {
                    const fields = errorData.errors as Record<string, string[]>;
                    const firstKey = Object.keys(fields)[0];
                    const rawFirst = fields[firstKey];
                    const firstMsg = Array.isArray(rawFirst) ? rawFirst[0] : String(rawFirst ?? "");
                    const err = new Error(firstMsg || "Revisa los campos marcados en el formulario.");
                    (err as any).fields = fields;
                    (err as any).status = response.status;
                    // Orden real de envío de redes_sociales[] (por id) para que el
                    // formulario nombre la red exacta (Facebook, Instagram...) si falla.
                    if (Array.isArray(data.redes_sociales) && data.redes_sociales.length > 0) {
                        (err as any).ordenRedes = ordenRedesDesdeIds(
                            data.redes_sociales.map((rs) => rs?.id_redes_sociales),
                        );
                    }
                    throw err;
                }

                // El reintento por ID duplicado ya ocurrió en el bucle de creación.
                throw new Error(errorData?.message || "Error al guardar en el servidor")
            }

            const result = await response.json()
            if (result.success) {
                // Invalida listados para que la recarga tras guardar sea fresca.
                bustQueryPrefix("tourism:list:")
                await fetchAttractions(page, perPage, visibility, debouncedSearch, activeTipo)
                loadStats()
                setView("table")
                showAlert(
                    "success",
                    currentAttraction ? "Atractivo actualizado" : "Atractivo registrado",
                    currentAttraction
                        ? "Los cambios en el atractivo turístico fueron guardados correctamente."
                        : (finalId !== firstAttemptId
                            ? `El ID estaba duplicado. Se registró con ${finalId}.`
                            : "El nuevo atractivo turístico fue registrado exitosamente.")
                )
                setCurrentAttraction(null)
            }
        } catch (error: any) {
            console.error("Error en la operación:", error)
            showAlert("error", "Error al guardar", traducirMensajeServidor(error?.message))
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
                // Sin refetch: se invalida la caché para futuras consultas.
                bustQueryPrefix("tourism:list:")
                showAlert("success", "Eliminado", "El atractivo fue eliminado por completo.")
                loadStats()
            } else {
                throw new Error(result.message || "No se pudo completar la eliminación");
            }
        } catch (error: any) {
            console.error("Error al eliminar:", error);
            const errorMsg = error.message || "No se pudo eliminar el atractivo. Intenta nuevamente.";
            showAlert("error", "Error en eliminación", errorMsg);
        }
    };

    // Consecutivo global: el formulario se abre de inmediato y los IDs se
    // refrescan en segundo plano (el guardado reintenta ante 400 por duplicado).
    const handleAddClick = useCallback(() => {
        setCurrentAttraction(null)
        setView("form")
        void fetchAllTourismIds()
            .then((ids) => {
                if (ids.length > 0) setAllIds(ids)
            })
            .catch(() => {
                // Sin red para el barrido: se usa la página actual como respaldo.
            })
    }, [])

    const knownIds = allIds.length > 0 ? allIds : attractions.map((a) => a.id)

    return (
        <div className="p-6 max-w-7xl mx-auto space-y-6" ref={listRef}>
            {view === "table" ? (
                <>
                    <AttractionsTable
                        attractions={attractions}
                        isLoading={isLoading}
                        fetchingId={fetchingId}
                        onEdit={handleEdit}
                        onDelete={handleDelete}
                        onToggleActive={handleToggleActive}
                        serverSearch={searchQuery}
                        onServerSearchChange={handleSearchChange}
                        serverCategory={activeTipo}
                        onServerCategoryChange={handleTipoChange}
                        metaTotal={meta.total}
                        stats={stats}
                        toolbar={
                            <TableToolbar
                                perPage={perPage}
                                onPerPage={handlePerPageChange}
                                visibility={visibility}
                                onVisibility={handleVisibilityChange}
                                showVisibility
                                disabled={isLoading}
                                compactSecondary
                            />
                        }
                        onAddClick={() => {
                            void handleAddClick()
                        }}
                    />
                    <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
                        <Paginator meta={meta} onPage={handlePageChange} disabled={isLoading} />
                    </div>
                </>
            ) : (
                <AttractionForm
                    attraction={currentAttraction}
                    nextIdNum={nextPrefixedId(knownIds, "ATR", 3).num}
                    existingIds={knownIds}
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