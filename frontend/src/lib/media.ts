import { useEffect, useState } from "react"

const desktopQuery = "(min-width: 48rem)"

export function useDesktop() {
  const [desktop, setDesktop] = useState(
    () => window.matchMedia(desktopQuery).matches
  )

  useEffect(() => {
    const media = window.matchMedia(desktopQuery)
    const onChange = () => setDesktop(media.matches)
    media.addEventListener("change", onChange)
    return () => media.removeEventListener("change", onChange)
  }, [])

  return desktop
}

export function useSheetSide(): "bottom" | "right" {
  return useDesktop() ? "right" : "bottom"
}
