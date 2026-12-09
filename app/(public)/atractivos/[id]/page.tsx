"use client"

import { useEffect, useState, useMemo } from "react"
import Link from "next/link"
import { galleryImages, coverImage } from "@/lib/cover-image"
import { apiUrl } from "@/lib/api"
import { useParams } from "next/navigation"
import {
  MapPin,
  Clock,
  Phone,
  Globe,
  ArrowLeft,
  DollarSign,
  Instagram,
  Facebook,
  MessageCircle,
  Share2,
  Navigation,
  Heart,
  Info,
  ChevronRight,
  Sparkles,
  Tag,
  ExternalLink,
  AlertTriangle,
  Expand,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ImageGallery } from "../../image-gallery"
import { ImageLightbox } from "@/components/image-lightbox"
import { DetailSkeleton } from "../../detail-skeleton"
import ShareModal from "@/components/share-section"
import { AttractionCard } from "@/app/(public)/atractivos/attraction-card"
import { cn } from "@/lib/utils"
import { MuiscaSunIcon } from "@/components/icon-sol"
import { extractCoords, extractDireccionTexto } from "@/lib/coordenadas"
import type { Attraction } from "@/app/(public)/atractivos/types.tsx"

export default function AtractivoDetailPage() {
  const params = useParams()
  const id = params?.id ? String(params.id) : null
  const [atractivo, setAtractivo] = useState<any>(null)
  const [allAtractivos, setAllAtractivos] = useState<Attraction[]>([])
  const [cargando, setCargando] = useState(true)
  const [shareOpen, setShareOpen] = useState(false)
  const [isLiked, setIsLiked] = useState(false)
  const [posterOpen, setPosterOpen] = useState(false)
  const [showInfoAlert, setShowInfoAlert] = useState(false)
  const relatedAtractivos = useMemo(() => {
    if (!atractivo || !allAtractivos.length) return []
    const sameType = allAtractivos.filter((a) => String(a.id) !== String(id) && a.category === atractivo.tipo)
    if (sameType.length >= 4) return sameType.slice(0, 4)
    const others = allAtractivos.filter((a) => String(a.id) !== String(id) && a.category !== atractivo.tipo)
    return [...sameType, ...others].slice(0, 4)
  }, [atractivo, allAtractivos, id])

  // Ubicación para Google Maps - con latitud/longitud si están disponibles
  // (top-level o direccion.{latitud,longitud}). Con coords: pin exacto; sin: texto.
  const direccionTexto = extractDireccionTexto(atractivo, "Sogamoso, Boyacá")
  const ubicacionBusqueda = useMemo(() => {
    if (!atractivo) return "Sogamoso, Boyacá"
    return direccionTexto?.trim()
      ? `${atractivo.nombre}, ${direccionTexto}, Sogamoso, Boyacá`
      : `${atractivo.nombre || "Sogamoso"}, Boyacá`
  }, [atractivo, direccionTexto])

  const coordsDetalle = useMemo(() => extractCoords(atractivo), [atractivo])
  const hasCoords = coordsDetalle !== null
  const mapaEmbedUrl = useMemo(() => {
    if (!atractivo) return ""
    if (coordsDetalle) {
      return `https://www.google.com/maps?q=${coordsDetalle.lat},${coordsDetalle.lng}&z=17&hl=es&output=embed`
    }
    return `https://www.google.com/maps?q=${encodeURIComponent(ubicacionBusqueda)}&output=embed`
  }, [atractivo, coordsDetalle, ubicacionBusqueda])
  const comoLlegarUrl = hasCoords && coordsDetalle
    ? `https://www.google.com/maps/dir/?api=1&destination=${coordsDetalle.lat},${coordsDetalle.lng}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ubicacionBusqueda)}`

  useEffect(() => {
    if (!id) return

    const fetchAll = async () => {
      try {
        setCargando(true)
        const [resOne, resAll] = await Promise.all([
          fetch(apiUrl(`tourism/${id}`)),
          fetch(apiUrl("tourism")),
        ])

        if (!resOne.ok) throw new Error("No se pudo cargar el atractivo")

        const result = await resOne.json()
        const data = result.data || result

        // Galería: fotos[] + url_foto (portada) inyectada si no viene en fotos[].
        let fotosFormateadas = galleryImages(data, `Fotografia de ${data.nombre}`)

        if (fotosFormateadas.length === 0) {
          fotosFormateadas = [{
            id: 1,
            url: "https://images.unsplash.com/photo-1590001155093-a3c66ab0c3ff?q=80&w=1200",
            alt: "Imagen por defecto",
            is_portada: true,
          }]
        }

        const listaRedes = data.redes_sociales || data.redesSociales || []
        const redInstagram = listaRedes.find((r: any) => r.nombre?.toLowerCase().includes("instagram"))
        const redFacebook = listaRedes.find((r: any) => r.nombre?.toLowerCase().includes("facebook"))
        const redWeb = listaRedes.find((r: any) => r.nombre?.toLowerCase().includes("web") || r.nombre?.toLowerCase().includes("sitio"))

        const coordsApi = extractCoords(data)
        setAtractivo({
          ...data,
          latitud: coordsApi?.lat ?? data.latitud ?? data.lat ?? null,
          longitud: coordsApi?.lng ?? data.longitud ?? data.lng ?? null,
          fotos: fotosFormateadas,
          direccion: extractDireccionTexto(data, "Sogamoso, Boyaca"),
          tipo: data.tipo || "Patrimonio",
          precio: data.precio || "Entrada libre",
          horario: data.horario || "Consultar",
          instagram: redInstagram?.pivot?.url || data.instagram,
          facebook: redFacebook?.pivot?.url || data.facebook,
          web: redWeb?.pivot?.url || data.web || data.website,
        })

        if (resAll.ok) {
          const jsonAll = await resAll.json()
          if (jsonAll.success && jsonAll.data) {
            const mapped: Attraction[] = jsonAll.data.map((item: any) => {
              // Portada: url_foto (top-level) > foto is_portada > fotos[0].
              const image = coverImage(item)
                || "https://images.unsplash.com/photo-1590001155093-a3c66ab0c3ff?q=80&w=800"
              return {
                id: item.id_atractivo_turistico,
                title: item.nombre,
                description: item.descripcion || "",
                image,
                category: item.tipo || "Patrimonio",
                distance: item.direccion?.direccion || "Sogamoso, Boyaca",
                duration: item.horario || "Horario flexible",
                featured: false,
              }
            })
            setAllAtractivos(mapped)
          }
        }
      } catch (error) {
        console.error(error)
        setAtractivo(null)
      } finally {
        setCargando(false)
      }
    }

    fetchAll()
  }, [id])

  if (cargando) return <DetailSkeleton />

  if (!atractivo) return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-6 pt-24 text-center">
      <div className="max-w-md rounded-3xl bg-white p-8 shadow-xl border border-gray-100">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-600">
          <AlertTriangle className="h-7 w-7" />
        </div>
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Atractivo no encontrado</h1>
        <p className="text-sm text-gray-600 mb-6">El atractivo turistico que buscas no existe o ha sido eliminado.</p>
        <Button asChild className="w-full bg-[#6b1d1d] hover:bg-[#8b2d2d] text-white">
          <Link href="/atractivos">
            <ArrowLeft className="mr-2 h-4 w-4" />Volver a Atractivos
          </Link>
        </Button>
      </div>
    </div>
  )

  const portadaFoto = atractivo.fotos.find((f: any) => f.is_portada) || atractivo.fotos[0]
  const FALLBACK_POSTER = "https://images.unsplash.com/photo-1590001155093-a3c66ab0c3ff?q=80&w=1200"
  const posterImage = portadaFoto?.url || FALLBACK_POSTER
  const handlePosterError = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget
    if (img.dataset.fbk || img.src === FALLBACK_POSTER) return
    img.dataset.fbk = "1"
    img.src = FALLBACK_POSTER
  }

  return (
    <div className="min-h-screen overflow-x-clip bg-white">
      {/* SECCIÓN HERO / PORTADA PRINCIPAL */}
      <section className="relative min-h-[620px] w-full overflow-hidden bg-black text-white pt-24 pb-12 lg:min-h-[680px]">

        {/* Fondo dinámico basado en el cartel del atractivo */}
        <div className="absolute inset-0 z-0 overflow-hidden bg-neutral-900">
          {/* Imagen ampliada para crear el ambiente de color */}
          <img
            src={posterImage}
            alt=""
            aria-hidden="true"
            onError={handlePosterError}
            className="absolute inset-0 h-full w-full scale-110 object-cover blur-2xl opacity-100"
          />

          {/* Oscurecimiento moderado, sin ocultar los colores */}
          <div className="absolute inset-0 bg-black/60" />

          {/* Viñeta suave para mejorar la lectura */}
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_0%,rgba(0,0,0,0.25)_100%)]" />

          {/* Protección adicional detrás del contenido */}
          <div className="absolute inset-0 bg-gradient-to-r from-black/25 via-black/10 to-black/25" />
        </div>

        <div className="relative z-10 mx-auto max-w-[1600px] px-4 sm:px-6 lg:px-8">
          <nav className="mb-6 flex items-center gap-2 overflow-x-auto whitespace-nowrap pb-1 text-xs font-medium text-white/70 [scrollbar-width:none] *:shrink-0 [&::-webkit-scrollbar]:hidden">
            <Link href="/" className="hover:text-white transition-colors">Inicio</Link>
            <ChevronRight className="h-3.5 w-3.5 text-white/40" />
            <Link href="/atractivos" className="hover:text-white transition-colors">Atractivos Turisticos</Link>
            <ChevronRight className="h-3.5 w-3.5 text-white/40" />
            <span className="truncate max-w-[200px] text-[#e1bd45]">{atractivo.nombre}</span>
          </nav>

          <div className="grid items-center gap-8 translate-y-4 lg:translate-y-12 lg:grid-cols-[480px_1fr] xl:grid-cols-[520px_1fr]">
            <div className="flex flex-col items-center lg:items-start">
              <button
                type="button"
                onClick={() => setPosterOpen(true)}
                aria-label={`Ver foto de ${atractivo.nombre} en grande`}
                className="group relative aspect-[4/3] w-full max-w-[480px] cursor-zoom-in overflow-hidden rounded-2xl border-2 border-white/20 shadow-2xl shadow-black/80 transition-transform duration-500 hover:scale-[1.02]"
              >
                <img
                  src={posterImage}
                  alt={atractivo.nombre}
                  onError={handlePosterError}
                  className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-80" />
                <div className="absolute top-4 right-4 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white opacity-0 backdrop-blur-md transition-opacity group-hover:opacity-100">
                  <Expand className="h-4 w-4" />
                </div>
                <div className="absolute bottom-4 left-4 right-4 text-center">
                  <span className="inline-block rounded-full bg-white/20 backdrop-blur-md px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-white border border-white/30">
                    {atractivo.tipo}
                  </span>
                </div>
              </button>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                {atractivo.instagram && (
                  <a
                    href={atractivo.instagram.startsWith("http") ? atractivo.instagram : `https://instagram.com/${atractivo.instagram.replace("@", "")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Instagram"
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-black/50 text-white backdrop-blur-md transition-all duration-300 hover:scale-110 hover:bg-white/20 active:scale-95"
                  >
                    <Instagram className="h-5 w-5" />
                  </a>
                )}
                {atractivo.facebook && (
                  <a
                    href={atractivo.facebook.startsWith("http") ? atractivo.facebook : `https://facebook.com/${atractivo.facebook}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Facebook"
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-black/50 text-white backdrop-blur-md transition-all duration-300 hover:scale-110 hover:bg-white/20 active:scale-95"
                  >
                    <Facebook className="h-5 w-5" />
                  </a>
                )}
                {atractivo.web && (
                  <a
                    href={atractivo.web.startsWith("http") ? atractivo.web : `https://${atractivo.web}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Sitio web"
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-black/50 text-white backdrop-blur-md transition-all duration-300 hover:scale-110 hover:bg-white/20 active:scale-95"
                  >
                    <Globe className="h-5 w-5" />
                  </a>
                )}
                {atractivo.telefono && (
                  <a
                    href={`tel:+57${atractivo.telefono}`}
                    aria-label="Llamar"
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-black/50 text-white backdrop-blur-md transition-all duration-300 hover:scale-110 hover:bg-white/20 active:scale-95"
                  >
                    <Phone className="h-5 w-5" />
                  </a>
                )}
                {atractivo.whatsapp && (
                  <a
                    href={`https://wa.me/57${atractivo.whatsapp}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="WhatsApp"
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-black/50 text-green-400 backdrop-blur-md transition-all duration-300 hover:scale-110 hover:bg-white/20 active:scale-95"
                  >
                    <MessageCircle className="h-5 w-5" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setShareOpen(true)}
                  aria-label="Compartir"
                  className="flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-black/50 text-white backdrop-blur-md transition-all duration-300 hover:scale-110 hover:bg-white/20 active:scale-95"
                >
                  <Share2 className="h-5 w-5" />
                </button>
              </div>
            </div>
            <div className="flex flex-col items-start space-y-6">
              <div className="flex flex-wrap items-center justify-between w-full gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-black/40 px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-white backdrop-blur-md shadow-sm">
                    <Sparkles className="h-3.5 w-3.5 text-[#e1bd45]" />
                    <span>{atractivo.tipo}</span>
                  </div>
                  <div className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-black/40 px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-white backdrop-blur-md shadow-sm">
                    <span className={cn("h-2 w-2 rounded-full", (atractivo.precio || "").toLowerCase().includes("libre") ? "bg-emerald-400" : "bg-amber-400")} />
                    <span>{(atractivo.precio || "").toLowerCase().includes("libre") ? "Entrada libre" : "Tarifas disponibles"}</span>
                  </div>
                </div>
                <div className="rounded-full border border-white/30 bg-black/50 px-4 py-1.5 text-xs font-black uppercase tracking-widest text-white backdrop-blur-md">
                  SOGAMOSO
                </div>
              </div>
              <div className="flex items-center gap-3">
                <h1 className="break-words text-3xl font-black uppercase tracking-tight text-white [overflow-wrap:anywhere] sm:text-5xl lg:text-6xl leading-none drop-shadow-md">
                  {atractivo.nombre}
                </h1>
              </div>
              <div className="flex items-center gap-2.5 text-sm sm:text-base font-bold uppercase tracking-wide text-white/90">
                <MapPin className="h-5 w-5 text-[#e1bd45] shrink-0" />
                <span className="line-clamp-2">{atractivo.direccion || "SOGAMOSO, BOYACA"}</span>
              </div>

              {/* WIDGET / TICKET DE FECHA Y HORA */}
              <div className="inline-flex max-w-full flex-wrap items-center gap-4 rounded-2xl border border-white/20 bg-white/10 p-3 sm:p-4 backdrop-blur-xl shadow-2xl">
                <div className="flex h-14 w-14 flex-col items-center justify-center rounded-xl bg-[#1e293b] border border-white/15 text-white shadow-inner shrink-0">
                  <Clock className="h-6 w-6 text-blue-300" />
                </div>
                <div className="flex flex-col pr-2">
                  <span className="text-sm sm:text-base font-bold text-white">Horario de visita</span>
                  <span className="text-xs text-white/80 font-medium line-clamp-2 max-w-[220px]">{atractivo.horario}</span>
                </div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0f172a] border border-white/15 text-[#e1bd45] shrink-0">
                  <DollarSign className="h-5 w-5" />
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => window.open(comoLlegarUrl, "_blank")}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#6b1d1d] hover:bg-[#8b2d2d] px-5 py-2.5 text-xs sm:text-sm font-semibold uppercase tracking-wider text-white shadow-lg transition-all duration-300 hover:scale-105"
                >
                  <Navigation className="h-4 w-4" />Como Llegar
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CONTENIDO INFERIOR: DESCRIPCIÓN, FICHA TÉCNICA, GALERÍA Y GOOGLE MAPS */}
      <main className="mx-auto max-w-[1600px] px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid min-w-0 gap-10 lg:grid-cols-[1fr_380px]">
          <div className="min-w-0 space-y-12">

            {/* SECCIÓN GALERÍA FOTOGRÁFICA */}
            <section className="rounded-3xl border border-gray-100 bg-white p-6 sm:p-8 shadow-sm">
              <div className="mb-4 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#6b1d1d]">
                <Sparkles className="h-4 w-4 text-[#e1bd45]" />
                <span>Galeria fotografica</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-gray-900 mb-6">Fotos del Lugar</h2>
              <ImageGallery images={atractivo.fotos} nombre={atractivo.nombre} />
            </section>


            {/* SECCIÓN DESCRIPCIÓN */}
            <section className="rounded-3xl border border-gray-100 bg-white p-6 sm:p-8 shadow-sm">
              <div className="mb-4 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#6b1d1d]">
                <MuiscaSunIcon className="h-4 w-4 text-[#e1bd45]" />
                <span>Acerca de este lugar</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-gray-900 mb-6">Descripcion</h2>
              <div className="prose prose-gray max-w-none break-words text-base leading-relaxed text-gray-700 [overflow-wrap:anywhere] whitespace-pre-line">
                {atractivo.descripcion || "Este atractivo turistico no cuenta con una descripcion detallada en este momento."}
              </div>
            </section>

            {/* SECCIÓN HORARIOS Y TARIFAS */}
            <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
                <div className="mb-4 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#6b1d1d]">
                  <Clock className="h-4 w-4 text-[#e1bd45]" />
                  <span>Horario de atencion</span>
                </div>
                <p className="break-words text-gray-700 leading-relaxed [overflow-wrap:anywhere] whitespace-pre-line">{atractivo.horario}</p>
              </div>
              <div className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
                <div className="mb-4 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#6b1d1d]">
                  <DollarSign className="h-4 w-4 text-[#e1bd45]" />
                  <span>Tarifas y precios</span>
                </div>
                <p className="break-words text-gray-700 leading-relaxed [overflow-wrap:anywhere] whitespace-pre-line">{atractivo.precio}</p>
              </div>
            </section>



            {/* SECCIÓN UBICACIÓN / GOOGLE MAPS */}
            <section className="min-w-0 rounded-3xl border border-gray-100 bg-white p-6 sm:p-8 shadow-sm">
              <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="inline-flex min-w-0 flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#6b1d1d]">
                  <MapPin className="h-4 w-4 text-[#e1bd45]" />
                  <span>Ubicacion</span>
                  {hasCoords && coordsDetalle && (
                    <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold normal-case tracking-normal text-emerald-700">
                      Ubicación exacta · {coordsDetalle.lat}, {coordsDetalle.lng}
                    </span>
                  )}
                  {!hasCoords && (
                    <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-semibold normal-case tracking-normal text-amber-700">
                      Ubicación aproximada
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => window.open(comoLlegarUrl, "_blank")}
                  className="inline-flex items-center gap-2 self-start rounded-xl border border-gray-200 bg-gray-50 px-4 py-2 text-xs font-semibold text-gray-800 transition-all hover:bg-[#6b1d1d] hover:text-white sm:self-auto"
                >
                  <ExternalLink className="h-4 w-4" />Abrir en Google Maps
                </button>
              </div>
              <div className="overflow-hidden rounded-2xl border border-gray-200 shadow-inner h-[280px] sm:h-[380px] w-full">
                <iframe
                  title={`Ubicacion de ${atractivo.nombre}`}
                  width="100%"
                  height="100%"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  src={mapaEmbedUrl}
                  className="w-full h-full border-0"
                />
              </div>
            </section>
          </div>

          {/* FICHA TÉCNICA LATERAL (SIDEBAR) */}
          <aside className="min-w-0 space-y-6">
            <div className="sticky top-28 space-y-6">
              <div className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
                <div className="mb-4 flex items-center justify-between border-b border-gray-100 pb-4">
                  <h3 className="text-lg font-bold text-gray-900">Detalles del Atractivo</h3>
                  <Badge className="bg-[#6b1d1d] text-white">{atractivo.tipo}</Badge>
                </div>
                <div className="space-y-4">
                  <InfoItem icon={<MapPin className="h-4 w-4 text-[#e1bd45]" />} label="Direccion" value={atractivo.direccion} />
                  <InfoItem icon={<Clock className="h-4 w-4 text-[#e1bd45]" />} label="Horario" value={atractivo.horario} />
                  <InfoItem icon={<DollarSign className="h-4 w-4 text-emerald-600" />} label="Tarifas" value={atractivo.precio} />
                  {atractivo.telefono && <InfoItem icon={<Phone className="h-4 w-4 text-blue-600" />} label="Telefono" value={atractivo.telefono} />}
                </div>
                {(atractivo.instagram || atractivo.facebook || atractivo.whatsapp || atractivo.web) && (
                  <div className="mt-6 pt-4 border-t border-gray-100">
                    <p className="text-xs font-medium text-gray-500 mb-3 uppercase tracking-wider">Redes sociales</p>
                    <div className="flex gap-3">
                      {atractivo.instagram && (
                        <a
                          href={atractivo.instagram.startsWith("http") ? atractivo.instagram : `https://instagram.com/${atractivo.instagram.replace("@", "")}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-500 via-pink-500 to-orange-400 flex items-center justify-center hover:scale-110 transition-all duration-300 shadow-sm"
                        >
                          <Instagram className="h-4 w-4 text-white" />
                        </a>
                      )}
                      {atractivo.facebook && (
                        <a
                          href={atractivo.facebook.startsWith("http") ? atractivo.facebook : `https://facebook.com/${atractivo.facebook}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-10 h-10 rounded-full bg-[#1877F2] flex items-center justify-center hover:scale-110 transition-all duration-300 shadow-sm"
                        >
                          <Facebook className="h-4 w-4 text-white" />
                        </a>
                      )}
                      {atractivo.web && (
                        <a
                          href={
                            atractivo.web.startsWith("http")
                              ? atractivo.web
                              : `https://${atractivo.web}`
                          }
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="Visitar sitio web"
                          title="Sitio web"
                          className="w-10 h-10 rounded-full bg-indigo-600 flex items-center justify-center hover:scale-110 transition-all duration-300 shadow-sm"
                        >
                          <Globe className="h-4 w-4 text-white" />
                        </a>
                      )}
                      {atractivo.whatsapp && (
                        <a
                          href={`https://wa.me/57${atractivo.whatsapp}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-10 h-10 rounded-full bg-green-500 flex items-center justify-center hover:scale-110 transition-all duration-300 shadow-sm"
                        >
                          <MessageCircle className="h-4 w-4 text-white" />
                        </a>
                      )}
                    </div>
                  </div>
                )}
                <div className="mt-6 pt-4 border-t border-gray-100 flex flex-col gap-2.5">
                  <Button onClick={() => setShareOpen(true)} variant="outline" className="w-full rounded-xl gap-2 border-gray-200">
                    <Share2 className="h-4 w-4" />Compartir este lugar
                  </Button>
                </div>
              </div>
            </div>
          </aside>
        </div>

        {/* ATRACTIVOS RELACIONADOS */}
        {relatedAtractivos.length > 0 && (
          <section className="mt-24 border-t border-gray-200 pt-16">
            <div className="mb-8 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <div>
                <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-[#6b1d1d]/15 bg-[#6b1d1d]/5 px-3 py-1">
                  <Tag className="h-3.5 w-3.5 text-[#6b1d1d]" />
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#6b1d1d]">Categoria: {atractivo.tipo}</span>
                </div>
                <h2 className="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">Mas atractivos que puedes visitar</h2>
                <p className="mt-1 text-sm text-gray-600">Descubre otros lugares turisticos de Sogamoso que podrian interesarte</p>
              </div>
              <Button asChild variant="ghost" className="self-start sm:self-auto text-[#6b1d1d] hover:text-[#8b2d2d]">
                <Link href="/atractivos" className="gap-1.5 font-semibold">
                  Ver todos los atractivos<ChevronRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {relatedAtractivos.map((rel) => (
                <AttractionCard
                  key={rel.id}
                  attraction={rel}
                  onLearnMore={() => window.location.assign(`/atractivos/${rel.id}`)}
                />
              ))}
            </div>
          </section>
        )}
      </main>

      <ShareModal
        isOpen={shareOpen}
        onClose={() => setShareOpen(false)}
        shareUrl={typeof window !== "undefined" ? window.location.href : ""}
        title={atractivo.nombre}
        message={atractivo.descripcion || `Descubre ${atractivo.nombre} en Sogamoso`}
      />

      {posterOpen && (
        <ImageLightbox
          images={[{ url: posterImage, alt: atractivo.nombre }]}
          title={atractivo.nombre}
          onClose={() => setPosterOpen(false)}
        />
      )}
    </div>
  )
}

function InfoItem({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  if (!value) return null
  return (
    <div className="flex items-start gap-3 rounded-2xl bg-gray-50/80 p-3.5 transition-colors hover:bg-gray-100/80">
      <div className="mt-0.5 shrink-0">{icon}</div>
      <div className="min-w-0">
        <p className="text-xs font-medium text-gray-500">{label}</p>
        <p className="mt-0.5 text-sm font-semibold text-gray-900 break-words">{value}</p>
      </div>
    </div>
  )
}