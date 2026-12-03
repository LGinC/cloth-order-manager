import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link, useSearchParams } from "react-router-dom"

import { OrderItemTable } from "@/components/order-items"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { api } from "@/lib/api"
import { formatQty, formatAttributes, sameSkuLine } from "@/lib/format"
import { useSheetSide } from "@/lib/media"
import {
  STATUS_LABEL,
  WORK_STAGES,
  workStage,
  type Order,
  type OrderItem,
} from "@/lib/types"

export function SummaryPage() {
  const [params] = useSearchParams()
  const stage = workStage(params.get("status")) ?? "pending"
  const label = STATUS_LABEL[stage]
  const side = useSheetSide()
  const [picked, setPicked] = useState<OrderItem | null>(null)
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["orders", "summary", stage],
    queryFn: () => api<OrderItem[]>("/api/v1/orders/summary?status=" + stage),
  })
  const ordersQuery = useQuery({
    queryKey: ["orders", "status", stage],
    queryFn: () => api<Order[]>("/api/v1/orders?status=" + stage),
  })

  const totals = new Map<string, number>()
  for (const row of data ?? [])
    totals.set(row.unit, (totals.get(row.unit) ?? 0) + row.quantity)

  const contributors = useMemo(() => {
    if (!picked || !ordersQuery.data) return []
    return ordersQuery.data.flatMap((order) => {
      const quantity = order.items
        .filter((item) => sameSkuLine(item, picked))
        .reduce((sum, item) => sum + item.quantity, 0)
      return quantity ? [{ order, quantity }] : []
    })
  }, [picked, ordersQuery.data])

  return (
    <div className="space-y-6">
      <PageHeader
        title="生产汇总"
        description="按下单时的款号、规格和单位汇总。待生产只统计尚未投产的订单。点一行可查看对应订单。"
      />
      <nav aria-label="生产阶段" className="flex flex-wrap gap-4 border-b">
        {WORK_STAGES.map((value) => (
          <Link
            key={value}
            to={"?status=" + value}
            aria-current={stage === value ? "page" : undefined}
            className="border-b-2 border-transparent px-1 py-2 text-sm text-muted-foreground hover:text-foreground aria-[current=page]:border-primary aria-[current=page]:font-semibold aria-[current=page]:text-primary"
          >
            {STATUS_LABEL[value]}
          </Link>
        ))}
      </nav>

      {isLoading && <Skeleton className="h-64" aria-label="正在加载生产汇总" />}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error.message}。
          <Button variant="link" onClick={() => refetch()}>
            重新加载汇总
          </Button>
        </p>
      )}
      {data && (
        <section
          aria-labelledby="summary-items"
          className="ledger-sheet overflow-hidden"
        >
          <header className="flex flex-wrap items-baseline justify-between gap-2 border-b px-4 py-4 sm:px-5">
            <h2 id="summary-items" className="font-semibold">
              {label}款号明细
            </h2>
            <span className="text-sm text-muted-foreground tabular-nums">
              {formatQty(data.length)} 行
            </span>
          </header>
          {data.length > 0 ? (
            <>
              <OrderItemTable items={data} onRowSelect={setPicked} />
              <div className="flex flex-wrap items-baseline justify-end gap-4 border-t px-4 py-3 sm:px-5">
                <span className="text-sm text-muted-foreground">
                  按单位小计
                </span>
                {Array.from(totals, ([unit, count]) => (
                  <strong key={unit} className="text-lg tabular-nums">
                    {formatQty(count)} {unit}
                  </strong>
                ))}
              </div>
            </>
          ) : (
            <Empty className="py-12">
              <EmptyHeader>
                <EmptyTitle>暂无{label}明细</EmptyTitle>
                <EmptyDescription>
                  订单进入此阶段后，会列出各款号的数量。
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
        </section>
      )}

      {picked && (
        <Sheet
          open
          onOpenChange={(open) => {
            if (!open) setPicked(null)
          }}
        >
          <SheetContent side={side} className="overflow-hidden">
            <SheetHeader>
              <SheetTitle>
                {picked.style} · {picked.skuCode}
              </SheetTitle>
              <SheetDescription>
                {formatAttributes(picked.attributes) || "无规格"} ·{" "}
                {formatQty(picked.quantity)} {picked.unit}
              </SheetDescription>
            </SheetHeader>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-5">
              {ordersQuery.isLoading && (
                <p role="status" className="text-sm text-muted-foreground">
                  正在加载相关订单…
                </p>
              )}
              {ordersQuery.error && (
                <p role="alert" className="text-sm text-destructive">
                  {ordersQuery.error.message}。
                  <Button variant="link" onClick={() => ordersQuery.refetch()}>
                    重新加载订单
                  </Button>
                </p>
              )}
              {ordersQuery.data && contributors.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  没有找到包含此款号的订单。
                </p>
              )}
              {contributors.length > 0 && (
                <ul className="divide-y">
                  {contributors.map(({ order, quantity }) => (
                    <li key={order.id}>
                      <Link
                        to={`/orders/${order.id}?status=${stage}`}
                        className="flex items-baseline justify-between gap-3 py-3 hover:text-primary"
                      >
                        <span className="min-w-0">
                          <span className="block font-medium wrap-anywhere">
                            {order.customer}
                          </span>
                          <span
                            translate="no"
                            className="mt-0.5 block font-mono text-xs text-muted-foreground"
                          >
                            {order.orderNo}
                          </span>
                        </span>
                        <strong className="shrink-0 tabular-nums">
                          {formatQty(quantity)} {picked?.unit}
                        </strong>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </SheetContent>
        </Sheet>
      )}
    </div>
  )
}
