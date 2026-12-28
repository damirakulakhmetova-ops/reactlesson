// «Спросите склад»: отвечает на вопрос о товарах, используя только то, что нашлось в базе.
// Модель сама не видит базу — она может попросить вызвать find_products, а числа
// (цену, остаток) в ответ подставляем мы, а не модель, чтобы она их не выдумала

import type { Product } from '../src/data/products.ts'
import { formatMoney } from '../src/utils/format.ts'
import { readProducts } from './products.ts'

const MODEL = '@cf/google/gemma-4-26b-a4b-it'
// Модель сначала рассуждает «про себя», и рассуждения расходуют тот же max_tokens, что и ответ.
// На первом шаге они нужны: без них модель иногда забывает вызвать поиск, поэтому даём запас
const MAX_CHOICE_TOKENS = 1500
// На втором шаге остаётся пересказать найденное — рассуждения только съедали бы место
const NO_THINKING = { chat_template_kwargs: { enable_thinking: false } }
// Хватает на перечисление всех MAX_RESULTS товаров
const MAX_ANSWER_TOKENS = 1500
const MAX_QUESTION = 500
const MAX_RESULTS = 20
const MAX_NUMBER = 1_000_000_000

export type FoundProduct = { id: number; name: string; price: number; stock: number }

export type AssistantLog = {
  function: string
  args: Record<string, unknown>
  count: number
}

export type AssistantAnswer = {
  answer: string
  log: AssistantLog | null
  products: FoundProduct[]
}

// Список категорий берём из базы, чтобы модель не угадывала их названия
const makeTool = (categories: string[]) => ({
  type: 'function' as const,
  function: {
    name: 'find_products',
    description:
      'Найти товары на складе по словам, категории, максимальной цене и максимальному остатку. Любой параметр можно не указывать.',
    parameters: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Слова из названия или материала, например: Лофт, ясень. Не указывай, если спрашивают о товарах вообще' },
        category: { type: 'string', enum: categories, description: 'Категория столов' },
        maxPrice: { type: 'number', description: 'Не дороже этой цены в тенге' },
        maxStock: { type: 'number', description: 'Остаток не больше этого числа' },
      },
      required: [],
    },
  },
})

const SYSTEM = `Ты помощник склада мебели. Отвечай по-русски, коротко и по делу.
Чтобы ответить на вопрос о товарах (есть ли что-то, сколько стоит, сколько осталось),
сначала вызови find_products — не придумывай товары, цены и остатки сам.
После того как тебе придут результаты find_products, отвечай только на основе них:
называй товары, цены и остатки строго как в результатах. Все цены в тенге (₸). Если результатов нет,
так и скажи: ничего подходящего на складе не нашлось. Если вопрос не про склад,
вежливо скажи, что умеешь отвечать только про товары на складе.
Пиши обычным текстом без Markdown и звёздочек. Если товаров несколько, каждый — с новой строки, начиная с «– ».`

// Берём то, что реально пришло, и используем только проверенные значения —
// а не то, что попросила модель
function validateArgs(raw: unknown): Record<string, unknown> {
  const args = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {}
  const clean: Record<string, unknown> = {}
  if (typeof args.name === 'string' && args.name.trim()) {
    clean.name = args.name.trim().slice(0, 200)
  }
  if (typeof args.category === 'string' && args.category.trim()) {
    clean.category = args.category.trim().slice(0, 200)
  }
  if (typeof args.maxPrice === 'number' && args.maxPrice > 0 && args.maxPrice <= MAX_NUMBER) {
    clean.maxPrice = args.maxPrice
  }
  if (
    typeof args.maxStock === 'number' &&
    Number.isInteger(args.maxStock) &&
    args.maxStock >= 0 &&
    args.maxStock <= MAX_NUMBER
  ) {
    clean.maxStock = args.maxStock
  }
  return clean
}

// «Стол «Лофт»» → ['стол', 'лофт']: без кавычек, знаков и заглавных букв
const toWords = (text: string): string[] =>
  text.toLowerCase().replaceAll('ё', 'е').match(/[\p{L}\p{N}]+/gu) ?? []

// Отбрасываем окончание, чтобы «обеденные» нашли «обеденный», а «столы» — «стол»
const toStem = (word: string): string =>
  word.length >= 6 ? word.slice(0, -2) : word.length === 5 ? word.slice(0, -1) : word

// Каждое слово запроса должно быть началом какого-то слова в тексте
function matches(text: string, query: string): boolean {
  const words = toWords(text)
  return toWords(query).every((word) => words.some((w) => w.startsWith(toStem(word))))
}

// Ищем здесь, а не в SQL: LIKE в SQLite различает заглавные и строчные русские буквы
function findProducts(products: Product[], args: Record<string, unknown>): FoundProduct[] {
  const { name, category, maxPrice, maxStock } = args
  return products
    .filter(
      (p) =>
        (typeof name !== 'string' || matches(`${p.name} ${p.category} ${p.material}`, name)) &&
        (typeof category !== 'string' || matches(p.category, category)) &&
        (typeof maxPrice !== 'number' || p.price <= maxPrice) &&
        (typeof maxStock !== 'number' || p.stock <= maxStock),
    )
    .sort((a, b) => a.name.localeCompare(b.name, 'ru'))
    .slice(0, MAX_RESULTS)
    .map(({ id, name, price, stock }) => ({ id, name, price, stock }))
}

// Разбираем вызов инструмента из ответа модели — формат встречается в двух видах
function readToolCall(response: unknown): { name: string; args: unknown } | null {
  const message =
    (response as { choices?: { message?: unknown }[] })?.choices?.[0]?.message ?? response
  const calls = (message as { tool_calls?: unknown[] })?.tool_calls
  const call = Array.isArray(calls) ? calls[0] : undefined
  const fn = (call as { function?: { name?: unknown; arguments?: unknown } })?.function
  if (!fn || typeof fn.name !== 'string') return null

  let args: unknown = {}
  if (typeof fn.arguments === 'string') {
    try {
      args = JSON.parse(fn.arguments)
    } catch {
      args = {}
    }
  } else if (typeof fn.arguments === 'object') {
    args = fn.arguments
  }
  return { name: fn.name, args }
}

function readText(response: unknown): string {
  const text = (response as { response?: unknown })?.response
  if (typeof text === 'string' && text.trim()) return text.trim()
  const message = (response as { choices?: { message?: { content?: unknown } }[] })?.choices?.[0]
    ?.message?.content
  return typeof message === 'string' ? message.trim() : ''
}

export async function askAssistant(question: string, ai: Ai, db: D1Database): Promise<AssistantAnswer> {
  const catalog = await readProducts(db)
  const tool = makeTool([...new Set(catalog.map((p) => p.category))])

  const messages: ChatCompletionMessageParam[] = [
    { role: 'system', content: SYSTEM },
    { role: 'user', content: question },
  ]

  let first: ChatCompletionsOutput
  try {
    first = await ai.run(MODEL, { messages, tools: [tool], max_tokens: MAX_CHOICE_TOKENS })
  } catch (error) {
    console.error('Помощник: первый запрос не удался', error)
    return { answer: 'Помощник сейчас недоступен. Попробуйте ещё раз', log: null, products: [] }
  }

  // Модель не попросила найти товары (например, вопрос не про склад) — показываем её ответ.
  // Оборванный текст или служебную запись вызова человеку не показываем
  const toolCall = readToolCall(first)
  if (!toolCall || toolCall.name !== 'find_products') {
    const text = readText(first)
    const usable = text && !text.includes('tool_call') && first.choices[0]?.finish_reason !== 'length'
    const answer = usable ? text : 'Спросите про товары на складе: название, категорию или цену.'
    return { answer, log: null, products: [] }
  }

  const args = validateArgs(toolCall.args)
  const products = findProducts(catalog, args)
  const log: AssistantLog = { function: 'find_products', args, count: products.length }

  // Цену отдаём сразу с валютой, чтобы модель не подставила свою
  const forModel = products.map((p) => ({
    ...p,
    price: formatMoney(p.price),
    material: catalog.find((c) => c.id === p.id)?.material,
  }))

  const toolMessages: ChatCompletionMessageParam[] = [
    ...messages,
    { role: 'assistant', content: '', tool_calls: [{ id: 'call_1', type: 'function', function: { name: 'find_products', arguments: JSON.stringify(args) } }] },
    { role: 'tool', tool_call_id: 'call_1', content: JSON.stringify(forModel) },
  ]

  // Запасной ответ без модели: результаты поиска настоящие, их можно показать напрямую
  const listing =
    products.length === 0
      ? 'Ничего подходящего на складе не нашлось.'
      : products.map((p) => `${p.name}: ${formatMoney(p.price)}, остаток ${p.stock}`).join('\n')

  try {
    const final = await ai.run(MODEL, {
      messages: toolMessages,
      max_tokens: MAX_ANSWER_TOKENS,
      ...NO_THINKING,
    })
    // length — модель упёрлась в лимит, и ответ оборван на полуслове
    const cut = final.choices[0]?.finish_reason === 'length'
    if (cut) console.error('Помощник: ответ модели оборван по длине')
    return { answer: (!cut && readText(final)) || listing, log, products }
  } catch (error) {
    console.error('Помощник: итоговый ответ не удался', error)
    return { answer: listing, log, products }
  }
}

export function validateQuestion(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const question = value.trim()
  if (!question || question.length > MAX_QUESTION) return null
  return question
}
