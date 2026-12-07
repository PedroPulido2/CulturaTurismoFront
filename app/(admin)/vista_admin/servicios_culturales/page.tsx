"use client"

export const dynamic = "force-dynamic"

import { useEffect, useState, useRef, useCallback } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Loader2 } from "lucide-react"
import { useAlert } from "@/components/global-alert"
import { useConfirmation } from "@/components/confirmacion-alert"

import {
  getCulturalServices,
  getCulturalServicesPage,
  getCulturalServiceById,
  createCulturalService,
  updateCulturalService,
  deleteCulturalService,
  toggleCulturalServiceVisibility,
  getArtisticAreas,
  createArtisticArea,
  deleteArtisticArea,
  getProfileTypesSc,
  createProfileTypeSc,
  deleteProfileTypeSc,
  fetchAllCulturalServiceIds,
  type CulturalService,
  type ArtisticArea,
  type ProfileTypeSc,
} from "@/lib/cultural-services"
import { Paginator, TableToolbar, type VisibilityFilter } from "@/components/pagination"
import { DEFAULT_PER_PAGE, EMPTY_META, clampPage, clampPerPage, type PageMeta } from "@/lib/pagination"
import { useDebouncedValue } from "@/lib/list-query"
import { bustQuery, bustQueryPrefix, cachedQuery } from "@/lib/query-cache"
import { getPublicoDirigidoCatalog, type CatalogItem } from "@/lib/catalogs"
import { traducirMensajeServidor } from "@/lib/form-errors"
import { setAdminTrail } from "@/lib/admin-trail"

import { CulturalServicesTable } from "../servicios_culturales/cultural-services-table"
import { CulturalServiceForm } from "../servicios_culturales/cultural-service-form"
import { ManageCategoryDialog } from "../servicios_culturales/manage-category-dialog"

export default function CulturalServicesPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [view, setView] = useState<"table" | "form">("table")

  const [services, setServices] = useState<CulturalService[]>([])
  const [meta, setMeta] = useState<PageMeta>(EMPTY_META)
  const [page, setPage] = useState(() => clampPage(searchParams.get("page")))
  const [perPage, setPerPage] = useState(() => clampPerPage(searchParams.get("per_page") ?? DEFAULT_PER_PAGE))
  const [visibility, setVisibility] = useState<VisibilityFilter>(() => {
    const v = searchParams.get("is_visible")
    return v === "true" ? "visible" : v === "false" ? "hidden" : "all"
  })
  const [areas, setAreas] = useState<ArtisticArea[]>([])
  const [profiles, setProfiles] = useState<ProfileTypeSc[]>([])
  const [publicos, setPublicos] = useState<CatalogItem[]>([])
  const [searchQuery, setSearchQuery] = useState(() => searchParams.get("search") ?? "")
  const debouncedSearch = useDebouncedValue(searchQuery, 400)
  const [serverArea, setServerArea] = useState<string>(() => searchParams.get("id_area_artistica") ?? "all")
  const [serverTipo, setServerTipo] = useState<string>(() => searchParams.get("id_tipo_servicio") ?? "all")
  const [serverPublico, setServerPublico] = useState<string>(() => searchParams.get("id_publico_dirigido") ?? "all")
  const listRef = useRef<HTMLDivElement>(null)
  // P0: token incremental para ignorar respuestas de consultas viejas.
  const listRequestId = useRef(0)
  // P1: marcado por el efecto de reseteo; el efecto de carga lo consume
  // para no disparar la consulta con la página anterior.
  const resetPending = useRef(false)

  const [isLoading, setIsLoading] = useState(true)
  const [isDeleting, setIsDeleting] = useState(false)
  const [togglingServiceId, setTogglingServiceId] = useState<number | null>(null)
  const [isManagingSec, setIsManagingSec] = useState(false)
  const [fetchingServiceId, setFetchingServiceId] = useState<number | null>(null)

  const [manageAreasOpen, setManageAreasOpen] = useState(false)
  const [manageProfilesOpen, setManageProfilesOpen] = useState(false)
  const [editingService, setEditingService] = useState<CulturalService | null>(null)

  // Migas de pan: Inicio > Servicios Culturales (> nombre en edición).
  const backToTable = useCallback(() => {
    setView("table")
    setEditingService(null)
  }, [])
  useEffect(() => {
    if (view === "form") {
      const nombre = editingService?.nombre_artistico?.trim() || editingService?.nombre?.trim() || "Nuevo registro"
      setAdminTrail([
        { label: "Servicios Culturales", onSelect: backToTable },
        { label: nombre },
      ])
    } else {
      setAdminTrail([{ label: "Servicios Culturales" }])
    }
    return () => { setAdminTrail([]) }
  }, [view, editingService, backToTable])

  // Consecutivo global (todos los IDs del servidor) + estadísticas globales
  // (todos los registros, sin página ni filtros).
  const [allServiceIds, setAllServiceIds] = useState<number[]>([])
  const [stats, setStats] = useState<{
    total: number
    visible: number
    hidden: number
  } | null>(null)

  const fetchStats = useCallback(async () => {
    try {
      const [t, v, h] = await Promise.all([
        getCulturalServicesPage({ page: 1, perPage: 1, admin: true }),
        getCulturalServicesPage({ page: 1, perPage: 1, admin: true, isVisible: true }),
        getCulturalServicesPage({ page: 1, perPage: 1, admin: true, isVisible: false }),
      ])
      setStats({ total: t.meta.total, visible: v.meta.total, hidden: h.meta.total })
    } catch {
      // Estadísticas opcionales: la tabla usa el respaldo por página.
    }
  }, [])

  // Fresco + invalida caché (mutaciones). El montaje usa la versión cacheada.
  const loadStats = useCallback(async () => {
    bustQuery("stats:culturales")
    await fetchStats()
  }, [fetchStats])

  const { showAlert } = useAlert()
  const { confirm } = useConfirmation()

  const syncUrl = useCallback((p: number, pp: number, vis: VisibilityFilter, search?: string, area?: string, tipo?: string, publico?: string) => {
    const qs = new URLSearchParams()
    qs.set("page", String(p))
    qs.set("per_page", String(pp))
    if (vis === "visible") qs.set("is_visible", "true")
    else if (vis === "hidden") qs.set("is_visible", "false")
    if (search && search.trim()) qs.set("search", search.trim())
    if (area && area !== "all") qs.set("id_area_artistica", area)
    if (tipo && tipo !== "all") qs.set("id_tipo_servicio", tipo)
    if (publico && publico !== "all") qs.set("id_publico_dirigido", publico)
    router.replace(`?${qs.toString()}`, { scroll: false })
  }, [router])

  // Contrato B: GET /api/admin/cultural-services?search=&ids=&page=&per_page=[&is_visible=]
  // P3: listado cacheado 20s por combinación exacta de filtros.
  const loadAllData = useCallback(async (
    showMainSpinner = true,
    p = page,
    pp = perPage,
    vis = visibility,
    search: string = debouncedSearch,
    area: string = serverArea,
    tipo: string = serverTipo,
    publico: string = serverPublico,
  ) => {
    const reqId = ++listRequestId.current
    try {
      if (showMainSpinner) setIsLoading(true)
      const listKey = `cultural:list:p=${p}&pp=${pp}&vis=${vis}&q=${search}&area=${area}&tipo=${tipo}&pub=${publico}`
      const [servicesPaged, areasData, profilesData, publicosData] = await Promise.all([
        cachedQuery(listKey, () => getCulturalServicesPage({
          page: p,
          perPage: pp,
          isVisible: vis === "all" ? undefined : vis === "visible",
          search,
          id_area_artistica: area === "all" ? undefined : area,
          id_tipo_servicio: tipo === "all" ? undefined : tipo,
          id_publico_dirigido: publico === "all" ? undefined : publico,
          admin: true,
        }), 20_000),
        getArtisticAreas(),
        getProfileTypesSc(),
        getPublicoDirigidoCatalog(),
      ])
      // P0: si ya salió otra consulta después, esta respuesta se ignora.
      if (listRequestId.current !== reqId) return
      setServices(servicesPaged.data)
      setMeta(servicesPaged.meta)
      setAreas(areasData)
      setProfiles(profilesData)
      setPublicos(publicosData)
    } catch (err: unknown) {
      if (listRequestId.current !== reqId) return
      showAlert("error", "Error de red", err instanceof Error ? err.message : "No se pudieron obtener los datos.")
    } finally {
      if (listRequestId.current === reqId && showMainSpinner) setIsLoading(false)
    }
  }, [page, perPage, visibility, debouncedSearch, serverArea, serverTipo, serverPublico, showAlert])

  // P1: este efecto va ANTES que el de carga. Al cambiar filtros marca el
  // reseteo y baja a página 1; la carga con página vieja se omite.
  // Se omite el primer render para no pisar ?page= de un link compartido.
  const firstReset = useRef(true)
  useEffect(() => {
    if (firstReset.current) { firstReset.current = false; return }
    resetPending.current = true
    setPage(1)
    syncUrl(1, perPage, visibility, debouncedSearch, serverArea, serverTipo, serverPublico)
    listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch, serverArea, serverTipo, serverPublico, visibility, perPage])

  useEffect(() => {
    if (resetPending.current) {
      resetPending.current = false
      // Si la página no era la 1, el render con page=1 hará la única consulta.
      if (page !== 1) return
    }
    loadAllData(true, page, perPage, visibility, debouncedSearch, serverArea, serverTipo, serverPublico)
  }, [page, perPage, visibility, debouncedSearch, serverArea, serverTipo, serverPublico, loadAllData])

  // Estadísticas globales: se cargan una vez por sesión (caché 60s).
  useEffect(() => {
    cachedQuery("stats:culturales", fetchStats, 60_000).catch(() => {})
  }, [fetchStats])

  const handleServerFilter = (kind: "area" | "tipo" | "publico", v: string) => {
    if (kind === "area") setServerArea(v)
    else if (kind === "tipo") setServerTipo(v)
    else setServerPublico(v)
    setPage(1)
    const area = kind === "area" ? v : serverArea
    const tipo = kind === "tipo" ? v : serverTipo
    const publico = kind === "publico" ? v : serverPublico
    syncUrl(1, perPage, visibility, debouncedSearch, area, tipo, publico)
    listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  const handlePageChange = (p: number) => {
    setPage(p)
    syncUrl(p, perPage, visibility, debouncedSearch, serverArea, serverTipo, serverPublico)
    listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  const handlePerPageChange = (pp: number) => {
    setPerPage(pp)
    setPage(1)
    syncUrl(1, pp, visibility, debouncedSearch, serverArea, serverTipo, serverPublico)
    listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  const handleVisibilityChange = (vis: VisibilityFilter) => {
    setVisibility(vis)
    setPage(1)
    syncUrl(1, perPage, vis, debouncedSearch, serverArea, serverTipo, serverPublico)
    listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  const openCreateDialog = useCallback(() => {
    setEditingService(null)
    // El formulario se abre de inmediato; el consecutivo global se refresca en
    // segundo plano (el guardado reintenta ante 400 por duplicado).
    setView("form")
    void fetchAllCulturalServiceIds()
      .then((ids) => {
        if (ids.length > 0) setAllServiceIds(ids)
      })
      .catch(() => {
        // Sin red para el barrido: se usa la página actual como respaldo.
      })
  }, [])

  const openEditDialog = async (service: CulturalService) => {
    try {
      setFetchingServiceId(service.id)
      const data = await getCulturalServiceById(service.id)
      setEditingService(data)
      setView("form")
    } catch (err: any) {
      showAlert("error", "Error al cargar", "No se pudo obtener el detalle del servicio.")
    } finally {
      setFetchingServiceId(null)
    }
  }

  const knownServiceIds = allServiceIds.length > 0
    ? allServiceIds
    : services.map((s) => s.id_servicio_cultural)
  const nextServiceId = knownServiceIds.reduce((max, s) => Math.max(max, Number(s) || 0), 0) + 1

  const handleSave = async (formData: FormData) => {
    try {
      if (editingService) {
        await updateCulturalService(editingService.id, formData)
        showAlert("success", "Actualizado", "Ficha cultural actualizada con éxito.")
      } else {
        // Reintentos ante 400 por ID duplicado: incrementa el consecutivo y
        // reintenta hasta 5 veces (carrera con otro admin o filtro activo).
        let usedId: string = String(formData.get("id_servicio_cultural") ?? "")
        let retried = false
        for (let attempt = 0; attempt < 5; attempt++) {
          try {
            await createCulturalService(formData)
            break
          } catch (err: any) {
            const msg = err?.message || ""
            if (/400/.test(msg) && /id_|duplic|unique|ya existe/i.test(msg) && attempt < 4) {
              const next = (Number(formData.get("id_servicio_cultural")) || nextServiceId) + 1
              formData.set("id_servicio_cultural", String(next))
              usedId = String(next)
              retried = true
              continue
            }
            throw err
          }
        }
        showAlert(
          "success",
          "Registrado",
          retried
            ? `El ID estaba duplicado. Se registró con ${usedId}.`
            : "Nuevo servicio cultural guardado con éxito."
        )
      }
      setView("table")
      bustQueryPrefix("cultural:list:")
      await loadAllData(false, page, perPage, visibility, debouncedSearch, serverArea, serverTipo, serverPublico)
      loadStats()
    } catch (err: any) {
      // Con errores por campo, el formulario ya marcó los campos y avisó:
      // se re-lanza para que lo consuma sin duplicar la alerta genérica.
      if ((err as any)?.fields) throw err
      showAlert("error", "Error al guardar", traducirMensajeServidor(err?.message) || "Hubo un problema procesando la solicitud.")
    }
  }

  const handleToggleVisibility = async (service: CulturalService, isVisible: boolean) => {
    // Sin refetch: solo PATCH + ajuste optimista local (fila y estadísticas).
    setServices((prev) => prev.map((s) => (s.id === service.id ? { ...s, is_visible: isVisible } : s)))
    setTogglingServiceId(service.id)
    try {
      await toggleCulturalServiceVisibility(service.id, isVisible)
      showAlert(
        "success",
        "Visibilidad actualizada",
        isVisible ? "El servicio ahora es visible en la vitrina." : "El servicio ahora está oculto en la vitrina."
      )
      setStats((prev) =>
        prev
          ? {
              ...prev,
              visible: prev.visible + (isVisible ? 1 : -1),
              hidden: prev.hidden + (isVisible ? -1 : 1),
            }
          : prev
      )
      bustQueryPrefix("cultural:list:")
    } catch (err: unknown) {
      setServices((prev) => prev.map((s) => (s.id === service.id ? { ...s, is_visible: !isVisible } : s)))
      showAlert("error", "Error de visibilidad", err instanceof Error ? err.message : "No se pudo cambiar la visibilidad.")
    } finally {
      setTogglingServiceId(null)
    }
  }

  const handleDeleteService = async (service: CulturalService) => {    const isConfirmed = await confirm({
      title: "Eliminar servicio cultural",
      message: `¿Estás seguro de que deseas eliminar permanentemente el registro cultural "${service.nombre_artistico || "este registro"}"? Esta acción no se puede deshacer.`,
      confirmText: "Eliminar",
      cancelText: "Cancelar",
      variant: "danger",
    })

    if (!isConfirmed) return

    setIsDeleting(true)
    try {
      await deleteCulturalService(service.id)
      showAlert("success", "Eliminado", "El registro cultural ha sido eliminado permanentemente.")
      bustQueryPrefix("cultural:list:")
      await loadAllData(false, page, perPage, visibility, debouncedSearch, serverArea, serverTipo, serverPublico)
      loadStats()
    } catch (err: any) {
      showAlert("error", "Error al eliminar", err.message || "Ocurrió un error en el servidor.")
    } finally {
      setIsDeleting(false)
    }
  }

  const handleAddArea = async (name: string) => {
    setIsManagingSec(true)
    try {
      await createArtisticArea(name)
      setAreas(await getArtisticAreas())
      showAlert("success", "Creado", "Área artística agregada.")
    } catch (err: any) {
      showAlert("error", "Error", traducirMensajeServidor(err?.message) || "No se pudo crear el registro.")
    } finally {
      setIsManagingSec(false)
    }
  }

  const handleDeleteArea = async (id: number) => {
    setIsManagingSec(true)
    try {
      await deleteArtisticArea(id)
      setAreas(await getArtisticAreas())
      showAlert("success", "Eliminado", "Área artística eliminada.")
    } catch (err: any) {
      showAlert("error", "Error", traducirMensajeServidor(err?.message) || "No se pudo eliminar el registro.")
    } finally {
      setIsManagingSec(false)
    }
  }

  const handleAddProfile = async (name: string) => {
    setIsManagingSec(true)
    try {
      await createProfileTypeSc(name)
      setProfiles(await getProfileTypesSc())
      showAlert("success", "Creado", "Tipo de servicio agregado.")
    } catch (err: any) {
      showAlert("error", "Error", traducirMensajeServidor(err?.message) || "No se pudo crear el registro.")
    } finally {
      setIsManagingSec(false)
    }
  }

  const handleDeleteProfile = async (id: number) => {
    setIsManagingSec(true)
    try {
      await deleteProfileTypeSc(id)
      setProfiles(await getProfileTypesSc())
      showAlert("success", "Eliminado", "Tipo de servicio eliminado.")
    } catch (err: any) {
      showAlert("error", "Error", traducirMensajeServidor(err?.message) || "No se pudo eliminar el registro.")
    } finally {
      setIsManagingSec(false)
    }
  }

  return (
    <div className="container mx-auto p-4 sm:p-6 space-y-6" ref={listRef}>

      {view === "table" ? (
        <>
          <CulturalServicesTable
            services={services}
            areas={areas}
            profiles={profiles}
            publicos={publicos}
            isLoading={isLoading}
            fetchingServiceId={fetchingServiceId}
            togglingServiceId={togglingServiceId}
            serverSearch={searchQuery}
            onServerSearchChange={setSearchQuery}
            serverArea={serverArea}
            serverTipo={serverTipo}
            serverPublico={serverPublico}
            onServerFilter={handleServerFilter}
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
            onEdit={openEditDialog}
            onDelete={handleDeleteService}
            onToggleVisibility={handleToggleVisibility}
            onAdd={openCreateDialog}
          />
          <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
            <Paginator meta={meta} onPage={handlePageChange} disabled={isLoading} />
          </div>
        </>
      ) : (
        <CulturalServiceForm
          key={editingService?.id_servicio_cultural ?? "new"}
          initialData={editingService}
          areas={areas}
          profiles={profiles}
          publicos={publicos}
          nextId={nextServiceId}
          existingIds={knownServiceIds}
          onSave={handleSave}
          onBack={() => setView("table")}
          onManageAreas={() => setManageAreasOpen(true)}
          onManageProfiles={() => setManageProfilesOpen(true)}
        />
      )}

      <ManageCategoryDialog
        open={manageAreasOpen}
        onOpenChange={setManageAreasOpen}
        title="Administrar Áreas Artísticas"
        description="Agrega o elimina categorías de áreas artísticas del sistema."
        placeholder="Nombre del área"
        items={areas}
        onAdd={handleAddArea}
        onDelete={handleDeleteArea}
        isManaging={isManagingSec}
      />

      <ManageCategoryDialog
        open={manageProfilesOpen}
        onOpenChange={setManageProfilesOpen}
        title="Administrar Tipos de Servicio"
        description="Agrega o elimina tipos de servicio ofrecidos."
        placeholder="Nombre del servicio"
        items={profiles}
        onAdd={handleAddProfile}
        onDelete={handleDeleteProfile}
        isManaging={isManagingSec}
      />
    </div>
  )
}