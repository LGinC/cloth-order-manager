import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { PlusIcon } from "lucide-react"
import { toast } from "sonner"

import { PageHeader } from "@/components/page-header"
import { SkuFields, readSkuFields } from "@/components/sku-fields"
import { Button } from "@/components/ui/button"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { api } from "@/lib/api"
import { formatAttributes } from "@/lib/format"
import type { Catalog, Category, SKU, Style } from "@/lib/types"

type Editor =
  | { kind: "categories"; row?: Category }
  | { kind: "styles"; row?: Style }
  | { kind: "skus"; row?: SKU }

const labels = { categories: "分类", styles: "款式", skus: "款号" }

export function ProductsPage() {
  const [categoryId, setCategoryId] = useState(0)
  const [styleId, setStyleId] = useState(0)
  const [editor, setEditor] = useState<Editor | null>(null)
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["catalog"],
    queryFn: () => api<Catalog>("/api/v1/catalog"),
  })
  const category =
    data?.categories.find((c) => c.id === categoryId) ?? data?.categories[0]
  const styles = data?.styles.filter((s) => s.categoryId === category?.id) ?? []
  const style = styles.find((s) => s.id === styleId) ?? styles[0]
  const skus = data?.skus.filter((s) => s.styleId === style?.id) ?? []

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
          <div className="grid ledger-sheet divide-y lg:grid-cols-2 lg:divide-x lg:divide-y-0">
            <DirectoryPicker
              label="分类"
              id="category"
              options={data.categories}
              selected={category?.id}
              onSelect={setCategoryId}
              onAdd={() => setEditor({ kind: "categories" })}
              onEdit={() => setEditor({ kind: "categories", row: category })}
            />
            <DirectoryPicker
              label="款式"
              id="style"
              options={styles}
              selected={style?.id}
              canAdd={!!category}
              onSelect={setStyleId}
              onAdd={() => setEditor({ kind: "styles" })}
              onEdit={() => setEditor({ kind: "styles", row: style })}
            />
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
                {style && (
                  <p className="mt-1 text-sm wrap-anywhere text-muted-foreground">
                    {category?.name} / {style.name} · 单位：{style.unit}
                  </p>
                )}
              </div>
              <Button
                disabled={!style}
                onClick={() => setEditor({ kind: "skus" })}
              >
                <PlusIcon aria-hidden="true" />
                新增款号
              </Button>
            </header>
            {skus.length ? (
              <Table className="table-fixed" aria-label="款号清单">
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[36%]">款号编码</TableHead>
                    <TableHead>规格</TableHead>
                    <TableHead className="w-18 sm:w-24">
                      <span className="sr-only">操作</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {skus.map((sku) => (
                    <TableRow key={sku.id}>
                      <TableCell
                        translate="no"
                        className="font-mono font-medium wrap-anywhere whitespace-normal"
                      >
                        {sku.code}
                      </TableCell>
                      <TableCell className="break-keep wrap-anywhere whitespace-normal text-muted-foreground">
                        {formatAttributes(sku.attributes) || "无规格"}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="link"
                          size="sm"
                          className="min-h-10 px-1"
                          aria-label={`编辑款号 ${sku.code}`}
                          onClick={() => setEditor({ kind: "skus", row: sku })}
                        >
                          编辑
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <p className="px-4 py-10 text-center text-sm text-muted-foreground">
                {!category
                  ? "先新增分类，再录入款式和款号。"
                  : !style
                    ? "此分类下暂无款式。"
                    : "此款式还没有款号。"}
              </p>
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
                  setCategoryId(
                    data.styles.find((s) => s.id === row.styleId)!.categoryId
                  )
                  setStyleId(row.styleId)
                } else if ("categoryId" in row) {
                  setCategoryId(row.categoryId)
                  setStyleId(row.id)
                } else {
                  setCategoryId(row.id)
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

function DirectoryPicker({
  label,
  id,
  options,
  selected,
  canAdd = true,
  onSelect,
  onAdd,
  onEdit,
}: {
  label: string
  id: string
  options: Category[]
  selected?: number
  canAdd?: boolean
  onSelect: (id: number) => void
  onAdd: () => void
  onEdit: () => void
}) {
  return (
    <div className="min-w-0 p-4 sm:px-5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        <div className="flex items-center gap-2">
          <Button
            variant="link"
            size="sm"
            className="min-h-9 px-1"
            aria-label={`新增${label}`}
            disabled={!canAdd}
            onClick={onAdd}
          >
            新增{label}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="min-h-9"
            aria-label={`编辑${label}`}
            disabled={!selected}
            onClick={onEdit}
          >
            编辑
          </Button>
        </div>
      </div>
      <NativeSelect
        id={id}
        name={id}
        className="w-full"
        disabled={!selected}
        value={selected ?? ""}
        onChange={(e) => onSelect(Number(e.target.value))}
      >
        {!selected && <option value="">暂无{label}</option>}
        {options.map((row) => (
          <option key={row.id} value={row.id}>
            {row.name}
          </option>
        ))}
      </NativeSelect>
    </div>
  )
}

function ProductEditor({ editor, catalog, categoryId, styleId, onClose, onSaved }: {
  editor: Editor
  catalog: Catalog
  categoryId: number
  styleId: number
  onClose: () => void
  onSaved: (row: Category | Style | SKU) => void
}) {
  const qc = useQueryClient()
  const [parentId, setParentId] = useState(categoryId)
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
      return api<Category | Style | SKU>(path, { method: editor.row ? "PUT" : "POST", body: JSON.stringify(body) })
    },
    onSuccess: async (row) => {
      await qc.invalidateQueries({ queryKey: ["catalog"] })
      toast.success(`${label}已保存`)
      onSaved(row)
    },
  })

  return (
    <Sheet open onOpenChange={(open) => { if (!open && !mutation.isPending) onClose() }}>
      <SheetContent className="overflow-y-auto overscroll-contain sm:max-w-md">
        <SheetHeader><SheetTitle>{editor.row ? "编辑" : "新增"}{label}</SheetTitle></SheetHeader>
        <form className="px-4 pb-6" autoComplete="off" onSubmit={(e) => { e.preventDefault(); mutation.mutate(new FormData(e.currentTarget)) }}>
          <fieldset disabled={mutation.isPending}>
            <FieldGroup>
              {editor.kind !== "categories" && (
                <Field>
                  <FieldLabel htmlFor="parent-category">所属分类</FieldLabel>
                  <NativeSelect id="parent-category" name="categoryId" className="w-full" value={parentId} onChange={(e) => setParentId(Number(e.target.value))} required>
                    {catalog.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </NativeSelect>
                </Field>
              )}
              {editor.kind !== "skus" ? (
                <>
                  <Field>
                    <FieldLabel htmlFor="product-name">{label}名称</FieldLabel>
                    <Input id="product-name" name="name" defaultValue={editor.row?.name} required />
                  </Field>
                  {editor.kind === "styles" && (
                    <Field>
                      <FieldLabel htmlFor="product-unit">计量单位</FieldLabel>
                      <Input id="product-unit" name="unit" defaultValue={editor.row?.unit ?? "件"} required />
                    </Field>
                  )}
                </>
              ) : (
                <>
                  <Field>
                    <FieldLabel htmlFor="parent-style">所属款式</FieldLabel>
                    <NativeSelect key={parentId} id="parent-style" name="styleId" className="w-full" defaultValue={styleId} required>
                      {!catalog.styles.some((s) => s.categoryId === parentId) && <option value="">该分类还没有款式</option>}
                      {catalog.styles.filter((s) => s.categoryId === parentId).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </NativeSelect>
                  </Field>
                  <SkuFields sku={editor.row} />
                </>
              )}
              {mutation.error && <p role="alert" className="text-sm text-destructive">{mutation.error.message}</p>}
              <Button type="submit" className="h-11" disabled={mutation.isPending}>{mutation.isPending ? "保存中…" : `保存${label}`}</Button>
            </FieldGroup>
          </fieldset>
        </form>
      </SheetContent>
    </Sheet>
  )
}
