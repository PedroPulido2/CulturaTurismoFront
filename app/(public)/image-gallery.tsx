"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { ChevronLeft, ChevronRight, Expand, Pause, Play } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  type CarouselApi,
} from "@/components/ui/carousel"
import { cn } from "@/lib/utils"
import { gdriveUrl } from "@/lib/events"
import { ImageLightbox } from "@/components/image-lightbox"

interface ImageGalleryProps {
  images: {
    id: number | string
    url: string
    alt?: string
  }[]
  nombre: string
  autoPlayInterval?: number
  /** Imagen local de respaldo si alguna foto falla (404/403). */
  fallbackImage?: string
}

const DEFAULT_FALLBACK_IMAGE = "/images/portada.jpeg"

function withFallback(e: React.SyntheticEvent<HTMLImageElement>, fallback: string) {
  const img = e.currentTarget
  if (img.dataset.fbk || !fallback || img.src === fallback) return
  img.dataset.fbk = "1"
  img.src = fallback
}

export function ImageGallery({ images, nombre, autoPlayInterval = 7000, fallbackImage = DEFAULT_FALLBACK_IMAGE }: ImageGalleryProps) {
  const [api, setApi] = useState<CarouselApi>()
  const [current, setCurrent] = useState(0)
  const [count, setCount] = useState(0)
  const [isPlaying, setIsPlaying] = useState(true)
  const [isHovered, setIsHovered] = useState(false)
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const timerRef = useRef<NodeJS.Timeout | null>(null)

  const normalized = (images || []).map((img, i) => ({
    id: img.id ?? i,
    url: gdriveUrl(img.url),
    alt: img.alt || `${nombre} - Imagen ${i + 1}`,
  }))

  const onSelect = useCallback((carouselApi: CarouselApi) => {
    if (!carouselApi) return
    setCurrent(carouselApi.selectedScrollSnap())
    setCount(carouselApi.scrollSnapList().length)
  }, [])

  useEffect(() => {
    if (!api) return
    onSelect(api)
    api.on("select", onSelect)
    api.on("reInit", onSelect)
    return () => {
      api.off("select", onSelect)
    }
  }, [api, onSelect])

  // Autoplay tipo carrusel: avanza solo, en loop, se pausa al pasar el mouse
  useEffect(() => {
    if (!api || normalized.length <= 1 || !isPlaying || isHovered) return
    timerRef.current = setInterval(() => {
      api.scrollNext()
    }, autoPlayInterval)
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [api, normalized.length, isPlaying, isHovered, autoPlayInterval, current])

  const goToSlide = (index: number) => {
    api?.scrollTo(index)
  }

  if (!normalized || normalized.length === 0) {
    return (
      <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl bg-gray-200 flex items-center justify-center">
        <span className="text-gray-500">Sin imágenes disponibles</span>
      </div>
    )
  }

  const hasMultiple = normalized.length > 1

  return (
    <div className="space-y-4">
      {/* Carrusel principal */}
      <div
        className="relative group"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        <Carousel
          opts={{ loop: hasMultiple, align: "start" }}
          setApi={setApi}
          className="w-full"
        >
          <CarouselContent className="ml-0">
            {normalized.map((image) => (
              <CarouselItem key={String(image.id)} className="pl-0 basis-full">
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  aria-label={`Ver ${image.alt} en grande`}
                  className="relative block aspect-[16/9] w-full cursor-zoom-in overflow-hidden rounded-xl bg-gray-100"
                >
                  <img
                    src={image.url}
                    alt={image.alt}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    draggable={false}
                    onError={(e) => withFallback(e, fallbackImage)}
                    className="absolute inset-0 h-full w-full select-none object-cover"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent" />
                  <span className="absolute top-3 right-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                    <Expand className="h-4 w-4" />
                  </span>
                </button>
              </CarouselItem>
            ))}
          </CarouselContent>
        </Carousel>

        {/* Flechas de navegación */}
        {hasMultiple && (
          <>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => api?.scrollPrev()}
              className="absolute left-4 top-1/2 -translate-y-1/2 h-12 w-12 rounded-full bg-white/90 hover:bg-white shadow-lg opacity-100 lg:opacity-0 lg:group-hover:opacity-100 lg:focus:opacity-100 focus:opacity-100 transition-opacity"
              aria-label="Imagen anterior"
            >
              <ChevronLeft className="h-6 w-6 text-[#6b1d1d]" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => api?.scrollNext()}
              className="absolute right-4 top-1/2 -translate-y-1/2 h-12 w-12 rounded-full bg-white/90 hover:bg-white shadow-lg opacity-100 lg:opacity-0 lg:group-hover:opacity-100 lg:focus:opacity-100 focus:opacity-100 transition-opacity"
              aria-label="Imagen siguiente"
            >
              <ChevronRight className="h-6 w-6 text-[#6b1d1d]" />
            </Button>
          </>
        )}

        {/* Controles inferiores: contador + play/pause + dots */}
        <div className="absolute bottom-4 inset-x-4 flex items-center justify-between gap-3">
          <div className="bg-black/60 text-white text-sm px-3 py-1 rounded-full tabular-nums">
            {current + 1} / {normalized.length}
          </div>

          {hasMultiple && (
            <div className="flex items-center gap-2">
              <div className="hidden sm:flex items-center gap-1.5 rounded-full bg-black/60 px-3 py-2">
                {normalized.map((_, index) => (
                  <button
                    key={index}
                    onClick={() => goToSlide(index)}
                    aria-label={`Ir a la imagen ${index + 1}`}
                    className={cn(
                      "h-2 rounded-full transition-all duration-300",
                      current === index ? "w-6 bg-[#e1bd45]" : "w-2 bg-white/60 hover:bg-white"
                    )}
                  />
                ))}
              </div>
              <button
                onClick={() => setIsPlaying((v) => !v)}
                aria-label={isPlaying ? "Pausar carrusel" : "Reanudar carrusel"}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-sm transition hover:bg-black/80"
              >
                {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Miniaturas sincronizadas con el carrusel */}
      {hasMultiple && (
        <div className="flex gap-2 overflow-x-auto pb-2">
          {normalized.map((image, index) => (
            <button
              key={String(image.id)}
              onClick={() => goToSlide(index)}
              className={cn(
                "relative h-20 w-28 flex-shrink-0 overflow-hidden rounded-lg transition-all",
                current === index
                  ? "ring-2 ring-[#6b1d1d] ring-offset-2 opacity-100"
                  : "opacity-60 hover:opacity-100"
              )}
              aria-label={`Ver imagen ${index + 1}`}
              aria-current={current === index}
            >
              <img
                src={image.url}
                alt={`Miniatura ${index + 1}`}
                loading="lazy"
                referrerPolicy="no-referrer"
                draggable={false}
                onError={(e) => withFallback(e, fallbackImage)}
                className="absolute inset-0 h-full w-full object-cover"
              />
            </button>
          ))}
        </div>
      )}

      {lightboxOpen && (
        <ImageLightbox
          images={normalized}
          initialIndex={current}
          title={nombre}
          onClose={() => setLightboxOpen(false)}
        />
      )}
    </div>
  )
}
