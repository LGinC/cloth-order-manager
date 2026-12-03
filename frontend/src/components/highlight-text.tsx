import { Fragment } from "react"

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

export function HighlightText({
  text,
  query,
}: {
  text: string
  query: string
}) {
  const words = query.trim().split(/\s+/).filter(Boolean)
  if (!words.length) {
    return text
  }
  const pattern = new RegExp(`(${words.map(escapeRegExp).join("|")})`, "gi")
  return (
    <>
      {text
        .split(pattern)
        .map((part, index) =>
          words.some((word) => part.toLowerCase() === word.toLowerCase()) ? (
            <mark key={index}>{part}</mark>
          ) : (
            <Fragment key={index}>{part}</Fragment>
          )
        )}
    </>
  )
}
