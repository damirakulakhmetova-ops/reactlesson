import type { Movement, MovementType } from '../data/products'
import { formatDateTime } from '../utils/format'

const labels: Record<MovementType, string> = {
  in: 'Приход',
  out: 'Отгрузка',
  new: 'Новый товар',
}

export function ActivityLog({ movements }: { movements: Movement[] }) {
  return (
    <ol className="list">
      {movements.slice(0, 8).map((m) => (
        <li key={m.id} className="list__item">
          <div>
            <p className="list__title">{m.productName}</p>
            <p className="list__meta">
              {labels[m.type]} · {formatDateTime(m.date)}
            </p>
          </div>
          <span className={`qty qty--${m.type}`}>
            {m.type === 'out' ? '−' : '+'}
            {m.qty}
          </span>
        </li>
      ))}
    </ol>
  )
}
