-- Карточки товаров. Остаток хранится отдельно, в таблице stock.
-- Артикул не хранится: он всегда считается из id (ST-001, ST-002, ...)
CREATE TABLE products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  material TEXT NOT NULL,
  price REAL NOT NULL CHECK (price > 0),
  min_stock INTEGER NOT NULL CHECK (min_stock >= 0),
  location TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#b5652b'
);

INSERT INTO products (id, name, category, material, price, min_stock, location, color) VALUES
  (1, 'Обеденный стол «Осло»', 'Обеденные', 'Массив дуба', 189000, 5, 'A-01', '#c8a27a'),
  (2, 'Письменный стол «Лофт»', 'Рабочие', 'Металл и ЛДСП', 74900, 6, 'B-02', '#4a4a4a'),
  (3, 'Журнальный стол «Луна»', 'Журнальные', 'Закалённое стекло', 52500, 4, 'C-01', '#9cc4d4'),
  (4, 'Стол-трансформер «Мини»', 'Раскладные', 'Берёза', 98000, 3, 'D-01', '#e2c99a'),
  (5, 'Стол с регулировкой высоты «Актив»', 'Рабочие', 'Сталь и бамбук', 245000, 3, 'B-04', '#7a9a6a'),
  (6, 'Обеденный стол «Верона»', 'Обеденные', 'Ясень', 156000, 4, 'A-03', '#a8794f'),
  (7, 'Журнальный стол «Куб»', 'Журнальные', 'МДФ', 38900, 8, 'C-02', '#d9d4cc'),
  (8, 'Раскладной стол «Пикник»', 'Раскладные', 'Алюминий', 45000, 5, 'D-02', '#b0b8c0');
