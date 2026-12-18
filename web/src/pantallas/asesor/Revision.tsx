/** Bandeja de entregas con el reporte elegido al lado: abrir el archivo, calificar o pedir cambios. */

import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowLeft, ArrowSquareOut, Check, CheckCircle, CursorClick, PencilSimpleLine } from '@phosphor-icons/react'
import { Button } from '@/components/ui'
import {
  CELDA_REPORTE, EmptyState, ESTADO_REPORTE, fechaCorta, Field, MiniButton, PageHeader, ReportSeal, Segmented, SkeletonRows, TextArea, TextInput,
} from '@/components/app'
import { abrirArchivo } from '@/lib/api'
import { useDialog } from '@/lib/dialog'
import { Buscador, Cargado, coincide, Filtros, NOMBRE_REPORTE, Persona, plural, rutaDe, SinResultados, TIPOS, useEnvio } from '../gestion/comun'
import { hace, useEntregas, type Entrega } from './datos'

type Filtro = 'revision' | 'corregir' | 'aceptado' | 'todas'
const esEscritorio = () => window.matchMedia('(min-width: 1024px)').matches

export default function Revision() {
  const [params, setParams] = useSearchParams()
  const { consulta, entregas, porRevisar } = useEntregas()
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState<Filtro | null>(null)
  const elegida = entregas.find((e) => e.id === params.get('r'))
  const detalle = useRef<HTMLDivElement>(null)

  // Sin filtro elegido, se abre en lo pendiente; si está al día, en todas.
  const activo: Filtro = filtro ?? (porRevisar.length || !consulta.dato ? 'revision' : 'todas')
  const lista = useMemo(() => {
    const base = activo === 'revision' ? porRevisar
      : activo === 'todas' ? entregas.filter((e) => e.visible !== 'bloqueado') : entregas.filter((e) => e.visible === activo)
    return base.filter((e) => coincide(busca, e.residente.nombre, e.residente.numControl, e.residente.proyecto, e.nombre))
  }, [activo, busca, entregas, porRevisar])

  const elegir = (id: string | null) => setParams(id ? { r: id } : {}, { replace: !!elegida && !!id })
  // En escritorio siempre hay un reporte a la vista; en celular primero se ve la lista.
  useEffect(() => {
    if (consulta.dato && !elegida && lista[0] && esEscritorio()) setParams({ r: lista[0].id }, { replace: true })
  }, [consulta.dato, elegida, lista, setParams])
  const abierta = elegida?.id
  useEffect(() => {
    if (abierta && !esEscritorio()) { window.scrollTo({ top: 0 }); detalle.current?.focus({ preventScroll: true }) }
  }, [abierta])

  const alRevisar = async (e: Entrega) => {
    const siguiente = porRevisar.find((x) => x.id !== e.id)
    await consulta.recargar()
    if (siguiente) elegir(siguiente.id)
  }

  return (
    <div className="grid min-w-0 gap-8">
      <div className={elegida ? 'max-lg:hidden' : ''}>
        <PageHeader title="Revisión"
          summary={consulta.dato ? (porRevisar.length ? `${plural(porRevisar.length, 'entrega espera', 'entregas esperan')} tu revisión.` : 'Estás al día. Puedes consultar o corregir revisiones anteriores.') : undefined} />
      </div>
      <Cargado de={consulta} esqueleto={<SkeletonRows rows={6} label="Cargando entregas" />}>
        {() => entregas.length === 0 ? <EmptyState icon={CheckCircle} title="Todavía no hay entregas">Los reportes de tus residentes aparecerán aquí en cuanto los suban.</EmptyState> : (
          <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)] lg:items-start lg:gap-8">
            <div className={`grid min-w-0 content-start gap-4 ${elegida ? 'max-lg:hidden' : ''}`}>
              <Filtros<Filtro> label="Filtrar entregas" value={activo} onChange={setFiltro}
                options={[
                  { id: 'revision', label: 'Nuevas', count: porRevisar.length }, { id: 'corregir', label: 'Cambios' },
                  { id: 'aceptado', label: 'Aceptadas' }, { id: 'todas', label: 'Todas' },
                ]} />
              <Buscador value={busca} onChange={setBusca} label="Buscar residente o proyecto" />
              {lista.length === 0 ? <SinResultados busca={busca} onLimpiar={() => { setBusca(''); setFiltro('todas') }} /> : (
                <ul aria-label="Entregas" className="sheet-bezel lg:max-h-[calc(100dvh-220px)] lg:overflow-y-auto">
                  {lista.map((e) => {
                    const on = e.id === elegida?.id
                    return (
                      <li key={e.id} className="relative border-b border-rule bg-raised last:border-0">
                        {on && <motion.span layoutId="entrega-activa" aria-hidden="true" transition={{ type: 'spring', stiffness: 380, damping: 34 }} className="absolute inset-y-0 left-0 z-10 w-[3px] bg-signal" />}
                        <button type="button" aria-current={on || undefined} onClick={() => elegir(e.id)}
                          className={`grid w-full gap-2 px-4 py-3.5 text-left transition-colors ${on ? 'bg-ink/[.05]' : 'hover:bg-ink/[.03]'}`}>
                          <span className="flex items-baseline justify-between gap-3">
                            <span className="min-w-0 truncate text-[16px] font-medium">{e.residente.nombre}</span>
                            <span className="shrink-0 text-[13.5px] text-ink-2">{e.fechaEntrega && e.visible !== 'pendiente' ? hace(e.fechaEntrega) : ''}</span>
                          </span>
                          <span className="flex items-center justify-between gap-3">
                            <span className="text-[15px] text-ink-2">{e.nombre}</span>
                            <ReportSeal estado={e.visible} />
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
            <div ref={detalle} tabIndex={-1} className={`min-w-0 outline-none ${elegida ? '' : 'max-lg:hidden'}`}>
              {elegida ? <Detalle key={elegida.id} e={elegida} onVolver={() => elegir(null)} onElegir={elegir} alRevisar={alRevisar} />
                : <EmptyState icon={CursorClick} title="Elige una entrega">Aquí verás el archivo, la calificación y tus comentarios.</EmptyState>}
            </div>
          </div>
        )}
      </Cargado>
    </div>
  )
}

const Dato = ({ k, children }: { k: string; children: React.ReactNode }) => (
  <div><dt className="text-[14px] text-ink-2">{k}</dt><dd className="mt-0.5 text-[16px] font-medium">{children}</dd></div>
)

function Detalle({ e, onVolver, onElegir, alRevisar }: { e: Entrega; onVolver: () => void; onElegir: (id: string) => void; alRevisar: (e: Entrega) => Promise<void> }) {
  const { notify } = useDialog()
  const reduce = useReducedMotion()
  const [editando, setEditando] = useState(false)
  const [abriendo, setAbriendo] = useState(false)
  const r = e.residente
  const ruta = rutaDe(r.reportes)
  const entregado = e.visible !== 'pendiente' && e.visible !== 'bloqueado'
  const tarde = entregado && e.fechaLimite && e.fechaEntrega && e.fechaEntrega > e.fechaLimite
  const abrir = async () => {
    setAbriendo(true)
    try { await abrirArchivo(e.archivo!, e.nombreArchivo ?? `${e.nombre} ${r.nombre}`) }
    catch (x) { notify({ type: 'error', message: (x as Error).message }) }
    finally { setAbriendo(false) }
  }
  return (
    <motion.article aria-label={`${e.nombre} de ${r.nombre}`} initial={reduce ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 30 }}>
      <button type="button" onClick={onVolver} className="mb-3 inline-flex min-h-11 items-center gap-2 text-[15.5px] text-ink-2 hover:text-ink lg:hidden"><ArrowLeft size={16} aria-hidden="true" />Todas las entregas</button>
      <div className="sheet-bezel">
        <div className="sheet-core tick grid gap-7 p-5 sm:p-8">
          <header className="grid gap-5">
            <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
              <h2 className="font-display text-[clamp(1.6rem,2.6vw,2.1rem)] font-semibold leading-none tracking-[-.035em]">Reporte {e.nombre.toLowerCase()}</h2>
              <ReportSeal estado={e.visible} />
            </div>
            <Persona grande nombre={r.nombre} usuarioId={r.usuarioId} detalle={[r.numControl, r.proyecto ?? 'Sin proyecto asignado', r.empresa].filter(Boolean).join(' · ')} />
          </header>

          <nav aria-label={`Reportes de ${r.nombre}`} className="grid grid-cols-5 gap-1.5">
            {TIPOS.map((t, i) => {
              const rep = r.reportes.find((x) => x.tipo === t)
              const actual = t === e.tipo
              return (
                <button key={t} type="button" disabled={!rep || ruta[i] === 'bloqueado'} aria-current={actual || undefined} onClick={() => rep && onElegir(rep.id)}
                  aria-label={`${NOMBRE_REPORTE[t]}: ${ESTADO_REPORTE[ruta[i]].label}`} className="group grid min-h-11 min-w-0 content-start gap-2 text-left disabled:cursor-not-allowed">
                  <span aria-hidden="true" className={`h-1.5 transition-transform duration-300 ease-[var(--ease-nodo)] group-enabled:group-hover:scale-y-150 ${CELDA_REPORTE[ruta[i]]}`} />
                  <span className={`text-[12px] leading-tight sm:text-[14px] ${actual ? 'font-semibold text-ink' : 'text-ink-2'}`}>{NOMBRE_REPORTE[t]}</span>
                </button>
              )
            })}
          </nav>

          <dl className="grid grid-cols-2 gap-x-8 gap-y-4 border-y border-rule py-5 sm:grid-cols-3">
            <Dato k="Entregado">{entregado && e.fechaEntrega ? fechaCorta(e.fechaEntrega) : 'Aún no'}{tarde && <span className="block text-[14px] font-normal text-warn">Después de la fecha límite</span>}</Dato>
            <Dato k="Fecha límite">{fechaCorta(e.fechaLimite) ?? 'Por definir'}</Dato>
            <Dato k="Calificación">{e.calificacion ?? 'Sin calificar'}</Dato>
          </dl>

          {e.archivo ? (
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
              <div className="min-w-0"><p className="text-[14px] text-ink-2">Archivo</p><p className="break-words text-[16px] font-medium">{e.nombreArchivo ?? `Reporte ${e.nombre.toLowerCase()}`}</p></div>
              <Button variant="ghost" icon={ArrowSquareOut} onClick={() => void abrir()} disabled={abriendo}>{abriendo ? 'Abriendo' : 'Abrir archivo'}</Button>
            </div>
          ) : <p className="text-[15.5px] text-ink-2">El residente todavía no sube este reporte.</p>}

          {(e.visible === 'aceptado' || e.visible === 'corregir') && !editando && (
            <section className="grid justify-items-start gap-4">
              <div>
                <h3 className="text-[14px] text-ink-2">Tus comentarios</h3>
                <p className="mt-1 max-w-[64ch] whitespace-pre-line break-words text-[16.5px] leading-relaxed">{e.feedback || 'Sin comentarios.'}</p>
              </div>
              <MiniButton variant="ghost" onClick={() => setEditando(true)}><PencilSimpleLine size={16} aria-hidden="true" />Cambiar revisión</MiniButton>
            </section>
          )}
          {(e.visible === 'revision' || editando) && <Dictamen e={e} onCancelar={editando ? () => setEditando(false) : undefined} alGuardar={() => alRevisar(e)} />}
        </div>
      </div>
    </motion.article>
  )
}

function Dictamen({ e, onCancelar, alGuardar }: { e: Entrega; onCancelar?: () => void; alGuardar: () => Promise<void> }) {
  const id = useId()
  const { enviar, ocupado } = useEnvio()
  const [decision, setDecision] = useState<'Aprobado' | 'Rechazado'>(e.visible === 'corregir' ? 'Rechazado' : 'Aprobado')
  const [nota, setNota] = useState(e.visible === 'aceptado' ? String(e.calificacion ?? '') : '')
  // Al revisar una corrección nueva no se arrastra el comentario anterior.
  const [texto, setTexto] = useState(e.visible === 'revision' ? '' : e.feedback ?? '')
  const [error, setError] = useState<{ campo: 'nota' | 'texto' | 'envio'; mensaje: string } | null>(null)
  const acepta = decision === 'Aprobado'
  const fallar = (campo: 'nota' | 'texto', mensaje: string) => { setError({ campo, mensaje }); document.getElementById(`${id}-${campo}`)?.focus() }
  const guardar = async () => {
    if (acepta && !/^(100|\d{1,2})$/.test(nota)) return fallar('nota', 'Escribe un número entero de 0 a 100.')
    if (!acepta && !texto.trim()) return fallar('texto', 'Explica qué debe corregir.')
    setError(null)
    const fallo = await enviar('put', `/asesor/reportes/${encodeURIComponent(e.id)}/revisar`, { estado: decision, feedback: texto.trim(), calificacion: acepta ? Number(nota) : null })
    if (fallo) return setError({ campo: 'envio', mensaje: fallo })
    onCancelar?.()
    await alGuardar()
  }
  return (
    <form className="grid gap-5" noValidate onSubmit={(ev) => { ev.preventDefault(); void guardar() }}>
      {e.visible === 'revision' && e.feedback && (
        <div className="border border-rule bg-tray p-4"><p className="text-[14px] text-ink-2">Lo que pediste corregir antes</p><p className="mt-1 whitespace-pre-line break-words text-[15.5px] leading-relaxed">{e.feedback}</p></div>
      )}
      <div className="grid justify-items-start gap-2.5">
        <p className="text-[15.5px] font-medium">Tu revisión</p>
        <Segmented label="Resultado de la revisión" value={decision} onChange={(v) => { setDecision(v); setError(null) }} className="!mx-0 !px-1"
          options={[{ id: 'Aprobado', label: 'Aceptar' }, { id: 'Rechazado', label: 'Pedir cambios' }]} />
      </div>
      {acepta && (
        <div className="max-w-[220px]">
          <Field label="Calificación" htmlFor={`${id}-nota`} help="De 0 a 100" error={error?.campo === 'nota' ? error.mensaje : null}>
            <TextInput id={`${id}-nota`} inputMode="numeric" maxLength={3} value={nota} onChange={(ev) => setNota(ev.target.value.replace(/\D/g, ''))} invalid={error?.campo === 'nota'} className="font-mono !text-[22px]" />
          </Field>
        </div>
      )}
      <Field label={acepta ? 'Comentarios (opcional)' : 'Qué debe corregir'} htmlFor={`${id}-texto`} error={error?.campo === 'texto' ? error.mensaje : null} help="El residente lo recibe como aviso y lo ve en su reporte.">
        <TextArea id={`${id}-texto`} rows={5} value={texto} onChange={(ev) => setTexto(ev.target.value)} invalid={error?.campo === 'texto'} />
      </Field>
      {error?.campo === 'envio' && <p role="alert" className="text-[15px] text-bad">{error.mensaje}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="signal" icon={acepta ? Check : PencilSimpleLine} disabled={ocupado}>{ocupado ? 'Guardando' : acepta ? 'Aceptar reporte' : 'Enviar correcciones'}</Button>
        {onCancelar && <MiniButton variant="ghost" onClick={onCancelar} disabled={ocupado}>Cancelar</MiniButton>}
      </div>
    </form>
  )
}
