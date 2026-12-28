import { useState, type FormEvent } from 'react'
import type { Product, ProductPatch } from '../data/products'
import {
  changedFields,
  formToDraft,
  productToForm,
  validateProductForm,
  type ProductFormState,
} from '../utils/productForm'
import { Field } from './Field'

type Props = {
  product: Product
  categories: string[]
  onSave: (patch: ProductPatch) => Promise<void>
  onDelete: () => Promise<void>
  onCancel: () => void
}

// Та же форма, что и добавление, но заранее заполненная и с удалением.
// Храним только правки, остальное берём из product: если товар изменили с другого
// устройства, нетронутые поля сразу показывают новые значения
export function EditProductForm({ product, categories, onSave, onDelete, onCancel }: Props) {
  const [edits, setEdits] = useState<Partial<ProductFormState>>({})
  // Остаток, который был на экране, когда его начали менять
  const [stockSeen, setStockSeen] = useState<number | null>(null)
  const form: ProductFormState = { ...productToForm(product), ...edits }
  const [submitted, setSubmitted] = useState(false)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [formError, setFormError] = useState('')

  const errors = validateProductForm(form)
  const shownErrors = submitted ? errors : {}
  const busy = saving || deleting

  const update =
    (key: keyof typeof form) =>
    (e: { target: { value: string } }) => {
      setEdits((prev) => ({ ...prev, [key]: e.target.value }))
      if (key === 'stock') setStockSeen((prev) => prev ?? product.stock)
    }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setSubmitted(true)
    if (busy || Object.keys(errors).length > 0) return

    const patch = changedFields(formToDraft(form), product)
    if (Object.keys(patch).length === 0) {
      onCancel()
      return
    }
    if (patch.stock !== undefined) patch.expectedStock = stockSeen ?? product.stock

    setSaving(true)
    setFormError('')
    try {
      await onSave(patch)
    } catch (error) {
      // После отказа из-за остатка следующая попытка опирается на свежее число
      setStockSeen(null)
      setFormError((error as Error).message)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (busy) return
    if (!window.confirm(`Удалить «${product.name}» со склада? Это нельзя отменить.`)) return

    setDeleting(true)
    setFormError('')
    try {
      await onDelete()
    } catch (error) {
      setFormError((error as Error).message)
      setDeleting(false)
    }
  }

  return (
    <form className="form form--edit" onSubmit={handleSubmit} noValidate>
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

      {formError && (
        <p className="form__error" role="alert">
          {formError}
        </p>
      )}

      <div className="form__row">
        <button type="submit" className="btn btn--primary" disabled={busy}>
          {saving ? 'Сохраняю…' : '✅ Сохранить'}
        </button>
        <button type="button" className="btn btn--ghost" onClick={onCancel} disabled={busy}>
          Отмена
        </button>
        <button type="button" className="btn btn--out" onClick={handleDelete} disabled={busy}>
          {deleting ? 'Удаляю…' : 'Удалить'}
        </button>
      </div>
    </form>
  )
}
