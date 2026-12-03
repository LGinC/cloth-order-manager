import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { PlusIcon } from "lucide-react"
import { useSearchParams } from "react-router-dom"

import { CopyButton } from "@/components/copy-button"
import { CustomerEditor } from "@/components/customer-editor"
import { PageHeader } from "@/components/page-header"
import { RegisterSearch } from "@/components/register-search"
import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { api } from "@/lib/api"
import { formatQty, matchesQuery } from "@/lib/format"
import type { Customer } from "@/lib/types"

export function CustomersPage() {
  const [params, setParams] = useSearchParams()
  const q = params.get("q") ?? ""
  const [editor, setEditor] = useState<Customer | "new" | null>(null)
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["customers"],
    queryFn: () => api<Customer[]>("/api/v1/customers"),
  })

  const filtered = useMemo(() => {
    return (data ?? []).filter((c) =>
      matchesQuery([c.name, c.phone, c.wechat, c.notes].join("\n"), q)
    )
  }, [data, q])

  function setQuery(next: string) {
    const copy = new URLSearchParams(params)
    if (next) {
      copy.set("q", next)
    } else {
      copy.delete("q")
    }
    setParams(copy, { replace: true })
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="客户名册"
        actions={
          <Button className="h-10" onClick={() => setEditor("new")}>
            <PlusIcon aria-hidden="true" />
            新增客户
          </Button>
        }
      />

      <section aria-label="客户通讯录" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p
            role="status"
            className="text-sm text-muted-foreground tabular-nums"
          >
            {isLoading
              ? "正在加载客户…"
              : data
                ? `共 ${formatQty(filtered.length)} 位客户`
                : ""}
          </p>
          <RegisterSearch
            label="搜索姓名、电话或微信"
            value={q}
            onChange={setQuery}
          />
        </div>
        {isLoading && <Skeleton className="h-40" />}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error.message}。
            <Button variant="link" onClick={() => refetch()}>
              重新加载客户
            </Button>
          </p>
        )}
        {data && (
          <div className="ledger-sheet overflow-hidden">
            {filtered.length > 0 ? (
              <>
                <ul className="divide-y md:hidden">
                  {filtered.map((c) => (
                    <li key={c.id} className="px-4 py-3">
                      <button
                        type="button"
                        className="block text-left font-medium text-primary underline underline-offset-4"
                        aria-label={`编辑客户 ${c.name}，档案 ${c.id}`}
                        onClick={() => setEditor(c)}
                      >
                        {c.name}
                      </button>
                      <p className="mt-1 text-sm wrap-anywhere">
                        {c.phone ? (
                          <a
                            href={`tel:${c.phone}`}
                            className="text-primary tabular-nums underline-offset-4 hover:underline"
                          >
                            {c.phone}
                          </a>
                        ) : (
                          <span className="text-muted-foreground">
                            未填电话
                          </span>
                        )}
                        <span className="text-muted-foreground"> · </span>
                        {c.wechat ? (
                          <span translate="no">{c.wechat}</span>
                        ) : (
                          <span className="text-muted-foreground">
                            未填微信
                          </span>
                        )}
                        {c.wechat ? (
                          <CopyButton
                            value={c.wechat}
                            label={`复制 ${c.name} 的微信`}
                          />
                        ) : null}
                      </p>
                      {c.notes ? (
                        <p className="mt-1 line-clamp-2 text-xs wrap-anywhere text-muted-foreground">
                          {c.notes}
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ul>
                <div className="hidden md:block">
                  <Table aria-label="客户联系方式" className="table-fixed">
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-[28%]">姓名</TableHead>
                        <TableHead>电话</TableHead>
                        <TableHead>微信</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filtered.map((c) => (
                        <TableRow key={c.id}>
                          <TableCell className="font-medium wrap-anywhere whitespace-normal">
                            <button
                              type="button"
                              className="block text-left text-primary underline underline-offset-4"
                              aria-label={`编辑客户 ${c.name}，档案 ${c.id}`}
                              onClick={() => setEditor(c)}
                            >
                              {c.name}
                            </button>
                            {c.notes ? (
                              <p className="mt-1 line-clamp-2 text-xs font-normal text-muted-foreground">
                                {c.notes}
                              </p>
                            ) : null}
                          </TableCell>
                          <TableCell className="wrap-anywhere whitespace-normal tabular-nums">
                            {c.phone ? (
                              <a
                                href={`tel:${c.phone}`}
                                className="text-primary underline-offset-4 hover:underline"
                              >
                                {c.phone}
                              </a>
                            ) : (
                              <span className="text-muted-foreground">
                                未填
                              </span>
                            )}
                          </TableCell>
                          <TableCell
                            translate="no"
                            className="wrap-anywhere whitespace-normal text-muted-foreground"
                          >
                            {c.wechat ? (
                              <span className="inline-flex items-center gap-1">
                                {c.wechat}
                                <CopyButton
                                  value={c.wechat}
                                  label={`复制 ${c.name} 的微信`}
                                />
                              </span>
                            ) : (
                              "未填"
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </>
            ) : (
              <Empty className="py-12">
                <EmptyHeader>
                  <EmptyTitle>{q ? "没有匹配的客户" : "还没有客户"}</EmptyTitle>
                  {q ? (
                    <Button variant="link" onClick={() => setQuery("")}>
                      清除搜索
                    </Button>
                  ) : (
                    <EmptyDescription>
                      可以在这里新增客户，也可以在接单时搜索并新建。
                    </EmptyDescription>
                  )}
                </EmptyHeader>
              </Empty>
            )}
          </div>
        )}
      </section>

      {editor && (
        <CustomerEditor
          customer={editor === "new" ? undefined : editor}
          onClose={() => setEditor(null)}
        />
      )}
    </div>
  )
}
