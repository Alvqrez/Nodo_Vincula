import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import { api } from './api'

function crearCache() {
  const fotos = new Map<string, string | null>()
  const pendientes = new Map<string, symbol>()
  const listeners = new Set<() => void>()

  function actualizar(id: string, foto: string | null) {
    // Una escritura local invalida cualquier lectura iniciada antes de ella.
    pendientes.delete(id)
    fotos.set(id, foto)
    listeners.forEach((notificar) => notificar())
  }

  async function cargar(id: string) {
    if (fotos.has(id) || pendientes.has(id)) return
    const solicitud = Symbol()
    pendientes.set(id, solicitud)
    const r = await api.get<{ foto: string | null }>('/fotos/' + encodeURIComponent(id))
    if (pendientes.get(id) !== solicitud) return
    pendientes.delete(id)
    if (r.ok && r.body) actualizar(id, r.body.foto)
  }

  function suscribir(notificar: () => void) {
    listeners.add(notificar)
    return () => {
      listeners.delete(notificar)
    }
  }

  return { fotos, actualizar, cargar, suscribir }
}

const Fotos = createContext<ReturnType<typeof crearCache> | null>(null)

export function FotosProvider({ children }: { children: ReactNode }) {
  const [cache] = useState(crearCache)
  return <Fotos.Provider value={cache}>{children}</Fotos.Provider>
}

function useCache() {
  const cache = useContext(Fotos)
  if (!cache) throw new Error('Se requiere FotosProvider')
  return cache
}

export function useActualizarFoto() {
  return useCache().actualizar
}

export function useFoto(id: string | undefined) {
  const cache = useCache()
  useEffect(() => {
    if (!id) return
    const cargar = () => {
      void cache.cargar(id)
    }
    cargar()
    window.addEventListener('online', cargar)
    return () => window.removeEventListener('online', cargar)
  }, [cache, id])
  return useSyncExternalStore(cache.suscribir, () => (id ? (cache.fotos.get(id) ?? null) : null))
}
