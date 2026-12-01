# frontend

Vite + React + shadcn/ui。开发：

```powershell
pnpm install
pnpm dev
```

请求走 Vite 代理到 `http://127.0.0.1:8080`。

执行 `pnpm run build` 会把成品写入 `../backend/wwwroot/`。从 `backend/` 启动 API 后，打开 <http://localhost:8080> 即可使用打包好的页面。
