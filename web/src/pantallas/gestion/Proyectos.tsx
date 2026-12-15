import { Accion, Acciones, Campo, Datos, Ficha, Lista, Pagina, type Opcion } from './comun'

type Empresa = {
  id: string
  name: string
  sector: string
  ciudad: string
  status: string
  convenio: string
  contactoNombre: string
  contactoEmail: string
  contactoTel: string
  residentes: number
}
type Proyecto = {
  id: string
  title: string
  company: string
  phase: string
  priority: string
  tags: string
  asesor: string
  residente: string
  solicitud_avance: number
}
type Asignables = {
  proyectos: (Opcion & { empresa_nombre: string })[]
  asesores: (Opcion & { activos: number })[]
  residentes: (Opcion & { matricula: string })[]
}

function EmpresaForm({ empresa: e }: { empresa?: Empresa }) {
  return (
    <>
      <Campo nombre="name" label="Razón social" valor={e?.name} />
      <Campo nombre="sector" label="Sector" valor={e?.sector} opcional />
      <Campo nombre="ciudad" label="Ciudad" valor={e?.ciudad} opcional />
      <Campo
        nombre="status"
        label="Estado"
        opciones={['Nueva', 'Activa', 'Por Vencer', 'Inactiva']}
        valor={e?.status ?? 'Nueva'}
      />
      <Campo nombre="convenio" label="Vencimiento del convenio" tipo="date" valor={e?.convenio} opcional />
      <Campo nombre="contactoNombre" label="Contacto" valor={e?.contactoNombre} opcional />
      <Campo nombre="contactoEmail" label="Correo" tipo="email" valor={e?.contactoEmail} opcional />
      <Campo nombre="contactoTel" label="Teléfono" tipo="tel" valor={e?.contactoTel} opcional />
    </>
  )
}

export function Empresas() {
  return (
    <Pagina titulo="Empresas">
      <Datos<{ empresas: Empresa[] }> ruta="/jefe/empresas">
        {({ empresas }, actualizar) => (
          <>
            <Acciones>
              <Accion titulo="Registrar empresa" ruta="/jefe/empresas" actualizar={actualizar}>
                <EmpresaForm />
              </Accion>
            </Acciones>
            <Lista items={empresas} texto={(e) => [e.name, e.sector, e.ciudad, e.status].join(' ')}>
              {(e) => (
                <Ficha
                  titulo={e.name}
                  detalle={[
                    e.status,
                    e.sector,
                    e.ciudad,
                    e.convenio && 'Convenio hasta ' + e.convenio.slice(0, 10),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                >
                  <p>{[e.contactoNombre, e.contactoEmail, e.contactoTel].filter(Boolean).join(' · ')}</p>
                  {Number(e.residentes) > 0 && (
                    <details>
                      <summary className="cursor-pointer">Residentes ({e.residentes})</summary>
                      <Datos<{ residentes: { nombre: string; proyecto: string; asesor: string }[] }>
                        ruta={'/jefe/empresas/' + e.id + '/residentes'}
                      >
                        {(datos) =>
                          datos.residentes.map((r, i) => (
                            <p key={i}>
                              {r.nombre} · {r.proyecto} · {r.asesor}
                            </p>
                          ))
                        }
                      </Datos>
                    </details>
                  )}
                  <Acciones>
                    <Accion
                      titulo="Editar empresa"
                      metodo="put"
                      ruta={'/jefe/empresas/' + e.id}
                      actualizar={actualizar}
                    >
                      <EmpresaForm empresa={e} />
                    </Accion>
                    <Accion
                      titulo="Eliminar empresa"
                      metodo="delete"
                      confirmacion={'¿Eliminar la empresa ' + e.name + '?'}
                      ruta={'/jefe/empresas/' + e.id}
                      actualizar={actualizar}
                    />
                  </Acciones>
                </Ficha>
              )}
            </Lista>
          </>
        )}
      </Datos>
    </Pagina>
  )
}

const prioridades = ['Alta', 'Media', 'Baja']
function NuevoProyecto() {
  return (
    <>
      <Campo nombre="titulo" label="Título" />
      <Campo nombre="descripcion" label="Descripción" opcional />
      <Datos<{ empresas: Empresa[] }> ruta="/jefe/empresas">
        {(d) => (
          <Campo
            nombre="empresa_id"
            label="Empresa"
            opciones={d.empresas.map((e) => ({ id: e.id, nombre: e.name }))}
          />
        )}
      </Datos>
      <Datos<{ periodos: Opcion[] }> ruta="/jefe/periodos">
        {(d) => <Campo nombre="periodo" label="Período" opciones={d.periodos.map((p) => p.nombre)} />}
      </Datos>
      <Campo nombre="prioridad" label="Prioridad" opciones={prioridades} valor="Media" />
      <Campo
        nombre="estado"
        label="Fase"
        opciones={['propuesto', 'desarrollo', 'revision', 'concluido']}
        valor="propuesto"
      />
      <Campo nombre="tecnologias" label="Tecnologías separadas por comas" opcional />
    </>
  )
}

export function Proyectos() {
  return (
    <Pagina titulo="Proyectos">
      <Datos<{ proyectos: Proyecto[] }> ruta="/jefe/proyectos">
        {({ proyectos }, actualizar) => (
          <>
            <Acciones>
              <Accion titulo="Crear proyecto" ruta="/jefe/proyectos" actualizar={actualizar}>
                <NuevoProyecto />
              </Accion>
            </Acciones>
            <Lista items={proyectos} texto={(p) => [p.title, p.company, p.phase, p.asesor, p.residente].join(' ')}>
              {(p) => (
                <Ficha
                  titulo={p.title}
                  detalle={[p.company, p.phase, 'Prioridad ' + p.priority, p.tags].filter(Boolean).join(' · ')}
                >
                  <p>
                    Residente: {p.residente || 'Sin asignar'} · Asesor: {p.asesor || 'Sin asignar'}
                  </p>
                  <Acciones>
                    <Accion
                      titulo="Editar proyecto"
                      ruta={'/jefe/proyectos/' + p.id}
                      metodo="put"
                      actualizar={actualizar}
                    >
                      <Campo nombre="title" label="Título" valor={p.title} />
                      <Campo nombre="priority" label="Prioridad" opciones={prioridades} valor={p.priority} />
                      <Campo nombre="tags" label="Tecnologías" valor={p.tags} opcional />
                    </Accion>
                    <Accion
                      titulo="Asignar asesor"
                      ruta={'/jefe/proyectos/' + p.id + '/asesores'}
                      actualizar={actualizar}
                    >
                      <Datos<Asignables> ruta="/jefe/asignacion/datos">
                        {(d) => <Campo nombre="asesorId" label="Asesor principal" opciones={d.asesores} />}
                      </Datos>
                    </Accion>
                    {Boolean(p.solicitud_avance) && (
                      <Accion
                        titulo="Aprobar avance"
                        metodo="put"
                        confirmacion={'¿Avanzar a la siguiente fase de ' + p.title + '?'}
                        ruta={'/jefe/proyectos/' + p.id + '/aprobar-avance'}
                        actualizar={actualizar}
                      />
                    )}
                  </Acciones>
                </Ficha>
              )}
            </Lista>
          </>
        )}
      </Datos>
    </Pagina>
  )
}

export function Asignacion() {
  return (
    <Pagina titulo="Asignación">
      <Datos<Asignables> ruta="/jefe/asignacion/datos">
        {({ asesores, residentes, proyectos }, actualizar) => (
          <Lista items={proyectos} texto={(p) => p.nombre + ' ' + p.empresa_nombre}>
            {(p) => (
              <Ficha titulo={p.nombre} detalle={p.empresa_nombre}>
                {residentes.length && asesores.length ? (
                  <Acciones>
                    <Accion
                      titulo="Asignar equipo"
                      ruta="/jefe/asignacion"
                      actualizar={actualizar}
                      confirmacion={p.nombre}
                      preparar={(v) => ({
                        proyectoId: p.id,
                        asesorIds: [
                          v.asesor,
                          ...Object.keys(v)
                            .filter((k) => k.startsWith('apoyo_'))
                            .map((k) => v[k])
                            .filter((id) => id !== v.asesor),
                        ],
                        residentesIds: [v.residente],
                      })}
                    >
                      <Campo
                        nombre="residente"
                        label="Residente"
                        opciones={residentes.map((r) => ({ ...r, nombre: r.nombre + ' · ' + r.matricula }))}
                      />
                      <Campo
                        nombre="asesor"
                        label="Asesor principal"
                        opciones={asesores.map((a) => ({
                          ...a,
                          nombre: a.nombre + ' · ' + a.activos + ' activos',
                        }))}
                      />
                      <fieldset>
                        <legend>Asesores adicionales</legend>
                        {asesores.map((a) => (
                          <label className="block py-1" key={a.id}>
                            <input type="checkbox" name={'apoyo_' + a.id} value={a.id} /> {a.nombre}
                          </label>
                        ))}
                      </fieldset>
                    </Accion>
                  </Acciones>
                ) : (
                  <p>Se necesita un residente libre y un asesor disponible.</p>
                )}
              </Ficha>
            )}
          </Lista>
        )}
      </Datos>
    </Pagina>
  )
}
