/* BUZZLINGO learning destinations, not official exam band subdivisions. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.Buzz = root.Buzz || {}).Journey = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const places = [
    { level: 1, icon: '起', title: 'Xin chào, Bắc Kinh', place: 'Sân bay & ngôi nhà mới', act: 'Chạm vào cuộc sống', goal: 'Chào hỏi, gọi món, giới thiệu bản thân.', story: 'Blu vừa tới Bắc Kinh với một chiếc vali và vài tiếng chào. Bắp đón em, cùng bạn tìm đường về nhà và làm quen khu phố.', mission: 'Giúp Blu tự làm được việc đầu tiên trong thành phố.', bg: 'airport' },
    { level: 2, icon: '街', title: 'Khu phố của chúng mình', place: 'Chợ sáng & ga tàu', act: 'Chạm vào cuộc sống', goal: 'Mua sắm, hỏi đường, hẹn gặp bạn bè.', story: 'Bắp giao cho Blu chuẩn bị một buổi gặp mặt. Bạn cùng Blu đi chợ, hỏi giá, đặt lịch và tìm đường tới quán quen.', mission: 'Cùng Blu thu xếp một ngày mà không cần Bắp nói hộ.', bg: 'home' },
    { level: 3, icon: '友', title: 'Một thành phố, nhiều bạn', place: 'Trường học & chuyến đi', act: 'Chạm vào cuộc sống', goal: 'Kể trải nghiệm, giải thích, xử lý đổi kế hoạch.', story: 'Blu rủ bạn mới đi chơi nhưng chuyến tàu bị đổi giờ. Cả nhóm cần kể rõ vấn đề và tìm một phương án khác.', mission: 'Giúp nhóm bạn hiểu nhau và tiếp tục chuyến đi.', bg: 'campus' },
    { level: 4, icon: '城', title: 'Tự lập giữa phố lớn', place: 'Căn hộ & văn phòng', act: 'Tìm tiếng nói của mình', goal: 'So sánh lựa chọn, trình bày lý do, trao đổi công việc.', story: 'Blu tìm nơi ở mới và công việc đầu tiên. Bắp giúp em đặt câu hỏi, còn bạn giúp cân nhắc những lựa chọn thật trong cuộc sống.', mission: 'Trình bày lựa chọn của bạn và lý do đằng sau nó.', bg: 'home' },
    { level: 5, icon: '创', title: 'Quán nhỏ, ước mơ lớn', place: 'Quán cà phê cộng đồng', act: 'Tìm tiếng nói của mình', goal: 'Thương lượng, giải quyết bất đồng, kể chuyện có chiều sâu.', story: 'Bắp và Blu muốn tổ chức góc giao lưu Việt–Trung. Ngân sách có hạn, mỗi người một ý; bạn sẽ giúp cả nhóm tìm tiếng nói chung.', mission: 'Biến một ý tưởng thành kế hoạch mà mọi người cùng hiểu.', bg: 'campus' },
    { level: 6, icon: '桥', title: 'Những cây cầu văn hóa', place: 'Lễ hội & tòa soạn', act: 'Tìm tiếng nói của mình', goal: 'Tổng hợp thông tin, đọc quan điểm và thuyết trình.', story: 'Góc giao lưu được mời tham gia lễ hội thành phố. Blu cần đọc nhiều nguồn, Bắp chuẩn bị câu chuyện, còn bạn kết nối mọi người.', mission: 'Kể một câu chuyện có dẫn chứng và nhiều góc nhìn.', bg: 'campus' },
    { level: 7, icon: '议', title: 'Tiếng nói cộng đồng', place: 'Hội trường khu phố', act: 'Kết nối với thế giới', goal: 'Làm rõ vấn đề, khảo sát nhu cầu và đề xuất giải pháp.', story: 'Không gian sinh hoạt chung có thể bị đóng cửa. Bắp và Blu lắng nghe cư dân; bạn giúp trình bày kiến nghị có căn cứ.', mission: 'Lắng nghe các bên và viết một đề xuất rõ ràng.', bg: 'home' },
    { level: 8, icon: '研', title: 'Phòng ý tưởng mở', place: 'Xưởng nghiên cứu', act: 'Kết nối với thế giới', goal: 'Đánh giá bằng chứng, phản biện và diễn đạt có sắc thái.', story: 'Nhóm thử nghiệm một mô hình sinh hoạt xanh. Những con số ban đầu chưa thống nhất; bạn cùng Blu kiểm chứng trước khi kết luận.', mission: 'Phân biệt quan sát, suy luận và kết luận.', bg: 'campus' },
    { level: 9, icon: '世', title: 'Câu chuyện đi xa', place: 'Diễn đàn giao lưu', act: 'Kết nối với thế giới', goal: 'Tổng hợp, chuyển ngữ và điều phối trao đổi phức tạp.', story: 'Bắp và Blu mang câu chuyện khu phố tới diễn đàn Việt–Trung. Bạn giúp chuyển tải ý nghĩa, giữ sắc thái và nối những quan điểm khác nhau.', mission: 'Giúp người nghe từ hai nền văn hóa hiểu đúng nhau.', bg: 'campus' }
  ];
  const get = (level) => places.find((p) => p.level === Number(level));
  const canSelect = (level) => !!get(level);
  function enrich(pack) {
    const place = get(pack.level);
    if (!place) return pack;
    for (const unit of pack.units) {
      for (const id of unit.lessonIds) {
        const lesson = pack.lessons[id];
        if (!lesson || lesson.story) continue;
        lesson.story = {
          season: Math.ceil(pack.level / 3), bg: place.bg, epTitle: unit.title,
          open: [['narr', '', place.story], ['blu', 'suy-nghi', `Hôm nay mình cần luyện: ${lesson.title.toLocaleLowerCase('vi')}.`], ['bap', 'cuoi', unit.goal || place.mission]],
          mission: `${lesson.title}. ${unit.goal || place.goal}`,
          close: [['blu', 'vui', 'Mình đã luyện xong tình huống này. Giờ thử nói lại bằng lời của mình nhé!'], ['bap', 'cuoi', 'Chọn một câu vừa học và dùng nó trong cuộc sống hôm nay.']],
          next: place.mission
        };
      }
    }
    return pack;
  }
  const normalize = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
  function search(words, level, query, { withMeaning = false, savedIds = null } = {}) {
    const band = Number(level) >= 7 ? '7-9' : String(level);
    const q = normalize(query).trim();
    return words.filter((w) => w.band === band && (!withMeaning || w.vi) && (!savedIds || savedIds.has(w.id))
      && (!q || normalize(`${w.hanzi} ${w.pinyin} ${w.vi} ${w.word || ""} ${w.reading || ""}`).includes(q) || w.examples?.some((example) => example.vi && normalize(example.vi).includes(q))));
  }
  // Civil hours keep the card stable through reloads and timezone offset changes.
  // Overnight, keep the last active card instead of skipping unseen words.
  function hourlyCard(deck, now = new Date(), start = 7, end = 22) {
    if (!deck.length) return null;
    if (![start, end].every(Number.isInteger) || start < 0 || end > 23 || start > end) {
      throw new RangeError('Invalid learning hours');
    }
    const day = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000;
    const slot = day * (end - start + 1) + Math.min(end, Math.max(start - 1, now.getHours())) - start;
    return deck[((slot % deck.length) + deck.length) % deck.length];
  }
  return { places, get, canSelect, enrich, search, hourlyCard };
});
