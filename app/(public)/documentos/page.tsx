"use client";

import { FileText } from "lucide-react";
import { FileExplorerPublic } from "@/components/file-explorer-public";
import { MuiscaSunIcon } from "@/components/icon-sol";

export default function DocumentosPage() {
  return (
    <section
      className="relative min-h-screen overflow-x-clip bg-white py-28"
      aria-labelledby="documentos-title"
    >
      <div
        className="pointer-events-none absolute right-0 top-0 overflow-hidden opacity-[0.025]"
        aria-hidden="true"
      >
        <MuiscaSunIcon className="h-72 w-72 text-[#6b1d1d]" />
      </div>

      <div className="mx-auto max-w-[1650px] px-4 sm:px-6 lg:px-6">
        <section className="relative mb-7 overflow-hidden rounded-3xl bg-[#6b1d1d] px-5 py-7 text-white shadow-lg sm:px-10 sm:py-10">
          <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-white/5" />
          <div className="pointer-events-none absolute -bottom-24 -left-20 h-56 w-56 rounded-full bg-[#c9a227]/10" />
          <div className="relative z-10 max-w-4xl">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 backdrop-blur-sm">
              <MuiscaSunIcon className="h-4 w-4 text-[#e1bd45]" />
              <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-white/90 sm:text-xs sm:tracking-[0.18em]">
                Sogamoso · Ciudad del Sol
              </span>
            </div>

            <h1
              id="documentos-title"
              className="max-w-3xl break-words text-3xl font-bold leading-tight tracking-tight sm:text-4xl lg:text-5xl"
            >
              Documentos
              <span className="block text-[#e1bd45]">del sector</span>
            </h1>

            <p className="mt-4 max-w-4xl text-sm leading-relaxed text-white/80 sm:text-base">
              Consulta y descarga documentos de interés del sector, publicados para garantizar la transparencia, 
              facilitar el acceso a la información y permitir que cualquier ciudadano conozca y supervise la gestión del sector.
            </p>
          </div>
        </section>

        <div className="rounded-2xl border border-gray-200 bg-gray-50/60 p-4 shadow-sm sm:p-6">
          <div className="mb-4 flex items-center gap-2 text-sm text-gray-600">
            <FileText className="size-4 text-[#6b1d1d]" />
            <p>
              Navega por las carpetas para encontrar documentos, informes y archivos de interés.
            </p>
          </div>
          <FileExplorerPublic />
        </div>
      </div>
    </section>
  );
}
