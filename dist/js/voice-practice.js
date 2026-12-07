/* The web handoff and the public MCP tool use the same speaking scenarios. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./recall-data.js'));
  else root.Buzz.VoicePractice = factory(root.Buzz.recallScenes);
})(typeof self !== 'undefined' ? self : this, function (scenes) {
  'use strict';
  const roles = {
    1: ['người bán đồ uống', 'khách gọi đồ', 'Gọi đồ uống, nói số ly rồi hỏi giá.', '你好！你想喝什么？'],
    2: ['người bạn đi cùng', 'người tìm đường đi ăn trưa', 'Hỏi chỗ đổi tàu, thống nhất trạm xuống rồi gọi hai suất ăn.', '我们坐地铁去吃午饭吧。在哪一站换车？'],
    3: ['người bạn đang hẹn đi chơi', 'người tổ chức buổi gặp', 'Hẹn giờ, báo thay đổi và chia việc mua vé.', '周末一起去看电影，好吗？我们几点见？'],
    4: ['chủ nhà', 'người đang tìm căn hộ', 'Hỏi về khu vực, một điều khoản hợp đồng và cách xin chỗ đậu xe.', '欢迎来看房。你想先了解房子的哪一方面？'],
    5: ['Bắp, chủ quán cà phê', 'người phụ trách vận hành', 'Đề xuất cách thu mua và giải thích tác động đến chi phí, lợi nhuận.', '牛奶又涨价了。你觉得我们先调整什么最合适？'],
    6: ['đại diện nhóm biểu diễn', 'người điều phối lễ hội', 'Giải quyết việc hai nhóm đặt trùng phòng và thống nhất phân công.', '两个团队都想用大厅彩排。你打算怎么协调？'],
    7: ['đại diện cư dân', 'người chủ trì cuộc họp', 'Cân nhắc giờ mở cửa phòng đọc rồi tìm phương án được hai bên chấp nhận.', '有人希望阅览室开到晚上十点，也有人担心太吵。你怎么看？'],
    8: ['đồng nghiệp phản biện', 'người trình bày khảo sát', 'Giải thích hạn chế của mẫu và phân biệt quan sát với suy luận.', '这次只采访了志愿者。这些结果能代表所有居民吗？'],
    9: ['đại biểu tại diễn đàn song ngữ', 'người điều hành diễn đàn', 'Làm rõ phạm vi đề xuất, xử lý bất đồng và tóm tắt lời kêu gọi chung.', '有人支持这项倡议，也有人担心责任不清。你会怎样回应双方？'],
  };
  const coaching = 'Bắt đầu bằng câu mở đầu tiếng Quan thoại. Sau mỗi câu hỏi, dừng và đợi tôi nói. Tiếp lời theo ý tôi vừa nói. Nếu tôi bí, gợi ý một cụm ngắn bằng tiếng Việt rồi cho tôi thử lại. Mỗi lượt chỉ sửa một điểm về cách dùng từ hoặc diễn đạt. Sau bốn lượt trả lời của tôi, nhắc lại một câu tôi có thể dùng ngoài đời. Chỉ nhận xét thanh điệu khi thực sự nghe được âm thanh. Nếu chỉ có bản chép lời, hãy đọc mẫu cho tôi nhắc lại.';

  function scenario(level) {
    const scene = scenes.find(s => s.level === level);
    if (!scene) return null;
    const [partner, learner, goal, opening] = roles[level];
    return { level, title: scene.scene, partner, learner, goal, opening,
      vocabulary: scene.words.map(({ hanzi, pinyin, vi }) => ({ hanzi, pinyin, vi })),
      coaching, progressSync: false };
  }
  function prompt(s, useConnector) {
    const lines = [`Hãy luyện nói tiếng Trung HSK ${s.level} cùng tôi trong tình huống “${s.title}”.`];
    if (useConnector) lines.push(`Nếu có công cụ BUZZLINGO buzzlingo_get_voice_scenario, hãy gọi với level=${s.level}. Nếu chưa thấy công cụ, dùng tình huống dưới đây.`);
    lines.push(`Bạn là ${s.partner}. Tôi là ${s.learner}. Mục tiêu của tôi là ${s.goal.charAt(0).toLowerCase() + s.goal.slice(1)}`,
      'Từ để luyện: ' + s.vocabulary.map(w => `${w.hanzi} (${w.pinyin}, ${w.vi})`).join(' · '),
      'Câu mở đầu của bạn: ' + s.opening, s.coaching);
    return lines.join('\n');
  }
  return { scenario, prompt };
});
