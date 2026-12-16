# NHẬT KÝ TIẾN ĐỘ & CÁC NHIỆM VỤ ĐÃ HOÀN THÀNH — DỰ ÁN OPOSSIBIM (QUẢN LÝ KÝ TÚC XÁ)

> Bản lưu theo phiên bản cũ. Thiết kế hiện hành dùng [15 bảng](ERD.md) và [thanh toán một lần](SEPAY.md).

> **Cập nhật lần cuối**: `13/12/2026`  
> **Vị trí dự án**: `D:\Downloads\opossibim`  
> **Kiến trúc**: pnpm Workspaces Monorepo (`backend/`, `frontend/`, `admin/`, `packages/shared/`)

---

## 1. Tổng hợp các việc đã làm trước phiên hiện tại

### 1.1. Tài liệu nền tảng & Phân tích nghiệp vụ
- `docs/MASTER_PLAN.md`: Tổng hợp đầy đủ 36 đầu mục qua 3 giai đoạn (294 giờ, `09/12/2026 – 16/02/2027`) từ file `Copy of opossibim MASTER PLAN.xlsx`.
- `docs/LUONG_NGHIEP_VU.md`: Chốt ma trận phân quyền RBAC 3 vai trò (`ADMIN`, `TECHNICIAN`, `STUDENT`), sơ đồ vòng đời End-to-End, 7 luồng nghiệp vụ cốt lõi và 10 ràng buộc dữ liệu / Edge Cases bắt buộc chặn.

### 1.2. Thiết lập Monorepo & Hạ tầng Frontend/Admin/Shared
- Cấu hình `pnpm-workspace.yaml` và `package.json` ở gốc, cài sạch `node_modules` trên ổ `D:` bằng `pnpm install --force`.
- `packages/shared/` (`@opossibim/shared`): Khai báo hằng số vai trò, trạng thái, API endpoints (`constants.ts`), TypeScript types (`types.ts`) và `createApiClient` (`api.ts`).
- `backend/` (`PORT=3001`): Khung Express 5 + TypeScript, CORS whitelist (`CORS_ORIGINS`), endpoint `GET /api/health`.
- `admin/` (`PORT=5174`, proxy `/api` → `3001`): React 19 + Vite 8 + TypeScript, `AuthProvider`, `AdminLayout` (chặn chưa đăng nhập, lọc menu theo `ADMIN`/`TECHNICIAN`), `LoginPage`, `DashboardPage`.
- `frontend/` (`PORT=5173`, proxy `/api` → `3001`): Chuyển toàn bộ giao diện từ bản mẫu lớp học/học phí sang đúng miền nghiệp vụ **Quản lý Ký túc xá** (dữ liệu mock cục bộ):
  - `DashboardView`: Tổng quan KTX (giường trống/tổng, phòng hoạt động, doanh thu phí nội trú, đơn & sự cố chờ xử lý, biểu đồ).
  - `StudentsView`: Hồ sơ sinh viên nội trú (Tòa/Phòng/Giường, SĐT, tình trạng lưu trú, phí nội trú, tìm kiếm, lọc, xuất CSV, thêm SV).
  - `ClassesView`: Sơ đồ Phòng & Giường trực quan (`Còn trống`, `Đã đầy`, `Bảo trì`), danh sách SV đang ở, modal Thêm phòng.
  - `RegistrationsView`: Đơn đăng ký nội trú (`Chờ duyệt` / `Đã duyệt` / `Từ chối` bắt buộc nhập lý do + tự sinh thông báo).
  - `TuitionView`: Khoản thu phòng + điện nước (chặn `chỉ số mới < chỉ số cũ`, tự tính tổng tiền, ghi nhận thanh toán, thống kê công nợ).
  - `AttendanceView`: Phiếu báo hỏng & bảo trì (`Mới tạo` → `Đã phân công` → `Đang xử lý` → `Hoàn thành` + tự sinh thông báo).
  - `NoticesView` & `SettingsView`: Bảng thông báo KTX (đã đọc/chưa đọc) và Hồ sơ tài khoản BQL KTX.

---

## 2. Chi tiết các nhiệm vụ đã hoàn thành trong phiên `13/12/2026`

### 2.1. Kiểm tra lại build, typecheck & lint sau khi sửa giao diện `frontend/`
- Chạy `pnpm build:all`, `pnpm typecheck`, `pnpm lint` tại `D:\Downloads\opossibim`.
- Kết quả: Toàn bộ 4 workspace (`@opossibim/shared`, `backend`, `frontend`, `admin`) đều **PASS** (exit code `0`).

### 2.2. Thiết kế Cơ sở dữ liệu & Thống nhất API Contract
- Chốt stack Database: **PostgreSQL + Prisma ORM**.
- Tạo [docs/ERD.md](./ERD.md):
  - Vẽ sơ đồ Mermaid ERD liên kết đầy đủ **10 bảng lõi**: `users`, `students`, `buildings`, `rooms`, `beds`, `registrations`, `stays`, `invoices`, `maintenance_requests`, `notifications`.
  - Lập bảng đối chiếu ràng buộc cấp PostgreSQL & Backend Service cho toàn bộ **10 Edge Cases**.
- Tạo [docs/API_CONTRACT.md](./API_CONTRACT.md):
  - Quy ước JSON response chuẩn (`success`, `data`, `meta`, `message`, `code`, `errors`), phân trang (`page`, `limit`, `search`) và bảng mã lỗi HTTP (`400`, `401`, `403`, `404`, `409`, `500`).
  - Đặc tả đầy đủ các Endpoint GĐ1 và lộ trình Endpoint GĐ2.

### 2.3. Cài đặt dependencies & Khởi tạo Prisma Schema, Constraints, Seed
- Cập nhật `pnpm-workspace.yaml`: bổ sung `allowBuilds` cho `prisma`, `@prisma/client`, `@prisma/engines` để tương thích pnpm 12.
- Cài đặt dependencies cho `backend/`:
  - Runtime: `@prisma/client@^6.6.0`, `bcryptjs`, `jsonwebtoken`, `zod`.
  - Dev: `prisma@^6.6.0`, `@types/bcryptjs`, `@types/jsonwebtoken`.
- Tạo `docker-compose.yml` ở thư mục gốc với service `postgres:16-alpine` (`opossibim_ktx`, cổng `5432`, healthcheck sẵn sàng).
- Cập nhật `backend/.env.example` và tạo `backend/.env` local (đã gitignore) chứa `PORT`, `NODE_ENV`, `CORS_ORIGINS`, `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`.
- Tạo `backend/prisma/schema.prisma`:
  - Khai báo đầy đủ 10 model + 12 enum tương ứng ERD, khóa ngoại (`Restrict`/`Cascade`/`SetNull`), `UNIQUE` (`email`, `student_code`, `citizen_id`, `[building_id, room_code]`, `[room_id, bed_code]`, `[stay_id, billing_period]`) và các index truy vấn.
- Tạo `backend/prisma/sql/constraints.sql`:
  - Partial Unique Index `ux_stays_active_bed` (chặn 2 SV cùng ở 1 giường đang `ACTIVE`).
  - Partial Unique Index `ux_stays_active_student` (1 SV chỉ có tối đa 1 hợp đồng `ACTIVE`).
  - `CHECK` constraint `chk_invoices_meter_and_amounts` (chỉ số điện/nước mới `>=` cũ, đơn giá/tiền không âm, `paid_amount <= total_amount`).
  - `CHECK` constraint `chk_registrations_reject_reason` (bắt buộc có lý do khi `status = 'REJECTED'`).
- Tạo `backend/prisma/seed.ts`:
  - Script seed idempotent nạp sẵn 1 `ADMIN`, 1 `TECHNICIAN`, 3 `STUDENT`, 2 Tòa nhà (`A`, `B`), 2 Phòng (`A101`, `B201`) + 8 Giường (đủ 3 trạng thái `AVAILABLE`, `OCCUPIED`, `MAINTENANCE`), Đơn đăng ký (`APPROVED` & `PENDING`), Hợp đồng lưu trú (`ACTIVE`), Hóa đơn (`PARTIAL`), Phiếu bảo trì (`ASSIGNED`) và Thông báo.
- Bổ sung scripts DB trong `backend/package.json`: `db:validate`, `db:generate`, `db:push`, `db:migrate`, `db:constraints`, `db:seed`, `db:studio`.
- Chạy `pnpm --filter backend db:validate` và `pnpm --filter backend db:generate` → **PASS**.

### 2.4. Phân lớp Backend Express, Logger & Error Handler tập trung
Tổ chức lại `backend/src/` theo kiến trúc phân lớp chuẩn:
- `backend/src/config/env.ts`: Đọc và chuẩn hóa biến môi trường.
- `backend/src/config/prisma.ts`: Singleton `PrismaClient` + hàm `checkDatabaseHealth()`.
- `backend/src/utils/appError.ts`: Lớp `AppError` chuẩn hóa mã lỗi `400/401/403/404/409`.
- `backend/src/utils/logger.ts`: Logger tập trung theo mức `INFO`/`WARN`/`ERROR` kèm timestamp ISO và metadata JSON.
- `backend/src/utils/jwt.ts`: `signAccessToken` & `verifyAccessToken`.
- `backend/src/utils/response.ts`: Helper `sendSuccess`, `sendPaginated`.
- `backend/src/types/express.d.ts`: Mở rộng kiểu `Express.Request.user`.
- `backend/src/middlewares/requestLogger.ts`: Ghi log mọi HTTP request/response (method, path, status, duration, userId, role).
- `backend/src/middlewares/errorHandler.ts`: Bắt lỗi tập trung cho `AppError`, `ZodError`, Prisma (`P2002`, `P2025`, `P2003`), JWT (`JsonWebTokenError`, `TokenExpiredError`), CORS và lỗi `500` + `notFoundHandler`.
- `backend/src/middlewares/validate.ts`: Middleware validate `body`/`query`/`params` bằng Zod.
- `backend/src/middlewares/auth.ts`:
  - `authenticateJWT`: Chặn thiếu/sai/hết hạn token → `401`.
  - `requireRole(...roles)`: Chặn vượt quyền RBAC → `403`.
  - `assertOwnership` & `requireOwnershipParam`: Chặn xem/sửa dữ liệu của người khác → `403` (`ADMIN` được miễn trừ).
- `backend/src/app.ts` & `backend/src/index.ts`: Tách factory `createApp()` và bổ sung graceful shutdown (`SIGINT`/`SIGTERM` đóng server & disconnect Prisma).

### 2.5. Triển khai API Health, Auth & Hồ sơ tài khoản
- Cập nhật `packages/shared/src/constants.ts` & `packages/shared/src/types.ts`: bổ sung `AUTH.PROFILE`, `AUTH.CHANGE_PASSWORD`, `RegisterRequest`, `UpdateProfileRequest`, `ChangePasswordRequest` và trường `database` trong `HealthResponse`.
- Tạo `backend/src/models/user.model.ts`, `backend/src/services/auth.service.ts`, `backend/src/controllers/auth.controller.ts`, `backend/src/controllers/health.controller.ts`, `backend/src/routes/auth.routes.ts`, `backend/src/routes/health.routes.ts`, `backend/src/routes/index.ts`.
- Các Endpoint đã hoàn chỉnh:
  - `GET /api/health` — kiểm tra server & trạng thái kết nối PostgreSQL.
  - `POST /api/auth/register` — đăng ký SV (tạo `User` + `Student` trong 1 transaction, chặn trùng email/MSSV, validate định dạng SĐT/email/mật khẩu).
  - `POST /api/auth/login` — xác thực mật khẩu bcrypt, kiểm tra `isActive`, cấp JWT `{ userId, role, studentId }`.
  - `GET /api/auth/me` — lấy hồ sơ tài khoản hiện tại.
  - `PATCH /api/auth/profile` — cập nhật họ tên, SĐT, email (kiểm tra trùng email).
  - `PATCH /api/auth/change-password` — đổi mật khẩu (bắt buộc đúng mật khẩu cũ, không trùng mật khẩu cũ).

### 2.6. Kiểm chứng cuối phiên
- Chạy `pnpm build:all` (`@opossibim/shared`, `backend`, `frontend`, `admin`): **PASS**.
- Chạy `pnpm typecheck`: **PASS**.
- Chạy `pnpm lint`: **PASS**.

---

## 3. Lệnh khởi chạy Database & Dữ liệu mẫu

```powershell
docker compose up -d
pnpm --filter backend db:push
pnpm --filter backend db:constraints
pnpm --filter backend db:seed
pnpm dev
```

**Tài khoản mẫu (mật khẩu chung: `Opossibim@123`)**:
- **Ban quản lý (`ADMIN`)**: `admin@ktx.opossibim.edu.vn`
- **Kỹ thuật viên (`TECHNICIAN`)**: `kythuat@ktx.opossibim.edu.vn`
- **Sinh viên (`STUDENT`)**: `sv01@ktx.opossibim.edu.vn`, `sv02@ktx.opossibim.edu.vn`, `sv03@ktx.opossibim.edu.vn`

---

## 4. Việc cần làm tiếp theo (Ưu tiên)

1. **Khởi chạy & kiểm thử thực tế API GĐ1** với PostgreSQL Docker (`db:push` → `db:constraints` → `db:seed` → test `/api/health` và 5 endpoint `/api/auth/*`).
2. **Nối Auth thật + React Router + `ProtectedRoute`** cho `admin/` (`5174`) và `frontend/` (`5173`), hoàn thiện form Đăng nhập/Đăng ký và điều hướng đúng theo 3 vai trò.
3. **Triển khai các API nghiệp vụ Giai đoạn 2** trên `backend/`:
   - Quản lý Hồ sơ sinh viên (`/api/students`)
   - Quản lý Tòa nhà – Phòng – Giường (`/api/buildings`, `/api/rooms`, `/api/beds`)
   - Đơn đăng ký nội trú (`/api/registrations`)
   - Lưu trú: Nhận phòng / Chuyển phòng / Trả phòng có chặn công nợ (`/api/stays`)
   - Hóa đơn phòng + điện nước & ghi nhận thanh toán (`/api/invoices`)
   - Phiếu báo hỏng & bảo trì (`/api/maintenance`)
   - Thông báo trong ứng dụng (`/api/notifications`) & Dashboard tổng quan (`/api/dashboard/summary`)
4. **Thay toàn bộ mock data ở `frontend/` và `admin/` bằng API thật** + kiểm thử End-to-End 10 Edge Cases (GĐ3).
