import { CopyIcon } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { copyText } from "@/lib/copy"

export function CopyButton({ value, label }: { value: string; label: string }) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="relative z-10 min-h-9 px-2"
      aria-label={label}
      onClick={async (event) => {
        event.preventDefault()
        event.stopPropagation()
        const ok = await copyText(value)
        toast[ok ? "success" : "error"](
          ok ? "已复制微信" : "复制失败，请手动选择"
        )
      }}
    >
      <CopyIcon aria-hidden="true" />
    </Button>
  )
}
