import { useEffect, useState } from 'react'
import './App.css'
import { ActivityLog } from './components/ActivityLog'
import { AddProductForm, type NewProduct } from './components/AddProductForm'
import { CategoryChart } from './components/CategoryChart'
import { CategoryFilter } from './components/CategoryFilter'
import {
  InventoryToolbar,
  type SortKey,
  type StatusFilter,
} from './components/InventoryToolbar'
import { InventoryTable } from './components/InventoryTable'
import { Layout } from './components/Layout'
import { LowStockList } from './components/LowStockList'
import { Panel } from './components/Panel'
import { StatCard } from './components/StatCard'
import {
  getStatus,
  initialMovements,
  initialProducts,
  type Movement,
  type Product,
} from './data/products'
import { formatMoney, formatNumber } from './utils/format'

const ALL = 'Все'

// Ключи, под которыми остатки и выбранная категория хранятся в localStorage
const PRODUCTS_KEY = 'sklad-products'
const CATEGORY_KEY = 'sklad-category'

const sorters: Record<SortKey, (a: Product, b: Product) => number> = {
  name: (a, b) => a.name.localeCompare(b.name, 'ru'),
  'stock-asc': (a, b) => a.stock - b.stock,
  'stock-desc': (a, b) => b.stock - a.stock,
  'value-desc': (a, b) => b.price * b.stock - a.price * a.stock,
}

// Проверяем, что объект из localStorage действительно похож на Product —
// если формат неожиданный (старая версия, чужие данные, обрезанный JSON), не используем его
function isValidProduct(p: unknown): p is Product {
  if (typeof p !== 'object' || p === null) return false
  const r = p as Record<string, unknown>
  return (
    typeof r.id === 'number' &&
    typeof r.name === 'string' &&
    typeof r.category === 'string' &&
    typeof r.price === 'number' &&
    typeof r.stock === 'number' &&
    typeof r.minStock === 'number'
  )
}

// Читаем остатки при старте: если в localStorage ничего нет, запись испорчена
// (не JSON, не массив, элементы не похожи на Product) — берём initialProducts
function loadProducts(): Product[] {
  const raw = localStorage.getItem(PRODUCTS_KEY)
  if (!raw) return initialProducts
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed) || !parsed.every(isValidProduct)) return initialProducts
    return parsed
  } catch {
    return initialProducts
  }
}

// Читаем выбранную категорию при старте, по умолчанию — «Все»
function loadCategory(): string {
  return localStorage.getItem(CATEGORY_KEY) ?? ALL
}

function App() {
  // Данные склада — читаем из localStorage один раз при первом рендере
  const [products, setProducts] = useState<Product[]>(loadProducts)
  const [movements, setMovements] = useState<Movement[]>(initialMovements)

  // Состояние контролируемых фильтров
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState(loadCategory)
  const [status, setStatus] = useState<StatusFilter>('all')
  const [sort, setSort] = useState<SortKey>('name')

  // Сохраняем остатки при каждом изменении products (нажатии + / − или добавлении товара)
  useEffect(() => {
    localStorage.setItem(PRODUCTS_KEY, JSON.stringify(products))
    console.log('сохраняю остатки')
  }, [products])

  // Сохраняем выбранную категорию отдельно — чтобы при обновлении страницы
  // остался открытым тот же фильтр
  useEffect(() => {
    localStorage.setItem(CATEGORY_KEY, category)
  }, [category])

  const productCategories = [...new Set(products.map((p) => p.category))]
  const categories = [ALL, ...productCategories]

  const query = search.trim().toLowerCase()
  const visible = products
    .filter((p) => category === ALL || p.category === category)
    .filter((p) => status === 'all' || getStatus(p) === status)
    .filter(
      (p) =>
        !query ||
        p.name.toLowerCase().includes(query) ||
        p.sku.toLowerCase().includes(query),
    )
    .sort(sorters[sort])

  // «Всего на складе»: пересчитывается из текущих product.stock при каждом рендере,
  // поэтому сразу меняется от кнопок + и − — отдельного эффекта для этого не нужно
  const totalUnits = products.reduce((sum, p) => sum + p.stock, 0)
  const totalValue = products.reduce((sum, p) => sum + p.price * p.stock, 0)
  const needRestock = products
    .filter((p) => getStatus(p) !== 'ok')
    .sort((a, b) => a.stock - b.stock)

  // «Заканчивается»: товары, у которых остаток меньше 3 — порог фиксированный,
  // в отличие от «Нужно пополнить», где у каждого товара свой minStock
  const runningOut = products.filter((p) => p.stock < 3)

  const logMovement = (entry: Omit<Movement, 'id' | 'date'>) =>
    setMovements((prev) => [
      { ...entry, id: (prev[0]?.id ?? 0) + 1, date: new Date().toISOString() },
      ...prev,
    ])

  const adjustStock = (id: number, delta: number) => {
    const product = products.find((p) => p.id === id)
    if (!product || product.stock + delta < 0) return

    setProducts((prev) =>
      prev.map((p) => (p.id === id ? { ...p, stock: p.stock + delta } : p)),
    )
    logMovement({
      productName: product.name,
      type: delta > 0 ? 'in' : 'out',
      qty: Math.abs(delta),
    })
  }

  const addProduct = (draft: NewProduct) => {
    const id = Math.max(0, ...products.map((p) => p.id)) + 1
    const product: Product = {
      ...draft,
      id,
      sku: `ST-${String(id).padStart(3, '0')}`,
      color: '#b5652b',
    }
    setProducts((prev) => [...prev, product])
    logMovement({ productName: product.name, type: 'new', qty: product.stock })
  }

  const resetFilters = () => {
    setSearch('')
    setCategory(ALL)
    setStatus('all')
    setSort('name')
  }

  return (
    <Layout>
      <section className="stats">
        <StatCard label="Позиций" hint="артикулов на складе">
          {products.length}
        </StatCard>
        <StatCard label="Единиц товара" hint="всего на полках">
          {formatNumber(totalUnits)}
        </StatCard>
        <StatCard label="Стоимость склада" hint="по розничной цене">
          {formatMoney(totalValue)}
        </StatCard>
        <StatCard
          label="Нужно пополнить"
          hint="мало или нет в наличии"
          tone={needRestock.length > 0 ? 'warning' : 'default'}
        >
          {needRestock.length}
        </StatCard>
        <StatCard
          label="Заканчивается"
          hint="остаток меньше 3"
          tone={runningOut.length > 0 ? 'warning' : 'default'}
        >
          {runningOut.length}
        </StatCard>
      </section>

      <div className="dashboard">
        <div className="dashboard__main">
          <Panel
            title="Остатки"
            actions={
              <button type="button" className="btn btn--ghost" onClick={resetFilters}>
                Сбросить
              </button>
            }
          >
            <InventoryToolbar
              search={search}
              onSearchChange={setSearch}
              status={status}
              onStatusChange={setStatus}
              sort={sort}
              onSortChange={setSort}
            />
            <CategoryFilter
              categories={categories}
              active={category}
              onChange={setCategory}
            />
            <p className="muted small">
              Показано {visible.length} из {products.length}
            </p>
            <InventoryTable products={visible} onAdjust={adjustStock} />
          </Panel>

          <Panel title="Стоимость по категориям">
            <CategoryChart products={products} />
          </Panel>
        </div>

        <aside className="dashboard__side">
          <Panel title="Требуют пополнения">
            <LowStockList products={needRestock} />
          </Panel>

          <Panel title="Новый товар">
            <AddProductForm categories={productCategories} onAdd={addProduct} />
          </Panel>

          <Panel title="Журнал операций">
            <ActivityLog movements={movements} />
          </Panel>
        </aside>
      </div>
    </Layout>
  )
}

export default App
