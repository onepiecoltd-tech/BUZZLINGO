/* The illustrated street is a view of existing lessons, never a separate progress store. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.Buzz = root.Buzz || {}).Street = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const stops = [
    {
      id: 'hello', lessonId: 'l1-nihao', title: 'Lời chào đầu tiên', place: 'Cổng khu phố', glyph: '你',
      x: 43, y: 36, coach: 'bap', expression: 'vui',
      story: 'Blu hơi ngại khi gặp người lạ. Bắp mỉm cười: “Bắt đầu bằng một lời chào nhé!”',
      goal: 'Chào một người bạn mới bằng tiếng Trung.',
      phrase: { zh: '你好！', py: 'Nǐ hǎo!', vi: 'Xin chào!' },
      recall: 'Thử nhìn Bắp và chào một lần, không nhìn câu mẫu.',
      tip: 'Nghe trước, nhắc lại, rồi thử nói khi đã che mẫu.'
    },
    {
      id: 'name', lessonId: 'h1-01', title: 'Mình làm quen nhé', place: 'Sân nhà bên', glyph: '名',
      x: 70, y: 53, coach: 'blu', expression: 'cuoi',
      story: 'Một người bạn vẫy tay từ sân nhà. Blu muốn hỏi tên để lần sau còn chào nhau.',
      goal: 'Hỏi tên và giới thiệu tên của bạn.',
      phrase: { zh: '你叫什么名字？', py: 'Nǐ jiào shénme míngzi?', vi: 'Bạn tên là gì?' },
      recall: 'Bạn mới đang chờ. Thử hỏi tên mà không nhìn câu mẫu.',
      tip: 'Dùng 我叫… (Wǒ jiào…) rồi thêm tên của bạn để trả lời.'
    },
    {
      id: 'breakfast', lessonId: 'h1-24', title: 'Một bữa sáng ấm', place: 'Quán bánh bao', glyph: '早',
      x: 32, y: 70, coach: 'bap', expression: 'cuoi',
      story: 'Mùi bánh bao nóng kéo cả hai tới quán nhỏ. Bắp hỏi Blu muốn ăn gì vào buổi sáng.',
      goal: 'Nói bạn ăn gì và uống gì vào bữa sáng.',
      phrase: { zh: '我吃两个包子。', py: 'Wǒ chī liǎng gè bāozi.', vi: 'Mình ăn hai cái bánh bao.' },
      recall: 'Thử nói “Mình ăn hai cái bánh bao” khi đã che câu mẫu.',
      tip: 'Nhắc theo từng cụm: 我吃 / 两个 / 包子, rồi nối lại thành câu.'
    }
  ];
  const get = (id) => stops.find((stop) => stop.id === id);
  function storyFor(lessonId) {
    const stop = stops.find((item) => item.lessonId === lessonId);
    if (!stop) return null;
    return {
      season: 1, bg: 'street', epTitle: stop.place,
      open: [['narr', '', stop.story], [stop.coach, stop.expression, stop.goal], ['blu', 'vui', 'Mình thử nghe rồi nói một câu nhé!']],
      mission: stop.goal,
      close: [['blu', 'vui', 'Mình đã luyện xong. Giờ thử nói lại một câu nhé!'], ['bap', 'cuoi', stop.recall]]
    };
  }
  function adaptStep(step, lessonId) {
    const story = step?.type === 'story' && storyFor(lessonId);
    return story ? { ...step, story, title: story.epTitle } : step;
  }
  function snapshot(state = {}) {
    const lessons = state.lessons || {}, session = state.session;
    const entries = stops.map((stop) => ({
      ...stop,
      status: session && session.lessonId === stop.lessonId ? 'resume' : lessons[stop.lessonId]?.status === 'done' ? 'done' : 'new',
      completed: lessons[stop.lessonId]?.status === 'done'
    }));
    const completed = entries.filter((stop) => stop.completed).length;
    const next = entries.find((stop) => stop.status === 'resume') || entries.find((stop) => !stop.completed) || entries[0];
    return { entries, completed, total: stops.length, nextId: next.id };
  }

  function mount({ document: doc, getState, getLesson, onStart, audio }) {
    const host = doc.getElementById('street'), panel = doc.getElementById('streetMission');
    const nodes = doc.getElementById('streetNodes'), list = doc.getElementById('streetStops');
    let selectedId = null, revealed = true, generation = 0;
    const esc = (text) => String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const stateLabel = (stop) => stop.status === 'resume' ? 'Đang học dở' : stop.completed ? 'Đã hoàn thành' : 'Chưa học';
    nodes.innerHTML = stops.map((stop, i) => `<button type="button" class="street-pin" data-stop="${stop.id}" style="--x:${stop.x}%;--y:${stop.y}%" aria-controls="streetMission"><span class="street-pin-circle" lang="zh-Hans">${stop.glyph}</span><span class="street-pin-label">${i + 1}. ${stop.place}</span><span class="street-pin-check" aria-hidden="true" hidden>✓</span></button>`).join('');
    list.innerHTML = stops.map((stop, i) => `<li><button type="button" data-stop="${stop.id}" aria-controls="streetMission"><span class="street-stop-index" aria-hidden="true">${i + 1}</span><span><b>${stop.title}</b><small data-stop-status></small></span><span class="street-stop-check" aria-hidden="true"></span></button></li>`).join('');

    function update({ chooseNext = false } = {}) {
      const snap = snapshot(getState());
      if (!selectedId || chooseNext) selectedId = snap.nextId;
      doc.getElementById('streetProgress').textContent = `${snap.completed}/${snap.total} bài đã hoàn thành`;
      doc.getElementById('streetMeter').value = snap.completed;
      doc.getElementById('streetSummary').textContent = snap.completed === snap.total
        ? 'Bạn đã đi qua cả ba điểm học. Hãy ôn lại hoặc chọn một hành trình mới.'
        : 'Chọn một nơi trên phố để bắt đầu câu chuyện.';
      for (const stop of snap.entries) {
        for (const button of host.querySelectorAll(`[data-stop="${stop.id}"]`)) {
          button.setAttribute('aria-pressed', String(stop.id === selectedId));
          button.setAttribute('aria-label', `${stop.title} · ${stop.place} · ${stateLabel(stop)}`);
          button.classList.toggle('is-done', stop.completed);
          button.classList.toggle('is-resume', stop.status === 'resume');
          const status = button.querySelector('[data-stop-status]');
          if (status) status.textContent = `${stateLabel(stop)} · ${getLesson(stop.lessonId)?.minutes || '—'} phút`;
          const check = button.querySelector('.street-pin-check');
          if (check) check.hidden = !stop.completed;
          const tail = button.querySelector('.street-stop-check');
          if (tail) tail.textContent = stop.completed ? '✓' : stop.status === 'resume' ? '↻' : '';
        }
      }
      renderMission(snap.entries.find((stop) => stop.id === selectedId));
    }

    function renderMission(stop) {
      generation++;
      audio.stop();
      const lesson = getLesson(stop.lessonId), index = stops.findIndex((item) => item.id === stop.id);
      panel.innerHTML = `<div class="street-mission-meta"><span>ĐIỂM DỪNG ${index + 1} / ${stops.length}</span><span>${lesson?.minutes || '—'} phút</span></div>
        <h2 id="streetMissionTitle" tabindex="-1">${esc(stop.title)}</h2>
        <div class="street-dialogue"><img src="assets/story/${stop.coach}-${stop.expression}.webp" alt="${stop.coach === 'bap' ? 'Bắp' : 'Blu'}" width="88" height="88"><p>${esc(stop.story)}</p></div>
        <p class="street-goal">${esc(stop.goal)}</p>
        <div class="street-phrase"><div class="street-phrase-top"><span>THỬ NÓI MỘT CÂU</span><button id="streetReveal" type="button" aria-expanded="${revealed}" aria-controls="streetPhraseText">${revealed ? 'Che mẫu' : 'Hiện mẫu'}</button></div>
          <div id="streetPhraseText" ${revealed ? '' : 'hidden'}><p class="street-hanzi" lang="zh-Hans">${esc(stop.phrase.zh)}</p><p class="street-pinyin">${esc(stop.phrase.py)}</p><p class="street-meaning">${esc(stop.phrase.vi)}</p></div>
          <p id="streetRecall" class="street-recall" ${revealed ? 'hidden' : ''}>${esc(stop.recall)}</p>
          <button id="streetListen" class="street-listen" type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Zm4 3a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/></svg><span>Nghe mẫu</span></button>
          <p id="streetAudioStatus" class="street-audio-status" role="status">Giọng đọc của thiết bị</p>
        </div>
        <p class="street-tip">${esc(stop.tip)}</p>
        <button id="streetStart" class="primary wide" type="button" ${lesson ? '' : 'disabled'}>${stop.status === 'resume' ? 'Tiếp tục bài đang dở' : stop.completed ? 'Ôn lại bài này' : 'Vào bài học'}</button>
        <p class="street-lesson-name">${lesson ? `Bài học: ${esc(lesson.title)}` : 'Chưa tải được bài học. Hãy tải lại trang.'}</p>
        <button id="streetBackMap" class="street-back-map" type="button">↑ Chọn nơi khác trên phố</button>`;
      panel.querySelector('#streetBackMap').onclick = () => {
        const pin = nodes.querySelector(`[data-stop="${selectedId}"]`);
        pin.focus({ preventScroll: true });
        nodes.scrollIntoView({ block: 'center' });
      };
      panel.querySelector('#streetReveal').onclick = () => {
        revealed = !revealed;
        panel.querySelector('#streetPhraseText').hidden = !revealed;
        panel.querySelector('#streetRecall').hidden = revealed;
        const button = panel.querySelector('#streetReveal');
        button.textContent = revealed ? 'Che mẫu' : 'Hiện mẫu';
        button.setAttribute('aria-expanded', String(revealed));
      };
      panel.querySelector('#streetListen').onclick = async () => {
        const token = generation, button = panel.querySelector('#streetListen'), status = panel.querySelector('#streetAudioStatus');
        button.disabled = true; button.querySelector('span').textContent = 'Đang phát…';
        status.textContent = 'Đang phát giọng đọc của thiết bị…';
        let ok = false;
        try { ok = await audio.play({ text: stop.phrase.zh }, 0.85, { wait: true }); } catch (_) { /* Honest fallback below. */ }
        if (token !== generation) return;
        button.disabled = false; button.querySelector('span').textContent = 'Nghe lại';
        status.textContent = ok ? 'Đã phát mẫu. Thử nhắc lại một lần nhé.' : 'Chưa phát được giọng tiếng Trung. Bạn vẫn có thể đọc pinyin và vào bài học.';
      };
      panel.querySelector('#streetStart').onclick = () => { leave(); onStart(stop.lessonId); };
    }
    host.addEventListener('click', (event) => {
      const button = event.target.closest('[data-stop]');
      if (!button || !host.contains(button) || !get(button.dataset.stop)) return;
      selectedId = button.dataset.stop; revealed = true; update();
      if (doc.defaultView.matchMedia('(max-width: 1100px)').matches) {
        panel.querySelector('h2').focus({ preventScroll: true });
        panel.scrollIntoView({ block: 'start' });
      }
    });
    function leave() { generation++; audio.stop(); }
    return { update, leave };
  }
  return { stops, get, storyFor, adaptStep, snapshot, mount };
});
