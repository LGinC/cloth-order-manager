import type { Order, OrderItem } from "@/lib/types"

const dateThisYear = new Intl.DateTimeFormat("zh-CN", {
  month: "short",
  day: "numeric",
  weekday: "short",
})

const dateOtherYear = new Intl.DateTimeFormat("zh-CN", {
  year: "numeric",
  month: "short",
  day: "numeric",
  weekday: "short",
})

const qtyFmt = new Intl.NumberFormat("zh-CN")

export function formatOrderDate(isoDate: string) {
  const [year, month, day] = isoDate.split("-").map(Number)
  if (!year || !month || !day) {
    return isoDate
  }
  const date = new Date(year, month - 1, day)
  return date.getFullYear() === new Date().getFullYear()
    ? dateThisYear.format(date)
    : dateOtherYear.format(date)
}

export function formatQty(n: number) {
  return qtyFmt.format(n)
}

export function formatAttributes(attributes: Record<string, string>): string {
  const rank = (key: string) => (key === "尺码" ? 0 : key === "颜色" ? 1 : 2)
  return Object.keys(attributes)
    .sort((a, b) => rank(a) - rank(b) || (a < b ? -1 : a > b ? 1 : 0))
    .map((key) => `${key}：${attributes[key]}`)
    .join(" · ")
}

export function matchesQuery(text: string, query: string) {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) {
    return true
  }
  const hay = text.toLowerCase()
  return words.every((word) => hay.includes(word))
}

export function sameSkuLine(a: OrderItem, b: OrderItem) {
  return (
    a.skuId === b.skuId &&
    a.unit === b.unit &&
    formatAttributes(a.attributes) === formatAttributes(b.attributes)
  )
}

export function orderSearchText(order: Order) {
  const parts = [
    order.customer,
    order.orderNo,
    order.phone,
    order.wechat,
    order.notes,
  ]
  for (const item of order.items) {
    parts.push(
      item.style,
      item.skuCode,
      item.category,
      formatAttributes(item.attributes),
      item.unit,
      item.remark,
      item.label
    )
  }
  return parts.filter(Boolean).join("\n")
}
