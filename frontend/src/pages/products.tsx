import { useMemo, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { PlusIcon } from "lucide-react"
import { useSearchParams } from "react-router-dom"
import { toast } from "sonner"

import { PageHeader } from "@/components/page-header"
import { RegisterSearch } from "@/components/register-search"
import { SkuFields, readSkuFields } from "@/components/sku-fields"
import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { api } from "@/lib/api"
import { formatAttributes, formatQty, matchesQuery } from "@/lib/format"
import { useSheetSide } from "@/lib/media"
import type { Catalog, Category, SKU, Style } from "@/lib/types"

type Editor =
  | { kind: "categories"; row?: Category }
  | { kind: "styles"; row?: Style }
  | { kind: "skus"; row?: SKU }

const labels = { categories: "分类", styles: "款式", skus: "款号" }

export function ProductsPage() {
  const [params, setParams] = useSearchParams()
  const q = params.get("q") ?? ""
  const categoryId = Number(params.get("category") || 0)
  const styleId = Number(params.get("style") || 0)
  const [editor, setEditor] = useState<Editor | null>(null)
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["catalog"],
    queryFn: () => api<Catalog>("/api/v1/catalog"),
  })
  const category = data?.categories.find((c) => c.id === categoryId)
  const styles =
    data?.styles.filter((s) => !categoryId || s.categoryId === categoryId) ?? []
  const style = styles.find((s) => s.id === styleId)

  const skus = useMemo(() => {
    if (!data) return []
    const styleById = new Map(data.styles.map((s) => [s.id, s]))
    const categoryById = new Map(data.categories.map((c) => [c.id, c]))
    return data.skus.filter((sku) => {
      const rowStyle = styleById.get(sku.styleId)
      if (!rowStyle) return false
      if (categoryId && rowStyle.categoryId !== categoryId) return false
      if (styleId && sku.styleId !== styleId) return false
      const rowCategory = categoryById.get(rowStyle.categoryId)
      return matchesQuery(
        [
          sku.code,
          rowStyle.name,
          rowStyle.unit,
          rowCategory?.name,
          formatAttributes(sku.attributes),
        ].join("\n"),
        q
      )
    })
  }, [data, categoryId, styleId, q])

  function setFilters(next: Record<string, string | number | undefined>) {
    const copy = new URLSearchParams(params)
    for (const [key, value] of Object.entries(next)) {
      const text = value === 0 || value == null ? "" : String(value)
      if (text) copy.set(key, text)
      else copy.delete(key)
    }
    if ("category" in next) copy.delete("style")
    if (next.style) copy.set("style", String(next.style))
    setParams(copy, { replace: true })
  }

  function setFilter(key: string, value: string) {
    setFilters({ [key]: value })
  }

  const styleById = new Map(data?.styles.map((s) => [s.id, s]) ?? [])
  const categoryById = new Map(data?.categories.map((c) => [c.id, c]) ?? [])

  return (
    <div className="space-y-6">
      <PageHeader title="产品目录" />
      {isLoading && (
        <Skeleton className="h-32 rounded-xl" aria-label="正在加载产品" />
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error.message}{" "}
          <Button variant="link" onClick={() => refetch()}>
            重新加载
          </Button>
        </p>
      )}
      {data && (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <RegisterSearch
              label="搜索款号、款名或规格"
              value={q}
              onChange={(next) => setFilter("q", next)}
              className="w-full sm:max-w-xs sm:flex-1"
            />
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                onClick={() => setEditor({ kind: "categories" })}
              >
                <PlusIcon aria-hidden="true" />
                新增分类
              </Button>
              <Button
                variant="outline"
                disabled={!data.categories.length}
                onClick={() => setEditor({ kind: "styles" })}
              >
                <PlusIcon aria-hidden="true" />
                新增款式
              </Button>
              <Button
                disabled={!data.styles.length}
                onClick={() => setEditor({ kind: "skus" })}
              >
                <PlusIcon aria-hidden="true" />
                新增款号
              </Button>
            </div>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-40 flex-1">
              <FieldLabel htmlFor="filter-category">分类</FieldLabel>
              <NativeSelect
                id="filter-category"
                name="category"
                className="mt-1 w-full"
                value={categoryId || ""}
                onChange={(e) => setFilter("category", e.target.value)}
              >
                <option value="">全部分类</option>
                {data.categories.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.name}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="min-w-40 flex-1">
              <FieldLabel htmlFor="filter-style">款式</FieldLabel>
              <NativeSelect
                id="filter-style"
                name="style"
                className="mt-1 w-full"
                value={styleId || ""}
                onChange={(e) => setFilter("style", e.target.value)}
              >
                <option value="">全部款式</option>
                {styles.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.name}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="min-h-10"
              disabled={!category}
              onClick={() => setEditor({ kind: "categories", row: category })}
            >
              编辑分类
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="min-h-10"
              disabled={!style}
              onClick={() => setEditor({ kind: "styles", row: style })}
            >
              编辑款式
            </Button>
          </div>
          <section
            aria-labelledby="sku-heading"
            className="ledger-sheet overflow-hidden"
          >
            <header className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-4 sm:px-5">
              <div className="min-w-0">
                <h2 id="sku-heading" className="font-semibold">
                  款号清单
                </h2>
                <p className="mt-1 text-sm text-muted-foreground tabular-nums">
                  {q || category || style
                    ? `筛选后 ${formatQty(skus.length)} 个款号`
                    : `共 ${formatQty(skus.length)} 个款号`}
                </p>
              </div>
            </header>
            {skus.length ? (
              <Table className="table-fixed" aria-label="款号清单">
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[40%]">款号</TableHead>
                    <TableHead>规格</TableHead>
                    <TableHead className="w-18 sm:w-24">
                      <span className="sr-only">操作</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {skus.map((sku) => {
                    const rowStyle = styleById.get(sku.styleId)
                    const rowCategory = rowStyle
                      ? categoryById.get(rowStyle.categoryId)
                      : undefined
                    return (
                      <TableRow key={sku.id}>
                        <TableCell
                          translate="no"
                          className="font-mono font-medium wrap-anywhere whitespace-normal"
                        >
                          {sku.code}
                          <p className="mt-1 font-sans text-xs font-normal wrap-anywhere text-muted-foreground">
                            {[rowCategory?.name, rowStyle?.name]
                              .filter(Boolean)
                              .join(" / ")}
                            {rowStyle?.unit ? ` · ${rowStyle.unit}` : ""}
                          </p>
                        </TableCell>
                        <TableCell className="wrap-anywhere break-keep whitespace-normal text-muted-foreground">
                          {formatAttributes(sku.attributes) || "无规格"}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="link"
                            size="sm"
                            className="min-h-10 px-1"
                            aria-label={`编辑款号 ${sku.code}`}
                            onClick={() =>
                              setEditor({ kind: "skus", row: sku })
                            }
                          >
                            编辑
                          </Button>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            ) : (
              <Empty className="py-12">
                <EmptyHeader>
                  <EmptyTitle>
                    {q
                      ? "没有匹配的款号"
                      : !data.categories.length
                        ? "还没有分类"
                        : !data.styles.length
                          ? "还没有款式"
                          : category && !styles.length
                            ? "此分类下暂无款式"
                            : "还没有款号"}
                  </EmptyTitle>
                  {q ? (
                    <Button variant="link" onClick={() => setFilter("q", "")}>
                      清除搜索
                    </Button>
                  ) : (
                    <EmptyDescription>
                      {!data.categories.length
                        ? "先新增分类，再录入款式和款号。"
                        : !data.styles.length
                          ? "先新增款式，再给款式添加款号。"
                          : "可以新增款号，或在接单时快捷创建产品。"}
                    </EmptyDescription>
                  )}
                </EmptyHeader>
              </Empty>
            )}
          </section>
          {editor && (
            <ProductEditor
              editor={editor}
              catalog={data}
              categoryId={category?.id ?? 0}
              styleId={style?.id ?? 0}
              onClose={() => setEditor(null)}
              onSaved={(row) => {
                if ("styleId" in row) {
                  const parent = data.styles.find((s) => s.id === row.styleId)
                  setFilters({
                    category: parent?.categoryId,
                    style: row.styleId,
                  })
                } else if ("categoryId" in row) {
                  setFilters({ category: row.categoryId, style: row.id })
                } else {
                  setFilters({ category: row.id, style: "" })
                }
                setEditor(null)
              }}
            />
          )}
        </>
      )}
    </div>
  )
}

function ProductEditor({
  editor,
  catalog,
  categoryId,
  styleId,
  onClose,
  onSaved,
}: {
  editor: Editor
  catalog: Catalog
  categoryId: number
  styleId: number
  onClose: () => void
  onSaved: (row: Category | Style | SKU) => void
}) {
  const qc = useQueryClient()
  const side = useSheetSide()
  const [parentId, setParentId] = useState(() => {
    if (editor.kind === "skus" && editor.row) {
      return (
        catalog.styles.find((s) => s.id === editor.row?.styleId)?.categoryId ??
        categoryId ??
        catalog.categories[0]?.id ??
        0
      )
    }
    return categoryId || catalog.categories[0]?.id || 0
  })
  const label = labels[editor.kind]
  const mutation = useMutation({
    mutationFn: (form: FormData) => {
      const text = (key: string) => String(form.get(key) ?? "").trim()
      let body: Omit<Category, "id"> | Omit<Style, "id"> | Omit<SKU, "id">
      if (editor.kind === "skus") {
        body = { styleId: Number(text("styleId")), ...readSkuFields(form) }
      } else {
        const name = text("name")
        if (!name) throw new Error(`请填写${label}名称`)
        if (editor.kind === "styles") {
          const unit = text("unit")
          if (!unit) throw new Error("请填写计量单位")
          body = { categoryId: Number(text("categoryId")), name, unit }
        } else {
          body = { name }
        }
      }
      const path = `/api/v1/${editor.kind}${editor.row ? `/${editor.row.id}` : ""}`
      return api<Category | Style | SKU>(path, {
        method: editor.row ? "PUT" : "POST",
        body: JSON.stringify(body),
      })
    },
    onSuccess: async (row) => {
      await qc.invalidateQueries({ queryKey: ["catalog"] })
      toast.success(`${label}已保存`)
      onSaved(row)
    },
  })

  return (
    <Sheet
      open
      onOpenChange={(open) => {
        if (!open && !mutation.isPending) onClose()
      }}
    >
      <SheetContent
        side={side}
        className="overflow-y-auto overscroll-contain sm:max-w-md"
      >
        <SheetHeader>
          <SheetTitle>
            {editor.row ? "编辑" : "新增"}
            {label}
          </SheetTitle>
        </SheetHeader>
        <form
          className="px-4 pb-6"
          autoComplete="off"
          onSubmit={(e) => {
            e.preventDefault()
            mutation.mutate(new FormData(e.currentTarget))
          }}
        >
          <fieldset disabled={mutation.isPending}>
            <FieldGroup>
              {editor.kind !== "categories" && (
                <Field>
                  <FieldLabel htmlFor="parent-category">所属分类</FieldLabel>
                  <NativeSelect
                    id="parent-category"
                    name="categoryId"
                    className="w-full"
                    value={parentId}
                    onChange={(e) => setParentId(Number(e.target.value))}
                    required
                  >
                    {catalog.categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </NativeSelect>
                </Field>
              )}
              {editor.kind !== "skus" ? (
                <>
                  <Field>
                    <FieldLabel htmlFor="product-name">{label}名称</FieldLabel>
                    <Input
                      id="product-name"
                      name="name"
                      defaultValue={editor.row?.name}
                      required
                    />
                  </Field>
                  {editor.kind === "styles" && (
                    <Field>
                      <FieldLabel htmlFor="product-unit">计量单位</FieldLabel>
                      <Input
                        id="product-unit"
                        name="unit"
                        defaultValue={editor.row?.unit ?? "件"}
                        required
                      />
                    </Field>
                  )}
                </>
              ) : (
                <>
                  <Field>
                    <FieldLabel htmlFor="parent-style">所属款式</FieldLabel>
                    <NativeSelect
                      key={parentId}
                      id="parent-style"
                      name="styleId"
                      className="w-full"
                      defaultValue={
                        editor.row?.styleId ??
                        (styleId ||
                          catalog.styles.find((s) => s.categoryId === parentId)
                            ?.id ||
                          "")
                      }
                      required
                    >
                      {!catalog.styles.some(
                        (s) => s.categoryId === parentId
                      ) && <option value="">该分类还没有款式</option>}
                      {catalog.styles
                        .filter((s) => s.categoryId === parentId)
                        .map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                    </NativeSelect>
                  </Field>
                  <SkuFields sku={editor.row} />
                </>
              )}
              {mutation.error && (
                <p role="alert" className="text-sm text-destructive">
                  {mutation.error.message}
                </p>
              )}
              <Button
                type="submit"
                className="h-11"
                disabled={mutation.isPending}
              >
                {mutation.isPending ? "保存中…" : `保存${label}`}
              </Button>
            </FieldGroup>
          </fieldset>
        </form>
      </SheetContent>
    </Sheet>
  )
}
