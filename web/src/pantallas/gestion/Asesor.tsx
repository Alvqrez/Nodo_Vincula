import { useFoto } from '@/lib/fotos'
import { Link, useSearchParams } from 'react-router'
import { MiniButton } from '@/components/app'
import { abrirArchivo } from '@/lib/api'
import { useDialog } from '@/lib/dialog'
import { Accion, Acciones, Campo, Datos, Ficha, Lista, Pagina, type Opcion } from './comun'

type Reporte = {
  id: string
  fase: string
  status: string
  archivo: string
  fecha: string
  score: number | null
  feedback: string
}
type Proyecto = {
  id: string
  title: string
  description: string
  phase: string
  company: string
  solicitudAvance: boolean
  habilidades: string[]
  residentes: (Opcion & { numControl: string; carrera: string; usuarioId: string })[]
  reportes: Reporte[]
  horasDocumentadas: number
  horasTotales: number
}
function Residente({ persona }: { persona: Proyecto['residentes'][number] }) {
  const foto = useFoto(persona.usuarioId)
  return (
    <p className="flex items-center gap-3">
      {foto && <img src={foto} alt="" className="size-10 rounded-full object-cover" />}
      {persona.nombre} · {persona.numControl} · {persona.carrera}
    </p>
  )
}

function Revision({ proyecto, actualizar }: { proyecto: Proyecto; actualizar: () => void }) {
  const { notify } = useDialog()
  const residente = proyecto.residentes[0]
  if (!residente) return <p>Sin residente asignado.</p>
  return (
    <div>
      {['Preliminar', 'Parcial 1', 'Parcial 2', 'Parcial 3', 'Final'].map((fase, i, fases) => {
        const reporte = proyecto.reportes.find((r) => r.fase === fase)
        const anterior = proyecto.reportes.find((r) => r.fase === fases[i - 1])
        return (
          <Ficha
            key={fase}
            titulo={fase}
            detalle={[
              reporte?.status ?? 'Sin entrega',
              reporte?.fecha,
              reporte?.score != null ? 'Calificación: ' + reporte.score : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          >
            {reporte?.feedback && <p>{reporte.feedback}</p>}
            <Acciones>
              {reporte?.archivo && (
                <>
                  <MiniButton
                    onClick={() =>
                      void abrirArchivo(reporte.archivo, fase).catch((e) =>
                        notify({ type: 'error', message: e.message }),
                      )
                    }
                  >
                    Abrir archivo
                  </MiniButton>
                  {['Aprobado', 'Rechazado'].map((estado) => (
                    <Accion
                      key={estado}
                      titulo={estado === 'Aprobado' ? 'Aprobar' : 'Solicitar correcciones'}
                      metodo="put"
                      ruta={'/asesor/reportes/' + reporte.id + '/revisar'}
                      actualizar={actualizar}
                      confirmacion={residente.nombre + ' · ' + fase}
                    >
                      <input name="estado" type="hidden" value={estado} />
                      <Campo
                        nombre="calificacion"
                        tipo="number"
                        max={100}
                        valor={reporte.score}
                        label="Calificación de 0 a 100"
                        opcional
                      />
                      <Campo
                        nombre="feedback"
                        label="Retroalimentación"
                        valor={reporte.feedback}
                        opcional={estado === 'Aprobado'}
                      />
                    </Accion>
                  ))}
                </>
              )}
              {anterior?.status === 'Aceptado' && (!reporte?.archivo || reporte.status === 'Por corregir') && (
                <Accion
                  titulo="Desbloquear entrega"
                  ruta="/asesor/desbloquear-reporte"
                  preparar={() => ({ proyectoId: proyecto.id, residenteNombre: residente.nombre, fase })}
                  actualizar={actualizar}
                  confirmacion={'¿Habilitar ' + fase + ' para ' + residente.nombre + '?'}
                />
              )}
            </Acciones>
          </Ficha>
        )
      })}
    </div>
  )
}
export default function Asesor({ revision = false }: { revision?: boolean }) {
  const [params, setParams] = useSearchParams()
  const seleccionado = params.get('proyecto')
  return (
    <Pagina titulo={revision ? 'Revisión de reportes' : 'Mis proyectos'}>
      {seleccionado && (
        <Acciones>
          <MiniButton onClick={() => setParams({})}>Todos los proyectos</MiniButton>
        </Acciones>
      )}
      <Datos<{ proyectos: Proyecto[] }> ruta="/asesor/proyectos">
        {({ proyectos }, actualizar) => (
          <Lista
            items={proyectos.filter((p) => !seleccionado || p.id === seleccionado)}
            texto={(p) =>
              [p.title, p.company, p.phase, ...p.residentes.map((r) => r.nombre + ' ' + r.numControl)].join(' ')
            }
          >
            {(p) => (
              <Ficha
                titulo={p.title}
                detalle={[p.company, p.phase, p.solicitudAvance ? 'Avance solicitado' : '']
                  .filter(Boolean)
                  .join(' · ')}
              >
                {p.residentes.map((r) => (
                  <Residente key={r.id} persona={r} />
                ))}
                {revision ? (
                  <Revision proyecto={p} actualizar={actualizar} />
                ) : (
                  <>
                    <p>{p.description}</p>
                    <p>{p.habilidades.join(' · ')}</p>
                    <p>
                      {p.horasDocumentadas} de {p.horasTotales} horas documentadas
                    </p>
                    <Acciones>
                      <Link className="underline py-2" to={'/app/revision?proyecto=' + encodeURIComponent(p.id)}>
                        Revisar entregas
                      </Link>
                      {!p.solicitudAvance && p.phase !== 'concluido' && (
                        <Accion
                          titulo="Solicitar avance"
                          ruta={'/asesor/proyectos/' + p.id + '/solicitar-avance'}
                          confirmacion={'¿Solicitar a Vinculación el cambio de fase de ' + p.title + '?'}
                          actualizar={actualizar}
                        />
                      )}
                    </Acciones>
                  </>
                )}
              </Ficha>
            )}
          </Lista>
        )}
      </Datos>
    </Pagina>
  )
}
