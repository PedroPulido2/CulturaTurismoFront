export const ROUTES = {
  home:          "/",
  eventos:       "/eventos",
  prestadores:   "/prestadores_servicios",
  estadisticas:  "/estadisticas",
  admin:         "/vista_admin",
  autenticacion: "/autenticacion",
  recuperarContrasena: "/autenticacion/recuperar_contrasena",
  peticionCambioContrasena: "/autenticacion/peticion_cambio_contrasena",
  atractivos:      "/atractivos",
  serviciosCulturales: "/servicios_culturales",
  // Ruta de activación de cuenta nueva — debe coincidir con FRONTEND_ACTIVATION_PATH en el .env del backend
  activarCuenta: "/autenticacion/recuperar_contrasena",
} as const