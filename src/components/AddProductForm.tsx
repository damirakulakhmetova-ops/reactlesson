import { useState, type FormEvent } from 'react'
import type { NewProduct } from '../data/products'
import {
  emptyProductForm,
  formToDraft,
  validateProductForm,
} from '../utils/productForm'
import { Field } from './Field'

type Props = {
  categories: string[]
  // Промис завершается ошибкой, если сервер не сохранил товар
  onAdd: (product: NewProduct) => Promise<void>
}

// Контролируемая форма: все поля хранятся в одном объекте состояния.
export function AddProductForm({ categories, onAdd }: Props) {
  const [form, setForm] = useState(() => emptyProductForm(categories[0]))
  const [submitted, setSubmitted] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')

  const errors = validateProductForm(form)
  const shownErrors = submitted ? errors : {}

  const update =
    (key: keyof typeof form) =>
    (e: { target: { value: string } }) =>
      setForm((prev) => ({ ...prev, [key]: e.target.value }))

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setSubmitted(true)
    if (saving || Object.keys(errors).length > 0) return

    setSaving(true)
    setSaveError('')
    try {
      await onAdd(formToDraft(form))
      // Очищаем форму только после сохранения, чтобы при ошибке не вводить всё заново
      setForm(emptyProductForm(form.category))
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

      <Field label="Описание" error={shownErrors.description}>
        <textarea
          className="input"
          rows={2}
          value={form.description}
          onChange={update('description')}
        />
      </Field>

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
