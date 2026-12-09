"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { CalendarDays, Clock, MapPin, ArrowRight, UserRound, Phone } from "lucide-react"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { gdriveUrl, EVENT_FALLBACK_IMAGE } from "@/lib/events"
import { cn } from "@/lib/utils"

export type EventStatus = "upcoming" | "ongoing" | "finished" | "last-spots" | "cancelled" | "nodate"

export interface EventCardProps {
  title?: string
  date?: string
  endDate?: string
  location?: string
  description?: string
  imageUrl?: string
  status?: EventStatus
  detailHref?: string
  organizer?: string
  contact?: string
  category?: string
  isLoading?: boolean
  index?: number
}

const statusConfig: Record<EventStatus, { label: string; className: string }> = {
  upcoming: {
    label: "Próximamente",
    className: "bg-emerald-600/90 text-white",
  },
  ongoing: {
    label: "En Curso",
    className: "bg-[#d4a84b] text-white",
  },
  finished: {
    label: "Finalizado",
    className: "bg-gray-600/90 text-white",
  },
  "last-spots": {
    label: "Últimos Cupos",
    className: "bg-red-600/90 text-white",
  },
  cancelled: {
    label: "Cancelado",
    className: "bg-red-700/95 text-white",
  },
  nodate: {
    label: "Fecha por confirmar",
    className: "bg-gray-400/90 text-white",
  },
}

export function EventCard({
  title = "",
  date = "",
  endDate,
  location = "",
  description = "",
  imageUrl = "",
  status = "upcoming",
  detailHref,
  organizer,
  contact,
  category,
  isLoading,
  index = 0,
}: EventCardProps) {
  const [isExpanded, setIsExpanded] = useState(false)
  const [isHovered, setIsHovered] = useState(false)
  // Una sola foto fallback (como Atractivos): sin portada ni fotos → EVENT_FALLBACK_IMAGE.
  const fallbackImg = EVENT_FALLBACK_IMAGE

  const resolvedImage = gdriveUrl(imageUrl) || fallbackImg
  const [imageSrc, setImageSrc] = useState(resolvedImage)

  useEffect(() => {
    setImageSrc(gdriveUrl(imageUrl) || fallbackImg)
  }, [imageUrl])

  if (isLoading) {
    return (
      <div className="overflow-hidden rounded-3xl bg-white shadow-sm border border-gray-100">
        <div className="h-[320px] animate-pulse bg-gray-200 sm:h-[390px]" />
      </div>
    )
  }

  const statusInfo = statusConfig[status] || statusConfig.upcoming
  const cleanTitle = (title || "").trim().replace(/\s+/g, " ")

  const truncateTitle = (text: string, maxChars: number) =>
    text.length <= maxChars ? text : text.slice(0, maxChars).trimEnd() + "....."

  // Vista normal: muy reducido. Hover/click: reducido pero menos.
  const collapsedTitle = truncateTitle(cleanTitle, 26)
  const expandedTitle = truncateTitle(cleanTitle, 42)
  const isActive = isExpanded || isHovered
  const displayedTitle = isActive ? expandedTitle : collapsedTitle

  return (
    <Card
      onClick={() => setIsExpanded(!isExpanded)}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocus={() => setIsHovered(true)}
      onBlur={() => setIsHovered(false)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault()
          setIsExpanded((v) => !v)
        }
      }}
      tabIndex={0}
      className="group relative h-[320px] overflow-hidden rounded-3xl border border-white/10 bg-transparent p-0 transition-all duration-500 hover:-translate-y-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e1bd45] cursor-pointer sm:h-[390px]"
      role="article"
    >
      <div className="relative h-full overflow-hidden">
        {/* Imagen de fondo */}
        <img
          src={imageSrc}
          alt={title || "Evento en Sogamoso"}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImageSrc(fallbackImg)}
          className={cn(
            "absolute inset-0 h-full w-full object-cover transition-all duration-700 group-hover:scale-110",
            isExpanded
              ? "scale-110 brightness-50"
              : "group-hover:scale-110 group-hover:brightness-50"
          )}
        />

        {/* Gradiente Overlay interactivo */}
        <div
          className={cn(
            "absolute inset-0 transition-all duration-500",
            isExpanded
              ? "bg-gradient-to-t from-black/95 via-black/75 to-black/30"
              : "bg-gradient-to-t from-black/90 via-black/30 to-transparent group-hover:from-black/95 group-hover:via-black/75 group-hover:to-black/30"
          )}
        />

        {/* Badges superiores (Estado y Categoría) */}
        <div
          className={cn(
            "absolute left-5 top-5 flex flex-wrap items-center gap-2 z-20 transition-all duration-500",
            isExpanded ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-2",
            "group-hover:opacity-100 group-hover:translate-y-0 focus-within:opacity-100 focus-within:translate-y-0"
          )}
        >
          <Badge
            className={cn(
              "border-0 px-3 py-1 text-xs font-semibold shadow-md backdrop-blur-md",
              statusInfo.className
            )}
          >
            {statusInfo.label}
          </Badge>

          {category && (
            <Badge className="border border-white/15 bg-[#60150F]/90 text-white backdrop-blur-md px-3 py-1 text-xs font-semibold shadow-md">
              {category}
            </Badge>
          )}
        </div>

        {/* Título del evento */}
        <div
          className={cn(
            "absolute left-6 right-6 z-20 transition-all duration-500",
            isExpanded ? "bottom-[200px] sm:bottom-[260px]" : "bottom-6",
            "group-hover:bottom-[200px] sm:group-hover:bottom-[260px] group-focus-within:bottom-[200px] sm:group-focus-within:bottom-[260px]"
          )}
        >
          <h3
            className={cn(
              "break-words font-bold text-white drop-shadow-xl transition-all duration-500 [overflow-wrap:anywhere] leading-tight",
              isActive ? "text-xl line-clamp-3" : "text-2xl sm:text-2xl line-clamp-3",
              "group-hover:text-xl group-hover:line-clamp-3"
            )}
          >
            {displayedTitle || "Evento"}
          </h3>
        </div>

        {/* Contenedor expandible con efecto glassmorphism */}
        <div className="absolute inset-x-0 bottom-0 p-6 duration-500 group-hover:-translate-y-2">
          <div
            className={cn(
              "rounded-2xl border border-white/10 bg-black/40 backdrop-blur-xl p-4 overflow-hidden transition-all duration-500",
              isExpanded ? "max-h-60 sm:max-h-80 opacity-100 mt-4" : "max-h-0 opacity-0",
              "group-hover:max-h-60 sm:group-hover:max-h-80 group-hover:opacity-100 group-hover:mt-4 group-focus-within:max-h-60 sm:group-focus-within:max-h-80 group-focus-within:opacity-100 group-focus-within:mt-4"
            )}
          >
            <div className="space-y-2.5 text-sm text-white/90">
              {/* Fecha*/}
              <div className="flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-[#e1bd45] shrink-0" />
                <span className="font-medium text-xs sm:text-sm">{date}</span>
              </div>

              {/* Ubicación */}
              {location && (
                <div className="flex items-center gap-2 text-xs sm:text-sm text-white/80">
                  <MapPin className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span className="truncate">{location}</span>
                </div>
              )}

              {/* Descripción */}
              {description && (
                <p className="line-clamp-2 pt-1 border-t border-white/10 text-xs text-white/80 leading-relaxed">
                  {description}
                </p>
              )}

              {/* Organizador y Contacto */}
              {organizer && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-[11px] text-white/70">
                  {organizer && (
                    <div className="flex items-center gap-1">
                      <UserRound className="h-3 w-3 text-[#e1bd45]" />
                      <span className="truncate max-w-[150px]">{organizer}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Footer con enlace y botón circular */}
          <div
            className={cn(
              "flex items-center justify-between pt-3 transition-all duration-500 delay-75",
              isExpanded ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4",
              "group-hover:opacity-100 group-hover:translate-y-0 group-focus-within:opacity-100 group-focus-within:translate-y-0"
            )}
          >
            <span className="text-xs uppercase tracking-widest text-white/60">
              Ver detalles
            </span>

            {detailHref ? (
              <Link
                href={detailHref}
                onClick={(e) => e.stopPropagation()}
                aria-label={`Ver detalles sobre ${title}`}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#60150F] shadow-2xl transition-all duration-300 hover:scale-110 hover:bg-[#e1bd45] hover:text-[#60150F] hover:shadow-yellow-400/30"
              >
                <ArrowRight className="h-5 w-5" />
              </Link>
            ) : (
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#60150F] shadow-2xl transition-all duration-300 hover:scale-110 hover:bg-[#e1bd45]">
                <ArrowRight className="h-5 w-5" />
              </div>
            )}
          </div>
        </div>
      </div>
    </Card>
  )
}
