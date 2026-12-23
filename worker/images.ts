import type { Product } from '../src/data/products.ts'

const MODEL = '@cf/black-forest-labs/flux-2-klein-4b'
const SIZE = 512

// Модель понимает русские названия, но сами указания надёжнее работают на английском
const buildPrompt = (p: Product) =>
  [
    'Flat vector illustration of a single piece of furniture for a warehouse catalog.',
    'The product is a table.',
    `Product name (in Russian): "${p.name}".`,
    `Category (in Russian): "${p.category}".`,
    `Material (in Russian): "${p.material}".`,
    `Main color of the furniture: ${p.color}.`,
    'Three-quarter view, the whole table is visible and centered, plain light background,',
    'soft shadow, no people, no text, no letters, no logos.',
  ].join(' ')

// Рисует картинку через Workers AI и возвращает файл JPEG
export async function drawProduct(ai: Ai, product: Product): Promise<Uint8Array> {
  // Эта модель принимает данные формы, поэтому собираем multipart-запрос
  const form = new FormData()
  form.append('prompt', buildPrompt(product))
  form.append('width', String(SIZE))
  form.append('height', String(SIZE))
  const packed = new Response(form)

  const { image } = await ai.run(MODEL, {
    multipart: {
      body: packed.body ?? undefined,
      contentType: packed.headers.get('Content-Type') ?? undefined,
    },
  })
  if (!image) throw new Error('Модель не вернула картинку')
  return Uint8Array.from(atob(image), (char) => char.charCodeAt(0))
}
