/** Reúne la carga de datos, los formularios y las piezas visuales que comparten Asesor y Vinculación. */

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { CaretRight, MagnifyingGlass } from '@phosphor-icons/react'
import { Field, MiniButton, Segmented, Sheet, SelectInput, TextArea, TextInput, ErrorState, type EstadoReporte } from '@/components/app'
import type { Tone } from '@/components/ui'
import { api } from '@/lib/api'
import { useDialog } from '@/lib/dialog'
import { useFoto } from '@/lib/fotos'
import { iniciales } from '@/lib/session'
import { useSocketEvent } from '@/lib/socket'

export type Opcion = { id: string; nombre: string }

/* ── Datos ── */
export type Consulta<T> = { dato: T | null; error: string | null; recargar: () => Promise<void> }

/** GET que se actualiza en silencio con los avisos en tiempo real: lo que ya se ve no parpadea. */
export function useDatos<T>(ruta: string): Consulta<T> {
  const [r, guardar] = useState<{ ruta: string; dato: T | null; error: string | null }>({ ruta, dato: null, error: null })
  const turno = useRef(0)
  const recargar = useCallback(async () => {
    const n = ++turno.current
    const res = await api.get<T>(ruta)
    if (n !== turno.current) return // ya hay una lectura más reciente
    guardar((previo) => res.ok && res.body
      ? { ruta, dato: res.body, error: null }
      // Si falla una recarga, se conserva lo que ya se había leído.
      : { ruta, dato: previo.ruta === ruta ? previo.dato : null, error: res.error ?? 'No pudimos cargar esta información.' })
  }, [ruta])
  useEffect(() => { void recargar(); return () => { turno.current++ } }, [recargar])
  const alAvisar = () => { void recargar() }
  useSocketEvent('notificacion_nueva', alAvisar)
  useSocketEvent('reporte_actualizado', alAvisar)
  useSocketEvent('proyecto_solicitud_avance', alAvisar)
  useSocketEvent('proyecto_fase_aprobada', alAvisar)
  useSocketEvent('asesor_asignado', alAvisar)
  return r.ruta === ruta ? { dato: r.dato, error: r.error, recargar } : { dato: null, error: null, recargar }
}

/** Dibuja el esqueleto, el error con reintento o los datos. */
export function Cargado<T>({ de, esqueleto, children }: { de: Consulta<T>; esqueleto: ReactNode; children: (dato: T) => ReactNode }) {
  if (de.dato) return <>{children(de.dato)}</>
  if (de.error) return <ErrorState message={de.error} onRetry={() => void de.recargar()} />
  return <>{esqueleto}</>
}

export const normalizar = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
/** Coincide si el texto contiene todas las palabras buscadas, sin importar acentos. */
export const coincide = (busca: string, ...campos: (string | number | null | undefined)[]) => {
  const texto = normalizar(campos.filter((c) => c != null).join(' '))
  return normalizar(busca).split(/\s+/).filter(Boolean).every((p) => texto.includes(p))
}
export const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`

/* ── Reportes ── */
export type TipoReporte = 'preliminar' | 'parcial1' | 'parcial2' | 'parcial3' | 'final'
export const TIPOS: TipoReporte[] = ['preliminar', 'parcial1', 'parcial2', 'parcial3', 'final']
export const NOMBRE_REPORTE: Record<TipoReporte, string> = { preliminar: 'Preliminar', parcial1: 'Parcial 1', parcial2: 'Parcial 2', parcial3: 'Parcial 3', final: 'Final' }

/** Estado visible de los cinco reportes. Cada uno se abre al aceptar el anterior. */
export function rutaDe(reportes: { tipo: string; estado: string }[]): EstadoReporte[] {
  const guardado = new Map(reportes.map((r) => [r.tipo, r.estado]))
  let anteriorAceptado = true
  return TIPOS.map((t) => {
    const e = guardado.get(t)
    const estado: EstadoReporte = e === 'Aprobado' ? 'aceptado' : e === 'Rechazado' ? 'corregir'
      : e === 'En Revisión' || e === 'Entregado' ? 'revision' : anteriorAceptado ? 'pendiente' : 'bloqueado'
    anteriorAceptado = estado === 'aceptado'
    return estado
  })
}

/* ── Fases del proyecto ── */
export type Fase = 'propuesto' | 'desarrollo' | 'revision' | 'concluido'
export const FASES: { id: Fase; label: string; tone: Tone }[] = [
  { id: 'propuesto', label: 'Propuesto', tone: 'neutral' },
  { id: 'desarrollo', label: 'En desarrollo', tone: 'warn' },
  { id: 'revision', label: 'En revisión', tone: 'signal' },
  { id: 'concluido', label: 'Concluido', tone: 'ok' },
]
export const faseDe = (id: string) => FASES.find((f) => f.id === id) ?? FASES[0]
export const siguienteFase = (id: string) => FASES[FASES.findIndex((f) => f.id === id) + 1]

/** Recorrido de cuatro fases con la actual marcada en señal. */
export function RutaFases({ fase }: { fase: string }) {
  const actual = FASES.findIndex((f) => f.id === fase)
  return (
    <ol className="grid grid-cols-4 gap-1.5" aria-label={`Fase actual: ${faseDe(fase).label}`}>
      {FASES.map((f, i) => (
        <li key={f.id} aria-current={i === actual ? 'step' : undefined} className="grid gap-1.5">
          <span aria-hidden="true" className={`h-1.5 ${i < actual ? 'bg-ink' : i === actual ? 'bg-signal' : 'bg-ink/12'}`} />
          <span className={`text-[13px] leading-tight ${i === actual ? 'font-semibold text-ink' : 'text-ink-3'}`}>{f.label}</span>
        </li>
      ))}
    </ol>
  )
}

/* ── Piezas ── */
export function Persona({ nombre, detalle, usuarioId, grande }: { nombre: string; detalle?: ReactNode; usuarioId?: string; grande?: boolean }) {
  const foto = useFoto(usuarioId)
  const caja = grande ? 'size-12 text-[15px]' : 'size-10 text-[13.5px]'
  return (
    <span className="flex min-w-0 items-center gap-3">
      {foto ? <img src={foto} alt="" className={`${caja} shrink-0 object-cover`} />
        : <span aria-hidden="true" className={`${caja} grid shrink-0 place-items-center bg-ink font-mono font-semibold text-ground`}>{iniciales(nombre)}</span>}
      <span className="min-w-0">
        <span className={`block break-words font-medium leading-snug text-ink ${grande ? 'text-[18px]' : 'text-[16px]'}`}>{nombre}</span>
        {detalle && <span className="block break-words text-[14.5px] leading-snug text-ink-2">{detalle}</span>}
      </span>
    </span>
  )
}

export function Buscador({ value, onChange, label, className = '' }: { value: string; onChange: (v: string) => void; label: string; className?: string }) {
  return (
    <div className={`relative ${className}`}>
      <MagnifyingGlass size={17} aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-3" />
      <TextInput type="search" aria-label={label} placeholder={label} value={value} onChange={(e) => onChange(e.target.value)} className="pl-10" />
    </div>
  )
}

/** Control segmentado que se desliza dentro de su renglón cuando no cabe. */
export function Filtros<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (v: T) => void; options: { id: T; label: string; count?: number }[] }) {
  return (
    <div className="min-w-0 max-w-full overflow-x-auto [scrollbar-width:none]">
      <Segmented label={label} value={value} onChange={onChange} options={options} className="!mx-0 w-max !overflow-visible !px-1" />
    </div>
  )
}

/** Barra de proporción con su valor escrito: el dato nunca depende solo del color. */
export function Medidor({ label, valor, total, texto, nota }: { label: ReactNode; valor: number; total: number; texto?: string; nota?: ReactNode }) {
  const pct = total > 0 ? Math.min(100, (valor / total) * 100) : 0
  return (
    <div className="grid gap-1.5">
      <div className="flex items-baseline justify-between gap-4 text-[15px]">
        <span className="min-w-0 break-words text-ink">{label}</span>
        <span className="shrink-0 font-mono text-[14px] tabular-nums text-ink-2">{texto ?? `${valor} de ${total}`}</span>
      </div>
      <div aria-hidden="true" className="h-2 bg-ink/10"><div className="h-full w-full origin-left bg-ink transition-transform duration-700 ease-[var(--ease-expo)]" style={{ transform: `scaleX(${pct / 100})` }} /></div>
      {nota && <p className="text-[13.5px] text-ink-3">{nota}</p>}
    </div>
  )
}

export function Cifras({ valores }: { valores: { label: string; valor: number }[] }) {
  return (
    <dl className="divide-y divide-rule">
      {valores.map((v) => (
        <div key={v.label} className="flex items-baseline justify-between gap-4 py-3 first:pt-0 last:pb-0">
          <dt className="text-[15.5px] text-ink-2">{v.label}</dt>
          <dd className="font-display text-[26px] font-semibold leading-none tracking-[-.03em] tabular-nums">{v.valor}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Fila completa que se abre: todo el renglón es el blanco táctil. */
export function FilaBoton({ children, onClick, label, activa }: { children: ReactNode; onClick: () => void; label?: string; activa?: boolean }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} aria-current={activa || undefined}
      className="group grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-2 py-4 text-left transition-colors hover:bg-ink/[.035]">
      {children}
      <CaretRight size={16} aria-hidden="true" className="text-ink-3 transition-transform duration-300 ease-[var(--ease-nodo)] group-hover:translate-x-1 group-hover:text-ink" />
    </button>
  )
}

export const SinResultados = ({ busca, onLimpiar }: { busca: string; onLimpiar: () => void }) => (
  <div className="flex flex-wrap items-center justify-between gap-3 border border-dashed border-rule-strong p-5">
    <p className="text-[15.5px] text-ink-2">{busca ? <>Nada coincide con “{busca}”.</> : 'No hay registros con este filtro.'}</p>
    <MiniButton variant="ghost" onClick={onLimpiar}>Ver todo</MiniButton>
  </div>
)

/* ── Formularios ── */
export function Campo({ nombre, label, tipo = 'text', valor, opciones, opcional = false, ayuda, min, max, largo, minLength, maxLength }: {
  nombre: string; label: string; tipo?: string; valor?: string | number | null; opciones?: (string | Opcion)[]
  opcional?: boolean; ayuda?: ReactNode; min?: number; max?: number; largo?: boolean; minLength?: number; maxLength?: number
}) {
  const id = useId()
  const p = {
    id, name: nombre, required: !opcional, 'aria-describedby': ayuda ? `${id}-help` : undefined,
    defaultValue: tipo === 'date' ? String(valor ?? '').slice(0, 10) : valor ?? '',
  }
  return (
    <Field label={opcional ? `${label} (opcional)` : label} htmlFor={id} help={ayuda}>
      {opciones ? (
        <SelectInput {...p}>
          <option value="">{opcional ? 'Sin especificar' : 'Elige una opción'}</option>
          {opciones.map((o) => typeof o === 'string' ? <option key={o}>{o}</option> : <option key={o.id} value={o.id}>{o.nombre}</option>)}
        </SelectInput>
      ) : largo ? <TextArea {...p} rows={4} maxLength={maxLength} />
        : <TextInput {...p} type={tipo} min={min} max={max} minLength={minLength} maxLength={maxLength} autoComplete={tipo === 'password' ? 'new-password' : 'off'} />}
    </Field>
  )
}

export type Valores = Record<string, string>

/** Formulario dentro de una hoja. Guarda, informa y conserva lo escrito si el servidor lo rechaza. */
export function Formulario({ abierto, onClose, titulo, ruta, metodo = 'post', boton = 'Guardar', preparar, alGuardar, children, ancho, bloqueado }: {
  abierto: boolean; onClose: () => void; titulo: string; ruta: string; metodo?: 'post' | 'put'; boton?: string
  preparar?: (v: Valores) => unknown; alGuardar: () => void; children: ReactNode; ancho?: boolean; bloqueado?: boolean
}) {
  const [error, setError] = useState<string | null>(null)
  const { enviar, ocupado } = useEnvio()
  const cerrar = useCallback(() => { if (!ocupado) { setError(null); onClose() } }, [ocupado, onClose])
  return (
    <Sheet open={abierto} onClose={cerrar} title={titulo} wide={ancho}>
      <form className="grid gap-5" onSubmit={async (e) => {
        e.preventDefault()
        const v = Object.fromEntries(new FormData(e.currentTarget)) as Valores
        const r = await enviar(metodo, ruta, preparar ? preparar(v) : v)
        if (r === null) { setError(null); alGuardar(); onClose() } else setError(r)
      }}>
        {children}
        {error && <p role="alert" className="text-[15px] text-bad">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2 border-t border-rule pt-5">
          <MiniButton variant="ghost" onClick={cerrar} disabled={ocupado}>Cancelar</MiniButton>
          <MiniButton type="submit" disabled={ocupado || bloqueado}>{ocupado ? 'Guardando' : boton}</MiniButton>
        </div>
      </form>
    </Sheet>
  )
}

/** Envía un cambio una sola vez aunque se pulse dos. Devuelve null si se guardó, o el mensaje de error. */
export function useEnvio() {
  const { notify } = useDialog()
  const [ocupado, setOcupado] = useState(false)
  const enCurso = useRef(false)
  const enviar = useCallback(async (metodo: 'post' | 'put' | 'delete', ruta: string, datos?: unknown, exito?: string): Promise<string | null> => {
    if (enCurso.current) return 'Espera a que termine de guardarse.'
    enCurso.current = true
    setOcupado(true)
    const r = await api[metodo](ruta, datos)
    enCurso.current = false
    setOcupado(false)
    if (!r.ok) return r.error ?? 'No se guardaron los cambios.'
    notify({ type: 'success', message: exito ?? r.body?.mensaje ?? 'Cambios guardados.' })
    return null
  }, [notify])
  return { enviar, ocupado }
}

/** Acción sin formulario: confirma, envía y avisa si falla. */
export function useAccion(recargar: () => unknown) {
  const { confirm, notify } = useDialog()
  const { enviar, ocupado } = useEnvio()
  const ejecutar = async (o: { titulo: string; mensaje: ReactNode; confirmar: string; metodo: 'post' | 'put' | 'delete'; ruta: string; exito?: string; peligro?: boolean }) => {
    if (!(await confirm({ title: o.titulo, message: o.mensaje, confirmLabel: o.confirmar, destructive: o.peligro }))) return false
    const error = await enviar(o.metodo, o.ruta, undefined, o.exito)
    if (error) { notify({ type: 'error', message: error }); return false }
    void recargar()
    return true
  }
  return { ejecutar, ocupado }
}
