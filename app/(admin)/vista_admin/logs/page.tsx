"use client"

export const dynamic = "force-dynamic"

import { useCallback, useEffect, useRef, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Search, Download, Loader2, ScrollText, ShieldAlert, RotateCcw } from "lucide-react"
import { Paginator } from "@/components/pagination"
import { DEFAULT_PER_PAGE, EMPTY_META, type PageMeta } from "@/lib/pagination"
import { useDebouncedValue } from "@/lib/list-query"
import { useAlert } from "@/components/global-alert"
import { cachedQuery } from "@/lib/query-cache"
import {
  getLogs,
  downloadLogsCsv,
  defaultCsvFilename,
  LOG_MODULOS,
  LOG_ESTADOS,
  type LogEntry,
} from "@/lib/logs"
import { cn } from "@/lib/utils"

const PER_PAGE_OPTIONS = [15, 25, 50, 100] as const

function clampLogPerPage(value: unknown): number {
  const n = Math.floor(Number(value))
  if (!Number.isFinite(n)) return DEFAULT_PER_PAGE
  return Math.min(Math.max(n, 1), 100)
}

function activityBadgeClass(activity: string): string {
  const a = activity.toUpperCase()
  if (a.startsWith("ELIMINAR_")) return "bg-red-100 text-red-800 border-red-200"
  if (a.startsWith("CREAR_")) return "bg-emerald-100 text-emerald-800 border-emerald-200"
  if (a.startsWith("EDITAR_")) return "bg-blue-100 text-blue-800 border-blue-200"
  if (a.startsWith("CANCELAR_")) return "bg-orange-100 text-orange-800 border-orange-200"
  if (a.includes("VISIBILIDAD")) return "bg-amber-100 text-amber-800 border-amber-200"
  if (a.includes("PERMISO") || a.includes("BLOQUEO") || a.includes("DESBLOQUEO")) return "bg-purple-100 text-purple-800 border-purple-200"
  if (a.startsWith("LOGIN_")) return "bg-slate-100 text-slate-700 border-slate-200"
  return "bg-gray-100 text-gray-700 border-gray-200"
}

function formatFecha(fecha: string): string {
  if (!fecha) return "—"
  const d = new Date(fecha.replace(" ", "T"))
  if (Number.isNaN(d.getTime())) return fecha
  return new Intl.DateTimeFormat("es-CO", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d)
}

export default function LogsAdminPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [logs, setLogs] = useState<LogEntry[]>([])
  const [meta, setMeta] = useState<PageMeta>(EMPTY_META)
  const [page, setPage] = useState(() => {
    const p = Number(searchParams.get("page"))
    return Number.isFinite(p) && p >= 1 ? Math.floor(p) : 1
  })
  const [perPage, setPerPage] = useState(() => clampLogPerPage(searchParams.get("per_page") ?? DEFAULT_PER_PAGE))
  const [modulo, setModulo] = useState(() => searchParams.get("modulo") ?? "all")
  const [estado, setEstado] = useState(() => searchParams.get("estado") ?? "all")
  const [desde, setDesde] = useState(() => searchParams.get("desde") ?? "")
  const [hasta, setHasta] = useState(() => searchParams.get("hasta") ?? "")
  const [searchDoc, setSearchDoc] = useState(() => searchParams.get("num_documento") ?? "")
  const debouncedDoc = useDebouncedValue(searchDoc, 400)
  const [isLoading, setIsLoading] = useState(true)
  const [isDownloading, setIsDownloading] = useState(false)
  const [error, setError] = useState("")
  const listRef = useRef<HTMLDivElement>(null)
  // P0: token incremental para ignorar respuestas de consultas viejas.
  const listRequestId = useRef(0)
  // P1: marcado por el efecto de reseteo; el efecto de carga lo consume
  // para no disparar la consulta con la página anterior.
  const resetPending = useRef(false)

  const { showAlert } = useAlert()

  const syncUrl = useCallback((p: number, pp: number, f: { modulo: string; estado: string; desde: string; hasta: string; doc: string }) => {
    const qs = new URLSearchParams()
    qs.set("page", String(p))
    qs.set("per_page", String(pp))
    if (f.modulo !== "all") qs.set("modulo", f.modulo)
    if (f.estado !== "all") qs.set("estado", f.estado)
    if (f.desde) qs.set("desde", f.desde)
    if (f.hasta) qs.set("hasta", f.hasta)
    if (f.doc.trim()) qs.set("num_documento", f.doc.trim())
    router.replace(`?${qs.toString()}`, { scroll: false })
  }, [router])

  const currentFilters = { modulo, estado, desde, hasta, doc: debouncedDoc }

  // P3: listados cacheados 20s por combinación exacta de filtros.
  const loadLogs = useCallback(async (p: number, pp: number, f: typeof currentFilters) => {
    const reqId = ++listRequestId.current
    try {
      setIsLoading(true)
      setError("")
      const key = `logs:list:p=${p}&pp=${pp}&mod=${f.modulo}&est=${f.estado}&desde=${f.desde}&hasta=${f.hasta}&doc=${f.doc.trim()}`
      const paged = await cachedQuery(key, () => getLogs({
        page: p,
        perPage: pp,
        modulo: f.modulo === "all" ? undefined : f.modulo,
        estado: f.estado === "all" ? undefined : f.estado,
        desde: f.desde || undefined,
        hasta: f.hasta || undefined,
        num_documento: f.doc.trim() || undefined,
      }), 20_000)
      // P0: si ya salió otra consulta después, esta respuesta se ignora.
      if (listRequestId.current !== reqId) return
      setLogs(paged.data)
      setMeta(paged.meta)
    } catch (err) {
      if (listRequestId.current !== reqId) return
      const msg = err instanceof Error ? err.message : "No se pudieron cargar los logs."
      setError(msg)
      setLogs([])
      setMeta(EMPTY_META)
    } finally {
      if (listRequestId.current === reqId) setIsLoading(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // P1: este efecto va ANTES que el de carga. Al cambiar filtros marca el
  // reseteo y baja a página 1; la carga con página vieja se omite.
  // Se omite el primer render para no pisar ?page= de un link compartido.
  const firstReset = useRef(true)
  useEffect(() => {
    if (firstReset.current) { firstReset.current = false; return }
    resetPending.current = true
    setPage(1)
    syncUrl(1, perPage, { modulo, estado, desde, hasta, doc: debouncedDoc })
    listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedDoc, modulo, estado, desde, hasta, perPage])

  useEffect(() => {
    if (resetPending.current) {
      resetPending.current = false
      // Si la página no era la 1, el render con page=1 hará la única consulta.
      if (page !== 1) return
    }
    loadLogs(page, perPage, currentFilters)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, perPage, modulo, estado, desde, hasta, debouncedDoc, loadLogs])

  const handlePageChange = (p: number) => {
    setPage(p)
    syncUrl(p, perPage, { modulo, estado, desde, hasta, doc: debouncedDoc })
    listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  const handlePerPageChange = (pp: number) => {
    setPerPage(pp)
    setPage(1)
    syncUrl(1, pp, { modulo, estado, desde, hasta, doc: debouncedDoc })
    listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  const handleClearFilters = () => {
    setSearchDoc("")
    setModulo("all")
    setEstado("all")
    setDesde("")
    setHasta("")
    setPage(1)
  }

  const handleDownloadCsv = async () => {
    try {
      setIsDownloading(true)
      const blob = await downloadLogsCsv({
        modulo: modulo === "all" ? undefined : modulo,
        estado: estado === "all" ? undefined : estado,
        desde: desde || undefined,
        hasta: hasta || undefined,
        num_documento: debouncedDoc.trim() || undefined,
      })
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = defaultCsvFilename()
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      setTimeout(() => URL.revokeObjectURL(url), 5000)
      showAlert("success", "Descarga iniciada", "El CSV de auditoría se está descargando.")
    } catch (err) {
      showAlert("error", "Error al descargar", err instanceof Error ? err.message : "No se pudo descargar el CSV.")
    } finally {
      setIsDownloading(false)
    }
  }

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6" ref={listRef}>
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        {/* Encabezado */}
        <div className="bg-gradient-to-r from-[#6b1d1d] to-[#8b2d2d] px-6 py-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-white flex items-center gap-2">
                <ScrollText className="h-5 w-5" />
                Logs de Auditoría
              </h2>
              <p className="text-white/70 text-sm">
                Acciones que modificaron datos, ordenadas por fecha descendente
              </p>
            </div>
            <Button
              onClick={handleDownloadCsv}
              disabled={isDownloading || isLoading}
              className="bg-[#d4a84b] hover:bg-[#c49a3d] text-white font-semibold shadow-lg disabled:opacity-60"
            >
              {isDownloading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
              Descargar CSV
            </Button>
          </div>
        </div>

        {/* Filtros */}
        <div className="p-4 border-b border-gray-200 bg-gray-50">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <div className="relative lg:col-span-2">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Buscar por documento del actor..."
                value={searchDoc}
                onChange={(e) => setSearchDoc(e.target.value)}
                className="pl-10 bg-white"
              />
            </div>
            <Select value={modulo} onValueChange={setModulo}>
              <SelectTrigger className="bg-white">
                <SelectValue placeholder="Módulo" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos los módulos</SelectItem>
                {LOG_MODULOS.map((m) => (
                  <SelectItem key={m} value={m}>{m}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={estado} onValueChange={setEstado}>
              <SelectTrigger className="bg-white">
                <SelectValue placeholder="Estado" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos los estados</SelectItem>
                {LOG_ESTADOS.map((e) => (
                  <SelectItem key={e} value={e}>{e}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input
              type="date"
              value={desde}
              max={hasta || undefined}
              onChange={(e) => setDesde(e.target.value)}
              className="bg-white"
              aria-label="Fecha desde"
            />
            <Input
              type="date"
              value={hasta}
              min={desde || undefined}
              onChange={(e) => setHasta(e.target.value)}
              className="bg-white"
              aria-label="Fecha hasta"
            />
          </div>
          <div className="mt-3 flex items-center gap-3">
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <span className="hidden sm:inline">Mostrar</span>
              <Select
                value={String(perPage)}
                onValueChange={(v) => handlePerPageChange(Number(v))}
                disabled={isLoading || isDownloading}
              >
                <SelectTrigger className="h-9 w-[90px] bg-white" aria-label="Registros por página">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PER_PAGE_OPTIONS.map((n) => (
                    <SelectItem key={n} value={String(n)}>{n}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <span className="hidden sm:inline">por página</span>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleClearFilters}
              className="text-gray-600 hover:text-[#6b1d1d]"
            >
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
              Limpiar filtros
            </Button>
            <span className="ml-auto hidden text-xs font-semibold uppercase tracking-wider text-gray-400 sm:inline">
              Solo superadministradores
            </span>
          </div>
        </div>

        {/* Error / no disponible */}
        {!isLoading && error && (
          <div className="m-5 rounded-2xl border border-amber-200 bg-amber-50 p-5 flex gap-3">
            <ShieldAlert className="h-5 w-5 shrink-0 text-amber-600" />
            <div className="text-sm">
              <p className="font-bold text-amber-900">No se pudieron cargar los logs</p>
              <p className="mt-1 text-amber-800">{error}</p>
            </div>
          </div>
        )}

        {/* Tabla */}
        <div className="overflow-x-auto">
          <Table className="min-w-[1000px] table-auto">
            <TableHeader>
              <TableRow className="bg-gray-50 hover:bg-gray-50">
                <TableHead className="w-[170px]">Fecha</TableHead>
                <TableHead className="w-[130px]">Documento</TableHead>
                <TableHead className="w-[220px]">Actividad</TableHead>
                <TableHead className="hidden md:table-cell w-[180px]">Módulo</TableHead>
                <TableHead className="text-center w-[90px]">Estado</TableHead>
                <TableHead className="hidden lg:table-cell w-[130px]">IP</TableHead>
                <TableHead>Detalle</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell><Skeleton className="h-4 w-[140px]" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-[100px]" /></TableCell>
                    <TableCell><Skeleton className="h-6 w-[160px] rounded-full" /></TableCell>
                    <TableCell className="hidden md:table-cell"><Skeleton className="h-4 w-[130px]" /></TableCell>
                    <TableCell><Skeleton className="h-6 w-14 mx-auto rounded-full" /></TableCell>
                    <TableCell className="hidden lg:table-cell"><Skeleton className="h-4 w-[100px]" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-full" /></TableCell>
                  </TableRow>
                ))
              ) : logs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-32 text-center">
                    <div className="flex flex-col items-center justify-center text-gray-500">
                      <ScrollText className="h-10 w-10 mb-2 text-gray-300" />
                      <p className="font-medium">No se encontraron registros</p>
                      <p className="text-sm">
                        {error ? "Revisa el mensaje anterior." : "Prueba con otros filtros o un rango de fechas más amplio."}
                      </p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                logs.map((log) => (
                  <TableRow key={String(log.id)} className="hover:bg-gray-50 transition-colors">
                    <TableCell className="text-sm text-gray-700 whitespace-nowrap">
                      {formatFecha(log.fecha)}
                    </TableCell>
                    <TableCell className="font-mono text-sm text-gray-800">
                      {log.num_documento || "—"}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className={cn("font-mono text-[11px]", activityBadgeClass(log.activity))}>
                        {log.activity}
                      </Badge>
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-sm text-gray-600">
                      {log.modulo}
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge className="bg-emerald-600 text-white border-0">{log.estado}</Badge>
                    </TableCell>
                    <TableCell className="hidden lg:table-cell font-mono text-xs text-gray-500">
                      {log.ip || "—"}
                    </TableCell>
                    <TableCell className="text-sm text-gray-600 max-w-[320px]">
                      <span className="line-clamp-2" title={log.detalle || ""}>
                        {log.detalle || "—"}
                      </span>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {/* Contador */}
        {!isLoading && !error && (
          <div className="px-6 py-3 border-t border-gray-200 bg-gray-50">
            <p className="text-sm text-gray-600">
              Mostrando <span className="font-medium">{logs.length}</span> de{" "}
              <span className="font-medium">{meta.total > 0 ? meta.total : logs.length}</span> registros
            </p>
          </div>
        )}
      </div>

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        <Paginator meta={meta} onPage={handlePageChange} disabled={isLoading || isDownloading} />
      </div>
    </div>
  )
}
