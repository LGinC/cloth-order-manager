import { useEffect, useMemo, useRef, useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { ArrowLeftIcon, MinusIcon, PlusIcon, Trash2Icon } from "lucide-react"
import {
  Link,
  useBlocker,
  useLocation,
  useNavigate,
  useParams,
} from "react-router-dom"
import { toast } from "sonner"

import { ConfirmDialog } from "@/components/confirm-dialog"
import { LookupSheet, type LookupOption } from "@/components/lookup-sheet"
import { PageFallback } from "@/components/page-fallback"
import { PageHeader } from "@/components/page-header"
import { QuickProductSheet } from "@/components/quick-product-sheet"
import { Button, buttonVariants } from "@/components/ui/button"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { api } from "@/lib/api"
import { formatAttributes } from "@/lib/format"
import type { Catalog, Customer, Order, OrderItem } from "@/lib/types"

type DraftItem = {
  key: string
  id?: number
  skuId: number
  quantity: string
  remark: string
}
type Picker =
  | { kind: "customer" }
  | { kind: "sku"; key: string }
  | { kind: "product"; key: string; code: string }

function emptyItem(sequence: number): DraftItem {
  return { key: "new-" + sequence, skuId: 0, quantity: "1", remark: "" }
}

function today() {
  const d = new Date()
  const m = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")
  return `${d.getFullYear()}-${m}-${day}`
}

const maxQuantity = 2147483647 // PostgreSQL INTEGER
function validQuantity(text: string) {
  return /^\d+$/.test(text) && Number(text) > 0 && Number(text) <= maxQuantity
}

function lineLabel(
  code: string,
  category: string,
  style: string,
  attributes: Record<string, string>,
  unit: string
) {
  const path = category === style ? style : category + " / " + style
  return [code, path, formatAttributes(attributes), unit]
    .filter(Boolean)
    .join(" · ")
}

export function OrderNewPage() {
  const { id } = useParams()
  const { search } = useLocation()
  const query = useQuery({
    queryKey: ["orders", id],
    queryFn: () => api<Order>(`/api/v1/orders/${id}`),
    enabled: !!id,
  })
  if (!id) return <OrderForm key="new" />
  if (query.data) return <OrderForm key={id} original={query.data} />
  if (query.error)
    return (
      <p role="alert">
        {query.error.message}。 <Link to={"/" + search}>返回订单</Link>
      </p>
    )
  return <PageFallback label="正在加载订单" />
}

function OrderForm({ original }: { original?: Order }) {
  // 后台刷新不能替换用户开始改这张单时的版本。
  const [order] = useState(original)
  const navigate = useNavigate()
  const { search } = useLocation()
  const backTo = (order ? `/orders/${order.id}` : "/") + search
  const qc = useQueryClient()
  const catalogQuery = useQuery({
    queryKey: ["catalog"],
    queryFn: () => api<Catalog>("/api/v1/catalog"),
  })
  const customersQuery = useQuery({
    queryKey: ["customers"],
    queryFn: () => api<Customer[]>("/api/v1/customers"),
  })
  const catalog = catalogQuery.data
  const [initial] = useState(() => ({
    customerId: order?.customerId ?? 0,
    customerName: order?.customer ?? "",
    orderDate: order?.orderDate ?? today(),
    notes: order?.notes ?? "",
    items: order
      ? order.items.map((it): DraftItem => ({
          key: String(it.id),
          id: it.id,
          skuId: it.skuId,
          quantity: String(it.quantity),
          remark: it.remark ?? "",
        }))
      : [emptyItem(0)],
  }))
  const nextLine = useRef(1)
  const [draft, setDraft] = useState(initial)
  const [picker, setPicker] = useState<Picker | null>(null)
  const [submitted, setSubmitted] = useState(false)
  const [saved, setSaved] = useState(false)
  const dirty = !saved && JSON.stringify(initial) !== JSON.stringify(draft)
  const blocker = useBlocker(dirty)
  const { customerId, customerName, orderDate, notes, items } = draft

  useEffect(() => {
    if (saved) navigate(backTo, { replace: true })
  }, [saved, navigate, backTo])
  useEffect(() => {
    if (!dirty) return
    function onBeforeUnload(e: BeforeUnloadEvent) {
      e.preventDefault()
    }
    window.addEventListener("beforeunload", onBeforeUnload)
    return () => window.removeEventListener("beforeunload", onBeforeUnload)
  }, [dirty])

  const skuOptions = useMemo(() => {
    if (!catalog) return []
    const categories = new Map(catalog.categories.map((c) => [c.id, c.name]))
    const styles = new Map(catalog.styles.map((s) => [s.id, s]))
    return catalog.skus.map((sku) => {
      const style = styles.get(sku.styleId)!
      return {
        id: sku.id,
        title: sku.code,
        detail: lineLabel(
          "",
          categories.get(style.categoryId)!,
          style.name,
          sku.attributes,
          style.unit
        ),
      }
    })
  }, [catalog])
  const customerOptions = useMemo(
    () =>
      (customersQuery.data ?? []).map((c) => ({
        id: c.id,
        title: c.name,
        detail: [
          c.phone && "电话 " + c.phone,
          c.wechat && "微信 " + c.wechat,
          "档案 #" + c.id,
        ]
          .filter(Boolean)
          .join(" · "),
      })),
    [customersQuery.data]
  )
  const customer = customerOptions.find((c) => c.id === customerId)
  const activeIndex =
    picker && picker.kind !== "customer"
      ? items.findIndex((it) => it.key === picker.key)
      : -1
  const activeItem = items[activeIndex]

  function updateItem(key: string, fields: Partial<DraftItem>) {
    setDraft((prev) => ({
      ...prev,
      items: prev.items.map((it) =>
        it.key === key ? { ...it, ...fields } : it
      ),
    }))
  }
  function selectCustomer(id: number, name: string) {
    setDraft((prev) => ({ ...prev, customerId: id, customerName: name }))
    setPicker(null)
  }
  function selectSku(id: number) {
    if (activeItem) updateItem(activeItem.key, { skuId: id })
    setPicker(null)
  }

  const mutation = useMutation({
    mutationFn: () =>
      api<Order>(order ? `/api/v1/orders/${order.id}` : "/api/v1/orders", {
        method: order ? "PUT" : "POST",
        body: JSON.stringify({
          customerId,
          customerName,
          orderDate,
          notes,
          updatedAt: order?.updatedAt,
          items: items.map(({ id, skuId, quantity, remark }) => ({
            id,
            skuId,
            quantity: Number(quantity),
            remark,
          })),
        }),
      }),
    onSuccess: async (row) => {
      qc.setQueryData(["orders", String(row.id)], row)
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["orders"] }),
        qc.invalidateQueries({ queryKey: ["customers"] }),
      ])
      toast.success(order ? "订单修改已保存" : "订单已保存")
      setSaved(true)
    },
  })
  function onSubmit(e: FormEvent) {
    e.preventDefault()
    setSubmitted(true)
    let invalid = customerName ? "" : "customer"
    for (const it of items) {
      if (invalid) break
      if (!it.skuId) invalid = "sku-" + it.key
      else if (!validQuantity(it.quantity)) invalid = "qty-" + it.key
    }
    if (invalid) {
      document.getElementById(invalid)?.focus()
      return
    }
    mutation.mutate()
  }

  const backLink = (
    <Link to={backTo} className={buttonVariants({ variant: "link" })}>
      <ArrowLeftIcon aria-hidden="true" />
      {order ? "返回详情" : "返回订单"}
    </Link>
  )
  if (order && order.status !== "pending")
    return (
      <PageHeader
        title="此订单已不能修改"
        description="只有待生产订单可以修改。"
        actions={backLink}
      />
    )
  return (
    <>
      <form className="space-y-6" autoComplete="off" onSubmit={onSubmit}>
        <PageHeader
          title={order ? "修改订单" : "新建订单"}
          description={order?.orderNo}
          actions={backLink}
        />
        <fieldset
          disabled={mutation.isPending || saved}
          className="ledger-sheet divide-y"
        >
          <section
            aria-labelledby="order-basics"
            className="space-y-4 p-4 sm:p-6"
          >
            <h2 id="order-basics" className="font-semibold">
              接单信息
            </h2>
            <FieldGroup className="gap-4 sm:grid sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="customer">客户</FieldLabel>
                <Button
                  id="customer"
                  type="button"
                  variant="outline"
                  aria-haspopup="dialog"
                  className="h-auto min-h-11 w-full justify-start py-2 text-left wrap-anywhere whitespace-normal"
                  disabled={!customersQuery.data}
                  onClick={() => setPicker({ kind: "customer" })}
                >
                  {(customer?.title ?? customerName) || "选择或新建客户…"}
                </Button>
                {customerName && (
                  <p className="text-xs wrap-anywhere text-muted-foreground">
                    {customer?.detail ??
                      (customerId
                        ? "档案 #" + customerId
                        : "新客户，随订单一起建档")}
                  </p>
                )}
                {submitted && !customerName && (
                  <p role="alert" className="text-sm text-destructive">
                    请选择或新建客户
                  </p>
                )}
                {customersQuery.error && (
                  <p role="alert">
                    客户名册加载失败。
                    <Button
                      type="button"
                      variant="link"
                      onClick={() => customersQuery.refetch()}
                    >
                      重新加载客户
                    </Button>
                  </p>
                )}
              </Field>
              <Field>
                <FieldLabel htmlFor="date">下单日期</FieldLabel>
                <Input
                  id="date"
                  name="orderDate"
                  className="h-11"
                  type="date"
                  value={orderDate}
                  required
                  onChange={(e) =>
                    setDraft({ ...draft, orderDate: e.target.value })
                  }
                />
              </Field>
            </FieldGroup>
          </section>
          <section aria-labelledby="order-lines" className="p-4 sm:p-6">
            <h2 id="order-lines" className="font-semibold">
              订单明细
            </h2>
            {catalogQuery.error && (
              <p role="alert" className="mt-3 text-sm text-destructive">
                产品目录加载失败。
                <Button
                  type="button"
                  variant="link"
                  onClick={() => catalogQuery.refetch()}
                >
                  重新加载目录
                </Button>
              </p>
            )}
            {catalog && !skuOptions.length && (
              <p className="mt-3 text-sm text-muted-foreground">
                目录还没有款号，可以直接在明细旁创建第一个产品。
              </p>
            )}
            <ol className="divide-y divide-dashed">
              {items.map((item, index) => (
                <li key={item.key} className="py-4">
                  <OrderLine
                    item={item}
                    index={index}
                    submitted={submitted}
                    catalogReady={!!catalog}
                    option={skuOptions.find((s) => s.id === item.skuId)}
                    original={order?.items.find(
                      (it) => it.id === item.id && it.skuId === item.skuId
                    )}
                    onPick={() => setPicker({ kind: "sku", key: item.key })}
                    onCreate={() =>
                      setPicker({ kind: "product", key: item.key, code: "" })
                    }
                    onQuantity={(quantity) =>
                      updateItem(item.key, { quantity })
                    }
                    onRemark={(remark) => updateItem(item.key, { remark })}
                    onRemove={
                      items.length > 1
                        ? () =>
                            setDraft({
                              ...draft,
                              items: items.filter((it) => it.key !== item.key),
                            })
                        : undefined
                    }
                  />
                </li>
              ))}
            </ol>
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                setDraft({
                  ...draft,
                  items: [...items, emptyItem(nextLine.current++)],
                })
              }
            >
              <PlusIcon aria-hidden="true" />
              添加明细
            </Button>
          </section>
          <div className="p-4 sm:p-6">
            <Field>
              <FieldLabel htmlFor="notes">
                备注{" "}
                <span className="font-normal text-muted-foreground">
                  （选填）
                </span>
              </FieldLabel>
              <Textarea
                id="notes"
                name="notes"
                value={notes}
                onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
                placeholder="交期、面料或其他要求…"
              />
            </Field>
          </div>
          <div className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-10 flex flex-wrap items-center justify-end gap-3 rounded-b-lg border-t bg-card/95 px-4 py-3 backdrop-blur sm:px-6 md:bottom-0">
            {mutation.error && (
              <p role="alert" className="text-sm text-destructive">
                {mutation.error.message}
              </p>
            )}
            {(!catalog || !customersQuery.data) &&
              !catalogQuery.error &&
              !customersQuery.error && (
                <p className="text-sm text-muted-foreground">
                  正在加载客户和产品目录…
                </p>
              )}
            <Button
              type="submit"
              className="h-11 w-full sm:w-36"
              disabled={mutation.isPending || !catalog || !customersQuery.data}
            >
              {mutation.isPending ? "保存中…" : "保存订单"}
            </Button>
          </div>
        </fieldset>
      </form>
      {picker?.kind === "customer" && (
        <LookupSheet
          title="选择客户"
          searchLabel="搜索姓名、电话或微信"
          options={customerOptions}
          selected={customerId}
          onClose={() => setPicker(null)}
          onSelect={(option) => selectCustomer(option.id, option.title)}
          action={(name) =>
            name && (
              <Button
                type="button"
                variant="outline"
                className="h-auto min-h-10 max-w-full whitespace-normal"
                onClick={() => selectCustomer(0, name)}
              >
                <PlusIcon aria-hidden="true" />
                {customerOptions.some((c) => c.title === name)
                  ? "另建同名客户"
                  : "新建客户"}
                「{name}」
              </Button>
            )
          }
        />
      )}
      {picker?.kind === "sku" && activeItem && (
        <LookupSheet
          title={`选择第 ${activeIndex + 1} 行款号`}
          searchLabel="搜索款号、款名或规格"
          options={skuOptions}
          selected={activeItem.skuId}
          onClose={() => setPicker(null)}
          onSelect={(option) => selectSku(option.id)}
          action={(code) => (
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                setPicker({ kind: "product", key: activeItem.key, code })
              }
            >
              <PlusIcon aria-hidden="true" />
              快捷创建产品
            </Button>
          )}
        />
      )}
      {picker?.kind === "product" && catalog && activeItem && (
        <QuickProductSheet
          catalog={catalog}
          currentSkuId={activeItem.skuId || items[activeIndex - 1]?.skuId || 0}
          initialCode={picker.code}
          onClose={() => setPicker(null)}
          onSaved={(sku) => {
            selectSku(sku.id)
            toast.success(`产品已创建，已选入第 ${activeIndex + 1} 行`)
          }}
        />
      )}
      <ConfirmDialog
        open={blocker.state === "blocked"}
        onOpenChange={(open) => {
          if (!open) blocker.reset?.()
        }}
        title="离开这张未保存的订单？"
        description="本次填写的内容会丢失。"
        confirmLabel="离开"
        cancelLabel="留下"
        destructive
        onConfirm={() => blocker.proceed?.()}
      />
    </>
  )
}

function OrderLine({
  item,
  index,
  option,
  original,
  catalogReady,
  submitted,
  onPick,
  onCreate,
  onQuantity,
  onRemark,
  onRemove,
}: {
  item: DraftItem
  index: number
  option?: LookupOption
  original?: OrderItem
  catalogReady: boolean
  submitted: boolean
  onPick: () => void
  onCreate: () => void
  onQuantity: (quantity: string) => void
  onRemark: (remark: string) => void
  onRemove?: () => void
}) {
  const valid = validQuantity(item.quantity)
  const showError = !valid && (submitted || !!item.quantity)
  const quantity = Number(item.quantity)
  const skuLabel = original
    ? lineLabel(
        original.skuCode,
        original.category,
        original.style,
        original.attributes,
        original.unit
      )
    : option
      ? option.title + " · " + option.detail
      : "选择款号…"
  return (
    <FieldGroup className="gap-3 lg:grid lg:grid-cols-[minmax(0,1fr)_10rem] lg:items-start lg:gap-5">
      <Field className="min-w-0">
        <div className="flex min-h-7 flex-wrap items-center justify-between gap-2">
          <FieldLabel htmlFor={"sku-" + item.key}>
            款号 / {index + 1}
          </FieldLabel>
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="link"
              size="sm"
              className="min-h-10 lg:min-h-7"
              disabled={!catalogReady}
              onClick={onCreate}
            >
              <PlusIcon aria-hidden="true" />
              快捷创建产品
            </Button>
            {onRemove && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label={`删除明细 ${index + 1}`}
                onClick={onRemove}
              >
                <Trash2Icon aria-hidden="true" />
              </Button>
            )}
          </div>
        </div>
        <Button
          id={"sku-" + item.key}
          type="button"
          variant="outline"
          aria-haspopup="dialog"
          className="h-auto min-h-11 w-full justify-start py-2 text-left wrap-anywhere whitespace-normal"
          disabled={!catalogReady}
          onClick={onPick}
        >
          {skuLabel}
        </Button>
        {submitted && !item.skuId && (
          <p role="alert" className="text-sm text-destructive">
            请选择或创建款号
          </p>
        )}
        <Input
          id={"remark-" + item.key}
          name={"remark-" + item.key}
          className="h-9"
          value={item.remark}
          aria-label={`明细 ${index + 1} 的备注`}
          placeholder="本行备注，选填…"
          onChange={(e) => onRemark(e.target.value)}
        />
      </Field>
      <Field>
        <FieldLabel className="min-h-7" htmlFor={"qty-" + item.key}>
          数量
        </FieldLabel>
        <div className="inline-flex h-11 w-fit items-center rounded-md border border-input bg-card">
          <Button
            type="button"
            variant="ghost"
            className="size-10"
            aria-label={`减少明细 ${index + 1} 的数量`}
            disabled={!valid || quantity <= 1}
            onClick={() => onQuantity(String(quantity - 1))}
          >
            <MinusIcon aria-hidden="true" />
          </Button>
          <Input
            id={"qty-" + item.key}
            name={"qty-" + item.key}
            className="h-9 w-16 rounded-none border-x border-y-0 px-0 text-center tabular-nums"
            inputMode="numeric"
            value={item.quantity}
            aria-invalid={showError}
            aria-describedby={showError ? "qty-error-" + item.key : undefined}
            onChange={(e) => onQuantity(e.target.value)}
          />
          <Button
            type="button"
            variant="ghost"
            className="size-10"
            aria-label={`增加明细 ${index + 1} 的数量`}
            disabled={!valid || quantity >= maxQuantity}
            onClick={() => onQuantity(String(quantity + 1))}
          >
            <PlusIcon aria-hidden="true" />
          </Button>
        </div>
        {showError && (
          <p id={"qty-error-" + item.key} className="text-sm text-destructive">
            {quantity > maxQuantity
              ? "数量超过上限 2147483647"
              : "请输入大于 0 的整数"}
          </p>
        )}
      </Field>
    </FieldGroup>
  )
}
