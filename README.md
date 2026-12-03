# 成衣订单管理系统

把微信备忘录里的成衣订单记下来：从产品目录选择款号，按客户跟进订单，按款号汇总待生产数量。

## 录产品、下订单

1. 在「产品」中建立分类（如上衣），在分类下新建款式（SPU，如基础圆领衫），填写计量单位。
2. 给款式添加款号（SKU）。例如 `TEE-BLK-M` 可填尺码 M、颜色 黑色，也可加面料、工艺等自定义规格；无规格的款式可建一个不填规格的 SKU。每个 SKU 编码唯一，同一款式下不能重复录入相同规格组合。
3. 在「新建订单」按姓名、电话或微信搜索客户；同名时选对应档案，新客点「新建客户」。每行按款号、款名或规格搜索，填写正整数数量。缺款时点该行的「快捷创建产品」，可一起补建分类、款式和款号，保存后直接选入本行。
4. 待生产的订单可在详情里修改，保留原单号；未换款号的明细沿用下单时的规格和单位。投产后锁定明细。「生产汇总」默认只看待生产，可切换生产中或待取，件、套等单位分别小计；点一行可查看对应订单。
5. 通知取货时，点台账上的「待取」筛出订单，在详情里查看或补填联系方式。整单取走后点「确认已取，完成订单」。

升级前请备份数据库。原品类会成为分类和同名款式，旧单用过的人群、尺码和工艺组合会转成可再次选择的 SKU。旧结构无法表示自定义规格，回退需要还原备份。

## 架构

```
手机 / 电脑浏览器
   Vite + React + shadcn/ui
           │  /api/v1  JWT
           ▼
        Gin 单体
  Handler → Service → Repository
           │
     PostgreSQL（必选）
     Redis（可选，默认关闭）
```

## 本地开发

需要：Go（版本见 `backend/go.mod`）、Node 22.12+、pnpm、Docker（本地开发时用来跑 Postgres）。

```powershell
copy .env.example .env
docker compose up -d postgres
cd backend
go run ./cmd/api
```

另开一个终端：

```powershell
cd frontend
pnpm install
pnpm dev
```

浏览器打开 <http://localhost:5173>

| 账号 | 密码 | 角色 |
|---|---|---|
| admin | admin123 | 老板 |
| clerk | clerk123 | 接单 |

首次初始化空库时会生成三张虚构订单，分别为待生产、生产中和待取。每单从演示款号中随机选取 2–3 个不同款号，各订 1–12 件、条或套。重启服务会保留第一次生成的结果。

## 由后端托管页面（wwwroot）

从仓库根目录执行，PostgreSQL 的启动方式同上：

```powershell
pnpm --dir frontend install --frozen-lockfile
pnpm --dir frontend run build
cd backend
go run ./cmd/api
```

打开 <http://localhost:8080>。页面和 `/api/v1` 共用 Gin 的端口，直接刷新订单详情等页面也能打开。本地改前端仍可用 `pnpm dev` 热更新。

前端构建会清理并重新生成 `backend/wwwroot/`；需要随前端发布的固定文件放在 `frontend/public/`。发布时将 `wwwroot/` 和 Go 可执行文件放在一起，即使从其他工作目录启动也能找到页面。也可以用 `WEB_ROOT` 指定其他静态目录。

## Redis

一期 API **不依赖** Redis。需要队列或限流时：

```powershell
docker compose --profile redis up -d redis
# .env 里设置 REDIS_ADDR=127.0.0.1:6379
```

## 整栈容器（GHCR）

Compose 直接拉取 GitHub Actions 发布的 `ghcr.io/lginc/cloth-order-manager:latest`。镜像包含 Go API 和 `wwwroot/` 前端，部署时只需 Compose 文件和可选的 `.env`。要固定版本，在 `.env` 中设置 `APP_IMAGE_TAG`，例如已发布的 `v1.2.3` 或 `sha-<完整提交 SHA>`。如果镜像为私有，请先用有 `read:packages` 权限的令牌登录 `docker login ghcr.io`。

```powershell
docker compose pull api
docker compose up -d
```

同一组命令也可用于更新。页面入口是 <http://localhost:8080> 或 <http://localhost:8088>；健康检查为 <http://localhost:8080/health>。Postgres 映射到本机 **5433**。

单独构建这个镜像时，从仓库根目录执行 `docker build -f backend/Dockerfile .`。

如果旧版 Compose 的 `web` 容器仍占用 8088，首次切换使用 `docker compose up -d --remove-orphans`。

## GitHub Actions 与 GHCR

PR 会检查 `go fmt`、用 PostgreSQL 16 运行 `go test -count=1 ./...`，并试建包含前端的应用镜像。推送到 `main` 或推送 `v*` 标签时，格式和测试通过后，工作流使用内置 `GITHUB_TOKEN` 发布到 `ghcr.io/lginc/cloth-order-manager`。

每次发布都有 `sha-<完整提交 SHA>` 标签；`main` 更新 `latest`，版本标签保留原名（例如 `v1.2.3`）。镜像从仓库根目录构建，`backend/` 和 `frontend/` 都需要可被 GitHub 检出。若前端独立管理，需将它注册为可访问的 Git 子模块，并在父仓库提交 `.gitmodules` 和子模块指针。

## 目录

```
backend/          Gin + GORM + goose 迁移
frontend/         Vite + shadcn/ui
docker-compose.yml
```
