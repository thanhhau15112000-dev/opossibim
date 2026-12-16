# opossibim

Full-stack **pnpm Workspaces Monorepo** gồm `frontend` (Client), `admin` (Admin), `backend` (API) và `packages/shared`.

## Cấu trúc thư mục

- `backend/` — Node.js + Express + TypeScript (mặc định cổng `3001`)
- `frontend/` — Client React 19 + Vite 8 + TypeScript (cổng `5173`, proxy `/api` → `3001`)
- `admin/` — Admin React 19 + Vite 8 + TypeScript (cổng `5174`, proxy `/api` → `3001`)
- `packages/shared/` (`@opossibim/shared`) — TypeScript types, hằng số và API client dùng chung
- [Tổng quan nghiệp vụ KTX](docs/TONG_QUAN.md) · [Thanh toán SePay](docs/SEPAY.md)
- `docs/` — Tài liệu Master Plan (`MASTER_PLAN.md`) và thiết kế Luồng nghiệp vụ (`LUONG_NGHIEP_VU.md`)

## Cài đặt & Chạy dự án

### Cài đặt toàn bộ dependencies ở thư mục gốc

```bash
pnpm install
```

### Chạy song song toàn bộ hệ thống (`backend` + `frontend` + `admin`)

```bash
pnpm dev
```

Hoặc chạy riêng từng phần:

```bash
pnpm dev:api     # http://localhost:3001
pnpm dev:client  # http://localhost:5173
pnpm dev:admin   # http://localhost:5174
```

### Build, Typecheck & Lint

```bash
pnpm build       # Build @opossibim/shared, frontend và admin
pnpm build:all   # Build toàn bộ workspace (gồm cả backend)
pnpm typecheck   # Kiểm tra TypeScript toàn workspace
pnpm lint        # Kiểm tra ESLint toàn workspace
```
