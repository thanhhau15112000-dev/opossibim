# SePay · Một hóa đơn chỉ ghi nhận một khoản thu

Minh cần trả 580.000đ. Nếu SePay báo cùng giao dịch hai lần, hệ thống chỉ lưu một giao dịch. Nếu Minh thật sự chuyển hai lần, hệ thống lưu cả hai, ghi thu một lần và đưa khoản dư vào danh sách đối soát.

## Giảm nguy cơ chuyển lần hai

- Chỉ chủ hóa đơn chưa trả được mở QR. Máy chủ lấy tài khoản KTX, mã hóa đơn duy nhất và toàn bộ số tiền từ dữ liệu đã phát hành. Mở lại vẫn dùng cùng mã.
- Sau khi Minh chọn “Đã chuyển khoản”, hiển thị “Đang kiểm tra giao dịch. Vui lòng không chuyển lại.” Cho tra cứu trạng thái kể cả khi mở lại trang. Nút này không xác nhận đã thu tiền.
- Khi đã trả, ẩn QR ở các phiên đang mở khi nhận trạng thái mới. Ảnh QR cũ vẫn có thể dùng ở ngân hàng, nên luôn kiểm tra lại phía máy chủ.

## Xử lý thông báo SePay (webhook)

1. **Xác thực.** Kiểm tra chữ ký HMAC-SHA256 trên thời điểm ký và nội dung gốc, giới hạn lệch giờ 5 phút. Chỉ xét tiền vào đúng tài khoản KTX. Không dùng ảnh biên lai làm bằng chứng.
2. **Chống xử lý lặp (idempotency).** Trong một giao dịch cơ sở dữ liệu, thêm giao dịch theo `sepay_id` duy nhất, lấy từ `id` của SePay. Nếu đã lưu, trả thành công mà không ghi thu hay gửi thông báo lần nữa. Không lọc trùng bằng số tiền hoặc nội dung.
3. **Đối chiếu trên [D1](DEPLOYMENT.md).** Webhook và quản lý dùng cùng quy tắc ghi có điều kiện. Mã hóa đơn được đọc từ nội dung (`KTX` liền với dãy số, không phân biệt hoa thường), nên chữ ngân hàng chèn thêm không ảnh hưởng; chỉ khi nội dung không có mã mới dùng trường `code` của SePay. Nội dung có hai mã khác nhau, hoặc mã bị tách bằng dấu gạch hay khoảng trắng, thì chờ đối soát. Chỉ ghép giao dịch chưa dùng với đúng một hóa đơn chưa trả, đúng số tiền. Nếu không khớp, lưu `REVIEW` để đối soát. Trong `batch()`, các bước sau chỉ cập nhật hóa đơn và tạo thông báo khi chính lượt xử lý này tạo được khoản thu. Lệnh không ghi dòng nào không tự làm cả lô thất bại.
4. **Ghi đồng thời.** Tạo khoản thu, đánh dấu giao dịch `MATCHED`, chuyển hóa đơn sang `PAID` và lưu thông báo trong ứng dụng cùng một lần. Hai khóa duy nhất trên [payments](ERD.md) chặn dùng lại giao dịch hoặc thu lại hóa đơn.
5. **Xác nhận sau khi lưu.** Chỉ báo thành công sau khi cơ sở dữ liệu xác nhận đã lưu, kể cả ca chờ đối soát. Nếu lỗi giữa chừng, hủy toàn bộ thay đổi và trả lỗi để SePay gửi lại.

## Nhật ký thanh toán

Mỗi bước được ghi vào `payment_events` trong cùng lần ghi với bước đó: lập hóa đơn, sinh viên mở hoặc đóng QR, báo đã chuyển, SePay báo nhận, tự khớp hoặc chờ đối soát, ghép tay, đóng giao dịch, thu tiền mặt. Webhook gửi lại cùng ID không thêm dòng mới. Bảng chỉ cho thêm dòng, nên lịch sử dùng được khi đối chiếu.

Trang sinh viên kiểm tra lại hóa đơn mỗi 5 giây khi đang mở QR hoặc đã báo chuyển, nên hóa đơn chuyển sang đã trả ngay khi webhook khớp. Quản lý xem giao dịch chờ ở tab Đối soát: hệ thống gợi ý mã hóa đơn bằng cách bỏ dấu gạch và khoảng trắng trong nội dung chuyển khoản; ghép tay và đóng giao dịch đều bắt buộc ghi lý do.

## Ca nghiệm thu

| Tình huống | Kết quả bắt buộc |
|---|---|
| Hai thông báo cùng ID đến đồng thời hoặc mất phản hồi sau khi lưu | Một giao dịch, một khoản thu, một thông báo đã trả. |
| Hai ID khác nhau trả cùng hóa đơn, kể cả từ QR cũ | Giữ hai giao dịch, chỉ một khoản thu. Giao dịch còn lại chờ đối soát. |
| Chuyển 400.000đ rồi 180.000đ, chuyển thừa hoặc sai mã | Không cộng dồn, giữ từng giao dịch để kiểm tra. |
| Quản lý ghép tiền cùng lúc với webhook | Chỉ một lần ghép thành công. Ghi người, thời điểm và lý do nếu ghép thủ công. |
| Lỗi sau khi thêm giao dịch nhưng trước khi ghi thu | Không còn bản ghi dở dang. Lần gửi lại vẫn xử lý được. |
| Ngân hàng đã trừ tiền nhưng mất webhook | Quản lý tra giao dịch trên SePay và yêu cầu gửi lại. Không yêu cầu sinh viên trả lần hai. |

Chỉ ghép thủ công khoản thực nhận chưa dùng, đúng số tiền sau khi xác minh hóa đơn. Khoản dư cần xử lý riêng, chưa tự động hoàn tiền. Tiền mặt nộp tại văn phòng ghi vào cùng bảng khoản thu với `method = CASH`, nên một hóa đơn đã thu tiền mặt không thể ghép thêm giao dịch chuyển khoản.

[QR](https://developer.sepay.vn/en/sepay-webhooks/tao-qr-va-form-thanh-toan) · [Xác thực](https://developer.sepay.vn/vi/sepay-webhooks/xac-thuc) · [Chống trùng và gửi lại](https://developer.sepay.vn/vi/sepay-webhooks/tich-hop-webhook)
