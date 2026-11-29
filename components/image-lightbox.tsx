"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { ChevronLeft, ChevronRight, X } from "lucide-react"
import { cn } from "@/lib/utils"

interface LightboxImage {
  url: string
  alt?: string
}

interface ImageLightboxProps {
  images: LightboxImage[]
  initialIndex?: number
  title?: string
  onClose: () => void
}

const MIN_SCALE = 1
const MAX_SCALE = 4
const DOUBLE_TAP_SCALE = 2.5
const SWIPE_THRESHOLD = 50

export function ImageLightbox({ images, initialIndex = 0, title, onClose }: ImageLightboxProps) {
  const [index, setIndex] = useState(initialIndex)
  const [scale, setScale] = useState(MIN_SCALE)
  const [offset, setOffset] = useState({ x: 0, y: 0 })

  const touchState = useRef<{
    touches: { x: number; y: number }[]
    pinchDist: number
    lastTap: number
    dragged: boolean
  }>({ touches: [], pinchDist: 0, lastTap: 0, dragged: false })

  const dragState = useRef<{ dragging: boolean; startX: number; startY: number; baseX: number; baseY: number }>({
    dragging: false,
    startX: 0,
    startY: 0,
    baseX: 0,
    baseY: 0,
  })

  const hasMultiple = images.length > 1
  const current = images[index]

  const resetZoom = useCallback(() => {
    setScale(MIN_SCALE)
    setOffset({ x: 0, y: 0 })
  }, [])

  const goTo = useCallback(
    (next: number) => {
      if (images.length === 0) return
      const wrapped = (next + images.length) % images.length
      setIndex(wrapped)
      resetZoom()
    },
    [images.length, resetZoom]
  )

  // Bloquear scroll del body + teclado
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = "hidden"
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
      if (e.key === "ArrowRight") goTo(index + 1)
      if (e.key === "ArrowLeft") goTo(index - 1)
    }
    window.addEventListener("keydown", onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener("keydown", onKey)
    }
  }, [onClose, goTo, index])

  const clampOffset = useCallback((x: number, y: number, s: number) => {
    // Limita el paneo para no perder la imagen
    const max = 120 * s
    return { x: Math.max(-max, Math.min(max, x)), y: Math.max(-max, Math.min(max, y)) }
  }, [])

  // --- Zoom con rueda (desktop, gesto) ---
  const handleWheel = useCallback(
    (e: React.WheelEvent) => {
      e.stopPropagation()
      setScale((prev) => {
        const next = Math.max(MIN_SCALE, Math.min(MAX_SCALE, prev - e.deltaY * 0.002 * prev))
        if (next === MIN_SCALE) setOffset({ x: 0, y: 0 })
        return next
      })
    },
    []
  )

  // --- Doble click / doble tap: alternar zoom ---
  const toggleZoom = useCallback(() => {
    setScale((prev) => {
      if (prev > MIN_SCALE) {
        setOffset({ x: 0, y: 0 })
        return MIN_SCALE
      }
      return DOUBLE_TAP_SCALE
    })
  }, [])

  // --- Touch: pinch + swipe + pan + doble tap ---
  const dist = (a: { x: number; y: number }, b: { x: number; y: number }) =>
    Math.hypot(a.x - b.x, a.y - b.y)

  const handleTouchStart = (e: React.TouchEvent) => {
    const touches = Array.from(e.touches).map((t) => ({ x: t.clientX, y: t.clientY }))
    touchState.current.touches = touches
    touchState.current.dragged = false
    if (touches.length === 2) {
      touchState.current.pinchDist = dist(touches[0], touches[1])
    }
  }

  const handleTouchMove = (e: React.TouchEvent) => {
    const touches = Array.from(e.touches).map((t) => ({ x: t.clientX, y: t.clientY }))
    const prev = touchState.current.touches

    if (touches.length === 2 && prev.length === 2) {
      e.preventDefault()
      const prevDist = touchState.current.pinchDist || dist(prev[0], prev[1])
      const nextDist = dist(touches[0], touches[1])
      if (prevDist > 0) {
        const factor = nextDist / prevDist
        setScale((s) => {
          const next = Math.max(MIN_SCALE, Math.min(MAX_SCALE, s * factor))
          if (next === MIN_SCALE) setOffset({ x: 0, y: 0 })
          return next
        })
      }
      touchState.current.pinchDist = nextDist
    } else if (touches.length === 1 && prev.length === 1) {
      const dx = touches[0].x - prev[0].x
      const dy = touches[0].y - prev[0].y
      if (Math.abs(dx) + Math.abs(dy) > 4) touchState.current.dragged = true
      if (scale > MIN_SCALE) {
        e.preventDefault()
        setOffset((o) => clampOffset(o.x + dx, o.y + dy, scale))
      }
    }
    touchState.current.touches = touches
  }

  const handleTouchEnd = (e: React.TouchEvent) => {
    const state = touchState.current
    const wasPinch = state.pinchDist > 0 && e.touches.length < 2
    state.pinchDist = 0

    // Doble tap para zoom
    const now = Date.now()
    if (!wasPinch && !state.dragged && e.changedTouches.length === 1) {
      if (now - state.lastTap < 300) {
        toggleZoom()
        state.lastTap = 0
        state.touches = []
        return
      }
      state.lastTap = now
    }

    // Swipe para cambiar de imagen lo gestiona swipeRef (solo sin zoom)
    state.touches = []
  }

  // Swipe horizontal con seguimiento dedicado (para navegación fiable)
  const swipeRef = useRef<{ startX: number; deltaX: number; active: boolean }>({ startX: 0, deltaX: 0, active: false })
  const handleSwipeStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1 && scale === MIN_SCALE) {
      swipeRef.current = { startX: e.touches[0].clientX, deltaX: 0, active: true }
    }
  }
  const handleSwipeMove = (e: React.TouchEvent) => {
    if (swipeRef.current.active && e.touches.length === 1) {
      swipeRef.current.deltaX = e.touches[0].clientX - swipeRef.current.startX
    }
  }
  const handleSwipeEnd = () => {
    if (!swipeRef.current.active) return
    const dx = swipeRef.current.deltaX
    swipeRef.current.active = false
    swipeRef.current.deltaX = 0
    if (Math.abs(dx) > SWIPE_THRESHOLD && hasMultiple) {
      goTo(index + (dx < 0 ? 1 : -1))
    }
  }

  // --- Pan con mouse cuando hay zoom ---
  const handleMouseDown = (e: React.MouseEvent) => {
    if (scale === MIN_SCALE) return
    dragState.current = { dragging: true, startX: e.clientX, startY: e.clientY, baseX: offset.x, baseY: offset.y }
  }
  const handleMouseMove = (e: React.MouseEvent) => {
    const d = dragState.current
    if (!d.dragging) return
    setOffset(clampOffset(d.baseX + (e.clientX - d.startX), d.baseY + (e.clientY - d.startY), scale))
  }
  const endMouseDrag = () => {
    dragState.current.dragging = false
  }

  if (!current) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 p-4 sm:p-8"
      role="dialog"
      aria-modal="true"
      aria-label={title ? `Vista ampliada de ${title}` : "Vista ampliada de la imagen"}
      onClick={onClose}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Cerrar vista ampliada"
        className="absolute top-4 right-4 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-md transition hover:bg-white/30"
      >
        <X className="h-5 w-5" />
      </button>

      {hasMultiple && (
        <>
          <button
            type="button"
            aria-label="Imagen anterior"
            onClick={(e) => {
              e.stopPropagation()
              goTo(index - 1)
            }}
            className="absolute left-2 sm:left-6 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-md transition hover:bg-white/30"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>
          <button
            type="button"
            aria-label="Imagen siguiente"
            onClick={(e) => {
              e.stopPropagation()
              goTo(index + 1)
            }}
            className="absolute right-2 sm:right-6 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-md transition hover:bg-white/30"
          >
            <ChevronRight className="h-6 w-6" />
          </button>
        </>
      )}

      <div
        className={cn("max-h-full w-full max-w-5xl overflow-hidden", scale > MIN_SCALE ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in")}
        onClick={(e) => e.stopPropagation()}
        onWheel={handleWheel}
        onDoubleClick={toggleZoom}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={endMouseDrag}
        onMouseLeave={endMouseDrag}
        onTouchStart={(e) => {
          handleTouchStart(e)
          handleSwipeStart(e)
        }}
        onTouchMove={(e) => {
          handleTouchMove(e)
          handleSwipeMove(e)
        }}
        onTouchEnd={(e) => {
          handleTouchEnd(e)
          handleSwipeEnd()
        }}
        style={{ touchAction: scale > MIN_SCALE ? "none" : "pan-y" }}
      >
        <img
          key={current.url}
          src={current.url}
          alt={current.alt || title || `Imagen ${index + 1}`}
          referrerPolicy="no-referrer"
          draggable={false}
          className="max-h-[80vh] w-full select-none rounded-xl object-contain"
          style={{ transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`, transition: dragState.current.dragging ? "none" : "transform 0.15s ease-out" }}
        />
      </div>

      <div className="absolute bottom-5 left-1/2 flex -translate-x-1/2 items-center gap-3">
        {hasMultiple && (
          <span className="rounded-full bg-white/15 px-4 py-1.5 text-xs font-semibold tabular-nums text-white backdrop-blur-md">
            {index + 1} / {images.length}
          </span>
        )}
        {title && (
          <span className="hidden sm:inline-block rounded-full bg-white/15 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-white backdrop-blur-md max-w-[40vw] truncate">
            {title}
          </span>
        )}
      </div>
    </div>
  )
}
