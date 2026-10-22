"use client"

import { useState } from "react"
import Link from "next/link"
import Image from "next/image"
import { usePathname } from "next/navigation"
import {
  Menu,
  Home,
  MapPin,
  CalendarDays,
  Building2,
  Palette,
  LogIn,
  ChevronRight,
  Sparkles,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { ROUTES } from "@/lib/routes"
import { MuiscaSunIcon } from "./icon-sol"
import { cn } from "@/lib/utils"

const navLinks = [
  { href: ROUTES.home, label: "Inicio", icon: Home },
  { href: ROUTES.atractivos, label: "Atractivos", icon: MapPin },
  { href: ROUTES.eventos, label: "Eventos", icon: CalendarDays },
  { href: ROUTES.prestadores, label: "Prestadores", icon: Building2 },
  { href: ROUTES.serviciosCulturales, label: "Servicios Culturales", icon: Palette },
]

export function Header() {
  const [isOpen, setIsOpen] = useState(false)
  const pathname = usePathname()

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname?.startsWith(href)

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-[#60150F] backdrop-blur-md border-b border-white/10 shadow-lg shadow-black/10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <nav className="flex h-16 items-center justify-between gap-2 lg:h-20">
          {/* ===== MÓVIL: hamburguesa a la izquierda ===== */}
          <div className="flex flex-1 items-center justify-start lg:hidden">
            <Sheet open={isOpen} onOpenChange={setIsOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-11 w-11 rounded-xl border border-white/15 bg-white/5 text-white hover:bg-white/15 hover:text-[#e1bd45] active:scale-95 transition-all"
                >
                  <Menu className="h-6 w-6" />
                  <span className="sr-only">Abrir menú</span>
                </Button>
              </SheetTrigger>

              {/* ===== Menú desplegado desde la IZQUIERDA ===== */}
              <SheetContent
                side="left"
                className="w-[86%] max-w-xs overflow-y-auto rounded-r-3xl border-r border-white/10 bg-gradient-to-b from-[#60150F] via-[#4d110c] to-[#3a0d09] p-0 text-white [&>button]:hidden"
              >
                <SheetTitle className="sr-only">Menú de navegación</SheetTitle>
                <SheetDescription className="sr-only">
                  Navegación principal del sitio de turismo de Sogamoso
                </SheetDescription>

                {/* Encabezado del menú */}
                <div className="relative overflow-hidden px-5 pt-5 pb-6">
                  <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-[#e1bd45]/10" />
                  <div className="pointer-events-none absolute -left-8 bottom-0 h-24 w-24 rounded-full bg-white/5" />
                  <div className="relative flex items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/10 border border-white/15">
                      <MuiscaSunIcon className="h-6 w-6 text-[#e1bd45]" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-base font-extrabold leading-tight tracking-tight text-white">
                        Sogamoso
                      </p>
                      <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-white/60">
                        Ciudad del Sol
                      </p>
                    </div>
                  </div>
                </div>

                {/* Links con iconos */}
                <div className="px-3 pb-3">
                  <p className="px-3 pb-2 text-[11px] font-bold uppercase tracking-[0.2em] text-white/50">
                    Explorar
                  </p>
                  <div className="flex flex-col gap-1.5">
                    {navLinks.map((link) => {
                      const Icon = link.icon
                      const active = isActive(link.href)
                      return (
                        <Link
                          key={link.href}
                          href={link.href}
                          onClick={() => setIsOpen(false)}
                          className={cn(
                            "group flex items-center gap-3 rounded-2xl px-3 py-3 transition-all duration-200 active:scale-[0.98]",
                            active
                              ? "bg-[#e1bd45] text-[#4d110c] shadow-lg shadow-black/20"
                              : "text-white/90 hover:bg-white/10 hover:text-white"
                          )}
                        >
                          <span
                            className={cn(
                              "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors",
                              active
                                ? "bg-[#4d110c]/10 text-[#4d110c]"
                                : "bg-white/10 text-[#e1bd45] group-hover:bg-[#e1bd45]/20"
                            )}
                          >
                            <Icon className="h-5 w-5" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[15px] font-semibold leading-tight">
                              {link.label}
                            </span>
                            {active && (
                              <span className="mt-0.5 flex items-center gap-1 text-[11px] font-medium opacity-70">
                                <Sparkles className="h-3 w-3" /> Estás aquí
                              </span>
                            )}
                          </span>
                          <ChevronRight
                            className={cn(
                              "h-5 w-5 shrink-0 transition-transform group-active:translate-x-0.5",
                              active ? "text-[#4d110c]/60" : "text-white/40 group-hover:translate-x-0.5 group-hover:text-white/70"
                            )}
                          />
                        </Link>
                      )
                    })}
                  </div>
                </div>

                {/* Footer del menú: login */}
                <div className="mt-auto border-t border-white/10 bg-black/20 px-5 py-5">
                  <Link href="/autenticacion" onClick={() => setIsOpen(false)}>
                    <Button className="h-12 w-full gap-2 rounded-2xl bg-white font-bold text-[#60150F] shadow-lg transition-all hover:bg-[#e1bd45] hover:text-[#4d110c] active:scale-[0.98]">
                      <LogIn className="h-5 w-5" />
                      Iniciar sesión
                    </Button>
                  </Link>
                  <p className="mt-3 text-center text-[11px] font-medium text-white/50">
                    Alcaldía de Sogamoso · Turismo
                  </p>
                </div>
              </SheetContent>
            </Sheet>
          </div>

          {/* ===== MÓVIL: logo centrado ===== */}
          <Link
            href="/"
            className="inline-flex flex-1 items-center justify-center lg:flex-none lg:justify-start"
            aria-label="Ir al inicio"
          >
            <Image
              src="/images/LogoEscudoSogamoso.png"
              alt="Logo Sogamoso"
              width={300}
              height={120}
              priority
              loading="eager"
              className="h-auto w-[200px] sm:w-[220px] lg:w-[260px]"
            />
          </Link>

          {/* ===== MÓVIL: acceso rápido a la derecha (balance visual) ===== */}
          <div className="flex flex-1 items-center justify-end lg:hidden">
            <Link href="/autenticacion" aria-label="Iniciar sesión">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#e1bd45]/30 bg-[#e1bd45]/10 text-[#e1bd45] transition-all hover:bg-[#e1bd45] hover:text-[#4d110c] active:scale-95">
                <LogIn className="h-5 w-5" />
              </span>
            </Link>
          </div>

          {/* ===== DESKTOP: nav central con iconos ===== */}
          <div className="hidden lg:flex lg:items-center lg:gap-1.5">
            {navLinks.map((link) => {
              const Icon = link.icon
              const active = isActive(link.href)
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    "group inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold transition-all duration-200",
                    active
                      ? "bg-white/15 text-white shadow-inner"
                      : "text-white/75 hover:bg-white/10 hover:text-white"
                  )}
                >
                  <Icon
                    className={cn(
                      "h-4 w-4 transition-colors",
                      active ? "text-[#e1bd45]" : "text-white/50 group-hover:text-[#e1bd45]"
                    )}
                  />
                  {link.label}
                </Link>
              )
            })}
          </div>

          {/* ===== DESKTOP: botón login mejorado ===== */}
          <div className="hidden lg:flex lg:items-center lg:gap-3">
            <Link href="/autenticacion">
              <Button className="gap-2 rounded-full border border-[#e1bd45]/40 bg-gradient-to-r from-[#e1bd45] to-[#f3d27a] px-6 font-bold text-[#4d110c] shadow-lg shadow-black/20 transition-all hover:shadow-xl hover:brightness-105 active:scale-95">
                <LogIn className="h-4 w-4" />
                Iniciar sesión
              </Button>
            </Link>
          </div>
        </nav>
      </div>
    </header>
  )
}
