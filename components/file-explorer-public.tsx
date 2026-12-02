"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Paginator, PerPageSelector } from "@/components/pagination";
import { useAlert } from "@/components/global-alert";
import {
  downloadArchivo,
  extensionDe,
  formatBytes,
  formatModificado,
  listArchivos,
  listExplorador,
  rutaPadre,
  type ArchivoInfo,
  type CarpetaInfo,
} from "@/lib/archivos";
import { DEFAULT_PER_PAGE, EMPTY_META, clampPage, clampPerPage, type PageMeta } from "@/lib/pagination";
import { useDebouncedValue } from "@/lib/list-query";
import { cn } from "@/lib/utils";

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

export function FileExplorerPublic() {
  const { showAlert } = useAlert();

  const [carpetaActual, setCarpetaActual] = useState("");
  const [carpetas, setCarpetas] = useState<CarpetaInfo[]>([]);
  const [archivos, setArchivos] = useState<ArchivoInfo[]>([]);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 400);
  const enBusqueda = debouncedSearch.trim() !== "";
  const [resultados, setResultados] = useState<ArchivoInfo[]>([]);
  const [meta, setMeta] = useState<PageMeta>(EMPTY_META);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState<number>(DEFAULT_PER_PAGE);
  const [cargandoBusqueda, setCargandoBusqueda] = useState(false);

  const [descargando, setDescargando] = useState<string | null>(null);

  const requestId = useRef(0);

  const cargarExplorador = useCallback(
    async (carpeta: string, silencioso = false) => {
      const id = ++requestId.current;
      if (!silencioso) setCargando(true);
      else setRefrescando(true);
      setError("");
      try {
        const contenido = await listExplorador(carpeta);
        if (requestId.current !== id) return;
        setCarpetas(contenido.carpetas);
        setArchivos(contenido.archivos);
      } catch (err) {
        if (requestId.current !== id) return;
        setError(err instanceof Error ? err.message : "No se pudo cargar el contenido.");
      } finally {
        if (requestId.current === id) {
          setCargando(false);
          setRefrescando(false);
        }
      }
    },
    [],
  );

  useEffect(() => {
    void cargarExplorador(carpetaActual);
  }, [carpetaActual, cargarExplorador]);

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
        setResultados([]);
        showAlert("error", "No se pudo buscar", err instanceof Error ? err.message : "Error inesperado.");
      })
      .finally(() => {
        if (requestId.current === id) setCargandoBusqueda(false);
      });
  }, [enBusqueda, debouncedSearch, carpetaActual, page, perPage, showAlert]);

  const entrarCarpeta = (ruta: string) => {
    setSearch("");
    setPage(1);
    setCarpetaActual(ruta);
  };

  const subirNivel = () => {
    entrarCarpeta(rutaPadre(carpetaActual));
  };

  const segmentos = carpetaActual ? carpetaActual.split("/") : [];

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
      showAlert("error", "No se pudo descargar", err instanceof Error ? err.message : "Error inesperado.");
    } finally {
      setDescargando(null);
    }
  };

  const archivosVisibles = enBusqueda ? resultados : archivos;

  return (
    <div className="space-y-5">
      {/* Breadcrumb + actualizar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <nav aria-label="Ubicación actual" className="flex flex-wrap items-center gap-1 text-sm">
          {carpetaActual !== "" && (
            <Button type="button" variant="ghost" size="sm" onClick={subirNivel} className="mr-1">
              <ArrowLeft className="mr-1 size-4" />
              Atrás
            </Button>
          )}
          <button
            type="button"
            onClick={() => entrarCarpeta("")}
            className={cn(
              "flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-medium transition-colors",
              carpetaActual === "" ? "bg-[#6b1d1d]/10 text-[#6b1d1d]" : "text-gray-600 hover:bg-gray-100",
            )}
          >
            <Home className="size-4" />
            Inicio
          </button>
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
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void cargarExplorador(carpetaActual, true)}
          disabled={cargando || refrescando}
          className="self-start sm:self-auto"
        >
          <RefreshCw className={cn("mr-1.5 size-4", refrescando && "animate-spin")} />
          Actualizar
        </Button>
      </div>

      {/* Buscador */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
        <Input
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder={`Buscar en ${carpetaActual || "la raíz"}…`}
          className="bg-white pl-9"
          aria-label="Buscar documentos"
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

      {/* Contenido solo lectura */}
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
        ) : error && !enBusqueda ? (
          <div className="p-12 text-center">
            <p className="font-semibold text-gray-800">No se pudo cargar el contenido</p>
            <p className="mt-1 text-sm text-gray-500">{error}</p>
            <Button type="button" variant="outline" size="sm" className="mt-4" onClick={() => void cargarExplorador(carpetaActual)}>
              Reintentar
            </Button>
          </div>
        ) : !enBusqueda && carpetas.length === 0 && archivos.length === 0 ? (
          <div className="p-12 text-center">
            <FolderOpen className="mx-auto size-12 text-gray-300" />
            <p className="mt-3 font-semibold text-gray-800">Carpeta vacía</p>
            <p className="mt-1 text-sm text-gray-500">No hay documentos en {carpetaActual || "la raíz"}.</p>
          </div>
        ) : enBusqueda && resultados.length === 0 ? (
          <div className="p-12 text-center">
            <Search className="mx-auto size-12 text-gray-300" />
            <p className="mt-3 font-semibold text-gray-800">Sin resultados</p>
            <p className="mt-1 text-sm text-gray-500">Prueba con otro término de búsqueda.</p>
          </div>
        ) : (
          <ul className="divide-y divide-gray-100">
            {!enBusqueda &&
              carpetas.map((carpeta) => (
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
                    <ChevronRight className="ml-auto size-4 shrink-0 text-gray-300" />
                  </button>
                </li>
              ))}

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
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void descargar(archivo)}
                    disabled={estaDescargando}
                    title="Descargar"
                    aria-label={`Descargar ${archivo.nombre}`}
                  >
                    {estaDescargando ? <Loader2 className="mr-1.5 size-4 animate-spin" /> : <Download className="mr-1.5 size-4" />}
                    Descargar
                  </Button>
                </li>
              );
            })}
          </ul>
        )}

        {enBusqueda && meta.last_page > 1 && (
          <Paginator meta={meta} onPage={(p) => setPage(clampPage(p))} disabled={cargandoBusqueda} />
        )}
      </div>

      {!enBusqueda && !cargando && !error && (
        <p className="text-xs text-gray-500">
          {carpetas.length} carpeta(s) · {archivos.length} archivo(s) en {carpetaActual || "la raíz"}.
        </p>
      )}
    </div>
  );
}
