# BUZZLINGO iOS Personal Edition
Bản thử nghiệm cá nhân cho iPhone, iOS 17 trở lên. Không yêu cầu máy Mac hoặc đăng ký Apple Developer Program trả phí. GitHub Actions build bằng runner macOS tiêu chuẩn; gói IPA **chưa ký**, không thể cài trực tiếp. Không lưu tài khoản Apple vào GitHub.

## Tải và cài từ Windows
1. Mở https://github.com/onepiecoltd-tech/BUZZLINGO/actions và chọn lần chạy thành công của **BUZZLINGO native builds**. Tải artifact **BUZZLINGO-iOS-Personal-unsigned**, giải nén ZIP để lấy IPA.
2. Làm theo hướng dẫn Windows của AltStore Classic: https://faq.altstore.io/altstore-classic/how-to-install-altstore-windows (AltServer, iTunes và iCloud theo hướng dẫn chính thức).
3. Kết nối iPhone qua USB, chọn Tin cậy máy tính. Cài AltStore từ AltServer bằng Apple Account cá nhân; chỉ nhập thông tin vào công cụ cài trên máy của bạn. Nếu được yêu cầu, bật Developer Mode trong Settings > Privacy & Security và tin cậy nhà phát triển theo hướng dẫn AltStore.
4. Chuyển IPA vào ứng dụng Files trên iPhone. Mở AltStore > My Apps > +, chọn IPA. Nếu hỏi giữ hay bỏ app extensions, **giữ extension** để có widget. Không chọn gói Simulator.
5. Mở BUZZLINGO Personal, sau đó thêm widget từ màn hình chính. Chọn một trong ba kích thước; nhấn giữ widget và mở Sửa tiện ích để chọn cấp HSK. Nhấn Nghe để mở ứng dụng và phát audio offline.
6. Refresh All trong AltStore trước khi hết 7 ngày qua AltServer (cùng Wi-Fi hoặc USB): https://faq.altstore.io/altstore-classic/your-altstore.

## Khác biệt với bản chính thức
- Bundle ID và URL scheme riêng; không dùng App Group hay push entitlement. Mỗi widget chọn HSK độc lập bằng WidgetKit AppIntent; không tự nhận cấp HSK từ ứng dụng.
- Giữ kho từ 11.092 mục, âm thanh offline, Bắp/Blu, lịch mỗi giờ (iOS quyết định chính xác lúc làm mới), ba kích thước và giao diện sáng/tối.
- Đăng nhập BUZZLINGO và đồng bộ từ đã lưu bằng cơ chế có sẵn trong ứng dụng; không phải tài khoản Apple. Kiểm thử trên thiết bị và đồng bộ thực với tài khoản vẫn cần chủ thiết bị.
- Apple giới hạn Personal Team: thời hạn ứng dụng 7 ngày và số App ID/ứng dụng. Cần giữ extension khi ký lại. Không cam kết công cụ sideload tương thích trên mọi phiên bản iOS. Nếu widget mất sau khi ký, kiểm tra extension chứ không xóa hay ghi đè ứng dụng/dữ liệu.
- IPA dùng thử cá nhân, không phải bản App Store/TestFlight hoặc bản phân phối đại trà.
