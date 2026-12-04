# Hành trình minh họa: Phố chào hỏi

## Truy cập

- Trang Hôm nay → **Ghé phố chào hỏi**.
- Bản đồ HSK → HSK 1 → **Ghé phố chào hỏi cùng Bắp & Blu**.
- URL của app với hash `#street`.

Ba điểm học dùng nội dung hiện có, không tạo bản sao bài học:

| Địa điểm | Bài học | Mục tiêu |
| --- | --- | --- |
| Cổng khu phố | `l1-nihao` — Chào hỏi tự nhiên | Chào một người bạn mới |
| Sân nhà bên | `h1-01` — Bạn tên là gì? | Hỏi tên và giới thiệu bản thân |
| Quán bánh bao | `h1-24` — Bữa sáng | Nói món ăn và đồ uống buổi sáng |

## Hành vi

Chọn điểm trên bản đồ hoặc trong danh sách để xem lời dẫn, mục tiêu và câu mẫu.
Người học có thể nghe, nhắc lại rồi che mẫu để thử nhớ. Đây là phần khởi động,
không ghi điểm phát âm, XP hay hoàn thành. Nút Vào bài học mở runner hiện có.

Tiến độ lấy trực tiếp từ `store.state.lessons`. Bài dở lấy từ `state.session`;
trường tùy chọn `returnScreen` giữ đích quay về sau khi tải lại trang.
Không cần thêm bảng hoặc migration Supabase. HSK 1–9 vẫn chọn tự do.

Khi đi từ khu phố, lời mở/kết cảnh được thay tại thời điểm hiển thị bằng câu
chuyện của địa điểm tương ứng. Các bước bài tập, mã bài, lịch ôn và cốt truyện
gốc khi học từ lộ trình thông thường giữ nguyên. Bài hoàn thành dẫn về khu phố
hoặc bài chưa hoàn thành tiếp theo trong ba điểm. Bỏ qua mọi bài tập không được
tính là hoàn thành.

Trên màn hẹp, chọn điểm đưa người học tới thẻ nhiệm vụ; nút Chọn nơi khác đưa
trở lại bản đồ. Có trạng thái chọn bằng `aria-pressed`, nhãn tiến độ, focus rõ
ràng và chế độ giảm chuyển động theo cài đặt thiết bị.

## Âm thanh

Nghe mẫu dùng `Buzz.Audio` và giọng đọc tiếng Trung của thiết bị. Khi trình
duyệt không phát được, ứng dụng hiện thông báo và vẫn cho đọc pinyin/vào bài.
Không thêm API, khóa hoặc gói dịch vụ trả phí. Chất lượng giọng phụ thuộc thiết
bị; chưa có bộ thu âm người bản ngữ mới trong thay đổi này.

## Kiểm chứng ngày 04/12/2026

- `npm test`: 122/122 đạt, gồm 5 kiểm thử mới về bài học, tiến độ, lưu phiên và
  tách lời dẫn theo bối cảnh mà không sửa nội dung gốc.
- `node --check dist/js/street.js`, `node --check dist/js/app.js` và
  `git diff --check`: đạt.
- Trình duyệt: chọn ba điểm, che/hiện mẫu, âm thanh không khả dụng có thông báo,
  mở bài, thoát và tiếp tục sau reload ở đúng bước; làm hết bài Chào hỏi tự nhiên
  và quay về với tiến độ 1/3, chọn sẵn điểm tiếp theo.
- Kiểm tra bố cục desktop; khung responsive 320, 390 và 820 px. 320/390 px không
  tràn ngang; sửa vị trí điểm bánh bao để nhãn không che mặt nhân vật.
- Liên kết vào phố từ HSK 1, quay về bản đồ và chọn HSK 9 hoạt động.
- Kiểm thử trình duyệt chạy trên bản preview; không ghi dữ liệu vào tài khoản
  học thật. Micro và nét viết được bỏ qua trong lượt kiểm thử luồng kết quả.
