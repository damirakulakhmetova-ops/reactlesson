export type Product = {
  id: number
  sku: string
  name: string
  category: string
  material: string
  description: string
  price: number
  stock: number
  minStock: number
  location: string
  color: string
  // 0 — картинки нет, дальше номер растёт с каждой новой картинкой
  imageVersion: number
}

// То, что вводят в форме: id и артикул назначает сервер, картинка появляется позже
export type NewProduct = Omit<Product, 'id' | 'sku' | 'imageVersion'>

// Частичное изменение существующего товара: любое подмножество полей формы.
// expectedStock — остаток, который видел человек, когда менял число: если на складе
// уже другое, сервер откажет, а не затрёт чужое изменение
export type ProductPatch = Partial<NewProduct> & { expectedStock?: number }

// Сообщение, которое сервер рассылает по WebSocket после каждого изменения
export type LiveMessage = { type: 'products'; products: Product[] }

export type MovementType = 'in' | 'out' | 'new'

export type Movement = {
  id: number
  productName: string
  type: MovementType
  qty: number
  date: string
}

export type StockStatus = 'ok' | 'low' | 'out'

export const getStatus = (p: Product): StockStatus =>
  p.stock === 0 ? 'out' : p.stock < p.minStock ? 'low' : 'ok'

export const initialMovements: Movement[] = [
  { id: 3, productName: 'Журнальный стол «Куб»', type: 'in', qty: 10, date: '2026-12-10T15:20:00' },
  { id: 2, productName: 'Письменный стол «Лофт»', type: 'out', qty: 4, date: '2026-12-10T11:05:00' },
  { id: 1, productName: 'Стол-трансформер «Мини»', type: 'out', qty: 2, date: '2026-12-09T17:40:00' },
]

// --- «Спросите склад»: ответ помощника ---

export type FoundProduct = { id: number; name: string; price: number; stock: number }

// Какую функцию вызвал помощник, с какими (уже проверенными) аргументами и сколько нашлось
export type AssistantLog = {
  function: string
  args: Record<string, unknown>
  count: number
}

export type AssistantAnswer = {
  answer: string
  log: AssistantLog | null
  products: FoundProduct[]
}
