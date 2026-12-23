import type { NewProduct } from '../src/data/products.ts'
import { drawProduct } from './images.ts'
import { readProducts } from './products.ts'

export { StockHub } from './stockHub.ts'

type StockRow = { product_id: number; qty: number }

// Верхняя граница для количества и цены — защита от опечаток и переполнения
const MAX_NUMBER = 1_000_000_000
const MAX_TEXT = 200
const DEFAULT_COLOR = '#b5652b'

const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'no-store', ...headers } })

const fail = (error: string, status: number) => json({ error }, status)

// Все остатки в виде { "id товара": число }
async function readStock(db: D1Database): Promise<Record<string, number>> {
  const { results } = await db
    .prepare('SELECT product_id, qty FROM stock ORDER BY product_id')
    .all<StockRow>()
  return Object.fromEntries(results.map((row) => [row.product_id, row.qty]))
}

// Тело запроса как объект; null, если это не JSON-объект
async function readBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await request.json()
    return typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : null
  } catch {
    return null
  }
}

async function changeStock(request: Request, db: D1Database): Promise<Response> {
  const body = await readBody(request)
  if (!body) return fail('Тело запроса должно быть JSON-объектом', 400)

  const { id, delta } = body
  if (typeof id !== 'number' || !Number.isSafeInteger(id)) {
    return fail('id должен быть целым числом', 400)
  }
  if (
    typeof delta !== 'number' ||
    !Number.isInteger(delta) ||
    delta === 0 ||
    Math.abs(delta) > MAX_NUMBER
  ) {
    return fail('delta должна быть целым числом, не равным нулю', 400)
  }

  // Новое значение считает сама база одним запросом, поэтому одновременные изменения
  // не теряются. Если товара не хватает, строка не меняется совсем
  const { meta } = await db
    .prepare('UPDATE stock SET qty = qty + ?1 WHERE product_id = ?2 AND qty + ?1 >= 0')
    .bind(delta, id)
    .run()

  const stock = await readStock(db)
  if (meta.changes === 0) {
    return id in stock
      ? fail(`Недостаточно товара: на складе осталось ${stock[id]}`, 409)
      : fail('Товар не найден', 404)
  }
  return json(stock)
}

// Проверяем поля нового товара по тем же правилам, что и форма
function parseProduct(body: Record<string, unknown>): NewProduct | string {
  const text = (key: string) => {
    const value = body[key]
    return typeof value === 'string' ? value.trim() : ''
  }
  const isCount = (value: unknown): value is number =>
    typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= MAX_NUMBER

  const name = text('name')
  const category = text('category')
  const material = text('material') || '—'
  const location = text('location').toUpperCase()
  const color = (text('color') || DEFAULT_COLOR).toLowerCase()
  const { price, stock, minStock } = body

  if (name.length < 3 || name.length > MAX_TEXT) return 'Название: от 3 до 200 символов'
  if (!category || category.length > MAX_TEXT) return 'Укажите категорию'
  if (material.length > MAX_TEXT) return 'Материал: не больше 200 символов'
  if (!/^[A-Z]-\d{2}$/.test(location)) return 'Ячейка должна быть в формате A-01'
  if (!/^#[0-9a-f]{6}$/.test(color)) return 'Цвет должен быть в формате #b5652b'
  if (typeof price !== 'number' || !(price > 0) || price > MAX_NUMBER) {
    return 'Цена должна быть больше 0 и не больше миллиарда'
  }
  if (!isCount(stock) || !isCount(minStock)) {
    return 'Остаток и мин. остаток: целые числа от 0 до миллиарда'
  }
  return { name, category, material, price, stock, minStock, location, color }
}

async function createProduct(request: Request, db: D1Database): Promise<Response> {
  const body = await readBody(request)
  if (!body) return fail('Тело запроса должно быть JSON-объектом', 400)

  const product = parseProduct(body)
  if (typeof product === 'string') return fail(product, 400)

  // batch — одна транзакция: товар и его остаток появятся вместе или не появятся вовсе.
  // id выдаёт база, поэтому два устройства не получат одинаковый
  await db.batch([
    db
      .prepare(
        `INSERT INTO products (name, category, material, price, min_stock, location, color)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        product.name,
        product.category,
        product.material,
        product.price,
        product.minStock,
        product.location,
        product.color,
      ),
    db
      .prepare('INSERT INTO stock (product_id, qty) VALUES (last_insert_rowid(), ?)')
      .bind(product.stock),
  ])

  return json(await readProducts(db), 201)
}

// Картинка товара из KV: ключ product:<id>, тип файла лежит в метаданных
async function readImage(id: string, images: KVNamespace): Promise<Response> {
  const { value, metadata } = await images.getWithMetadata<{ contentType?: string }>(
    `product:${id}`,
    'stream',
  )
  if (!value) return fail('Картинки нет', 404)

  return new Response(value, {
    headers: {
      'Content-Type': metadata?.contentType ?? 'application/octet-stream',
      'Cache-Control': 'public, max-age=3600',
      // SVG может содержать скрипты: запрещаем их, если файл откроют отдельно
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      'X-Content-Type-Options': 'nosniff',
    },
  })
}

// Единственный на весь склад Durable Object
const getHub = (env: Env) => env.STOCK_HUB.getByName('main')

// Рисует картинку для товара, у которого её ещё нет, и сохраняет в KV
async function createImage(id: number, env: Env): Promise<Response> {
  const product = (await readProducts(env.DB)).find((p) => p.id === id)
  if (!product) return fail('Товар не найден', 404)
  if (product.imageVersion > 0) return fail('У товара уже есть картинка', 409)

  const hub = getHub(env)
  const permission = await hub.startDrawing(id)
  if (permission === 'busy') return fail('Картинка уже рисуется', 409)
  if (permission === 'limit') return fail('На сегодня лимит картинок исчерпан', 429)

  try {
    const image = await drawProduct(env.AI, product)
    await env.IMAGES.put(`product:${id}`, image, { metadata: { contentType: 'image/jpeg' } })
    // Номер меняем последним: страницы запросят картинку, когда она уже сохранена
    await env.DB.prepare('UPDATE products SET image_version = image_version + 1 WHERE id = ?')
      .bind(id)
      .run()
  } catch (error) {
    console.error('Картинка не нарисована', error)
    return fail('Не получилось нарисовать. Попробуйте ещё раз', 502)
  } finally {
    await hub.finishDrawing(id)
  }
  return json(await readProducts(env.DB), 201)
}

export default {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url)
    const { method } = request

    // После удачного изменения сообщаем всем открытым страницам. Ответ этого не ждёт,
    // а сбой рассылки не отменяет уже сохранённое изменение
    const announce = (response: Response) => {
      if (response.ok) {
        ctx.waitUntil(
          getHub(env)
            .publish()
            .catch((error: unknown) => console.error('Рассылка не удалась', error)),
        )
      }
      return response
    }

    if (pathname === '/api/live') {
      if (method !== 'GET' || request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
        return json({ error: 'Нужно подключение по WebSocket' }, 426, { Upgrade: 'websocket' })
      }
      return getHub(env).fetch(request)
    }

    if (pathname === '/api/stock') {
      if (method === 'GET') return json(await readStock(env.DB))
      if (method === 'POST') return announce(await changeStock(request, env.DB))
      return json({ error: 'Метод не поддерживается' }, 405, { Allow: 'GET, POST' })
    }
    if (pathname === '/api/products') {
      if (method === 'GET') return json(await readProducts(env.DB))
      if (method === 'POST') return announce(await createProduct(request, env.DB))
      return json({ error: 'Метод не поддерживается' }, 405, { Allow: 'GET, POST' })
    }
    const imageId = pathname.match(/^\/api\/images\/(\d{1,15})$/)?.[1]
    if (imageId) {
      if (method === 'GET') return readImage(imageId, env.IMAGES)
      if (method === 'POST') return announce(await createImage(Number(imageId), env))
      return json({ error: 'Метод не поддерживается' }, 405, { Allow: 'GET, POST' })
    }
    if (pathname.startsWith('/api/')) return fail('Не найдено', 404)

    // Всё остальное — страница и её файлы
    return env.ASSETS.fetch(request)
  },
} satisfies ExportedHandler<Env>
