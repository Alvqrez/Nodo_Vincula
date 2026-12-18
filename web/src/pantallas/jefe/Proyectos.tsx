/** Tablero de proyectos por fase. El avance lo solicita el asesor y lo aprueba Vinculación. */

import { useCallback, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, FolderSimplePlus, Plus } from '@phosphor-icons/react'
import { Button, Seal, type Tone } from '@/components/ui'
import { EmptyState, MiniButton, PageHeader, Sheet, Skeleton } from '@/components/app'
import { Datos } from '../compartidas/piezas'
import { Buscador, Campo, Cargado, coincide, faseDe, FASES, Formulario, plural, RutaFases, siguienteFase, SinResultados, useAccion } from '../gestion/comun'
import { useAsignables, useEmpresas, usePeriodos, useProyectos, type Proyecto } from './datos'

const PRIORIDADES = ['Alta', 'Media', 'Baja']
const TONO: Record<string, Tone> = { Alta: 'bad', Media: 'warn', Baja: 'neutral' }

export default function Proyectos() {
  const consulta = useProyectos()
  const [params, setParams] = useSearchParams()
  const [busca, setBusca] = useState('')
  const [crear, setCrear] = useState(false)
  const abierto = consulta.dato?.proyectos.find((p) => p.id === params.get('p'))
  const { ejecutar, ocupado } = useAccion(consulta.recargar)
  const avances = consulta.dato?.proyectos.filter((p) => p.solicitud_avance).length ?? 0
  const recargar = () => void consulta.recargar()
  // En celular solo cabe una columna: el tablero abre en la primera que tiene proyectos.
  const alMontar = useCallback((t: HTMLDivElement | null) => {
    const col = t?.querySelector('article')?.closest('section')
    if (t && col) t.scrollLeft = col.offsetLeft - (t.firstElementChild as HTMLElement).offsetLeft
  }, [])
  const aprobar = (p: Proyecto) => void ejecutar({
    titulo: 'Aprobar cambio de fase', confirmar: 'Aprobar', metodo: 'put', ruta: `/jefe/proyectos/${encodeURIComponent(p.id)}/aprobar-avance`,
    mensaje: <>“{p.title}” pasará de {faseDe(p.phase).label.toLowerCase()} a {siguienteFase(p.phase)?.label.toLowerCase()}. Avisaremos al asesor y al residente.</>,
  })
  return (
    <div className="grid min-w-0 gap-8">
      <PageHeader title="Proyectos" actions={<Button icon={Plus} onClick={() => setCrear(true)}>Crear proyecto</Button>}
        summary={consulta.dato ? (avances ? `${plural(avances, 'proyecto espera', 'proyectos esperan')} que apruebes su cambio de fase.` : `${plural(consulta.dato.proyectos.length, 'proyecto registrado', 'proyectos registrados')}.`) : undefined} />
      <Cargado de={consulta} esqueleto={<div role="status" aria-label="Cargando" className="grid gap-4 md:grid-cols-4">{FASES.map((f) => <Skeleton key={f.id} className="h-64" />)}</div>}>
        {({ proyectos }) => {
          if (!proyectos.length) return <EmptyState icon={FolderSimplePlus} title="Aún no hay proyectos" action={<MiniButton onClick={() => setCrear(true)}>Crear proyecto</MiniButton>}>Crea el primero y después asígnale un residente y un asesor.</EmptyState>
          const lista = proyectos.filter((p) => coincide(busca, p.title, p.company, p.asesor, p.residente, p.tags, p.periodo))
            .sort((a, b) => Number(b.solicitud_avance) - Number(a.solicitud_avance))
          return (
            <>
              <Buscador value={busca} onChange={setBusca} label="Buscar proyecto, empresa o persona" className="max-w-[480px]" />
              {!lista.length ? <SinResultados busca={busca} onLimpiar={() => setBusca('')} /> : (
                // En pantallas chicas las columnas se deslizan de lado y se detienen completas.
                <div ref={alMontar} role="region" aria-label="Tablero por fase" tabIndex={0}
                  className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 py-1 sm:-mx-8 sm:scroll-px-8 sm:px-8 lg:mx-0 lg:grid lg:snap-none lg:grid-cols-4 lg:overflow-visible lg:px-0">
                  {FASES.map((f) => {
                    const col = lista.filter((p) => p.phase === f.id)
                    return (
                      <section key={f.id} aria-labelledby={`fase-${f.id}`} className="flex w-[82vw] max-w-[320px] shrink-0 snap-start flex-col gap-3 bg-tray p-2.5 shadow-[0_0_0_1px_var(--color-rule)] lg:w-auto lg:min-w-0 lg:max-w-none">
                        <h2 id={`fase-${f.id}`} className="flex items-center justify-between px-1.5 pb-1 pt-1.5 text-[15.5px] font-semibold">{f.label}<span className="font-mono text-[14px] font-normal text-ink-2">{col.length}</span></h2>
                        {col.map((p, i) => <Tarjeta key={p.id} p={p} i={i} ocupado={ocupado} onAbrir={() => setParams({ p: p.id })} onAprobar={() => aprobar(p)} />)}
                        {!col.length && <p className="border border-dashed border-rule-strong px-3 py-8 text-center text-[14.5px] text-ink-2">{busca ? 'Sin coincidencias' : 'Sin proyectos en esta fase'}</p>}
                      </section>
                    )
                  })}
                </div>
              )}
            </>
          )
        }}
      </Cargado>
      <Detalle p={abierto} onClose={() => setParams({})} recargar={recargar} onAprobar={aprobar} />
      <Nuevo abierto={crear} onClose={() => setCrear(false)} recargar={recargar} />
    </div>
  )
}

function Tarjeta({ p, i, ocupado, onAbrir, onAprobar }: { p: Proyecto; i: number; ocupado: boolean; onAbrir: () => void; onAprobar: () => void }) {
  const reduce = useReducedMotion()
  return (
    // layoutId: al aprobar el avance, la tarjeta viaja a su nueva columna.
    <motion.article layoutId={reduce ? undefined : `p-${p.id}`} initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 260, damping: 28, delay: Math.min(i, 6) * .04 }}
      className={`relative grid gap-3 bg-raised p-4 shadow-[0_0_0_1px_var(--color-rule)] transition-shadow duration-300 hover:shadow-[0_0_0_1px_var(--color-rule-strong)] ${p.solicitud_avance ? 'tick' : ''}`}>
      <button type="button" onClick={onAbrir} className="min-w-0 text-left after:absolute after:inset-0">
        <span className="block break-words text-[16.5px] font-semibold leading-snug">{p.title}</span>
        <span className="mt-1 block text-[14.5px] text-ink-2">{p.company ?? 'Sin empresa'}</span>
      </button>
      <p className="text-[14.5px] leading-snug">
        {p.residente ?? <span className="text-warn">Sin residente</span>}
        <span className="block text-ink-2">{p.asesor ? `Asesor: ${p.asesor}` : 'Sin asesor'}</span>
      </p>
      {p.solicitud_avance
        ? <div className="relative z-10 grid"><MiniButton onClick={onAprobar} disabled={ocupado} aria-label={`Aprobar cambio de fase de ${p.title}`}>Aprobar cambio de fase</MiniButton></div>
        : <Seal tone={TONO[p.priority] ?? 'neutral'}>Prioridad {p.priority?.toLowerCase()}</Seal>}
    </motion.article>
  )
}

function Detalle({ p, onClose, recargar, onAprobar }: { p?: Proyecto; onClose: () => void; recargar: () => void; onAprobar: (p: Proyecto) => void }) {
  const [modo, setModo] = useState<'editar' | 'asesor' | null>(null)
  const ruta = `/jefe/proyectos/${encodeURIComponent(p?.id ?? '')}`
  return (
    <>
      <Sheet open={!!p && !modo} onClose={onClose} title={p?.title ?? ''} wide>
        {p && (
          <div className="grid gap-6">
            <RutaFases fase={p.phase} />
            {p.description && <p className="max-w-[60ch] text-[16px] leading-relaxed text-ink-2">{p.description}</p>}
            <Datos items={[
              { k: 'Empresa', v: p.company ?? 'Sin empresa' }, { k: 'Residente', v: p.residente ?? 'Sin asignar' }, { k: 'Asesor', v: p.asesor ?? 'Sin asignar' },
              { k: 'Período', v: p.periodo ?? 'Sin período' }, { k: 'Prioridad', v: p.priority }, ...(p.tags ? [{ k: 'Tecnologías', v: p.tags }] : []),
            ]} />
            <div className="flex flex-wrap gap-2">
              {Boolean(p.solicitud_avance) && <MiniButton onClick={() => { onClose(); onAprobar(p) }}>Aprobar cambio de fase</MiniButton>}
              {!p.residente && p.phase !== 'concluido' && (
                <Link to={`/app/asignacion?proyecto=${encodeURIComponent(p.id)}`} className="inline-flex min-h-11 items-center gap-2 bg-ink px-3.5 text-[15.5px] font-medium text-ground hover:bg-ink/90">Asignar equipo<ArrowRight size={16} aria-hidden="true" /></Link>
              )}
              <MiniButton variant="ghost" onClick={() => setModo('editar')}>Editar</MiniButton>
              {p.residente && p.phase !== 'concluido' && <MiniButton variant="ghost" onClick={() => setModo('asesor')}>Cambiar asesor</MiniButton>}
            </div>
          </div>
        )}
      </Sheet>
      {p && (
        <Formulario abierto={modo === 'editar'} onClose={() => setModo(null)} titulo="Editar proyecto" ruta={ruta} metodo="put" alGuardar={recargar}>
          <Campo nombre="title" label="Título" valor={p.title} maxLength={200} />
          <Campo nombre="priority" label="Prioridad" opciones={PRIORIDADES} valor={p.priority} />
          <Campo nombre="tags" label="Tecnologías" valor={p.tags} opcional ayuda="Sepáralas con comas" maxLength={255} />
        </Formulario>
      )}
      {p && modo === 'asesor' && <CambiarAsesor p={p} ruta={ruta} onClose={() => setModo(null)} recargar={recargar} />}
    </>
  )
}

function CambiarAsesor({ p, ruta, onClose, recargar }: { p: Proyecto; ruta: string; onClose: () => void; recargar: () => void }) {
  const datos = useAsignables()
  const libres = (datos.dato?.asesores ?? []).filter((a) => a.id !== p.asesorId && a.residentes < a.cupo)
  return (
    <Formulario abierto onClose={onClose} titulo="Cambiar asesor" ruta={`${ruta}/asesores`} boton="Cambiar asesor" alGuardar={recargar} bloqueado={!libres.length}>
      <p className="text-[15.5px] leading-relaxed text-ink-2">{p.residente} pasará con el nuevo asesor.{p.asesor && ` ${p.asesor} dejará de ver este proyecto.`}</p>
      <Cargado de={datos} esqueleto={<Skeleton className="h-11" />}>
        {() => libres.length
          ? <Campo nombre="asesorId" label="Nuevo asesor" opciones={libres.map((a) => ({ id: a.id, nombre: `${a.nombre} (${a.residentes} de ${a.cupo})` }))} />
          : <p className="text-[15.5px] text-warn">Ningún otro asesor tiene lugares libres. Amplía un cupo en Administración.</p>}
      </Cargado>
    </Formulario>
  )
}

function Nuevo({ abierto, onClose, recargar }: { abierto: boolean; onClose: () => void; recargar: () => void }) {
  const empresas = useEmpresas()
  const periodos = usePeriodos()
  return (
    <Formulario abierto={abierto} onClose={onClose} titulo="Crear proyecto" ruta="/jefe/proyectos" boton="Crear proyecto" alGuardar={recargar} ancho>
      <Campo nombre="titulo" label="Título" maxLength={200} />
      <Campo nombre="descripcion" label="Descripción" largo opcional />
      <div className="grid items-start gap-5 sm:grid-cols-2">
        <Campo nombre="empresa_id" label="Empresa" opciones={empresas.dato?.empresas.filter((e) => e.status !== 'Inactiva').map((e) => ({ id: e.id, nombre: e.name })) ?? []} />
        <Campo nombre="periodo" label="Período" valor={periodos.dato?.periodos.find((p) => p.estado === 'activo')?.id} opciones={periodos.dato?.periodos.filter((p) => p.estado !== 'cerrado') ?? []} ayuda="Define las fechas límite de los reportes" />
        <Campo nombre="prioridad" label="Prioridad" opciones={PRIORIDADES} valor="Media" />
        <Campo nombre="estado" label="Fase inicial" opciones={FASES.map((f) => ({ id: f.id, nombre: f.label }))} valor="propuesto" />
      </div>
      <Campo nombre="tecnologias" label="Tecnologías" opcional ayuda="Sepáralas con comas" maxLength={255} />
    </Formulario>
  )
}
