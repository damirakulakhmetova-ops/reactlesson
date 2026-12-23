// Загружает картинки из папки images в Cloudflare KV.
// Имя файла — id товара: images/1.svg → ключ product:1
// Запуск: npm run images:local (для разработки) или npm run images:remote (для сайта)
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { extname, join, parse } from 'node:path'

const TYPES = {
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
}

const target = process.argv[2]
if (target !== '--local' && target !== '--remote') {
  console.error('Укажите --local или --remote')
  process.exit(1)
}

const dir = new URL('../images/', import.meta.url)
const entries = readdirSync(dir)
  .filter((file) => /^\d+$/.test(parse(file).name) && TYPES[extname(file).toLowerCase()])
  .map((file) => ({
    key: `product:${parse(file).name}`,
    value: readFileSync(new URL(file, dir)).toString('base64'),
    base64: true,
    metadata: { contentType: TYPES[extname(file).toLowerCase()] },
  }))

const temp = mkdtempSync(join(tmpdir(), 'images-'))
const list = join(temp, 'images.json')
writeFileSync(list, JSON.stringify(entries))
const wrangler = (...args) =>
  spawnSync('npx', ['--no-install', 'wrangler', ...args, target], { stdio: 'inherit' }).status

let status = wrangler('kv', 'bulk', 'put', list, '--binding', 'IMAGES')
rmSync(temp, { recursive: true })

// Новый номер картинки в базе: без него страница не узнает о замене
if (status === 0) {
  const ids = entries.map(({ key }) => key.slice('product:'.length)).join(', ')
  status = wrangler(
    'd1',
    'execute',
    'DB',
    '--command',
    `UPDATE products SET image_version = image_version + 1 WHERE id IN (${ids})`,
  )
}

if (status === 0) console.log(`Загружено картинок: ${entries.length}`)
process.exit(status ?? 1)
