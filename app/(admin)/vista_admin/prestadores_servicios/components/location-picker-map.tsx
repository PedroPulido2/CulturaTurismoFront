"use client"

import { useEffect, useRef, useState } from "react"
import { MapPin, Loader2, LocateFixed, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

/**
 * @deprecated No se usa: los forms de prestadores/atracciones/eventos usan
 * InteractiveMapPicker (Leaflet con clic). Se conserva solo como referencia;
 * si se reutiliza, recordar que el iframe debe resincronizarse con `value`.
 * Coordenadas por defecto: centro de Sogamoso, Boyacá
 */
const SOGAMOSO_LAT = 5.7178
const SOGAMOSO_LNG = -72.9272
const DEFAULT_ZOOM = 14

export interface Coordinates {
  lat: number
  lng: number
}

interface LocationPickerMapProps {
  /** Coordenadas guardadas previamente; si vienen vacías arranca en Sogamoso */
  value: Coordinates | null
  onChange: (coords: Coordinates) => void
  /** Dirección de texto (para usar como fallback de búsqueda) */
  addressHint?: string
}

export function LocationPickerMap({ value, onChange, addressHint }: LocationPickerMapProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const [searchText, setSearchText] = useState("")
  const [isSearching, setIsSearching] = useState(false)
  const [searchError, setSearchError] = useState("")
  const [currentCoords, setCurrentCoords] = useState<Coordinates>(
    value ?? { lat: SOGAMOSO_LAT, lng: SOGAMOSO_LNG }
  )
  const [zoom] = useState(DEFAULT_ZOOM)

  // Sync external value changes (edición: llegan tarde desde el fetch).
  // Sin esto el iframe quedaba anclado en Sogamoso y el pin "desaparecía".
  useEffect(() => {
    if (value && (Number((value as any).lat) !== 0 || Number((value as any).lng) !== 0)) {
      const lat = Number((value as any).lat)
      const lng = Number((value as any).lng)
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        setCurrentCoords({ lat, lng })
        setIframeSrc(buildMapUrl(lat, lng, DEFAULT_ZOOM))
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value ? Number((value as any).lat) : null, value ? Number((value as any).lng) : null])

  /**
   * Construye la URL del iframe de OpenStreetMap con un marker en las coordenadas dadas.
   * Usamos `?mlat=&mlon=` para el marcador y `#map=` para el centro/zoom.
   */
  const buildMapUrl = (lat: number, lng: number, z: number) =>
    `https://www.openstreetmap.org/export/embed.html?bbox=${lng - 0.01},${lat - 0.01},${lng + 0.01},${lat + 0.01}&layer=mapnik&marker=${lat},${lng}`

  const [iframeSrc, setIframeSrc] = useState(() =>
    buildMapUrl(currentCoords.lat, currentCoords.lng, zoom)
  )

  const applyCoords = (lat: number, lng: number) => {
    const coords = { lat: +lat.toFixed(6), lng: +lng.toFixed(6) }
    setCurrentCoords(coords)
    setIframeSrc(buildMapUrl(lat, lng, zoom))
    onChange(coords)
  }

  /** Geocodificación con Nominatim (gratuita, sin API key) */
  const handleSearch = async () => {
    const query = searchText.trim() || addressHint?.trim()
    if (!query) return
    setIsSearching(true)
    setSearchError("")
    try {
      const url =
        `https://nominatim.openstreetmap.org/search?` +
        new URLSearchParams({
          q: `${query}, Sogamoso, Boyacá, Colombia`,
          format: "json",
          limit: "1",
          addressdetails: "0",
        })
      const res = await fetch(url, {
        headers: { "Accept-Language": "es", "User-Agent": "PaginaAlcaldiaSogamoso/1.0" },
      })
      const data = await res.json()
      if (data.length === 0) {
        setSearchError("No se encontraron resultados. Prueba con una dirección más específica.")
        return
      }
      applyCoords(parseFloat(data[0].lat), parseFloat(data[0].lon))
    } catch {
      setSearchError("Error al buscar la ubicación. Verifica tu conexión.")
    } finally {
      setIsSearching(false)
    }
  }

  const clearCoords = () => {
    setCurrentCoords({ lat: SOGAMOSO_LAT, lng: SOGAMOSO_LNG })
    setIframeSrc(buildMapUrl(SOGAMOSO_LAT, SOGAMOSO_LNG, zoom))
    onChange({ lat: 0, lng: 0 })
  }

  const hasRealCoords = value && (value.lat !== 0 || value.lng !== 0)

  return (
    <div className="space-y-4">
      {/* Buscador */}
      <div className="flex gap-2">
        <div className="flex-1">
          <Input
            placeholder="Buscar dirección, barrio o lugar en Sogamoso..."
            value={searchText}
            onChange={(e) => { setSearchText(e.target.value); setSearchError("") }}
            onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), handleSearch())}
            className="h-10 rounded-xl placeholder:text-gray-300"
          />
          {searchError && (
            <p className="mt-1 text-xs text-red-500">{searchError}</p>
          )}
        </div>
        <Button
          type="button"
          onClick={handleSearch}
          disabled={isSearching}
          className="h-10 gap-1.5 rounded-xl bg-[#6b1d1d] text-white hover:bg-[#842828]"
        >
          {isSearching ? <Loader2 className="h-4 w-4 animate-spin" /> : <LocateFixed className="h-4 w-4" />}
          Buscar
        </Button>
      </div>

      {/* Mapa embebido */}
      <div className="relative overflow-hidden rounded-2xl border border-gray-200 shadow-sm">
        <iframe
          ref={iframeRef}
          src={iframeSrc}
          width="100%"
          height="340"
          style={{ border: 0 }}
          allowFullScreen
          loading="lazy"
          title="Mapa de ubicación"
          className="block"
        />
        {/* Overlay de instrucción */}
        <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2">
          <div className="rounded-full bg-white/90 px-3 py-1.5 text-[11px] font-medium text-gray-600 shadow-md backdrop-blur-sm">
            Vista previa de la ubicación marcada
          </div>
        </div>
      </div>

      {/* Coordenadas manuales */}
      <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-[#6b1d1d]" />
            Coordenadas exactas
          </p>
          {hasRealCoords && (
            <button
              type="button"
              onClick={clearCoords}
              className="flex items-center gap-1 text-xs text-red-500 hover:text-red-700"
            >
              <X className="h-3 w-3" /> Limpiar
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label className="text-xs text-gray-500">Latitud</Label>
            <Input
              type="number"
              step="0.000001"
              placeholder="5.717800"
              value={currentCoords.lat === 0 && !hasRealCoords ? "" : currentCoords.lat}
              onChange={(e) => {
                const lat = parseFloat(e.target.value)
                if (!isNaN(lat)) applyCoords(lat, currentCoords.lng)
              }}
              className="h-9 rounded-lg text-sm font-mono"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-gray-500">Longitud</Label>
            <Input
              type="number"
              step="0.000001"
              placeholder="-72.927200"
              value={currentCoords.lng === 0 && !hasRealCoords ? "" : currentCoords.lng}
              onChange={(e) => {
                const lng = parseFloat(e.target.value)
                if (!isNaN(lng)) applyCoords(currentCoords.lat, lng)
              }}
              className="h-9 rounded-lg text-sm font-mono"
            />
          </div>
        </div>

        {hasRealCoords ? (
          <p className="text-xs text-green-700 bg-green-50 rounded-lg px-3 py-2">
            ✓ Coordenadas guardadas: {value!.lat}, {value!.lng}
          </p>
        ) : (
          <p className="text-xs text-amber-700 bg-amber-50 rounded-lg px-3 py-2">
            Busca la dirección o ingresa manualmente las coordenadas para guardarlas.
          </p>
        )}
      </div>
    </div>
  )
}
