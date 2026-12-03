import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { ArrowLeftIcon } from "lucide-react"
import { Link, useLocation, useParams } from "react-router-dom"
import { toast } from "sonner"
import { cn } from "cn"

import { ConfirmDialog } from "@/components/confirm-dialog"
import { CopyButton } from "@/components/copy-button"
import { CustomerEditor } from "@/components/customer-editor"
import { OrderItemTable } from "@/components/order-items"
import { PageHeader } from "@/components/page-header"
import { StatusBadge } from "@/components/status-badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { api } from "@/lib/api"
import { formatOrderDate } from "@/lib/format"
import {
  STATUS_LABEL,
  STATUS_NEXT,
  type Customer,
  type Order,
  type OrderStatus,
} from "@/lib/types"

const steps: OrderStatus[] = ["pending", "in_progress", "ready", "completed"]

export function OrderDetailPage() {
  const { id } = useParams()
  const { search } = useLocation()
  const qc = useQueryClient()
  const [cancelVersion, setCancelVersion] = useState<string | null>(null)
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null)
  const query = useQuery({
    queryKey: ["orders", id],
    queryFn: () => api<Order>(`/api/v1/orders/${id}`),
    enabled: Boolean(id),
  })

  const order = query.data
  const contact = useQuery({
    queryKey: ["customers", order?.customerId],
    queryFn: () => api<Customer>("/api/v1/customers/" + order?.customerId),
    enabled: !!order,
  })
  const mutation = useMutation({
    mutationFn: ({
      status,
      updatedAt,
    }: {
      status: OrderStatus
      updatedAt: string
    }) =>
      api<Order>(`/api/v1/orders/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status, updatedAt }),
      }),
    onSuccess: async (row) => {
      qc.setQueryData(["orders", id], row)
      await qc.invalidateQueries({ queryKey: ["orders"] })
      toast.success(`已标记为${STATUS_LABEL[row.status]}`)
      setCancelVersion(null)
    },
    onError: (err: Error) => {
      setCancelVersion(null)
      toast.error(err.message)
      void qc.invalidateQueries({ queryKey: ["orders"] })
    },
  })

  const next = order ? STATUS_NEXT[order.status] : undefined
  const currentStep = order ? steps.indexOf(order.status) : -1

  return (
    <div className="space-y-6">
      <PageHeader
        title="订单详情"
        actions={
          <Link
            to={"/" + search}
            className={buttonVariants({ variant: "link" })}
          >
            <ArrowLeftIcon aria-hidden="true" />
            返回订单
          </Link>
        }
      />

      {query.isLoading ? <Skeleton className="h-72 rounded-xl" /> : null}
      {query.error ? (
        <p role="alert" className="text-sm text-destructive">
          {query.error.message}。请返回列表后重试。
        </p>
      ) : null}

      {order ? (
        <>
          <article className="ledger-sheet overflow-hidden">
            <header className="flex items-start justify-between gap-4 px-4 pt-5 sm:px-6 sm:pt-6">
              <div className="min-w-0">
                <h2 className="text-xl font-semibold wrap-anywhere">
                  {order.customer}
                </h2>
                <p className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm text-muted-foreground">
                  <span
                    translate="no"
                    className="font-mono text-xs wrap-anywhere"
                  >
                    {order.orderNo}
                  </span>
                  <time dateTime={order.orderDate}>
                    {formatOrderDate(order.orderDate)}
                  </time>
                </p>
              </div>
              <StatusBadge status={order.status} />
            </header>
            <section
              aria-label="客户联系方式"
              className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 px-4 text-sm sm:px-6"
            >
              {contact.data ? (
                <>
                  {contact.data.phone && (
                    <a
                      className="text-primary underline underline-offset-4"
                      href={"tel:" + contact.data.phone}
                    >
                      电话：{contact.data.phone}
                    </a>
                  )}
                  {contact.data.wechat && (
                    <span className="inline-flex max-w-full items-center gap-1 wrap-anywhere">
                      微信：
                      <span translate="no" className="select-all">
                        {contact.data.wechat}
                      </span>
                      <CopyButton
                        value={contact.data.wechat}
                        label="复制微信"
                      />
                    </span>
                  )}
                  {contact.data.notes && (
                    <span className="w-full wrap-anywhere text-muted-foreground">
                      备注：{contact.data.notes}
                    </span>
                  )}
                  {!contact.data.phone &&
                    !contact.data.wechat &&
                    !contact.data.notes && (
                      <span className="text-muted-foreground">
                        未留联系方式
                      </span>
                    )}
                  <Button
                    size="sm"
                    variant="link"
                    onClick={() => setEditingCustomer(contact.data)}
                  >
                    {contact.data.phone || contact.data.wechat
                      ? "编辑联系方式"
                      : "补填联系方式"}
                  </Button>
                </>
              ) : contact.error ? (
                <Button variant="link" onClick={() => contact.refetch()}>
                  联系方式加载失败，重试
                </Button>
              ) : (
                <span className="text-muted-foreground">正在加载联系方式…</span>
              )}
            </section>
            {order.status !== "cancelled" && (
              <ol
                className="mt-5 flex max-w-xl px-4 sm:px-6"
                aria-label="生产进度"
              >
                {steps.map((step, index) => (
                  <li
                    key={step}
                    aria-current={order.status === step ? "step" : undefined}
                    className="min-w-0 flex-1"
                  >
                    <div aria-hidden="true" className="flex h-3 items-center">
                      <span
                        className={cn(
                          "size-2.5 rounded-full border",
                          index <= currentStep
                            ? "border-primary bg-primary"
                            : "border-input bg-card"
                        )}
                      />
                      {index < steps.length - 1 && (
                        <span
                          className={cn(
                            "h-px flex-1",
                            index < currentStep ? "bg-primary" : "bg-border"
                          )}
                        />
                      )}
                    </div>
                    <span
                      className={cn(
                        "mt-1 block text-xs",
                        index === currentStep
                          ? "font-semibold text-primary"
                          : "text-muted-foreground"
                      )}
                    >
                      {STATUS_LABEL[step]}
                    </span>
                  </li>
                ))}
              </ol>
            )}
            <div className="mt-5 border-t">
              <OrderItemTable items={order.items} />
            </div>
            {order.notes && (
              <div className="flex gap-4 border-t px-4 py-4 text-sm sm:px-6">
                <span className="shrink-0 text-muted-foreground">备注</span>
                <p className="wrap-anywhere whitespace-pre-wrap">
                  {order.notes}
                </p>
              </div>
            )}
            {next && (
              <footer className="flex flex-wrap items-center justify-between gap-3 border-t bg-muted/45 px-4 py-3 sm:px-6">
                <div className="flex flex-wrap items-center gap-2">
                  {order.status === "pending" && (
                    <Link
                      to={`/orders/${id}/edit${search}`}
                      className={buttonVariants({ variant: "outline" })}
                    >
                      修改订单
                    </Link>
                  )}
                  <Button
                    variant="ghost"
                    className="text-destructive hover:text-destructive"
                    disabled={mutation.isPending}
                    onClick={() => setCancelVersion(order.updatedAt)}
                  >
                    取消订单
                  </Button>
                </div>
                <Button
                  className="h-11 sm:min-w-36"
                  disabled={mutation.isPending}
                  onClick={() =>
                    mutation.mutate({
                      status: next,
                      updatedAt: order.updatedAt,
                    })
                  }
                >
                  {mutation.isPending
                    ? "更新中…"
                    : next === "completed"
                      ? "确认已取，完成订单"
                      : `标记为${STATUS_LABEL[next]}`}
                </Button>
              </footer>
            )}
          </article>
          <ConfirmDialog
            open={cancelVersion !== null}
            onOpenChange={(open) => {
              if (!open) setCancelVersion(null)
            }}
            title="取消这张订单？"
            description="取消后不会再出现在进行中列表，也无法继续改状态。"
            confirmLabel="确认取消"
            destructive
            pending={mutation.isPending}
            onConfirm={() => {
              if (cancelVersion)
                mutation.mutate({
                  status: "cancelled",
                  updatedAt: cancelVersion,
                })
            }}
          />
          {editingCustomer && (
            <CustomerEditor
              customer={editingCustomer}
              onClose={() => setEditingCustomer(null)}
            />
          )}
        </>
      ) : null}
    </div>
  )
}
