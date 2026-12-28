import { useState } from 'react'
import type { Product } from '../data/products'

type Props = {
  product: Product
  drawing: boolean
  // Нет без входа: тогда остаётся просто цветной квадрат
  onDraw?: (id: number) => void
}

// Картинка товара из KV. Если её ещё нет — квадрат цвета товара с кнопкой «нарисовать»
export function ProductImage({ product, drawing, onDraw }: Props) {
  const [failed, setFailed] = useState(false)
  const hasImage = product.imageVersion > 0

  return (
    <span className="product__image" style={{ background: product.color }}>
      {hasImage && !failed && (
        // alt пустой: название товара написано рядом
        <img
          src={`/api/images/${product.id}?v=${product.imageVersion}`}
          alt=""
          width={56}
          height={56}
          onError={() => setFailed(true)}
        />
      )}
      {!hasImage && onDraw && (
        <button
          type="button"
          className={drawing ? 'product__draw product__draw--busy' : 'product__draw'}
          disabled={drawing}
          onClick={() => onDraw(product.id)}
          title={drawing ? 'Рисую картинку…' : 'Нарисовать картинку'}
          aria-label={
            drawing ? `Рисую картинку для «${product.name}»` : `Нарисовать картинку для «${product.name}»`
          }
        >
          ✨
        </button>
      )}
    </span>
  )
}
