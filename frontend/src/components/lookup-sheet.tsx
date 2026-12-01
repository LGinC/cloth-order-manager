import { useState, type ReactNode } from "react"
import { CheckIcon } from "lucide-react"

import { Input } from "@/components/ui/input"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"

export type LookupOption = { id: number; title: string; detail: string }

export function LookupSheet({
  title,
  searchLabel,
  options,
  selected,
  onSelect,
  onClose,
  action,
}: {
  title: string
  searchLabel: string
  options: LookupOption[]
  selected?: number
  onSelect: (option: LookupOption) => void
  onClose: () => void
  action?: (search: string) => ReactNode
}) {
  const [search, setSearch] = useState("")
  const words = search.trim().toLowerCase().split(/\s+/)
  const matches = options.filter(({ title, detail }) => {
    const text = (title + " " + detail).toLowerCase()
    return words.every((word) => text.includes(word))
  })

  return (
    <Sheet
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <SheetContent className="overflow-hidden">
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
        </SheetHeader>
        <div className="flex min-h-0 flex-1 flex-col items-stretch gap-3 px-4 pb-5">
          <Input
            type="search"
            name="lookup"
            aria-label={searchLabel}
            placeholder={searchLabel + "…"}
            autoComplete="off"
            spellCheck={false}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {matches.length === 0 && (
            <p role="status" className="py-4 text-sm text-muted-foreground">
              没有匹配的记录
            </p>
          )}
          <ul className="min-h-0 divide-y overflow-y-auto overscroll-contain">
            {matches.map((option) => (
              <li key={option.id}>
                <button
                  type="button"
                  className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-3 text-left hover:bg-muted"
                  onClick={() => onSelect(option)}
                >
                  <span className="min-w-0 wrap-anywhere">
                    <span className="block font-medium">{option.title}</span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {option.detail}
                    </span>
                  </span>
                  {selected === option.id && (
                    <CheckIcon
                      aria-label="已选中"
                      className="size-4 shrink-0 text-primary"
                    />
                  )}
                </button>
              </li>
            ))}
          </ul>
          {action?.(search.trim())}
        </div>
      </SheetContent>
    </Sheet>
  )
}
