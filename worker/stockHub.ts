import { DurableObject } from 'cloudflare:workers'
import type { LiveMessage } from '../src/data/products.ts'
import { readProducts } from './products.ts'

// Один на весь склад: держит WebSocket-соединения открытых страниц и рассылает им
// свежие товары. Сами данные хранятся в D1, здесь их нет
export class StockHub extends DurableObject<Env> {
  private dirty = false
  private sending: Promise<void> | null = null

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

  // Страницы меняют данные только через API, поэтому их сообщения не обрабатываем
  webSocketMessage(): void {}
}
