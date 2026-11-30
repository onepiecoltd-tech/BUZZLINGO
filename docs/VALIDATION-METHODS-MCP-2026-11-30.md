# Kiểm chứng âm–vần–thanh, Shadowing và MCP — 30/11/2026

## Đã kiểm chứng

- `npm test` tổng hợp cuối: **104/104 pass**, 0 fail, khoảng 153 giây. Sau đó chỉ chỉnh nhãn giải thích cơ chế AI và CSS màn hình kết nối; đã kiểm tra lại cú pháp/HTML/diff.

- Bộ 93 tests cho vòng học, nội dung, SRS, server cũ, nền tảng phát âm và Shadowing: pass trước khi bổ sung MCP.
- Bộ kiểm thử riêng phần phương pháp/kết nối: 29 tests pass (19 phương pháp/UI state, 10 MCP), dùng Node VM/đối tượng media và DOM giả.
- HTTP smoke: khởi động `tools/serve-learning-mcp.mjs` trên loopback, POST thật qua HTTP, nhận đúng JSON-RPC ID và 6 bài; dừng server sau kiểm thử. Không gọi AI provider.
- Kiểm tra cú pháp các module mới/sửa và `git diff --check`.

## Cần nghiệm thu tiếp

- E2E trình duyệt thật, layout màn hình nhỏ, focus/bàn phím và quyền micro: chưa chạy được vì runtime thiếu browser executable và tuyến cài/chạy browser đã bị chặn trong phiên làm việc. Các kiểm thử DOM giả không thay cho nghiệm thu này.
- Microphone/TTS thật, chất lượng audio, chấm phát âm: chưa nghiệm thu. Chỉ tự đánh giá, không có model pronunciation mới.
- Netlify build/deploy, HTTPS endpoint, ChatGPT/Claude kết nối thật và giao thức từ client thực: chưa chạy. Unit tests cho adapter không chứng minh đã deploy.
- OAuth/Sign in with ChatGPT thương mại: chưa viết luồng hoạt động, chưa có đăng ký được chấp thuận/client ID, chưa gọi inference.
- Học tập/thương mại: chưa có thử nghiệm người học, D7 hoặc conversion sau thay đổi. Không tuyên bố hiệu quả đã được đo.

## Kiểm tra thủ công web sau khi áp dụng patch

1. Hôm nay → Học phát âm từ gốc → bài 1. Đọc thẻ, làm trắc nghiệm, nghe hết mỗi chặng để mở chặng tiếp.
2. Không có giọng Mandarin/lỗi audio: không mở tiếp như đã nghe; dùng bỏ qua. Thoát trong lúc phát phải dừng âm.
3. Nấc 4 che Hanzi/Pinyin; ghi âm tối đa 10 giây; mở mẫu rồi tự đánh giá. Ghi lại xóa bản trước; rời bài trong lúc xin quyền micro phải giải phóng stream khi quyền trả về.
4. Đóng và mở lại bài: resume đúng bước; Shadowing bắt đầu lại từ nấc đầu của bước đó. Không tự lưu audio sau khi đóng.
5. Tổng kết có tự đánh giá phải ghi rõ; tuyến nhập môn không tạo thẻ SRS từ mục phonetic hoặc tăng số từ HSK đã học.
6. Cá nhân → Học với tài khoản AI: chưa cấu hình thì nút sao chép bị khóa, không báo đã kết nối. Sau cấu hình URL HTTPS, copy hoặc fallback chọn địa chỉ hoạt động.
7. Trên staging đã deploy, thêm MCP trong tài khoản thử nghiệm theo ACCOUNT-CONNECTIONS. Kiểm tra cả lấy bài và chấm một đáp án; không chỉ kiểm tra URL mở được.
