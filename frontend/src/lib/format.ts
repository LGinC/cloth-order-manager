const dateFmt = new Intl.DateTimeFormat("zh-CN", {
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
  return dateFmt.format(new Date(year, month - 1, day))
}

export function formatQty(n: number) {
  return qtyFmt.format(n)
}

export function formatAttributes(attributes: Record<string, string>): string {
  const rank = (key: string) => key === "尺码" ? 0 : key === "颜色" ? 1 : 2
  return Object.keys(attributes)
    .sort((a, b) => rank(a) - rank(b) || (a < b ? -1 : a > b ? 1 : 0))
    .map((key) => `${key}：${attributes[key]}`)
    .join(" · ")
}
