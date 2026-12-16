# Opossibim KTX — Hệ thống Quản lý Ký túc xá

Full-stack **pnpm Workspaces Monorepo** gồm `frontend` (Client / Portal), `admin` (Quản trị), `backend` (API Express + Prisma + PostgreSQL) và `packages/shared`.

---

## 1. Cấu trúc thư mục

- `backend/` — Node.js + Express 5 + TypeScript + Prisma ORM + PostgreSQL (cổng `3001`)
  - `backend/prisma/schema.prisma` — 10 bảng lõi theo sơ đồ ERD
  - `backend/prisma/sql/constraints.sql` — Partial Unique Index & `CHECK` constraints (10 Edge Cases)
  - `backend/prisma/seed.ts` — Script nạp dữ liệu mẫu idempotent (chạy lặp lại không trùng)
- `frontend/` — React 19 + Vite 8 + TypeScript (cổng `5173`, proxy `/api` → `3001`)
- `admin/` — React 19 + Vite 8 + TypeScript (cổng `5174`, proxy `/api` → `3001`)
- `packages/shared/` (`@opossibim/shared`) — Hằng số, TypeScript types và `createApiClient` dùng chung
- `docker-compose.yml` — Khởi chạy nhanh PostgreSQL 16 cục bộ (cổng `5433` để không đụng PostgreSQL cài sẵn ở `5432`)
- `docs/` — Tài liệu chuẩn dự án:
  - `docs/MASTER_PLAN.md` — Kế hoạch 9 tuần & đối chiếu tiến độ
  - `docs/LUONG_NGHIEP_VU.md` — RBAC 3 vai trò, 7 luồng nghiệp vụ & 10 Edge Cases
  - `docs/ERD.md` — Sơ đồ quan hệ 10 bảng lõi
  - `docs/API_CONTRACT.md` — Quy ước JSON, mã lỗi HTTP & danh sách Endpoint
  - `docs/NHAT_KY_TIEN_DO.md` — Nhật ký chi tiết các phần đã hoàn thành

---

## 2. Yêu cầu môi trường (Dành cho thành viên mới)

- **Node.js** `>= 20` (khuyến nghị `22+` / `24`)
- **pnpm** `>= 10` (`npm install -g pnpm`)
- **Docker Desktop** (để chạy PostgreSQL bằng 1 lệnh — hoặc PostgreSQL 16 cài sẵn trên máy)

---

## 3. Hướng dẫn cài đặt & khởi chạy lần đầu (từ lúc mới clone repo)

### Bước 1: Cài đặt dependencies ở thư mục gốc
```powershell
pnpm install
```

### Bước 2: Tạo file biến môi trường cho `backend/`
Copy `backend/.env.example` thành `backend/.env`:
```powershell
Copy-Item backend\.env.example backend\.env
```
*(Nếu dùng PostgreSQL cài sẵn ngoài Docker, sửa lại `DATABASE_URL` trong `backend/.env` cho đúng user/password/port trên máy bạn).*

### Bước 3: Khởi động Database PostgreSQL & nạp dữ liệu mẫu
1. Mở **Docker Desktop** và chờ Docker báo *Engine running*.
2. Chạy lần lượt 4 lệnh sau ở thư mục gốc dự án:
```powershell
# 1. Khởi chạy container PostgreSQL 16 (cổng 5433, DB: opossibim_ktx)
docker compose up -d

# 2. Tạo toàn bộ 10 bảng lõi theo backend/prisma/schema.prisma
pnpm --filter backend db:push

# 3. Áp dụng ràng buộc nâng cao (Partial Unique Index & CHECK constraints)
pnpm --filter backend db:constraints

# 4. Nạp dữ liệu mẫu (3 vai trò, Tòa A/B, Phòng, Giường, Đơn, Hóa đơn, Bảo trì, Thông báo)
pnpm --filter backend db:seed
```

### Bước 4: Chạy song song toàn bộ hệ thống (`backend` + `frontend` + `admin`)
```powershell
pnpm dev
```
Truy cập:
- **Web chính (3 vai trò)**: `http://localhost:5173`
- **Trang Admin riêng**: `http://localhost:5174`
- **API Backend Health Check**: `http://localhost:3001/api/health`

Hoặc chạy riêng từng phần:
```powershell
pnpm dev:api     # http://localhost:3001
pnpm dev:client  # http://localhost:5173
pnpm dev:admin   # http://localhost:5174
```

---

## 4. Tài khoản mẫu để đăng nhập & test 3 vai trò

Mật khẩu chung cho toàn bộ tài khoản mẫu: **`Opossibim@123`**

| Vai trò | Email | Trang đích sau khi đăng nhập |
| :--- | :--- | :--- |
| **Ban quản lý (`ADMIN`)** | `admin@ktx.opossibim.edu.vn` | `/admin/dashboard` |
| **Kỹ thuật viên (`TECHNICIAN`)** | `kythuat@ktx.opossibim.edu.vn` | `/technician/maintenance` |
| **Sinh viên (`STUDENT`)** | `sv01@ktx.opossibim.edu.vn` *(hoặc `sv02`, `sv03`)* | `/student/portal` |

> **Lưu ý khi chưa bật Docker**: Nếu chỉ cần xem giao diện nhanh mà chưa bật PostgreSQL, khi bấm Đăng nhập sẽ có sẵn 3 nút **Demo Admin / Demo KTV / Demo SV** để vào chế độ xem thử offline.

---

## 5. Hướng dẫn thao tác dữ liệu khi đồng đội `git pull` hoặc chỉnh sửa Database

### Khi vừa `git pull` và thấy có thay đổi trong `backend/prisma/`
```powershell
pnpm install
pnpm --filter backend db:generate     # Sinh lại Prisma Client theo schema mới
pnpm --filter backend db:push         # Đồng bộ bảng mới vào PostgreSQL
pnpm --filter backend db:constraints  # Cập nhật lại các ràng buộc SQL
pnpm --filter backend db:seed         # Nạp bổ sung dữ liệu mẫu (an toàn, không trùng)
```

### Khi cần xem / sửa trực tiếp dữ liệu trong các bảng (GUI)
```powershell
pnpm --filter backend db:studio       # Mở Prisma Studio trên trình duyệt
```

### Khi cần xóa sạch dữ liệu cũ và tạo lại từ đầu (Reset DB)
```powershell
docker compose down -v                # Xóa container + volume dữ liệu cũ
docker compose up -d                  # Tạo lại PostgreSQL trắng
pnpm --filter backend db:push
pnpm --filter backend db:constraints
pnpm --filter backend db:seed
```

### Xử lý nhanh lỗi thường gặp
- **Lỗi `503 DATABASE_UNAVAILABLE` khi đăng nhập**: Docker Desktop chưa chạy hoặc chưa chạy `docker compose up -d`.
- **Lỗi `Environment variable not found: DATABASE_URL`**: Chưa copy file `backend/.env.example` sang `backend/.env`.
- **Lỗi sai kiểu TypeScript sau khi sửa `schema.prisma`**: Chạy `pnpm --filter backend db:generate`.

---

## 6. Build, Typecheck & Lint (Chạy trước khi push code)

```powershell
pnpm build       # Build @opossibim/shared, frontend và admin
pnpm build:all   # Build toàn bộ workspace (gồm cả backend)
pnpm typecheck   # Kiểm tra TypeScript toàn workspace
pnpm lint        # Kiểm tra ESLint toàn workspace
```
