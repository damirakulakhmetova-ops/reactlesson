import type { Product, ProductPatch } from '../data/products'
import { InventoryRow } from './InventoryRow'

type Props = {
  products: Product[]
  categories: string[]
  onAdjust: (id: number, delta: number) => void
  // id товаров, для которых сейчас рисуется картинка
  drawing: ReadonlySet<number>
  onDraw: (id: number) => void
  onUpdate: (id: number, patch: ProductPatch) => Promise<void>
  onDelete: (id: number) => Promise<void>
}

export function InventoryTable({
  products,
  categories,
  onAdjust,
  drawing,
  onDraw,
  onUpdate,
  onDelete,
}: Props) {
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
          <th>Действия</th>
        </tr>
      </thead>
      <tbody>
        {products.map((p) => (
          <InventoryRow
            key={p.id}
            product={p}
            categories={categories}
            onAdjust={onAdjust}
            drawing={drawing.has(p.id)}
            onDraw={onDraw}
            onUpdate={onUpdate}
            onDelete={onDelete}
          />
        ))}
      </tbody>
    </table>
  )
}
