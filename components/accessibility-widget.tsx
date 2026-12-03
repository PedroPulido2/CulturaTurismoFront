"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import {
  ALargeSmall,
  Minus,
  Moon,
  PersonStanding,
  Plus,
  RotateCcw,
} from "lucide-react"
import { Switch } from "@/components/ui/switch"

/* Niveles de tamaño de letra (% sobre el font-size raíz) */
const FONT_LEVELS = [87.5, 100, 112.5, 125, 137.5]
const BASE_LEVEL = 1
const FONT_KEY = "sogamoso_a11y_font"
const DARK_KEY = "sogamoso_a11y_dark"

/**
 * Límite de error: si algún hijo rompe el render, se muestra el botón
 * para reintentar en vez de dejar la página en blanco.
 */
import { Component, type ReactNode } from "react"

class WidgetErrorBoundary extends Component<
  { children: ReactNode; onReset?: () => void },
  { hasError: boolean }
> {
  state = { hasError: false }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true }
  }

  componentDidCatch(): void {
    /* Error ya contenido: no se propaga */
  }

  private handleReset = (): void => {
    this.setState({ hasError: false })
    this.props.onReset?.()
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <button
          type="button"
          onClick={this.handleReset}
          aria-label="Reintentar abrir accesibilidad"
          className="flex h-12 w-12 items-center justify-center rounded-full bg-[#60150F] text-white shadow-xl transition hover:scale-105 hover:bg-[#7a1a12]"
        >
          <PersonStanding className="h-6 w-6" />
        </button>
      )
    }
    return this.props.children
  }
}

export function AccessibilityWidget() {
  const [open, setOpen] = useState(false)
  const [fontLevel, setFontLevel] = useState(BASE_LEVEL)
  const [dark, setDark] = useState(false)
  const [resetKey, setResetKey] = useState(0)
  const panelRef = useRef<HTMLDivElement>(null)

  /* Aplicar preferencias guardadas al montar */
  useEffect(() => {
    try {
      const savedLevel = Number(window.localStorage.getItem(FONT_KEY))
      const level = Number.isInteger(savedLevel) && savedLevel >= 0 && savedLevel < FONT_LEVELS.length ? savedLevel : BASE_LEVEL
      setFontLevel(level)
      document.documentElement.style.fontSize = `${FONT_LEVELS[level]}%`

      const savedDark = window.localStorage.getItem(DARK_KEY) === "1"
      setDark(savedDark)
      document.documentElement.classList.toggle("a11y-dark", savedDark)
    } catch {
      /* localStorage no disponible: se usan los valores por defecto */
    }
  }, [])

  /* Cerrar con Escape o clic fuera */
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false)
    }
    const onPointer = (e: PointerEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener("keydown", onKey)
    document.addEventListener("pointerdown", onPointer)
    return () => {
      document.removeEventListener("keydown", onKey)
      document.removeEventListener("pointerdown", onPointer)
    }
  }, [open])

  const changeFont = useCallback((delta: 1 | -1) => {
    setFontLevel((prev) => {
      const next = Math.min(FONT_LEVELS.length - 1, Math.max(0, prev + delta))
      if (next === prev) return prev
      document.documentElement.style.fontSize = `${FONT_LEVELS[next]}%`
      try {
        window.localStorage.setItem(FONT_KEY, String(next))
      } catch {
        /* ignorar */
      }
      return next
    })
  }, [])

  const resetFont = useCallback(() => {
    setFontLevel(BASE_LEVEL)
    document.documentElement.style.fontSize = `${FONT_LEVELS[BASE_LEVEL]}%`
    try {
      window.localStorage.setItem(FONT_KEY, String(BASE_LEVEL))
    } catch {
      /* ignorar */
    }
  }, [])

  const toggleDark = useCallback((value: boolean) => {
    setDark(value)
    document.documentElement.classList.toggle("a11y-dark", value)
    try {
      window.localStorage.setItem(DARK_KEY, value ? "1" : "0")
    } catch {
      /* ignorar */
    }
  }, [])

  return (
    <WidgetErrorBoundary key={resetKey} onReset={() => setResetKey((k) => k + 1)}>
      <div
        ref={panelRef}
        translate="no"
        className="notranslate fixed bottom-4 right-4 z-[100] flex flex-col items-end gap-3 sm:bottom-5 sm:right-5"
      >
        {open && (
          <div
            role="dialog"
            aria-label={"Accesibilidad"}
            className="w-64 overflow-hidden rounded-2xl border border-gray-200 bg-white text-gray-900 shadow-2xl"
          >
            <div className="border-b border-gray-100 bg-[#60150F] px-4 py-3">
              <p className="text-sm font-bold text-white">{"Accesibilidad"}</p>
              <p className="text-[11px] text-white/70">{"Ajusta la página a tus necesidades"}</p>
            </div>

            <div className="space-y-1 p-2">
              <div className="flex items-center justify-between gap-2 rounded-xl px-2 py-2">
                <span className="inline-flex items-center gap-2 text-sm font-medium">
                  <ALargeSmall className="h-4 w-4 shrink-0 text-[#b8912f]" />
                  {"Texto más grande"}
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="min-w-[42px] text-center text-xs font-semibold text-gray-500">
                    {FONT_LEVELS[fontLevel]}%
                  </span>
                  <button
                    type="button"
                    onClick={() => changeFont(1)}
                    disabled={fontLevel >= FONT_LEVELS.length - 1}
                    aria-label={"Texto más grande"}
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-gray-200 text-gray-700 transition hover:border-[#6b1d1d] hover:bg-[#6b1d1d] hover:text-white disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-gray-200 disabled:hover:bg-transparent disabled:hover:text-gray-700"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 rounded-xl px-2 py-2">
                <span className="inline-flex items-center gap-2 text-sm font-medium">
                  <ALargeSmall className="h-4 w-4 shrink-0 text-[#b8912f]" />
                  {"Texto más pequeño"}
                </span>
                <span className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={resetFont}
                    aria-label={"Restablecer tamaño de letra"}
                    title={"Restablecer tamaño de letra"}
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-gray-200 text-gray-500 transition hover:border-[#6b1d1d] hover:text-[#6b1d1d]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => changeFont(-1)}
                    disabled={fontLevel <= 0}
                    aria-label={"Texto más pequeño"}
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-gray-200 text-gray-700 transition hover:border-[#6b1d1d] hover:bg-[#6b1d1d] hover:text-white disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-gray-200 disabled:hover:bg-transparent disabled:hover:text-gray-700"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 rounded-xl px-2 py-2">
                <span className="inline-flex items-center gap-2 text-sm font-medium">
                  <Moon className="h-4 w-4 shrink-0 text-[#b8912f]" />
                  {"Cambio de contraste"}
                </span>
                <Switch checked={dark} onCheckedChange={toggleDark} aria-label={"Cambio de contraste"} />
              </div>

              {/* Interruptor de idioma deshabilitado temporalmente.
                  Se conserva la infraestructura i18n (lib/i18n.ts) y todo el
                  contenido ya traducido para retomarlo más adelante. */}
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label={open ? "Cerrar opciones de accesibilidad" : "Abrir opciones de accesibilidad"}
          className="flex h-12 w-12 items-center justify-center rounded-full bg-[#60150F] text-white shadow-xl transition hover:scale-105 hover:bg-[#7a1a12] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d4a84b]"
        >
          <PersonStanding className="h-6 w-6" />
        </button>
      </div>
    </WidgetErrorBoundary>
  )
}
