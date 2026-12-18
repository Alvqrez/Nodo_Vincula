/** Valida o rechaza el origen del proyecto que declaró cada residente. */

import { useState } from 'react'
import { SealCheck } from '@phosphor-icons/react'
import { Seal, type Tone } from '@/components/ui'
import { EmptyState, fechaCorta, MiniButton, PageHeader, SkeletonRows } from '@/components/app'
import { Campo, Cargado, Filtros, Formulario, Persona, plural } from '../gestion/comun'
import { useFuentes, type Fuente } from './datos'

type Estado = Fuente['estado']
const ESTADOS: Estado[] = ['Pendiente', 'Validada', 'Rechazada']
const ESTADO: Record<Estado, { label: string; varias: string; tone: Tone }> = {
  Pendiente: { label: 'Por validar', varias: 'Por validar', tone: 'warn' },
  Validada: { label: 'Validada', varias: 'Validadas', tone: 'ok' },
  Rechazada: { label: 'Rechazada', varias: 'Rechazadas', tone: 'bad' },
}
const TIPO = { propia: 'Propuesta propia', banco: 'Banco de proyectos', empresa: 'Propuesta de la empresa' }

export default function Fuentes() {
  const consulta = useFuentes()
  const [filtro, setFiltro] = useState<Estado>('Pendiente')
  const [revisa, setRevisa] = useState<{ f: Fuente; estado: 'Validada' | 'Rechazada' } | null>(null)
  const cuenta = (e: Estado) => consulta.dato?.fuentes.filter((f) => f.estado === e).length ?? 0
  const pendientes = cuenta('Pendiente')
  const accion = revisa?.estado === 'Rechazada' ? 'Rechazar fuente' : 'Validar fuente'
  return (
    <div className="grid min-w-0 gap-8">
      <PageHeader title="Fuentes de proyecto" summary={consulta.dato ? (pendientes ? `${plural(pendientes, 'fuente espera', 'fuentes esperan')} tu validación.` : 'No hay fuentes esperando tu validación.') : undefined} />
      <Cargado de={consulta} esqueleto={<SkeletonRows rows={5} />}>
        {({ fuentes }) => {
          const lista = fuentes.filter((f) => f.estado === filtro)
          return (
            <div className="grid min-w-0 gap-6">
              <Filtros<Estado> label="Estado de la fuente" value={filtro} onChange={setFiltro} options={ESTADOS.map((e) => ({ id: e, label: ESTADO[e].varias, count: cuenta(e) }))} />
              {!lista.length ? (
                <EmptyState icon={SealCheck} title={`No hay fuentes ${ESTADO[filtro].varias.toLowerCase()}`}>
                  {filtro === 'Pendiente' && 'Cuando un residente registre de dónde viene su proyecto, lo verás aquí.'}
                </EmptyState>
              ) : (
                <ul className="grid gap-6">
                  {lista.map((f) => (
                    <li key={f.id} className="sheet-bezel">
                      <article className="sheet-core tick grid gap-5 p-5 sm:p-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_auto] lg:items-center lg:gap-8">
                        <Persona nombre={f.nombre} detalle={[f.numControl, f.carrera].filter(Boolean).join(' · ')} />
                        <div className="min-w-0">
                          <p className="text-[16.5px] font-medium">{TIPO[f.tipoFuente]}</p>
                          <p className="mt-0.5 max-w-[60ch] break-words text-[15.5px] leading-relaxed text-ink-2">{f.fuenteDeclarada || 'Sin descripción.'}</p>
                          {f.motivoRechazo && <p className="mt-2 max-w-[60ch] break-words text-[15px] text-ink-2"><span className="font-medium text-ink">Observaciones:</span> {f.motivoRechazo}</p>}
                        </div>
                        {f.estado === 'Pendiente' ? (
                          <div className="flex flex-wrap gap-2">
                            <MiniButton onClick={() => setRevisa({ f, estado: 'Validada' })}>Validar</MiniButton>
                            <MiniButton variant="ghost" onClick={() => setRevisa({ f, estado: 'Rechazada' })}>Rechazar</MiniButton>
                          </div>
                        ) : (
                          <div className="grid gap-1 lg:justify-items-end">
                            <Seal tone={ESTADO[f.estado].tone}>{ESTADO[f.estado].label}</Seal>
                            <p className="text-[14px] text-ink-2">{[fechaCorta(f.fechaRevision), f.revisadoPor].filter(Boolean).join(', ')}</p>
                          </div>
                        )}
                      </article>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )
        }}
      </Cargado>
      <Formulario abierto={!!revisa} onClose={() => setRevisa(null)} titulo={accion} metodo="put" boton={accion}
        ruta={`/jefe/fuentes/${encodeURIComponent(revisa?.f.id ?? '')}`} preparar={(v) => ({ ...v, estado: revisa?.estado })} alGuardar={() => void consulta.recargar()}>
        <p className="text-[15.5px] leading-relaxed text-ink-2">{revisa?.f.nombre} recibirá un aviso con el resultado.</p>
        <Campo nombre="observaciones" label={revisa?.estado === 'Rechazada' ? 'Qué debe corregir' : 'Observaciones'} largo opcional={revisa?.estado !== 'Rechazada'} />
      </Formulario>
    </div>
  )
}
