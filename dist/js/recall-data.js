/* Original BUZZLINGO practice. Each destination has three target words.
 * The underscore marks the target word inside a retrieval prompt. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.Buzz = root.Buzz || {}).recallScenes = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  return [
    { level: 1, scene: 'Gọi đồ uống với Blu', words: [
      { hanzi: '杯', pinyin: 'bēi', vi: 'ly, cốc (lượng từ)', model: '我要一杯茶。', translation: 'Tôi muốn một ly trà.', prompts: [
        ['请给我一_水。', 'Cho tôi một ly nước.'], ['两_茶，多少钱？', 'Hai ly trà giá bao nhiêu?']] },
      { hanzi: '水', pinyin: 'shuǐ', vi: 'nước', model: '我想喝水。', translation: 'Tôi muốn uống nước.', prompts: [
        ['我不喝茶，我喝_。', 'Tôi không uống trà, tôi uống nước.'], ['这杯_是你的。', 'Ly nước này là của bạn.']] },
      { hanzi: '多少', pinyin: 'duōshao', otherPinyin: ['duōshǎo'], vi: 'bao nhiêu', model: '这杯茶多少钱？', translation: 'Ly trà này giá bao nhiêu?', prompts: [
        ['两杯水一共_钱？', 'Hai ly nước tổng cộng bao nhiêu tiền?'], ['你们要_杯茶？', 'Các bạn muốn bao nhiêu ly trà?']] },
    ] },
    { level: 2, scene: 'Đổi tàu rồi ăn trưa', words: [
      { hanzi: '换', pinyin: 'huàn', vi: 'đổi, chuyển', model: '我们在这里换车。', translation: 'Chúng ta đổi xe ở đây.', prompts: [
        ['去学校，要_一次车。', 'Đến trường phải đổi xe một lần.'], ['这杯是热的，可以_一杯冷的吗？', 'Ly này nóng, có thể đổi lấy một ly lạnh không?']] },
      { hanzi: '站', pinyin: 'zhàn', vi: 'trạm, bến', model: '下一站是北京南站。', translation: 'Trạm tiếp theo là ga Bắc Kinh Nam.', prompts: [
        ['我们在哪一_下车？', 'Chúng ta xuống xe ở trạm nào?'], ['还有两_就到了。', 'Còn hai trạm nữa là đến.']] },
      { hanzi: '份', pinyin: 'fèn', vi: 'suất, phần (lượng từ)', model: '请给我一份米饭。', translation: 'Cho tôi một phần cơm.', prompts: [
        ['我们要两_炒饭。', 'Chúng tôi lấy hai suất cơm chiên.'], ['这_午饭是给你的。', 'Suất ăn trưa này dành cho bạn.']] },
    ] },
    { level: 3, scene: 'Hẹn bạn đi chơi', words: [
      { hanzi: '约', pinyin: 'yuē', vi: 'hẹn', model: '我约了朋友周末见面。', translation: 'Tôi đã hẹn bạn cuối tuần gặp nhau.', prompts: [
        ['我想_你明天一起吃饭。', 'Tôi muốn hẹn bạn ngày mai đi ăn.'], ['我们已经_好了，八点在车站见。', 'Chúng tôi đã hẹn nhau tám giờ gặp ở nhà ga.']] },
      { hanzi: '提前', pinyin: 'tíqián', vi: 'sớm hơn dự định, trước thời điểm đã định', model: '我提前十分钟到了车站。', translation: 'Tôi tới nhà ga sớm mười phút.', prompts: [
        ['如果不能来，请_告诉我。', 'Nếu không đến được, hãy báo trước cho tôi.'], ['电影七点开始，我们_一刻钟出发吧。', 'Phim bắt đầu lúc bảy giờ, mình xuất phát sớm hơn dự định mười lăm phút nhé.']] },
      { hanzi: '负责', pinyin: 'fùzé', vi: 'phụ trách', model: '我负责买票。', translation: 'Tôi phụ trách mua vé.', prompts: [
        ['这次出游，你_看地图。', 'Chuyến đi này bạn phụ trách xem bản đồ.'], ['谁_联系没到的同学？', 'Ai phụ trách liên lạc với các bạn chưa đến?']] },
    ] },
    { level: 4, scene: 'Đi xem căn hộ', words: [
      { hanzi: '合同', pinyin: 'hétóng', vi: 'hợp đồng', model: '房东给我看了租房合同。', translation: 'Chủ nhà cho tôi xem hợp đồng thuê nhà.', prompts: [
        ['房东把租房_发给我了。', 'Chủ nhà đã gửi hợp đồng thuê nhà cho tôi.'], ['我们把交房日期写进_里。', 'Chúng tôi ghi ngày bàn giao nhà vào hợp đồng.']] },
      { hanzi: '附近', pinyin: 'fùjìn', vi: 'khu vực gần đó', model: '我想住在公司附近。', translation: 'Tôi muốn ở gần công ty.', prompts: [
        ['这栋楼_有地铁站吗？', 'Gần tòa nhà này có ga tàu điện không?'], ['我们在学校_看了两套房。', 'Chúng tôi đã xem hai căn hộ ở gần trường.']] },
      { hanzi: '申请', pinyin: 'shēnqǐng', vi: 'nộp đơn xin', model: '她在网上申请了学生公寓。', translation: 'Cô ấy đã nộp đơn xin ở ký túc xá trên mạng.', prompts: [
        ['我想在小区停车，需要先_一个车位吗？', 'Tôi muốn đậu xe trong khu dân cư, có cần làm đơn xin một chỗ trước không?'], ['我准备向银行_贷款买房。', 'Tôi chuẩn bị nộp đơn xin ngân hàng cho vay mua nhà.']] },
    ] },
    { level: 5, scene: 'Tính sổ cho quán của Bắp', words: [
      { hanzi: '成本', pinyin: 'chéngběn', vi: 'chi phí làm ra sản phẩm', model: '牛奶涨价后，每杯咖啡的成本增加了。', translation: 'Sau khi giá sữa tăng, chi phí làm mỗi ly cà phê cũng tăng.', prompts: [
        ['换了包装，每盒点心的_少了两元。', 'Đổi bao bì giúp chi phí làm mỗi hộp bánh giảm hai tệ.'], ['定价前，我们先算清原料_。', 'Trước khi định giá, chúng ta tính kỹ chi phí nguyên liệu.']] },
      { hanzi: '利润', pinyin: 'lìrùn', vi: 'lợi nhuận', model: '扣除所有费用，剩下的才是利润。', translation: 'Sau khi trừ mọi chi phí, phần còn lại mới là lợi nhuận.', prompts: [
        ['这家店上个月的净_是五千元。', 'Lợi nhuận ròng tháng trước của cửa hàng là năm nghìn tệ.'], ['收入增加了，但房租上涨，_反而少了。', 'Doanh thu tăng nhưng tiền thuê cũng tăng nên lợi nhuận lại giảm.']] },
      { hanzi: '采购', pinyin: 'cǎigòu', vi: 'thu mua', model: '我们每周从农场采购咖啡豆。', translation: 'Mỗi tuần chúng tôi thu mua hạt cà phê từ nông trại.', prompts: [
        ['店长把下周的_清单交给了我。', 'Quản lý giao cho tôi danh sách thu mua của tuần sau.'], ['几家小店决定一起_纸杯。', 'Mấy cửa hàng nhỏ quyết định cùng thu mua cốc giấy.']] },
    ] },
    { level: 6, scene: 'Chuẩn bị lễ hội khu phố', words: [
      { hanzi: '协调', pinyin: 'xiétiáo', vi: 'điều phối, phối hợp cho ăn khớp', model: '我们要协调两个舞台的演出时间。', translation: 'Chúng ta cần điều phối giờ biểu diễn của hai sân khấu.', prompts: [
        ['两组都想用大厅，请你帮忙_一下。', 'Cả hai nhóm đều muốn dùng sảnh, nhờ bạn giúp điều phối.'], ['她负责_场地方和演出团队的工作。', 'Cô ấy phụ trách điều phối công việc giữa phía địa điểm và đoàn biểu diễn.']] },
      { hanzi: '分工', pinyin: 'fēngōng', vi: 'phân công', model: '大家先分工，再开始布置会场。', translation: 'Mọi người phân công trước rồi mới bắt đầu bố trí hội trường.', prompts: [
        ['这张表列出了志愿者的具体_。', 'Bảng này liệt kê sự phân công cụ thể của các tình nguyện viên.'], ['为避免重复劳动，我们重新做了_。', 'Để tránh làm trùng việc, chúng tôi đã phân công lại.']] },
      { hanzi: '策划', pinyin: 'cèhuà', vi: 'lên kế hoạch, thiết kế hoạt động', model: '她正在策划一场双语音乐会。', translation: 'Cô ấy đang lên kế hoạch cho một buổi hòa nhạc song ngữ.', prompts: [
        ['这次展览由当地学生_。', 'Triển lãm lần này do sinh viên địa phương lên kế hoạch.'], ['活动还在_阶段，场地尚未确定。', 'Hoạt động vẫn ở giai đoạn lên kế hoạch, địa điểm còn chưa chốt.']] },
    ] },
    { level: 7, scene: 'Họp với cư dân khu phố', words: [
      { hanzi: '共识', pinyin: 'gòngshí', vi: 'sự đồng thuận', model: '大家讨论以后，终于达成了共识。', translation: 'Sau khi thảo luận, mọi người cuối cùng đã đạt được đồng thuận.', prompts: [
        ['保留阅览室是各方的_。', 'Giữ lại phòng đọc là điểm đồng thuận giữa các bên.'], ['经过两轮协商，双方终于形成了_。', 'Qua hai vòng thương lượng, hai bên cuối cùng đã hình thành sự đồng thuận.']] },
      { hanzi: '权衡', pinyin: 'quánhéng', vi: 'cân nhắc giữa các mặt', model: '委员会需要权衡成本和便利性。', translation: 'Ủy ban cần cân nhắc giữa chi phí và sự tiện lợi.', prompts: [
        ['在作决定之前，我们要仔细_利弊。', 'Trước khi quyết định, chúng ta cần cân nhắc kỹ lợi hại.'], ['居民代表在安静与便利之间反复_。', 'Đại diện cư dân nhiều lần cân nhắc giữa sự yên tĩnh và tiện lợi.']] },
      { hanzi: '可行', pinyin: 'kěxíng', vi: 'khả thi', model: '这个方案在技术上是可行的。', translation: 'Phương án này khả thi về mặt kỹ thuật.', prompts: [
        ['预算减半以后，原计划是否仍然_？', 'Sau khi ngân sách giảm một nửa, kế hoạch cũ có còn khả thi không?'], ['大家希望找到一个切实_的办法。', 'Mọi người muốn tìm một cách làm thực sự khả thi.']] },
    ] },
    { level: 8, scene: 'Đọc kết quả khảo sát', words: [
      { hanzi: '样本', pinyin: 'yàngběn', vi: 'mẫu nghiên cứu', model: '这次调查的样本来自三个社区。', translation: 'Mẫu khảo sát lần này đến từ ba khu dân cư.', prompts: [
        ['为了比较不同年龄层，我们扩大了_规模。', 'Để so sánh các nhóm tuổi, chúng tôi tăng quy mô mẫu.'], ['只访问志愿者，可能使_缺乏代表性。', 'Chỉ phỏng vấn tình nguyện viên có thể làm mẫu nghiên cứu thiếu tính đại diện.']] },
      { hanzi: '偏差', pinyin: 'piānchā', vi: 'sai lệch', model: '抽样方式可能带来偏差。', translation: 'Cách lấy mẫu có thể gây sai lệch.', prompts: [
        ['匿名回答有助于减少调查结果中的_。', 'Trả lời ẩn danh giúp giảm sai lệch trong kết quả khảo sát.'], ['仪器没有校准，测量结果出现了系统性_。', 'Thiết bị chưa được hiệu chuẩn nên kết quả đo có sai lệch hệ thống.']] },
      { hanzi: '推断', pinyin: 'tuīduàn', vi: 'suy ra từ căn cứ', model: '不能只凭一次观察就推断原因。', translation: 'Không thể chỉ dựa vào một lần quan sát để suy ra nguyên nhân.', prompts: [
        ['仅凭这些数字，很难_变化的原因。', 'Chỉ dựa vào những con số này thì khó suy ra nguyên nhân thay đổi.'], ['研究者根据访谈记录_了居民的主要顾虑。', 'Nhà nghiên cứu dựa vào biên bản phỏng vấn để suy ra mối lo chính của cư dân.']] },
    ] },
    { level: 9, scene: 'Điều hành diễn đàn song ngữ', words: [
      { hanzi: '界定', pinyin: 'jièdìng', vi: 'xác định ranh giới, phạm vi', model: '讨论开始前，主持人先界定了核心概念。', translation: 'Trước khi thảo luận, người chủ trì làm rõ phạm vi của khái niệm cốt lõi.', prompts: [
        ['双方应在协议中清楚_各自的责任。', 'Hai bên cần xác định rõ phạm vi trách nhiệm của mình trong thỏa thuận.'], ['如果不先_讨论范围，争论就容易偏离主题。', 'Nếu chưa xác định phạm vi thảo luận, cuộc tranh luận dễ lạc đề.']] },
      { hanzi: '妥协', pinyin: 'tuǒxié', vi: 'thỏa hiệp', model: '双方都作出了一定的妥协。', translation: 'Cả hai bên đều đã thỏa hiệp ở mức nhất định.', prompts: [
        ['经过调解，双方在时间安排上作出了_。', 'Sau hòa giải, hai bên đã thỏa hiệp về cách sắp xếp thời gian.'], ['代表表示，日程可以调整，但原则问题不能_。', 'Đại biểu cho biết lịch trình có thể điều chỉnh, nhưng vấn đề nguyên tắc thì không thể thỏa hiệp.']] },
      { hanzi: '倡议', pinyin: 'chàngyì', vi: 'đề xướng, sáng kiến kêu gọi hành động', model: '我们决定发起一项新的倡议。', translation: 'Chúng tôi quyết định khởi xướng một sáng kiến mới.', prompts: [
        ['这项保护方言的_得到了多位代表的支持。', 'Sáng kiến bảo vệ phương ngữ này nhận được sự ủng hộ của nhiều đại biểu.'], ['论坛闭幕时，各方发表了一份联合_。', 'Khi diễn đàn bế mạc, các bên công bố một lời kêu gọi chung.']] },
    ] },
  ];
});
