/* Nền tảng âm–vần–thanh: nội dung thử nghiệm, không thay thế thẩm định giáo viên.
 * Tách khỏi thứ tự/coverage HSK. Không dùng TTS để đọc chữ Latin rời. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.Buzz = root.Buzz || {}).Foundations = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const units = [
    { slug: 'syllable', title: 'Ghép âm: m + a → ma', goal: 'Nhận ra âm đầu, phần vần và thanh điệu trong một âm tiết.',
      note: 'Thanh mẫu là âm đầu, vận mẫu là phần vần. Ví dụ mā gồm m + a + thanh 1. Có âm tiết không có thanh mẫu. Nghe âm tiết hoàn chỉnh trước, rồi ghép liền; đừng đọc thành tên chữ cái tiếng Việt. Sáu vận mẫu đơn thường học trước: a, o, e, i, u, ü.',
      samples: [['妈', 'mā', 'mẹ'], ['你', 'nǐ', 'bạn']],
      question: 'Trong mā, phần nào là vận mẫu?', options: ['a', 'm', 'Dấu thanh 1'], answer: 0,
      explain: 'm là thanh mẫu; a là vận mẫu; dấu ngang biểu thị thanh 1.' },
    { slug: 'initials', title: 'Thanh mẫu: b và p', goal: 'Hiểu và thử cảm nhận khác biệt bật hơi.',
      note: 'b và p đều dùng hai môi; p bật hơi rõ hơn b. Thử đặt bàn tay cách miệng một khoảng thoải mái và nói bā rồi pā. b trong Pinyin không đọc như b hữu thanh tiếng Việt. Tập một cặp trước, rồi mới mở rộng d/t, g/k, j/q, zh/ch, z/c.',
      samples: [['八', 'bā', 'tám'], ['趴', 'pā', 'nằm sấp']],
      question: 'Âm đầu nào bật hơi mạnh hơn trong cặp bā–pā?', options: ['b', 'p', 'Cả hai luôn giống nhau'], answer: 1,
      explain: 'p bật hơi; b không bật hơi. Cảm giác hơi chỉ là gợi ý tự luyện, không phải máy chấm phát âm.' },
    { slug: 'finals', title: 'Vận mẫu: phân biệt u và ü', goal: 'Thử khẩu hình ü và nhận ra hai cách viết khác nhau.',
      note: 'Để thử ü, giữ vị trí lưỡi gần âm i rồi tròn môi. So sánh nǔ và nǚ: cùng âm đầu n, cùng thanh 3 nhưng khác vận mẫu. Sau n/l phải giữ hai chấm của ü. Sau j/q/x, ü viết bỏ hai chấm; đó là quy tắc chính tả, không phải đổi âm thành u.',
      samples: [['努', 'nǔ', 'cố gắng, như trong 努力'], ['女', 'nǚ', 'nữ']],
      question: 'Trong nǔ và nǚ, điều gì khác nhau?', options: ['Thanh điệu', 'Âm đầu', 'Vận mẫu u / ü'], answer: 2,
      explain: 'Cả hai có âm đầu n và thanh 3. u và ü là hai vận mẫu khác nhau.' },
    { slug: 'tones', title: 'Bốn thanh trong cùng một âm tiết', goal: 'Nghe và phân biệt thanh, thay vì gán dấu tiếng Việt.',
      note: 'Dùng cùng âm ma để nghe bốn đường thanh: mā cao và tương đối ngang; má đi lên; mǎ thấp, có thể xuống rồi lên khi đọc riêng; mà đi xuống. Đây là hình dung định hướng, không phải đường cao độ cố định của mọi người. Không ghép máy móc với các dấu tiếng Việt.',
      samples: [['妈', 'mā', 'mẹ'], ['麻', 'má', 'gai / tê'], ['马', 'mǎ', 'ngựa'], ['骂', 'mà', 'mắng']],
      question: 'Nghe mẫu và chọn Pinyin bạn nghe được.', audio: { text: '马' }, options: ['mā', 'má', 'mǎ', 'mà'], answer: 2,
      explain: '马 đọc là mǎ, thanh 3. Âm mẫu ở đây là giọng thiết bị, chưa phải bản thu đã được giáo viên nghiệm thu.' },
    { slug: 'rhythm', title: 'Từ thanh điệu đến nhịp câu', goal: 'Phân biệt thanh của âm tiết với ngữ điệu của câu.',
      note: 'Thanh điệu giúp phân biệt từ; ngữ điệu còn thể hiện trọng tâm và ý định của cả câu. Trong 你好, nǐ thường đọc gần ní trước hǎo nhưng vẫn viết nǐ hǎo. 吗 trong 你好吗 đọc nhẹ. Đừng nâng mọi âm của câu hỏi lên hoặc ngắt sau từng chữ. Nghe cả cụm rồi bắt chước nhịp.',
      samples: [['你好', 'nǐ hǎo', 'xin chào'], ['你好吗？', 'nǐ hǎo ma?', 'bạn khỏe không?']],
      question: 'Khi nói câu hỏi 你好吗, bạn nên làm gì?', options: ['Nâng mọi âm thành thanh 2', 'Giữ thanh của từ, nói 吗 nhẹ và nghe nhịp cả câu', 'Ngắt thật dài sau mỗi chữ'], answer: 1,
      explain: 'Thanh điệu của từ và ngữ điệu của câu cùng hoạt động. Câu hỏi không có nghĩa là đổi mọi âm thành thanh đi lên.' },
    { slug: 'chunks', title: 'Cụm có nghĩa → câu dùng được', goal: 'Dùng một cụm trong tình huống, rồi nói lại khi đã che mẫu.',
      note: 'Học cụm đi cùng ý nghĩa và tình huống. Bạn gặp Blu: nói 你好. Blu cảm ơn: đáp 不客气. Luyện nghe, nhắc lại, bám theo mẫu, rồi che mẫu và tự nhớ. Sau đó mới thay người, vật hoặc tình huống để tạo câu mới. Đây là luyện dùng ngôn ngữ, không chỉ đọc thuộc Pinyin.',
      samples: [['谢谢', 'xièxie', 'cảm ơn'], ['不客气', 'bú kèqi', 'không có gì']],
      question: 'Blu nói 谢谢. Bạn đáp thế nào cho phù hợp?', options: ['不客气', '我是', '吗'], answer: 0,
      explain: '不客气 là lời đáp khi được cảm ơn. Đặt cụm vào tình huống giúp nối âm với nghĩa.' },
  ];
  const order = units.map((u) => `foundation-${u.slug}`);
  function create() {
    const items = {}, lessons = {}, steps = [];
    units.forEach((u, n) => {
      const id = order[n], itemId = `${id}:sample`, last = u.samples.at(-1);
      items[itemId] = { id: itemId, kind: 'phonetic', hanzi: last[0], pinyin: last[1], vi: last[2], lesson: id };
      const note = { id: `${id}:learn`, type: 'note', unscored: true, coach: 'bap', itemId, skill: 'phonetics', title: u.title, category: 'Nền tảng phát âm', grammar: { title: u.title, note: u.note, ex: u.samples.map(([zh, py, vi]) => ({ zh, py, vi })) } };
      const quiz = { id: `${id}:check`, type: 'choice', coach: 'blu', itemId, skill: u.audio ? 'audio' : 'phonetics', title: 'Thử nhớ lại', prompt: u.question, options: u.options.map((s) => [s]), answer: u.answer, explain: u.explain, ...(u.audio ? { audio: { ...u.audio } } : {}) };
      const shadow = { id: `${id}:shadow`, type: 'shadow', coach: 'bap', itemId, skill: 'speak', title: 'Nghe và nói theo từng nấc', hanzi: last[0], pinyin: last[1], meaning: last[2], audio: { text: last[0] }, tips: ['Ưu tiên nghe rõ âm và giữ nhịp tự nhiên; không cố nói thật nhanh.'] };
      steps.push(note, quiz, shadow);
      lessons[id] = { id, n: n + 1, foundation: true, title: u.title, minutes: 4, intro: u.goal, words: [itemId], stepIds: [note.id, quiz.id, shadow.id] };
    });
    return { items, lessons, steps, order: order.slice() };
  }
  function next(lessons) { return order.find((id) => lessons[id]?.status !== 'done') || null; }
  return { create, next, order: order.slice() };
});
