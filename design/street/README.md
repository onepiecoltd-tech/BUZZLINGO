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
