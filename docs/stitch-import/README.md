# Bộ Tài Liệu Import Google Stitch — Opossibim KTX

Thư mục này chứa trọn bộ **Wireframes + Cap màn hình thực tế + Sơ đồ Flow End-to-End + Design System** của dự án **Opossibim KTX**, đã được điền đầy đủ dữ liệu thực tế vào tất cả các container để import trực tiếp lên **Google Stitch** (`https://stitch.withgoogle.com`) hoặc trình diễn trực quan.

## Cấu trúc thư mục

- [`index.html`](index.html) — **Stitch Import Board tổng hợp** (mở trực tiếp bằng trình duyệt để xem tab Flows, Wireframes, Cap màn hình thực tế và bảng Data Containers).
- [`DESIGN.md`](DESIGN.md) — Đặc tả Design Tokens (`tokens.css`), Typography, Layout, 20 màn hình & 7 luồng nghiệp vụ chuẩn định dạng `DESIGN.md` của Stitch.
- [`STITCH_PROMPTS.md`](STITCH_PROMPTS.md) — Bộ Prompt mẫu kèm danh sách ảnh đính kèm để kéo-thả lên Google Stitch theo từng luồng.
- `flows/` — Sơ đồ luồng nghiệp vụ PNG (`flow-00` đến `flow-05`).
- `wireframes/` — Toàn bộ 20 màn hình Wireframe Low-Fi PNG (`1440×900`, có dữ liệu đầy đủ trong mọi container) + `wf-00-stitch-master-board.png` gom đủ màn hình & mũi tên flow.
- `screenshots/` — Toàn bộ 20 ảnh **Cap màn hình thực tế** (`cap-01` đến `cap-20`, `1440×900` @2x Retina) chụp trực tiếp từ ứng dụng React Opossibim KTX đang chạy.

## Cách xem nhanh

Mở file `docs/stitch-import/index.html` trực tiếp trong Chrome/Edge, hoặc kéo thả ảnh trong `wireframes/` + `screenshots/` + `flows/` cùng nội dung từ `STITCH_PROMPTS.md` vào [stitch.withgoogle.com](https://stitch.withgoogle.com).
