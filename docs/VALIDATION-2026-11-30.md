# Kiểm thử bản cải tiến 30/11/2026

Nhánh: `improve/daily-learning-loop`. Base: `449db81387451e87cd77fa4d78fb2e17f4fdc8b8`.

## Kết quả đã xác minh

- Bản gốc: `npm test` — **67/67 đạt**.
- Bản sửa cuối: `npm test` — **75/75 đạt**, 0 lỗi, gồm nội dung HSK, SRS, store, cloud, coach, eval và kế hoạch ngày; khoảng 164 giây.
- Sau sửa: kiểm thử riêng `plan`, `core`, `cloud` — **34/34 đạt**, bao gồm 8 test mới.
- Sau sửa: kiểm thử `content`, `coach`, `eval` — **34/34 đạt**. Các test dùng mô hình giả, không gọi API AI trả phí.
- `node --check` cho `app.js`, `store.js`, `plan.js`, `e2e-plan.cjs`: đạt.
- Kiểm HTML: không trùng ID; các script local có tồn tại; thứ tự `store → plan → app` đúng.
- `git diff --check`: đạt.

## Phần chưa xác minh

**E2E trình duyệt chưa chạy được, không được ghi là đạt.**

- Playwright đã có thư viện nhưng thiếu Chromium binary.
- `/usr/bin/chromium` trỏ đến binary chưa tồn tại.
- Thử tải Chromium từ nguồn Playwright trả HTTP 403.
- Trình duyệt kết nối không truy cập được bản preview trong môi trường mã nguồn; không xác nhận giao diện bằng ảnh hoặc thao tác thực tế.

Đã thêm `tests/e2e-plan.cjs`: fixture riêng, tắt endpoint cloud/AI, chặn HTTPS; kiểm tra onboarding → bắt đầu → resume, ưu tiên bài dở, lượt ôn giới hạn, trả lời qua UI, lịch ngày, đạt mục tiêu, reload, viewport 320/390/1280 và phiên bỏ qua hết. Script này là kiểm thử bàn giao **chưa thực thi thành công**. `tests/e2e.cjs` chỉ thêm tùy chọn đường dẫn Chromium, giữ nguyên nội dung kiểm thử cũ.

Chưa chạy trên iPhone, Android, Electron hoặc thiết bị có giọng Mandarin/micro thật; chưa nghiệm thu audio và accessibility bằng screen reader. Chưa gọi production Supabase hoặc proxy AI để thử tác dụng phụ.

## Tái hiện tại máy có Chromium

Node ≥18. Bộ unit không cần cài dependency:

```bash
npm test
```

Máy đã cài Playwright và browser có thể chạy:

```bash
PLAYWRIGHT_PATH=/absolute/path/to/node_modules/playwright \
CHROMIUM_PATH=/absolute/path/to/chromium \
npm run test:e2e:plan

PLAYWRIGHT_PATH=/absolute/path/to/node_modules/playwright \
CHROMIUM_PATH=/absolute/path/to/chromium \
npm run test:e2e
```

Có thể bỏ `CHROMIUM_PATH` nếu Chromium do Playwright quản lý đã cài. Các chuỗi `/absolute/path/...` là chỗ điền đường dẫn máy chạy, không phải file có trong gói.

Trước release: chạy cả E2E mới và cũ, kiểm tra focus/keyboard, thiết bị mobile, giữ tiến độ cũ và cloud; review tính đúng của lời giải và audio. Không dùng ảnh hoặc số kiểm thử ở các changelog cũ làm bằng chứng cho bản này.

## Phạm vi dữ liệu

- Không đổi khóa localStorage hay schema đồng bộ; không xóa dữ liệu người dùng.
- Kế hoạch tính từ dữ liệu có sẵn; không gửi analytics sang bên thứ ba.
- Không tự sửa trạng thái lesson đã hoàn thành trong dữ liệu cũ.
- XP lấy từ tổng ngày đang lưu. Bản ghi bị xóa trước đó không thể phục hồi; merge lịch sử bị cắt và múi giờ giữa nhiều máy vẫn cần kiểm toán riêng.
- Hoàn thành bài chỉ ghi đã làm hoạt động, không chứng minh mastery hoặc đạt chuẩn HSK.
