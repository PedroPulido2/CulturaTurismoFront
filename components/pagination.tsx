"use client";

import { ChevronsLeft, ChevronLeft, ChevronRight, ChevronsRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  PER_PAGE_OPTIONS,
  pageRangeText,
  pageWindow,
  type PageMeta,
} from "@/lib/pagination";
import { cn } from "@/lib/utils";

export function PerPageSelector({
  value,
  onChange,
  disabled,
  compact = false,
}: {
  value: number;
  onChange: (perPage: number) => void;
  disabled?: boolean;
  compact?: boolean;
}) {
  return (
    <div className={cn("flex items-center gap-2 text-gray-600", compact ? "text-xs" : "text-sm")}>
      <span className="hidden sm:inline">Mostrar</span>
      <Select
        value={String(value)}
        onValueChange={(v) => onChange(Number(v))}
        disabled={disabled}
      >
        <SelectTrigger className={cn("bg-white", compact ? "h-8 w-[70px] text-xs" : "h-9 w-[90px]")} aria-label="Registros por página">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {PER_PAGE_OPTIONS.map((n) => (
            <SelectItem key={n} value={String(n)}>
              {n}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <span className="hidden sm:inline">por página</span>
    </div>
  );
}

export type VisibilityFilter = "all" | "visible" | "hidden";

export function VisibilityFilterSelect({
  value,
  onChange,
  disabled,
  compact = false,
}: {
  value: VisibilityFilter;
  onChange: (v: VisibilityFilter) => void;
  disabled?: boolean;
  compact?: boolean;
}) {
  return (
    <div className={cn("flex items-center gap-2 text-gray-600", compact ? "text-xs" : "text-sm")}>
      <span className="hidden sm:inline">Estado</span>
      <Select value={value} onValueChange={(v) => onChange(v as VisibilityFilter)} disabled={disabled}>
        <SelectTrigger className={cn("bg-white", compact ? "h-8 w-[120px] text-xs" : "h-9 w-[150px]")} aria-label="Filtrar por estado">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Todos</SelectItem>
          <SelectItem value="visible">Visibles</SelectItem>
          <SelectItem value="hidden">Ocultos</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}

export function Paginator({
  meta,
  onPage,
  disabled,
}: {
  meta: PageMeta;
  onPage: (page: number) => void;
  disabled?: boolean;
}) {
  const { current_page: page, last_page: last, total, per_page: perPage } = meta;
  const { from, to } = pageRangeText(meta);
  const nums = pageWindow(page, last, 5);
  const busy = disabled || total === 0;

  const btn = (label: string, target: number, isDisabled: boolean, icon?: React.ReactNode) => (
    <Button
      key={label}
      type="button"
      variant="outline"
      size="sm"
      disabled={isDisabled || busy}
      onClick={() => onPage(target)}
      aria-label={label}
      className="h-9 min-w-9 px-2"
    >
      {icon ?? target}
    </Button>
  );

  return (
    <div className="flex flex-col gap-3 border-t border-gray-200 bg-gray-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-gray-600">
        Mostrando <span className="font-medium">{from}-{to}</span> de{" "}
        <span className="font-medium">{total}</span>
      </p>
      <div className="flex flex-wrap items-center gap-1.5">
        {btn("Primera", 1, page <= 1, <ChevronsLeft className="h-4 w-4" />)}
        {btn("Anterior", page - 1, page <= 1, <ChevronLeft className="h-4 w-4" />)}
        {nums.map((n) => (
          <Button
            key={n}
            type="button"
            variant={n === page ? "default" : "outline"}
            size="sm"
            disabled={busy}
            onClick={() => onPage(n)}
            aria-current={n === page ? "page" : undefined}
            className={cn(
              "h-9 min-w-9 px-2",
              n === page && "bg-[#6b1d1d] hover:bg-[#551717] text-white border-[#6b1d1d]",
            )}
          >
            {n}
          </Button>
        ))}
        {btn("Siguiente", page + 1, page >= last, <ChevronRight className="h-4 w-4" />)}
        {btn("Última", last, page >= last, <ChevronsRight className="h-4 w-4" />)}
        <span className="ml-1 hidden text-xs text-gray-400 lg:inline">
          pág. {page}/{last} · {perPage}/pág.
        </span>
      </div>
    </div>
  );
}

export function TableToolbar({
  perPage,
  onPerPage,
  visibility,
  onVisibility,
  showVisibility,
  disabled,
  children,
  leading,
  compactSecondary = false,
}: {
  perPage: number;
  onPerPage: (n: number) => void;
  visibility?: VisibilityFilter;
  onVisibility?: (v: VisibilityFilter) => void;
  showVisibility?: boolean;
  disabled?: boolean;
  children?: React.ReactNode;
  /** Bloque principal a la izquierda (p. ej. filtro de categorías). */
  leading?: React.ReactNode;
  /** Achica los selectores secundarios (mostrar/estado). */
  compactSecondary?: boolean;
}) {
  return (
    <div className={cn(
      "flex flex-col gap-3 border-b border-gray-200 bg-gray-50 p-4 sm:flex-row sm:items-center",
      leading ? "sm:justify-between" : "sm:justify-end"
    )}>
      {leading && (
        <div className="min-w-0 flex-1">{leading}</div>
      )}
      <div className={cn("flex flex-wrap items-center gap-3", leading && "sm:justify-end")}>
        <PerPageSelector value={perPage} onChange={onPerPage} disabled={disabled} compact={compactSecondary} />
        {showVisibility && visibility !== undefined && onVisibility && (
          <VisibilityFilterSelect value={visibility} onChange={onVisibility} disabled={disabled} compact={compactSecondary} />
        )}
        {children}
      </div>
    </div>
  );
}
