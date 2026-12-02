"use client"

import { useState, useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { coverImage } from "@/lib/cover-image"
import { fetchAllTourism, getTourismPage, type TourismItem } from "@/lib/tourism"
import { Paginator, PerPageSelector } from "@/components/pagination"
import { DEFAULT_PER_PAGE, EMPTY_META, type PageMeta } from "@/lib/pagination"
import { useDebouncedValue } from "@/lib/list-query"
import { MuiscaSunIcon } from "@/components/icon-sol"
import { Search, X, SlidersHorizontal } from "lucide-react"
import { categories } from "./data"
import type { AttractionCategory, Attraction } from "./types"
import { AttractionCard } from "./attraction-card"
import { useAlert } from "@/components/global-alert"
import { ROUTES } from "@/lib/routes"


// Definimos la estructura exacta que viene de tu backend en Laravel
interface BackendFoto {
  id_foto: number;
  url_foto: string;
  is_portada?: boolean | number | string;
  id_atractivo_turistico: number;
}

interface BackendAtractivo {
  id_atractivo_turistico: number;
  nombre: string;
  tipo: string;
  descripcion: string | null;
  horario: string | null;
  url_foto?: string;
  direccion?: {
    direccion: string;
  };
  fotos?: BackendFoto[];
}

export default function AttractionsSection() {
  const [activeCategory, setActiveCategory] = useState<AttractionCategory>("Todos")
  const [searchQuery, setSearchQuery] = useState("")
  const [attractions, setAttractions] = useState<Attraction[]>([])
  const [meta, setMeta] = useState<PageMeta>(EMPTY_META)
  const [currentPage, setCurrentPage] = useState(1)
  const [perPage, setPerPage] = useState<number>(DEFAULT_PER_PAGE)
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const router = useRouter()
  const listRef = useRef<HTMLDivElement>(null)

  const { showAlert } = useAlert()

  const scrollToList = () => {
    listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  const debouncedSearch = useDebouncedValue(searchQuery, 400)

  // Pool aleatorio: sin búsqueda ni filtro se muestra todo mezclado (igual que
  // servicios culturales y guías). Se (re)mezcla al entrar; paginar o cambiar
  // perPage solo rebana el mismo pool (no remezcla).
  const poolActivo = !debouncedSearch.trim() && activeCategory === "Todos"
  const [pool, setPool] = useState<Attraction[]>([])

  const mapItem = (item: TourismItem): Attraction => {
    const raw = item as unknown as BackendAtractivo
    const direccion =
      typeof raw.direccion === "object" && raw.direccion
        ? raw.direccion.direccion
        : "Sogamoso, Boyacá"
    const imageUrl = coverImage(item as unknown as Record<string, unknown>)
      || "https://images.unsplash.com/photo-1590001155093-a3c66ab0c3ff?q=80&w=800"
    return {
      id: raw.id_atractivo_turistico,
      title: raw.nombre,
      description: raw.descripcion || "Sin descripción disponible.",
      image: imageUrl,
      category: (raw.tipo as unknown as string) || "Patrimonio",
      distance: direccion,
      duration: raw.horario || "Horario flexible",
      featured: false,
    }
  }

  useEffect(() => {
    if (!poolActivo) {
      setPool([])
      return
    }
    let cancelled = false
    const cargarPool = async () => {
      try {
        setIsLoading(true)
        setError(null)
        setAttractions([])
        setMeta(EMPTY_META)
        const all = await fetchAllTourism()
        if (cancelled) return
        // Fisher-Yates
        const mezclados = [...all]
        for (let i = mezclados.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1))
          ;[mezclados[i], mezclados[j]] = [mezclados[j], mezclados[i]]
        }
        setPool(mezclados.map(mapItem))
        setCurrentPage((prev) => (prev === 1 ? prev : 1))
      } catch (error) {
        if (!cancelled) {
          setPool([])
          console.error("Error al obtener los atractivos:", error)
          setError("No se pudieron cargar los datos del servidor.")
          showAlert("error", "Error de conexión", "No se pudieron cargar los datos del servidor.")
        }
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }
    void cargarPool()
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [poolActivo, debouncedSearch, activeCategory])

  const handleNavigateToDetail = (id: number | string) => {
    router.push(`${ROUTES.atractivos}/${id}`)
  }

  // Contrato B: 1 query paginada por cambio (?search=&tipo=&page=&per_page=).
  // El back filtra en nombre/descripcion + tipo exacto ANTES del paginate().
  // Con pool aleatorio activo solo se rebana por página.
  useEffect(() => {
    if (poolActivo) {
      if (pool.length === 0) return
      setAttractions(pool.slice((currentPage - 1) * perPage, currentPage * perPage))
      setMeta({
        current_page: currentPage,
        per_page: perPage,
        total: pool.length,
        last_page: Math.max(1, Math.ceil(pool.length / perPage)),
      })
      return
    }
    let cancelled = false
    const fetchAtractivos = async () => {
      try {
        setIsLoading(true)
        setError(null)
        const paged = await getTourismPage({
          page: currentPage,
          perPage,
          search: debouncedSearch,
          tipo: activeCategory === "Todos" ? undefined : activeCategory,
        })

        if (cancelled) return
        const mappedData: Attraction[] = (paged.data || []).map(mapItem)

        setAttractions(mappedData)
        setMeta(paged.meta)
      } catch (error) {
        if (cancelled) return
        console.error("Error al obtener los atractivos:", error)
        setError("No se pudieron cargar los datos del servidor.")
        showAlert("error", "Error de conexión", "No se pudieron cargar los datos del servidor.")
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    fetchAtractivos()
    return () => { cancelled = true }
  }, [currentPage, perPage, debouncedSearch, activeCategory, showAlert, poolActivo, pool])

  const handlePageChange = (page: number) => {
    setCurrentPage(page)
    scrollToList()
  }

  const handlePerPageChange = (n: number) => {
    setPerPage(n)
    setCurrentPage(1)
    scrollToList()
  }

  // Al cambiar search (debounced) o filtro exacto → page=1 + scroll arriba.
  useEffect(() => {
    setCurrentPage(1)
  }, [debouncedSearch, activeCategory])

  // Sin filtro en cliente: el back ya filtró (search + tipo) antes del paginate().
  const filteredAttractions = attractions

  return (
    <section
      className="relative min-h-screen bg-gray-50 py-28"
      aria-labelledby="attractions-title"
    >

      {/* =====================================================
          DECORACIÓN DE FONDO
      ====================================================== */}

      <div
        className="pointer-events-none absolute right-0 top-0 overflow-hidden opacity-[0.025]"
        aria-hidden="true"
      >
        <MuiscaSunIcon className="h-72 w-72 text-[#6b1d1d]" />
      </div>


      {/* =====================================================
          CONTENEDOR PRINCIPAL
      ====================================================== */}

      <div className="mx-auto max-w-[1650px] px-4 sm:px-6 lg:px-6">

        {/* ===================================================
            ENCABEZADO
        ==================================================== */}
        <section className="relative mb-7 overflow-hidden rounded-3xl bg-[#6b1d1d] px-5 py-7 text-white shadow-lg sm:px-10 sm:py-10">
          {/* Decoración */}
          <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-white/5" />
          <div className="pointer-events-none absolute -bottom-24 -left-20 h-56 w-56 rounded-full bg-[#c9a227]/10" />
          <div className="relative z-10 max-w-4xl">

            {/* Marca */}
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 backdrop-blur-sm">
              <MuiscaSunIcon className="h-4 w-4 text-[#e1bd45]" />
              <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-white/90 sm:text-xs sm:tracking-[0.18em]"> Sogamoso · Ciudad del Sol </span>
            </div>

            {/* Título */}
            <h1 className="max-w-3xl break-words text-3xl font-bold leading-tight tracking-tight sm:text-4xl lg:text-5xl"> Atractivos turísticos
              <span className="block text-[#e1bd45]"> de Sogamoso </span>

            </h1>

            {/* Descripción */}
            <p className="mt-4 max-w-4xl text-sm leading-relaxed text-white/80 sm:text-base">
              Descubre la riqueza histórica, natural y
            arqueológica de Sogamoso y sus
            principales lugares de interés.
            </p>
          </div>
        </section>


        {/* ===================================================
            CONTENIDO PRINCIPAL
        ==================================================== */}

        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[230px_minmax(0,1fr)] xl:grid-cols-[245px_minmax(0,1fr)]">


          {/* SIDEBAR / FILTROS */}
          <aside className="min-w-0 rounded-2xl border border-gray-200 bg-white shadow-sm lg:sticky lg:top-24">

            {/* Encabezado */}
            <div className="hidden border-b border-gray-100 px-4 py-4 lg:block">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#6b1d1d]/10">
                  <SlidersHorizontal className="h-4 w-4 text-[#6b1d1d]" />
                </div>
                <div>

                  <h2 className="text-sm font-semibold text-gray-900">
                    Explorar
                  </h2>
                  <p className="text-[11px] text-gray-500">
                    Encuentra lo que buscas
                  </p>
                </div>
              </div>
            </div>

            {/* Filtros */}
            <div className="p-3 lg:p-4">

              {/* BUSCADOR */}
              <div className="mb-3 lg:mb-5">
                <label className="mb-2 hidden text-xs font-semibold uppercase tracking-wide text-gray-500 lg:block">
                  Buscar
                </label>

                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />

                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Nombre del atractivo..."
                    className="
                      h-9
                      lg:h-10
                      w-full
                      rounded-lg
                      border
                      border-gray-200
                      bg-gray-50
                      pl-9
                      pr-3
                      text-sm
                      outline-none
                      transition
                      placeholder:text-gray-400
                      focus:border-[#6b1d1d]
                      focus:bg-white
                      focus:ring-2
                      focus:ring-[#6b1d1d]/10
                    "
                  />

                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      className="
                        absolute
                        right-2
                        top-1/2
                        flex
                        h-6
                        w-6
                        -translate-y-1/2
                        items-center
                        justify-center
                        rounded-md
                        text-gray-400
                        hover:bg-gray-200
                        hover:text-gray-700
                      "
                      aria-label="Limpiar búsqueda"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* CATEGORÍAS */}
              <div>

                <p className="mb-2 hidden text-xs font-semibold uppercase tracking-wide text-gray-500 lg:block">
                  Categoría
                </p>

                <div className="-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-1 lg:mx-0 lg:block lg:space-y-1 lg:overflow-visible lg:px-0 lg:pb-0">

                  {categories.filter((category) => category !== "Todos").map((category) => (
                    <button
                      key={category}
                      type="button"
                      onClick={() =>
                        setActiveCategory((prev) => (prev === category ? "Todos" : category))
                      }
                      className={`flex shrink-0 items-center justify-center whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-all lg:w-full lg:justify-between lg:rounded-lg lg:px-3 lg:py-2 lg:text-left lg:text-sm ${
                        activeCategory === category
                          ? "bg-[#6b1d1d] text-white shadow-sm"
                          : "text-gray-600 hover:bg-gray-50 hover:text-[#6b1d1d]"
                      }`}
                    >
                      <span>{category}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </aside>


          {/* =================================================
              RESULTADOS
          ================================================== */}

          <div className="min-w-0" ref={listRef}>

            {/* ENCABEZADO DE RESULTADOS */}
            <div className="mb-6">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>

                  <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-[#6b1d1d]">
                    Explora Sogamoso
                  </p>


                  <h3 className="text-xl font-bold tracking-tight text-gray-900 sm:text-2xl">
                    Lugares para descubrir
                  </h3>


                  <p className="mt-1 text-sm text-gray-500">
                    {meta.total}{" "}
                    {meta.total === 1
                      ? "atractivo disponible"
                      : "atractivos disponibles"}
                  </p>
                </div>

                <PerPageSelector value={perPage} onChange={handlePerPageChange} disabled={isLoading} />

              </div>

            </div>


            {/* =================================================
                ESTADO DE CARGA
            ================================================== */}

            {isLoading ? (

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">

                {Array.from({ length: perPage > 8 ? 8 : perPage }).map((_, n) => (

                  <div
                    key={n}
                    className="overflow-hidden rounded-2xl bg-white shadow-sm"
                  >

                    {/* IMAGEN */}

                    <div className="h-[300px] animate-pulse bg-gray-200 sm:h-80" />
                  </div>

                ))}
              </div>
            ) : error ? (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center text-sm text-red-700">
                {error}
              </div>
            ) : filteredAttractions.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-16 text-center">
                <p className="text-base font-semibold text-gray-900">No se encontraron resultados</p>
                <p className="mx-auto mt-1.5 max-w-md text-sm text-gray-500">Intenta cambiar la búsqueda o la categoría.</p>
              </div>
            ) : (

              /* =================================================
                 TARJETAS (página actual del servidor)
              ================================================== */
              <>
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">

                  {filteredAttractions.map(
                    (attraction) => (

                      <div
                        key={attraction.id}
                        className="group min-w-0"
                      >

                        <AttractionCard
                          attraction={attraction}
                          onLearnMore={() =>
                            handleNavigateToDetail(
                              attraction.id
                            )
                          }
                        />

                      </div>

                    )
                  )}

                </div>

                <div className="mt-6 overflow-hidden rounded-2xl border border-gray-200 bg-white">
                  <Paginator meta={meta} onPage={handlePageChange} disabled={isLoading} />
                </div>
              </>

            )}

          </div>

        </div>

      </div>

    </section>
  )
}