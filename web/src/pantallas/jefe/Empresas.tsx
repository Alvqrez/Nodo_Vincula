/** Directorio de empresas con su convenio, contacto y residentes. */

import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { Buildings, Plus } from '@phosphor-icons/react'
import { Button, Seal, type Tone } from '@/components/ui'
import { EmptyState, fechaCorta, MiniButton, PageHeader, Sheet, Skeleton, SkeletonRows } from '@/components/app'
import { Datos } from '../compartidas/piezas'
import { Buscador, Campo, Cargado, coincide, FilaBoton, Filtros, Formulario, plural, SinResultados, useAccion, useDatos } from '../gestion/comun'
import { useEmpresas, type Empresa } from './datos'

const ESTADOS: { id: Empresa['status']; label: string; varias: string; tone: Tone }[] = [
  { id: 'Activa', label: 'Activa', varias: 'Activas', tone: 'ok' }, { id: 'Por Vencer', label: 'Por vencer', varias: 'Por vencer', tone: 'warn' },
  { id: 'Nueva', label: 'Nueva', varias: 'Nuevas', tone: 'signal' }, { id: 'Inactiva', label: 'Inactiva', varias: 'Inactivas', tone: 'neutral' },
]
const Estado = ({ de }: { de: string }) => {
  const e = ESTADOS.find((x) => x.id === de) ?? ESTADOS[3]
  return <Seal tone={e.tone}>{e.label}</Seal>
}

const vencido = (iso: string | null) => !!iso && iso < new Date().toLocaleDateString('sv-SE')

export default function Empresas() {
  const consulta = useEmpresas()
  const [params, setParams] = useSearchParams()
  const [busca, setBusca] = useState('')
  const [id, setId] = useState<string | null>(null)
  const [forma, setForma] = useState<{ empresa?: Empresa } | null>(null)
  const filtro = params.get('estado') ?? 'todas'
  const filtrar = (estado: string) => setParams(estado === 'todas' ? {} : { estado }, { replace: true })
  const abierta = consulta.dato?.empresas.find((e) => e.id === id)
  const porVencer = consulta.dato?.empresas.filter((e) => e.status === 'Por Vencer').length ?? 0
  const { ejecutar } = useAccion(consulta.recargar)
  const eliminar = async (e: Empresa) => {
    const residentes = Number(e.residentes)
    if (await ejecutar({
      titulo: `Eliminar ${e.name}`, confirmar: 'Eliminar empresa', peligro: true, metodo: 'delete', ruta: `/jefe/empresas/${encodeURIComponent(e.id)}`, exito: 'Empresa eliminada.',
      mensaje: residentes ? `Tiene ${plural(residentes, 'residente activo', 'residentes activos')}. Sus proyectos quedarán sin empresa. No se puede deshacer.` : 'Sus proyectos quedarán sin empresa. No se puede deshacer.',
    })) setId(null)
  }
  const e = forma?.empresa
  return (
    <div className="grid min-w-0 gap-8">
      <PageHeader title="Empresas" actions={<Button icon={Plus} onClick={() => setForma({})}>Registrar empresa</Button>}
        summary={consulta.dato ? `${plural(consulta.dato.empresas.length, 'empresa registrada', 'empresas registradas')}${porVencer ? `, ${porVencer} con convenio por vencer` : ''}.` : undefined} />
      <Cargado de={consulta} esqueleto={<SkeletonRows rows={6} />}>
        {({ empresas }) => {
          if (!empresas.length) return <EmptyState icon={Buildings} title="Aún no hay empresas" action={<MiniButton onClick={() => setForma({})}>Registrar empresa</MiniButton>}>Registra la primera para poder crear proyectos.</EmptyState>
          const lista = empresas.filter((x) => (filtro === 'todas' || x.status === filtro) && coincide(busca, x.name, x.sector, x.ciudad, x.contactoNombre))
          return (
            <div className="grid min-w-0 gap-5">
              <div className="flex min-w-0 flex-col gap-4 xl:flex-row xl:items-center">
                <Buscador value={busca} onChange={setBusca} label="Buscar empresa, sector o ciudad" className="xl:w-[360px]" />
                <Filtros label="Estado del convenio" value={filtro} onChange={filtrar} options={[{ id: 'todas', label: 'Todas' }, ...ESTADOS.map((x) => ({ id: x.id as string, label: x.varias }))]} />
              </div>
              {!lista.length ? <SinResultados busca={busca} onLimpiar={() => { setBusca(''); filtrar('todas') }} /> : (
                <ul className="divide-y divide-rule border-y border-rule">
                  {lista.map((x) => (
                    <li key={x.id}>
                      <FilaBoton onClick={() => setId(x.id)}>
                        <span className="grid min-w-0 gap-x-6 gap-y-1.5 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1.2fr)_7rem_7rem] md:items-center">
                          <span className="min-w-0">
                            <span className="block break-words text-[17px] font-medium">{x.name}</span>
                            <span className="block text-[14.5px] text-ink-2">{[x.sector, x.ciudad].filter(Boolean).join(', ') || 'Sin sector registrado'}</span>
                          </span>
                          <span className={`text-[15px] ${vencido(x.convenio) && x.status !== 'Inactiva' ? 'text-bad' : 'text-ink-2'}`}>{!x.convenio ? 'Sin fecha de convenio' : `${vencido(x.convenio) ? 'Convenio vencido el' : 'Convenio hasta'} ${fechaCorta(x.convenio)}`}</span>
                          <span className="text-[15px] text-ink-2">{plural(Number(x.residentes), 'residente', 'residentes')}</span>
                          <Estado de={x.status} />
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

      <Sheet open={!!abierta && !forma} onClose={() => setId(null)} title={abierta?.name ?? ''} wide>
        {abierta && (
          <div className="grid gap-6">
            <Datos items={[
              { k: 'Estado', v: <Estado de={abierta.status} /> },
              { k: 'Convenio', v: abierta.convenio ? `${vencido(abierta.convenio) ? 'Venció' : 'Vence'} el ${fechaCorta(abierta.convenio)}` : 'Sin fecha registrada' },
              { k: 'Contacto', v: abierta.contactoNombre ?? 'Sin contacto' },
              ...(abierta.contactoEmail ? [{ k: 'Correo', v: <a className="underline underline-offset-4" href={`mailto:${abierta.contactoEmail}`}>{abierta.contactoEmail}</a> }] : []),
              ...(abierta.contactoTel ? [{ k: 'Teléfono', v: <a className="underline underline-offset-4" href={`tel:${abierta.contactoTel}`}>{abierta.contactoTel}</a> }] : []),
            ]} />
            <Residentes empresa={abierta.id} />
            <div className="flex flex-wrap justify-between gap-2">
              <MiniButton onClick={() => setForma({ empresa: abierta })}>Editar empresa</MiniButton>
              <MiniButton variant="danger" onClick={() => void eliminar(abierta)}>Eliminar</MiniButton>
            </div>
          </div>
        )}
      </Sheet>
      <Formulario abierto={!!forma} onClose={() => setForma(null)} ancho titulo={e ? 'Editar empresa' : 'Registrar empresa'} metodo={e ? 'put' : 'post'}
        ruta={e ? `/jefe/empresas/${encodeURIComponent(e.id)}` : '/jefe/empresas'} alGuardar={() => void consulta.recargar()}>
        <Campo nombre="name" label="Razón social" valor={e?.name} maxLength={150} />
        <div className="grid items-start gap-5 sm:grid-cols-2">
          <Campo nombre="sector" label="Sector" valor={e?.sector} opcional maxLength={100} />
          <Campo nombre="ciudad" label="Ciudad" valor={e?.ciudad} opcional maxLength={100} />
          <Campo nombre="status" label="Estado" valor={e?.status ?? 'Nueva'} opciones={ESTADOS.map((x) => ({ id: x.id, nombre: x.label }))} />
          <Campo nombre="convenio" label="Vencimiento del convenio" tipo="date" valor={e?.convenio} opcional />
          <Campo nombre="contactoNombre" label="Contacto" valor={e?.contactoNombre} opcional maxLength={100} />
          <Campo nombre="contactoTel" label="Teléfono" tipo="tel" valor={e?.contactoTel} opcional maxLength={30} />
        </div>
        <Campo nombre="contactoEmail" label="Correo" tipo="email" valor={e?.contactoEmail} opcional maxLength={150} />
      </Formulario>
    </div>
  )
}

function Residentes({ empresa }: { empresa: string }) {
  const datos = useDatos<{ residentes: { nombre: string; proyecto: string | null; asesor: string }[] }>(`/jefe/empresas/${encodeURIComponent(empresa)}/residentes`)
  return (
    <section className="grid gap-2">
      <h3 className="text-[16px] font-semibold">Residentes activos</h3>
      <Cargado de={datos} esqueleto={<Skeleton className="h-12" />}>
        {({ residentes }) => residentes.length ? (
          <ul className="divide-y divide-rule">
            {residentes.map((r, i) => <li key={i} className="py-2.5"><p className="text-[16px] font-medium">{r.nombre}</p><p className="text-[14.5px] text-ink-2">{r.proyecto ?? 'Sin proyecto'}. Asesor: {r.asesor}</p></li>)}
          </ul>
        ) : <p className="text-[15.5px] text-ink-2">Ninguno por ahora.</p>}
      </Cargado>
    </section>
  )
}
