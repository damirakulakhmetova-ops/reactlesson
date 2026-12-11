import { getStatus, type Product } from '../data/products'
import { StockBadge } from './StockBadge'

export function LowStockList({ products }: { products: Product[] }) {
  if (products.length === 0) {
    return <p className="empty">Все остатки в норме 👌</p>
  }

  return (
    <ul className="list">
      {products.map((p) => (
        <li key={p.id} className="list__item">
          <div>
            <p className="list__title">{p.name}</p>
            <p className="list__meta">
              Остаток {p.stock} из мин. {p.minStock} · дозаказать {p.minStock * 2 - p.stock} шт.
            </p>
          </div>
          <StockBadge status={getStatus(p)} />
        </li>
      ))}
    </ul>
  )
}
