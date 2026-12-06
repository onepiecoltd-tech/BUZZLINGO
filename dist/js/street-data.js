/* Curated story entrances to the existing curriculum. Dialogue stays in its source pack. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.Buzz = root.Buzz || {}).StreetData = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const scenes = {
    neighborhood: { alt: 'Phố Bắc Kinh với cổng nhà, sân nhỏ và quán bánh bao bên lối đi nắng vàng.' },
    market: { alt: 'Chợ sáng với quầy hoa quả, thư viện mái xanh và chiếc taxi bên đường.' },
    city: { alt: 'Quảng trường thành phố với quán cà phê, xưởng học tập và vườn triển lãm.' },
    forum: { alt: 'Sân văn hóa với hội trường khu phố, phòng nghiên cứu và bục giao lưu ngoài trời.' }
  };
  // A phraseIndex points to an unchanged dialogue line in the linked lesson.
  const stop = (id, lessonId, title, place, glyph, phraseIndex, story, goal, recall, tip) => ({ id, lessonId, title, place, glyph, phraseIndex, story, goal, recall, tip });
  const chapters = [
    { id: 'hello', level: 1, title: 'Phố chào hỏi', subtitle: 'Một buổi sáng ở Bắc Kinh. Ba nơi ghé lại, ba điều bạn có thể nói.', scene: 'neighborhood', stamp: 'Buổi sáng đầu tiên', icon: '你好', stops: [
      { ...stop('hello', 'l1-nihao', 'Lời chào đầu tiên', 'Cổng khu phố', '你', 0, 'Blu hơi ngại khi gặp người lạ. Bắp mỉm cười: “Bắt đầu bằng một lời chào nhé!”', 'Chào một người bạn mới bằng tiếng Trung.', 'Thử nhìn Bắp và chào một lần, không nhìn câu mẫu.', 'Nghe trước, nhắc lại, rồi thử nói khi đã che mẫu.'), phrase: { zh: '你好！', py: 'Nǐ hǎo!', vi: 'Xin chào!' } },
      { ...stop('name', 'h1-01', 'Mình làm quen nhé', 'Sân nhà bên', '名', 0, 'Một người bạn vẫy tay từ sân nhà. Blu muốn hỏi tên để lần sau còn chào nhau.', 'Hỏi tên và giới thiệu tên của bạn.', 'Bạn mới đang chờ. Thử hỏi tên mà không nhìn câu mẫu.', 'Dùng 我叫… (Wǒ jiào…) rồi thêm tên của bạn để trả lời.'), phrase: { zh: '你叫什么名字？', py: 'Nǐ jiào shénme míngzi?', vi: 'Bạn tên là gì?' } },
      { ...stop('breakfast', 'h1-24', 'Một bữa sáng ấm', 'Quán bánh bao', '早', 0, 'Mùi bánh bao nóng kéo cả hai tới quán nhỏ. Bắp hỏi Blu muốn ăn gì vào buổi sáng.', 'Nói bạn ăn gì và uống gì vào bữa sáng.', 'Thử nói “Mình ăn hai cái bánh bao” khi đã che câu mẫu.', 'Nhắc theo từng cụm: 我吃 / 两个 / 包子, rồi nối lại thành câu.'), phrase: { zh: '我吃两个包子。', py: 'Wǒ chī liǎng gè bāozi.', vi: 'Mình ăn hai cái bánh bao.' } }
    ] },
    { id: 'market', level: 1, title: 'Chợ sáng tự lập', subtitle: 'Blu cầm danh sách đi chợ. Lần này, bạn giúp em hỏi giá, tìm đường và chọn cách về nhà.', scene: 'market', stamp: 'Tự mình thử nhé', icon: '买', stops: [
      stop('price', 'h1-28', 'Hỏi giá một món đồ', 'Quầy hoa quả', '钱', 0, 'Blu chọn được món muốn mua nhưng chưa biết giá. Bắp nhường lượt nói cho bạn.', 'Hỏi giá và nghe số tiền trước khi mua.', 'Che mẫu, chỉ vào một món đồ và thử hỏi giá.', 'Nghe cả câu, rồi tách cụm 这个 / 多少钱. Thử đổi món đồ nhưng giữ cách hỏi.'),
      stop('directions', 'h1-41', 'Thư viện ở đâu nhỉ?', 'Thư viện nhỏ', '路', 0, 'Mua xong, cả nhóm muốn ghé thư viện. Bạn giúp Blu mở lời hỏi người bên đường.', 'Hỏi đường lịch sự và nhận ra bên trái, bên phải.', 'Bạn cần đến thư viện. Hãy tự mở lời hỏi đường.', 'Dùng tay chỉ hướng khi nghe để gắn từ với chuyển động.'),
      stop('ride', 'h1-39', 'Chọn đường về nhà', 'Điểm đón xe', '车', 5, 'Túi đồ đã đầy. Bắp và Blu đứng bên đường, kể cho nhau thường đi lại bằng gì.', 'Nói bạn thường đi bằng phương tiện nào.', 'Không nhìn mẫu, kể cách bạn thường đi lại.', 'Nghe từng câu ngắn, nghỉ một nhịp rồi nhắc lại. Thay thông tin bằng thói quen của bạn.')
    ] },
    { id: 'neighbors', level: 2, title: 'Khu phố của chúng mình', subtitle: 'Một buổi gặp mặt do Blu thu xếp: chọn quán, tìm điểm hẹn rồi rủ bạn khám phá nơi mới.', scene: 'market', stamp: 'Một ngày hẹn bạn', icon: '街', stops: [
      stop('menu', 'h2-34', 'Chọn quán cùng nhau', 'Quán trong chợ', '餐', 2, 'Bắp thích thử món mới, Blu muốn xem thực đơn trước. Bạn giúp cả nhóm gọi người phục vụ.', 'Xin thực đơn và trao đổi lựa chọn ăn uống.', 'Tưởng tượng người phục vụ vừa đến. Bạn sẽ nói gì?', 'Nghe mẫu một lần, che chữ Hán rồi nói lại theo nghĩa tiếng Việt.'),
      stop('square', 'h2-43', 'Tìm điểm hẹn', 'Lối ra quảng trường', '路', 1, 'Ăn xong, nhóm hẹn nhau ngoài quảng trường. Blu chưa quen đường nên cần bạn giúp hỏi.', 'Hỏi đường và nghe chỉ dẫn đi thẳng, đi qua.', 'Thử hỏi đường đến quảng trường mà không đọc mẫu.', 'Vẽ đường đi bằng ngón tay khi nghe từng chỉ dẫn.'),
      stop('campus', 'h2-48', 'Một lời rủ ngày mai', 'Ghế đợi bên đường', '学', 0, 'Từ điểm hẹn, Bắp kể về trường đại học gần đó. Blu muốn rủ mọi người đi tham quan ngày mai.', 'Rủ bạn tham gia một hoạt động và nói về mong muốn.', 'Bạn muốn rủ ai đi tham quan? Thử nói lời mời.', 'Giữ khung 明天我们去…吧 rồi đổi hoạt động thành điều bạn muốn làm.')
    ] },
    { id: 'friends', level: 3, title: 'Một thành phố, nhiều bạn', subtitle: 'Bạn mới, lịch hẹn mới và những kỷ niệm chung. Blu bắt đầu kể được nhiều hơn một câu.', scene: 'city', stamp: 'Những người bạn mới', icon: '友', stops: [
      stop('meetup', 'h3-03', 'Hẹn nhau cuối tuần', 'Quán cà phê', '约', 0, 'Blu muốn rủ nhóm bạn đi chơi. Bắp nhắc em hỏi xem mọi người có rảnh trước đã.', 'Hẹn gặp và chuẩn bị phương án nếu trời mưa.', 'Hãy rủ một người bạn đi chơi cuối tuần bằng lời của bạn.', 'Nói lời mời, rồi thêm thời gian. Trong bài học, thử giải thích nếu kế hoạch thay đổi.'),
      stop('school', 'h3-37', 'Chuyện trường lớp', 'Góc học tập', '学', 5, 'Trong góc học tập, Bắp hỏi về người em sắp vào đại học của bạn mới. Blu muốn biết bạn ấy học gì.', 'Hỏi về khoa, chuyên ngành và việc học.', 'Thử hỏi một người mới quen học chuyên ngành nào.', 'Ghép hai câu hỏi liên quan thành một lượt nói, nghỉ nhẹ giữa hai câu.'),
      stop('memories', 'h3-34', 'Kể chuyến đi của bạn', 'Vườn ảnh', '游', 2, 'Đi qua những bức ảnh thành phố, Blu nhớ chuyến đi đầu tiên. Bắp muốn nghe câu chuyện của bạn nữa.', 'Hỏi và kể về một trải nghiệm đã qua.', 'Kể nơi bạn từng đến và một điều còn nhớ.', 'Nghe để hiểu ý trước, sau đó kể lại bằng hai hoặc ba câu của riêng bạn.')
    ] },
    { id: 'independent', level: 4, title: 'Tự lập giữa phố lớn', subtitle: 'Tìm một nơi ở, chuẩn bị công việc và tập nói rõ quan điểm. Bạn cùng Blu đưa ra lựa chọn.', scene: 'city', stamp: 'Một khởi đầu tự lập', icon: '城', stops: [
      stop('apartment', 'h4-24', 'Một nơi để gọi là nhà', 'Quán hẹn xem nhà', '家', 0, 'Bắp mang thông tin căn hộ tới quán. Bạn giúp Blu tập mô tả căn nhà và hỏi những điều cần biết.', 'Mô tả căn hộ, đồ dùng và điều cần sửa.', 'Mô tả nơi bạn ở bằng hai chi tiết cụ thể.', 'Gắn mỗi từ với một góc trong nhà để dễ nhớ, rồi mô tả không nhìn mẫu.'),
      stop('interview', 'h4-59', 'Sẵn sàng cho buổi hẹn', 'Văn phòng nhỏ', '职', 3, 'Blu đã chuẩn bị hồ sơ. Trước buổi phỏng vấn, bạn cùng Bắp tập hỏi về công việc.', 'Hỏi về điều kiện làm việc và diễn đạt sự chuẩn bị.', 'Bạn muốn biết điều gì trước khi nhận việc? Thử hỏi.', 'Chia lượt nói thành câu hỏi chính và câu hỏi tiếp nối, thay vì đọc một mạch.'),
      stop('meeting', 'h4-61', 'Nói ý kiến có lý do', 'Bàn họp ngoài vườn', '议', 3, 'Một kế hoạch mới có nhiều ý kiến khác nhau. Blu cần bạn giúp nói rõ lý do mà vẫn lắng nghe.', 'Nêu ý kiến và giải thích khi chưa đồng ý.', 'Chọn một phương án và nói một lý do ủng hộ nó.', 'Nghe quan điểm trước khi trả lời. Tập nói lại ý của người kia rồi mới nêu lý do.')
    ] },
    { id: 'cafe', level: 5, title: 'Quán nhỏ, ước mơ lớn', subtitle: 'Góc giao lưu Việt–Trung bắt đầu từ một cuộc hẹn. Bắp và Blu cùng bạn tính chuyện ăn uống, chi phí và hợp tác.', scene: 'city', stamp: 'Góc giao lưu đầu tiên', icon: '创', stops: [
      stop('drinks', 'h5-30', 'Chọn món cho buổi gặp', 'Quầy cà phê', '饮', 1, 'Trước buổi giao lưu, Blu hỏi mọi người muốn uống gì. Bạn giúp nhóm nói rõ sở thích của mình.', 'Trao đổi về đồ ăn, đồ uống và lựa chọn cá nhân.', 'Bạn sẽ mời đồ uống và trả lời lời mời thế nào?', 'Đóng hai vai hỏi và đáp. Đổi sở thích để không chỉ ghi nhớ một đáp án.'),
      stop('budget', 'h5-58', 'Một ý tưởng cần tính toán', 'Bàn kế hoạch', '本', 1, 'Bắp kể về một quán cà phê đang gặp khó. Blu nhận ra muốn duy trì góc giao lưu cũng cần hiểu chi phí.', 'Nói về chi phí, vốn và tình hình hoạt động.', 'Dùng hai câu mô tả một khó khăn về chi phí.', 'Nhóm từ theo quan hệ vốn → chi phí → lợi nhuận, rồi giải thích bằng ví dụ.'),
      stop('resolve', 'h5-15', 'Giữ cuộc trò chuyện mở', 'Ghế vườn', '和', 4, 'Phân công chưa rõ khiến nhóm hiểu lầm nhau. Bắp mời mọi người ngồi lại, bạn giúp Blu mở lời.', 'Mô tả bất đồng và tìm cách hòa giải.', 'Thử nói một câu giúp cuộc trao đổi bớt căng thẳng.', 'Che mẫu, kể lại vấn đề từ hai phía trước khi đề xuất cách giải quyết.')
    ] },
    { id: 'culture', level: 6, title: 'Những cây cầu văn hóa', subtitle: 'Góc giao lưu được biết đến nhiều hơn. Nhóm của bạn chuẩn bị cuộc trò chuyện, chia việc và giới thiệu chương trình.', scene: 'city', stamp: 'Mang câu chuyện ra phố', icon: '桥', stops: [
      stop('languages', 'h6-42', 'Cà phê và câu chuyện', 'Góc giao lưu', '语', 4, 'Khách mới nói những ngôn ngữ khác nhau. Bắp kể cách luyện tiếng Trung, còn Blu muốn bắt chuyện.', 'Trao đổi về ngoại ngữ và thói quen giao tiếp.', 'Kể một cách bạn dùng ngoại ngữ trong đời sống.', 'Kể lại ý chính bằng lời của mình rồi thêm một trải nghiệm thật.'),
      stop('team', 'h6-45', 'Cùng nhau chia việc', 'Xưởng chuẩn bị', '协', 1, 'Chương trình có nhiều việc phải làm. Blu cần bạn giúp nói rõ ai phụ trách phần nào.', 'Phân công, phối hợp và đề nghị hỗ trợ.', 'Tưởng tượng bạn điều phối một sự kiện. Hãy nhận một phần việc.', 'Dùng chủ thể + trách nhiệm + người phối hợp để nói rõ thay vì liệt kê từ rời.'),
      stop('broadcast', 'h6-54', 'Đưa tiếng nói tới người nghe', 'Góc giới thiệu', '闻', 2, 'Bắp và Blu chuẩn bị giới thiệu chương trình. Bạn cùng nhóm tìm cách để người nghe đặt câu hỏi.', 'Trao đổi về truyền thông và tương tác với khán giả.', 'Giới thiệu một cách khán giả có thể góp ý cho chương trình.', 'Tóm tắt ai nói, nói với ai và phản hồi bằng cách nào trước khi trình bày.')
    ] },
    { id: 'community', level: 7, title: 'Tiếng nói cộng đồng', subtitle: 'Phòng sinh hoạt chung cần một kế hoạch mới. Bạn cùng Bắp và Blu lắng nghe cư dân trước khi đề xuất.', scene: 'forum', stamp: 'Cùng tìm tiếng nói chung', icon: '议', stops: [
      stop('listen-community', 'h7-story-1', 'Nghe trước khi quyết định', 'Hội trường', '听', 0, 'Mỗi cư dân sử dụng không gian theo một cách. Blu muốn nghe đủ các ý kiến trước khi thay đổi.', 'Lấy phản hồi và nói về điều kiện tạo đồng thuận.', 'Thử mở một cuộc trao đổi để lắng nghe nhu cầu.', 'Tóm tắt điều người khác nói trước khi bổ sung ý kiến của bạn.'),
      stop('proposal', 'h7-story-2', 'Một đề xuất có trách nhiệm', 'Bàn phương án', '议', 1, 'Bắp muốn không gian vừa thuận tiện vừa an toàn. Bạn giúp nhóm cân nhắc hai yêu cầu cùng lúc.', 'Trình bày hai yêu cầu cần đáp ứng đồng thời.', 'Dùng một câu nêu hai điều phương án của bạn cần bảo đảm.', 'Giữ cấu trúc 既要…也要… rồi thay hai yêu cầu bằng tình huống của bạn.'),
      stop('agreement', 'h7-story-3', 'Từ ý kiến tới việc làm', 'Sân chung', '行', 2, 'Nhóm đã có đề xuất được nhiều người ủng hộ. Blu muốn chốt một việc nhỏ có thể làm tuần tới.', 'Thương lượng và nêu bước triển khai cụ thể.', 'Nói một quyết định và thời điểm thực hiện.', 'Kết lại lượt nói bằng một hành động cụ thể, không chỉ nêu mong muốn.')
    ] },
    { id: 'research', level: 8, title: 'Phòng ý tưởng mở', subtitle: 'Nhóm thử nghiệm lịch sinh hoạt mới. Những con số ban đầu là điểm bắt đầu cho câu hỏi, chưa phải kết luận.', scene: 'forum', stamp: 'Hỏi kỹ, hiểu sâu', icon: '研', stops: [
      stop('sample', 'h8-story-1', 'Con số đến từ đâu?', 'Bàn khảo sát', '问', 1, 'Blu mang về mười câu trả lời. Bắp hỏi liệu nhóm nhỏ ấy có đại diện cho cả khu phố không.', 'Nêu giả thuyết và nhận ra giới hạn của mẫu.', 'Giải thích vì sao một nhóm trả lời nhỏ có thể chưa đủ.', 'Tách điều quan sát được khỏi điều bạn đang giả định.'),
      stop('evidence', 'h8-story-2', 'Bằng chứng nói được gì?', 'Phòng nghiên cứu', '证', 1, 'Buổi thử đầu tiên diễn ra tốt. Bạn giúp Blu kiểm tra xem còn cần bằng chứng gì trước khi kết luận.', 'Đánh giá suy luận và đề nghị thêm bằng chứng.', 'Nêu một kết luận tạm thời và điều còn cần kiểm chứng.', 'Đặt ba câu hỏi: biết gì, dựa vào đâu, còn thiếu gì?'),
      stop('limits', 'h8-story-3', 'Nói rõ điều chưa biết', 'Bục chia sẻ', '明', 0, 'Nhóm chuẩn bị báo cáo cho cư dân. Bắp muốn lời trình bày dễ hiểu và nói rõ giới hạn nghiên cứu.', 'Trình bày khách quan và chỉ ra giới hạn.', 'Thử nêu một giới hạn trong báo cáo của bạn.', 'Viết một ý ngắn, đọc thành tiếng rồi bỏ những từ làm ý khó hiểu hơn.')
    ] },
    { id: 'world', level: 9, title: 'Câu chuyện đi xa', subtitle: 'Từ một khu phố tới diễn đàn Việt–Trung. Bạn giữ ý nghĩa, nối những góc nhìn và kể câu chuyện ngày mai.', scene: 'forum', stamp: 'Cùng hiểu nhau hơn', icon: '世', stops: [
      stop('translate', 'h9-story-1', 'Giữ ý khi chuyển lời', 'Góc chuẩn bị', '译', 1, 'Bắp muốn kể chuyện khu phố cho khách Việt và Trung. Bạn giúp Blu chuyển tải ý nghĩa và sắc thái.', 'Cân bằng ý gốc và cách người nghe hiểu.', 'Giải thích một nét văn hóa bằng một ví dụ đời sống.', 'Diễn đạt ý trước, kiểm tra sắc thái sau; tránh thay từng từ một cách máy móc.'),
      stop('dialogue', 'h9-story-2', 'Nối hai góc nhìn', 'Bàn đối thoại', '同', 1, 'Các khách mời có lập trường khác nhau. Blu cần bạn giúp tìm điểm chung để cuộc trao đổi tiếp tục.', 'Thừa nhận bất đồng và giữ đối thoại.', 'Tóm tắt hai quan điểm rồi nêu một điểm chung.', 'Lắng nghe và diễn đạt lại đúng ý mỗi phía trước khi đề xuất cầu nối.'),
      stop('tomorrow', 'h9-story-3', 'Câu chuyện ngày mai', 'Sân khấu mở', '望', 1, 'Bắp và Blu mời bạn khép lại buổi giao lưu. Câu chuyện khu phố giờ có thêm bước tiếp theo do cả nhóm chọn.', 'Tổng kết nỗ lực chung và trình bày hướng hành động.', 'Kể điều đã làm được và một bước bạn muốn thực hiện tiếp.', 'Nối ba ý: điều đã học, ý nghĩa với mọi người và hành động tiếp theo.')
    ] }
  ];
  const positions = [[43, 36], [70, 53], [32, 70]];
  chapters.forEach((chapter) => chapter.stops.forEach((item, index) => Object.assign(item, {
    chapterId: chapter.id, level: chapter.level, scene: chapter.scene,
    x: positions[index][0], y: positions[index][1], coach: index === 1 ? 'blu' : 'bap', expression: index === 0 ? 'vui' : 'cuoi'
  })));
  return { chapters, scenes };
});
