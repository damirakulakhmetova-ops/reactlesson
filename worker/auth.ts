const COOKIE = 'session'
const SESSION_DAYS = 30
const MIN_PASSWORD = 8

const encoder = new TextEncoder()

const toHex = (buffer: ArrayBuffer) =>
  [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, '0')).join('')

// Без пароля (или со слишком коротким) вход закрыт для всех, а не открыт
export const isConfigured = (env: Env) => (env.ADMIN_PASSWORD ?? '').length >= MIN_PASSWORD

// Сравниваем хеши за одинаковое время: по скорости ответа нельзя подобрать пароль по буквам
async function safeEqual(a: string, b: string): Promise<boolean> {
  const [hashA, hashB] = await Promise.all(
    [a, b].map((text) => crypto.subtle.digest('SHA-256', encoder.encode(text))),
  )
  return crypto.subtle.timingSafeEqual(hashA, hashB)
}

export const checkPassword = (password: string, env: Env) =>
  safeEqual(password, env.ADMIN_PASSWORD)

// Подпись сделана паролем, поэтому после смены пароля все прежние входы перестают работать
async function sign(expires: string, env: Env): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(`stock-session:${env.ADMIN_PASSWORD}`),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  return toHex(await crypto.subtle.sign('HMAC', key, encoder.encode(expires)))
}

// HttpOnly — cookie недоступна скриптам, SameSite=Strict — чужой сайт не сможет
// отправить запрос от вашего имени. Secure не ставим только на http://localhost
function cookie(request: Request, value: string, maxAge: number): string {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : ''
  return `${COOKIE}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Strict${secure}`
}

export async function sessionCookie(request: Request, env: Env): Promise<string> {
  const maxAge = SESSION_DAYS * 24 * 60 * 60
  const expires = String(Date.now() + maxAge * 1000)
  return cookie(request, `${expires}.${await sign(expires, env)}`, maxAge)
}

export const clearedCookie = (request: Request) => cookie(request, '', 0)

export async function isAdmin(request: Request, env: Env): Promise<boolean> {
  if (!isConfigured(env)) return false

  const session = request.headers
    .get('Cookie')
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${COOKIE}=`))
    ?.slice(COOKIE.length + 1)
  const [expires, signature] = session?.split('.') ?? []
  if (!expires || !signature) return false

  return (await safeEqual(signature, await sign(expires, env))) && Number(expires) > Date.now()
}
