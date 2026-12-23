import type { Product } from '../src/data/products.ts'

const TEXT_MODEL = '@cf/mistralai/mistral-small-3.1-24b-instruct'
const IMAGE_MODEL = '@cf/black-forest-labs/flux-2-klein-4b'
const SIZE = 768

type Card = Pick<Product, 'name' | 'category' | 'material' | 'color'>

const DESIGNER = `You are a furniture designer. From a product card in Russian, write ONE English paragraph (60-90 words) describing how this table looks, for an image generator.
Rules:
- Work out the furniture type from the name and category: a work desk has desk features (drawers, cable tray, monitor shelf), a dining table seats several people, a coffee table is low, a folding table shows its folding mechanism.
- The quoted name is the design theme. Express it visibly: in the shape, in a carved or inlaid pattern, and in one or two small matching props. If there is no quoted name, keep the design simple.
- Show the material truthfully and say where its texture is visible, for example glossy woven carbon-fibre weave on the legs, oak grain on the top, transparent glass.
- The given hex color is the dominant color of the table. Name its real hue and brightness in words and repeat the hex code.
- Describe only the table and its props. No people, no text, no brand names. Output only the paragraph.`

const STYLE =
  'Professional studio product photograph of a single table, premium furniture catalog. ' +
  'Three-quarter view, the entire table is visible and centered with margin, soft diffused daylight, ' +
  'seamless light warm-grey background, gentle contact shadow, sharp detail. No text, no letters.'

// Модель картинок сама не понимает, что «Жасмин» — это тема, а «Рабочий» — это ящики
// и полка. Поэтому сначала текстовая модель придумывает внешний вид стола
async function describe(ai: Ai, card: Card): Promise<string> {
  const plain = `A table. Name: ${card.name}. Category: ${card.category}. Material: ${card.material}.`
  try {
    const { response } = await ai.run(TEXT_MODEL, {
      messages: [
        { role: 'system', content: DESIGNER },
        {
          role: 'user',
          content: `Name: ${card.name}\nCategory: ${card.category}\nMaterial: ${card.material}\nColor: ${card.color}`,
        },
      ],
      max_tokens: 300,
    })
    return response?.trim() || plain
  } catch (error) {
    // Без описания картинка будет проще, но это лучше, чем никакой
    console.error('Описание не получено', error)
    return plain
  }
}

// Рисует картинку через Workers AI и возвращает файл JPEG
export async function drawProduct(ai: Ai, card: Card): Promise<Uint8Array> {
  const description = await describe(ai, card)

  // Эта модель принимает данные формы, поэтому собираем multipart-запрос
  const form = new FormData()
  form.append(
    'prompt',
    `${STYLE} ${description} The dominant color of the table is exactly ${card.color}.`,
  )
  form.append('width', String(SIZE))
  form.append('height', String(SIZE))
  const packed = new Response(form)

  const { image } = await ai.run(IMAGE_MODEL, {
    multipart: {
      body: packed.body ?? undefined,
      contentType: packed.headers.get('Content-Type') ?? undefined,
    },
  })
  if (!image) throw new Error('Модель не вернула картинку')
  return Uint8Array.from(atob(image), (char) => char.charCodeAt(0))
}
