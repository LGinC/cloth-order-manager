export type Role = "owner" | "clerk"

export type OrderStatus =
  "pending" | "in_progress" | "ready" | "completed" | "cancelled"

export type User = {
  id: number
  username: string
  displayName: string
  role: Role
}

export type Customer = {
  id: number
  name: string
  phone: string
  wechat: string
  notes: string
}

export type Category = {
  id: number
  name: string
}

export type Style = {
  id: number
  categoryId: number
  name: string
  unit: string
}

export type SKU = {
  id: number
  styleId: number
  code: string
  attributes: Record<string, string>
}

export type Catalog = {
  categories: Category[]
  styles: Style[]
  skus: SKU[]
}

export type OrderItem = {
  id: number
  skuId: number
  category: string
  style: string
  skuCode: string
  attributes: Record<string, string>
  quantity: number
  unit: string
  remark: string
  label: string
}

export type Order = {
  id: number
  orderNo: string
  customerId: number
  customer: string
  phone: string
  wechat: string
  status: OrderStatus
  orderDate: string
  notes: string
  items: OrderItem[]
  createdAt: string
  updatedAt: string
}

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pending: "待生产",
  in_progress: "生产中",
  ready: "待取",
  completed: "已完成",
  cancelled: "已取消",
}

export const STATUS_NEXT: Partial<Record<OrderStatus, OrderStatus>> = {
  pending: "in_progress",
  in_progress: "ready",
  ready: "completed",
}

export const WORK_STAGES = ["pending", "in_progress", "ready"] as const

export function workStage(value: string | null) {
  return WORK_STAGES.find((stage) => stage === value)
}

export const ROLE_LABEL: Record<Role, string> = {
  owner: "老板",
  clerk: "接单",
}
