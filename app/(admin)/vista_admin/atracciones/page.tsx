"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Search, Plus, Pencil, Trash2, MapPin, ImageIcon, Loader2 } from "lucide-react"
import { Switch } from "@/components/ui/switch"
import { useConfirmation } from "@/components/confirmacion-alert"
import { gdriveUrl } from "@/lib/events"

export interface Attraction {
  id: string
  name: string
  description: string
  category: string
  imageUrl: string
  address: string
  schedule?: string
  price?: string
  phone?: string
  whatsapp?: string
  instagram?: string
  facebook?: string
  is_visible?: boolean
  website?: string
  coordinates?: string
  mapsLink?: string
  latitud?: number | null
  longitud?: number | null
  redes_sociales?: Array<{ id_redes_sociales: number; url: string }>
  fotosOriginales?: any[]
}

interface AttractionsTableProps {
  attractions: Attraction[]
  isLoading: boolean
  fetchingId?: string | null
  onEdit: (attraction: Attraction) => void
  onToggleActive: (id: string, is_visible: boolean) => void
  onDelete: (id: string) => void
  onAddClick: () => void
  // Contrato B: filtros server-side controlados por el padre (URL + query).
  serverSearch?: string
  onServerSearchChange?: (v: string) => void
  serverCategory?: string
  onServerCategoryChange?: (v: string) => void
  metaTotal?: number
  // Toolbar (Mostrar por página + Estado) y estadísticas globales: se renderizan
  // DENTRO del contenedor para mantener la estética del módulo.
  toolbar?: React.ReactNode
  stats?: {
    total: number
    visible: number
    hidden: number
    byTipo: Record<string, number>
  } | null
}

const categories = [
  { value: "all", label: "Todas las categorías" },
  { value: "Arqueología", label: "Arqueología" },
  { value: "Museo", label: "Museo" },
  { value: "Parque Tematico", label: "Parque Tematico" },
  { value: "Patrimonio", label: "Patrimonio" },
  { value: "Sitio Turistico Cultural", label: "Sitio Turistico Cultural" },
  { value: "Sitio Turistico Natural", label: "Sitio Turistico Natural" },
]

const categoryColors: Record<string, string> = {
  Arqueología: "bg-gradient-to-r from-yellow-100 to-amber-200 text-amber-900 border border-amber-300 shadow-sm",
  Museo: "bg-gradient-to-r from-cyan-100 to-teal-200 text-teal-900 border border-teal-300 shadow-sm",
  Patrimonio: "bg-gradient-to-r from-pink-100 to-rose-200 text-rose-900 border border-rose-300 shadow-sm",
  "Parque Tematico": "bg-gradient-to-r from-violet-100 to-fuchsia-200 text-fuchsia-900 border border-fuchsia-300 shadow-sm",
  "Sitio Turistico Cultural": "bg-gradient-to-r from-orange-100 to-red-200 text-red-900 border border-red-300 shadow-sm",
  "Sitio Turistico Natural": "bg-gradient-to-r from-sky-100 to-blue-200 text-blue-900 border border-blue-300 shadow-sm",
}

export function AttractionsTable({
  attractions,
  isLoading,
  fetchingId,
  onToggleActive,
  onEdit,
  onDelete,
  onAddClick,
  serverSearch,
  onServerSearchChange,
  serverCategory,
  onServerCategoryChange,
  metaTotal,
  toolbar,
  stats,
}: AttractionsTableProps) {
  const [localSearch, setLocalSearch] = useState("")
  const [localCategory, setLocalCategory] = useState("all")
  const { confirm } = useConfirmation()

  // Si el padre controla los filtros (contrato B), la tabla no filtra en cliente:
  // el back ya filtró (search + tipo) antes del paginate().
  const searchQuery = serverSearch ?? localSearch
  const setSearchQuery = onServerSearchChange ?? setLocalSearch
  const categoryFilter = serverCategory ?? localCategory
  const setCategoryFilter = onServerCategoryChange ?? setLocalCategory
  const filteredAttractions = attractions

  const handleDeleteClick = async (attraction: Attraction) => {
    const isConfirmed = await confirm({
      title: "Eliminar atractivo turístico",
      message: `¿Estás seguro de que deseas eliminar "${attraction.name}"? Esta acción no se puede deshacer y el atractivo dejará de aparecer en el portal público.`,
      confirmText: "Eliminar",
      cancelText: "Cancelar",
      variant: "danger",
    })

    if (isConfirmed) {
      onDelete(attraction.id)
    }
  }

  // Estadísticas: se prefiere el conteo del servidor (backend con paginación);
  // si el servidor no devuelve meta (total 0), los datos en estado ya están
  // completos y se calculan localmente.
  const serverOk = !!stats && stats.total > 0
  const totalAttractions = serverOk ? (stats as NonNullable<typeof stats>).total : attractions.length
  const countActive = serverOk ? (stats as NonNullable<typeof stats>).visible : attractions.filter((a) => a.is_visible).length
  const countInactive = serverOk ? (stats as NonNullable<typeof stats>).hidden : attractions.filter((a) => !a.is_visible).length
  const countCategories = serverOk
    ? Object.values((stats as NonNullable<typeof stats>).byTipo).filter((n) => n > 0).length
    : new Set(attractions.map((a) => a.category)).size
  // P2: las tarjetas conservan el último valor durante recargas (sin "...").
  const statsReady = !isLoading || attractions.length > 0
  const effectiveMetaTotal = metaTotal && metaTotal > 0 ? metaTotal : attractions.length

  // Centralizado en lib/events (Drive o almacenamiento del backend).
  const getDriveImage = (url: string) => gdriveUrl(url, "w2000");

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">

      {/* Table Header */}
      <div className="bg-gradient-to-r from-[#6b1d1d] to-[#8b2d2d] px-6 py-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-white">
              Gestión de Atractivos Turísticos
            </h2>
            <p className="text-white/70 text-sm">
              Administra los destinos turísticos de Sogamoso
            </p>
          </div>
          <Button
            onClick={onAddClick}
            className="bg-[#d4a84b] hover:bg-[#c49a3d] text-white font-semibold shadow-lg"
          >
            <Plus className="mr-2 h-4 w-4" />
            Agregar Atractivo
          </Button>
        </div>
      </div>
      {toolbar}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 mb-5 mr-5 ml-5 mt-5">
        <div className="bg-white rounded-xl p-4 border border-gray-200 shadow-sm">
          <p className="text-sm text-gray-500 mb-1">Total Atractivos</p>
          <p className="text-2xl font-bold text-gray-900">
            {!statsReady ? "..." : totalAttractions}
          </p>
        </div>
        <div className="bg-white rounded-xl p-4 border border-gray-200 shadow-sm">
          <p className="text-sm text-gray-500 mb-1">Activos</p>
          <p className="text-2xl font-bold text-emerald-600">
            {!statsReady ? "..." : countActive}
          </p>
        </div>
        <div className="bg-white rounded-xl p-4 border border-gray-200 shadow-sm">
          <p className="text-sm text-gray-500 mb-1">Inactivos</p>
          <p className="text-2xl font-bold text-gray-400">
            {!statsReady ? "..." : countInactive}
          </p>
        </div>
        <div className="bg-white rounded-xl p-4 border border-gray-200 shadow-sm">
          <p className="text-sm text-gray-500 mb-1">Categorías</p>
          <p className="text-2xl font-bold text-[#d4a84b]">
            {!statsReady ? "..." : countCategories}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="p-4 border-b border-gray-200 bg-gray-50">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              placeholder="Buscar por nombre o ubicación..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 bg-white"
            />
          </div>
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="w-full sm:w-[200px] bg-white">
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

      {/* Table */}
      <div className="overflow-x-auto">
        <Table className="min-w-[900px] table-auto">
          <TableHeader>
            <TableRow className="bg-gray-50 hover:bg-gray-50">
              <TableHead className="w-[80px]">Imagen</TableHead>
              <TableHead className="w-[28%]" >Nombre</TableHead>
              <TableHead className="hidden md:table-cell w-[18%]">Categoría</TableHead>
              <TableHead className="hidden lg:table-cell">Ubicación</TableHead>
              <TableHead className="text-center">Estado</TableHead>
              <TableHead className="text-right w-[160px] pr-10">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {/* Skeleton en cada carga para evidenciar que se está buscando. */}
            {isLoading ? (
              // Loading skeletons
              Array.from({ length: 5 }).map((_, index) => (
                <TableRow key={index}>
                  <TableCell>
                    <Skeleton className="h-12 w-12 rounded-lg" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-4 w-[180px]" />
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    <Skeleton className="h-6 w-[100px] rounded-full" />
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">
                    <Skeleton className="h-4 w-[150px]" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-8 w-20 ml-auto mr-11" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-8 w-20 ml-auto mr-3" />
                  </TableCell>
                </TableRow>
              ))
            ) : filteredAttractions.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="h-32 text-center">
                  <div className="flex flex-col items-center justify-center text-gray-500">
                    <ImageIcon className="h-10 w-10 mb-2 text-gray-300" />
                    <p className="font-medium">No se encontraron atractivos</p>
                    <p className="text-sm">
                      Intenta con otros términos de búsqueda
                    </p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              filteredAttractions.map((attraction) => (
                <TableRow
                  key={attraction.id}
                  className="group hover:bg-gray-50 transition-colors"
                >
                  <TableCell className="font-medium">
                    <div className="flex items-center gap-3">
                      <div className="relative w-12 h-12 rounded-lg overflow-hidden bg-gray-100 flex-shrink-0 border border-gray-200 flex items-center justify-center">
                        {attraction.imageUrl ? (
                          <img
                            src={getDriveImage(attraction.imageUrl)}
                            alt="Imagen"
                            loading="lazy"
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              // Fallback en caso de que tarde en responder
                              (e.target as HTMLImageElement).src = "https://images.unsplash.com/photo-1590001155093-a3c66ab0c3ff?q=80&w=800";
                            }}
                          />
                        ) : (
                          <ImageIcon className="h-5 w-5 text-gray-400" />
                        )}
                      </div>

                    </div>
                  </TableCell>
                  <TableCell>
                    <div>
                      <p className="font-medium text-gray-900 truncate">
                        {attraction.name}
                      </p>
                      <p className="text-sm text-gray-500 md:hidden">
                        {attraction.category}
                      </p>
                    </div>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    <Badge
                      variant="outline"
                      className={categoryColors[attraction.category] || ""}
                    >
                      {attraction.category}
                    </Badge>
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">
                    <div className="flex items-center gap-1 text-gray-600">
                      <MapPin className="h-3.5 w-3.5 text-[#d4a84b]" />
                      <span className="text-sm truncate max-w-[140px]">
                        {attraction.address}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center justify-center gap-2">
                      <Switch
                        checked={attraction.is_visible}
                        onCheckedChange={(checked) =>
                          onToggleActive(attraction.id, checked)
                        }
                        aria-label={`${attraction.is_visible ? "Desactivar" : "Activar"} ${attraction.name}`}
                      />
                      <span
                        className={`text-xs font-medium ${attraction.is_visible
                          ? "text-emerald-600"
                          : "text-gray-400"
                          }`}
                      >
                        {attraction.is_visible ? "Activo" : "Inactivo"}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center justify-end gap-2 pr-4">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onEdit(attraction)}
                        disabled={fetchingId === attraction.id}
                        className="text-gray-600 hover:text-[#6b1d1d] hover:bg-[#6b1d1d]/10 disabled:opacity-60"
                        aria-label={`Editar ${attraction.name}`}
                      >
                        {fetchingId === attraction.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Pencil className="h-4 w-4" />}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteClick(attraction)}
                        className="text-gray-600 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                        aria-label={`Eliminar ${attraction.name}`}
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

      {/* Results count: siempre visible para no parpadear en cada recarga. */}
      {(
        <div className="px-6 py-3 border-t border-gray-200 bg-gray-50">
          <p className="text-sm text-gray-600">
            Mostrando{" "}
            <span className="font-medium">{filteredAttractions.length}</span> de{" "}
            <span className="font-medium">{effectiveMetaTotal}</span> atractivos
            {serverSearch !== undefined || serverCategory !== undefined ? " (filtro del servidor)" : ""}
          </p>
        </div>
      )}
    </div>
  )
}

export default function AttractionsPage() {
  return null
}
