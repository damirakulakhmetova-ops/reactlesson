-- 0 — картинки нет. Каждая новая картинка увеличивает номер: так открытые страницы
-- узнают о ней, а браузер не показывает старую из кеша
ALTER TABLE products ADD COLUMN image_version INTEGER NOT NULL DEFAULT 0;

-- Для начальных товаров картинки уже лежат в KV
UPDATE products SET image_version = 1 WHERE id BETWEEN 1 AND 8;
