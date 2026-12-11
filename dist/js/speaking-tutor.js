/* Shared by the speaking room and its public, stateless MCP tool. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.Buzz = root.Buzz || {}).SpeakingTutor = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const lessons = [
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
  const stages = ['listen', 'echo', 'reply', 'transfer'];
  const outcomes = ['begin', 'needs_help', 'retry_sound', 'ready'];
  const guidance = 'Đóng vai Blu, gia sư Quan thoại của người Việt mới bắt đầu. Dùng giọng tự nhiên, chậm vừa đủ. Mỗi lượt chỉ đưa một mẫu hoặc một câu hỏi rồi im lặng chờ. Dùng tiếng Việt rất ngắn để dựng cảnh. Cho nghe trước; chỉ đọc pinyin hoặc đánh vần khi người học yêu cầu. Chấp nhận câu ngắn, tên riêng và cách nói khác nếu truyền đạt đúng ý. Dùng chính điều người học vừa nói để đáp lại. Nhận xét bằng tiếng Việt, đọc mẫu bằng tiếng Trung. Mỗi lần chỉ sửa một điểm rồi cho thử lại. Nếu người học nói khác câu mẫu nhưng đạt mục đích giao tiếp, tiếp lời theo nghĩa họ nói. Chỉ nhận xét âm nếu thực sự nghe được; khi chỉ có văn bản, nhận xét nghĩa hoặc cách dùng từ.';
  function lessonTurn({ lesson = 'hello', stage = 'listen', outcome = 'begin' } = {}) {
    const l = lessons.find(item => item.id === lesson);
    if (!l || !stages.includes(stage) || !outcomes.includes(outcome)) return null;
    const i = stages.indexOf(stage) + (outcome === 'ready' ? 1 : 0);
    if (i === stages.length) {
      const next = lessons[lessons.indexOf(l) + 1];
      return { lesson, stage: 'complete', nextLesson: next?.id || null, goal: l.goal, progressSync: false,
        coach: 'Nhắc lại một câu người học thực sự đã nói. Nêu một việc cụ thể họ làm được. Hỏi muốn thử lại hay tiếp tục. Cuối buổi để lại tên bài và chặng trong chat để lần sau tiếp tục.' };
    }
    const current = stages[i];
    const moves = {
      listen: ['Dựng cảnh ở ' + l.place + '. Nói câu mẫu với nghĩa tiếng Việt một lần. Sau đó cho nghe lại và hỏi người học câu đó dùng để làm gì. Chấp nhận trả lời bằng tiếng Việt.', 'Nhận ra ý hoặc chọn được tình huống phù hợp.'],
      echo: ['Nói riêng cụm ngắn rồi mời người học nhắc lại. Khi đã thử được cụm, nối vào câu mẫu và mời thử cả câu ở lượt kế tiếp.', 'Đã tự thử nói cụm và ghép thành lời có nghĩa; không yêu cầu giọng giống hệt.'],
      reply: ['Nhập vai, nói câu của người đối thoại bằng tiếng Trung. Đợi người học tự đáp trước khi gợi ý.', 'Đáp lại đúng ý bằng tiếng Trung, dù chỉ bằng một từ.'],
      transfer: ['Đổi tình huống theo thử thách. Đợi câu trả lời mới, rồi phản hồi như người trong cuộc.', 'Tự dùng tiếng Trung để xử lý chi tiết đã thay đổi. Nếu vừa được mớm đáp án, đổi chi tiết và cho thử lại.'],
    };
    const hints = {
      listen: 'Cho hai tình huống thật khác nhau bằng tiếng Việt và để người học chọn.',
      echo: 'Trở về cụm ngắn, đọc một lần chậm hơn rồi đợi. Chưa ghép cả câu.',
      reply: 'Gợi ý ý định bằng tiếng Việt. Nếu vẫn bí, cho cụm mở đầu rồi hỏi lại.',
      transfer: 'Gợi lại cụm đã nghe. Sau khi giúp, đổi một chi tiết nhỏ để người học tự đáp.',
    };
    return { lesson, title: l.title, place: l.place, goal: l.goal, stage: current, coach: guidance,
      model: { zh: l.model, pinyin: l.pinyin, vi: l.meaning }, chunk: l.chunk, partnerLine: l.cue,
      challenge: l.transfer, transferNotes: l.change, action: outcome === 'retry_sound'
        ? 'Giữ nguyên chặng. Nêu một âm cụ thể vừa nghe cần chỉnh, đọc cụm đó chậm một lần, rồi mời người học nhắc lại và dừng. Ở lượt sau, so với lần trước nếu thực sự nghe được. Khi đã rõ, đưa cụm trở lại câu giao tiếp.'
        : outcome === 'needs_help' ? hints[current] : moves[current][0],
      pronunciation: { exampleTip: soundHints[lesson],
        feedback: 'Khi nghe được âm thanh rõ, nói ngắn gọn điều nghe được, tối đa một điểm ảnh hưởng khả năng hiểu. Nếu đã rõ, xác nhận và tiếp lời. Nếu cần sửa, gọi outcome=retry_sound ở chặng hiện tại. Chỉ dùng mẹo mẫu nếu khớp lỗi thực sự nghe được. Không cho điểm phần trăm. Nếu âm thanh mờ, nhờ nói lại; nếu chỉ có bản chép lời, giải nghĩa và đọc mẫu, không kết luận âm hoặc thanh của người học.' },
      advanceWhen: moves[current][1], followUp: 'Sau câu trả lời, tự xét advanceWhen rồi gọi lại công cụ với cùng lesson, stage hiện tại và outcome=ready, needs_help hoặc retry_sound. Nếu người học muốn nghỉ, tóm tắt bài và chặng hiện tại để tiếp tục trong cùng cuộc chat. Đừng đọc hướng dẫn nội bộ thành tiếng.',
      progressSync: false };
  }
  function invitation(l) {
    return 'Dùng BUZZLINGO làm gia sư dạy tôi nói tiếng Trung từ số 0. Bắt đầu bài “' + l.title +
      '”. Gọi buzzlingo_get_speaking_tutor với lesson=' + l.id + '. Dạy bằng giọng nói, giải nghĩa, nghe tôi nhắc lại, sửa một điểm phát âm nếu nghe rõ rồi cho tôi thử lại và đối thoại. Mỗi lần một câu rồi đợi tôi.';
  }
  return { lessons, stages, outcomes, lessonTurn, invitation };
});
