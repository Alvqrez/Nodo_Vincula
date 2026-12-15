import { useState } from 'react'
import { Link } from 'react-router'
import { SelectInput } from '@/components/app'
import { useUsuario } from '@/lib/session'
import { Accion, Acciones, Campo, Datos, Ficha, Lista, Pagina, Indicadores, type Opcion } from './comun'

type Totales = {
  totalResidentes: number
  proyectosActivos: number
  reportesPendientes: number
  empresasVinculadas?: number
}
export function Inicio() {
  const { rol, nombre } = useUsuario()
  return (
    <Pagina titulo={'Hola, ' + nombre}>
      <Datos<{ stats?: Totales; data: Totales }> ruta={'/' + rol + '/dashboard'}>
        {(d) => {
          const t = d.stats ?? d.data
          return (
            <Indicadores
              valores={{
                Residentes: t.totalResidentes,
                'Proyectos activos': t.proyectosActivos,
                'Reportes pendientes': t.reportesPendientes,
                ...(t.empresasVinculadas != null ? { Empresas: t.empresasVinculadas } : {}),
              }}
            />
          )
        }}
      </Datos>
      <Acciones>
        {(rol === 'jefe'
          ? [
              ['asignacion', 'Asignar equipo'],
              ['fuentes', 'Validar fuentes'],
              ['administracion', 'Administrar cuentas'],
            ]
          : [
              ['proyectos', 'Ver proyectos'],
              ['revision', 'Revisar entregas'],
            ]
        ).map(([ruta, titulo]) => (
          <Link className="border border-rule-strong px-4 py-3 hover:bg-ink/5" key={ruta} to={'/app/' + ruta}>
            {titulo}
          </Link>
        ))}
      </Acciones>
      {rol === 'jefe' && (
        <Datos<{ entregados: number; pendientes: number }> ruta="/jefe/grafica-reportes">
          {(d) => (
            <Ficha
              titulo="Entrega de reportes"
              detalle={d.entregados + ' entregados · ' + d.pendientes + ' pendientes'}
            >
              <progress
                className="w-full"
                aria-label="Entregados"
                max={Math.max(1, d.entregados + d.pendientes)}
                value={d.entregados}
              />
            </Ficha>
          )}
        </Datos>
      )}
      <Link className="underline" to="/app/calendario">
        Consultar citas del calendario
      </Link>
    </Pagina>
  )
}

type Expediente = Opcion & {
  empresa: string
  proyecto: string
  asesor: string
  reportes: { tipo: string; estado: string; fecha: string }[]
}
export function Seguimiento() {
  return (
    <Pagina titulo="Seguimiento">
      <Datos<{ residentes: Expediente[] }> ruta="/jefe/seguimiento">
        {(d) => (
          <Lista items={d.residentes} texto={(r) => [r.nombre, r.empresa, r.proyecto, r.asesor].join(' ')}>
            {(r) => (
              <Ficha titulo={r.nombre} detalle={[r.proyecto, r.empresa, r.asesor].filter(Boolean).join(' · ')}>
                <ul className="grid gap-2 sm:grid-cols-3 lg:grid-cols-5">
                  {r.reportes.map((t) => (
                    <li key={t.tipo} className="bg-ink/5 p-3">
                      <strong>{t.tipo}</strong>
                      <p>{t.estado}</p>
                      {t.fecha}
                    </li>
                  ))}
                </ul>
                {!r.reportes.length && <p>Sin reportes registrados.</p>}
              </Ficha>
            )}
          </Lista>
        )}
      </Datos>
    </Pagina>
  )
}
type Fuente = Opcion & {
  numControl: string
  estado: string
  tipoFuente: string
  fuenteDeclarada: string
  motivoRechazo: string
  fechaRevision: string
  revisadoPor: string
}
export function Fuentes() {
  return (
    <Pagina titulo="Fuentes de proyecto">
      <Datos<{ fuentes: Fuente[] }> ruta="/jefe/fuentes">
        {({ fuentes }, actualizar) => (
          <Lista items={fuentes} texto={(f) => [f.nombre, f.numControl, f.estado, f.tipoFuente].join(' ')}>
            {(f) => (
              <Ficha
                titulo={f.nombre}
                detalle={[f.numControl, f.tipoFuente, f.estado, f.fechaRevision, f.revisadoPor]
                  .filter(Boolean)
                  .join(' · ')}
              >
                <p>{f.fuenteDeclarada}</p>
                {f.motivoRechazo && <p>{f.motivoRechazo}</p>}
                {f.estado === 'Pendiente' && (
                  <Acciones>
                    {['Validada', 'Rechazada'].map((estado) => (
                      <Accion
                        key={estado}
                        titulo={estado === 'Validada' ? 'Validar fuente' : 'Rechazar fuente'}
                        metodo="put"
                        ruta={'/jefe/fuentes/' + f.id}
                        actualizar={actualizar}
                        confirmacion={f.nombre}
                      >
                        <input type="hidden" name="estado" value={estado} />
                        <Campo nombre="observaciones" label="Observaciones" opcional={estado === 'Validada'} />
                      </Accion>
                    ))}
                  </Acciones>
                )}
              </Ficha>
            )}
          </Lista>
        )}
      </Datos>
    </Pagina>
  )
}

type Estadistica = {
  periodos: { periodo: string }[]
  periodoSeleccionado: string
  estadisticas: { totalResidentes: number; totalEmpresas: number; proyectosActivos: number } | null
  empresasPeriodo: (Opcion & { residentes: number })[]
  alumnosPorProyecto: { id: string; titulo: string; alumnos: number }[]
}
export function Estadisticas() {
  const [periodo, setPeriodo] = useState('')
  return (
    <Pagina titulo="Estadísticas por período">
      <Datos<Estadistica> ruta={'/jefe/estadisticas-por-periodo?periodo=' + encodeURIComponent(periodo)}>
        {(d) =>
          d.estadisticas ? (
            <>
              <SelectInput
                aria-label="Período"
                value={d.periodoSeleccionado}
                onChange={(e) => setPeriodo(e.target.value)}
              >
                {d.periodos.map((p) => (
                  <option key={p.periodo}>{p.periodo}</option>
                ))}
              </SelectInput>
              <Indicadores
                valores={{
                  Residentes: d.estadisticas.totalResidentes,
                  Empresas: d.estadisticas.totalEmpresas,
                  'Proyectos activos': d.estadisticas.proyectosActivos,
                }}
              />
              <Datos<{ cumplimiento: (Opcion & { porcentaje_cumplimiento: number })[] }>
                ruta={'/jefe/porcentaje-cumplimiento?periodo=' + encodeURIComponent(d.periodoSeleccionado)}
              >
                {(c) => (
                  <div>
                    {d.empresasPeriodo.map((e) => {
                      const porcentaje = c.cumplimiento.find((x) => x.id === e.id)?.porcentaje_cumplimiento
                      return (
                        <Ficha key={e.id} titulo={e.nombre} detalle={e.residentes + ' residentes'}>
                          {porcentaje == null ? (
                            'Sin reportes'
                          ) : (
                            <label>
                              Entregas: {porcentaje}%<progress className="w-full" max={100} value={porcentaje} />
                            </label>
                          )}
                        </Ficha>
                      )
                    })}
                  </div>
                )}
              </Datos>
              <h2 className="text-xl font-semibold">Residentes por proyecto</h2>
              <ul>
                {d.alumnosPorProyecto.map((p) => (
                  <li key={p.id}>
                    {p.titulo} · {p.alumnos}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p>Aún no hay proyectos con período asignado.</p>
          )
        }
      </Datos>
    </Pagina>
  )
}
