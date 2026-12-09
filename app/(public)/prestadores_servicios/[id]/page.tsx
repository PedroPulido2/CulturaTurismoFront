"use client"

import { useEffect, useState, useMemo } from "react"
import Link from "next/link"
import { galleryImages } from "@/lib/cover-image"
import { gdriveUrl } from "@/lib/events"
import { apiUrl } from "@/lib/api"
import { useParams, useSearchParams } from "next/navigation"
import {
  MapPin, Clock, Phone, Globe, ArrowLeft, Instagram, Facebook, MessageCircle, Navigation,
  Mail, Building2, UtensilsCrossed, Briefcase, BedDouble, Users, Car, PawPrint, Accessibility,
  ShieldCheck, ChefHat, Utensils, MapPinned, Share2, Heart, Info, ChevronRight, Sparkles,
  Tag, ExternalLink, AlertTriangle, UserRound, Languages, Award, Expand,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ImageGallery } from "../../image-gallery"
import { ImageLightbox } from "@/components/image-lightbox"
import { DetailSkeleton } from "../../detail-skeleton"
import ShareModal from "@/components/share-section"
import { ProviderCard, fotoGuiaPorGenero, type Provider, type ProviderCategory } from "@/app/(public)/prestadores_servicios/provider-card"
import { cn } from "@/lib/utils"
import { extractCoords, extractDireccionTexto } from "@/lib/coordenadas"
import { normalizeSocialUrl } from "@/lib/redes-sociales"
import { MuiscaSunIcon } from "@/components/icon-sol"

const categoriaConfig: Record<string, { label: string; color: string; icon: React.ElementType }> = {
  hotel: { label: "Hotel", color: "bg-emerald-600", icon: Building2 },
  restaurante: { label: "Restaurante", color: "bg-amber-600", icon: UtensilsCrossed },
  agencia: { label: "Agencia de Viajes", color: "bg-indigo-600", icon: Briefcase },
  guia: { label: "Guía Turismo", color: "bg-[#d4a84b]", icon: UserRound },
}

export default function PrestadorDetailPage() {
  const params = useParams()
  const searchParams = useSearchParams()
  const id = params?.id ? String(params.id) : null
  const typeParam = searchParams?.get("type")?.toLowerCase()

  const [prestador, setPrestador] = useState<any>(null)
  const [allPrestadores, setAllPrestadores] = useState<Provider[]>([])
  const [cargando, setCargando] = useState(true)
  const [shareOpen, setShareOpen] = useState(false)
  const [posterOpen, setPosterOpen] = useState(false)
  const [isLiked, setIsLiked] = useState(false)
  const [showInfoAlert, setShowInfoAlert] = useState(false)

  const direccionTexto = typeof prestador?.direccion === "object"
    ? (prestador?.direccion?.direccion || "Sogamoso, Boyaca")
    : (prestador?.direccion || "Sogamoso, Boyaca")

  const ubicacionBusqueda = direccionTexto?.trim()
    ? `${prestador?.nombre}, ${direccionTexto}, Sogamoso, Boyaca`
    : `${prestador?.nombre || "Sogamoso"}, Boyaca`

  // Coordenadas para Google Maps: priorizan el pin exacto (top-level o direccion.{latitud,longitud});
  // sin coords se cae al fallback por texto (zona aproximada, sin pin exacto).
  const coordsDetalle = useMemo(() => extractCoords(prestador), [prestador])
  const hasCoords = coordsDetalle !== null
  const mapaEmbedUrl = useMemo(() => {
    if (!prestador) return ""
    if (coordsDetalle) {
      return `https://www.google.com/maps?q=${coordsDetalle.lat},${coordsDetalle.lng}&z=17&hl=es&output=embed`
    }
    return `https://www.google.com/maps?q=${encodeURIComponent(ubicacionBusqueda)}&output=embed`
  }, [prestador, coordsDetalle, ubicacionBusqueda])
  const comoLlegarUrl = hasCoords && coordsDetalle
    ? `https://www.google.com/maps/dir/?api=1&destination=${coordsDetalle.lat},${coordsDetalle.lng}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ubicacionBusqueda)}`

  useEffect(() => {
    if (!id) return
    const fetchAll = async () => {
      try {
        setCargando(true)
        const endpoints = [
          { key: "hotel", route: "hotel", frontendCat: "hotel" },
          { key: "restaurante", route: "restaurant", frontendCat: "restaurante" },
          { key: "agencia", route: "agency", frontendCat: "agencia" },
          { key: "guia", route: "guide", frontendCat: "guia" },
        ]
        let data: any = null
        let finalCategory = ""

        if (typeParam) {
          const target = endpoints.find((e) => e.frontendCat === typeParam || e.key === typeParam)
          if (target) {
            try {
              const res = await fetch(apiUrl(`${target.route}/${id}`))
              if (res.ok) {
                const result = await res.json()
                if (result.success || result.id || result.id_hotel || result.id_restaurante || result.id_agencia || result.id_guia) {
                  data = result.data || result
                  finalCategory = target.frontendCat
                }
              }
            } catch { }
          }
        }
        if (!data) {
          for (const endpoint of endpoints) {
            try {
              const res = await fetch(apiUrl(`${endpoint.route}/${id}`))
              if (res.ok) {
                const result = await res.json()
                if (result.success || result.id || result.id_hotel || result.id_restaurante || result.id_agencia || result.id_guia) {
                  data = result.data || result
                  finalCategory = endpoint.frontendCat
                  break
                }
              }
            } catch { }
          }
        }
        if (!data) { setPrestador(null); setCargando(false); return }

        // Galería: fotos[] + url_foto (portada) inyectada si no viene en fotos[].
        let fotosFormateadas = galleryImages(data, `Fotografia de ${data.nombre}`)
        if (fotosFormateadas.length === 0) {
          fotosFormateadas = [{ id: 1, url: "https://images.unsplash.com/photo-1566073771259-6a8506099945?w=1200", alt: "Imagen por defecto", is_portada: true }]
        }

        const listaRedes = data.redes_sociales || data.redesSociales || []
        const redInstagram = listaRedes.find((r: any) => r.nombre?.toLowerCase().includes("instagram"))
        const redFacebook = listaRedes.find((r: any) => r.nombre?.toLowerCase().includes("facebook"))
        const redWeb = listaRedes.find((r: any) => r.nombre?.toLowerCase().includes("web") || r.nombre?.toLowerCase().includes("sitio"))

        // Las coords pueden venir anidadas en direccion.{latitud,longitud}:
        // se exponen top-level para que el mapa use el pin exacto.
        const coordsApi = extractCoords(data)
        // Especialidades turísticas (agencias): arreglo {nombre}/string o texto legacy.
        const espRaw = Array.isArray((data as any).especialidades) ? (data as any).especialidades : []
        let espNombres = espRaw
          .map((e: any) => (typeof e === "string" ? e : e?.nombre))
          .filter((n: any) => typeof n === "string" && n.trim())
          .map((n: string) => n.trim())
        if (espNombres.length === 0 && typeof (data as any).especialidad_turistica === "string") {
          espNombres = (data as any).especialidad_turistica.split(",").map((s: string) => s.trim()).filter(Boolean)
        }
        setPrestador({
          ...data,
          latitud: coordsApi?.lat ?? data.latitud ?? data.lat ?? null,
          longitud: coordsApi?.lng ?? data.longitud ?? data.lng ?? null,
          categoria: finalCategory,
          // Los guías no tienen fotos: la vista usa credencial institucional en vez de portada
          fotos: finalCategory === "guia" ? [] : fotosFormateadas,
          direccion: extractDireccionTexto(data, "Sogamoso, Boyaca"),
          instagram: redInstagram?.pivot?.url || redInstagram?.url || data.instagram,
          facebook: redFacebook?.pivot?.url || redFacebook?.url || data.facebook,
          website: redWeb?.pivot?.url || redWeb?.url || data.website || data.web,
          // Especialidades turísticas (agencias): lista para la tarjeta de chips.
          especialidades: espNombres,
          // Campos propios de guías (API sin fotos ni dirección)
          documento: data.n_cedula ?? data.documento,
          numero_tarjeta: data.num_tarjeta_profesional ?? data.numero_tarjeta,
          genero: data.genero ?? data.sexo ?? "",
          idiomas: Array.isArray(data.idiomas)
            ? data.idiomas
            : (typeof data.idiomas === "string" && data.idiomas.trim() !== ""
              ? data.idiomas.split(",").map((s: string) => s.trim()).filter(Boolean)
              : []),
          especialidadNombre: typeof data.especialidad === "string"
            ? data.especialidad
            : (data.especialidad?.nombre ?? ""),
          disponibilidadNombre: typeof data.disponibilidad === "string"
            ? data.disponibilidad
            : (data.disponibilidad?.nombre ?? ""),
          tipoPublicoNombre: typeof data.tipo_publico === "string"
            ? data.tipo_publico
            : (data.tipo_publico?.nombre ?? data.tipoPublico?.nombre ?? ""),
        })

        try {
          // Relacionados: para guías se traen los demás guías visibles de /guide
          if (finalCategory === "guia") {
            const resGuias = await fetch(apiUrl("guide"))
            if (resGuias.ok) {
              const jsonGuias = await resGuias.json()
              if (jsonGuias.success && Array.isArray(jsonGuias.data)) {
                const mappedGuias: Provider[] = jsonGuias.data
                  .filter((g: any) => {
                    const v = g.is_visible ?? g.isvisible ?? g.isVisible
                    return v === undefined || v === true || v === 1 || v === "1"
                  })
                  .map((g: any) => ({
                    id: String(g.id_guia || g.id || ""),
                    name: g.nombre || "",
                    category: "guia" as ProviderCategory,
                    isvisible: true,
                    imageUrl: "",
                    direccion: "",
                    celular: g.celular != null ? String(g.celular) : undefined,
                    correo: g.correo || undefined,
                    numero_tarjeta: g.num_tarjeta_profesional ?? undefined,
                    genero: g.genero ?? g.sexo ?? "",
                    documento: g.n_cedula != null ? String(g.n_cedula) : undefined,
                    idiomas: typeof g.idiomas === "string"
                      ? g.idiomas.split(",").map((s: string) => s.trim()).filter(Boolean)
                      : (g.idiomas || []),
                    especialidades: typeof g.especialidad === "string"
                      ? [g.especialidad]
                      : (g.especialidad?.nombre ? [g.especialidad.nombre] : []),
                  }))
                setAllPrestadores(mappedGuias)
              }
            }
          } else {
          const resAll = await fetch(apiUrl("prestadores-turisticos"))
          if (resAll.ok) {
            const jsonAll = await resAll.json()
            if (jsonAll.success && jsonAll.data) {
              const mapped: Provider[] = jsonAll.data
                .filter((item: any) => {
                  const vis = item.isvisible !== undefined ? item.isvisible : item.isVisible
                  return vis === undefined || vis === true || vis === 1 || vis === "1"
                })
                .map((item: any) => {
                  const fotoPortada = item.fotos?.find((f: any) => f.is_portada) || item.fotos?.[0]
                  const rawCat = (item.categoria || item.category || "").toLowerCase().trim()
                  let cat: ProviderCategory = "hotel"
                  if (rawCat.includes("restauran") || item.id_restaurante) cat = "restaurante"
                  else if (rawCat.includes("agencia") || item.id_agencia) cat = "agencia"
                  else if (rawCat.includes("hotel") || item.id_hotel) cat = "hotel"
                  return {
                    ...item,
                    id: String(item.id || item.id_restaurante || item.id_hotel || item.id_agencia || ""),
                    name: item.name || item.nombre || "",
                    category: cat,
                    // Portada: url_foto (top-level) > foto is_portada > fotos[0].
                    imageUrl: gdriveUrl(item.url_foto || fotoPortada?.url_foto || item.imageUrl || ""),
                    direccion: typeof item.direccion === "object" ? item.direccion?.direccion : (item.direccion || ""),
                  }
                })
              setAllPrestadores(mapped)
            }
          }
          }
        } catch { }
      } catch (error) { console.error(error); setPrestador(null) }
      finally { setCargando(false) }
    }
    fetchAll()
  }, [id, typeParam])

  const relatedPrestadores = useMemo(() => {
    if (!prestador || !allPrestadores.length) return []
    const same = allPrestadores.filter((p) => p.id !== id && p.category === prestador.categoria)
    if (same.length >= 4) return same.slice(0, 4)
    const others = allPrestadores.filter((p) => p.id !== id && p.category !== prestador.categoria)
    return [...same, ...others].slice(0, 4)
  }, [prestador, allPrestadores, id])

  if (cargando) return <DetailSkeleton />

  if (!prestador) return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-6 pt-24 text-center">
      <div className="max-w-md rounded-3xl bg-white p-8 shadow-xl border border-gray-100">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-600"><AlertTriangle className="h-7 w-7" /></div>
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Prestador no encontrado</h1>
        <p className="text-sm text-gray-600 mb-6">El prestador de servicios que buscas no existe o ha sido eliminado.</p>
        <Button asChild className="w-full bg-[#6b1d1d] hover:bg-[#8b2d2d] text-white">
          <Link href="/prestadores_servicios"><ArrowLeft className="mr-2 h-4 w-4" />Volver a Prestadores</Link>
        </Button>
      </div>
    </div>
  )

  const config = categoriaConfig[prestador.categoria] || categoriaConfig.hotel
  const CategoriaIcon = config.icon
  const portadaFoto = prestador.fotos.find((f: any) => f.is_portada) || prestador.fotos[0]
  const FALLBACK_POSTER = "https://images.unsplash.com/photo-1566073771259-6a8506099945?w=1200"
  const posterImage = portadaFoto?.url || FALLBACK_POSTER
  const handlePosterError = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget
    if (img.dataset.fbk || img.src === FALLBACK_POSTER) return
    img.dataset.fbk = "1"
    img.src = FALLBACK_POSTER
  }

  const formatPhone = (phone: any) => {
    if (!phone) return ""
    const s = String(phone).trim()
    if (s.length !== 10) return s
    return `+57 ${s.slice(0, 3)} ${s.slice(3, 6)} ${s.slice(6)}`
  }

  const isGuia = prestador.categoria === "guia"
  const guiaIdiomas: string[] = Array.isArray(prestador.idiomas) ? prestador.idiomas : []
  const guiaEspecialidad = prestador.especialidadNombre
    || (typeof prestador.especialidad === "string" ? prestador.especialidad : (prestador.especialidad?.nombre || ""))
  const guiaDisponibilidad = prestador.disponibilidadNombre
    || (typeof prestador.disponibilidad === "string" ? prestador.disponibilidad : (prestador.disponibilidad?.nombre || ""))
  const guiaTipoPublico = prestador.tipoPublicoNombre
    || (typeof prestador.tipo_publico === "string" ? prestador.tipo_publico : (prestador.tipo_publico?.nombre || ""))

  const renderCategoryContent = () => {
    switch (prestador.categoria) {
      case "hotel": return (
        <div className="space-y-6">
          <div className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
            <div className="mb-4 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#6b1d1d]"><BedDouble className="h-4 w-4 text-[#e1bd45]" /><span>Habitaciones disponibles</span></div>
            <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-4">
              {[{ label: "Total", value: prestador.n_habitaciones_totales || 0, color: "text-[#6b1d1d]" }, { label: "Simples", value: prestador.n_habitaciones_simples || 0, color: "text-gray-700" }, { label: "Dobles", value: prestador.n_habitaciones_dobles || 0, color: "text-gray-700" }, { label: "Suites", value: prestador.n_habitaciones_suites || 0, color: "text-[#d4a84b]" }].map((item, i) => (
                <div key={i} className="bg-gray-50 rounded-xl p-4 text-center border border-gray-100">
                  <p className={`text-3xl font-bold ${item.color}`}>{item.value}</p>
                  <p className="text-sm text-gray-600 mt-1">{item.label}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
            <div className="mb-4 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#6b1d1d]"><Sparkles className="h-4 w-4 text-[#e1bd45]" /><span>Servicios y amenidades</span></div>
            <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-3">
              {[{ icon: PawPrint, label: prestador.petfriendly ? "Pet Friendly" : "Sin mascotas", active: prestador.petfriendly }, { icon: Accessibility, label: prestador.acceso_discapacidad ? "Accesible" : "Sin accesibilidad", active: prestador.acceso_discapacidad }, { icon: Car, label: prestador.parqueadero ? "Parqueadero" : "Sin parqueadero", active: prestador.parqueadero }, { icon: UtensilsCrossed, label: prestador.restaurante ? "Restaurante" : "Sin restaurante", active: prestador.restaurante }].map((item, i) => {
                const Icon = item.icon
                return (<div key={i} className={`flex items-center gap-2 p-3 rounded-xl ${item.active ? "bg-emerald-50" : "bg-gray-100"}`}><Icon className={`h-5 w-5 ${item.active ? "text-emerald-600" : "text-gray-400"}`} /><span className={`text-sm ${item.active ? "text-emerald-700" : "text-gray-500"}`}>{item.label}</span></div>)
              })}
            </div>
          </div>
        </div>
      )
      case "restaurante": return (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

            {/*Tipo de cocina*/}
            <div className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
              <div className="mb-4 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#6b1d1d]">
                <ChefHat className="h-4 w-4 text-amber-600" />
                <span>Tipo de cocina</span>
              </div>

              <div className="mt-2">
                <Badge className="bg-amber-600 text-white text-base px-4 py-1.5">
                  {prestador?.tipo_cocina?.nombre || "No especificada"}
                </Badge>
              </div>
            </div>

            {/*Capacidad*/}
            <div className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
              <div className="mb-4 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#6b1d1d]"><Users className="h-4 w-4 text-blue-600" /><span>Capacidad</span></div>
              <p className="text-3xl font-bold text-[#6b1d1d]">{prestador.capacidad || 0} <span className="text-base font-normal text-gray-600">personas</span></p>
            </div>
          </div>
          {prestador.horarios && (
            <div className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
              <div className="mb-4 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#6b1d1d]"><Clock className="h-4 w-4 text-[#e1bd45]" /><span>Horario de atencion</span></div>
              <p className="text-gray-700 leading-relaxed whitespace-pre-line">{prestador.horarios}</p>
            </div>
          )}
        </div>
      )

      case "agencia": {
        const agenciaEsp: string[] = Array.isArray(prestador.especialidades) ? prestador.especialidades : []
        if (agenciaEsp.length === 0 && !prestador.destinos_principales) return null
        return (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">

            {/* Especialidades turísticas */}
            {agenciaEsp.length > 0 && (
              <div className="md:col-span-3 rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
                <div className="mb-4 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#6b1d1d]">
                  <Award className="h-4 w-4 text-[#d4a84b]" />
                  <span>Especialidades turísticas</span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {agenciaEsp.map((esp: string) => (
                    <Badge key={esp} className="bg-[#d4a84b]/15 px-4 py-1.5 text-sm font-semibold text-[#6b1d1d] hover:bg-[#d4a84b]/25 border border-[#d4a84b]/30">
                      {esp}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {/* Destinos principales*/}
            {prestador.destinos_principales && (
              <div className="md:col-span-3 rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
                <div className="mb-4 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#6b1d1d]">
                  <span className="text-lg">🗺️</span>
                  <span>Destinos principales</span>
                </div>

                <p className="text-base leading-relaxed text-gray-700">
                  {prestador.destinos_principales
                    .split(",")
                    .map((destino: string) => destino.trim())
                    .join(", ")}
                </p>
              </div>
            )}

          </div>
        </div>
        )
      }

      default: return null
    }
  }

  if (isGuia) {
    return (
      <div className="min-h-screen bg-white">
        {/* HERO PERFIL DEL GUÍA */}
        <section className="relative overflow-hidden bg-[#171114] px-4 pb-14 pt-24 text-white sm:px-6 lg:px-8">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#d4a84b] via-[#e1bd45] to-[#d4a84b]" />
          <div className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full bg-[#d4a84b]/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-32 -right-16 h-[28rem] w-[28rem] rounded-full bg-[#0d6b4c]/25 blur-3xl" />
          <div className="pointer-events-none absolute -right-8 top-1/2 hidden -translate-y-1/2 opacity-[0.12] md:block" aria-hidden="true">
            <MuiscaSunIcon className="h-72 w-72 text-[#e1bd45]" />
          </div>
          <div className="pointer-events-none absolute -left-10 bottom-0 hidden opacity-[0.07] lg:block" aria-hidden="true">
            <MuiscaSunIcon className="h-56 w-56 text-white" />
          </div>
          <div className="relative z-10 mx-auto max-w-4xl">
          <nav className="mb-6 flex items-center gap-2 overflow-x-auto whitespace-nowrap pb-1 text-xs font-medium text-white/70 [scrollbar-width:none] *:shrink-0 [&::-webkit-scrollbar]:hidden">
              <Link href="/" className="transition-colors hover:text-white">Inicio</Link>
              <ChevronRight className="h-3.5 w-3.5 text-white/40" />
              <Link href="/prestadores_servicios" className="transition-colors hover:text-white">Prestadores de Servicios</Link>
              <ChevronRight className="h-3.5 w-3.5 text-white/40" />
              <span className="max-w-[200px] truncate text-[#e1bd45]">{prestador.nombre}</span>
            </nav>

            {/* Tarjeta de presentación */}
            <div className="overflow-hidden rounded-3xl bg-white text-gray-900 shadow-2xl">
              <div className="bg-gradient-to-r from-[#6b1d1d] to-[#8b2d2d] px-5 py-4 sm:px-8">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-[0.18em] text-white/90">Sogamoso · Ciudad del Sol</span>
                  <span className="rounded bg-[#d4a84b] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white">Guía turismo</span>
                </div>
              </div>

              <div className="flex flex-col items-center gap-6 p-6 sm:p-8 lg:flex-row lg:items-start">
                <div className="flex-shrink-0 text-center">
                  <div className="flex h-36 w-32 items-center justify-center overflow-hidden rounded-2xl border-2 border-gray-300 bg-gray-100">
                    <img
                      src={fotoGuiaPorGenero((prestador as any).genero)}
                      alt={`Foto de ${prestador.nombre}`}
                      className="h-full w-full object-cover"
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      onError={(e) => { e.currentTarget.src = "/images/guiaturismomasculino.jpeg" }}
                    />
                  </div>
                  {prestador.numero_tarjeta && (
                    <p className="mt-2 font-mono text-[11px] text-gray-500">TP: {prestador.numero_tarjeta}</p>
                  )}
                  {prestador.rnt && (
                    <p className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />RNT verificado
                    </p>
                  )}
                </div>

                <div className="min-w-0 flex-1 text-center lg:text-left">
                  <div className="inline-flex items-center gap-2 rounded-full border border-[#6b1d1d]/15 bg-[#6b1d1d]/5 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[#6b1d1d]">
                    <UserRound className="h-3.5 w-3.5" />
                    <span>Guía turismo</span>
                  </div>
                  <h1 className="mt-3 break-words text-3xl font-bold tracking-tight sm:text-4xl">{prestador.nombre}</h1>
                  {guiaEspecialidad && (
                    <p className="mt-1 text-lg font-medium text-[#b8912f]">{guiaEspecialidad}</p>
                  )}
                  {(guiaIdiomas.length > 0 || guiaTipoPublico) && (
                    <div className="mt-3 flex flex-wrap justify-center gap-1.5 lg:justify-start">
                      {guiaIdiomas.map((idioma) => (
                        <Badge key={idioma} variant="secondary" className="bg-blue-50 text-xs text-blue-700">{idioma}</Badge>
                      ))}
                      {guiaTipoPublico && (
                        <Badge variant="secondary" className="bg-emerald-50 text-xs text-emerald-700">{guiaTipoPublico}</Badge>
                      )}
                    </div>
                  )}
                  <div className="mt-5 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
                    {prestador.celular && (
                      <a
                        href={`tel:+57${prestador.celular}`}
                        aria-label="Llamar"
                        className="flex h-11 w-11 items-center justify-center rounded-full border border-gray-200 bg-gray-50 text-[#6b1d1d] transition-all duration-300 hover:scale-110 hover:bg-[#6b1d1d] hover:text-white"
                      >
                        <Phone className="h-5 w-5" />
                      </a>
                    )}
                    {prestador.correo && (
                      <a
                        href={`mailto:${prestador.correo}`}
                        aria-label="Correo"
                        className="flex h-11 w-11 items-center justify-center rounded-full border border-gray-200 bg-gray-50 text-[#6b1d1d] transition-all duration-300 hover:scale-110 hover:bg-[#6b1d1d] hover:text-white"
                      >
                        <Mail className="h-5 w-5" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => setShareOpen(true)}
                      aria-label="Compartir"
                      className="flex h-11 w-11 items-center justify-center rounded-full border border-gray-200 bg-gray-50 text-[#6b1d1d] transition-all duration-300 hover:scale-110 hover:bg-[#6b1d1d] hover:text-white"
                    >
                      <Share2 className="h-5 w-5" />
                    </button>
                  </div>
                </div>
              </div>
              <div className="h-1.5 bg-gradient-to-r from-[#d4a84b] via-[#6b1d1d] to-[#d4a84b]" />
            </div>
          </div>
        </section>

        {/* CONTENIDO: PERFIL + CONTACTO */}
        <main className="mx-auto max-w-[1200px] px-4 py-14 sm:px-6 lg:px-8">
          <div className="grid min-w-0 gap-10 lg:grid-cols-[1fr_360px]">
            <div className="min-w-0 space-y-8">
              {prestador.descripcion && (
                <section className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm sm:p-8">
                  <div className="mb-4 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#6b1d1d]">
                    <MuiscaSunIcon className="h-4 w-4 text-[#e1bd45]" />
                    <span>Sobre el guía turismo</span>
                  </div>
                  <p className="whitespace-pre-line break-words text-base leading-relaxed text-gray-700 [overflow-wrap:anywhere]">{prestador.descripcion}</p>
                </section>
              )}

              <div className="grid gap-6 md:grid-cols-2">
                <section className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
                  <div className="mb-4 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#6b1d1d]">
                    <Award className="h-4 w-4 text-[#d4a84b]" />
                    <span>Especialidad</span>
                  </div>
                  <p className="text-xl font-bold text-gray-900">{guiaEspecialidad || "No especificada"}</p>
                  {prestador.rango_anios_experiencia && (
                    <p className="mt-1 text-sm text-gray-600">Experiencia: {prestador.rango_anios_experiencia}</p>
                  )}
                </section>

                <section className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
                  <div className="mb-4 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#6b1d1d]">
                    <Languages className="h-4 w-4 text-blue-600" />
                    <span>Idiomas</span>
                  </div>
                  {guiaIdiomas.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {guiaIdiomas.map((idioma) => (
                        <Badge key={idioma} variant="secondary" className="bg-blue-50 px-3 py-1 text-sm text-blue-700">{idioma}</Badge>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-gray-600">No especificados</p>
                  )}
                </section>
              </div>

              {(guiaDisponibilidad || guiaTipoPublico) && (
                <div className="grid gap-6 md:grid-cols-2">
                  {guiaDisponibilidad && (
                    <section className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
                      <div className="mb-4 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#6b1d1d]">
                        <Clock className="h-4 w-4 text-[#e1bd45]" />
                        <span>Disponibilidad</span>
                      </div>
                      <p className="text-lg font-bold text-gray-900">{guiaDisponibilidad}</p>
                    </section>
                  )}
                  {guiaTipoPublico && (
                    <section className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
                      <div className="mb-4 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#6b1d1d]">
                        <Users className="h-4 w-4 text-emerald-600" />
                        <span>Acompaña a</span>
                      </div>
                      <p className="text-lg font-bold text-gray-900">{guiaTipoPublico}</p>
                    </section>
                  )}
                </div>
              )}

              {(prestador.principales_atractivos || prestador.asociacion) && (
                <section className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm sm:p-8">
                  <div className="mb-4 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#6b1d1d]">
                    <MapPinned className="h-4 w-4 text-[#e1bd45]" />
                    <span>Zonas y respaldo</span>
                  </div>
                  {prestador.principales_atractivos && (
                    <p className="leading-relaxed text-gray-700"><strong className="font-medium">Atractivos principales:</strong> {prestador.principales_atractivos}</p>
                  )}
                  {prestador.asociacion && (
                    <p className="mt-1 leading-relaxed text-gray-700"><strong className="font-medium">Asociación:</strong> {prestador.asociacion}</p>
                  )}
                </section>
              )}
            </div>

            {/* FICHA DE CONTACTO */}
            <aside className="space-y-6">
              <div className="space-y-6 lg:sticky lg:top-28">
                <div className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
                  <div className="mb-4 border-b border-gray-100 pb-4">
                    <h3 className="text-lg font-bold text-gray-900">Contacto directo</h3>
                  </div>
                  <div className="flex flex-col gap-2.5">
                    {prestador.celular && (
                      <Button asChild className="w-full rounded-xl bg-[#6b1d1d] text-white hover:bg-[#8b2d2d]">
                        <a href={`tel:+57${prestador.celular}`}>
                          <Phone className="mr-2 h-4 w-4" />{formatPhone(prestador.celular)}
                        </a>
                      </Button>
                    )}
                    {prestador.correo && (
                      <Button asChild variant="outline" className="w-full rounded-xl border-gray-200">
                        <a href={`mailto:${prestador.correo}`}>
                          <Mail className="mr-2 h-4 w-4" />Escribir correo
                        </a>
                      </Button>
                    )}
                    <Button variant="outline" onClick={() => setShareOpen(true)} className="w-full rounded-xl border-gray-200">
                      <Share2 className="mr-2 h-4 w-4" />Compartir perfil
                    </Button>
                  </div>
                  <div className="mt-6 space-y-4 border-t border-gray-100 pt-4">
                    {prestador.numero_tarjeta && <InfoItem icon={<ShieldCheck className="h-4 w-4 text-[#d4a84b]" />} label="Tarjeta profesional" value={String(prestador.numero_tarjeta)} />}
                    {prestador.rnt && <InfoItem icon={<ShieldCheck className="h-4 w-4 text-emerald-600" />} label="RNT" value={prestador.rnt} />}
                  </div>
                </div>
              </div>
            </aside>
          </div>

          {/* GUÍAS RELACIONADOS */}
          {relatedPrestadores.length > 0 && (
            <section className="mt-24 border-t border-gray-200 pt-16">
              <div className="mb-8 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                <div>
                  <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-[#6b1d1d]/15 bg-[#6b1d1d]/5 px-3 py-1">
                    <Tag className="h-3.5 w-3.5 text-[#6b1d1d]" />
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#6b1d1d]">Categoría: Guía Turismo</span>
                  </div>
                  <h2 className="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">Más guía turismo en Sogamoso</h2>
                  <p className="mt-1 text-sm text-gray-600">Explora otros guía turismo certificados</p>
                </div>
                <Button asChild variant="ghost" className="self-start text-[#6b1d1d] hover:text-[#8b2d2d] sm:self-auto">
                  <Link href="/prestadores_servicios" className="gap-1.5 font-semibold">
                    Ver todos los prestadores<ChevronRight className="h-4 w-4" />
                  </Link>
                </Button>
              </div>
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {relatedPrestadores.map((rel) => (
                  <ProviderCard key={rel.id} provider={rel} />
                ))}
              </div>
            </section>
          )}
        </main>

        <ShareModal
          isOpen={shareOpen}
          onClose={() => setShareOpen(false)}
          shareUrl={typeof window !== "undefined" ? window.location.href : ""}
          title={prestador.nombre}
          message={`Descubre a ${prestador.nombre}, guía turismo en Sogamoso`}
        />
      </div>
    )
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
            <Link href="/" className="hover:text-white transition-colors">
              Inicio
            </Link>
            <ChevronRight className="h-3.5 w-3.5 text-white/40" />
            <Link href="/prestadores_servicios" className="hover:text-white transition-colors">
              Prestadores de Servicios
            </Link>
            <ChevronRight className="h-3.5 w-3.5 text-white/40" />
            <span className="truncate max-w-[200px] text-[#e1bd45]">{prestador.nombre}</span>
          </nav>

          <div className="grid items-center gap-8 translate-y-4 lg:translate-y-12 lg:grid-cols-[480px_1fr] xl:grid-cols-[520px_1fr]">
            <div className="flex flex-col items-center lg:items-start">
              <button
                type="button"
                onClick={() => setPosterOpen(true)}
                aria-label={`Ver foto de ${prestador.nombre} en grande`}
                className="group relative aspect-[4/3] w-full max-w-[480px] cursor-zoom-in overflow-hidden rounded-2xl border-2 border-white/20 shadow-2xl shadow-black/80 transition-transform duration-500 hover:scale-[1.02]"
              >
                <img
                  src={posterImage}
                  alt={prestador.nombre}
                  onError={handlePosterError}
                  className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-80" />
                <div className="absolute top-4 right-4 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white opacity-0 backdrop-blur-md transition-opacity group-hover:opacity-100">
                  <Expand className="h-4 w-4" />
                </div>
                <div className="absolute bottom-4 left-4 right-4 text-center">
                  <span className="inline-block rounded-full bg-white/20 backdrop-blur-md px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-white border border-white/30">
                    {config.label}
                  </span>
                </div>
              </button>

              <div className="mt-4 flex flex-wrap items-center justify-center gap-3">

                {prestador.instagram && normalizeSocialUrl(prestador.instagram, "instagram.com") && (
                  <a
                    href={normalizeSocialUrl(prestador.instagram, "instagram.com")}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Instagram"
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-black/50 text-white backdrop-blur-md transition-all duration-300 hover:scale-110 hover:bg-white/20 active:scale-95"
                  >
                    <Instagram className="h-5 w-5" />
                  </a>
                )}

                {prestador.facebook && normalizeSocialUrl(prestador.facebook, "facebook.com") && (
                  <a
                    href={normalizeSocialUrl(prestador.facebook, "facebook.com")}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Facebook"
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-black/50 text-white backdrop-blur-md transition-all duration-300 hover:scale-110 hover:bg-white/20 active:scale-95"
                  >
                    <Facebook className="h-5 w-5" />
                  </a>
                )}

                {(prestador.web || prestador.website) && normalizeSocialUrl(prestador.web || prestador.website) && (
                  <a
                    href={normalizeSocialUrl(prestador.web || prestador.website)}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Sitio web"
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-black/50 text-white backdrop-blur-md transition-all duration-300 hover:scale-110 hover:bg-white/20 active:scale-95"
                  >
                    <Globe className="h-5 w-5" />
                  </a>
                )}

                {prestador.celular && (
                  <a
                    href={`tel:+57${prestador.celular}`}
                    aria-label="Llamar"
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-black/50 text-white backdrop-blur-md transition-all duration-300 hover:scale-110 hover:bg-white/20 active:scale-95"
                  >
                    <Phone className="h-5 w-5" />
                  </a>
                )}

                {prestador.whatsapp && (
                  <a
                    href={`https://wa.me/57${prestador.whatsapp}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="WhatsApp"
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-black/50 text-green-400 backdrop-blur-md transition-all duration-300 hover:scale-110 hover:bg-white/20 active:scale-95"
                  >
                    <MessageCircle className="h-5 w-5" />
                  </a>
                )}

                {prestador.correo && (
                  <a
                    href={`mailto:${prestador.correo}`}
                    aria-label="Correo"
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-black/50 text-blue-400 backdrop-blur-md transition-all duration-300 hover:scale-110 hover:bg-white/20 active:scale-95"
                  >
                    <Mail className="h-5 w-5" />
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
                    <CategoriaIcon className="h-3.5 w-3.5 text-[#e1bd45]" />
                    <span>{config.label}</span>
                  </div>
                  {prestador.rnt && (
                    <div className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-black/40 px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-white backdrop-blur-md shadow-sm">
                      <span className="h-2 w-2 rounded-full bg-emerald-400" />
                      <span>RNT Verificado</span>
                    </div>
                  )}
                </div>
                <div className="rounded-full border border-white/30 bg-black/50 px-4 py-1.5 text-xs font-black uppercase tracking-widest text-white backdrop-blur-md">
                  SOGAMOSO
                </div>
              </div>

              <div className="flex items-center gap-3">
                <h1 className="break-words text-3xl font-black uppercase tracking-tight text-white [overflow-wrap:anywhere] sm:text-5xl lg:text-6xl leading-none drop-shadow-md">
                  {prestador.nombre}
                </h1>
              </div>

              <div className="flex items-center gap-2.5 text-sm sm:text-base font-bold uppercase tracking-wide text-white/90">
                <MapPin className="h-5 w-5 text-[#e1bd45] shrink-0" />
                <span className="line-clamp-2">{prestador.direccion || "SOGAMOSO, BOYACA"}</span>
              </div>

              {/* WIDGET / ESTADÍSTICAS DE CATEGORÍA */}
              {prestador.categoria === "hotel" && (
                <div className="inline-flex max-w-full flex-wrap items-center gap-4 rounded-2xl border border-white/20 bg-white/10 p-3 sm:p-4 backdrop-blur-xl shadow-2xl">
                  <div className="flex h-14 w-14 flex-col items-center justify-center rounded-xl bg-[#1e293b] border border-white/15 text-white shadow-inner shrink-0">
                    <BedDouble className="h-6 w-6 text-blue-300" />
                  </div>
                  <div className="flex flex-col pr-2">
                    <span className="text-sm sm:text-base font-bold text-white">{prestador.n_habitaciones_totales || 0} habitaciones</span>
                    <span className="text-xs text-white/80 font-medium">{prestador.n_habitaciones_suites || 0} suites disponibles</span>
                  </div>
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0f172a] border border-white/15 text-[#e1bd45] shrink-0">
                    <Building2 className="h-5 w-5" />
                  </div>
                </div>
              )}

              {prestador.categoria === "restaurante" && (
                <div className="inline-flex max-w-full flex-wrap items-center gap-4 rounded-2xl border border-white/20 bg-white/10 p-3 sm:p-4 backdrop-blur-xl shadow-2xl">
                  <div className="flex h-14 w-14 flex-col items-center justify-center rounded-xl bg-[#1e293b] border border-white/15 text-white shadow-inner shrink-0">
                    <ChefHat className="h-6 w-6 text-amber-300" />
                  </div>
                  <div className="flex flex-col pr-2">
                    <span className="text-sm sm:text-base font-bold text-white">{prestador?.tipo_cocina?.nombre || "Cocina variada"}</span>
                    <span className="text-xs text-white/80 font-medium">Capacidad: {prestador.capacidad || "N/A"} personas</span>
                  </div>
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0f172a] border border-white/15 text-[#e1bd45] shrink-0">
                    <Utensils className="h-5 w-5" />
                  </div>
                </div>
              )}

              {prestador.categoria === "agencia" && (
                <div className="inline-flex max-w-full flex-wrap items-center gap-4 rounded-2xl border border-white/20 bg-white/10 p-3 sm:p-4 backdrop-blur-xl shadow-2xl">
                  <div className="flex h-14 w-14 flex-col items-center justify-center rounded-xl bg-[#1e293b] border border-white/15 text-white shadow-inner shrink-0">
                    <Briefcase className="h-6 w-6 text-indigo-300" />
                  </div>
                  <div className="flex flex-col pr-2">
                    <span className="text-sm sm:text-base font-bold text-white">{prestador.tipo || "Operador Turistico"}</span>
                    <span className="text-xs text-white/80 font-medium">Agencia de Viajes certificada</span>
                  </div>
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0f172a] border border-white/15 text-[#e1bd45] shrink-0">
                    <MapPinned className="h-5 w-5" />
                  </div>
                </div>
              )}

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
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-gray-900 mb-6">Fotos del lugar</h2>
              <ImageGallery images={prestador.fotos} nombre={prestador.nombre} />
            </section>

            {/* SECCIÓN DESCRIPCIÓN (restaurantes: muestra platos principales, no tienen descripción) */}
            {(() => {
              const esRestaurante = prestador.categoria === "restaurante"
              const texto = esRestaurante
                ? prestador.platos_principales
                : (prestador.descripcion ||
                  prestador.observacion ||
                  prestador.observaciones ||
                  prestador.platos_principales)
              if (!texto && (esRestaurante || prestador.categoria === "guia")) return null
              return (
              <section className="box-border w-full min-w-0 max-w-full overflow-x-hidden rounded-3xl border border-gray-100 bg-white p-6 shadow-sm sm:p-8">
                <div className="mb-4 flex min-w-0 flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#6b1d1d]">
                  <MuiscaSunIcon className="h-4 w-4 shrink-0 text-[#e1bd45]" />
                  <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                    Acerca de este prestador
                  </span>
                </div>

                <h2 className="mb-6 break-words text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
                  {esRestaurante ? "Platos principales" : "Descripcion"}
                </h2>

                <div className="w-full min-w-0 max-w-full whitespace-pre-line break-words text-base leading-relaxed text-gray-700 [overflow-wrap:anywhere]">
                  {texto || "No hay descripción disponible."}
                </div>
              </section>
              )
            })()}
            

            {renderCategoryContent()}

            {/* Las agencias no manejan ubicación (la BD no tiene campos de mapa): se oculta la sección. */}
            {prestador.categoria !== "agencia" && (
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
                  title={`Ubicacion de ${prestador.nombre}`}
                  width="100%"
                  height="100%"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  src={mapaEmbedUrl}
                  className="w-full h-full border-0"
                />
              </div>
            </section>
            )}
          </div>

          {/* FICHA TÉCNICA LATERAL (SIDEBAR) */}
          <aside className="min-w-0 space-y-6">
            <div className="sticky top-28 space-y-6">
              <div className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
                <div className="mb-4 flex items-center justify-between border-b border-gray-100 pb-4">
                  <h3 className="text-lg font-bold text-gray-900">Detalles del Prestador</h3>
                  <Badge className={cn(config.color, "text-white")}>{config.label}</Badge>
                </div>

                <div className="space-y-4">
                  {/* Las agencias no manejan dirección en la BD: no se muestra la fila. */}
                  {prestador.categoria !== "agencia" && <InfoItem icon={<MapPin className="h-4 w-4 text-[#e1bd45]" />} label="Direccion" value={prestador.direccion} />}
                  {prestador.celular && <InfoItem icon={<Phone className="h-4 w-4 text-blue-600" />} label="Telefono" value={formatPhone(prestador.celular)} />}
                  {prestador.correo && <InfoItem icon={<Mail className="h-4 w-4 text-slate-600" />} label="Correo electronico" value={prestador.correo} />}
                  {prestador.rnt && <InfoItem icon={<ShieldCheck className="h-4 w-4 text-emerald-600" />} label="RNT" value={prestador.rnt} />}
                </div>

                {(prestador.instagram || prestador.facebook || prestador.whatsapp || prestador.web || prestador.website) && (
                  <div className="mt-6 pt-4 border-t border-gray-100">
                    <p className="text-xs font-medium text-gray-500 mb-3 uppercase tracking-wider">Redes sociales</p>
                    <div className="flex gap-3">
                      {prestador.instagram && normalizeSocialUrl(prestador.instagram, "instagram.com") && (
                        <a
                          href={normalizeSocialUrl(prestador.instagram, "instagram.com")}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="Instagram"
                          className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-500 via-pink-500 to-orange-400 flex items-center justify-center hover:scale-110 transition-all duration-300 shadow-sm"
                        >
                          <Instagram className="h-4 w-4 text-white" />
                        </a>
                      )}
                      {prestador.facebook && normalizeSocialUrl(prestador.facebook, "facebook.com") && (
                        <a
                          href={normalizeSocialUrl(prestador.facebook, "facebook.com")}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="Facebook"
                          className="w-10 h-10 rounded-full bg-[#1877F2] flex items-center justify-center hover:scale-110 transition-all duration-300 shadow-sm"
                        >
                          <Facebook className="h-4 w-4 text-white" />
                        </a>
                      )}
                      {(prestador.web || prestador.website) && normalizeSocialUrl(prestador.web || prestador.website) && (
                        <a
                          href={normalizeSocialUrl(prestador.web || prestador.website)}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="Visitar sitio web"
                          title="Sitio web"
                          className="w-10 h-10 rounded-full bg-indigo-600 flex items-center justify-center hover:scale-110 transition-all duration-300 shadow-sm"
                        >
                          <Globe className="h-4 w-4 text-white" />
                        </a>
                      )}
                      {prestador.whatsapp && (
                        <a
                          href={`https://wa.me/57${prestador.whatsapp}`}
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

        {/* PRESTADORES RELACIONADOS */}
        {relatedPrestadores.length > 0 && (
          <section className="mt-24 border-t border-gray-200 pt-16">
            <div className="mb-8 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <div>
                <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-[#6b1d1d]/15 bg-[#6b1d1d]/5 px-3 py-1">
                  <Tag className="h-3.5 w-3.5 text-[#6b1d1d]" />
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#6b1d1d]">Categoria: {config.label}</span>
                </div>
                <h2 className="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">Mas {config.label}s en Sogamoso</h2>
                <p className="mt-1 text-sm text-gray-600">Explora otros prestadores de servicios turisticos similares</p>
              </div>
              <Button asChild variant="ghost" className="self-start sm:self-auto text-[#6b1d1d] hover:text-[#8b2d2d]">
                <Link href="/prestadores_servicios" className="gap-1.5 font-semibold">
                  Ver todos los prestadores<ChevronRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>

            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {relatedPrestadores.map((rel) => (
                <ProviderCard key={rel.id} provider={rel} />
              ))}
            </div>
          </section>
        )}
      </main>

      <ShareModal
        isOpen={shareOpen}
        onClose={() => setShareOpen(false)}
        shareUrl={typeof window !== "undefined" ? window.location.href : ""}
        title={prestador.nombre}
        message={`Descubre ${prestador.nombre} en Sogamoso`}
      />

      {posterOpen && (
        <ImageLightbox
          images={[{ url: posterImage, alt: prestador.nombre }]}
          title={prestador.nombre}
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
