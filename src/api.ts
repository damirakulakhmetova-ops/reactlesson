import type { NewProduct, Product } from './data/products'

// Общая часть всех запросов: понятный текст ошибки вместо технического
async function request<T>(url: string, body?: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(
      url,
      body === undefined
        ? undefined
        : {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          },
    )
  } catch {
    throw new Error('Нет связи с сервером. Проверьте интернет')
  }

  const data: unknown = await response.json().catch(() => null)
  if (!response.ok || data === null) {
    const message = (data as { error?: unknown } | null)?.error
    throw new Error(typeof message === 'string' ? message : 'Ошибка сервера. Попробуйте ещё раз')
  }
  return data as T
}

export const fetchProducts = () => request<Product[]>('/api/products')

export const createProduct = (product: NewProduct) =>
  request<Product[]>('/api/products', product)

export const drawImage = (id: number) => request<Product[]>(`/api/images/${id}`, {})

export const changeStock = (id: number, delta: number) =>
  request<Record<string, number>>('/api/stock', { id, delta })
