# Phố ôn luyện: kết quả thật và lịch ôn theo kỹ năng

## Thay đổi ngày 08/12/2026

Phố ôn luyện HSK 1–9 giữ nguyên ba loại điểm hẹn cùng Bắp và Blu: hội thoại, ghép từ và nghe câu. Mỗi lần trả lời nay tạo bằng chứng học tập thay vì chỉ lưu một dấu hoàn thành.

- 27 nhiệm vụ sử dụng 72 mục nhận diện riêng: 18 lượt đáp lời, 27 cặp từ–nghĩa và 27 câu nghe.
- Lưu đáp án đầu, gợi ý, lượt sửa và thời gian trả lời. Câu sai có lời giải và một lượt luyện lại riêng.
- Tổng kết hiển thị số mục tự làm đúng lần đầu, số mục dùng gợi ý và XP thực nhận.
- Dấu trên bản đồ ghi nhận đã ghé điểm luyện. Dấu không được dùng như chứng nhận thành thạo hay hoàn thành cấp HSK.

## XP, SRS và thống kê

`review-learning.js` sử dụng mã ổn định `game-talk-hN-I`, `game-pairs-hN-I`, `game-listen-hN-I`. Kỹ năng tương ứng là đọc, nhớ nghĩa và nghe; các mã này tách khỏi thẻ tự điền từ `recall-*`. Chọn một câu đáp trong hội thoại không được tính là bằng chứng nói.

Chỉ câu đúng độc lập ở lần đầu trên mục mới hoặc đến hạn nhận XP. Câu đã xem gợi ý, sửa sau khi sai hoặc ôn lại trước hạn không nhận thêm XP. Lượt sửa lỗi được mở với `noReward` và `noSchedule`.

Mỗi mục chỉ cập nhật SRS ở phản hồi đầu trong nhiệm vụ. Câu sai được đưa vào lịch ôn từ ngày mai. Sửa ngay sau lời giải không đẩy lịch ôn xa hơn. Lượt dùng gợi ý có lịch khó hơn; ngày ôn cụ thể do SRS quyết định.

`game-assisted` đánh dấu câu có hỗ trợ; `game-practice` đánh dấu ôn trước hạn. Cả hai vẫn được lưu trong lịch sử và hoạt động học, nhưng không làm tăng số mẫu tính độ chính xác độc lập của kỹ năng. Nếu người học quên khi ôn sớm, SRS vẫn có thể rút ngắn lịch để phản ánh lần quên thật.

Các thẻ game được hỗ trợ trong Ôn theo lịch, Luyện câu hay sai và danh sách điểm yếu. Khi mở lại hoặc đồng bộ, app nhận ra mã game mà không phải tải toàn bộ chín gói HSK. Dữ liệu và dấu hoàn thành cũ vẫn được giữ; không cần đổi schema lưu trữ.

## Bài nghe và đánh giá

Mọi câu trắc nghiệm có kỹ năng nghe/thanh điệu và nguồn audio đều cần phát hoàn tất trước khi kiểm tra, kể cả nội dung cũ chưa có cờ `requireAudio`.

- Đang phát hoặc phát lại: chưa thể kiểm tra đáp án.
- Phát lỗi: có thể thử lại hoặc bỏ qua, không tạo điểm nghe hay lịch SRS giả.
- Phát lại thành công: xóa cờ lỗi cũ.
- Rời màn hình: callback âm thanh đến muộn không thể thay đổi câu mới.
- Trong phố, người không nghe được có thể mở câu mẫu để đọc. Đây là luyện đọc hỗ trợ, không tạo điểm nghe, thẻ nghe hoặc dấu trạm nghe cho lượt đó.

`assessment.js` đánh giá checkpoint và bài tự kiểm tra dựa trên toàn bộ bộ câu hỏi. Muốn đạt phải thực hiện đầy đủ và đúng ít nhất 80%. Nếu thiếu câu, bỏ qua, âm thanh không hợp lệ hoặc kết quả chưa được xác minh, màn hình báo **chưa đủ dữ liệu** và cung cấp nút làm lại. Kết quả các câu đã thực hiện vẫn được lưu, nhưng không cấp dấu đạt kiểm tra.

## Kiểm chứng

Các nhóm kiểm thử được thêm vào `npm test`:

- `review-learning.test.js`: toàn bộ chín cấp, mã thẻ và đáp án, âm thanh, gợi ý, sửa lỗi, lịch ôn, chơi lại, thay tài khoản, callback cũ và fallback câu mẫu.
- `assessment.test.js`: bộ câu đầy đủ, ngưỡng 80%, skip/degraded/unverified, câu thiếu và kết quả lặp.
- `app-assessment.test.js`: chạy logic điều phối thật với Store/SRS/Assessment/ReviewLearning thật để xác nhận việc chặn XP/SRS và dấu đạt, cũng như loại lượt sửa lỗi khỏi thống kê độc lập.
- `methods.test.js`: bổ sung các tình huống bắt đầu nghe, phát chưa xong, lỗi, thử lại, bỏ qua và dispose.

Kiểm tra giao diện trực tiếp gồm: hội thoại HSK 1 trả lời sai và dùng gợi ý; mở lượt sửa lỗi và xác nhận +0 XP; tải lại để thấy thẻ ôn được giữ; trạm nghe HSK 9 ẩn đáp án trước khi nghe hết; mở câu mẫu và xác nhận thông báo không tính điểm nghe.

## Phạm vi

Đây là cải tiến vòng học và tính trung thực của kết quả, không phải chứng nhận đã hoàn tất mọi mục tiêu HSK 1–9. Nội dung cần tiếp tục được giáo viên thẩm định; app không tự chấm phát âm và không đưa ra tuyên bố đã kiểm chứng hiệu quả ghi nhớ ở người học thật. Nhiệm vụ game đang dở vẫn bắt đầu lại khi rời phố; các phản hồi đã ghi, thẻ ôn và dấu hoàn thành vẫn được lưu.

Đợt này không thay đổi nhà cung cấp AI, không gọi API AI trả phí và không mua credits.
