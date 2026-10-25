"use client"

import { useEffect, useState, type ComponentType } from "react"
import Link from "next/link"
import {
  ArrowRight, ArrowUpRight, CalendarDays, Compass, GraduationCap,
  Hotel, MapPin, Mountain, Utensils, Sparkles, LoaderCircle,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { MuiscaSunIcon } from "@/components/icon-sol"
import { coverImage } from "@/lib/cover-image"
import { apiUrl } from "@/lib/api"

const FALLBACK = "https://images.unsplash.com/photo-1500534623283-312aade485b7?auto=format&fit=crop&w=1200&q=85"

type Photo = { url_foto?: string; url?: string }
type ApiRecord = Record<string, any> & { fotos?: Photo[] }

type Highlight = {
  title: string
  description: string
  color: string
  icon: ComponentType<{ className?: string }>
}

const highlights: Highlight[] = [
  {
    icon: MuiscaSunIcon,
    title: "Herencia Muisca",
    description: "Sogamoso fue uno de los centros ceremoniales más importantes de la cultura Muisca, hogar del legendario Templo del Sol.",
    color: "gold",
  },
  {
    icon: Mountain,
    title: "Naturaleza imponente",
    description: "Páramos, lagunas y montañas andinas crean escenarios ideales para conectar con la naturaleza.",
    color: "green",
  },
  {
    icon: Sparkles,
    title: "Hospitalidad boyacense",
    description: "Descubre la calidez de nuestra gente, sus costumbres y las tradiciones que siguen vivas.",
    color: "wine",
  },
  {
    icon: CalendarDays,
    title: "Cultura todo el año",
    description: "Ferias, encuentros, expresiones artísticas y celebraciones que reúnen a toda la comunidad.",
    color: "gold",
  },
]

const categoryCards = [
  { title: "Atractivos", text: "Paisajes, patrimonio y rincones para descubrir.", image: "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=900&q=85", icon: Mountain, href: "/atractivos" },
  { title: "Eventos", text: "La agenda viva de nuestra ciudad y sus tradiciones.", image: "https://images.unsplash.com/photo-1501386761578-eac5c94b800a?auto=format&fit=crop&w=900&q=85", icon: CalendarDays, href: "/eventos" },
  { title: "Prestadores", text: "Hospedajes, sabores y experiencias locales.", image: "https://images.unsplash.com/photo-1564501049412-61c2a3083791?auto=format&fit=crop&w=900&q=85", icon: Hotel, href: "/prestadores" },
  { title: "Cultura", text: "Cursos y saberes para aprender haciendo.", image: "https://images.unsplash.com/photo-1524178232363-1fb2b075b655?auto=format&fit=crop&w=900&q=85", icon: GraduationCap, href: "/servicios-culturales" },
]

const stories = [
  {
    eyebrow: "Atractivos de Sogamoso",
    title: "Un territorio para descubrir sin prisa",
    text: "Camina entre la memoria Muisca del Museo Arqueológico, contempla los paisajes de la región y déjate llevar por los senderos que abrazan las montañas boyacenses.",
    image: "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1200&q=85",
    href: "/atractivos",
    icon: Mountain,
  },
  {
    eyebrow: "Prestadores de servicios",
    title: "Todo lo que necesitas para quedarte",
    text: "Encuentra hospedajes con encanto, restaurantes de sabores boyacenses y experiencias locales para planear una visita memorable.",
    image: "https://images.unsplash.com/photo-1564501049412-61c2a3083791?auto=format&fit=crop&w=1200&q=85",
    href: "/prestadores",
    icon: Hotel,
  },
]

function getRecords(json: any): ApiRecord[] {
  if (Array.isArray(json)) return json
  if (Array.isArray(json?.data)) return json.data
  if (Array.isArray(json?.data?.data)) return json.data.data
  if (Array.isArray(json?.items)) return json.items
  if (Array.isArray(json?.results)) return json.results
  return []
}

function getTitle(item: ApiRecord): string {
  return item.titulo ?? item.nombre ?? item.nombre_evento ?? item.nombre_servicio ?? item.title ?? "Experiencia cultural"
}

function getDescription(item: ApiRecord): string {
  return item.descripcion ?? item.detalle ?? item.description ?? item.resumen ?? ""
}

function getImage(item: ApiRecord): string {
  // Portada: url_foto (top-level) > foto is_portada > fotos[0].
  // Se usa || para que "" no bloquee el fallback.
  const fromHelper = coverImage(item)
  if (fromHelper) return fromHelper
  const raw =
    (typeof item.imagen === "string" && item.imagen.trim()) ||
    (typeof item.imagen_url === "string" && item.imagen_url.trim()) ||
    (typeof item.foto === "string" && item.foto.trim()) ||
    ""
  return typeof raw === "string" ? raw : ""
}

function getDate(item: ApiRecord): string {
  return item.fecha_inicio ?? item.fecha_evento ?? item.fecha ?? item.fecha_realizacion ?? item.start_date ?? item.date ?? ""
}

function dateValue(value: string): number {
  if (!value) return Number.POSITIVE_INFINITY
  const parsed = new Date(value).getTime()
  return Number.isNaN(parsed) ? Number.POSITIVE_INFINITY : parsed
}

function formatDate(value: string): { day: string; month: string; full: string } {
  if (!value) return { day: "—", month: "FECHA", full: "Fecha por confirmar" }
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return { day: "—", month: "FECHA", full: value }
  return {
    day: new Intl.DateTimeFormat("es-CO", { day: "2-digit" }).format(date),
    month: new Intl.DateTimeFormat("es-CO", { month: "short" }).format(date).replace(".", "").toUpperCase(),
    full: new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "long", year: "numeric" }).format(date),
  }
}

async function fetchRecords(endpoint: string): Promise<ApiRecord[]> {
  try {
    const response = await fetch(apiUrl(endpoint), { cache: "no-store" })
    if (!response.ok) {
      console.warn(`Advertencia: No fue posible consultar ${endpoint} (Status: ${response.status})`)
      return []
    }
    return getRecords(await response.json())
  } catch (error) {
    console.error(`Error de red al consultar ${endpoint}:`, error)
    return []
  }
}

function ImageWithFallback({ src, alt, className = "" }: { src: string; alt: string; className?: string }) {
  const [imageSrc, setImageSrc] = useState(src || FALLBACK)
  useEffect(() => setImageSrc(src || FALLBACK), [src])
  return (
    <img
      src={imageSrc}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => { if (imageSrc !== FALLBACK) setImageSrc(FALLBACK) }}
      className={className}
    />
  )
}

function SectionHeading({ kicker, title, accent, description }: { kicker: string; title: string; accent: string; description?: string }) {
  return (
    <div className="max-w-[760px] reveal">
      <p className="text-[#176b50] uppercase tracking-[.17em] text-[.72rem] font-bold mb-[18px]">{kicker}</p>
      <h2 className="font-['Playfair_Display',Georgia,serif] text-[clamp(2.2rem,4.4vw,4rem)] leading-[1.08] tracking-[-.045em] m-0 font-semibold">
        {title} <em className="text-[#762f3e] font-medium italic">{accent}</em>
      </h2>
      {description && <p className="max-w-[620px] text-[#66716c] leading-[1.8] mt-[18px]">{description}</p>}
    </div>
  )
}

export default function HomePage() {
  const [heroImages, setHeroImages] = useState<string[]>([FALLBACK])
  const [current, setCurrent] = useState(0)
  const [events, setEvents] = useState<ApiRecord[]>([])
  const [culturalServices, setCulturalServices] = useState<ApiRecord[]>([])
  const [eventsLoading, setEventsLoading] = useState(true)
  const [cultureLoading, setCultureLoading] = useState(true)

  useEffect(() => {
    let active = true
    fetchRecords("tourism")
      .then((items) => {
        const urls = items.map(getImage).filter(Boolean)
        const unique = [...new Set(urls)].slice(0, 8)
        if (active && unique.length) {
          setHeroImages(unique)
          setCurrent(0)
        }
      })
      .catch((error) => console.error("Error al cargar atractivos:", error))
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (heroImages.length < 2) return
    const timer = window.setInterval(() => setCurrent((value) => (value + 1) % heroImages.length), 5000)
    return () => window.clearInterval(timer)
  }, [heroImages.length])

  useEffect(() => {
    let active = true
    fetchRecords("events")
      .then((items) => {
        const today = new Date()
        today.setHours(0, 0, 0, 0)
        const upcoming = items
          .filter((item) => {
            const value = getDate(item)
            return !value || dateValue(value) >= today.getTime()
          })
          .sort((a, b) => dateValue(getDate(a)) - dateValue(getDate(b)))
          .slice(0, 3)
        if (active) setEvents(upcoming)
      })
      .catch((error) => console.error("Error al cargar eventos:", error))
      .finally(() => { if (active) setEventsLoading(false) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    fetchRecords("cultural-services")
      .then((items) => {
        const shuffled = [...items].sort(() => Math.random() - 0.5).slice(0, 3)
        if (active) setCulturalServices(shuffled)
      })
      .catch((error) => console.error("Error al cargar servicios culturales:", error))
      .finally(() => { if (active) setCultureLoading(false) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    const nodes = document.querySelectorAll(".reveal")
    const observer = new IntersectionObserver(
      (entries) => entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible")
          observer.unobserve(entry.target)
        }
      }),
      { threshold: 0.12 },
    )
    nodes.forEach((node) => observer.observe(node))
    return () => observer.disconnect()
  }, [events.length, culturalServices.length])

  const collage = [
    { title: "Paisajes que inspiran", tag: "Naturaleza", image: heroImages[0] || FALLBACK, size: "bento-main" },
    { title: "Rincones por descubrir", tag: "Explora", image: heroImages[1] || categoryCards[0].image, size: "bento-small" },
    { title: "Memoria que permanece", tag: "Patrimonio", image: heroImages[2] || "https://images.unsplash.com/photo-1539650116574-75c0c6d73f6e?auto=format&fit=crop&w=900&q=85", size: "bento-small" },
    { title: "Montañas de Boyacá", tag: "Aventura", image: heroImages[3] || "https://images.unsplash.com/photo-1486911278844-a81c5267e227?auto=format&fit=crop&w=900&q=85", size: "bento-wide" },
  ]

  return (
    <main className="text-[#202b27] bg-[#f7f5f0] font-[DM_Sans,sans-serif] overflow-hidden">
      {/* HERO SECTION */}
      <section className="min-h-[min(1250px,100svh)] relative flex items-center bg-[#1c3329] text-white overflow-hidden">
        <div className="absolute inset-0 w-full h-full" aria-hidden="true">
          {heroImages.map((image, index) => (
            <img
              key={`${image}-${index}`}
              src={image}
              alt=""
              className={`absolute inset-0 w-full h-full object-cover transition-all duration-700 ease-in-out ${index === current ? "opacity-100 scale-100" : "opacity-0 scale-105"}`}
              onError={(event) => { event.currentTarget.src = FALLBACK }}
            />
          ))}
          <div className="absolute inset-0 w-full h-full bg-[image:linear-gradient(90deg,rgba(14,27,23,0.78)_0%,rgba(14,27,23,0.48)_48%,rgba(14,27,23,0.15)_100%),linear-gradient(0deg,rgba(12,24,20,0.56),transparent_40%)]" />
        </div>
        <div className="absolute z-[1] text-[#d6ad58] pointer-events-none opacity-[.14] w-[270px] h-[270px] right-[8%] top-[12%]">
          <MuiscaSunIcon className="h-full w-full" />
        </div>
        <div className="relative z-[2] w-[min(1280px,calc(100%-64px))] mx-auto pt-[120px] pb-[145px] max-w-[1280px]">
          <div className="inline-flex gap-[9px] items-center px-[15px] py-[10px] border border-[rgba(255,255,255,.28)] bg-[rgba(255,255,255,.1)] backdrop-blur-[12px] rounded-[999px] text-[.82rem]">
            <MapPin size={15} className="text-[#d6ad58]" /> Boyacá, Colombia
          </div>
          <p className="mt-[36px] mb-[8px] text-[#e4c77e] text-[.76rem] tracking-[.23em] uppercase font-bold">Bienvenidos a</p>
          <h1 className="font-['Playfair_Display',Georgia,serif] text-[clamp(3.8rem,9vw,7.6rem)] tracking-[-.065em] leading-[.99] max-w-[900px] my-0 font-semibold">
            Sogamoso <span className="block text-[#e5c77b] text-[.65em] tracking-[-.04em] mt-[12px]">Ciudad del Sol</span>
          </h1>
          <p className="max-w-[570px] mt-[27px] mb-0 text-[clamp(1rem,1.5vw,1.16rem)] leading-[1.85] text-[rgba(255,255,255,.86)]">
            Descubre el legado ancestral de la cultura Muisca, paisajes de ensueño y la calidez de nuestra gente en el corazón de los Andes colombianos.
          </p>
          <div className="flex gap-[13px] flex-wrap mt-[34px]">
            <Button asChild className="text-white bg-[#176b50] border border-[#176b50] min-h-[51px] inline-flex gap-[10px] items-center justify-center rounded-[4px] px-[22px] font-bold">
              <Link href="/atractivos"><Compass size={18} /> Explorar destinos <ArrowUpRight size={17} /></Link>
            </Button>
            <Button asChild variant="outline" className="text-white border border-[rgba(255,255,255,.65)] bg-[rgba(255,255,255,.08)] backdrop-blur-[8px] min-h-[51px] inline-flex gap-[10px] items-center justify-center rounded-[4px] px-[22px] font-bold">
              <Link href="/eventos"><CalendarDays size={18} /> Ver eventos</Link>
            </Button>
          </div>
        </div>
        <div className="absolute z-[2] left-[max(32px,calc((100%-1280px)/2))] bottom-[34px] flex items-center gap-[18px] uppercase tracking-[.16em] text-[.66rem] text-[rgba(255,255,255,.75)]">
          <span>Descubre lo que nos hace únicos</span>
          <div className="w-[65px] h-[1px] bg-[#d6ad58]" />
        </div>
        {heroImages.length > 1 && (
          <div className="absolute z-[3] bottom-[38px] left-[50%] flex gap-[8px] -translate-x-1/2">
            {heroImages.map((_, index) => (
              <button
                key={index}
                aria-label={`Mostrar imagen ${index + 1}`}
                aria-current={index === current}
                className={`h-[7px] border-0 rounded-[99px] cursor-pointer p-0 transition-all duration-300 ${index === current ? "w-[26px] bg-[#d6ad58]" : "w-[7px] bg-[rgba(255,255,255,.48)]"}`}
                onClick={() => setCurrent(index)}
              />
            ))}
          </div>
        )}
        <div className="absolute z-[2] right-[max(32px,calc((100%-1280px)/2))] bottom-[32px] flex gap-[10px] items-center text-[rgba(255,255,255,.6)] text-[.75rem]">
          <span className="text-white text-[1.2rem]">0{current + 1}</span>
          <i className="block h-[1px] w-[35px] bg-[rgba(255,255,255,.45)] not-italic" />
          0{heroImages.length}
        </div>
      </section>


      {/* HIGHLIGHTS */}
      <section className="pt-[100px] pb-[112px] bg-[#eeece5]">
        <div className="w-[min(1280px,calc(100%-64px))] mx-auto">
          <div className="max-w-[760px] mx-auto mb-[54px] text-center reveal">
            <p className="text-[#176b50] uppercase tracking-[.17em] text-[.72rem] font-bold mt-0 mb-[18px]">La esencia de nuestro territorio</p>
            <h2 className="font-['Playfair_Display',Georgia,serif] text-[clamp(2.2rem,4.4vw,4rem)] leading-[1.08] tracking-[-.045em] m-0 font-semibold">
              Sogamoso te espera <em className="text-[#762f3e] font-medium italic">con los brazos abiertos.</em>
            </h2>
            <p className="max-w-[620px] text-[#66716c] leading-[1.8] mx-auto mt-[18px] mb-0">Una ciudad donde la historia milenaria se encuentra con la belleza natural y la tradición viva.</p>
          </div>
          <div className="grid grid-cols-[repeat(4,1fr)] gap-[1px] bg-[rgba(32,43,39,.14)] border border-[rgba(32,43,39,.14)]">
            {highlights.map((highlight, index) => {
              const Icon = highlight.icon
              const iconBg = highlight.color === "gold" ? "#f1e5c8" : highlight.color === "green" ? "#dcebe2" : "#f0dfe2"
              const iconColor = highlight.color === "gold" ? "#97712b" : highlight.color === "green" ? "#176b50" : "#762f3e"
              return (
                <article key={highlight.title} className="relative px-[27px] pt-[32px] pb-[35px] bg-[#f7f5f0] min-h-[285px]">
                  <div className="w-[48px] h-[48px] rounded-[50%] grid place-items-center mb-[26px]" style={{ background: iconBg, color: iconColor }}>
                    <Icon className="h-6 w-6" />
                  </div>
                  <h3 className="font-['Playfair_Display',Georgia,serif] text-[1.35rem] mt-0 mb-[12px] leading-[1.2]">{highlight.title}</h3>
                  <p className="text-[#66716c] text-[.88rem] leading-[1.75] m-0">{highlight.description}</p>
                </article>
              )
            })}
          </div>
        </div>
      </section>

      {/* COLLAGE Atractivos */}
      <section className="bg-[#4b1f2b] text-white pt-[112px] pb-[120px]">
        <div className="w-[min(1280px,calc(100%-64px))] mx-auto grid grid-cols-[.8fr_1.4fr] gap-[60px] items-start">
          <div className="sticky top-[100px] pt-[28px]">
            <p className="text-[#e6cb86] uppercase tracking-[.17em] text-[.72rem] font-bold mt-0 mb-[18px]">Postales de nuestra tierra</p>
            <h2 className="font-['Playfair_Display',Georgia,serif] text-[clamp(2.2rem,4.4vw,4rem)] leading-[1.08] tracking-[-.045em] m-0 font-semibold max-w-[430px] text-white">
              Descubre la belleza <em className="text-[#e6cb86] font-medium italic">de Sogamoso.</em>
            </h2>
            <p className="max-w-[390px] text-[rgba(255,255,255,.8)] leading-[1.8] mt-[22px]">Una ciudad de paisajes amplios, historias profundas y lugares que se quedan contigo.</p>
            <Link href="/atractivos" className="inline-flex items-center gap-[10px] text-[#e6cb86] font-bold text-[.9rem] mt-[25px]">Ver atractivos <ArrowRight size={18} /></Link>
          </div>
          <div className="grid grid-cols-[1.12fr_.88fr] grid-rows-[230px_230px_200px] gap-[14px]">
            {collage.map((item, index) => (
              <Link
                href="/atractivos"
                key={item.title}
                className={`relative min-h-[180px] overflow-hidden rounded-[5px] text-white bg-[#35151e] isolate ${item.size === "bento-main" ? "row-span-2" : ""} ${item.size === "bento-wide" ? "col-span-full" : ""}`}
              >
                <ImageWithFallback src={item.image} alt={item.title} className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 hover:scale-105" />
                <div className="absolute inset-0 w-full h-full bg-[linear-gradient(0deg,rgba(13,28,22,0.82),transparent_75%)]" />
                <div className="absolute left-[24px] right-[24px] bottom-[23px]">
                  <span className="text-[#e6cb86] text-[.65rem] uppercase tracking-[.17em] font-bold">{item.tag}</span>
                  <h3 className={`font-['Playfair_Display',Georgia,serif] mt-[8px] mb-[4px] leading-[1.12] ${item.size === "bento-main" ? "text-[clamp(1.7rem,3vw,2.45rem)]" : "text-[clamp(1.15rem,2vw,1.7rem)]"}`}>{item.title}</h3>
                  <p className="m-0 text-[.8rem] text-[rgba(255,255,255,.78)]">Conoce lugares que cuentan nuestra historia</p>
                </div>
                <span className="absolute right-[17px] top-[17px] border border-[rgba(255,255,255,.55)] text-white rounded-[50%] w-[34px] h-[34px] grid place-items-center text-[.7rem]">0{index + 1}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* EVENTOS REALES */}
      <section className="w-[min(1280px,calc(100%-64px))] mx-auto pt-[150px] pb-[150px]">
        <div className="flex justify-between items-end gap-[28px] mb-[42px]">
          <SectionHeading kicker="Agenda viva" title="Lo que pasa" accent="próximamente." description="Planea tu visita alrededor de las experiencias que le dan vida a la ciudad." />
          <Link href="/eventos" className="inline-flex items-center gap-[10px] text-[#176b50] font-bold text-[.9rem] flex-shrink-0 mb-[8px]">Toda la agenda <ArrowUpRight size={18} /></Link>
        </div>
        {eventsLoading ? (
          <div className="flex items-center justify-center gap-[13px] p-[55px_20px] text-center text-[#66716c] border border-dashed border-[rgba(32,43,39,.13)]">
            <LoaderCircle className="animate-spin" /> Cargando próximos eventos…
          </div>
        ) : events.length ? (
          <div className="grid grid-cols-[1.2fr_1fr_1fr] gap-[20px] items-stretch">
            {events.map((event, index) => {
              const date = formatDate(getDate(event))
              const image = getImage(event) || categoryCards[1].image
              return (
                <Link
                  href="/eventos"
                  key={String(event.id ?? event.evento_id ?? getTitle(event))}
                  className="bg-[#fff] border border-[rgba(32,43,39,.13)] text-[#202b27] min-w-0 block"
                >
                  <div className={`relative overflow-hidden bg-[#e1e4dd] ${index === 0 ? "h-[260px]" : "h-[215px]"}`}>
                    <ImageWithFallback src={image} alt={getTitle(event)} className="w-full h-full object-cover" />
                    <span className="absolute left-[16px] top-[16px] flex flex-col items-center justify-center w-[58px] min-h-[66px] bg-[#f7f5f0] text-[#202b27]">
                      <b className="font-['Playfair_Display',Georgia,serif] text-[1.6rem] leading-[1.1]">{date.day}</b>
                      <small className="text-[#762f3e] text-[.65rem] tracking-[.1em] font-bold">{date.month}</small>
                    </span>
                    <span className="absolute right-[14px] bottom-[14px] bg-[#176b50] text-white w-[38px] h-[38px] grid place-items-center">
                      <ArrowUpRight size={19} />
                    </span>
                  </div>
                  <div className="p-[24px_24px_27px]">
                    <p className="text-[#176b50] uppercase tracking-[.17em] text-[.65rem] font-bold m-0 mb-[11px]">{event.tipo ?? event.categoria ?? event.tipo_evento ?? "Evento cultural"}</p>
                    <h3 className="font-['Playfair_Display',Georgia,serif] text-[1.45rem] leading-[1.2] m-0 mb-[15px]">{getTitle(event)}</h3>
                    <p className="flex items-center gap-[7px] text-[#762f3e] text-[.78rem] font-semibold m-0"><CalendarDays size={15} /> {date.full}</p>
                    <p className="text-[#66716c] text-[.85rem] leading-[1.7] mt-[14px] mb-0">{getDescription(event) || "Descubre esta experiencia y conoce más detalles en la agenda de eventos."}</p>
                  </div>
                </Link>
              )
            })}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center gap-[13px] p-[55px_20px] text-center text-[#66716c] border border-dashed border-[rgba(32,43,39,.13)]">
            <CalendarDays />
            <h3 className="font-['Playfair_Display',Georgia,serif] text-[#202b27] text-[1.5rem] m-0">Próximamente habrá nuevos eventos</h3>
            <p className="m-0">Consulta la agenda para conocer las actividades disponibles.</p>
            <Link href="/eventos" className="inline-flex items-center gap-[10px] text-[#176b50] font-bold text-[.9rem] mt-[6px]">Explorar agenda <ArrowRight size={17} /></Link>
          </div>
        )}
      </section>

      {/* DIRECTORIO EDITORIAL */}
      <section className="bg-[#1c3329] text-white py-[140px]">
        <div className="w-[min(1280px,calc(100%-64px))] mx-auto grid grid-cols-[.85fr_1fr_1fr] gap-[24px] min-h-[560px] items-center">
          <div className="flex flex-col items-start justify-center pr-[30px] py-[36px]">
            <p className="text-[#e6cb86] uppercase tracking-[.2em] text-[.8rem] font-bold m-0 mb-[22px]">Experiencias y Anfitriones</p>
            <h2 className="font-['Playfair_Display',Georgia,serif] text-[clamp(2.6rem,4vw,3.8rem)] leading-[1.12] tracking-[-.045em] m-0 font-semibold">Descubre el hogar <em className="text-[#e6cb86] font-medium italic">lejos de casa.</em></h2>
            <p className="text-[rgba(255,255,255,.85)] text-[1.1rem] leading-[1.9] my-[24px]">Sumérgete en la auténtica hospitalidad de nuestra tierra, saborea cada rincón y encuentra alojamientos diseñados para hacer de tu estadía una memoria inolvidable en el corazón de Boyacá.</p>
            <Link href="/prestadores" className="inline-flex items-center gap-[12px] px-[24px] py-[18px] text-white font-bold text-[.95rem] bg-[#4b1f2b] no-underline rounded-[4px] transition-transform hover:translate-y-[-2px]">Explorar todo el directorio <ArrowUpRight size={20} /></Link>
          </div>
          <Link href="/prestadores" className="relative min-h-[540px] overflow-hidden text-white bg-[#4c514b] block rounded-[6px] group">
            <ImageWithFallback src={categoryCards[2].image} alt="Interior acogedor de un hospedaje" className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" />
            <div className="absolute inset-0 bg-[linear-gradient(0deg,rgba(15,24,20,0.88),rgba(15,24,20,0.1)_70%)]" />
            <div className="absolute z-[1] bottom-[36px] left-[32px] right-[32px]">
              <span className="flex gap-[8px] items-center text-[#e6cb86] text-[.75rem] uppercase tracking-[.15em] font-bold mb-[10px]"><Hotel size={18} /> Hospedaje</span>
              <h3 className="font-['Playfair_Display',Georgia,serif] text-[clamp(2rem,2.8vw,2.8rem)] leading-[1.1] my-[12px]">Refugios de <em className="text-[#e6cb86] font-medium italic">calidez andina.</em></h3>
              <p className="text-[rgba(255,255,255,.85)] text-[.95rem] leading-[1.6] mb-[16px] m-0">Alojamientos llenos de encanto local, perfectos para descansar después de explorar las montañas.</p>
              <small className="flex items-center gap-[8px] text-[#e6cb86] text-[.85rem] font-semibold">Ver alojamientos disponibles <ArrowUpRight size={16} /></small>
            </div>
          </Link>
          <Link href="/prestadores" className="relative min-h-[540px] overflow-hidden text-white bg-[#4c514b] block rounded-[6px] group">
            <ImageWithFallback src="https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1400&q=85" alt="Restaurante acogedor" className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" />
            <div className="absolute inset-0 bg-[linear-gradient(0deg,rgba(15,24,20,0.88),rgba(15,24,20,0.1)_70%)]" />
            <div className="absolute z-[1] bottom-[36px] left-[32px] right-[32px]">
              <span className="flex gap-[8px] items-center text-[#e6cb86] text-[.75rem] uppercase tracking-[.15em] font-bold mb-[10px]"><Utensils size={18} /> Sabores de la Tierra</span>
              <h3 className="font-['Playfair_Display',Georgia,serif] text-[clamp(2rem,2.8vw,2.8rem)] leading-[1.1] my-[12px]">Gastronomía con <em className="text-[#e6cb86] font-medium italic">identidad viva.</em></h3>
              <p className="text-[rgba(255,255,255,.85)] text-[.95rem] leading-[1.6] mb-[16px] m-0">Degusta los platos típicos y la cocina de autor que despiertan los sentidos en cada bocado.</p>
              <small className="flex items-center gap-[8px] text-[#e6cb86] text-[.85rem] font-semibold">Descubrir experiencias culinarias <ArrowUpRight size={16} /></small>
            </div>
          </Link>
        </div>
      </section>

      {/* SERVICIOS CULTURALES */}
      <section className="w-[min(1280px,calc(100%-64px))] mx-auto pt-[115px] pb-[120px]">
        <div className="flex justify-between items-end gap-[28px] mb-[42px]">
          <SectionHeading kicker="Aprender también es viajar" title="Manos que crean," accent="historias que viven." description="Experiencias para acercarte a los conocimientos, expresiones y prácticas que mantienen viva la identidad local." />
          <Link href="/servicios-culturales" className="inline-flex items-center gap-[10px] text-[#176b50] font-bold text-[.9rem] flex-shrink-0 mb-[8px]">Ver todos los servicios <ArrowUpRight size={18} /></Link>
        </div>
        {cultureLoading ? (
          <div className="flex items-center justify-center gap-[13px] p-[55px_20px] text-center text-[#66716c] border border-dashed border-[rgba(32,43,39,.13)]">
            <LoaderCircle className="animate-spin" /> Explorando experiencias culturales…
          </div>
        ) : culturalServices.length ? (
          <div className="grid grid-cols-[repeat(3,1fr)] gap-[20px]">
            {culturalServices.map((service, index) => (
              <Link href="/servicios-culturales" key={String(service.id ?? service.servicio_id ?? getTitle(service))} className="bg-white border border-[rgba(32,43,39,.13)] text-[#202b27] block">
                <div className="h-[225px] relative overflow-hidden bg-[#e1e4dd]">
                  <ImageWithFallback src={getImage(service) || ["https://images.unsplash.com/photo-1565193566173-7a0ee3dbe261?auto=format&fit=crop&w=1000&q=85", "https://images.unsplash.com/photo-1556910103-1c02745aae4d?auto=format&fit=crop&w=1000&q=85", "https://images.unsplash.com/photo-1511379938547-c1f69419868d?auto=format&fit=crop&w=1000&q=85"][index]} alt={getTitle(service)} className="w-full h-full object-cover" />
                  <span className="absolute left-[16px] bottom-[16px] px-[11px] py-[8px] text-white bg-[rgba(23,107,80,.9)] text-[.65rem] tracking-[.1em] uppercase">Experiencia</span>
                </div>
                <div className="p-[25px_25px_27px]">
                  <p className="text-[#176b50] uppercase tracking-[.17em] text-[.65rem] font-bold m-0 mb-[11px]">{service.categoria ?? service.tipo ?? service.area ?? "Cultura y tradición"}</p>
                  <h3 className="font-['Playfair_Display',Georgia,serif] text-[1.45rem] leading-[1.2] m-0 mb-[12px]">{getTitle(service)}</h3>
                  <p className="text-[#66716c] text-[.85rem] leading-[1.75] m-0">{getDescription(service) || "Conoce esta experiencia cultural y descubre cómo participar."}</p>
                  <span className="inline-flex items-center gap-[8px] mt-[12px] text-[#176b50] font-bold text-[.82rem]">Conocer experiencia <ArrowRight size={16} /></span>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center gap-[13px] p-[55px_20px] text-center text-[#66716c] border border-dashed border-[rgba(32,43,39,.13)]">
            <GraduationCap />
            <h3 className="font-['Playfair_Display',Georgia,serif] text-[#202b27] text-[1.5rem] m-0">Estamos preparando nuevas experiencias</h3>
            <p className="m-0">Visita la sección de servicios culturales para consultar la oferta disponible.</p>
            <Link href="/servicios-culturales" className="inline-flex items-center gap-[10px] text-[#176b50] font-bold text-[.9rem] mt-[6px]">Explorar cultura <ArrowRight size={17} /></Link>
          </div>
        )}
      </section>

      {/* HISTORIAS EDITORIALES  */}
      <section className="bg-[#4b1f2b] text-white py-[100px] pb-[115px]">
        <div className="w-[min(1280px,calc(100%-64px))] mx-auto">
          <div className="max-w-[760px] mb-[50px]">
            <p className="text-[#e6cb86] uppercase tracking-[.17em] text-[.72rem] font-bold m-0 mb-[18px]">Vive Sogamoso</p>
            <h2 className="font-['Playfair_Display',Georgia,serif] text-[clamp(2.2rem,4.4vw,4rem)] leading-[1.08] tracking-[-.045em] m-0 font-semibold text-white">Cada rincón <em className="text-[#e6cb86] font-medium italic">tiene una historia.</em></h2>
          </div>
          <div className="grid gap-[65px]">
            {stories.map((story, index) => {
              const Icon = story.icon
              return (
                <article key={story.title} className={`grid gap-[clamp(35px,7vw,100px)] items-center ${index % 2 ? "grid-cols-[.9fr_1.1fr]" : "grid-cols-[1.1fr_.9fr]"}`}>
                  <Link href={story.href} className={`block relative min-h-[350px] overflow-hidden bg-[#35151e] ${index % 2 ? "order-2" : ""}`}>
                    <ImageWithFallback src={story.image} alt={story.title} className="absolute inset-0 w-full h-full object-cover" />
                  </Link>
                  <div className="max-w-[500px]">
                    <p className="flex items-center gap-[9px] text-[#e6cb86] uppercase text-[.68rem] font-bold tracking-[.13em] m-0 mb-[20px]"><Icon size={16} /> {story.eyebrow}</p>
                    <h3 className="font-['Playfair_Display',Georgia,serif] text-[clamp(2rem,3.5vw,3.2rem)] leading-[1.1] m-0 mb-[20px]">{story.title}</h3>
                    <p className="text-[rgba(255,255,255,.85)] leading-[1.9] m-0 mb-[25px]">{story.text}</p>
                    <Link href={story.href} className="inline-flex items-center gap-[10px] text-[#e6cb86] font-bold text-[.9rem]">Conoce más <ArrowRight size={17} /></Link>
                  </div>
                </article>
              )
            })}
          </div>
        </div>
      </section>

      {/* EXPLORA EL PORTAL */}
      <section className="bg-[#eeece5] text-[#202b27] pt-[110px] pb-[120px]">
        <div className="w-[min(1280px,calc(100%-64px))] mx-auto">
          <div className="max-w-[760px] mb-[43px]">
            <p className="text-[#176b50] uppercase tracking-[.17em] text-[.72rem] font-bold m-0 mb-[18px]">Todo en un solo lugar</p>
            <h2 className="font-['Playfair_Display',Georgia,serif] text-[clamp(2.2rem,4.4vw,4rem)] leading-[1.08] tracking-[-.045em] m-0 font-semibold">Elige tu próxima <em className="text-[#762f3e] font-medium italic">experiencia.</em></h2>
            <p className="max-w-[620px] text-[#66716c] leading-[1.8] mt-[18px] mb-0">Encuentra inspiración, organiza tu visita y descubre todo lo que Sogamoso tiene para ofrecer.</p>
          </div>
          <div className="grid grid-cols-[repeat(4,1fr)] gap-[15px]">
            {categoryCards.map((card) => {
              const Icon = card.icon
              return (
                <Link href={card.href} key={card.title} className="relative block h-[340px] overflow-hidden text-white bg-[#4c514b]">
                  <ImageWithFallback src={card.image} alt={card.title} className="absolute inset-0 w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-[linear-gradient(0deg,rgba(12,25,20,0.88),rgba(12,25,20,0.02)_80%)]" />
                  <div className="absolute bottom-[25px] left-[22px] right-[20px]">
                    <Icon size={20} className="text-[#e6cb86]" />
                    <h3 className="font-['Playfair_Display',Georgia,serif] text-[1.7rem] my-[12px] mb-[8px]">{card.title}</h3>
                    <p className="text-[rgba(255,255,255,.8)] text-[.82rem] leading-[1.6] m-0 mb-[15px]">{card.text}</p>
                    <span className="flex items-center gap-[8px] text-[#e6cb86] text-[.8rem] font-bold">Explorar <ArrowRight size={16} /></span>
                  </div>
                </Link>
              )
            })}
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="bg-[#4b1f2b] text-white text-center py-[75px] px-[24px]">
        <MuiscaSunIcon className="mx-auto mb-[18px] h-[42px] w-[42px] text-[#d6ad58]" />
        <p className="text-[#e6cb86] uppercase tracking-[.2em] text-[.68rem] font-bold m-0">Boyacá, Colombia</p>
        <h2 className="font-['Playfair_Display',Georgia,serif] text-[clamp(2rem,4vw,3.4rem)] my-[15px] mb-[25px]">Sogamoso, <em className="text-[#e6cb86] font-medium italic">Ciudad del Sol.</em></h2>
        <Link href="/atractivos" className="inline-flex items-center gap-[10px] text-white font-bold text-[.9rem]">Empieza a descubrir <ArrowRight size={17} /></Link>
      </footer>
    </main>
  )
}