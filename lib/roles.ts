"use client";

import { apiUrl, API_ORIGIN } from "./api";

function getAuthHeaders(): HeadersInit {
  const token =
    typeof window !== "undefined"
      ? (localStorage.getItem("sogamoso_auth_token") ?? localStorage.getItem("token"))
      : null;

  const headers: Record<string, string> = { Accept: "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  return headers;
}

async function readJson(response: Response) {
  const ct = response.headers.get("content-type") || "";
  return ct.includes("application/json") ? response.json() : null;
}

function getMessage(data: unknown, fallback: string) {
  if (data && typeof data === "object") {
    const r = data as Record<string, unknown>;
    const m = r.message || r.error || r.mensaje;
    if (typeof m === "string") return m;
  }
  return fallback;
}

export type AdminPermissions = {
  perm_atractivos: boolean;
  perm_prestadores_servicios: boolean;
  perm_servicios_culturales: boolean;
  perm_agenda_eventos: boolean;
};

export type RegisteredUser = {
  id: string;
  nombre: string;
  apellido: string;
  correo: string;
  rol: string;
  id_rol: number | string | null;
  url_foto: string;
  modulos: { id_modulo: number; nombre: string }[];
};

export type AdminUser = {
  id: string;
  nombre: string;
  apellido: string;
  correo: string;
  role: "superadmin" | "admin";
  url_foto: string;
  permissions: AdminPermissions;
  // IDs de los módulos actualmente asignados al usuario (para el gestor de roles)
  modulo_ids: number[];
};

// Nuevo esquema: ya NO hay password en el registro.
// El usuario recibe un correo de activación y define su contraseña desde ahí.
export type CreateAdminPayload = {
  nombre: string;
  apellido: string;
  correo: string;
  fecha_nacimiento: string;
  genero: string;
  telefono: string;
  tipo_identificacion: string;
  id_perfil?: string;  // num_documento
};

// Mapeo de clave de permiso → nombre de módulo en el backend
// Ajusta los nombres según cómo estén registrados en la tabla 'modulo'.
const MODULO_NOMBRES: Record<keyof AdminPermissions, string[]> = {
  perm_atractivos: ["atractivo", "atractivos"],
  perm_prestadores_servicios: ["prestador", "prestadores", "hotel", "restaurante", "agencia", "guia"],
  perm_servicios_culturales: ["cultural", "servicio cultural", "servicios culturales"],
  perm_agenda_eventos: ["evento", "eventos", "agenda"],
};

function normalizeUrl(url: unknown): string {
  if (typeof url !== "string" || !url.trim()) return "";
  const clean = url.trim();
  if (/^https?:\/\//i.test(clean)) return clean;
  const origin = API_ORIGIN;
  return `${origin}/${clean.replace(/^\/+/, "")}`;
}

// Determina si un módulo corresponde a una clave de permiso
function moduloCumplePermiso(nombreModulo: string, permKey: keyof AdminPermissions): boolean {
  const lower = nombreModulo.toLowerCase();
  return MODULO_NOMBRES[permKey].some((keyword) => lower.includes(keyword));
}

// Convierte la lista de módulos del usuario en el objeto AdminPermissions booleano
function modulosToPermissions(modulos: Record<string, unknown>[]): AdminPermissions {
  const perms: AdminPermissions = {
    perm_atractivos: false,
    perm_prestadores_servicios: false,
    perm_servicios_culturales: false,
    perm_agenda_eventos: false,
  };

  for (const mod of modulos) {
    const nombre = String(mod.nombre ?? "");
    for (const key of Object.keys(perms) as (keyof AdminPermissions)[]) {
      if (!perms[key] && moduloCumplePermiso(nombre, key)) {
        perms[key] = true;
      }
    }
  }

  return perms;
}

// Convierte AdminPermissions + lista de todos los módulos disponibles
// en los IDs que deben estar asignados al usuario.
function permissionsToModuloIds(
  permissions: AdminPermissions,
  allModulos: { id_modulo: number; nombre: string }[],
): number[] {
  const ids: number[] = [];
  for (const mod of allModulos) {
    for (const key of Object.keys(permissions) as (keyof AdminPermissions)[]) {
      if (permissions[key] && moduloCumplePermiso(mod.nombre, key)) {
        if (!ids.includes(mod.id_modulo)) ids.push(mod.id_modulo);
      }
    }
  }
  return ids;
}

function mapRole(raw: Record<string, unknown>): "superadmin" | "admin" {
  // Nuevo esquema: objeto 'rol' eager-loaded con nombre
  const rolObj = raw.rol as Record<string, unknown> | undefined;
  if (rolObj && typeof rolObj === "object") {
    const nombre = String(rolObj.nombre ?? "").toLowerCase();
    if (nombre.includes("super")) return "superadmin";
    if (nombre.includes("admin")) return "admin";
    const id = rolObj.id_rol ?? rolObj.id;
    if (id === 1 || id === "1") return "superadmin";
    if (id === 2 || id === "2") return "admin";
  }

  // Fallback: id_rol directo en el usuario
  const idRol = raw.id_rol;
  if (idRol === 1 || idRol === "1") return "superadmin";
  if (idRol === 2 || idRol === "2") return "admin";

  // Compatibilidad: array 'roles' del esquema anterior
  if (Array.isArray(raw.roles) && raw.roles.length > 0) {
    const first = raw.roles[0] as Record<string, unknown>;
    const nombre = String(first.nombre ?? "").toLowerCase();
    if (nombre.includes("super")) return "superadmin";
    const id = first.id_rol ?? first.id;
    if (id === 1 || id === "1") return "superadmin";
  }

  return "admin";
}

function mapUser(raw: Record<string, unknown>): AdminUser {
  const id = String(raw.id_usuario ?? raw.id_perfil ?? raw.id ?? "");
  const nombre = String(raw.nombre ?? "");
  const apellido = String(raw.apellido ?? "");
  const correo = String(raw.correo ?? "");
  const role = mapRole(raw);
  const url_foto = normalizeUrl(raw.url_foto);

  const rawModulos = Array.isArray(raw.modulos)
    ? (raw.modulos as Record<string, unknown>[])
    : [];

  const modulo_ids = rawModulos
    .map((m) => Number(m.id_modulo ?? m.id))
    .filter((id) => !isNaN(id));

  const permissions = modulosToPermissions(rawModulos);

  return { id, nombre, apellido, correo, role, url_foto, permissions, modulo_ids };
}

function extractList(data: unknown): Record<string, unknown>[] {
  if (Array.isArray(data)) return data as Record<string, unknown>[];
  if (data && typeof data === "object") {
    const r = data as Record<string, unknown>;
    for (const key of ["data", "profiles", "perfiles", "users", "usuarios"]) {
      if (Array.isArray(r[key])) return r[key] as Record<string, unknown>[];
    }
  }
  return [];
}

export async function getAdminUsers(): Promise<AdminUser[]> {
  const response = await fetch(apiUrl("/profiles"), {
    headers: getAuthHeaders(),
  });
  const data = await readJson(response);

  if (!response.ok) {
    throw new Error(getMessage(data, "No se pudieron cargar los usuarios."));
  }

  const list = extractList(data);
  return list
    .map(mapUser)
    .filter((u) => u.role === "superadmin" || u.role === "admin");
}

/**
 * Obtiene TODOS los usuarios registrados (solo Super Administrador).
 * No filtra por rol: incluye visitantes, administradores y superadmins.
 */
export async function getRegisteredUsers(): Promise<RegisteredUser[]> {
  const response = await fetch(apiUrl("/profiles"), {
    headers: getAuthHeaders(),
  });
  const data = await readJson(response);

  if (!response.ok) {
    throw new Error(getMessage(data, "No se pudieron cargar los usuarios."));
  }

  const list = extractList(data);
  return list.map((raw) => {
    const rolObj = raw.rol as Record<string, unknown> | undefined;
    const nombreRol =
      rolObj && typeof rolObj === "object" && typeof rolObj.nombre === "string"
        ? String(rolObj.nombre)
        : "";
    const idRol =
      (rolObj && typeof rolObj === "object"
        ? (rolObj.id_rol ?? rolObj.id ?? raw.id_rol)
        : raw.id_rol) ?? null;

    const rawModulos = Array.isArray(raw.modulos)
      ? (raw.modulos as Record<string, unknown>[])
      : [];

    return {
      id: String(raw.id_usuario ?? raw.id ?? ""),
      nombre: String(raw.nombre ?? ""),
      apellido: String(raw.apellido ?? ""),
      correo: String(raw.correo ?? ""),
      rol: nombreRol || "Sin rol",
      id_rol: typeof idRol === "number" || typeof idRol === "string" ? idRol : null,
      url_foto: normalizeUrl(raw.url_foto),
      modulos: rawModulos.map((m) => ({
        id_modulo: Number(m.id_modulo ?? m.id),
        nombre: String(m.nombre ?? ""),
      })),
    };
  });
}

/**
 * Obtiene todos los módulos disponibles en el sistema.
 */
async function getAllModulos(): Promise<{ id_modulo: number; nombre: string }[]> {
  const response = await fetch(apiUrl("/modulos"), {
    headers: getAuthHeaders(),
  });
  const data = await readJson(response);
  if (!response.ok) {
    if (response.status === 401) throw new Error("Sesión expirada o sin permiso para leer módulos (401).");
    throw new Error(getMessage(data, "No se pudieron cargar los módulos."));
  }

  const rawList = Array.isArray((data as any)?.data)
    ? (data as any).data
    : Array.isArray((data as any)?.modulos)
      ? (data as any).modulos
      : Array.isArray(data)
        ? data
        : [];
  return (rawList as Record<string, unknown>[])
    .map((m) => ({
      id_modulo: Number(m.id_modulo ?? m.id),
      nombre: String(m.nombre ?? ""),
    }))
    .filter((m) => !isNaN(m.id_modulo) && m.nombre);
}

/**
 * Convierte la lista de módulos asignados a un usuario en el objeto
 * AdminPermissions (útil para precargar el editor de permisos).
 */
export function permissionsFromModulos(
  modulos: { id_modulo: number; nombre: string }[],
): AdminPermissions {
  return modulosToPermissions(
    modulos as unknown as Record<string, unknown>[],
  );
}

/**
 * Actualiza los módulos del usuario según los permisos seleccionados en el UI.
 * Estrategia:
 *  1. Obtiene todos los módulos disponibles.
 *  2. Calcula qué IDs deben quedar asignados.
 *  3. Asigna los que deben estar (POST /profiles/{id}/modulos con modulo_ids).
 *  4. Revoca los que no deben estar (DELETE /profiles/{id}/modulos/{id_modulo}).
 */
export async function updateUserPermissions(
  user: AdminUser,
  permissions: AdminPermissions,
): Promise<void> {
  const allModulos = await getAllModulos();
  // Seguridad: si no hay catálogo, no revocar nada (evita quitar todos por error de mapeo)
  if (allModulos.length === 0) {
    throw new Error("No se pudieron cargar los módulos del sistema.");
  }
  const targetIds = permissionsToModuloIds(permissions, allModulos);

  // Spec: POST /profiles/{id_usuario}/modulos con {modulo_ids:[...]} (solo superadmin, otorgante del token)
  if (targetIds.length > 0) {
    const response = await fetch(apiUrl(`/profiles/${encodeURIComponent(user.id)}/modulos`), {
      method: "POST",
      headers: { ...getAuthHeaders(), "Content-Type": "application/json" } as Record<string, string>,
      body: JSON.stringify({ modulo_ids: targetIds }),
    });
    const data = await readJson(response);

    if (!response.ok) {
      throw new Error(getMessage(data, "No se pudieron guardar los permisos."));
    }
  }

  // Revocar los módulos que no deben estar (los que tenía y ya no se seleccionaron)
  const toRevoke = user.modulo_ids.filter((id) => !targetIds.includes(id));
  for (const idModulo of toRevoke) {
    const delRes = await fetch(
      apiUrl(`/profiles/${encodeURIComponent(user.id)}/modulos/${idModulo}`),
      { method: "DELETE", headers: getAuthHeaders() },
    );
    // 404 = ya no estaba asignado, se ignora; otro error sí bloquea
    if (!delRes.ok && delRes.status !== 404) {
      const delData = await readJson(delRes);
      throw new Error(getMessage(delData, `No se pudo revocar el módulo ${idModulo}.`));
    }
  }
}

/**
 * Crea un nuevo administrador.
 * NOTA: El nuevo flujo NO envía contraseña — el usuario la define
 * desde el correo de activación que el back envía automáticamente.
 */
export async function createAdminUser(payload: CreateAdminPayload): Promise<void> {
  const body: Record<string, string> = {
    nombre: payload.nombre,
    apellido: payload.apellido,
    correo: payload.correo,
    fecha_nacimiento: payload.fecha_nacimiento,
    genero: payload.genero,
    telefono: payload.telefono,
    tipo_identificacion: payload.tipo_identificacion,
  };

  if (payload.id_perfil) {
    body["num_documento"] = payload.id_perfil;
  }

  const response = await fetch(apiUrl("/profiles/registro"), {
    method: "POST",
    headers: { ...getAuthHeaders(), "Content-Type": "application/json" } as Record<string, string>,
    body: JSON.stringify(body),
  });
  const data = await readJson(response);

  if (!response.ok) {
    const errors = data?.errors;
    if (errors && typeof errors === "object") {
      const firstError = Object.values(errors).flat()[0];
      if (typeof firstError === "string") throw new Error(firstError);
    }
    throw new Error(getMessage(data, "No se pudo crear el administrador."));
  }
}

/**
 * Solicita un correo de restablecimiento de contraseña para el usuario.
 * El back envía un enlace al correo del usuario para que él mismo defina
 * su nueva contraseña. No es posible cambiarla directamente desde el admin.
 */
export async function sendPasswordResetEmail(user: AdminUser): Promise<string> {
  const response = await fetch(apiUrl("/password/olvide"), {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ correo: user.correo }),
  });
  const data = await readJson(response);

  if (!response.ok) {
    throw new Error(getMessage(data, "No se pudo enviar el correo de recuperación."));
  }

  return (
    data?.message ??
    "Se envió el correo de restablecimiento de contraseña al usuario."
  );
}

export async function deleteAdminUser(id: string): Promise<void> {
  const response = await fetch(apiUrl(`/profiles/${encodeURIComponent(id)}`), {
    method: "DELETE",
    headers: getAuthHeaders(),
  });
  const data = await readJson(response);

  if (!response.ok) {
    throw new Error(getMessage(data, "No se pudo eliminar el usuario."));
  }
}
