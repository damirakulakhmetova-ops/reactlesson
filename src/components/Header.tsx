import type { ReactNode } from 'react'
import { ThemeToggle } from './ThemeToggle'

const today = new Intl.DateTimeFormat('ru-RU', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
}).format(new Date())

export function Header({ children }: { children?: ReactNode }) {
  return (
    <header className="header">
      <div>
        <span className="header__logo">СтолДом</span>
        <span className="header__subtitle">Склад</span>
      </div>
      <div className="header__actions">
        <span className="header__date">{today}</span>
        {children}
        <ThemeToggle />
      </div>
    </header>
  )
}
