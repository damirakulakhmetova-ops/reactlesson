import { useState } from 'react'
import './App.css'
import { CategoryFilter } from './components/CategoryFilter'
import { ProductCard } from './components/ProductCard'
import { ThemeToggle } from './components/ThemeToggle'
import { tables } from './data/tables'

const categories = ['Все', ...new Set(tables.map((t) => t.category))]

function App() {
  const [category, setCategory] = useState('Все')
  const [cart, setCart] = useState<Record<number, number>>({})

  const visible =
    category === 'Все' ? tables : tables.filter((t) => t.category === category)
  const cartCount = Object.values(cart).reduce((sum, n) => sum + n, 0)

  const addToCart = (id: number) =>
    setCart((prev) => ({ ...prev, [id]: (prev[id] ?? 0) + 1 }))

  return (
    <>
      <header className="header">
        <span className="header__logo">СтолДом</span>
        <div className="header__actions">
          <ThemeToggle />
          <span className="header__cart" aria-label={`Товаров в корзине: ${cartCount}`}>
            🛒 {cartCount}
          </span>
        </div>
      </header>

      <main className="main">
        <section className="hero">
          <h1>Столы для дома и работы</h1>
          <p>Доставка по городу бесплатно от 50 000 ₸</p>
        </section>

        <CategoryFilter
          categories={categories}
          active={category}
          onChange={setCategory}
        />

        <div className="grid">
          {visible.map((table) => (
            <ProductCard
              key={table.id}
              table={table}
              inCart={cart[table.id] ?? 0}
              onAdd={addToCart}
            />
          ))}
        </div>
      </main>
    </>
  )
}

export default App
