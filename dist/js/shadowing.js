/* Shadowing có hướng dẫn: chuẩn bị → echo → bám âm → nhớ lại.
 * Các chặng chuẩn bị không tạo điểm; bước cuối dùng recorder tự đánh giá có sẵn. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.Buzz = root.Buzz || {}).Shadowing = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const stages = [
    { title: '1 · Nghe và hiểu', text: 'Đọc nghĩa, nghe trọn câu. Chưa cần nói theo. Chọn một câu đã hiểu trước khi luyện nhanh.' },
    { title: '2 · Nghe từng cụm, nhắc lại', text: 'Nghe hết một cụm rồi nhắc lại. Luyện đủ các cụm trước khi nối thành câu.' },
    { title: '3 · Shadowing: bám theo âm', text: 'Bấm phát và nói bám ngay sau giọng mẫu, khi mẫu vẫn đang đọc. Giữ nhịp và thanh, chưa cần cố nói nhanh. Nếu khó, quay lại Echo. Chặng này không ghi âm.' },
  ];
  function chunksFor(step) {
    const normalize = text => String(text || '').replace(/[\s，。！？、,.!?]/g, '');
    const chunks = step.chunks;
    if (Array.isArray(chunks) && chunks.length && chunks.every(c => c.hanzi && c.pinyin) && normalize(chunks.map(c => c.hanzi).join('')) === normalize(step.hanzi)) {
      return chunks.map(c => ({ ...c, audio: { text: c.hanzi, ...c.audio } }));
    }
    return [{ hanzi: step.hanzi, pinyin: step.pinyin, meaning: step.meaning, audio: { text: step.hanzi, ...step.audio } }];
  }
  function asStep(source, meaning) {
    return { ...source, id: `shadow:${source.id}`, type: 'shadow', title: 'Shadowing · từ câu quen thuộc', meaning: meaning || '', audio: { text: source.hanzi, ...source.audio }, chunks: source.chunks?.map(c => ({ ...c, audio: c.audio ? { ...c.audio } : undefined })) };
  }
  function mount(step, ui, B) {
    const { esc, $ } = B.U;
    let phase = 0, chunkIndex = 0, disposed = false, generation = 0;
    const chunks = chunksFor(step);
    const heard = new Set();
    ui.useFooter(false);
    ui.onDispose(() => { disposed = true; generation++; B.Audio.stop(); });
    const key = () => phase === 1 ? `chunk:${chunkIndex}` : `phase:${phase}`;
    const ready = () => phase === 1 ? chunks.every((_, i) => heard.has(`chunk:${i}`)) : heard.has(key());
    const draw = () => {
      const shown = phase === 1 ? chunks[chunkIndex] : step;
      const token = ++generation;
      ui.stage.innerHTML = `<h2 id="stepTitle" tabindex="-1">${esc(stages[phase].title)}</h2><p class="lead">${esc(stages[phase].text)}</p>
        <div class="skill-card"><div class="skill-hanzi" lang="zh-Hans">${esc(shown.hanzi)}</div><p class="pinyin">${esc(shown.pinyin)}</p><p>${esc(shown.meaning || '')}</p></div>
        ${phase === 1 && chunks.length > 1 ? `<div class="chunk-nav"><button class="secondary" id="shadowChunkBack" type="button" ${chunkIndex === 0 ? 'disabled' : ''}>Cụm trước</button><span>Cụm ${chunkIndex + 1}/${chunks.length} · ${chunks.filter((_, i) => heard.has(`chunk:${i}`)).length} đã nghe</span><button class="secondary" id="shadowChunkNext" type="button" ${chunkIndex === chunks.length - 1 ? 'disabled' : ''}>Cụm tiếp</button></div>` : ''}
        <p class="hint" id="shadowSource"></p>
        <div class="method-actions"><button class="primary" id="shadowPlay" type="button">${phase === 2 ? 'Phát mẫu và nói bám theo' : 'Nghe tốc độ thường'}</button><button class="secondary" id="shadowSlow" type="button">Nghe chậm</button></div>
        <p class="hint" id="shadowStatus" role="status">${ready() ? 'Bạn đã nghe mẫu. Luyện thêm hoặc chuyển chặng.' : 'Bấm phát để bắt đầu.'}</p>
        <div class="method-actions"><button class="secondary" id="shadowBack" type="button" ${phase ? '' : 'disabled'}>← Chặng trước</button><button class="primary" id="shadowNext" type="button" ${ready() ? '' : 'disabled'}>${phase === 2 ? 'Che mẫu, tự nhớ và ghi âm →' : 'Tôi đã luyện · tiếp tục →'}</button></div>
        <button class="linkbtn" id="shadowSkip" type="button">Bỏ qua lượt luyện này</button>`;
      const status = $('#shadowStatus', ui.stage), next = $('#shadowNext', ui.stage);
      const play = async (rate) => {
        const mine = ++generation;
        $('#shadowPlay', ui.stage).disabled = true; $('#shadowSlow', ui.stage).disabled = true; next.disabled = true;
        status.textContent = phase === 2 ? 'Nói bám theo giọng mẫu; chặng này không ghi âm.' : 'Đang phát mẫu…';
        let ok = false;
        try { ok = await B.Audio.play({ text: shown.hanzi, pinyin: shown.pinyin, ...shown.audio }, rate, { wait: true, onSource: source => {
          if (!disposed && mine === generation) $('#shadowSource', ui.stage).textContent = source === 'device' ? 'Giọng Mandarin của thiết bị' : source === 'offline' ? 'Giọng tổng hợp dự phòng' : 'Âm mẫu của bài';
        } }); } catch (_) { /* báo lỗi qua trạng thái */ }
        if (disposed || mine !== generation) return;
        $('#shadowPlay', ui.stage).disabled = false; $('#shadowSlow', ui.stage).disabled = false;
        if (ok) heard.add(key());
        next.disabled = !ready();
        status.textContent = ok ? (phase === 1 ? (ready() ? 'Đã nghe đủ các cụm. Nhắc lại rồi chuyển sang nối cả câu.' : 'Nhắc lại cụm vừa nghe, rồi chọn Cụm tiếp.') : 'Đã phát xong mẫu. Có thể nghe lại và luyện thêm.') : 'Chưa phát được mẫu. Chạm nghe lại, hoặc bỏ qua; không ghi nhận điểm.';
      };
      $('#shadowPlay', ui.stage).onclick = () => play(1);
      $('#shadowSlow', ui.stage).onclick = () => play(0.7);
      const moveChunk = delta => {
        if (disposed) return;
        B.Audio.stop(); generation++; chunkIndex = Math.max(0, Math.min(chunks.length - 1, chunkIndex + delta)); draw();
        $('#stepTitle', ui.stage)?.focus();
      };
      const previousChunk = $('#shadowChunkBack', ui.stage), nextChunk = $('#shadowChunkNext', ui.stage);
      if (previousChunk) previousChunk.onclick = () => moveChunk(-1);
      if (nextChunk) nextChunk.onclick = () => moveChunk(1);
      $('#shadowBack', ui.stage).onclick = () => { if (disposed || phase === 0) return; B.Audio.stop(); generation++; phase--; draw(); };
      $('#shadowSkip', ui.stage).onclick = () => { generation++; B.Audio.stop(); ui.finish({ skipped: true }); };
      next.onclick = () => {
        if (disposed || next.disabled || !ready()) return;
        generation++; B.Audio.stop();
        if (phase < stages.length - 1) { phase++; draw(); }
        else {
          B.Render.speak({ ...step, recall: true, title: '4 · Che mẫu và tự nói lại', prompt: `Tự nhớ cách nói: “${step.meaning || 'câu vừa luyện'}”. Ghi âm, rồi mở mẫu để đối chiếu.`, tips: step.tips || [] }, ui);
          $('#stepTitle', ui.stage)?.focus();
        }
      };
      if (!disposed && token === generation) $('#stepTitle', ui.stage)?.focus();
    };
    draw();
    if (step.autoPlayModel) $('#shadowPlay', ui.stage).click();
  }
  return { stages, asStep, chunksFor, mount };
});
