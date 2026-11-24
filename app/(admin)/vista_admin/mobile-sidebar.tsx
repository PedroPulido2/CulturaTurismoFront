"use client"

import Image from "next/image"
import { Menu, MapPin, Users, Palette, CalendarDays, Home, UserCog, ScrollText, FolderOpen } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { cn } from "@/lib/utils"

interface NavItem {
  label: string
  icon: React.ReactNode
  href: string
  active?: boolean
  superadminOnly?: boolean
  alwaysShow?: boolean
}

interface MobileSidebarProps {
  isSuperadmin?: boolean
  allowedItems?: string[]
  activeItem?: string
  onNavigate?: (item: string) => void
}

export function MobileSidebar({
  isSuperadmin = false,
  allowedItems,
  activeItem = "bienvenida",
  onNavigate,
}: MobileSidebarProps) {
  const navItems: NavItem[] = [
    {
      label: "Inicio",
      icon: <Home className="size-5" />,
      href: "bienvenida",
      alwaysShow: true,
    },
    {
      label: "Atractivos Turísticos",
      icon: <MapPin className="size-5" />,
      href: "attractions",
    },
    {
      label: "Prestadores de Servicios",
      icon: <Users className="size-5" />,
      href: "providers",
    },
    {
      label: "Eventos",
      icon: <CalendarDays className="size-5" />,
      href: "events",
    },
    {
      label: "Servicios Culturales",
      icon: <Palette className="size-5" />,
      href: "cultural-services",
    },
    {
      label: "Gestor de Archivos",
      icon: <FolderOpen className="size-5" />,
      href: "archivos",
      alwaysShow: true,
    },
    {
      label: "Usuarios y Roles",
      icon: <UserCog className="size-5" />,
      href: "usuarios",
      superadminOnly: true,
    },
    {
      label: "Logs de Auditoría",
      icon: <ScrollText className="size-5" />,
      href: "logs",
      superadminOnly: true,
    },
  ]

  const filteredNavItems = navItems.filter((item) => {
    if (item.superadminOnly && !isSuperadmin) {
      return false
    }

    if (item.alwaysShow) {
      return !allowedItems || allowedItems.length > 0
    }

    return !allowedItems || allowedItems.includes(item.href)
  })

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="lg:hidden">
          <Menu className="size-5" />
          <span className="sr-only">Abrir menú</span>
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-72 bg-[#60150F] p-0 text-white border-r border-white/10 ">
        <SheetHeader className="border-b border-white/10 px-4 py-5">
          <div className="flex items-center justify-center gap-2">
            <Image
              src="/images/LogoEscudoAlcaldiaSogamoso.png"
              alt="Escudo Alcaldía de Sogamoso"
              width={1258}
              height={980}
              className="h-9 w-auto"
            />
            <span aria-hidden="true" className="h-9 w-px shrink-0 bg-white/25" />
            <Image
              src="/images/LogoSogamoso.png"
              alt="Logo Sogamoso"
              width={1928}
              height={980}
              className="h-9 w-auto"
            />
          </div>
          <div className="mt-3 flex flex-col items-center text-center">
            <SheetTitle className="text-base font-bold text-white tracking-tight">
              Turismo Sogamoso
            </SheetTitle>
            <SheetDescription className="text-xs text-white/50 font-medium uppercase tracking-wider">
              Panel de Administración
            </SheetDescription>
          </div>
        </SheetHeader>
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {filteredNavItems.map((item) => {
            const isActive = activeItem === item.href
            return (
              <button
                key={item.href}
                onClick={() => onNavigate?.(item.href)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200",
                  isActive
                    ? "bg-white/15 text-white shadow-sm"
                    : "text-white/70 hover:bg-white/5 hover:text-white"
                )}
              >
                <span
                  className={cn(
                    "shrink-0",
                    isActive ? "text-yellow-400" : "text-white/50"
                  )}
                >
                  {item.icon}
                </span>
                <span className="truncate">{item.label}</span>
                {item.superadminOnly && isSuperadmin && (
                  <Badge
                    variant="secondary"
                    className="ml-auto bg-yellow-400/20 text-yellow-400 border-none text-[10px] px-1.5"                  >
                    Superadmin
                  </Badge>
                )}
              </button>
            )
          })}
        </nav>
      </SheetContent>
    </Sheet>
  )
}
