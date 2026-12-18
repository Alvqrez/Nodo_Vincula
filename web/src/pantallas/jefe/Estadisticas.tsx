/** Resume un período: participación y cumplimiento de entregas por empresa. */

import { useId, useState } from 'react'
import { ChartBarHorizontal } from '@phosphor-icons/react'
import { EmptyState, Field, PageHeader, Section, SelectInput, SkeletonRows } from '@/components/app'
import { Cargado, Cifras, Medidor, plural, useDatos, type Opcion } from '../gestion/comun'
import { usePeriodos } from './datos'

type Resumen = {
  periodos: { periodo: string }[]; periodoSeleccionado?: string
  estadisticas: { totalResidentes: number; totalEmpresas: number; proyectosActivos: number } | null
  empresasPeriodo: (Opcion & { residentes: number })[]
  alumnosPorProyecto: { id: string; titulo: string; alumnos: number }[]
}
type Cumplimiento = { cumplimiento: (Opcion & { total_reportes: number; reportes_entregados: string | number; porcentaje_cumplimiento: string | number | null })[] }

export default function Estadisticas() {
  const id = useId()
  const [elegido, setElegido] = useState('')
  const datos = useDatos<Resumen>(`/jefe/estadisticas-por-periodo${elegido ? `?periodo=${encodeURIComponent(elegido)}` : ''}`)
  const periodos = usePeriodos()
  // Los proyectos guardan el id del período; los antiguos guardan su nombre.
  const nombre = (p: string) => periodos.dato?.periodos.find((x) => x.id === p)?.nombre ?? p
  return (
    <div className="grid min-w-0 gap-8">
      <PageHeader title="Estadísticas" summary="Participación y entregas de cada período." />
      <Cargado de={datos} esqueleto={<SkeletonRows rows={6} />}>
        {(d) => !d.estadisticas || !d.periodoSeleccionado
          ? <EmptyState icon={ChartBarHorizontal} title="Aún no hay datos">Las estadísticas aparecen cuando un proyecto tiene período asignado.</EmptyState>
          : (
            <div className="grid min-w-0 gap-10">
              <div className="max-w-[320px]">
                <Field label="Período" htmlFor={id}>
                  <SelectInput id={id} value={d.periodoSeleccionado} onChange={(e) => setElegido(e.target.value)}>{d.periodos.map((p) => <option key={p.periodo} value={p.periodo}>{nombre(p.periodo)}</option>)}</SelectInput>
                </Field>
              </div>
              <div className="grid min-w-0 gap-12 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] xl:items-start">
                <Section title="Entregas por empresa"><PorEmpresa periodo={d.periodoSeleccionado} residentes={d.empresasPeriodo} /></Section>
                <div className="grid min-w-0 gap-12">
                  <Section title="Participación">
                    <Cifras valores={[{ label: 'Residentes', valor: d.estadisticas.totalResidentes }, { label: 'Empresas', valor: d.estadisticas.totalEmpresas }, { label: 'Proyectos en curso', valor: d.estadisticas.proyectosActivos }]} />
                  </Section>
                  <Section title="Proyectos del período">
                    <ul className="-my-3 divide-y divide-rule">
                      {d.alumnosPorProyecto.map((p) => (
                        <li key={p.id} className="flex items-baseline justify-between gap-4 py-3 text-[15.5px]">
                          <span className="min-w-0 break-words">{p.titulo}</span>
                          <span className="shrink-0 text-ink-2">{Number(p.alumnos) ? plural(Number(p.alumnos), 'residente', 'residentes') : 'Sin residente'}</span>
                        </li>
                      ))}
                    </ul>
                  </Section>
                </div>
              </div>
            </div>
          )}
      </Cargado>
    </div>
  )
}

function PorEmpresa({ periodo, residentes }: { periodo: string; residentes: Resumen['empresasPeriodo'] }) {
  const datos = useDatos<Cumplimiento>(`/jefe/porcentaje-cumplimiento?periodo=${encodeURIComponent(periodo)}`)
  return (
    <Cargado de={datos} esqueleto={<SkeletonRows rows={4} />}>
      {({ cumplimiento }) => (
        <div className="grid gap-6">
          <p className="text-[15px] text-ink-2">Reportes entregados, en revisión o aceptados, del total de cada empresa.</p>
          {cumplimiento.map((e) => {
            const n = Number(residentes.find((r) => r.id === e.id)?.residentes ?? 0)
            const total = Number(e.total_reportes), hechos = Number(e.reportes_entregados)
            return <Medidor key={e.id} label={e.nombre} valor={hechos} total={total} texto={total ? `${Math.round(Number(e.porcentaje_cumplimiento))}%` : 'Sin reportes'}
              nota={total ? `${hechos} de ${total} reportes, ${plural(n, 'residente', 'residentes')}` : plural(n, 'residente', 'residentes')} />
          })}
        </div>
      )}
    </Cargado>
  )
}
