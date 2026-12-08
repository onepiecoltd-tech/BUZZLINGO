/* Recognition practice for the review street. Each skill has its own SRS item;
 * choosing an answer never counts as speaking or productive word recall. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./recall-data.js'), require('./recall.js'));
  else (root.Buzz = root.Buzz || {}).ReviewLearning = factory(root.Buzz.recallScenes, root.Buzz.Recall);
})(typeof self !== 'undefined' ? self : this, function (scenes, recall) {
  'use strict';
  const talks = [
    [['你想喝什么？', 'Bạn muốn uống gì?', '我想喝茶。', '我叫小林。'], ['要几杯？', 'Bạn lấy mấy ly?', '两杯，谢谢！', '我住在北京。']],
    [['你在哪一站下车？', 'Bạn xuống ở trạm nào?', '我在下一站下车。', '我要两份炒饭。'], ['下车以后想吃什么？', 'Xuống xe xong bạn muốn ăn gì?', '我想吃一份炒饭。', '我在车上。']],
    [['我们几点见面？', 'Mình hẹn gặp lúc mấy giờ?', '我们下午三点见吧。', '我们坐地铁去。'], ['谁负责买票？', 'Ai phụ trách mua vé?', '我来买，你负责看地图。', '车站离这里不远。']],
    [['你想找什么样的房子？', 'Bạn muốn tìm căn hộ thế nào?', '我想住在公司附近。', '今天是星期三。'], ['签合同之前，你还想问什么？', 'Trước khi ký hợp đồng, bạn còn muốn hỏi gì?', '请问租金包括水费吗？', '我已经吃过午饭了。']],
    [['咖啡豆涨价了，我们该怎么办？', 'Giá cà phê tăng, mình nên làm gì?', '先比较几家供货商的报价吧。', '昨天店里来了三位客人。'], ['怎么知道新方案值不值得试？', 'Làm sao biết phương án mới đáng thử?', '可以先算一算每杯的成本和利润。', '我把菜单放在桌上了。']],
    [['两个团队同时要用大厅，怎么办？', 'Hai nhóm cùng muốn dùng sảnh, xử lý thế nào?', '我来协调，把彩排时间错开。', '大家昨天都来过。'], ['那谁联系演出团队？', 'Vậy ai liên hệ đoàn biểu diễn?', '我负责联系，你来更新分工表。', '大厅的灯已经关了。']],
    [['有人想延长开放时间，也有人怕吵。怎么办？', 'Có người muốn mở muộn, có người sợ ồn. Làm sao dung hòa?', '先听听双方的意见，再权衡利弊。', '阅览室里一共有六张桌子。'], ['怎样看看方案是否可行？', 'Làm sao kiểm tra phương án có khả thi?', '先试行一周，再收集居民的反馈。', '把上周的海报换成新的。']],
    [['只调查志愿者，会有什么问题？', 'Chỉ khảo sát tình nguyện viên có vấn đề gì?', '样本可能有偏差，难以代表全体居民。', '问卷的标题已经加粗了。'], ['怎样检验这个推断？', 'Làm thế nào kiểm tra suy luận này?', '再随机抽取一组居民，比较结果。', '先把结论写在封面上。']],
    [['这项倡议由谁负责？', 'Ai chịu trách nhiệm về sáng kiến này?', '先界定各方的职责，再共同确认。', '去年的论坛一共有两天。'], ['如果双方仍有分歧呢？', 'Nếu hai bên vẫn còn bất đồng thì sao?', '先确认共同目标，再讨论可以妥协的部分。', '发言人的名单已经打印好了。']],
  ];
  const replyMeanings = [
    ['Tôi muốn uống trà.', 'Hai ly, cảm ơn!'],
    ['Tôi xuống ở trạm tiếp theo.', 'Tôi muốn ăn một suất cơm chiên.'],
    ['Mình gặp nhau lúc ba giờ chiều nhé.', 'Tôi mua vé, bạn phụ trách xem bản đồ.'],
    ['Tôi muốn ở gần công ty.', 'Xin hỏi tiền thuê đã gồm tiền nước chưa?'],
    ['Trước hết hãy so sánh báo giá của vài nhà cung cấp.', 'Có thể tính trước chi phí và lợi nhuận của mỗi ly.'],
    ['Tôi sẽ điều phối để giờ tổng duyệt không trùng nhau.', 'Tôi phụ trách liên hệ, bạn cập nhật bảng phân công.'],
    ['Hãy nghe ý kiến hai bên rồi cân nhắc lợi hại.', 'Thử thực hiện một tuần rồi thu thập phản hồi của cư dân.'],
    ['Mẫu có thể bị sai lệch, khó đại diện cho toàn bộ cư dân.', 'Chọn ngẫu nhiên thêm một nhóm cư dân rồi so sánh kết quả.'],
    ['Làm rõ trách nhiệm mỗi bên trước, rồi cùng xác nhận.', 'Thống nhất mục tiêu chung trước, rồi bàn phần có thể thỏa hiệp.'],
  ];
  const items = new Map();
  const missionSkills = { talk: 'read', pairs: 'meaning', listen: 'audio' };
  const missionTitles = { talk: 'Đáp lời trong phố', pairs: 'Nhớ nghĩa trong phố', listen: 'Nghe câu trong phố' };
  for (const scene of scenes) {
    const level = scene.level;
    for (const [index, exchange] of talks[level - 1].entries()) {
      const [hanzi, vi, correct, other] = exchange;
      const id = `game-talk-h${level}-${index + 1}`;
      items.set(id, { id, itemId: id, level, mission: 'talk', index, skill: 'read', hanzi, vi, pinyin: '',
        correct, options: [correct, other], hint: vi, prompt: 'Chọn câu đáp đúng ý người hỏi.',
        explain: `${vi} → ${correct} ${replyMeanings[level - 1][index]}` });
    }
    for (const [index, word] of scene.words.entries()) {
      const meaningId = `game-pairs-h${level}-${index + 1}`;
      items.set(meaningId, { ...word, id: meaningId, itemId: meaningId, level, mission: 'pairs', index, skill: 'meaning',
        correct: word.vi, options: scene.words.map(value => value.vi), hint: `Đọc là ${word.pinyin}.`,
        prompt: 'Từ này có nghĩa gì?', explain: `${word.hanzi} · ${word.pinyin} · ${word.vi}. ${word.model} ${word.translation}` });
      const listeningId = `game-listen-h${level}-${index + 1}`;
      items.set(listeningId, { ...word, id: listeningId, itemId: listeningId, level, mission: 'listen', index, skill: 'audio',
        hanzi: word.model, vi: word.translation, pinyin: '', correct: word.translation,
        options: scene.words.map(value => value.translation), audio: { ...recall.words.get('recall-' + word.hanzi).audio },
        prompt: 'Nghe hết câu rồi chọn nghĩa của cả câu.', explain: `${word.model} ${word.translation}` });
    }
  }
  const get = id => items.get(id);
  const has = id => items.has(id);
  function shuffle(values, random = Math.random) {
    const shuffled = [...values];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }
  function question(id, { random = Math.random } = {}) {
    const item = get(id);
    if (!item) return null;
    const choices = shuffle(item.options, random);
    const step = { id: `review:${id}`, type: 'choice', itemId: id, skill: item.skill,
      title: `HSK ${item.level} · ${missionTitles[item.mission]}`, coach: 'blu',
      prompt: item.prompt, options: choices.map(value => [value]), answer: choices.indexOf(item.correct),
      explain: item.explain, allowSkip: true };
    if (item.mission === 'listen') {
      step.audio = { ...item.audio };
      step.requireAudio = true;
      // The existing choice renderer keeps this hidden until an answer is checked.
      step.transcript = item.model;
    } else {
      step.stimulus = { hanzi: item.hanzi, pinyin: '' };
      step.hint = item.hint;
    }
    return step;
  }
  function forMission(level, mission, state = {}, now = Date.now()) {
    const list = [...items.values()].filter(item => item.level === Number(level) && item.mission === mission);
    if (mission === 'talk') return list; // The two exchanges form one conversation.
    const last = id => (state.attempts || []).findLast(attempt => attempt.itemId === id && !attempt.retry);
    const rank = item => {
      const card = state.cards?.[`${item.id}:${item.skill}`];
      if (card && card.dueAt <= now) return [0, card.dueAt];
      if (last(item.id)?.correct === false) return [1, 0];
      if (!card) return [2, 0];
      return [3, card.dueAt];
    };
    return list.sort((a, b) => {
      const x = rank(a), y = rank(b);
      return x[0] - y[0] || x[1] - y[1] || a.index - b.index;
    });
  }
  function createEncounter(store, level, mission, { now = Date.now } = {}) {
    const clock = typeof now === 'function' ? now : () => now;
    const list = forMission(level, mission, store.state, clock());
    const identity = JSON.stringify([store.state.owner, store.state.profile?.createdAt]);
    const records = new Map(list.map(item => [item.id, { item, startedAt: clock(), first: null,
      hints: 0, replies: 0, completed: false, heard: false, reading: false, xp: 0, scheduled: false }]));
    let closed = false;
    const live = () => !closed && identity === JSON.stringify([store.state.owner, store.state.profile?.createdAt]);
    function recordFor(id) { return live() ? records.get(id) : null; }
    function begin(id) {
      const record = recordFor(id);
      if (!record || record.replies) return false;
      record.startedAt = clock();
      return true;
    }
    function markHint(id, amount = 1) {
      const record = recordFor(id);
      if (!record || record.completed) return false;
      record.hints = Math.max(record.hints, amount);
      return true;
    }
    function markHeard(id) {
      const record = recordFor(id);
      if (!record) return false;
      record.heard = true;
      return true;
    }
    function revealTranscript(id) {
      const record = recordFor(id);
      if (!record || record.item.mission !== 'listen' || record.completed) return false;
      record.reading = true;
      record.hints = Math.max(record.hints, 2);
      return true;
    }
    function answer(id, selected) {
      const record = recordFor(id);
      if (!record || record.completed) return { accepted: false };
      const item = record.item;
      if (!item.options.includes(selected)) return { accepted: false };
      if (item.mission === 'listen' && !record.heard && !record.reading) return { accepted: false, needsAudio: true };
      const correct = selected === item.correct, retry = record.replies > 0;
      const hintLevel = Math.max(record.hints, retry ? 1 : 0);
      const assisted = hintLevel > 0 || retry;
      const card = store.getCard(item.id, item.skill);
      const eligible = !card || card.state === 'new' || card.dueAt <= clock();
      const grade = correct ? assisted ? 2 : 3 : 1;
      const xp = !retry && !assisted && correct && eligible ? 10 : 0;
      const first = !record.first;
      const result = { accepted: true, correct, retry, first, hintLevel, assisted,
        grade: record.reading ? null : grade, xp: record.reading ? 0 : xp,
        recorded: !record.reading, reading: record.reading, explain: item.explain };
      record.replies++;
      if (first) record.first = { ...result, answer: selected };
      record.completed = correct;
      record.xp += result.xp;
      // A transcript is a reading fallback, never a listening attempt or listening SRS grade.
      if (!record.reading) {
        store.recordAttempt({ itemId: item.id, skill: item.skill, stepId: `game:${item.id}`, mode: 'game',
          correct, grade, hintLevel, retry, responseMs: Math.max(0, clock() - record.startedAt),
          // Early replays are useful practice, but must not inflate independent recall accuracy.
          // A first failure still shortens its SRS schedule even when the card was not due.
          answer: selected, xp: result.xp, stage: assisted ? 'game-assisted' : !eligible ? 'game-practice' : null, verified: true });
        if (first) {
          const updated = store.gradeCard(item.id, item.skill, grade, { deferToTomorrow: true });
          record.scheduled = !!updated.applied && (grade === 1 || assisted);
        }
      }
      return result;
    }
    function summary() {
      const values = [...records.values()];
      const needsReview = values.filter(record => record.first && (!record.first.correct || record.first.assisted || record.reading));
      return {
        total: values.length, answered: values.filter(record => record.first).length,
        firstCorrect: values.filter(record => record.first?.correct && !record.first.assisted && !record.first.reading).length,
        firstTryCorrect: values.filter(record => record.first?.correct).length,
        hints: values.filter(record => record.hints > 0).length,
        xp: values.reduce((sum, record) => sum + record.xp, 0),
        mistakes: values.filter(record => record.first && !record.first.correct).length,
        needsReviewIds: needsReview.map(record => record.item.id),
        scheduledIds: values.filter(record => record.scheduled).map(record => record.item.id),
        transcriptIds: values.filter(record => record.reading).map(record => record.item.id),
        complete: values.length > 0 && values.every(record => record.completed),
        canStamp: values.length > 0 && values.every(record => record.completed && !record.reading),
      };
    }
    return { items: list, begin, markHint, markHeard, revealTranscript, answer, summary, close() { closed = true; } };
  }
  return { talks, items, get, has, question, forMission, createEncounter, shuffle, missionSkills };
});
