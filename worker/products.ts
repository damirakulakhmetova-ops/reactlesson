import type { Product } from '../src/data/products.ts'

// Все товары вместе с текущими остатками
export async function readProducts(db: D1Database): Promise<Product[]> {
  const { results } = await db
    .prepare(
      `SELECT p.id, printf('ST-%03d', p.id) AS sku, p.name, p.category, p.material,
              p.description, p.price, s.qty AS stock, p.min_stock AS minStock,
              p.location, p.color, p.image_version AS imageVersion
       FROM products p JOIN stock s ON s.product_id = p.id
       ORDER BY p.id`,
    )
    .all<Product>()
  return results
}
