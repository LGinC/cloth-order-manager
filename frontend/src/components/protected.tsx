import { Navigate, Outlet, ScrollRestoration } from "react-router-dom"

import { AppShell } from "@/components/app-shell"
import { getToken } from "@/lib/api"

export function Protected() {
  if (!getToken()) {
    return <Navigate to="/login" replace />
  }
  return (
    <AppShell>
      <Outlet />
      <ScrollRestoration
        getKey={(location) =>
          location.pathname === "/" ? "/" + location.search : location.key
        }
      />
    </AppShell>
  )
}
