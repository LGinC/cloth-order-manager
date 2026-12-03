import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"

import { SkuFields, readSkuFields } from "@/components/sku-fields"
import { Button } from "@/components/ui/button"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { api } from "@/lib/api"
import { useSheetSide } from "@/lib/media"
import type { Catalog, Category, SKU, Style } from "@/lib/types"

type Product = { category: Category; style: Style; sku: SKU }

function withRow<T extends { id: number }>(rows: T[], row: T) {
  return [...rows.filter((r) => r.id !== row.id), row]
}

export function QuickProductSheet({
  catalog,
  currentSkuId,
  initialCode,
  onSaved,
  onClose,
}: {
  catalog: Catalog
  currentSkuId: number
  initialCode: string
  onSaved: (sku: SKU) => void
  onClose: () => void
}) {
  const qc = useQueryClient()
  const side = useSheetSide()
  const currentSku = catalog.skus.find((sku) => sku.id === currentSkuId)
  const currentStyle = catalog.styles.find(
    (style) => style.id === currentSku?.styleId
  )
  const [categoryId, setCategoryId] = useState(
    currentStyle?.categoryId ?? catalog.categories[0]?.id ?? 0
  )
  const styles = catalog.styles.filter((s) => s.categoryId === categoryId)
  const [styleId, setStyleId] = useState(currentStyle?.id ?? styles[0]?.id ?? 0)
  const style = styles.find((s) => s.id === styleId)

  const mutation = useMutation({
    mutationFn: (form: FormData) =>
      api<Product>("/api/v1/catalog/products", {
        method: "POST",
        body: JSON.stringify({
          categoryId,
          categoryName: form.get("categoryName") ?? "",
          styleId,
          styleName: form.get("styleName") ?? "",
          unit: form.get("unit") ?? "",
          ...readSkuFields(form),
        }),
      }),
    onSuccess: ({ category, style, sku }) => {
      qc.setQueryData<Catalog>(["catalog"], (previous = catalog) => ({
        categories: withRow(previous.categories, category),
        styles: withRow(previous.styles, style),
        skus: withRow(previous.skus, sku),
      }))
      void qc.invalidateQueries({ queryKey: ["catalog"] })
      onSaved(sku)
    },
  })
  return (
    <Sheet
      open
      onOpenChange={(open) => {
        if (!open && !mutation.isPending) onClose()
      }}
    >
      <SheetContent side={side}>
        <SheetHeader>
          <SheetTitle>快捷创建产品</SheetTitle>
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
              <Field>
                <FieldLabel htmlFor="quick-category">所属分类</FieldLabel>
                <NativeSelect
                  id="quick-category"
                  className="w-full"
                  value={categoryId}
                  onChange={(e) => {
                    const id = Number(e.target.value)
                    setCategoryId(id)
                    setStyleId(
                      catalog.styles.find((s) => s.categoryId === id)?.id ?? 0
                    )
                  }}
                >
                  {catalog.categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                  <option value={0}>＋ 新建分类</option>
                </NativeSelect>
              </Field>
              {!categoryId && (
                <Field>
                  <FieldLabel htmlFor="quick-category-name">
                    分类名称
                  </FieldLabel>
                  <Input
                    id="quick-category-name"
                    name="categoryName"
                    required
                  />
                </Field>
              )}
              {styles.length > 0 && (
                <Field>
                  <FieldLabel htmlFor="quick-style">所属款式</FieldLabel>
                  <NativeSelect
                    id="quick-style"
                    className="w-full"
                    value={styleId}
                    onChange={(e) => setStyleId(Number(e.target.value))}
                  >
                    {styles.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                    <option value={0}>＋ 新建款式</option>
                  </NativeSelect>
                </Field>
              )}
              {!styleId ? (
                <div className="grid grid-cols-[minmax(0,1fr)_5rem] gap-3">
                  <Field>
                    <FieldLabel htmlFor="quick-style-name">款式名称</FieldLabel>
                    <Input id="quick-style-name" name="styleName" required />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="quick-unit">计量单位</FieldLabel>
                    <Input
                      id="quick-unit"
                      name="unit"
                      defaultValue="件"
                      required
                    />
                  </Field>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  计量单位：{style?.unit}
                </p>
              )}
              <SkuFields initialCode={initialCode} />
              {mutation.error && (
                <p role="alert" className="text-sm text-destructive">
                  {mutation.error.message}
                </p>
              )}
              <Button type="submit" disabled={mutation.isPending}>
                {mutation.isPending ? "保存中…" : "保存产品并选入本行"}
              </Button>
            </FieldGroup>
          </fieldset>
        </form>
      </SheetContent>
    </Sheet>
  )
}
