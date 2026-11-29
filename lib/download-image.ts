"use client"

/**
 * Descarga una imagen ya guardada (Drive, backend Laravel, remota).
 * Usa el proxy same-origin /descargar-imagen para evitar el bloqueo por CORS:
 * el servidor trae la imagen y la reenvía como attachment, así el navegador
 * la descarga directo en vez de abrirla en otra pestaña.
 */
export function downloadSavedImage(url: string, filename = "imagen.jpg") {
  if (!url) return
  const proxy =
    `/descargar-imagen?url=${encodeURIComponent(url)}` +
    `&filename=${encodeURIComponent(filename)}`
  const a = document.createElement("a")
  a.href = proxy
  a.download = filename
  a.rel = "noopener"
  document.body.appendChild(a)
  a.click()
  a.remove()
}
