import type { NewProduct, ProductPatch } from '../src/data/products.ts'
import { askAssistant, validateQuestion } from './assistant.ts'
import { checkPassword, clearedCookie, isAdmin, isConfigured, sessionCookie } from './auth.ts'
import { drawProduct } from './images.ts'
import { readProducts } from './products.ts'

export { StockHub } from './stockHub.ts'

type StockRow = { product_id: number; qty: number }

// Верхняя граница для количества и цены — защита от опечаток и переполнения
const MAX_NUMBER = 1_000_000_000
const MAX_TEXT = 200
const MAX_DESCRIPTION = 2000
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

// --- Проверка отдельных полей товара: общие правила для создания и для редактирования ---

const checkName = (v: unknown): string | true =>
  typeof v === 'string' && v.trim().length >= 3 && v.trim().length <= MAX_TEXT
    ? true
    : 'Название: от 3 до 200 символов'

const checkCategory = (v: unknown): string | true =>
  typeof v === 'string' && v.trim().length > 0 && v.trim().length <= MAX_TEXT
    ? true
    : 'Укажите категорию'

const checkMaterial = (v: unknown): string | true =>
  typeof v === 'string' && v.length <= MAX_TEXT ? true : 'Материал: не больше 200 символов'

const checkDescription = (v: unknown): string | true =>
  typeof v === 'string' && v.length <= MAX_DESCRIPTION
    ? true
    : `Описание: не больше ${MAX_DESCRIPTION} символов`

const checkLocation = (v: unknown): string | true =>
  typeof v === 'string' && /^[A-Z]-\d{2}$/.test(v.trim().toUpperCase())
    ? true
    : 'Ячейка должна быть в формате A-01'

const checkColor = (v: unknown): string | true =>
  typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v.trim())
    ? true
    : 'Цвет должен быть в формате #b5652b'

const checkPrice = (v: unknown): string | true =>
  typeof v === 'number' && v > 0 && v <= MAX_NUMBER
    ? true
    : 'Цена должна быть больше 0 и не больше миллиарда'

const isCount = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= MAX_NUMBER

const checkStock = (v: unknown): string | true =>
  isCount(v) ? true : 'Остаток: целое число от 0 до миллиарда'

const checkMinStock = (v: unknown): string | true =>
  isCount(v) ? true : 'Мин. остаток: целое число от 0 до миллиарда'

// Проверяем поля нового товара по тем же правилам, что и форма. Все поля обязательны
function parseProduct(body: Record<string, unknown>): NewProduct | string {
  const name = typeof body.name === 'string' ? body.name.trim() : ''
  const category = typeof body.category === 'string' ? body.category.trim() : ''
  const material = (typeof body.material === 'string' ? body.material.trim() : '') || '—'
  const description = typeof body.description === 'string' ? body.description.trim() : ''
  const location = (typeof body.location === 'string' ? body.location.trim() : '').toUpperCase()
  const color = ((typeof body.color === 'string' ? body.color.trim() : '') || DEFAULT_COLOR).toLowerCase()
  const { price, stock, minStock } = body

  for (const check of [
    checkName(name),
    checkCategory(category),
    checkMaterial(material),
    checkDescription(description),
    checkLocation(location),
    checkColor(color),
    checkPrice(price),
    checkStock(stock),
    checkMinStock(minStock),
  ]) {
    if (check !== true) return check
  }

  return {
    name,
    category,
    material,
    description,
    price: price as number,
    stock: stock as number,
    minStock: minStock as number,
    location,
    color,
  }
}

// Поля, которые можно менять в редакторе, и столбец/проверка для каждого.
// stock живёт в отдельной таблице stock, остальные — в products
const patchFields: Record<
  keyof NewProduct,
  { column: string; check: (v: unknown) => string | true; normalize: (v: unknown) => unknown }
> = {
  name: { column: 'name', check: checkName, normalize: (v) => (v as string).trim() },
  category: { column: 'category', check: checkCategory, normalize: (v) => (v as string).trim() },
  material: { column: 'material', check: checkMaterial, normalize: (v) => (v as string).trim() },
  description: {
    column: 'description',
    check: checkDescription,
    normalize: (v) => (v as string).trim(),
  },
  location: {
    column: 'location',
    check: checkLocation,
    normalize: (v) => (v as string).trim().toUpperCase(),
  },
  color: { column: 'color', check: checkColor, normalize: (v) => (v as string).trim().toLowerCase() },
  price: { column: 'price', check: checkPrice, normalize: (v) => v },
  minStock: { column: 'min_stock', check: checkMinStock, normalize: (v) => v },
  stock: { column: '', check: checkStock, normalize: (v) => v }, // идёт в таблицу stock, не products
}

// Разбираем частичное изменение: только поля, которые прислали, и только они проверяются.
// Пустое тело (ничего не прислали) — тоже ошибка, менять нечего
function parsePatch(body: Record<string, unknown>): ProductPatch | string {
  const patch: Record<string, unknown> = {}
  let any = false
  for (const [key, field] of Object.entries(patchFields) as [
    keyof NewProduct,
    (typeof patchFields)[keyof NewProduct],
  ][]) {
    if (!(key in body)) continue
    const check = field.check(body[key])
    if (check !== true) return check
    patch[key] = field.normalize(body[key])
    any = true
  }
  if (!any) return 'Нечего менять: не прислано ни одного поля'
  // Без этого числа сервер не узнает, что остаток успели изменить, и затёр бы его
  if ('stock' in patch) {
    if (!isCount(body.expectedStock)) return 'Вместе с остатком пришлите expectedStock — прежний остаток'
    patch.expectedStock = body.expectedStock
  }
  return patch as ProductPatch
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
        `INSERT INTO products (name, category, material, description, price, min_stock, location, color)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        product.name,
        product.category,
        product.material,
        product.description,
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

// Изменяет любое подмножество полей существующего товара. Остаток (stock) хранится
// отдельно от остальных полей, поэтому может понадобиться второй запрос в том же batch
async function updateProduct(id: number, request: Request, db: D1Database): Promise<Response> {
  const body = await readBody(request)
  if (!body) return fail('Тело запроса должно быть JSON-объектом', 400)

  const patch = parsePatch(body)
  if (typeof patch === 'string') return fail(patch, 400)

  const { stock, expectedStock, ...fields } = patch
  // Если меняют и остаток, то всё изменение проходит только при прежнем остатке.
  // batch — одна транзакция, а остаток меняется последним, поэтому условие верно для обеих команд
  const sameStock = stock === undefined ? '' : ' AND id IN (SELECT product_id FROM stock WHERE qty = ?)'
  const seen = stock === undefined ? [] : [expectedStock]

  const statements: D1PreparedStatement[] = []
  const columns = Object.entries(fields)
  if (columns.length > 0) {
    const setClause = columns
      .map(([key]) => `${patchFields[key as keyof NewProduct].column} = ?`)
      .join(', ')
    statements.push(
      db
        .prepare(`UPDATE products SET ${setClause} WHERE id = ?${sameStock}`)
        .bind(...columns.map(([, value]) => value), id, ...seen),
    )
  }
  if (stock !== undefined) {
    statements.push(
      db
        .prepare('UPDATE stock SET qty = ? WHERE product_id = ? AND qty = ?')
        .bind(stock, id, expectedStock),
    )
  }

  const results = await db.batch(statements)
  const changed = results.some((r) => r.meta.changes > 0)
  const products = await readProducts(db)
  if (!changed) {
    const current = products.find((p) => p.id === id)
    return current
      ? fail(`Остаток уже изменили: сейчас ${current.stock}. Проверьте число и сохраните ещё раз`, 409)
      : fail('Товар не найден', 404)
  }

  return json(products)
}

async function deleteProduct(id: number, db: D1Database): Promise<Response> {
  const results = await db.batch([
    db.prepare('DELETE FROM stock WHERE product_id = ?').bind(id),
    db.prepare('DELETE FROM products WHERE id = ?').bind(id),
  ])
  const changed = results.some((r) => r.meta.changes > 0)
  if (!changed) return fail('Товар не найден', 404)

  return json(await readProducts(db))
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

// Отвечает на вопрос о складе. Доступно всем, без входа — помощник только читает
async function assistant(request: Request, env: Env): Promise<Response> {
  const body = await readBody(request)
  const question = validateQuestion(body?.question)
  if (!question) return fail('Вопрос: от 1 до 500 символов', 400)

  // Лимит проверяем до обращения к модели, чтобы лишние вопросы ничего не тратили
  if (!(await getHub(env).registerQuestion())) {
    return fail('На сегодня лимит вопросов исчерпан. Попробуйте завтра', 429)
  }

  const result = await askAssistant(question, env.AI, env.DB)
  return json(result)
}

async function login(request: Request, env: Env): Promise<Response> {
  if (!isConfigured(env)) return fail('Пароль ещё не настроен на сервере', 503)

  const password = (await readBody(request))?.password
  if (typeof password !== 'string' || password.length > MAX_TEXT) {
    return fail('Введите пароль', 400)
  }

  const address = request.headers.get('CF-Connecting-IP') ?? 'local'
  const hub = getHub(env)
  if (!(await hub.registerLogin(address))) {
    return fail('Слишком много попыток. Попробуйте через 15 минут', 429)
  }
  if (!(await checkPassword(password, env))) return fail('Неверный пароль', 401)

  await hub.resetLogin(address)
  return json({ admin: true }, 200, { 'Set-Cookie': await sessionCookie(request, env) })
}

export default {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url)
    const { method } = request

    if (pathname === '/api/session' && method === 'GET') {
      return json({ admin: await isAdmin(request, env) })
    }
    if (pathname === '/api/login' && method === 'POST') return login(request, env)
    if (pathname === '/api/logout' && method === 'POST') {
      return json({ admin: false }, 200, { 'Set-Cookie': clearedCookie(request) })
    }

    // Смотреть склад и спрашивать помощника могут все, а всё, что меняет данные, —
    // только после входа. Проверка стоит до маршрутов, поэтому новый запрос на
    // изменение тоже будет закрыт
    const isPublicWrite = pathname === '/api/assistant'
    if (
      pathname.startsWith('/api/') &&
      method !== 'GET' &&
      !isPublicWrite &&
      !(await isAdmin(request, env))
    ) {
      return fail('Войдите, чтобы менять склад', 401)
    }

    if (pathname === '/api/assistant') {
      if (method === 'POST') return assistant(request, env)
      return json({ error: 'Метод не поддерживается' }, 405, { Allow: 'POST' })
    }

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
    const productId = pathname.match(/^\/api\/products\/(\d{1,15})$/)?.[1]
    if (productId) {
      const id = Number(productId)
      if (method === 'PATCH') return announce(await updateProduct(id, request, env.DB))
      if (method === 'DELETE') return announce(await deleteProduct(id, env.DB))
      return json({ error: 'Метод не поддерживается' }, 405, { Allow: 'PATCH, DELETE' })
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
