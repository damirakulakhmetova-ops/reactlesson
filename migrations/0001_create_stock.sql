-- Общие остатки склада: одна строка на товар
CREATE TABLE stock (
  product_id INTEGER PRIMARY KEY,
  qty INTEGER NOT NULL DEFAULT 0 CHECK (qty >= 0)
);

-- Начальные остатки из src/data/products.ts (initialProducts)
INSERT INTO stock (product_id, qty) VALUES
  (1, 12), -- Обеденный стол «Осло»
  (2, 3),  -- Письменный стол «Лофт»
  (3, 18), -- Журнальный стол «Луна»
  (4, 0),  -- Стол-трансформер «Мини»
  (5, 7),  -- Стол с регулировкой высоты «Актив»
  (6, 2),  -- Обеденный стол «Верона»
  (7, 25), -- Журнальный стол «Куб»
  (8, 9);  -- Раскладной стол «Пикник»
