import type { Product } from '../data/products'
import { formatMoney } from '../utils/format'

// Простая горизонтальная диаграмма: стоимость остатков по категориям.
export function CategoryChart({ products }: { products: Product[] }) {
  const totals = new Map<string, number>()
  for (const p of products) {
    totals.set(p.category, (totals.get(p.category) ?? 0) + p.price * p.stock)
  }
  const rows = [...totals].sort((a, b) => b[1] - a[1])
  const max = Math.max(...rows.map(([, v]) => v), 1)

  return (
    <ul className="chart">
      {rows.map(([category, value]) => (
        <li key={category} className="chart__row">
          <div className="chart__labels">
            <span>{category}</span>
            <span className="muted">{formatMoney(value)}</span>
          </div>
          <div className="chart__track">
            <div className="chart__bar" style={{ width: `${(value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  )
}
