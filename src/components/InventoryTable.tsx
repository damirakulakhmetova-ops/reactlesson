import type { Product } from '../data/products'
import { InventoryRow } from './InventoryRow'

type Props = {
  products: Product[]
  onAdjust: (id: number, delta: number) => void
  // id товаров, для которых сейчас рисуется картинка
  drawing: ReadonlySet<number>
  onDraw: (id: number) => void
}

export function InventoryTable({ products, onAdjust, drawing, onDraw }: Props) {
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
          <InventoryRow
            key={p.id}
            product={p}
            onAdjust={onAdjust}
            drawing={drawing.has(p.id)}
            onDraw={onDraw}
          />
        ))}
      </tbody>
    </table>
  )
}
