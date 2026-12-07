"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { AdminSidebar } from "./vista_admin/admin-sidebar"
import { AdminHeader } from "./vista_admin/admin-header"
import { MobileSidebar } from "./vista_admin/mobile-sidebar"
import { ROUTES } from "@/lib/routes"
import { PerfilDialog } from "./vista_admin/perfil-dialog"
import { AuthProfile, canAccessAdmin, clearSession, getAllowedAdminSections, getProfileModulos, getProfileName, getProfileRole, getStoredProfile, getStoredToken, isSuperAdmin, logout } from "@/lib/auth"
import { gdriveUrl } from "@/lib/events"
import ServiciosCulturalesPage from "./vista_admin/servicios_culturales/page"
import UsuariosPage from "./vista_admin/usuarios/page"
import LogsAdminPage from "./vista_admin/logs/page"
import AdminTourismPage from "./vista_admin/atracciones/controlador"
import AdminPrestadoresPage from "./vista_admin/prestadores_servicios/page"
import EventosAdmin from "./vista_admin/eventos/page"
import GestorArchivosPage from "./vista_admin/archivos/page"
import { BienvenidaAdmin } from "./vista_admin/bienvenida"
import { InactivityLogout } from "./vista_admin/inactivity-logout"


import { useConfirmation } from "@/components/confirmacion-alert"
import { AdminBreadcrumbs } from "./vista_admin/admin-breadcrumbs"
import { useAdminTrail } from "@/lib/admin-trail"

const ADMIN_ACTIVE_ITEM_KEY = "adminActiveItem";

export function AdminLayoutShell({ children }: { children: React.ReactNode }) {
    const { confirm } = useConfirmation()
    // La sección activa persiste en la sesión: si un filtro/cambio recarga el
    // shell, se vuelve al mismo módulo en vez de a la bienvenida.
    const [activeItem, setActiveItem] = useState(() => {
        try {
            return sessionStorage.getItem(ADMIN_ACTIVE_ITEM_KEY) || "bienvenida"
        } catch {
            return "bienvenida"
        }
    })
    const [collapsed, setCollapsed] = useState(false)
    const [profile, setProfile] = useState<AuthProfile | null>(null)
    const trail = useAdminTrail()
    const [isCheckingSession, setIsCheckingSession] = useState(true)
    const [perfilOpen, setPerfilOpen] = useState(false)
    const router = useRouter()

    useEffect(() => {
        const token = getStoredToken()

        if (!token) {
            router.replace(ROUTES.autenticacion)
            return
        }

        const storedProfile = getStoredProfile()

        if (!canAccessAdmin(storedProfile)) {
            clearSession()
            router.replace(ROUTES.autenticacion)
            return
        }

        setProfile(storedProfile)
        // Al iniciar sesión se respeta la última sección visitada (si sigue
        // permitida); si no, bienvenida (o aviso de sin permisos).
        const initialSections = getAllowedAdminSections(storedProfile)
        let initial: string
        try {
            const saved = sessionStorage.getItem(ADMIN_ACTIVE_ITEM_KEY)
            initial = saved && (saved === "bienvenida" || saved === "archivos" || initialSections.includes(saved))
                ? saved
                : (initialSections.length > 0 ? "bienvenida" : "sin-permisos")
        } catch {
            initial = initialSections.length > 0 ? "bienvenida" : "sin-permisos"
        }
        setActiveItem(initial)
        setIsCheckingSession(false)

        // Refresca los módulos asignados (GET /profiles/{id}/modulos) por si el
        // superadmin cambió permisos después del login. No bloquea si falla.
        const rawId = (storedProfile as any)?.id_usuario ?? (storedProfile as any)?.id
        if (rawId !== undefined && rawId !== null && rawId !== "") {
            getProfileModulos(rawId)
                .then((modulos) => {
                    setProfile((prev) => {
                        if (!prev) return prev
                        const updated = { ...prev, modulos }
                        try {
                            localStorage.setItem("sogamoso_auth_user", JSON.stringify(updated))
                        } catch {
                            // almacenamiento no disponible, se mantiene solo en memoria
                        }
                        return updated
                    })
                })
                .catch(() => {
                    // Se conserva la sesión local
                })
        }
    }, [router])

    // El shell ocupa toda la ventana (h-screen) y el scroll vive en <main>;
    // se bloquea el scroll del documento para que ningún contenido interno
    // genere un segundo scrollbar ni franjas vacías al fondo.
    useEffect(() => {
        const html = document.documentElement
        const body = document.body
        const prevHtmlOverflow = html.style.overflow
        const prevBodyOverflow = body.style.overflow
        const prevBodyOverscroll = body.style.overscrollBehavior
        html.style.overflow = "hidden"
        body.style.overflow = "hidden"
        body.style.overscrollBehavior = "none"
        return () => {
            html.style.overflow = prevHtmlOverflow
            body.style.overflow = prevBodyOverflow
            body.style.overscrollBehavior = prevBodyOverscroll
        }
    }, [])

    const allowedSections = getAllowedAdminSections(profile)
    // Solo el Super Administrador abre Gestión de Roles y Usuarios
    const canOpenUserManagement = isSuperAdmin(profile)

    const handleNavigate = (item: string) => {
        // "archivos" es visible para todo logueado con acceso admin (no depende de módulos).
        if (item !== "bienvenida" && item !== "archivos" && !allowedSections.includes(item)) {
            return
        }

        setActiveItem(item)
        try {
            sessionStorage.setItem(ADMIN_ACTIVE_ITEM_KEY, item)
        } catch {
            // almacenamiento no disponible: la vista igual cambia en memoria
        }
    }

    // Si los permisos cambian (refresh) y la sección activa deja de estar
    // permitida, se vuelve a bienvenida para no mostrar un módulo denegado.
    useEffect(() => {
        if (isCheckingSession) return
        if (activeItem !== "bienvenida" && activeItem !== "archivos" && activeItem !== "sin-permisos" && !allowedSections.includes(activeItem)) {
            setActiveItem(allowedSections.length > 0 ? "bienvenida" : "sin-permisos")
        }
    }, [allowedSections.join("|"), isCheckingSession]) // eslint-disable-line react-hooks/exhaustive-deps

    const handleLogout = async () => {
        const isConfirmed = await confirm({
            title: "¿Cerrar Sesión?",
            message: "¿Estás seguro de que deseas salir del panel de administración?",
            confirmText: "Cerrar Sesión",
            cancelText: "Cancelar",
            variant: "warning",
        })

        if (!isConfirmed) return

        await logout()
        router.replace(ROUTES.autenticacion)
    }

    const renderContent = () => {
        switch (activeItem) {
            case "bienvenida":
                return (
                    <BienvenidaAdmin
                        profile={profile}
                        allowedSections={allowedSections}
                        isSuperadmin={canOpenUserManagement}
                        onNavigate={handleNavigate}
                    />
                );
            case "attractions":
                return allowedSections.includes("attractions") ? <AdminTourismPage /> : <AccessDenied />;
            case "providers":
                return allowedSections.includes("providers") ? <AdminPrestadoresPage /> : <AccessDenied />;
            case "usuarios":
                return canOpenUserManagement ? <UsuariosPage /> : <AccessDenied />
            case "logs":
                return canOpenUserManagement ? <LogsAdminPage /> : <AccessDenied />
            case "events":
                return allowedSections.includes("events") ? <EventosAdmin /> : <AccessDenied />
            case "cultural-services":
                return allowedSections.includes("cultural-services") ? <ServiciosCulturalesPage /> : <AccessDenied />
            case "archivos":
                // Visible para todo logueado con acceso admin (no depende de módulos).
                return <GestorArchivosPage />
            case "sin-permisos":
                return <SinPermisos />
            default:
                return children || <div className="p-4">Seccion en desarrollo...</div>
        }
    }

    if (isCheckingSession) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-gray-50 text-sm text-muted-foreground">
                Validando sesion...
            </div>
        )
    }

    return (
        <div className="flex h-screen w-full overflow-hidden bg-slate-50">
            <InactivityLogout />
            <div className="hidden lg:block">
                <AdminSidebar
                    isSuperadmin={canOpenUserManagement}
                    allowedItems={allowedSections}
                    activeItem={activeItem}
                    onNavigate={handleNavigate}
                    collapsed={collapsed}
                    onToggleCollapse={() => setCollapsed(!collapsed)}
                />
            </div>

            <div className="flex flex-1 flex-col overflow-hidden">
                <header className="sticky top-0 z-40 flex h-16 items-center gap-4 border-b border-gray-200/80 bg-white/80 backdrop-blur-md px-4 lg:px-6 shadow-sm">
                    <MobileSidebar
                        isSuperadmin={canOpenUserManagement}
                        allowedItems={allowedSections}
                        activeItem={activeItem}
                        onNavigate={handleNavigate}
                    />
                    <h1 className="text-sm md:text-base font-bold tracking-tight text-gray-800 uppercase">
                        Panel de Administración
                    </h1>
                    <div className="ml-auto">
                        <AdminHeader
                            userName={getProfileName(profile)}
                            userRole={getProfileRole(profile)}
                            avatarUrl={gdriveUrl(String(profile?.url_foto ?? profile?.avatar ?? ""))}
                            onLogout={handleLogout}
                            onProfileClick={() => setPerfilOpen(true)}
                        />
                    </div>
                </header>

                <div className="flex flex-1 flex-col overflow-hidden">
                    <main className="flex-1 overflow-y-auto overscroll-y-contain">
                        <div className="sticky top-0 z-30">
                            <AdminBreadcrumbs
                                onHome={() => handleNavigate("bienvenida")}
                                isHome={activeItem === "bienvenida"}
                                trail={trail}
                            />
                        </div>
                        <div className="mx-auto max-w-7xl animate-fade-in transition-all duration-300">
                            {renderContent()}
                        </div>
                    </main>
                </div>

                <PerfilDialog
                    open={perfilOpen}
                    onOpenChange={setPerfilOpen}
                    profile={profile}
                    onProfileUpdate={(updated) => setProfile(updated)}
                />
            </div>
        </div>
    )
}

function AccessDenied() {
    return (
        <div className="rounded-lg border border-border bg-card p-6 text-sm text-muted-foreground shadow-sm">
            No tienes permisos para acceder a esta seccion.
        </div>
    )
}

function SinPermisos() {
    return (
        <div className="flex min-h-[60vh] items-center justify-center">
            <div className="mx-auto max-w-md text-center space-y-6">
                <div className="flex justify-center">
                    <div className="flex size-20 items-center justify-center rounded-full bg-primary/10">
                        <svg className="size-10 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
                        </svg>
                    </div>
                </div>
                <div className="space-y-2">
                    <h2 className="text-xl font-bold text-foreground">
                        Sin permisos asignados
                    </h2>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                        Tu cuenta aún no tiene acceso a ningún módulo del sistema.
                        Comunícate con un superadministrador para que te asigne los permisos correspondientes.
                    </p>
                </div>
                <div className="rounded-lg border border-border bg-muted/30 px-6 py-4 text-sm text-muted-foreground">
                    Contacta al administrador del sistema y solicita que habilite los módulos que necesitas desde la sección{" "}
                    <span className="font-semibold text-foreground">Gestión de Roles</span>.
                </div>
            </div>
        </div>
    )
}
