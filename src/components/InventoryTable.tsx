import type { Product } from '../data/products'
import { InventoryRow } from './InventoryRow'

type Props = {
  products: Product[]
  onAdjust: (id: number, delta: number) => void
}

export function InventoryTable({ products, onAdjust }: Props) {
  if (products.length === 0) {
    return <p className="empty">Ничего не найдено. Измените фильтры.</p>
  }

  return (
    <table className="inventory">
      <thead>
        <tr>
          <th>Товар</th>
          <th>Ячейка</th>
          <th>Цена</th>
          <th>Остаток</th>
          <th>Статус</th>
          <th>Движение</th>
        </tr>
      </thead>
      <tbody>
        {products.map((p) => (
          <InventoryRow key={p.id} product={p} onAdjust={onAdjust} />
        ))}
      </tbody>
    </table>
  )
}
