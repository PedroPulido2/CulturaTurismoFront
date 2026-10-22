"use client"

import { useState } from "react"
import Link from "next/link"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { Phone, Mail, ArrowRight, Palette, User, Instagram, Facebook, Globe } from "lucide-react"
import { cn } from "@/lib/utils"
import { type CulturalService } from "@/lib/cultural-services"

export interface CulturalServiceCardProps {
  service: CulturalService
}

export function CulturalServiceCard({ service }: CulturalServiceCardProps) {
  const [isExpanded, setIsExpanded] = useState(false)
  const [isHovered, setIsHovered] = useState(false)

  const getDriveImage = (url: string) => {
    if (!url) return ""
    const match = url.match(/[-\w]{25,}/)
    if (!match) return url
    return `https://drive.google.com/thumbnail?id=${match[0]}&sz=w2000`
  }

  const fotoPortada = service.fotos?.find((f) => f.is_portada) || service.fotos?.[0]
  const imageUrl = fotoPortada ? getDriveImage(fotoPortada.url_foto) : "https://images.unsplash.com/photo-1460661419201-fd4cecdf8a8b?q=80&w=800"
  const nombre = service.nombre || "Sin nombre"
  const cleanNombre = nombre.trim().replace(/\s+/g, " ")
  const truncateTitle = (text: string, maxChars: number) =>
    text.length <= maxChars ? text : text.slice(0, maxChars).trimEnd() + "....."
  // Vista normal: muy reducido. Hover/click: reducido pero menos.
  const collapsedTitle = truncateTitle(cleanNombre, 26)
  const expandedTitle = truncateTitle(cleanNombre, 42)
  const isActive = isExpanded || isHovered
  const displayedTitle = isActive ? expandedTitle : collapsedTitle
  const biografia = service.biografia || "Sin descripción disponible."
  const areaArtistica = service.area_artistica?.nombre || "Sin área"
  const tipoServicio = service.tipo_servicio?.nombre || "Sin tipo"

  return (
    <Card
      onClick={() => setIsExpanded(!isExpanded)}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className="group relative overflow-hidden rounded-3xl border border-white/10 bg-transparent p-0 transition-all duration-500 hover:-translate-y-2 cursor-pointer h-[300px] sm:h-[380px]"
    >
      <div className="relative h-full overflow-hidden">
        {/* Imagen */}
        <img
          src={imageUrl}
          alt={nombre}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={(e) => { e.currentTarget.src = "https://images.unsplash.com/photo-1460661419201-fd4cecdf8a8b?q=80&w=800" }}
          className={cn(
            "absolute inset-0 h-full w-full object-cover transition-all duration-700 group-hover:scale-110",
            isExpanded
              ? "scale-110 brightness-50"
              : "group-hover:scale-110 group-hover:brightness-50"
          )}
        />

        {/* Overlay */}
        <div
          className={cn(
            "absolute inset-0 transition-all duration-500",
            isExpanded
              ? "bg-gradient-to-t from-black/95 via-black/85 to-black/60"
              : "bg-gradient-to-t from-black/90 via-black/20 to-transparent group-hover:from-black/95 group-hover:via-black/85 group-hover:to-black/60"
          )}
        />

        {/* Badges de categoría */}
        <div
          className={cn(
            "absolute left-5 top-5 flex flex-wrap items-center gap-2 transition-all duration-500",
            isExpanded ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-2",
            "group-hover:opacity-100 group-hover:translate-y-0"
          )}
        >
          <Badge className="bg-[#6b1d1d] text-white border-0">
            {areaArtistica}
          </Badge>
          <Badge className="bg-[#d4a84b] text-white border-0">
            {tipoServicio}
          </Badge>
        </div>

        {/* Título */}
        <div
          className={cn(
            "absolute left-6 right-6 z-20 transition-all duration-500",
            isExpanded ? "bottom-68" : "bottom-6",
            "group-hover:bottom-68"
          )}
        >
          <h3
            className={cn(
              "font-bold text-white drop-shadow-xl transition-all duration-500 break-words [overflow-wrap:anywhere] leading-tight",
              isActive ? "text-xl line-clamp-3" : "text-2xl sm:text-2xl line-clamp-2",
              "group-hover:text-xl group-hover:line-clamp-3"
            )}
          >
            {displayedTitle}
          </h3>
        </div>

        {/* Contenido Expandible */}
        <div className="absolute inset-x-0 bottom-0 p-6 duration-500 group-hover:-translate-y-3">
          <div
            className={cn(
              "rounded-2xl border border-white/10 bg-white/10 backdrop-blur-md p-4 overflow-hidden transition-all duration-500",
              isExpanded ? "max-h-80 opacity-100 mt-4" : "max-h-0 opacity-0",
              "group-hover:max-h-80 group-hover:opacity-100 group-hover:mt-4"
            )}
          >
            {/* Biografía */}
            <div className="space-y-3 text-sm text-white/85">
              <div className="flex items-start gap-2">
                <User className="h-4 w-4 text-[#d4a84b] shrink-0 mt-0.5" />
                <p className="text-gray-200 line-clamp-3">
                  {biografia}
                </p>
              </div>

              {/* Contacto */}
              {service.telefono && (
                <div className="flex items-center gap-2">
                  <Phone className="h-4 w-4 text-green-400 shrink-0" />
                  <span>{service.telefono}</span>
                </div>
              )}
            </div>
          </div>

          {/* Footer */}
          <div
            className={cn(
              "flex items-center justify-between pt-3 transition-all duration-500",
              isExpanded ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4",
              "group-hover:opacity-100 group-hover:translate-y-0"
            )}
          >
            <span className="text-xs uppercase tracking-widest text-white/50">Más información</span>
            <Link
              href={`/servicios_culturales/${service.id_servicio_cultural}`}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#60150F] shadow-2xl transition-all duration-300 hover:scale-110 hover:bg-yellow-400 hover:shadow-yellow-400/30">
                <ArrowRight className="h-5 w-5" />
              </div>
            </Link>
          </div>
        </div>
      </div>
    </Card>
  )
}
