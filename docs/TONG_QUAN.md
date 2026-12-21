# Opossibim · Quản lý nội trú

Minh đăng ký ở KTX, nhận giường A101-03 rồi chuyển sang B203. Khi Minh trả phòng, ban quản lý cần biết Minh còn nợ khoản nào ở cả hai phòng. Mỗi lần đổi giường phải giữ được lịch sử ở, hóa đơn và khoản đã đóng.

## Các tình huống dùng để nghiệm thu

| Tình huống | Kết quả cần thấy |
|---|---|
| Minh nộp đơn, quản lý duyệt rồi giao giường | Duyệt đơn chưa chiếm giường. Khi hai người cùng xếp giường cuối, chỉ một lượt thành công. Từ chối đơn phải có lý do. |
| Minh chuyển phòng, đóng phí rồi trả phòng | Nếu giường mới không còn trống, Minh vẫn ở A101. Khi chuyển thành công, hóa đơn cũ vẫn tra được. Chỉ kết thúc lưu trú sau khi chốt phí cuối kỳ, hết nợ và xác nhận bàn giao. |
| Minh báo quạt hỏng tại A101 | Quản lý gọi thợ sửa, chuyển phiếu sang đang xử lý rồi hoàn thành kèm kết quả. Minh nhận thông báo. Phiếu vẫn thuộc A101 kể cả khi Minh đã chuyển đi. |
| Quản lý mở bảng tổng quan | Chọn số giường trống, đơn chờ, nợ hoặc sự cố để xem danh sách khớp cùng bộ lọc. Phiếu đã giao nhưng chưa sửa vẫn tính là việc tồn. |
| Quản lý tìm chỗ cho Minh | Chỉ chọn được giường còn nhận người trong khu phù hợp. Phòng có 6 giường, 4 người ở và 1 giường bảo trì chỉ còn 1 chỗ. |
| Quản lý tra mã sinh viên sau khi chuyển phòng | Kết quả dẫn tới giường mới tại B203. A101 chỉ xuất hiện trong lịch sử. |
| Quản lý xuất báo cáo | Số liệu trong tệp khớp với toàn bộ danh sách đã lọc, kể cả các trang sau. |

## Cách tính khoản phải đóng

Quản lý công khai giá điện, nước và ngày hiệu lực. Sau khi nhập số đầu lần đầu, mỗi lần chỉ nhập số mới. Sinh viên xem được giá, chỉ số cũ và mới, lượng tiêu thụ, tổng tiền phòng sử dụng và phần mình chịu.

Tiền phòng tính theo số ngày ở trên số ngày trong tháng. Điện nước chia theo số ngày mỗi người ở trong khoảng ghi. Sáu người ở đủ kỳ cùng chia 480.000đ thì Minh chịu 80.000đ. Cộng 500.000đ tiền phòng, Minh [trả một lần 580.000đ qua SePay](SEPAY.md).

[ERD 16 bảng](ERD.md) · [Quy trình](LUONG_NGHIEP_VU.md)

Tham khảo quy trình [nhận phòng](https://www.ktxhcm.edu.vn/sinh-vien-noi-tru/thong-bao-menu/ve-viec-dang-ky-o-ky-tuc-xa-nam-hoc-2026-2027), [ghi điện nước](https://ktx.tvu.edu.vn/page/ghi-dien-nuoc) và [báo hỏng](https://ktx.tvu.edu.vn/page/bao-hong).
