import { formatAttributes, formatQty } from "@/lib/format"
import type { OrderItem } from "@/lib/types"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

export function OrderItemList({ items }: { items: OrderItem[] }) {
  return (
    <ul aria-label="款式明细" className="divide-y divide-dashed">
      {items.map((item) => (
        <li
          key={item.id}
          className="flex items-baseline justify-between gap-3 py-2 first:pt-0 last:pb-0"
        >
          <div className="min-w-0">
            <p className="flex flex-wrap items-baseline gap-x-2 text-sm font-medium wrap-anywhere">
              <span>{item.style}</span>
              <span
                translate="no"
                className="font-mono text-xs font-normal text-muted-foreground"
              >
                {item.skuCode}
              </span>
            </p>
            <p className="mt-0.5 text-xs leading-relaxed break-keep wrap-anywhere text-muted-foreground">
              {formatAttributes(item.attributes) || "无规格"}
            </p>
          </div>
          <p className="max-w-1/3 shrink-0 text-right text-sm font-semibold wrap-anywhere tabular-nums">
            {formatQty(item.quantity)}
            <span className="ml-1 text-xs font-normal text-muted-foreground">
              {item.unit}
            </span>
          </p>
        </li>
      ))}
    </ul>
  )
}

export function OrderItemTable({ items }: { items: OrderItem[] }) {
  return (
    <Table aria-label="款式与数量" className="table-fixed">
      <TableHeader>
        <TableRow>
          <TableHead className="w-[40%]">款式 / 款号</TableHead>
          <TableHead>规格</TableHead>
          <TableHead className="w-[22%] text-right">数量</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {items.map((item) => (
          <TableRow key={item.id}>
            <TableCell className="wrap-anywhere whitespace-normal">
              <p className="font-medium">{item.style}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {item.category && item.category !== item.style && `${item.category} · `}
                <span translate="no" className="font-mono">
                  {item.skuCode}
                </span>
              </p>
            </TableCell>
            <TableCell className="break-keep wrap-anywhere whitespace-normal text-muted-foreground">
              {formatAttributes(item.attributes) || "无规格"}
            </TableCell>
            <TableCell className="text-right font-semibold wrap-anywhere whitespace-normal tabular-nums">
              {formatQty(item.quantity)}
              <span className="ml-1 text-xs font-normal text-muted-foreground">
                {item.unit}
              </span>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
