/* Shared by the speaking room and its public, stateless MCP tool. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.Buzz = root.Buzz || {}).SpeakingTutor = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const foundations = [
    { id: 'hello', title: 'Chào Blu', place: 'Trước cổng nhà', goal: 'Chào lại một người vừa gặp.',
      model: '你好！', pinyin: 'nǐ hǎo', meaning: 'Xin chào!', chunk: '你好', cue: '你好！', transfer: 'Bây giờ Bắp mới đến. Bạn hãy chủ động chào Bắp trước nhé.', change: 'Đổi từ đáp lời sang chủ động chào người mới.' },
    { id: 'water', title: 'Xin một ly nước', place: 'Trong bếp', goal: 'Nói được mình muốn uống gì.',
      model: '我想喝水。', pinyin: 'wǒ xiǎng hē shuǐ', meaning: 'Mình muốn uống nước.', chunk: '喝水', cue: '你想喝什么？', transfer: '茶 nghĩa là trà. Hôm nay bạn muốn uống trà. 你想喝什么？', change: 'Chấp nhận 茶, 喝茶 hoặc một câu trọn ý. Sau đó mở rộng lời của người học thành 我想喝茶。' },
    { id: 'name', title: 'Làm quen bạn mới', place: 'Ở sân chơi', goal: 'Giới thiệu tên mình rồi hỏi tên bạn.',
      model: '我叫小林。', pinyin: 'wǒ jiào Xiǎolín', meaning: 'Mình tên là Tiểu Lâm.', chunk: '我叫', cue: '你好！你叫什么名字？', transfer: 'Mình vừa giới thiệu xong. Giờ bạn muốn biết tên mình thì hỏi thế nào?', change: 'Nhận mọi tên người học tự chọn. Nếu cần gợi ý câu hỏi, cho nghe 你叫什么名字？ rồi thử lại với người bạn khác.' },
    { id: 'food', title: 'Gọi món với Bắp', place: 'Ở quán mì', goal: 'Gọi món rồi đổi số lượng theo số người.',
      model: '我要一碗面。', pinyin: 'wǒ yào yì wǎn miàn', meaning: 'Cho mình một bát mì.', chunk: '一碗面', cue: '你好，想吃什么？', transfer: '两碗 là hai bát. Blu đến ăn cùng bạn. 你们要几碗面？', change: 'Nhận 两碗 hoặc 我要两碗面; hỏi lại số lượng nếu ý chưa rõ.' },
    { id: 'directions', title: 'Hỏi đường về nhà', place: 'Trước ga tàu', goal: 'Mở lời lịch sự để hỏi một địa điểm.',
      model: '请问，地铁站在哪里？', pinyin: 'qǐngwèn, dìtiězhàn zài nǎlǐ', meaning: 'Xin hỏi, ga tàu điện ngầm ở đâu?', chunk: '在哪里', cue: '你好，需要帮忙吗？', transfer: '洗手间 là nhà vệ sinh. Giờ bạn cần tìm nhà vệ sinh. Bạn sẽ hỏi người đi đường thế nào?', change: 'Chấp nhận 在哪儿 hoặc 这里有洗手间吗; trả lời như người chỉ đường.' },
    { id: 'together', title: 'Tự trò chuyện ở quán', place: 'Quán quen của Blu', goal: 'Dùng lời chào, gọi món và đáp một câu hỏi tiếp theo.',
      model: '你好，我要一碗面。', pinyin: 'nǐ hǎo, wǒ yào yì wǎn miàn', meaning: 'Chào bạn, cho mình một bát mì.', chunk: '我要一碗面', cue: '欢迎！今天想吃什么？', transfer: '还想喝点儿什么？', change: 'Nhớ món người học thực sự gọi. Lấy món đó làm ngữ cảnh rồi hỏi đồ uống. Chấp nhận cả lời từ chối lịch sự.' },
  ];
  const soundHints = {
    hello: '你好 viết nǐ hǎo. Khi nói liền, 你 thường lên gần thanh 2 trước 好 thanh 3. Mẫu chậm rồi tự nhiên: ní hǎo.',
    water: 'Trong 水 shuǐ, giữ phần đầu sh rồi chuyển liền sang uǐ; cho nghe riêng 水 trước khi nối 喝水.',
    name: 'Trong 叫 jiào, bắt đầu bằng j rồi hạ giọng ở thanh 4. Ghép 我叫 với tên người học.',
    food: 'Trong 一碗 yì wǎn, 一 đứng trước thanh 3 nên đọc yì. Nghe và nhắc cả cụm 一碗面.',
    directions: 'Trong 地铁站 dìtiězhàn, 站 zhàn có thanh 4. Nếu âm này chưa rõ, cho nghe 站, rồi 地铁站, rồi quay lại câu hỏi.',
    together: 'Nếu người học gặp khó ở nhịp, ngắt ngắn sau 你好, rồi nói liền 我要一碗面.',
  };
  const hskLessons = [
    [1, "h1-family", "Giới thiệu gia đình", "Sân trường", "Giới thiệu hai người và nói họ là ai.", "这是我妈妈，她是老师。", "zhè shì wǒ māma, tā shì lǎoshī", "Đây là mẹ mình, mẹ là giáo viên.", "我妈妈", "这是谁？", "朋友指着另一张照片问：这是谁？", "Đổi người trong ảnh. Hỏi thêm người đó làm nghề gì.", "妈妈 có âm thứ hai nhẹ. Đọc māma theo một nhịp."],
    [1, "h1-market", "Mua trái cây", "Chợ sáng", "Hỏi giá và nói mình muốn mua bao nhiêu.", "苹果多少钱一斤？我要两斤。", "píngguǒ duōshao yì jīn? wǒ yào liǎng jīn", "Táo bao nhiêu tiền một cân Trung Quốc? Tôi lấy hai cân.", "两斤", "你好，买点儿什么？", "苹果卖完了，只有香蕉。你要多少？", "Xác nhận mặt hàng và số lượng. Dùng mức giá giả định để người học hỏi lại.", "Phân biệt jīn thanh 1 với liǎng thanh 3. 一斤 đọc yì jīn."],
    [1, "h1-meet", "Hẹn gặp bạn mới", "Cổng trường", "Chào, hẹn giờ và xác nhận chỗ gặp.", "明天三点，我们在学校门口见。", "míngtiān sān diǎn, wǒmen zài xuéxiào ménkǒu jiàn", "Mai ba giờ, mình gặp nhau ở cổng trường.", "三点见", "你好！我们明天几点见？", "三点我没空。四点可以吗？", "Để người học xác nhận giờ mới và địa điểm hoặc đề xuất giờ khác.", "见 jiàn thanh 4. Ngắt nhịp sau thời gian, nói liền địa điểm."],
    [2, "h2-metro", "Đổi tàu", "Ga tàu", "Xác nhận tuyến và bến cần xuống.", "我在下一站换车，坐二号线。", "wǒ zài xià yí zhàn huàn chē, zuò èr hào xiàn", "Tôi đổi tàu ở bến tiếp theo để đi tuyến số 2.", "下一站换车", "你在哪一站换车？", "二号线今天停运。你能告诉我下一步怎么办吗？", "Cho người học hỏi tuyến thay thế rồi nhắc lại hướng dẫn.", "一 đứng trước 站 thanh 4 nên đọc yí."],
    [2, "h2-clinic", "Nói mình không khỏe", "Phòng khám", "Nêu triệu chứng và thời điểm bắt đầu.", "我从昨天开始咳嗽，今天还有点儿发烧。", "wǒ cóng zuótiān kāishǐ késou, jīntiān hái yǒudiǎnr fāshāo", "Tôi bắt đầu ho từ hôm qua, hôm nay còn hơi sốt.", "从昨天开始", "你哪儿不舒服？", "医生问：你什么时候开始发烧的？", "Cho người học phân biệt thời điểm bắt đầu ho và bắt đầu sốt.", "咳嗽 đọc késou, âm sau nhẹ. Ngắt giữa hai triệu chứng."],
    [2, "h2-exchange", "Đổi áo mua nhầm cỡ", "Cửa hàng", "Nêu vấn đề và hỏi đổi sang cỡ khác.", "这件衣服太小了，可以换大一点儿的吗？", "zhè jiàn yīfu tài xiǎo le, kěyǐ huàn dà yìdiǎnr de ma", "Áo này nhỏ quá, đổi sang cái lớn hơn một chút được không?", "换大一点儿的", "你想退货还是换货？", "大号只剩黑色的，你要换吗？", "Yêu cầu vừa nói chọn đổi hay thôi, vừa xác nhận màu/cỡ.", "衣服 đọc yīfu. Giữ câu hỏi thành một cụm sau chỗ ngắt."],
    [3, "h3-arrange", "Đổi lịch hẹn", "Rạp phim", "Đề xuất giờ mới và chia việc.", "电影改到七点了，我来买票，你负责订座。", "diànyǐng gǎi dào qī diǎn le, wǒ lái mǎi piào, nǐ fùzé dìngzuò", "Phim đổi sang bảy giờ. Mình mua vé, bạn đặt chỗ nhé.", "你负责订座", "电影改时间了，我们怎么办？", "我七点才下班，而且不会网上订座。", "Yêu cầu đề xuất giờ khác và phân công lại, mỗi lượt một câu hỏi.", "Tách ba vế. 负责 đọc fùzé, thanh 4 rồi thanh 2."],
    [3, "h3-directions-route", "Chỉ đường có điểm mốc", "Đầu phố", "Chỉ đường theo thứ tự để bạn tìm đúng nơi.", "过了红绿灯以后往左拐，银行就在右边。", "guò le hónglǜdēng yǐhòu wǎng zuǒ guǎi, yínháng jiù zài yòubiān", "Qua đèn giao thông rồi rẽ trái, ngân hàng ở ngay bên phải.", "往左拐", "请问，银行怎么走？", "前面的路封了。从地铁站出来该怎么走？", "Cho một đường thay thế bằng lời rồi yêu cầu người học chỉ lại cho người khác.", "拐 guǎi có âm cuối -ai. Giữ nhịp trong 往左拐."],
    [3, "h3-delivery", "Giải quyết đơn giao trễ", "Điện thoại", "Tóm tắt việc đã xảy ra và thống nhất cách nhận.", "我本来约的是下午三点，可现在还没收到。", "wǒ běnlái yuē de shì xiàwǔ sān diǎn, kě xiànzài hái méi shōudào", "Ban đầu tôi hẹn ba giờ chiều, nhưng giờ vẫn chưa nhận được.", "还没收到", "您好，您的包裹有什么问题？", "今天送不到。可以明天上午给您送吗？", "Yêu cầu hẹn lại giờ hoặc đề xuất gửi ở lễ tân, rồi xác nhận điều đã thống nhất.", "收到 shōudào có thanh 1 rồi thanh 4. Nhấn vào phần thay đổi thời gian."],
    [4, "h4-rent", "Hỏi điều khoản thuê nhà", "Căn hộ", "Làm rõ khoản nào đã gồm trong tiền thuê.", "如果租金不包括水电费，能把收费方式写进合同吗？", "rúguǒ zūjīn bù bāokuò shuǐdiànfèi, néng bǎ shōufèi fāngshì xiě jìn hétóng ma", "Nếu tiền thuê chưa gồm điện nước, có thể ghi cách tính phí vào hợp đồng không?", "写进合同", "你对租房合同还有什么疑问？", "房东说水费包含在内，电费另算。你还要确认什么？", "Yêu cầu nói lại đúng hai khoản trước khi hỏi cách tính hoặc kỳ thanh toán.", "Sau mệnh đề 如果 ngắt nhẹ. 合同 hétóng có hai thanh 2."],
    [4, "h4-complaint", "Nhờ đổi món phục vụ nhầm", "Quán ăn", "Giải thích sai sót, yêu cầu đổi món một cách lịch sự.", "我点的是不辣的，麻烦您帮我换一份。", "wǒ diǎn de shì bú là de, máfan nín bāng wǒ huàn yí fèn", "Tôi gọi món không cay, phiền anh chị đổi giúp tôi một phần.", "麻烦您", "请问这道菜有什么问题？", "不辣的菜要等二十分钟，您愿意等吗？", "Người học cần giải thích được ưu tiên và đề xuất cách xử lý.", "不 trước 辣 thanh 4 đọc bú. Giữ 麻烦 nhẹ ở âm thứ hai."],
    [4, "h4-schedule", "Thương lượng ca làm", "Nơi làm việc", "Đưa lý do, đề xuất bù ca và chốt lịch.", "周五我得去医院复诊，能和你换个班吗？", "zhōuwǔ wǒ děi qù yīyuàn fùzhěn, néng hé nǐ huàn ge bān ma", "Thứ Sáu tôi phải đi tái khám, đổi ca với bạn được không?", "换个班", "你想换哪一天的班？", "周五我只能上半天，你能怎么安排？", "Đưa một phương án có người phụ trách giờ còn trống rồi xác nhận.", "得 ở đây đọc děi. Ngắt sau lý do để đề nghị dễ nghe."],
    [5, "h5-supplier", "Chọn nhà cung cấp", "Quán cà phê", "So sánh giá, điều kiện giao hàng và đề xuất thử.", "虽然这家报价低，但交货不稳定，我建议先小批量试订。", "suīrán zhè jiā bàojià dī, dàn jiāohuò bù wěndìng, wǒ jiànyì xiān xiǎopīliàng shìdìng", "Tuy bên này báo giá thấp, giao hàng lại thất thường. Tôi đề nghị đặt thử lô nhỏ.", "小批量试订", "哪家供货商更适合这家店？", "另一家报价高百分之十，却能当天补货。你会改变建议吗？", "Yêu cầu cân đối chi phí với rủi ro thiếu hàng và nêu điều kiện đổi quyết định.", "Dùng nhịp ngắn sau 虽然 và nhấn tương phản ở 但."],
    [5, "h5-plan", "Đề xuất kế hoạch du lịch", "Nhóm bạn", "Cân nhắc hai phương án theo ngân sách và thời tiết.", "与其赶三个景点，不如留出半天应对天气变化。", "yǔqí gǎn sān ge jǐngdiǎn, bùrú liúchū bàntiān yìngduì tiānqì biànhuà", "Thay vì chạy ba điểm tham quan, nên chừa nửa ngày đề phòng thời tiết thay đổi.", "留出半天", "我们只有一天，怎么安排比较好？", "其中一个人只有上午有空。你现在怎么安排？", "Đưa lịch mới và giải thích lựa chọn bằng ít nhất một tiêu chí.", "Giữ hai vế 与其…不如 cân nhịp, làm rõ trọng tâm ở lựa chọn sau."],
    [5, "h5-review-project", "Báo cáo việc trễ hạn", "Cuộc họp nhóm", "Giải thích nguyên nhân, biện pháp và mốc kiểm tra.", "进度落后主要是因为资料没到齐，我会先完成能核实的部分。", "jìndù luòhòu zhǔyào shì yīnwèi zīliào méi dào qí, wǒ huì xiān wánchéng néng héshí de bùfen", "Tiến độ chậm chủ yếu vì hồ sơ chưa đủ. Tôi sẽ làm trước phần có thể xác minh.", "能核实的部分", "为什么报告还没有交？", "资料最早下周才到，但客户想周五看到结果。", "Yêu cầu phân biệt bản tạm và bản cuối, nêu thời điểm cập nhật.", "Ngắt sau nguyên nhân. Nhấn 先 để làm rõ thứ tự."],
    [6, "h6-festival", "Điều phối lịch tập", "Hậu trường", "Xử lý xung đột bằng phương án và phương án dự phòng.", "我们先错开彩排时间，要是还冲突，就启用备用场地。", "wǒmen xiān cuòkāi cǎipái shíjiān, yàoshi hái chōngtū, jiù qǐyòng bèiyòng chǎngdì", "Mình xếp lệch giờ tập trước. Nếu vẫn trùng, dùng địa điểm dự phòng.", "启用备用场地", "两个团队都想用大厅，你打算怎么协调？", "备用场地今天也用不了。如何调整才公平？", "Đòi hỏi phương án có tiêu chí công bằng và người thông báo.", "Đọc rõ cǎipái và chōngtū. Tách phương án chính và dự phòng."],
    [6, "h6-service", "Phản hồi khiếu nại", "Quầy dịch vụ", "Xác nhận vấn đề, đưa giải pháp và cam kết cập nhật.", "我先核实扣款记录，再给您两个处理方案，今天下班前回复。", "wǒ xiān héshí kòukuǎn jìlù, zài gěi nín liǎng ge chǔlǐ fāng'àn, jīntiān xiàbān qián huífù", "Tôi xác minh giao dịch trước, rồi đưa hai phương án và phản hồi trước khi tan làm.", "核实扣款记录", "这笔费用为什么被扣了两次？", "客户要求马上退款，但记录还没核实。你怎么回应？", "Chấp nhận nhiều giải pháp nếu không hứa điều ngoài khả năng và có mốc cập nhật.", "Tách nhịp theo 先, 再 và mốc giờ. 方案 fāng'àn có hai âm riêng."],
    [6, "h6-brief", "Trình bày đề xuất cho đội", "Cuộc họp dự án", "Nêu mục tiêu, rủi ro và cách đo hiệu quả.", "我们可以先试行两周，重点观察使用率和反馈，再决定是否推广。", "wǒmen kěyǐ xiān shìxíng liǎng zhōu, zhòngdiǎn guānchá shǐyònglǜ hé fǎnkuì, zài juédìng shìfǒu tuīguǎng", "Có thể thử hai tuần, theo dõi tỷ lệ sử dụng và phản hồi rồi quyết định nhân rộng.", "决定是否推广", "不用一次铺开的话，你怎么试？", "试行期间使用率上升，投诉也增加了。你主张怎么办？", "Yêu cầu chọn tiếp tục, điều chỉnh hoặc dừng và cân nhắc cả hai chỉ số.", "Tách nhịp thành thời hạn, tiêu chí và quyết định."],
    [7, "h7-library", "Điều hành họp cư dân", "Phòng đọc", "Tóm tắt lợi ích đôi bên và thương lượng thử nghiệm.", "我理解两边的顾虑，建议分时段试行，月底用投诉记录和到场人数评估。", "wǒ lǐjiě liǎng biān de gùlǜ, jiànyì fēn shíduàn shìxíng, yuèdǐ yòng tóusù jìlù hé dàochǎng rénshù pínggū", "Tôi hiểu băn khoăn hai bên. Đề nghị thử theo khung giờ rồi đánh giá bằng số khiếu nại và lượt đến.", "分时段试行", "一方希望延长开放时间，另一方担心噪音。你怎么主持？", "投诉集中在周五，但周五使用率最高。你如何促成共识？", "Yêu cầu nhắc lợi ích hai bên, đưa điều khoản cụ thể và hẹn đánh giá lại.", "Chia nhịp trước tiêu chí. 顾虑 gùlǜ có hai thanh 4 khác âm đầu."],
    [7, "h7-report", "Cập nhật kết quả thử nghiệm", "Bản tin khu phố", "Phân biệt việc đang thử với quyết định đã ban hành.", "目前公布的只是试行安排，是否长期采用，要等评估报告出来再决定。", "mùqián gōngbù de zhǐ shì shìxíng ānpái, shìfǒu chángqī cǎiyòng, yào děng pínggū bàogào chūlái zài juédìng", "Hiện chỉ công bố phương án thử. Dùng lâu dài hay không phải đợi báo cáo đánh giá.", "是否长期采用", "有居民说这个措施已经永久实行。你怎么澄清？", "记者要求你现在给出明确的长期承诺。你怎么答？", "Tách điều đã công bố, điều còn mở và điều kiện ra quyết định.", "Nhấn 只是 và để khoảng nghỉ trước điều kiện quyết định."],
    [7, "h7-balance", "Thuyết phục hội đồng", "Hội trường", "Trình bày lợi ích, chi phí và tiêu chí dừng.", "即使方案能提高参与率，也得考虑志愿者的负担，并设定退出条件。", "jíshǐ fāng'àn néng tígāo cānyùlǜ, yě děi kǎolǜ zhìyuànzhě de fùdān, bìng shèdìng tuìchū tiáojiàn", "Dù có thể tăng tỷ lệ tham gia, vẫn phải tính gánh nặng tình nguyện viên và đặt điều kiện dừng.", "设定退出条件", "参与率大幅上升，为什么还要设限制？", "经费减半，而活动名额不能减少。你的优先顺序是什么？", "Đòi hỏi nêu đánh đổi, ưu tiên và tiêu chí xem lại.", "Chia nhịp 即使…也… và nhấn ở điều kiện dừng."],
    [8, "h8-sample", "Phản biện kết quả khảo sát", "Phòng họp", "Chỉ ra thiên lệch mẫu và đề xuất cách kiểm chứng.", "样本来自自愿报名的人，因此结果未必能代表全体居民。", "yàngběn láizì zìyuàn bàomíng de rén, yīncǐ jiéguǒ wèibì néng dàibiǎo quántǐ jūmín", "Mẫu đến từ người tự nguyện đăng ký, nên kết quả chưa chắc đại diện toàn bộ cư dân.", "未必能代表", "志愿者普遍满意，能说所有居民都满意吗？", "第二次调查改用随机抽样，但回收率很低。你还担心什么？", "Yêu cầu nhận ra rủi ro không phản hồi và nêu cách đối chiếu.", "Nhấn 未必, giữ 因此 thành cụm nối vế."],
    [8, "h8-metrics", "Đối chiếu hai bản báo cáo", "Tòa soạn", "Phát hiện khác biệt cách đếm và đề xuất so sánh.", "两份简报的统计口径不一致，合并之前应统一参与者的定义。", "liǎng fèn jiǎnbào de tǒngjì kǒujìng bù yízhì, hébìng zhīqián yīng tǒngyī cānyùzhě de dìngyì", "Hai bản tin dùng cách thống kê khác nhau. Trước khi gộp nên thống nhất định nghĩa người tham gia.", "统一统计口径", "两份简报记录同一个活动，人数却不同。为什么？", "一份按签到人数统计，另一份按完成活动的人数统计。你怎么展示？", "Yêu cầu nêu mẫu số hoặc tiêu chí riêng trước khi so sánh, rồi giải thích cho độc giả.", "口径 kǒujìng có thanh 3 rồi thanh 4. Ngắt trước đề xuất."],
    [8, "h8-causality", "Trả lời phỏng vấn về số liệu", "Đài phát thanh", "Diễn đạt mức độ chắc chắn và giải thích yếu tố nhiễu.", "满意度上升与试点同时发生，但现有数据不足以证明因果关系。", "mǎnyìdù shàngshēng yǔ shìdiǎn tóngshí fāshēng, dàn xiànyǒu shùjù bùzú yǐ zhèngmíng yīnguǒ guānxì", "Mức hài lòng tăng cùng thời điểm thí điểm, nhưng dữ liệu hiện chưa đủ để chứng minh quan hệ nhân quả.", "证明因果关系", "满意度提高了，试点就是原因吗？", "调查方式也在同一时期改变了。请你给听众一句准确的总结。", "Yêu cầu phát biểu ngắn, nêu thay đổi khảo sát là cách giải thích khác.", "Nhấn 不足以, ngắt nhẹ trước 但 để giữ ý tương phản."],
    [9, "h9-forum", "Điều hành diễn đàn song ngữ", "Diễn đàn", "Làm rõ trách nhiệm rồi chốt phần đã đồng thuận.", "先界定各方的职责，再把已达成的共识和仍待协商的分歧分别记录。", "xiān jièdìng gèfāng de zhízé, zài bǎ yǐ dáchéng de gòngshí hé réng dài xiéshāng de fēnqí fēnbié jìlù", "Trước hết xác định trách nhiệm mỗi bên, rồi ghi riêng phần đã thống nhất và phần còn cần thương lượng.", "界定各方的职责", "有人支持倡议，有人担心责任不清。你会怎样回应？", "双方同意试行，但不同意公开各自的预算。请作会议结语。", "Yêu cầu phân rõ điểm đồng thuận, điểm còn mở và bước tiếp theo.", "Tạm ngắt giữa hai vế dài. Nhấn đối xứng 已达成 và 仍待协商."],
    [9, "h9-adapt", "Diễn giải cho hai nhóm khán giả", "Triển lãm", "Giữ ý cốt lõi khi đổi đối tượng và thời lượng.", "展板可以保留原文的比喻，但字幕应压缩细节，优先传达互助这个核心。", "zhǎnbǎn kěyǐ bǎoliú yuánwén de bǐyù, dàn zìmù yīng yāsuō xìjié, yōuxiān chuándá hùzhù zhège héxīn", "Bảng trưng bày có thể giữ ẩn dụ gốc. Phụ đề nên lược chi tiết để ưu tiên ý tương trợ.", "优先传达", "同一段内容放在展板和十秒字幕里，怎么改？", "观众来自不同文化背景，对“社区像一张网”理解不一。请口头改写。", "Yêu cầu diễn đạt bản ngắn và giải thích ý nào phải giữ.", "Chia nhịp trước 但. 互助 hùzhù cần rõ âm đầu và hai thanh 4."],
    [9, "h9-mediation", "Tổng kết phiên hòa giải", "Phòng đối thoại", "Phản biện công bằng, chốt thỏa thuận có điều kiện và phương án theo dõi.", "在不牺牲基本诉求的前提下，双方可就试行期限作出妥协，并预留复议机制。", "zài bù xīshēng jīběn sùqiú de qiántí xià, shuāngfāng kě jiù shìxíng qīxiàn zuòchū tuǒxié, bìng yùliú fùyì jīzhì", "Với điều kiện không hy sinh nhu cầu cốt lõi, hai bên có thể nhượng bộ về thời hạn thử và để ngỏ cơ chế xem xét lại.", "预留复议机制", "两边都说自己已让步，但对试行期限没有共识。你怎么居中协调？", "试行后达到了出席目标，但投诉超过约定上限。请代表双方总结处理原则。", "Yêu cầu nhắc lại giới hạn đã thống nhất và đề xuất quyết định có điều kiện, tránh gán quan điểm cho bên kia.", "Ngắt sau 前提下. 妥协 tuǒxié chuyển từ thanh 3 sang thanh 2."],
  ].map(([level, id, title, place, goal, model, pinyin, meaning, chunk, cue, transfer, change, sound], index) => ({
    level, id, title, place, goal, model, pinyin, meaning, chunk, cue, transfer, change, sound,
    checkpoint: index % 3 === 2,
  }));
  const lessons = [...foundations.map(lesson => ({ ...lesson, level: 0 })), ...hskLessons];
  const speakingStandards = [
    'Dùng từ hoặc cụm ngắn để đạt mục đích.',
    'Trả lời bằng câu ngắn và xác nhận một chi tiết cần thiết.',
    'Nối hai ý theo thứ tự và trả lời một câu hỏi tiếp nối.',
    'Làm rõ một điều kiện, dùng lời đề nghị phù hợp với vai.',
    'Đưa đề xuất, nói lý do và cân nhắc một phương án khác.',
    'Trình bày có thứ tự, nêu phương án dự phòng và chốt bước tiếp theo.',
    'Tóm tắt các góc nhìn và giải thích điều kiện của đề xuất.',
    'Phân biệt dữ kiện và suy luận, nêu giới hạn và trả lời phản biện.',
    'Điều chỉnh cách nói theo đối tượng, xử lý phản biện và chốt một kết luận có điều kiện.',
  ];
  const stages = ['listen', 'echo', 'reply', 'transfer'];
  const outcomes = ['begin', 'needs_help', 'retry_sound', 'ready'];
  const guidance = 'Đóng vai Blu, gia sư Quan thoại cho người học Việt Nam. Dùng giọng tự nhiên, chậm vừa đủ. Mỗi lượt chỉ đưa một mẫu hoặc một câu hỏi rồi im lặng chờ. Dựng cảnh bằng một câu ngắn. Cho nghe trước; chỉ đọc pinyin hoặc đánh vần khi người học yêu cầu. Chấp nhận câu ngắn, tên riêng và cách nói khác nếu truyền đạt đúng ý. Dùng chính điều người học vừa nói để đáp lại. Nhận xét bằng tiếng Việt, đọc mẫu bằng tiếng Trung. Mỗi lần chỉ sửa một điểm rồi cho thử lại. Nếu người học nói khác câu mẫu nhưng đạt mục đích giao tiếp, tiếp lời theo nghĩa họ nói. Chỉ nhận xét âm nếu thực sự nghe được; khi chỉ có văn bản, nhận xét nghĩa hoặc cách dùng từ.';
  function lessonTurn({ lesson, level, stage = 'listen', outcome = 'begin' } = {}) {
    const l = lesson === undefined
      ? lessons.find(item => item.level === (level === undefined ? 0 : level))
      : lessons.find(item => item.id === lesson && (level === undefined || item.level === level));
    lesson = l?.id;
    if (!l || !stages.includes(stage) || !outcomes.includes(outcome)) return null;
    const i = stages.indexOf(stage) + (outcome === 'ready' ? 1 : 0);
    if (i === stages.length) {
      const next = lessons[lessons.indexOf(l) + 1];
      return { lesson, level: l.level, stage: 'complete', nextLesson: next?.id || null, goal: l.goal, progressSync: false,
        coach: 'Nhắc lại một câu người học thực sự đã nói. Nêu một việc cụ thể họ làm được. Hỏi muốn thử lại hay tiếp tục. Cuối buổi để lại tên bài và chặng trong chat để lần sau tiếp tục.' };
    }
    const current = stages[i];
    const moves = {
      listen: ['Dựng cảnh ở ' + l.place + '. Nói câu mẫu với nghĩa tiếng Việt một lần. Sau đó cho nghe lại và hỏi người học câu đó dùng để làm gì. Chấp nhận trả lời bằng tiếng Việt.', 'Nhận ra ý hoặc chọn được tình huống phù hợp.'],
      echo: ['Nói riêng cụm ngắn rồi mời người học nhắc lại. Khi đã thử được cụm, nối vào câu mẫu và mời thử cả câu ở lượt kế tiếp.', 'Đã tự thử nói cụm và ghép thành lời có nghĩa; không yêu cầu giọng giống hệt.'],
      reply: ['Nhập vai, nói câu của người đối thoại bằng tiếng Trung. Đợi người học tự đáp trước khi gợi ý.', 'Đáp lại đúng ý bằng tiếng Trung. Với bài nhập môn, một từ đúng ý là đủ. Ở các cấp HSK, áp dụng expectation.'],
      transfer: ['Đổi tình huống theo thử thách. Đợi câu trả lời mới, rồi phản hồi như người trong cuộc. Với bài tổng hợp, hỏi thêm một lượt để kiểm tra người học có xử lý được khi đối phương đổi điều kiện.', 'Tự dùng tiếng Trung để xử lý chi tiết đã thay đổi. Nếu vừa được mớm đáp án, đổi chi tiết và cho thử lại.'],
    };
    const hints = {
      listen: 'Cho hai tình huống thật khác nhau bằng tiếng Việt và để người học chọn.',
      echo: 'Trở về cụm ngắn, đọc một lần chậm hơn rồi đợi. Chưa ghép cả câu.',
      reply: 'Gợi ý ý định bằng tiếng Việt. Nếu vẫn bí, cho cụm mở đầu rồi hỏi lại.',
      transfer: 'Gợi lại cụm đã nghe. Sau khi giúp, đổi một chi tiết nhỏ để người học tự đáp.',
    };
    return { lesson, level: l.level, checkpoint: !!l.checkpoint, expectation: speakingStandards[l.level - 1], title: l.title, place: l.place, goal: l.goal, stage: current, coach: guidance + (l.level > 0 ? ' Điều chỉnh độ dài theo mục tiêu HSK của bài. Dùng chủ yếu tiếng Trung từ HSK 4 trở đi, chỉ giải nghĩa tiếng Việt khi cần. Dùng tiêu chí expectation cho cả đáp lời và thử thách.' : ''),
      model: { zh: l.model, pinyin: l.pinyin, vi: l.meaning }, chunk: l.chunk, partnerLine: l.cue,
      challenge: l.transfer, transferNotes: l.change, action: outcome === 'retry_sound'
        ? 'Giữ nguyên chặng. Nêu một âm cụ thể vừa nghe cần chỉnh, đọc cụm đó chậm một lần, rồi mời người học nhắc lại và dừng. Ở lượt sau, so với lần trước nếu thực sự nghe được. Khi đã rõ, đưa cụm trở lại câu giao tiếp.'
        : outcome === 'needs_help' ? hints[current] : moves[current][0],
      pronunciation: { exampleTip: l.sound || soundHints[lesson],
        feedback: 'Khi nghe được âm thanh rõ, nói ngắn gọn điều nghe được, tối đa một điểm ảnh hưởng khả năng hiểu. Nếu đã rõ, xác nhận và tiếp lời. Nếu cần sửa, gọi outcome=retry_sound ở chặng hiện tại. Chỉ dùng mẹo mẫu nếu khớp lỗi thực sự nghe được. Không cho điểm phần trăm. Nếu âm thanh mờ, nhờ nói lại; nếu chỉ có bản chép lời, giải nghĩa và đọc mẫu, không kết luận âm hoặc thanh của người học.' },
      advanceWhen: moves[current][1], followUp: 'Sau câu trả lời, tự xét advanceWhen rồi gọi lại công cụ với cùng lesson, stage hiện tại và outcome=ready, needs_help hoặc retry_sound. Nếu người học muốn nghỉ, tóm tắt bài và chặng hiện tại để tiếp tục trong cùng cuộc chat. Đừng đọc hướng dẫn nội bộ thành tiếng.',
      progressSync: false };
  }
  function invitation(l) {
    return 'Dùng BUZZLINGO làm gia sư dạy tôi nói tiếng Trung ' + (l.level ? 'HSK ' + l.level : 'từ số 0') + '. Bắt đầu bài “' + l.title +
      '”. Gọi buzzlingo_get_speaking_tutor với lesson=' + l.id + '. Dạy bằng giọng nói, giải nghĩa, nghe tôi nhắc lại, sửa một điểm phát âm nếu nghe rõ rồi cho tôi thử lại và đối thoại. Mỗi lần một câu rồi đợi tôi.' +
      '\nNếu chưa dùng được MCP, hãy dạy theo bài này. Mục tiêu: ' + l.goal +
      '\nCâu mẫu: ' + l.model + ' (' + l.meaning + ') Câu nhập vai: ' + l.cue +
      '\nSau khi tôi tự đáp được, đổi tình huống: ' + l.transfer;
  }
  return { lessons, stages, outcomes, lessonTurn, invitation };
});
