"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Search,
  Users,
  UserPlus,
  MoreHorizontal,
  Mail,
  ShieldCheck,
  Shield,
  KeyRound,
  Trash2,
  Save,
  Loader2,
  RefreshCcw,
  MapPin,
  Briefcase,
  Palette,
  CalendarDays,
  Lock,
} from "lucide-react"
import {
  getRegisteredUsers,
  createAdminUser,
  deleteAdminUser,
  sendPasswordResetEmail,
  updateUserPermissions,
  permissionsFromModulos,
  type RegisteredUser,
  type AdminPermissions,
  type CreateAdminPayload,
} from "@/lib/roles"
import { useAlert } from "@/components/global-alert"
import { useConfirmation } from "@/components/confirmacion-alert"
import { cn } from "@/lib/utils"
import { gdriveUrl } from "@/lib/events"
import { traducirMensajeServidor } from "@/lib/form-errors"

/* Módulos sobre los que se pueden asignar permisos */
const MODULES = [
  { key: "perm_atractivos" as const, label: "Atractivos Turísticos", description: "Lugares y sitios de interés", icon: MapPin },
  { key: "perm_prestadores_servicios" as const, label: "Prestadores de Servicios", description: "Hoteles, restaurantes, agencias y guías", icon: Briefcase },
  { key: "perm_servicios_culturales" as const, label: "Servicios Culturales", description: "Artistas y oferta cultural", icon: Palette },
  { key: "perm_agenda_eventos" as const, label: "Eventos", description: "Agenda cultural y festividades", icon: CalendarDays },
]

const EMPTY_CREATE_FORM: CreateAdminPayload = {
  nombre: "",
  apellido: "",
  correo: "",
  fecha_nacimiento: "",
  genero: "",
  telefono: "",
  tipo_identificacion: "",
  id_perfil: "",
}

const MAX_DATE_18 = (() => {
  const d = new Date()
  d.setFullYear(d.getFullYear() - 18)
  return d.toISOString().split("T")[0]
})()

function getInitials(nombre: string, apellido: string) {
  return [nombre.charAt(0), apellido.charAt(0)].filter(Boolean).join("").toUpperCase() || "?"
}

function isSuper(user: RegisteredUser) {
  const rol = user.rol.toLowerCase()
  if (rol.includes("super")) return true
  return user.id_rol === 1 || user.id_rol === "1"
}

function ProfileCardSkeleton() {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
      <Skeleton className="h-28 w-28 rounded-2xl" />
      <Skeleton className="mt-4 h-5 w-32 rounded" />
      <Skeleton className="mt-2 h-5 w-24 rounded-full" />
      <div className="mt-5 w-full space-y-2.5 border-t border-gray-100 pt-4">
        <Skeleton className="h-4 w-full rounded" />
        <Skeleton className="h-4 w-3/4 rounded" />
      </div>
    </div>
  )
}

export default function UsuariosPage() {
  const [users, setUsers] = useState<RegisteredUser[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")

  const [permUser, setPermUser] = useState<RegisteredUser | null>(null)
  const [draftPermissions, setDraftPermissions] = useState<AdminPermissions | null>(null)
  const [isSavingPerms, setIsSavingPerms] = useState(false)

  const [createOpen, setCreateOpen] = useState(false)
  const [createForm, setCreateForm] = useState<CreateAdminPayload>(EMPTY_CREATE_FORM)
  const [isCreating, setIsCreating] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [isSendingEmail, setIsSendingEmail] = useState(false)

  const { showAlert } = useAlert()
  const { confirm } = useConfirmation()

  const loadUsers = useCallback(async () => {
    try {
      setIsLoading(true)
      setUsers(await getRegisteredUsers())
    } catch (err) {
      showAlert("error", "Error al cargar usuarios", err instanceof Error ? err.message : "No se pudieron cargar los usuarios.")
    } finally {
      setIsLoading(false)
    }
  }, [showAlert])

  useEffect(() => {
    loadUsers()
  }, [loadUsers])

  const filteredUsers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    if (!query) return users
    return users.filter(
      (u) =>
        `${u.nombre} ${u.apellido}`.toLowerCase().includes(query) ||
        u.correo.toLowerCase().includes(query) ||
        u.rol.toLowerCase().includes(query)
    )
  }, [users, searchQuery])

  /* ----------------------------- Permisos ----------------------------- */
  const openPermissions = (user: RegisteredUser) => {
    setPermUser(user)
    setDraftPermissions(permissionsFromModulos(user.modulos))
  }

  const handlePermissionChange = (key: keyof AdminPermissions, checked: boolean) => {
    if (!permUser || isSuper(permUser)) return
    setDraftPermissions((prev) => (prev ? { ...prev, [key]: checked } : prev))
  }

  const handleSavePermissions = async () => {
    if (!permUser || !draftPermissions || isSuper(permUser)) return

    // NOTA: no usar confirm() aquí — el modal de confirmación (z-9999) se abre
    // encima del Dialog de Radix (focus-trap) y sus botones quedan bloqueados,
    // dejando al usuario atrapado. Los switches ya son intención explícita.
    setIsSavingPerms(true)
    try {
      await updateUserPermissions(
        { id: permUser.id, modulo_ids: permUser.modulos.map((m) => m.id_modulo) } as Parameters<typeof updateUserPermissions>[0],
        draftPermissions
      )
      showAlert("success", "Permisos actualizados", `Permisos de ${permUser.nombre} ${permUser.apellido} guardados correctamente.`)
      setPermUser(null)
      await loadUsers()
    } catch (err) {
      showAlert("error", "Error al guardar", traducirMensajeServidor(err instanceof Error ? err.message : "No se pudieron guardar los permisos."))
    } finally {
      setIsSavingPerms(false)
    }
  }

  /* ------------------------------ Crear ------------------------------ */
  const updateCreateField = (key: keyof CreateAdminPayload, value: string) => {
    setCreateForm((prev) => ({ ...prev, [key]: value }))
  }

  const handleCreateUser = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!createForm.nombre.trim() || !createForm.apellido.trim() || !createForm.correo.trim()) {
      showAlert("warning", "Campos obligatorios", "Por favor completa todos los campos requeridos para registrar el administrador.")
      return
    }
    if (createForm.fecha_nacimiento) {
      const born = new Date(createForm.fecha_nacimiento)
      const minDate = new Date()
      minDate.setFullYear(minDate.getFullYear() - 18)
      if (born > minDate) {
        showAlert("warning", "Edad no permitida", "El administrador debe tener al menos 18 años.")
        return
      }
    }
    setIsCreating(true)
    try {
      await createAdminUser(createForm)
      setCreateOpen(false)
      setCreateForm(EMPTY_CREATE_FORM)
      showAlert("success", "Administrador creado", "Nuevo administrador registrado correctamente en el sistema.")
      await loadUsers()
    } catch (err) {
      showAlert("error", "Error al crear", err instanceof Error ? err.message : "No se pudo crear el administrador.")
    } finally {
      setIsCreating(false)
    }
  }

  /* ---------------------- Restablecer / Eliminar ---------------------- */
  const handleSendPasswordEmail = async (user: RegisteredUser) => {
    const isConfirmed = await confirm({
      title: "Restablecer contraseña",
      message: `Se enviará un correo a ${user.correo} para que defina una nueva contraseña. ¿Deseas continuar?`,
      confirmText: "Enviar correo",
      cancelText: "Cancelar",
      variant: "warning",
    })
    if (!isConfirmed) return
    setIsSendingEmail(true)
    try {
      const msg = await sendPasswordResetEmail({ correo: user.correo } as Parameters<typeof sendPasswordResetEmail>[0])
      showAlert("success", "Correo enviado", msg)
    } catch (err) {
      showAlert("error", "Error al enviar correo", err instanceof Error ? err.message : "No se pudo enviar el correo.")
    } finally {
      setIsSendingEmail(false)
    }
  }

  const handleDeleteUser = async (user: RegisteredUser) => {
    const isConfirmed = await confirm({
      title: "Eliminar usuario",
      message: `¿Estás seguro de que deseas eliminar a "${user.nombre} ${user.apellido}"? Esta acción no se puede deshacer y el usuario perderá acceso al sistema.`,
      confirmText: "Eliminar",
      cancelText: "Cancelar",
      variant: "danger",
    })
    if (!isConfirmed) return
    setIsDeleting(true)
    try {
      await deleteAdminUser(user.id)
      showAlert("success", "Usuario eliminado", `Usuario ${user.nombre} ${user.apellido} eliminado correctamente.`)
      await loadUsers()
    } catch (err) {
      showAlert("error", "Error al eliminar", err instanceof Error ? err.message : "No se pudo eliminar el usuario.")
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <div className="container mx-auto space-y-6 p-6">
      {/* Encabezado */}
      <div className="overflow-hidden rounded-2xl bg-gradient-to-r from-[#6b1d1d] to-[#8b2d2d] px-6 py-6 text-white shadow-lg sm:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-bold sm:text-2xl">Usuarios y Roles</h2>
            <p className="mt-1 text-sm text-white/70">
              Perfiles registrados en el sistema y sus permisos por módulo
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={loadUsers}
              disabled={isLoading}
              className="gap-2 border-white/20 bg-transparent text-white hover:bg-white/10 hover:text-white"
            >
              {isLoading ? <Loader2 className="size-4 animate-spin" /> : <RefreshCcw className="size-4" />}
              Actualizar
            </Button>
            <Button
              size="sm"
              onClick={() => setCreateOpen(true)}
              className="gap-2 bg-[#d4a84b] font-semibold text-white shadow-lg hover:bg-[#c49a3d]"
            >
              <UserPlus className="size-4" />
              Nuevo Administrador
            </Button>
          </div>
        </div>
      </div>

      {/* Buscador */}
      <div className="rounded-xl border border-gray-200 bg-gray-50 p-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <Input
            placeholder="Buscar por nombre, correo o rol..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="bg-white pl-10"
          />
        </div>
      </div>

      {/* Tarjetas de perfiles */}
      {isLoading ? (
        <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <ProfileCardSkeleton key={i} />
          ))}
        </div>
      ) : filteredUsers.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-gray-200 bg-white py-16 text-center text-gray-500">
          <Users className="h-10 w-10 text-gray-300" />
          <p className="font-medium">No se encontraron usuarios</p>
          <p className="text-sm">Intenta con otros términos de búsqueda</p>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {filteredUsers.map((user) => {
            const superadmin = isSuper(user)
            return (
              <div
                key={user.id}
                className="relative flex flex-col items-center rounded-2xl border border-gray-200 bg-white p-6 pt-5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-[#6b1d1d]/25 hover:shadow-md"
              >
                {/* Menú de acciones */}
                <div className="absolute right-3 top-3">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-gray-400 hover:text-gray-700">
                        <MoreHorizontal className="h-5 w-5" />
                        <span className="sr-only">Acciones</span>
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-56">
                      <DropdownMenuItem onClick={() => openPermissions(user)} className="gap-2">
                        <ShieldCheck className="h-4 w-4 text-[#6b1d1d]" />
                        Gestionar permisos
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => handleSendPasswordEmail(user)}
                        disabled={isSendingEmail}
                        className="gap-2"
                      >
                        <KeyRound className="h-4 w-4 text-gray-500" />
                        Restablecer contraseña
                      </DropdownMenuItem>
                      {!superadmin && (
                        <DropdownMenuItem
                          onClick={() => handleDeleteUser(user)}
                          disabled={isDeleting}
                          className="gap-2 text-red-600 focus:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                          Eliminar usuario
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                {/* Avatar */}
                <Avatar className="h-28 w-28 rounded-2xl border border-gray-200 shadow-sm">
                  {user.url_foto ? (
                    <AvatarImage src={gdriveUrl(user.url_foto)} alt={`Foto de ${user.nombre} ${user.apellido} (url_foto)`} className="object-cover" referrerPolicy="no-referrer" />
                  ) : null}
                  <AvatarFallback className="rounded-2xl bg-[#6b1d1d]/10 text-3xl font-bold text-[#6b1d1d]">
                    {getInitials(user.nombre, user.apellido)}
                  </AvatarFallback>
                </Avatar>

                {/* Nombre y rol */}
                <h3 className="mt-4 break-words text-center text-xl font-bold text-gray-900">
                  {user.nombre} {user.apellido}
                </h3>
                <Badge
                  className={cn(
                    "mt-2 border px-3 py-0.5 text-[11px] font-semibold",
                    superadmin
                      ? "border-[#d4a84b]/40 bg-[#d4a84b]/15 text-[#8a6d1c]"
                      : "border-[#6b1d1d]/20 bg-[#6b1d1d]/5 text-[#6b1d1d]"
                  )}
                >
                  {user.rol}
                </Badge>

                {/* Datos */}
                <div className="mt-5 w-full space-y-2.5 border-t border-gray-100 pt-4 text-sm">
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex shrink-0 items-center gap-1.5 text-gray-500">
                      <Mail className="h-3.5 w-3.5" />
                      Email:
                    </span>
                    <span className="min-w-0 truncate font-medium text-gray-700" title={user.correo}>
                      {user.correo}
                    </span>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <span className="inline-flex shrink-0 items-center gap-1.5 text-gray-500">
                      <Shield className="h-3.5 w-3.5" />
                      Módulos:
                    </span>
                    {user.modulos.length > 0 ? (
                      <span className="flex min-w-0 flex-wrap justify-end gap-1">
                        {user.modulos.map((mod) => (
                          <Badge key={mod.id_modulo} variant="secondary" className="bg-gray-100 text-[10px] text-gray-700">
                            {mod.nombre}
                          </Badge>
                        ))}
                      </span>
                    ) : (
                      <span className="text-xs italic text-gray-400">
                        {superadmin ? "Acceso total" : "Sin módulos"}
                      </span>
                    )}
                  </div>
                </div>

                {/* Botón de permisos */}
                <Button
                  variant="outline"
                  onClick={() => openPermissions(user)}
                  className="mt-5 w-full gap-2 rounded-xl border-[#6b1d1d]/25 text-[#6b1d1d] transition hover:border-[#6b1d1d] hover:bg-[#6b1d1d] hover:text-white"
                >
                  <Lock className="h-4 w-4" />
                  Gestionar permisos
                </Button>
              </div>
            )
          })}
        </div>
      )}

      {/* Contador */}
      {!isLoading && (
        <p className="text-sm text-gray-600">
          Mostrando <span className="font-medium">{filteredUsers.length}</span> de{" "}
          <span className="font-medium">{users.length}</span> usuarios
        </p>
      )}

      {/* Diálogo de permisos */}
      <Dialog open={permUser !== null} onOpenChange={(open) => { if (!open) { setPermUser(null); setDraftPermissions(null) } }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3">
              {permUser?.url_foto ? (
                <Avatar className="h-10 w-10 rounded-xl border border-gray-200">
                  <AvatarImage src={gdriveUrl(permUser.url_foto)} alt={`Foto de ${permUser.nombre} ${permUser.apellido}`} className="object-cover" referrerPolicy="no-referrer" />
                  <AvatarFallback className="rounded-xl bg-[#6b1d1d]/10 font-bold text-[#6b1d1d]">
                    {getInitials(permUser.nombre, permUser.apellido)}
                  </AvatarFallback>
                </Avatar>
              ) : (
                <ShieldCheck className="size-5 text-[#6b1d1d]" />
              )}
              <span>Permisos de {permUser ? `${permUser.nombre} ${permUser.apellido}` : ""}</span>
            </DialogTitle>
            <DialogDescription>
              {permUser?.correo} — Activa o desactiva el acceso a cada área del proyecto.
            </DialogDescription>
          </DialogHeader>

          {permUser && (
            isSuper(permUser) ? (
              <div className="rounded-lg border border-[#d4a84b]/40 bg-[#d4a84b]/10 p-4">
                <p className="text-sm text-[#6b5a12]">
                  Los superadministradores tienen acceso completo a todos los módulos del sistema.
                  No es posible modificar sus permisos.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {MODULES.map((mod) => {
                  const isActive = !!draftPermissions?.[mod.key]
                  const Icon = mod.icon
                  return (
                    <div
                      key={mod.key}
                      className={cn(
                        "flex items-center justify-between rounded-xl border p-4 transition-all duration-200",
                        isActive ? "border-[#6b1d1d]/40 bg-[#6b1d1d]/5 shadow-sm" : "border-gray-200 bg-white"
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <div className={cn(
                          "flex size-10 shrink-0 items-center justify-center rounded-lg transition-colors",
                          isActive ? "bg-[#6b1d1d] text-white" : "bg-gray-100 text-gray-400"
                        )}>
                          <Icon className="size-5" />
                        </div>
                        <div>
                          <p className={cn("text-sm font-medium leading-tight", isActive ? "text-gray-900" : "text-gray-500")}>
                            {mod.label}
                          </p>
                          <p className="text-[11px] text-gray-500">{isActive ? "Acceso activo" : "Sin acceso"}</p>
                        </div>
                      </div>
                      <Switch
                        checked={isActive}
                        disabled={isSavingPerms}
                        onCheckedChange={(checked) => handlePermissionChange(mod.key, checked)}
                        className="data-[state=checked]:bg-[#6b1d1d]"
                      />
                    </div>
                  )
                })}
                <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
                  <Button
                    variant="outline"
                    disabled={isSavingPerms}
                    onClick={() => { setPermUser(null); setDraftPermissions(null) }}
                  >
                    Cancelar
                  </Button>
                  <Button
                    onClick={handleSavePermissions}
                    disabled={isSavingPerms}
                    className="gap-2 bg-[#6b1d1d] text-white hover:bg-[#8b2d2d]"
                  >
                    {isSavingPerms ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
                    {isSavingPerms ? "Guardando..." : "Guardar Cambios"}
                  </Button>
                </div>
              </div>
            )
          )}
        </DialogContent>
      </Dialog>

      {/* Diálogo nuevo administrador */}
      <Dialog open={createOpen} onOpenChange={(open) => {
        setCreateOpen(open)
        if (!open) setCreateForm(EMPTY_CREATE_FORM)
      }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <UserPlus className="size-5 text-[#6b1d1d]" />
              Nuevo Administrador
            </DialogTitle>
            <DialogDescription>
              Completa los datos para registrar un nuevo administrador del sistema.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateUser} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="create-nombre">Nombre</Label>
                <Input
                  id="create-nombre"
                  value={createForm.nombre}
                  onChange={(e) => updateCreateField("nombre", e.target.value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚüÜñÑ\s]/g, ""))}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="create-apellido">Apellido</Label>
                <Input
                  id="create-apellido"
                  value={createForm.apellido}
                  onChange={(e) => updateCreateField("apellido", e.target.value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚüÜñÑ\s]/g, ""))}
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="create-correo">Correo electrónico</Label>
              <Input
                id="create-correo"
                type="email"
                placeholder="admin@sogamoso.gov.co"
                value={createForm.correo}
                onChange={(e) => updateCreateField("correo", e.target.value)}
                required
              />
            </div>

            <p className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-muted-foreground">
              El usuario recibirá un correo electrónico para activar su cuenta y definir su propia contraseña.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="create-fecha">Fecha de nacimiento</Label>
                <Input
                  id="create-fecha"
                  type="date"
                  max={MAX_DATE_18}
                  value={createForm.fecha_nacimiento}
                  onChange={(e) => updateCreateField("fecha_nacimiento", e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="create-genero">Género</Label>
                <Select value={createForm.genero} onValueChange={(v) => updateCreateField("genero", v)} required>
                  <SelectTrigger id="create-genero">
                    <SelectValue placeholder="Seleccionar" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Masculino">Masculino</SelectItem>
                    <SelectItem value="Femenino">Femenino</SelectItem>
                    <SelectItem value="Otro">Otro</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="create-tipo-id">Tipo de identificación</Label>
                <Select value={createForm.tipo_identificacion} onValueChange={(v) => updateCreateField("tipo_identificacion", v)} required>
                  <SelectTrigger id="create-tipo-id">
                    <SelectValue placeholder="Seleccionar" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="CC">Cédula de Ciudadanía</SelectItem>
                    <SelectItem value="CE">Cédula de Extranjería</SelectItem>
                    <SelectItem value="TI">Tarjeta de Identidad</SelectItem>
                    <SelectItem value="PP">Pasaporte</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="create-id-perfil">Número de documento</Label>
                <Input
                  id="create-id-perfil"
                  type="text"
                  placeholder="1234567890"
                  value={createForm.id_perfil ?? ""}
                  onChange={(e) => updateCreateField("id_perfil", e.target.value.replace(/[^0-9]/g, "").slice(0, 11))}
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="create-telefono">Teléfono</Label>
              <Input
                id="create-telefono"
                type="tel"
                placeholder="300XXXXXX"
                value={createForm.telefono}
                onChange={(e) => updateCreateField("telefono", e.target.value.replace(/[^0-9]/g, "").slice(0, 10))}
                required
              />
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)} disabled={isCreating}>
                Cancelar
              </Button>
              <Button type="submit" disabled={isCreating} className="gap-2 bg-[#6b1d1d] text-white hover:bg-[#8b2d2d]">
                {isCreating ? <Loader2 className="size-4 animate-spin" /> : <UserPlus className="size-4" />}
                {isCreating ? "Creando..." : "Crear administrador"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
