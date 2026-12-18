/** Resume las próximas citas en las pantallas de inicio de Asesor y Vinculación. */

import { Link } from 'react-router'
import { MapPin, VideoCamera } from '@phosphor-icons/react'
import { Section, Skeleton } from '@/components/app'
import { Seal } from '@/components/ui'
import { useUsuario } from '@/lib/session'
import type { Cita } from '../residente/reportes'
import { Cargado, useDatos } from './comun'

export const Hoy = () => (
  <>
    {new Date().toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
  </>
)

export const VerMas = ({ to, children }: { to: string; children: string }) => (
  <Link to={to} className="inline-flex min-h-11 items-center text-[14.5px] text-ink-2 underline-offset-4 hover:text-ink hover:underline">{children}</Link>
)

export function ProximasCitas({ vacio }: { vacio: string }) {
  const u = useUsuario()
  const citas = useDatos<{ citas: Cita[] }>('/citas/mis-citas')
  return (
    <Section title="Próximas citas" className="self-start" aside={<VerMas to="/app/calendario">Ver calendario</VerMas>}>
      <Cargado de={citas} esqueleto={<div role="status" aria-label="Cargando" className="grid gap-2.5"><Skeleton className="h-4 w-5/6" /><Skeleton className="h-4 w-2/3" /></div>}>
        {({ citas: todas }) => {
          const proximas = todas.filter((c) => new Date(c.fecha_hora) >= new Date() && c.estado !== 'Cancelada')
            .sort((a, b) => +new Date(a.fecha_hora) - +new Date(b.fecha_hora)).slice(0, 4)
          if (!proximas.length) return <p className="text-[15.5px] leading-relaxed text-ink-2">{vacio}</p>
          return (
            <ul className="-my-3.5 divide-y divide-rule">
              {proximas.map((c) => {
                const f = new Date(c.fecha_hora)
                const propia = String(c.solicitante_id) === String(u.id) && String(c.participante_id) === String(u.id)
                const con = propia ? 'Cita personal' : c.soy_solicitante ? `${c.participante_nombre} ${c.participante_apellidos}` : `${c.solicitante_nombre} ${c.solicitante_apellidos}`
                const I = c.modalidad === 'Virtual' ? VideoCamera : MapPin
                return (
                  <li key={c.id} className="grid gap-1.5 py-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <p className="min-w-0 break-words text-[16px] font-medium">{c.motivo || c.tipo}</p>
                      <Seal tone={c.estado === 'Confirmada' ? 'ok' : 'warn'}>{c.estado}</Seal>
                    </div>
                    <p className="text-[14.5px] text-ink-2">{con}</p>
                    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px] text-ink-2">
                      <span className="font-mono">{f.toLocaleDateString('es-MX', { day: '2-digit', month: 'short' }).replace('.', '')}, {f.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })}</span>
                      {(c.modalidad || c.lugar) && <span className="inline-flex items-center gap-1.5"><I size={14} aria-hidden="true" />{c.modalidad === 'Virtual' ? 'Virtual' : c.lugar ?? c.modalidad}</span>}
                    </p>
                  </li>
                )
              })}
            </ul>
          )
        }}
      </Cargado>
    </Section>
  )
}
