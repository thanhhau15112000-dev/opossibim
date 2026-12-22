# THIẾT KẾ LUỒNG NGHIỆP VỤ — HỆ THỐNG QUẢN LÝ KÝ TÚC XÁ (OPOSSIBIM)

> [Thiết kế dữ liệu 16 bảng](ERD.md) · [Thanh toán một lần qua SePay](SEPAY.md)

---

## 1. Vai trò & Ma trận phân quyền (RBAC)

Hệ thống gồm **2 vai trò**:

1. **Ban quản lý KTX (`ADMIN`)**: Toàn quyền quản trị danh mục tòa/phòng/giường, quản lý hồ sơ sinh viên, duyệt đơn đăng ký nội trú, xếp/chuyển/trả phòng, lập hóa đơn & thu phí, tiếp nhận sự cố, tự liên hệ thợ sửa, cập nhật tiến độ phiếu bảo trì và xem Dashboard vận hành.
2. **Sinh viên nội trú (`STUDENT`)**: Đăng ký tài khoản/nộp đơn nội trú, xem Cổng sinh viên (phòng/giường đang ở, đơn đăng ký, hóa đơn & công nợ của riêng mình), gửi phiếu báo hỏng thiết bị cho phòng đang ở, cập nhật thông tin liên hệ và nhận thông báo.

### Ma trận phân quyền theo chức năng

| Module / Chức năng | Ban quản lý (`ADMIN`) | Sinh viên (`STUDENT`) |
| :--- | :---: | :---: |
| Đăng nhập bằng Google và xem hồ sơ cá nhân | ✅ | ✅ |
| Xem & đánh dấu đã đọc Thông báo của bản thân | ✅ | ✅ |
| Quản lý hồ sơ sinh viên (Thêm / Sửa / Khóa / Tìm kiếm / Lọc) | ✅ | Chỉ xem hồ sơ bản thân |
| Quản lý Tòa nhà, Phòng, Giường & Sơ đồ phòng | ✅ (CRUD) | Xem tòa/loại phòng khi đăng ký & phòng đang ở |
| Gửi đơn đăng ký nội trú | ❌ | ✅ |
| Duyệt / Từ chối đơn đăng ký nội trú | ✅ | ❌ |
| Xếp giường / Nhận phòng / Chuyển phòng / Trả phòng | ✅ | Chỉ xem lịch sử lưu trú của mình |
| Lập hóa đơn và thu phí | Phát hành, đối soát, ghi nhận tiền mặt | Xem và thanh toán hóa đơn cá nhân qua SePay |
| Gửi phiếu báo hỏng thiết bị phòng ở | ✅ (tạo hộ nếu cần) | ✅ (chỉ phòng mình đang ở) |
| Cập nhật tiến độ xử lý sự cố (`Đang xử lý` -> `Hoàn thành`) | ✅ | Xem tiến độ phiếu của mình |
| Dashboard thống kê vận hành KTX | ✅ | ❌ |
| Cổng sinh viên (Trang tổng quan cá nhân) | ❌ | ✅ |

> **Quy tắc bảo mật bắt buộc**:
> - Mọi API private phải đi qua Middleware xác thực phiên D1 (`401 Unauthorized` nếu thiếu/hết hạn phiên).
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
    H1 --> H2["Thanh toán đủ một lần qua QR SePay<br/>hoặc nộp tiền mặt tại văn phòng"]

    G --> I["SV gửi phiếu báo hỏng thiết bị<br/>(Trạng thái: Mới tạo)"]
    I --> I1["BQL tiếp nhận, gọi thợ sửa<br/>(Đang xử lý)"]
    I1 --> I2["Sửa xong: BQL chuyển Hoàn thành<br/>(Kèm ghi chú kết quả)"]
    I2 --> I3["Gửi thông báo hoàn tất cho SV"]

    G --> J["Yêu cầu Chuyển phòng"]
    J --> J1{"Giường mới còn trống và đúng khu?"}
    J1 -- "Không" --> G
    J1 -- "Có" --> J2["Cập nhật hai lần ở cùng lúc và thông báo cho sinh viên"]
    J2 --> G

    G --> K["Yêu cầu Trả phòng / Thanh lý"]
    K --> L{"Đã chốt phí, bàn giao và hết nợ?"}
    L -- "Chưa đủ điều kiện" --> M["Chờ hoàn tất thủ tục"]
    L -- "Đủ điều kiện" --> N["Kết thúc hợp đồng/lưu trú<br/>-> Mở lại giường Trống<br/>-> Lưu lịch sử lưu trú"]
```

---

## 3. Chi tiết các luồng nghiệp vụ cốt lõi

### Luồng 1: Xác thực, Điều hướng theo vai trò & Hồ sơ tài khoản

- **Tác nhân**: Cả hai vai trò (`ADMIN`, `STUDENT`).
- **Luồng xử lý**:
  1. Cả hai vai trò đăng nhập bằng Google. Worker xác minh chữ ký, nơi phát hành, ứng dụng nhận, hạn, email và mã ngẫu nhiên của lượt đăng nhập.
  2. Tra cứu bằng Google sub. Khi liên kết lần đầu, chỉ dùng email Gmail hoặc Google Workspace đã xác minh để nhận tài khoản cấp trước. Giữ nguyên vai trò hiện có. Người mới nhận STUDENT và cần đối chiếu mã sinh viên trước khi đăng ký nội trú.
  3. Giao diện lấy phiên qua `/api/auth/me` và điều hướng theo vai trò.
     - `ADMIN` -> `/admin/dashboard`
     - `STUDENT` -> `/student/portal`
  4. `ProtectedRoute` chặn mọi thao tác gõ trực tiếp URL thuộc vai trò khác (chuyển hướng về trang mặc định hoặc trang `403`).
  5. Email định danh chỉ đọc. Không lưu mật khẩu hoặc quyền truy cập trong trình duyệt.

---

### Luồng 2: Đăng ký nội trú & Duyệt đơn

- **Tác nhân**: Sinh viên (`STUDENT`), Ban quản lý (`ADMIN`).
- **Tiền điều kiện**: Sinh viên có tài khoản hoạt động và chưa có đơn nào đang ở trạng thái `Chờ duyệt`. Mỗi đơn gắn với một kỳ ở (`semester`).
- **Vòng đời trạng thái đơn**:

```mermaid
stateDiagram-v2
    [*] --> ChoDuyet: SV nộp đơn (chọn Tòa / Loại phòng)
    ChoDuyet --> DaDuyet: BQL nhấn Duyệt
    ChoDuyet --> TuChoi: BQL nhấn Từ chối (bắt buộc có lý do)
    DaDuyet --> [*]: Chuyển sang Luồng 4 (Xếp giường) hoặc giữ chỗ hiện tại nếu là đơn gia hạn
    TuChoi --> [*]
```

- **Quy tắc nghiệp vụ**:
  - Sinh viên hoàn thiện hồ sơ trước khi nộp đơn: mã sinh viên, giới tính, khoa, điện thoại và người thân liên hệ. Mã sinh viên và giới tính chỉ nhập một lần; nhập sai thì liên hệ Ban quản lý.
  - Sinh viên chọn **Kỳ ở**, **Tòa nhà** và **Loại phòng** mong muốn, nộp đơn online. Chỉ hiện tòa và loại phòng thuộc khu của sinh viên.
  - Mở đăng ký cho kỳ đang diễn ra và kỳ kế tiếp. Lịch kỳ: HK1 từ tháng 8 đến tháng 1, HK2 từ tháng 2 đến tháng 5, HK3 (hè) tháng 6 và 7.
  - Mỗi sinh viên chỉ có một đơn chờ duyệt, và mỗi kỳ chỉ một đơn chờ duyệt hoặc đã duyệt.
  - Đơn đã duyệt mà sinh viên chưa có chỗ ở chuyển sang danh sách **Chờ xếp giường** cho đến khi nhận phòng (Luồng 4.1).
  - Sinh viên đang ở muốn ở tiếp kỳ sau thì nộp **đơn gia hạn** cho kỳ mới. Đơn được duyệt thì giữ nguyên giường và lần ở hiện tại. Hết kỳ mà không gia hạn thì làm thủ tục trả phòng (mục 4.3).
  - Ban quản lý xem danh sách đơn (lọc theo trạng thái `Chờ duyệt` / `Đã duyệt` / `Từ chối`).
  - Khi **Từ chối**, hệ thống **bắt buộc** nhập `lý do từ chối` (không cho phép để trống).
  - Ngay khi đơn chuyển trạng thái (`Đã duyệt` hoặc `Từ chối`), hệ thống tự động tạo **Thông báo trong ứng dụng** gửi tới tài khoản Sinh viên đó.

---

### Luồng 3: Quản lý danh mục Tòa nhà – Phòng – Giường & Sơ đồ trực quan

- **Tác nhân**: Ban quản lý (`ADMIN`).
- **Cấu trúc phân cấp**: `Tòa nhà (Building)` -> `Phòng (Room)` -> `Giường (Bed)`.
- **Tình trạng giường & Quy ước màu sắc trên sơ đồ phòng** (suy ra từ lần ở đang hiệu lực và cờ bảo trì, không lưu thành cột riêng):
  - **Trống** — **Màu xanh lá**: Không có lần ở đang hiệu lực và không bảo trì. Có thể xếp sinh viên.
  - **Đang ở** — **Màu xanh dương**: Có 1 lần ở đang hiệu lực.
  - **Bảo trì** — **Màu vàng / cam**: Giường hoặc phòng đang bảo trì, không nhận người mới.
- **Quy tắc nghiệp vụ**:
  - Mã phòng phải là **duy nhất trong cùng một tòa nhà** (`UNIQUE(building_id, room_code)`).
  - Số lượng giường tạo ra không vượt quá **sức chứa (capacity)** của phòng.
  - Không cho phép xóa Tòa nhà / Phòng / Giường đang có sinh viên lưu trú.

---

#### 3.1. Phân khu và sơ đồ phòng

Ban quản lý chọn khu nam hoặc nữ cho từng tòa. Với tòa hỗn hợp, mỗi phòng thuộc một khu. Khi đăng ký, sinh viên chỉ thấy lựa chọn phù hợp. Khi nhận hoặc chuyển phòng, hệ thống kiểm tra lại khu. Nếu hồ sơ chưa đủ thông tin để xác định khu, quản lý xác minh trước khi xếp chỗ.

Sơ đồ cho phép lọc theo tòa, tầng, khu và trạng thái. Mỗi phòng hiển thị số người ở, số giường bảo trì và số chỗ có thể nhận thêm. Mở phòng để xem từng giường và sinh viên đang ở.

| Trạng thái phòng | Điều kiện xét theo thứ tự |
|---|---|
| Bảo trì (`MAINTENANCE`) | Phòng đang bảo trì, hoặc mọi giường chưa có người đều đang bảo trì. Vẫn hiển thị người đang ở. |
| Đầy (`FULL`) | Tất cả giường đã có người ở. |
| Còn chỗ (`AVAILABLE`) | Còn ít nhất một giường trống không bảo trì. |

Tòa ngừng hoạt động không hiện trên sơ đồ. Khi tạo phòng, hệ thống tạo luôn đủ giường theo sức chứa.

Chỉ đếm giường đã tạo, chưa có người và không bảo trì trong phòng đang nhận người. Giường có người nhưng cần sửa vẫn ghi nhận người ở và hiển thị cảnh báo bảo trì.

#### 3.2. Tra cứu nơi ở

Ban quản lý nhập mã sinh viên hoặc một phần họ tên. Nếu trùng tên, đối chiếu mã sinh viên và khoa. Kết quả hiển thị tòa, tầng, phòng, giường và ngày nhận chỗ. Chọn kết quả để mở đúng giường trên sơ đồ. Hồ sơ không có lần ở đang hiệu lực hiển thị “Không lưu trú”. Phân biệt với “Không tìm thấy hồ sơ”.

### Luồng 4: Quản lý lưu trú (Nhận phòng – Chuyển phòng – Trả phòng)

- **Tác nhân**: Ban quản lý (`ADMIN`).

#### 4.1. Xếp giường & Nhận phòng (Check-in)
1. BQL chọn sinh viên có đơn đã duyệt. Duyệt đơn chưa giữ giường.
2. Chọn Tòa -> Phòng -> Giường **Trống** đúng khu.
3. Hệ thống thực hiện trong **1 giao dịch (Transaction)**:
   - Kiểm tra giường chưa có lần ở đang hiệu lực, phòng và giường không bảo trì.
   - Kiểm tra sinh viên chưa có bản ghi lưu trú đang hoạt động (`ACTIVE`).
   - Tạo bản ghi `Hợp đồng / Lưu trú` (`status = ACTIVE`, `check_in`).
   - Hiển thị giường có người từ bản ghi lưu trú đang hiệu lực.
   - Sơ đồ phòng trên Frontend tự động đồng bộ trạng thái ngay lập tức.

#### 4.2. Chuyển phòng (Transfer)
1. Ban quản lý tra cứu sinh viên đang ở, ghi lý do và chọn giường khác đúng khu. Trước khi xác nhận, hệ thống hiển thị chỗ cũ, chỗ mới, đơn giá hai phòng và ngày chuyển.
2. Khi bàn giao, kiểm tra lại lần ở cũ, khu, sức chứa và tình trạng giường mới. Nếu người khác vừa nhận giường, giữ chỗ cũ và yêu cầu chọn lại.
3. Trong cùng giao dịch, kết thúc lần ở cũ với trạng thái `TRANSFERRED`, lưu lý do và mở lần ở mới theo đơn gốc với giá mới. Nếu có lỗi, hủy toàn bộ thay đổi.
4. Cập nhật sơ đồ hai phòng, kết quả tra cứu và gửi thông báo cho sinh viên. Phiếu sửa chữa vẫn thuộc phòng ban đầu.

Ví dụ, Minh chuyển từ A101 sang B203 ngày 16/03. A101 tính phí từ ngày 01 đến 15, B203 từ ngày 16 đến 31 nếu Minh ở hết tháng. Hóa đơn tháng 3 có các dòng phí của cả hai phòng, ngày 16 chỉ tính một lần.

#### 4.3. Trả phòng / Thanh lý (Check-out)
1. BQL chọn sinh viên, ghi chỉ số điện nước của phòng tại ngày bàn giao và chốt phí đến ngày đó.
2. BQL kiểm tra tài sản trong phòng và giường cùng sinh viên rồi ghi thời điểm bàn giao (`handover_at`). Thiết bị hỏng thì lập phiếu bảo trì cho phòng. Hư hỏng do sinh viên gây ra thì thêm dòng bồi thường vào hóa đơn cuối, ghi rõ hư hỏng và số tiền. Ký quỹ (nếu trường có thu) xử lý tại văn phòng, chưa quản lý trong hệ thống.
3. Hệ thống **bắt buộc kiểm tra công nợ**: tổng số tiền chưa thanh toán của tất cả hóa đơn thuộc sinh viên đó.
   - Nếu `công nợ > 0` -> **CHẶN thao tác trả phòng**, trả về lỗi `400` kèm danh sách hóa đơn còn nợ.
   - Nếu `công nợ == 0` -> Cho phép thanh lý:
     - Cập nhật bản ghi lưu trú -> `COMPLETED` (`check_out`).
     - Giường trở lại **Trống** vì không còn lần ở đang hiệu lực.
     - Lưu toàn bộ lịch sử lưu trú để tra cứu sau này.

---

### Luồng 5. Điện nước, hóa đơn và thanh toán

1. Quản lý đặt giá điện theo kWh, nước theo m³ và ngày hiệu lực. Sinh viên xem được giá hiện hành và lịch sử. Chưa tự đồng bộ biểu giá Nhà nước.
2. Lần đầu nhập chỉ số gốc. Sau đó hệ thống lấy số cuối lần trước, quản lý chỉ nhập số mới. Chặn số giảm. Chốt khi hết tháng, đổi giá hoặc có người trả phòng giữa kỳ.
3. Tự tính từng loại phí bằng chênh lệch chỉ số nhân đơn giá của khoảng ghi. Chia theo ngày ở của từng người trên tổng ngày ở của cả phòng. Làm tròn đến đồng, phân phần dư theo phần lẻ lớn nhất. Nếu không có người ở mà vẫn tiêu thụ, chuyển quản lý kiểm tra.
4. Đầu tháng phát hành một hóa đơn cho mỗi sinh viên của tháng trước. Gộp các phòng đã ở, tách dòng tiền phòng, điện và nước. Trả phòng giữa tháng thì phát hành sớm cho người rời đi, giữ phần của người còn lại cho cuối kỳ. Không lập trùng.
5. Sinh viên xem chi tiết và [trả đủ một lần qua SePay](SEPAY.md), hoặc nộp đủ tiền mặt tại văn phòng. Khi nhận tiền mặt, quản lý ghi nhận khoản thu trên hóa đơn; hệ thống lưu người thu và thời điểm. Hóa đơn chỉ có hai trạng thái UNPAID và PAID. Chờ đối soát là trạng thái của giao dịch ngân hàng.
6. Chuyển khoản có mã hóa đơn trong nội dung và đúng số tiền được webhook tự ghi thu. Giao dịch không đọc được mã hoặc lệch số tiền chờ quản lý ghép tay hoặc đóng (chuyển thừa, chuyển nhầm), kèm lý do. Mọi bước từ lập hóa đơn, mở QR, báo đã chuyển đến ghi thu đều lưu vào nhật ký thanh toán.

Hiện tại chốt kỳ theo tháng dương lịch với đơn giá hiệu lực ngày đầu tháng. Sau kỳ đầu tiên, chỉ chốt được tháng liền sau kỳ gần nhất. Chốt giữa kỳ khi đổi giá hoặc khi có người trả phòng chưa được làm; trả phòng cần API riêng.

### Luồng 6: Xử lý sự cố phòng ở / Yêu cầu bảo trì

- **Tác nhân**: Sinh viên (`STUDENT`), Ban quản lý (`ADMIN`). Thợ sửa do ban quản lý tự liên hệ, không có tài khoản trong hệ thống.
- **Vòng đời trạng thái phiếu bảo trì**:

```mermaid
stateDiagram-v2
    [*] --> MoiTao: SV gửi phiếu báo hỏng thiết bị phòng đang ở
    MoiTao --> DangXuLy: BQL tiếp nhận và gọi thợ sửa
    DangXuLy --> HoanThanh: Sửa xong, BQL có thể ghi kết quả
    MoiTao --> DaHuy: BQL hủy kèm lý do
    DangXuLy --> DaHuy: BQL hủy kèm lý do
    HoanThanh --> [*]: Hệ thống tự gửi thông báo cho SV
    DaHuy --> [*]
```

- **Quy tắc nghiệp vụ**:
  - Khi tạo phiếu, người báo chọn một trong hai **Loại sự cố**. **Sự cố chung** được chọn sẵn (ví dụ quạt trần hỏng). Với **Sự cố riêng** (ví dụ hỏng khóa tủ cá nhân), chỉ người báo được xem trong nhóm sinh viên. Người báo giữ quyền sở hữu kể cả khi chuyển phòng.
  - Sinh viên khác chỉ được đọc thông tin sự cố chung, tiến độ và kết quả nếu đang ở đúng phòng của phiếu và phiếu được chia sẻ. Không hiển thị thông tin cá nhân người báo. Khi chuyển ra ngoài, người xem mất quyền này. Không cho phép sửa phiếu của người khác.
  - Sinh viên chỉ được gửi phiếu báo hỏng cho **phòng mình đang lưu trú** (nhập tiêu đề, mô tả sự cố, thiết bị hỏng).
  - Chỉ BQL đổi trạng thái phiếu: tiếp nhận phiếu `Mới tạo` thì chuyển `Đang xử lý`, sửa xong thì chuyển `Hoàn thành`, `ghi chú kết quả` không bắt buộc. Phiếu trùng, thiết bị vẫn hoạt động hoặc không thuộc KTX thì chuyển `Đã hủy`; chọn `Lý do khác` thì phải ghi lý do. Phiếu `Hoàn thành` hoặc `Đã hủy` không đổi trạng thái được nữa.
  - Khi phiếu chuyển sang `Hoàn thành`, hệ thống **tự động gửi thông báo** đến Sinh viên đã gửi yêu cầu.

---

### Luồng 7: Thông báo nghiệp vụ, Dashboard vận hành & Cổng sinh viên

#### 7.1. Thông báo trong ứng dụng (In-app Notification)
- Biểu tượng chuông trên thanh điều hướng hiển thị số lượng thông báo **chưa đọc**.
- Các sự kiện tự động sinh thông báo:
  1. Đơn đăng ký nội trú đổi trạng thái (`Đã duyệt` / `Từ chối`) -> gửi tới **Sinh viên**.
  2. Hóa đơn mới được phát hành -> gửi tới **Sinh viên**.
  3. Yêu cầu bảo trì chuyển sang `Hoàn thành` -> gửi tới **Sinh viên**.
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

### Luồng 8. Xuất báo cáo

Chỉ ban quản lý được tra cứu nơi ở toàn KTX và xuất báo cáo. Quản lý chọn báo cáo, đặt bộ lọc, xem trước rồi tải tệp CSV. Số liệu tổng hợp về phòng, đơn chờ, sự cố và công nợ xem trên Dashboard (mục 7.2).

| Báo cáo | Phạm vi và nội dung |
|---|---|
| Sinh viên nội trú | Danh sách hiện tại theo tòa và phòng, gồm mã sinh viên, họ tên, khoa, giường và ngày nhận. |
| Thu phí và công nợ | Theo tháng hóa đơn. Tổng phải thu, đã thu và còn nợ tại thời điểm xuất. Mỗi hóa đơn tính một lần, kể cả khi sinh viên chuyển phòng. Khoản chờ đối soát chưa tính vào số đã thu. |

Tệp ghi thời điểm xuất, điều kiện lọc và toàn bộ kết quả trên mọi trang. Nếu không có dữ liệu, hiển thị thông báo và giữ bộ lọc. Ô bắt đầu bằng `=`, `+`, `-` hoặc `@` được thêm dấu `'` phía trước để bảng tính không thực thi công thức.

---

## 4. Tổng hợp Ràng buộc dữ liệu & Edge Cases bắt buộc kiểm soát

Các tình huống sau **bắt buộc phải chặn ở cả tầng Backend lẫn Database** (phục vụ mục *Ràng buộc dữ liệu* GĐ1 và *Nghiệm thu Edge Cases* GĐ3):

| STT | Tình huống / Edge Case | Cách xử lý chuẩn | Mã lỗi HTTP |
| :-: | :--- | :--- | :-: |
| 1 | Trùng mã sinh viên (`student_code`) hoặc trùng `email` | Ràng buộc `UNIQUE` ở DB + kiểm tra ở Service trước khi tạo/sửa | `409` / `400` |
| 2 | Trùng mã phòng trong cùng một tòa nhà | Ràng buộc `UNIQUE(building_id, room_code)` | `409` / `400` |
| 3 | Xếp 2 sinh viên vào cùng 1 giường | Unique index một lần ở `ACTIVE` mỗi giường (`active_bed`) + trigger chặn khoảng ở chồng nhau | `409` |
| 4 | Xếp sinh viên vào giường đang có người, phòng/giường bảo trì hoặc sai khu | Trigger `valid_stay` kiểm tra đơn đã duyệt, cờ bảo trì và khu; số giường không vượt sức chứa nhờ trigger `bed_capacity` | `400` / `409` |
| 5 | Nhập chỉ số điện/nước mới nhỏ hơn chỉ số cũ | Validate `new_index >= old_index` ở cả Frontend form và Backend | `400` |
| 6 | Trả phòng khi sinh viên vẫn còn công nợ hóa đơn | Tính tổng `remaining_debt` của sinh viên; nếu `> 0` từ chối trả phòng | `400` |
| 7 | BQL từ chối đơn đăng ký nhưng bỏ trống lý do | Validate bắt buộc `reject_reason` không rỗng khi `status === 'REJECTED'` | `400` |
| 8 | Sinh viên cố truy cập API quản trị hoặc sửa ID xem dữ liệu SV khác | Middleware `requireRole` + kiểm tra `resource.studentId === req.user.studentId` | `403` |
| 9 | Phiên hết hạn hoặc không hợp lệ | Máy chủ chặn và trả lỗi chuẩn | `401` |
| 10 | Nhận chuyển khoản vượt số còn nợ | Giữ nguyên giao dịch để [đối soát](SEPAY.md), không tự trừ nợ | Chờ đối soát |
