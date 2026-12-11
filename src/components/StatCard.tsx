import type { ReactNode } from 'react'

type Props = {
  label: string
  hint?: string
  tone?: 'default' | 'warning'
  children: ReactNode
}

// Значение показателя передаётся через children.
export function StatCard({ label, hint, tone = 'default', children }: Props) {
  return (
    <div className={`stat stat--${tone}`}>
      <p className="stat__label">{label}</p>
      <p className="stat__value">{children}</p>
      {hint && <p className="stat__hint">{hint}</p>}
    </div>
  )
}
