-- Описание товара, показывается на странице товара и в редакторе
ALTER TABLE products ADD COLUMN description TEXT NOT NULL DEFAULT '';
