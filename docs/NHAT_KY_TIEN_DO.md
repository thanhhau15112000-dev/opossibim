# NHẬT KÝ TIẾN ĐỘ & CÁC NHIỆM VỤ ĐÃ HOÀN THÀNH — DỰ ÁN OPOSSIBIM (QUẢN LÝ KÝ TÚC XÁ)

## Tích hợp Cloudflare trên nhánh staging

Đã bổ sung mã Worker, xác thực phiên Access và migration D1 cho năm bảng đầu. Cấu hình OTP trực tuyến và kiểm thử ba vai trò trên môi trường triển khai cần được xác nhận riêng. Xem [phạm vi triển khai](DEPLOYMENT.md).

## Nhật ký trước khi chuyển sang Cloudflare

> **Cập nhật lần cuối**: `16/12/2026`  
> **Vị trí dự án**: `D:\Downloads\opossibim`  
> **Nhánh làm việc**: `dev` (đã đồng bộ từ `main`)  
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

### 2.6. Kiểm chứng cuối phiên (phần Backend GĐ1)
- Chạy `pnpm build:all` (`@opossibim/shared`, `backend`, `frontend`, `admin`): **PASS**.
- Chạy `pnpm typecheck`: **PASS**.
- Chạy `pnpm lint`: **PASS**.

---

## 3. Chi tiết nâng cấp toàn diện UI/UX 8 màn hình & Đa ngôn ngữ VI/EN (`13/12/2026` — Phiên tối)

### 3.1. Cài đặt bộ thư viện UI/UX hiện đại (`frontend/package.json`)
- Đã cài đặt tương thích React 19 + Vite 8:
  - `sonner` — Toast Notification tự đồng bộ Dark/Light Mode (`<Toaster theme={theme} richColors />` gắn ở `App.tsx`).
  - `framer-motion` — Animation mượt cho Filter Bar đa tiêu chí và Slide-over Drawer (spring transition).
  - `@radix-ui/react-dropdown-menu` — Dropdown Menu chuẩn accessible cho nút thao tác `...` và menu góc thẻ phòng.
  - `@formkit/auto-animate` — Hiệu ứng sắp xếp mượt cho lưới thẻ phòng, bảng đơn đăng ký, bảng hóa đơn, bảng bảo trì và danh sách thông báo.
  - Kết hợp sẵn `lucide-react`.

### 3.2. Nâng cấp Design Tokens, Layout & Tắt Vite DevTools
- `frontend/src/styles/tokens.css` & `frontend/src/components/ui/ui.css`:
  - Tinh chỉnh nền Light Mode (`#F8FAFC` / `#FFFFFF`) và Dark Mode (`#0B0F17` / `#141923`), bổ sung bóng đa tầng (`--shadow-xs/sm/md/popover`), bo góc (`--radius-lg: 14px`, `--radius-xl: 18px`), `--focus-ring`, `--transition-smooth`.
  - Chuẩn hóa `.ui-badge` (`width: fit-content; inline-flex; flex-shrink: 0`) chấm dứt lỗi badge bị kéo dãn hết chiều rộng cột bảng.
- `frontend/src/components/layout/TopHeader.tsx`, `Sidebar.tsx`, `AppShell.tsx`, `layout.css`, `Input.tsx`:
  - Nới rộng thanh tìm kiếm (`340px` → mở rộng `380px` khi focus), gắn phím tắt `Ctrl + K` / `Cmd + K` và `Esc` kèm huy hiệu `<kbd>Ctrl K</kbd>`.
  - Active state hiện đại với vạch chỉ báo trái trên `Sidebar` + backdrop mờ cho mobile (`<= 960px`).
- Tắt plugin **Vite DevTools** (`devtools: false`) trong cả `frontend/vite.config.ts` và `admin/vite.config.ts` để loại bỏ popup `VITE DEVTOOLS KIT` khi bấm `Ctrl + K` và nút `⚠️ Non autorisé` ở mép màn hình.

### 3.3. Nâng cấp chi tiết toàn bộ 8/8 màn hình KTX (`frontend/src/features/`)
1. **Tổng quan KTX** (`DashboardView.tsx`, `BarChartCard.tsx`, `DonutChartCard.tsx`, `charts.css`):
   - Đồng bộ tuyệt đối số liệu giường (`occupied + available + maintenance === total`) giữa `StatCard` và `DonutChartCard`.
   - Biểu đồ cột tách 2 chuỗi **Phí phòng** (`roomFee`) và **Điện nước** (`utilityFee`) kèm chú giải và tooltip chi tiết + tổng.
   - Bổ sung nút **Duyệt nhanh** ngay trên danh sách đơn đăng ký nội trú gần đây.
2. **Sinh viên nội trú** (`StudentsView.tsx`):
   - Thanh lọc động đa tiêu chí (*Tòa nhà*, *Tình trạng lưu trú*, *Trạng thái phí*) có huy hiệu đếm lọc & nút Đặt lại.
   - `tabular-nums` cho MSSV/SĐT/mã giường, Status Badge kèm chấm tròn màu (`.status-dot`), nút **Copy nhanh MSSV / SĐT** có Sonner Toast.
   - Radix Dropdown Menu (`...`) đủ 4 thao tác: *Xem chi tiết hồ sơ* (Slide-over Drawer kèm hợp đồng kỳ học & lịch sử hóa đơn), *Chuyển phòng / Đổi giường*, *Ghi nhận thu phí*, *Xác nhận trả phòng* (chặn trả phòng khi còn nợ theo Edge Case #6).
   - Modal `+ Thêm sinh viên nội trú` 2 cột có validate inline + chọn phòng/giường trống; xuất CSV UTF-8 BOM đúng dữ liệu đang lọc.
3. **Phòng & Giường** (`ClassesView.tsx`):
   - Thanh tóm tắt công suất nhanh (`Tổng phòng • giường | Đang ở | Trống | Bảo trì`), lọc kết hợp *Trạng thái + Tòa nhà + Loại phòng*, chuyển đổi **Grid View ↔ List View**.
   - Thẻ phòng có viền nhấn trạng thái, đơn giá/tháng, tag tiện ích (`Tiêu chuẩn`, `Máy lạnh`, `Dịch vụ`), menu quản lý phòng (*Bảo trì / Hoạt động* có chặn phòng đang có người, *Chỉnh sửa thông tin phòng*).
   - Tương tác trực tiếp trên từng ô giường: ô trống (`+`) mở Drawer xếp nhanh (có danh sách sinh viên chờ duyệt); ô đã ở mở Drawer xem chi tiết, tình trạng đóng phí, chuyển sang giường trống khác hoặc trả phòng.
4. **Đăng ký nội trú** (`RegistrationsView.tsx`):
   - Bộ đếm trên từng Tab (`Tất cả`, `Chờ duyệt`, `Đã duyệt`, `Từ chối`), tự đồng bộ giảm badge đỏ trên Sidebar.
   - Tách badge Tòa nhà với loại phòng + chỉ báo trực tiếp tình trạng phòng (*Còn X giường trống* / *Đang bảo trì* / *Hết chỗ*).
   - Modal **Duyệt & Xếp giường ngay**, Modal **Từ chối thông minh** có 3 chip lý do nhanh, Drawer xem chi tiết đơn, và **Toast Hoàn tác (Undo) trong 5 giây**.
5. **Khoản thu & Điện nước** (`TuitionView.tsx`):
   - 3 thẻ KPI Fintech nền trắng sắc nét + viền trái 4px kèm tỷ lệ % thu hồi công nợ.
   - Lọc theo *Kỳ thanh toán*, *Trạng thái công nợ* (`Phòng còn nợ phí`), ô tìm kiếm; bảng có badge chênh lệch `+kWh` / `+m³` và dòng `Còn nợ` màu đỏ.
   - Modal Chi tiết tích hợp bảng kê từng khoản + **mã VietQR động** (`KTX <Mã hóa đơn>` + Copy) + **ghi nhận thanh toán một phần/đủ** (chặn vượt công nợ Edge Case #10) + nút **Gửi nhắc nợ**.
   - Modal `+ Lập hóa đơn mới` chọn nhanh SV/phòng tự điền chỉ số cũ, báo lỗi real-time nếu `số mới < số cũ` (Edge Case #5) và tính tổng tiền real-time.
6. **Sự cố & Bảo trì** (`AttendanceView.tsx`):
   - Tab lọc tiến độ có bộ đếm, badge mức độ ưu tiên (*Khẩn cấp*, *Trung bình*, *Thấp*), Modal **Phân công KTV**, Modal **Nghiệm thu & Hoàn thành** (kèm chi phí thay thế thiết bị), Modal `+ Gửi phiếu báo hỏng` chọn phòng/loại thiết bị/ưu tiên.
7. **Thông báo** (`NoticesView.tsx`):
   - Viền trái 3px nổi bật cho thông báo `Chưa đọc`, lọc theo *Tất cả / Chưa đọc / Khoản thu / Bảo trì / Nội quy KTX*, Modal `+ Đăng thông báo` chọn danh mục & đối tượng nhận (*Tất cả SV / Tòa A / Tòa B*).
8. **Hồ sơ & Cài đặt** (`SettingsView.tsx`):
   - Bố cục 2 cột cân đối trên desktop: Cột trái gồm *Hồ sơ tài khoản KTX* (upload/preview ảnh đại diện, validate SĐT/Email) + *Đổi mật khẩu & Bảo mật* (nút ẩn/hiện mật khẩu); Cột phải gồm *Cấu hình Vận hành & Đơn giá KTX* (đơn giá điện/nước, ngày chốt chỉ số, hạn đóng phí, khung xem trước chu kỳ).

### 3.4. Sửa toàn diện Đa ngôn ngữ VI ↔ EN
- Tạo `frontend/src/i18n/localizeData.ts` ánh xạ toàn bộ nhãn dữ liệu nghiệp vụ & dữ liệu mẫu sang tiếng Anh khi chọn `EN`.
- Rà soát và thay thế toàn bộ chuỗi cứng tiếng Việt trên cả 8 màn hình, đồng bộ đầy đủ key dịch thuật trong `frontend/src/i18n/locales/vi.json` và `en.json`.

---

## 4. Chi tiết các nhiệm vụ đã hoàn thành trong phiên `16/12/2026` (Chốt Giai đoạn 1)

### 4.1. Cập nhật Master Plan 9 tuần từ `opossibim MASTER PLAN.xlsx`
- Đọc toàn bộ file `opossibim MASTER PLAN.xlsx` và cập nhật đồng bộ sang `docs/MASTER_PLAN.md`:
  - Khung thời gian 9 tuần (`09/12/2026 – 09/02/2027`), tổng **294 giờ** (GĐ1: 64h | GĐ2: 166h | GĐ3: 64h).
  - Đối chiếu lại tiến độ thực tế từng đầu mục trong codebase.

### 4.2. Thiết kế thư mục lưu trữ hình ảnh & tích hợp Logo KTX ITC trong suốt
- Tách nền đen, cắt tròn logo **Ban Quản Lý Ký Túc Xá ITC** thành PNG trong suốt (`512×512` cho UI và `128×128` cho favicon) tránh lỗi viền đen 4 góc trên tab trình duyệt:
  - `frontend/src/assets/images/logo-ktx.png` + `frontend/src/assets/index.ts` (registry export `ASSETS`, `BRAND_LOGO`).
  - `frontend/public/logo-ktx.png` & `admin/public/logo-ktx.png` (favicon cho cả `frontend/index.html` và `admin/index.html`, đồng thời xóa thẻ `<title>` thừa ở `frontend/index.html`).
  - Tích hợp logo vào `Sidebar.tsx` và `LoginPage.tsx`.

### 4.3. Hoàn thiện toàn bộ phần còn lại của Giai đoạn 1 (Backend Rooms API + Auth/Router/ProtectedRoute 3 vai trò)
- **Backend API phòng mẫu & kiểm chứng RBAC**:
  - Tạo `backend/src/models/room.model.ts`, `backend/src/services/room.service.ts`, `backend/src/controllers/room.controller.ts`, `backend/src/routes/room.routes.ts` và mount `/api/rooms` trong `backend/src/routes/index.ts`:
    - `GET /api/rooms` (`authenticateJWT`): đọc danh sách tòa, phòng, giường và sinh viên đang ở từ PostgreSQL.
    - `POST /api/rooms` (`authenticateJWT` + `requireRole('ADMIN')`): tạo phòng kèm mảng giường trong transaction, chặn `STUDENT`/`TECHNICIAN` bằng mã `403 Forbidden`.
- **Frontend React Router, Auth & `ProtectedRoute` (`frontend/`)**:
  - Cài đặt `react-router-dom`.
  - Tạo `frontend/src/lib/api.ts` (dùng `createApiClient` từ `@opossibim/shared`, tự gắn `Authorization: Bearer <token>`).
  - Tạo `frontend/src/context/AuthContext.tsx` & `frontend/src/context/authHelpers.ts`: quản lý phiên JWT, xác thực `/api/auth/me` khi reload, hỗ trợ chế độ Demo offline khi chưa bật DB.
  - Tạo `frontend/src/components/auth/ProtectedRoute.tsx`: chặn chưa đăng nhập về `/login`, chặn gõ tay URL ngoài quyền bằng màn hình `403 — Không có quyền truy cập`.
  - Tạo `frontend/src/features/LoginPage.tsx`: màn hình Đăng nhập / Đăng ký Sinh viên có logo KTX ITC, nút điền nhanh 3 tài khoản mẫu (`ADMIN`, `TECHNICIAN`, `STUDENT`), validate và báo lỗi khi sai mật khẩu / mất kết nối server.
  - Tạo `frontend/src/features/StudentPortalView.tsx`: trang **Cổng sinh viên** riêng cho vai trò `STUDENT` (`/student/portal`).
  - Tạo `frontend/src/components/ui/StateViews.tsx`: bộ component trạng thái màn hình dùng chung (`LoadingSkeleton`, `EmptyState`, `ConnectionErrorBanner` có nút **Thử lại**).
  - Cập nhật `frontend/src/App.tsx` & `AppShell.tsx`: nối `BrowserRouter`, phân luồng route & lọc menu Sidebar đúng theo 3 vai trò (`/admin/*`, `/technician/*`, `/student/*`), kích hoạt nút **Đăng xuất**, tự gọi `GET /api/rooms` kèm `ConnectionErrorBanner` khi mất kết nối server.
- **Kiểm chứng toàn monorepo**: `pnpm build:all`, `pnpm typecheck`, `pnpm lint` đều **PASS (0 errors, 0 warnings)**.

---

## 5. Lệnh khởi chạy Database & Dữ liệu mẫu

```powershell
# Bật Docker Desktop trước, sau đó chạy:
docker compose up -d
pnpm --filter backend db:push
pnpm --filter backend db:constraints
pnpm --filter backend db:seed
pnpm dev
```

**Tài khoản mẫu (mật khẩu chung: `Opossibim@123`)**:
- **Ban quản lý (`ADMIN`)**: `admin@ktx.opossibim.edu.vn` → điều hướng `/admin/dashboard`
- **Kỹ thuật viên (`TECHNICIAN`)**: `kythuat@ktx.opossibim.edu.vn` → điều hướng `/technician/maintenance`
- **Sinh viên (`STUDENT`)**: `sv01@ktx.opossibim.edu.vn`, `sv02@ktx.opossibim.edu.vn`, `sv03@ktx.opossibim.edu.vn` → điều hướng `/student/portal`

---

## 6. Việc cần làm tiếp theo (Giai đoạn 2: Tuần 3–7, `23/12/2026 – 26/01/2027`)

1. **Chạy kiểm thử thực tế GĐ1 với PostgreSQL Docker**: chạy `docker compose up -d` → `db:push` → `db:constraints` → `db:seed` → đăng nhập thử cả 3 vai trò trên `http://localhost:5173`.
2. **Xây dựng các API nghiệp vụ Giai đoạn 2 trên `backend/` & nối thay mock data ở `frontend/`**:
   - **Tuần 3**: CRUD Tòa nhà – Phòng – Giường (`/api/buildings`, `/api/rooms`, `/api/beds`).
   - **Tuần 3–4**: Đơn đăng ký nội trú (`/api/registrations` — SV nộp đơn, BQL duyệt/từ chối bắt buộc lý do).
   - **Tuần 5**: Quản lý lưu trú (`/api/stays` — Nhận phòng / Chuyển phòng / Trả phòng có kiểm tra công nợ trong Transaction).
   - **Tuần 5–6**: Hóa đơn phòng + điện nước & ghi nhận thanh toán (`/api/invoices` — chặn chỉ số mới < cũ, đóng một phần/đủ).
   - **Tuần 6**: Phiếu báo hỏng & bảo trì (`/api/maintenance` — phân công KTV, nghiệm thu).
   - **Tuần 6–7**: Thông báo trong ứng dụng (`/api/notifications`) & Dashboard vận hành (`/api/dashboard/summary`).
   - **Tuần 7**: Hoàn thiện đầy đủ **Cổng sinh viên (`STUDENT` Portal)** nối API thật + chạy thử đối chiếu 3 vai trò.
3. **Giai đoạn 3 (Tuần 8–9)**: Kiểm thử End-to-End 10 Edge Cases, kiểm thử phân quyền bảo mật, triển khai bản demo online và hoàn thiện slide/tài liệu bảo vệ đồ án.
