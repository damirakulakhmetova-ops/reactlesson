import type { NewProduct, ProductPatch } from '../data/products'

export const DEFAULT_COLOR = '#b5652b'

// Общее состояние формы: и добавление, и редактирование товара используют одни и те же поля
export type ProductFormState = Record<keyof NewProduct, string>

export const emptyProductForm = (category: string): ProductFormState => ({
  name: '',
  category,
  material: '',
  description: '',
  price: '',
  stock: '',
  minStock: '',
  location: '',
  color: DEFAULT_COLOR,
})

// Заполняет форму текущими значениями товара — для редактирования
export const productToForm = (product: NewProduct): ProductFormState => ({
  name: product.name,
  category: product.category,
  material: product.material,
  description: product.description,
  price: String(product.price),
  stock: String(product.stock),
  minStock: String(product.minStock),
  location: product.location,
  color: product.color,
})

export const validateProductForm = (f: ProductFormState) => {
  const errors: Partial<Record<keyof ProductFormState, string>> = {}
  if (f.name.trim().length < 3) errors.name = 'Минимум 3 символа'
  if (!(Number(f.price) > 0)) errors.price = 'Цена больше 0'
  if (!Number.isInteger(Number(f.stock)) || f.stock === '' || Number(f.stock) < 0)
    errors.stock = 'Целое число ≥ 0'
  if (!Number.isInteger(Number(f.minStock)) || f.minStock === '' || Number(f.minStock) < 0)
    errors.minStock = 'Целое число ≥ 0'
  if (!/^[A-Z]-\d{2}$/i.test(f.location.trim())) errors.location = 'Формат: A-01'
  if (f.description.length > 2000) errors.description = 'Не больше 2000 символов'
  return errors
}

// Только то, что человек действительно поменял: остальные поля могли изменить
// с другого устройства, и отправлять их старые значения нельзя
export const changedFields = (draft: NewProduct, product: NewProduct): ProductPatch =>
  Object.fromEntries(
    Object.entries(draft).filter(([key, value]) => value !== product[key as keyof NewProduct]),
  )

export const formToDraft = (f: ProductFormState): NewProduct => ({
  name: f.name.trim(),
  category: f.category,
  material: f.material.trim() || '—',
  description: f.description.trim(),
  price: Number(f.price),
  stock: Number(f.stock),
  minStock: Number(f.minStock),
  location: f.location.trim().toUpperCase(),
  color: f.color,
})
