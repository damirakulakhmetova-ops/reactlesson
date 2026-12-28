import { Link, useParams } from 'react-router-dom'
import { getStatus, type Product } from '../data/products'
import { formatMoney } from '../utils/format'
import { Panel } from './Panel'
import { ProductImage } from './ProductImage'
import { StockBadge } from './StockBadge'

type Props = {
  products: Product[]
  drawing: ReadonlySet<number>
  onDraw?: (id: number) => void
}

const backLink = (
  <Link className="btn btn--ghost" to="/">
    ← На склад
  </Link>
)

// Страница одного товара: /product/:id. Товары уже загружены в App — здесь просто
// ищем нужный по id из адреса, отдельного запроса к серверу не делаем
export function ProductPage({ products, drawing, onDraw }: Props) {
  const { id } = useParams()
  const product = products.find((p) => p.id === Number(id))

  if (!product) {
    return (
      <Panel title="Товар не найден" actions={backLink}>
        <p className="muted">Такого товара нет на складе, возможно, его удалили.</p>
      </Panel>
    )
  }

  return (
    <Panel title={product.name} actions={backLink}>
      <div className="product-page">
        <div className="product-page__image">
          <ProductImage
            key={product.imageVersion}
            product={product}
            drawing={drawing.has(product.id)}
            onDraw={onDraw}
          />
        </div>
        <div className="product-page__info">
          <p className="product__meta">
            {product.sku} · {product.category} · {product.material} · ячейка {product.location}
          </p>
          <p className="product-page__price">{formatMoney(product.price)}</p>
          <p className="product-page__stock">
            <StockBadge status={getStatus(product)} />
            <span className="muted">
              {' '}
              Остаток {product.stock} / мин. {product.minStock}
            </span>
          </p>
          {product.description ? (
            <p className="product-page__description">{product.description}</p>
          ) : (
            <p className="muted small">Описания пока нет.</p>
          )}
        </div>
      </div>
    </Panel>
  )
}
