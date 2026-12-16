# MASTER PLAN DỰ ÁN OPOSSIBIM - HỆ THỐNG QUẢN LÝ KÝ TÚC XÁ (9 TUẦN)

Kế hoạch hiện hành gồm [9 tuần từ 09/12/2026 đến 09/02/2027](https://docs.google.com/spreadsheets/d/1gz1_GZPAYXdtKZhBaYtgndHM308AMY7CVabESExT9QI/edit?gid=1365176328#gid=1365176328). Hai tuần đầu dành cho thiết kế và môi trường. Tuần 3–7 triển khai phân khu, sơ đồ phòng, tra cứu, lưu trú, thu phí, bảo trì và báo cáo. Tuần 8–9 kiểm thử và bàn giao.

Thiết kế hiện hành dùng [15 bảng](ERD.md), [một khoản thu cho mỗi hóa đơn](SEPAY.md) và [Workers cùng D1](DEPLOYMENT.md).

## Bản lưu kế hoạch trước khi chuyển sang Cloudflare

> Tài liệu này được cập nhật đồng bộ 100% từ file `opossibim MASTER PLAN.xlsx` (sheet chính **`TỔNG THỂ DỰ ÁN`**, cập nhật ngày `16/12/2026`), kèm đối chiếu **Tiến độ thực tế trong codebase** hiện tại (nhánh `dev`).
>
> *Lưu ý về 6 sheet phụ trong file Excel* (`TKDA-NL`, `BACKEND`, `FONTEND`, `APP`, `MEDIA`, `Khách hàng`): đây là các sheet mẫu gốc từ template chung, không phải kế hoạch riêng của dự án KTX Opossibim.

## 1. Thông tin tổng quan

- **Tên dự án**: Opossibim — Hệ thống Quản lý Ký túc xá (KTX)
- **Kế hoạch triển khai**: **9 tuần** (`09/12/2026 – 09/02/2027`)
- **Công nghệ triển khai thực tế trong Repo**:
  - **Monorepo**: `pnpm` Workspaces (`frontend/`, `admin/`, `backend/`, `packages/shared/`)
  - **Frontend**: React 19 + TypeScript + Vite 8 + Design Tokens CSS (Dark/Light Mode) + `i18n` (VI/EN) + `lucide-react` + `framer-motion` + `@formkit/auto-animate` + `@radix-ui/react-dropdown-menu` + `sonner`
  - **Backend**: Node.js + Express 5 + TypeScript phân lớp (`config`, `routes`, `controllers`, `services`, `models`, `middlewares`, `utils`) + JWT + RBAC + Zod
  - **Database**: PostgreSQL 16 (Docker) + Prisma ORM (10 bảng lõi + `constraints.sql` + `seed.ts`)
- **Ngày bắt đầu kế hoạch**: `09/12/2026`
- **Tổng giờ dự kiến của nhóm**: **294 giờ** (**GĐ1**: 64 giờ | **GĐ2**: 166 giờ | **GĐ3**: 64 giờ)

---

## 2. Giai đoạn 1: Phân tích, Thiết kế và Dựng Ứng dụng (Tuần 1–2 | 64 giờ)

**Hạng mục lớn**: `1. Khảo sát, thiết kế và xây dựng bản chạy thử`

| Nhóm chức năng | Chi tiết | Mô tả công việc | Giờ | Timeline | Trạng thái trên Plan | Tiến độ thực tế trong Repo |
| :--- | :--- | :--- | :---: | :--- | :--- | :--- |
| **Khảo sát nhu cầu** | Tìm hiểu khó khăn của người dùng | Tra cứu hướng dẫn của các KTX. Hỏi sinh viên, ban quản lý và nhân viên kỹ thuật đang làm gì, vướng ở đâu và mất thời gian ở bước nào. Ghi riêng thông tin đã xác minh và giả định cần kiểm tra. | 1 | 09/12/2026 – 15/12/2026 | Đang xử lý | 🟡 Đang tổng hợp tài liệu khảo sát thực tế |
| **Phân tích và thiết kế** | Mô tả quy trình và chốt phạm vi | Theo một sinh viên từ lúc tìm chỗ đến khi trả phòng. Ghi ai tiếp nhận, thông tin cần có, nơi lưu hồ sơ và khó khăn ở từng bước. Chốt phạm vi 9 tuần. | 8 | 09/12/2026 – 15/12/2026 | Chờ Xác nhận | ✅ Đã đặc tả vòng đời End-to-End tại `docs/LUONG_NGHIEP_VU.md` |
| **Phân tích và thiết kế** | Lập bảng quyền và quy tắc | Ghi ai duyệt đơn, xếp chỗ, thu phí và đóng phiếu. Tách các câu hỏi cần xác nhận về giữ chỗ, chuyển phòng giữa tháng và trả phòng còn nợ. | 6 | 09/12/2026 – 15/12/2026 | Đang xử lý | ✅ Đã chốt ma trận RBAC 3 vai trò & 10 Edge Cases tại `docs/LUONG_NGHIEP_VU.md` |
| **Phân tích và thiết kế** | Vẽ sơ đồ dữ liệu | Liên kết sinh viên với đơn, từng lần ở và giường. Xác định cách tra lại hóa đơn, phiếu sửa chữa và thông báo sau khi chuyển phòng. | 5 | 09/12/2026 – 22/12/2026 | Đang xử lý | ✅ Đã hoàn thành ERD 10 bảng lõi tại `docs/ERD.md` |
| **Phân tích và thiết kế** | Phác thảo hành trình sử dụng | Vẽ màn hình nộp đơn, duyệt, nhận phòng và tra phí. Mô tả cách sinh viên báo hỏng, quản lý giao việc và kỹ thuật trả kết quả. | 5 | 09/12/2026 – 22/12/2026 | Chờ Xác nhận | ✅ Đã dựng trọn bộ 8 màn hình UI KTX hoàn chỉnh ở `frontend/` |
| **Hệ thống** | Chuẩn bị môi trường thử | Hướng dẫn cấu hình kết nối giao diện, máy chủ và cơ sở dữ liệu thử. Kiểm tra thành viên khác có thể chạy ứng dụng bằng dữ liệu giả. | 2 | 09/12/2026 – 22/12/2026 | Đang xử lý | ✅ Đã có `docker-compose.yml`, `backend/.env.example`, `pnpm dev` |
| **Hệ thống** | Thống nhất quy trình Git | Tạo kho mã chung, quy định cách chia nhánh, gửi thay đổi và kiểm tra trước khi gộp. Thử một lượt làm việc nhóm. | 2 | 09/12/2026 – 15/12/2026 | Đang xử lý | ✅ Đã có repo chung, nhánh `main` và nhánh `dev` hoạt động |
| **Hệ thống** | Dựng máy chủ Express | Kết nối cơ sở dữ liệu và viết API đọc danh sách phòng mẫu. Kiểm tra phản hồi khi kết nối bị gián đoạn. | 3 | 09/12/2026 – 22/12/2026 | Đang xử lý | ✅ Đã dựng Express 5 phân lớp + Prisma + `GET /api/health` (check DB) + `GET /api/rooms` & `POST /api/rooms` |
| **Hệ thống** | Dựng giao diện React | Tạo khung trang và điều hướng. Gọi API danh sách phòng và đối chiếu tên phòng, số giường với dữ liệu mẫu. | 3 | 09/12/2026 – 22/12/2026 | Đang xử lý | ✅ Đã dựng khung React 19 + 8 màn hình KTX + gọi `GET /api/rooms` kèm `ConnectionErrorBanner` khi mất kết nối |
| **Hệ thống** | Tạo bảng và dữ liệu mẫu | Tạo tài khoản cho ba vai trò, thêm tòa và phòng có giường trống, đang ở và bảo trì. Kiểm tra có thể tạo lại cùng bộ dữ liệu. | 3 | 16/12/2026 – 22/12/2026 | Đang xử lý | ✅ Đã tạo `schema.prisma` (10 bảng) + `seed.ts` idempotent đủ 3 vai trò & 3 trạng thái giường |
| **Cơ sở dữ liệu và API** | Thống nhất dữ liệu trao đổi | Với mỗi thao tác, ghi dữ liệu gửi đi, kết quả và lỗi cần hiển thị. Dùng đơn đăng ký để thử cả khi được duyệt và bị từ chối. | 2 | 09/12/2026 – 22/12/2026 | Đang xử lý | ✅ Đã chuẩn hóa tại `docs/API_CONTRACT.md` & `@opossibim/shared` |
| **Cơ sở dữ liệu và API** | Xác định ràng buộc | Không để hai người cùng ở một giường tại cùng thời điểm. Chặn xếp giường bảo trì và kiểm tra mã sinh viên trùng. | 2 | 16/12/2026 – 22/12/2026 | Đang xử lý | ✅ Đã cài `UNIQUE` + Partial Unique Index & `CHECK` trong `schema.prisma` và `constraints.sql` |
| **Cơ sở dữ liệu và API** | Đăng nhập bằng tài khoản mẫu | Kết nối biểu mẫu đăng nhập với máy chủ. Kiểm tra tài khoản hợp lệ, sai mật khẩu và đăng xuất. Dùng ba tài khoản mẫu để thử từng vai trò. | 8 | 16/12/2026 – 22/12/2026 | Đang xử lý | ✅ Đã xong API Auth + `LoginPage.tsx` (Đăng nhập/Đăng ký + điền nhanh 3 tài khoản mẫu + Đăng xuất) |
| **Phân quyền và giao diện** | Kiểm tra quyền trên máy chủ | Kiểm tra tài khoản và vai trò trước khi xử lý. Thử cho sinh viên duyệt đơn và xác nhận máy chủ từ chối. | 4 | 16/12/2026 – 22/12/2026 | Đang xử lý | ✅ Đã có `authenticateJWT` (`401`), `requireRole` (`403` trên `POST /api/rooms`) và `assertOwnership` (`403`) |
| **Phân quyền và giao diện** | Điều hướng sau đăng nhập | Cuối tuần 2, đăng nhập với ba vai trò. Đối chiếu menu và trang đầu tiên với bảng quyền. Thử mở trực tiếp trang ngoài quyền. | 4 | 16/12/2026 – 22/12/2026 | Đang xử lý | ✅ Đã có `BrowserRouter`, `ProtectedRoute` (trang `403`), lọc Sidebar theo 3 vai trò (`ADMIN`, `TECHNICIAN`, `STUDENT`) |
| **Phân quyền và giao diện** | Thiết kế biểu mẫu | Quy định trường bắt buộc và cách báo lỗi ngay tại ô nhập. Thử gửi đơn thiếu thông tin và kiểm tra dữ liệu đã điền còn nguyên. | 1 | 16/12/2026 – 22/12/2026 | Chờ Xác nhận | ✅ Đã có validate inline (`.field-error`) ở `StudentsView`, `TuitionView`, `SettingsView`, `LoginPage` & Zod ở Backend |
| **Phân quyền và giao diện** | Thiết kế trạng thái màn hình | Minh họa trường hợp đang tải, chưa có đơn và mất kết nối. Cho người dùng biết khi nào cần thử lại. | 1 | 16/12/2026 – 22/12/2026 | Chờ Xác nhận | ✅ Đã có bộ `StateViews.tsx` (`LoadingSkeleton`, `EmptyState`, `ConnectionErrorBanner` + nút Thử lại) & Sonner Toast |
| **Hồ sơ và tiện ích** | Xác định thông tin hồ sơ | Phân biệt thông tin sinh viên được sửa và dữ liệu do quản lý xác nhận. Phác thảo hồ sơ trước và sau khi có phòng. | 1 | 16/12/2026 – 22/12/2026 | Chờ Xác nhận | ✅ Đã có UI `SettingsView` 2 cột + API `PATCH /api/auth/profile` & `/change-password` |
| **Hồ sơ và tiện ích** | Thiết kế thông báo | Liệt kê ai nhận thông báo khi đơn đổi trạng thái, phát hành hóa đơn hoặc sửa xong thiết bị. Chỉ rõ nơi mở chi tiết. | 1 | 16/12/2026 – 22/12/2026 | Chờ Xác nhận | ✅ Đã đặc tả ở Luồng 7 (`docs/LUONG_NGHIEP_VU.md`) & hoàn thiện UI `NoticesView` |
| **Hồ sơ và tiện ích** | Ghi nhận lỗi khi chạy thử | Thử ngắt kết nối máy chủ. Kiểm tra thông báo trên giao diện và thông tin giúp nhóm xác định thao tác bị lỗi. | 2 | 16/12/2026 – 22/12/2026 | Đang xử lý | ✅ Đã có `errorHandler.ts` & `requestLogger.ts` tập trung ở Backend |

---

## 3. Giai đoạn 2: Phát triển và Tích hợp Nghiệp vụ Ký túc xá (Tuần 3–7 | 166 giờ)

| STT | Checklist (Công việc) | Chức năng | Chi tiết | Mô tả công việc | Giờ | Timeline | Trạng thái trên Plan | Tiến độ thực tế trong Repo |
| :-: | :--- | :--- | :--- | :--- | :---: | :--- | :--- | :--- |
| 1 | **Lập sơ đồ chỗ ở** | Tòa, phòng và giường | Quản lý sức chứa từng phòng | Ban quản lý tạo tòa, phòng và danh sách giường. Tô rõ giường trống, đang có người ở và đang bảo trì. Đối chiếu số chỗ có thể xếp với danh sách giường của từng phòng. | 18 | 23/12/2026 – 29/12/2026 | Chờ Xác nhận | 🟡 UI hoàn chỉnh (`ClassesView`: Summary Bar, Grid/List, lọc tòa/loại, Drawer xếp/chuyển giường); cần viết API `/buildings`, `/rooms`, `/beds` |
| 2 | **Tiếp nhận sinh viên** | Đăng ký nội trú | Từ nộp đơn đến nhận giường | Sinh viên nộp đơn và theo dõi kết quả. Quản lý duyệt hoặc ghi lý do từ chối. Cuối tuần 4, thử xếp giường trống cho đơn đã duyệt, xác nhận nhận phòng và kiểm tra số chỗ trống giảm một. | 28 | 23/12/2026 – 05/01/2027 | Chờ Xác nhận | 🟡 UI hoàn chỉnh (`RegistrationsView`: chỉ báo giường trống, Modal duyệt kèm xếp giường, từ chối nhanh, hoàn tác 5s); cần viết API `/registrations` |
| 3 | **Quản lý quá trình ở** | Hồ sơ lưu trú | Chuyển phòng và trả phòng | Khi chuyển phòng, kiểm tra giường mới trước khi trả giường cũ. Khi trả phòng, kiểm tra công nợ và xác nhận bàn giao. Lưu ngày vào, ngày ra và lịch sử từng chỗ ở để tra cứu. | 24 | 06/01/2027 – 12/01/2027 | Chờ Xác nhận | 🟡 UI hỗ trợ chuyển phòng & chặn trả phòng còn nợ (`StudentsView` & `ClassesView`); cần viết API `/stays` (transaction check-in/transfer/check-out) |
| 4 | **Lập và thu phí nội trú** | Hóa đơn và công nợ | Tính phí tháng trước và đối chiếu số dư | Đầu tháng, lập hóa đơn tháng trước theo thời gian ở và chỉ số điện nước. Chặn chỉ số mới thấp hơn kỳ trước. Cuối tuần 6, thử thu một phần rồi thu đủ, đối chiếu số còn nợ ở cả hai màn hình. | 26 | 06/01/2027 – 19/01/2027 | Chờ Xác nhận | 🟡 UI hoàn chỉnh (`TuitionView`: 3 thẻ Fintech KPI, badge `+kWh`/`+m³`, VietQR, thu một phần/đủ, tự tính real-time); cần viết API `/invoices` |
| 5 | **Xử lý báo hỏng** | Bảo trì phòng ở | Theo dõi từ lúc báo đến khi sửa xong | Sinh viên báo thiết bị hỏng tại phòng đang ở. Quản lý tiếp nhận và giao việc. Nhân viên kỹ thuật cập nhật tiến độ, ghi kết quả sửa chữa. Kiểm tra sinh viên thấy đúng tình trạng phiếu. | 22 | 13/01/2027 – 19/01/2027 | Chờ Xác nhận | 🟡 UI hoàn chỉnh (`AttendanceView`: ưu tiên, Modal phân công KTV, nghiệm thu + chi phí); cần viết API `/maintenance` |
| 6 | **Gửi thông báo** | Thông tin cá nhân | Báo kết quả đơn, phí và tiến độ sửa chữa | Khi có kết quả duyệt, hóa đơn mới hoặc phiếu sửa chữa đổi trạng thái, gửi thông báo đến đúng tài khoản. Mở thông báo để xem chi tiết và kiểm tra trạng thái đã đọc sau khi tải lại. | 14 | 13/01/2027 – 26/01/2027 | Chờ Xác nhận | 🟡 UI hoàn chỉnh (`NoticesView`: lọc danh mục/chưa đọc, viền trái chưa đọc, đồng bộ badge Sidebar); cần viết API `/notifications` |
| 7 | **Tổng hợp tình hình KTX** | Bảng quản lý | Theo dõi chỗ ở, đơn, nợ và sự cố | Hiển thị số giường trống, tỷ lệ lấp đầy, đơn chờ duyệt, tiền còn nợ và phiếu chưa xử lý. Lọc theo tòa hoặc kỳ phù hợp. Đối chiếu từng con số với danh sách gốc sau khi cập nhật dữ liệu. | 16 | 20/01/2027 – 26/01/2027 | Chờ Xác nhận | 🟡 UI hoàn chỉnh (`DashboardView`: biểu đồ 2 chuỗi Phí phòng/Điện nước, Donut đồng bộ giường, duyệt nhanh); cần viết API `/dashboard/summary` |
| 8 | **Xây dựng cổng sinh viên** | Trang cá nhân | Xem hồ sơ và tình hình nội trú | Hiển thị kết quả đơn, giường đang ở, khoản còn thiếu và phiếu báo hỏng. Khi chưa nhận phòng, hiển thị trạng thái đơn thay cho thông tin giường. | 10 | 20/01/2027 – 26/01/2027 | Chờ Xác nhận | ❌ Chưa làm (cần dựng giao diện Student Portal riêng theo role `STUDENT`) |
| 9 | **Kết nối các màn hình** | Thao tác nhanh | Đi từ tổng quan đến chi tiết | Mở hóa đơn, phiếu sửa chữa và đơn từ trang cá nhân. Quay lại trang tổng quan và kiểm tra dữ liệu sau khi quản lý cập nhật. | 4 | 20/01/2027 – 26/01/2027 | Chờ Xác nhận | ❌ Chưa làm (triển khai cùng React Router & Student Portal) |
| 10 | **Chạy thử ba vai trò** | Tích hợp | Đối chiếu cùng một hồ sơ | Cuối tuần 7, dùng một tài khoản để xem hồ sơ, kết quả đơn, phòng đang ở, phí còn thiếu và phiếu báo hỏng. Đổi sang tài khoản quản lý và kỹ thuật để kiểm tra dữ liệu khớp sau mỗi thao tác. | 4 | 20/01/2027 – 26/01/2027 | Chờ Xác nhận | ❌ Chưa làm (thực hiện sau khi nối API thật toàn hệ thống) |

---

## 4. Giai đoạn 3: Kiểm thử, Triển khai và Bàn giao (Tuần 8–9 | 64 giờ)

| STT | Checklist (Công việc) | Chức năng | Chi tiết | Mô tả công việc | Giờ | Timeline | Trạng thái trên Plan | Tiến độ thực tế |
| :-: | :--- | :--- | :--- | :--- | :---: | :--- | :--- | :--- |
| 1 | **Kiểm thử toàn bộ quy trình** | Nghiệp vụ nội trú | Kiểm tra luồng chính và trường hợp lỗi | Chạy từ nộp đơn đến trả phòng. Thử hai người cùng xếp một giường, phòng đầy, giường bảo trì và trả phòng còn nợ. Ghi kết quả mong đợi, lỗi thực tế và kiểm tra lại sau khi sửa. | 16 | 27/01/2027 – 02/02/2027 | Chờ Xác nhận | ❌ Chưa làm |
| 2 | **Kiểm thử quyền truy cập** | Bảo vệ dữ liệu | Thử thao tác ngoài quyền trên giao diện và API | Dùng hai tài khoản sinh viên để kiểm tra không xem được hóa đơn của nhau. Thử duyệt đơn bằng tài khoản kỹ thuật. Xác nhận máy chủ từ chối, không trả dữ liệu riêng và không thay đổi hồ sơ. | 10 | 27/01/2027 – 02/02/2027 | Chờ Xác nhận | ❌ Chưa làm |
| 3 | **Nghiệm thu chéo** | Sửa lỗi | Kiểm tra lại sau khi sửa | Đổi người kiểm thử từng quy trình. Ghi bước tái hiện, kết quả thực tế và kết quả mong đợi. Chạy lại ca lỗi và luồng liên quan trước khi chốt bản demo. | 8 | 27/01/2027 – 09/02/2027 | Chờ Xác nhận | ❌ Chưa làm |
| 4 | **Triển khai và nghiệm thu** | Bản chạy trực tuyến | Đưa ứng dụng lên môi trường demo | Ngừng thêm chức năng. Triển khai giao diện, máy chủ và cơ sở dữ liệu mẫu. Đổi người kiểm thử từng luồng trên đường dẫn demo, sửa lỗi còn chặn thao tác và chạy lại trước khi chốt bản nộp. | 8 | 03/02/2027 – 09/02/2027 | Chờ Xác nhận | ❌ Chưa làm |
| 5 | **Chuẩn bị tài liệu bàn giao** | Hướng dẫn sử dụng | Hoàn thiện mã nguồn, báo cáo và slide | Viết hướng dẫn cài đặt, cấu hình, tạo dữ liệu và đăng nhập theo ba vai trò. Nhờ thành viên khác chạy thử theo hướng dẫn. Chuẩn bị slide từ bài toán ban đầu đến kết quả kiểm thử. | 12 | 27/01/2027 – 09/02/2027 | Chờ Xác nhận | 🟡 Đã có `README.md`, `backend/.env.example`, `docs/ERD.md`, `docs/API_CONTRACT.md`, `docs/NHAT_KY_TIEN_DO.md` |
| 6 | **Tổng duyệt và chốt bản nộp** | Bảo vệ đồ án | Diễn tập và chuẩn bị bản dự phòng | Tuần 9, phân vai demo đăng ký, nhận phòng, thu phí, sửa chữa và trả phòng. Đối chiếu bảng quản lý sau từng bước. Thử chạy cục bộ khi mất mạng, kiểm tra link, mã nguồn, báo cáo và slide. | 10 | 03/02/2027 – 09/02/2027 | Chờ Xác nhận | ❌ Chưa làm |

---

## 5. Tổng kết tiến độ thực tế (cập nhật 16/12/2026)

- **Giai đoạn 1 (64 giờ)**: **~98% (Hoàn thành toàn bộ code & tài liệu GĐ1)**
  - ✅ Đã xong: Tài liệu luồng nghiệp vụ & RBAC, ERD 10 bảng, API Contract, PostgreSQL + Prisma schema + `constraints.sql` + `seed.ts`, Express 5 phân lớp + Auth/JWT/RBAC/Ownership + Error Handler/Logger + API `GET/POST /api/rooms`, trọn bộ 8 màn hình quản trị + `LoginPage` + `StudentPortalView` + `BrowserRouter` + `ProtectedRoute` (trang `403`) + `StateViews` (`LoadingSkeleton`, `EmptyState`, `ConnectionErrorBanner`) + Dark/Light Mode + VI/EN + Logo KTX ITC.
  - 🟡 Chỉ còn chạy 1 lượt `docker compose up -d` → `db:push` → `db:constraints` → `db:seed` trên máy sau khi bật Docker Desktop để test trực tiếp với PostgreSQL thật.
- **Giai đoạn 2 (166 giờ)**: **~40% (UI quản trị 8/8 màn hình hoàn chỉnh; cần xây API nghiệp vụ & Student Portal)**
  - Cần ưu tiên xây lần lượt các module Backend + nối API thật: Tòa–Phòng–Giường → Đơn đăng ký → Lưu trú (Nhận/Chuyển/Trả phòng) → Hóa đơn & Điện nước → Bảo trì → Thông báo → Dashboard → Cổng sinh viên (`STUDENT`).
- **Giai đoạn 3 (64 giờ)**: **~10%** (đã có bộ tài liệu kỹ thuật & nhật ký tiến độ nền tảng).
