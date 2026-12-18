/** Presenta el nombre y los elementos de marca utilizados en la interfaz. */

import type { CSSProperties } from 'react'

/** Símbolo de NODO sin modificar: punto + anillo abierto (la conexión posible). Solo para hablar de NODO. */
export function NodoMark({ size = 28, animated = false, className = '' }: { size?: number; animated?: boolean; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className={className}>
      <circle cx="16" cy="16" r="10" fill="none" stroke="#FF5A1F" strokeWidth="3.5" strokeLinecap="round"
        strokeDasharray="46 17" transform="rotate(-50 16 16)" className={animated ? 'draw' : undefined}
        style={animated ? ({ '--len': 63 } as CSSProperties) : undefined} />
      <circle cx="16" cy="16" r="3.5" fill="currentColor" />
    </svg>
  )
}

/** Símbolo de NODO Vincula: un segundo punto llega a la abertura del anillo (la conexión hecha). */
export function VinculaMark({ size = 28, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className={className}>
      <path d="M26.8 13.9A11 11 0 1 1 16 5" fill="none" stroke="#FF5A1F" strokeWidth="3.75" strokeLinecap="round" />
      <circle cx="16" cy="16" r="3.75" fill="currentColor" />
      <circle cx="23.78" cy="8.22" r="3.75" fill="currentColor" />
    </svg>
  )
}

/** Firma "NODO Vincula": el símbolo de la app + su nombre. */
export function Lockup({ size = 'md', className = '' }: { size?: 'sm' | 'md' | 'lg'; className?: string }) {
  const s = { sm: { mark: 22, text: 'text-base' }, md: { mark: 28, text: 'text-xl' }, lg: { mark: 44, text: 'text-4xl' } }[size]
  return (
    <span className={`inline-flex items-center gap-2 font-display font-bold tracking-tight text-ink ${s.text} ${className}`}>
      <VinculaMark size={s.mark} />
      <span>NODO</span>
      <span className="font-medium text-ink-2">Vincula</span>
    </span>
  )
}
