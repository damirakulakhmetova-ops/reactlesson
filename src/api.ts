import type { AssistantAnswer, NewProduct, Product, ProductPatch } from './data/products'

// Что сделать, если сервер просит войти (вход истёк или пароль сменили)
let onUnauthorized = () => {}
export const setUnauthorizedHandler = (handler: () => void) => {
  onUnauthorized = handler
}

// Общая часть всех запросов: понятный текст ошибки вместо технического
async function request<T>(url: string, method: string, body?: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(
      url,
      method === 'GET'
        ? undefined
        : {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body ?? {}),
          },
    )
  } catch {
    throw new Error('Нет связи с сервером. Проверьте интернет')
  }

  const data: unknown = await response.json().catch(() => null)
  if (!response.ok || data === null) {
    if (response.status === 401) onUnauthorized()
    const message = (data as { error?: unknown } | null)?.error
    throw new Error(typeof message === 'string' ? message : 'Ошибка сервера. Попробуйте ещё раз')
  }
  return data as T
}

type Session = { admin: boolean }

export const fetchSession = () => request<Session>('/api/session', 'GET')
export const login = (password: string) => request<Session>('/api/login', 'POST', { password })
export const logout = () => request<Session>('/api/logout', 'POST')

export const fetchProducts = () => request<Product[]>('/api/products', 'GET')

export const createProduct = (product: NewProduct) =>
  request<Product[]>('/api/products', 'POST', product)

export const updateProduct = (id: number, patch: ProductPatch) =>
  request<Product[]>(`/api/products/${id}`, 'PATCH', patch)

export const deleteProduct = (id: number) =>
  request<Product[]>(`/api/products/${id}`, 'DELETE')

export const drawImage = (id: number) => request<Product[]>(`/api/images/${id}`, 'POST')

export const changeStock = (id: number, delta: number) =>
  request<Record<string, number>>('/api/stock', 'POST', { id, delta })

// Доступно без входа: помощник только читает склад, ничего не меняет
export const askAssistant = (question: string) =>
  request<AssistantAnswer>('/api/assistant', 'POST', { question })
