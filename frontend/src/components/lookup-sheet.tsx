import {
  useEffect,
  useId,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react"
import { CheckIcon } from "lucide-react"
import { cn } from "cn"

import { HighlightText } from "@/components/highlight-text"
import { Input } from "@/components/ui/input"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { useDesktop, useSheetSide } from "@/lib/media"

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
  const [active, setActive] = useState(0)
  const listId = useId()
  const desktop = useDesktop()
  const side = useSheetSide()
  const words = search.trim().toLowerCase().split(/\s+/)
  const matches = options.filter(({ title: name, detail }) => {
    const text = (name + " " + detail).toLowerCase()
    return words.every((word) => text.includes(word))
  })

  useEffect(() => {
    document
      .getElementById(`${listId}-${active}`)
      ?.scrollIntoView({ block: "nearest" })
  }, [active, listId])

  function onSearchKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) {
      return
    }
    if (event.key === "ArrowDown") {
      event.preventDefault()
      setActive((index) => Math.min(index + 1, Math.max(matches.length - 1, 0)))
    } else if (event.key === "ArrowUp") {
      event.preventDefault()
      setActive((index) => Math.max(index - 1, 0))
    } else if (event.key === "Enter" && matches[active]) {
      event.preventDefault()
      onSelect(matches[active])
    }
  }

  return (
    <Sheet
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <SheetContent side={side} className="overflow-hidden">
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
            autoFocus={desktop}
            role="combobox"
            aria-expanded
            aria-controls={listId}
            aria-activedescendant={
              matches[active] ? `${listId}-${active}` : undefined
            }
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setActive(0)
            }}
            onKeyDown={onSearchKeyDown}
          />
          {matches.length === 0 && (
            <p role="status" className="py-4 text-sm text-muted-foreground">
              没有匹配的记录
            </p>
          )}
          <ul
            id={listId}
            role="listbox"
            className="min-h-0 divide-y overflow-y-auto overscroll-contain"
          >
            {matches.map((option, index) => (
              <li key={option.id}>
                <button
                  type="button"
                  id={`${listId}-${index}`}
                  role="option"
                  aria-selected={selected === option.id}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-md px-2 py-3 text-left hover:bg-muted",
                    index === active && "bg-muted"
                  )}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => onSelect(option)}
                >
                  <span className="min-w-0 wrap-anywhere">
                    <span className="block font-medium">
                      <HighlightText text={option.title} query={search} />
                    </span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      <HighlightText text={option.detail} query={search} />
                    </span>
                  </span>
                  {selected === option.id && (
                    <CheckIcon
                      aria-hidden="true"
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
