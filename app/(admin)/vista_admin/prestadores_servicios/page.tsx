"use client"

export const dynamic = "force-dynamic"

import { useState, useMemo, useEffect, useRef, useCallback } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Search, Plus, Pencil, Trash2, MapPin, ImageIcon, Star, Phone, Loader2 } from "lucide-react"
import { Guia } from "../prestadores_servicios/types"
import { PrestadorForm } from "./prestadores-form"
import { fetchPrestadoresPageAdmin, mapHotelItem, mapRestaurantItem, mapAgencyItem, mapGuiaItem, getPrestadorDetail, getGuiaDetail, savePrestadorService, saveGuiaService, deletePrestadorService, deleteGuiaService, togglePrestadorVisibilityService, toggleGuiaVisibilityService } from "./controlador-general"
import { Switch } from "@/components/ui/switch"
import type { Prestador } from "../prestadores_servicios/types"
import { useAlert } from "@/components/global-alert"
import { useConfirmation } from "@/components/confirmacion-alert"
import { Paginator, TableToolbar, type VisibilityFilter } from "@/components/pagination"
import { DEFAULT_PER_PAGE, EMPTY_META, clampPage, clampPerPage, type PageMeta } from "@/lib/pagination"
import { useDebouncedValue } from "@/lib/list-query"
import { getTiposAgenciaCatalog, getEspecialidadesCatalog, getDisponibilidadesCatalog, getTiposPublicoCatalog, type CatalogItem } from "@/lib/catalogs"
import { fetchTiposCocina } from "./controlador-general"
import type { TipoCocina } from "../prestadores_servicios/types"


const getDriveImage = (url: string) => {
    if (!url) return "";
    const match = url.match(/[-\w]{25,}/);
    if (!match) return url;
    return `https://drive.google.com/thumbnail?id=${match[0]}&sz=w2000`;
};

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

    // Contrato B: 1 sola petición a la ruta del tab activo (?search=&filtros=&page=&per_page=[&is_visible=]).
    const loadData = useCallback(async (
        tab: AdminPrestadorTab,
        p: number,
        pp: number,
        vis: VisibilityFilter,
        search?: string,
        f?: { cocina?: string; agencia?: string; esp?: string; disp?: string; pub?: string },
    ) => {
        setIsLoading(true)
        try {
            const isVisible = vis === "all" ? undefined : vis === "visible"
            const route = TAB_TO_ROUTE[tab]
            const paged = await fetchPrestadoresPageAdmin(route, {
                page: p,
                perPage: pp,
                isVisible,
                search,
                id_tipo_cocina: f?.cocina === "all" ? undefined : f?.cocina,
                id_tipo_agencia: f?.agencia === "all" ? undefined : f?.agencia,
                id_especialidad: f?.esp === "all" ? undefined : f?.esp,
                id_disponibilidad: f?.disp === "all" ? undefined : f?.disp,
                id_tipo_publico: f?.pub === "all" ? undefined : f?.pub,
            })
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
            console.error("Error al cargar datos:", error)
            showAlert("error", "Error de conexión", "No se pudieron cargar los prestadores y guías.")
        } finally {
            setIsLoading(false)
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

    useEffect(() => {
        loadData(activeTab, page, perPage, visibility, debouncedSearch, currentFilters)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeTab, page, perPage, visibility, debouncedSearch, fCocina, fAgencia, fEsp, fDisp, fPub, loadData])

    // Al cambiar search (debounced), tab, filtros, visibilidad o perPage → page=1 + URL + scroll.
    // Se omite el primer render para no pisar ?page=/?tab= de un link compartido.
    const firstReset = useRef(true)
    useEffect(() => {
        if (firstReset.current) { firstReset.current = false; return }
        setPage(1)
        syncUrl(activeTab, 1, perPage, visibility, debouncedSearch, currentFilters)
        listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [debouncedSearch, activeTab, fCocina, fAgencia, fEsp, fDisp, fPub, visibility, perPage])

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
        setActiveTab(tab)
        setPage(1)
        syncUrl(tab, 1, perPage, visibility, debouncedSearch, currentFilters)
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

    const handleToggleActivePrestador = async (id: string, is_visible: boolean) => {
        const target = prestadores.find(p => p.id === id)
        if (!target) return

        setPrestadores(prev => prev.map(p => p.id === id ? { ...p, is_visible } : p))
        try {
            await togglePrestadorVisibilityService((target as any).rawId, target.categoria, is_visible)
            showAlert("success", "Visibilidad actualizada", is_visible ? `"${target.nombre}" ahora es visible.` : `"${target.nombre}" ahora está oculto.`)
            await loadData(activeTab, page, perPage, visibility, debouncedSearch, currentFilters)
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
            await loadData(activeTab, page, perPage, visibility, debouncedSearch, currentFilters)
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
        const rawIdsOf = (cat: string) =>
            prestadores.filter((p) => p.categoria === cat).map((p) => String((p as any).rawId || p.id))
        const nextNum = (re: RegExp, ids: (string | number | undefined)[]) =>
            String(numOf(re)(ids)).padStart(3, "0")
        const hotelIds = rawIdsOf("Hotel")
        const restoIds = rawIdsOf("Restaurante")
        const ageIds = rawIdsOf("Agencia")
        const guiaIds = guias.map((g) => String((g as any).rawId || g.id))
        return {
            nextIds: {
                Hotel: nextNum(/^HOT-(\d+)$/i, hotelIds),
                Restaurante: nextNum(/^RES-(\d+)$/i, restoIds),
                Agencia: nextNum(/^AGE-(\d+)$/i, ageIds),
                Guia: nextNum(/^GUI-(\d+)$/i, guiaIds),
            },
            existingIds: { Hotel: hotelIds, Restaurante: restoIds, Agencia: ageIds, Guia: guiaIds },
        }
    }, [prestadores, guias])

    const isDup400 = (error: any) => {
        const msg = String(error?.message || "")
        return /400/.test(msg) && /id_|duplic|unique|ya existe/i.test(msg)
    }

    const bumpPk = (pk: string) => {
        const m = pk.match(/^(HOT|RES|AGE|GUI)-(\d+)$/i)
        if (!m) return pk
        return `${m[1].toUpperCase()}-${String(parseInt(m[2], 10) + 1).padStart(3, "0")}`
    }

    // Manejadores de Guardado
    const handleSavePrestador = async (data: Partial<Prestador> & { imageFiles?: File[] }) => {
        try {
            try {
                await savePrestadorService(data, currentPrestador)
            } catch (error: any) {
                // Respaldo 400 por ID duplicado: reintenta con el siguiente consecutivo
                if (!currentPrestador && isDup400(error) && (data as any).pkId) {
                    const retryPk = bumpPk(String((data as any).pkId))
                    await savePrestadorService({ ...data, pkId: retryPk }, currentPrestador)
                    showAlert("success", "Prestador registrado", `El ID estaba duplicado. Se registró con ${retryPk}.`)
                    await loadData(activeTab, page, perPage, visibility, debouncedSearch, currentFilters)
                    setView("table")
                    setCurrentPrestador(null)
                    return
                }
                throw error
            }
            await loadData(activeTab, page, perPage, visibility, debouncedSearch, currentFilters)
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
            console.error(error)
            showAlert("error", "Error al guardar", error.message || "Ocurrió un error al guardar el prestador.")
        }
    }

    const handleSaveGuia = async (data: Partial<Guia>) => {
        try {
            try {
                await saveGuiaService(data, currentGuia)
            } catch (error: any) {
                if (!currentGuia && isDup400(error) && (data as any).pkId) {
                    const retryPk = bumpPk(String((data as any).pkId))
                    await saveGuiaService({ ...data, pkId: retryPk }, currentGuia)
                    showAlert("success", "Guía registrado", `El ID estaba duplicado. Se registró con ${retryPk}.`)
                    await loadData(activeTab, page, perPage, visibility, debouncedSearch, currentFilters)
                    setView("table")
                    setCurrentGuia(null)
                    return
                }
                throw error
            }
            await loadData(activeTab, page, perPage, visibility, debouncedSearch, currentFilters)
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
            console.error(error)
            showAlert("error", "Error al guardar", error.message || "Ocurrió un error al guardar el guía.")
        }
    }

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

    // Renderizado de la Tabla (tabs por ruta: 1 petición por cambio)
    return (
        <div className="container mx-auto p-6 space-y-6" ref={listRef}>
            <div className="flex flex-wrap items-center gap-2">
                {ADMIN_TABS.map((tab) => (
                    <Button
                        key={tab}
                        type="button"
                        variant={activeTab === tab ? "default" : "outline"}
                        size="sm"
                        onClick={() => handleTabChange(tab)}
                        className={activeTab === tab ? "bg-[#6b1d1d] hover:bg-[#551717] text-white border-[#6b1d1d]" : ""}
                    >
                        {tab === "Guia" ? "Guías" : tab === "Agencia" ? "Agencias" : tab === "Restaurante" ? "Restaurantes" : "Hoteles"}
                    </Button>
                ))}
            </div>
            <div className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-4 sm:flex-row sm:items-end">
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
            <TableToolbar
                perPage={perPage}
                onPerPage={handlePerPageChange}
                visibility={visibility}
                onVisibility={handleVisibilityChange}
                showVisibility
                disabled={isLoading}
            />
            <PrestadoresTable
                prestadores={prestadores}
                guias={guias}
                forceTab={activeTab}
                hideFilters
                metaTotal={meta.total}
                onToggleActive={handleToggleActivePrestador}
                onToggleGuia={handleToggleActiveGuia}
                isLoading={isLoading}
                fetchingPrestadorId={fetchingPrestadorId}
                fetchingGuiaId={fetchingGuiaId}
                onAdd={() => {
                    setCurrentPrestador(null)
                    setCurrentGuia(null)
                    setView("form")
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
}

const categories = [
    { value: "all", label: "Todas las categorías" },
    { value: "Hotel", label: "Hoteles" },
    { value: "Restaurante", label: "Restaurantes" },
    { value: "Agencia", label: "Agencias de Viaje" },
    { value: "Guia", label: "Guías Turísticos" },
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
}: PrestadoresTableProps) {
    const [searchQuery, setSearchQuery] = useState("")
    const [categoryFilter, setCategoryFilter] = useState("all")
    const { confirm } = useConfirmation()

    // Contrato B con tabs: categoryFilter y search los gobierna el padre (server-side).
    const effectiveCategory = forceTab ?? categoryFilter
    const showGuias = effectiveCategory === "Guia"

    const countHoteles = prestadores.filter((p) => p.categoria === "Hotel").length
    const countRestaurantes = prestadores.filter((p) => p.categoria === "Restaurante").length
    const countAgencias = prestadores.filter((p) => p.categoria === "Agencia").length
    const countGuias = guias.length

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
            title: `Eliminar ${type === "guia" ? "guía turístico" : "prestador de servicios"}`,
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

    const getTotalCount = () => {
        if (forceTab) return metaTotal ?? (showGuias ? guias.length : prestadores.length)
        if (categoryFilter === "Guia") return guias.length
        if (categoryFilter === "all") return prestadores.length
        return prestadores.filter(p => p.categoria === categoryFilter).length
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
                            Administra hoteles, restaurantes, agencias y guías turísticos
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
            {/*  SECCIÓN DE MÉTRICAS / TARJETAS DE DISEÑO */}
            <br />
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-5 mr-5 ml-5">
                <div className="bg-white rounded-xl p-4 border border-gray-200 shadow-sm transition-all hover:shadow-md">
                    <p className="text-sm font-medium text-gray-500 mb-1">Total Hoteles</p>
                    <p className="text-2xl font-bold text-gray-900">
                        {isLoading ? "..." : countHoteles}
                    </p>
                </div>
                <div className="bg-white rounded-xl p-4 border border-gray-200 shadow-sm transition-all hover:shadow-md">
                    <p className="text-sm font-medium text-gray-500 mb-1">Total Restaurantes</p>
                    <p className="text-2xl font-bold text-emerald-600">
                        {isLoading ? "..." : countRestaurantes}
                    </p>
                </div>
                <div className="bg-white rounded-xl p-4 border border-gray-200 shadow-sm transition-all hover:shadow-md">
                    <p className="text-sm font-medium text-gray-500 mb-1">Total Agencias</p>
                    <p className="text-2xl font-bold text-purple-600">
                        {isLoading ? "..." : countAgencias}
                    </p>
                </div>
                <div className="bg-white rounded-xl p-4 border border-gray-200 shadow-sm transition-all hover:shadow-md">
                    <p className="text-sm font-medium text-gray-500 mb-1">Total Guias</p>
                    <p className="text-2xl font-bold text-[#d4a84b]">
                        {isLoading ? "..." : countGuias}
                    </p>
                </div>
            </div>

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
                    <Table className="table-fixed w-full">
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
                                            <p className="font-medium">No se encontraron guías turísticos</p>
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
                    <Table className="table-fixed w-full">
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
                        de <span className="font-medium">{getTotalCount()}</span>{" "}
                        {showGuias ? "guías" : "prestadores"}
                        {forceTab ? " (filtro del servidor)" : ""}
                    </p>
                </div>
            )}
        </div>
    )
}