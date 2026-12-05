# Phố chào hỏi — HSK 1

Một khu phố minh họa 2D cho màn `#street`. Bản đồ, nhân vật và nút tương tác
là các lớp riêng; không cần Blender, WebGL hoặc dịch vụ tạo ảnh lúc chạy app.

## Tài sản hình ảnh

- `hello-neighborhood-master.png`: nền mới, tạo bằng công cụ tạo ảnh tích hợp
  trong ChatGPT ngày 04/12/2026. Không chứa nhân vật hoặc giao diện.
- `../../dist/assets/street/neighborhood-1120.webp`: bản dùng trên màn lớn.
- `../../dist/assets/street/neighborhood-640.webp`: bản nhẹ cho điện thoại và
  thẻ vào phố ở trang chủ. Hai bản WebP được resize/nén từ master bằng ImageMagick.
- Bắp và Blu được ghép từ `dist/assets/mascots-640.webp`,
  `dist/assets/mascots-1000.webp` và các biểu cảm có sẵn trong `dist/assets/story/`.
  Các file nhân vật gốc không thay đổi.

## Chỉ dẫn tạo nền

Portrait 4:5 storybook illustration for a Chinese-learning app. A welcoming
Beijing neighborhood on a sunny morning, with an S-shaped open paved lane.
Upper-left courtyard gate with jade roof and red lanterns; upper-right small
home courtyard with a bench and flowering tree; lower-left breakfast stall
with bamboo steamers and warm yellow awning. Ginkgo foliage around the edges.
Warm ivory, jade, turquoise, honey yellow and terracotta, clean 2D shapes,
soft gouache shading and subtle texture. Keep clear pavement for three
interactive markers and open space at bottom-right for the original mascots.
No people, animals, text, labels, logos, pins or UI. No photographic, low-poly
or procedural 3D appearance.

Đây là minh họa hư cấu lấy cảm hứng từ khu phố Bắc Kinh, không phải bản đồ địa lý.

## Quy tắc mở rộng

1. Giữ nguyên mẫu và màu sắc của Bắp/Blu; tạo nền độc lập rồi ghép nhân vật gốc.
2. Mỗi địa điểm phải có mục tiêu giao tiếp, câu mẫu, pinyin và nghĩa tiếng Việt.
3. Nút, nhãn và chữ Hán nằm trong HTML, không vẽ sẵn vào ảnh nền.
4. Không dùng trạng thái khám phá ảnh làm tiến độ học; đọc kết quả bài học thật.
5. Kiểm tra vị trí nhãn và mặt nhân vật ở màn 320 px trước khi thêm địa điểm.

## Hành trình minh họa HSK 1–9

Bản mở rộng gồm 10 chương / 30 điểm học chọn lọc. HSK 1 có hai chương;
HSK 2–9 mỗi cấp có một chương ba tình huống. Nút “Xem toàn bộ bài HSK”
luôn dẫn về giáo trình hiện có. Tiến độ bản đồ không phải mức hoàn thành
cả cấp HSK. HSK 7–9 dẫn thêm đến các bài thực hành đủ năm kỹ năng.

Nền bổ sung ngày 04/12/2026, tạo bằng công cụ tạo ảnh tích hợp trong ChatGPT:

| Master | Bối cảnh | Dùng ở |
| --- | --- | --- |
| `market-master.png` | Quầy hoa quả, thư viện, điểm đón taxi | Chợ sáng HSK 1; khu phố HSK 2 |
| `city-master.png` | Quán cà phê, xưởng học tập, vườn triển lãm | HSK 3–6 |
| `forum-master.png` | Hội trường, phòng nghiên cứu, sân giao lưu | HSK 7–9 |

Mỗi master có bản WebP 640 và 1120 px ở `dist/assets/street/`.
ImageMagick chỉ dùng để đổi kích thước và nén (quality 80/83). Các prompt
đều yêu cầu gouache 2D, tỷ lệ 4:5, ngói ngọc bích, nắng vàng, đường đi mở,
không người/động vật/chữ/giao diện; chừa góc phải dưới cho nhân vật gốc.
Vị trí ba điểm bấm: 43%/36%, 70%/53%, 32%/70%. Không phát sinh API tạo ảnh
hoặc chi phí dịch vụ lúc chạy ứng dụng.

### Nội dung và tiến độ

- `street-data.js`: cốt truyện, mục tiêu, mẹo nhớ và ID bài nguồn. Câu mẫu mới
  trỏ `phraseIndex` vào hội thoại gốc để tránh lệch chữ Hán, pinyin và nghĩa.
- `street.js`: chọn chương, trạng thái tải/thử lại, bản đồ, nghe/che mẫu,
  lối vào shadowing, tiến độ và bài nên học tiếp. Phản hồi tải cũ không được
  ghi đè chương mới. Tham số `?chapter=market#street` mở trực tiếp một chương.
- Tiếp tục bài đang dở dùng nguyên session/queue trong Store; không tạo kho
  tiến độ thứ hai hoặc schema Supabase mới. Chọn bản đồ không cộng XP.
- Shadowing từ bản đồ dùng item có sẵn, không hoàn thành bài hay đổi lịch SRS.
  Điểm tự đánh giá nếu có vẫn do runner hiện tại xử lý, không giả chấm phát âm.
- Giọng mẫu phụ thuộc giọng Mandarin trên thiết bị; nếu không phát được,
  ứng dụng thông báo và không coi như đã nghe. Chưa bổ sung bộ thu âm bản ngữ.
- Asset nền dùng lại cho các chương liên quan; đây là minh họa hư cấu,
  không phải bản đồ địa lý hoặc bộ giáo trình HSK đã được chứng nhận.
