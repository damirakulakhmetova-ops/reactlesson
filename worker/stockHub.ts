import { DurableObject } from 'cloudflare:workers'
import type { LiveMessage } from '../src/data/products.ts'
import { readProducts } from './products.ts'

// Сколько картинок можно нарисовать за сутки (по UTC): лимит бережёт бесплатный объём
// Workers AI
const DAILY_IMAGES = 50
// Сколько вопросов помощнику можно задать за сутки (по UTC). Спрашивать можно без входа,
// а объём Workers AI общий с картинками
const DAILY_QUESTIONS = 100
// Если рисование оборвалось без ответа, через это время можно попробовать снова
const DRAWING_TIMEOUT_MS = 60_000

// Защита от подбора пароля: столько попыток с одного адреса за указанное время
const LOGIN_ATTEMPTS = 10
const LOGIN_WINDOW_MS = 15 * 60_000

type LoginAttempts = Record<string, { count: number; resetAt: number }>

// Один на весь склад: держит WebSocket-соединения открытых страниц и рассылает им
// свежие товары. Сами данные хранятся в D1, здесь их нет
export class StockHub extends DurableObject<Env> {
  private dirty = false
  private sending: Promise<void> | null = null
  private drawing = new Map<number, number>()

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    // На проверку связи отвечает сама платформа, не пробуждая объект
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'))
  }

  // Подключение новой страницы
  async fetch(): Promise<Response> {
    const { 0: client, 1: server } = new WebSocketPair()
    // acceptWebSocket (а не accept) позволяет объекту «засыпать», не разрывая соединения
    this.ctx.acceptWebSocket(server)
    return new Response(null, { status: 101, webSocket: client })
  }

  // Worker вызывает этот метод после каждого изменения в базе.
  // Рассылки идут строго по очереди, поэтому старые данные не придут после новых,
  // а несколько быстрых изменений подряд объединяются в одну рассылку
  async publish(): Promise<void> {
    this.dirty = true
    this.sending ??= this.sendAll().finally(() => {
      this.sending = null
    })
    await this.sending
  }

  private async sendAll(): Promise<void> {
    while (this.dirty) {
      this.dirty = false
      if (this.ctx.getWebSockets().length === 0) return

      const message: LiveMessage = {
        type: 'products',
        products: await readProducts(this.env.DB),
      }
      const text = JSON.stringify(message)
      for (const socket of this.ctx.getWebSockets()) {
        try {
          socket.send(text)
        } catch {
          // Соединение уже закрывается: страница переподключится сама
        }
      }
    }
  }

  // Разрешение нарисовать картинку. Объект один, поэтому два устройства не начнут рисовать
  // один товар одновременно и не превысят общий лимит
  startDrawing(id: number): 'ok' | 'busy' | 'limit' {
    const now = Date.now()
    if (now - (this.drawing.get(id) ?? 0) < DRAWING_TIMEOUT_MS) return 'busy'

    if (!this.useDaily('images', DAILY_IMAGES)) return 'limit'
    this.drawing.set(id, now)
    return 'ok'
  }

  // Засчитывает вопрос помощнику. false — на сегодня вопросы закончились
  registerQuestion(): boolean {
    return this.useDaily('questions', DAILY_QUESTIONS)
  }

  // Общий счётчик на сутки: в новый день начинается с нуля
  private useDaily(key: 'images' | 'questions', limit: number): boolean {
    const day = new Date().toISOString().slice(0, 10)
    const saved = this.ctx.storage.kv.get<{ day: string; count: number }>(key)
    const count = saved?.day === day ? saved.count : 0
    if (count >= limit) return false

    this.ctx.storage.kv.put(key, { day, count: count + 1 })
    return true
  }

  finishDrawing(id: number): void {
    this.drawing.delete(id)
  }

  // Засчитывает попытку входа. false — попыток слишком много, пароль даже не проверяем
  registerLogin(address: string): boolean {
    const now = Date.now()
    const saved = this.ctx.storage.kv.get<LoginAttempts>('logins') ?? {}
    // Устаревшие записи удаляем, чтобы адреса не копились
    const attempts = Object.fromEntries(
      Object.entries(saved).filter(([, { resetAt }]) => resetAt > now),
    )
    const current = attempts[address] ?? { count: 0, resetAt: now + LOGIN_WINDOW_MS }
    if (current.count >= LOGIN_ATTEMPTS) return false

    attempts[address] = { ...current, count: current.count + 1 }
    this.ctx.storage.kv.put('logins', attempts)
    return true
  }

  // После верного пароля счётчик начинается заново
  resetLogin(address: string): void {
    const attempts = this.ctx.storage.kv.get<LoginAttempts>('logins') ?? {}
    delete attempts[address]
    this.ctx.storage.kv.put('logins', attempts)
  }

  // Страницы меняют данные только через API, поэтому их сообщения не обрабатываем
  webSocketMessage(): void {}
}
