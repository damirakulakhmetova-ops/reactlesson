import type { ReactNode } from 'react'
import { Header } from './Header'

type Props = {
  // Кнопки в шапке, рядом с переключателем темы
  actions?: ReactNode
  children: ReactNode
}

// Каркас страницы: шапка сверху, всё остальное приходит через children.
export function Layout({ actions, children }: Props) {
  return (
    <>
      <Header>{actions}</Header>
      <main className="main">{children}</main>
    </>
  )
}
