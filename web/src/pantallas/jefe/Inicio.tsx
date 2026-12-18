/** Pone primero lo que solo Vinculación puede resolver; las cifras generales van después. */

import { Link } from 'react-router'
import { Buildings, CaretRight, CheckCircle, Signature, TrendUp, UserPlus } from '@phosphor-icons/react'
import { EmptyState, ErrorState, PageHeader, Section, Skeleton, SkeletonRows } from '@/components/app'
import { Cargado, Cifras, Medidor, NOMBRE_REPORTE, plural, TIPOS } from '../gestion/comun'
import { Hoy, ProximasCitas, VerMas } from '../gestion/citas'
import { useAsignables, useEmpresas, useFuentes, useProyectos, useSeguimiento } from './datos'

export default function Inicio() {
  const asignables = useAsignables()
  const proyectos = useProyectos()
  const fuentes = useFuentes()
  const empresas = useEmpresas()
  const seguimiento = useSeguimiento()
  const consultas = [asignables, proyectos, fuentes, empresas]
  const fallo = consultas.find((c) => c.error && !c.dato)
  const listo = consultas.every((c) => c.dato)

  const n = {
    residentes: asignables.dato?.residentes.length ?? 0,
    avances: proyectos.dato?.proyectos.filter((p) => p.solicitud_avance).length ?? 0,
    fuentes: fuentes.dato?.fuentes.filter((f) => f.estado === 'Pendiente').length ?? 0,
    convenios: empresas.dato?.empresas.filter((e) => e.status === 'Por Vencer').length ?? 0,
  }
  const asuntos = [
    { n: n.residentes, texto: plural(n.residentes, 'residente sin asesor', 'residentes sin asesor'), nota: 'Las entregas empiezan al asignar asesor y proyecto.', to: '/app/asignacion', icon: UserPlus },
    { n: n.avances, texto: plural(n.avances, 'cambio de fase por aprobar', 'cambios de fase por aprobar'), nota: 'Los solicitó el asesor del proyecto.', to: '/app/proyectos', icon: TrendUp },
    { n: n.fuentes, texto: plural(n.fuentes, 'fuente por validar', 'fuentes por validar'), nota: 'Indican de dónde viene el proyecto del residente.', to: '/app/fuentes', icon: Signature },
    { n: n.convenios, texto: plural(n.convenios, 'convenio por vencer', 'convenios por vencer'), nota: 'Revisa la fecha con la empresa.', to: '/app/empresas?estado=Por+Vencer', icon: Buildings },
  ].filter((a) => a.n > 0)
  const total = asuntos.reduce((s, a) => s + a.n, 0)

  return (
    <div className="grid gap-10">
      <PageHeader banda eyebrow={<Hoy />} title="Vinculación"
        summary={fallo ? 'No pudimos leer todos los pendientes.' : !listo ? <Skeleton className="h-4 w-[min(40ch,100%)]" /> : total ? `${plural(total, 'asunto espera', 'asuntos esperan')} tu decisión.` : 'No hay asuntos esperando tu decisión.'} />
      <div className="grid gap-12 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <div className="grid min-w-0 content-start gap-12">
          <Section title="Por resolver">
            {fallo ? <ErrorState message={fallo.error!} onRetry={() => consultas.forEach((c) => void c.recargar())} />
              : !listo ? <SkeletonRows rows={3} />
              : !asuntos.length ? <EmptyState icon={CheckCircle} title="Todo resuelto">Las solicitudes nuevas aparecerán aquí.</EmptyState>
              : (
                <ul className="-my-3 divide-y divide-rule">
                  {asuntos.map(({ icon: I, ...a }) => (
                    <li key={a.to}>
                      <Link to={a.to} className="group grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 px-2 py-4 transition-colors hover:bg-ink/[.035]">
                        <span aria-hidden="true" className="grid size-11 place-items-center bg-tray text-ink transition-colors duration-300 group-hover:bg-signal group-hover:text-on-signal"><I size={20} weight="light" /></span>
                        <span className="min-w-0"><span className="block text-[17px] font-medium">{a.texto}</span><span className="block text-[14.5px] text-ink-2">{a.nota}</span></span>
                        <CaretRight size={16} aria-hidden="true" className="text-ink-3 transition-transform duration-300 ease-[var(--ease-nodo)] group-hover:translate-x-1 group-hover:text-ink" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
          </Section>
          <Section title="Reportes aceptados" aside={<VerMas to="/app/seguimiento">Ver seguimiento</VerMas>}>
            <Cargado de={seguimiento} esqueleto={<SkeletonRows rows={5} />}>
              {({ residentes }) => {
                const asignados = residentes.filter((r) => r.reportes.length)
                if (!asignados.length) return <p className="text-[15.5px] text-ink-2">Las entregas aparecerán cuando asignes al primer residente.</p>
                return (
                  <div className="grid gap-5">
                    {TIPOS.map((t) => {
                      const estados = asignados.map((r) => r.reportes.find((x) => x.clave === t)?.estadoGuardado)
                      const revision = estados.filter((e) => e === 'En Revisión' || e === 'Entregado').length
                      return <Medidor key={t} label={NOMBRE_REPORTE[t]} valor={estados.filter((e) => e === 'Aprobado').length} total={asignados.length} nota={revision ? `${revision} en revisión` : undefined} />
                    })}
                  </div>
                )
              }}
            </Cargado>
          </Section>
        </div>
        <div className="grid min-w-0 content-start gap-12">
          <Section title="En números">
            {seguimiento.dato && proyectos.dato && empresas.dato ? (
              <Cifras valores={[
                { label: 'Residentes activos', valor: seguimiento.dato.residentes.length },
                { label: 'Proyectos en curso', valor: proyectos.dato.proyectos.filter((p) => p.phase === 'desarrollo' || p.phase === 'revision').length },
                { label: 'Empresas registradas', valor: empresas.dato.empresas.length },
              ]} />
            ) : <SkeletonRows rows={3} />}
          </Section>
          <ProximasCitas vacio="No tienes citas próximas." />
        </div>
      </div>
    </div>
  )
}
