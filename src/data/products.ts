export type Product = {
  id: number
  sku: string
  name: string
  category: string
  material: string
  price: number
  stock: number
  minStock: number
  location: string
  color: string
}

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

export const initialProducts: Product[] = [
  { id: 1, sku: 'ST-001', name: 'Обеденный стол «Осло»', category: 'Обеденные', material: 'Массив дуба', price: 189000, stock: 12, minStock: 5, location: 'A-01', color: '#c8a27a' },
  { id: 2, sku: 'ST-002', name: 'Письменный стол «Лофт»', category: 'Рабочие', material: 'Металл и ЛДСП', price: 74900, stock: 3, minStock: 6, location: 'B-02', color: '#4a4a4a' },
  { id: 3, sku: 'ST-003', name: 'Журнальный стол «Луна»', category: 'Журнальные', material: 'Закалённое стекло', price: 52500, stock: 18, minStock: 4, location: 'C-01', color: '#9cc4d4' },
  { id: 4, sku: 'ST-004', name: 'Стол-трансформер «Мини»', category: 'Раскладные', material: 'Берёза', price: 98000, stock: 0, minStock: 3, location: 'D-01', color: '#e2c99a' },
  { id: 5, sku: 'ST-005', name: 'Стол с регулировкой высоты «Актив»', category: 'Рабочие', material: 'Сталь и бамбук', price: 245000, stock: 7, minStock: 3, location: 'B-04', color: '#7a9a6a' },
  { id: 6, sku: 'ST-006', name: 'Обеденный стол «Верона»', category: 'Обеденные', material: 'Ясень', price: 156000, stock: 2, minStock: 4, location: 'A-03', color: '#a8794f' },
  { id: 7, sku: 'ST-007', name: 'Журнальный стол «Куб»', category: 'Журнальные', material: 'МДФ', price: 38900, stock: 25, minStock: 8, location: 'C-02', color: '#d9d4cc' },
  { id: 8, sku: 'ST-008', name: 'Раскладной стол «Пикник»', category: 'Раскладные', material: 'Алюминий', price: 45000, stock: 9, minStock: 5, location: 'D-02', color: '#b0b8c0' },
]

export const initialMovements: Movement[] = [
  { id: 3, productName: 'Журнальный стол «Куб»', type: 'in', qty: 10, date: '2026-12-10T15:20:00' },
  { id: 2, productName: 'Письменный стол «Лофт»', type: 'out', qty: 4, date: '2026-12-10T11:05:00' },
  { id: 1, productName: 'Стол-трансформер «Мини»', type: 'out', qty: 2, date: '2026-12-09T17:40:00' },
]
