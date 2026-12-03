import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import { ChevronRightIcon, PlusIcon } from "lucide-react"
import {
  Link,
  useLocation,
  useSearchParams,
  type LoaderFunctionArgs,
} from "react-router-dom"

import { OrderItemList } from "@/components/order-items"
import { PageHeader } from "@/components/page-header"
import { RegisterSearch } from "@/components/register-search"
import { StatusBadge } from "@/components/status-badge"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import { api, getToken } from "@/lib/api"
import { queryClient } from "@/lib/query"
import {
  formatOrderDate,
  formatQty,
  matchesQuery,
  orderSearchText,
} from "@/lib/format"
import {
  STATUS_LABEL,
  WORK_STAGES,
  workStage,
  type Order,
  type OrderStatus,
} from "@/lib/types"

const views = [
  { id: "open", label: "进行中" },
  { id: "all", label: "全部" },
] as const

function orderListQuery(view: string | null) {
  const all = view === "all"
  return {
    queryKey: ["orders", all ? "all" : "open"],
    queryFn: () =>
      api<Order[]>(all ? "/api/v1/orders?open=0" : "/api/v1/orders"),
  }
}

export function loadOrderList({ request }: LoaderFunctionArgs) {
  if (!getToken()) return null
  const query = orderListQuery(new URL(request.url).searchParams.get("view"))
  // 列表缓存过期时，先载入真实行高，再由路由恢复离开时的位置。
  if (!queryClient.getQueryData(query.queryKey))
    return queryClient.prefetchQuery(query).then(() => null)
  return null
}

export function OrdersPage() {
  const [params, setParams] = useSearchParams()
  const { search } = useLocation()
  const stage = workStage(params.get("status"))
  const view = params.get("view") === "all" ? "all" : "open"
  const q = params.get("q") ?? ""

  const openQuery = useQuery(orderListQuery("open"))
  const { data, isLoading, error, refetch } = useQuery(orderListQuery(view))

  const filtered = useMemo(() => {
    return (data ?? []).filter(
      (order) =>
        (!stage || order.status === stage) &&
        matchesQuery(orderSearchText(order), q)
    )
  }, [data, q, stage])

  const stats = useMemo(
    () => countByStatus(openQuery.data ?? []),
    [openQuery.data]
  )

  function setQuery(next: string) {
    const copy = new URLSearchParams(params)
    if (next) {
      copy.set("q", next)
    } else {
      copy.delete("q")
    }
    setParams(copy, { replace: true, preventScrollReset: true })
  }

  return (
    <div className="space-y-6">
      <div>
        <PageHeader
          title="订单台账"
          actions={
            <Link to={"/orders/new" + search} className={buttonVariants()}>
              <PlusIcon aria-hidden="true" />
              新建订单
            </Link>
          }
        />
        <nav
          aria-label="按生产状态筛选订单"
          className="grid grid-cols-3 divide-x border-b py-2.5 sm:py-5"
        >
          {WORK_STAGES.map((status) => (
            <Link
              key={status}
              to={{
                pathname: "/",
                search: nextSearch(
                  params,
                  "status",
                  stage === status ? "" : status
                ),
              }}
              aria-current={stage === status ? "page" : undefined}
              aria-label={`筛选${STATUS_LABEL[status]}订单`}
              aria-describedby={"count-" + status}
              className="min-w-0 rounded-sm px-3 py-1 first:pl-1 hover:bg-muted aria-[current=page]:bg-accent aria-[current=page]:ring-1 aria-[current=page]:ring-primary sm:px-7"
            >
              <StatusBadge status={status} />
              <span
                id={"count-" + status}
                className="mt-1 flex items-baseline gap-2"
              >
                <span className="text-xl leading-none font-medium tabular-nums sm:text-3xl lg:text-4xl">
                  {openQuery.data ? formatQty(stats[status]) : "—"}
                </span>
                <span className="text-xs text-muted-foreground">张</span>
              </span>
            </Link>
          ))}
        </nav>
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav aria-label="订单范围" className="flex gap-5">
            {views.map((item) => (
              <Link
                key={item.id}
                aria-current={view === item.id ? "page" : undefined}
                to={{
                  pathname: "/",
                  search: nextSearch(params, "view", item.id),
                }}
                className="inline-flex min-h-10 items-center border-b-2 border-transparent px-0.5 text-sm text-muted-foreground hover:text-foreground aria-[current=page]:border-primary aria-[current=page]:font-semibold aria-[current=page]:text-foreground"
              >
                {item.label}
              </Link>
            ))}
          </nav>
          {stage && (
            <Link
              className="text-sm text-primary underline"
              to={{ pathname: "/", search: nextSearch(params, "status", "") }}
            >
              {STATUS_LABEL[stage]} · 清除状态筛选
            </Link>
          )}
          <RegisterSearch
            label="搜索客户、单号、款号或电话"
            value={q}
            onChange={setQuery}
          />
        </div>

        <section aria-label="订单清单" className="order-register ledger-sheet">
          <div
            aria-hidden="true"
            className="order-row order-columns rounded-t-lg border-b bg-muted/70 px-5 py-2.5 text-xs font-medium text-muted-foreground"
          >
            <span>客户 / 单号</span>
            <span className="flex justify-between gap-2">
              <span>款式与规格</span>
              <span>数量</span>
            </span>
            <span>生产状态</span>
          </div>
          {isLoading && (
            <div aria-label="正在加载订单" className="divide-y">
              {[0, 1, 2].map((i) => (
                <div key={i} className="space-y-2 p-5">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-44" />
                </div>
              ))}
            </div>
          )}
          {error && (
            <p role="alert" className="p-5 text-sm text-destructive">
              {error.message}。
              <Button variant="link" onClick={() => refetch()}>
                重新加载订单
              </Button>
            </p>
          )}
          {data && filtered.length === 0 && (
            <Empty className="py-12">
              <EmptyHeader>
                <EmptyTitle>
                  {q
                    ? "没有匹配的订单"
                    : stage
                      ? `没有${STATUS_LABEL[stage]}订单`
                      : view === "open"
                        ? "没有进行中的订单"
                        : "还没有订单"}
                </EmptyTitle>
                {q ? (
                  <Button variant="link" onClick={() => setQuery("")}>
                    清除搜索
                  </Button>
                ) : (
                  <EmptyDescription>
                    {view === "open" || stage ? (
                      <Link
                        to={{
                          pathname: "/",
                          search: nextSearch(params, "view", "all"),
                        }}
                      >
                        查看全部订单
                      </Link>
                    ) : (
                      <Link to="/orders/new">新建第一张订单</Link>
                    )}
                  </EmptyDescription>
                )}
              </EmptyHeader>
            </Empty>
          )}
          {filtered.length > 0 && (
            <ul className="divide-y">
              {filtered.map((order) => (
                <li key={order.id}>
                  <OrderEntry order={order} search={search} />
                </li>
              ))}
            </ul>
          )}
        </section>
        <p
          role="status"
          className="text-right text-xs text-muted-foreground tabular-nums"
        >
          {isLoading
            ? "正在加载订单…"
            : data
              ? `共 ${formatQty(filtered.length)} 张订单`
              : ""}
        </p>
      </div>
    </div>
  )
}

function OrderEntry({ order, search }: { order: Order; search: string }) {
  return (
    <div className="order-row group relative items-start px-4 py-4 transition-colors focus-within:bg-accent/45 hover:bg-accent/45 sm:px-5">
      <div className="min-w-0 [grid-area:customer]">
        <Link
          to={`/orders/${order.id}${search}`}
          className="block w-fit max-w-full after:absolute after:inset-0 after:z-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring"
        >
          <span className="block text-base font-semibold wrap-anywhere group-hover:text-primary">
            {order.customer}
          </span>
          <span
            translate="no"
            className="mt-1 block font-mono text-xs wrap-anywhere text-muted-foreground"
          >
            {order.orderNo}
          </span>
        </Link>
        <p className="mt-1 text-xs text-muted-foreground">
          <time dateTime={order.orderDate}>
            {formatOrderDate(order.orderDate)}
          </time>{" "}
          · {formatQty(order.items.length)} 条明细
        </p>
        {(order.phone || order.wechat) && (
          <p className="relative z-10 mt-1 text-xs text-muted-foreground">
            {order.phone ? (
              <a
                href={"tel:" + order.phone}
                className="text-primary tabular-nums underline-offset-4 hover:underline"
              >
                {order.phone}
              </a>
            ) : null}
            {order.phone && order.wechat ? " · " : null}
            {order.wechat ? (
              <span translate="no" className="wrap-anywhere">
                {order.wechat}
              </span>
            ) : null}
          </p>
        )}
      </div>
      <div className="min-w-0 [grid-area:items]">
        <OrderItemList items={order.items} />
        {order.notes && (
          <p className="mt-2 line-clamp-2 border-l-2 pl-2 text-xs leading-relaxed wrap-anywhere text-muted-foreground">
            备注：{order.notes}
          </p>
        )}
      </div>
      <div className="flex items-center justify-between gap-2 [grid-area:status]">
        <StatusBadge status={order.status} />
        <ChevronRightIcon
          aria-hidden="true"
          className="size-4 shrink-0 text-muted-foreground group-hover:text-primary"
        />
      </div>
    </div>
  )
}

function countByStatus(orders: Order[]) {
  const init: Record<OrderStatus, number> = {
    pending: 0,
    in_progress: 0,
    ready: 0,
    completed: 0,
    cancelled: 0,
  }
  for (const order of orders) {
    init[order.status] += 1
  }
  return init
}

function nextSearch(params: URLSearchParams, key: string, value: string) {
  const copy = new URLSearchParams(params)
  if (key === "view") copy.delete("status")
  if (key === "status" && value) copy.delete("view")
  if (value) copy.set(key, value)
  else copy.delete(key)
  const s = copy.toString()
  return s ? `?${s}` : ""
}
