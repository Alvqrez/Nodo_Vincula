import { useState } from 'react'
import { MiniButton } from '@/components/app'
import { Accion, Acciones, Campo, Datos, Ficha, Lista, Pagina, type Opcion } from './comun'

type Cuenta = Opcion & {
  correo: string
  num_control: string
  carrera: string
  semestre: number
  estado: string
  asesor_nombre: string
  empresa_nombre: string
  proyecto_titulo: string
  departamento: string
  num_empleado: string
  max_residentes: number
  activo: number
  proyectos_activos: number
}
type Periodo = Opcion & {
  fecha_inicio: string
  fecha_fin: string
  descripcion: string
  estado: string
  num_empresas: number
} & Partial<
    Record<'fecha_preliminar' | 'fecha_parcial1' | 'fecha_parcial2' | 'fecha_parcial3' | 'fecha_final', string>
  >

function Perfil({ residente, cuenta }: { residente: boolean; cuenta?: Cuenta }) {
  return residente ? (
    <>
      {!cuenta && <Campo nombre="numControl" label="Número de control" />}
      <Campo nombre="carrera" label="Carrera" valor={cuenta?.carrera} />
      <Campo nombre="semestre" label="Semestre" tipo="number" valor={cuenta?.semestre} opcional />
      {cuenta && (
        <Campo nombre="estado" label="Estado" valor={cuenta.estado} opciones={['activo', 'completado', 'baja']} />
      )}
    </>
  ) : (
    <>
      <Campo nombre="departamento" label="Departamento" valor={cuenta?.departamento} />
      <Campo
        nombre={cuenta ? 'num_empleado' : 'numEmpleado'}
        label="Número de empleado"
        valor={cuenta?.num_empleado}
        opcional
      />
      {cuenta && (
        <Campo nombre="max_residentes" label="Cupo de residentes" tipo="number" valor={cuenta.max_residentes} />
      )}
    </>
  )
}

function Cuentas({ grupo }: { grupo: 'residentes' | 'asesores' }) {
  const residente = grupo === 'residentes'
  const ruta = '/jefe/admin/' + grupo
  return (
    <Datos<Record<typeof grupo, Cuenta[]>> ruta={ruta}>
      {(datos, actualizar) => (
        <>
          <Acciones>
            <Accion
              titulo={residente ? 'Registrar residente' : 'Registrar asesor'}
              ruta="/jefe/registrar-usuario"
              actualizar={actualizar}
            >
              <input type="hidden" name="rol" value={residente ? 'residente' : 'asesor'} />
              <Campo nombre="nombre" label="Nombre" />
              <Campo nombre="apellidos" label="Apellidos" />
              <Campo nombre="correo" tipo="email" label="Correo" />
              <Campo nombre="password" tipo="password" label="Contraseña inicial (mínimo 8 caracteres)" />
              <Perfil residente={residente} />
            </Accion>
          </Acciones>
          <Lista
            items={datos[grupo]}
            texto={(u) => [u.nombre, u.correo, u.num_control, u.departamento, u.carrera].join(' ')}
          >
            {(u) => (
              <Ficha titulo={u.nombre} detalle={u.correo}>
                <p>
                  {residente
                    ? [u.num_control, u.carrera, u.estado, u.asesor_nombre, u.empresa_nombre, u.proyecto_titulo]
                        .filter(Boolean)
                        .join(' · ')
                    : [
                        u.departamento,
                        u.activo ? 'Activo' : 'Inactivo',
                        u.proyectos_activos + ' proyectos activos',
                      ].join(' · ')}
                </p>
                <Acciones>
                  <Accion
                    titulo="Editar cuenta"
                    ruta={ruta + '/' + u.id}
                    metodo="put"
                    actualizar={actualizar}
                    confirmacion={u.nombre}
                  >
                    <Perfil residente={residente} cuenta={u} />
                  </Accion>
                  {!residente && (
                    <Accion
                      titulo={u.activo ? 'Desactivar' : 'Activar'}
                      ruta={ruta + '/' + u.id + '/toggle'}
                      metodo="put"
                      actualizar={actualizar}
                      confirmacion={'Cambiar el acceso de ' + u.nombre + ' al sistema.'}
                    />
                  )}
                </Acciones>
              </Ficha>
            )}
          </Lista>
        </>
      )}
    </Datos>
  )
}

function Fechas({ periodo: p }: { periodo?: Periodo }) {
  return (
    <>
      <Campo nombre="nombre" label="Nombre" valor={p?.nombre} />
      <Campo nombre="descripcion" label="Descripción" valor={p?.descripcion} opcional />
      <Campo
        nombre="estado"
        label="Estado"
        opciones={['planificado', 'activo', 'cerrado']}
        valor={p?.estado ?? 'planificado'}
      />
      <Campo nombre="fecha_inicio" tipo="date" label="Inicio" valor={p?.fecha_inicio} />
      <Campo nombre="fecha_fin" tipo="date" label="Fin" valor={p?.fecha_fin} />
      <p>Fechas límite opcionales, en orden dentro del período</p>
      {(['preliminar', 'parcial1', 'parcial2', 'parcial3', 'final'] as const).map((tipo, i) => (
        <Campo
          key={tipo}
          nombre={'fecha_' + tipo}
          tipo="date"
          label={['Preliminar', 'Parcial 1', 'Parcial 2', 'Parcial 3', 'Final'][i]}
          valor={p?.[`fecha_${tipo}`]}
          opcional
        />
      ))}
    </>
  )
}

function Vinculos({ periodo, recargar }: { periodo: Periodo; recargar: () => void }) {
  const ruta = '/jefe/periodos/' + periodo.id + '/empresas'
  return (
    <Datos<{ empresas: Opcion[] }> ruta={ruta}>
      {({ empresas }, refrescar) => {
        function actualizar() {
          refrescar()
          recargar()
        }
        return (
          <div className="grid gap-3 py-3">
            {empresas.map((e) => (
              <div key={e.id} className="flex justify-between items-center gap-2">
                {e.nombre}
                <Accion
                  titulo="Desvincular"
                  confirmacion={e.nombre + ' · ' + periodo.nombre}
                  metodo="delete"
                  actualizar={actualizar}
                  ruta={ruta + '/' + e.id}
                />
              </div>
            ))}
            <Datos<{ empresas: { id: string; name: string }[] }> ruta="/jefe/empresas">
              {(datos) => (
                <Accion titulo="Vincular empresa" ruta={ruta} actualizar={actualizar}>
                  <Campo
                    nombre="empresa_id"
                    label="Empresa"
                    opciones={datos.empresas
                      .filter((e) => !empresas.some((x) => x.id === e.id))
                      .map((e) => ({ id: e.id, nombre: e.name }))}
                  />
                </Accion>
              )}
            </Datos>
          </div>
        )
      }}
    </Datos>
  )
}
function Periodos() {
  return (
    <Datos<{ periodos: Periodo[] }> ruta="/jefe/periodos">
      {({ periodos }, actualizar) => (
        <>
          <Acciones>
            <Accion titulo="Crear período" ruta="/jefe/periodos" actualizar={actualizar}>
              <Fechas />
            </Accion>
          </Acciones>
          <Lista items={periodos} texto={(p) => p.nombre + ' ' + p.estado}>
            {(p) => (
              <Ficha
                titulo={p.nombre}
                detalle={[p.estado, p.fecha_inicio.slice(0, 10), p.fecha_fin.slice(0, 10)].join(' · ')}
              >
                <details>
                  <summary className="cursor-pointer">Empresas vinculadas ({p.num_empresas})</summary>
                  <Vinculos periodo={p} recargar={actualizar} />
                </details>
                <Acciones>
                  <Accion
                    titulo="Editar período"
                    metodo="put"
                    ruta={'/jefe/periodos/' + p.id}
                    actualizar={actualizar}
                  >
                    <Fechas periodo={p} />
                  </Accion>
                  <Accion
                    titulo="Eliminar período"
                    metodo="delete"
                    confirmacion={'¿Eliminar ' + p.nombre + ' y sus vínculos con empresas?'}
                    ruta={'/jefe/periodos/' + p.id}
                    actualizar={actualizar}
                  />
                </Acciones>
              </Ficha>
            )}
          </Lista>
        </>
      )}
    </Datos>
  )
}
export default function Administracion() {
  const [grupo, cambiar] = useState<'residentes' | 'asesores' | 'periodos'>('residentes')
  return (
    <Pagina titulo="Administración">
      <Acciones>
        {(['residentes', 'asesores', 'periodos'] as const).map((g, i) => (
          <MiniButton key={g} variant={grupo === g ? 'ink' : 'ghost'} onClick={() => cambiar(g)}>
            {['Residentes', 'Asesores', 'Períodos'][i]}
          </MiniButton>
        ))}
      </Acciones>
      {grupo === 'periodos' ? <Periodos /> : <Cuentas key={grupo} grupo={grupo} />}
    </Pagina>
  )
}
