import { useState } from 'react'
import type { Product } from '../data/products'

// Картинка товара из KV. Если её нет (например, у нового товара), остаётся цветной квадрат
export function ProductImage({ product }: { product: Product }) {
  const [failed, setFailed] = useState(false)

  return (
    <span className="product__image" style={{ background: product.color }}>
      {!failed && (
        // alt пустой: название товара написано рядом
        <img
          src={`/api/images/${product.id}`}
          alt=""
          width={56}
          height={56}
          onError={() => setFailed(true)}
        />
      )}
    </span>
  )
}
