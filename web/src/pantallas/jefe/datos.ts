/** Define los datos que comparten las pantallas de Vinculación. */

import { useDatos, type Opcion, type TipoReporte } from '../gestion/comun'

export type Empresa = {
  id: string; name: string; sector: string | null; ciudad: string | null; status: 'Nueva' | 'Activa' | 'Por Vencer' | 'Inactiva'
  convenio: string | null; contactoNombre: string | null; contactoEmail: string | null; contactoTel: string | null; residentes: number
}
export type Proyecto = {
  id: string; title: string; description: string | null; company: string | null; phase: string; priority: 'Alta' | 'Media' | 'Baja'; tags: string | null
  periodo: string | null; asesor: string | null; asesorId: string | null; residente: string | null; residenteId: string | null; solicitud_avance: number
}
export type AsesorLibre = Opcion & { departamento: string | null; cupo: number; residentes: number }
export type Asignables = {
  proyectos: (Opcion & { empresa_nombre: string | null })[]
  asesores: AsesorLibre[]
  residentes: (Opcion & { matricula: string | null; carrera: string | null })[]
}
export type Expediente = Opcion & {
  empresa: string; proyecto: string; asesor: string
  reportes: { id: string; clave: TipoReporte; estadoGuardado: string; calificacion: number | null; fecha: string | null; fechaLimite: string | null }[]
}
export type Fuente = Opcion & {
  carrera: string | null; numControl: string | null; estado: 'Pendiente' | 'Validada' | 'Rechazada'; tipoFuente: 'propia' | 'banco' | 'empresa'
  fuenteDeclarada: string | null; motivoRechazo: string | null; fechaRevision: string | null; revisadoPor: string | null
}
export type Periodo = Opcion & {
  fecha_inicio: string; fecha_fin: string; descripcion: string | null; estado: 'planificado' | 'activo' | 'cerrado'; num_empresas: number
} & Partial<Record<`fecha_${TipoReporte}`, string | null>>

export const useEmpresas = () => useDatos<{ empresas: Empresa[] }>('/jefe/empresas')
export const useProyectos = () => useDatos<{ proyectos: Proyecto[] }>('/jefe/proyectos')
export const useAsignables = () => useDatos<Asignables>('/jefe/asignacion/datos')
export const useSeguimiento = () => useDatos<{ residentes: Expediente[] }>('/jefe/seguimiento')
export const useFuentes = () => useDatos<{ fuentes: Fuente[] }>('/jefe/fuentes')
export const usePeriodos = () => useDatos<{ periodos: Periodo[] }>('/jefe/periodos')

/** Los reportes del expediente con los nombres que usa la ruta de entregas. */
export const reportesDe = (e: Expediente) => e.reportes.map((r) => ({ ...r, tipo: r.clave, estado: r.estadoGuardado }))
