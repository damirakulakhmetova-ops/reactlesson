import { useState } from 'react'
import { getStatus, type Product } from '../data/products'
import { formatMoney } from '../utils/format'
import { ProductImage } from './ProductImage'
import { StockBadge } from './StockBadge'

type Props = {
  product: Product
  onAdjust: (id: number, delta: number) => void
}

export function InventoryRow({ product, onAdjust }: Props) {
  // Контролируемое поле количества: своё состояние у каждой строки.
  const [qty, setQty] = useState('1')
  const amount = Number(qty)
  const valid = Number.isInteger(amount) && amount > 0

  return (
    <tr>
      <td data-label="Товар">
        <div className="product">
          <ProductImage product={product} />
          <div>
            <p className="product__name">{product.name}</p>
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
    </tr>
  )
}
