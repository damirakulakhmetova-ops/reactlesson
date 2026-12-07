export type Table = {
  id: number
  name: string
  category: string
  material: string
  size: string
  price: number
  oldPrice?: number
  rating: number
  inStock: boolean
  color: string
  description: string
}

export const tables: Table[] = [
  {
    id: 1,
    name: 'Скандинавский обеденный стол «Осло»',
    category: 'Обеденные',
    material: 'Массив дуба',
    size: '160 × 90 × 75 см',
    price: 189000,
    oldPrice: 219000,
    rating: 4.8,
    inStock: true,
    color: '#c8a27a',
    description: 'Устойчивый стол на 6 персон с маслом-воском. Подходит для кухни и гостиной.',
  },
  {
    id: 2,
    name: 'Письменный стол «Лофт»',
    category: 'Рабочие',
    material: 'Металл и ЛДСП',
    size: '120 × 60 × 75 см',
    price: 74900,
    rating: 4.6,
    inStock: true,
    color: '#4a4a4a',
    description: 'Компактный стол для дома и офиса: чёрный каркас и столешница «под дерево».',
  },
  {
    id: 3,
    name: 'Журнальный стол «Луна»',
    category: 'Журнальные',
    material: 'Закалённое стекло',
    size: 'Ø 80 × 45 см',
    price: 52500,
    rating: 4.4,
    inStock: true,
    color: '#9cc4d4',
    description: 'Круглый стол с прозрачной столешницей визуально не перегружает гостиную.',
  },
  {
    id: 4,
    name: 'Стол-трансформер «Мини»',
    category: 'Раскладные',
    material: 'Берёза',
    size: '80–140 × 70 × 75 см',
    price: 98000,
    oldPrice: 112000,
    rating: 4.7,
    inStock: false,
    color: '#e2c99a',
    description: 'Раскладывается одним движением и вмещает от 2 до 6 гостей.',
  },
  {
    id: 5,
    name: 'Стол с регулировкой высоты «Актив»',
    category: 'Рабочие',
    material: 'Сталь и бамбук',
    size: '140 × 70 × 65–130 см',
    price: 245000,
    rating: 4.9,
    inStock: true,
    color: '#7a9a6a',
    description: 'Электропривод с памятью трёх положений. Работайте сидя или стоя.',
  },
]
