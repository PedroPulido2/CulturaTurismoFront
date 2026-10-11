"use client"

import { useState, useCallback, useEffect, useRef } from "react"
import Link from "next/link"
import { ArrowUpRight, CalendarDays, MapPin, ChevronLeft, ChevronRight } from "lucide-react"
import useEmblaCarousel from "embla-carousel-react"
import { gdriveUrl, type EventRecord } from "@/lib/events"
import { cn } from "@/lib/utils"

// Imágenes de fallback con distintas paletas cromáticas para testear el degradado dinámico
const FALLBACK_IMAGES = [
  "https://images.unsplash.com/photo-1533174072545-7a4b6ad7a6c3?w=800&h=1000&fit=crop", // Festividad dorada / ámbar
  "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=800&h=1000&fit=crop", // Concierto rojo vino / borgoña
  "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=800&h=1000&fit=crop", // Luces neón violeta / púrpura
  "https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?w=800&h=1000&fit=crop", // Parque verde esmeralda / naturaleza
  "https://images.unsplash.com/photo-1501281668745-f7f57925c3b4?w=800&h=1000&fit=crop", // Festival nocturno azul medianoche
  "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=800&h=1000&fit=crop", // Noche cálida ocre / dorada
  "https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=800&h=1000&fit=crop", // Carnaval cultural carmesí
  "https://images.unsplash.com/photo-1506157786151-b8491531f063?w=800&h=1000&fit=crop", // Atardecer turquesa y naranja
]

// Paletas predeterminadas de respaldo que armonizan con cada fallback
const FALLBACK_PALETTES = [
  "rgb(38, 20, 8)",    // Ámbar profundo
  "rgb(42, 10, 18)",   // Rojo vino / vino tinto
  "rgb(28, 12, 44)",   // Violeta oscuro
  "rgb(10, 32, 20)",   // Esmeralda bosque
  "rgb(12, 22, 42)",   // Azul medianoche
  "rgb(40, 24, 6)",    // Dorado tostado
  "rgb(44, 14, 12)",   // Carmesí profundo
  "rgb(12, 34, 38)",   // Turquesa oscuro
]

function formatCarouselDate(dateString: string) {
  if (!dateString) return "Fecha por confirmar"
  const date = new Date(`${dateString}T00:00:00`)
  if (Number.isNaN(date.getTime())) return dateString

  const formatted = new Intl.DateTimeFormat("es-CO", {
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(date)

  return formatted.charAt(0).toUpperCase() + formatted.slice(1)
}

interface EventCarouselCardProps {
  event: EventRecord
  index: number
}

function EventCarouselCard({ event, index }: EventCarouselCardProps) {
  const fallbackImg = FALLBACK_IMAGES[index % FALLBACK_IMAGES.length]
  const fallbackColor = FALLBACK_PALETTES[index % FALLBACK_PALETTES.length]
  const [dominantColor, setDominantColor] = useState<string>(fallbackColor)

  const isOldGenericImage =
    !event.imageUrl ||
    (event.imageUrl.includes("photo-1533174072545-7a4b6ad7a6c3") && index > 0)

  const initialImage = isOldGenericImage ? fallbackImg : (gdriveUrl(event.imageUrl) || fallbackImg)
  const [imageSrc, setImageSrc] = useState(initialImage)

  useEffect(() => {
    const isGeneric =
      !event.imageUrl ||
      (event.imageUrl.includes("photo-1533174072545-7a4b6ad7a6c3") && index > 0)
    setImageSrc(isGeneric ? fallbackImg : (gdriveUrl(event.imageUrl) || fallbackImg))
  }, [event.imageUrl, fallbackImg, index])

  // Extraer el color predominante de la imagen mediante Canvas
  const handleImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    try {
      const img = e.currentTarget
      const canvas = document.createElement("canvas")
      const ctx = canvas.getContext("2d", { willReadFrequently: true })
      if (!ctx) return

      canvas.width = 40
      canvas.height = 40
      ctx.drawImage(img, 0, 0, 40, 40)

      // Muestrear los píxeles de la mitad inferior (donde se ubica el degradado)
      const imgData = ctx.getImageData(0, 15, 40, 25).data
      let r = 0, g = 0, b = 0, count = 0

      for (let i = 0; i < imgData.length; i += 4) {
        r += imgData[i]
        g += imgData[i + 1]
        b += imgData[i + 2]
        count++
      }

      if (count > 0) {
        let avgR = Math.round(r / count)
        let avgG = Math.round(g / count)
        let avgB = Math.round(b / count)

        // Calibrar la luminosidad para que el degradado sea oscuro, rico y el texto blanco sea 100% legible
        const maxC = Math.max(avgR, avgG, avgB)
        const factor = maxC > 180 ? 0.35 : maxC > 120 ? 0.5 : maxC > 70 ? 0.7 : 0.85
        avgR = Math.round(avgR * factor)
        avgG = Math.round(avgG * factor)
        avgB = Math.round(avgB * factor)

        setDominantColor(`rgb(${avgR}, ${avgG}, ${avgB})`)
      }
    } catch {
      // Si el navegador bloquea CORS del canvas, se conserva el color de la paleta de respaldo
    }
  }

  // Extraer números RGB para la sintaxis rgba
  const rgbValues = dominantColor.replace(/[^0-9,]/g, "")

  return (
    <Link
      href={`/eventos/${event.id}`}
      style={{ backgroundColor: dominantColor }}
      className="group relative block h-[480px] w-full overflow-hidden rounded-[32px] border border-white/10 shadow-2xl transition-all duration-500 hover:-translate-y-2 hover:shadow-black/60"
    >
      {/* Imagen de fondo */}
      <img
        src={imageSrc}
        crossOrigin="anonymous"
        alt={event.nombre}
        loading="lazy"
        onLoad={handleImageLoad}
        referrerPolicy="no-referrer"
        onError={() => {
          setImageSrc(fallbackImg)
        }}
        className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
      />

      {/* Gradiente superior sutil para resaltar controles */}
      <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/60 to-transparent" />

      {/* Gradiente ambiental dinámico basado en el color predominante de la imagen */}
      <div
        className="absolute inset-0 transition-all duration-700"
        style={{
          background: `linear-gradient(to top, rgba(${rgbValues}, 0.98) 0%, rgba(${rgbValues}, 0.88) 45%, rgba(${rgbValues}, 0.2) 75%, transparent 100%)`,
        }}
      />

      {/* Botones superiores tipo glassmorphism */}
      <div className="absolute inset-x-0 top-5 flex items-center justify-end px-5 z-20">
        <div
          aria-hidden="true"
          className="flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-black/30 text-white backdrop-blur-md transition-all duration-300 group-hover:bg-white group-hover:text-black group-hover:scale-110"
        >
          <ArrowUpRight className="h-5 w-5 transition-colors" />
        </div>
      </div>

      {/* Contenido inferior */}
      <div className="absolute inset-x-0 bottom-0 z-20 flex flex-col items-center px-6 pb-8 pt-4 text-center">
        {/* Título en tipografía elegante serif */}
        <h3 className="font-serif text-2xl font-bold tracking-tight text-white drop-shadow-md line-clamp-2 px-1">
          {event.nombre}
        </h3>

        {/* Fecha y Hora */}
        <div className="mt-3 flex items-center justify-center gap-2 text-sm text-white/90">
          <CalendarDays className="h-4 w-4 text-[#e1bd45]" />
          <span className="font-medium drop-shadow-sm">
            {formatCarouselDate(event.fechaInicio)}
          </span>
        </div>

        {/* Ubicación */}
        <div className="mt-1 flex items-center justify-center gap-1.5 text-xs text-white/75">
          <MapPin className="h-3.5 w-3.5 text-[#e1bd45] shrink-0" />
          <span className="truncate max-w-[220px]">
            {event.direccion || "Sogamoso, Boyacá"}
          </span>
        </div>
      </div>
    </Link>
  )
}

interface EventCarouselProps {
  events: EventRecord[]
  isLoading?: boolean
}

export function EventCarousel({ events, isLoading }: EventCarouselProps) {
  const [emblaRef, emblaApi] = useEmblaCarousel({
    align: "start",
    loop: true,
    slidesToScroll: 1,
  })

  const [canScrollPrev, setCanScrollPrev] = useState(false)
  const [canScrollNext, setCanScrollNext] = useState(false)
  const [isPaused, setIsPaused] = useState(false)

  const onSelect = useCallback(() => {
    if (!emblaApi) return
    setCanScrollPrev(emblaApi.canScrollPrev())
    setCanScrollNext(emblaApi.canScrollNext())
  }, [emblaApi])

  useEffect(() => {
    if (!emblaApi) return
    onSelect()
    emblaApi.on("select", onSelect)
    emblaApi.on("reInit", onSelect)
    return () => {
      emblaApi.off("select", onSelect)
    }
  }, [emblaApi, onSelect])

  // Desplazamiento automático (Autoplay) cada 4 segundos, se pausa al posar el cursor
  useEffect(() => {
    if (!emblaApi || isLoading || isPaused) return

    const timer = setInterval(() => {
      emblaApi.scrollNext()
    }, 4000)

    return () => clearInterval(timer)
  }, [emblaApi, isLoading, isPaused])

  const scrollPrev = useCallback(() => {
    emblaApi?.scrollPrev()
  }, [emblaApi])

  const scrollNext = useCallback(() => {
    emblaApi?.scrollNext()
  }, [emblaApi])

  if (isLoading) {
    return (
      <section className="mb-10 w-full bg-white">
        <div className="overflow-hidden">
          <div className="-ml-4 flex py-2">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="min-w-0 shrink-0 grow-0 pl-4 basis-full sm:basis-1/2 md:basis-1/3 lg:basis-1/4 xl:basis-1/4"
              >
                <div className="h-[480px] w-full overflow-hidden rounded-[32px] bg-white shadow-sm border border-gray-100">
                  <div className="h-full w-full animate-pulse bg-gray-200" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    )
  }

  if (!events || events.length === 0) {
    return null
  }

  return (
    <section
      className="relative group/carousel mb-10 w-full bg-white px-2 sm:px-3"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      {/* Botón flotante al extremo izquierdo (por encima de las tarjetas) */}
      <button
        onClick={(e) => {
          e.preventDefault()
          scrollPrev()
        }}
        aria-label="Evento anterior"
        className="absolute -left-2 sm:-left-3 top-1/2 -translate-y-1/2 z-30 flex h-12 w-12 items-center justify-center rounded-full border border-white/20 bg-black/60 text-white shadow-2xl backdrop-blur-md transition-all duration-300 hover:scale-110 hover:bg-white hover:text-[#6b1d1d] hover:border-white active:scale-95"
      >
        <ChevronLeft className="h-6 w-6" />
      </button>

      {/* Viewport del carrusel */}
      <div className="overflow-hidden rounded-[36px]" ref={emblaRef}>
        <div className="-ml-4 flex py-2">
          {events.map((event, index) => (
            <div
              key={event.id}
              className="min-w-0 shrink-0 grow-0 pl-4 basis-full sm:basis-1/2 md:basis-1/3 lg:basis-1/4 xl:basis-1/4"
            >
              <EventCarouselCard event={event} index={index} />
            </div>
          ))}
        </div>
      </div>

      {/* Botón flotante al extremo derecho (por encima de las tarjetas) */}
      <button
        onClick={(e) => {
          e.preventDefault()
          scrollNext()
        }}
        aria-label="Siguiente evento"
        className="absolute -right-2 sm:-right-3 top-1/2 -translate-y-1/2 z-30 flex h-12 w-12 items-center justify-center rounded-full border border-white/20 bg-black/60 text-white shadow-2xl backdrop-blur-md transition-all duration-300 hover:scale-110 hover:bg-white hover:text-[#6b1d1d] hover:border-white active:scale-95"
      >
        <ChevronRight className="h-6 w-6" />
      </button>
    </section>
  )
}
