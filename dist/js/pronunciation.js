/* Authored contrasts and phrase boundaries. These practice items do not alter HSK coverage. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.Buzz = root.Buzz || {}).Pronunciation = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const groups = [
    { id: 'j-q', category: 'Thanh mẫu', title: 'j / q', goal: 'Nghe sự khác nhau giữa không bật hơi và bật hơi.', tip: 'j và q có vị trí lưỡi gần nhau. q bật hơi rõ hơn j. Thử đặt tay trước miệng khi nói qī.',
      samples: [
        { hanzi: '鸡', pinyin: 'jī', vi: 'gà', src: 'https://upload.wikimedia.org/wikipedia/commons/3/38/Zh-j%C4%AB.ogg', source: 'https://commons.wikimedia.org/wiki/File:Zh-j%C4%AB.ogg' },
        { hanzi: '七', pinyin: 'qī', vi: 'bảy', src: 'https://upload.wikimedia.org/wikipedia/commons/e/e2/Zh-q%C4%AB.ogg', source: 'https://commons.wikimedia.org/wiki/File:Zh-q%C4%AB.ogg' }
      ] },
    { id: 'zh-ch', category: 'Thanh mẫu', title: 'zh / ch', goal: 'Giữ vị trí lưỡi, thay đổi luồng hơi.', tip: 'Với zh và ch, đầu lưỡi hướng về phía sau hơn j/q. ch bật hơi rõ hơn zh; không cần cuộn lưỡi quá mức.', samples: [{ hanzi: '知', pinyin: 'zhī', vi: 'biết' }, { hanzi: '吃', pinyin: 'chī', vi: 'ăn' }] },
    { id: 'x-sh', category: 'Nhóm âm', title: 'x / sh', goal: 'So sánh cả âm tiết xī và shī.', tip: 'x dùng phần trước của mặt lưỡi; sh có đầu lưỡi hướng về phía sau. Chữ i trong xī và shī cũng được đọc khác nhau: hãy nghe cả âm tiết.', samples: [{ hanzi: '西', pinyin: 'xī', vi: 'phía tây' }, { hanzi: '诗', pinyin: 'shī', vi: 'thơ' }] },
    { id: 'n-ng', category: 'Vận mẫu', title: '-n / -ng', goal: 'Phân biệt âm cuối trong xīn và xīng.', tip: 'Với -n, đầu lưỡi chạm vùng lợi sau răng trên. Với -ng, phần sau lưỡi nâng lên. Đừng thêm một âm g riêng ở cuối.', samples: [{ hanzi: '新', pinyin: 'xīn', vi: 'mới' }, { hanzi: '星', pinyin: 'xīng', vi: 'ngôi sao' }] },
    { id: 'u-umlaut', category: 'Vận mẫu', title: 'u / ü', goal: 'Cùng âm đầu, cùng thanh; nghe khác biệt ở vần.', tip: 'Để thử ü, giữ vị trí lưỡi gần i rồi tròn môi. So sánh nǔ và nǚ, cùng thanh 3.', samples: [{ hanzi: '努', pinyin: 'nǔ', vi: 'cố gắng (努力)' }, { hanzi: '女', pinyin: 'nǚ', vi: 'nữ' }] },
    { id: 'tone-2-3', category: 'Thanh điệu', title: 'Thanh 2 / thanh 3', goal: 'Nghe đường thanh khi đọc riêng từng từ.', tip: 'má đi lên; mǎ có vùng thấp và có thể xuống rồi lên khi đọc riêng. Chú ý đường thanh, không cần bắt chước đúng cao độ giọng mẫu.', samples: [{ hanzi: '麻', pinyin: 'má', vi: 'tê / cây gai' }, { hanzi: '马', pinyin: 'mǎ', vi: 'ngựa' }] }
  ];
  const sentences = [
    { id: 'breakfast', place: 'Quán ăn sáng', hanzi: '我想要一碗面。', pinyin: 'Wǒ xiǎng yào yì wǎn miàn.', meaning: 'Tôi muốn một bát mì.', chunks: [
      { hanzi: '我想要', pinyin: 'Wǒ xiǎng yào', meaning: 'Tôi muốn' }, { hanzi: '一碗面', pinyin: 'yì wǎn miàn', meaning: 'một bát mì' }] },
    { id: 'directions', place: 'Hỏi đường', hanzi: '请问，地铁站在哪里？', pinyin: 'Qǐngwèn, dìtiězhàn zài nǎlǐ?', meaning: 'Xin hỏi, ga tàu điện ngầm ở đâu?', chunks: [
      { hanzi: '请问', pinyin: 'Qǐngwèn', meaning: 'Xin hỏi' }, { hanzi: '地铁站', pinyin: 'dìtiězhàn', meaning: 'ga tàu điện ngầm' }, { hanzi: '在哪里', pinyin: 'zài nǎlǐ', meaning: 'ở đâu' }] },
    { id: 'introduction', place: 'Gặp bạn mới', hanzi: '你好，我来自越南。', pinyin: 'Nǐ hǎo, wǒ láizì Yuènán.', meaning: 'Xin chào, tôi đến từ Việt Nam.', chunks: [
      { hanzi: '你好', pinyin: 'Nǐ hǎo', meaning: 'Xin chào' }, { hanzi: '我来自越南', pinyin: 'wǒ láizì Yuènán', meaning: 'tôi đến từ Việt Nam' }] }
  ].map(s => ({ ...s, itemId: `speech:${s.id}`, skill: 'speak', coach: 'blu', audio: { text: s.hanzi } }));
  const sampleId = (g, i) => `contrast:${g.id}:${i}`;
  function items() {
    return Object.fromEntries([
      ...groups.flatMap(g => g.samples.map((s, i) => ({ id: sampleId(g, i), ...s, kind: 'phonetic' }))),
      ...sentences.map(s => ({ id: s.itemId, hanzi: s.hanzi, pinyin: s.pinyin, vi: s.meaning, kind: 'phonetic' }))
    ].map(s => [s.id, s]));
  }
  function build(groupId, random = Math.random) {
    const g = groups.find(g => g.id === groupId);
    if (!g) return [];
    const targets = [0, 1, 0, 1, 0, 1];
    for (let i = targets.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [targets[i], targets[j]] = [targets[j], targets[i]]; }
    return targets.map((answer, i) => ({ id: `contrast:${g.id}:round-${i}`, type: 'contrast', groupId, intro: i === 0, answer,
      title: `Nghe rõ · ${g.title}`, itemId: sampleId(g, answer), skill: g.id === 'tone-2-3' ? 'tone' : 'audio', coach: 'blu', options: g.samples.map(s => [s.pinyin, s.hanzi]) }));
  }
  function mount(step, ui, B) {
    const g = groups.find(g => g.id === step.groupId), { esc, $ } = B.U;
    let prep = !!step.intro, disposed = false, generation = 0, heard = false, done = false;
    const familiar = new Set();
    ui.useFooter(false);
    ui.onDispose(() => { disposed = true; generation++; B.Audio.stop(); });
    const draw = () => {
      ui.stage.innerHTML = `<h2 id="stepTitle" tabindex="-1">${esc(step.title)}</h2><p class="lead">${prep ? 'Nghe cả hai mẫu, rồi thử nhắc lại.' : 'Nghe mẫu rồi chọn âm bạn nghe được.'}</p>
        ${prep ? `<p>${esc(g.tip)}</p><div class="contrast-options">${g.samples.map((s, i) => `<button class="secondary" id="contrastSample${i}" type="button"><b>${esc(s.pinyin)}</b><span lang="zh-Hans">${esc(s.hanzi)}</span><small>${esc(s.vi)}</small></button>`).join('')}</div><button class="primary" id="contrastBegin" type="button" disabled>Bắt đầu 6 câu nghe</button>` : `<div class="method-actions"><button class="primary" id="contrastPlay" type="button">Nghe mẫu</button><button class="secondary" id="contrastSlow" type="button">Nghe chậm</button></div><div class="contrast-options">${g.samples.map((s, i) => `<button class="secondary" id="contrastAnswer${i}" type="button" disabled>${esc(s.pinyin)}</button>`).join('')}</div>`}
        <p class="hint" id="contrastStatus" role="status">${prep ? 'Chạm từng mẫu để nghe.' : 'Nghe hết mẫu để mở đáp án.'}</p><p class="hint" id="contrastSource"></p>
        <div class="feedback" id="contrastFeedback" role="status"></div><button class="linkbtn" id="contrastSkip" type="button">Bỏ qua câu này</button>
        ${g.samples.some(s => s.src) ? `<details class="audio-credits"><summary>Nguồn bản thu</summary><p>Wei Gao, Vion Nicolas · Shtooka Project · <a href="https://creativecommons.org/licenses/by/2.0/fr/" target="_blank" rel="noopener noreferrer">CC BY 2.0 FR</a>. File gốc không chỉnh sửa; chế độ chậm thay tốc độ khi phát.</p>${g.samples.map(s => `<a href="${esc(s.source)}" target="_blank" rel="noopener noreferrer">${esc(s.pinyin)} · Wikimedia Commons</a>`).join(' · ')}</details>` : ''}`;
      const status = $('#contrastStatus', ui.stage);
      const listen = async (index, rate = 1) => {
        if (disposed || done) return;
        const token = ++generation, s = g.samples[index];
        heard = false;
        if (!prep) g.samples.forEach((_, i) => { $(`#contrastAnswer${i}`, ui.stage).disabled = true; });
        status.textContent = 'Đang phát mẫu…';
        let ok = false;
        try { ok = await B.Audio.play({ text: s.hanzi, ...(s.src ? { src: s.src } : {}) }, rate, { wait: true, onSource: source => {
          if (!disposed && token === generation) $('#contrastSource', ui.stage).textContent = source === 'recording' ? 'Bản thu · Shtooka Project' : 'Giọng Mandarin của thiết bị';
        } }); } catch (_) {}
        if (disposed || token !== generation || done) return;
        heard = ok;
        if (prep) { if (ok) familiar.add(index); $('#contrastBegin', ui.stage).disabled = familiar.size < g.samples.length; }
        else g.samples.forEach((_, i) => { $(`#contrastAnswer${i}`, ui.stage).disabled = !ok; });
        status.textContent = ok ? (prep ? 'Nhắc lại mẫu vừa nghe. Nghe mẫu còn lại hoặc bắt đầu khi sẵn sàng.' : 'Bạn nghe âm nào?') : 'Chưa phát được mẫu. Thử lại hoặc bỏ qua; câu bỏ qua không tính điểm.';
      };
      $('#contrastSkip', ui.stage).onclick = () => { if (done || disposed) return; done = true; generation++; B.Audio.stop(); ui.finish({ skipped: true }); };
      if (prep) {
        g.samples.forEach((_, i) => { $(`#contrastSample${i}`, ui.stage).onclick = () => listen(i); });
        $('#contrastBegin', ui.stage).onclick = () => { if (familiar.size < g.samples.length) return; generation++; B.Audio.stop(); prep = false; heard = false; draw(); $('#stepTitle', ui.stage).focus(); };
      } else {
        $('#contrastPlay', ui.stage).onclick = () => listen(step.answer);
        $('#contrastSlow', ui.stage).onclick = () => listen(step.answer, 0.7);
        g.samples.forEach((s, i) => { $(`#contrastAnswer${i}`, ui.stage).onclick = () => {
          if (done || disposed || !heard) return;
          done = true; generation++; B.Audio.stop();
          g.samples.forEach((_, j) => { $(`#contrastAnswer${j}`, ui.stage).disabled = true; });
          $('#contrastSkip', ui.stage).hidden = true;
          $('#contrastPlay', ui.stage).disabled = $('#contrastSlow', ui.stage).disabled = true;
          const correct = i === step.answer, target = g.samples[step.answer];
          const fb = $('#contrastFeedback', ui.stage);
          ui.finish({ correct, answer: s.pinyin });
          fb.className = `feedback show ${correct ? 'ok' : 'no'}`;
          fb.textContent = `${correct ? 'Đúng rồi.' : 'Mẫu vừa nghe là'} ${target.pinyin} · ${target.hanzi} · ${target.vi}. ${g.tip}`;
        }; });
      }
    };
    draw();
  }
  return { groups, sentences, items, build, mount };
});
