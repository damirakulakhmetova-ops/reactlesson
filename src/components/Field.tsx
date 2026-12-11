import type { ReactNode } from 'react'

type Props = {
  label: string
  error?: string
  children: ReactNode
}

// Подпись + поле ввода (input/select) через children + текст ошибки.
export function Field({ label, error, children }: Props) {
  return (
    <label className={error ? 'field field--error' : 'field'}>
      <span className="field__label">{label}</span>
      {children}
      {error && <span className="field__error">{error}</span>}
    </label>
  )
}
