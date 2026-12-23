import type { LiveMessage, Product } from './data/products'

const PING_MS = 30_000
const MAX_DELAY_MS = 30_000

type Handlers = {
  onOpen: () => void
  onProducts: (products: Product[]) => void
}

// Держит соединение с /api/live и восстанавливает его после обрыва
export function connectLive({ onOpen, onProducts }: Handlers) {
  let socket: WebSocket | null = null
  let retryTimer: ReturnType<typeof setTimeout> | undefined
  let attempts = 0
  let waitingPong = false
  let stopped = false

  const connect = () => {
    const ws = new WebSocket('/api/live')
    socket = ws
    waitingPong = false

    ws.onopen = () => {
      attempts = 0
      onOpen()
    }
    ws.onmessage = (event: MessageEvent<string>) => {
      waitingPong = false
      if (event.data === 'pong') return
      const message = JSON.parse(event.data) as LiveMessage
      if (message.type === 'products') onProducts(message.products)
    }
    ws.onclose = () => reconnect(ws)
  }

  // Паузы растут: 1, 2, 4... до 30 секунд. Случайная добавка нужна, чтобы после сбоя
  // все страницы не подключались одновременно
  const reconnect = (ws: WebSocket) => {
    if (stopped || socket !== ws) return
    socket = null
    const delay = Math.min(1000 * 2 ** attempts++, MAX_DELAY_MS)
    retryTimer = setTimeout(connect, delay + Math.random() * 1000)
  }

  // Связь может пропасть незаметно (сон ноутбука, смена сети): если на ping
  // нет ответа, считаем соединение потерянным, не дожидаясь события close
  const pingTimer = setInterval(() => {
    const ws = socket
    if (ws?.readyState !== WebSocket.OPEN) return
    if (waitingPong) {
      reconnect(ws)
      ws.close()
      return
    }
    waitingPong = true
    ws.send('ping')
  }, PING_MS)

  connect()

  return {
    isOpen: () => socket?.readyState === WebSocket.OPEN,
    close: () => {
      stopped = true
      clearTimeout(retryTimer)
      clearInterval(pingTimer)
      socket?.close()
    },
  }
}
