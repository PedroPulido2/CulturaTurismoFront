import { redirect } from "next/navigation";
import { ROUTES } from "@/lib/routes";

// Ruta legacy: el backend genera /restablecer-password?token=. Se conserva
// para no romper enlaces viejos y redirige preservando el token.
export default async function RecuperarContrasenaLegacy({
  searchParams,
}: {
  searchParams?: Promise<{ token?: string | string[] }>;
}) {
  const params = (await searchParams) ?? {};
  const raw = params.token;
  const token = Array.isArray(raw) ? raw[0] : raw;
  redirect(token ? `${ROUTES.restablecerPassword}?token=${encodeURIComponent(token)}` : ROUTES.restablecerPassword);
}
