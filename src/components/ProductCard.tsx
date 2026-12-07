import type { Table } from '../data/tables'

const formatPrice = (value: number) =>
  new Intl.NumberFormat('ru-RU').format(value) + ' ₸'

type Props = {
  table: Table
  inCart: number
  onAdd: (id: number) => void
}

function TableIllustration({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 120 80" aria-hidden="true" className="card__art">
      <rect x="10" y="22" width="100" height="10" rx="3" fill={color} />
      <rect x="20" y="32" width="6" height="40" rx="2" fill={color} opacity="0.85" />
      <rect x="94" y="32" width="6" height="40" rx="2" fill={color} opacity="0.85" />
      <ellipse cx="60" cy="74" rx="48" ry="3" fill="currentColor" opacity="0.1" />
    </svg>
  )
}

export function ProductCard({ table, inCart, onAdd }: Props) {
  const discount = table.oldPrice
    ? Math.round((1 - table.price / table.oldPrice) * 100)
    : 0

  return (
    <article className="card">
      <div className="card__media" style={{ backgroundColor: `${table.color}22` }}>
        <TableIllustration color={table.color} />
        {discount > 0 && <span className="card__badge">−{discount}%</span>}
      </div>

      <div className="card__body">
        <p className="card__category">{table.category}</p>
        <h2 className="card__title">{table.name}</h2>
        <p className="card__desc">{table.description}</p>

        <dl className="card__specs">
          <div>
            <dt>Материал</dt>
            <dd>{table.material}</dd>
          </div>
          <div>
            <dt>Размер</dt>
            <dd>{table.size}</dd>
          </div>
        </dl>

        <div className="card__footer">
          <div className="card__prices">
            <span className="card__price">{formatPrice(table.price)}</span>
            {table.oldPrice && (
              <span className="card__old-price">{formatPrice(table.oldPrice)}</span>
            )}
          </div>
          <span className="card__rating" aria-label={`Рейтинг ${table.rating}`}>
            ★ {table.rating}
          </span>
        </div>

        <button
          type="button"
          className="card__button"
          disabled={!table.inStock}
          onClick={() => onAdd(table.id)}
        >
          {!table.inStock
            ? 'Нет в наличии'
            : inCart > 0
              ? `В корзине: ${inCart}`
              : 'В корзину'}
        </button>
      </div>
    </article>
  )
}
