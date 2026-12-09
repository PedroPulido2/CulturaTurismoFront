"use client";

import { apiUrl as _apiUrl } from "./api";

export const AUTH_TOKEN_KEY = "sogamoso_auth_token";
export const AUTH_USER_KEY = "sogamoso_auth_user";
export const AUTH_RESPONSE_KEY = "sogamoso_auth_response";

export type AuthModule = {
  id_modulo?: number | string;
  nombre?: string;
  pivot?: {
    usuario_id_usuario?: number | string;
    modulo_id_modulo?: number | string;
    asignado_por?: number | string;
    fecha_asignacion?: string;
  };
  [key: string]: unknown;
};

export type AuthRole = {
  id_rol?: number | string;
  nombre?: string;
  [key: string]: unknown;
};

export type AuthProfile = {
  id_usuario?: string | number;
  tipo_identificacion?: string;
  num_documento?: number | string;
  nombre?: string;
  apellido?: string;
  correo?: string;
  fecha_nacimiento?: string;
  genero?: string;
  telefono?: number | string;
  fecha_creacion?: string;
  url_foto?: string | null;
  id_rol?: number | string;
  rol?: AuthRole;
  roles?: AuthRole[];
  modulos?: AuthModule[];
  [key: string]: unknown;
};

export type LoginPayload = {
  correo: string;
  password: string;
};

export type RegisterPayload = {
  tipo_identificacion: string;
  num_documento: number | string;
  nombre: string;
  apellido: string;
  correo: string;
  fecha_nacimiento: string;
  genero: string;
  telefono: number | string;
  password: string;
  url_foto?: File | null;
};

function apiUrl(path: string) {
  return _apiUrl(path);
}

async function readJsonResponse(response: Response) {
  const contentType = response.headers.get("content-type") || "";

  if (!contentType.includes("application/json")) {
    return null;
  }

  return response.json();
}

function getResponseMessage(data: unknown, fallback: string) {
  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;
    const message = record.message || record.error || record.mensaje;

    if (typeof message === "string") {
      return message;
    }
  }

  return fallback;
}

function extractToken(data: unknown) {
  if (!data || typeof data !== "object") {
    return null;
  }

  const record = data as Record<string, unknown>;
  const candidates = [
    record.token,
    record.access_token,
    record.accessToken,
    (record.authorization as Record<string, unknown> | undefined)?.token,
    (record.data as Record<string, unknown> | undefined)?.token,
    (record.data as Record<string, unknown> | undefined)?.access_token,
  ];

  const token = candidates.find((value) => typeof value === "string");
  return typeof token === "string" ? token : null;
}

// Extractor adaptado a la estructura de Usuario con roles y modulos en arreglo
function extractProfile(data: unknown): AuthProfile | null {
  if (!data || typeof data !== "object") {
    return null;
  }

  const record = data as Record<string, unknown>;
  const dataRecord =
    record.data && typeof record.data === "object"
      ? (record.data as Record<string, unknown>)
      : null;

  const candidates = [
    record.user,
    record.usuario,
    record.profile,
    dataRecord?.user,
    dataRecord?.usuario,
    dataRecord?.profile,
    dataRecord,
    record,
  ];

  for (const candidate of candidates) {
    if (candidate && typeof candidate === "object" && !Array.isArray(candidate)) {
      const rec = candidate as Record<string, unknown>;
      
      const hasUserFields =
        rec.correo ||
        rec.email ||
        rec.id_usuario ||
        rec.num_documento ||
        rec.nombre ||
        rec.roles;

      const isGenericWrapper =
        rec.success !== undefined &&
        rec.token !== undefined &&
        !rec.correo &&
        !rec.email &&
        !rec.id_usuario &&
        !rec.nombre &&
        !rec.roles;

      if (hasUserFields && !isGenericWrapper) {
        return rec as AuthProfile;
      }
    }
  }

  return null;
}

export async function login(payload: LoginPayload) {
  const response = await fetch(apiUrl("/login"), {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const data = await readJsonResponse(response);

  if (!response.ok) {
    throw new Error(getResponseMessage(data, "No se pudo iniciar sesión."));
  }

  const token = extractToken(data);
  let profile = extractProfile(data);

  // Si el login no trajo el perfil completo, lo buscamos mediante la ruta del back /profiles/e/{email}
  if (token && (!profile || !profile.roles)) {
    try {
      const fullProfile = await getProfileByEmail(payload.correo, token);
      if (fullProfile) {
        profile = { ...profile, ...fullProfile };
      }
    } catch {
      // Si falla la búsqueda adicional, mantenemos lo extraído previamente
    }
  }

  if (!profile) {
    profile = { correo: payload.correo };
  }

  saveSession(token, profile, data);

  return { token, profile, data };
}

export async function registerUsuario(payload: RegisterPayload) {
  // Soporta envío con FormData en caso de que incluya imagen (url_foto) o JSON plano
  let fetchBody: BodyInit;
  let headers: Record<string, string> = {
    Accept: "application/json",
  };

  if (payload.url_foto instanceof File) {
    const formData = new FormData();
    Object.entries(payload).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        formData.append(key, value as any);
      }
    });
    fetchBody = formData;
  } else {
    headers["Content-Type"] = "application/json";
    fetchBody = JSON.stringify(payload);
  }

  const response = await fetch(apiUrl("/profiles/registro"), {
    method: "POST",
    headers,
    body: fetchBody,
  });

  const data = await readJsonResponse(response);

  if (!response.ok) {
    throw new Error(getResponseMessage(data, "No se pudo registrar el usuario."));
  }

  return data;
}

export async function getProfileByEmail(correo: string, token?: string | null) {
  const authToken = token || getStoredToken();
  const headers: Record<string, string> = {
    Accept: "application/json",
  };

  if (authToken) {
    headers["Authorization"] = `Bearer ${authToken}`;
  }

  const response = await fetch(apiUrl(`/profiles/e/${encodeURIComponent(correo)}`), { headers });
  const data = await readJsonResponse(response);

  if (!response.ok) {
    throw new Error(getResponseMessage(data, "No se pudo cargar el perfil del usuario."));
  }

  return extractProfile(data) || (data as AuthProfile);
}

export async function getProfileDetail(idUsuario: string | number) {
  const authToken = getStoredToken();
  const headers: Record<string, string> = { Accept: "application/json" };
  if (authToken) headers["Authorization"] = `Bearer ${authToken}`;

  const response = await fetch(apiUrl(`/profiles/${encodeURIComponent(String(idUsuario))}`), { headers });
  const data = await readJsonResponse(response);

  if (!response.ok) {
    throw new Error(getResponseMessage(data, "No se pudo cargar el perfil."));
  }

  return extractProfile(data) || (data as AuthProfile);
}

export async function updateProfilePhoto(idUsuario: string | number, file: File) {
  const authToken = getStoredToken();
  const headers: Record<string, string> = { Accept: "application/json" };
  if (authToken) headers["Authorization"] = `Bearer ${authToken}`;

  // Spec: POST /profiles/{id} con foto (multipart, Laravel: _method=PUT)
  const formData = new FormData();
  formData.append("_method", "PUT");
  formData.append("url_foto", file, file.name);

  const response = await fetch(apiUrl(`/profiles/${encodeURIComponent(String(idUsuario))}`), {
    method: "POST",
    headers,
    body: formData,
  });
  const data = await readJsonResponse(response);

  if (!response.ok) {
    throw new Error(getResponseMessage(data, "No se pudo actualizar la foto."));
  }

  const profile = extractProfile(data);
  const newFotoUrl: string =
    (data as any)?.data?.url_foto ?? (data as any)?.url_foto ?? profile?.url_foto ?? "";
  return { data, profile, url_foto: String(newFotoUrl || "") };
}

export type ChangePasswordPayload = {
  current_password: string;
  password: string;
  password_confirmation: string;
};

export async function changePassword(payload: ChangePasswordPayload) {
  const authToken = getStoredToken();
  const headers: Record<string, string> = {
    Accept: "application/json",
    "Content-Type": "application/json",
  };
  if (authToken) headers["Authorization"] = `Bearer ${authToken}`;

  // Spec: PUT /api/password/cambiar con auth.jwt (cuenta ACTIVO)
  const response = await fetch(apiUrl("/password/cambiar"), {
    method: "PUT",
    headers,
    body: JSON.stringify(payload),
  });
  const data = await readJsonResponse(response);

  if (!response.ok) {
    // Propaga mensaje backend (mín 8, diferente a actual, confirmación, BLOQUEADO, token)
    if (data && typeof data === "object" && (data as any).errors && typeof (data as any).errors === "object") {
      const first = Object.values((data as any).errors as Record<string, unknown>)[0];
      const detail = Array.isArray(first) ? first[0] : first;
      if (typeof detail === "string") throw new Error(detail);
    }
    throw new Error(getResponseMessage(data, "No se pudo cambiar la contraseña."));
  }

  return data;
}

export type TokenPasswordPayload = {
  token: string;
  password: string;
  password_confirmation: string;
};

/** POST /password/activar (público): activa la cuenta con el token del correo (un solo uso, 24 h). */
export async function activarCuenta(payload: TokenPasswordPayload) {
  const response = await fetch(apiUrl("/password/activar"), {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await readJsonResponse(response);

  if (!response.ok) {
    throw new Error(getResponseMessage(data, "El enlace es inválido o expiró. Solicita un nuevo correo de activación."));
  }

  return data;
}

/** POST /password/restablecer (público): restablece la contraseña y desbloquea cuentas bloqueadas. */
export async function restablecerPassword(payload: TokenPasswordPayload) {
  const response = await fetch(apiUrl("/password/restablecer"), {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await readJsonResponse(response);

  if (!response.ok) {
    throw new Error(getResponseMessage(data, "El enlace es inválido o expiró. Solicita una nueva recuperación."));
  }

  return data;
}

/** POST /password/olvide (público): siempre responde genérico, no revela si el correo existe. */
export async function solicitarRecuperacion(correo: string) {
  const response = await fetch(apiUrl("/password/olvide"), {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({ correo }),
  });
  const data = await readJsonResponse(response);

  if (!response.ok) {
    throw new Error(getResponseMessage(data, "Ocurrió un error al procesar la solicitud. Inténtalo nuevamente."));
  }

  return data;
}

/** POST /password/reenviar-activacion (público): reenvía el correo de activación. */
export async function reenviarActivacion(correo: string) {
  const response = await fetch(apiUrl("/password/reenviar-activacion"), {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({ correo }),
  });
  const data = await readJsonResponse(response);

  if (!response.ok) {
    throw new Error(getResponseMessage(data, "Ocurrió un error al procesar la solicitud. Inténtalo nuevamente."));
  }

  return data;
}

export function saveSession(
  token: string | null,
  profile: AuthProfile | null,
  responseData: unknown,
) {
  if (token) {
    localStorage.setItem(AUTH_TOKEN_KEY, token);
    localStorage.setItem("token", token);
  }

  if (profile) {
    localStorage.setItem(AUTH_USER_KEY, JSON.stringify(profile));
  }

  localStorage.setItem(AUTH_RESPONSE_KEY, JSON.stringify(responseData));
}

export function getStoredToken() {
  return localStorage.getItem(AUTH_TOKEN_KEY) || localStorage.getItem("token");
}

export function getStoredProfile(): AuthProfile | null {
  const raw = localStorage.getItem(AUTH_USER_KEY);

  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw) as AuthProfile;
  } catch {
    return null;
  }
}

export function clearSession() {
  localStorage.removeItem(AUTH_TOKEN_KEY);
  localStorage.removeItem(AUTH_USER_KEY);
  localStorage.removeItem(AUTH_RESPONSE_KEY);
  localStorage.removeItem("token");
}

/**
 * Cierre de sesión con rastro en auditoría: llama POST /logout con el Bearer
 * ANTES de borrar el token local. El 200 confirma LOGOUT_EXITOSO en GET /logs
 * (módulo Auth). Sin token el back responde 401; con token expirado el middleware
 * responde 401 sin auditar. Como el JWT es stateless con TTL de 12h, el borrado
 * del token en cliente es lo que efectivamente cierra la sesión; el endpoint
 * aporta el rastro. Nunca lanza: siempre limpia la sesión local.
 */
export async function logout(): Promise<{ audited: boolean }> {
  let token: string | null = null;
  try {
    token = getStoredToken();
  } catch {
    token = null;
  }

  if (token) {
    try {
      const response = await fetch(apiUrl("/logout"), {
        method: "POST",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
      });
      clearSession();
      return { audited: response.ok };
    } catch {
      // Sin red u otro fallo: igual se cierra la sesión local.
    }
  }

  clearSession();
  return { audited: false };
}

export function getProfileName(profile: AuthProfile | null) {
  if (!profile) {
    return "Administrador";
  }

  const fullName = [profile.nombre, profile.apellido]
    .filter((value) => typeof value === "string" && value.trim())
    .join(" ");

  return fullName || String(profile.correo || "Administrador");
}

// Extracción de rol desde el nuevo esquema: id_rol directo en usuario o objeto 'rol' eager-loaded.
// Se mantiene compatibilidad con el array 'roles' del esquema anterior.
function getPrimaryRoleId(profile: AuthProfile | null): number | string | undefined {
  if (!profile) return undefined;

  // Nuevo esquema: id_rol directo en el modelo Usuario
  if (profile.id_rol !== undefined && profile.id_rol !== null) {
    return profile.id_rol;
  }

  // Nuevo esquema: objeto 'rol' eager-loaded (Usuario::with(['rol']))
  if (profile.rol && typeof profile.rol === "object") {
    return profile.rol.id_rol ?? (profile.rol as any).id;
  }

  // Compatibilidad con esquema anterior (array 'roles')
  if (Array.isArray(profile.roles) && profile.roles.length > 0) {
    const firstRole = profile.roles[0];
    if (typeof firstRole === "object" && firstRole !== null) {
      return firstRole.id_rol ?? (firstRole as any).id;
    }
    return firstRole as any;
  }

  return (profile as any).role ?? (profile as any).rol ?? undefined;
}

export function getProfileRole(profile: AuthProfile | null) {
  if (!profile) return "Visitante";

  // Nuevo esquema: objeto 'rol' con nombre
  if (profile.rol && typeof profile.rol === "object" && typeof profile.rol.nombre === "string") {
    const nameLower = profile.rol.nombre.toLowerCase();
    if (nameLower.includes("super")) return "Superadministrador";
    if (nameLower.includes("admin")) return "Administrador";
  }

  // Compatibilidad: array 'roles'
  if (Array.isArray(profile.roles)) {
    for (const r of profile.roles) {
      if (typeof r === "object" && r !== null && typeof r.nombre === "string") {
        const nameLower = r.nombre.toLowerCase();
        if (nameLower.includes("super")) return "Superadministrador";
        if (nameLower.includes("admin")) return "Administrador";
      }
    }
  }

  const roleId = getPrimaryRoleId(profile);

  if (roleId === 1 || roleId === "1" || String(roleId).toLowerCase().includes("super")) {
    return "Superadministrador";
  }

  if (roleId === 2 || roleId === "2" || String(roleId).toLowerCase().includes("admin")) {
    return "Administrador";
  }

  return "Visitante";
}

export function isSuperAdmin(profile: AuthProfile | null) {
  if (!profile) return false;

  // Nuevo esquema: objeto 'rol'
  if (profile.rol && typeof profile.rol === "object" && typeof profile.rol.nombre === "string") {
    if (profile.rol.nombre.toLowerCase().includes("super")) return true;
  }

  // Compatibilidad: array 'roles'
  if (Array.isArray(profile.roles)) {
    for (const r of profile.roles) {
      if (typeof r === "object" && r !== null && typeof r.nombre === "string") {
        if (r.nombre.toLowerCase().includes("super")) return true;
      }
    }
  }

  const roleId = getPrimaryRoleId(profile);
  return roleId === 1 || roleId === "1" || String(roleId).toLowerCase().includes("super");
}

export function isAdmin(profile: AuthProfile | null) {
  if (!profile) return false;

  if (isSuperAdmin(profile)) return true;

  // Nuevo esquema: objeto 'rol'
  if (profile.rol && typeof profile.rol === "object" && typeof profile.rol.nombre === "string") {
    const nameLower = profile.rol.nombre.toLowerCase();
    if (nameLower.includes("administrador") || nameLower.includes("admin")) return true;
  }

  // Compatibilidad: array 'roles'
  if (Array.isArray(profile.roles)) {
    for (const r of profile.roles) {
      if (typeof r === "object" && r !== null && typeof r.nombre === "string") {
        const nameLower = r.nombre.toLowerCase();
        if (nameLower.includes("administrador") || nameLower.includes("admin")) return true;
      }
    }
  }

  const roleId = getPrimaryRoleId(profile);
  return roleId === 2 || roleId === "2" || String(roleId).toLowerCase().includes("admin");
}

// Verificación de módulos asignados mediante la tabla pivote Usuario_Modulo
export function hasModulePermission(profile: AuthProfile | null, moduleName: string) {
  if (!profile) return false;
  if (isSuperAdmin(profile) || isAdmin(profile)) return true;

  if (!Array.isArray(profile.modulos)) return false;

  const target = moduleName.toLowerCase();
  return profile.modulos.some((mod) => {
    if (!mod || typeof mod !== "object") return false;
    const name = String(mod.nombre || "").toLowerCase();
    return name.includes(target);
  });
}

export function canManageUsers(profile: AuthProfile | null) {
  return isSuperAdmin(profile) || isAdmin(profile);
}

export function canAccessAdmin(profile: AuthProfile | null) {
  if (isSuperAdmin(profile) || isAdmin(profile)) {
    return true;
  }

  return Array.isArray(profile?.modulos) && profile.modulos.length > 0;
}

function sectionsFromModulos(modulos: AuthModule[] | undefined | null): string[] {
  const sections: string[] = [];

  if (!Array.isArray(modulos)) return sections;

  modulos.forEach((mod) => {
    const nombreMod = String(mod.nombre || "").toLowerCase();
    if (nombreMod.includes("atractivo") && !sections.includes("attractions")) sections.push("attractions");
    if ((nombreMod.includes("hotel") || nombreMod.includes("restaurante") || nombreMod.includes("agencia") || nombreMod.includes("guia") || nombreMod.includes("prestador")) && !sections.includes("providers")) sections.push("providers");
    if (nombreMod.includes("cultural") && !sections.includes("cultural-services")) sections.push("cultural-services");
    if (nombreMod.includes("evento") && !sections.includes("events")) sections.push("events");
  });

  return sections;
}

export function getAllowedAdminSections(profile: AuthProfile | null) {
  if (!profile) {
    return [];
  }

  // Super Administrador: acceso total + gestión de usuarios + auditoría.
  if (isSuperAdmin(profile)) {
    return ["usuarios", "attractions", "providers", "cultural-services", "events", "logs"];
  }

  // Administrador (no super) con módulos asignados: solo lo permitido.
  // Compatibilidad: sesión vieja sin campo `modulos` -> los 4 fijos para no bloquear.
  // Con `modulos: []` -> sin secciones (aviso "sin permisos").
  if (isAdmin(profile)) {
    if (!Array.isArray(profile.modulos)) {
      return ["attractions", "providers", "cultural-services", "events"];
    }
    return sectionsFromModulos(profile.modulos);
  }

  return sectionsFromModulos(profile.modulos);
}

export async function getProfileModulos(idUsuario: string | number): Promise<AuthModule[]> {
  const authToken = getStoredToken();
  const headers: Record<string, string> = { Accept: "application/json" };
  if (authToken) headers["Authorization"] = `Bearer ${authToken}`;

  // Spec: GET /profiles/{id}/modulos (dueño o superadmin)
  const response = await fetch(apiUrl(`/profiles/${encodeURIComponent(String(idUsuario))}/modulos`), { headers });
  const data = await readJsonResponse(response);

  if (!response.ok) {
    throw new Error(getResponseMessage(data, "No se pudieron cargar los módulos del usuario."));
  }

  const raw = (data as any)?.data ?? (data as any)?.modulos ?? data;
  return Array.isArray(raw) ? (raw as AuthModule[]) : [];
}

export function getInitialAdminSection(profile: AuthProfile | null) {
  if (canManageUsers(profile)) {
    return "roles";
  }

  const allowed = getAllowedAdminSections(profile);
  // Sin módulos: al inicio (aviso + gestor de archivos), nunca a un callejón sin salida.
  return allowed[0] || "bienvenida";
}