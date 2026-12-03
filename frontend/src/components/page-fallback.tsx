import { Skeleton } from "@/components/ui/skeleton"

export function PageFallback({ label }: { label: string }) {
  return (
    <div className="space-y-4" role="status" aria-label={label}>
      <Skeleton className="h-10 w-48" />
      <Skeleton className="h-24" />
      <Skeleton className="h-64" />
      <span className="sr-only">{label}</span>
    </div>
  )
}
