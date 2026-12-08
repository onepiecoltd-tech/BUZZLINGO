# Giải cứu Bắp & Blu

## Cách chơi

Mục Ôn tập có game platformer cảnh ngang do người chơi điều khiển. Chọn Blu cứu Bắp hoặc Bắp cứu Blu. Nhân vật toàn thân có tư thế đứng, chạy và nhảy; camera cuộn theo vị trí trên đường đến lâu đài. Màn chơi có nền đất, hố thực, quái và khối chắn.

- Giữ **← →** để đi trái/phải, thả phím để dừng. Trên điện thoại, giữ các nút mũi tên dưới bản đồ rồi thả để dừng.
- Gần vật cản tiếp theo, bấm **↑ / Space** hoặc nút **Câu hỏi để nhảy**. Đi đến cờ của vật cản cũng tự mở câu hỏi. Nhân vật đứng lại khi trả lời.
- Từ Hán hiện phía dưới cảnh. Chạm nghĩa đúng hoặc bấm **1–3** để trả lời. Đúng trong hạn sẽ tạo cú nhảy qua hố/quái/khối chắn; vật cản chỉ được tính là vượt sau khi nhân vật đáp xuống an toàn. Tiếp tục dùng mũi tên để đi.
- Mỗi màn có **8 chướng ngại và 3 tim**. Phải vượt thành công cả 8, sau đó **tự đi đến lâu đài** để hoàn tất giải cứu.
- Chọn sai hoặc hết giờ sẽ có hoạt cảnh rơi/va chạm và mất một tim. Xem lại chữ Hán, pinyin, nghĩa rồi bấm **Quay lại checkpoint** để về điểm an toàn trước chính vật cản chưa vượt. Lần thử tiếp dùng câu hỏi tiếp theo; vật cản vẫn chờ một câu đúng để đi qua.
- Mỗi lượt chuẩn bị **10 câu hỏi** từ phần ôn đã chọn: đủ cho 8 cú nhảy thành công và tối đa 2 lần thử lại khi còn tim. Những câu chưa hiện không ghi đáp án hoặc cộng XP. Hết cả 3 tim sẽ kết thúc lượt và hiện các từ cần ôn.
- Nhịp 6, 9 hoặc 16 giây **chỉ bắt đầu khi câu hỏi mở**. Đi lại và đọc phản hồi không tiêu tốn thời gian trả lời. Có chế độ tập nhảy không tính giờ.
- Nút Tạm dừng, phím **P/Esc**, chuyển tab hoặc mất tiêu điểm cửa sổ đều giữ vị trí, cú nhảy và thời gian còn lại, đồng thời bỏ trạng thái giữ phím/nút di chuyển. Người chơi cần chủ động tiếp tục và điều khiển lại.
- Mở bài học/ôn tập thông thường khi đang chơi sẽ tạm dừng game và nhường phím cho bài học. Đóng bài học vẫn giữ game ở trạng thái dừng, chỉ chạy tiếp khi người học chọn Tiếp tục.

Đi lùi dừng ở mép an toàn của hố hoặc khối chắn đã vượt. Cú nhảy sớm giữ đủ khoảng trống để toàn thân vượt vật cản trước khi hạ xuống. Game dùng nhân vật và hình ảnh của BUZZLINGO, không dùng tài sản Mario/Flappy Bird.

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
- `rescue-platformer.js`: thế giới, nền đất/hố/vật cản, vị trí nhân vật, camera, chuyển động hai chiều, cú nhảy, checkpoint, đồng hồ câu hỏi và điều kiện giải cứu.
- `rescue-game.js`: dựng cảnh từ tọa độ thế giới, điều khiển bàn phím/cảm ứng, câu hỏi từ chuyên đề đã hoàn thành, vòng lặp khung hình, dừng/tiếp tục và đổi tài khoản.
- `rescue-game.css`: cảnh platformer, camera cuộn, nhân vật và bố cục responsive; giảm chuyển động trang trí theo thiết lập thiết bị.
- `dist/assets/rescue/{bap,blu}-sprite.webp`: mỗi ảnh lossless RGBA 2172×724, ba ô 724×724. Tải khi mở game; chỉ bắt đầu sau khi cả hai ảnh sẵn sàng. Nếu tải lỗi có nút thử lại.

Hai dải ảnh được tạo bằng công cụ imagegen tích hợp, dựa trên mẫu linh vật của dự án. Không gọi API AI trả phí hay mua credits. Prompt, nguồn và tư thế nằm trong [design/rescue/README.md](../design/rescue/README.md).

Ảnh WebP lossless giữ nguyên từng pixel RGBA của PNG gốc. Để lưu mã nguồn qua các phần văn bản nhỏ, `design/rescue/source/manifest.json` liệt kê 19 phần base64 cho mỗi ảnh, tối đa 65.536 ký tự mỗi phần, cùng kích thước và SHA256. `npm run build` dùng duy nhất thư viện có sẵn của Node để ghép đúng các phần đã liệt kê, kiểm tra checksum và tạo hai ảnh trong `dist/assets/rescue/`. Không xử lý lại hình ảnh, không đổi tư thế hay độ phân giải và không cần mạng. Các tệp WebP sinh ra được bỏ qua trong Git; bước này tự chạy trước test, serve và khi Netlify build.

## Kiểm chứng

`npm test` đạt **266/266**, không có ca lỗi hoặc bỏ qua. Trong đó có 18 kiểm thử vật lý bản đồ mới và 22 kiểm thử giao diện game chạy cùng engine, nguồn câu hỏi và Store. Kiểm tra cú pháp JavaScript, build ảnh có kiểm tra SHA256 và `git diff --check` đều đạt.

Đã đối chiếu dữ liệu RGBA của hai WebP với PNG gốc và xác nhận giống từng pixel; ghép lại từ các phần base64 tạo ra WebP giống từng byte với bản lossless đầu vào.

Các nhóm kiểm thử cho phần giải cứu:

- `rescue-learning.test.js`: điều kiện hoàn thành HSK/chuyên đề, câu hỏi và tất cả đáp án thuộc đúng phạm vi, nghĩa trùng, HSK 1–9, dữ liệu đồng bộ, thời gian phản hồi, XP/SRS và tài khoản.
- `rescue-platformer.test.js`: đi/dừng hai chiều, không tự chạy, câu hỏi chỉ mở gần vật cản, giới hạn bước chuyển động khi khung hình chậm, đáp xuống mới tính vượt, thử lại cùng checkpoint, 8 cú nhảy đúng rồi đi đến đích, camera, tạm dừng và thao tác cũ. Kiểm tra va chạm lấy mẫu mỗi 1 ms qua tất cả 8 vật cản cho cả nhảy sớm và nhảy tại cờ, bảo đảm toàn thân qua vật cản trước khi hạ xuống.
- `rescue-game.test.js`: mount giao diện thật với Store/Platformer/Learning; bàn phím trái/phải, ↑/Space, chọn đáp án, thả phím, giữ/thả nút cảm ứng, vị trí cảnh và camera; pause/ẩn tab/mất tiêu điểm, nhường phím cho bài học, đổi tài khoản, callback cũ và trọn lượt thắng/thua.

Khóa/mở, chọn chuyên đề và giới hạn toàn bộ câu hỏi/đáp án được kiểm thử với giao diện mount thật. Bộ kiểm thử dữ liệu bao phủ tất cả 107 chuyên đề hiện có trong HSK 1–9. Điểm game, XP học tập, thử lại vật cản và hết giờ được kiểm tra riêng.

Kiểm tra trình duyệt xác nhận hồ sơ có 340 XP vẫn bị khóa khi chuyên đề gần nhất mới xong 2/3 bài. Trên hồ sơ QA tách biệt đã hoàn thành chuyên đề Chào hỏi, bản đồ ở độ rộng 1024 px và 360 px hiển thị không tràn ngang. Đã thử đi đến gần hố, dùng ↑ mở câu hỏi, trả lời đúng để nhảy và quan sát camera cuộn; chọn sai ở quái làm mất tim và quay về checkpoint của chính vật cản đó. Lớp tạm dừng hiển thị được trên điện thoại.

Luồng vượt đủ 8 vật cản rồi đi đến lâu đài được xác minh bằng kiểm thử mount tích hợp với engine, nguồn câu hỏi và Store thật.
