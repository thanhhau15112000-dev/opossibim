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
| `GET` | `/api/auth/me` | Authenticated (`ADMIN`, `STUDENT`) | Lấy thông tin người dùng hiện tại (kèm `studentCode` nếu đã có hồ sơ sinh viên) |

- GET /api/auth/google cấp Client ID công khai và mã ngẫu nhiên cho lần đăng nhập.
- POST /api/auth/google nhận credential từ Google Identity Services. Thành công trả 204 và cookie HttpOnly, Secure, SameSite=Lax. Sai token trả 401. Sai nguồn gửi hoặc tài khoản bị khóa trả 403.
- POST /api/auth/logout hủy phiên hiện tại và trả 204.

### Hồ sơ, đăng ký, lưu trú và thông báo (đã có)
| Method | Endpoint | Quyền | Mô tả |
| :--- | :--- | :--- | :--- |
| `GET`, `PUT` | `/api/students/me` | `STUDENT` | Hồ sơ của chính sinh viên. Mã SV và giới tính chỉ đặt một lần |
| `GET` | `/api/registrations/options` | `STUDENT` | Kỳ đang mở (kỳ hiện tại và kỳ kế) kèm ngày bắt đầu, kết thúc. Tòa thuộc khu của sinh viên, mỗi loại phòng kèm khoảng giá, số người/phòng và số giường đang trống |
| `GET` | `/api/registrations` | `ADMIN` (tất cả), `STUDENT` (của mình) | Kèm `needsBed`: đơn đã duyệt, chưa có lần ở và sinh viên chưa ở đâu |
| `POST` | `/api/registrations` | `STUDENT` | Nộp đơn: `semester`, `buildingId`, `desiredRoomType`, `priorityGroup`, `note` (không bắt buộc, tối đa 300 ký tự), `agreeRules: true`. Mỗi kỳ chỉ một đơn chờ duyệt hoặc đã duyệt |
| `PATCH` | `/api/registrations/:id/approve`, `/reject` | `ADMIN` | Chỉ xử lý đơn đang chờ. Duyệt nhận `note` không bắt buộc (tối đa 300 ký tự), từ chối bắt buộc `reason`. Ghi chú hoặc lý do đi kèm thông báo gửi sinh viên |
| `GET` | `/api/rooms/:id/beds` | `ADMIN` | Giường của phòng kèm người đang ở |
| `GET` | `/api/beds/available?registrationId=` | `ADMIN` | Giường trống, đúng khu, không bảo trì; giường đúng nguyện vọng xếp trước |
| `PATCH` | `/api/beds/:id` | `ADMIN` | Bật/tắt bảo trì giường (`maintenance`) |
| `GET` | `/api/stays` | `ADMIN` (`status`, mặc định `ACTIVE`), `STUDENT` (lịch sử của mình) | Danh sách nội trú kèm người thân và số hóa đơn chưa trả |
| `POST` | `/api/stays/check-in` | `ADMIN` | `registrationId`, `bedId`, `checkIn` (mặc định hôm nay, giờ Việt Nam) |
| `POST` | `/api/stays/:id/transfer` | `ADMIN` | Xem quy tắc bên dưới |
| `GET` | `/api/notifications` | Mọi vai trò (của mình) | 100 thông báo mới nhất |
| `PATCH` | `/api/notifications/:id/read`, `/read-all` | Mọi vai trò (của mình) | Đánh dấu đã đọc |

- Mọi thao tác ghi nhận JSON từ chính ứng dụng. Lỗi 4xx có thể kèm `{"success":false,"code":"..."}` để giao diện hiện đúng thông báo, ví dụ `PROFILE_REQUIRED`, `DUPLICATE_REGISTRATION`, `INVALID_ASSIGNMENT`, `CONFLICT`.
- Mỗi thao tác duyệt, nhận phòng, chuyển phòng ghi luôn thông báo cho sinh viên trong cùng một batch D1. `message` chỉ chứa chi tiết (kỳ, mã chỗ ở, lý do); giao diện dựng câu theo `type`.
- Lần ở tính theo khoảng `[check_in, check_out)`: khi chuyển phòng, lần cũ kết thúc đúng ngày lần mới bắt đầu.
- Trả phòng chưa mở: cần chốt chỉ số điện nước và hóa đơn cuối (giai đoạn hóa đơn) trước khi cho thanh lý.

---

## 3. Lộ trình Endpoints — Giai đoạn 2 (Nghiệp vụ lõi)

| Nhóm | Prefix | Quyền chính | Endpoints dự kiến |
| :--- | :--- | :--- | :--- |
| Sinh viên | `/api/students` | `ADMIN` (xem, khóa tài khoản) | `GET /`, `GET /:id`, `PATCH /:id/status` |
| Tòa nhà | `/api/buildings` | `ADMIN` (CRUD), đọc theo phạm vi bên dưới | `GET /`, `POST /`, `PATCH /:id`, `DELETE /:id` |
| Phòng | `/api/rooms` | `ADMIN` (CRUD), đọc theo phạm vi bên dưới | `GET /`, `GET /:id`, `POST /`, `PATCH /:id`, `DELETE /:id` |
| Giường | `/api/beds` | `ADMIN` (CRUD), đọc theo phạm vi bên dưới | `GET /`, `POST /`, `PATCH /:id`, `DELETE /:id` |
| Lưu trú | `/api/stays` | `ADMIN` | `POST /:id/check-out` (sau khi có hóa đơn cuối) |
| Bảng giá | `/api/utility-rates` | ADMIN đặt giá, sinh viên xem lịch sử | `GET /`, `POST /` (đã có) |
| Chốt kỳ | `/api/invoices/period` | `ADMIN` | `GET ?month=`, `POST /` (đã có, xem mục 4) |
| Đối soát | `/api/bank-transactions` | `ADMIN` | `GET ?status=`, `GET /:id/events`, `POST /:id/match`, `POST /:id/close` (đã có) |
| Hóa đơn | `/api/invoices` | ADMIN xem và thu tiền mặt, STUDENT xem hóa đơn của mình | `GET /`, `GET /:id`, `POST /:id/events`, `POST /:id/cash-payment` (đã có) |
| [SePay](SEPAY.md) | `/api/webhooks/sepay` | Xác minh chữ ký SePay | `POST /` (đã có) |
| Bảo trì | `/api/maintenance` | `STUDENT` (tạo, xem phiếu của mình, đọc phiếu chia sẻ trong phòng đang ở), `ADMIN` (xem tất cả, đổi trạng thái) | `GET /`, `POST /`, `PATCH /:id/status` |
| Sơ đồ phòng | `/api/rooms/overview` | `ADMIN` | `GET` theo `buildingId`, `floor`, `genderType`, `status` |
| Tra cứu nơi ở | `/api/students/locations` | `ADMIN` | `GET ?search=...` theo mã hoặc họ tên, trả chỗ ở hiện tại hoặc `null` |
| Báo cáo | `/api/reports/:type` | `ADMIN` | `GET` xem trước, thêm `format=csv` để tải toàn bộ kết quả cùng bộ lọc |
| Dashboard | `/api/dashboard/summary` | `ADMIN` | `GET /` (đã có): chuyển khoản chờ đối soát, hóa đơn quá hạn, hóa đơn chưa trả mà sinh viên báo đã chuyển (mỗi nhóm gồm số lượng, tổng tiền và 3 dòng đầu), thu và còn nợ của 6 kỳ gần nhất |

Sinh viên chỉ xem tòa và loại phòng phù hợp khi đăng ký, cùng thông tin chỗ ở của mình. Sinh viên không được xem danh sách người ở từng giường, tra cứu toàn KTX hoặc xuất báo cáo. Máy chủ trả 403 khi vượt quyền, kể cả khi tải tệp trực tiếp.

`POST /api/stays/:id/transfer` nhận `bedId`, `reason` và `transferDate`. Trả 400 nếu sai khu hoặc ngày không hợp lệ, 409 nếu lần ở đã kết thúc hoặc giường vừa có người nhận. Thành công trả mã lần ở cũ và mới.

Báo cáo `residents` lấy hiện trạng. Báo cáo `billing` dùng `month=YYYY-MM`. Xem [quy tắc chuyển phòng và báo cáo](LUONG_NGHIEP_VU.md).

Khi tạo phiếu qua `POST /api/maintenance`, `shared_with_room` nhận `true` cho **Sự cố chung** (mặc định khi thiếu trường) hoặc `false` cho **Sự cố riêng**. Giữ nguyên lựa chọn riêng tư và không thay đổi phạm vi các phiếu cũ.

QR chỉ dành cho chủ hóa đơn chưa trả. Xem lại trạng thái bằng `GET /api/invoices/:id` (chủ hóa đơn hoặc quản lý). Máy chủ quyết định số tiền và trạng thái.

- Webhook SePay dùng `id` làm khóa chống trùng. Sau khi lưu hoặc gặp ID đã lưu, trả HTTP 200 với `{"success":true}`. Chữ ký không hợp lệ trả 401. Lỗi lưu tạm thời trả 503 để thử lại.
- Đối soát thủ công nhận mã hóa đơn và lý do. Nếu giao dịch đã dùng hoặc hóa đơn đã trả, trả 409. Cả hai đường ghi dùng [cùng quy tắc khóa và ghi thu](SEPAY.md).
- `POST /api/invoices/:id/cash-payment` không nhận số tiền: máy chủ ghi thu đủ hóa đơn với `method = CASH` và người thu là quản lý đang đăng nhập. Hóa đơn đã trả trả 409.
- Hồ sơ sinh viên có thêm `emergencyName` và `emergencyPhone` (người thân liên hệ khi khẩn cấp). Sinh viên tự cập nhật được, quản lý xem được.

## 4. Khoản thu và thanh toán

| Endpoint | Quyền | Body / query | Kết quả và lỗi |
| :--- | :--- | :--- | :--- |
| `GET /api/utility-rates` | ADMIN, STUDENT | | Lịch sử đơn giá, mới nhất trước |
| `POST /api/utility-rates` | ADMIN | `effectiveFrom` (`YYYY-MM-01`), `electricPrice`, `waterPrice` | 201. Trùng tháng bắt đầu: 409 `RATE_EXISTS` |
| `GET /api/invoices/period?month=YYYY-MM` | ADMIN | | Đơn giá áp dụng, các phòng cần chốt kèm số người ở và chỉ số cũ (`null` nếu là lần đọc đầu), cờ `ended`, `closed`, và `nextMonth` là kỳ duy nhất được chốt tiếp (`null` khi chưa chốt kỳ nào) |
| `POST /api/invoices/period` | ADMIN | `month`, `readings[]`: `roomId`, `electricNew`, `waterNew`; `electricOld`, `waterOld` chỉ cho lần đọc đầu | 201 `{ invoices, rooms, unbilled[] }`. Lỗi: 400 `PERIOD_NOT_ENDED`, `READINGS_MISSING`, `READING_LOWER`; 409 `RATE_MISSING`, `PERIOD_CLOSED`, `PERIOD_OUT_OF_ORDER` (khác kỳ liền sau kỳ đã chốt gần nhất) |
| `GET /api/invoices?month=` | ADMIN (theo tháng), STUDENT (của mình) | | Danh sách kèm phòng, cách trả, lần báo đã chuyển gần nhất (`claimedAt`) |
| `GET /api/invoices/:id` | ADMIN, chủ hóa đơn | | Dòng tiền, lịch sử thanh toán, `payTo` (ngân hàng, tài khoản, số tiền, nội dung) chỉ cho chủ hóa đơn chưa trả. Không phải chủ: 404 |
| `POST /api/invoices/:id/events` | Chủ hóa đơn | `type`: `QR_OPENED`, `QR_CLOSED`, `TRANSFER_CLAIMED` | 204. Không đổi trạng thái hóa đơn. Hóa đơn đã trả: 409 `ALREADY_PAID` |
| `POST /api/invoices/:id/cash-payment` | ADMIN | | 204. Đã trả: 409 `ALREADY_PAID` |
| `GET /api/bank-transactions?status=` | ADMIN | `REVIEW` (mặc định), `MATCHED`, `CLOSED` | Giao dịch kèm mã hóa đơn gợi ý (bỏ dấu gạch, khoảng trắng trong nội dung rồi tìm mã) |
| `POST /api/bank-transactions/:id/match` | ADMIN | `invoiceCode`, `note` (3-300 ký tự) | 204. 409 `TRANSACTION_CLOSED`, `ALREADY_PAID`, `AMOUNT_MISMATCH` |
| `POST /api/bank-transactions/:id/close` | ADMIN | `note` | 204. Dùng cho chuyển thừa, chuyển nhầm. Đã xử lý: 409 `TRANSACTION_CLOSED` |
| `GET /api/bank-transactions/:id/events` | ADMIN | | Lịch sử của một giao dịch, kể cả trước khi ghép |

Chốt kỳ ghi chỉ số, hóa đơn, dòng tiền, sự kiện `ISSUED` và thông báo trong một lần ghi. Mã hóa đơn có dạng `KTX{YYYYMM}{NNN}`, không có dấu gạch, hạn trả ngày 15 tháng sau. Mọi bước thanh toán ghi vào `payment_events` cùng lần ghi với chính bước đó.
