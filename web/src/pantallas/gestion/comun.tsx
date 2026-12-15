import { useState, useEffect, useRef, type ReactNode } from 'react'
import { useSocketEvent } from '@/lib/socket'
import { api } from '@/lib/api'
import { useDialog } from '@/lib/dialog'
import { ErrorState, MiniButton, PageHeader, Sheet, SkeletonRows, TextInput, SelectInput } from '@/components/app'

export function Datos<T>({
  ruta,
  children,
}: {
  ruta: string
  children: (datos: T, actualizar: () => void) => ReactNode
}) {
  const [revision, cambiar] = useState(0)
  const [resultado, guardar] = useState<{ ruta: string; datos?: T; error?: string }>()
  function actualizar() {
    cambiar((n) => n + 1)
  }
  useSocketEvent('proyecto_solicitud_avance', actualizar)
  useSocketEvent('proyecto_fase_aprobada', actualizar)
  useSocketEvent('asesor_asignado', actualizar)
  useEffect(() => {
    let activo = true
    api.get<T>(ruta).then((r) => {
      if (activo) guardar(r.ok && r.body ? { ruta, datos: r.body } : { ruta, error: r.error || 'Respuesta vacía' })
    })
    return () => {
      activo = false
    }
  }, [ruta, revision])
  if (resultado?.ruta !== ruta) return <div aria-busy="true"><SkeletonRows /></div>
  if (!resultado.datos) return <div role="alert"><ErrorState message={resultado.error!} onRetry={actualizar} /></div>
  return <>{children(resultado.datos, actualizar)}</>
}

export function Pagina({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div className="grid gap-6 min-w-0">
      <PageHeader title={titulo} />
      {children}
    </div>
  )
}

export function Ficha({
  titulo,
  detalle,
  children,
}: {
  titulo: string
  detalle?: ReactNode
  children?: ReactNode
}) {
  return (
    <article className="min-w-0 border-t border-rule-strong py-5 grid gap-3">
      <div>
        <h3 className="font-semibold text-xl break-words">{titulo}</h3>
        <div className="text-ink-2 break-words">{detalle}</div>
      </div>
      {children}
    </article>
  )
}

export function Lista<T extends { id: string }>({
  items,
  texto,
  children,
}: {
  items: T[]
  texto: (item: T) => string
  children: (item: T) => ReactNode
}) {
  const [buscar, setBuscar] = useState('')
  const visibles = items.filter((item) => texto(item).toLowerCase().includes(buscar.trim().toLowerCase()))
  return (
    <div>
      <TextInput
        type="search"
        placeholder="Buscar…"
        aria-label="Buscar en la lista"
        value={buscar}
        onChange={(e) => setBuscar(e.target.value)}
      />
      <p className="my-3 text-sm text-ink-2" role="status">
        {visibles.length} de {items.length} registros
      </p>
      {visibles.map((item) => (
        <div key={item.id}>{children(item)}</div>
      ))}
    </div>
  )
}

export type Opcion = { id: string; nombre: string }
export function Campo({
  nombre,
  label,
  tipo = 'text',
  valor,
  opciones,
  opcional = false,
  max,
}: {
  nombre: string
  label: string
  tipo?: string
  valor?: string | number | null
  opciones?: (string | Opcion)[]
  opcional?: boolean
  max?: number
}) {
  const props = {
    name: nombre,
    required: !opcional,
    defaultValue: tipo === 'date' ? String(valor ?? '').slice(0, 10) : (valor ?? ''),
  }
  return (
    <label className="grid gap-1 text-sm font-medium">
      {label}
      {opciones ? (
        <SelectInput {...props}>
          <option value="">{opcional ? 'Sin especificar' : 'Selecciona…'}</option>
          {opciones.map((o) =>
            typeof o === 'string' ? (
              <option key={o}>{o}</option>
            ) : (
              <option key={o.id} value={o.id}>
                {o.nombre}
              </option>
            ),
          )}
        </SelectInput>
      ) : (
        <TextInput
          {...props}
          type={tipo}
          min={tipo === 'number' ? 0 : undefined}
          max={max}
          minLength={tipo === 'password' ? 8 : undefined}
          autoComplete={tipo === 'password' ? 'new-password' : undefined}
        />
      )}
    </label>
  )
}

type Valores = Record<string, string>
export function Accion({
  titulo,
  ruta,
  metodo = 'post',
  actualizar,
  children,
  preparar,
  confirmacion,
}: {
  titulo: string
  ruta: string
  metodo?: 'put' | 'post' | 'delete'
  actualizar: () => void
  children?: ReactNode
  preparar?: (datos: Valores) => unknown
  confirmacion?: string
}) {
  const [abierto, abrir] = useState(false)
  const [ocupado, bloquear] = useState(false)
  const [error, setError] = useState('')
  const enviando = useRef(false)
  const { notify } = useDialog()
  async function guardar(datos: Valores) {
    if (enviando.current) return
    enviando.current = true
    bloquear(true)
    try {
      const respuesta = await api[metodo](ruta, preparar ? preparar(datos) : datos)
      if (!respuesta.ok) {
        setError(respuesta.error ?? 'No se guardaron los cambios.')
        return
      }
      abrir(false)
      notify({ type: 'success', message: respuesta.body?.mensaje || 'Cambios guardados.' })
      actualizar()
    } finally {
      enviando.current = false
      bloquear(false)
    }
  }
  return (
    <>
      <MiniButton
        variant={metodo === 'delete' ? 'danger' : 'ghost'}
        onClick={() => {
          setError('')
          abrir(true)
        }}
      >
        {titulo}
      </MiniButton>
      {abierto && (
        <Sheet
          open
          onClose={() => {
            if (!ocupado) abrir(false)
          }}
          title={titulo}
        >
          <form
            className="grid gap-4"
            onSubmit={(e) => {
              e.preventDefault()
              if (e.currentTarget.querySelector('[aria-busy="true"], [data-campos] [role="alert"]')) {
                setError('Espera a que carguen todos los campos antes de guardar.')
                return
              }
              void guardar(Object.fromEntries(new FormData(e.currentTarget)) as Valores)
            }}
          >
            {confirmacion && <p>{confirmacion}</p>}
            <div data-campos className="grid gap-4">{children}</div>
            {error && (
              <p role="alert" className="text-bad">
                {error}
              </p>
            )}
            <MiniButton type="submit" disabled={ocupado}>
              {ocupado ? 'Guardando…' : children ? 'Guardar' : 'Confirmar'}
            </MiniButton>
          </form>
        </Sheet>
      )}
    </>
  )
}
export function Acciones({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap gap-2">{children}</div>
}

export function Indicadores({ valores }: { valores: Record<string, number> }) {
  return (
    <dl className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {Object.entries(valores).map(([label, n]) => (
        <div className="border-t border-rule-strong pt-3" key={label}>
          <dt className="text-ink-2">{label}</dt>
          <dd className="text-4xl font-semibold tabular-nums">{n}</dd>
        </div>
      ))}
    </dl>
  )
}
