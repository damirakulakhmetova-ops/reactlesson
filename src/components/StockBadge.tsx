import type { StockStatus } from '../data/products'

const labels: Record<StockStatus, string> = {
  ok: 'В наличии',
  low: 'Мало',
  out: 'Нет',
}

export function StockBadge({ status }: { status: StockStatus }) {
  return <span className={`badge badge--${status}`}>{labels[status]}</span>
}
