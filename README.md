# СтолДом — дашборд склада

Учебный проект на React + TypeScript + Vite. Витрина магазина столов с занятия
превращена в dashboard склада: остатки, приход и отгрузка, товары на пополнение,
добавление нового товара и журнал операций. Вёрстка mobile-first, есть тёмная тема.

## Запуск

```bash
npm install
npm run dev
```

## Что сделано по ДЗ

1. **Dashboard склада** — сводные показатели, таблица остатков, диаграмма стоимости
   по категориям, список «Требуют пополнения», форма нового товара, журнал операций.
2. **Контролируемые компоненты** — значение каждого поля хранится в состоянии React
   (`value` + `onChange`):
   - `InventoryToolbar` — поиск, фильтр по статусу и сортировка (состояние в `App`);
   - `CategoryFilter` — активная категория (состояние в `App`);
   - `InventoryRow` — поле количества для прихода/отгрузки (своё состояние строки);
   - `AddProductForm` — форма из 7 полей в одном объекте состояния, с валидацией.
3. **Компоненты с `children`**:
   - `Layout` — шапка + содержимое страницы через `children`;
   - `Panel` — карточка с заголовком, в `children` любое содержимое;
   - `StatCard` — значение показателя передаётся через `children`;
   - `Field` — подпись и ошибка вокруг `input`/`select`, переданного через `children`.
4. **Дерево компонентов** — ниже.

## Дерево компонентов

```
App                              состояние: products, movements, search, category, status, sort
└── Layout                       (children)
    ├── Header
    │   └── ThemeToggle          состояние: theme
    └── main ← children
        ├── section.stats
        │   └── StatCard ×4      (children = значение)
        └── div.dashboard
            ├── dashboard__main
            │   ├── Panel «Остатки»                (children, actions = кнопка «Сбросить»)
            │   │   ├── InventoryToolbar           контролируемые: search, status, sort
            │   │   ├── CategoryFilter             контролируемый: category
            │   │   └── InventoryTable
            │   │       └── InventoryRow ×N        контролируемое поле qty
            │   │           └── StockBadge
            │   └── Panel «Стоимость по категориям»
            │       └── CategoryChart
            └── dashboard__side
                ├── Panel «Требуют пополнения»
                │   └── LowStockList
                │       └── StockBadge ×N
                ├── Panel «Новый товар»
                │   └── AddProductForm             контролируемая форма
                │       └── Field ×7               (children = input / select)
                └── Panel «Журнал операций»
                    └── ActivityLog
```

### Поток данных

- Данные (`products`, `movements`) живут в `App` и спускаются вниз через props.
- Изменения поднимаются вверх через колбэки: `onAdjust(id, delta)` из `InventoryRow`,
  `onAdd(product)` из `AddProductForm`, `onSearchChange` / `onStatusChange` /
  `onSortChange` из `InventoryToolbar`, `onChange` из `CategoryFilter`.
- Показатели, отфильтрованный список и список на пополнение не хранятся отдельно,
  а вычисляются из `products` при каждом рендере.

## Структура

```
src/
├── App.tsx               корневой компонент, состояние и обработчики
├── App.css               стили (mobile first, светлая/тёмная тема)
├── data/products.ts      типы, начальные данные, getStatus()
├── utils/format.ts       форматирование денег, чисел, дат
└── components/
    ├── Layout.tsx  Header.tsx  ThemeToggle.tsx
    ├── Panel.tsx  StatCard.tsx  Field.tsx  StockBadge.tsx
    ├── InventoryToolbar.tsx  CategoryFilter.tsx
    ├── InventoryTable.tsx  InventoryRow.tsx
    ├── AddProductForm.tsx  LowStockList.tsx
    └── CategoryChart.tsx  ActivityLog.tsx
```
