# Cloudflare · Giai đoạn 1

Một Worker phục vụ React Router từ `frontend/dist` cho cả hai vai trò và chuyển `/api/*` đến Express (`backend/src/app.ts`).

## Kiểm tra local

1. Chạy `corepack pnpm install --frozen-lockfile`, `corepack pnpm build` và `corepack pnpm test`.
2. Từ thư mục gốc chạy `npx wrangler@4.162.0 d1 migrations apply DB --local`, sau đó `corepack pnpm dev` (Worker cổng 8787, giao diện cổng 5173).
3. Kiểm tra `/api/health` trả 200. Khi chưa có phiên ứng dụng, `/api/auth/me` và `/api/rooms` phải trả 401. Bản local không có nút bỏ qua xác thực.

## Trước khi đưa lên tài khoản cá nhân

- Mỗi Worker có D1 riêng. Chỉ tạo dữ liệu thử trên staging. Cấp vai trò ADMIN cho các tài khoản đã xác minh. Migration đầu chỉ tạo 5 trong [16 bảng](ERD.md).
- Chạy từng migration trên staging trước production. Migration 0004 dựng lại bảng `payments` và `invoice_items`; xuất bản sao D1 (`wrangler d1 export`) trước khi chạy trên production. Tạo Web Client Google riêng cho từng môi trường, khai báo đúng JavaScript origin. Đặt GOOGLE_CLIENT_ID trong GitHub Environment staging hoặc main. APP_ORIGIN được khai báo trong wrangler.jsonc. Khi thiếu Client ID, CI staging chỉ tải phiên bản lên mà không chuyển lưu lượng. Không lưu Client Secret trong giao diện.
- Kiểm tra đăng nhập thật, tài khoản bị khóa, phân quyền, tải lại và đăng xuất trên staging. Chỉ sau khi đạt mới áp dụng migration, phát hành main và bỏ Access ở production.
- Kiểm tra tạo phòng, tải lại và thử mã trùng. Luồng sửa chữa vẫn là bản mô phỏng. Webhook [SePay](SEPAY.md) nằm ngoài phiên người dùng và xác minh chữ ký trước khi ghi tiền. QR thanh toán cần `SEPAY_BANK` (mã ngân hàng theo SePay) và `SEPAY_ACCOUNT`; thiếu một trong hai thì sinh viên chỉ thấy hướng dẫn nộp tiền mặt.

[Express Workers](https://developers.cloudflare.com/workers/tutorials/deploy-an-express-app/) · [Xác minh JWT](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token)

## Phạm vi D1 so với ERD

Migration đầu tạo `users`, `students`, `buildings`, `rooms` và `beds`. Migration 0002 bổ sung phân khu, giới tính, khoa và mười bảng nghiệp vụ. Migration 0003 thêm phiên đăng nhập Google. Migration 0004 thêm thu tiền mặt, dòng bồi thường trên hóa đơn và người thân liên hệ của sinh viên. Migration 0005 thêm ngày nộp đơn và giới hạn một đơn còn hiệu lực cho mỗi sinh viên trong một kỳ; nếu D1 đã có hai đơn chờ hoặc đã duyệt cùng kỳ của một sinh viên thì migration dừng, cần xử lý dữ liệu trước. API phòng đếm các lần lưu trú đang hoạt động. Migration 0008 thêm `payment_events`, nhật ký từng bước thanh toán; bảng chỉ cho thêm dòng, không cho sửa hay xóa.

Mười bảng còn lại gồm `registrations`, `stays`, `utility_rates`, `utility_readings`, `invoices`, `invoice_items`, `bank_transactions`, `payments`, `maintenance_requests` và `notifications`. Chưa dùng dữ liệu mô phỏng để nghiệm thu các nghiệp vụ này.

## Tách môi trường

Bản chính phục vụ `frontend/dist` từ lệnh build mặc định. Các màn hình chưa kết nối dữ liệu hiện thông báo chờ tích hợp. Tạo tòa theo danh mục thực tế trước khi thêm phòng.

Staging dùng `corepack pnpm --filter frontend build:staging` và `frontend/dist-staging`. Cả hai môi trường đều yêu cầu phiên ứng dụng trước khi mở ứng dụng. Chỉ staging được dùng dữ liệu mô phỏng sau khi quản lý đăng nhập. Mỗi bản phải được build từ đúng commit trên nhánh remote tương ứng.

| Môi trường | Worker và D1 | Tham số Wrangler |
|---|---|---|
| Chính | opossibim | `--env=""` |
| Thử nghiệm | opossibim-staging | `--env staging` |

Chạy `npx wrangler@4.162.0 d1 migrations apply DB --remote` rồi `npx wrangler@4.162.0 deploy` với cùng tham số môi trường. Kiểm tra cấu hình Google của đúng hostname.

## Vận hành

GitHub Actions triển khai sau khi kiểm tra thành công trên nhánh tương ứng. Bật Worker Logs ở cả hai môi trường. Thay token Editor trước 16/03/2027. Áp dụng migration D1 riêng trước khi phát hành mã phụ thuộc schema mới. Chỉ dùng backend/seed-staging.sql trên opossibim-staging.
