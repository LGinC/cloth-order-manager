import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Textarea } from "@/components/ui/textarea"
import { api } from "@/lib/api"
import { useSheetSide } from "@/lib/media"
import type { Customer } from "@/lib/types"

export function CustomerEditor({
  customer,
  onClose,
}: {
  customer?: Customer
  onClose: () => void
}) {
  const qc = useQueryClient()
  const side = useSheetSide()
  const mutation = useMutation({
    mutationFn: (form: FormData) =>
      api<Customer>(
        customer ? "/api/v1/customers/" + customer.id : "/api/v1/customers",
        {
          method: customer ? "PUT" : "POST",
          body: JSON.stringify({
            name: form.get("name"),
            phone: form.get("phone"),
            wechat: form.get("wechat"),
            notes: String(form.get("notes") ?? ""),
          }),
        }
      ),
    onSuccess: async (row) => {
      qc.setQueryData(["customers", row.id], row)
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["customers"] }),
        qc.invalidateQueries({ queryKey: ["orders"] }),
      ])
      toast.success("客户已保存")
      onClose()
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
          <SheetTitle>{customer ? "编辑客户" : "新增客户"}</SheetTitle>
        </SheetHeader>
        <form
          className="px-4 pb-6"
          onSubmit={(e) => {
            e.preventDefault()
            mutation.mutate(new FormData(e.currentTarget))
          }}
        >
          <fieldset disabled={mutation.isPending}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="name">姓名</FieldLabel>
                <Input
                  id="name"
                  name="name"
                  className="h-11 text-base"
                  autoComplete="name"
                  defaultValue={customer?.name}
                  required
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="phone">电话</FieldLabel>
                <Input
                  id="phone"
                  name="phone"
                  className="h-11 text-base"
                  type="tel"
                  autoComplete="tel"
                  defaultValue={customer?.phone}
                  placeholder="选填…"
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="wechat">微信</FieldLabel>
                <Input
                  id="wechat"
                  name="wechat"
                  className="h-11 text-base"
                  autoComplete="off"
                  spellCheck={false}
                  defaultValue={customer?.wechat}
                  placeholder="选填…"
                />
              </Field>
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
                  defaultValue={customer?.notes}
                  placeholder="偏好、交期或其他备注…"
                />
              </Field>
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
                {mutation.isPending ? "保存中…" : "保存客户"}
              </Button>
            </FieldGroup>
          </fieldset>
        </form>
      </SheetContent>
    </Sheet>
  )
}
