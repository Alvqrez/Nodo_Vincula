/** Define las entregas que ve el asesor y calcula su cola de revisión. */

import { useMemo } from 'react'
import type { EstadoReporte } from '@/components/app'
import { NOMBRE_REPORTE, rutaDe, TIPOS, useDatos, type TipoReporte } from '../gestion/comun'

export type ReporteApi = {
  id: string; tipo: TipoReporte; estado: string; calificacion: number | null; feedback: string | null
  archivo: string | null; nombreArchivo: string | null; fechaEntrega: string | null; fechaLimite: string | null
}
export type Residente = {
  id: string; usuarioId: string; numControl: string | null; carrera: string | null; nombre: string
  proyecto: string | null; empresa: string | null; reportes: ReporteApi[]
}
export type Entrega = ReporteApi & { residente: Residente; nombre: string; visible: EstadoReporte }

export type Proyecto = {
  id: string; title: string; description: string | null; phase: string; company: string | null; solicitudAvance: boolean
  habilidades: string[]; horasDocumentadas: number; horasTotales: number; residente_id: string | null
  residentes: { id: string; usuarioId: string; nombre: string; numControl: string | null; carrera: string | null }[]
}

export const useProyectos = () => useDatos<{ proyectos: Proyecto[] }>('/asesor/proyectos')

/** Entregas de todos sus residentes; las que esperan revisión van de la más antigua a la más reciente. */
export function useEntregas() {
  const consulta = useDatos<{ residentes: Residente[] }>('/asesor/entregas')
  const entregas = useMemo(() => (consulta.dato?.residentes ?? []).flatMap((residente) => {
    const ruta = rutaDe(residente.reportes)
    return residente.reportes.map((r): Entrega => ({ ...r, residente, nombre: NOMBRE_REPORTE[r.tipo], visible: ruta[TIPOS.indexOf(r.tipo)] }))
  }), [consulta.dato])
  const porRevisar = useMemo(() => entregas.filter((e) => e.visible === 'revision')
    .sort((a, b) => (a.fechaEntrega ?? '').localeCompare(b.fechaEntrega ?? '')), [entregas])
  return { consulta, residentes: consulta.dato?.residentes ?? [], entregas, porRevisar }
}

/** "hoy", "ayer", "hace 4 días" a partir de yyyy-mm-dd. */
export function hace(iso: string | null) {
  if (!iso) return 'sin fecha'
  const [y, m, d] = iso.split('-').map(Number)
  const hoy = new Date(); hoy.setHours(0, 0, 0, 0)
  const n = Math.round((hoy.getTime() - new Date(y, m - 1, d).getTime()) / 86_400_000)
  return n <= 0 ? 'hoy' : n === 1 ? 'ayer' : `hace ${n} días`
}
