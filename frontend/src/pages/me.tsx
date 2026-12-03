import { useQuery } from "@tanstack/react-query"
import { useNavigate } from "react-router-dom"

import { PageHeader } from "@/components/page-header"
import { useTheme } from "@/components/theme-provider"
import { Button } from "@/components/ui/button"
import { api, clearToken } from "@/lib/api"
import { ROLE_LABEL, type User } from "@/lib/types"

const themes = [
  { value: "system", label: "跟随系统" },
  { value: "light", label: "浅色" },
  { value: "dark", label: "深色" },
] as const

export function MePage() {
  const navigate = useNavigate()
  const { theme, setTheme } = useTheme()
  const { data, error, refetch } = useQuery({
    queryKey: ["me"],
    queryFn: () => api<User>("/api/v1/auth/me"),
  })

  function logout() {
    clearToken()
    navigate("/login", { replace: true })
  }

  return (
    <div className="space-y-6">
      <PageHeader title="设置" />
      <div className="max-w-2xl ledger-sheet divide-y">
        <section aria-labelledby="account-heading" className="p-4 sm:p-6">
          <h2 id="account-heading" className="mb-4 font-semibold">
            当前账号
          </h2>
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error.message}。
              <Button variant="link" onClick={() => refetch()}>
                重新加载账号
              </Button>
            </p>
          ) : data ? (
            <dl className="grid grid-cols-[4rem_minmax(0,1fr)] gap-x-4 gap-y-3 text-sm">
              <dt className="text-muted-foreground">姓名</dt>
              <dd className="wrap-anywhere">{data.displayName}</dd>
              <dt className="text-muted-foreground">账号</dt>
              <dd translate="no" className="font-mono wrap-anywhere">
                {data.username}
              </dd>
              <dt className="text-muted-foreground">角色</dt>
              <dd>{ROLE_LABEL[data.role]}</dd>
            </dl>
          ) : (
            <p role="status" className="text-sm text-muted-foreground">
              正在加载账号…
            </p>
          )}
        </section>
        <div className="p-4 sm:p-6">
          <fieldset>
            <legend className="mb-3 font-semibold">界面外观</legend>
            <div className="flex flex-wrap gap-2">
              {themes.map(({ value, label }) => (
                <label
                  key={value}
                  className="flex min-h-10 cursor-pointer items-center gap-2 rounded-md border border-input px-3 text-sm hover:bg-muted has-checked:border-primary has-checked:bg-accent has-checked:text-accent-foreground"
                >
                  <input
                    type="radio"
                    name="theme"
                    value={value}
                    checked={theme === value}
                    onChange={() => setTheme(value)}
                    className="accent-primary"
                  />
                  {label}
                </label>
              ))}
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              键盘 <kbd className="font-mono">D</kbd>{" "}
              可在浅色和深色之间切换；在输入框内无效。
            </p>
          </fieldset>
        </div>
        <div className="px-4 py-3 sm:px-6">
          <Button variant="outline" onClick={logout}>
            退出登录
          </Button>
        </div>
      </div>
    </div>
  )
}
