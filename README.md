# Opossibim · Quản lý ký túc xá

Một ứng dụng React phục vụ ban quản lý, sinh viên và kỹ thuật viên. Cloudflare Workers phân phối giao diện và chạy Express tại `/api`. Worker xác minh phiên Google lưu trong D1 và đọc vai trò trong D1.

## Chạy thử

Dùng Node.js 24 và phiên bản pnpm trong `package.json`. Xem [hướng dẫn chạy Worker và tạo D1 cục bộ](docs/DEPLOYMENT.md). Khi chưa xác thực, trang đăng nhập cho phép thử lại hoặc đổi tài khoản. Bản triển khai không có tài khoản mẫu.

## Phạm vi

- Worker cung cấp kiểm tra tình trạng dịch vụ, hồ sơ phiên đăng nhập và chức năng xem, tạo phòng cho ban quản lý.
- Các màn hình lưu trú, hóa đơn và sửa chữa đang ở mức mô phỏng. Xem [kế hoạch 9 tuần](docs/MASTER_PLAN.md) và [nhật ký tiến độ](docs/NHAT_KY_TIEN_DO.md).
- `admin/` và máy chủ PostgreSQL cũ được giữ để đối chiếu. Lệnh `pnpm dev` chạy bộ ứng dụng cũ, không dùng để kiểm thử xác thực Google.

[Tổng quan](docs/TONG_QUAN.md) · [Nghiệp vụ](docs/LUONG_NGHIEP_VU.md) · [ERD](docs/ERD.md) · [API](docs/API_CONTRACT.md) · [SePay](docs/SEPAY.md)
