/** Muestra primero las entregas que esperan al asesor y después el avance de sus residentes. */

import { useNavigate } from 'react-router'
import { CheckCircle, Student } from '@phosphor-icons/react'
import { Button } from '@/components/ui'
import { EmptyState, MiniRoute, PageHeader, Section, Skeleton, SkeletonRows } from '@/components/app'
import { Cargado, FilaBoton, Persona, plural, rutaDe } from '../gestion/comun'
import { Hoy, ProximasCitas, VerMas } from '../gestion/citas'
import { hace, useEntregas } from './datos'

export default function Inicio() {
  const nav = useNavigate()
  const { consulta, residentes, porRevisar } = useEntregas()
  const primera = porRevisar[0]
  const abrir = (id: string) => nav(`/app/revision?r=${encodeURIComponent(id)}`)
  return (
    <div className="grid gap-10">
      <PageHeader banda eyebrow={<Hoy />} title="Mis residentes"
        summary={!consulta.dato ? (consulta.error ? 'No pudimos leer tus entregas.' : <Skeleton className="h-4 w-[min(48ch,100%)]" />)
          : primera ? <>Tienes {plural(porRevisar.length, 'entrega', 'entregas')} por revisar. La más antigua es de <b className="font-semibold text-ink">{primera.residente.nombre}</b>, recibida {hace(primera.fechaEntrega)}.</>
          : residentes.length ? 'Estás al día: no hay entregas esperando tu revisión.' : 'Vinculación todavía no te asigna residentes.'}
        actions={primera && <Button variant="ink" onClick={() => abrir(primera.id)}>Empezar a revisar</Button>} />

      <div className="grid gap-12 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <div className="grid min-w-0 content-start gap-12">
          <Section title="Por revisar" aside={porRevisar.length > 5 && <VerMas to="/app/revision">{`Ver las ${porRevisar.length}`}</VerMas>}>
            <Cargado de={consulta} esqueleto={<SkeletonRows rows={4} />}>
              {() => porRevisar.length === 0
                ? <EmptyState icon={CheckCircle} title="Sin entregas pendientes">Te avisaremos cuando un residente suba un reporte.</EmptyState>
                : (
                  <ul className="-my-3 divide-y divide-rule">
                    {porRevisar.slice(0, 5).map((e) => (
                      <li key={e.id}>
                        <FilaBoton onClick={() => abrir(e.id)}>
                          <span className="grid min-w-0 gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-4">
                            <Persona nombre={e.residente.nombre} usuarioId={e.residente.usuarioId} detalle={e.residente.proyecto ?? 'Sin proyecto asignado'} />
                            <span className="flex gap-3 pl-[52px] sm:grid sm:gap-0.5 sm:pl-0 sm:text-right">
                              <span className="text-[15.5px] font-medium">{e.nombre}</span>
                              <span className="text-[14.5px] text-ink-2">{hace(e.fechaEntrega)}</span>
                            </span>
                          </span>
                        </FilaBoton>
                      </li>
                    ))}
                  </ul>
                )}
            </Cargado>
          </Section>

          <Section title="Avance por residente">
            <Cargado de={consulta} esqueleto={<SkeletonRows rows={4} />}>
              {() => residentes.length === 0
                ? <EmptyState icon={Student} title="Sin residentes asignados">Aparecerán aquí cuando Vinculación te asigne un proyecto.</EmptyState>
                : (
                  <ul className="-my-3 divide-y divide-rule">
                    {residentes.map((r) => {
                      const ruta = rutaDe(r.reportes)
                      return (
                        <li key={r.id} className="grid gap-3 px-2 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                          <Persona nombre={r.nombre} usuarioId={r.usuarioId} detalle={[r.numControl, r.carrera].filter(Boolean).join(' · ')} />
                          <span className="flex items-center gap-3 pl-[52px] sm:pl-0">
                            <MiniRoute ruta={ruta} label={r.nombre} />
                            <span className="font-mono text-[13.5px] tabular-nums text-ink-2">{ruta.filter((e) => e === 'aceptado').length}/5</span>
                          </span>
                        </li>
                      )
                    })}
                  </ul>
                )}
            </Cargado>
          </Section>
        </div>
        <ProximasCitas vacio="No tienes citas próximas. Agenda una con un residente desde el calendario." />
      </div>
    </div>
  )
}
