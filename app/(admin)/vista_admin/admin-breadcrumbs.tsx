"use client";

import { Fragment } from "react";
import { ChevronRight, House } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AdminCrumb } from "@/lib/admin-trail";

interface AdminBreadcrumbsProps {
  /** Volver al inicio (bienvenida). */
  onHome: () => void;
  /** ¿La vista actual es la bienvenida? (Inicio se muestra como tramo actual). */
  isHome: boolean;
  /** Tramos publicados por la sección activa (módulo + opcionales). */
  trail: AdminCrumb[];
}

/**
 * Barra fina de navegación del admin: Inicio > Módulo > Registro.
 * Solo los tramos con acción son clicables; el último es la página actual.
 */
export function AdminBreadcrumbs({ onHome, isHome, trail }: AdminBreadcrumbsProps) {
  return (
    <nav aria-label="Miga de pan" className="border-b border-gray-200/70 bg-slate-50/90 backdrop-blur">
      <ol className="mx-auto flex max-w-7xl items-center gap-1 overflow-x-auto whitespace-nowrap px-4 py-2.5 text-[13px] sm:px-6">
        <li className="flex shrink-0 items-center gap-1">
          {isHome ? (
            <span aria-current="page" className="inline-flex items-center gap-1.5 font-semibold text-gray-900">
              <House className="h-3.5 w-3.5 text-[#6b1d1d]" />
              Inicio
            </span>
          ) : (
            <button
              type="button"
              onClick={onHome}
              className="inline-flex items-center gap-1.5 rounded-lg px-1 py-0.5 font-medium text-gray-500 transition-colors hover:text-[#6b1d1d] focus-visible:outline-2 focus-visible:outline-[#6b1d1d]"
            >
              <House className="h-3.5 w-3.5" />
              Inicio
            </button>
          )}
        </li>
        {trail.map((item, i) => {
          const isLast = i === trail.length - 1;
          const clickable = !isLast && typeof item.onSelect === "function";
          return (
            <Fragment key={`${item.label}-${i}`}>
              <li aria-hidden="true" className="shrink-0 text-gray-300">
                <ChevronRight className="h-3.5 w-3.5" />
              </li>
              <li className="flex min-w-0 items-center">
                {clickable ? (
                  <button
                    type="button"
                    onClick={item.onSelect}
                    className={cn(
                      "max-w-[220px] truncate rounded-lg px-1 py-0.5 font-medium text-gray-500 transition-colors",
                      "hover:text-[#6b1d1d] focus-visible:outline-2 focus-visible:outline-[#6b1d1d]",
                    )}
                    title={item.label}
                  >
                    {item.label}
                  </button>
                ) : (
                  <span
                    aria-current={isLast ? "page" : undefined}
                    title={item.label}
                    className={cn(
                      "max-w-[220px] truncate px-1 py-0.5",
                      isLast ? "font-semibold text-gray-900" : "font-medium text-gray-500",
                    )}
                  >
                    {item.label}
                  </span>
                )}
              </li>
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}
