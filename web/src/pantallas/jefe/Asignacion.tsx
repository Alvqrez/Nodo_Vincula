/** Une a un residente con un proyecto y sus asesores, con un resumen siempre a la vista. */

import { useEffect, useId, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Check, UserCheck, UserPlus } from '@phosphor-icons/react'
import { Button } from '@/components/ui'
import { EmptyState, Field, PageHeader, Section, SelectInput, SkeletonRows, TextArea, TextInput } from '@/components/app'
import { Buscador, Cargado, coincide, Filtros, plural, useEnvio, type Opcion } from '../gestion/comun'
import { useAsignables, useEmpresas, usePeriodos, type Asignables, type AsesorLibre } from './datos'

const VACIO = { nombre: '', empresa: '', periodo: '', descripcion: '' }

export default function Asignacion() {
  const datos = useAsignables()
  return (
    <div className="grid min-w-0 gap-8">
      <PageHeader title="Asignación"
        summary={datos.dato ? (datos.dato.residentes.length ? `${plural(datos.dato.residentes.length, 'residente espera', 'residentes esperan')} asesor y proyecto.` : 'Todos los residentes activos tienen asesor.') : undefined} />
      <Cargado de={datos} esqueleto={<SkeletonRows rows={7} />}>
        {(d) => d.residentes.length ? <Mesa d={d} recargar={datos.recargar} /> : (
          <EmptyState icon={UserCheck} title="No hay residentes por asignar" action={<Link to="/app/administracion" className="inline-flex min-h-11 items-center border border-rule-strong px-3.5 text-[15.5px] font-medium hover:bg-ink/5">Ir a Administración</Link>}>
            Registra una cuenta nueva para asignarle un proyecto.
          </EmptyState>
        )}
      </Cargado>
    </div>
  )
}

function Mesa({ d, recargar }: { d: Asignables; recargar: () => Promise<void> }) {
  const [params, setParams] = useSearchParams()
  const empresas = useEmpresas()
  const periodos = usePeriodos()
  const { enviar, ocupado } = useEnvio()
  const [residente, setResidente] = useState('')
  const [modo, setModo] = useState<'existente' | 'nuevo'>(d.proyectos.length ? 'existente' : 'nuevo')
  const [proyecto, setProyecto] = useState(params.get('proyecto') ?? '')
  const [nuevo, setNuevo] = useState(VACIO)
  const [asesor, setAsesor] = useState('')
  const [apoyo, setApoyo] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)

  const activo = periodos.dato?.periodos.find((p) => p.estado === 'activo')?.id
  useEffect(() => { if (activo) setNuevo((v) => (v.periodo ? v : { ...v, periodo: activo })) }, [activo])

  // Si otra persona asignó algo mientras tanto, la elección deja de existir y se descarta.
  const r = d.residentes.find((x) => x.id === residente)
  const p = d.proyectos.find((x) => x.id === proyecto)
  const a = d.asesores.find((x) => x.id === asesor && x.residentes < x.cupo)
  const ayudantes = d.asesores.filter((x) => apoyo.includes(x.id) && x.id !== asesor)
  const empresa = empresas.dato?.empresas.find((e) => e.id === nuevo.empresa)
  const tieneProyecto = modo === 'existente' ? !!p : !!nuevo.nombre.trim() && !!empresa
  const falta = !r ? 'Elige un residente.' : !tieneProyecto ? (modo === 'existente' ? 'Elige un proyecto.' : 'Escribe el título y elige la empresa.') : !a ? 'Elige un asesor principal.' : null

  const asignar = async () => {
    if (falta || !r || !a) return
    setError(null)
    const fallo = await enviar('post', '/jefe/asignacion', {
      residentesIds: [r.id], asesorIds: [a.id, ...ayudantes.map((x) => x.id)],
      ...(modo === 'existente' ? { proyectoId: p!.id }
        : { proyectoNombre: nuevo.nombre.trim(), empresaId: nuevo.empresa, periodo: nuevo.periodo || null, descripcion: nuevo.descripcion.trim() || null }),
    }, `${r.nombre} ya tiene asesor y proyecto.`)
    if (fallo) { setError(fallo); void recargar(); return }
    setResidente(''); setProyecto(''); setAsesor(''); setApoyo([]); setNuevo({ ...VACIO, periodo: nuevo.periodo })
    setParams({}, { replace: true })
    await recargar()
    window.scrollTo({ top: 0 })
  }

  return (
    <div className="grid min-w-0 gap-10 xl:grid-cols-[minmax(0,1.7fr)_minmax(300px,1fr)] xl:items-start">
      <div className="grid min-w-0 gap-10">
        <Section title="1. Residente">
          <Lista nombre="Residente" buscar="Buscar por nombre o número de control" valor={residente} onChange={setResidente}
            opciones={d.residentes.map((x) => ({ id: x.id, titulo: x.nombre, nota: [x.matricula, x.carrera].filter(Boolean).join(' · ') }))} />
        </Section>

        <Section title="2. Proyecto">
          <Filtros label="Origen del proyecto" value={modo} onChange={setModo} options={[{ id: 'existente', label: 'Ya registrado', count: d.proyectos.length }, { id: 'nuevo', label: 'Crear uno nuevo' }]} />
          {modo === 'nuevo' ? (
            <NuevoProyecto v={nuevo} onChange={setNuevo} empresas={empresas.dato?.empresas.filter((e) => e.status !== 'Inactiva').map((e) => ({ id: e.id, nombre: e.name })) ?? []} periodos={periodos.dato?.periodos.filter((x) => x.estado !== 'cerrado') ?? []} />
          ) : d.proyectos.length ? (
            <Lista nombre="Proyecto" buscar="Buscar proyecto o empresa" valor={proyecto} onChange={setProyecto} opciones={d.proyectos.map((x) => ({ id: x.id, titulo: x.nombre, nota: x.empresa_nombre ?? 'Sin empresa' }))} />
          ) : <p className="text-[15.5px] text-ink-2">Todos los proyectos registrados ya tienen residente. Crea uno nuevo para continuar.</p>}
        </Section>

        <Section title="3. Asesores">
          <Lista nombre="Asesor principal" valor={asesor} onChange={setAsesor} buscar="Buscar asesor o departamento"
            opciones={d.asesores.map((x) => ({ id: x.id, titulo: x.nombre, nota: x.departamento ?? 'Sin departamento', lado: <Cupo a={x} />, lleno: x.residentes >= x.cupo }))} />
          {d.asesores.some((x) => x.residentes >= x.cupo) && (
            <p className="text-[14.5px] text-ink-2">Para asignar a alguien con cupo lleno, <Link to="/app/administracion?v=asesores" className="underline underline-offset-4 hover:text-ink">amplíalo en Administración</Link>.</p>
          )}
          {a && d.asesores.length > 1 && (
            <div role="group" aria-label="Asesores de apoyo" className="grid gap-2 border-t border-rule pt-4">
              <p className="text-[15.5px] font-medium">Asesores de apoyo (opcional)<span className="block text-[14.5px] font-normal text-ink-2">Pueden revisar entregas y no ocupan lugar en su cupo.</span></p>
              {d.asesores.filter((x) => x.id !== asesor).map((x) => (
                <label key={x.id} className="flex min-h-11 cursor-pointer items-center gap-3 px-3 text-[16px] hover:bg-ink/[.035]">
                  <input type="checkbox" className="size-5 accent-[var(--color-ink)]" checked={apoyo.includes(x.id)} onChange={(e) => setApoyo((v) => e.target.checked ? [...v, x.id] : v.filter((i) => i !== x.id))} />{x.nombre}
                </label>
              ))}
            </div>
          )}
        </Section>
      </div>

      <aside aria-label="Resumen de la asignación" className="min-w-0 xl:sticky xl:top-24">
        <Section title="Resumen">
          <dl className="grid gap-5">
            <Dato k="Residente" v={r?.nombre} nota={r?.matricula} />
            <Dato k="Proyecto" v={modo === 'existente' ? p?.nombre : nuevo.nombre.trim()} nota={modo === 'existente' ? p?.empresa_nombre : empresa?.name} />
            <Dato k="Asesor principal" v={a?.nombre} nota={a && `Quedará con ${a.residentes + 1} de ${a.cupo} residentes`} />
            {ayudantes.length > 0 && <Dato k="Apoyo" v={ayudantes.map((x) => x.nombre).join(', ')} />}
          </dl>
          {error && <p role="alert" className="text-[15px] text-bad">{error}</p>}
          <div className="grid gap-3 border-t border-rule pt-5">
            <Button variant="signal" icon={UserPlus} onClick={() => void asignar()} disabled={!!falta || ocupado} className="w-full justify-between">{ocupado ? 'Asignando' : 'Asignar'}</Button>
            <p className="text-[14.5px] text-ink-2" aria-live="polite">{falta ?? 'Se abrirán sus cinco reportes y avisaremos a todo el equipo.'}</p>
          </div>
        </Section>
      </aside>
    </div>
  )
}

const Dato = ({ k, v, nota }: { k: string; v?: string | null; nota?: string | null }) => (
  <div className="grid gap-0.5">
    <dt className="text-[14px] text-ink-2">{k}</dt>
    <dd className={`break-words text-[17px] font-medium leading-snug ${v ? '' : 'text-ink-3'}`}>{v || 'Sin elegir'}{v && nota && <span className="block text-[14.5px] font-normal text-ink-2">{nota}</span>}</dd>
  </div>
)

function Cupo({ a }: { a: AsesorLibre }) {
  const lleno = a.residentes >= a.cupo
  return (
    <span className={`grid justify-items-end gap-1.5 text-right text-[14px] ${lleno ? 'text-bad' : 'text-ink-2'}`}>
      <span>{lleno && <span className="block sm:inline">Cupo lleno </span>}{a.residentes} de {a.cupo}</span>
      <span aria-hidden="true" className="h-1.5 w-16 bg-ink/10 sm:w-20"><span className={`block h-full origin-left ${lleno ? 'bg-bad' : 'bg-ink'}`} style={{ transform: `scaleX(${Math.min(1, a.residentes / Math.max(1, a.cupo))})` }} /></span>
    </span>
  )
}

/** Lista de una sola elección. El buscador aparece cuando hay suficientes opciones. */
function Lista({ nombre, opciones, valor, onChange, buscar }: {
  nombre: string; valor: string; onChange: (id: string) => void; buscar: string
  opciones: { id: string; titulo: string; nota?: string; lado?: ReactNode; lleno?: boolean }[]
}) {
  const grupo = useId()
  const [busca, setBusca] = useState('')
  const visibles = opciones.filter((o) => coincide(busca, o.titulo, o.nota))
  return (
    <div className="grid min-w-0 gap-3">
      {opciones.length > 6 && <Buscador value={busca} onChange={setBusca} label={buscar} />}
      <div role="radiogroup" aria-label={nombre} className="max-h-[340px] -my-1 divide-y divide-rule overflow-y-auto">
        {visibles.map((o) => {
          const on = o.id === valor
          return (
            <label key={o.id} className={`relative grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3.5 px-3 py-3 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-2 has-[:focus-visible]:outline-signal ${o.lleno ? 'cursor-not-allowed' : 'cursor-pointer hover:bg-ink/[.035]'} ${on ? 'bg-ink/[.05]' : ''}`}>
              <input type="radio" name={grupo} value={o.id} checked={on} disabled={o.lleno} onChange={() => onChange(o.id)} className="sr-only" />
              <span aria-hidden="true" className={`grid size-6 place-items-center border transition-colors ${on ? 'border-signal bg-signal text-on-signal' : o.lleno ? 'border-rule bg-tray' : 'border-rule-strong'}`}>{on && <Check size={14} weight="bold" />}</span>
              <span className="min-w-0">
                <span className={`block break-words text-[16px] font-medium leading-snug ${o.lleno ? 'text-ink-2' : ''}`}>{o.titulo}</span>
                {o.nota && <span className="block break-words text-[14.5px] text-ink-2">{o.nota}</span>}
              </span>
              {o.lado}
            </label>
          )
        })}
        {!visibles.length && <p className="px-3 py-5 text-[15.5px] text-ink-2">{busca ? `Nada coincide con “${busca}”.` : 'No hay opciones disponibles.'}</p>}
      </div>
    </div>
  )
}

function NuevoProyecto({ v, onChange, empresas, periodos }: { v: typeof VACIO; onChange: (v: typeof VACIO) => void; empresas: Opcion[]; periodos: Opcion[] }) {
  const id = useId()
  const campo = (k: keyof typeof VACIO) => ({ id: `${id}-${k}`, value: v[k], onChange: (e: { target: { value: string } }) => onChange({ ...v, [k]: e.target.value }) })
  return (
    <div className="grid items-start gap-5 sm:grid-cols-2">
      <div className="sm:col-span-2"><Field label="Título" htmlFor={`${id}-nombre`}><TextInput {...campo('nombre')} maxLength={200} /></Field></div>
      <Field label="Empresa" htmlFor={`${id}-empresa`}>
        <SelectInput {...campo('empresa')}><option value="">Elige una empresa</option>{empresas.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}</SelectInput>
      </Field>
      <Field label="Período" htmlFor={`${id}-periodo`} help="Define las fechas límite de los reportes">
        <SelectInput {...campo('periodo')}><option value="">Sin período</option>{periodos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</SelectInput>
      </Field>
      <div className="sm:col-span-2"><Field label="Descripción (opcional)" htmlFor={`${id}-descripcion`}><TextArea {...campo('descripcion')} rows={3} /></Field></div>
    </div>
  )
}
