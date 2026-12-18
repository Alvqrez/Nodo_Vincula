/** Compara las cinco entregas de cada residente y permite abrir su detalle. */

import { useState } from 'react'
import { Student } from '@phosphor-icons/react'
import { CELDA_REPORTE, EmptyState, ESTADO_REPORTE, fechaCorta, PageHeader, ReportSeal, Sheet, SkeletonRows, type EstadoReporte } from '@/components/app'
import { Datos } from '../compartidas/piezas'
import { Buscador, Cargado, coincide, FilaBoton, Filtros, NOMBRE_REPORTE, Persona, plural, rutaDe, SinResultados, TIPOS } from '../gestion/comun'
import { reportesDe, useSeguimiento, type Expediente } from './datos'

type Filtro = 'todos' | 'revision' | 'corregir' | 'sin' | 'fin'
const pasa = (f: Filtro, e: Expediente, ruta: EstadoReporte[]) =>
  f === 'todos' || (f === 'sin' ? !e.reportes.length : f === 'fin' ? ruta.every((x) => x === 'aceptado') : ruta.includes(f))

export default function Seguimiento() {
  const consulta = useSeguimiento()
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState<Filtro>('todos')
  const [id, setId] = useState<string | null>(null)
  const filas = (consulta.dato?.residentes ?? []).map((e) => ({ e, ruta: rutaDe(reportesDe(e)) }))
  const abierto = filas.find((f) => f.e.id === id)
  const enRevision = filas.filter((f) => f.ruta.includes('revision')).length
  const lista = filas.filter(({ e, ruta }) => pasa(filtro, e, ruta) && coincide(busca, e.nombre, e.empresa, e.proyecto, e.asesor))
  return (
    <div className="grid min-w-0 gap-8">
      <PageHeader title="Seguimiento" summary={consulta.dato ? `${plural(filas.length, 'residente activo', 'residentes activos')}${enRevision ? `, ${enRevision} con entregas en revisión` : ''}.` : undefined} />
      <Cargado de={consulta} esqueleto={<SkeletonRows rows={7} />}>
        {() => !filas.length ? <EmptyState icon={Student} title="Sin residentes activos">Regístralos en Administración para empezar.</EmptyState> : (
          <div className="grid min-w-0 gap-5">
            <div className="flex min-w-0 flex-col gap-4 xl:flex-row xl:items-center">
              <Buscador value={busca} onChange={setBusca} label="Buscar residente, proyecto o asesor" className="xl:w-[340px]" />
              <Filtros<Filtro> label="Filtrar residentes" value={filtro} onChange={setFiltro}
                options={[{ id: 'todos', label: 'Todos' }, { id: 'revision', label: 'En revisión' }, { id: 'corregir', label: 'Por corregir' }, { id: 'sin', label: 'Sin asignar' }, { id: 'fin', label: 'Completos' }]} />
            </div>
            <ul aria-label="Significado de los colores" className="flex flex-wrap gap-x-5 gap-y-2">
              {(Object.keys(ESTADO_REPORTE) as EstadoReporte[]).map((e) => <li key={e} className="flex items-center gap-2 text-[14px] text-ink-2"><span aria-hidden="true" className={`h-2 w-4 ${CELDA_REPORTE[e]}`} />{ESTADO_REPORTE[e].label}</li>)}
            </ul>
            {!lista.length ? <SinResultados busca={busca} onLimpiar={() => { setBusca(''); setFiltro('todos') }} /> : (
              <ul className="divide-y divide-rule border-y border-rule">
                {lista.map(({ e, ruta }) => (
                  <li key={e.id}>
                    <FilaBoton onClick={() => setId(e.id)}>
                      <span className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,460px)] lg:items-center">
                        <Persona nombre={e.nombre} detalle={e.reportes.length ? e.proyecto : undefined} />
                        {e.reportes.length ? (
                          <span className="grid grid-cols-5 gap-1.5">
                            {TIPOS.map((t, i) => (
                              <span key={t} className="grid content-start gap-1.5">
                                <span aria-hidden="true" className={`h-2 ${CELDA_REPORTE[ruta[i]]}`} />
                                <span className="text-[12.5px] leading-tight text-ink-2 sm:text-[13px]">{NOMBRE_REPORTE[t]}<span className="sr-only">: {ESTADO_REPORTE[ruta[i]].label}</span></span>
                              </span>
                            ))}
                          </span>
                        ) : <span className="pl-[52px] text-[15px] text-warn lg:pl-0">Falta asignarle asesor y proyecto</span>}
                      </span>
                    </FilaBoton>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </Cargado>
      <Sheet open={!!abierto} onClose={() => setId(null)} title={abierto?.e.nombre ?? ''} wide>
        {abierto && (
          <div className="grid gap-6">
            <Datos items={[{ k: 'Proyecto', v: abierto.e.proyecto }, { k: 'Empresa', v: abierto.e.empresa }, { k: 'Asesor', v: abierto.e.asesor }]} />
            {abierto.e.reportes.length > 0 && (
              <ol className="divide-y divide-rule">
                {TIPOS.map((t, i) => {
                  const r = abierto.e.reportes.find((x) => x.clave === t)
                  const entregado = r?.fecha && abierto.ruta[i] !== 'pendiente' && abierto.ruta[i] !== 'bloqueado'
                  return (
                    <li key={t} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 py-3">
                      <span>
                        <span className="block text-[16px] font-medium">{NOMBRE_REPORTE[t]}</span>
                        <span className="block text-[14.5px] text-ink-2">{entregado ? `Entregado el ${fechaCorta(r.fecha)}` : r?.fechaLimite ? `Límite: ${fechaCorta(r.fechaLimite)}` : 'Sin fecha límite'}{r?.calificacion != null && `. Calificación: ${r.calificacion}`}</span>
                      </span>
                      <ReportSeal estado={abierto.ruta[i]} />
                    </li>
                  )
                })}
              </ol>
            )}
          </div>
        )}
      </Sheet>
    </div>
  )
}
