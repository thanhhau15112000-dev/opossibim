# Google Stitch Import Guide & Prompt Pack (`STITCH_PROMPTS.md`)

> Bộ hướng dẫn kéo-thả **Wireframes + Cap màn hình + Flows** vào **Google Stitch** (`https://stitch.withgoogle.com`) để AI hiểu đúng toàn bộ kiến trúc màn hình, luồng nghiệp vụ và dữ liệu thật của **Opossibim KTX**.

---

## Cách import nhanh nhất lên Google Stitch

1. Mở [stitch.withgoogle.com](https://stitch.withgoogle.com) → tạo Project mới tên **`Opossibim KTX`**.
2. Chọn chế độ **Experimental / Pro Mode** (hỗ trợ đọc ảnh tham chiếu độ phân giải cao).
3. Trong lần tạo đầu tiên, **kéo thả `DESIGN.md` (hoặc copy mục 1–2) + ảnh tổng thể `flows/flow-00-system-overview.png` + `wireframes/wf-00-stitch-master-board.png`** vào khung prompt, dán **Prompt 0 (Master System & Flow)**.
4. Sau đó, để tinh chỉnh hoặc dựng từng flow chi tiết trên canvas vô hạn của Stitch, đính kèm **cặp ảnh Wireframe (`wireframes/wf-XX-*.png`) + Cap màn hình thực tế (`screenshots/cap-XX-*.png`) + Flow (`flows/flow-XX-*.png`)** tương ứng và dán prompt bên dưới.

---

## Prompt 0 — Master Board & Design System (Upload `wf-00-stitch-master-board.png` + `flow-00-system-overview.png`)

```text
Design a Modern SaaS Web Application for "Opossibim KTX" (University Dormitory Management System — ITC) matching the attached wireframe master board and flow diagram.

Design System:
- Aesthetic: Clean Linear/Stripe SaaS dashboard, 1440×900 desktop viewport, full Light Mode (#F8FAFC canvas, #FFFFFF cards, #E2E8F0 hairlines) and Dark Mode (#0B0F17 canvas, #141923 cards).
- Primary accent: #2563EB (room fee / primary actions), Secondary: #0EA5E9 (utilities), Semantic: Green #15803D, Amber #B45309, Red #DC2626, Indigo #4F46E5.
- Font: Mona Sans / Inter with strict `tabular-nums` for student IDs (SV-2024001), room/bed codes (A-101 • G-01), invoice codes (KTX-202612-001), meter readings, and VND amounts.
- Persistent Shell: 248px left sidebar with circular KTX ITC logo, role-based menu items with red unread badges, user footer card; 64px top bar with page title, search bar (Ctrl+K), VI/EN switcher, Light/Dark toggle.
- Never leave containers empty: every KPI card, chart, table, bed grid, drawer, and modal must display realistic Vietnamese dormitory data.
```

---

## Prompt 1 — Flow 1: Auth, Google Sign-In & 403 Guard
**Đính kèm ảnh**: `flows/flow-01-auth-onboarding.png`, `wireframes/wf-01-login-google.png`, `screenshots/cap-01-login-google.png`, `wireframes/wf-02-forbidden-403.png`, `screenshots/cap-02-forbidden-403.png`

```text
Create two focused auth & access-control screens for Opossibim KTX following the attached wireframes and screenshots:
1. S01 Google Login (/login): Centered 420px elevated white card on #F8FAFC canvas, circular KTX ITC emblem (80×80), "Opossibim · Staging" pill, heading "Đăng nhập ký túc xá", subtitle explaining automatic role routing, official Google Sign-In button, subtle error alert slot.
2. S02 Forbidden 403 Page: Centered card inside AppShell when STUDENT visits /admin/dashboard, ShieldAlert amber/red icon badge, title "Không có quyền truy cập (403)", description showing current role "STUDENT", primary button "Về trang chính".
```

---

## Prompt 2 — Flow 2 & 3: Admin Dashboard, Residents & Visual Room/Bed Map
**Đính kèm ảnh**: `flows/flow-02-registration-checkin.png`, `wireframes/wf-03-admin-dashboard.png`, `screenshots/cap-03-admin-dashboard.png`, `wireframes/wf-04-admin-residents.png`, `screenshots/cap-04-admin-residents.png`, `wireframes/wf-06-admin-rooms.png`, `screenshots/cap-06-admin-rooms.png`

```text
Generate the core ADMIN operational screens matching the attached wireframes and live screenshots, keeping every container populated:
1. S03 Dashboard (/admin/dashboard): 4 KPI cards ("Giường trống / Tổng: 4 / 14", "Phòng đang vận hành: 3 / 4", "Phí nội trú tháng 12: 2.71M", "Đơn & Sự cố chờ xử lý: 4"), 2-series stacked/grouped BarChart ("Phí phòng" #2563EB + "Điện nước" #0EA5E9 from T1-T6), Bed Occupancy DonutChart (8/14 giường), Recent Registrations list with inline "Duyệt nhanh" button, Open Maintenance Tickets list.
2. S04 Residents (/admin/residents): Search & collapsible multi-filter bar (Building, Stay Status, Fee Status), Export CSV, "+ Thêm sinh viên nội trú" CTA, 6-column table with avatar initials, tabular MSSV/Phone, status dot badges ("Đang lưu trú", "Đã đóng đủ", "Đóng một phần", "Chưa thanh toán"), plus Slide-over Profile Drawer (S05).
3. S06 Rooms & Beds (/admin/rooms): Capacity summary bar ("4 phòng • 14 giường | Đang ở: 8 | Trống: 4 | Bảo trì: 2"), Building/Type/Status filters, Grid/List toggle, 2-column Room Cards (A-101 ĐẦY 4/4, A-102 CÒN TRỐNG 2/4, B-201 CÒN TRỐNG 2/4, B-202 BẢO TRÌ 0/2) with interactive 4-bed grid (filled blue slots vs dashed emerald "+ Xếp" slots vs wrench maintenance state) + Slide-over Assign/Bed Detail Drawer (S07).
```

---

## Prompt 3 — Flow 2 & 5: Registrations & Billing / VietQR SePay
**Đính kèm ảnh**: `flows/flow-04-billing-sepay.png`, `wireframes/wf-08-admin-registrations.png`, `screenshots/cap-08-admin-registrations.png`, `wireframes/wf-10-admin-billing.png`, `screenshots/cap-10-admin-billing.png`, `wireframes/wf-11-admin-billing-vietqr.png`, `screenshots/cap-11-admin-billing-vietqr.png`

```text
Generate the Registrations and Billing/VietQR screens matching the attached references:
1. S08 Registrations (/admin/registrations): Segmented tabs with counts ("Tất cả (4)", "Chờ duyệt (2)", "Đã duyệt (1)", "Từ chối (1)"), table showing student, preferred building + room type with live availability pill ("Còn 2 giường trống" / "Đang bảo trì"), submitted date, fit-content status badge + rejection note, and quick Approve/Reject modal triggers (S09: Approve assigns room+bed; Reject requires reason with quick chips).
2. S10 Billing & Utilities (/admin/billing): 3 left-bordered KPI cards (4px semantic left border: Emerald "Đã thu 2.712.500đ • 59.1%", Amber "Đóng một phần 447.500đ", Rose "Tổng công nợ 1.427.500đ"), Period & Debt filters, Table with tabular meter deltas (`120 → 145 kWh` `+25 kWh`, `30 → 34 m³` `+4 m³`), remaining deficit in rose text, and S11 VietQR Invoice Modal showing itemized fees + dynamic VietQR box (`KTX KTX-202612-002 • 447.500đ`).
```

---

## Prompt 4 — Flow 6 & 7: Maintenance (Admin/Tech/Student), Student Portal, Notices & Settings
**Đính kèm ảnh**: `flows/flow-05-maintenance-3roles.png`, `wireframes/wf-15-tech-maintenance.png`, `screenshots/cap-15-tech-maintenance.png`, `wireframes/wf-17-student-portal-resident.png`, `screenshots/cap-17-student-portal-resident.png`, `wireframes/wf-18-student-portal-new.png`, `screenshots/cap-18-student-portal-new.png`, `wireframes/wf-14-admin-settings.png`, `screenshots/cap-14-admin-settings.png`

```text
Generate the Technician, Student Portal, Notices, and 2-Column Settings screens matching the attached wireframes and screenshots:
1. S15 Technician Maintenance (/technician/maintenance): Role-scoped 3-item sidebar, ticket table showing priority badges ("Khẩn cấp", "Trung bình", "Thấp"), technician assignment notes, and "Hoàn thành" acceptance modal (resolution note + repair cost).
2. S17 Student Portal — Active Resident (/student/portal): Greeting banner ("Xin chào, Trần Quốc Huy • SV-2024002") + "Đang lưu trú" badge, 4 KPIs ("A-101 • G-02", "Đã duyệt", "1.427.500đ", "1"), side-by-side "Hóa đơn cần thanh toán" & "Phiếu báo hỏng gần đây" cards.
3. S18 Student Portal — New/Pending Student: Greeting ("Xin chào, Đỗ Gia Hân • SV-2025011"), KPIs showing "Chưa xếp phòng", "Trạng thái đơn đăng ký: Chờ duyệt" card with preferred building/room type and "Đăng ký nội trú" modal CTA.
4. S14 Settings (/admin/settings): Balanced 2-column desktop layout — Left column: Profile & Avatar upload card; Right column: Operational & Utility Rates card (Electricity 3.500đ/kWh, Water 15.000đ/m³, cutoff day 25, due day 20).
```
