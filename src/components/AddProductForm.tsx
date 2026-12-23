import { useState, type FormEvent } from 'react'
import type { NewProduct } from '../data/products'
import { Field } from './Field'

type Props = {
  categories: string[]
  // Промис завершается ошибкой, если сервер не сохранил товар
  onAdd: (product: NewProduct) => Promise<void>
}

const DEFAULT_COLOR = '#b5652b'

type FormState = Record<keyof NewProduct, string>

const emptyForm = (category: string): FormState => ({
  name: '',
  category,
  material: '',
  price: '',
  stock: '',
  minStock: '',
  location: '',
  color: DEFAULT_COLOR,
})

const validate = (f: FormState) => {
  const errors: Partial<Record<keyof FormState, string>> = {}
  if (f.name.trim().length < 3) errors.name = 'Минимум 3 символа'
  if (!(Number(f.price) > 0)) errors.price = 'Цена больше 0'
  if (!Number.isInteger(Number(f.stock)) || f.stock === '' || Number(f.stock) < 0)
    errors.stock = 'Целое число ≥ 0'
  if (!Number.isInteger(Number(f.minStock)) || f.minStock === '' || Number(f.minStock) < 0)
    errors.minStock = 'Целое число ≥ 0'
  if (!/^[A-Z]-\d{2}$/i.test(f.location.trim())) errors.location = 'Формат: A-01'
  return errors
}

// Контролируемая форма: все поля хранятся в одном объекте состояния.
export function AddProductForm({ categories, onAdd }: Props) {
  const [form, setForm] = useState<FormState>(() => emptyForm(categories[0]))
  const [submitted, setSubmitted] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')

  const errors = validate(form)
  const shownErrors = submitted ? errors : {}

  const update =
    (key: keyof FormState) =>
    (e: { target: { value: string } }) =>
      setForm((prev) => ({ ...prev, [key]: e.target.value }))

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setSubmitted(true)
    if (saving || Object.keys(errors).length > 0) return

    const draft: NewProduct = {
      name: form.name.trim(),
      category: form.category,
      material: form.material.trim() || '—',
      price: Number(form.price),
      stock: Number(form.stock),
      minStock: Number(form.minStock),
      location: form.location.trim().toUpperCase(),
      color: form.color,
    }

    setSaving(true)
    setSaveError('')
    try {
      await onAdd(draft)
      // Очищаем форму только после сохранения, чтобы при ошибке не вводить всё заново
      setForm(emptyForm(form.category))
      setSubmitted(false)
    } catch (error) {
      setSaveError((error as Error).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="form" onSubmit={handleSubmit} noValidate>
      <Field label="Название" error={shownErrors.name}>
        <input className="input" value={form.name} onChange={update('name')} />
      </Field>

      <div className="form__row">
        <Field label="Категория">
          <select className="input" value={form.category} onChange={update('category')}>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
        <Field label="Материал">
          <input className="input" value={form.material} onChange={update('material')} />
        </Field>
      </div>

      <div className="form__row">
        <Field label="Цена, ₸" error={shownErrors.price}>
          <input className="input" type="number" min={0} value={form.price} onChange={update('price')} />
        </Field>
        <Field label="Ячейка" error={shownErrors.location}>
          <input className="input" placeholder="A-01" value={form.location} onChange={update('location')} />
        </Field>
      </div>

      <div className="form__row">
        <Field label="Остаток" error={shownErrors.stock}>
          <input className="input" type="number" min={0} value={form.stock} onChange={update('stock')} />
        </Field>
        <Field label="Мин. остаток" error={shownErrors.minStock}>
          <input className="input" type="number" min={0} value={form.minStock} onChange={update('minStock')} />
        </Field>
      </div>

      <Field label="Цвет">
        <input
          className="input input--color"
          type="color"
          value={form.color}
          onChange={update('color')}
        />
      </Field>

      {saveError && (
        <p className="form__error" role="alert">
          {saveError}
        </p>
      )}

      <button type="submit" className="btn btn--primary" disabled={saving}>
        {saving ? 'Сохраняю…' : 'Добавить на склад'}
      </button>
    </form>
  )
}
