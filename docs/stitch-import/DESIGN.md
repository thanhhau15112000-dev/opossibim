# Opossibim KTX — Design System & Architecture (`DESIGN.md` for Google Stitch)

> **Project**: Hệ thống Quản lý Ký túc xá Opossibim KTX (ITC Dormitory SaaS)
> **Design Target**: Modern SaaS Dashboard (Linear / Stripe / Vercel aesthetic), Desktop-first (`1440×900`) + Responsive Tablet/Mobile, full Light & Dark Mode + VI/EN i18n.
> **Roles (RBAC)**: `ADMIN` (Ban quản lý KTX), `TECHNICIAN` (Nhân viên kỹ thuật), `STUDENT` (Sinh viên nội trú / chờ duyệt).

---

## 1. Visual Identity & Design Tokens (`frontend/src/styles/tokens.css`)

### Color Palette (Light Mode / Dark Mode)
| Token | Light Mode | Dark Mode | Usage |
| :--- | :--- | :--- | :--- |
| `--bg-canvas` | `#F8FAFC` | `#0B0F17` | Main viewport background |
| `--bg-surface` | `#FFFFFF` | `#141923` | Cards, Drawers, Modals, Tables, Sidebar |
| `--color-bg-subtle` | `#F1F5F9` | `#1D2432` | Hover tiles, bed placeholders, secondary chips |
| `--color-bg-unread` | `#F0F7FF` | `rgba(59,130,246,0.10)` | Unread notice highlight |
| `--color-brand-primary` | `#2563EB` | `#3B82F6` | Primary CTAs, active nav, room fee series |
| `--color-chart-secondary` | `#0EA5E9` | `#38BDF8` | Utility fee series (electric/water) |
| `--color-border-default` | `#E2E8F0` | `#263042` | Card hairlines, table dividers |
| `--color-text-primary` | `#0F172A` | `#F8FAFC` | Headings, metrics, primary names |
| `--color-text-secondary` | `#475569` | `#94A3B8` | Supporting labels, table subtext |
| `--color-status-success-*` | `#DCFCE7` / `#15803D` | `#052E16` / `#4ADE80` | `Đang lưu trú`, `Đã đóng đủ`, `Còn trống`, `Hoàn thành` |
| `--color-status-warning-*` | `#FEF3C7` / `#B45309` | `#451A03` / `#FBBF24` | `Chờ duyệt`, `Đóng một phần`, `Bảo trì`, `Đang xử lý` |
| `--color-status-danger-*` | `#FEE2E2` / `#DC2626` | `#450A0A` / `#F87171` | `Từ chối`, `Chưa thanh toán`, `Khẩn cấp`, `Mới tạo` |
| `--color-status-info-*` | `#DBEAFE` / `#1D4ED8` | `#172554` / `#60A5FA` | `Đã đầy`, `Đã phân công` |

### Typography, Radii & Elevation
- **Font Family**: `'Mona Sans', system-ui, -apple-system, 'Segoe UI', sans-serif`
- **Numeric Discipline**: `font-variant-numeric: tabular-nums` on **all** student IDs (`SV-2024001`), room/bed codes (`A-101 • G-01`), invoice IDs (`KTX-202612-001`), meter readings (`120 → 145 kWh`), and VND amounts (`947.500đ`).
- **Radii**: `--radius-sm: 8px`, `--radius-md: 12px`, `--radius-lg: 14px`, `--radius-xl: 18px`, pill `9999px`.
- **Motion**: `all 0.2s cubic-bezier(0.16, 1, 0.3, 1)` + `@formkit/auto-animate` on filtered grids/tables.

---

## 2. Layout Shell & Core Components
- **AppShell**: Persistent left `Sidebar` (`248px` desktop, circular KTX ITC brand logo + role-filtered nav items + unread/pending red pill badges + user card + `Đăng xuất`) + sticky `TopHeader` (`64px` height, page title, wide global search `Tìm kiếm sinh viên, phòng, hóa đơn...`, `VI | EN` language switcher, Dark/Light theme toggle).
- **Status Badges**: Always `display: inline-flex; width: fit-content;` with a `6px` semantic dot indicator (never stretched full table column width).
- **KPI StatCards**: Clean white surface (`--bg-surface`), `4px` semantic accent or icon pill (`blue`, `indigo`, `green`, `amber`), big tabular metric + trend pill.
- **Interactive Drawers & Modals**: Right slide-over drawers (`440px–480px`) for Resident 360 profile & Bed assignment/transfer; centered modal (`520px–600px`) for VietQR payment, Invoice creation, Ticket assignment/acceptance, Rejection with mandatory reason.

---

## 3. Complete Screen Inventory (20 Screens & Key States)

| ID | Screen Name | Route | Role | Key Filled Data Containers |
| :-: | :--- | :--- | :--- | :--- |
| `S01` | Đăng nhập Google | `/login` | Public | Logo KTX ITC, Google Sign-In button, role-based auto-redirect hint |
| `S02` | Chặn vượt quyền 403 | `/admin/*` as Student | Auth Guard | `ShieldAlert` icon, error title `Không có quyền truy cập`, role badge `STUDENT`, CTA `Về trang chính` |
| `S03` | Tổng quan KTX | `/admin/dashboard` | ADMIN | 4 KPIs (`4/14` beds, `3/4` active rooms, `2.71M` revenue, `4` pending items), 2-series BarChart, Bed DonutChart, Recent Registrations + Quick Approve, Open Tickets |
| `S04` | Sinh viên nội trú | `/admin/residents` | ADMIN | Toolbar (Search, Filter toggle + active filter bar, Export CSV, `+ Thêm sinh viên`), 6-column table with 6 filled residents, copy MSSV/SĐT, row menu `...` |
| `S05` | Drawer Hồ sơ SV | `/admin/residents` (Drawer) | ADMIN | Student profile header, Room/Bed card (`A-101 • G-01`), contract term (`HK1 2026-2027`), check-in date, payment history list, quick Transfer/Checkout |
| `S06` | Phòng & Giường | `/admin/rooms` | ADMIN | Summary bar (`4 phòng • 14 giường | Đang ở: 8 | Trống: 4 | Bảo trì: 2`), Building/Type/Status filters, Grid/List toggle, Room Cards (`A-101` ĐẦY, `A-102` CÒN TRỐNG, `B-201` CÒN TRỐNG, `B-202` BẢO TRÌ) with interactive bed slots |
| `S07` | Drawer Xếp giường / Chi tiết giường | `/admin/rooms` (Drawer) | ADMIN | Bed slot `A-102 • G-03`, pending approved students selector or current occupant card + Transfer/Checkout buttons |
| `S08` | Đăng ký nội trú | `/admin/registrations` | ADMIN | Segmented tabs with counts (`Tất cả (4)`, `Chờ duyệt (2)`, `Đã duyệt (1)`, `Từ chối (1)`), building preference + availability indicator (`Còn 2 giường trống` / `Đang bảo trì`), Duyệt & Từ chối CTAs, reject reason box |
| `S09` | Modal Duyệt & Xếp giường / Từ chối | `/admin/registrations` (Modal) | ADMIN | Matching room/bed dropdown (`B-201 • G-03`), or smart Reject modal with 3 quick chips + required textarea |
| `S10` | Khoản thu & Điện nước | `/admin/billing` | ADMIN | 3 Financial KPI cards (`Đã thu 2.712.500đ • 59.1%`, `Đóng 1 phần 447.500đ`, `Tổng công nợ 1.427.500đ`), Period & Debt filters, Table showing old→new meters + delta badges (`+25 kWh`, `+4 m³`) + remaining deficit |
| `S11` | Modal Chi tiết Hóa đơn & VietQR | `/admin/billing` (Modal) | ADMIN / STUDENT | Breakdown table (Phòng + Điện + Nước), dynamic VietQR QR code (`KTX KTX-202612-002`), payment input + `Đã thu đủ` & `Gửi nhắc nợ` |
| `S12` | Sự cố & Bảo trì (BQL) | `/admin/maintenance` | ADMIN | Status tabs (`Tất cả (3)`, `Mới tạo (1)`, `Đang xử lý (1)`, `Hoàn thành (1)`), Priority badges (`Khẩn cấp`, `Trung bình`, `Thấp`), `Phân công KTV` & `Hoàn thành` modals |
| `S13` | Thông báo KTX | `/admin/notices` | ADMIN | Filter tabs (`Tất cả`, `Chưa đọc (2)`, `Khoản thu`, `Bảo trì`, `Nội quy KTX`), `Đánh dấu tất cả đã đọc`, `+ Đăng thông báo`, unread left-border highlight cards |
| `S14` | Hồ sơ & Cài đặt | `/admin/settings` | ALL (2-col Admin) | Left: Profile form (`Nguyễn Minh Quân`, avatar upload, phone/email validation); Right (Admin): Operational utility pricing (`3.500đ/kWh`, `15.000đ/m³`, meter day `25`, due day `20`) |
| `S15` | Bảo trì (Kỹ thuật viên) | `/technician/maintenance` | TECHNICIAN | Role-scoped sidebar (`Sự cố & Bảo trì`, `Thông báo`, `Cài đặt`), assigned tickets (`BT-2026-002` Máy lạnh rò rỉ nước), `Hoàn thành` acceptance modal with resolution note & cost |
| `S16` | Thông báo (Kỹ thuật viên) | `/technician/notices` | TECHNICIAN | Assignment notices and completion alerts without admin publish button |
| `S17` | Cổng Sinh viên (Đang lưu trú) | `/student/portal` | STUDENT | Greeting (`Xin chào, Trần Quốc Huy`), badge `Đang lưu trú`, 4 KPIs (`A-101 • G-02`, `Đã duyệt`, `1.427.500đ`, `1`), Unpaid Invoices card, Recent Maintenance Tickets card |
| `S18` | Cổng Sinh viên (Chưa có phòng) | `/student/portal` | STUDENT | Greeting (`Xin chào, Đỗ Gia Hân`), badge `Chờ duyệt`, 4 KPIs (`Chưa xếp phòng`, `Chờ duyệt`, `0đ`, `0`), Application Status card or `Đăng ký nội trú ngay` CTA + Apply Modal |
| `S19` | Báo hỏng thiết bị (Sinh viên) | `/student/maintenance` | STUDENT | Only tickets for student's current room (`BT-2026-001`, `BT-2026-003`), status timeline, `+ Gửi phiếu báo hỏng` CTA (no technician assignment buttons) |
| `S20` | Thông báo (Sinh viên) | `/student/notices` | STUDENT | Personal & dorm-wide notifications (`Phát hành hóa đơn 12/2026`, `Hoàn tất sửa chữa đèn LED`) with read/unread toggle |

---

## 4. End-to-End Business Flows (7 Core Flows)
1. **Flow 1 — Auth & RBAC**: `S01 Login` → Google OAuth JWT Verify + D1 Session (`__Host-ktx`) → Auto route (`/admin/dashboard` | `/technician/maintenance` | `/student/portal`) | Unauthorized role → `S02 403 Forbidden`.
2. **Flow 2 — Registration & Approval**: `S18 Student Portal` (submit building + room type) → `S08 Admin Registrations` (`pending`) → Approve (`S09` assign room/bed) OR Reject (required reason) → Auto notice in `S13`/`S20`.
3. **Flow 3 — Rooms & Visual Bed Map**: `S06 Rooms` (Building A/B, Grid/List, Status filter) → Click empty bed (`G-03`) → `S07 Assign Drawer` → Bed turns Occupied + room capacity synced with `S03` KPI & Donut.
4. **Flow 4 — Resident Lifecycle (Check-in / Transfer / Check-out)**: `S04 Residents` → `S05 Drawer` → Check-in / Transfer (gender zone & capacity validated) / Check-out (**blocked if debt > 0**).
5. **Flow 5 — Metering, Billing & SePay/VietQR**: `S10 Billing` → Create Invoice (`new >= old` meter enforced) → Auto-calc `(ΔkWh×3.500 + Δm³×15.000 + roomFee)` → `S11 VietQR Modal` → Record payment / SePay webhook → Status `PAID`.
6. **Flow 6 — Maintenance 3-Role Workflow**: `S19 Student Maintenance` (Create `new`) → `S12 Admin Maintenance` (Assign technician → `in_progress`) → `S15 Technician Maintenance` (Complete + resolution note + cost → `completed`) → Auto notice in `S20`.
7. **Flow 7 — In-App Notifications & Operational Config**: System events auto-generate unread notices (`S13`/`S16`/`S20`) + Sidebar red counter + `S14` operational unit rates (`3.500đ/kWh`, `15.000đ/m³`).
