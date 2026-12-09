"use client"

import {
  MapPin,
  Users,
  Palette,
  CalendarDays,
  ArrowRight,
  Home,
  UserCog,
  ScrollText,
  FolderOpen,
} from "lucide-react"
import { getProfileName, getProfileRole, type AuthProfile } from "@/lib/auth"
import { cn } from "@/lib/utils"

interface WelcomeSection {
  key: string
  title: string
  description: string
  icon: React.ElementType
  iconClass: string
  superadminOnly?: boolean
}

const SECTIONS: WelcomeSection[] = [
  {
    key: "attractions",
    title: "Atractivos Turísticos",
    description: "Gestiona los lugares de interés de Sogamoso",
    icon: MapPin,
    iconClass: "bg-emerald-100 text-emerald-700",
  },
  {
    key: "providers",
    title: "Prestadores de Servicios",
    description: "Hoteles, restaurantes, agencias y guías",
    icon: Users,
    iconClass: "bg-amber-100 text-amber-700",
  },
  {
    key: "events",
    title: "Eventos",
    description: "Agenda cultural y festividades",
    icon: CalendarDays,
    iconClass: "bg-indigo-100 text-indigo-700",
  },
  {
    key: "cultural-services",
    title: "Servicios Culturales",
    description: "Artistas y oferta cultural del municipio",
    icon: Palette,
    iconClass: "bg-rose-100 text-rose-700",
  },
  {
    key: "usuarios",
    title: "Usuarios y Roles",
    description: "Perfiles registrados y permisos por módulo",
    icon: UserCog,
    iconClass: "bg-sky-100 text-sky-700",
    superadminOnly: true,
  },
  {
    key: "logs",
    title: "Logs de Auditoría",
    description: "Acciones que modificaron datos del sistema",
    icon: ScrollText,
    iconClass: "bg-slate-100 text-slate-700",
    superadminOnly: true,
  },
]

function greetingByHour() {
  const hour = new Date().getHours()
  if (hour < 12) return "Buenos días"
  if (hour < 19) return "Buenas tardes"
  return "Buenas noches"
}

interface BienvenidaAdminProps {
  profile: AuthProfile | null
  allowedSections: string[]
  isSuperadmin?: boolean
  onNavigate: (item: string) => void
}

export function BienvenidaAdmin({ profile, allowedSections, isSuperadmin = false, onNavigate }: BienvenidaAdminProps) {
  const visibleSections = SECTIONS.filter(
    (section) =>
      allowedSections.includes(section.key) && (!section.superadminOnly || isSuperadmin)
  )

  // El Gestor de Archivos es visible para todo logueado con acceso admin
  // (no depende de módulos): siempre va tras las secciones por módulo,
  // incluso si el usuario aún no tiene módulos asignados.
  const tarjetas: WelcomeSection[] = [
    ...visibleSections,
    {
      key: "archivos",
      title: "Gestor de Archivos",
      description: "Carpetas y archivos privados del backend",
      icon: FolderOpen,
      iconClass: "bg-amber-100 text-amber-700",
    },
  ]

  const today = new Intl.DateTimeFormat("es-CO", {    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date())

  // Sin módulos asignados: se conserva el aviso original, pero con acceso
  // directo al Gestor de Archivos (universal, no depende de módulos).
  if (visibleSections.length === 0) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="mx-auto max-w-md space-y-6 text-center">
          <div className="flex justify-center">
            <div className="flex size-20 items-center justify-center rounded-full bg-primary/10">
              <svg className="size-10 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
              </svg>
            </div>
          </div>
          <div className="space-y-2">
            <h2 className="text-xl font-bold text-foreground">Sin permisos asignados</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Tu cuenta aún no tiene acceso a ningún módulo del sistema.
              Comunícate con un superadministrador para que te asigne los permisos correspondientes.
            </p>
          </div>
          <div className="rounded-lg border border-border bg-muted/30 px-6 py-4 text-sm text-muted-foreground">
            Contacta al administrador del sistema y solicita que habilite los módulos que necesitas desde la sección{" "}
            <span className="font-semibold text-foreground">Gestión de Roles</span>.
          </div>
          <button
            type="button"
            onClick={() => onNavigate("archivos")}
            className="group mx-auto flex w-full items-center gap-4 rounded-2xl border border-gray-200 bg-white p-5 text-left shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-[#6b1d1d]/30 hover:shadow-md"
          >
            <div className={cn("flex h-12 w-12 shrink-0 items-center justify-center rounded-xl", "bg-amber-100 text-amber-700")}>
              <FolderOpen className="h-6 w-6" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-bold text-gray-900 transition-colors group-hover:text-[#6b1d1d]">
                Gestor de Archivos
              </p>
              <p className="mt-0.5 text-sm text-gray-500">Carpetas y archivos privados del backend</p>
              <span className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#6b1d1d]">
                Entrar
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
              </span>
            </div>
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 p-6">
      {/* Encabezado de bienvenida */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#6b1d1d] to-[#8b2d2d] px-6 py-8 text-white shadow-lg sm:px-10">
        <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-white/5" />
        <div className="pointer-events-none absolute -bottom-24 -left-20 h-56 w-56 rounded-full bg-[#c9a227]/10" />
        <div className="relative z-10">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-white/85">
            <Home className="h-3.5 w-3.5 text-[#e1bd45]" />
            <span className="capitalize">{today}</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {greetingByHour()}, {getProfileName(profile)}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/80">
            Bienvenido al panel de administración de Cultura y Turismo de Sogamoso.
            Selecciona un módulo para comenzar a gestionar el contenido.
          </p>
          <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-sm">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Rol: {getProfileRole(profile)}
          </div>
        </div>
      </section>

      {/* Accesos directos a los módulos permitidos */}
      <div>
        <h2 className="mb-4 text-sm font-bold uppercase tracking-wider text-gray-500">
          Tus módulos ({tarjetas.length})
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {tarjetas.map((section) => {
            const Icon = section.icon
            return (
              <button
                key={section.key}
                type="button"
                onClick={() => onNavigate(section.key)}
                className="group flex items-start gap-4 rounded-2xl border border-gray-200 bg-white p-5 text-left shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-[#6b1d1d]/30 hover:shadow-md"
              >
                <div className={cn("flex h-12 w-12 shrink-0 items-center justify-center rounded-xl", section.iconClass)}>
                  <Icon className="h-6 w-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-gray-900 transition-colors group-hover:text-[#6b1d1d]">
                    {section.title}
                  </p>
                  <p className="mt-0.5 text-sm text-gray-500">{section.description}</p>
                  <span className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#6b1d1d]">
                    Entrar
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                  </span>
                </div>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
