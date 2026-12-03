import { Link } from "react-router-dom"

export function WorkshopBrand({ home = false }: { home?: boolean }) {
  const mark = (
    <>
      <img src="/cloth-mark.svg" width="36" height="36" alt="" />
      <span className="font-heading text-xl font-bold">成衣订单</span>
    </>
  )
  if (!home) {
    return <div className="flex items-center gap-2.5">{mark}</div>
  }
  return (
    <Link
      to="/"
      aria-label="回到订单台账"
      className="flex items-center gap-2.5 rounded-sm"
    >
      {mark}
    </Link>
  )
}
