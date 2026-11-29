import { NextRequest } from "next/server"

/**
 * Proxy de descarga para imágenes ya guardadas (Drive, backend Laravel, etc.).
 * El navegador no puede hacer fetch directo por CORS a esos orígenes,
 * así que se descarga en el servidor (sin CORS) y se reenvía al cliente
 * como attachment desde el mismo origen.
 *
 * Uso: /descargar-imagen?url=<encodeURIComponent(url)>&filename=imagen.jpg
 */
export async function GET(req: NextRequest) {
  const rawUrl = req.nextUrl.searchParams.get("url") ?? ""
  const filename = req.nextUrl.searchParams.get("filename")?.trim() || "imagen.jpg"

  if (!rawUrl) {
    return Response.json({ message: "Falta el parámetro url." }, { status: 400 })
  }

  let target: URL
  try {
    target = new URL(rawUrl)
  } catch {
    return Response.json({ message: "URL no válida." }, { status: 400 })
  }

  if (target.protocol !== "http:" && target.protocol !== "https:") {
    return Response.json({ message: "Solo se permiten URLs http(s)." }, { status: 400 })
  }

  const safeFilename = filename.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 100) || "imagen.jpg"

  try {
    const upstream = await fetch(target.toString(), { redirect: "follow" })
    if (!upstream.ok) {
      return Response.json(
        { message: `No se pudo obtener la imagen (HTTP ${upstream.status}).` },
        { status: 502 }
      )
    }
    const contentType = upstream.headers.get("content-type") || "image/jpeg"
    const buffer = await upstream.arrayBuffer()
    return new Response(buffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `attachment; filename="${safeFilename}"`,
        "Cache-Control": "no-store",
      },
    })
  } catch {
    return Response.json({ message: "Error al descargar la imagen." }, { status: 502 })
  }
}
