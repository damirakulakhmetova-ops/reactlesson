type Props = {
  categories: string[]
  active: string
  onChange: (category: string) => void
}

export function CategoryFilter({ categories, active, onChange }: Props) {
  return (
    <nav className="filters" aria-label="Категории">
      {categories.map((c) => (
        <button
          key={c}
          type="button"
          className={c === active ? 'chip chip--active' : 'chip'}
          aria-pressed={c === active}
          onClick={() => onChange(c)}
        >
          {c}
        </button>
      ))}
    </nav>
  )
}
