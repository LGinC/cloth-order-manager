import { useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import type { SKU } from "@/lib/types"

const commonAttributes = ["尺码", "颜色"]

export function readSkuFields(form: FormData) {
  const code = String(form.get("code") ?? "").trim()
  if (!code) throw new Error("请填写款号编码")
  const entries = new Map<string, string>()
  for (const key of commonAttributes) {
    const value = String(form.get(key) ?? "").trim()
    if (value) entries.set(key, value)
  }
  const values = form.getAll("specValue")
  form.getAll("specKey").forEach((entry, index) => {
    const key = String(entry).trim(),
      value = String(values[index] ?? "").trim()
    if (!key && !value) return
    if (!key || !value) throw new Error("请同时填写自定义规格的名称和值")
    if (commonAttributes.includes(key) || entries.has(key))
      throw new Error("规格名称重复：" + key)
    entries.set(key, value)
  })
  return { code, attributes: Object.fromEntries(entries) }
}

export function SkuFields({
  sku,
  initialCode = "",
}: {
  sku?: SKU
  initialCode?: string
}) {
  const attributes = sku?.attributes
  const [custom, setCustom] = useState(() =>
    Object.entries(attributes ?? {})
      .filter(([key]) => !commonAttributes.includes(key))
      .map(([key, value], id) => ({ id, key, value }))
  )
  const nextId = useRef(custom.length)
  return (
    <>
      <Field>
        <FieldLabel htmlFor="sku-code">款号编码</FieldLabel>
        <Input
          id="sku-code"
          name="code"
          spellCheck={false}
          defaultValue={sku?.code ?? initialCode}
          required
        />
      </Field>
      {commonAttributes.map((key) => (
        <Field key={key}>
          <FieldLabel htmlFor={`attr-${key}`}>{key}</FieldLabel>
          <Input
            id={`attr-${key}`}
            name={key}
            defaultValue={attributes?.[key]}
            placeholder="选填…"
          />
        </Field>
      ))}
      <div className="space-y-2">
        <p className="text-sm font-medium">自定义规格</p>
        {custom.map((row, index) => (
          <div key={row.id} className="flex items-center gap-2">
            <Input
              className="min-w-0"
              aria-label={`规格名称 ${index + 1}`}
              name="specKey"
              defaultValue={row.key}
              placeholder="名称，如面料"
            />
            <Input
              className="min-w-0"
              aria-label={`规格值 ${index + 1}`}
              name="specValue"
              defaultValue={row.value}
              placeholder="值，如纯棉"
            />
            <Button
              type="button"
              variant="ghost"
              aria-label={`移除规格 ${index + 1}`}
              onClick={() => setCustom(custom.filter((r) => r.id !== row.id))}
            >
              移除
            </Button>
          </div>
        ))}
        <Button
          type="button"
          variant="outline"
          onClick={() =>
            setCustom([...custom, { id: nextId.current++, key: "", value: "" }])
          }
        >
          添加自定义规格
        </Button>
      </div>
    </>
  )
}
