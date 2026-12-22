# ERD · 16 bảng quản lý nội trú

Schema chạy thật nằm trong [migration D1](../backend/d1). Sơ đồ ghi các trường nghiệp vụ chính, khóa chính (PK), khóa ngoại (FK) và giá trị duy nhất (UK).

```mermaid
erDiagram
    users ||--o{ sessions : user_id
    users ||--o| students : user_id
    buildings ||--o{ rooms : building_id
    rooms ||--o{ beds : room_id
    students ||--o{ registrations : student_id
    buildings ||--o{ registrations : building_id
    users o|--o{ registrations : reviewed_by_id
    registrations ||--o{ stays : registration_id
    students ||--o{ stays : student_id
    beds ||--o{ stays : bed_id
    users ||--o{ utility_rates : created_by_id
    rooms ||--o{ utility_readings : room_id
    utility_rates ||--o{ utility_readings : rate_id
    users ||--o{ utility_readings : recorded_by_id
    students ||--o{ invoices : student_id
    invoices ||--|{ invoice_items : invoice_id
    stays ||--o{ invoice_items : stay_id
    utility_readings o|--o{ invoice_items : reading_id
    users o|--o{ bank_transactions : reviewed_by_id
    invoices ||--o| payments : invoice_id
    bank_transactions |o--o| payments : transaction_id
    users o|--o{ payments : recorded_by_id
    invoices o|--o{ payment_events : invoice_id
    bank_transactions o|--o{ payment_events : transaction_id
    users o|--o{ payment_events : actor_id
    rooms ||--o{ maintenance_requests : room_id
    users ||--o{ maintenance_requests : reporter_id
    users o|--o{ maintenance_requests : assigned_technician_id
    users ||--o{ notifications : user_id
    users {
        uuid id PK
        string email UK
        string google_sub UK "nullable"
        string avatar_url "nullable"
        datetime last_login_at "nullable"
        string full_name
        string role "ADMIN | STUDENT"
        bool is_active
    }
    sessions {
        string id PK "SHA-256"
        uuid user_id FK
        int created_at
        int expires_at
    }
    students {
        uuid id PK
        uuid user_id FK, UK
        string student_code UK
        string gender
        string faculty
        string emergency_name "nullable"
        string emergency_phone "nullable"
    }
    buildings {
        uuid id PK
        string code UK
        string name
        string gender_type
        bool is_active
    }
    rooms {
        uuid id PK
        uuid building_id FK
        int floor
        string gender_type "MALE hoặc FEMALE, bắt buộc khi tòa MIXED"
        string room_code
        string room_type
        int capacity
        decimal monthly_price
        bool maintenance
    }
    beds {
        uuid id PK
        uuid room_id FK
        string bed_code
        bool maintenance
    }
    registrations {
        uuid id PK
        uuid student_id FK
        uuid building_id FK
        string desired_room_type
        string semester
        string priority_group "NONE, POLICY, POOR, ETHNIC_REMOTE, ORPHAN_DISABLED"
        string note "nullable, tối đa 300 ký tự"
        datetime submitted_at
        string status
        uuid reviewed_by_id FK "nullable"
        datetime reviewed_at "nullable"
        string reject_reason "nullable"
        string review_note "nullable, ghi chú khi duyệt"
    }
    stays {
        uuid id PK
        uuid registration_id FK
        uuid student_id FK
        uuid bed_id FK
        date check_in
        date check_out "nullable"
        decimal monthly_price
        string status
        string transfer_reason "nullable"
        datetime handover_at "nullable"
    }
    utility_rates {
        uuid id PK
        date effective_from UK
        decimal electric_price
        decimal water_price
        uuid created_by_id FK
    }
    utility_readings {
        uuid id PK
        uuid room_id FK
        uuid rate_id FK
        uuid recorded_by_id FK
        date period_start
        date period_end
        decimal electric_old
        decimal electric_new
        decimal water_old
        decimal water_new
    }
    invoices {
        uuid id PK
        uuid student_id FK
        string invoice_code UK
        date billing_month
        date due_date
        decimal total_amount
        string status
    }
    invoice_items {
        uuid id PK
        uuid invoice_id FK
        uuid stay_id FK
        uuid reading_id FK "nullable"
        string kind "ROOM, ELECTRICITY, WATER, DAMAGE"
        date period_start
        date period_end
        int resident_days "nullable, trống với DAMAGE"
        int total_resident_days "nullable"
        decimal amount
        string note "bắt buộc với DAMAGE"
    }
    bank_transactions {
        uuid id PK
        string sepay_id UK
        datetime received_at
        string account_number
        string description
        decimal amount
        string status
        uuid reviewed_by_id FK "nullable"
        datetime reviewed_at "nullable"
        string review_note "nullable"
    }
    payments {
        uuid id PK
        uuid invoice_id FK, UK
        string method "BANK hoặc CASH"
        uuid transaction_id FK, UK "nullable, bắt buộc với BANK"
        uuid recorded_by_id FK "nullable, bắt buộc với CASH"
        datetime confirmed_at
    }
    payment_events {
        uuid id PK
        uuid invoice_id FK "nullable"
        uuid transaction_id FK "nullable, cần ít nhất một trong hai"
        uuid actor_id FK "nullable, trống với bước của SePay"
        string type "ISSUED | QR_OPENED | QR_CLOSED | TRANSFER_CLAIMED | BANK_RECEIVED | BANK_MATCHED | BANK_REVIEW | MANUAL_MATCHED | REVIEW_CLOSED | CASH_RECORDED"
        string note "nullable"
        datetime created_at
    }
    maintenance_requests {
        uuid id PK
        uuid room_id FK
        uuid reporter_id FK
        bool shared_with_room "default true"
        uuid assigned_technician_id FK "nullable"
        string title
        string description
        string status "NEW | IN_PROGRESS | COMPLETED | CANCELLED"
        string resolution_note "nullable"
        string cancel_reason "nullable"
        datetime completed_at "nullable"
    }
    notifications {
        uuid id PK
        uuid user_id FK
        string type
        string message
        string note "nullable, ghi chú của người gửi"
        string reference "nullable"
        datetime created_at
        datetime read_at "nullable"
    }
```

## Ràng buộc khi triển khai

- **Phiên đăng nhập.** Một tài khoản có thể có nhiều phiên. D1 chỉ lưu mã băm của khóa phiên. Mỗi phiên hết hạn sau 8 giờ. Đăng xuất xóa phiên hiện tại. Mọi yêu cầu kiểm tra trạng thái và vai trò mới nhất của tài khoản. Chỉ có hai vai trò ADMIN và STUDENT; trigger của migration 0007 từ chối vai trò khác.

- **Phân khu.** Phòng kế thừa khu nam hoặc nữ của tòa. Tòa hỗn hợp phân khu theo phòng. Kiểm tra khu với hồ sơ khi nhận và chuyển phòng. Không đổi khu nếu mâu thuẫn với người đang ở.
- **Tra cứu.** Từ mã sinh viên hoặc họ tên, tìm lần ở đang hiệu lực rồi nối giường, phòng và tòa. Không lưu thêm địa chỉ phòng hiện tại trong hồ sơ sinh viên.
- **Chỗ ở.** Mã phòng duy nhất trong tòa, mã giường duy nhất trong phòng. Số giường không vượt sức chứa. Giường đã có lịch sử không đổi phòng. Phòng hoặc giường bảo trì không nhận người mới.
- **Lưu trú.** Đơn đã duyệt thuộc đúng sinh viên. Một đơn có thể có nhiều lần ở. Các khoảng ở của cùng sinh viên hoặc cùng giường không chồng nhau. Chuyển giường trong một giao dịch, giữ giá tại ngày nhận từng giường. Suy ra giường có người và phòng đầy từ các lần ở đang hiệu lực.
- **Điện nước.** Một bảng giá chung cho mỗi ngày hiệu lực, giữ nguyên bản đã dùng. Các khoảng ghi của một phòng nối tiếp, không chồng nhau. Chốt khi hết tháng, đổi giá hoặc trả phòng. Chỉ số đầu bằng số cuối trước đó, số mới không giảm.
- **Hóa đơn.** Duy nhất theo sinh viên và tháng. Mỗi dòng thuộc lần ở của đúng sinh viên. Dòng tiền phòng không gắn chỉ số. Dòng điện hoặc nước phải gắn đúng lần ghi của phòng. Không lặp cùng khoản, lần ở và khoảng tính. Dòng bồi thường (`DAMAGE`) ghi vào hóa đơn cuối, mang ngày bàn giao và mô tả hư hỏng. Một ngày bàn giao có thể có nhiều dòng bồi thường. Tổng hóa đơn bằng tổng các dòng, lưu tiền theo đồng.
- **Thu tiền.** Mỗi hóa đơn có tối đa một khoản thu và luôn thu đủ. Khoản thu chuyển khoản (`BANK`) gắn đúng một giao dịch SePay chưa dùng, số tiền bằng toàn bộ hóa đơn. Khoản thu tiền mặt (`CASH`) không gắn giao dịch, phải ghi người thu. Ghi khoản thu và chuyển UNPAID sang PAID cùng lúc.
- **Sự cố.** Giữ phòng và người báo ban đầu khi sinh viên chuyển đi. Ban quản lý tự gọi thợ nên `assigned_technician_id` không còn dùng. Phiếu hoàn thành hoặc đã hủy phải có thời điểm đóng; ghi chú kết quả không bắt buộc, phiếu hủy phải có lý do. Schema 0002 vẫn bắt buộc `resolution_note` khi `COMPLETED` và chưa có `cancel_reason`, nên khi làm API bảo trì cần thêm migration cho hai điểm này. Thông báo thuộc người nhận, tra nguồn theo loại và mã tham chiếu.

[Quy trình](LUONG_NGHIEP_VU.md) · [Đối soát SePay](SEPAY.md)
