"use client"

import { useEffect, useState, useMemo } from "react"
import Link from "next/link"
import { galleryImages } from "@/lib/cover-image"
import { apiUrl } from "@/lib/api"
import { useParams } from "next/navigation"
import {
  MapPin, Phone, ArrowLeft, MessageCircle,
  Mail, Share2, Users, Palette, Award,
  ChevronRight, Tag, ExternalLink, AlertTriangle,
  Briefcase, Sparkles, Navigation, Expand,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ImageGallery } from "../../image-gallery"
import { ImageLightbox } from "@/components/image-lightbox"
import { DetailSkeleton } from "../../detail-skeleton"
import ShareModal from "@/components/share-section"
import { CulturalServiceCard } from "../cultural-service-card"
import { type CulturalService, mapService, areaArtisticaColors } from "@/lib/cultural-services"
import { cn } from "@/lib/utils"
import { MuiscaSunIcon } from "@/components/icon-sol"

export default function ServicioCulturalDetailPage() {
  const params = useParams()
  const id = params?.id ? String(params.id) : null

  const [service, setService] = useState<any>(null)
  const [allServices, setAllServices] = useState<CulturalService[]>([])
  const [cargando, setCargando] = useState(true)
  const [shareOpen, setShareOpen] = useState(false)
  const [posterOpen, setPosterOpen] = useState(false)

  useEffect(() => {
    if (!id) return
    const fetchAll = async () => {
      try {
        setCargando(true)
        const res = await fetch(apiUrl(`cultural-services/${id}`), {
          headers: { Accept: "application/json" },
        })
        if (!res.ok) {
          setService(null)
          return
        }
        const result = await res.json()
        const data = result.data || result

        // Galería: fotos[] + url_foto (portada) inyectada si no viene en fotos[].
        // Sin fotos se usa la misma imagen de respaldo de Atractivos.
        let fotosFormateadas = galleryImages(data, `Fotografia de ${data.nombre}`)
        if (fotosFormateadas.length === 0) {
          fotosFormateadas = [{
            id: 1,
            url: "https://images.unsplash.com/photo-1590001155093-a3c66ab0c3ff?q=80&w=1200",
            alt: "Imagen por defecto",
            is_portada: true,
          }]
        }

        // Normaliza tipo/área/público (el back los puede traer como string plano).
        const mapped = mapService(data as Record<string, unknown>)
        setService({ ...mapped, fotos: fotosFormateadas })

        try {
          const resAll = await fetch(apiUrl("cultural-services"), {
            headers: { Accept: "application/json" },
          })
          if (resAll.ok) {
            const jsonAll = await resAll.json()
            const list = jsonAll.data || jsonAll || []
            setAllServices(Array.isArray(list) ? list.map((r: unknown) => mapService(r as Record<string, unknown>)) : [])
          }
        } catch { }
      } catch (error) {
        console.error(error)
        setService(null)
      } finally {
        setCargando(false)
      }
    }
    fetchAll()
  }, [id])

  const relatedServices = useMemo(() => {
    if (!service || !allServices.length) return []
    const currentId = String(service.id_servicio_cultural)
    const sameArea = allServices.filter(
      (s) => String(s.id_servicio_cultural) !== currentId && s.id_area_artistica === service.id_area_artistica
    )
    if (sameArea.length >= 4) return sameArea.slice(0, 4)
    const others = allServices.filter(
      (s) => String(s.id_servicio_cultural) !== currentId && s.id_area_artistica !== service.id_area_artistica
    )
    return [...sameArea, ...others].slice(0, 4)
  }, [service, allServices])

  if (cargando) return <DetailSkeleton />

  if (!service) return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-6 pt-24 text-center">
      <div className="max-w-md rounded-3xl bg-white p-8 shadow-xl border border-gray-100">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-600"><AlertTriangle className="h-7 w-7" /></div>
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Servicio cultural no encontrado</h1>
        <p className="text-sm text-gray-600 mb-6">El servicio cultural que buscas no existe o ha sido eliminado.</p>
        <Button asChild className="w-full bg-[#6b1d1d] hover:bg-[#8b2d2d] text-white">
          <Link href="/servicios_culturales"><ArrowLeft className="mr-2 h-4 w-4" />Volver a Servicios Culturales</Link>
        </Button>
      </div>
    </div>
  )

  const portadaFoto = service.fotos.find((f: any) => f.is_portada) || service.fotos[0]
  const FALLBACK_POSTER = "https://images.unsplash.com/photo-1590001155093-a3c66ab0c3ff?q=80&w=1200"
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

  const telefonoStr = service.telefono ? String(service.telefono).replace(/\D/g, "") : ""
  const whatsappUrl = telefonoStr ? `https://wa.me/57${telefonoStr}` : null

  return (
    <div className="min-h-screen overflow-x-clip bg-white">
      {/* SECCIÓN HERO / PORTADA PRINCIPAL */}
      <section className="relative min-h-[620px] w-full overflow-hidden bg-black text-white pt-24 pb-12 lg:min-h-[680px]">
        {/* Fondo dinámico basado en la foto de portada */}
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
            <Link href="/servicios_culturales" className="hover:text-white transition-colors">
              Servicios Culturales
            </Link>
            <ChevronRight className="h-3.5 w-3.5 text-white/40" />
            <span className="truncate max-w-[200px] text-[#e1bd45]">{service.nombre}</span>
          </nav>

          <div className="grid items-center gap-8 translate-y-4 lg:translate-y-12 lg:grid-cols-[480px_1fr] xl:grid-cols-[520px_1fr]">
            <div className="flex flex-col items-center lg:items-start">
              <button
                type="button"
                onClick={() => setPosterOpen(true)}
                aria-label={`Ver foto de ${service.nombre} en grande`}
                className="group relative aspect-[4/3] w-full max-w-[480px] cursor-zoom-in overflow-hidden rounded-2xl border-2 border-white/20 shadow-2xl shadow-black/80 transition-transform duration-500 hover:scale-[1.02]"
              >
                <img
                  src={posterImage}
                  alt={service.nombre}
                  onError={handlePosterError}
                  className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-80" />
                <div className="absolute top-4 right-4 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white opacity-0 backdrop-blur-md transition-opacity group-hover:opacity-100">
                  <Expand className="h-4 w-4" />
                </div>
                <div className="absolute bottom-4 left-4 right-4 text-center">
                  <span className="inline-block rounded-full bg-white/20 backdrop-blur-md px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-white border border-white/30">
                    {service.area_artistica?.nombre || "Servicio Cultural"}
                  </span>
                </div>
              </button>

              <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                {service.telefono && (
                  <a
                    href={`tel:+57${telefonoStr}`}
                    aria-label="Llamar"
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-black/50 text-white backdrop-blur-md transition-all duration-300 hover:scale-110 hover:bg-white/20 active:scale-95"
                  >
                    <Phone className="h-5 w-5" />
                  </a>
                )}

                {whatsappUrl && (
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="WhatsApp"
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-black/50 text-green-400 backdrop-blur-md transition-all duration-300 hover:scale-110 hover:bg-white/20 active:scale-95"
                  >
                    <MessageCircle className="h-5 w-5" />
                  </a>
                )}

                {service.correo && (
                  <a
                    href={`mailto:${service.correo}`}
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
                  {service.area_artistica?.nombre && (
                    <div className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-white backdrop-blur-md shadow-sm ${areaArtisticaColors(service.area_artistica.nombre).solid}`}>
                      <Palette className="h-3.5 w-3.5 text-white" />
                      <span>{service.area_artistica.nombre}</span>
                    </div>
                  )}
                  {service.tipo_servicio?.nombre && (
                    <div className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-black/40 px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-white backdrop-blur-md shadow-sm">
                      <Briefcase className="h-3.5 w-3.5 text-[#e1bd45]" />
                      <span>{service.tipo_servicio.nombre}</span>
                    </div>
                  )}
                </div>
                <div className="rounded-full border border-white/30 bg-black/50 px-4 py-1.5 text-xs font-black uppercase tracking-widest text-white backdrop-blur-md">
                  SOGAMOSO
                </div>
              </div>

              <div className="flex items-center gap-3">
                <h1 className="break-words text-3xl font-black uppercase tracking-tight text-white [overflow-wrap:anywhere] sm:text-5xl lg:text-6xl leading-none drop-shadow-md">
                  {service.nombre}
                </h1>
              </div>

              {service.contacto && (
                <div className="flex items-center gap-2.5 text-sm sm:text-base font-bold uppercase tracking-wide text-white/90">
                  <Users className="h-5 w-5 text-[#e1bd45] shrink-0" />
                  <span className="line-clamp-2">Contacto: {service.contacto}</span>
                </div>
              )}

              {/* WIDGET / TIPO DE SERVICIO + PÚBLICO */}
              <div className="inline-flex max-w-full flex-wrap items-center gap-4 rounded-2xl border border-white/20 bg-white/10 p-3 sm:p-4 backdrop-blur-xl shadow-2xl">
                <div className="flex h-14 w-14 flex-col items-center justify-center rounded-xl bg-[#1e293b] border border-white/15 text-white shadow-inner shrink-0">
                  <Palette className="h-6 w-6 text-amber-300" />
                </div>
                <div className="flex flex-col pr-2">
                  <span className="text-sm sm:text-base font-bold text-white">{service.tipo_servicio?.nombre || "Servicio cultural"}</span>
                  <span className="text-xs text-white/80 font-medium">
                    {service.publico_dirigido?.nombre ? `Dirigido a: ${service.publico_dirigido.nombre}` : "Talento sogamoseño"}
                  </span>
                </div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0f172a] border border-white/15 text-[#e1bd45] shrink-0">
                  <Users className="h-5 w-5" />
                </div>
              </div>

              <div className="pt-2 flex flex-wrap gap-3">
                {whatsappUrl && (
                  <button
                    type="button"
                    onClick={() => window.open(whatsappUrl, "_blank")}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#6b1d1d] hover:bg-[#8b2d2d] px-5 py-2.5 text-xs sm:text-sm font-semibold uppercase tracking-wider text-white shadow-lg transition-all duration-300 hover:scale-105"
                  >
                    <MessageCircle className="h-4 w-4" />Contactar
                  </button>
                )}
                {service.correo && (
                  <button
                    type="button"
                    onClick={() => window.open(`mailto:${service.correo}`, "_blank")}
                    className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-black/50 hover:bg-white/20 px-5 py-2.5 text-xs sm:text-sm font-semibold uppercase tracking-wider text-white shadow-lg transition-all duration-300 hover:scale-105 backdrop-blur-md"
                  >
                    <Mail className="h-4 w-4" />Enviar correo
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>


      {/* CONTENIDO INFERIOR: GALERÍA, BIOGRAFÍA, FICHA TÉCNICA */}
      <main className="mx-auto max-w-[1600px] px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid min-w-0 gap-10 lg:grid-cols-[1fr_380px]">
          <div className="min-w-0 space-y-12">

            {/* SECCIÓN GALERÍA FOTOGRÁFICA */}
            <section className="rounded-3xl border border-gray-100 bg-white p-6 sm:p-8 shadow-sm">
              <div className="mb-4 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#6b1d1d]">
                <Sparkles className="h-4 w-4 text-[#e1bd45]" />
                <span>Galeria fotografica</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-gray-900 mb-6">Fotos del artista</h2>
              <ImageGallery images={service.fotos} nombre={service.nombre} />
            </section>

            {/* SECCIÓN BIOGRAFÍA */}
            <section className="box-border w-full min-w-0 max-w-full overflow-x-hidden rounded-3xl border border-gray-100 bg-white p-6 shadow-sm sm:p-8">
              <div className="mb-4 flex min-w-0 flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#6b1d1d]">
                <MuiscaSunIcon className="h-4 w-4 shrink-0 text-[#e1bd45]" />
                <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                  Acerca de este talento
                </span>
              </div>

              <h2 className="mb-6 break-words text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
                Biografia y trayectoria
              </h2>

              <div className="w-full min-w-0 max-w-full whitespace-pre-line break-words text-base leading-relaxed text-gray-700">
                {service.biografia || "No hay descripción disponible."}
              </div>
            </section>

            {/* FICHAS DE CATEGORÍA: TIPO + PÚBLICO + ÁREA */}
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
                  <div className="mb-4 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#6b1d1d]">
                    <Briefcase className="h-4 w-4 text-[#e1bd45]" />
                    <span>Tipo de servicio</span>
                  </div>
                  <div className="mt-2">
                    <Badge className="bg-amber-600 text-white text-base px-4 py-1.5">
                      {service.tipo_servicio?.nombre || "No especificado"}
                    </Badge>
                  </div>
                </div>

                <div className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
                  <div className="mb-4 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#6b1d1d]">
                    <Users className="h-4 w-4 text-blue-600" />
                    <span>Publico dirigido</span>
                  </div>
                  <p className="text-3xl font-bold text-[#6b1d1d]">
                    {service.publico_dirigido?.nombre || "No especificado"}
                  </p>
                </div>
              </div>

              <div className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
                <div className="mb-4 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#6b1d1d]">
                  <Palette className="h-4 w-4 text-[#e1bd45]" />
                  <span>Area artistica</span>
                </div>
                <p className="text-gray-700 leading-relaxed">
                  {service.area_artistica?.nombre || "No especificada"}
                </p>
              </div>

              {service.reconocimientos && (
                <div className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
                  <div className="mb-4 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#6b1d1d]">
                    <Award className="h-4 w-4 text-[#e1bd45]" />
                    <span>Reconocimientos</span>
                  </div>
                  <p className="break-words text-gray-700 leading-relaxed [overflow-wrap:anywhere] whitespace-pre-line">{service.reconocimientos}</p>
                </div>
              )}
            </div>
          </div>

          {/* FICHA TÉCNICA LATERAL (SIDEBAR) */}
          <aside className="min-w-0 space-y-6">
            <div className="sticky top-28 space-y-6">
              <div className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
                <div className="mb-4 flex items-center justify-between border-b border-gray-100 pb-4">
                  <h3 className="text-lg font-bold text-gray-900">Detalles del servicio</h3>
                  <Badge className={cn("bg-[#6b1d1d] text-white")}>{service.tipo_servicio?.nombre || "Cultural"}</Badge>
                </div>

                <div className="space-y-4">
                  <InfoItem icon={<Users className="h-4 w-4 text-[#e1bd45]" />} label="Nombre / Agrupacion" value={service.nombre} />
                  {service.contacto && <InfoItem icon={<Users className="h-4 w-4 text-indigo-600" />} label="Persona de contacto" value={service.contacto} />}
                  {service.telefono && <InfoItem icon={<Phone className="h-4 w-4 text-blue-600" />} label="Telefono" value={formatPhone(service.telefono)} />}
                  {service.correo && <InfoItem icon={<Mail className="h-4 w-4 text-slate-600" />} label="Correo electronico" value={service.correo} />}
                  {service.nit && <InfoItem icon={<Briefcase className="h-4 w-4 text-emerald-600" />} label="NIT" value={String(service.nit)} />}
                  {service.area_artistica?.nombre && <InfoItem icon={<Palette className="h-4 w-4 text-amber-600" />} label="Area artistica" value={service.area_artistica.nombre} />}
                  {service.publico_dirigido?.nombre && <InfoItem icon={<Users className="h-4 w-4 text-blue-600" />} label="Publico dirigido" value={service.publico_dirigido.nombre} />}
                </div>

                <div className="mt-6 pt-4 border-t border-gray-100 flex flex-col gap-2.5">
                  {whatsappUrl && (
                    <Button
                      onClick={() => window.open(whatsappUrl, "_blank")}
                      className="w-full rounded-xl gap-2 bg-[#25D366] hover:bg-[#1eb856] text-white"
                    >
                      <MessageCircle className="h-4 w-4" />Contactar por WhatsApp
                    </Button>
                  )}
                  <Button onClick={() => setShareOpen(true)} variant="outline" className="w-full rounded-xl gap-2 border-gray-200">
                    <Share2 className="h-4 w-4" />Compartir este talento
                  </Button>
                </div>
              </div>
            </div>
          </aside>
        </div>

        {/* SERVICIOS RELACIONADOS */}
        {relatedServices.length > 0 && (
          <section className="mt-24 border-t border-gray-200 pt-16">
            <div className="mb-8 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <div>
                <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-[#6b1d1d]/15 bg-[#6b1d1d]/5 px-3 py-1">
                  <Tag className="h-3.5 w-3.5 text-[#6b1d1d]" />
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#6b1d1d]">Area: {service.area_artistica?.nombre || "Cultural"}</span>
                </div>
                <h2 className="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">Mas talentos en Sogamoso</h2>
                <p className="mt-1 text-sm text-gray-600">Explora otros servicios culturales y artistas similares</p>
              </div>
              <Button asChild variant="ghost" className="self-start sm:self-auto text-[#6b1d1d] hover:text-[#8b2d2d]">
                <Link href="/servicios_culturales" className="gap-1.5 font-semibold">
                  Ver todos los servicios<ChevronRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>

            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {relatedServices.map((rel) => (
                <CulturalServiceCard key={rel.id_servicio_cultural} service={rel} />
              ))}
            </div>
          </section>
        )}
      </main>

      <ShareModal
        isOpen={shareOpen}
        onClose={() => setShareOpen(false)}
        shareUrl={typeof window !== "undefined" ? window.location.href : ""}
        title={service.nombre}
        message={`Descubre ${service.nombre} en Sogamoso`}
      />

      {posterOpen && (
        <ImageLightbox
          images={[{ url: posterImage, alt: service.nombre }]}
          title={service.nombre}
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
