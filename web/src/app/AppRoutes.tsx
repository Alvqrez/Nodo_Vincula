/** Valida el estado de sesión y monta las rutas disponibles para cada rol. */

import { lazy, Suspense, type ReactNode } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router'
import { FotosProvider } from '@/lib/fotos'
import AppShell from './AppShell'
import { SkeletonRows } from '@/components/app'
import { NotificacionesProvider } from '@/lib/notificaciones'
import { SocketProvider } from '@/lib/socket'
import { useSession, type Rol } from '@/lib/session'

// Las pantallas se importan de forma diferida cuando el usuario entra en su ruta.
const p = {
  asesorInicio: lazy(() => import('@/pantallas/asesor/Inicio')),
  asesorProyectos: lazy(() => import('@/pantallas/asesor/Proyectos')),
  revision: lazy(() => import('@/pantallas/asesor/Revision')),
  jefeInicio: lazy(() => import('@/pantallas/jefe/Inicio')),
  empresas: lazy(() => import('@/pantallas/jefe/Empresas')),
  proyectos: lazy(() => import('@/pantallas/jefe/Proyectos')),
  asignacion: lazy(() => import('@/pantallas/jefe/Asignacion')),
  jefeSeguimiento: lazy(() => import('@/pantallas/jefe/Seguimiento')),
  fuentes: lazy(() => import('@/pantallas/jefe/Fuentes')),
  estadisticas: lazy(() => import('@/pantallas/jefe/Estadisticas')),
  administracion: lazy(() => import('@/pantallas/jefe/Administracion')),
  residenteInicio: lazy(() => import('@/pantallas/residente/Inicio')),
  seguimiento: lazy(() => import('@/pantallas/residente/Seguimiento')),
  fuente: lazy(() => import('@/pantallas/residente/Fuente')),
  preliminar: lazy(() => import('@/pantallas/residente/Preliminar')),
  parciales: lazy(() => import('@/pantallas/residente/Parciales')),
  final: lazy(() => import('@/pantallas/residente/Final')),
  avisos: lazy(() => import('@/pantallas/compartidas/Avisos')),
  calendario: lazy(() => import('@/pantallas/compartidas/Calendario')),
  perfil: lazy(() => import('@/pantallas/compartidas/Perfil')),
}

// Estas rutas definen la navegación de cada rol. Express aplica los permisos de las operaciones.
const RUTAS: Record<Rol, { path: string; el: ReactNode }[]> = {
  residente: [
    { path: '', el: <p.residenteInicio /> },
    { path: 'seguimiento', el: <p.seguimiento /> },
    { path: 'fuente', el: <p.fuente /> },
    { path: 'reportes', el: <Navigate to="/app/reportes/preliminar" replace /> },
    { path: 'reportes/preliminar', el: <p.preliminar /> },
    { path: 'reportes/parciales', el: <p.parciales /> },
    { path: 'reportes/final', el: <p.final /> },
  ],
  asesor: [
    { path: '', el: <p.asesorInicio /> },
    { path: 'proyectos', el: <p.asesorProyectos /> },
    { path: 'revision', el: <p.revision /> },
  ],
  jefe: [
    { path: '', el: <p.jefeInicio /> },
    { path: 'empresas', el: <p.empresas /> },
    { path: 'proyectos', el: <p.proyectos /> },
    { path: 'asignacion', el: <p.asignacion /> },
    { path: 'seguimiento', el: <p.jefeSeguimiento /> },
    { path: 'fuentes', el: <p.fuentes /> },
    { path: 'estadisticas', el: <p.estadisticas /> },
    { path: 'administracion', el: <p.administracion /> },
  ],
}
// Cualquier rol autenticado puede abrir estas pantallas.
const COMPARTIDAS = [
  { path: 'avisos', el: <p.avisos /> },
  { path: 'calendario', el: <p.calendario /> },
  { path: 'perfil', el: <p.perfil /> },
]

/** /app/*: exige sesión; cada rol solo ve sus rutas (los permisos reales los aplica el backend). */
export default function AppRoutes() {
  const { estado, usuario } = useSession()
  const location = useLocation()
  if (estado === 'cargando')
    return (
      <div className="mx-auto max-w-3xl p-10">
        <SkeletonRows rows={5} label="Abriendo tu expediente" />
      </div>
    )
  if (estado !== 'dentro' || !usuario)
    return <Navigate to="/acceso" replace state={{ desde: location.pathname }} />
  return (
    <SocketProvider usuario={usuario}>
      <NotificacionesProvider>
        <FotosProvider key={usuario.id}>
          <AppShell>
            <Suspense fallback={<SkeletonRows rows={5} />}>
              <Routes>
                {[...RUTAS[usuario.rol], ...COMPARTIDAS].map((r) => (
                  <Route key={r.path || 'inicio'} path={r.path} element={r.el} index={r.path === ''} />
                ))}
                <Route path="*" element={<Navigate to="/app" replace />} />
              </Routes>
            </Suspense>
          </AppShell>
        </FotosProvider>
      </NotificacionesProvider>
    </SocketProvider>
  )
}
