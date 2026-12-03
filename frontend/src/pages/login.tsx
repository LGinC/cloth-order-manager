import { useState, type FormEvent } from "react"
import { LoaderCircleIcon } from "lucide-react"
import { Navigate, useNavigate } from "react-router-dom"
import { toast } from "sonner"

import shirtFlat from "@/assets/shirt-flat.svg"
import { WorkshopBrand } from "@/components/workshop-brand"
import { Button } from "@/components/ui/button"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { api, getToken, setToken } from "@/lib/api"
import type { User } from "@/lib/types"

const demos = [
  { label: "老板", username: "admin", password: "admin123" },
  { label: "接单", username: "clerk", password: "clerk123" },
]

export function LoginPage() {
  const navigate = useNavigate()
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  if (getToken()) {
    return <Navigate to="/" replace />
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError("")
    setLoading(true)
    try {
      const data = await api<{ token: string; user: User }>(
        "/api/v1/auth/login",
        {
          method: "POST",
          body: JSON.stringify({ username, password }),
        }
      )
      setToken(data.token)
      toast.success(`已登录为${data.user.displayName}`)
      navigate("/", { replace: true })
    } catch (err) {
      if (err instanceof TypeError || err instanceof SyntaxError) {
        setError("暂时无法连接登录服务，请稍后重试。")
      } else {
        setError(err instanceof Error ? err.message : "登录失败，请重试。")
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="grid min-h-svh place-items-center p-4 sm:p-8">
      <div className="grid w-full max-w-[57rem] overflow-hidden rounded-lg border border-border bg-card md:grid-cols-[0.95fr_1.05fr]">
        <div className="relative flex items-center justify-between gap-4 overflow-hidden bg-sidebar px-5 py-3 text-sidebar-foreground md:flex-col md:items-stretch md:p-9">
          <WorkshopBrand />
          <figure className="w-24 shrink-0 md:my-4 md:w-full">
            <img
              src={shirtFlat}
              width="360"
              height="292"
              alt=""
              className="w-full"
            />
            <figcaption className="mt-4 hidden items-center justify-between border-t border-dashed border-sidebar-border pt-3 text-xs text-sidebar-foreground/80 md:flex">
              <span>衬衫款式图</span>
              <span>正面</span>
            </figcaption>
          </figure>
        </div>
        <div className="flex flex-col justify-center px-6 py-8 sm:px-10 md:min-h-[31rem] md:px-12 md:py-12">
          <h1 className="mb-6 border-b-2 border-foreground/75 pb-4 font-heading text-3xl font-bold text-balance">
            账号登录
          </h1>
          <form onSubmit={onSubmit}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="username">账号</FieldLabel>
                <Input
                  id="username"
                  name="username"
                  className="h-11 text-base"
                  autoComplete="username"
                  spellCheck={false}
                  autoCapitalize="none"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="password">密码</FieldLabel>
                <Input
                  id="password"
                  name="password"
                  className="h-11 text-base"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </Field>
              {error && (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              )}
              <Button type="submit" className="h-11 w-full" disabled={loading}>
                {loading ? (
                  <LoaderCircleIcon
                    className="animate-spin"
                    aria-hidden="true"
                  />
                ) : null}
                {loading ? "登录中…" : "登录"}
              </Button>
            </FieldGroup>
          </form>
          <div className="mt-6 flex flex-wrap items-center gap-x-4 border-t pt-2 text-sm">
            <span className="text-xs text-muted-foreground">填入演示账号</span>
            {demos.map((demo) => (
              <button
                key={demo.username}
                type="button"
                disabled={loading}
                className="min-h-10 text-primary underline decoration-border underline-offset-4 hover:decoration-current"
                onClick={() => {
                  setUsername(demo.username)
                  setPassword(demo.password)
                  setError("")
                }}
              >
                {demo.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </main>
  )
}
