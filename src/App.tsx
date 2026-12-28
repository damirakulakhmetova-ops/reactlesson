import { useCallback, useEffect, useRef, useState } from 'react'
import { Route, Routes } from 'react-router-dom'
import './App.css'
import {
  changeStock,
  createProduct,
  deleteProduct,
  drawImage,
  fetchProducts,
  fetchSession,
  logout,
  setUnauthorizedHandler,
  updateProduct,
} from './api'
import { connectLive } from './live'
import { ActivityLog } from './components/ActivityLog'
import { AddProductForm } from './components/AddProductForm'
import { AssistantPanel } from './components/AssistantPanel'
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
import { LoginDialog } from './components/LoginDialog'
import { Panel } from './components/Panel'
import { ProductPage } from './components/ProductPage'
import { StatCard } from './components/StatCard'
import {
  getStatus,
  initialMovements,
  type Movement,
  type NewProduct,
  type Product,
  type ProductPatch,
} from './data/products'
import { formatMoney, formatNumber } from './utils/format'

const ALL = 'Все'

// Запасной вариант: как часто забираем изменения, пока нет связи по WebSocket
const REFRESH_MS = 15_000

// Ключ, под которым выбранная категория хранится в localStorage
const CATEGORY_KEY = 'sklad-category'

const sorters: Record<SortKey, (a: Product, b: Product) => number> = {
  name: (a, b) => a.name.localeCompare(b.name, 'ru'),
  'stock-asc': (a, b) => a.stock - b.stock,
  'stock-desc': (a, b) => b.stock - a.stock,
  'value-desc': (a, b) => b.price * b.stock - a.price * a.stock,
}

// Читаем выбранную категорию при старте, по умолчанию — «Все»
function loadCategory(): string {
  return localStorage.getItem(CATEGORY_KEY) ?? ALL
}

function App() {
  // Данные склада приходят из общей базы через API
  const [products, setProducts] = useState<Product[]>([])
  const [loaded, setLoaded] = useState(false)
  // Ошибка загрузки исчезает при следующем удачном обновлении,
  // ошибка действия — когда её закроют или следующее действие пройдёт
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')
  const error = actionError || loadError
  const [movements, setMovements] = useState<Movement[]>(initialMovements)

  // Товары, для которых эта страница сейчас рисует картинку
  const [drawing, setDrawing] = useState<ReadonlySet<number>>(new Set())

  // Вход: без него склад можно только смотреть. Настоящая проверка — на сервере,
  // здесь лишь прячем кнопки, которые всё равно не сработают
  const [admin, setAdmin] = useState(false)
  const [loginOpen, setLoginOpen] = useState(false)

  // Состояние контролируемых фильтров
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState(loadCategory)
  const [status, setStatus] = useState<StatusFilter>('all')
  const [sort, setSort] = useState<SortKey>('name')

  // Ответы могут прийти не по порядку: номер запроса не даёт старому ответу
  // затереть более новый
  const lastRequest = useRef(0)
  const lastApplied = useRef(0)

  const applyResponse = useCallback(
    (request: number, update: (prev: Product[]) => Product[]) => {
      if (request < lastApplied.current) return
      lastApplied.current = request
      setProducts(update)
    },
    [],
  )

  const refresh = useCallback(() => {
    const request = ++lastRequest.current
    return fetchProducts().then(
      (fresh) => {
        applyResponse(request, () => fresh)
        setLoaded(true)
        setLoadError('')
      },
      (e: Error) => setLoadError(e.message),
    )
  }, [applyResponse])

  // Товары загружаем при открытии, при возврате на вкладку и после каждого подключения
  // WebSocket (вдруг что-то пропустили без связи). Дальше изменения присылает сервер
  useEffect(() => {
    const refreshIfVisible = () => {
      if (document.visibilityState === 'visible') void refresh()
    }
    void refresh()
    const live = connectLive({
      onOpen: () => void refresh(),
      onProducts: (fresh) => {
        applyResponse(++lastRequest.current, () => fresh)
        setLoaded(true)
        setLoadError('')
      },
    })
    const timer = setInterval(() => {
      if (!live.isOpen()) refreshIfVisible()
    }, REFRESH_MS)
    document.addEventListener('visibilitychange', refreshIfVisible)
    return () => {
      live.close()
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refreshIfVisible)
    }
  }, [refresh, applyResponse])

  useEffect(() => {
    fetchSession().then(
      (session) => setAdmin(session.admin),
      () => {}, // нет связи — об этом уже сообщит загрузка товаров
    )
    // Вход истёк посреди работы: просим пароль, но открытые формы не закрываем,
    // чтобы введённое не пропало
    setUnauthorizedHandler(() => setLoginOpen(true))
    return () => setUnauthorizedHandler(() => {})
  }, [])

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

  const adjustStock = async (id: number, delta: number) => {
    const product = products.find((p) => p.id === id)
    if (!product) return

    const request = ++lastRequest.current
    try {
      const stock = await changeStock(id, delta)
      applyResponse(request, (prev) =>
        prev.map((p) => ({ ...p, stock: stock[p.id] ?? p.stock })),
      )
      setActionError('')
      logMovement({
        productName: product.name,
        type: delta > 0 ? 'in' : 'out',
        qty: Math.abs(delta),
      })
    } catch (e) {
      // Скорее всего остаток изменили с другого устройства — показываем свежие данные
      await refresh()
      setActionError(`${product.name}: ${(e as Error).message}`)
    }
  }

  // Картинку рисует Workers AI на сервере, это занимает несколько секунд
  const drawProductImage = async (id: number) => {
    setDrawing((prev) => new Set(prev).add(id))
    try {
      const fresh = await drawImage(id)
      // Номер берём после ответа: рисование долгое, а данные сервер прочитал в самом конце
      applyResponse(++lastRequest.current, () => fresh)
      setActionError('')
    } catch (e) {
      setActionError(`Картинка: ${(e as Error).message}`)
    } finally {
      setDrawing((prev) => new Set([...prev].filter((other) => other !== id)))
    }
  }

  // Ошибку не перехватываем: её покажет сама форма
  const addProduct = async (draft: NewProduct) => {
    const request = ++lastRequest.current
    const saved = await createProduct(draft)
    applyResponse(request, () => saved)
    logMovement({ productName: draft.name, type: 'new', qty: draft.stock })

    // Товар уже сохранён, картинку рисуем следом и форму не задерживаем
    const added = saved.findLast((p) => p.name === draft.name && p.imageVersion === 0)
    if (added) void drawProductImage(added.id)
  }

  // Ошибку не перехватываем: её покажет сама форма редактирования
  const updateProductField = async (id: number, patch: ProductPatch) => {
    const request = ++lastRequest.current
    try {
      const saved = await updateProduct(id, patch)
      applyResponse(request, () => saved)
      setActionError('')
    } catch (e) {
      // Возможно, товар изменили с другого устройства — форма должна увидеть свежие данные
      await refresh()
      throw e
    }
  }

  const deleteProductRow = async (id: number) => {
    const product = products.find((p) => p.id === id)
    const request = ++lastRequest.current
    const saved = await deleteProduct(id)
    applyResponse(request, () => saved)
    setActionError('')
    if (product) logMovement({ productName: product.name, type: 'out', qty: product.stock })
  }

  const handleLogout = async () => {
    try {
      await logout()
      setAdmin(false)
      setActionError('')
    } catch (e) {
      setActionError(`Выход: ${(e as Error).message}`)
    }
  }

  const resetFilters = () => {
    setSearch('')
    setCategory(ALL)
    setStatus('all')
    setSort('name')
  }

  if (!loaded) {
    return (
      <Layout>
        {error ? (
          <div className="empty" role="alert">
            <p>Не удалось загрузить склад. {error}</p>
            <button type="button" className="btn btn--primary" onClick={refresh}>
              Повторить
            </button>
          </div>
        ) : (
          <p className="empty">Загружаю склад…</p>
        )}
      </Layout>
    )
  }

  return (
    <Layout
      actions={
        <button
          type="button"
          className="btn btn--ghost"
          onClick={admin ? handleLogout : () => setLoginOpen(true)}
        >
          {admin ? 'Выйти' : 'Войти'}
        </button>
      }
    >
      {loginOpen && (
        <LoginDialog
          onSuccess={() => {
            setAdmin(true)
            setLoginOpen(false)
            setActionError('')
          }}
          onClose={() => setLoginOpen(false)}
        />
      )}

      {error && (
        <div className="notice" role="alert">
          <span>{error}</span>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => {
              setActionError('')
              setLoadError('')
            }}
          >
            Закрыть
          </button>
        </div>
      )}

      <Routes>
        <Route
          path="/"
          element={
            <>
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
                    <InventoryTable
                      products={visible}
                      canEdit={admin}
                      categories={productCategories}
                      onAdjust={adjustStock}
                      drawing={drawing}
                      onDraw={drawProductImage}
                      onUpdate={updateProductField}
                      onDelete={deleteProductRow}
                    />
                  </Panel>

                  <Panel title="Стоимость по категориям">
                    <CategoryChart products={products} />
                  </Panel>
                </div>

                <aside className="dashboard__side">
                  <Panel title="Спросите склад">
                    <AssistantPanel />
                  </Panel>

                  <Panel title="Требуют пополнения">
                    <LowStockList products={needRestock} />
                  </Panel>

                  {admin && (
                    <Panel title="Новый товар">
                      <AddProductForm categories={productCategories} onAdd={addProduct} />
                    </Panel>
                  )}

                  <Panel title="Журнал операций">
                    <ActivityLog movements={movements} />
                  </Panel>
                </aside>
              </div>
            </>
          }
        />
        <Route
          path="/product/:id"
          element={
            <ProductPage
              products={products}
              drawing={drawing}
              onDraw={admin ? drawProductImage : undefined}
            />
          }
        />
      </Routes>
    </Layout>
  )
}

export default App
