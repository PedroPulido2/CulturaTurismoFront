"use client"

export const dynamic = "force-dynamic"

import { useState, useMemo, useEffect, useRef, useCallback } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import dynamicImport from "next/dynamic"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Search, Plus, Pencil, Trash2, MapPin, ImageIcon, Star, Phone, Loader2 } from "lucide-react"
import { Guia } from "../prestadores_servicios/types"
import { fetchPrestadoresPageAdmin, fetchAllItems, mapHotelItem, mapRestaurantItem, mapAgencyItem, mapGuiaItem, getPrestadorDetail, getGuiaDetail, savePrestadorService, saveGuiaService, deletePrestadorService, deleteGuiaService, togglePrestadorVisibilityService, toggleGuiaVisibilityService } from "./controlador-general"
import { Switch } from "@/components/ui/switch"
import type { Prestador } from "../prestadores_servicios/types"
import { useAlert } from "@/components/global-alert"
import { useConfirmation } from "@/components/confirmacion-alert"
import { Paginator, TableToolbar, type VisibilityFilter } from "@/components/pagination"
import { DEFAULT_PER_PAGE, EMPTY_META, clampPage, clampPerPage, type PageMeta } from "@/lib/pagination"
import { retryOnDuplicateId } from "@/lib/ids"
import { traducirMensajeServidor } from "@/lib/form-errors"
import { setAdminTrail } from "@/lib/admin-trail"
import { gdriveUrl } from "@/lib/events"
import { useDebouncedValue } from "@/lib/list-query"
import { bustQuery, bustQueryPrefix, cachedQuery } from "@/lib/query-cache"
import { getTiposAgenciaCatalog, getEspecialidadesCatalog, getDisponibilidadesCatalog, getTiposPublicoCatalog, type CatalogItem } from "@/lib/catalogs"
import { fetchTiposCocina } from "./controlador-general"
import type { TipoCocina } from "../prestadores_servicios/types"

// El formulario (con mapa Leaflet y galería) pesa mucho: se carga bajo demanda
// para no frenar la tabla ni la apertura.
const PrestadorForm = dynamicImport(() => import("./prestadores-form").then((m) => m.PrestadorForm), {
  ssr: false,
  loading: () => (
    <div className="container mx-auto p-6">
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


const getDriveImage = (url: string) => gdriveUrl(url, "w2000");

export type AdminPrestadorTab = "Hotel" | "Restaurante" | "Agencia" | "Guia";

const ADMIN_TABS: AdminPrestadorTab[] = ["Hotel", "Restaurante", "Agencia", "Guia"];
const TAB_TO_ROUTE = { Hotel: "hotel", Restaurante: "restaurant", Agencia: "agency", Guia: "guide" } as const;

export default function AdminPrestadoresPage() {
    const router = useRouter()
    const searchParams = useSearchParams()
    const [view, setView] = useState<"table" | "form">("table")
    const [prestadores, setPrestadores] = useState<Prestador[]>([])
    const [guias, setGuias] = useState<Guia[]>([])
    const [meta, setMeta] = useState<PageMeta>(EMPTY_META)
    const [activeTab, setActiveTab] = useState<AdminPrestadorTab>(() => {
        const t = searchParams.get("tab")
        return (ADMIN_TABS as string[]).includes(t ?? "") ? (t as AdminPrestadorTab) : "Hotel"
    })
    const [page, setPage] = useState(() => clampPage(searchParams.get("page")))
    const [perPage, setPerPage] = useState(() => clampPerPage(searchParams.get("per_page") ?? DEFAULT_PER_PAGE))
    const [visibility, setVisibility] = useState<VisibilityFilter>(() => {
        const v = searchParams.get("is_visible")
        return v === "true" ? "visible" : v === "false" ? "hidden" : "all"
    })
    // Contrato B por tab: search + exactos (siempre antes del paginate()).
    const [searchQuery, setSearchQuery] = useState(() => searchParams.get("search") ?? "")
    const debouncedSearch = useDebouncedValue(searchQuery, 400)
    const [fCocina, setFCocina] = useState(() => searchParams.get("id_tipo_cocina") ?? "all")
    const [fAgencia, setFAgencia] = useState(() => searchParams.get("id_tipo_agencia") ?? "all")
    const [fEsp, setFEsp] = useState(() => searchParams.get("id_especialidad") ?? "all")
    const [fDisp, setFDisp] = useState(() => searchParams.get("id_disponibilidad") ?? "all")
    const [fPub, setFPub] = useState(() => searchParams.get("id_tipo_publico") ?? "all")
    const [tiposCocina, setTiposCocina] = useState<TipoCocina[]>([])
    const [tiposAgencia, setTiposAgencia] = useState<CatalogItem[]>([])
    const [especialidades, setEspecialidades] = useState<CatalogItem[]>([])
    const [disponibilidades, setDisponibilidades] = useState<CatalogItem[]>([])
    const [tiposPublico, setTiposPublico] = useState<CatalogItem[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const listRef = useRef<HTMLDivElement>(null)

    // Estados de edición
    const [currentPrestador, setCurrentPrestador] = useState<Prestador | null>(null)
    const [currentGuia, setCurrentGuia] = useState<Guia | null>(null)
    const [formType, setFormType] = useState<"prestador" | "guia">("prestador")
    const [fetchingPrestadorId, setFetchingPrestadorId] = useState<string | null>(null)
    const [fetchingGuiaId, setFetchingGuiaId] = useState<string | null>(null)
    const { showAlert } = useAlert()

    // Migas de pan: Inicio > Prestadores de Servicios (> nombre en edición).
    const backToTable = useCallback(() => {
        setView("table")
        setCurrentPrestador(null)
        setCurrentGuia(null)
    }, [])
    useEffect(() => {
        if (view === "form") {
            const nombre = currentPrestador?.nombre?.trim() || currentGuia?.nombre?.trim() || "Nuevo registro"
            setAdminTrail([
                { label: "Prestadores de Servicios", onSelect: backToTable },
                { label: nombre },
            ])
        } else {
            setAdminTrail([{ label: "Prestadores de Servicios" }])
        }
        return () => { setAdminTrail([]) }
    }, [view, currentPrestador, currentGuia, backToTable])

    // Consecutivos globales (todos los IDs del servidor por ruta) + estadísticas
    // globales por categoría (no limitadas por la página actual ni los filtros).
    // El backend actual no pagina: cada lista ya viene completa.
    const [summaries, setSummaries] = useState<{
        Hotel: { ids: string[]; total: number; visible: number; hidden: number }
        Restaurante: { ids: string[]; total: number; visible: number; hidden: number }
        Agencia: { ids: string[]; total: number; visible: number; hidden: number }
        Guia: { ids: string[]; total: number; visible: number; hidden: number }
    } | null>(null)

    const summarizeTab = (route: "hotel" | "restaurant" | "agency" | "guide", items: unknown[]) => {
        const idKey = { hotel: "id_hotel", restaurant: "id_restaurante", agency: "id_agencia", guide: "id_guia" }[route]
        const ids: string[] = []
        let visible = 0
        let hidden = 0
        for (const item of items) {
            const r = item as Record<string, unknown>
            const id = String(r?.[idKey] ?? r?.id ?? "")
            if (id) ids.push(id)
            const v = r?.is_visible ?? r?.isvisible
            if (v === true || v === 1 || v === "1") visible += 1
            else hidden += 1
        }
        return { ids, total: items.length, visible, hidden }
    }

    // Estadísticas globales (4 barridos completos en paralelo, uno por tab).
    // Cada barrido recorre todas las páginas: el consecutivo sugerido al crear
    // es uno más que el último ID de TODA la tabla. Se cachean 60s:
    // las mutaciones usan loadSummaries (fresco + invalida).
    const fetchSummaries = useCallback(async () => {
        try {
            const [hot, res, age, gui] = await Promise.all([
                fetchAllItems("hotel"),
                fetchAllItems("restaurant"),
                fetchAllItems("agency"),
                fetchAllItems("guide"),
            ])
            setSummaries({
                Hotel: summarizeTab("hotel", hot),
                Restaurante: summarizeTab("restaurant", res),
                Agencia: summarizeTab("agency", age),
                Guia: summarizeTab("guide", gui),
            })
        } catch {
            // Resúmenes opcionales: se usa el respaldo por página.
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    const loadSummaries = useCallback(async () => {
        bustQuery("stats:prestadores")
        await fetchSummaries()
    }, [fetchSummaries])

    const handleEditPrestador = async (p: Prestador) => {
        try {
            setFetchingPrestadorId(p.id)
            // Consulta detallada GET /hotel|restaurant|agency/{rawId} (modelo completo)
            const detail = await getPrestadorDetail(p.categoria, (p as any).rawId || p.id)
            setCurrentPrestador((detail as Prestador) ?? p)
            setFormType("prestador")
            setView("form")
        } catch (error) {
            console.error("Error al cargar detalle:", error)
            showAlert("error", "Error al cargar", "No se pudo obtener el detalle del prestador.")
        } finally {
            setFetchingPrestadorId(null)
        }
    }

    const handleEditGuia = async (g: Guia) => {
        try {
            setFetchingGuiaId(g.id)
            // Consulta detallada GET /guide/{rawId} (modelo completo)
            const detail = await getGuiaDetail((g as any).rawId || g.id)
            setCurrentGuia((detail as Guia) ?? g)
            setFormType("guia")
            setView("form")
        } catch (error) {
            console.error("Error al cargar detalle:", error)
            showAlert("error", "Error al cargar", "No se pudo obtener el detalle del guía.")
        } finally {
            setFetchingGuiaId(null)
        }
    }

    const syncUrl = useCallback((tab: AdminPrestadorTab, p: number, pp: number, vis: VisibilityFilter, search?: string, f?: { cocina?: string; agencia?: string; esp?: string; disp?: string; pub?: string }) => {
        const qs = new URLSearchParams()
        qs.set("tab", tab)
        qs.set("page", String(p))
        qs.set("per_page", String(pp))
        if (vis === "visible") qs.set("is_visible", "true")
        else if (vis === "hidden") qs.set("is_visible", "false")
        if (search && search.trim()) qs.set("search", search.trim())
        if (tab === "Restaurante" && f?.cocina && f.cocina !== "all") qs.set("id_tipo_cocina", f.cocina)
        if (tab === "Agencia" && f?.agencia && f.agencia !== "all") qs.set("id_tipo_agencia", f.agencia)
        if (tab === "Guia") {
            if (f?.esp && f.esp !== "all") qs.set("id_especialidad", f.esp)
            if (f?.disp && f.disp !== "all") qs.set("id_disponibilidad", f.disp)
            if (f?.pub && f.pub !== "all") qs.set("id_tipo_publico", f.pub)
        }
        router.replace(`?${qs.toString()}`, { scroll: false })
    }, [router])

    const currentFilters = { cocina: fCocina, agencia: fAgencia, esp: fEsp, disp: fDisp, pub: fPub }
    // P0: token incremental para ignorar respuestas de consultas viejas.
    const listRequestId = useRef(0)
    // P1: marcado por el efecto de reseteo; el efecto de carga lo consume
    // para no disparar la consulta con la página anterior.
    const resetPending = useRef(false)

    // Contrato B: 1 sola petición a la ruta del tab activo (?search=&filtros=&page=&per_page=[&is_visible=]).
    // P3: listados cacheados 20s por combinación exacta (tab + filtros).
    const loadData = useCallback(async (
        tab: AdminPrestadorTab,
        p: number,
        pp: number,
        vis: VisibilityFilter,
        search?: string,
        f?: { cocina?: string; agencia?: string; esp?: string; disp?: string; pub?: string },
    ) => {
        const reqId = ++listRequestId.current
        setIsLoading(true)
        try {
            const isVisible = vis === "all" ? undefined : vis === "visible"
            const route = TAB_TO_ROUTE[tab]
            const key = `providers:list:tab=${route}&p=${p}&pp=${pp}&vis=${vis}&q=${search ?? ""}&coc=${f?.cocina ?? "all"}&age=${f?.agencia ?? "all"}&esp=${f?.esp ?? "all"}&disp=${f?.disp ?? "all"}&pub=${f?.pub ?? "all"}`
            const paged = await cachedQuery(key, () => fetchPrestadoresPageAdmin(route, {
                page: p,
                perPage: pp,
                isVisible,
                search,
                id_tipo_cocina: f?.cocina === "all" ? undefined : f?.cocina,
                id_tipo_agencia: f?.agencia === "all" ? undefined : f?.agencia,
                id_especialidad: f?.esp === "all" ? undefined : f?.esp,
                id_disponibilidad: f?.disp === "all" ? undefined : f?.disp,
                id_tipo_publico: f?.pub === "all" ? undefined : f?.pub,
            }), 20_000)
            // P0: si ya salió otra consulta después, esta respuesta se ignora.
            if (listRequestId.current !== reqId) return
            if (tab === "Guia") {
                setGuias((paged.data as unknown[]).map((g) => mapGuiaItem(g)))
                setPrestadores([])
            } else if (tab === "Hotel") {
                setPrestadores((paged.data as unknown[]).map((h) => mapHotelItem(h)))
                setGuias([])
            } else if (tab === "Restaurante") {
                setPrestadores((paged.data as unknown[]).map((r) => mapRestaurantItem(r)))
                setGuias([])
            } else {
                setPrestadores((paged.data as unknown[]).map((a) => mapAgencyItem(a)))
                setGuias([])
            }
            setMeta(paged.meta)
        } catch (error) {
            if (listRequestId.current !== reqId) return
            console.error("Error al cargar datos:", error)
            showAlert("error", "Error de conexión", "No se pudieron cargar los prestadores y guías.")
            // Sin datos del tab nuevo: no conservar filas del tab anterior.
            setPrestadores([])
            setGuias([])
            setMeta(EMPTY_META)
        } finally {
            if (listRequestId.current === reqId) setIsLoading(false)
        }
    }, [showAlert])

    // Catálogos públicos para los filtros exactos de cada tab.
    useEffect(() => {
        let cancelled = false
        const loadCatalogs = async () => {
            try {
                const [coc, age, esp, dis, pub] = await Promise.all([
                    fetchTiposCocina().catch(() => []),
                    getTiposAgenciaCatalog().catch(() => []),
                    getEspecialidadesCatalog().catch(() => []),
                    getDisponibilidadesCatalog().catch(() => []),
                    getTiposPublicoCatalog().catch(() => []),
                ])
                if (cancelled) return
                setTiposCocina(Array.isArray(coc) ? coc : [])
                setTiposAgencia(age)
                setEspecialidades(esp)
                setDisponibilidades(dis)
                setTiposPublico(pub)
            } catch { /* catálogos opcionales */ }
        }
        loadCatalogs()
        return () => { cancelled = true }
    }, [])

    // P1: este efecto va ANTES que el de carga. Al cambiar filtros/tab marca
    // el reseteo y baja a página 1; la carga con página vieja se omite.
    // Se omite el primer render para no pisar ?page=/?tab= de un link compartido.
    const firstReset = useRef(true)
    useEffect(() => {
        if (firstReset.current) { firstReset.current = false; return }
        resetPending.current = true
        setPage(1)
        syncUrl(activeTab, 1, perPage, visibility, debouncedSearch, currentFilters)
        listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [debouncedSearch, activeTab, fCocina, fAgencia, fEsp, fDisp, fPub, visibility, perPage])

    useEffect(() => {
        if (resetPending.current) {
            resetPending.current = false
            // Si la página no era la 1, el render con page=1 hará la única consulta.
            if (page !== 1) return
        }
        loadData(activeTab, page, perPage, visibility, debouncedSearch, currentFilters)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeTab, page, perPage, visibility, debouncedSearch, fCocina, fAgencia, fEsp, fDisp, fPub, loadData])

    // Estadísticas globales: una vez por sesión (caché 60s).
    useEffect(() => {
        cachedQuery("stats:prestadores", fetchSummaries, 60_000).catch(() => {})
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    const handlePageChange = (p: number) => {
        setPage(p)
        syncUrl(activeTab, p, perPage, visibility, debouncedSearch, currentFilters)
        listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
    }

    const handlePerPageChange = (pp: number) => {
        setPerPage(pp)
        setPage(1)
        syncUrl(activeTab, 1, pp, visibility, debouncedSearch, currentFilters)
        listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
    }

    const handleVisibilityChange = (vis: VisibilityFilter) => {
        setVisibility(vis)
        setPage(1)
        syncUrl(activeTab, 1, perPage, vis, debouncedSearch, currentFilters)
        listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
    }

    const handleTabChange = (tab: AdminPrestadorTab) => {
        if (tab === activeTab) return
        setActiveTab(tab)
        // Limpieza inmediata: nunca mostrar filas del tab anterior bajo el
        // nuevo (si la consulta falla o tarda, se ve skeleton, no datos viejos).
        // El reseteo de página + URL lo hace el efecto de reseteo (fuente única).
        setPrestadores([])
        setGuias([])
        setMeta(EMPTY_META)
        setIsLoading(true)
        listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
    }

    const handleFilter = (kind: "cocina" | "agencia" | "esp" | "disp" | "pub", v: string) => {
        if (kind === "cocina") setFCocina(v)
        else if (kind === "agencia") setFAgencia(v)
        else if (kind === "esp") setFEsp(v)
        else if (kind === "disp") setFDisp(v)
        else setFPub(v)
        setPage(1)
        const next = {
            cocina: kind === "cocina" ? v : fCocina,
            agencia: kind === "agencia" ? v : fAgencia,
            esp: kind === "esp" ? v : fEsp,
            disp: kind === "disp" ? v : fDisp,
            pub: kind === "pub" ? v : fPub,
        }
        syncUrl(activeTab, 1, perPage, visibility, debouncedSearch, next)
        listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
    }

    // Sin refetch: solo PATCH + ajuste optimista local (fila y resúmenes).
    const adjustSummary = (is_visible: boolean) => {
        setSummaries((prev) =>
            prev
                ? {
                    ...prev,
                    [activeTab]: {
                        ...prev[activeTab],
                        visible: prev[activeTab].visible + (is_visible ? 1 : -1),
                        hidden: prev[activeTab].hidden + (is_visible ? -1 : 1),
                    },
                }
                : prev
        )
    }

    const handleToggleActivePrestador = async (id: string, is_visible: boolean) => {
        const target = prestadores.find(p => p.id === id)
        if (!target) return

        setPrestadores(prev => prev.map(p => p.id === id ? { ...p, is_visible } : p))
        try {
            await togglePrestadorVisibilityService((target as any).rawId, target.categoria, is_visible)
            showAlert("success", "Visibilidad actualizada", is_visible ? `"${target.nombre}" ahora es visible.` : `"${target.nombre}" ahora está oculto.`)
            bustQueryPrefix("providers:list:")
            adjustSummary(is_visible)
        } catch (error) {
            setPrestadores(prev => prev.map(p => p.id === id ? { ...p, is_visible: !is_visible } : p))
            showAlert("error", "Error de visibilidad", "No se pudo cambiar la visibilidad del prestador.")
        }
    }

    const handleToggleActiveGuia = async (id: string, is_visible: boolean) => {
        const target = guias.find(g => g.id === id)
        if (!target) return

        setGuias(prev => prev.map(g => g.id === id ? { ...g, isvisible: is_visible, is_visible } : g))
        try {
            await toggleGuiaVisibilityService((target as any).rawId || target.id, is_visible)
            showAlert("success", "Visibilidad actualizada", is_visible ? `El guía "${target.nombre}" ahora es visible.` : `El guía "${target.nombre}" ahora está oculto.`)
            bustQueryPrefix("providers:list:")
            adjustSummary(is_visible)
        } catch (error) {
            setGuias(prev => prev.map(g => g.id === id ? { ...g, isvisible: !is_visible, is_visible: !is_visible } : g))
            showAlert("error", "Error de visibilidad", "No se pudo cambiar la visibilidad del guía.")
        }
    }

    const handleDeletePrestador = async (id: string) => {
        const prestador = prestadores.find(p => p.id === id)
        if (prestador) {
            try {
                setPrestadores(prev => prev.filter(p => p.id !== id))
                await deletePrestadorService(prestador)
                showAlert("success", "Prestador eliminado", `El prestador "${prestador.nombre}" fue eliminado exitosamente.`)
                bustQueryPrefix("providers:list:")
                loadSummaries()
            } catch (error) {
                loadData(activeTab, page, perPage, visibility, debouncedSearch, currentFilters)
                showAlert("error", "Error al eliminar", "Ocurrió un error al eliminar el prestador.")
            }
        }
    }

    const handleDeleteGuia = async (id: string) => {
        const guia = guias.find(g => g.id === id)
        if (guia) {
            try {
                setGuias(prev => prev.filter(g => g.id !== id))
                await deleteGuiaService(guia)
                showAlert("success", "Guía eliminado", `El guía "${guia.nombre} ${guia.apellido}" fue eliminado exitosamente.`)
                bustQueryPrefix("providers:list:")
                loadSummaries()
            } catch (error) {
                loadData(activeTab, page, perPage, visibility, debouncedSearch, currentFilters)
                showAlert("error", "Error al eliminar", "Ocurrió un error al eliminar el guía.")
            }
        }
    }

    const { nextIds, existingIds } = useMemo(() => {
        const numOf = (re: RegExp) => (ids: (string | number | undefined)[]) => {
            const nums = ids
                .map((id) => (typeof id === "string" ? (id.match(re)?.[1] ?? null) : null))
                .filter((n): n is string => n !== null)
                .map((n) => parseInt(n, 10))
                .filter((n) => !isNaN(n))
            return (nums.length > 0 ? Math.max(...nums) : 0) + 1
        }
        // Consecutivos globales: se prefieren los IDs barridos del servidor
        // (todas las páginas); la página actual solo es respaldo.
        const rawIdsOf = (cat: string) => {
            if (summaries) {
                if (cat === "Hotel") return summaries.Hotel.ids
                if (cat === "Restaurante") return summaries.Restaurante.ids
                if (cat === "Agencia") return summaries.Agencia.ids
                return []
            }
            return prestadores.filter((p) => p.categoria === cat).map((p) => String((p as any).rawId || p.id))
        }
        const guiaIds = summaries ? summaries.Guia.ids : guias.map((g) => String((g as any).rawId || g.id))
        const nextNum = (re: RegExp, ids: (string | number | undefined)[]) =>
            String(numOf(re)(ids)).padStart(3, "0")
        const hotelIds = rawIdsOf("Hotel")
        const restoIds = rawIdsOf("Restaurante")
        const ageIds = rawIdsOf("Agencia")
        return {
            nextIds: {
                Hotel: nextNum(/^HOT-(\d+)$/i, hotelIds),
                Restaurante: nextNum(/^REST-(\d+)$/i, restoIds),
                Agencia: nextNum(/^AG-(\d+)$/i, ageIds),
                Guia: nextNum(/^GUI-(\d+)$/i, guiaIds),
            },
            existingIds: { Hotel: hotelIds, Restaurante: restoIds, Agencia: ageIds, Guia: guiaIds },
        }
    }, [prestadores, guias, summaries])

    // Estadísticas resueltas: SOLO la categoría activa (tab actual). Si los
    // resúmenes aún no cargan, respaldo con los datos de la página (tab activo).
    const TAB_STATS_LABEL: Record<AdminPrestadorTab, string> = {
        Hotel: "Hoteles",
        Restaurante: "Restaurantes",
        Agencia: "Agencias",
        Guia: "Guía Turismo",
    }
    const prestadorStats = useMemo(() => {
        if (summaries) {
            const active = summaries[activeTab]
            return {
                total: active.total,
                visible: active.visible,
                hidden: active.hidden,
                activeLabel: TAB_STATS_LABEL[activeTab],
            }
        }
        const pageTotal = prestadores.length + guias.length
        const pageVisible = [...prestadores, ...guias].filter((p: any) => {
            const v = p.is_visible ?? p.isvisible
            return v === true || v === 1 || v === "1"
        }).length
        return {
            total: pageTotal,
            visible: pageVisible,
            hidden: pageTotal - pageVisible,
            activeLabel: TAB_STATS_LABEL[activeTab],
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [summaries, prestadores, guias, activeTab])

    // Manejadores de Guardado (con reintentos ante 400 por ID duplicado: hasta 5)
    const handleSavePrestador = async (data: Partial<Prestador> & { imageFiles?: File[] }) => {
        try {
            if (!currentPrestador) {
                const { usedId, retried } = await retryOnDuplicateId(String((data as any).pkId || ""), (id) =>
                    savePrestadorService({ ...data, pkId: id }, currentPrestador)
                )
                if (retried) {
                    showAlert("success", "Prestador registrado", `El ID estaba duplicado. Se registró con ${usedId}.`)
                    bustQueryPrefix("providers:list:")
                    await loadData(activeTab, page, perPage, visibility, debouncedSearch, currentFilters)
                    loadSummaries()
                    setView("table")
                    setCurrentPrestador(null)
                    return
                }
            } else {
                await savePrestadorService(data, currentPrestador)
            }
            bustQueryPrefix("providers:list:")
            await loadData(activeTab, page, perPage, visibility, debouncedSearch, currentFilters)
            loadSummaries()
            setView("table")
            showAlert(
                "success",
                currentPrestador ? "Prestador actualizado" : "Prestador registrado",
                currentPrestador
                    ? `El prestador "${data.nombre || currentPrestador.nombre}" fue actualizado correctamente.`
                    : `El prestador "${data.nombre}" fue registrado exitosamente.`
            )
            setCurrentPrestador(null)
        } catch (error: any) {
            // Con errores por campo, el formulario ya marcó los campos y avisó:
            // se re-lanza para que lo consuma sin duplicar la alerta genérica.
            if ((error as any)?.fields) throw error
            console.error(error)
            showAlert("error", "Error al guardar", traducirMensajeServidor(error?.message) || "Ocurrió un error al guardar el prestador.")
        }
    }

    const handleSaveGuia = async (data: Partial<Guia>) => {
        try {
            if (!currentGuia) {
                const { usedId, retried } = await retryOnDuplicateId(String((data as any).pkId || ""), (id) =>
                    saveGuiaService({ ...data, pkId: id }, currentGuia)
                )
                if (retried) {
                    showAlert("success", "Guía registrado", `El ID estaba duplicado. Se registró con ${usedId}.`)
                    bustQueryPrefix("providers:list:")
                    await loadData(activeTab, page, perPage, visibility, debouncedSearch, currentFilters)
                    loadSummaries()
                    setView("table")
                    setCurrentGuia(null)
                    return
                }
            } else {
                await saveGuiaService(data, currentGuia)
            }
            bustQueryPrefix("providers:list:")
            await loadData(activeTab, page, perPage, visibility, debouncedSearch, currentFilters)
            loadSummaries()
            setView("table")
            showAlert(
                "success",
                currentGuia ? "Guía actualizado" : "Guía registrado",
                currentGuia
                    ? `El perfil de "${data.nombre || currentGuia.nombre}" fue actualizado correctamente.`
                    : `El guía "${data.nombre}" fue registrado exitosamente.`
            )
            setCurrentGuia(null)
        } catch (error: any) {
            if ((error as any)?.fields) throw error
            console.error(error)
            showAlert("error", "Error al guardar", traducirMensajeServidor(error?.message) || "Ocurrió un error al guardar el guía.")
        }
    }

    // Los consecutivos globales ya vienen de los resúmenes cargados al montar.
    const handleAddClick = useCallback(async () => {
        setCurrentPrestador(null)
        setCurrentGuia(null)
        setView("form")
    }, [])

    // Renderizado del Formulario
    if (view === "form") {
        return (
            <div className="container mx-auto p-6">
                <PrestadorForm
                    prestador={currentPrestador || currentGuia}
                    nextIds={nextIds}
                    existingIds={existingIds}
                    onBack={() => {
                        setView("table")
                        setCurrentPrestador(null)
                        setCurrentGuia(null)
                    }}
                    onSavePrestador={handleSavePrestador}
                    onSaveGuia={handleSaveGuia}
                />
            </div>
        )
    }

    // Renderizado de la Tabla (tabs por ruta: 1 petición por cambio).
    // Orden dentro del contenedor: categorías + Mostrar/Estado -> estadísticas
    // -> buscador -> elementos.
    return (
        <div className="container mx-auto p-6 space-y-6" ref={listRef}>
            <PrestadoresTable
                prestadores={prestadores}
                guias={guias}
                forceTab={activeTab}
                hideFilters
                metaTotal={meta.total}
                stats={prestadorStats}
                toolbar={
                    <TableToolbar
                        perPage={perPage}
                        onPerPage={handlePerPageChange}
                        visibility={visibility}
                        onVisibility={handleVisibilityChange}
                        showVisibility
                        disabled={isLoading}
                        compactSecondary
                        leading={
                            <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
                                {ADMIN_TABS.map((tab) => (
                                    <Button
                                        key={tab}
                                        type="button"
                                        variant={activeTab === tab ? "default" : "outline"}
                                        onClick={() => handleTabChange(tab)}
                                        className={activeTab === tab ? "shrink-0 bg-[#6b1d1d] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#551717] border-[#6b1d1d]" : "shrink-0 bg-white px-5 py-2.5 text-sm font-semibold"}
                                    >
                                        {tab === "Guia" ? "Guía Turismo" : tab === "Agencia" ? "Agencias" : tab === "Restaurante" ? "Restaurantes" : "Hoteles"}
                                    </Button>
                                ))}
                            </div>
                        }
                    />
                }
                filtersBar={
                    <>
                        <div className="border-b border-gray-200 bg-gray-50 p-4">
                            <div className="flex flex-col gap-4 sm:flex-row">
                                <div className="relative flex-1">
                                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                                    <Input
                                        placeholder={activeTab === "Guia" ? "Buscar por nombre, idiomas, atractivos o descripción..." : activeTab === "Restaurante" ? "Buscar por nombre o platos principales..." : activeTab === "Agencia" ? "Buscar por nombre o destinos..." : "Buscar por nombre..."}
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        className="bg-white pl-10"
                                    />
                                </div>
                                {activeTab === "Restaurante" && (
                                    <Select value={fCocina} onValueChange={(v) => handleFilter("cocina", v)}>
                                        <SelectTrigger className="w-full bg-white sm:w-[220px]"><SelectValue placeholder="Tipo de cocina (?id_tipo_cocina=)" /></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">Todas las cocinas</SelectItem>
                                            {tiposCocina.map((t) => <SelectItem key={String(t.id_tipo_cocina)} value={String(t.id_tipo_cocina)}>{t.nombre}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                )}
                                {activeTab === "Agencia" && (
                                    <Select value={fAgencia} onValueChange={(v) => handleFilter("agencia", v)}>
                                        <SelectTrigger className="w-full bg-white sm:w-[220px]"><SelectValue placeholder="Tipo de agencia (?id_tipo_agencia=)" /></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">Todos los tipos</SelectItem>
                                            {tiposAgencia.map((t) => <SelectItem key={t.id} value={t.id}>{t.nombre}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                )}
                                {activeTab === "Guia" && (
                                    <>
                                        <Select value={fEsp} onValueChange={(v) => handleFilter("esp", v)}>
                                            <SelectTrigger className="w-full bg-white sm:w-[200px]"><SelectValue placeholder="Especialidad (?id_especialidad=)" /></SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="all">Todas</SelectItem>
                                                {especialidades.map((t) => <SelectItem key={t.id} value={t.id}>{t.nombre}</SelectItem>)}
                                            </SelectContent>
                                        </Select>
                                        <Select value={fDisp} onValueChange={(v) => handleFilter("disp", v)}>
                                            <SelectTrigger className="w-full bg-white sm:w-[200px]"><SelectValue placeholder="Disponibilidad (?id_disponibilidad=)" /></SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="all">Toda</SelectItem>
                                                {disponibilidades.map((t) => <SelectItem key={t.id} value={t.id}>{t.nombre}</SelectItem>)}
                                            </SelectContent>
                                        </Select>
                                        <Select value={fPub} onValueChange={(v) => handleFilter("pub", v)}>
                                            <SelectTrigger className="w-full bg-white sm:w-[200px]"><SelectValue placeholder="Tipo de público (?id_tipo_publico=)" /></SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="all">Todo</SelectItem>
                                                {tiposPublico.map((t) => <SelectItem key={t.id} value={t.id}>{t.nombre}</SelectItem>)}
                                            </SelectContent>
                                        </Select>
                                    </>
                                )}
                            </div>
                        </div>
                    </>
                }
                onToggleActive={handleToggleActivePrestador}
                onToggleGuia={handleToggleActiveGuia}
                isLoading={isLoading}
                fetchingPrestadorId={fetchingPrestadorId}
                fetchingGuiaId={fetchingGuiaId}
                onAdd={() => {
                    void handleAddClick()
                }}
                onEditPrestador={handleEditPrestador}
                onDeletePrestador={handleDeletePrestador}
                onEditGuia={handleEditGuia}
                onDeleteGuia={handleDeleteGuia}
            />
            <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
                <Paginator meta={meta} onPage={handlePageChange} disabled={isLoading} />
            </div>
        </div>
    )
}

// =========================================================================
// 2. COMPONENTE DE INTERFAZ DE USUARIO
// =========================================================================

interface PrestadoresTableProps {
    prestadores: Prestador[]
    guias: Guia[]
    isLoading: boolean
    fetchingPrestadorId?: string | null
    fetchingGuiaId?: string | null
    onEditPrestador: (prestador: Prestador) => void
    onDeletePrestador: (id: string) => void
    onToggleActive: (id: string, is_visible: boolean) => void
    onToggleGuia: (id: string, is_visible: boolean) => void
    onEditGuia: (guia: Guia) => void
    onDeleteGuia: (id: string) => void
    onAdd: () => void
    // Contrato B con tabs: el padre filtra en el servidor; la tabla no filtra en cliente.
    forceTab?: AdminPrestadorTab
    hideFilters?: boolean
    metaTotal?: number
    // Orden dentro del contenedor: toolbar (Mostrar + Estado) -> estadísticas
    // -> filtersBar (categorías + buscador) -> elementos.
    toolbar?: React.ReactNode
    filtersBar?: React.ReactNode
    stats?: {
        total: number
        visible: number
        hidden: number
        activeLabel: string
    } | null
}

const categories = [
    { value: "all", label: "Todas las categorías" },
    { value: "Hotel", label: "Hoteles" },
    { value: "Restaurante", label: "Restaurantes" },
    { value: "Agencia", label: "Agencias de Viaje" },
    { value: "Guia", label: "Guía Turismo" },
]

const categoryColors: Record<string, string> = {
    Hotel: "bg-blue-100 text-blue-800 border-blue-200",
    Restaurante: "bg-orange-100 text-orange-800 border-orange-200",
    Agencia: "bg-purple-100 text-purple-800 border-purple-200",
    Guia: "bg-yellow-100 text-yellow-800 border-yellow-200",
}

export function PrestadoresTable({
    prestadores,
    guias,
    isLoading,
    fetchingPrestadorId,
    fetchingGuiaId,
    onEditPrestador,
    onDeletePrestador,
    onToggleActive,
    onToggleGuia,
    onEditGuia,
    onDeleteGuia,
    onAdd,
    forceTab,
    hideFilters,
    metaTotal,
    toolbar,
    filtersBar,
    stats,
}: PrestadoresTableProps) {
    const [searchQuery, setSearchQuery] = useState("")
    const [categoryFilter, setCategoryFilter] = useState("all")
    const { confirm } = useConfirmation()

    // Contrato B con tabs: categoryFilter y search los gobierna el padre (server-side).
    const effectiveCategory = forceTab ?? categoryFilter
    const showGuias = effectiveCategory === "Guia"

    // Estadísticas de la CATEGORÍA ACTIVA (tab actual). Si los resúmenes aún no
    // cargan, respaldo con los datos de la página actual (tab activo).
    const readyStats = stats ?? null
    const pageTotal = prestadores.length + guias.length
    const pageVisible = [...prestadores, ...guias].filter((p: any) => {
        const v = p.is_visible ?? p.isvisible
        return v === true || v === 1 || v === "1"
    }).length
    const totalCategoria = readyStats ? readyStats.total : pageTotal
    const totalVisibles = readyStats ? readyStats.visible : pageVisible
    const totalInvisibles = readyStats ? readyStats.hidden : pageTotal - pageVisible
    const activeLabel = readyStats ? readyStats.activeLabel : "Categoría actual"

    // Sin filtro en cliente cuando hay tabs server-side: el back ya filtró antes del paginate().
    const filteredPrestadores = useMemo(() => {
        if (forceTab) return prestadores
        if (categoryFilter === "Guia") return []

        return prestadores.filter((prestador) => {
            const matchesSearch =
                prestador.nombre.toLowerCase().includes(searchQuery.toLowerCase()) ||
                prestador.direccion?.toLowerCase().includes(searchQuery.toLowerCase())
            const matchesCategory =
                categoryFilter === "all" || prestador.categoria === categoryFilter
            return matchesSearch && matchesCategory
        })
    }, [prestadores, searchQuery, categoryFilter, forceTab])

    const totalElementosFooter = metaTotal && metaTotal > 0 ? metaTotal : (showGuias ? guias.length : prestadores.length)

    const filteredGuias = useMemo(() => {
        if (forceTab) return guias
        if (categoryFilter !== "Guia") return []

        return guias.filter((guia) => {
            const fullName = `${guia.nombre} ${guia.apellido}`.toLowerCase()
            return fullName.includes(searchQuery.toLowerCase()) ||
                guia.documento.includes(searchQuery)
        })
    }, [guias, searchQuery, categoryFilter, forceTab])

    const handleDeleteClick = async (id: string, type: "prestador" | "guia") => {
        let name = "este registro"
        if (type === "prestador") {
            const p = prestadores.find((item) => item.id === id)
            if (p) name = p.nombre
        } else {
            const g = guias.find((item) => item.id === id)
            if (g) name = `${g.nombre} ${g.apellido}`
        }

        const isConfirmed = await confirm({
            title: `Eliminar ${type === "guia" ? "guía turismo" : "prestador de servicios"}`,
            message: `¿Estás seguro de que deseas eliminar a "${name}"? Esta acción no se puede deshacer.`,
            confirmText: "Eliminar",
            cancelText: "Cancelar",
            variant: "danger",
        })

        if (isConfirmed) {
            if (type === "prestador") {
                onDeletePrestador(id)
            } else {
                onDeleteGuia(id)
            }
        }
    }

    return (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            {/* Table Header */}
            <div className="bg-gradient-to-r from-[#6b1d1d] to-[#8b2d2d] px-6 py-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div>
                        <h2 className="text-xl font-bold text-white">
                            Gestión de Prestadores de Servicios
                        </h2>
                        <p className="text-white/70 text-sm">
                            Administra hoteles, restaurantes, agencias y guía turismo
                        </p>
                    </div>
                    <Button
                        onClick={onAdd}
                        className="bg-[#d4a84b] hover:bg-[#c49a3d] text-white font-semibold shadow-lg"
                    >
                        <Plus className="mr-2 h-4 w-4" />
                        Agregar Prestador
                    </Button>
                </div>
            </div>
            {toolbar}
            {/*  SECCIÓN DE MÉTRICAS: solo la categoría activa (tab actual) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 mb-5 mr-5 ml-5 mt-5">
                <div className="bg-white rounded-xl p-4 border border-gray-200 shadow-sm transition-all hover:shadow-md">
                    <p className="text-sm font-medium text-gray-500 mb-1">Total {activeLabel}</p>
                    <p className="text-2xl font-bold text-gray-900">
                        {isLoading ? "..." : totalCategoria}
                    </p>
                </div>
                <div className="bg-white rounded-xl p-4 border border-gray-200 shadow-sm transition-all hover:shadow-md">
                    <p className="text-sm font-medium text-gray-500 mb-1">Visibles</p>
                    <p className="text-2xl font-bold text-emerald-600">
                        {isLoading ? "..." : totalVisibles}
                    </p>
                </div>
                <div className="bg-white rounded-xl p-4 border border-gray-200 shadow-sm transition-all hover:shadow-md">
                    <p className="text-sm font-medium text-gray-500 mb-1">Invisibles</p>
                    <p className="text-2xl font-bold text-gray-400">
                        {isLoading ? "..." : totalInvisibles}
                    </p>
                </div>
            </div>
            {filtersBar}

            {/* Filters: ocultos cuando el padre gobierna tabs+search server-side */}
            {!hideFilters && (
            <div className="p-4 border-b border-gray-200 bg-gray-50">
                <div className="flex flex-col sm:flex-row gap-4">
                    <div className="relative flex-1">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                        <Input
                            placeholder={showGuias ? "Buscar por nombre o documento..." : "Buscar por nombre o ubicación..."}
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="pl-10 bg-white"
                        />
                    </div>
                    <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                        <SelectTrigger className="w-full sm:w-[220px] bg-white">
                            <SelectValue placeholder="Filtrar por categoría" />
                        </SelectTrigger>
                        <SelectContent>
                            {categories.map((cat) => (
                                <SelectItem key={cat.value} value={cat.value}>
                                    {cat.label}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
            </div>
            )}

            {/* Content */}
            {showGuias ? (
                <div className="overflow-x-auto">
                    <Table className="table-fixed w-full min-w-[560px]">
                        <TableHeader>
                            <TableRow className="bg-gray-50 hover:bg-gray-50">
                                <TableHead className="w-[70px]">Imagen</TableHead>

                                <TableHead className="w-[260px]">
                                    Nombre
                                </TableHead>

                                <TableHead className="hidden md:table-cell w-[120px]">
                                    Categoría
                                </TableHead>

                                <TableHead className="hidden lg:table-cell w-[170px]">
                                    Ubicación
                                </TableHead>

                                <TableHead className="hidden lg:table-cell w-[140px]">
                                    Contacto
                                </TableHead>

                                <TableHead className="text-center w-[110px]">
                                    Estado
                                </TableHead>

                                <TableHead className="text-right w-[120px] pr-8">
                                    Acciones
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {isLoading ? (
                                Array.from({ length: 7 }).map((_, index) => (
                                    <TableRow key={index}>
                                        <TableCell>
                                            <Skeleton className="h-12 w-12 rounded-lg" />
                                        </TableCell>

                                        <TableCell>
                                            <Skeleton className="h-5 w-full max-w-[220px]" />
                                        </TableCell>

                                        <TableCell className="hidden md:table-cell">
                                            <Skeleton className="h-6 w-24 rounded-full" />
                                        </TableCell>

                                        <TableCell className="hidden lg:table-cell">
                                            <Skeleton className="h-4 w-full max-w-[160px]" />
                                        </TableCell>

                                        <TableCell className="hidden lg:table-cell">
                                            <Skeleton className="h-4 w-full max-w-[120px]" />
                                        </TableCell>

                                        <TableCell>
                                            <div className="flex flex-col items-center gap-2">
                                                <Skeleton className="h-6 w-11 rounded-full" />
                                            </div>
                                        </TableCell>

                                        <TableCell>
                                            <div className="flex justify-end gap-2 pr-4">
                                                <Skeleton className="h-8 w-8 rounded-md" />
                                                <Skeleton className="h-8 w-8 rounded-md" />
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                ))
                            ) : filteredGuias.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={7} className="h-32 text-center">
                                        <div className="flex flex-col items-center justify-center text-gray-500">
                                            <ImageIcon className="h-10 w-10 mb-2 text-gray-300" />
                                            <p className="font-medium">No se encontró guía turismo</p>
                                            <p className="text-sm">Intenta con otros términos de búsqueda</p>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ) : (
                                filteredGuias.map((guia) => {
                                    const guiaVisible = (guia as any).isvisible ?? guia.is_visible ?? true
                                    return (
                                        <TableRow key={guia.id} className="group hover:bg-gray-50 transition-colors">
                                            <TableCell>
                                                <div className="h-12 w-12 rounded-lg overflow-hidden bg-gray-100 border border-gray-200">
                                                    {guia.imageUrl ? (
                                                        <img
                                                            src={getDriveImage(guia.imageUrl)}
                                                            alt={`${guia.nombre} ${guia.apellido}`}
                                                            className="h-full w-full object-cover"
                                                            loading="lazy"
                                                            referrerPolicy="no-referrer"
                                                        />
                                                    ) : (
                                                        <div className="h-full w-full flex items-center justify-center">
                                                            <ImageIcon className="h-5 w-5 text-gray-400" />
                                                        </div>
                                                    )}
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex flex-col">
                                                    <span className="font-medium text-gray-900 max-w-[180px] md:max-w-[250px] truncate" title={`${guia.nombre} ${guia.apellido}`}>
                                                        {guia.nombre} {guia.apellido}
                                                    </span>
                                                    {guia.documento && (
                                                        <span className="text-xs text-gray-500 font-mono">CC: {guia.documento}</span>
                                                    )}
                                                </div>
                                            </TableCell>
                                            <TableCell className="hidden md:table-cell">
                                                <Badge variant="outline" className={categoryColors["Guia"] || ""}>
                                                    Guía
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="hidden lg:table-cell">
                                                <div className="flex items-center gap-1 text-gray-600">
                                                    <MapPin className="h-3.5 w-3.5 text-[#d4a84b]" />
                                                    <span className="text-sm truncate max-w-[180px]">
                                                        {guia.direccion || "Sogamoso"}
                                                    </span>
                                                </div>
                                            </TableCell>
                                            <TableCell className="hidden lg:table-cell">
                                                <div className="flex items-center gap-1 text-gray-600">
                                                    <Phone className="h-3.5 w-3.5 text-[#d4a84b]" />
                                                    <span className="text-sm">{guia.telefono || "N/A"}</span>
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex flex-col items-center justify-center gap-1">
                                                    <Switch
                                                        checked={guiaVisible}
                                                        onCheckedChange={(checked) => onToggleGuia(guia.id, checked)}
                                                        aria-label={`${guiaVisible ? "Ocultar" : "Mostrar"} ${guia.nombre}`}
                                                    />
                                                    <span className={`text-[10px] font-medium uppercase tracking-wider ${guiaVisible ? "text-emerald-600" : "text-gray-400"}`}>
                                                        {guiaVisible ? "Visible" : "Oculto"}
                                                    </span>
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex items-center justify-end gap-2 pr-4">
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        onClick={() => onEditGuia(guia)}
                                                        disabled={fetchingGuiaId === guia.id}
                                                        className="text-gray-600 hover:text-[#6b1d1d] hover:bg-[#6b1d1d]/10 disabled:opacity-60"
                                                        aria-label={`Editar ${guia.nombre}`}
                                                    >
                                                        {fetchingGuiaId === guia.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Pencil className="h-4 w-4" />}
                                                    </Button>
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        onClick={() => handleDeleteClick(guia.id, "guia")}
                                                        className="text-gray-600 hover:text-red-600 hover:bg-red-50"
                                                        aria-label={`Eliminar ${guia.nombre}`}
                                                    >
                                                        <Trash2 className="h-4 w-4" />
                                                    </Button>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    )
                                })
                            )}
                        </TableBody>
                    </Table>
                </div>
            ) : (
                <div className="overflow-x-auto">
                    <Table className="table-fixed w-full min-w-[560px]">
                        <TableHeader>
                            <TableRow className="bg-gray-50 hover:bg-gray-50">
                                <TableHead className="w-[70px]">Imagen</TableHead>

                                <TableHead className="w-[260px]">
                                    Nombre
                                </TableHead>

                                <TableHead className="hidden md:table-cell w-[120px]">
                                    Categoría
                                </TableHead>

                                <TableHead className="hidden lg:table-cell w-[170px]">
                                    Ubicación
                                </TableHead>

                                <TableHead className="hidden lg:table-cell w-[140px]">
                                    Contacto
                                </TableHead>

                                <TableHead className="text-center w-[110px]">
                                    Estado
                                </TableHead>

                                <TableHead className="text-right w-[120px] pr-8">
                                    Acciones
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {isLoading ? (
                                Array.from({ length: 7 }).map((_, index) => (
                                    <TableRow key={index}>
                                        <TableCell>
                                            <Skeleton className="h-12 w-12 rounded-lg" />
                                        </TableCell>

                                        <TableCell>
                                            <Skeleton className="h-5 w-full max-w-[220px]" />
                                        </TableCell>

                                        <TableCell className="hidden md:table-cell">
                                            <Skeleton className="h-6 w-24 rounded-full" />
                                        </TableCell>

                                        <TableCell className="hidden lg:table-cell">
                                            <Skeleton className="h-4 w-full max-w-[160px]" />
                                        </TableCell>

                                        <TableCell className="hidden lg:table-cell">
                                            <Skeleton className="h-4 w-full max-w-[120px]" />
                                        </TableCell>

                                        <TableCell>
                                            <div className="flex flex-col items-center gap-2">
                                                <Skeleton className="h-6 w-11 rounded-full" />
                                            </div>
                                        </TableCell>

                                        <TableCell>
                                            <div className="flex justify-end gap-2 pr-4">
                                                <Skeleton className="h-8 w-8 rounded-md" />
                                                <Skeleton className="h-8 w-8 rounded-md" />
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                ))
                            ) : filteredPrestadores.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={7} className="h-32 text-center">
                                        <div className="flex flex-col items-center justify-center text-gray-500">
                                            <ImageIcon className="h-10 w-10 mb-2 text-gray-300" />
                                            <p className="font-medium">No se encontraron prestadores</p>
                                            <p className="text-sm">Intenta con otros términos de búsqueda</p>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ) : (
                                filteredPrestadores.map((prestador) => (
                                    <TableRow key={prestador.id} className="group hover:bg-gray-50 transition-colors">
                                        <TableCell>
                                            <div className="h-12 w-12 rounded-lg overflow-hidden bg-gray-100 border border-gray-200">
                                                {prestador.imageUrl ? (
                                                    /* ADAPTACIÓN: Renderizado seguro para enlaces de Google Drive en las miniaturas de la tabla */
                                                    <img
                                                        src={getDriveImage(prestador.imageUrl)}
                                                        alt={prestador.nombre}
                                                        className="h-full w-full object-cover"
                                                        loading="lazy"
                                                        referrerPolicy="no-referrer"
                                                    />
                                                ) : (
                                                    <div className="h-full w-full flex items-center justify-center">
                                                        <ImageIcon className="h-5 w-5 text-gray-400" />
                                                    </div>
                                                )}
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            <div className="flex flex-col">
                                                <span className="font-medium text-gray-900 max-w-[180px] md:max-w-[250px] truncate" title={prestador.nombre}>
                                                    {prestador.nombre}
                                                </span>
                                            </div>
                                        </TableCell>
                                        <TableCell className="hidden md:table-cell">
                                            <Badge variant="outline" className={categoryColors[prestador.categoria] || ""}>
                                                {prestador.categoria}
                                            </Badge>
                                        </TableCell>
                                        <TableCell className="hidden lg:table-cell">
                                            <div className="flex items-center gap-1 text-gray-600">
                                                <MapPin className="h-3.5 w-3.5 text-[#d4a84b]" />
                                                <span className="text-sm truncate max-w-[180px]">
                                                    {prestador.direccion || "Sogamoso"}
                                                </span>
                                            </div>
                                        </TableCell>
                                        <TableCell className="hidden lg:table-cell">
                                            <div className="flex items-center gap-1 text-gray-600">
                                                <Phone className="h-3.5 w-3.5 text-[#d4a84b]" />
                                                <span className="text-sm">{prestador.telefono}</span>
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            <div className="flex flex-col items-center justify-center gap-1">
                                                <Switch
                                                    checked={prestador.is_visible}
                                                    onCheckedChange={(checked) => onToggleActive(prestador.id, checked)}
                                                    aria-label={`${prestador.is_visible ? "Desactivar" : "Activar"} ${prestador.nombre}`}
                                                />
                                                <span className={`text-[10px] font-medium uppercase tracking-wider ${prestador.is_visible ? "text-emerald-600" : "text-gray-400"}`}>
                                                    {prestador.is_visible ? "Activo" : "Inactivo"}
                                                </span>
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            <div className="flex items-center justify-end gap-2 pr-4">
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() => onEditPrestador(prestador)}
                                                    disabled={fetchingPrestadorId === prestador.id}
                                                    className="text-gray-600 hover:text-[#6b1d1d] hover:bg-[#6b1d1d]/10 disabled:opacity-60"
                                                    aria-label={`Editar ${prestador.nombre}`}
                                                >
                                                    {fetchingPrestadorId === prestador.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Pencil className="h-4 w-4" />}
                                                </Button>
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() => handleDeleteClick(prestador.id, "prestador")}
                                                    className="text-gray-600 hover:text-red-600 hover:bg-red-50"
                                                    aria-label={`Eliminar ${prestador.nombre}`}
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                </Button>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </div>
            )}

            {/* Results count: total desde meta del server (post-filtro) con tabs */}
            {!isLoading && (
                <div className="px-6 py-3 border-t border-gray-200 bg-gray-50">
                    <p className="text-sm text-gray-600">
                        Mostrando{" "}
                        <span className="font-medium">
                            {showGuias ? filteredGuias.length : filteredPrestadores.length}
                        </span>{" "}
                        de <span className="font-medium">{totalElementosFooter}</span>{" "}
                        {showGuias ? "guías" : "prestadores"}
                        {forceTab ? " (filtro del servidor)" : ""}
                    </p>
                </div>
            )}
        </div>
    )
}