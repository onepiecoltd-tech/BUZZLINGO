/* Shadowing có hướng dẫn: chuẩn bị → echo → bám âm → nhớ lại.
 * Các chặng chuẩn bị không tạo điểm; bước cuối dùng recorder tự đánh giá có sẵn. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.Buzz = root.Buzz || {}).Shadowing = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const stages = [
    { title: '1 · Nghe và hiểu', text: 'Đọc nghĩa, nghe trọn câu. Chưa cần nói theo. Chọn một câu đã hiểu trước khi luyện nhanh.' },
    { title: '2 · Echo: nghe xong, nhắc lại', text: 'Bấm phát, đợi mẫu kết thúc rồi nhắc lại. Đây là bước chuẩn bị; có thể luyện nhiều lần.' },
    { title: '3 · Shadowing: bám theo âm', text: 'Bấm phát và nói bám ngay sau giọng mẫu, khi mẫu vẫn đang đọc. Giữ nhịp và thanh, chưa cần cố nói nhanh. Nếu khó, quay lại Echo. Chặng này không ghi âm.' },
  ];
  function asStep(source, meaning) {
    return { ...source, id: `shadow:${source.id}`, type: 'shadow', title: 'Shadowing · từ câu quen thuộc', meaning: meaning || '', audio: { ...source.audio } };
  }
  function mount(step, ui, B) {
    const { esc, $ } = B.U;
    let phase = 0, disposed = false, generation = 0;
    const heard = new Set();
    ui.useFooter(false);
    ui.onDispose(() => { disposed = true; generation++; B.Audio.stop(); });
    const draw = () => {
      const token = ++generation;
      ui.stage.innerHTML = `<h2 id="stepTitle" tabindex="-1">${esc(stages[phase].title)}</h2><p class="lead">${esc(stages[phase].text)}</p>
        <div class="skill-card"><div class="skill-hanzi" lang="zh-Hans">${esc(step.hanzi)}</div><p class="pinyin">${esc(step.pinyin)}</p><p>${esc(step.meaning || '')}</p></div>
        <p class="hint">Mẫu dùng file âm thanh nếu có; nếu không, dùng giọng Mandarin của thiết bị. Đây chưa phải bộ âm chuẩn đã được giáo viên duyệt.</p>
        <div class="method-actions"><button class="primary" id="shadowPlay" type="button">${phase === 2 ? 'Phát mẫu và nói bám theo' : 'Nghe mẫu'}</button><button class="secondary" id="shadowSlow" type="button">Nghe chậm</button></div>
        <p class="hint" id="shadowStatus" role="status">${heard.has(phase) ? 'Bạn đã nghe mẫu. Luyện thêm hoặc chuyển chặng.' : 'Bấm phát để bắt đầu.'}</p>
        <div class="method-actions"><button class="secondary" id="shadowBack" type="button" ${phase ? '' : 'disabled'}>← Chặng trước</button><button class="primary" id="shadowNext" type="button" ${heard.has(phase) ? '' : 'disabled'}>${phase === 2 ? 'Che mẫu, tự nhớ và ghi âm →' : 'Tôi đã luyện · tiếp tục →'}</button></div>
        <button class="linkbtn" id="shadowSkip" type="button">Bỏ qua lượt luyện này</button>`;
      const status = $('#shadowStatus', ui.stage), next = $('#shadowNext', ui.stage);
      const play = async (rate) => {
        const mine = ++generation;
        $('#shadowPlay', ui.stage).disabled = true; $('#shadowSlow', ui.stage).disabled = true; next.disabled = true;
        status.textContent = phase === 2 ? 'Nói bám theo giọng mẫu; chặng này không ghi âm.' : 'Đang phát mẫu…';
        let ok = false;
        try { ok = await B.Audio.play(step.audio, rate, { wait: true }); } catch (_) { /* báo lỗi qua trạng thái */ }
        if (disposed || mine !== generation) return;
        $('#shadowPlay', ui.stage).disabled = false; $('#shadowSlow', ui.stage).disabled = false;
        if (ok) heard.add(phase);
        next.disabled = !heard.has(phase);
        status.textContent = ok ? (phase === 1 ? 'Mẫu đã kết thúc. Bây giờ nhắc lại bằng giọng của bạn, rồi tiếp tục khi sẵn sàng.' : 'Đã phát xong mẫu. Có thể nghe lại và luyện thêm.') : 'Chưa phát được mẫu. Thử lại khi có giọng Mandarin, hoặc bỏ qua; không ghi nhận điểm.';
      };
      $('#shadowPlay', ui.stage).onclick = () => play(0.85);
      $('#shadowSlow', ui.stage).onclick = () => play(0.65);
      $('#shadowBack', ui.stage).onclick = () => { if (disposed || phase === 0) return; B.Audio.stop(); generation++; phase--; draw(); };
      $('#shadowSkip', ui.stage).onclick = () => { generation++; B.Audio.stop(); ui.finish({ skipped: true }); };
      next.onclick = () => {
        if (disposed || next.disabled || !heard.has(phase)) return;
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
  }
  return { stages, asStep, mount };
});
