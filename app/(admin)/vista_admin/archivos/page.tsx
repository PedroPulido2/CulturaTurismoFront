"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ChevronRight,
  Download,
  File,
  FileImage,
  FileSpreadsheet,
  FileText,
  FileVideo,
  Folder,
  FolderOpen,
  Home,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Paginator, PerPageSelector } from "@/components/pagination";
import { useAlert } from "@/components/global-alert";
import { useConfirmation } from "@/components/confirmacion-alert";
import {
  ARCHIVO_EXT_PERMITIDAS,
  createCarpeta,
  deleteArchivo,
  deleteCarpeta,
  downloadArchivo,
  esNoAutorizado,
  extensionDe,
  formatBytes,
  formatModificado,
  listArchivos,
  listExplorador,
  renameCarpeta,
  rutaPadre,
  ultimoSegmento,
  uploadArchivoConProgreso,
  validarArchivoLocal,
  validarSegmento,
  type ArchivoInfo,
  type CarpetaInfo,
} from "@/lib/archivos";
import { DEFAULT_PER_PAGE, EMPTY_META, clampPage, clampPerPage, type PageMeta } from "@/lib/pagination";
import { useDebouncedValue } from "@/lib/list-query";
import { logout } from "@/lib/auth";
import { ROUTES } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { setAdminTrail } from "@/lib/admin-trail";

function iconoPorMime(mime: string, nombre: string) {
  const m = String(mime || "").toLowerCase();
  const ext = extensionDe(nombre);
  if (m.startsWith("image/") || ["jpg", "jpeg", "png", "webp"].includes(ext)) {
    return <FileImage className="size-8 text-emerald-600" />;
  }
  if (m.startsWith("video/") || ["mp4", "mov", "avi"].includes(ext)) {
    return <FileVideo className="size-8 text-violet-600" />;
  }
  if (m.includes("spreadsheet") || m.includes("excel") || ["xls", "xlsx"].includes(ext)) {
    return <FileSpreadsheet className="size-8 text-green-700" />;
  }
  if (m.includes("word") || ["doc", "docx"].includes(ext) || m === "application/pdf") {
    return <FileText className="size-8 text-red-600" />;
  }
  return <File className="size-8 text-slate-500" />;
}

export default function GestorArchivosPage() {
  const router = useRouter();
  const { showAlert } = useAlert();
  const { confirm } = useConfirmation();

  // carpetaActual es la fuente de verdad del explorador ("" = raíz).
  const [carpetaActual, setCarpetaActual] = useState("");
  const [carpetas, setCarpetas] = useState<CarpetaInfo[]>([]);
  const [archivos, setArchivos] = useState<ArchivoInfo[]>([]);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);

  // Búsqueda + paginación (GET /archivos?carpeta=&search=&page=&per_page=).
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 400);
  const enBusqueda = debouncedSearch.trim() !== "";
  const [resultados, setResultados] = useState<ArchivoInfo[]>([]);
  const [meta, setMeta] = useState<PageMeta>(EMPTY_META);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState<number>(DEFAULT_PER_PAGE);
  const [cargandoBusqueda, setCargandoBusqueda] = useState(false);

  // Modales y acciones.
  const [crearAbierto, setCrearAbierto] = useState(false);
  const [nuevoNombreCarpeta, setNuevoNombreCarpeta] = useState("");
  const [creando, setCreando] = useState(false);
  const [renombrarTarget, setRenombrarTarget] = useState<CarpetaInfo | null>(null);
  const [nuevoNombre, setNuevoNombre] = useState("");
  const [renombrando, setRenombrando] = useState(false);
  const [subiendo, setSubiendo] = useState(false);
  const [progresoSubida, setProgresoSubida] = useState(0);
  const [nombreSubiendo, setNombreSubiendo] = useState("");
  const [descargando, setDescargando] = useState<string | null>(null);
  const [accionCarpeta, setAccionCarpeta] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const requestId = useRef(0);

  const irLogin = useCallback(async () => {
    await logout();
    router.replace(ROUTES.autenticacion);
  }, [router]);

  const cargarExplorador = useCallback(
    async (carpeta: string, silencioso = false) => {
      const id = ++requestId.current;
      if (!silencioso) setCargando(true);
      else setRefrescando(true);
      try {
        const contenido = await listExplorador(carpeta);
        if (requestId.current !== id) return;
        setCarpetas(contenido.carpetas);
        setArchivos(contenido.archivos);
      } catch (err) {
        if (requestId.current !== id) return;
        if (esNoAutorizado(err)) {
          await irLogin();
          return;
        }
        showAlert("error", "No se pudo cargar", err instanceof Error ? err.message : "Error inesperado.");
      } finally {
        if (requestId.current === id) {
          setCargando(false);
          setRefrescando(false);
        }
      }
    },
    [irLogin, showAlert],
  );

  // Explorador de un nivel: se refresca al cambiar carpetaActual.
  useEffect(() => {
    void cargarExplorador(carpetaActual);
  }, [carpetaActual, cargarExplorador]);

  // Búsqueda dentro de la carpeta actual (con paginación del backend).
  useEffect(() => {
    if (!enBusqueda) {
      setResultados([]);
      setMeta(EMPTY_META);
      return;
    }
    const id = ++requestId.current;
    setCargandoBusqueda(true);
    listArchivos({ carpeta: carpetaActual, search: debouncedSearch, page, perPage })
      .then((res) => {
        if (requestId.current !== id) return;
        setResultados(res.data);
        setMeta(res.meta);
      })
      .catch((err: unknown) => {
        if (requestId.current !== id) return;
        if (esNoAutorizado(err)) {
          void irLogin();
          return;
        }
        showAlert("error", "No se pudo buscar", err instanceof Error ? err.message : "Error inesperado.");
      })
      .finally(() => {
        if (requestId.current === id) setCargandoBusqueda(false);
      });
  }, [enBusqueda, debouncedSearch, carpetaActual, page, perPage, irLogin, showAlert]);

  const entrarCarpeta = (ruta: string) => {
    setSearch("");
    setPage(1);
    setCarpetaActual(ruta);
  };

  const subirNivel = () => {
    entrarCarpeta(rutaPadre(carpetaActual));
  };
  // Migas de pan: Inicio > Gestor de Archivos (> subcarpeta actual).
  useEffect(() => {
    if (!carpetaActual) {
      setAdminTrail([{ label: "Gestor de Archivos" }]);
    } else {
      const segs = carpetaActual.split("/");
      setAdminTrail([
        { label: "Gestor de Archivos", onSelect: () => entrarCarpeta("") },
        ...segs.map((seg, i) =>
          i < segs.length - 1
            ? { label: seg, onSelect: () => entrarCarpeta(segs.slice(0, i + 1).join("/")) }
            : { label: seg },
        ),
      ]);
    }
    return () => { setAdminTrail([]); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [carpetaActual]);

  const segmentos = carpetaActual ? carpetaActual.split("/") : [];

  /* ------------------------------ Carpetas ------------------------------ */

  const abrirCrear = () => {
    setNuevoNombreCarpeta("");
    setCrearAbierto(true);
  };

  const guardarCarpeta = async () => {
    const err = validarSegmento(nuevoNombreCarpeta);
    if (err) {
      showAlert("error", "Nombre inválido", err);
      return;
    }
    setCreando(true);
    try {
      const creada = await createCarpeta(nuevoNombreCarpeta, carpetaActual);
      setCrearAbierto(false);
      showAlert("success", "Carpeta creada", `Se creó "${creada.ruta}".`);
      await cargarExplorador(carpetaActual, true);
    } catch (err) {
      if (esNoAutorizado(err)) {
        await irLogin();
        return;
      }
      showAlert("error", "No se pudo crear", err instanceof Error ? err.message : "Error inesperado.");
    } finally {
      setCreando(false);
    }
  };

  const abrirRenombrar = (carpeta: CarpetaInfo) => {
    setRenombrarTarget(carpeta);
    setNuevoNombre(ultimoSegmento(carpeta.ruta));
  };

  const guardarRenombre = async () => {
    if (!renombrarTarget) return;
    const err = validarSegmento(nuevoNombre);
    if (err) {
      showAlert("error", "Nombre inválido", err);
      return;
    }
    setRenombrando(true);
    try {
      const res = await renameCarpeta(renombrarTarget.ruta, nuevoNombre);
      setRenombrarTarget(null);
      showAlert("success", "Carpeta renombrada", `Ahora es "${res.ruta}".`);
      await cargarExplorador(carpetaActual, true);
    } catch (err) {
      if (esNoAutorizado(err)) {
        await irLogin();
        return;
      }
      showAlert("error", "No se pudo renombrar", err instanceof Error ? err.message : "Error inesperado.");
    } finally {
      setRenombrando(false);
    }
  };

  const eliminarCarpeta = async (carpeta: CarpetaInfo) => {
    const ok = await confirm({
      title: "¿Eliminar carpeta?",
      message: `Se eliminará "${carpeta.ruta}". Solo es posible si está vacía.`,
      confirmText: "Eliminar",
      cancelText: "Cancelar",
      variant: "danger",
    });
    if (!ok) return;
    setAccionCarpeta(carpeta.ruta);
    try {
      await deleteCarpeta(carpeta.ruta);
      showAlert("success", "Carpeta eliminada", `Se eliminó "${carpeta.ruta}".`);
      await cargarExplorador(carpetaActual, true);
    } catch (err) {
      if (esNoAutorizado(err)) {
        await irLogin();
        return;
      }
      showAlert("error", "No se pudo eliminar", err instanceof Error ? err.message : "Error inesperado.");
    } finally {
      setAccionCarpeta(null);
    }
  };

  /* ------------------------------ Archivos ------------------------------ */

  const dispararSubida = () => fileInputRef.current?.click();

  const onArchivoElegido = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const errLocal = validarArchivoLocal(file);
    if (errLocal) {
      showAlert("error", "Archivo no válido", errLocal);
      return;
    }

    setSubiendo(true);
    setProgresoSubida(0);
    setNombreSubiendo(file.name);
    try {
      const info = await uploadArchivoConProgreso(file, carpetaActual, setProgresoSubida);
      showAlert("success", "Archivo subido", `Se subió "${info.nombre}" a ${carpetaActual || "la raíz"}.`);
      if (enBusqueda) {
        const res = await listArchivos({ carpeta: carpetaActual, search: debouncedSearch, page, perPage });
        setResultados(res.data);
        setMeta(res.meta);
      }
      await cargarExplorador(carpetaActual, true);
    } catch (err) {
      if (esNoAutorizado(err)) {
        await irLogin();
        return;
      }
      showAlert("error", "No se pudo subir", err instanceof Error ? err.message : "Error inesperado.");
    } finally {
      setSubiendo(false);
      setProgresoSubida(0);
      setNombreSubiendo("");
    }
  };

  const descargar = async (archivo: ArchivoInfo) => {
    const key = archivo.ruta || archivo.nombre;
    setDescargando(key);
    try {
      const blob = await downloadArchivo(archivo.nombre, archivo.carpeta ?? carpetaActual);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = archivo.nombre;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (err) {
      if (esNoAutorizado(err)) {
        await irLogin();
        return;
      }
      showAlert("error", "No se pudo descargar", err instanceof Error ? err.message : "Error inesperado.");
    } finally {
      setDescargando(null);
    }
  };

  const eliminarArchivo = async (archivo: ArchivoInfo) => {
    const ok = await confirm({
      title: "¿Eliminar archivo?",
      message: `Se eliminará "${archivo.nombre}" de ${archivo.carpeta || "la raíz"}.`,
      confirmText: "Eliminar",
      cancelText: "Cancelar",
      variant: "danger",
    });
    if (!ok) return;
    try {
      await deleteArchivo(archivo.nombre, archivo.carpeta ?? carpetaActual);
      showAlert("success", "Archivo eliminado", `Se eliminó "${archivo.nombre}".`);
      if (enBusqueda) {
        const res = await listArchivos({ carpeta: carpetaActual, search: debouncedSearch, page, perPage });
        setResultados(res.data);
        setMeta(res.meta);
      }
      await cargarExplorador(carpetaActual, true);
    } catch (err) {
      if (esNoAutorizado(err)) {
        await irLogin();
        return;
      }
      showAlert("error", "No se pudo eliminar", err instanceof Error ? err.message : "Error inesperado.");
    }
  };

  const archivosVisibles = enBusqueda ? resultados : archivos;

  return (
    <div className="space-y-5 p-6">
      {/* Encabezado */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-gray-900">Gestor de Archivos</h2>
          <p className="text-sm text-gray-500">
            Carpetas y archivos privados del backend.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void cargarExplorador(carpetaActual, true)}
            disabled={cargando || refrescando}
          >
            <RefreshCw className={cn("mr-1.5 size-4", refrescando && "animate-spin")} />
            Actualizar
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={abrirCrear}>
            <Plus className="mr-1.5 size-4" />
            Nueva carpeta
          </Button>
          <Button type="button" size="sm" onClick={dispararSubida} disabled={subiendo}>
            {subiendo ? <Loader2 className="mr-1.5 size-4 animate-spin" /> : <Upload className="mr-1.5 size-4" />}
            Subir archivo
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            onChange={onArchivoElegido}
            accept={`.${(ARCHIVO_EXT_PERMITIDAS as readonly string[]).join(",.")}`}
          />
        </div>
      </div>

      {subiendo && (
        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-sm">
            <span className="truncate font-medium text-gray-800">Subiendo {nombreSubiendo}…</span>
            <span className="ml-3 shrink-0 font-semibold text-gray-600">{progresoSubida}%</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-gray-100">
            <div
              className="h-full rounded-full bg-[#6b1d1d] transition-all duration-200"
              style={{ width: `${progresoSubida}%` }}
            />
          </div>
        </div>
      )}

      {/* Breadcrumb */}
      <nav aria-label="Ubicación actual" className="flex flex-wrap items-center gap-1 text-sm">
        {carpetaActual !== "" && (
          <Button type="button" variant="ghost" size="sm" onClick={subirNivel} className="mr-1">
            <ArrowLeft className="mr-1 size-4" />
            Atrás
          </Button>
        )}
        {segmentos.map((seg, i) => {
          const ruta = segmentos.slice(0, i + 1).join("/");
          const esActual = i === segmentos.length - 1;
          return (
            <span key={ruta} className="flex items-center gap-1">
              <ChevronRight className="size-4 text-gray-300" />
              <button
                type="button"
                onClick={() => entrarCarpeta(ruta)}
                disabled={esActual}
                className={cn(
                  "rounded-lg px-2.5 py-1.5 font-medium transition-colors",
                  esActual ? "bg-[#6b1d1d]/10 text-[#6b1d1d]" : "text-gray-600 hover:bg-gray-100",
                )}
              >
                {seg}
              </button>
            </span>
          );
        })}
      </nav>

      {/* Buscador */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
        <Input
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder={`Buscar documentos del sector`}
          className="bg-white pl-9"
          aria-label="Buscar archivos"
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch("")}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-gray-400 hover:text-gray-600"
            aria-label="Limpiar búsqueda"
          >
            <X className="size-4" />
          </button>
        )}
      </div>

      {/* Contenido */}
      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        {enBusqueda && (
          <div className="flex flex-col gap-3 border-b border-gray-200 bg-gray-50 p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-gray-600">
              Resultados para <span className="font-semibold text-gray-900">“{debouncedSearch}”</span> en{" "}
              <span className="font-semibold text-gray-900">{carpetaActual || "la raíz"}</span>
            </p>
            <PerPageSelector
              value={perPage}
              onChange={(n) => {
                setPerPage(clampPerPage(n));
                setPage(1);
              }}
              disabled={cargandoBusqueda}
              compact
            />
          </div>
        )}

        {cargando || (enBusqueda && cargandoBusqueda && resultados.length === 0) ? (
          <div className="flex items-center justify-center gap-2 p-12 text-sm text-gray-500">
            <Loader2 className="size-5 animate-spin" />
            Cargando…
          </div>
        ) : !enBusqueda && carpetas.length === 0 && archivos.length === 0 ? (
          <div className="p-12 text-center">
            <FolderOpen className="mx-auto size-12 text-gray-300" />
            <p className="mt-3 font-semibold text-gray-800">Carpeta vacía</p>
            <p className="mt-1 text-sm text-gray-500">
              Crea una subcarpeta o sube el primer archivo a {carpetaActual || "la raíz"}.
            </p>
          </div>
        ) : enBusqueda && resultados.length === 0 ? (
          <div className="p-12 text-center">
            <Search className="mx-auto size-12 text-gray-300" />
            <p className="mt-3 font-semibold text-gray-800">Sin resultados</p>
            <p className="mt-1 text-sm text-gray-500">Prueba con otro término de búsqueda.</p>
          </div>
        ) : (
          <ul className="divide-y divide-gray-100">
            {/* Carpetas primero (solo fuera de búsqueda) */}
            {!enBusqueda &&
              carpetas.map((carpeta) => {
                const ocupada = accionCarpeta === carpeta.ruta;
                return (
                  <li key={carpeta.ruta} className="flex items-center gap-3 p-4 transition-colors hover:bg-gray-50">
                    <button
                      type="button"
                      onClick={() => entrarCarpeta(carpeta.ruta)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                      title={`Abrir ${carpeta.ruta}`}
                    >
                      <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-amber-50">
                        <Folder className="size-6 text-amber-500" />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate font-semibold text-gray-900">{carpeta.nombre}</span>
                        <span className="block truncate text-xs text-gray-500">{carpeta.ruta}</span>
                      </span>
                    </button>
                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => abrirRenombrar(carpeta)}
                        title="Renombrar carpeta"
                        aria-label={`Renombrar ${carpeta.nombre}`}
                      >
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => void eliminarCarpeta(carpeta)}
                        disabled={ocupada}
                        title="Eliminar carpeta (solo si está vacía)"
                        aria-label={`Eliminar ${carpeta.nombre}`}
                        className="text-red-600 hover:bg-red-50 hover:text-red-700"
                      >
                        {ocupada ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
                      </Button>
                    </div>
                  </li>
                );
              })}

            {/* Archivos */}
            {archivosVisibles.map((archivo) => {
              const key = archivo.ruta || `${archivo.carpeta ?? ""}/${archivo.nombre}`;
              const estaDescargando = descargando === key;
              return (
                <li key={key} className="flex items-center gap-3 p-4 transition-colors hover:bg-gray-50">
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-gray-50">
                    {iconoPorMime(archivo.mime, archivo.nombre)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-gray-900" title={archivo.nombre}>
                      {archivo.nombre}
                    </span>
                    <span className="block text-xs text-gray-500">
                      {formatBytes(archivo.size_bytes)} · {formatModificado(archivo.modificado)}
                      {archivo.carpeta ? ` · ${archivo.carpeta}` : ""}
                    </span>
                  </span>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => void descargar(archivo)}
                      disabled={estaDescargando}
                      title="Descargar"
                      aria-label={`Descargar ${archivo.nombre}`}
                    >
                      {estaDescargando ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => void eliminarArchivo(archivo)}
                      title="Eliminar archivo"
                      aria-label={`Eliminar ${archivo.nombre}`}
                      className="text-red-600 hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {enBusqueda && meta.last_page > 1 && (
          <Paginator meta={meta} onPage={(p) => setPage(clampPage(p))} disabled={cargandoBusqueda} />
        )}
      </div>

      {!enBusqueda && (
        <p className="text-xs text-gray-500">
          {carpetas.length} carpeta(s) · {archivos.length} archivo(s) en {carpetaActual || "la raíz"}.
        </p>
      )}

      {/* Modal: crear carpeta */}
      <Dialog open={crearAbierto} onOpenChange={setCrearAbierto}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Nueva carpeta</DialogTitle>
            <DialogDescription>
              Se creará dentro de {carpetaActual || "la raíz"}. Solo minúsculas, números, - y _.
            </DialogDescription>
          </DialogHeader>
          <Input
            value={nuevoNombreCarpeta}
            onChange={(e) => setNuevoNombreCarpeta(e.target.value)}
            placeholder="Ej. contratos"
            maxLength={60}
            autoFocus
            onKeyDown={(e) => {
              if (e.key === "Enter") void guardarCarpeta();
            }}
          />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setCrearAbierto(false)} disabled={creando}>
              Cancelar
            </Button>
            <Button type="button" onClick={() => void guardarCarpeta()} disabled={creando}>
              {creando && <Loader2 className="mr-1.5 size-4 animate-spin" />}
              Crear
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal: renombrar carpeta */}
      <Dialog open={renombrarTarget !== null} onOpenChange={(o) => !o && setRenombrarTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Renombrar carpeta</DialogTitle>
            <DialogDescription>
              Se renombra solo el último segmento de “{renombrarTarget?.ruta}”.
            </DialogDescription>
          </DialogHeader>
          <Input
            value={nuevoNombre}
            onChange={(e) => setNuevoNombre(e.target.value)}
            placeholder="Nuevo nombre"
            maxLength={60}
            autoFocus
            onKeyDown={(e) => {
              if (e.key === "Enter") void guardarRenombre();
            }}
          />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setRenombrarTarget(null)} disabled={renombrando}>
              Cancelar
            </Button>
            <Button type="button" onClick={() => void guardarRenombre()} disabled={renombrando}>
              {renombrando && <Loader2 className="mr-1.5 size-4 animate-spin" />}
              Guardar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
