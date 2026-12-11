export const formatMoney = (value: number) =>
  new Intl.NumberFormat('ru-RU').format(value) + ' ₸'

export const formatNumber = (value: number) =>
  new Intl.NumberFormat('ru-RU').format(value)

export const formatDateTime = (iso: string) =>
  new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso))
