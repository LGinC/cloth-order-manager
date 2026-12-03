import type { ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  BookOpenIcon,
  ClipboardListIcon,
  LayersIcon,
  SettingsIcon,
  ShirtIcon,
  UsersIcon,
  type LucideIcon,
} from "lucide-react"
import { Link, useLocation } from "react-router-dom"
import { cn } from "cn"

import { WorkshopBrand } from "@/components/workshop-brand"
import { api } from "@/lib/api"
import { ROLE_LABEL, type User } from "@/lib/types"

type Tab = { to: string; label: string; short: string; icon: LucideIcon }

const sections = [
  {
    label: "接单与生产",
    tabs: [
      { to: "/", label: "订单台账", short: "订单", icon: ClipboardListIcon },
      { to: "/summary", label: "生产汇总", short: "汇总", icon: LayersIcon },
    ],
  },
  {
    label: "基础资料",
    tabs: [
      { to: "/products", label: "产品目录", short: "产品", icon: ShirtIcon },
      { to: "/customers", label: "客户名册", short: "客户", icon: UsersIcon },
    ],
  },
]
const settings: Tab = {
  to: "/me",
  label: "设置",
  short: "设置",
  icon: SettingsIcon,
}
const mobileTabs = [...sections.flatMap((section) => section.tabs), settings]

function MenuLink({
  tab,
  activePath,
  mobile = false,
}: {
  tab: Tab
  activePath: string
  mobile?: boolean
}) {
  return (
    <Link
      to={tab.to}
      aria-label={tab.label}
      aria-current={activePath === tab.to ? "page" : undefined}
      className={cn(
        "flex items-center text-sm transition-colors",
        mobile
          ? "min-h-14 flex-col justify-center gap-1 border-t-2 border-transparent text-xs text-muted-foreground hover:text-foreground aria-[current=page]:border-primary aria-[current=page]:font-semibold aria-[current=page]:text-primary"
          : "min-h-11 gap-3 rounded-r-sm border-l-2 border-transparent px-3 text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:outline-sidebar-ring aria-[current=page]:border-sidebar-primary aria-[current=page]:bg-sidebar-accent aria-[current=page]:font-semibold aria-[current=page]:text-sidebar-accent-foreground"
      )}
    >
      <tab.icon className="size-[1.125rem] shrink-0" aria-hidden="true" />
      {mobile ? tab.short : tab.label}
    </Link>
  )
}

export function AppShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const activePath = pathname.startsWith("/orders/")
    ? "/"
    : pathname.replace(/\/$/, "") || "/"
  const { data: user, isLoading } = useQuery({
    queryKey: ["me"],
    queryFn: () => api<User>("/api/v1/auth/me"),
  })

  return (
    <div className="min-h-svh md:flex">
      <a href="#main" className="skip-link">
        跳到主要内容
      </a>
      <aside className="sticky top-0 hidden h-svh w-48 shrink-0 flex-col gap-7 overflow-y-auto bg-sidebar px-4 pt-6 pb-5 text-sidebar-foreground md:flex xl:w-56 xl:px-5">
        <div className="border-b border-sidebar-border pb-5">
          <WorkshopBrand home />
        </div>
        <nav aria-label="主导航" className="flex flex-1 flex-col gap-7">
          {sections.map((section) => (
            <div key={section.label}>
              <p className="mb-2 px-3 text-xs text-sidebar-foreground/75">
                {section.label}
              </p>
              <ul className="space-y-1">
                {section.tabs.map((tab) => (
                  <li key={tab.to}>
                    <MenuLink tab={tab} activePath={activePath} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <div className="mt-auto">
            <MenuLink tab={settings} activePath={activePath} />
          </div>
        </nav>
        <div className="flex items-center gap-3 border-t border-sidebar-border px-2 pt-4">
          <BookOpenIcon
            aria-hidden="true"
            className="size-5 shrink-0 text-sidebar-primary"
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">
              {user?.displayName ?? (isLoading ? "加载中…" : "账号信息未加载")}
            </p>
            {user && (
              <p className="mt-0.5 truncate text-xs text-sidebar-foreground/75">
                <span translate="no">{user.username}</span> ·{" "}
                {ROLE_LABEL[user.role]}
              </p>
            )}
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 border-b bg-card pt-[env(safe-area-inset-top)] md:hidden">
          <div className="flex h-14 items-center px-4">
            <WorkshopBrand home />
          </div>
        </header>
        <main
          id="main"
          tabIndex={-1}
          className="mx-auto w-full max-w-[78rem] flex-1 px-4 pt-6 pb-[calc(5rem+env(safe-area-inset-bottom))] md:px-7 md:py-9 xl:px-12 xl:py-11"
        >
          {children}
        </main>
        <nav
          aria-label="主导航"
          className="fixed inset-x-0 bottom-0 z-20 border-t bg-card pb-[env(safe-area-inset-bottom)] md:hidden"
        >
          <ul className="grid grid-cols-5">
            {mobileTabs.map((tab) => (
              <li key={tab.to}>
                <MenuLink tab={tab} activePath={activePath} mobile />
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </div>
  )
}
