const TOKEN_KEY = "cloth.token"

type Envelope<T> =
  | { ok: true; data: T }
  | { ok: false; error: string }

export function getToken() {
  return localStorage.getItem(TOKEN_KEY)
}

export function setToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token)
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY)
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers)
  if (!headers.has("Content-Type") && init?.body) {
    headers.set("Content-Type", "application/json")
  }
  const token = getToken()
  if (token) {
    headers.set("Authorization", `Bearer ${token}`)
  }

  const res = await fetch(path, { ...init, headers })
  const body = (await res.json()) as Envelope<T>
  if (!body.ok) {
    if (res.status === 401 && !path.includes("/auth/login")) {
      clearToken()
      if (window.location.pathname !== "/login") {
        window.location.assign("/login")
      }
    }
    throw new Error(body.error || "请求失败")
  }
  return body.data
}
