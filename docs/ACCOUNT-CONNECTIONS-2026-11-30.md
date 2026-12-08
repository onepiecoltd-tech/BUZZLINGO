# BUZZLINGO — tài khoản AI, MCP và hồ sơ Sign in with ChatGPT

Cập nhật 30/11/2026. Quyết định của chủ dự án: (1) kết nối BUZZLINGO vào ChatGPT/Claude qua MCP để học trong cuộc trò chuyện; (2) chuẩn bị tích hợp và hồ sơ OpenAI cho web/app thương mại. Không yêu cầu người học tự lấy API key.

## Nói với AI · 07/12/2026

Vào **Hôm nay → Nói với AI**, chọn cấp HSK, sao chép lời nhắc và mở nhà cung cấp. Người học đăng nhập, bật mic và trò chuyện tại đó. Chín tình huống sử dụng cùng từ vựng với bài điền từ trong BUZZLINGO. Máy chủ MCP chỉ trả vai, mục tiêu, từ gợi ý, câu mở đầu và hướng dẫn dạy. Giọng nói và hạn mức thuộc dịch vụ đang mở. Kết quả cuộc trò chuyện chưa đồng bộ về BUZZLINGO.

| Dịch vụ | Cách dùng |
|---|---|
| ChatGPT | Chọn Live và bật plugin BUZZLINGO nếu gói và workspace cho phép. Có thể dán lời nhắc chứa sẵn tình huống. [Hướng dẫn Voice](https://help.openai.com/en/articles/20001274-chatgpt-voice) |
| Claude | Bật custom connector rồi mở biểu tượng sóng âm. Có thể lấy bài trong chat văn bản trước và chuyển sang Voice trong cùng cuộc trò chuyện. [Claude Voice](https://support.claude.com/en/articles/11101966-use-voice-mode) |
| Gemini | Ở Việt Nam, dán tình huống vào Gemini rồi mở Live trên thiết bị hỗ trợ. Google giới hạn custom apps theo khu vực, tài khoản và ngôn ngữ. Danh sách ứng dụng trong Live hiện chưa nêu MCP tùy chỉnh. [Custom apps](https://support.google.com/gemini/answer/17209137) · [Gemini Live](https://support.google.com/gemini/answer/15274899) |

Công cụ mới có tên `buzzlingo_get_voice_scenario` và chỉ nhận `level` là số nguyên từ 1 đến 9. Người đã thêm MCP có thể cần làm mới danh sách công cụ. Nếu dịch vụ chưa nhận công cụ mới, lời nhắc chứa đủ nội dung để học.

## Trạng thái bàn giao ngày 30/11/2026

- Đã viết connector MCP cung cấp 6 bài nhập môn, bài tập và phản hồi trắc nghiệm; dùng cùng nguồn nội dung với web.
- Đã thêm Cá nhân → Học với tài khoản AI của bạn, hướng dẫn thêm connector và sao chép URL khi có cấu hình.
- Đã kiểm thử xử lý giao thức và HTTP cục bộ. Chưa triển khai HTTPS, chưa cài connector hoặc nghiệm thu trên tài khoản ChatGPT/Claude thật.
- Sign in with ChatGPT thương mại: tài liệu thiết kế và hồ sơ nháp; chưa có client ID/đồng ý đối tác, chưa triển khai OAuth hoặc quyền dùng gói ChatGPT.
- Không có kết nối quota trực tiếp với Claude/Gemini/Muse; không có nút giả báo “đã kết nối”. Không lấy cookie/session token từ trình duyệt.

## 1. Khả năng từng nhà cung cấp

| Dịch vụ | Điều đã xác minh | Quyết định cho BUZZLINGO |
|---|---|---|
| ChatGPT | Sign in with ChatGPT có quyền sử dụng gói cá nhân cho yêu cầu AI đủ điều kiện. Tài liệu công khai phân biệt ứng dụng OSS/cục bộ với ứng dụng trả phí hoặc chạy từ xa cần tham gia chương trình [A1–A3] | MCP trước; đăng ký chương trình thương mại. Không dùng luồng đăng ký OSS để giả định bản SaaS được phép |
| Claude | Quy định không cho ứng dụng bên thứ ba cung cấp đăng nhập Claude.ai hoặc trung gian thông tin đăng nhập để gọi AI thay người dùng [A4]. Custom MCP được hỗ trợ trong Claude [A5] | Học trong Claude qua connector; không xây proxy từ cookie/token Claude.ai |
| Gemini | Quota gói Google AI trong AI Studio chỉ áp dụng trong giao diện AI Studio; credits dành cho API là cơ chế riêng, cần khóa API [A6] | Chưa đáp ứng yêu cầu dùng quota trực tiếp trong BUZZLINGO mà không lấy API key |
| Muse / Meta AI | Repo hiện gọi Muse Spark qua Meta Model API. Meta có Muse Code với đăng nhập trình duyệt và SDK riêng [A7], nhưng các tài liệu đã đọc chưa đủ xác nhận quyền chuyển hạn mức tài khoản Meta AI vào app học thương mại | Chưa kích hoạt kết nối quota. Cần xác minh sản phẩm/gói, quyền SDK và phương án thương mại trước khi triển khai |

Đính chính nhận định nghiên cứu ban đầu: tài liệu “ChatGPT/API tính phí riêng” không đủ để kết luận ChatGPT không hỗ trợ dùng gói trong app. Sign in with ChatGPT là khả năng riêng, cần đúng quyền, loại ứng dụng và phạm vi đã đăng ký. Có một số chương trình credits API kèm gói; không đồng nhất credits đó với quota chat.

## 2. Luồng MCP đã viết

Người học đăng nhập trên ChatGPT/Claude → thêm endpoint BUZZLINGO → bật connector trong cuộc trò chuyện → AI gọi bài học từ BUZZLINGO → AI dạy và gọi công cụ kiểm tra đáp án khi người học trả lời.

AI hoạt động trong dịch vụ của người học. Connector không chuyển token/hạn mức sang máy chủ BUZZLINGO, không tự gọi mô hình và không biết số quota còn lại. Quyền sử dụng phụ thuộc gói, workspace, khu vực và tính năng nhà cung cấp. Hosting connector vẫn có thể có chi phí hạ tầng.

| Công cụ | Đầu vào | Kết quả |
|---|---|---|
| `buzzlingo_get_voice_scenario` | `level` từ 1 đến 9 | Tình huống hội thoại cho Voice |
| `buzzlingo_list_lessons` | Không có | 6 bài theo thứ tự, mục tiêu; ghi rõ chưa đồng bộ tiến độ |
| `buzzlingo_get_lesson` | `lesson_id` từ danh sách | Giải thích, ví dụ, câu hỏi chưa kèm đáp án, hướng dẫn luyện 4 nấc |
| `buzzlingo_check_answer` | `lesson_id`, `choice` (đánh số từ 1) | Đúng/sai, đáp án và giải thích; không ghi XP, không chấm phát âm |

Bản đầu chỉ có nội dung công khai nên chọn **No authentication** khi thêm connector. BUZZLINGO không nhận thông tin đăng nhập AI. Không thêm dữ liệu hồ sơ/lịch sử học vào endpoint công khai này. Muốn đồng bộ cá nhân sau này phải làm OAuth cho tài khoản BUZZLINGO, phân quyền theo người học và lưu trữ phía server; đó là luồng khác với đăng nhập ChatGPT để dùng gói.

Không cung cấp audio qua MCP. Nền tảng có khả năng đọc Mandarin thì có thể hỗ trợ phần nghe, nhưng chất lượng chưa được nghiệm thu; nếu không có audio, bỏ qua bài chỉ kiểm tra nghe, không thay âm mẫu bằng chữ đáp án rồi tính như bài nghe. Ghi âm/TTS trong web vẫn độc lập.

### Triển khai endpoint

Mã:

- `server/learning-mcp.mjs`: logic công cụ, kiểm tra đầu vào, Streamable HTTP JSON response.
- `netlify/functions/learning-mcp.mjs`: adapter tại `/api/learning-mcp`.
- `tools/serve-learning-mcp.mjs`: chạy cục bộ bằng `npm run serve:mcp`, chỉ bind `127.0.0.1:8788`.

Server hỗ trợ nhánh giao thức `2026-07-28` với metadata/header từng request, `server/discover`; và các client dùng initialize `2025-11-25`, `2025-06-18`, `2025-03-26`. Không có SSE push, session riêng hoặc sampling. Đây là triển khai phạm vi hẹp, không tuyên bố đã được chứng nhận tương thích mọi client MCP. Tham chiếu [M1–M4].

1. Chủ dự án áp dụng patch và deploy web + Netlify functions trong môi trường thử nghiệm đã chọn.
2. Endpoint sẽ là `https://<domain-đã-triển-khai>/api/learning-mcp`. Đây là mẫu URL, chưa có địa chỉ đã triển khai trong bàn giao này.
3. Giữ `MCP_ALLOWED_ORIGINS` chỉ gồm origin tin cậy khi cần thêm; không dùng wildcard. Adapter đã nhận origin site từ Netlify, `https://chatgpt.com`, `https://claude.ai`. Cloud clients không có Origin được phép gọi bộ nội dung công khai.
4. Kiểm thử initialize/discovery, list và call qua HTTPS. Giới hạn body hiện là 16 KiB; bổ sung rate limiting ở gateway/hosting trước khi quảng bá công khai. Không ghi log body/token.
5. Chỉ sau khi endpoint hoạt động, đặt `mcpEndpoint` trong `dist/js/config.js` thành URL HTTPS đó. UI chỉ báo đã cấu hình, chưa tự khẳng định đã đăng nhập hay kết nối.
6. ChatGPT: Plugins → thêm custom MCP → Server URL → No authentication → tạo và cài plugin. Quyền workspace có thể giới hạn thao tác [A8].
7. Claude: Customize → Connectors → Add → Custom/Web → URL → No sign in; bật trong cuộc trò chuyện [A5].
8. Thử: “Dùng BUZZLINGO liệt kê bài nhập môn, rồi dạy tôi bài đầu bằng tiếng Việt, từng câu một.” Đối chiếu đủ 6 bài, phản hồi trắc nghiệm, không lộ đáp án trước và không báo đồng bộ XP.

Xóa connector ở dịch vụ để ngắt kết nối. Bản public không có refresh token BUZZLINGO cần thu hồi. Lịch sử trò chuyện tại dịch vụ tuân theo thiết lập của người học và chính sách của dịch vụ đó.

## 3. Thiết kế Sign in with ChatGPT thương mại — chưa triển khai

**Điều kiện trước khi kích hoạt:** OpenAI chấp thuận loại tích hợp thương mại/remote và cấp thông tin đăng ký, callback chính xác, phạm vi quyền dùng gói, yêu cầu lưu trữ và UI. Không suy ra đăng nhập danh tính đồng nghĩa có quyền inference [A2–A3].

Luồng dự kiến sau khi được chấp thuận:

1. Người học bấm Continue with ChatGPT; giải thích dùng hạn mức tài khoản đã chọn.
2. Backend tạo giao dịch một lần, có PKCE, state, nonce và thời hạn; chuyển tới luồng chính thức.
3. Callback xác minh state và lỗi từ chối; đổi code; xác minh chữ ký ID token/JWKS, issuer, audience, expiry, nonce. Chỉ kích hoạt quyền dùng gói khi grant thực tế có quyền đó.
4. Tách trạng thái: chưa kết nối; đang xác thực; đã đăng nhập nhưng chưa được dùng gói; sẵn sàng; chạm hạn mức; cần đăng nhập lại; ngắt kết nối. Không hiển thị số token còn lại khi không có dữ liệu chính thức.
5. Chọn model từ danh mục tài khoản. Adapter riêng xử lý Responses stream tới sự kiện hoàn tất; không tái dùng nguyên request Chat Completions của proxy cũ. Các ràng buộc preview hiện có gồm `store:false`, `stream:true`, giới hạn tham số và không nhận audio theo luồng này [A9–A10]. Phải xác nhận lại cho hợp đồng thương mại.
6. Lưu credential ở nơi bảo vệ phía server/runtime, không trong localStorage hoặc renderer; tách theo identity và client/workspace. Làm refresh tuần tự và thu hồi phiên [A11].
7. Hết quota hoặc không đủ điều kiện thì dừng, hướng dẫn quản lý Usage. Không tự chuyển sang API trả phí hoặc dùng credits như phương án dự phòng. Lỗi giữa stream không coi là kết quả hoàn chỉnh [A12].

Không dùng OAuth client ID của Codex, không thu cookie, không gọi endpoint nội bộ `backend-api`. Với thương mại, chờ đăng ký chính thức thay vì triển khai thử dưới danh tính OSS.

## 4. Hồ sơ đăng ký OpenAI — bản nháp để chủ dự án rà soát

Kênh nêu trong tài liệu chính thức: https://openai.com/form/sign-in-with-chatgpt-interest/ . Chưa gửi biểu mẫu hoặc liên hệ thay chủ dự án.

**Product name:** BUZZLINGO.

**Source repository:** https://github.com/onepiecoltd-tech/BUZZLINGO . Không dùng sự tồn tại của repo để khẳng định giấy phép OSS.

**Proposed integration:** Commercial web and desktop Mandarin learning app for Vietnamese learners; Sign in with ChatGPT with eligible ChatGPT plan usage. Separate initial integration: a public, read-only MCP curriculum connector used inside ChatGPT/Claude.

**Use case draft (English):**

BUZZLINGO helps Vietnamese beginners learn Mandarin from meaningful listening and phonetic contrasts to rhythm, useful phrases and conversation. We would like learners to authorize eligible use of their ChatGPT plan without manually creating API keys. The initial AI features would provide short explanations, guided practice and text-based roleplay. We distinguish learner self-assessment from verified quiz results and do not claim automatic pronunciation assessment. We plan explicit consent, clear account and connection status, protected credential storage, disconnect controls and a stop when plan usage is unavailable, without silently switching to paid API billing. We request guidance on eligibility for a commercial remotely hosted app, supported authentication and inference flows, model and modality availability, quota controls, data handling requirements and production review.

**Thông tin chủ dự án cần bổ sung trước khi gửi:** pháp nhân, người liên hệ/email công việc, domain sản phẩm sở hữu, URL privacy/terms/support, mô hình trả phí và mức giá dự kiến, vùng phát hành, nhóm tuổi, quy mô hiện tại/dự kiến, bản demo và môi trường callback. Chưa có dữ liệu xác minh cho các trường này; không tự điền bằng suy đoán.

**Câu hỏi gửi OpenAI:** quyền dùng plan cho web SaaS và Electron thương mại; quy trình cấp client/scopes; lưu token tại server của nhà phát triển có được phép; quyền audio/voice; hạn mức và cách tránh phát sinh credits ngoài ý muốn; yêu cầu xét duyệt/branding; chính sách với người dùng nhỏ tuổi; tài khoản Team/Business/workspace và vùng Việt Nam.

## Nguồn chính thức đã đọc

[A1] https://developers.openai.com/siwc

[A2] https://developers.openai.com/siwc/token-sharing-open-source.md

[A3] https://developers.openai.com/siwc/website.md

[A4] https://code.claude.com/docs/en/legal-and-compliance — Authentication and credential use.

[A5] https://support.claude.com/en/articles/11176164-use-connectors-to-extend-claude-s-capabilities

[A6] https://aistudio.google.com/docs/google-ai-plans — Limitations.

[A7] https://dev.meta.ai/docs/muse-code ; https://dev.meta.ai/docs/muse-code/auth ; https://dev.meta.ai/docs/overview

[A8] https://developers.openai.com/api/docs/guides/custom-mcp-server

[A9] https://developers.openai.com/siwc/token-sharing-open-source/models-and-inference.md

[A10] https://developers.openai.com/siwc/token-sharing-open-source/preview-limitations.md

[A11] https://developers.openai.com/siwc/token-sharing-open-source/profiles-and-sessions.md

[A12] https://developers.openai.com/siwc/token-sharing-open-source/errors-and-recovery.md

[M1] https://modelcontextprotocol.io/specification/2025-11-25/basic/transports

[M2] https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http

[M3] https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning

[M4] https://modelcontextprotocol.io/specification/2026-07-28/server/discover
