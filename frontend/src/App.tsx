import { Navigate, createBrowserRouter, RouterProvider } from "react-router-dom"

import { Protected } from "@/components/protected"
import { CustomersPage } from "@/pages/customers"
import { LoginPage } from "@/pages/login"
import { MePage } from "@/pages/me"
import { OrderDetailPage } from "@/pages/order-detail"
import { OrderNewPage } from "@/pages/order-new"
import { loadOrderList, OrdersPage } from "@/pages/orders"
import { ProductsPage } from "@/pages/products"
import { SummaryPage } from "@/pages/summary"

const router = createBrowserRouter([
  { path: "/login", element: <LoginPage /> },
  {
    element: <Protected />,
    children: [
      {
        path: "/",
        element: <OrdersPage />,
        loader: loadOrderList,
        hydrateFallbackElement: <p role="status">正在加载订单…</p>,
        shouldRevalidate: ({ currentUrl, nextUrl }) =>
          currentUrl.searchParams.get("view") !==
          nextUrl.searchParams.get("view"),
      },
      { path: "/orders/new", element: <OrderNewPage /> },
      { path: "/orders/:id/edit", element: <OrderNewPage /> },
      { path: "/orders/:id", element: <OrderDetailPage /> },
      { path: "/summary", element: <SummaryPage /> },
      { path: "/products", element: <ProductsPage /> },
      { path: "/customers", element: <CustomersPage /> },
      { path: "/me", element: <MePage /> },
    ],
  },
  { path: "*", element: <Navigate to="/" replace /> },
])

export function App() {
  return <RouterProvider router={router} />
}

export default App
