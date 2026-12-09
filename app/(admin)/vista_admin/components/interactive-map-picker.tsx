"use client"

import { useEffect, useRef, useState } from "react"
import { MapPin, Loader2, LocateFixed, X, Crosshair } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import dynamic from "next/dynamic"

// Componente para cargar los estilos de Leaflet solo en el cliente
function LeafletStyles() {
  useEffect(() => {
    const link = document.createElement("link")
    link.rel = "stylesheet"
    link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
    document.head.appendChild(link)
    return () => {
      document.head.removeChild(link)
    }
  }, [])
  return null
}

// Componente interno del mapa que solo se carga en el cliente
function MapContent({
  center,
  zoom,
  onMapClick,
  showMarker,
  markerPosition,
}: {
  center: [number, number]
  zoom: number
  onMapClick: (lat: number, lng: number) => void
  showMarker: boolean
  markerPosition: [number, number]
}) {
  const { MapContainer, TileLayer, Marker, useMap } = require("react-leaflet")
  const L = require("leaflet")

  // Fix para los iconos de Leaflet en React
  if (typeof window !== "undefined") {
    delete (L.Icon.Default.prototype as any)._getIconUrl
    L.Icon.Default.mergeOptions({
      iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png",
      iconUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png",
      shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png",
    })
  }

  // Componente para mover el mapa a las coordenadas seleccionadas
  function MapUpdater({ center, zoom }: { center: [number, number]; zoom: number }) {
    const map = useMap()
    useEffect(() => {
      map.setView(center, zoom)
    }, [center, zoom, map])
    return null
  }

  // Componente para manejar el clic en el mapa
  function MapClickHandler({ onMapClick }: { onMapClick: (lat: number, lng: number) => void }) {
    const map = useMap()
    useEffect(() => {
      const handleClick = (e: { latlng: { lat: number; lng: number } }) => {
        onMapClick(e.latlng.lat, e.latlng.lng)
      }
      map.on("click", handleClick)
      return () => {
        map.off("click", handleClick)
      }
    }, [map, onMapClick])
    return null
  }

  return (
    <>
      <LeafletStyles />
      <MapContainer center={center} zoom={zoom} style={{ height: "100%", width: "100%" }} className="z-0">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <MapUpdater center={center} zoom={zoom} />
        <MapClickHandler onMapClick={onMapClick} />
        {showMarker && <Marker position={markerPosition} />}
      </MapContainer>
    </>
  )
}

// Cargar el componente del mapa dinámicamente solo en el cliente
const ClientSideMap = dynamic(() => Promise.resolve(MapContent), {
  ssr: false,
  loading: () => (
    <div className="h-[340px] w-full flex items-center justify-center bg-gray-100">
      <Loader2 className="h-8 w-8 animate-spin text-[#6b1d1d]" />
    </div>
  ),
})

/**
 * Coordenadas por defecto: centro de Sogamoso, Boyacá
 */
const SOGAMOSO_LAT = 5.7178
const SOGAMOSO_LNG = -72.9272
const DEFAULT_ZOOM = 15

export interface Coordinates {
  lat: number
  lng: number
}

interface InteractiveMapPickerProps {
  /** Coordenadas guardadas previamente; si vienen vacías arranca en Sogamoso */
  value: Coordinates | null
  onChange: (coords: Coordinates) => void
  /** Dirección de texto (para usar como fallback de búsqueda) */
  addressHint?: string
}

function normalizeIncoming(value: Coordinates | null): Coordinates | null {
  if (!value) return null
  const lat = Number((value as any).lat)
  const lng = Number((value as any).lng)
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
  if (lat === 0 && lng === 0) return null
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null
  return { lat, lng }
}

export function InteractiveMapPicker({ value, onChange, addressHint }: InteractiveMapPickerProps) {
  const [searchText, setSearchText] = useState("")
  const [isSearching, setIsSearching] = useState(false)
  const [searchError, setSearchError] = useState("")
  const initial = normalizeIncoming(value) ?? { lat: SOGAMOSO_LAT, lng: SOGAMOSO_LNG }
  const [currentCoords, setCurrentCoords] = useState<Coordinates>(initial)
  const [mapCenter, setMapCenter] = useState<[number, number]>([initial.lat, initial.lng])
  const [zoom, setZoom] = useState(DEFAULT_ZOOM)

  // Sync external value changes (edición: llegan tarde desde el fetch).
  // Se observa lat/lng por separado para no perder el sync si el padre
  // reconstruye el objeto en cada render.
  const incomingLat = value ? Number((value as any).lat) : null
  const incomingLng = value ? Number((value as any).lng) : null
  useEffect(() => {
    const norm = normalizeIncoming(value)
    if (norm) {
      setCurrentCoords(norm)
      setMapCenter([norm.lat, norm.lng])
      setZoom((z) => (z === DEFAULT_ZOOM ? 17 : z))
    } else if (value === null) {
      setCurrentCoords({ lat: SOGAMOSO_LAT, lng: SOGAMOSO_LNG })
      setMapCenter([SOGAMOSO_LAT, SOGAMOSO_LNG])
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incomingLat, incomingLng])

  const applyCoords = (lat: number, lng: number) => {
    const coords = { lat: +lat.toFixed(6), lng: +lng.toFixed(6) }
    setCurrentCoords(coords)
    setMapCenter([lat, lng])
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
      const lat = parseFloat(data[0].lat)
      const lng = parseFloat(data[0].lon)
      applyCoords(lat, lng)
      setZoom(17) // Zoom más alto al encontrar la dirección
    } catch {
      setSearchError("Error al buscar la ubicación. Verifica tu conexión.")
    } finally {
      setIsSearching(false)
    }
  }

  // Función para centrar en la ubicación actual del usuario
  const handleCurrentLocation = () => {
    if (navigator.geolocation) {
      setIsSearching(true)
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const { latitude, longitude } = position.coords
          applyCoords(latitude, longitude)
          setZoom(17)
          setIsSearching(false)
        },
        (error) => {
          setSearchError("No se pudo obtener tu ubicación. Verifica los permisos.")
          setIsSearching(false)
        }
      )
    } else {
      setSearchError("Tu navegador no soporta geolocalización.")
    }
  }

  const clearCoords = () => {
    setCurrentCoords({ lat: SOGAMOSO_LAT, lng: SOGAMOSO_LNG })
    setMapCenter([SOGAMOSO_LAT, SOGAMOSO_LNG])
    setZoom(DEFAULT_ZOOM)
    onChange({ lat: 0, lng: 0 })
  }

  // value puede traer strings ("5.71") desde el back: se coerce a Number.
  const hasRealCoords = (() => {
    if (!value) return false
    const lat = Number((value as any).lat)
    const lng = Number((value as any).lng)
    return Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0)
  })()

  return (
    <div className="space-y-4">
      {/* Buscador */}
      <div className="flex flex-wrap gap-2">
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
        <Button
          type="button"
          onClick={handleCurrentLocation}
          disabled={isSearching}
          className="h-10 gap-1.5 rounded-xl bg-blue-600 text-white hover:bg-blue-700"
          title="Usar mi ubicación actual"
        >
          <Crosshair className="h-4 w-4" />
        </Button>
      </div>

      {/* Mapa interactivo */}
      <div className="relative overflow-hidden rounded-2xl border border-gray-200 shadow-sm">
        <div className="h-[340px] w-full">
          <ClientSideMap
            center={mapCenter}
            zoom={zoom}
            onMapClick={applyCoords}
            showMarker={Boolean(hasRealCoords)}
            markerPosition={[currentCoords.lat, currentCoords.lng]}
          />
        </div>
        {/* Overlay de instrucción */}
        <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 z-[400]">
          <div className="rounded-full bg-white/90 px-3 py-1.5 text-[11px] font-medium text-gray-600 shadow-md backdrop-blur-sm">
            Haz clic en el mapa para seleccionar la ubicación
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

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
            Haz clic en el mapa, busca la dirección o ingresa manualmente las coordenadas.
          </p>
        )}
      </div>
    </div>
  )
}
