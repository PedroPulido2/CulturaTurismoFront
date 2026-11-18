"use client"

import { useState, useEffect, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Loader2, Plus, Trash2 } from "lucide-react"
import { useAlert } from "@/components/global-alert"
import { useConfirmation } from "@/components/confirmacion-alert"
import {
    listarEspecialidadesPorAgencia,
    crearEspecialidadTuristica,
    eliminarEspecialidadTuristica,
    ESPECIALIDADES_TURISTICAS_OPCIONES,
    type EspecialidadTuristica,
} from "@/lib/especialidades-turistica"

interface EspecialidadesManagerProps {
    idAgencia: string | number
}

/**
 * Editor granular de especialidades turísticas de una agencia (modo edición):
 * lista (GET ?id_agencia=X), alta (POST /register), renombrado inline
 * (PUT /{id}) y borrado con confirmación (DELETE /{id}).
 */
export function EspecialidadesManager({ idAgencia }: EspecialidadesManagerProps) {
    const { showAlert } = useAlert()
    const { confirm } = useConfirmation()

    const [items, setItems] = useState<EspecialidadTuristica[]>([])
    const [cargando, setCargando] = useState(true)
    const [nuevo, setNuevo] = useState("")
    const [creando, setCreando] = useState(false)
    const [eliminandoId, setEliminandoId] = useState<string | number | null>(null)

    const cargar = useCallback(async () => {
        if (!idAgencia) return
        setCargando(true)
        try {
            const lista = await listarEspecialidadesPorAgencia(idAgencia)
            setItems(lista)
        } catch (err) {
            showAlert("error", "Error al cargar", (err as Error)?.message || "No se pudieron cargar las especialidades turísticas.")
        } finally {
            setCargando(false)
        }
    }, [idAgencia, showAlert])

    useEffect(() => {
        void cargar()
    }, [cargar])

    const handleCrear = async () => {
        const nombre = nuevo.trim()
        if (!nombre) return
        setCreando(true)
        try {
            const creada = await crearEspecialidadTuristica(idAgencia, nombre)
            setItems((prev) => [...prev, creada])
            setNuevo("")
            showAlert("success", "Especialidad creada", `Se agregó "${creada.nombre}".`)
        } catch (err) {
            if ((err as any)?.status === 404) {
                // La agencia pudo cambiar: se refresca la lista.
                await cargar()
            }
            showAlert("error", "No se pudo crear", (err as Error)?.message || "Ocurrió un error al crear la especialidad.")
        } finally {
            setCreando(false)
        }
    }

    const handleEliminar = async (item: EspecialidadTuristica) => {
        const ok = await confirm({
            title: "Eliminar especialidad",
            message: `¿Eliminar "${item.nombre}" de esta agencia? Esta acción no se puede deshacer.`,
            confirmText: "Eliminar",
            cancelText: "Cancelar",
            variant: "danger",
        })
        if (!ok) return
        setEliminandoId(item.id_especialidad_turistica)
        try {
            await eliminarEspecialidadTuristica(item.id_especialidad_turistica)
            setItems((prev) => prev.filter((it) => it.id_especialidad_turistica !== item.id_especialidad_turistica))
            showAlert("success", "Especialidad eliminada", `Se eliminó "${item.nombre}".`)
        } catch (err) {
            if ((err as any)?.status === 404) {
                await cargar()
            }
            showAlert("error", "No se pudo eliminar", (err as Error)?.message || "Ocurrió un error al eliminar la especialidad.")
        } finally {
            setEliminandoId(null)
        }
    }

    return (
        <div className="space-y-3">
            {cargando ? (
                <div className="flex items-center gap-2 text-sm text-gray-500">
                    <Loader2 className="h-4 w-4 animate-spin" /> Cargando especialidades...
                </div>
            ) : items.length === 0 ? (
                <p className="text-sm text-gray-400">Esta agencia aún no tiene especialidades turísticas registradas.</p>
            ) : (
                <ul className="space-y-2">
                    {items.map((item) => (
                        <li
                            key={String(item.id_especialidad_turistica)}
                            className="flex items-center gap-2 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2"
                        >
                            <span className="flex-1 text-sm font-medium text-gray-800">{item.nombre}</span>
                            <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => void handleEliminar(item)}
                                disabled={eliminandoId === item.id_especialidad_turistica}
                                className="rounded-lg px-2 text-gray-500 hover:text-red-600"
                            >
                                {eliminandoId === item.id_especialidad_turistica
                                    ? <Loader2 className="h-4 w-4 animate-spin" />
                                    : <Trash2 className="h-4 w-4" />}
                            </Button>
                        </li>
                    ))}
                </ul>
            )}

            <div className="flex gap-2">
                <Select value={nuevo || undefined} onValueChange={setNuevo}>
                    <SelectTrigger className="h-11 rounded-xl bg-white">
                        <SelectValue placeholder="Seleccione una especialidad" />
                    </SelectTrigger>
                    <SelectContent>
                        {ESPECIALIDADES_TURISTICAS_OPCIONES
                            .filter((op) => !items.some((it) => it.nombre?.toLowerCase() === op.toLowerCase()))
                            .map((op) => (
                                <SelectItem key={op} value={op}>{op}</SelectItem>
                            ))}
                    </SelectContent>
                </Select>
                <Button
                    type="button"
                    onClick={() => void handleCrear()}
                    disabled={creando || !nuevo.trim()}
                    className="bg-[#6b1d1d] hover:bg-[#8b2d2d] text-white rounded-xl px-4 shrink-0"
                >
                    {creando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4 mr-1" />}
                    Agregar
                </Button>
            </div>
        </div>
    )
}
