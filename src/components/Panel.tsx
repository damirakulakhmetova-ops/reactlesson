import type { ReactNode } from 'react'

type Props = {
  title: string
  actions?: ReactNode
  className?: string
  children: ReactNode
}

// Универсальная карточка-обёртка: заголовок + любое содержимое через children.
export function Panel({ title, actions, className, children }: Props) {
  return (
    <section className={className ? `panel ${className}` : 'panel'}>
      <div className="panel__head">
        <h2 className="panel__title">{title}</h2>
        {actions}
      </div>
      {children}
    </section>
  )
}
