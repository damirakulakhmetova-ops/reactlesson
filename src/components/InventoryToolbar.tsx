import type { StockStatus } from '../data/products'

export type StatusFilter = 'all' | StockStatus
export type SortKey = 'name' | 'stock-asc' | 'stock-desc' | 'value-desc'

type Props = {
  search: string
  onSearchChange: (value: string) => void
  status: StatusFilter
  onStatusChange: (value: StatusFilter) => void
  sort: SortKey
  onSortChange: (value: SortKey) => void
}

// Все три поля — контролируемые: значение хранится в App,
// поле только показывает его и сообщает об изменениях через onChange.
export function InventoryToolbar({
  search,
  onSearchChange,
  status,
  onStatusChange,
  sort,
  onSortChange,
}: Props) {
  return (
    <div className="toolbar">
      <input
        type="search"
        className="input toolbar__search"
        placeholder="Поиск по названию или артикулу"
        aria-label="Поиск товара"
        value={search}
        onChange={(e) => onSearchChange(e.target.value)}
      />
      <select
        className="input"
        aria-label="Статус остатка"
        value={status}
        onChange={(e) => onStatusChange(e.target.value as StatusFilter)}
      >
        <option value="all">Все статусы</option>
        <option value="ok">В наличии</option>
        <option value="low">Мало</option>
        <option value="out">Нет на складе</option>
      </select>
      <select
        className="input"
        aria-label="Сортировка"
        value={sort}
        onChange={(e) => onSortChange(e.target.value as SortKey)}
      >
        <option value="name">По названию</option>
        <option value="stock-asc">Остаток ↑</option>
        <option value="stock-desc">Остаток ↓</option>
        <option value="value-desc">Стоимость ↓</option>
      </select>
    </div>
  )
}
