import { STATUS_LABEL, type OrderStatus } from "@/lib/types"
import { cn } from "cn"

const styles: Record<OrderStatus, string> = {
  pending: "text-pending",
  in_progress: "text-working",
  ready: "text-ready",
  completed: "text-muted-foreground",
  cancelled: "text-destructive",
}

export function StatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-2 text-sm font-medium whitespace-nowrap",
        styles[status]
      )}
    >
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {STATUS_LABEL[status]}
    </span>
  )
}
