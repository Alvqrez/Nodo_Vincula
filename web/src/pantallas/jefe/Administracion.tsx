/** Administra las cuentas de residentes y asesores, y los períodos con sus fechas límite. */

import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { CalendarPlus, Plus, UsersThree } from '@phosphor-icons/react'
import { Button, Seal, type Tone } from '@/components/ui'
import { EmptyState, fechaCorta, MiniButton, PageHeader, SelectInput, Sheet, Skeleton, SkeletonRows } from '@/components/app'
import { useDialog } from '@/lib/dialog'
import { Datos } from '../compartidas/piezas'
import {
  Buscador, Campo, Cargado, coincide, FilaBoton, Filtros, Formulario, NOMBRE_REPORTE, Persona, plural, SinResultados, TIPOS, useAccion, useDatos, useEnvio,
  type Opcion,
} from '../gestion/comun'
import { useEmpresas, usePeriodos, type Periodo } from './datos'

type Vista = 'residentes' | 'asesores' | 'periodos'
const CREAR: Record<Vista, string> = { residentes: 'Registrar residente', asesores: 'Registrar asesor', periodos: 'Crear período' }
type Crear = { crear: boolean; cerrar: () => void }

export default function Administracion() {
  const [params, setParams] = useSearchParams()
  const v = params.get('v')
  const vista: Vista = v === 'asesores' || v === 'periodos' ? v : 'residentes'
  const [crear, setCrear] = useState(false)
  const Panel = vista === 'residentes' ? Residentes : vista === 'asesores' ? Asesores : Periodos
  return (
    <div className="grid min-w-0 gap-8">
      <PageHeader title="Administración" summary="Cuentas, cupos y fechas límite de cada período." actions={<Button icon={Plus} onClick={() => setCrear(true)}>{CREAR[vista]}</Button>} />
      <Filtros<Vista> label="Sección" value={vista} onChange={(x) => setParams({ v: x }, { replace: true })}
        options={[{ id: 'residentes', label: 'Residentes' }, { id: 'asesores', label: 'Asesores' }, { id: 'periodos', label: 'Períodos' }]} />
      <Panel crear={crear} cerrar={() => setCrear(false)} />
    </div>
  )
}

/* ── Cuentas ── */
const CamposCuenta = () => (
  <>
    <div className="grid items-start gap-5 sm:grid-cols-2"><Campo nombre="nombre" label="Nombre" maxLength={100} /><Campo nombre="apellidos" label="Apellidos" maxLength={100} /></div>
    <Campo nombre="correo" label="Correo" tipo="email" maxLength={150} />
    <Campo nombre="password" label="Contraseña inicial" tipo="password" minLength={8} ayuda="Mínimo 8 caracteres. Compártela en privado." />
  </>
)

type Residente = Opcion & {
  correo: string; num_control: string | null; carrera: string | null; semestre: number | null; estado: 'activo' | 'completado' | 'baja'
  asesor_nombre: string | null; empresa_nombre: string | null; proyecto_titulo: string | null
}
const ESTADO_RES: Record<Residente['estado'], { label: string; tone: Tone }> = { activo: { label: 'Activo', tone: 'ok' }, completado: { label: 'Completado', tone: 'neutral' }, baja: { label: 'Baja', tone: 'bad' } }

function Residentes({ crear, cerrar }: Crear) {
  const consulta = useDatos<{ residentes: Residente[] }>('/jefe/admin/residentes')
  const [busca, setBusca] = useState('')
  const [id, setId] = useState<string | null>(null)
  const [editar, setEditar] = useState(false)
  const r = consulta.dato?.residentes.find((x) => x.id === id)
  const recargar = () => void consulta.recargar()
  return (
    <>
      <Cargado de={consulta} esqueleto={<SkeletonRows rows={7} />}>
        {({ residentes }) => {
          if (!residentes.length) return <EmptyState icon={UsersThree} title="Sin residentes registrados">Registra la primera cuenta para poder asignarle proyecto.</EmptyState>
          // Quien tiene varios proyectos llega en varias filas: se muestra una vez.
          const lista = [...new Map(residentes.map((x) => [x.id, x])).values()].filter((x) => coincide(busca, x.nombre, x.correo, x.num_control, x.carrera))
          return (
            <div className="grid min-w-0 gap-5">
              <Buscador value={busca} onChange={setBusca} label="Buscar nombre, correo o número de control" className="max-w-[480px]" />
              {!lista.length ? <SinResultados busca={busca} onLimpiar={() => setBusca('')} /> : (
                <ul className="divide-y divide-rule border-y border-rule">
                  {lista.map((x) => (
                    <li key={x.id}>
                      <FilaBoton onClick={() => { setId(x.id); setEditar(false) }}>
                        <span className="grid min-w-0 gap-x-6 gap-y-2 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_7rem] md:items-center">
                          <Persona nombre={x.nombre} detalle={[x.num_control, x.carrera].filter(Boolean).join(' · ')} />
                          <span className="pl-[52px] text-[15px] text-ink-2 md:pl-0">{x.asesor_nombre ? `Asesor: ${x.asesor_nombre}` : 'Sin asesor'}</span>
                          <Seal tone={ESTADO_RES[x.estado].tone} className="pl-[52px] md:pl-0">{ESTADO_RES[x.estado].label}</Seal>
                        </span>
                      </FilaBoton>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )
        }}
      </Cargado>
      <Sheet open={!!r && !editar} onClose={() => setId(null)} title={r?.nombre ?? ''} wide>
        {r && (
          <div className="grid gap-6">
            <Datos items={[
              { k: 'Correo', v: r.correo }, { k: 'Control', v: r.num_control ?? 'Sin registrar' },
              { k: 'Carrera', v: [r.carrera ?? 'Sin registrar', r.semestre && `semestre ${r.semestre}`].filter(Boolean).join(', ') },
              { k: 'Proyecto', v: r.proyecto_titulo ?? 'Sin proyecto' }, { k: 'Empresa', v: r.empresa_nombre ?? 'Sin empresa' }, { k: 'Asesor', v: r.asesor_nombre ?? 'Sin asesor' },
            ]} />
            <div><MiniButton onClick={() => setEditar(true)}>Editar</MiniButton></div>
          </div>
        )}
      </Sheet>
      {r && (
        <Formulario abierto={editar} onClose={() => setEditar(false)} titulo={`Editar a ${r.nombre}`} metodo="put" ruta={`/jefe/admin/residentes/${encodeURIComponent(r.id)}`} alGuardar={recargar}>
          <Campo nombre="carrera" label="Carrera" valor={r.carrera} maxLength={100} />
          <Campo nombre="semestre" label="Semestre" tipo="number" min={1} max={20} valor={r.semestre} opcional />
          <Campo nombre="estado" label="Estado" valor={r.estado} opciones={Object.entries(ESTADO_RES).map(([x, e]) => ({ id: x, nombre: e.label }))} ayuda="Solo los activos aparecen en Seguimiento y ocupan cupo." />
        </Formulario>
      )}
      <Formulario abierto={crear} onClose={cerrar} titulo="Registrar residente" ruta="/jefe/registrar-usuario" boton="Registrar" preparar={(v) => ({ ...v, rol: 'residente' })} alGuardar={recargar} ancho>
        <CamposCuenta />
        <div className="grid items-start gap-5 sm:grid-cols-2"><Campo nombre="numControl" label="Número de control" maxLength={20} /><Campo nombre="semestre" label="Semestre" tipo="number" min={1} max={20} opcional /></div>
        <Campo nombre="carrera" label="Carrera" maxLength={100} />
      </Formulario>
    </>
  )
}

type Asesor = Opcion & { correo: string; activo: number; departamento: string | null; num_empleado: string | null; max_residentes: number | null; residentes: number; proyectos_activos: number }

function Asesores({ crear, cerrar }: Crear) {
  const consulta = useDatos<{ asesores: Asesor[] }>('/jefe/admin/asesores')
  const [busca, setBusca] = useState('')
  const [id, setId] = useState<string | null>(null)
  const [editar, setEditar] = useState(false)
  const { ejecutar, ocupado } = useAccion(consulta.recargar)
  const a = consulta.dato?.asesores.find((x) => x.id === id)
  const recargar = () => void consulta.recargar()
  const cambiarAcceso = (x: Asesor) => ejecutar({
    titulo: `${x.activo ? 'Desactivar' : 'Activar'} a ${x.nombre}`, confirmar: x.activo ? 'Desactivar' : 'Activar', peligro: !!x.activo, metodo: 'put', ruta: `/jefe/admin/asesores/${encodeURIComponent(x.id)}/toggle`,
    mensaje: x.activo ? `No podrá entrar ni recibir residentes nuevos.${x.residentes ? ` Conserva ${plural(x.residentes, 'residente', 'residentes')} hasta que les cambies el asesor.` : ''}` : 'Podrá volver a entrar con su cuenta.',
    exito: x.activo ? 'Cuenta desactivada.' : 'Cuenta activada.',
  })
  return (
    <>
      <Cargado de={consulta} esqueleto={<SkeletonRows rows={5} />}>
        {({ asesores }) => {
          if (!asesores.length) return <EmptyState icon={UsersThree} title="Sin asesores registrados">Registra al primero para poder asignarle residentes.</EmptyState>
          const lista = asesores.filter((x) => coincide(busca, x.nombre, x.correo, x.departamento))
          return (
            <div className="grid min-w-0 gap-5">
              {asesores.length > 5 && <Buscador value={busca} onChange={setBusca} label="Buscar asesor o departamento" className="max-w-[480px]" />}
              {!lista.length ? <SinResultados busca={busca} onLimpiar={() => setBusca('')} /> : (
                <ul className="divide-y divide-rule border-y border-rule">
                  {lista.map((x) => {
                    const cupo = x.max_residentes ?? 10, lleno = x.residentes >= cupo
                    return (
                      <li key={x.id}>
                        <FilaBoton onClick={() => { setId(x.id); setEditar(false) }}>
                          <span className="grid min-w-0 gap-x-6 gap-y-2 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_7rem] md:items-center">
                            <Persona nombre={x.nombre} detalle={x.departamento ?? 'Sin departamento'} />
                            <span className={`pl-[52px] text-[15px] md:pl-0 ${lleno ? 'text-bad' : 'text-ink-2'}`}>{lleno ? 'Cupo lleno, ' : ''}{x.residentes} de {cupo} residentes</span>
                            <Seal tone={x.activo ? 'ok' : 'neutral'} className="pl-[52px] md:pl-0">{x.activo ? 'Activo' : 'Sin acceso'}</Seal>
                          </span>
                        </FilaBoton>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          )
        }}
      </Cargado>
      <Sheet open={!!a && !editar} onClose={() => setId(null)} title={a?.nombre ?? ''} wide>
        {a && (
          <div className="grid gap-6">
            <Datos items={[
              { k: 'Correo', v: a.correo }, { k: 'Departamento', v: a.departamento ?? 'Sin registrar' }, { k: 'Empleado', v: a.num_empleado ?? 'Sin registrar' },
              { k: 'Cupo', v: `${a.residentes} de ${a.max_residentes ?? 10} residentes` }, { k: 'Proyectos', v: `${a.proyectos_activos} en curso` },
            ]} />
            <div className="flex flex-wrap justify-between gap-2">
              <MiniButton onClick={() => setEditar(true)}>Editar datos y cupo</MiniButton>
              <MiniButton variant={a.activo ? 'danger' : 'ghost'} disabled={ocupado} onClick={() => void cambiarAcceso(a)}>{a.activo ? 'Desactivar cuenta' : 'Activar cuenta'}</MiniButton>
            </div>
          </div>
        )}
      </Sheet>
      {a && (
        <Formulario abierto={editar} onClose={() => setEditar(false)} titulo={`Editar a ${a.nombre}`} metodo="put" ruta={`/jefe/admin/asesores/${encodeURIComponent(a.id)}`} alGuardar={recargar}>
          <Campo nombre="departamento" label="Departamento" valor={a.departamento} maxLength={100} />
          <Campo nombre="num_empleado" label="Número de empleado" valor={a.num_empleado} opcional maxLength={30} />
          <Campo nombre="max_residentes" label="Cupo de residentes" tipo="number" min={1} max={100} valor={a.max_residentes ?? 10} ayuda="Al llenarse, no se le pueden asignar más." />
        </Formulario>
      )}
      <Formulario abierto={crear} onClose={cerrar} titulo="Registrar asesor" ruta="/jefe/registrar-usuario" boton="Registrar" preparar={(v) => ({ ...v, rol: 'asesor' })} alGuardar={recargar} ancho>
        <CamposCuenta />
        <div className="grid items-start gap-5 sm:grid-cols-2"><Campo nombre="departamento" label="Departamento" maxLength={100} /><Campo nombre="numEmpleado" label="Número de empleado" opcional maxLength={30} /></div>
      </Formulario>
    </>
  )
}

/* ── Períodos ── */
const ESTADO_PER: Record<Periodo['estado'], { label: string; tone: Tone }> = { activo: { label: 'Activo', tone: 'ok' }, planificado: { label: 'Planificado', tone: 'warn' }, cerrado: { label: 'Cerrado', tone: 'neutral' } }

const CamposPeriodo = ({ p }: { p?: Periodo }) => (
  <>
    <div className="grid items-start gap-5 sm:grid-cols-2">
      <Campo nombre="nombre" label="Nombre" valor={p?.nombre} ayuda="Por ejemplo, Ene-Jun 2027" maxLength={100} />
      <Campo nombre="estado" label="Estado" valor={p?.estado ?? 'planificado'} opciones={Object.entries(ESTADO_PER).map(([id, e]) => ({ id, nombre: e.label }))} />
      <Campo nombre="fecha_inicio" label="Inicio" tipo="date" valor={p?.fecha_inicio} />
      <Campo nombre="fecha_fin" label="Fin" tipo="date" valor={p?.fecha_fin} />
    </div>
    <Campo nombre="descripcion" label="Descripción" valor={p?.descripcion} opcional />
    <div role="group" aria-label="Fechas límite de los reportes" className="grid gap-5 border-t border-rule pt-5">
      <p className="text-[16px] font-semibold">Fechas límite de los reportes<span className="block text-[14.5px] font-normal text-ink-2">En orden y dentro del período. Al guardar se actualizan los reportes sin entregar.</span></p>
      <div className="grid items-start gap-5 sm:grid-cols-2">{TIPOS.map((t) => <Campo key={t} nombre={`fecha_${t}`} label={NOMBRE_REPORTE[t]} tipo="date" valor={p?.[`fecha_${t}`]} opcional />)}</div>
    </div>
  </>
)

function Periodos({ crear, cerrar }: Crear) {
  const consulta = usePeriodos()
  const [id, setId] = useState<string | null>(null)
  const [editar, setEditar] = useState(false)
  const { ejecutar } = useAccion(consulta.recargar)
  const p = consulta.dato?.periodos.find((x) => x.id === id)
  const recargar = () => void consulta.recargar()
  const eliminar = async (x: Periodo) => {
    if (await ejecutar({
      titulo: `Eliminar ${x.nombre}`, confirmar: 'Eliminar período', peligro: true, metodo: 'delete', ruta: `/jefe/periodos/${encodeURIComponent(x.id)}`, exito: 'Período eliminado.',
      mensaje: 'Los reportes conservan sus fechas. No se puede deshacer.',
    })) setId(null)
  }
  return (
    <>
      <Cargado de={consulta} esqueleto={<SkeletonRows rows={3} />}>
        {({ periodos }) => !periodos.length ? <EmptyState icon={CalendarPlus} title="Sin períodos">Crea uno para definir las fechas límite de los reportes.</EmptyState> : (
          <ul className="divide-y divide-rule border-y border-rule">
            {periodos.map((x) => {
              const faltan = TIPOS.filter((t) => !x[`fecha_${t}`]).length
              return (
                <li key={x.id}>
                  <FilaBoton onClick={() => { setId(x.id); setEditar(false) }}>
                    <span className="grid min-w-0 gap-x-6 gap-y-1.5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,1fr)_7rem] md:items-center">
                      <span className="text-[17px] font-medium">{x.nombre}</span>
                      <span className="text-[15px] text-ink-2">{fechaCorta(x.fecha_inicio)} al {fechaCorta(x.fecha_fin)}</span>
                      <span className={`text-[15px] ${faltan && x.estado !== 'cerrado' ? 'text-warn' : 'text-ink-2'}`}>{!faltan ? 'Fechas límite completas' : faltan === 5 ? 'Sin fechas límite' : `Faltan ${plural(faltan, 'fecha límite', 'fechas límite')}`}</span>
                      <Seal tone={ESTADO_PER[x.estado].tone}>{ESTADO_PER[x.estado].label}</Seal>
                    </span>
                  </FilaBoton>
                </li>
              )
            })}
          </ul>
        )}
      </Cargado>
      <Sheet open={!!p && !editar} onClose={() => setId(null)} title={p?.nombre ?? ''} wide>
        {p && (
          <div className="grid gap-6">
            <Datos items={[{ k: 'Duración', v: `${fechaCorta(p.fecha_inicio)} al ${fechaCorta(p.fecha_fin)}` }, ...TIPOS.map((t) => ({ k: NOMBRE_REPORTE[t], v: fechaCorta(p[`fecha_${t}`]) ?? 'Sin fecha límite' }))]} />
            <Participantes periodo={p} recargar={recargar} />
            <div className="flex flex-wrap justify-between gap-2">
              <MiniButton onClick={() => setEditar(true)}>Editar período</MiniButton>
              <MiniButton variant="danger" onClick={() => void eliminar(p)}>Eliminar</MiniButton>
            </div>
          </div>
        )}
      </Sheet>
      {p && <Formulario abierto={editar} onClose={() => setEditar(false)} titulo={`Editar ${p.nombre}`} metodo="put" ruta={`/jefe/periodos/${encodeURIComponent(p.id)}`} alGuardar={recargar} ancho><CamposPeriodo p={p} /></Formulario>}
      <Formulario abierto={crear} onClose={cerrar} titulo="Crear período" ruta="/jefe/periodos" boton="Crear período" alGuardar={recargar} ancho><CamposPeriodo /></Formulario>
    </>
  )
}

function Participantes({ periodo, recargar }: { periodo: Periodo; recargar: () => void }) {
  const ruta = `/jefe/periodos/${encodeURIComponent(periodo.id)}/empresas`
  const datos = useDatos<{ empresas: Opcion[] }>(ruta)
  const todas = useEmpresas()
  const { enviar, ocupado } = useEnvio()
  const { notify } = useDialog()
  const [nueva, setNueva] = useState('')
  const cambiar = async (metodo: 'post' | 'delete', empresa: string) => {
    const error = metodo === 'post' ? await enviar('post', ruta, { empresa_id: empresa }, 'Empresa agregada al período.')
      : await enviar('delete', `${ruta}/${encodeURIComponent(empresa)}`, undefined, 'Empresa quitada del período.')
    if (error) notify({ type: 'error', message: error })
    else setNueva('')
    void datos.recargar()
    recargar()
  }
  return (
    <section className="grid gap-3">
      <h3 className="text-[16px] font-semibold">Empresas participantes</h3>
      <Cargado de={datos} esqueleto={<Skeleton className="h-12" />}>
        {({ empresas }) => {
          const libres = todas.dato?.empresas.filter((e) => !empresas.some((x) => x.id === e.id)) ?? []
          return (
            <>
              {empresas.length ? (
                <ul className="divide-y divide-rule">
                  {empresas.map((e) => (
                    <li key={e.id} className="flex items-center justify-between gap-3 py-1">
                      <span className="min-w-0 break-words text-[16px]">{e.nombre}</span>
                      <button type="button" disabled={ocupado} aria-label={`Quitar ${e.nombre}`} onClick={() => void cambiar('delete', e.id)} className="min-h-11 px-2 text-[15px] text-ink-2 underline-offset-4 hover:text-bad hover:underline">Quitar</button>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-[15.5px] text-ink-2">Ninguna por ahora.</p>}
              {libres.length > 0 && (
                <div className="flex gap-2">
                  <SelectInput aria-label="Empresa por agregar" value={nueva} onChange={(e) => setNueva(e.target.value)} className="min-w-0"><option value="">Elige una empresa</option>{libres.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</SelectInput>
                  <MiniButton variant="ghost" disabled={!nueva || ocupado} onClick={() => void cambiar('post', nueva)}>Agregar</MiniButton>
                </div>
              )}
            </>
          )
        }}
      </Cargado>
    </section>
  )
}
