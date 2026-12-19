# TÀI LIỆU THỐNG NHẤT API (API CONTRACT) — OPOSSIBIM

> Quy ước chung cho toàn bộ hệ thống (`backend/`, `frontend/`, `packages/shared/`).

---

## 1. Quy ước chung

- **Base URL (Dev)**: `http://localhost:3001`
- **Content-Type**: `application/json`
- Worker đọc cookie phiên, đối chiếu mã băm và hạn trong D1, từ chối tài khoản khóa.
- **Tham số phân trang chuẩn**: `?page=1&limit=10&search=...`

### Định dạng JSON thành công (Single Resource)
```json
{
  "success": true,
  "data": {},
  "message": "Thao tác thành công"
}
```

### Định dạng JSON thành công (Danh sách có phân trang)
```json
{
  "success": true,
  "data": [],
  "meta": {
    "page": 1,
    "limit": 10,
    "total": 42,
    "totalPages": 5
  }
}
```

### Định dạng JSON lỗi chuẩn
```json
{
  "success": false,
  "message": "Mô tả lỗi dễ hiểu cho người dùng",
  "code": "VALIDATION_ERROR",
  "errors": {
    "email": ["Email không hợp lệ"]
  }
}
```

### Bảng mã lỗi HTTP chuẩn

| HTTP Status | `code` gợi ý | Khi nào trả về |
| :---: | :--- | :--- |
| `400` | `BAD_REQUEST` / `VALIDATION_ERROR` | Dữ liệu đầu vào sai, vi phạm quy tắc nghiệp vụ (chỉ số điện mới < cũ, trả phòng còn nợ, từ chối đơn thiếu lý do...) |
| `401` | `UNAUTHORIZED` | Phiên đăng nhập thiếu, không hợp lệ hoặc đã hết hạn |
| `403` | `FORBIDDEN` | Đã đăng nhập nhưng sai Role hoặc vi phạm Ownership (xem/sửa dữ liệu của người khác) |
| `404` | `NOT_FOUND` | Không tìm thấy bản ghi hoặc đường dẫn API |
| `409` | `CONFLICT` | Trùng dữ liệu duy nhất (email, mã SV, mã phòng trong tòa, xếp trùng giường) |
| `500` | `INTERNAL_SERVER_ERROR` | Lỗi hệ thống không mong muốn (chi tiết chỉ ghi log server) |

---

## 2. API mục tiêu của giai đoạn 1 trên Cloudflare Workers

Worker dùng Express và D1, chia lớp `routes` → `controllers` → `services` → D1 trong `backend/src`. Danh sách phòng và thao tác tạo phòng hiện chỉ dành cho quản lý.

### Health Check
| Method | Endpoint | Quyền | Mô tả |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Kiểm tra tiến trình Worker |

### Auth & Hồ sơ tài khoản (`/api/auth`)
| Method | Endpoint | Quyền | Mô tả |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/auth/me` | Authenticated (`ADMIN`, `TECHNICIAN`, `STUDENT`) | Lấy thông tin người dùng hiện tại (kèm `studentCode` nếu đã có hồ sơ sinh viên) |

- GET /api/auth/google cấp Client ID công khai và mã ngẫu nhiên cho lần đăng nhập.
- POST /api/auth/google nhận credential từ Google Identity Services. Thành công trả 204 và cookie HttpOnly, Secure, SameSite=Lax. Sai token trả 401. Sai nguồn gửi hoặc tài khoản bị khóa trả 403.
- POST /api/auth/logout hủy phiên hiện tại và trả 204.

---

## 3. Lộ trình Endpoints — Giai đoạn 2 (Nghiệp vụ lõi)

| Nhóm | Prefix | Quyền chính | Endpoints dự kiến |
| :--- | :--- | :--- | :--- |
| Sinh viên | `/api/students` | `ADMIN` (CRUD), `STUDENT` (own) | `GET /`, `GET /:id`, `POST /`, `PATCH /:id`, `PATCH /:id/status` |
| Tòa nhà | `/api/buildings` | `ADMIN` (CRUD), đọc theo phạm vi bên dưới | `GET /`, `POST /`, `PATCH /:id`, `DELETE /:id` |
| Phòng | `/api/rooms` | `ADMIN` (CRUD), đọc theo phạm vi bên dưới | `GET /`, `GET /:id`, `POST /`, `PATCH /:id`, `DELETE /:id` |
| Giường | `/api/beds` | `ADMIN` (CRUD), đọc theo phạm vi bên dưới | `GET /`, `POST /`, `PATCH /:id`, `DELETE /:id` |
| Đơn đăng ký | `/api/registrations` | `STUDENT` (create/own), `ADMIN` (review) | `GET /`, `POST /`, `PATCH /:id/approve`, `PATCH /:id/reject` |
| Lưu trú | `/api/stays` | `ADMIN` (manage), `STUDENT` (own) | `GET /`, `POST /check-in`, `POST /:id/transfer`, `POST /:id/check-out` |
| Bảng giá | `/api/utility-rates` | ADMIN đặt giá, sinh viên xem lịch sử | `GET /`, `POST /` |
| Chỉ số | `/api/utility-readings` | ADMIN chốt, sinh viên xem kỳ liên quan | `GET /`, `POST /` (chỉ số mới sau lần khởi tạo) |
| Đối soát | `/api/bank-transactions` | ADMIN ghép giao dịch đúng số tiền, ghi lý do | `GET /`, `POST /:id/match` |
| Hóa đơn | `/api/invoices` | ADMIN phát hành và ghi nhận tiền mặt, STUDENT xem hóa đơn cá nhân | `GET /`, `POST /`, `POST /:id/cash-payment`, `GET /:id/qr` (QR dự kiến) |
| [SePay](SEPAY.md) | `/api/webhooks/sepay` | Xác minh chữ ký SePay | `POST /` (dự kiến) |
| Bảo trì | `/api/maintenance` | `STUDENT` (tạo, xem phiếu của mình, đọc phiếu chia sẻ trong phòng đang ở), `ADMIN` (assign), `TECHNICIAN` (update assigned) | `GET /`, `POST /`, `PATCH /:id/assign`, `PATCH /:id/status` |
| Thông báo | `/api/notifications` | Authenticated (own) | `GET /`, `PATCH /:id/read`, `PATCH /read-all` |
| Sơ đồ phòng | `/api/rooms/overview` | `ADMIN` | `GET` theo `buildingId`, `floor`, `genderType`, `status` |
| Tra cứu nơi ở | `/api/students/locations` | `ADMIN` | `GET ?search=...` theo mã hoặc họ tên, trả chỗ ở hiện tại hoặc `null` |
| Báo cáo | `/api/reports/:type` | `ADMIN` | `GET` xem trước, thêm `format=csv` để tải toàn bộ kết quả cùng bộ lọc |
| Dashboard | `/api/dashboard/summary` | `ADMIN` | `GET /` |

Sinh viên chỉ xem tòa và loại phòng phù hợp khi đăng ký, cùng thông tin chỗ ở của mình. Kỹ thuật viên chỉ xem vị trí cần sửa trên phiếu được giao. Cả hai không được xem danh sách người ở từng giường, tra cứu toàn KTX hoặc xuất báo cáo. Máy chủ trả 403 khi vượt quyền, kể cả khi tải tệp trực tiếp.

`POST /api/stays/:id/transfer` nhận `bedId`, `reason` và `transferDate`. Trả 400 nếu sai khu hoặc ngày không hợp lệ, 409 nếu lần ở đã kết thúc hoặc giường vừa có người nhận. Thành công trả mã lần ở cũ và mới.

Báo cáo `residents` lấy hiện trạng. Báo cáo `billing` dùng `month=YYYY-MM`. Xem [quy tắc chuyển phòng và báo cáo](LUONG_NGHIEP_VU.md).

Khi tạo phiếu qua `POST /api/maintenance`, `shared_with_room` nhận `true` cho **Sự cố chung** (mặc định khi thiếu trường) hoặc `false` cho **Sự cố riêng**. Giữ nguyên lựa chọn riêng tư và không thay đổi phạm vi các phiếu cũ.

QR chỉ dành cho chủ hóa đơn chưa trả. Xem lại trạng thái bằng `GET /api/invoices/:id` (chủ hóa đơn hoặc quản lý). Máy chủ quyết định số tiền và trạng thái.

- Webhook SePay dùng `id` làm khóa chống trùng. Sau khi lưu hoặc gặp ID đã lưu, trả HTTP 200 với `{"success":true}`. Chữ ký không hợp lệ trả 401. Lỗi lưu tạm thời trả 503 để thử lại.
- Đối soát thủ công nhận mã hóa đơn và lý do. Nếu giao dịch đã dùng hoặc hóa đơn đã trả, trả 409. Cả hai đường ghi dùng [cùng quy tắc khóa và ghi thu](SEPAY.md).
- `POST /api/invoices/:id/cash-payment` không nhận số tiền: máy chủ ghi thu đủ hóa đơn với `method = CASH` và người thu là quản lý đang đăng nhập. Hóa đơn đã trả trả 409.
- Hồ sơ sinh viên có thêm `emergencyName` và `emergencyPhone` (người thân liên hệ khi khẩn cấp). Sinh viên tự cập nhật được, quản lý xem được.
