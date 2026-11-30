# BUZZLINGO — Đánh giá và kế hoạch thương mại hóa

Ngày: 30/11/2026 · Mã nguồn gốc: `449db81387451e87cd77fa4d78fb2e17f4fdc8b8`.

## Quyết định đề xuất

Tiếp tục phát triển theo ngách **tiếng Trung giao tiếp cho người Việt mới bắt đầu**, với một chương trình 28 ngày có đầu ra cụ thể. Tập trung vào việc người học có quay lại và sử dụng được câu đã học trước khi mở rộng ngân sách thu hút khách hàng. Đây là đề xuất để kiểm chứng; chưa có dữ liệu người dùng, doanh thu hay chi phí thực tế để kết luận BUZZLINGO đạt hiệu quả thương mại ngang Duolingo/Airlearn.

Lời hứa nên thử nghiệm: **“Mỗi ngày một tình huống tiếng Trung: hiểu bằng tiếng Việt, luyện cùng Bắp & Blu, ôn đúng phần dễ quên.”** Các đầu ra chào hỏi, giới thiệu bản thân và gọi món cần được giáo viên đánh giá bằng rubric. Không quảng cáo thành thạo hoặc đỗ HSK sau 28 ngày.

## Đã đọc và xác minh

Đã đọc cấu trúc repository, `README.md`, `PROJECT_SOURCE.md`, `AUDIT.md`, các module điều phối, lưu tiến độ, SRS, nhận dạng giọng nói, cấu hình, đồng bộ, proxy AI, schema Supabase và kiểm thử. Đây là đánh giá mã nguồn, không phải kiểm toán hệ thống production hoặc dữ liệu học viên.

| Hạng mục | Bằng chứng trong repository | Hệ quả thương mại |
| --- | --- | --- |
| Thị trường đích | Giao diện tiếng Việt, Mandarin giản thể/Pinyin, Bắp và Blu | Có ngách và nhận diện riêng để thử nghiệm |
| Nội dung | Gói HSK 1–6; 5.456 từ theo cấu hình; sinh bài, ngữ pháp, hội thoại, viết | Khối lượng nội dung đã lớn; ưu tiên chất lượng và sequencing thay vì thêm cấp |
| Trạng thái nội dung | README ghi nội dung AI cần giáo viên duyệt; test kiểm cấu trúc/coverage | Qua test cấu trúc không chứng minh ngữ pháp, bản dịch hoặc hiệu quả sư phạm |
| Học tập | SRS theo mục × kỹ năng; attempt, retry, resume, checkpoint | Có nền tảng tốt cho vòng học–ôn–quay lại |
| Lưu dữ liệu | localStorage + đồng bộ Supabase tùy cấu hình; RLS trong SQL | Cần kiểm tra SQL đã áp dụng trên production, mất mạng và xung đột nhiều thiết bị |
| Nói | Ghi âm/tự đánh giá, Web Speech nhận dạng, phản hồi AI tùy chọn | Nhận đúng chữ không đồng nghĩa phát âm đúng thanh; chưa nên bán lời hứa chấm phát âm chuẩn |
| AI | Proxy nhiều nhà cung cấp; bộ đếm trong RAM, `DAILY_LIMIT` mặc định 0, khóa hạn mức có thể lấy `req.uid` từ client | Chưa đủ bảo vệ chi phí thương mại; CORS không thay thế xác thực và hạn mức bền vững |
| Doanh thu | Không tìm thấy luồng checkout, subscription entitlement hoặc webhook thanh toán trong phạm vi mã kiểm tra | Chưa có hệ thống thu tiền hoàn chỉnh |
| Đo sản phẩm | Có dữ liệu học cục bộ; chưa thấy pipeline sự kiện chuyển đổi/retention | Chưa thể suy ra D7/D30, CAC, chuyển đổi trả phí hay lợi nhuận từ UI |
| Offline | App tĩnh, nội dung lazy-load, manifest; không thấy service worker trong cây mã | Không coi “có manifest” là bảo đảm web offline đầy đủ |
| Tài liệu | Nhiều đoạn vẫn mô tả chỉ 1–3 bài, trong khi code đã có 6 cấp | Cần dùng trạng thái mã hiện tại và cập nhật tài liệu trước khi bán |

## Học gì từ Duolingo và Airlearn

| Tham chiếu | Quan sát từ nguồn chính thức | Áp dụng vào BUZZLINGO |
| --- | --- | --- |
| Duolingo | Tách streak khỏi mục tiêu ngày, thử nghiệm A/B để đo tác động quay lại | Giữ mục tiêu ngày riêng với hoạt động duy trì nhịp học; đừng ép hoàn tất nhiều câu mới công nhận đã học |
| Airlearn | Giải thích kiến thức trước, rồi luyện; bài ngắn và ôn cách quãng | Giữ phần giải thích tiếng Việt trước bài tập; sửa lỗi sai bằng ví dụ và ôn đúng lúc |
| Khác biệt của BUZZLINGO | Mandarin cho người Việt, chữ Hán, lỗi thanh điệu và ngữ cảnh Việt–Trung | Đầu tư corpus lỗi người Việt, audio được duyệt, phản hồi cụ thể và tình huống hữu dụng |

Duolingo báo cáo tăng D14 retention tương đối 3,3% trong thử nghiệm tách streak và daily goal. Đây là kết quả của họ, không phải dự báo mức tăng của BUZZLINGO. Airlearn cũng cung cấp tiếng Việt và tiếng Trung theo trang giới thiệu hiện tại: chỉ “có giao diện tiếng Việt” chưa đủ tạo khác biệt.

Nguồn đọc ngày 30/11/2026:

- [Duolingo: Improving the streak](https://blog.duolingo.com/improving-the-streak/).
- [Airlearn: trang do nhà phát triển cung cấp trên Google Play](https://play.google.com/store/apps/details?gl=us&hl=en&id=com.unacademy.antonio).

## Những thay đổi đã triển khai trong bản này

1. **Kế hoạch hôm nay:** ưu tiên bài đang dở → thẻ đến hạn → bài mới → luyện tổng hợp. Không làm mất bài đang dở khi đề xuất lượt ôn.
2. **Ôn theo quỹ thời gian:** 5/10/15 phút tương ứng tối đa 4/6/8 thẻ ban đầu. Sai có thể được đưa lại trong cùng lượt nên số câu thực tế có thể nhiều hơn. Nút Ôn tập thông thường vẫn tối đa 20 thẻ.
3. **Lịch hoạt động 7 ngày:** tính từ `days.attempts > 0`; không tạo hoạt động hoặc streak giả. Mục tiêu số câu độc lập với hoạt động ngày.
4. **Điểm dừng hợp lý:** đạt mục tiêu thì nói rõ có thể nghỉ; học thêm là lựa chọn. Kết quả bài có nhắc mục tiêu ngày và quay lại ôn.
5. **XP tích lũy:** lấy tổng từ thống kê ngày đã lưu, thay vì chỉ 3.000 attempt gần nhất. Không thể phục hồi dữ liệu đã bị người dùng xóa trước đó. Merge nhiều thiết bị vẫn dùng thuật toán ngày hiện có, chưa giải quyết triệt để việc hợp lịch sử đã bị cắt trên nhiều máy.
6. **Ngày lịch:** streak và lịch tuần dùng ngày địa phương, tránh đếm sai khi đổi giờ mùa hè.
7. **Hoàn thành trung thực:** không ghi hoàn thành mới khi bỏ qua mọi bài tập. Làm bài nhưng trả lời sai vẫn được ghi tiến độ và đưa vào ôn; không coi “đã hoàn thành” là “đã thành thạo”. Không hồi tố sửa trạng thái bài cũ.
8. **Thông tin chính xác:** cập nhật giới thiệu nội dung HSK 1–6 và lời nhắn cho người đã biết một ít.

Không đổi schema Supabase, không bật AI cho người dùng, không thu tiền, không gọi API AI trả phí, không triển khai production trong đợt này. Giao diện nói mục tiêu thời lượng là lựa chọn của người học, không cam kết mọi bài sẽ hoàn thành trong đúng thời lượng đó.

## Mô hình doanh thu cần thử nghiệm

| Gói đề xuất, chưa triển khai | Giá trị | Điều kiện trước khi bán |
| --- | --- | --- |
| Miễn phí | Khóa nhập môn có đầu ra, SRS cơ bản, tiến độ cá nhân | Người học đạt một thành công nhỏ trước khi gặp đề nghị nâng cấp |
| Plus | Chương trình tình huống đã duyệt, audio tốt, ôn lỗi và báo cáo tiến bộ sâu | Nội dung có quy trình duyệt; giá trị rõ hơn số lượng bài |
| AI luyện hội thoại | Vai diễn có mục tiêu, phản hồi phù hợp người Việt, quota minh bạch | Xác thực server, hạn mức tài khoản và toàn hệ thống, kiểm soát chất lượng và chi phí |
| Nhóm/lớp, giai đoạn sau | Bài giao theo lớp, báo cáo giáo viên, phản hồi có người hỗ trợ | Có nhu cầu đã xác nhận; không xây dashboard B2B ngay ở vòng đầu |

Chưa ấn định giá hoặc mở thanh toán. Thử willingness-to-pay với 10–15 người đã học đủ một tuần, đưa mẫu gói cụ thể và hỏi lựa chọn mua; tách ý định mua khỏi thanh toán thật. Sau đó thử 2 mức giá trên cùng phạm vi quyền lợi, phân bổ người dùng ổn định và chỉ đo conversion khi có checkout thật. Không dùng giảm giá giả hoặc tuyên bố số học viên chưa có.

Giới hạn chi phí AI phải đi trước gói AI: quota từ user đã xác thực; trừ quota atomically ở kho dùng chung; giới hạn độ dài audio/token; timeout; chặn khi hết ngân sách hệ thống; đo chi phí trên mỗi người trả phí; fallback sang bài tập/SRS cục bộ khi quota hết. Đo ở percentile cao của usage, không chỉ mức trung bình. Không dùng “AI không giới hạn” trước khi có dữ liệu chi phí.

## Đo hiệu quả và tiêu chí quyết định

Các ngưỡng dưới đây là **mốc thử nghiệm nội bộ đề xuất**, không phải benchmark ngành hoặc kết quả đã đạt. Với pilot 20–30 người, dùng để tìm vấn đề và phỏng vấn; không suy rộng phần trăm nhỏ thành kết luận thống kê.

| Chỉ số | Định nghĩa cần thống nhất | Mốc thử nghiệm ban đầu |
| --- | --- | --- |
| Activation | Người mới hoàn thành bài 1 có ít nhất một attempt thực / người bắt đầu onboarding | ≥60%; ghi riêng mức coverage và tỉ lệ bỏ bước |
| D1 / D7 | Người có hoạt động học đúng ngày 1/7 sau ngày activation / cohort đã đủ tuổi đo | Đo baseline trước; D7 ≥25% là giả thuyết để thảo luận |
| Hoàn tất buổi | Phiên có kết quả / phiên bắt đầu, gộp resume cùng session_id | Tăng so với baseline, không đổi định nghĩa giữa thử nghiệm |
| Giữ nhớ sau 7 ngày | Đúng không gợi ý trên bài kiểm tra mới sau ≥7 ngày / số câu đủ điều kiện | ≥70% trên bộ do giáo viên duyệt; báo riêng từng kỹ năng |
| Chuyển đổi trả phí | Người mua đã xác nhận server / người được thấy gói, theo cohort | Chưa đặt kết luận trước khi có pilot trả phí |
| Biên đóng góp | Doanh thu thực nhận trừ refund, AI, audio, hạ tầng và hỗ trợ biến đổi | Dương trước khi mở rộng paid acquisition |
| Chi phí thu hút | Chi phí kênh / người mua mới được xác nhận | Chỉ tăng ngân sách khi thời gian hoàn vốn phù hợp dòng tiền |

Sự kiện tối thiểu ở giai đoạn kế tiếp: `onboarding_started`, `onboarding_completed`, `session_started`, `session_resumed`, `session_completed`, `session_exited`, `review_completed`, `offer_viewed`, `checkout_started`, `purchase_confirmed`, `subscription_cancelled`. Lưu event_id để bỏ trùng, anonymous/user ID có kiểm soát, session_id, content_version, experiment_variant và thời gian server; không đưa câu trả lời, giọng nói, tên hoặc email vào analytics mặc định. Purchase phải nhận từ webhook đã kiểm chữ ký, không tin sự kiện client.

Dữ liệu `attempts` bị cắt ở 3.000 lượt, `lessons.completedAt` là lần hoàn thành cuối: chưa đủ để đo chính xác toàn bộ funnel hoặc time-to-first-value. Chưa triển khai collector/dashboard trong bản sửa này. Khi chưa có hệ thống đo, có thể pilot có đồng ý chia sẻ dữ liệu và phỏng vấn, nhưng không tự nhận đã đo conversion.

## Lộ trình 90 ngày có điểm quyết định

| Giai đoạn | Việc ưu tiên | Điều kiện sang bước tiếp |
| --- | --- | --- |
| Ngày 1–14 | Review và chạy E2E bản sửa; giáo viên duyệt 7 buổi đầu; audio chuẩn; event schema và cohort baseline | Không mất tiến độ, không hoàn thành giả; người mới tự học được bài 1 |
| Ngày 15–30 | Pilot 20–30 người Việt; quan sát bỏ học, ôn lại ngày 7; phỏng vấn người rời đi | Biết trở ngại chính, sửa xong lỗi P0; có bằng chứng học được |
| Ngày 31–60 | Hoàn thiện chương trình 28 ngày; thử gói Plus và checkout sandbox; webhook/entitlement; ngân sách AI bền vững | Có bằng chứng willingness-to-pay, hệ thống quyền lợi và hoàn tiền hoạt động |
| Ngày 61–90 | Pilot thu phí nhỏ được chủ sản phẩm duyệt; thử 1–2 kênh thu hút; đánh giá cohort và chi phí | Duy trì/giữ nhớ không giảm, contribution dương; tăng quy mô từng bước |

Nguồn lực giả định: một người phát triển chính, người duyệt Mandarin–Việt và chủ sản phẩm có thể tuyển pilot. Nếu không có người duyệt nội dung, thu hẹp phạm vi; không dùng AI tự kiểm để thay nghiệm thu ngôn ngữ.

Kênh đầu tiên nên kiểm chứng: video ngắn sửa lỗi thanh điệu người Việt và landing page cho thử thách 7 ngày; liên kết từng kênh với activation/D7. Giới thiệu bạn bè chỉ thử sau khi người học có kết quả thực và tự nguyện chia sẻ. Chưa cần bảng xếp hạng toàn cầu, thêm ngôn ngữ hoặc viết lại toàn bộ sang Expo để kiểm chứng vòng học này.

## Bàn giao và giới hạn

Nhánh local: `improve/daily-learning-loop`. Quyền GitHub trả về `pull: true`, `push: false`; chưa đẩy nhánh, mở PR hoặc merge. Gói bàn giao có patch cùng kiểm thử và hướng dẫn áp dụng. Không suy diễn phiên GitHub khác có quyền ghi.

Xem `VALIDATION-2026-11-30.md` để biết kiểm thử thực tế và phần còn bị chặn. Trước release phải chạy kiểm thử trình duyệt, review nội dung và kiểm tra cấu hình production. Đánh giá này không xác nhận doanh thu, số người học hay chất lượng phát âm của hệ thống đang chạy.
