# Cloudflare · Giai đoạn 1

Một Worker phục vụ React Router từ `frontend/dist` cho cả ba vai trò và chuyển `/api/*` đến Express. Ứng dụng `admin/` riêng và API mật khẩu PostgreSQL cũ không nằm trong bản Worker.

## Kiểm tra local

1. Chạy `corepack pnpm install --frozen-lockfile`, `corepack pnpm --filter backend db:generate` và `corepack pnpm -r build`.
2. Từ thư mục gốc chạy `npx wrangler@4.162.0 d1 migrations apply DB --local`, sau đó `npx wrangler@4.162.0 dev --local`.
3. Kiểm tra `/api/health` trả 200. Khi chưa có phiên Access, `/api/auth/me` và `/api/rooms` phải trả 401. Bản local không có nút bỏ qua xác thực.

## Trước khi đưa lên tài khoản cá nhân

- Mỗi Worker có D1 riêng. Chỉ tạo dữ liệu thử trên staging. Cấp vai trò ADMIN, TECHNICIAN cho các tài khoản đã xác minh. Migration đầu chỉ tạo 5 trong [15 bảng](ERD.md).
- Bật Cloudflare Access OTP cho hostname ứng dụng, giới hạn danh sách email. Đặt `ACCESS_ISSUER` dạng https://team.cloudflareaccess.com, không có dấu / cuối, và `ACCESS_AUD` đúng ứng dụng. Kiểm tra đăng xuất, tài khoản khóa và ba vai trò bằng phiên thật.
- Kiểm tra tạo phòng, tải lại và thử mã trùng. Các luồng lưu trú, phát hành hóa đơn và sửa chữa vẫn là bản mô phỏng. Khi triển khai [SePay](SEPAY.md), tách riêng webhook khỏi OTP và xác minh chữ ký trước khi ghi tiền.

[Express Workers](https://developers.cloudflare.com/workers/tutorials/deploy-an-express-app/) · [Xác minh JWT](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/)

## Phạm vi D1 so với ERD

Migration đầu tạo `users`, `students`, `buildings`, `rooms` và `beds`. Migration 0002 bổ sung phân khu, giới tính, khoa và mười bảng nghiệp vụ. API phòng đếm các lần lưu trú đang hoạt động.

Mười bảng còn lại gồm `registrations`, `stays`, `utility_rates`, `utility_readings`, `invoices`, `invoice_items`, `bank_transactions`, `payments`, `maintenance_requests` và `notifications`. Chưa dùng dữ liệu mô phỏng để nghiệm thu các nghiệp vụ này.

## Tách môi trường

Bản chính phục vụ `frontend/dist` từ lệnh build mặc định. Các màn hình chưa kết nối dữ liệu hiện thông báo chờ tích hợp. Tạo tòa theo danh mục thực tế trước khi thêm phòng.

Staging dùng `corepack pnpm --filter frontend build:staging` và `frontend/dist-staging`. Cả hai môi trường đều yêu cầu phiên Access trước khi mở ứng dụng. Chỉ staging được dùng dữ liệu mô phỏng sau khi quản lý đăng nhập. Mỗi bản phải được build từ đúng commit trên nhánh remote tương ứng.

| Môi trường | Worker và D1 | Tham số Wrangler |
|---|---|---|
| Chính | opossibim | `--env=""` |
| Thử nghiệm | opossibim-staging | `--env staging` |

Chạy `npx wrangler@4.162.0 d1 migrations apply DB --remote` rồi `npx wrangler@4.162.0 deploy` với cùng tham số môi trường. Cấu hình Access riêng cho từng hostname.

## Vận hành

GitHub Actions triển khai sau khi kiểm tra thành công trên nhánh tương ứng. Bật Worker Logs ở cả hai môi trường. Thay token Editor trước 16/03/2027. Áp dụng migration D1 riêng trước khi phát hành mã phụ thuộc schema mới. Chỉ dùng backend/seed-staging.sql trên opossibim-staging.
