export const ROUTES = {
  home:          "/",
  eventos:       "/eventos",
  prestadores:   "/prestadores_servicios",
  estadisticas:  "/estadisticas",
  admin:         "/vista_admin",
  autenticacion: "/autenticacion",
  recuperarContrasena: "/restablecer-password",
  peticionCambioContrasena: "/autenticacion/peticion_cambio_contrasena",
  reenviarActivacion: "/autenticacion/reenviar_activacion",
  atractivos:      "/atractivos",
  serviciosCulturales: "/servicios_culturales",
  documentos: "/documentos",
  // Rutas que genera el backend en los correos: {FRONTEND_URL}/activar-cuenta?token=
  // y /restablecer-password?token=. Deben existir tal cual en el front.
  activarCuenta: "/activar-cuenta",
  restablecerPassword: "/restablecer-password",
} as const