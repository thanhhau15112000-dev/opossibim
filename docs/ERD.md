# SƠ ĐỒ ERD & THIẾT KẾ CƠ SỞ DỮ LIỆU — OPOSSIBIM (PostgreSQL + Prisma)

> Tài liệu đặc tả mô hình dữ liệu quan hệ gồm **10 bảng lõi** cho Hệ thống Quản lý Ký túc xá Opossibim, đối chiếu đầy đủ với `docs/MASTER_PLAN.md` và 10 ràng buộc dữ liệu / Edge Cases trong `docs/LUONG_NGHIEP_VU.md`.

---

## 1. Sơ đồ quan hệ thực thể (Mermaid ERD)

```mermaid
erDiagram
    USERS ||--o| STUDENTS : "1-1 (role = STUDENT)"
    USERS ||--o{ REGISTRATIONS : "duyet_don (reviewed_by_id)"
    USERS ||--o{ MAINTENANCE_REQUESTS : "bao_hong (reporter_id)"
    USERS ||--o{ MAINTENANCE_REQUESTS : "xu_ly (assigned_technician_id)"
    USERS ||--o{ NOTIFICATIONS : "nhan_thong_bao"

    BUILDINGS ||--o{ ROOMS : "chua"
    BUILDINGS ||--o{ REGISTRATIONS : "dang_ky_vao"
    ROOMS ||--o{ BEDS : "co"
    ROOMS ||--o{ STAYS : "luu_tru_tai"
    ROOMS ||--o{ MAINTENANCE_REQUESTS : "su_co_tai"

    STUDENTS ||--o{ REGISTRATIONS : "gui_don"
    STUDENTS ||--o{ STAYS : "lich_su_luu_tru"
    STUDENTS ||--o{ INVOICES : "cong_no"

    BEDS ||--o{ STAYS : "xep_giuong"
    REGISTRATIONS ||--o| STAYS : "tao_hop_dong"
    STAYS ||--o{ INVOICES : "phat_hanh_hoa_don"

    USERS {
        uuid id PK
        string email UK
        string password_hash
        string full_name
        string phone
        enum role "ADMIN | TECHNICIAN | STUDENT"
        boolean is_active
        timestamp created_at
        timestamp updated_at
    }

    STUDENTS {
        uuid id PK
        uuid user_id FK,UK
        string student_code UK
        enum gender "MALE | FEMALE | OTHER"
        date date_of_birth
        string faculty
        string class_name
        string citizen_id UK
        string hometown
        string emergency_contact
        enum status "ACTIVE | LOCKED | GRADUATED"
        timestamp created_at
        timestamp updated_at
    }

    BUILDINGS {
        uuid id PK
        string code UK
        string name
        enum gender_type "MALE | FEMALE | MIXED"
        int total_floors
        string description
        boolean is_active
        timestamp created_at
        timestamp updated_at
    }

    ROOMS {
        uuid id PK
        uuid building_id FK
        string room_code "UK with building_id"
        int floor
        enum room_type "STANDARD_4 | STANDARD_6 | STANDARD_8 | SERVICE_2"
        int capacity
        decimal monthly_price
        enum status "AVAILABLE | FULL | MAINTENANCE"
        timestamp created_at
        timestamp updated_at
    }

    BEDS {
        uuid id PK
        uuid room_id FK
        string bed_code "UK with room_id"
        enum status "AVAILABLE | OCCUPIED | MAINTENANCE"
        string notes
        timestamp created_at
        timestamp updated_at
    }

    REGISTRATIONS {
        uuid id PK
        uuid student_id FK
        uuid building_id FK
        enum desired_room_type
        string semester
        string note
        enum status "PENDING | APPROVED | REJECTED"
        string reject_reason
        uuid reviewed_by_id FK
        timestamp reviewed_at
        timestamp created_at
        timestamp updated_at
    }

    STAYS {
        uuid id PK
        uuid student_id FK
        uuid room_id FK
        uuid bed_id FK
        uuid registration_id FK,UK
        enum status "ACTIVE | TRANSFERRED | COMPLETED"
        timestamp check_in_date
        timestamp check_out_date
        string transfer_reason
        timestamp created_at
        timestamp updated_at
    }

    INVOICES {
        uuid id PK
        string invoice_code UK
        uuid stay_id FK
        uuid student_id FK
        string billing_period "UK with stay_id (YYYY-MM)"
        decimal room_fee
        int electric_old
        int electric_new
        decimal electric_unit_price
        int water_old
        int water_new
        decimal water_unit_price
        decimal electric_fee
        decimal water_fee
        decimal total_amount
        decimal paid_amount
        enum status "UNPAID | PARTIAL | PAID"
        timestamp due_date
        timestamp paid_at
        string note
        timestamp created_at
        timestamp updated_at
    }

    MAINTENANCE_REQUESTS {
        uuid id PK
        uuid room_id FK
        uuid reporter_id FK
        uuid assigned_technician_id FK
        string title
        string equipment
        string description
        enum priority "LOW | MEDIUM | HIGH | URGENT"
        enum status "NEW | ASSIGNED | IN_PROGRESS | COMPLETED"
        string resolution_note
        timestamp assigned_at
        timestamp completed_at
        timestamp created_at
        timestamp updated_at
    }

    NOTIFICATIONS {
        uuid id PK
        uuid user_id FK
        enum type "REGISTRATION | INVOICE | MAINTENANCE | SYSTEM"
        string title
        string message
        string reference_id
        boolean is_read
        timestamp read_at
        timestamp created_at
    }
```

---

## 2. Danh sách 10 bảng lõi & Quy tắc toàn vẹn dữ liệu

| STT | Tên bảng (PostgreSQL) | Model Prisma | Vai trò chính |
| :-: | :--- | :--- | :--- |
| 1 | `users` | `User` | Tài khoản đăng nhập cho cả 3 vai trò (`ADMIN`, `TECHNICIAN`, `STUDENT`) |
| 2 | `students` | `Student` | Hồ sơ sinh viên nội trú gắn 1-1 với tài khoản `STUDENT` |
| 3 | `buildings` | `Building` | Danh mục tòa nhà KTX |
| 4 | `rooms` | `Room` | Danh mục phòng, sức chứa, đơn giá phòng/tháng |
| 5 | `beds` | `Bed` | Danh mục giường thuộc từng phòng và trạng thái (`AVAILABLE`, `OCCUPIED`, `MAINTENANCE`) |
| 6 | `registrations` | `Registration` | Đơn đăng ký nội trú của sinh viên và kết quả xét duyệt |
| 7 | `stays` | `Stay` | Hợp đồng lưu trú hiện hành & lịch sử nhận/chuyển/trả phòng |
| 8 | `invoices` | `Invoice` | Hóa đơn kỳ/tháng (tiền phòng + điện nước) và tiến độ công nợ |
| 9 | `maintenance_requests` | `MaintenanceRequest` | Phiếu báo hỏng thiết bị và luồng xử lý của kỹ thuật viên |
| 10 | `notifications` | `Notification` | Thông báo trong ứng dụng (in-app) theo từng người dùng |

---

## 3. Ràng buộc cấp Database & Service cho 10 Edge Cases

| Edge Case | Ràng buộc tại PostgreSQL | Kiểm tra tại Backend Service |
| :--- | :--- | :--- |
| **#1 Trùng email / mã SV** | `UNIQUE(users.email)`, `UNIQUE(students.student_code)`, `UNIQUE(students.citizen_id)` | Kiểm tra trước khi tạo/cập nhật, map lỗi Prisma `P2002` -> HTTP `409` |
| **#2 Trùng mã phòng trong tòa** | `UNIQUE(rooms.building_id, rooms.room_code)` | Kiểm tra cùng tòa trước khi tạo/sửa -> HTTP `409` |
| **#3 Xếp 2 SV vào 1 giường** | Partial Unique Index: `ux_stays_active_bed` (`stays(bed_id) WHERE status = 'ACTIVE'`) & `ux_stays_active_student` (`stays(student_id) WHERE status = 'ACTIVE'`) | Chạy trong `prisma.$transaction()`, kiểm tra `bed.status === 'AVAILABLE'` |
| **#4 Phòng đầy / giường bảo trì** | Khóa ngoại + trạng thái `BedStatus`, `RoomStatus` | Kiểm tra `occupiedBeds < room.capacity` và `bed.status === 'AVAILABLE'` -> HTTP `400` |
| **#5 Chỉ số điện/nước mới < cũ** | Check Constraint: `electric_new >= electric_old AND water_new >= water_old` | Validate Zod & Service -> HTTP `400` |
| **#6 Trả phòng khi còn nợ** | — | Tính tổng `totalAmount - paidAmount` của mọi hóa đơn thuộc `studentId`; nếu `> 0` chặn trả phòng -> HTTP `400` |
| **#7 Từ chối đơn không có lý do** | Check Constraint: `status <> 'REJECTED' OR (reject_reason IS NOT NULL AND length(trim(reject_reason)) > 0)` | Validate Zod bắt buộc `rejectReason` khi `status === 'REJECTED'` -> HTTP `400` |
| **#8 Truy cập vượt quyền / sửa ID** | — | Middleware `authenticateJWT` -> `requireRole(...)` -> `assertOwnership(...)` -> HTTP `403` |
| **#9 Token sai / hết hạn** | — | Middleware `authenticateJWT` -> HTTP `401` |
| **#10 Thanh toán âm / vượt công nợ** | Check Constraint: `paid_amount >= 0 AND paid_amount <= total_amount` | Validate `0 < amount <= (totalAmount - paidAmount)` -> HTTP `400` |

> Các **Partial Unique Index** và **CHECK Constraint** nâng cao được đặt tại file SQL bổ sung: `backend/prisma/sql/constraints.sql` (chạy tự động sau khi `prisma db push` / `prisma migrate`).
