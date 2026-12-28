import { useState } from 'react'
import { Link } from 'react-router-dom'
import { getStatus, type Product, type ProductPatch } from '../data/products'
import { formatMoney } from '../utils/format'
import { EditProductForm } from './EditProductForm'
import { ProductImage } from './ProductImage'
import { StockBadge } from './StockBadge'

type Props = {
  product: Product
  canEdit: boolean
  categories: string[]
  onAdjust: (id: number, delta: number) => void
  drawing: boolean
  onDraw: (id: number) => void
  onUpdate: (id: number, patch: ProductPatch) => Promise<void>
  onDelete: (id: number) => Promise<void>
}

export function InventoryRow({
  product,
  canEdit,
  categories,
  onAdjust,
  drawing,
  onDraw,
  onUpdate,
  onDelete,
}: Props) {
  // Контролируемое поле количества: своё состояние у каждой строки.
  const [qty, setQty] = useState('1')
  const amount = Number(qty)
  const valid = Number.isInteger(amount) && amount > 0
  const [editing, setEditing] = useState(false)

  return (
    <>
      <tr>
        <td data-label="Товар">
          <div className="product">
            {/* key: новая картинка — новый компонент, прошлая ошибка загрузки забывается */}
            <ProductImage
              key={product.imageVersion}
              product={product}
              drawing={drawing}
              onDraw={canEdit ? onDraw : undefined}
            />
            <div>
              <p className="product__name">
                <Link to={`/product/${product.id}`}>{product.name}</Link>
              </p>
              <p className="product__meta">
                {product.sku} · {product.category} · {product.material}
              </p>
            </div>
          </div>
        </td>
        <td data-label="Ячейка">{product.location}</td>
        <td data-label="Цена">{formatMoney(product.price)}</td>
        <td data-label="Остаток">
          <span>
            <strong>{product.stock}</strong>
            <span className="muted"> / мин. {product.minStock}</span>
          </span>
        </td>
        <td data-label="Статус">
          <StockBadge status={getStatus(product)} />
        </td>
        {canEdit && (
          <>
            <td data-label="Движение">
              <div className="adjust">
                <input
                  type="number"
                  min={1}
                  className="input adjust__qty"
                  aria-label={`Количество для «${product.name}»`}
                  value={qty}
                  onChange={(e) => setQty(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn--in"
                  disabled={!valid}
                  onClick={() => onAdjust(product.id, amount)}
                  title="Приход"
                >
                  + Приход
                </button>
                <button
                  type="button"
                  className="btn btn--out"
                  disabled={!valid || amount > product.stock}
                  onClick={() => onAdjust(product.id, -amount)}
                  title="Отгрузка"
                >
                  − Отгрузка
                </button>
              </div>
            </td>
            <td data-label="Действия">
              <button type="button" className="btn btn--ghost" onClick={() => setEditing((v) => !v)}>
                {editing ? 'Закрыть' : 'Изменить'}
              </button>
            </td>
          </>
        )}
      </tr>
      {canEdit && editing && (
        <tr className="inventory__edit-row">
          <td colSpan={7}>
            <EditProductForm
              product={product}
              categories={categories}
              onSave={async (patch) => {
                await onUpdate(product.id, patch)
                setEditing(false)
              }}
              onDelete={() => onDelete(product.id)}
              onCancel={() => setEditing(false)}
            />
          </td>
        </tr>
      )}
    </>
  )
}
