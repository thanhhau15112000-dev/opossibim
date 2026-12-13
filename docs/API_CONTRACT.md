# TÀI LIỆU THỐNG NHẤT API (API CONTRACT) — OPOSSIBIM

> Quy ước chung cho toàn bộ hệ thống (`backend/`, `frontend/`, `admin/`, `packages/shared/`).

---

## 1. Quy ước chung

- **Base URL (Dev)**: `http://localhost:3001`
- **Content-Type**: `application/json`
- **Authentication**: Header `Authorization: Bearer <accessToken>` (JWT)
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
| `401` | `UNAUTHORIZED` | Thiếu JWT token, token không hợp lệ hoặc đã hết hạn |
| `403` | `FORBIDDEN` | Đã đăng nhập nhưng sai Role hoặc vi phạm Ownership (xem/sửa dữ liệu của người khác) |
| `404` | `NOT_FOUND` | Không tìm thấy bản ghi hoặc đường dẫn API |
| `409` | `CONFLICT` | Trùng dữ liệu duy nhất (email, mã SV, mã phòng trong tòa, xếp trùng giường) |
| `500` | `INTERNAL_SERVER_ERROR` | Lỗi hệ thống không mong muốn (chi tiết chỉ ghi log server) |

---

## 2. Danh sách Endpoints — Giai đoạn 1 (Đã triển khai)

### Health Check
| Method | Endpoint | Quyền | Mô tả |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Kiểm tra tình trạng API server & kết nối Database |

### Auth & Hồ sơ tài khoản (`/api/auth`)
| Method | Endpoint | Quyền | Mô tả |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Đăng ký tài khoản Sinh viên (`role = STUDENT`, tự tạo bản ghi `User` + `Student`) |
| `POST` | `/api/auth/login` | Public | Đăng nhập bằng `email` + `password`, trả về `accessToken` + `user` |
| `GET` | `/api/auth/me` | Authenticated (`ADMIN`, `TECHNICIAN`, `STUDENT`) | Lấy thông tin người dùng hiện tại (kèm `studentProfile` nếu là SV) |
| `PATCH` | `/api/auth/profile` | Authenticated | Cập nhật `fullName`, `phone`, `email` cá nhân (có kiểm tra trùng email) |
| `PATCH` | `/api/auth/change-password` | Authenticated | Đổi mật khẩu (bắt buộc xác thực `currentPassword`) |

---

## 3. Lộ trình Endpoints — Giai đoạn 2 (Nghiệp vụ lõi)

| Nhóm | Prefix | Quyền chính | Endpoints dự kiến |
| :--- | :--- | :--- | :--- |
| Sinh viên | `/api/students` | `ADMIN` (CRUD), `STUDENT` (own) | `GET /`, `GET /:id`, `POST /`, `PATCH /:id`, `PATCH /:id/status` |
| Tòa nhà | `/api/buildings` | `ADMIN` (CRUD), All (read) | `GET /`, `POST /`, `PATCH /:id`, `DELETE /:id` |
| Phòng | `/api/rooms` | `ADMIN` (CRUD), All (read) | `GET /`, `GET /:id`, `POST /`, `PATCH /:id`, `DELETE /:id` |
| Giường | `/api/beds` | `ADMIN` (CRUD), All (read) | `GET /`, `POST /`, `PATCH /:id`, `DELETE /:id` |
| Đơn đăng ký | `/api/registrations` | `STUDENT` (create/own), `ADMIN` (review) | `GET /`, `POST /`, `PATCH /:id/approve`, `PATCH /:id/reject` |
| Lưu trú | `/api/stays` | `ADMIN` (manage), `STUDENT` (own) | `GET /`, `POST /check-in`, `POST /:id/transfer`, `POST /:id/check-out` |
| Hóa đơn | `/api/invoices` | `ADMIN` (manage), `STUDENT` (own) | `GET /`, `POST /`, `POST /:id/payments` |
| Bảo trì | `/api/maintenance` | `STUDENT` (create/own), `ADMIN` (assign), `TECHNICIAN` (update assigned) | `GET /`, `POST /`, `PATCH /:id/assign`, `PATCH /:id/status` |
| Thông báo | `/api/notifications` | Authenticated (own) | `GET /`, `PATCH /:id/read`, `PATCH /read-all` |
| Dashboard | `/api/dashboard/summary` | `ADMIN` | `GET /` |
