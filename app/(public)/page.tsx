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
import { getEvents } from "@/lib/events"
import { getTourismPage } from "@/lib/tourism"
import { useLang, translate, dateLocale } from "@/lib/i18n"
import { ROUTES } from "@/lib/routes"

// Única imagen local cuando el registro no trae foto (no genéricas externas)
const FALLBACK = "/images/hero-sogamoso.jpg"

type Photo = { url_foto?: string; url?: string }
type ApiRecord = Record<string, any> & { fotos?: Photo[] }

type Highlight = {
  titleKey: string
  descriptionKey: string
  color: string
  icon: ComponentType<{ className?: string }>
}

const highlights: Highlight[] = [
  {
    icon: MuiscaSunIcon,
    titleKey: "home.h1Title",
    descriptionKey: "home.h1Desc",
    color: "gold",
  },
  {
    icon: Mountain,
    titleKey: "home.h2Title",
    descriptionKey: "home.h2Desc",
    color: "green",
  },
  {
    icon: Sparkles,
    titleKey: "home.h3Title",
    descriptionKey: "home.h3Desc",
    color: "wine",
  },
  {
    icon: CalendarDays,
    titleKey: "home.h4Title",
    descriptionKey: "home.h4Desc",
    color: "gold",
  },
]

const categoryCards = [
  { titleKey: "home.portalCard1Title", textKey: "home.portalCard1Text", image: "/images/attraction-museo-sol.jpg", icon: Mountain, href: ROUTES.atractivos },
  { titleKey: "home.portalCard2Title", textKey: "home.portalCard2Text", image: "/images/hero-sogamoso.jpg", icon: CalendarDays, href: ROUTES.eventos },
  { titleKey: "home.portalCard3Title", textKey: "home.portalCard3Text", image: "/images/attraction-catedral.jpg", icon: Hotel, href: ROUTES.prestadores },
  { titleKey: "home.portalCard4Title", textKey: "home.portalCard4Text", image: "/images/attraction-iza.jpg", icon: GraduationCap, href: ROUTES.serviciosCulturales },
]

const stories = [
  {
    eyebrowKey: "home.s1Eyebrow",
    titleKey: "home.s1Title",
    textKey: "home.s1Text",
    image: "/images/attraction-paramo.jpg",
    href: ROUTES.atractivos,
    icon: Mountain,
  },
  {
    eyebrowKey: "home.s2Eyebrow",
    titleKey: "home.s2Title",
    textKey: "home.s2Text",
    image: "/images/attraction-mongui.jpg",
    href: ROUTES.prestadores,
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

function getTitle(item: ApiRecord, lang: "es" | "en"): string {
  return item.titulo ?? item.nombre ?? item.nombre_evento ?? item.nombre_servicio ?? item.title ?? translate(lang, "home.defaultEventType")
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

function formatDate(value: string, lang: "es" | "en"): { day: string; month: string; full: string } {
  if (!value) return { day: "—", month: translate(lang, "home.dateTBDShort"), full: translate(lang, "home.dateTBD") }
  const date = new Date(value)
  const locale = lang === "en" ? "en-US" : "es-CO"
  if (Number.isNaN(date.getTime())) return { day: "—", month: translate(lang, "home.dateTBDShort"), full: value }
  return {
    day: new Intl.DateTimeFormat(locale, { day: "2-digit" }).format(date),
    month: new Intl.DateTimeFormat(locale, { month: "short" }).format(date).replace(".", "").toUpperCase(),
    full: new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric" }).format(date),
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
      <p className="text-[#6b1d1d] uppercase tracking-[0.18em] text-xs font-semibold mb-[18px]">{kicker}</p>
      <h2 className="text-3xl sm:text-4xl font-bold leading-tight tracking-tight text-gray-900 m-0">
        {title} <span className="block text-[#6b1d1d]">{accent}</span>
      </h2>
      {description && <p className="max-w-[620px] text-sm sm:text-base text-gray-500 leading-relaxed mt-[18px]">{description}</p>}
    </div>
  )
}

export default function HomePage() {
  const lang = useLang()
  const t = (key: string): string => translate(lang, key)
  const [heroImages, setHeroImages] = useState<string[]>([FALLBACK])
  const [current, setCurrent] = useState(0)
  const [events, setEvents] = useState<ApiRecord[]>([])
  const [culturalServices, setCulturalServices] = useState<ApiRecord[]>([])
  const [eventsLoading, setEventsLoading] = useState(true)
  const [cultureLoading, setCultureLoading] = useState(true)

  useEffect(() => {
    let active = true
    getTourismPage({ page: 1, perPage: 8 })
      .then((paged) => {
        const urls = paged.data.map((item) => getImage(item as unknown as ApiRecord)).filter(Boolean)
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
    // Endpoint real: GET /event (singular). Antes era "events" y devolvía 404.
    getEvents({ page: 1, perPage: 10 })
      .then((paged) => {
        const items = paged.data as unknown as ApiRecord[]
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
    { titleKey: "home.c1Title", tagKey: "home.c1Tag", image: heroImages[0] || FALLBACK, size: "bento-main" },
    { titleKey: "home.c2Title", tagKey: "home.c2Tag", image: heroImages[1] || FALLBACK, size: "bento-small" },
    { titleKey: "home.c3Title", tagKey: "home.c3Tag", image: heroImages[2] || FALLBACK, size: "bento-small" },
    { titleKey: "home.c4Title", tagKey: "home.c4Tag", image: heroImages[3] || FALLBACK, size: "bento-wide" },
  ]

  return (
    <main className="text-gray-900 bg-gray-50 font-sans overflow-hidden">
      {/* HERO SECTION */}
      <section className="min-h-[92svh] sm:min-h-[min(1250px,100svh)] relative flex items-center bg-[#1c3329] text-white overflow-hidden">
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
        <div className="relative z-[2] w-[min(1280px,calc(100%-64px))] mx-auto pt-[104px] pb-[110px] max-w-[1280px] sm:pt-[120px] sm:pb-[145px]">
          <div className="inline-flex gap-[9px] items-center px-[15px] py-[10px] border border-[rgba(255,255,255,.28)] bg-[rgba(255,255,255,.1)] backdrop-blur-[12px] rounded-[999px] text-[.82rem]">
            <MapPin size={15} className="text-[#d6ad58]" /> {t("home.badge")}
          </div>
          <p className="mt-[36px] mb-[8px] text-[#e4c77e] text-[.76rem] tracking-[.23em] uppercase font-bold">{t("home.eyebrow")}</p>
          <h1 className="text-4xl sm:text-6xl lg:text-7xl font-bold leading-tight tracking-tight max-w-[900px] my-0">
            {t("home.titleA")} <span className="block text-[#e1bd45]">{t("home.titleB")}</span>
          </h1>
          <p className="max-w-[570px] mt-[27px] mb-0 text-[clamp(1rem,1.5vw,1.16rem)] leading-[1.85] text-[rgba(255,255,255,.86)]">
            {t("home.heroDesc")}
          </p>
          <div className="flex gap-[13px] flex-wrap mt-[34px]">
            <Button asChild className="text-white bg-[#6b1d1d] border border-[#6b1d1d] min-h-[51px] inline-flex gap-[10px] items-center justify-center rounded-lg px-[22px] font-bold">
              <Link href={ROUTES.atractivos}><Compass size={18} /> {t("home.exploreBtn")} <ArrowUpRight size={17} /></Link>
            </Button>
            <Button asChild variant="outline" className="text-white border border-[rgba(255,255,255,.65)] bg-[rgba(255,255,255,.08)] backdrop-blur-[8px] min-h-[51px] inline-flex gap-[10px] items-center justify-center rounded-lg px-[22px] font-bold">
              <Link href={ROUTES.eventos}><CalendarDays size={18} /> {t("home.eventsBtn")}</Link>
            </Button>
          </div>
        </div>
        <div className="absolute z-[2] left-[max(32px,calc((100%-1280px)/2))] bottom-[34px] hidden md:flex items-center gap-[18px] uppercase tracking-[.16em] text-[.66rem] text-[rgba(255,255,255,.75)]">
          <span>{t("home.scrollHint")}</span>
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
        <div className="absolute z-[2] right-[max(32px,calc((100%-1280px)/2))] bottom-[32px] hidden md:flex gap-[10px] items-center text-[rgba(255,255,255,.6)] text-[.75rem]">
          <span className="text-white text-[1.2rem]">0{current + 1}</span>
          <i className="block h-[1px] w-[35px] bg-[rgba(255,255,255,.45)] not-italic" />
          0{heroImages.length}
        </div>
      </section>


      {/* HIGHLIGHTS */}
      <section className="pt-[100px] pb-[112px] bg-gray-50">
        <div className="w-[min(1280px,calc(100%-64px))] mx-auto">
          <div className="max-w-[760px] mx-auto mb-[54px] text-center reveal">
            <p className="text-[#6b1d1d] uppercase tracking-[0.18em] text-xs font-semibold mt-0 mb-[18px]">{t("home.highlightsKicker")}</p>
            <h2 className="text-3xl sm:text-4xl font-bold leading-tight tracking-tight text-gray-900 m-0">
              {t("home.highlightsTitleA")} <span className="block text-[#6b1d1d]">{t("home.highlightsTitleB")}</span>
            </h2>
            <p className="max-w-[620px] text-sm sm:text-base text-gray-500 leading-relaxed mx-auto mt-[18px] mb-0">{t("home.highlightsDesc")}</p>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-[repeat(4,1fr)]">
            {highlights.map((highlight) => {
              const Icon = highlight.icon
              return (
                <article key={highlight.titleKey} className="relative px-[27px] pt-[32px] pb-[35px] bg-white rounded-2xl border border-gray-200 shadow-sm min-h-[285px]">
                  <div className="w-[48px] h-[48px] rounded-lg grid place-items-center mb-[26px] bg-[#6b1d1d]/10 text-[#6b1d1d]">
                    <Icon className="h-6 w-6" />
                  </div>
                  <h3 className="text-lg font-bold tracking-tight text-gray-900 mt-0 mb-[12px] leading-snug">{t(highlight.titleKey)}</h3>
                  <p className="text-gray-500 text-sm leading-relaxed m-0">{t(highlight.descriptionKey)}</p>
                </article>
              )
            })}
          </div>
        </div>
      </section>

      {/* COLLAGE Atractivos */}
      <section className="bg-[#6b1d1d] text-white pt-[112px] pb-[120px]">
        <div className="w-[min(1280px,calc(100%-64px))] mx-auto grid grid-cols-1 gap-10 lg:grid-cols-[.8fr_1.4fr] lg:gap-[60px] items-start">
          <div className="lg:sticky lg:top-[100px] pt-[28px]">
            <p className="text-[#e1bd45] uppercase tracking-[0.18em] text-xs font-semibold mt-0 mb-[18px]">{t("home.collageKicker")}</p>
            <h2 className="text-3xl sm:text-4xl font-bold leading-tight tracking-tight m-0 max-w-[430px] text-white">
              {t("home.collageTitleA")} <span className="block text-[#e1bd45]">{t("home.collageTitleB")}</span>
            </h2>
            <p className="max-w-[390px] text-sm sm:text-base text-white/80 leading-relaxed mt-[22px]">{t("home.collageDesc")}</p>
            <Link href={ROUTES.atractivos} className="inline-flex items-center gap-[10px] text-[#e1bd45] font-bold text-[.9rem] mt-[25px]">{t("home.collageLink")} <ArrowRight size={18} /></Link>
          </div>
          <div className="grid grid-cols-1 gap-[14px] sm:grid-cols-[1.12fr_.88fr] sm:grid-rows-[230px_230px_200px]">
            {collage.map((item, index) => (
              <Link
                href={ROUTES.atractivos}
                key={t(item.titleKey)}
                className={`relative min-h-[180px] overflow-hidden rounded-2xl text-white bg-black/30 isolate ${item.size === "bento-main" ? "sm:row-span-2" : ""} ${item.size === "bento-wide" ? "col-span-full" : ""}`}
              >
                <ImageWithFallback src={item.image} alt={t(item.titleKey)} className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 hover:scale-105" />
                <div className="absolute inset-0 w-full h-full bg-[linear-gradient(0deg,rgba(13,28,22,0.82),transparent_75%)]" />
                <div className="absolute left-[24px] right-[24px] bottom-[23px]">
                  <span className="text-[#e1bd45] text-[.65rem] uppercase tracking-[.17em] font-bold">{t(item.tagKey)}</span>
                  <h3 className={`font-bold tracking-tight mt-[8px] mb-[4px] leading-tight ${item.size === "bento-main" ? "text-2xl sm:text-3xl" : "text-xl"}`}>{t(item.titleKey)}</h3>
                  <p className="m-0 text-[.8rem] text-[rgba(255,255,255,.78)]">{t("home.collageCardDesc")}</p>
                </div>
                <span className="absolute right-[17px] top-[17px] border border-[rgba(255,255,255,.55)] text-white rounded-[50%] w-[34px] h-[34px] grid place-items-center text-[.7rem]">0{index + 1}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* EVENTOS REALES */}
      <section className="w-[min(1280px,calc(100%-64px))] mx-auto pt-[150px] pb-[150px]">
        <div className="flex flex-wrap justify-between items-end gap-[28px] mb-[42px]">
          <SectionHeading kicker={t("home.eventsKicker")} title={t("home.eventsTitleA")} accent={t("home.eventsTitleB")} description={t("home.eventsDesc")} />
          <Link href={ROUTES.eventos} className="inline-flex items-center gap-[10px] text-[#6b1d1d] font-bold text-[.9rem] flex-shrink-0 mb-[8px]">{t("home.allEvents")} <ArrowUpRight size={18} /></Link>
        </div>
        {eventsLoading ? (
          <div className="flex items-center justify-center gap-[13px] p-[55px_20px] text-center text-gray-500 border border-dashed border-gray-200 rounded-2xl bg-white">
            <LoaderCircle className="animate-spin" /> {t("home.loadingEvents")}
          </div>
        ) : events.length ? (
          <div className="grid grid-cols-1 gap-[20px] sm:grid-cols-2 lg:grid-cols-[1.2fr_1fr_1fr] items-stretch">
            {events.map((event, index) => {
              const date = formatDate(getDate(event), lang)
              const image = getImage(event) || FALLBACK
              return (
                <Link
                  href={ROUTES.eventos}
                  key={String(event.id ?? event.evento_id ?? getTitle(event, lang))}
                  className="bg-white border border-gray-200 rounded-2xl shadow-sm text-gray-900 min-w-0 block overflow-hidden"
                >
                  <div className={`relative overflow-hidden bg-gray-100 ${index === 0 ? "h-[260px]" : "h-[215px]"}`}>
                    <ImageWithFallback src={image} alt={getTitle(event, lang)} className="w-full h-full object-cover" />
                    <span className="absolute left-[16px] top-[16px] flex flex-col items-center justify-center w-[58px] min-h-[66px] bg-white rounded-lg shadow-sm text-gray-900">
                      <b className="text-[1.6rem] font-bold leading-[1.1]">{date.day}</b>
                      <small className="text-[#6b1d1d] text-[.65rem] tracking-[.1em] font-bold">{date.month}</small>
                    </span>
                    <span className="absolute right-[14px] bottom-[14px] bg-[#6b1d1d] text-white w-[38px] h-[38px] grid place-items-center rounded-full">
                      <ArrowUpRight size={19} />
                    </span>
                  </div>
                  <div className="p-[24px_24px_27px]">
                    <p className="text-[#6b1d1d] uppercase tracking-[0.18em] text-xs font-semibold m-0 mb-[11px]">{event.tipo ?? event.categoria ?? event.tipo_evento ?? t("home.defaultEventType")}</p>
                    <h3 className="text-xl font-bold tracking-tight leading-snug m-0 mb-[15px]">{getTitle(event, lang)}</h3>
                    <p className="flex items-center gap-[7px] text-[#6b1d1d] text-[.78rem] font-semibold m-0"><CalendarDays size={15} /> {date.full}</p>
                    <p className="text-gray-500 text-sm leading-relaxed mt-[14px] mb-0">{getDescription(event) || t("home.eventFallbackDesc")}</p>
                  </div>
                </Link>
              )
            })}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center gap-[13px] p-[55px_20px] text-center text-gray-500 border border-dashed border-gray-200 rounded-2xl bg-white">
            <CalendarDays />
            <h3 className="text-gray-900 text-2xl font-bold tracking-tight m-0">{t("home.emptyEventsTitle")}</h3>
            <p className="m-0">{t("home.emptyEventsDesc")}</p>
            <Link href={ROUTES.eventos} className="inline-flex items-center gap-[10px] text-[#6b1d1d] font-bold text-[.9rem] mt-[6px]">{t("home.exploreAgenda")} <ArrowRight size={17} /></Link>
          </div>
        )}
      </section>

      {/* DIRECTORIO EDITORIAL */}
      <section className="bg-[#1c3329] text-white py-[140px]">
        <div className="w-[min(1280px,calc(100%-64px))] mx-auto grid grid-cols-1 gap-[24px] min-h-0 items-center lg:grid-cols-[.85fr_1fr_1fr] lg:min-h-[560px]">
          <div className="flex flex-col items-start justify-center pr-[30px] py-[36px]">
            <p className="text-[#e1bd45] uppercase tracking-[0.2em] text-xs font-semibold m-0 mb-[22px]">{t("home.dirKicker")}</p>
            <h2 className="text-4xl sm:text-5xl font-bold leading-tight tracking-tight m-0">{t("home.dirTitleA")} <span className="block text-[#e1bd45]">{t("home.dirTitleB")}</span></h2>
            <p className="text-white/80 text-base leading-relaxed my-[24px]">{t("home.dirDesc")}</p>
            <Link href={ROUTES.prestadores} className="inline-flex items-center gap-[12px] px-[24px] py-[18px] text-white font-bold text-[.95rem] bg-[#6b1d1d] no-underline rounded-lg transition-transform hover:translate-y-[-2px]">{t("home.dirCta")} <ArrowUpRight size={20} /></Link>
          </div>
          <Link href={ROUTES.prestadores} className="relative min-h-[380px] lg:min-h-[540px] overflow-hidden text-white bg-[#4c514b] block rounded-2xl group">
            <ImageWithFallback src={categoryCards[2].image} alt="Interior acogedor de un hospedaje" className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" />
            <div className="absolute inset-0 bg-[linear-gradient(0deg,rgba(15,24,20,0.88),rgba(15,24,20,0.1)_70%)]" />
            <div className="absolute z-[1] bottom-[36px] left-[32px] right-[32px]">
              <span className="flex gap-[8px] items-center text-[#e1bd45] text-[.75rem] uppercase tracking-[.15em] font-bold mb-[10px]"><Hotel size={18} /> {t("home.dirCard1Tag")}</span>
              <h3 className="text-3xl font-bold tracking-tight leading-tight my-[12px]">{t("home.dirCard1TitleA")} <span className="text-[#e1bd45]">{t("home.dirCard1TitleB")}</span></h3>
              <p className="text-[rgba(255,255,255,.85)] text-[.95rem] leading-[1.6] mb-[16px] m-0">{t("home.dirCard1Desc")}</p>
              <small className="flex items-center gap-[8px] text-[#e1bd45] text-[.85rem] font-semibold">{t("home.dirCard1Link")} <ArrowUpRight size={16} /></small>
            </div>
          </Link>
          <Link href={ROUTES.prestadores} className="relative min-h-[380px] lg:min-h-[540px] overflow-hidden text-white bg-[#4c514b] block rounded-2xl group">
            <ImageWithFallback src="/images/attraction-lago-tota.jpg" alt="Restaurante acogedor" className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" />
            <div className="absolute inset-0 bg-[linear-gradient(0deg,rgba(15,24,20,0.88),rgba(15,24,20,0.1)_70%)]" />
            <div className="absolute z-[1] bottom-[36px] left-[32px] right-[32px]">
              <span className="flex gap-[8px] items-center text-[#e1bd45] text-[.75rem] uppercase tracking-[.15em] font-bold mb-[10px]"><Utensils size={18} /> {t("home.dirCard2Tag")}</span>
              <h3 className="text-3xl font-bold tracking-tight leading-tight my-[12px]">{t("home.dirCard2TitleA")} <span className="text-[#e1bd45]">{t("home.dirCard2TitleB")}</span></h3>
              <p className="text-[rgba(255,255,255,.85)] text-[.95rem] leading-[1.6] mb-[16px] m-0">{t("home.dirCard2Desc")}</p>
              <small className="flex items-center gap-[8px] text-[#e1bd45] text-[.85rem] font-semibold">{t("home.dirCard2Link")} <ArrowUpRight size={16} /></small>
            </div>
          </Link>
        </div>
      </section>

      {/* SERVICIOS CULTURALES */}
      <section className="w-[min(1280px,calc(100%-64px))] mx-auto pt-[115px] pb-[120px]">
        <div className="flex flex-wrap justify-between items-end gap-[28px] mb-[42px]">
          <SectionHeading kicker={t("home.cultureKicker")} title={t("home.cultureTitleA")} accent={t("home.cultureTitleB")} description={t("home.cultureDesc")} />
          <Link href={ROUTES.serviciosCulturales} className="inline-flex items-center gap-[10px] text-[#6b1d1d] font-bold text-[.9rem] flex-shrink-0 mb-[8px]">{t("home.allCulture")} <ArrowUpRight size={18} /></Link>
        </div>
        {cultureLoading ? (
          <div className="flex items-center justify-center gap-[13px] p-[55px_20px] text-center text-gray-500 border border-dashed border-gray-200 rounded-2xl bg-white">
            <LoaderCircle className="animate-spin" /> {t("home.loadingCulture")}
          </div>
        ) : culturalServices.length ? (
          <div className="grid grid-cols-1 gap-[20px] sm:grid-cols-2 lg:grid-cols-[repeat(3,1fr)]">
            {culturalServices.map((service) => (
              <Link href={ROUTES.serviciosCulturales} key={String(service.id ?? service.servicio_id ?? getTitle(service, lang))} className="bg-white border border-gray-200 rounded-2xl shadow-sm text-gray-900 block overflow-hidden">
                <div className="h-[225px] relative overflow-hidden bg-gray-100">
                  <ImageWithFallback src={getImage(service) || FALLBACK} alt={getTitle(service, lang)} className="w-full h-full object-cover" />
                  <span className="absolute left-[16px] bottom-[16px] px-[11px] py-[8px] rounded-md text-white bg-[#6b1d1d]/90 text-[.65rem] tracking-[.1em] uppercase">{t("home.cultureExpBadge")}</span>
                </div>
                <div className="p-[25px_25px_27px]">
                  <p className="text-[#6b1d1d] uppercase tracking-[0.18em] text-xs font-semibold m-0 mb-[11px]">{service.categoria ?? service.tipo ?? service.area ?? t("home.cultureFallbackCat")}</p>
                  <h3 className="text-xl font-bold tracking-tight leading-snug m-0 mb-[12px]">{getTitle(service, lang)}</h3>
                  <p className="text-gray-500 text-sm leading-relaxed m-0">{getDescription(service) || t("home.cultureFallbackDesc")}</p>
                  <span className="inline-flex items-center gap-[8px] mt-[12px] text-[#6b1d1d] font-bold text-[.82rem]">{t("home.cultureCta")} <ArrowRight size={16} /></span>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center gap-[13px] p-[55px_20px] text-center text-gray-500 border border-dashed border-gray-200 rounded-2xl bg-white">
            <GraduationCap />
            <h3 className="text-gray-900 text-2xl font-bold tracking-tight m-0">{t("home.emptyCultureTitle")}</h3>
            <p className="m-0">{t("home.emptyCultureDesc")}</p>
            <Link href={ROUTES.serviciosCulturales} className="inline-flex items-center gap-[10px] text-[#6b1d1d] font-bold text-[.9rem] mt-[6px]">{t("home.exploreCulture")} <ArrowRight size={17} /></Link>
          </div>
        )}
      </section>

      {/* HISTORIAS EDITORIALES  */}
      <section className="bg-[#6b1d1d] text-white py-[100px] pb-[115px]">
        <div className="w-[min(1280px,calc(100%-64px))] mx-auto">
          <div className="max-w-[760px] mb-[50px]">
            <p className="text-[#e1bd45] uppercase tracking-[0.18em] text-xs font-semibold m-0 mb-[18px]">{t("home.storiesKicker")}</p>
            <h2 className="text-3xl sm:text-4xl font-bold leading-tight tracking-tight m-0 text-white">{t("home.storiesTitleA")} <span className="block text-[#e1bd45]">{t("home.storiesTitleB")}</span></h2>
          </div>
          <div className="grid gap-[65px]">
            {stories.map((story, index) => {
              const Icon = story.icon
              return (
                <article key={t(story.titleKey)} className={`grid grid-cols-1 gap-[clamp(35px,7vw,100px)] items-center ${index % 2 ? "lg:grid-cols-[.9fr_1.1fr]" : "lg:grid-cols-[1.1fr_.9fr]"}`}>
                  <Link href={story.href} className={`block relative min-h-[260px] lg:min-h-[350px] overflow-hidden rounded-2xl bg-black/25 ${index % 2 ? "lg:order-2" : ""}`}>
                    <ImageWithFallback src={story.image} alt={t(story.titleKey)} className="absolute inset-0 w-full h-full object-cover" />
                  </Link>
                  <div className="max-w-[500px]">
                    <p className="flex items-center gap-[9px] text-[#e1bd45] uppercase text-[.68rem] font-bold tracking-[.13em] m-0 mb-[20px]"><Icon size={16} /> {t(story.eyebrowKey)}</p>
                    <h3 className="text-3xl sm:text-4xl font-bold tracking-tight leading-tight m-0 mb-[20px]">{t(story.titleKey)}</h3>
                    <p className="text-white/80 leading-relaxed m-0 mb-[25px]">{t(story.textKey)}</p>
                    <Link href={story.href} className="inline-flex items-center gap-[10px] text-[#e1bd45] font-bold text-[.9rem]">{t("home.storiesLink")} <ArrowRight size={17} /></Link>
                  </div>
                </article>
              )
            })}
          </div>
        </div>
      </section>

      {/* EXPLORA EL PORTAL */}
      <section className="bg-white text-gray-900 pt-[110px] pb-[120px] border-t border-gray-200">
        <div className="w-[min(1280px,calc(100%-64px))] mx-auto">
          <div className="max-w-[760px] mb-[43px]">
            <p className="text-[#6b1d1d] uppercase tracking-[0.18em] text-xs font-semibold m-0 mb-[18px]">{t("home.portalKicker")}</p>
            <h2 className="text-3xl sm:text-4xl font-bold leading-tight tracking-tight m-0">{t("home.portalTitleA")} <span className="block text-[#6b1d1d]">{t("home.portalTitleB")}</span></h2>
            <p className="max-w-[620px] text-sm sm:text-base text-gray-500 leading-relaxed mt-[18px] mb-0">{t("home.portalDesc")}</p>
          </div>
          <div className="grid grid-cols-1 gap-[15px] sm:grid-cols-2 lg:grid-cols-[repeat(4,1fr)]">
            {categoryCards.map((card) => {
              const Icon = card.icon
              return (
                <Link href={card.href} key={card.titleKey} className="relative block h-[280px] sm:h-[340px] overflow-hidden rounded-2xl text-white bg-[#4c514b]">
                  <ImageWithFallback src={card.image} alt={t(card.titleKey)} className="absolute inset-0 w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-[linear-gradient(0deg,rgba(12,25,20,0.88),rgba(12,25,20,0.02)_80%)]" />
                  <div className="absolute bottom-[25px] left-[22px] right-[20px]">
                    <Icon size={20} className="text-[#e1bd45]" />
                    <h3 className="text-2xl font-bold tracking-tight my-[12px] mb-[8px]">{t(card.titleKey)}</h3>
                    <p className="text-[rgba(255,255,255,.8)] text-[.82rem] leading-[1.6] m-0 mb-[15px]">{t(card.textKey)}</p>
                    <span className="flex items-center gap-[8px] text-[#e1bd45] text-[.8rem] font-bold">{t("home.portalExplore")} <ArrowRight size={16} /></span>
                  </div>
                </Link>
              )
            })}
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="bg-[#6b1d1d] text-white text-center py-[75px] px-[24px]">
        <MuiscaSunIcon className="mx-auto mb-[18px] h-[42px] w-[42px] text-[#e1bd45]" />
        <p className="text-[#e1bd45] uppercase tracking-[.2em] text-[.68rem] font-bold m-0">{t("home.footerKicker")}</p>
        <h2 className="text-3xl sm:text-4xl font-bold tracking-tight my-[15px] mb-[25px]">{t("home.footerTitleA")} <span className="text-[#e1bd45]">{t("home.footerTitleB")}</span></h2>
        <Link href={ROUTES.atractivos} className="inline-flex items-center gap-[10px] text-white font-bold text-[.9rem]">{t("home.footerCta")} <ArrowRight size={17} /></Link>
      </footer>
    </main>
  )
}