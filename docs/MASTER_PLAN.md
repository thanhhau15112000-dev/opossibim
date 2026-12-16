# MASTER PLAN DỰ ÁN OPOSSIBIM - HỆ THỐNG QUẢN LÝ KÝ TÚC XÁ (2026–2027)

> Bản lưu theo phiên bản cũ. Thiết kế hiện hành dùng [15 bảng](ERD.md) và [thanh toán một lần](SEPAY.md).

> Tài liệu này được tổng hợp và ghi chép đầy đủ từ file `Copy of opossibim MASTER PLAN.xlsx` (sheet chính **`TỔNG THỂ DỰ ÁN`**), kèm đối chiếu **Tiến độ thực tế trong codebase** hiện tại (`commit 7202a6b`).
>
> *Lưu ý về 6 sheet phụ trong file Excel* (`TKDA-NL`, `BACKEND`, `FONTEND`, `APP`, `MEDIA`, `Khách hàng`): đây là các sheet mẫu gốc từ template triển khai dự án chung (chứa các mục như *Upstore, App chạy bộ, Phòng kho vận*), không phải kế hoạch riêng của dự án KTX Opossibim.

## 1. Thông tin tổng quan

- **Tên dự án**: Opossibim — Hệ thống Quản lý Ký túc xá (KTX)
- **Công nghệ theo Master Plan**:
  - **Frontend**: React + Tailwind CSS + React Router + Axios
  - **Backend**: Node.js + Express phân lớp (`routes`, `controllers`, `services`, `models`) + JWT + RBAC
  - **Database**: CSDL với 10 bảng lõi + script khởi tạo & file seed dữ liệu mẫu
- **Ngày bắt đầu kế hoạch**: `09/12/2026`
- **Khung thời gian tổng thể**: `09/12/2026 – 16/02/2027`
- **Tổng giờ dự kiến của nhóm**: **294 giờ** (GĐ1: 110 giờ | GĐ2: 128 giờ | GĐ3: 56 giờ)

---

## 2. Giai đoạn 1: Khởi tạo & Nền tảng (110 giờ)

**Hạng mục lớn**: `1. Phân tích, thiết kế & Khung hệ thống lõi`

| Nhóm chức năng | Chi tiết | Mô tả công việc | Thành viên | Giờ | Timeline | Trạng thái trên Plan | Tiến độ thực tế trong Repo |
| :--- | :--- | :--- | :--- | :---: | :--- | :--- | :--- |
| **Tài khoản** | Đăng ký/Đăng nhập | Đăng ký, đăng nhập và điều hướng React theo vai trò. | Lê Thanh Hậu | 8 | 09/12/2026 | — | ❌ Chưa làm (chưa có màn hình Login/Register và chưa có API Auth) |
| **Phân tích và thiết kế** | Quy trình nghiệp vụ KTX | Chốt luồng từ lúc đăng ký nội trú, duyệt đơn, nhận phòng cho đến khi thanh lý/trả phòng. | — | 5 | 09/12/2026 – 15/12/2026 | Chờ Xác nhận | ✅ Đã thiết kế tại `docs/LUONG_NGHIEP_VU.md` |
| **Phân tích và thiết kế** | Vai trò và phân quyền | Xác định quyền của Ban quản lý KTX (Admin), Nhân viên kỹ thuật và Sinh viên nội trú. | — | 5 | 09/12/2026 – 15/12/2026 | Chờ Xác nhận | ✅ Đã thiết kế ma trận RBAC tại `docs/LUONG_NGHIEP_VU.md` |
| **Phân tích và thiết kế** | Mô hình dữ liệu | Vẽ sơ đồ ERD liên kết các bảng: Tài khoản, Sinh viên, Tòa nhà, Phòng, Giường, Đơn đăng ký, Hợp đồng/Lưu trú, Hóa đơn, Yêu cầu bảo trì và Thông báo. | — | 8 | 09/12/2026 – 22/12/2026 | Chờ Xác nhận | ❌ Chưa làm |
| **Phân tích và thiết kế** | Thiết kế màn hình | Vẽ wireframe giao diện cho các màn hình chính: Đăng nhập, Sơ đồ phòng/giường, Duyệt đơn, Lập hóa đơn, Báo hỏng và Cổng sinh viên. | — | 8 | 09/12/2026 – 22/12/2026 | Chờ Xác nhận | ❌ Chưa làm (mới có UI mẫu dạng quản lý sinh viên/lớp học, chưa có wireframe màn hình KTX) |
| **Hệ thống** | Môi trường kiểm thử | Thiết lập môi trường dev riêng, chuẩn bị bộ dữ liệu giả lập (tài khoản mẫu, tòa nhà, phòng, giường, sinh viên) để test, tuyệt đối không dùng dữ liệu thật. | — | 5 | 16/12/2026 – 22/12/2026 | Chờ Xác nhận | 🟡 Có `frontend/src/data/mockData.ts` nhưng là dữ liệu lớp học/học phí, chưa có bộ dữ liệu giả lập KTX |
| **Hệ thống** | Cấu hình Git và quy trình nhóm | Tạo repository chung, thống nhất quy tắc đặt tên nhánh (`main`, `dev`, `feature/...`), quy trình tạo Pull Request, review code và merge tránh xung đột. | — | 4 | 09/12/2026 – 15/12/2026 | Chờ Xác nhận | 🟡 Làm một phần (đã có repo + nhánh `main`; chưa có nhánh `dev` và quy trình PR) |
| **Hệ thống** | Khởi tạo backend | Dựng khung dự án Node.js/Express phân lớp (`routes`, `controllers`, `services`, `models`), kết nối thành công với Database và chạy thử API kiểm tra sức khỏe server. | — | 7 | 09/12/2026 – 22/12/2026 | Chờ Xác nhận | 🟡 Làm một phần (~30%: đã có Express 5 + TS + `GET /api/health` trong `backend/src/index.ts`; chưa phân lớp thư mục, chưa kết nối DB) |
| **Hệ thống** | Khởi tạo frontend React | Khởi tạo dự án React + Tailwind CSS, cấu hình React Router, tạo khung Layout dùng chung và thiết lập file cấu hình Axios gọi API tập trung. | — | 7 | 09/12/2026 – 22/12/2026 | Chờ Xác nhận | 🟡 Làm một phần (~50%: đã có React 19 + Vite 8 + TS + `AppShell`/`Sidebar`/`TopHeader` + i18n + Dark Mode; nhưng dùng CSS thuần thay vì Tailwind, chưa có React Router và chưa có Axios) |
| **Hệ thống** | Khởi tạo cơ sở dữ liệu | Chạy script tạo toàn bộ bảng lõi theo sơ đồ ERD và viết file seed tự động nạp sẵn dữ liệu mẫu dùng chung cho toàn nhóm. | — | 7 | 16/12/2026 – 22/12/2026 | Chờ Xác nhận | ❌ Chưa làm |
| **Cơ sở dữ liệu và API** | Thống nhất API | Lập tài liệu danh sách Endpoint, thống nhất định dạng JSON gửi/nhận, mã lỗi HTTP (`400`, `401`, `403`, `404`, `500`) và tham số phân trang (`page`, `limit`, `search`). | — | 5 | 16/12/2026 – 22/12/2026 | Chờ Xác nhận | ❌ Chưa làm |
| **Cơ sở dữ liệu và API** | Ràng buộc dữ liệu | Thiết lập khóa duy nhất và điều kiện chặn ở DB/Backend: không trùng mã SV/email, mã phòng duy nhất theo tòa, không cho phép 2 sinh viên ở cùng 1 giường. | — | 5 | 16/12/2026 – 29/12/2026 | Chờ Xác nhận | ❌ Chưa làm |
| **Cơ sở dữ liệu và API** | Cấu hình truy cập | Quản lý thông tin nhạy cảm qua file `.env` (DB URI, JWT Secret), cấu hình CORS chỉ cho phép domain của trang React gọi vào API. | — | 5 | 23/12/2026 – 29/12/2026 | Chờ Xác nhận | 🟡 Làm một phần (mới có `dotenv` + `PORT=3001` trong `backend/.env.example`; `cors()` đang mở toàn bộ, chưa có DB URI & JWT Secret) |
| **Phân quyền và giao diện** | Kiểm tra quyền theo vai trò | Viết Middleware xác thực JWT và kiểm tra Role tại Backend, tự động chặn và trả lỗi `403` nếu tài khoản gọi API vượt quá quyền hạn. | — | 5 | 16/12/2026 – 29/12/2026 | Chờ Xác nhận | ❌ Chưa làm |
| **Phân quyền và giao diện** | Bố cục theo vai trò | Dựng thanh Sidebar/Navbar động hiển thị đúng menu theo từng vai trò; tạo `ProtectedRoute` chặn người dùng gõ tay URL trang của vai trò khác. | — | 5 | 16/12/2026 – 29/12/2026 | Chờ Xác nhận | 🟡 Mới có `Sidebar` & `TopHeader` cố định cho 1 vai trò Admin giả lập; chưa lọc menu theo 3 vai trò và chưa có `ProtectedRoute` |
| **Phân quyền và giao diện** | Chuẩn hóa biểu mẫu | Tạo quy tắc kiểm tra dữ liệu đầu vào (bắt buộc nhập, đúng định dạng email/SĐT, số dương) và thống nhất cách hiển thị thông báo lỗi ngay dưới từng ô input. | — | 4 | 23/12/2026 – 29/12/2026 | Chờ Xác nhận | ❌ Chưa làm |
| **Phân quyền và giao diện** | Trạng thái dữ liệu trên giao diện | Tạo bộ component Tailwind dùng chung cho 3 trạng thái: đang tải dữ liệu (`Loading/Skeleton`), danh sách trống (`Empty State`) và thông báo lỗi kết nối (`Toast/Alert`). | — | 4 | 23/12/2026 – 29/12/2026 | Chờ Xác nhận | 🟡 Có trạng thái trống cơ bản trong `DataTable`; chưa có `Loading/Skeleton` và `Toast/Alert` dùng chung |
| **Hồ sơ và tiện ích** | Hồ sơ tài khoản | Xây dựng API và giao diện cho phép người dùng xem thông tin cá nhân, cập nhật SĐT/email liên hệ và đổi mật khẩu tài khoản. | — | 4 | 23/12/2026 – 29/12/2026 | Chờ Xác nhận | 🟡 Mới có `SettingsView.tsx` (UI mock); chưa có đổi mật khẩu, cập nhật SĐT/email thật và API |
| **Hồ sơ và tiện ích** | Thông báo trong ứng dụng | Tạo bảng dữ liệu và giao diện biểu tượng chuông thông báo trên thanh điều hướng, hiển thị danh sách thông báo và cập nhật trạng thái đã đọc/chưa đọc. | — | 4 | 23/12/2026 – 29/12/2026 | Chờ Xác nhận | 🟡 Đã có `NoticesView.tsx` + badge số chưa đọc trên Sidebar (toggles đã đọc/chưa đọc ở state client); chưa có bảng DB/API và chưa gắn chuông trên `TopHeader` |
| **Hồ sơ và tiện ích** | Nhật ký và xử lý lỗi | Viết middleware bắt lỗi tập trung ở Backend và ghi log chi tiết (thời gian, API lỗi, nguyên nhân) để cả nhóm dễ tìm và sửa lỗi khi tích hợp. | — | 5 | 23/12/2026 – 29/12/2026 | Chờ Xác nhận | ❌ Chưa làm |

---

## 3. Giai đoạn 2: Phát triển chức năng nghiệp vụ lõi (128 giờ)

| STT | Checklist (Công việc) | Chức năng | Chi tiết | Mô tả công việc | Giờ | Timeline | Trạng thái trên Plan | Tiến độ thực tế |
| :-: | :--- | :--- | :--- | :--- | :---: | :--- | :--- | :--- |
| 1 | **Quản lý sinh viên** | Hồ sơ sinh viên | Tạo, cập nhật và tra cứu hồ sơ | Xây dựng API và giao diện bảng quản lý hồ sơ sinh viên (thêm, sửa, khóa); hỗ trợ tìm kiếm nhanh theo mã SV/tên và lọc theo phòng ở, tình trạng lưu trú. | 12 | 30/12/2026 – 05/01/2027 | Chờ Xác nhận | 🟡 UI mock (~35%): `StudentsView.tsx` có tìm kiếm MSSV/tên, lọc trạng thái, thêm SV, xuất CSV; nhưng còn thiếu lọc theo phòng ở/lưu trú, thiếu Sửa/Khóa và chưa nối API |
| 2 | **Xử lý đăng ký nội trú** | Đơn đăng ký | Gửi đơn, duyệt hoặc từ chối | Sinh viên chọn tòa/loại phòng và nộp đơn online, theo dõi trạng thái (`Chờ duyệt` / `Đã duyệt` / `Từ chối`). Ban quản lý duyệt đơn hoặc nhập lý do bắt buộc khi từ chối. | 14 | 30/12/2026 – 12/01/2027 | Chờ Xác nhận | ❌ Chưa làm |
| 3 | **Quản lý phòng và giường** | Danh mục chỗ ở | Tòa nhà, phòng, giường và sức chứa | Quản lý CRUD tòa nhà, phòng, sức chứa và danh sách giường; hiển thị sơ đồ phòng trực quan bằng màu sắc phân biệt giường trống, đang có người ở và đang bảo trì. | 14 | 30/12/2026 – 12/01/2027 | Chờ Xác nhận | ❌ Chưa làm *(lưu ý: `ClassesView.tsx` hiện đang là quản lý Lớp học, không phải Tòa nhà/Phòng/Giường KTX)* |
| 4 | **Quản lý lưu trú** | Xếp chỗ và bàn giao | Nhận phòng, chuyển phòng, trả phòng | Xếp sinh viên chỉ vào giường đang trống và tự đổi trạng thái giường sang đã có người; hỗ trợ chuyển phòng/trả phòng (kiểm tra công nợ trước khi trả), tự mở lại giường trống và lưu lịch sử lưu trú. | 18 | 06/01/2027 – 19/01/2027 | Chờ Xác nhận | ❌ Chưa làm |
| 5 | **Quản lý khoản thu** | Phí nội trú | Tiền phòng, điện nước và công nợ | Lập hóa đơn theo kỳ/tháng (nhập chỉ số điện nước mới `>=` số cũ, tự tính tổng tiền phòng + điện nước), ghi nhận thanh toán (đóng đủ/một phần) và lọc danh sách phòng còn nợ phí. | 14 | 06/01/2027 – 19/01/2027 | Chờ Xác nhận | ❌ Chưa làm *(lưu ý: `TuitionView.tsx` hiện là bảng Học phí mock, chưa có tiền phòng + chỉ số điện nước & ghi nhận đóng một phần/đủ)* |
| 6 | **Xử lý sự cố phòng ở** | Yêu cầu bảo trì | Gửi yêu cầu và cập nhật trạng thái | Sinh viên gửi phiếu báo hỏng thiết bị phòng ở (`Mới tạo`); Ban quản lý tiếp nhận, phân công cho Kỹ thuật viên; Kỹ thuật viên cập nhật tiến độ (`Đang xử lý` -> `Hoàn thành`) kèm ghi chú kết quả. | 12 | 13/01/2027 – 19/01/2027 | Chờ Xác nhận | ❌ Chưa làm |
| 7 | **Theo dõi vận hành** | Bảng tổng quan React | Tình trạng phòng, đơn và khoản thu | Xây dựng trang Dashboard React hiển thị thẻ thống kê nhanh và biểu đồ: tỷ lệ giường trống/đã ở, số đơn chờ duyệt, số sự cố chưa xử lý và tổng công nợ theo tòa hoặc kỳ. | 10 | 13/01/2027 – 26/01/2027 | Chờ Xác nhận | 🟡 Có khung UI biểu đồ (`DashboardView.tsx`, `StatCard`, `BarChartCard`, `DonutChartCard`), nhưng số liệu đang là học phí/lớp học mock — cần đổi sang chỉ số KTX & nối API |
| 8 | **Cổng sinh viên** | Trang nội trú cá nhân | Xem phòng, đơn, phí và yêu cầu | Xây dựng trang tổng quan riêng cho sinh viên gom đủ: thông tin phòng/giường đang ở, trạng thái đơn nội trú, hóa đơn chưa thanh toán và nút lối tắt gửi báo hỏng nhanh. | 12 | 13/01/2027 – 26/01/2027 | Chờ Xác nhận | ❌ Chưa làm |
| 9 | **Thông báo nghiệp vụ** | Thông báo trong ứng dụng | Kết quả duyệt, phí và xử lý sự cố | Tự động sinh thông báo gửi tới đúng tài khoản liên quan mỗi khi đơn đăng ký đổi trạng thái, có hóa đơn mới được phát hành hoặc yêu cầu sửa chữa đã hoàn tất. | 8 | 20/01/2027 – 26/01/2027 | Chờ Xác nhận | ❌ Chưa làm |
| 10 | **Tích hợp chức năng** | Kết nối React và API | Tích hợp luồng và dữ liệu mẫu | Kết nối toàn bộ màn hình React với API Backend thật bằng dữ liệu mẫu chung; xử lý đồng bộ trạng thái giữa các màn hình (VD: duyệt xếp phòng xong thì sơ đồ phòng tự cập nhật) và bắt lỗi mất kết nối. | 14 | 20/01/2027 – 26/01/2027 | Chờ Xác nhận | ❌ Chưa làm |

---

## 4. Giai đoạn 3: Kiểm thử, Triển khai & Bàn giao (56 giờ)

| STT | Checklist (Công việc) | Chức năng | Chi tiết | Mô tả công việc | Giờ | Timeline | Trạng thái trên Plan | Tiến độ thực tế |
| :-: | :--- | :--- | :--- | :--- | :---: | :--- | :--- | :--- |
| 1 | **Kiểm thử nghiệp vụ** | Kiểm thử | Luồng nội trú từ đăng ký đến trả phòng | Chạy kiểm thử toàn trình (End-to-End) trên tài khoản mẫu: đăng ký duyệt đơn -> xếp giường -> lập và thu phí điện nước -> báo hỏng và xử lý -> chuyển/trả phòng, đảm bảo dữ liệu cập nhật khớp ở mọi màn hình. | 12 | 27/01/2027 – 02/02/2027 | Chờ Xác nhận | ❌ Chưa làm |
| 2 | **Kiểm thử phân quyền** | Bảo mật | Quyền của sinh viên, kỹ thuật và ban quản lý | Thử dùng tài khoản sinh viên truy cập URL quản trị, gọi API duyệt đơn hoặc sửa ID để xem hồ sơ/hóa đơn của sinh viên khác; kiểm tra hệ thống chặn hoàn toàn và trả về mã lỗi bảo mật đúng chuẩn. | 8 | 27/01/2027 – 02/02/2027 | Chờ Xác nhận | ❌ Chưa làm |
| 3 | **Nghiệm thu** | Dùng thử | Demo React, sửa lỗi và kiểm thử lại | Kiểm thử các tình huống lỗi thực tế (Edge Cases): xếp trùng 2 người vào 1 giường, xếp vào phòng đã đầy, nhập số điện mới nhỏ hơn số cũ, trả phòng khi còn nợ; ghi nhận lỗi, sửa dứt điểm và test lại toàn bộ luồng chính. | 14 | 27/01/2027 – 09/02/2027 | Chờ Xác nhận | ❌ Chưa làm |
| 4 | **Triển khai thử** | Vận hành | Triển khai bản demo | Biên dịch bản build React (`npm run build`), triển khai Frontend, Backend và Database mẫu lên môi trường cloud (VD: Vercel, Render, MongoDB Atlas/Supabase); kiểm tra lại đăng nhập, CORS và các màn hình chính trên link online. | 8 | 03/02/2027 – 09/02/2027 | Chờ Xác nhận | ❌ Chưa làm |
| 5 | **Bàn giao** | Hướng dẫn | README, hướng dẫn và slide bảo vệ | Đóng gói mã nguồn sạch sẽ, viết file `README.md` hướng dẫn cài đặt và chạy dự án kèm file `.env.example`; tổng hợp bảng tài khoản mẫu theo từng vai trò, tài liệu hướng dẫn sử dụng và hoàn thiện slide bảo vệ. | 8 | 03/02/2027 – 16/02/2027 | Chờ Xác nhận | 🟡 Có `README.md` và `backend/.env.example` cơ bản |
| 6 | **Dự phòng và tổng duyệt** | Chuẩn bị bảo vệ | Diễn tập demo và chốt bản nộp | Dành quỹ thời gian xử lý các lỗi nhỏ phát sinh phút chót, phân công kịch bản thuyết trình, diễn tập demo trực tiếp trên bản đã triển khai và kiểm tra lại toàn bộ file nộp cuối cùng. | 6 | 10/02/2027 – 16/02/2027 | Chờ Xác nhận | ❌ Chưa làm |

---

## 5. Tổng kết tiến độ thực tế & Cảnh báo lệch phạm vi

- **Giai đoạn 1**: **~20–25%**
  - Đã có: khung UI/design system khá đầy đủ ở `frontend/` (`AppShell`, `Sidebar`, `TopHeader`, `DataTable`, `Modal`, `StatCard`, `BarChartCard`, `DonutChartCard`, i18n vi/en, Dark/Light theme), khung Express + `/api/health` ở `backend/`, và 2 tài liệu `docs/MASTER_PLAN.md`, `docs/LUONG_NGHIEP_VU.md`.
  - Còn thiếu cốt lõi: **Database + ERD 10 bảng**, **Backend phân lớp + JWT/RBAC + Error Handler**, **React Router + ProtectedRoute + Axios**, **Đăng ký/Đăng nhập**.
- **Giai đoạn 2**: **~5–10% (chỉ ở mức giao diện mock)**
  - ⚠️ **Cảnh báo quan trọng**: Commit `7202a6b` trong `frontend/` hiện đang xây dựng giao diện theo bài toán **Quản lý sinh viên / Lớp học / Học phí / Điểm danh** (`ClassesView`, `TuitionView`, `AttendanceView`), **chưa đúng miền nghiệp vụ Ký túc xá (KTX)** trong Master Plan.
  - Có thể **tái sử dụng toàn bộ bộ UI component & layout** (`components/ui`, `components/charts`, `components/layout`, `StudentsView`, `NoticesView`, `DashboardView`) và **chuyển đổi dữ liệu/màn hình** sang đúng 10 module KTX (Tòa nhà–Phòng–Giường, Đơn đăng ký, Lưu trú, Phí phòng & Điện nước, Yêu cầu bảo trì, Cổng sinh viên).
- **Giai đoạn 3**: **~2%** (mới có `README.md` & `.env.example` sơ khai).
