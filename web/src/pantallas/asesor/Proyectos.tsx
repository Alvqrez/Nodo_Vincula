/** Presenta los proyectos del asesor: equipo, horas, entregas y solicitud de cambio de fase. */

import { useState } from 'react'
import { Link } from 'react-router'
import { ArrowRight, FolderSimpleDashed, HourglassMedium } from '@phosphor-icons/react'
import { EmptyState, MiniButton, MiniRoute, PageHeader, SkeletonRows } from '@/components/app'
import { Buscador, Cargado, coincide, faseDe, Medidor, Persona, plural, rutaDe, RutaFases, siguienteFase, SinResultados, useAccion } from '../gestion/comun'
import { useEntregas, useProyectos, type Proyecto } from './datos'

export default function Proyectos() {
  const proyectos = useProyectos()
  const { residentes } = useEntregas()
  const [busca, setBusca] = useState('')
  const { ejecutar, ocupado } = useAccion(proyectos.recargar)
  const total = proyectos.dato?.proyectos.length
  const solicitar = (p: Proyecto) => ejecutar({
    titulo: 'Solicitar cambio de fase', confirmar: 'Enviar solicitud', metodo: 'post', ruta: `/asesor/proyectos/${encodeURIComponent(p.id)}/solicitar-avance`,
    mensaje: <>“{p.title}” pasará de {faseDe(p.phase).label.toLowerCase()} a {siguienteFase(p.phase)?.label.toLowerCase()} cuando Vinculación lo apruebe.</>,
    exito: 'Solicitud enviada a Vinculación.',
  })
  return (
    <div className="grid min-w-0 gap-8">
      <PageHeader title="Proyectos" summary={total === undefined ? undefined : total ? `Acompañas ${plural(total, 'proyecto', 'proyectos')}.` : 'Aún no tienes proyectos asignados.'} />
      <Cargado de={proyectos} esqueleto={<SkeletonRows rows={6} />}>
        {({ proyectos: todos }) => {
          if (!todos.length) return <EmptyState icon={FolderSimpleDashed} title="Sin proyectos">Vinculación te avisará cuando te asigne uno.</EmptyState>
          const lista = todos.filter((p) => coincide(busca, p.title, p.company, ...p.residentes.map((r) => `${r.nombre} ${r.numControl}`)))
          return (
            <>
              {todos.length > 3 && <Buscador value={busca} onChange={setBusca} label="Buscar proyecto, empresa o residente" className="max-w-[480px]" />}
              {!lista.length && <SinResultados busca={busca} onLimpiar={() => setBusca('')} />}
              <ul className="grid min-w-0 gap-8 xl:grid-cols-2">
                {lista.map((p) => {
                  const entregas = residentes.find((r) => r.id === p.residente_id)
                  // Abre lo que falta revisar; si no hay nada, el último reporte que sí se entregó.
                  const destino = entregas?.reportes.find((r) => r.estado === 'En Revisión' || r.estado === 'Entregado') ?? entregas?.reportes.filter((r) => r.estado !== 'Pendiente').at(-1)
                  return (
                    <li key={p.id} className="sheet-bezel min-w-0">
                      <article className="sheet-core tick flex h-full flex-col gap-6 p-5 sm:p-7">
                        <div className="grid gap-1.5">
                          <h2 className="break-words font-display text-[24px] font-semibold leading-tight tracking-[-.025em]">{p.title}</h2>
                          <p className="text-[15.5px] text-ink-2">{p.company ?? 'Sin empresa registrada'}</p>
                          {p.description && <p className="mt-1 line-clamp-3 max-w-[60ch] text-[15.5px] leading-relaxed text-ink-2">{p.description}</p>}
                        </div>
                        <RutaFases fase={p.phase} />
                        {p.residentes.length ? p.residentes.map((r) => (
                          <div key={r.id} className="grid gap-3 border-t border-rule pt-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                            <Persona nombre={r.nombre} usuarioId={r.usuarioId} detalle={[r.numControl, r.carrera].filter(Boolean).join(' · ')} />
                            {entregas?.id === r.id && <MiniRoute ruta={rutaDe(entregas.reportes)} label={`Entregas de ${r.nombre}`} />}
                          </div>
                        )) : <p className="border-t border-rule pt-5 text-[15.5px] text-ink-2">Sin residente asignado.</p>}
                        {p.residente_id && <Medidor label="Horas documentadas" valor={p.horasDocumentadas} total={p.horasTotales} />}
                        <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
                          {destino && (
                            <Link to={`/app/revision?r=${encodeURIComponent(destino.id)}`} className="inline-flex min-h-11 items-center gap-2 bg-ink px-3.5 text-[15.5px] font-medium text-ground transition-[background-color,transform] hover:bg-ink/90 active:scale-[.98]">
                              Ver entregas<ArrowRight size={16} aria-hidden="true" />
                            </Link>
                          )}
                          {p.solicitudAvance
                            ? <p className="inline-flex min-h-11 items-center gap-2 px-1 text-[15px] text-warn"><HourglassMedium size={16} aria-hidden="true" />Vinculación está revisando el cambio de fase</p>
                            : p.phase !== 'concluido' && <MiniButton variant="ghost" disabled={ocupado} onClick={() => void solicitar(p)}>Solicitar cambio de fase</MiniButton>}
                        </div>
                      </article>
                    </li>
                  )
                })}
              </ul>
            </>
          )
        }}
      </Cargado>
    </div>
  )
}
