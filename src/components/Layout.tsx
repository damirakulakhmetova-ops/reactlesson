import type { ReactNode } from 'react'
import { Header } from './Header'

type Props = {
  children: ReactNode
}

// Каркас страницы: шапка сверху, всё остальное приходит через children.
export function Layout({ children }: Props) {
  return (
    <>
      <Header />
      <main className="main">{children}</main>
    </>
  )
}
