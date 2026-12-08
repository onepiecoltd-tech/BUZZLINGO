# Giải cứu Bắp & Blu

## Cách chơi

Mục Ôn tập thay giao diện đi qua các điểm hẹn bằng một màn chạy cảnh ngang. Chọn Blu cứu Bắp hoặc Bắp cứu Blu. Nhân vật toàn thân có ba tư thế; cảnh có đường chạy, vực, quái và người bạn đang chờ ở cuối đường.

- Mỗi lượt có 8 chướng ngại xen kẽ vực/quái và 3 tim.
- Từ Hán hiện phía dưới cảnh. Chạm nghĩa đúng, hoặc bấm phím 1–3, chính là lệnh nhảy. Không cần bấm thêm nút nhảy.
- Trả lời đúng trong hạn: nhảy qua chướng ngại, nhận điểm game và tiếp tục. Các câu đúng liên tiếp tăng điểm combo.
- Chọn sai hoặc hết giờ: hoạt cảnh rơi/va chạm, mất một tim. Trò chơi dừng để xem lại chữ Hán, pinyin và nghĩa; bấm Tiếp tục để đi tiếp.
- Đến cuối đường còn tim: mở lồng, hai người bạn đoàn tụ. Hết tim: kết quả thật và danh sách từ cần nhớ lại.
- Có nhịp 6, 9, 16 giây và chế độ tập nhảy không tính giờ. Nút Tạm dừng, phím P/Esc và chuyển tab đều giữ lại thời gian. Quay lại tab cần chủ động tiếp tục.
- Mở bài học/ôn tập thông thường khi đang chơi sẽ tạm dừng game và nhường phím cho bài học. Đóng bài học vẫn giữ game ở trạng thái dừng, chỉ chạy tiếp khi người học chọn Tiếp tục.

Đây là game trả lời để điều khiển cú nhảy, lấy cảm hứng từ nhịp chạy/vượt vật cản. Không dùng nhân vật hay tài sản Mario/Flappy Bird.

## Mở khóa bằng học xong, ôn đúng chuyên đề

Game là phần ôn tập sau khi học. Điều kiện mở là hoàn thành **toàn bộ HSK 1 hoặc ít nhất một chuyên đề/chương**. Chuyên đề dùng danh sách `lessonIds` của `Content.hskUnits`, và tất cả bài thực sự của chương phải có trạng thái hoàn thành. Một bài lẻ, số từ đã gặp, thẻ SRS, chọn cấp, thi xếp lớp hay dấu ghé phố không đủ mở khóa. Màn khóa cho biết chuyên đề đang gần hoàn thành và số bài đã xong.

Danh sách chọn màn chỉ gồm chuyên đề đã hoàn thành. Chọn chuyên đề nào thì **câu hỏi và cả đáp án gây nhiễu đều chỉ lấy từ các bài trong chuyên đề đó**, kể cả khi người học đã học nhiều từ ở phần khác. Hoàn thành HSK 1 sẽ thêm lựa chọn “Ôn tổng hợp HSK 1”, dùng từ thuộc các bài HSK 1.

`RescueLearning.gate` xác định quyền mở và các phạm vi ôn; `pool` và `createRun` chỉ nhận phạm vi hợp lệ đã mở. Không dùng câu dài, tên riêng hoặc âm tiết phát âm làm từ vựng. Không có từ mẫu mặc định cho tài khoản mới. Cần tối thiểu hai nghĩa khác nhau trong chính chuyên đề để tạo lựa chọn; không mượn từ bên ngoài để đủ đáp án. Các nghĩa trùng sau chuẩn hóa dấu câu, chú thích hoặc chung một mục đồng nghĩa không cạnh tranh trong cùng câu.

Điều kiện hoàn thành và phạm vi từ được kiểm tra cả khi tạo lượt lẫn trước khi ghi đáp án. Đổi tài khoản hoặc khôi phục dữ liệu mất điều kiện sẽ dừng lượt cũ, không ghi vào tiến độ mới. Gói nội dung được nạp lại dựa trên bài đã học và lịch sử để các phạm vi đã hoàn thành vẫn nhận diện được sau khi mở lại app.

Khi đồng bộ tiến độ từ thiết bị khác, danh sách chuyên đề được cập nhật lại sau khi gói bài học cần thiết tải xong, để chuyên đề mới hoàn thành mở ngay trong màn Ôn tập đang xem.

## Điểm và dữ liệu học

Điểm game đo thành tích trong lượt: câu đúng 100 điểm, thưởng chuỗi tối đa 100 điểm thêm mỗi câu. XP học tập theo thẻ `itemId:meaning`: đúng độc lập lần đầu trên mục mới ôn/đến hạn nhận 10 XP. Từ lặp trong cùng lượt và chơi lại trước hạn không cộng thêm XP hoặc nâng độ chính xác độc lập.

Một lựa chọn sai thật được ghi nhận và xếp lịch ôn lại. Sửa ở lượt gặp lại ngay trong màn không viết lại kết quả đầu. Hết giờ được lưu là luyện phản xạ không xác minh; không tạo điểm sai độc lập, XP hay thẻ SRS giả. Đồng hồ phản hồi loại bỏ thời gian tạm dừng.

Rời mục Ôn tập sẽ kết thúc lượt game đang dở; kết quả đã trả lời và thẻ ôn đã ghi vẫn được lưu. Game không tuyên bố đo năng lực nghe, nói hoặc đạt chuẩn HSK. Các thẻ `game-*` của phố cũ vẫn được nhận diện trong phần ôn theo lịch; mã và kiểm thử cũ được giữ để bảo toàn dữ liệu.

## Cấu trúc và hình ảnh

- `rescue-learning.js`: điều kiện mở theo HSK/chuyên đề, lọc từ đúng phạm vi và ghi nhận học tập với Store/SRS thật.
- `rescue-run.js`: máy trạng thái xác định luật, đồng hồ, tim, nhảy/rơi và kết quả.
- `rescue-game.js`: giao diện, nút/phím, vòng lặp khung hình, dừng/tiếp tục và đổi tài khoản.
- `rescue-game.css`: cảnh chạy và bố cục responsive, giảm chuyển động theo thiết lập thiết bị.
- `dist/assets/rescue/{bap,blu}-sprite.webp`: mỗi ảnh lossless RGBA 2172×724, ba ô 724×724. Tải khi mở game; chỉ bắt đầu sau khi cả hai ảnh sẵn sàng. Nếu tải lỗi có nút thử lại.

Hai dải ảnh được tạo bằng công cụ imagegen tích hợp, dựa trên mẫu linh vật của dự án. Không gọi API AI trả phí hay mua credits. Prompt, nguồn và tư thế nằm trong [design/rescue/README.md](../design/rescue/README.md).

Ảnh WebP lossless giữ nguyên từng pixel RGBA của PNG gốc. Để lưu mã nguồn qua các phần văn bản nhỏ, `design/rescue/source/manifest.json` liệt kê 19 phần base64 cho mỗi ảnh, tối đa 65.536 ký tự mỗi phần, cùng kích thước và SHA256. `npm run build` dùng duy nhất thư viện có sẵn của Node để ghép đúng các phần đã liệt kê, kiểm tra checksum và tạo hai ảnh trong `dist/assets/rescue/`. Không xử lý lại hình ảnh, không đổi tư thế hay độ phân giải và không cần mạng. Các tệp WebP sinh ra được bỏ qua trong Git; bước này tự chạy trước test, serve và khi Netlify build.

## Kiểm chứng

`npm test` đạt **242/242** sau các thay đổi về mở khóa/chuyên đề và đồng bộ. Trong đó có 51 kiểm thử game giải cứu và 12 kiểm thử tích hợp bộ điều phối app. Kiểm tra cú pháp các module thay đổi và `git diff --check` đều đạt.

Đã đối chiếu dữ liệu RGBA của hai WebP với PNG gốc và xác nhận giống từng pixel; ghép lại từ các phần base64 tạo ra WebP giống từng byte với bản lossless đầu vào.

Ba nhóm kiểm thử được đưa vào `npm test`:

- `rescue-learning.test.js`: điều kiện hoàn thành HSK/chuyên đề, câu hỏi và tất cả đáp án thuộc đúng phạm vi, nghĩa trùng, HSK 1–9, dữ liệu đồng bộ, thời gian phản hồi, XP/SRS và tài khoản.
- `rescue-run.test.js`: đồng hồ độc lập tốc độ khung hình, timeout, nhảy/rơi, tim, thắng/thua, tạm dừng và thao tác cũ.
- `rescue-game.test.js`: mount giao diện thật với Store/Run/Learning, tải ảnh, bàn phím, pause/ẩn tab, đổi tài khoản, callback cũ và trọn lượt thắng/thua.

Kiểm tra trình duyệt trực tiếp trên hồ sơ QA gồm tải ảnh toàn thân, hết giờ mất tim không tăng XP, phản hồi từ, tạm dừng, trả lời qua cả 8 chướng ngại và màn đoàn tụ. Điểm game và XP được kiểm tra riêng; những lần xuất hiện lại không cộng XP thêm.

Đã chơi trọn cả Blu cứu Bắp và Bắp cứu Blu. Lượt chơi lại trước hạn đạt 1.350 điểm game nhưng +0 XP học tập. Kiểm tra giao diện ở 360 px và 1024 px; màn câu hỏi HSK 9, phản hồi sai và bảng kết quả hiển thị được, không tràn ngang ở 360 px.

Sau khi bổ sung điều kiện hoàn thành chuyên đề, đã kiểm tra lại màn khóa trên trình duyệt: hồ sơ có 340 XP và nhiều thẻ ôn vẫn chưa được chơi khi chuyên đề gần nhất mới xong 2/3 bài. Khóa/mở, chọn chuyên đề và giới hạn toàn bộ câu hỏi/đáp án được kiểm thử với giao diện mount thật; bộ kiểm thử dữ liệu bao phủ tất cả 107 chuyên đề hiện có trong HSK 1–9.
