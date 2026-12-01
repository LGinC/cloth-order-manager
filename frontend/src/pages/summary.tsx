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
import { Skeleton } from "@/components/ui/skeleton"
import { api } from "@/lib/api"
import { formatQty } from "@/lib/format"
import {
  STATUS_LABEL,
  WORK_STAGES,
  workStage,
  type OrderItem,
} from "@/lib/types"

export function SummaryPage() {
  const [params] = useSearchParams()
  const stage = workStage(params.get("status")) ?? "pending"
  const label = stage === "pending" ? "待开工" : STATUS_LABEL[stage]
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["orders", "summary", stage],
    queryFn: () => api<OrderItem[]>("/api/v1/orders/summary?status=" + stage),
  })

  const totals = new Map<string, number>()
  for (const row of data ?? [])
    totals.set(row.unit, (totals.get(row.unit) ?? 0) + row.quantity)

  return (
    <div className="space-y-6">
      <PageHeader
        title="生产汇总"
        description="按下单时的款号、规格和单位汇总。待开工只统计尚未投产的订单。"
      />
      <nav aria-label="生产阶段" className="flex flex-wrap gap-4 border-b">
        {WORK_STAGES.map((value) => (
          <Link
            key={value}
            to={"?status=" + value}
            aria-current={stage === value ? "page" : undefined}
            className="border-b-2 border-transparent px-1 py-2 text-sm text-muted-foreground hover:text-foreground aria-[current=page]:border-primary aria-[current=page]:font-semibold aria-[current=page]:text-primary"
          >
            {value === "pending" ? "待开工" : STATUS_LABEL[value]}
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
              <OrderItemTable items={data} />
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
    </div>
  )
}
