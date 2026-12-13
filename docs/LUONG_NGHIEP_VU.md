# THIẾT KẾ LUỒNG NGHIỆP VỤ — HỆ THỐNG QUẢN LÝ KÝ TÚC XÁ (OPOSSIBIM)

> Tài liệu đặc tả chi tiết luồng nghiệp vụ, ma trận phân quyền, vòng đời trạng thái và các quy tắc ràng buộc dữ liệu dựa trên **Copy of opossibim MASTER PLAN.xlsx** (sheet `TỔNG THỂ DỰ ÁN`).

---

## 1. Vai trò & Ma trận phân quyền (RBAC)

Hệ thống gồm **3 vai trò chính**:

1. **Ban quản lý KTX (`ADMIN`)**: Toàn quyền quản trị danh mục tòa/phòng/giường, quản lý hồ sơ sinh viên, duyệt đơn đăng ký nội trú, xếp/chuyển/trả phòng, lập hóa đơn & thu phí, tiếp nhận/phân công sự cố bảo trì và xem Dashboard vận hành.
2. **Nhân viên kỹ thuật (`TECHNICIAN`)**: Xem danh sách yêu cầu bảo trì được phân công, cập nhật trạng thái xử lý (`Đang xử lý` -> `Hoàn thành`) kèm ghi chú kết quả, cập nhật hồ sơ cá nhân và nhận thông báo phân công.
3. **Sinh viên nội trú (`STUDENT`)**: Đăng ký tài khoản/nộp đơn nội trú, xem Cổng sinh viên (phòng/giường đang ở, đơn đăng ký, hóa đơn & công nợ của riêng mình), gửi phiếu báo hỏng thiết bị cho phòng đang ở, cập nhật thông tin liên hệ và nhận thông báo.

### Ma trận phân quyền theo chức năng

| Module / Chức năng | Ban quản lý (`ADMIN`) | Kỹ thuật viên (`TECHNICIAN`) | Sinh viên (`STUDENT`) |
| :--- | :---: | :---: | :---: |
| Đăng ký / Đăng nhập / Đổi mật khẩu / Sửa SĐT-Email cá nhân | ✅ | ✅ | ✅ |
| Xem & đánh dấu đã đọc Thông báo của bản thân | ✅ | ✅ | ✅ |
| Quản lý hồ sơ sinh viên (Thêm / Sửa / Khóa / Tìm kiếm / Lọc) | ✅ | ❌ | Chỉ xem hồ sơ bản thân |
| Quản lý Tòa nhà, Phòng, Giường & Sơ đồ phòng | ✅ (CRUD) | Xem phòng liên quan sự cố | Xem tòa/loại phòng khi đăng ký & phòng đang ở |
| Gửi đơn đăng ký nội trú | ❌ | ❌ | ✅ |
| Duyệt / Từ chối đơn đăng ký nội trú | ✅ | ❌ | ❌ |
| Xếp giường / Nhận phòng / Chuyển phòng / Trả phòng | ✅ | ❌ | Chỉ xem lịch sử lưu trú của mình |
| Lập hóa đơn (phòng + điện nước) & Ghi nhận thanh toán | ✅ | ❌ | Chỉ xem hóa đơn của mình |
| Gửi phiếu báo hỏng thiết bị phòng ở | ✅ (tạo hộ nếu cần) | ❌ | ✅ (chỉ phòng mình đang ở) |
| Phân công Kỹ thuật viên xử lý sự cố | ✅ | ❌ | ❌ |
| Cập nhật tiến độ xử lý sự cố (`Đang xử lý` -> `Hoàn thành`) | ✅ | ✅ (chỉ phiếu được phân công) | ❌ |
| Dashboard thống kê vận hành KTX | ✅ | ❌ | ❌ |
| Cổng sinh viên (Trang tổng quan cá nhân) | ❌ | ❌ | ✅ |

> **Quy tắc bảo mật bắt buộc**:
> - Mọi API private phải đi qua Middleware xác thực JWT (`401 Unauthorized` nếu thiếu/hết hạn token).
> - Kiểm tra Role (`403 Forbidden` nếu vượt quyền) và kiểm tra quyền sở hữu tài nguyên (Ownership Check — sinh viên không được sửa `id` trên URL/API để xem hồ sơ, hóa đơn, đơn đăng ký của sinh viên khác).

---

## 2. Sơ đồ vòng đời nghiệp vụ tổng thể (End-to-End)

```mermaid
flowchart TD
    A["Sinh viên đăng ký / đăng nhập"] --> B["Nộp đơn đăng ký nội trú<br/>(Trạng thái: Chờ duyệt)"]
    B --> C{"Ban quản lý xét duyệt"}
    C -- "Từ chối (Bắt buộc nhập lý do)" --> D["Đơn: Từ chối<br/>+ Gửi thông báo cho SV"]
    C -- "Phê duyệt" --> E["Đơn: Đã duyệt<br/>+ Gửi thông báo cho SV"]
    E --> F["Xếp giường trống & Nhận phòng<br/>(Tạo Hợp đồng/Lưu trú Đang ở,<br/>Giường -> Đang có người ở)"]
    F --> G["Giai đoạn lưu trú tại KTX"]

    G --> H["Hàng tháng/kỳ: BQL lập hóa đơn<br/>(Phòng + Điện nước mới >= cũ)"]
    H --> H1["Gửi thông báo hóa đơn mới"]
    H1 --> H2["Ghi nhận thanh toán<br/>(Chưa đóng -> Một phần -> Đã đóng đủ)"]

    G --> I["SV gửi phiếu báo hỏng thiết bị<br/>(Trạng thái: Mới tạo)"]
    I --> I1["BQL tiếp nhận & phân công KTV"]
    I1 --> I2["KTV xử lý: Đang xử lý -> Hoàn thành<br/>(Kèm ghi chú kết quả)"]
    I2 --> I3["Gửi thông báo hoàn tất cho SV"]

    G --> J["Yêu cầu Chuyển phòng"]
    J --> J1["Chọn giường trống mới<br/>-> Mở lại giường cũ<br/>-> Khóa giường mới & Lưu lịch sử"]
    J1 --> G

    G --> K["Yêu cầu Trả phòng / Thanh lý"]
    K --> L{"Kiểm tra công nợ hóa đơn"}
    L -- "Còn công nợ chưa thanh toán" --> M["CHẶN trả phòng<br/>(Yêu cầu tất toán công nợ)"]
    L -- "Đã hết công nợ (= 0)" --> N["Kết thúc hợp đồng/lưu trú<br/>-> Mở lại giường Trống<br/>-> Lưu lịch sử lưu trú"]
```

---

## 3. Chi tiết các luồng nghiệp vụ cốt lõi

### Luồng 1: Xác thực, Điều hướng theo vai trò & Hồ sơ tài khoản

- **Tác nhân**: Tất cả vai trò (`ADMIN`, `TECHNICIAN`, `STUDENT`).
- **Luồng xử lý**:
  1. Người dùng truy cập trang Đăng nhập (hoặc Đăng ký đối với Sinh viên).
  2. Backend kiểm tra định dạng dữ liệu (email hợp lệ, mật khẩu đạt yêu cầu, không trùng email/mã SV).
  3. Đăng nhập thành công -> Backend cấp `JWT` chứa `{ userId, role }` và thông tin hồ sơ cơ bản.
  4. Frontend lưu phiên đăng nhập, tự động điều hướng theo vai trò:
     - `ADMIN` -> `/admin/dashboard`
     - `TECHNICIAN` -> `/technician/maintenance`
     - `STUDENT` -> `/student/portal`
  5. `ProtectedRoute` chặn mọi thao tác gõ trực tiếp URL thuộc vai trò khác (chuyển hướng về trang mặc định hoặc trang `403`).
  6. Tại trang **Hồ sơ tài khoản**, người dùng có thể xem thông tin cá nhân, cập nhật SĐT/email liên hệ (có kiểm tra trùng email & định dạng) và đổi mật khẩu (bắt buộc nhập đúng mật khẩu cũ).

---

### Luồng 2: Đăng ký nội trú & Duyệt đơn

- **Tác nhân**: Sinh viên (`STUDENT`), Ban quản lý (`ADMIN`).
- **Tiền điều kiện**: Sinh viên có tài khoản hoạt động, chưa có hợp đồng đang lưu trú và chưa có đơn nào đang ở trạng thái `Chờ duyệt`.
- **Vòng đời trạng thái đơn**:

```mermaid
stateDiagram-v2
    [*] --> ChoDuyet: SV nộp đơn (chọn Tòa / Loại phòng)
    ChoDuyet --> DaDuyet: BQL nhấn Duyệt
    ChoDuyet --> TuChoi: BQL nhấn Từ chối (bắt buộc có lý do)
    DaDuyet --> [*]: Chuyển sang Luồng 4 (Xếp giường)
    TuChoi --> [*]
```

- **Quy tắc nghiệp vụ**:
  - Sinh viên chọn **Tòa nhà** và **Loại phòng** mong muốn, nộp đơn online.
  - Ban quản lý xem danh sách đơn (lọc theo trạng thái `Chờ duyệt` / `Đã duyệt` / `Từ chối`).
  - Khi **Từ chối**, hệ thống **bắt buộc** nhập `lý do từ chối` (không cho phép để trống).
  - Ngay khi đơn chuyển trạng thái (`Đã duyệt` hoặc `Từ chối`), hệ thống tự động tạo **Thông báo trong ứng dụng** gửi tới tài khoản Sinh viên đó.

---

### Luồng 3: Quản lý danh mục Tòa nhà – Phòng – Giường & Sơ đồ trực quan

- **Tác nhân**: Ban quản lý (`ADMIN`).
- **Cấu trúc phân cấp**: `Tòa nhà (Building)` -> `Phòng (Room)` -> `Giường (Bed)`.
- **Trạng thái giường & Quy ước màu sắc trên sơ đồ phòng**:
  - `TRỐNG` (`AVAILABLE`) — **Màu xanh lá**: Có thể xếp sinh viên vào ở.
  - `ĐANG Ở` (`OCCUPIED`) — **Màu xanh dương / đỏ nhạt**: Đang có 1 sinh viên lưu trú, gắn với hợp đồng hiện hành.
  - `BẢO TRÌ` (`MAINTENANCE`) — **Màu vàng / cam**: Tạm khóa do hỏng hóc, không cho phép xếp sinh viên.
- **Quy tắc nghiệp vụ**:
  - Mã phòng phải là **duy nhất trong cùng một tòa nhà** (`UNIQUE(building_id, room_code)`).
  - Số lượng giường tạo ra không vượt quá **sức chứa (capacity)** của phòng.
  - Không cho phép xóa Tòa nhà / Phòng / Giường đang có sinh viên lưu trú (`OCCUPIED`).

---

### Luồng 4: Quản lý lưu trú (Nhận phòng – Chuyển phòng – Trả phòng)

- **Tác nhân**: Ban quản lý (`ADMIN`).

#### 4.1. Xếp giường & Nhận phòng (Check-in)
1. BQL chọn sinh viên có đơn `Đã duyệt` (hoặc hồ sơ sinh viên hợp lệ chưa đang ở phòng nào).
2. Chọn Tòa -> Phòng -> Giường đang ở trạng thái `AVAILABLE` (Trống).
3. Hệ thống thực hiện trong **1 giao dịch (Transaction)**:
   - Kiểm tra giường vẫn đang `AVAILABLE` và phòng chưa đầy sức chứa.
   - Kiểm tra sinh viên chưa có bản ghi lưu trú đang hoạt động (`ACTIVE`).
   - Tạo bản ghi `Hợp đồng / Lưu trú` (`status = ACTIVE`, `check_in_date`).
   - Cập nhật trạng thái giường -> `OCCUPIED`.
   - Sơ đồ phòng trên Frontend tự động đồng bộ trạng thái ngay lập tức.

#### 4.2. Chuyển phòng (Transfer)
1. BQL chọn sinh viên đang ở (`ACTIVE`) và chọn **Giường mới** đang ở trạng thái `AVAILABLE`.
2. Hệ thống thực hiện trong **1 giao dịch (Transaction)**:
   - Đóng bản ghi lưu trú cũ (`status = TRANSFERRED`, ghi nhận `end_date` và lý do chuyển) -> lưu lịch sử lưu trú.
   - Mở lại giường cũ -> `AVAILABLE`.
   - Tạo bản ghi lưu trú mới gắn với giường mới (`status = ACTIVE`).
   - Đổi trạng thái giường mới -> `OCCUPIED`.

#### 4.3. Trả phòng / Thanh lý (Check-out)
1. BQL chọn sinh viên cần trả phòng.
2. Hệ thống **bắt buộc kiểm tra công nợ**: tổng số tiền chưa thanh toán của tất cả hóa đơn thuộc sinh viên đó.
   - Nếu `công nợ > 0` -> **CHẶN thao tác trả phòng**, trả về lỗi `400` kèm danh sách hóa đơn còn nợ.
   - Nếu `công nợ == 0` -> Cho phép thanh lý:
     - Cập nhật bản ghi lưu trú -> `COMPLETED` (`check_out_date`).
     - Mở lại giường -> `AVAILABLE`.
     - Lưu toàn bộ lịch sử lưu trú để tra cứu sau này.

---

### Luồng 5: Quản lý khoản thu (Phí nội trú, Điện nước & Công nợ)

- **Tác nhân**: Ban quản lý (`ADMIN`), Sinh viên (`STUDENT` — chỉ xem).
- **Luồng lập hóa đơn theo kỳ/tháng**:
  1. BQL chọn kỳ thu (VD: `2027-01`) và chọn Phòng / Sinh viên đang lưu trú.
  2. Nhập chỉ số điện mới (`electric_new`) và chỉ số nước mới (`water_new`).
  3. Hệ thống kiểm tra ràng buộc:
     - `electric_new >= electric_old`
     - `water_new >= water_old`
     - Các đơn giá & số tiền phải là số không âm.
     - Không lập trùng 2 hóa đơn cùng một kỳ cho cùng một hợp đồng/sinh viên.
  4. Hệ thống tự động tính:
     - `Tiền điện = (electric_new - electric_old) × đơn giá điện`
     - `Tiền nước = (water_new - water_old) × đơn giá nước`
     - `Tổng tiền = Tiền phòng + Tiền điện + Tiền nước`
  5. Phát hành hóa đơn (`status = UNPAID`) -> **Tự động gửi thông báo** tới tài khoản Sinh viên liên quan.

- **Luồng ghi nhận thanh toán**:
  1. BQL nhập số tiền sinh viên đóng (`amount_paid > 0`, không vượt quá số tiền còn nợ).
  2. Hệ thống cập nhật `paid_amount` và tự động tính lại `remaining_debt = total_amount - paid_amount`:
     - `paid_amount == 0` -> `UNPAID` (Chưa thanh toán)
     - `0 < paid_amount < total_amount` -> `PARTIAL` (Đóng một phần)
     - `paid_amount == total_amount` -> `PAID` (Đã đóng đủ)
  3. BQL có thể lọc nhanh **Danh sách phòng/sinh viên còn nợ phí** (`UNPAID` hoặc `PARTIAL`).

---

### Luồng 6: Xử lý sự cố phòng ở / Yêu cầu bảo trì

- **Tác nhân**: Sinh viên (`STUDENT`), Ban quản lý (`ADMIN`), Kỹ thuật viên (`TECHNICIAN`).
- **Vòng đời trạng thái phiếu bảo trì**:

```mermaid
stateDiagram-v2
    [*] --> MoiTao: SV gửi phiếu báo hỏng thiết bị phòng đang ở
    MoiTao --> DaPhanCong: BQL tiếp nhận & phân công Kỹ thuật viên
    DaPhanCong --> DangXuLy: KTV bắt đầu sửa chữa
    DangXuLy --> HoanThanh: KTV hoàn tất + nhập ghi chú kết quả
    HoanThanh --> [*]: Hệ thống tự gửi thông báo cho SV
```

- **Quy tắc nghiệp vụ**:
  - Sinh viên chỉ được gửi phiếu báo hỏng cho **phòng mình đang lưu trú** (nhập tiêu đề, mô tả sự cố, thiết bị hỏng).
  - BQL tiếp nhận phiếu `Mới tạo` và gán cho một tài khoản có role `TECHNICIAN`.
  - Kỹ thuật viên chỉ thấy và chỉ được cập nhật trạng thái các phiếu **được phân công cho chính mình** (`Đang xử lý` -> `Hoàn thành` kèm `ghi chú kết quả`).
  - Khi phiếu chuyển sang `Hoàn thành`, hệ thống **tự động gửi thông báo** đến Sinh viên đã gửi yêu cầu.

---

### Luồng 7: Thông báo nghiệp vụ, Dashboard vận hành & Cổng sinh viên

#### 7.1. Thông báo trong ứng dụng (In-app Notification)
- Biểu tượng chuông trên thanh điều hướng hiển thị số lượng thông báo **chưa đọc**.
- Các sự kiện tự động sinh thông báo:
  1. Đơn đăng ký nội trú đổi trạng thái (`Đã duyệt` / `Từ chối`) -> gửi tới **Sinh viên**.
  2. Hóa đơn mới được phát hành -> gửi tới **Sinh viên**.
  3. Yêu cầu bảo trì được phân công -> gửi tới **Kỹ thuật viên**.
  4. Yêu cầu bảo trì chuyển sang `Hoàn thành` -> gửi tới **Sinh viên**.
- Người dùng bấm vào thông báo sẽ cập nhật trạng thái `chưa đọc` -> `đã đọc`.

#### 7.2. Dashboard vận hành (`ADMIN`)
Hiển thị thẻ thống kê nhanh và biểu đồ theo Tòa nhà / Kỳ:
- Tỷ lệ giường: `Trống` / `Đang ở` / `Đang bảo trì`.
- Số lượng **đơn đăng ký chờ duyệt**.
- Số lượng **sự cố bảo trì chưa xử lý** (`Mới tạo` + `Đang xử lý`).
- **Tổng công nợ** chưa thu theo tòa hoặc theo kỳ.

#### 7.3. Cổng sinh viên (`STUDENT`)
Trang tổng quan cá nhân gom đủ 4 khối thông tin:
1. Thông tin **Phòng / Giường** đang ở (tòa nhà, số phòng, mã giường, ngày nhận phòng).
2. Trạng thái **Đơn đăng ký nội trú** mới nhất.
3. Danh sách **Hóa đơn chưa thanh toán** & tổng công nợ hiện tại.
4. Nút lối tắt **Gửi báo hỏng nhanh** + danh sách phiếu bảo trì gần nhất.

---

## 4. Tổng hợp Ràng buộc dữ liệu & Edge Cases bắt buộc kiểm soát

Các tình huống sau **bắt buộc phải chặn ở cả tầng Backend lẫn Database** (phục vụ mục *Ràng buộc dữ liệu* GĐ1 và *Nghiệm thu Edge Cases* GĐ3):

| STT | Tình huống / Edge Case | Cách xử lý chuẩn | Mã lỗi HTTP |
| :-: | :--- | :--- | :-: |
| 1 | Trùng mã sinh viên (`student_code`) hoặc trùng `email` | Ràng buộc `UNIQUE` ở DB + kiểm tra ở Service trước khi tạo/sửa | `409` / `400` |
| 2 | Trùng mã phòng trong cùng một tòa nhà | Ràng buộc `UNIQUE(building_id, room_code)` | `409` / `400` |
| 3 | Xếp 2 sinh viên vào cùng 1 giường | Dùng Transaction + điều kiện giường phải `AVAILABLE` + unique active stay per bed | `409` / `400` |
| 4 | Xếp sinh viên vào phòng đã đầy sức chứa hoặc giường đang `MAINTENANCE` | Kiểm tra `occupied_beds < capacity` và `bed.status === 'AVAILABLE'` | `400` |
| 5 | Nhập chỉ số điện/nước mới nhỏ hơn chỉ số cũ | Validate `new_index >= old_index` ở cả Frontend form và Backend | `400` |
| 6 | Trả phòng khi sinh viên vẫn còn công nợ hóa đơn | Tính tổng `remaining_debt` của sinh viên; nếu `> 0` từ chối trả phòng | `400` |
| 7 | BQL từ chối đơn đăng ký nhưng bỏ trống lý do | Validate bắt buộc `reject_reason` không rỗng khi `status === 'REJECTED'` | `400` |
| 8 | Sinh viên cố truy cập API quản trị hoặc sửa ID xem dữ liệu SV khác | Middleware `requireRole` + kiểm tra `resource.studentId === req.user.studentId` | `403` |
| 9 | Token hết hạn hoặc không hợp lệ | Middleware `authenticateJWT` chặn và trả lỗi chuẩn | `401` |
| 10 | Ghi nhận thanh toán vượt quá số tiền còn nợ hoặc số âm | Validate `0 < amount <= remaining_debt` | `400` |
