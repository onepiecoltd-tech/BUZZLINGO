/* Illustrated journeys share the curriculum, session and SRS store. No separate rewards. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./street-data.js'));
  else (root.Buzz = root.Buzz || {}).Street = factory(root.Buzz.StreetData);
})(typeof self !== 'undefined' ? self : this, function (data) {
  'use strict';
  const { chapters, scenes } = data;
  const stops = chapters.flatMap((chapter) => chapter.stops);
  const get = (id) => stops.find((stop) => stop.id === id);
  const getChapter = (id) => chapters.find((chapter) => chapter.id === id);
  const chapterFor = (lessonId) => chapters.find((chapter) => chapter.stops.some((stop) => stop.lessonId === lessonId));
  const phraseFor = (stop, lesson) => stop.phrase || lesson?.dialogue?.[stop.phraseIndex];
  function shadowSource(stop, lesson, items) {
    const phrase = phraseFor(stop, lesson);
    if (!phrase) return null;
    const normalize = (text) => String(text || '').replace(/[\s，。！？、,.!?]/g, '');
    const candidates = Object.values(items), text = normalize(phrase.zh);
    const item = candidates.find((item) => item.lesson === stop.lessonId && normalize(item.hanzi) === text)
      || candidates.find((item) => normalize(item.hanzi) === text)
      || candidates.find((item) => item.lesson === stop.lessonId && item.kind === 'sentence' && normalize(item.hanzi).includes(text));
    if (!item) return null;
    return { id: `street:${stop.id}`, itemId: item.id, skill: 'speak', hanzi: phrase.zh, pinyin: phrase.py,
      audio: { text: phrase.zh }, coach: stop.coach, meaning: phrase.vi, tips: [stop.tip] };
  }
  function initialChapter(state = {}, requested) {
    return getChapter(requested) || (state.session?.returnScreen === 'street' && chapterFor(state.session.lessonId))
      || chapters.find((chapter) => chapter.level === Number(state.profile?.hskLevel)) || chapters[0];
  }
  function storyFor(lessonId) {
    const stop = stops.find((item) => item.lessonId === lessonId);
    if (!stop) return null;
    return {
      season: Math.ceil(stop.level / 3), bg: `street-${stop.scene}`, epTitle: stop.place,
      open: [['narr', '', stop.story], [stop.coach, stop.expression, stop.goal], ['blu', 'vui', stop.level < 4 ? 'Mình thử nghe rồi nói một câu nhé!' : 'Mình nghe, hiểu ý rồi thử diễn đạt bằng lời của mình nhé!']],
      mission: stop.goal,
      close: [['blu', 'vui', 'Mình đã luyện xong. Giờ thử nói lại một câu nhé!'], ['bap', 'cuoi', stop.recall]]
    };
  }
  function adaptStep(step, lessonId) {
    const story = step?.type === 'story' && storyFor(lessonId);
    return story ? { ...step, story, title: story.epTitle } : step;
  }
  function snapshot(state = {}, chapterId) {
    const source = chapterId ? getChapter(chapterId)?.stops || [] : stops;
    const lessons = state.lessons || {}, session = state.session;
    const entries = source.map((stop) => ({ ...stop,
      status: session?.lessonId === stop.lessonId ? 'resume' : lessons[stop.lessonId]?.status === 'done' ? 'done' : 'new',
      completed: lessons[stop.lessonId]?.status === 'done'
    }));
    const completed = entries.filter((stop) => stop.completed).length;
    const next = entries.find((stop) => stop.status === 'resume') || entries.find((stop) => !stop.completed) || entries[0];
    return { entries, completed, total: entries.length, nextId: next?.id || null };
  }
  // Finish the selected chapter before advancing; never send an advanced learner back to HSK 1.
  function nextStop(state, lessonId) {
    const chapter = chapterFor(lessonId);
    if (!chapter) return null;
    const remaining = snapshot(state, chapter.id).entries.find((stop) => !stop.completed);
    if (remaining) return remaining;
    for (const next of chapters.slice(chapters.indexOf(chapter) + 1)) {
      const entry = snapshot(state, next.id).entries.find((stop) => !stop.completed);
      if (entry) return entry;
    }
    return null;
  }
  // Only the latest requested pack may update the selected chapter's load state.
  function createLoader(ensurePack, onState) {
    let version = 0;
    return { async load(chapter) {
      const token = ++version;
      onState('loading');
      let ok = false;
      try { ok = !!(await ensurePack(chapter.level)); } catch (_) { /* Retry remains available. */ }
      if (token !== version) return false;
      onState(ok ? 'ready' : 'error');
      return ok;
    }, cancel() { version++; } };
  }

  function mount({ document: doc, getState, getLesson, ensurePack, getDueCount = () => 0, onStart, onCourse, onShadow, audio }) {
    const host = doc.getElementById('street'), panel = doc.getElementById('streetMission');
    const nodes = doc.getElementById('streetNodes'), list = doc.getElementById('streetStops');
    const win = doc.defaultView;
    let chapterId = initialChapter(getState(), new URL(win.location.href).searchParams.get('chapter')).id;
    let selectedId = null, revealed = true, generation = 0, loadState = 'idle', renderKey = '', renderedChapter = '';
    const esc = (text) => String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const stateLabel = (stop) => stop.status === 'resume' ? 'Đang học dở' : stop.completed ? 'Đã hoàn thành' : 'Chưa học';
    const loader = createLoader(ensurePack, (state) => { loadState = state; update(); });
    const loaded = () => getChapter(chapterId).stops.every((stop) => getLesson(stop.lessonId));
    function rememberRoute() {
      const url = new URL(win.location.href);
      url.searchParams.set('chapter', chapterId);
      win.history.replaceState(null, '', url.pathname + url.search + url.hash);
    }
    function drawChapter(chapter) {
      renderedChapter = chapter.id;
      doc.getElementById('streetEyebrow').textContent = `BẮP & BLU · HSK ${chapter.level}`;
      doc.getElementById('streetTitle').textContent = chapter.title;
      doc.getElementById('streetIntro').textContent = chapter.subtitle;
      doc.getElementById('streetBreadcrumb').textContent = chapter.title;
      const map = host.querySelector('.street-map');
      map.setAttribute('aria-label', `Chọn điểm học: ${chapter.title}`);
      const img = host.querySelector('.street-background');
      img.srcset = `assets/street/${chapter.scene}-640.webp 640w, assets/street/${chapter.scene}-1120.webp 1120w`;
      img.src = `assets/street/${chapter.scene}-640.webp`; img.alt = scenes[chapter.scene].alt;
      host.querySelector('.street-map-stamp').innerHTML = `<span lang="zh-Hans">${chapter.icon}</span><span>HSK ${chapter.level}<br><b>${esc(chapter.stamp)}</b></span>`;
      doc.getElementById('streetScope').textContent = chapter.level >= 7
        ? 'Ba điểm kể chuyện. Mở toàn bộ bài để luyện nghe, đọc, viết, dịch và nói theo tình huống dài hơn.'
        : 'Ba tình huống chọn lọc trong hành trình. Bạn có thể mở toàn bộ bài học của cấp này bên dưới.';
      const course = doc.getElementById('streetCourse');
      course.textContent = `Xem toàn bộ bài HSK ${chapter.level} →`;
      course.onclick = () => onCourse(chapter.level);
      nodes.innerHTML = chapter.stops.map((stop, i) => `<button type="button" class="street-pin" data-stop="${stop.id}" style="--x:${stop.x}%;--y:${stop.y}%" aria-controls="streetMission"><span class="street-pin-circle" lang="zh-Hans">${stop.glyph}</span><span class="street-pin-label">${i + 1}. ${stop.place}</span><span class="street-pin-check" aria-hidden="true" hidden>✓</span></button>`).join('');
      list.innerHTML = chapter.stops.map((stop, i) => `<li><button type="button" data-stop="${stop.id}" aria-controls="streetMission"><span class="street-stop-index" aria-hidden="true">${i + 1}</span><span><b>${stop.title}</b><small data-stop-status></small></span><span class="street-stop-check" aria-hidden="true"></span></button></li>`).join('');
    }
    function update({ chooseNext = false } = {}) {
      const state = getState(), chapter = getChapter(chapterId), snap = snapshot(state, chapterId);
      if (!selectedId || !chapter.stops.some((stop) => stop.id === selectedId) || chooseNext) selectedId = snap.nextId;
      const key = JSON.stringify([chapterId, selectedId, loadState, loaded(), getDueCount(), state.session?.lessonId, stops.map((stop) => state.lessons?.[stop.lessonId]?.status)]);
      if (key === renderKey) return;
      renderKey = key;
      if (renderedChapter !== chapterId) drawChapter(chapter);
      const levelHost = doc.getElementById('streetLevels');
      if (!levelHost.children.length) levelHost.innerHTML = Array.from({ length: 9 }, (_, i) => `<button type="button" data-street-level="${i + 1}" aria-controls="streetTitle">HSK ${i + 1}<small></small></button>`).join('');
      for (const button of levelHost.children) {
        const lv = Number(button.dataset.streetLevel), entries = snapshot(state).entries.filter((stop) => stop.level === lv);
        button.setAttribute('aria-pressed', String(lv === chapter.level));
        button.querySelector('small').textContent = `${entries.filter((stop) => stop.completed).length}/${entries.length} điểm`;
      }
      const chapterHost = doc.getElementById('streetChapters');
      const siblings = chapters.filter((item) => item.level === chapter.level);
      chapterHost.hidden = siblings.length < 2;
      if (chapterHost.dataset.level !== String(chapter.level)) {
        chapterHost.dataset.level = chapter.level;
        chapterHost.innerHTML = siblings.map((item, i) => `<button type="button" data-chapter="${item.id}"><span>CHƯƠNG ${i + 1}</span><b>${esc(item.title)}</b><small></small></button>`).join('');
      }
      for (const button of chapterHost.children) {
        const part = snapshot(state, button.dataset.chapter);
        button.setAttribute('aria-pressed', String(button.dataset.chapter === chapterId));
        button.querySelector('small').textContent = `${part.completed}/${part.total} điểm đã học`;
      }
      doc.getElementById('streetProgress').textContent = `${snap.completed}/${snap.total} điểm đã học`;
      const meter = doc.getElementById('streetMeter');
      meter.value = snap.completed; meter.max = snap.total;
      meter.setAttribute('aria-label', `Tiến độ ${chapter.title}: ${snap.completed}/${snap.total} bài`);
      doc.getElementById('streetSummary').textContent = snap.completed === snap.total
        ? 'Bạn đã đi qua cả ba điểm học. Ôn lại để nhớ lâu hơn, hoặc chọn chương tiếp theo.'
        : 'Chọn một nơi trên bản đồ để bắt đầu câu chuyện.';
      const resume = stops.find((stop) => stop.lessonId === state.session?.lessonId);
      const resumeButton = doc.getElementById('streetResume');
      resumeButton.hidden = !resume;
      if (resume) {
        resumeButton.textContent = `Tiếp tục bài đang dở · HSK ${resume.level} · ${resume.title} →`;
        resumeButton.onclick = () => start(resume.lessonId);
      }
      const review = doc.getElementById('streetReview');
      review.dataset.journeyLevel = chapter.level;
      review.textContent = getDueCount() ? `Vào phố ôn luyện · ${getDueCount()} thẻ đến hạn →` : 'Vào phố ôn luyện →';
      const completedPanel = doc.getElementById('streetComplete');
      completedPanel.hidden = snap.completed !== snap.total;
      const following = chapters[chapters.indexOf(chapter) + 1], nextButton = doc.getElementById('streetNextChapter');
      nextButton.hidden = !following;
      if (following) { nextButton.textContent = `Khám phá: ${following.title} →`; nextButton.onclick = () => { enter({ chapter: following.id }); doc.getElementById('streetTitle').focus({ preventScroll: true }); host.scrollIntoView({ block: 'start' }); }; }
      for (const stop of snap.entries) {
        for (const button of host.querySelectorAll(`[data-stop="${stop.id}"]`)) {
          button.setAttribute('aria-pressed', String(stop.id === selectedId));
          button.setAttribute('aria-label', `${stop.title} · ${stop.place} · ${stateLabel(stop)}`);
          button.classList.toggle('is-done', stop.completed);
          button.classList.toggle('is-resume', stop.status === 'resume');
          const status = button.querySelector('[data-stop-status]');
          if (status) status.textContent = `${stateLabel(stop)} · ${getLesson(stop.lessonId)?.minutes || '—'} phút`;
          const check = button.querySelector('.street-pin-check'); if (check) check.hidden = !stop.completed;
          const tail = button.querySelector('.street-stop-check'); if (tail) tail.textContent = stop.completed ? '✓' : stop.status === 'resume' ? '↻' : '';
        }
      }
      renderMission(snap.entries.find((stop) => stop.id === selectedId));
    }
    async function loadChapter() {
      if (loaded()) { loader.cancel(); loadState = 'ready'; update(); return true; }
      return loader.load(getChapter(chapterId));
    }
    function revealLevel() {
      if (!host.classList.contains('active')) return;
      const rail = doc.getElementById('streetLevels'), button = rail.querySelector('[aria-pressed="true"]');
      if (button) rail.scrollLeft += button.getBoundingClientRect().left - rail.getBoundingClientRect().left - (rail.clientWidth - button.offsetWidth) / 2;
    }
    async function enter({ chapter, level, lessonId } = {}) {
      const target = getChapter(chapter) || chapterFor(lessonId) || chapters.find((item) => item.level === Number(level)) || getChapter(chapterId);
      if (chapterId !== target.id) { leave(); selectedId = null; revealed = true; }
      chapterId = target.id;
      selectedId = (lessonId && target.stops.find((stop) => stop.lessonId === lessonId)?.id) || snapshot(getState(), chapterId).nextId;
      rememberRoute();
      const ok = await loadChapter();
      revealLevel();
      return ok;
    }
    async function start(lessonId) {
      if (!chapterFor(lessonId)) return false;
      const ok = await enter({ lessonId });
      // A late load must not open an old chapter after navigation or another selection.
      if (!ok || !host.classList.contains('active') || get(selectedId)?.lessonId !== lessonId || !getLesson(lessonId)) return false;
      leave(); onStart(lessonId); return true;
    }
    function renderMission(stop) {
      generation++;
      audio.stop();
      const lesson = getLesson(stop.lessonId), phrase = phraseFor(stop, lesson), chapter = getChapter(chapterId), index = chapter.stops.findIndex((item) => item.id === stop.id);
      if (!lesson || !phrase) {
        panel.innerHTML = `<h2 id="streetMissionTitle" tabindex="-1">${esc(stop.title)}</h2><p class="street-goal">${esc(stop.goal)}</p><p role="status">${loadState === 'loading' ? 'Đang tải bài học…' : 'Chưa tải được bài học. Kiểm tra kết nối rồi thử lại.'}</p>${loadState === 'loading' ? '' : '<button id="streetRetry" class="primary" type="button">Tải lại bài học</button>'}`;
        const retry = panel.querySelector('#streetRetry');
        if (retry) retry.onclick = () => loadChapter();
        return;
      }
      panel.innerHTML = `<div class="street-mission-meta"><span>ĐIỂM DỪNG ${index + 1} / ${chapter.stops.length}</span><span>${lesson?.minutes || '—'} phút</span></div>
        <h2 id="streetMissionTitle" tabindex="-1">${esc(stop.title)}</h2>
        <div class="street-dialogue"><img src="assets/story/${stop.coach}-${stop.expression}.webp" alt="${stop.coach === 'bap' ? 'Bắp' : 'Blu'}" width="88" height="88"><p>${esc(stop.story)}</p></div>
        <p class="street-goal">${esc(stop.goal)}</p>
        <div class="street-phrase"><div class="street-phrase-top"><span>THỬ NÓI MỘT CÂU</span><button id="streetReveal" type="button" aria-expanded="${revealed}" aria-controls="streetPhraseText">${revealed ? 'Che mẫu' : 'Hiện mẫu'}</button></div>
          <div id="streetPhraseText" ${revealed ? '' : 'hidden'}><p class="street-hanzi" lang="zh-Hans">${esc(phrase.zh)}</p><p class="street-pinyin">${esc(phrase.py)}</p><p class="street-meaning">${esc(phrase.vi)}</p></div>
          <p id="streetRecall" class="street-recall" ${revealed ? 'hidden' : ''}>${esc(stop.recall)}</p>
          <button id="streetListen" class="street-listen" type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Zm4 3a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/></svg><span>Nghe mẫu</span></button>
          <p id="streetAudioStatus" class="street-audio-status" role="status">Giọng đọc của thiết bị</p>
        </div>
        <p class="street-tip">${esc(stop.tip)}</p>
        <button id="streetShadow" class="secondary wide street-shadow" type="button">Luyện shadowing câu này</button>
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
        try { ok = await audio.play({ text: phrase.zh }, 0.85, { wait: true }); } catch (_) { /* Honest fallback below. */ }
        if (token !== generation) return;
        button.disabled = false; button.querySelector('span').textContent = 'Nghe lại';
        status.textContent = ok ? 'Đã phát mẫu. Thử nhắc lại một lần nhé.' : 'Chưa phát được giọng tiếng Trung. Bạn vẫn có thể đọc pinyin và vào bài học.';
      };
      panel.querySelector('#streetStart').onclick = () => { start(stop.lessonId); };
      panel.querySelector('#streetShadow').onclick = () => { leave(); onShadow(stop, lesson); };
    }
    host.addEventListener('click', (event) => {
      const button = event.target.closest('[data-stop]');
      if (button && host.contains(button) && getChapter(chapterId).stops.some((stop) => stop.id === button.dataset.stop)) {
        selectedId = button.dataset.stop; revealed = true; renderKey = ''; update();
        if (win.matchMedia('(max-width: 1100px)').matches) {
          panel.querySelector('h2').focus({ preventScroll: true }); panel.scrollIntoView({ block: 'start' });
        }
      }
      const level = event.target.closest('[data-street-level]'), chapter = event.target.closest('[data-chapter]');
      if (level && host.contains(level)) enter({ level: Number(level.dataset.streetLevel) });
      if (chapter && host.contains(chapter)) enter({ chapter: chapter.dataset.chapter });
    });
    function leave() { generation++; audio.stop(); }
    return { update, enter, start, leave };
  }
  return { chapters, scenes, stops, get, getChapter, chapterFor, phraseFor, shadowSource, initialChapter, storyFor, adaptStep, snapshot, nextStop, createLoader, mount };
});
