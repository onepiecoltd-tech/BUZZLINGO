/* BuzzLingo · điều phối ứng dụng: điều hướng, màn hình, runner bài học/luyện/ôn tập, onboarding. */
(function () {
  'use strict';
  const B = window.Buzz, C = B.Content, SRS = B.SRS, R = B.Render, { esc, zhAttr, $ } = B.U;
  const store = B.Store.createStore({ storage: (() => { try { return window.localStorage; } catch (e) { return null; } })(), idMap: C.legacyIds });
  const draftSlot = 'buzzlingo.workshopDraft';
  function clearWorkshopDraft() {
    try { sessionStorage.removeItem(draftSlot); } catch (_) { /* Storage may be blocked. */ }
  }
  function workshopDraft(step, startedAt) {
    const key = JSON.stringify([store.state.owner, profile().createdAt, startedAt, step.id]);
    return {
      read() {
        try {
          const draft = JSON.parse(sessionStorage.getItem(draftSlot));
          return draft?.key === key && typeof draft.text === 'string' ? draft.text : '';
        } catch (_) { return ''; }
      },
      write(text) {
        try {
          if (text) sessionStorage.setItem(draftSlot, JSON.stringify({ key, text }));
          else clearWorkshopDraft();
        } catch (_) { /* The learner can still write without storage. */ }
      },
    };
  }
  /* ---------- gói nội dung HSK: gộp vào C, dựng thứ tự bài toàn khoá ---------- */
  const LEVELS = B.Journey.places.map((p) => p.level), MAX_LEVEL = LEVELS[LEVELS.length - 1];
  // Vocabulary slots in authored packs; advanced official catalogue remains shared.
  const LEVEL_WORDS = { 1: 500, 2: 772, 3: 973, 4: 1000, 5: 1071, 6: 1140, 7: 18, 8: 18, 9: 18 };
  const loadedLevels = new Set(), packErrors = new Set();
  function mergePack(pack) {
    if (loadedLevels.has(pack.level)) return;
    B.Journey.enrich(pack);
    loadedLevels.add(pack.level);
    for (const [id, it] of Object.entries(pack.items)) C.items[id] = Object.assign({}, it, C.items[id] || {});
    for (const [id, l] of Object.entries(pack.lessons)) C.lessons[id] = Object.assign({ generated: true }, l);
    C.hskUnits = (C.hskUnits || []).filter((u) => u.level !== pack.level).concat(pack.units).sort((a, b) => a.level - b.level);
    C.levelWords = Object.assign(C.levelWords || {}, { [pack.level]: pack.words });
    const order = C.hskUnits.flatMap((u) => u.lessonIds);
    C.lessonOrder = order.filter((id, i) => C.lessons[id] && order.indexOf(id) === i);
    Object.values(C.lessons).forEach((l) => { if (!l.level) l.level = 1; });
    if (pack.storyAssets) B.storyAssets = new Set([...(B.storyAssets || []), ...pack.storyAssets]);
    // truyện cho các bài viết tay (bài 1–3): gắn vào bài và chèn bước mở cảnh lên đầu
    for (const [id, story] of Object.entries(pack.stories || {})) {
      const L = C.lessons[id]; if (!L || L.generated) continue;
      L.story = story;
      const st = B.LessonGen.create(C).storyStep(L);
      C.stepById[st.id] = st;
      if (!L.stepIds.includes(st.id)) L.stepIds = [st.id, ...L.stepIds];
    }
  }
  (window.BuzzPacks || []).forEach(mergePack);
  window.BuzzPacks = { push: (p) => mergePack(p) }; // gói nạp sau cũng được gộp ngay
  const pending = {};
  function ensurePack(level) {
    if (loadedLevels.has(level)) return Promise.resolve(true);
    if (pending[level]) return pending[level];
    return (pending[level] = new Promise((resolve) => {
      const sc = document.createElement('script');
      sc.src = `content/hsk${level}.js`;
      sc.onload = () => { const ok = loadedLevels.has(level); if (!ok) { delete pending[level]; packErrors.add(level); } else packErrors.delete(level); resolve(ok); };
      sc.onerror = () => { delete pending[level]; packErrors.add(level); sc.remove(); resolve(false); };
      document.head.appendChild(sc);
    }));
  }
  // cấp cần có ngay khi mở app: đã học bài của cấp đó, có thẻ ôn tập thuộc cấp đó, hoặc vừa thi vượt cấp trước
  function neededLevels() {
    const s = store.state, need = new Set();
    if (s.profile && B.Journey.canSelect(s.profile.hskLevel)) need.add(Number(s.profile.hskLevel));
    const sessionLevel = /^h(\d)-/.exec(s.session && s.session.lessonId || '');
    if (sessionLevel) need.add(Number(sessionLevel[1]));
    Object.keys(s.lessons || {}).forEach((id) => { const m = /^h(\d)-/.exec(id); if (m) need.add(+m[1]); });
    Object.values(s.cards || {}).forEach((c) => { if (c && c.itemId && !B.Recall.words.has(c.itemId) && !B.ReviewLearning.has(c.itemId) && !C.items[c.itemId]) LEVELS.forEach((lv) => need.add(lv)); });
    // A studied word can survive only in attempts (for example no-schedule practice).
    // Restore its pack too, so the rescue game never drops known words after reload.
    (s.attempts || []).forEach((attempt) => {
      if (!attempt?.itemId || attempt.verified === false || attempt.degraded || C.items[attempt.itemId]
        || B.Recall.words.has(attempt.itemId) || B.ReviewLearning.has(attempt.itemId)) return;
      const match = /^h([1-9])-/.exec(attempt.lessonId || '') || /^h([1-9])-/.exec(attempt.itemId);
      if (match) need.add(Number(match[1]));
      else LEVELS.forEach(lv => need.add(lv));
    });
    Object.keys((s.profile && s.profile.placed) || {}).forEach((lv) => need.add(Math.min(MAX_LEVEL, +lv + 1)));
    return [...need].filter((lv) => LEVELS.includes(lv) && !loadedLevels.has(lv));
  }
  const QB = B.QBank.create(C);
  const LG = B.LessonGen.create(C);
  const foundations = B.Foundations.create();
  Object.assign(C.items, foundations.items);
  Object.assign(C.lessons, foundations.lessons);
  foundations.steps.forEach((step) => { C.steps.push(step); C.stepById[step.id] = step; });
  Object.assign(C.items, B.Pronunciation.items());
  B.store = store;
  /* đồng bộ đám mây (Supabase) — chỉ bật khi config.js có supabaseUrl + khoá công khai */
  const CFG = window.BuzzConfig || {};
  B.Connections.mount(CFG, document, navigator.clipboard);
  B.Connections.mountTutor(document, navigator.clipboard, B.SpeakingTutor, CFG);
  for (const lesson of B.SpeakingTutor.lessons) {
    const id = 'tutor:' + lesson.id;
    C.items[id] = { id, kind: 'phonetic', hanzi: lesson.model, pinyin: lesson.pinyin, vi: lesson.meaning };
  }
  $('#startTutorShadowing').onclick = () => {
    const lesson = B.SpeakingTutor.lessons.find(l => l.id === $('#tutorLesson').value);
    if (!lesson) return;
    const itemId = 'tutor:' + lesson.id;
    const text = lesson.model;
    const bare = text.replace(/[。！？]$/, '');
    const clip = B.lessonRecordings?.[text] || B.lessonRecordings?.[bare];
    const hanziParts = text.split(/[，。！？]+/).filter(Boolean);
    const pinyinParts = lesson.pinyin.split(/[,.;!?]+/).map(part => part.trim()).filter(Boolean);
    const chunks = hanziParts.length === pinyinParts.length
      ? hanziParts.map((hanzi, index) => ({ hanzi, pinyin: pinyinParts[index] }))
      : undefined;
    const step = B.Shadowing.asStep({
      id: itemId, itemId, hanzi: text, pinyin: lesson.pinyin, skill: 'speak', coach: 'blu',
      audio: { text, ...(clip ? { src: 'assets/audio/lessons/' + clip + '.mp3' } : {}) },
      chunks, autoPlayModel: true, tips: [B.SpeakingTutor.lessonTurn({ lesson: lesson.id }).pronunciation.exampleTip],
    }, lesson.meaning);
    openRun({ kind: 'practice', title: 'Nghe và nói theo · ' + lesson.title, queue: [remember(step)],
      noSchedule: true, noReward: true, returnScreen: 'speaking' });
  };
  const openVoicePractice = B.Connections.mountVoice(document, navigator.clipboard, B.VoicePractice, CFG);
  const cloud = B.Cloud ? B.Cloud.createCloud({ url: CFG.supabaseUrl, anonKey: CFG.supabaseAnonKey, store, storage: (() => { try { return window.localStorage; } catch (e) { return null; } })() }) : null;
  const cloudOn = !!(cloud && cloud.configured);
  B.cloud = cloud;
  // xin trình duyệt giữ dữ liệu lâu dài (Safari/Chrome có thể đồng ý với app đã thêm ra Màn hình chính)
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) { /* bỏ qua */ }
  B.debug = { get run() { return run; }, get step() { return curStep; } }; // chỉ để kiểm thử tự động

  const GOALS = B.Plan.GOALS; // số lượt làm bài mỗi ngày theo thời lượng chọn
  const shell = $('.shell'), bottomNav = $('.bottom-nav');
  const WEEKDAYS = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];
  const CHOICE_SKILLS = ['audio', 'tone', 'meaning', 'read'];
  const stepLesson = {};
  Object.values(C.lessons).forEach((l) => (l.stepIds || []).forEach((sid) => (stepLesson[sid] = l.id)));
  const generated = new Map(); // câu hỏi sinh tự động trong phiên: id → step

  /* ---------- tiện ích ---------- */
  let toastTimer;
  function toast(t) {
    const el = $('#toast'); el.textContent = t; el.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2800);
  }
  const announce = (t) => { const el = $('#live'); el.textContent = ''; setTimeout(() => (el.textContent = t), 30); };
  const pct = (a, b) => (b ? Math.min(100, Math.round((a / b) * 100)) : 0);
  const profile = () => store.state.profile || {};
  const goalAttempts = () => GOALS[profile().minutes] || GOALS[10];
  const itemLabel = (c) => { const it = C.items[c.itemId] || B.Recall.words.get(c.itemId) || B.ReviewLearning.get(c.itemId); return `<span lang="zh-Hans">${esc(it?.hanzi || c.itemId)}</span> · ${esc(C.skillLabels[c.skill] || c.skill)}`; };
  const shuffle = (a) => B.QBank.shuffle(a, Math.random);

  /* ---------- tiến trình bài học ---------- */
  const lessonDone = (id) => !!(store.state.lessons[id] && store.state.lessons[id].status === 'done');
  function lastLessonResult(lesson, label = 'Lần gần nhất') {
    const score = lesson.lastScore ?? (lesson.runs === 1 ? lesson.bestScore : undefined);
    if (!Number.isInteger(score) || !Number.isInteger(lesson.total) || score < 0 || score > lesson.total) return 'Đã hoàn thành';
    return `${label} ${score}/${lesson.total}`;
  }
  const levelOf = (lessonId) => (C.lessons[lessonId] && C.lessons[lessonId].level) || 1;
  const levelLessons = (lv) => C.lessonOrder.filter((id) => levelOf(id) === lv);
  const placed = (lv) => !!(profile().placed && profile().placed[lv]);
  const levelDone = (lv) => { const ls = levelLessons(lv); return ls.length > 0 && ls.every(lessonDone); };
  // All levels and lessons are open; placement is an optional practice check.
  const levelOpen = B.Journey.canSelect;
  const isUnlocked = (id) => !!C.lessons[id];
  /** Bài nên học tiếp: bài đang dở, rồi bài đầu tiên chưa xong đã mở khoá. null nếu đã xong hết. */
  function nextLessonId() {
    const sess = store.state.session;
    if (sess && C.lessons[sess.lessonId]) return sess.lessonId;
    const open = (id) => !lessonDone(id) && isUnlocked(id);
    const preferred = C.lessonOrder.find((id) => open(id) && levelOf(id) === Number(profile().hskLevel));
    if (preferred) return preferred;
    // đã thi vượt cấp thì đề xuất bài của cấp chưa vượt trước (vẫn mở lại được bài cũ ở Lộ trình)
    return C.lessonOrder.find((id) => open(id) && !placed(levelOf(id))) || C.lessonOrder.find(open) || null;
  }
  const lessonIntro = (l) => l.intro || `Từ mới: <b lang="zh-Hans">${l.words.slice(0, 6).map((id) => esc(C.items[id] ? C.items[id].hanzi : id)).join(' · ')}</b>${l.words.length > 6 ? ' …' : ''}${l.grammar ? `<br>Ngữ pháp: ${esc(l.grammar.title)}` : ''}`;
  /** Các mục người học đã gặp: thuộc bài đã xong, bài đang học, hoặc đã có lượt làm. Rỗng → mục của bài 1. */
  function learnedPool() {
    const active = new Set(C.lessonOrder.filter(lessonDone));
    if (run && run.lessonId) active.add(run.lessonId);
    if (store.state.session) active.add(store.state.session.lessonId);
    const seen = new Set(store.state.attempts.map((a) => a.itemId));
    const ids = Object.values(C.items).filter((it) => (active.has(it.lesson) || seen.has(it.id)) && !['name', 'phonetic'].includes(it.kind)).map((it) => it.id);
    return ids.length ? ids : Object.values(C.items).filter((it) => it.lesson === C.lessonOrder[0]).map((it) => it.id);
  }
  B.knownItems = () => learnedPool().map((id) => C.items[id]);

  /* ---------- điều hướng ---------- */
  const street = B.Street.mount({ document, getState: () => store.state, getLesson: (id) => C.lessons[id], ensurePack, getDueCount: () => store.dueCards().length, onStart: (id) => startLesson(id), onCourse: (level) => {
    if (level >= 7) openUnits.add(`h${level}u2`);
    show('path');
    selectJourney(level);
  }, onShadow: (stop, lesson) => {
    const source = B.Street.shadowSource(stop, lesson, C.items);
    if (!source) return toast('Chưa có câu mẫu phù hợp để luyện nói. Bạn có thể vào bài học.');
    openRun({ kind: 'practice', lessonId: stop.lessonId, title: `Shadowing · ${stop.title}`, queue: [remember(B.Shadowing.asStep(source, source.meaning))], noSchedule: true, returnScreen: 'street' });
  }, audio: B.Audio });
  const reviewGame = B.RescueGame.mount(document, store, C, { onLearn: () => show('path') });
  const screens = [...document.querySelectorAll('.screen')];
  const navBtns = [...document.querySelectorAll('[data-screen]')];
  function show(id, { focus = true, push = true, streetLevel, streetLesson, streetChapter } = {}) {
    if (!document.getElementById(id)) id = 'home';
    if (id !== 'street') street.leave();
    if (id === 'review') reviewGame.enter(streetLevel || profile().hskLevel);
    else reviewGame.leave();
    if (id !== 'path') { closeCatalogDrill(); clearTimeout(hourlyTimer); }
    screens.forEach((s) => s.classList.toggle('active', s.id === id));
    const navId = ['blueprint', 'connections'].includes(id) ? 'me' : ['sounds', 'speaking'].includes(id) ? 'home' : id === 'street' ? 'path' : id;
    navBtns.forEach((n) => { const on = n.dataset.screen === navId; n.classList.toggle('active', on); if (on) n.setAttribute('aria-current', 'page'); else n.removeAttribute('aria-current'); });
    if (push) history.replaceState(null, '', `#${id}`);
    if (id === 'street') street.enter({ level: streetLevel, lessonId: streetLesson, chapter: streetChapter });
    refresh();
    if (id === 'path') renderCatalog();
    if (id === 'connections') openVoicePractice(profile().hskLevel);
    if (focus) { window.scrollTo({ top: 0 }); const h = $(`#${id} h1, #${id} h2`); if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); } }
  }
  navBtns.forEach((n) => (n.onclick = () => show(n.dataset.screen)));
  document.addEventListener('click', (e) => {
    const g = e.target.closest('[data-go]'); if (g) show(g.dataset.go, { streetLevel: g.dataset.journeyLevel });
    const jump = e.target.closest('[data-practice-target]');
    if (jump) { const heading = document.getElementById(jump.dataset.practiceTarget); if (heading) { heading.focus({ preventScroll: true }); heading.scrollIntoView({ block: 'start' }); } }
  });

  /* ---------- các màn hình ---------- */
  function renderChrome() {
    const st = store.stats(), now = new Date();
    $('#today').textContent = `${WEEKDAYS[now.getDay()]} · ${now.getDate()} tháng ${now.getMonth() + 1}`;
    $('#greet').textContent = `Nǐ hǎo, ${profile().name || 'bạn'}! 👋`;
    $('#pillStreak').textContent = `🔥 ${st.streak} ngày`;
    $('#pillXp').textContent = `💎 ${st.totalXp} XP`;
    $('#weekText').textContent = `${Math.min(st.weekDays, 5)} / 5 ngày`;
    $('#weekBar').style.width = `${pct(st.weekDays, 5)}%`;
    $('#banner').hidden = store.isPersistent();
  }

  function renderHome() {
    const streetProgress = B.Street.snapshot(store.state);
    $('#streetEntryProgress').textContent = `${streetProgress.completed}/${streetProgress.total} điểm học · ${B.Street.chapters.length} chương mở tự do`;
    $('#chatBtn').hidden = !(B.Coach && B.Coach.enabled());
    const st = store.stats(), sess = store.state.session;
    const returning = B.Plan.isReturning(store.state);
    $('#worldIntro').hidden = returning;
    $('#lessonHero').hidden = returning;
    $('#planMascots').hidden = !returning;
    $('#home').classList.toggle('returning-learner', returning);
    const nextId = nextLessonId(), lesson = nextId && C.lessons[nextId];
    const doneCount = C.lessonOrder.filter(lessonDone).length;
    let eyebrow, h2, p, cta;
    if (sess && lesson && sess.lessonId === nextId) {
      eyebrow = `${lesson.foundation ? 'Nền tảng' : 'Bài'} ${lesson.n} · đang học dở · câu ${Math.min(B.Store.resumeIndex(sess) + 1, sess.queue.length)}/${sess.queue.length}`; h2 = lesson.title; p = 'Bạn đã dừng giữa chừng. Mình giữ nguyên vị trí và kết quả các câu đã làm.'; cta = 'Tiếp tục bài →';
    } else if (lesson) {
      eyebrow = `HSK ${levelOf(nextId)} · Bài ${lesson.n} · ${lesson.minutes} phút${doneCount ? ` · đã xong ${doneCount}/${C.lessonOrder.length}` : ''}`; h2 = lesson.title; p = lessonIntro(lesson); cta = st.attempts ? `Bắt đầu bài ${lesson.n} →` : 'Học ngay →';
    } else {
      eyebrow = `Đã hoàn thành ${doneCount}/${C.lessonOrder.length} bài`; h2 = 'Luyện tổng hợp'; p = 'Các bài tiếp theo đang được soạn. Trong lúc chờ, luyện trộn mọi kỹ năng — câu hỏi được sinh mới mỗi lần.'; cta = 'Luyện tổng hợp →';
    }
    $('#heroEyebrow').textContent = eyebrow; $('#heroTitle').textContent = h2; $('#heroText').innerHTML = p; $('#heroCta').textContent = cta;
    const goal = goalAttempts(), td = st.today.attempts;
    $('#goalText').textContent = `${Math.min(td, goal)} / ${goal} câu`;
    $('#goalBar').style.width = `${pct(td, goal)}%`;
    $('#goalBar').parentElement.setAttribute('aria-valuenow', pct(td, goal));
    const due = store.dueCards(), cards = store.allCards().length, rc = $('#reviewCard');
    renderDailyPlan();
    if (!cards) {
      rc.innerHTML = '<div class="ring" style="--p:0"><span>—</span></div><div class="grow"><b>Chưa có thẻ ôn</b><small>Hoàn thành bài 1 để BuzzLingo bắt đầu lên lịch ôn cho bạn.</small></div>';
    } else {
      rc.innerHTML = `<div class="ring" style="--p:${st.retention || 0}" role="img" aria-label="Độ nhớ ước tính ${st.retention == null ? 'chưa có' : st.retention + '%'}"><span>${st.retention == null ? '—' : st.retention + '%'}</span></div><div class="grow"><b>${due.length ? `${due.length} thẻ đến hạn` : 'Chưa có thẻ nào đến hạn'}</b><small>${due.length ? due.slice(0, 3).map(itemLabel).join(' · ') : `Mai có ${store.dueTomorrowCount()} thẻ cần ôn`}</small></div><button class="secondary" data-go="review">${due.length ? 'Ôn' : 'Xem lịch'}</button>`;
    }
  }

  function dailyPlan() {
    const id = nextLessonId();
    return B.Plan.daily({ state: store.state, dueCount: store.dueCards().length, nextLesson: id ? C.lessons[id] : null });
  }
  function renderDailyPlan() {
    const plan = dailyPlan();
    $('#planPurpose').textContent = plan.purpose;
    $('#planBudget').textContent = `Mục tiêu ${plan.minutes} phút/ngày`;
    $('#planTitle').textContent = plan.done ? 'Đủ một bước tiến hôm nay!' : plan.title;
    $('#planDetail').textContent = plan.done ? `Bạn đã làm ${plan.attempts} câu hôm nay. Có thể nghỉ và quay lại ngày mai; nếu muốn học thêm: ${plan.title.toLocaleLowerCase('vi')}.` : plan.detail;
    $('#planCta').textContent = plan.done ? 'Học thêm nếu bạn muốn →' : plan.cta;
    $('#planCta').className = `${plan.done ? 'secondary' : 'primary'} wide`;
    $('#planStatus').textContent = plan.done ? 'Đã đạt mục tiêu hôm nay.' : '';
    $('#planStatus').hidden = !plan.done;
    $('#activityWeek').innerHTML = plan.days.map((d) => `<li class="${d.active ? 'active' : ''} ${d.today ? 'today' : ''}"${d.today ? ' aria-current="date"' : ''}><span class="sr-only">${d.label}: ${d.active ? 'đã học' : 'chưa học'}</span><span class="day-dot" aria-hidden="true">${d.active ? '✓' : '·'}</span><small aria-hidden="true">${d.today ? 'Nay' : d.label}</small></li>`).join('');
  }
  $('#planCta').onclick = () => {
    const plan = dailyPlan();
    if (plan.kind === 'review') startReview(plan.reviewLimit);
    else if (plan.kind === 'practice') startRoom('mix');
    else startLesson();
  };

  function renderFoundations() {
    const next = B.Foundations.next(store.state.lessons);
    $('#foundationCount').textContent = `${foundations.order.filter(lessonDone).length}/${foundations.order.length} bài nhập môn`;
    $('#foundationList').innerHTML = foundations.order.map((id) => {
      const L = C.lessons[id], done = lessonDone(id);
      return `<article class="profile-card foundation-lesson"><span class="tag">${done ? 'Đã làm bài' : id === next ? 'Gợi ý học tiếp' : 'Có thể học thử'}</span><h2>${L.n}. ${esc(L.title)}</h2><p>${esc(L.intro)}</p><button class="${id === next ? 'primary' : 'secondary'}" type="button" data-foundation="${id}">${done ? 'Ôn lại' : 'Bắt đầu'} · khoảng ${L.minutes} phút</button></article>`;
    }).join('');

    $('#contrastList').innerHTML = B.Pronunciation.groups.map(g => `<article class="profile-card"><span class="tag">${esc(g.category)}</span><h3>${esc(g.title)}</h3><p>${esc(g.goal)}</p><button class="secondary" type="button" data-contrast="${g.id}">Luyện nghe ${esc(g.title)}</button></article>`).join('');
    $('#shadowLibrary').innerHTML = B.Pronunciation.sentences.map(s => `<article class="profile-card"><span class="tag">${esc(s.place)}</span><h3>${esc(s.meaning)}</h3><p lang="zh-Hans">${esc(s.hanzi)}</p><button class="secondary" type="button" data-shadow-sentence="${s.id}">Luyện nói: ${esc(s.place)}</button></article>`).join('');
    document.querySelectorAll('[data-contrast]').forEach(b => { b.onclick = () => {
      const g = B.Pronunciation.groups.find(g => g.id === b.dataset.contrast);
      openRun({ kind: 'practice', title: `Nghe rõ · ${g.title}`, queue: B.Pronunciation.build(g.id).map(remember), noSchedule: true });
    }; });
    document.querySelectorAll('[data-shadow-sentence]').forEach(b => { b.onclick = () => {
      const s = B.Pronunciation.sentences.find(s => s.id === b.dataset.shadowSentence);
      openRun({ kind: 'practice', title: `Shadowing · ${s.place}`, queue: [remember(B.Shadowing.asStep(s, s.meaning))], noSchedule: true });
    }; });
    document.querySelectorAll('[data-foundation]').forEach((b) => { b.onclick = () => startLesson(b.dataset.foundation); });
  }

  let pathLevel = null; const openUnits = new Set();
  let mapVisible = true, catalog = null, catalogLimit = 40, catalogLoading = false;
  let catalogDeck = null, hourlyTimer, catalogAudio = null;
  const closeCatalogDrill = () => {
    if (catalogAudio) { catalogAudio = null; B.Audio.stop(); }
    if (!catalogDeck) return;
    catalogDeck = null;
    $('#catalogDrill').hidden = true;
    B.Audio.stop();
  };
  async function selectJourney(level) {
    if (!B.Journey.canSelect(level)) return;
    closeCatalogDrill();
    if (catalog && Math.min(pathLevel, 7) !== Math.min(level, 7)) {
      $('#catalogSearch').value = '';
      $('#catalogOnlySaved').checked = false;
    }
    pathLevel = level;
    catalogLimit = 40;
    packErrors.delete(level);
    renderPath();
    renderCatalog();
    const ok = await ensurePack(level);
    // A late response must not switch the user's newer destination.
    if (pathLevel !== level) return;
    if (ok) store.setProfile({ hskLevel: level });
    renderPath(); renderHome();
    const tab = document.querySelector(`#levelTabs [data-lv="${level}"]`);
    if (tab) tab.focus({ preventScroll: true });
  }
  function renderJourney() {
    const place = B.Journey.get(pathLevel);
    $('#journeyMap').hidden = !mapVisible;
    $('#journeyMap').innerHTML = `<div class="map-origin"><img src="assets/bap-avatar-128.webp" alt="Bắp"><div><b>Bắp & Blu</b><small>Bạn là người đồng hành thứ ba</small></div><img src="assets/blu-avatar-128.webp" alt="Blu"></div><div class="map-branches">${[0, 1, 2].map((act) => `<section class="map-branch"><h2>${esc(B.Journey.places[act * 3].act)}</h2>${B.Journey.places.slice(act * 3, act * 3 + 3).map((p) => `<button type="button" data-destination="${p.level}" aria-pressed="${p.level === pathLevel}" class="map-node ${p.level === pathLevel ? 'selected' : ''}"><span class="node-symbol" lang="zh-Hans">${p.icon}</span><span><small>HSK ${p.level}${levelDone(p.level) ? ' · Đã học xong bài hiện có' : ''}</small><b>${esc(p.title)}</b><span class="node-place">${esc(p.place)}</span></span><span class="node-end" aria-hidden="true">${levelDone(p.level) ? '✓' : '○'}</span></button>`).join('')}</section>`).join('')}</div><div class="map-foundation"><span>Khởi hành từ số 0?</span><button class="linkbtn" type="button" id="mapSounds">Âm tiết · thanh mẫu · vận mẫu · thanh điệu</button></div>`;
    document.querySelectorAll('[data-destination]').forEach((button) => { button.onclick = () => selectJourney(Number(button.dataset.destination)); });
    $('#mapSounds').onclick = () => show('sounds');
    $('#journeyDetail').innerHTML = `<div class="destination-title"><span class="destination-symbol" lang="zh-Hans">${place.icon}</span><div><span class="eyebrow">ĐIỂM ĐẾN CỦA BẠN · HSK ${place.level}</span><h2>${esc(place.title)}</h2><p>${esc(place.place)}</p></div></div><p>${esc(place.story)}</p><div class="destination-mission"><img src="assets/blu-avatar-128.webp" width="48" height="48" alt="Blu"><div><b>Nhiệm vụ của bạn</b><p>${esc(place.goal)}</p></div></div>${place.level >= 7 ? '<p class="content-status">Nghe · Đọc · Viết · Dịch · Nói · Kho từ chung HSK 7–9</p>' : ''}`;
    $('#journeyDetail').insertAdjacentHTML('beforeend', `<div class="street-destination-link"><button class="primary" type="button" data-go="street" data-journey-level="${place.level}">Khám phá HSK ${place.level} cùng Bắp & Blu →</button></div>`);
  }
  $('#toggleMap').onclick = () => {
    mapVisible = !mapVisible;
    $('#journeyMap').hidden = !mapVisible;
    $('#toggleMap').setAttribute('aria-expanded', String(mapVisible));
    $('#toggleMap').textContent = mapVisible ? 'Ẩn bản đồ' : 'Hiện bản đồ';
  };
  const listenButton = (text, caption, slow = false, reading = '') => `<button type="button" class="linkbtn" ${slow ? 'data-slow ' : ''}data-model="${esc(text)}"${reading ? ` data-reading="${esc(reading)}"` : ''}>${caption}</button>`;
  const wordButtons = w => listenButton(w.word, 'Nghe từ', false, w.reading)
    + listenButton(w.word, 'Nghe từ chậm', true, w.reading);
  function catalogueExampleMarkup(word, firstOnly = false) {
    const entries = firstOnly ? word.examples.slice(0, 1) : word.examples;
    return `<div class="catalog-examples">${entries.map((entry) => `<div>
      ${entry.lessonId ? `<small>${esc(entry.lessonTitle)} · ${esc(entry.vi)}</small>` : ''}
      <p lang="zh-Hans">${esc(entry.zh)}</p>
      ${entry.py ? `<p class="catalog-py" lang="zh-Latn">${esc(entry.py)}</p>` : ''}
      <p>${esc(entry.translation)}</p>
      ${listenButton(entry.zh, 'Nghe câu')}${listenButton(entry.zh, 'Nghe chậm', true)}
    </div>`).join('')}</div>`;
  }
  function showHour() {
    clearTimeout(hourlyTimer);
    if (!catalog || document.hidden || !$('#path').classList.contains('active')) return;
    const now = new Date();
    const card = B.Journey.hourlyCard(B.Journey.search(catalog.words, pathLevel, ''), now);
    const area = $('#hourlyCard');
    if (card && area.dataset.current !== card.id) {
      area.dataset.current = card.id;
      area.innerHTML = `<img width="56" height="56" src="assets/${now.getHours() % 2 ? 'bap' : 'blu'}-avatar-128.webp" alt="">
        <span class="eyebrow">Mỗi giờ một từ · HSK ${card.band.replace('-', '–')}</span>
        <div><b lang="zh-Hans">${esc(card.word)}</b> <span class="catalog-py">${esc(card.reading)}</span></div>
        <p>${esc(card.vi)}</p>
        ${wordButtons(card)}
        <button type="button" class="linkbtn" data-bookmark="${card.id}"></button>
        ${catalogueExampleMarkup(card, true)}
        <small>Đổi từ mỗi giờ từ 7h đến 22h.</small>`;
    }
    if (card) {
      const saved = isCatalogSaved(card.id), btn = area.querySelector('[data-bookmark]');
      btn.setAttribute('aria-pressed', String(saved));
      btn.textContent = saved ? 'Đã lưu' : 'Lưu từ';
    }
    const next = new Date(now);
    next.setHours(now.getHours() + 1, 0, 0, 0);
    hourlyTimer = setTimeout(showHour, next - now + 50);
  }
  document.addEventListener('visibilitychange', showHour);
  const savedCatalogIds = () => new Set(Object.entries(store.state.catalogBookmarks || {})
    .filter(([id, bookmark]) => bookmark.saved && id.startsWith(`L${Math.min(7, pathLevel || 1)}-`))
    .map(([id]) => id));
  const isCatalogSaved = (id) => !!store.state.catalogBookmarks?.[id]?.saved;
  function catalogMatches(savedIds = savedCatalogIds()) {
    return B.Journey.search(catalog.words, pathLevel || 1, $('#catalogSearch').value, {
      savedIds: $('#catalogOnlySaved').checked ? savedIds : null,
    });
  }
  function renderCatalog() {
    if (!catalog) return;
    const saved = savedCatalogIds();
    showHour();
    $('#catalogSavedFilter').hidden = false;
    $('#catalogPracticeSaved').hidden = false;
    $('#catalogPracticeSaved').disabled = !saved.size;
    $('#catalogPracticeSaved').textContent = saved.size ? `Ôn ${saved.size} từ đã lưu` : 'Ôn từ đã lưu';
    const matches = catalogMatches(saved);
    const shown = matches.slice(0, catalogLimit);
    $('#catalogCount').textContent = `${pathLevel >= 7 ? 'Kho chung HSK 7–9' : `HSK ${pathLevel}`} · ${matches.length.toLocaleString('vi-VN')} kết quả · đang xem ${shown.length}.`;
    const empty = $('#catalogOnlySaved').checked && !saved.size
      ? 'Chưa có từ đã lưu. Bỏ bộ lọc rồi bấm Lưu từ ở mục bạn muốn ôn.'
      : 'Không có kết quả. Hãy đổi từ tìm kiếm hoặc điều chỉnh bộ lọc.';
    $('#catalogResults').innerHTML = shown.length ? shown.map((w) => `<li><div><b lang="zh-Hans">${esc(w.hanzi.replaceAll('|', ' / '))}</b><span>${esc(w.pinyin)}</span>
      ${wordButtons(w)}
      <button class="linkbtn" type="button" data-bookmark="${esc(w.id)}" aria-pressed="${saved.has(w.id)}" aria-label="Lưu từ ${esc(w.hanzi)}">${saved.has(w.id) ? 'Đã lưu' : 'Lưu từ'}</button></div>
      <p>${esc(w.vi)}</p>
      <details><summary>Ví dụ và phát âm</summary>${catalogueExampleMarkup(w)}</details></li>`).join('') : `<li>${empty}</li>`;
    $('#catalogMore').hidden = matches.length <= catalogLimit;
    $('#catalogPractice').hidden = !matches.length;
  }
  function toggleCatalogBookmark(id, opener) {
    const saved = !isCatalogSaved(id);
    if (!store.setCatalogBookmark(id, saved)) return;
    renderCatalog();
    updateCatalogDrillSave();
    if (opener.dataset.bookmark && !opener.closest('#hourlyCard')) {
      const replacement = $('#catalogResults').querySelector(`[data-bookmark="${id}"]`);
      (replacement || $('#catalogOnlySaved')).focus({ preventScroll: true });
    }
    announce(saved ? 'Đã lưu từ.' : 'Đã bỏ lưu từ.');
  }
  $('#catalogControls').addEventListener('click', async (event) => {
    const model = event.target.closest('[data-model]');
    if (model) {
      const task = { model };
      catalogAudio = task;
      const label = model.textContent;
      model.disabled = true;
      model.textContent = 'Đang phát…';
      let ok = false;
      try { ok = await B.Audio.play({ text: model.dataset.model, pinyin: model.dataset.reading }, model.hasAttribute('data-slow') ? .65 : .9, { wait: true }); }
      catch (_) { /* show the same audio warning */ }
      model.disabled = false;
      model.textContent = label;
      if (catalogAudio === task) {
        catalogAudio = null;
        if (!ok && model.isConnected) toast('Chưa phát được giọng Mandarin. Hãy thử lại.');
      }
      return;
    }
    const button = event.target.closest('[data-bookmark]');
    if (button) toggleCatalogBookmark(button.dataset.bookmark, button);
  });
  $('#widgetBookmarksExport').onclick = () => {
    const box = $('#widgetBookmarksText');
    box.value = B.WidgetBookmarks.encode(store.state.catalogBookmarks);
    box.focus(); box.select();
    $('#widgetBookmarksStatus').textContent = 'Đã tạo dữ liệu. Sao chép nội dung sang ứng dụng widget.';
  };
  $('#widgetBookmarksImport').onclick = () => {
    const status = $('#widgetBookmarksStatus');
    if (!catalog) { status.textContent = 'Mở kho từ trước khi nhập.'; return; }
    try {
      const records = B.WidgetBookmarks.decode($('#widgetBookmarksText').value, new Set(catalog.words.map(w => w.id)));
      if (!window.confirm('Gộp từ đã lưu vào hồ sơ hiện tại? Trạng thái mới hơn sẽ được giữ.')) return;
      const changed = store.importCatalogBookmarks(records);
      renderCatalog(); updateCatalogDrillSave();
      status.textContent = changed ? (store.isPersistent() ? 'Đã gộp ' + changed + ' trạng thái từ. Nếu đã đăng nhập, web sẽ đồng bộ theo cơ chế hiện có.' : 'Đã gộp trong phiên hiện tại, nhưng trình duyệt không lưu bền vững. Hãy giữ bản xuất.') : 'Không có thay đổi mới.';
    } catch (e) { status.textContent = e.message || 'Không nhập được dữ liệu.'; }
  };
  $('#loadCatalog').onclick = async () => {
    if (catalogLoading) return;
    if (catalog) { $('#catalogControls').hidden = false; $('#catalogSearch').focus(); return; }
    catalogLoading = true;
    $('#loadCatalog').disabled = true;
    $('#loadCatalog').textContent = 'Đang tải…';
    try {
      const response = await fetch('content/hsk-catalog.json');
      if (!response.ok) throw new Error('catalog');
      const data = await response.json();
      if (!Array.isArray(data.words) || data.words.length !== 11092 || !data.words.every(w => w.word && w.vi && w.examples?.[0]?.py)) throw new Error('catalog schema');
      catalog = data;
      $('#catalogControls').hidden = false;
      $('#loadCatalog').textContent = 'Tìm từ';
      renderCatalog(); $('#hourlyCard').scrollIntoView({ block: 'nearest' });
    } catch (_) {
      $('#loadCatalog').textContent = 'Thử tải lại';
      toast('Chưa tải được kho từ. Kiểm tra kết nối và thử lại.');
    } finally { catalogLoading = false; $('#loadCatalog').disabled = false; }
  };
  function showCatalogCard(index) {
    if (!catalogDeck || index < 0 || index >= catalogDeck.words.length) return;
    catalogAudio = null;
    B.Audio.stop();
    catalogDeck.index = index;
    catalogDeck.generation++;
    const word = catalogDeck.words[index];
    $('#catalogDrillPosition').textContent = `Từ ${index + 1}/${catalogDeck.words.length} · Nhớ cách đọc trước khi xem pinyin.`;
    $('#catalogDrillWord').textContent = word.hanzi.replaceAll('|', ' / ');
    $('#catalogDrillPinyin').textContent = word.pinyin.replaceAll('|', ' / ');
    $('#catalogDrillMeaning').textContent = word.vi;
    $('#catalogDrillExamples').innerHTML = catalogueExampleMarkup(word);
    $('#catalogDrillAnswer').hidden = true;
    $('#catalogDrillReveal').disabled = false;
    $('#catalogDrillAudio').disabled = false;
    $('#catalogDrillStatus').textContent = '';
    $('#catalogDrillPrev').disabled = index === 0;
    $('#catalogDrillNext').disabled = index === catalogDeck.words.length - 1;
    updateCatalogDrillSave();
  }
  function updateCatalogDrillSave() {
    if (!catalogDeck) return;
    const saved = isCatalogSaved(catalogDeck.words[catalogDeck.index].id);
    const button = $('#catalogDrillSave');
    button.setAttribute('aria-pressed', String(saved));
    button.textContent = saved ? 'Đã lưu từ này' : 'Lưu từ này';
  }
  function startCatalogDrill(words, savedOnly = false) {
    if (!words.length) return;
    catalogDeck = { words, index: 0, generation: 0, savedOnly };
    $('#catalogDrill').hidden = false;
    $('#catalogDrillTitle').textContent = savedOnly ? 'Ôn từ đã lưu' : 'Luyện nhớ cách đọc';
    showCatalogCard(0);
    $('#catalogDrillTitle').focus();
  }
  $('#catalogPractice').onclick = () => { if (catalog) startCatalogDrill(catalogMatches()); };
  $('#catalogPracticeSaved').onclick = () => {
    if (catalog) startCatalogDrill(shuffle(B.Journey.search(catalog.words, pathLevel, '', { savedIds: savedCatalogIds() })), true);
  };
  $('#catalogDrillSave').onclick = (event) => {
    if (catalogDeck) toggleCatalogBookmark(catalogDeck.words[catalogDeck.index].id, event.currentTarget);
  };
  $('#catalogDrillReveal').onclick = () => {
    $('#catalogDrillAnswer').hidden = false;
    $('#catalogDrillReveal').disabled = true;
    $('#catalogDrillAudio').focus();
  };
  $('#catalogDrillAudio').onclick = async () => {
    const deck = catalogDeck;
    if (!deck) return;
    const index = deck.index, generation = deck.generation;
    const { word: text, reading: pinyin } = deck.words[index];
    const button = $('#catalogDrillAudio');
    const task = { model: button };
    catalogAudio = task;
    $('#catalogDrillStatus').textContent = '';
    button.disabled = true;
    let played = false;
    try { played = await B.Audio.play({ text, pinyin }, .85, { wait: true }); } catch (_) { /* Show the same fallback below. */ }
    if (catalogDeck !== deck || generation !== deck.generation) return;
    button.disabled = false;
    if (catalogAudio !== task) return;
    catalogAudio = null;
    $('#catalogDrillStatus').textContent = played ? 'Đã phát mẫu.' : 'Chưa phát được mẫu. Hãy thử lại hoặc xem pinyin.';
  };
  $('#catalogDrillPrev').onclick = () => { if (catalogDeck) showCatalogCard(catalogDeck.index - 1); };
  $('#catalogDrillNext').onclick = () => { if (catalogDeck) showCatalogCard(catalogDeck.index + 1); };
  $('#catalogDrillClose').onclick = () => {
    const trigger = catalogDeck?.savedOnly ? $('#catalogPracticeSaved') : $('#catalogPractice');
    closeCatalogDrill();
    (trigger.disabled || trigger.hidden ? $('#catalogSearch') : trigger).focus();
  };
  const updateCatalogSearch = () => { closeCatalogDrill(); catalogLimit = 40; renderCatalog(); };
  $('#catalogSearch').oninput = updateCatalogSearch;
  $('#catalogOnlySaved').onchange = updateCatalogSearch;
  $('#catalogMore').onclick = () => { catalogLimit += 40; renderCatalog(); };
  const wordsSeen = (lv) => { const seen = new Set(store.state.attempts.map((a) => a.itemId)); store.allCards().forEach((c) => seen.add(c.itemId)); return Object.values(C.items).filter((it) => it.level === lv && it.kind !== 'sentence' && it.kind !== 'name' && !/^c:/.test(it.id) && seen.has(it.id)).length; };
  function assessmentRows(sections) {
    return sections.map(({ title, objective, total, answered, correct }) => {
      const result = objective ? `${correct}/${total} câu đúng` : answered ? correct ? 'Tự đánh giá · đủ ý chính' : 'Tự đánh giá · cần luyện thêm' : 'Chưa tự đánh giá';
      return `<li><b>${esc(title)}</b><span>${esc(result)}${answered < total ? ` · bỏ qua ${total - answered}` : ''}</span></li>`;
    }).join('');
  }
  function renderPath() {
    const sess = store.state.session, ls = store.state.lessons;
    const nextId = nextLessonId();
    if (!pathLevel) pathLevel = B.Journey.canSelect(profile().hskLevel) ? Number(profile().hskLevel) : nextId ? levelOf(nextId) : 1;
    renderJourney();
    $('#levelTabs').innerHTML = LEVELS.map((lv) => `<button role="tab" type="button" data-lv="${lv}" aria-selected="${lv === pathLevel}" class="${lv === pathLevel ? 'on' : ''}">HSK ${lv}${levelDone(lv) ? ' ✓' : !levelOpen(lv) ? ' 🔒' : ''}</button>`).join('');
    document.querySelectorAll('[data-lv]').forEach((b) => (b.onclick = () => selectJourney(+b.dataset.lv)));
    const lv = pathLevel;
    const units = (C.hskUnits || []).filter((u) => u.level === lv);
    const head = $('#levelHead');
    if (!units.length) {
      head.innerHTML = `<div class="level-card"><b>HSK ${lv}</b><p class="hint">${packErrors.has(lv) ? 'Chưa tải được nội dung. Kiểm tra kết nối rồi thử lại.' : loadedLevels.has(lv) ? 'Cấp này đang được soạn.' : 'Đang tải nội dung…'}</p></div>`;
      $('#units').innerHTML = packErrors.has(lv) ? '<button class=secondary id=retryPack type=button>Thử tải lại</button>' : '';
      if ($('#retryPack')) $('#retryPack').onclick = () => selectJourney(lv);
      return;
    }
    const lessons = levelLessons(lv), done = lessons.filter(lessonDone).length, total = C.levelWords[lv] || LEVEL_WORDS[lv] || 0, seen = wordsSeen(lv);
    head.innerHTML = `<div class="level-card"><div class="lc-row"><div><b>HSK ${lv}</b> <small>${done}/${lessons.length} bài · ${seen}/${total} ${lv >= 7 ? 'từ trong bài thực hành đã gặp' : 'từ đã gặp'}</small></div>${lv <= 6 && !levelDone(lv) && !placed(lv) && levelOpen(lv) ? `<button class="secondary sm" id="placeBtn" type="button">Tự kiểm tra</button>` : placed(lv) ? '<span class="tag">Đã đạt bài tự kiểm tra</span>' : ''}</div>
      <div class="meterbar"><i style="width:${pct(done, lessons.length)}%"></i></div>${!levelOpen(lv) ? `<p class="hint">Học xong HSK ${lv - 1} hoặc thi vượt cấp HSK ${lv - 1} để mở cấp này.</p>` : ''}</div>`;
    head.insertAdjacentHTML('beforeend', `<section class="level-card recall-entry"><div><h3>Nhớ từ trong tình huống</h3><p>${esc(B.recallScenes[lv - 1].scene)} · tối đa 3 từ</p></div><button type="button" class="secondary" id="pathRecallStart">Luyện điền từ</button></section>`);
    $('#pathRecallStart').onclick = () => startContextRecall(lv, 'path');
    const pb = $('#placeBtn'); if (pb) pb.onclick = () => startPlacement(lv);
    const workshopUnit = units.find((unit) => unit.lessonIds.length === 3 && unit.lessonIds.every((id) => C.lessons[id]?.assessment));
    if (workshopUnit) {
      const last = store.state.assessments?.[lv];
      const objective = (last?.sections || []).filter((section) => section.objective);
      const lastResult = last?.sections?.length ? `<details class="info-details"><summary>Lần gần nhất · ${esc(objective.reduce((sum, part) => sum + part.correct, 0))}/${esc(objective.reduce((sum, part) => sum + part.total, 0))} câu nghe và đọc đúng</summary><ul class="assessment-rows">${assessmentRows(last.sections)}</ul></details>` : '';
      head.insertAdjacentHTML('beforeend', `<section class="level-card assessment-card"><div><h3>Tự kiểm tra HSK ${lv}</h3><p>6 câu nghe và đọc, 4 bài tự đánh giá về viết, dịch và nói. Khoảng 20 phút. Bài luyện BUZZLINGO.</p>${lastResult}</div><button class="secondary" id="advancedAssessmentBtn" type="button">Bắt đầu tự kiểm tra</button></section>`);
      $('#advancedAssessmentBtn').onclick = () => startAdvancedAssessment(lv, workshopUnit);
    }
    const nextUnit = units.find((u) => u.lessonIds.includes(nextId));
    if (nextUnit && !openUnits.size) openUnits.add(nextUnit.id);
    $('#units').innerHTML = units.map((u) => {
      const ids = u.lessonIds.filter((id) => C.lessons[id]);
      const ud = ids.filter(lessonDone).length, open = openUnits.has(u.id);
      const chk = ls[`${u.id}:check`];
      const allDone = ud === ids.length;
      const rows = ids.map((id) => {
        const L = C.lessons[id], d = lessonDone(id), unlocked = isUnlocked(id), cur = id === nextId;
        const st = d ? '✓' : unlocked ? (cur ? '▶' : '○') : '🔒';
        const tag = sess?.lessonId === id ? 'đang dở' : d ? lastLessonResult(ls[id]) : `${L.minutes} phút`;
        const translation = L.workshop?.reverseTranslation ? `<button class="translation-link" type="button" data-translate="${id}" aria-label="Luyện dịch · ${esc(L.title)}">Luyện dịch</button>` : '';
        return `<li class="${d ? 'done' : ''} ${cur ? 'cur' : ''} ${unlocked ? '' : 'locked'}"><button type="button" data-lesson="${id}" ${unlocked ? '' : 'aria-disabled="true"'}><span class="st" aria-hidden="true">${st}</span><span class="lt"><small>Bài ${L.n}</small>${esc(L.title)}</span><span class="tag">${tag}</span></button>${translation}</li>`;
      }).join('');
      return `<section class="unit-card ${allDone ? 'done' : ''} ${open ? 'expanded' : ''}"><button class="unit-h" type="button" data-unit="${u.id}" aria-expanded="${open}"><span class="un">${allDone ? '✓' : units.indexOf(u) + 1}</span><span class="ut">${u.story ? `<span class="ep-tag">🎬 Tập ${u.story.ep} · ${esc(u.story.title)}</span>` : ''}<b>${esc(u.title)}</b><small>${esc(u.goal || '')}</small></span><span class="up">${ud}/${ids.length}</span></button>
        <div class="unit-body" ${open ? '' : 'hidden'}><ol class="lesson-rows">${rows}</ol>
        <button class="check-row" type="button" data-check="${u.id}" ${ud ? '' : 'aria-disabled="true"'}>🏁 Kiểm tra chương${chk ? ` · ${lastLessonResult(chk, 'Lần đạt gần nhất')}` : ud ? '' : ' (học ít nhất một bài trước)'}</button></div></section>`;
    }).join('');
    document.querySelectorAll('[data-unit]').forEach((b) => (b.onclick = () => { const id = b.dataset.unit; openUnits.has(id) ? openUnits.delete(id) : openUnits.add(id); renderPath(); }));
    document.querySelectorAll('[data-lesson]').forEach((b) => (b.onclick = () => {
      const id = b.dataset.lesson;
      if (!isUnlocked(id)) { const L = C.lessons[id]; return toast(levelOpen(levelOf(id)) ? `Học xong bài trước để mở Bài ${L.n}.` : `Học xong HSK ${levelOf(id) - 1} hoặc thi vượt cấp để mở.`); }
      startLesson(id);
    }));
    document.querySelectorAll('[data-check]').forEach((b) => (b.onclick = () => {
      const u = units.find((x) => x.id === b.dataset.check);
      if (!u.lessonIds.some(lessonDone)) return toast('Học ít nhất một bài của chương trước khi kiểm tra.');
      startCheckpoint(u);
    }));
    document.querySelectorAll('[data-translate]').forEach((b) => (b.onclick = () => startTranslation(b.dataset.translate)));
  }

  const dueLabel = (c, now) => {
    if (c.dueAt <= now) return 'Đến hạn';
    const eod = SRS.startOfNextDay(now);
    if (c.dueAt < eod) return 'Hôm nay';
    if (c.dueAt < eod + SRS.DAY) return 'Ngày mai';
    return `Sau ${SRS.formatSpan(c.dueAt - now)}`;
  };

  /** Các cặp item×kỹ năng hay sai: sai trong 60 lượt kiểm tra gần nhất, hoặc thẻ đã quên ít nhất một lần. */
  function mistakePairs() {
    const recent = store.state.attempts.filter((a) => a.verified && C.items[a.itemId]?.kind !== 'phonetic' && CHOICE_SKILLS.includes(a.skill)).slice(-60);
    const last = new Map();
    recent.forEach((a) => last.set(`${a.itemId}:${a.skill}`, a));
    const keys = new Set([...last.entries()].filter(([, a]) => !a.correct).map(([k]) => k));
    store.allCards().filter((c) => c.lapses > 0 && CHOICE_SKILLS.includes(c.skill)).forEach((c) => keys.add(c.key));
    recent.filter((a) => !a.correct).forEach((a) => keys.add(`${a.itemId}:${a.skill}`));
    return [...keys].map((k) => k.split(':')).filter(([id]) => C.items[id] || B.ReviewLearning.has(id));
  }

  function renderReview() {
    const now = Date.now(), cards = store.allCards().sort((a, b) => a.dueAt - b.dueAt), due = store.dueCards(now);
    const level = Number(profile().hskLevel) || 1;
    const scene = B.recallScenes.find(s => s.level === level) || B.recallScenes[0];
    $('#reviewRecallScene').textContent = `HSK ${scene.level} · ${scene.scene} · tối đa 3 từ`;
    $('#reviewRecallStart').onclick = () => startContextRecall(scene.level, 'review');
    const box = $('#reviewBody');
    if (!cards.length) {
      box.innerHTML = '<div class="empty"><img src="assets/bap-avatar-128.webp" srcset="assets/bap-avatar-128.webp 1x, assets/bap-avatar-256.webp 2x" width="64" height="64" alt=""><h3>Học xong chuyên đề, lên đường giải cứu</h3><p>Hoàn thành HSK 1 hoặc một chuyên đề trong lộ trình để mở game ôn đúng phần đã học. Những từ còn nhầm sẽ trở lại trong lịch ôn của bạn.</p><button class="primary" data-go="path">Khám phá lộ trình</button></div>';
      return;
    }
    const mist = mistakePairs().length;
    box.innerHTML = `<div class="due-card"><div><strong>${due.length}</strong><small>thẻ đến hạn</small></div><button class="primary" id="startReview" ${due.length ? '' : 'disabled'}>${due.length ? `Ôn ${Math.min(due.length, 20)} thẻ →` : 'Chưa có thẻ đến hạn'}</button></div>
      ${mist ? `<div class="mistake-card"><div><b>Luyện câu hay sai</b><small>${mist} mục bạn từng làm sai · câu hỏi mới mỗi lần, không ảnh hưởng lịch ôn</small></div><button class="secondary" id="startMistakes">Luyện →</button></div>` : ''}
      <div class="section-head"><h3>Lịch ôn của bạn</h3></div>
      <ul class="sched">${cards.map((c) => { const r = SRS.currentRetrievability(c, now); return `<li><span class="sk">${itemLabel(c)}</span><span class="when ${c.dueAt <= now ? 'due' : ''}">${dueLabel(c, now)}</span><span class="rr" title="Xác suất nhớ ước tính">${r == null ? '—' : Math.round(r * 100) + '%'}</span></li>`; }).join('')}</ul>
      <p class="hint">Thử nhớ trước khi xem đáp án. Những mục còn nhầm sẽ được nhắc ôn lại.</p>`;
    const sb = $('#startReview'); if (sb) sb.onclick = () => startReview(sb);
    const mb = $('#startMistakes'); if (mb) mb.onclick = () => startRoom('mistakes');
  }

  function renderProgress() {
    const st = store.stats();
    $('#pXp').textContent = st.totalXp; $('#pStreak').textContent = st.streak;
    const lvTotal = LEVELS.reduce((n, lv) => n + (C.levelWords[lv] || LEVEL_WORDS[lv] || 0), 0), lvSeen = LEVELS.reduce((n, lv) => n + wordsSeen(lv), 0);
    $('#pItems').textContent = `${lvSeen}/${lvTotal || '—'}`;
    $('#levelProgress').innerHTML = LEVELS.map((lv) => { const tot = C.levelWords[lv] || LEVEL_WORDS[lv]; const ls = levelLessons(lv); const d = ls.filter(lessonDone).length;
      return `<div class="skillrow"><div class="skillhead"><b>HSK ${lv}</b><span>${tot ? `${wordsSeen(lv)}/${tot} ${lv >= 7 ? 'từ thực hành' : 'từ'}` : 'chưa tải'}</span></div><div class="meterbar"><i style="width:${tot ? pct(wordsSeen(lv), tot) : 0}%;background:var(--teal)"></i></div><small>${ls.length ? `${d}/${ls.length} bài${placed(lv) ? ' · đã đạt tự kiểm tra' : ''}` : levelOpen(lv) ? 'Mở tab HSK ' + lv + ' ở Lộ trình để bắt đầu' : 'Mở khi xong hoặc thi vượt HSK ' + (lv - 1)}</small></div>`; }).join('');
    $('#pRet').textContent = st.retention == null ? '—' : `${st.retention}%`;
    const names = { listen: ['Nghe', 'var(--teal)'], speak: ['Nói', 'var(--coral)'], read: ['Đọc', 'var(--blue)'], write: ['Viết', '#9b6bc7'] };
    $('#skillBars').innerHTML = Object.entries(names).map(([k, [label, color]]) => {
      const s = st.skills[k];
      let note = s.accuracy == null ? `Chưa đủ dữ liệu (${s.n}/3 lượt)` : `${s.accuracy}% đúng · ${s.n} lượt gần nhất`;
      if (k === 'speak') note = st.selfAssessed ? `${st.selfAssessed} lượt tự đánh giá · chưa chấm tự động` : 'Chưa có lượt nào · hiện là tự đánh giá';
      return `<div class="skillrow"><div class="skillhead"><b>${label}</b><span>${k === 'speak' || s.accuracy == null ? '—' : s.accuracy + '%'}</span></div><div class="meterbar" role="img" aria-label="${label}: ${note}"><i style="width:${k === 'speak' ? 0 : s.accuracy || 0}%;background:${color}"></i></div><small>${note}</small></div>`;
    }).join('');
    const production = store.state.attempts.filter((a) => a.skill === 'produce');
    const toChinese = production.filter((a) => a.stepId?.endsWith(':workshop-translate')).length;
    const toVietnamese = production.filter((a) => a.stepId?.endsWith(':workshop-translate-vi')).length;
    const produced = production.filter((a) => !/:workshop-translate(?:-vi)?$/.test(a.stepId || ''));
    const notes = [];
    if (produced.length) notes.push(`Tự đặt câu · ${produced.filter((a) => a.correct).length}/${produced.length} lượt đạt yêu cầu theo luật.`);
    if (toChinese || toVietnamese) notes.push(`Lượt dịch tự đánh giá · Việt → Trung ${toChinese} · Trung → Việt ${toVietnamese}.`);
    const delayed = store.state.attempts.filter(a => a.skill === 'recall' && a.stage === 'delayed-recall');
    const recallNote = $('#delayedRecallNote');
    recallNote.hidden = !delayed.length;
    recallNote.textContent = `Nhớ từ sau ít nhất 7 ngày · tự điền đúng ${delayed.filter(a => a.correct).length}/${delayed.length} lượt ở lần thử đầu.`;
    $('#produceNote').textContent = notes.join(' ');
    const now = Date.now();
    const weak = store.allCards().map((c) => ({ c, r: SRS.currentRetrievability(c, now), lapses: c.lapses })).filter((x) => x.r != null).sort((a, b) => (b.lapses - a.lapses) || (a.r - b.r)).slice(0, 4);
    $('#weakList').innerHTML = weak.length ? weak.map(({ c, r }) => `<li><span>${itemLabel(c)}</span><span class="rr">${Math.round(r * 100)}% nhớ${c.lapses ? ` · quên ${c.lapses} lần` : ''}</span></li>`).join('') : '<li class="muted">Chưa có dữ liệu. Làm một bài để thấy mục nào cần ôn.</li>';
    const wrong = store.state.attempts.filter((a) => !a.correct && a.verified).slice(-5).reverse();
    $('#wrongList').innerHTML = wrong.length ? wrong.map((a) => { const s = C.stepById[a.stepId]; return `<li><span>${s ? esc(s.title) : itemLabel(a)}</span><span class="rr">${new Date(a.createdAt).toLocaleDateString('vi-VN')}</span></li>`; }).join('') : '<li class="muted">Chưa có lỗi nào được ghi.</li>';
  }

  function renderProfile() {
    const p = profile(), f = $('#profileForm');
    if (document.activeElement && f.contains(document.activeElement)) return; // không ghi đè lúc đang gõ
    f.name.value = p.name || ''; f.minutes.value = String(p.minutes || 10); f.goal.value = p.goal || 'talk';
    const hasAi = !!(B.Coach && B.Coach.endpoint());
    f.coach.checked = !!p.coachConsent && hasAi; f.coach.disabled = !hasAi;
    $('#coachState').textContent = hasAi ? 'Khi bật, nội dung bạn gửi được chuyển cho AI để giải thích, không chấm điểm. Trợ lý này không dùng hạn mức ChatGPT/Claude của bạn.' : 'Trợ lý AI hiện chưa khả dụng.';
    const cs = cloudOn ? cloud.status() : null;
    $('#storageState').innerHTML = cs && cs.signedIn
      ? `✓ Tiến độ được lưu trên thiết bị này và trong tài khoản <b>${esc(cs.email)}</b>.`
      : store.isPersistent()
        ? `✓ Tiến độ đang lưu trên thiết bị này.${cloudOn ? ' Đăng nhập để đồng bộ và tránh mất tiến độ khi dữ liệu trình duyệt bị xóa.' : ''}`
        : '⚠ Trình duyệt đang chặn lưu trữ nên tiến độ chỉ tồn tại trong phiên này.';
    renderCloud();
  }

  function refresh() { renderChrome(); renderHome(); renderFoundations(); renderPath(); renderReview(); renderProgress(); renderProfile(); street.update(); }
  store.subscribe((meta) => {
    reviewGame.sync();
    if (!store.state.profile) clearWorkshopDraft();
    if (!run) refresh();
    if (meta?.source === 'cloud' && catalog) { renderCatalog(); updateCatalogDrillSave(); }
  });

  /* ---------- runner: bài học, luyện nhanh, ôn tập ---------- */
  let run = null, curStep = null;
  const lessonEl = $('#lesson'), stage = $('#lessonStage'), footerEl = $('.lesson-footer'), btn = $('#lessonBtn'), bar = $('#lessonBar');
  let disposers = [], curUi = null;

  const remember = (q) => { generated.set(q.id, q); return { sid: q.id }; };
  function ownStep(itemId, skill) {
    const it = C.items[itemId];
    if (skill === 'write' && it) { const legacy = C.steps.find((s) => s.type === 'write' && s.itemId === itemId); return legacy || { id: `w:${itemId}`, type: 'write', itemId, skill: 'write', coach: 'bap', title: `Viết chữ ${it.hanzi}`, char: it.hanzi }; }
    if (it && it.lesson && C.lessons[it.lesson] && C.lessons[it.lesson].generated) ensureLessonSteps(it.lesson);
    const match = (s) => ['speak', 'compose'].includes(s.type) && s.itemId === itemId && s.skill === skill;
    return C.steps.find(match) || [...generated.values()].find(match);
  }

  /** Sinh (một lần) các bước của bài tự động và đăng ký theo mã ổn định. */
  function ensureLessonSteps(lessonId) {
    const L = C.lessons[lessonId];
    if (!L || !L.generated) return L ? L.stepIds : [];
    if (!L.stepIds) {
      const steps = LG.stepsFor(L, { pool: learnedPool() });
      steps.forEach((st) => generated.set(st.id, st));
      L.stepIds = steps.map((st) => st.id);
    }
    return L.stepIds;
  }
  function stepFor(entry) {
    if (entry.sid && !C.stepById[entry.sid] && !generated.has(entry.sid) && C.lessons[entry.sid.split(':')[0]]) ensureLessonSteps(entry.sid.split(':')[0]);
    if (entry.sid) return C.stepById[entry.sid] || generated.get(entry.sid);
    const card = store.state.cards[entry.cardKey];
    if (!card) return null;
    if (B.ReviewLearning.has(card.itemId)) return B.ReviewLearning.question(card.itemId);
    if (card.skill === 'recall') return B.Recall.question(card.itemId, B.Recall.lastAttempt(store.state.attempts, card.itemId));
    const own = ownStep(card.itemId, card.skill);
    if (own) return own;
    // ôn tập: sinh câu hỏi có đáp án kiểm tra được thay cho thẻ tự chấm
    const q = QB.generate(card.itemId, card.skill, { pool: learnedPool() });
    if (q) { generated.set(q.id, q); return q; }
    return { id: `flip:${entry.cardKey}`, type: 'flip', itemId: card.itemId, skill: card.skill, card };
  }

  function openRun(cfg) {
    run = { ...cfg, opener: document.activeElement, results: cfg.results || [], xp: cfg.xp || 0, index: cfg.index || 0, startedAt: cfg.startedAt || Date.now() };
    reviewGame.suspend();
    lessonEl.hidden = false; shell.inert = true; bottomNav.inert = true; document.body.classList.add('noscroll');
    $('#closeLesson').setAttribute('aria-label', cfg.kind === 'lesson' ? 'Thoát bài (vị trí được lưu)' : 'Thoát lượt luyện');
    $('#lessonTitle').textContent = run.title;
    showStep();
  }

  function closeRun({ silent = false } = {}) {
    if (!run) return;
    const r = run;
    if (r.kind === 'lesson' && !r.completed) {
      // finishStep already saved the next position when it displayed feedback.
      if (!curUi?.done) saveSession(false);
      if (!silent) toast(store.isPersistent() ? 'Đã lưu vị trí. Bạn có thể tiếp tục sau.' : 'Trình duyệt chặn lưu trữ nên vị trí chỉ giữ tới khi đóng tab.');
    }
    dispose();
    run = null; curStep = null;
    lessonEl.hidden = true; shell.inert = false; bottomNav.inert = false; document.body.classList.remove('noscroll');
    reviewGame.release();
    refresh();
    if (r.opener && document.contains(r.opener) && r.opener.getClientRects().length) r.opener.focus(); else { const h = $('#home.active #planCta') || $('.screen.active h1, .screen.active h2'); if (h) h.focus(); }
  }

  function dispose() {
    disposers.forEach((fn) => { try { fn(); } catch (e) { /* bỏ qua */ } });
    disposers = []; curUi = null;
    B.Audio.stop();
  }

  function saveSession(advanced) {
    if (!run || run.kind !== 'lesson') return;
    store.setSession({ kind: 'lesson', lessonId: run.lessonId, queue: run.queue, index: run.index + (advanced ? 1 : 0), results: run.results, xp: run.xp, startedAt: run.startedAt, returnScreen: run.returnScreen });
  }

  function setFooter(mode) { // 'check' | 'next' | 'hidden'
    footerEl.hidden = mode === 'hidden';
    footerEl.dataset.mode = mode;
    if (mode === 'next') { const last = run.index >= run.queue.length - 1; btn.textContent = last ? 'Xem kết quả' : 'Tiếp tục'; btn.disabled = false; }
    if (mode === 'check') { btn.textContent = 'Kiểm tra'; btn.disabled = true; }
  }

  function showStep() {
    if (run.index >= run.queue.length) return complete();
    dispose();
    const entry = run.queue[run.index], originalStep = stepFor(entry);
    const step = curStep = run.returnScreen === 'street' ? B.Street.adaptStep(originalStep, run.lessonId) : originalStep;
    if (!step) { run.index++; return showStep(); } // bước không còn tồn tại (nội dung đổi version): bỏ qua
    const n = run.queue.length;
    bar.style.width = `${Math.max(4, Math.round((run.index / n) * 100))}%`;
    bar.parentElement.setAttribute('aria-valuenow', Math.round((run.index / n) * 100));
    $('#lessonCount').textContent = `${run.index + 1}/${n}`;
    setFooter('check');
    const ui = curUi = {
      stage, retry: !!(entry.retry || entry.again), done: false, t0: Date.now(), onCheck: null, onKey: null,
      draft: step.type === 'extendedResponse' && run.kind === 'lesson' ? workshopDraft(step, run.startedAt) : null,
      setReady: (v) => { if (footerEl.dataset.mode === 'check') btn.disabled = !v; },
      setLabel: (t) => { ui.labelSet = true; if (footerEl.dataset.mode === 'check') btn.textContent = t; },
      useFooter: (v) => { if (!v) setFooter('hidden'); },
      onDispose: (fn) => disposers.push(fn),
      announce,
      record: (partial) => store.recordAttempt({ itemId: step.itemId, skill: step.skill, stepId: step.id, lessonId: run.lessonId, mode: run.kind, verified: true, ...partial }),
      finish: (result) => finishStep(step, entry, result, ui),
    };
    stage.innerHTML = '';
    R[step.type](step, ui);
    if (step.unscored && footerEl.dataset.mode === 'check' && !ui.labelSet) btn.textContent = 'Tiếp tục';
    stage.scrollTop = 0; lessonEl.scrollTop = 0;
    const t = $('#stepTitle', stage); if (t) t.focus({ preventScroll: true });
  }

  function scoreResult(entry, r) {
    if (r.grade != null) return { grade: r.grade, xp: r.xp || 0, hintLevel: r.hintLevel || (r.hintUsed ? 1 : 0) };
    if (!r.correct) return { grade: 1, xp: 0, hintLevel: r.hintUsed ? 1 : 0 };
    if (entry.retry) return { grade: 2, xp: 4, hintLevel: r.hintUsed ? 1 : 0 };
    if (r.hintUsed) return { grade: 2, xp: 6, hintLevel: 1 };
    return { grade: 3, xp: 10, hintLevel: 0 };
  }

  function finishStep(step, entry, r, ui) {
    if (ui.done) return {};
    ui.done = true;
    if (ui.draft) clearWorkshopDraft();
    const info = {};
    if (r.neutral) { // hoạt động không chấm điểm (trò chuyện AI): đóng phiên, không ghi attempt
      closeRun({ silent: true }); toast('Đã kết thúc trò chuyện. Cuộc này không tính điểm.');
      return {};
    }
    if (r.unscored) { // thẻ học từ, ngữ pháp, hội thoại: chỉ xem, không ghi attempt
      saveSession(true);
      run.index++; showStep();
      return {};
    }
    const res = { sid: step.id, itemId: step.itemId, skill: step.skill, title: step.title || C.skillLabels[step.skill], retry: !!(entry.retry || entry.again), skipped: !!r.skipped, degraded: !!r.degraded, correct: !!r.correct, verified: r.verified !== false };
    if (run.kind === 'assessment') {
      if (step.assessmentSection === 'speak') res.correct = r.answer === 'same';
      run.results.push(res);
      setFooter('next');
      btn.focus({ preventScroll: true });
      return info;
    }
    if (!r.skipped) {
      const sc = scoreResult(entry, r);
      const recall = step.type === 'contextRecall';
      const game = B.ReviewLearning.has(step.itemId);
      const gameCard = game && store.getCard(step.itemId, step.skill);
      const gameEarlyPractice = gameCard && !SRS.isDue(gameCard, Date.now());
      const delayedRecall = recall && !res.retry && B.Recall.isDelayed(store.state.attempts, step.itemId, Date.now());
      if (recall) {
        const card = store.getCard(step.itemId, step.skill);
        if (res.retry || (card && !SRS.isDue(card, Date.now()))) sc.xp = 0;
        res.correctLabel = step.word.hanzi + ' · ' + step.word.pinyin;
      }
      if (game) {
        if (res.retry || run.noSchedule || gameEarlyPractice) sc.xp = 0;
      }
      if (run.noReward || r.degraded) sc.xp = 0;
      store.recordAttempt({
        itemId: step.itemId, skill: step.skill, stepId: step.id, lessonId: run.lessonId, mode: run.kind,
        correct: !!r.correct, grade: sc.grade, hintLevel: sc.hintLevel, responseMs: Date.now() - ui.t0,
        verified: r.verified !== false, degraded: !!r.degraded, retry: res.retry, xp: sc.xp, answer: r.answer,
        stage: game && (res.retry || sc.hintLevel || run.noSchedule || run.noReward) ? 'game-assisted'
          : gameEarlyPractice ? 'game-practice' : delayedRecall ? 'delayed-recall' : step.skill === 'write' ? 'memory' : undefined,
      });
      // phòng "câu hay sai" là luyện thêm: không đụng lịch SRS
      if (!r.degraded && !entry.retry && !entry.again && !run.noSchedule && !step.noSchedule) store.gradeCard(step.itemId, step.skill, sc.grade, { deferToTomorrow: run.kind !== 'review' });
      run.xp += sc.xp; res.xp = sc.xp; res.grade = sc.grade;
      if (step.options) { res.correctLabel = step.options[step.answer][0]; res.yourLabel = r.answer; }
      else if (step.target) { res.correctLabel = step.target.join(''); res.yourLabel = r.answer; }
      else if (step.model) { res.correctLabel = step.model.hanzi; res.yourLabel = r.answer; }
      if (!r.correct && !entry.retry && (step.type === 'choice' || step.type === 'order' || recall) && ['lesson', 'practice'].includes(run.kind)) {
        const at = Math.min(run.queue.length, run.index + 2 + Math.floor(Math.random() * 3)); // quay lại sau 2–4 mục
        const retry = recall ? remember(B.Recall.question(step.itemId, { stepId: step.id })) : { sid: step.id };
        run.queue.splice(at, 0, { ...retry, retry: true });
        info.willRetry = true;
        info.scheduled = !run.noSchedule && !step.noSchedule;
      }
      if (run.kind === 'review' && sc.grade === 1 && !entry.again) run.queue.push({ ...entry, again: true });
    }
    run.results.push(res);
    saveSession(true);
    setFooter('next');
    btn.focus({ preventScroll: true });
    setTimeout(() => { const f = stage.querySelector('.feedback.show'); if (f) f.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, 80);
    return info;
  }

  btn.onclick = () => {
    if (!run) return;
    if (footerEl.dataset.mode === 'check') { if (curUi && curUi.onCheck && !btn.disabled) curUi.onCheck(); }
    else if (footerEl.dataset.mode === 'next') { run.index++; showStep(); }
  };
  $('#closeLesson').onclick = () => closeRun();
  document.addEventListener('keydown', (e) => {
    if (!run) return;
    if (e.key === 'Escape') { e.preventDefault(); closeRun(); return; }
    if (e.target.closest && e.target.closest('input,textarea,audio')) return;
    if (curUi && curUi.onKey && !curUi.done) { curUi.onKey(e); if (/^[1-9]$/.test(e.key)) return; }
    if (e.key === 'Enter' && !e.target.closest('button') && !footerEl.hidden && !btn.disabled) { e.preventDefault(); btn.click(); }
  });

  function complete() {
    dispose();
    run.completed = true; curStep = null;
    if (run.kind === 'assessment') return completeAssessment();
    const own = run.results.filter((r) => !r.retry && !r.skipped);
    const total = own.length, ok = own.filter((r) => r.correct).length;
    const skipped = run.results.filter((r) => r.skipped).length;
    const mistakes = own.filter((r) => !r.correct);
    const assessment = ['checkpoint', 'placement'].includes(run.kind) ? B.Assessment.evaluate(run.results, run.queue) : null;
    if (run.kind === 'lesson') { store.completeLesson(run.lessonId, { score: ok, total }); store.clearSession(); }
    if (cloud) cloud.syncSoon(); // học xong một lượt → đẩy lên đám mây sớm
    let verdict = '';
    if (run.kind === 'checkpoint') {
      if (assessment.passed) store.completeLesson(`${run.unit.id}:check`, { score: assessment.correct, total: assessment.total });
      verdict = assessment.passed ? `<p class="lead"><b>✓ Đạt kiểm tra chương “${esc(run.unit.title)}”.</b></p>`
        : assessment.status === 'incomplete' ? '<p class="lead">Có câu chưa thực hiện được nên chưa thể kết luận đạt kiểm tra chương. Bạn có thể thử lại khi sẵn sàng.</p>'
        : `<p class="lead">Cần đúng ít nhất ${assessment.requiredCorrect}/${assessment.total} câu để đạt. Ôn lại các bài của chương rồi thử lại nhé.</p>`;
    }
    if (run.kind === 'placement') {
      if (assessment.passed) { store.setProfile({ placed: Object.assign({}, profile().placed, { [run.level]: true }) }); if (run.level < MAX_LEVEL) ensurePack(run.level + 1).then(() => { if (!run) refresh(); }); }
      verdict = assessment.passed ? `<p class="lead"><b>✓ Bạn đã đạt bài tự kiểm tra HSK ${run.level}!</b> Bạn có thể ôn lại hoặc chọn một hành trình khác.</p>`
        : assessment.status === 'incomplete' ? '<p class="lead">Bài tự kiểm tra chưa đủ câu hợp lệ để xác nhận kết quả. Bạn vẫn có thể học ở mọi điểm đến và làm lại bài kiểm tra sau.</p>'
        : `<p class="lead">Cần đúng từ 80% (${assessment.requiredCorrect}/${assessment.total}) để đạt bài tự kiểm tra. Bạn có thể ôn lại những phần còn nhầm trong lộ trình.</p>`;
    }
    const tomorrow = store.dueTomorrowCount();
    const ratio = total ? ok / total : 0;
    const selfRated = own.filter((r) => r.verified === false || r.skill === 'speak').length;
    const head = assessment?.status === 'incomplete' ? 'Bài kiểm tra chưa đủ dữ liệu' : !total ? 'Bạn đã bỏ qua hết các bước' : run.noReward ? 'Đã luyện lại các câu trong phố' : selfRated ? 'Đã hoàn thành lượt luyện' : ratio >= 0.9 ? 'Rất vững' : ratio >= 0.7 ? 'Khá tốt' : 'Cần luyện thêm một chút';
    const sub = assessment?.status === 'incomplete' ? `${assessment.answered}/${assessment.total} câu có đủ dữ liệu để đánh giá. Các câu đã làm vẫn được giữ lại trong lịch sử.`
      : !total ? 'Bỏ qua cũng được, nhưng chưa có gì để tính tiến bộ.' : run.noReward ? `Bạn làm đúng ${ok}/${total} câu. Lượt sửa lỗi này không cộng thêm XP; hãy quay lại đúng lịch ôn để thử nhớ độc lập.`
      : selfRated ? `${selfRated}/${total} lượt là tự đánh giá. Hãy đối chiếu bài làm với mẫu và tiêu chí.` : ratio >= 0.9 ? 'Bạn nhớ hầu hết ngay lần đầu.' : `Bạn đúng ${ok}/${total} câu ngay lần đầu. ${run.noSchedule ? 'Có thể mở lại bài để ôn phần còn nhầm.' : 'Phần sai đã được xếp ôn lại, đừng lo.'}`;
    bar.style.width = '100%'; bar.parentElement.setAttribute('aria-valuenow', 100);
    $('#lessonCount').textContent = '';
    setFooter('hidden');
    const name = profile().name || 'bạn';
    const wasFoundation = !!C.lessons[run.lessonId]?.foundation;
    const returnScreen = run.returnScreen || 'home';
    const returnLabel = { street: 'Về bản đồ hành trình', path: 'Về lộ trình', review: 'Về ôn tập', speaking: 'Về học nói cùng Blu', home: 'Về trang chính' }[returnScreen];
    const streetNext = returnScreen === 'street' ? B.Street.nextStop(store.state, run.lessonId)?.lessonId : null;
    const next = run.kind === 'lesson' ? (returnScreen === 'street' ? streetNext : wasFoundation ? B.Foundations.next(store.state.lessons) : nextLessonId()) : null;
    const nextStop = B.Street.stops.find((stop) => stop.lessonId === next);
    const nextL = next && next !== run.lessonId ? (C.lessons[next] || (returnScreen === 'street' && nextStop)) : null;
    const doneL = run.kind === 'lesson' ? C.lessons[run.lessonId] : null;
    const endStory = returnScreen === 'street' ? (total ? B.Street.storyFor(run.lessonId) : null) : doneL?.story;
    const storyEnd = endStory && R.storyEnd ? R.storyEnd(endStory) : '';
    const plan = dailyPlan();
    const returnNote = !total ? 'Bạn có thể thử lại khi sẵn sàng.' : plan.done ? 'Đã đạt mục tiêu hôm nay. Nghỉ một chút nhé — ngày mai quay lại ôn để nhớ lâu hơn.' : `Hôm nay bạn đã làm ${plan.attempts}/${plan.target} câu theo mục tiêu. Có thể học thêm hoặc dừng tại đây và quay lại ngày mai.`;
    stage.innerHTML = `<div class="complete"><div class="burst" aria-hidden="true">${assessment?.status === 'incomplete' ? '↻' : ratio >= 0.7 ? '🎉' : '💪'}</div><h2 id="stepTitle" tabindex="-1">${total ? `${head}, ${esc(name)}!` : head}</h2><p class="lead">${sub}</p>
      ${verdict}
      ${storyEnd}
      <div class="complete-card"><div><strong>+${run.xp}</strong><small>XP từ bài làm</small></div><div><strong>${assessment ? assessment.correct : ok}/${assessment ? assessment.total : total}</strong><small>${assessment ? 'đúng / toàn bộ câu kiểm tra' : selfRated ? 'đạt / tổng (có tự đánh giá)' : run.noReward ? 'đúng / câu luyện lại' : 'đúng ngay lần đầu'}</small></div><div><strong>${tomorrow}</strong><small>thẻ ôn ngày mai</small></div></div>
      <p class="return-note">${returnNote}</p>
      ${skipped ? `<p class="hint">${skipped} bước đã bỏ qua và không được tính điểm.</p>` : ''}
      ${mistakes.length ? `<div class="mistakes"><h3>Cần ôn lại</h3><ul>${mistakes.map((m) => `<li><b>${esc(m.title)}</b>${m.correctLabel ? `<span>Đáp án: <b${zhAttr(m.correctLabel)}>${esc(m.correctLabel)}</b></span>` : ''}</li>`).join('')}</ul></div>` : ''}
      <p class="hint">${store.isPersistent() ? '✓ Kết quả đã được lưu trên thiết bị này.' : '⚠ Trình duyệt đang chặn lưu trữ nên kết quả này chỉ tồn tại trong phiên hiện tại.'}</p>
      ${!total && doneL ? '<button class="primary wide" id="retryLesson">Thử lại bài này →</button>' : ''}
      ${assessment && !assessment.passed ? '<button class="secondary wide" id="retryAssessment">Làm lại bài kiểm tra</button>' : ''}
      ${nextL ? `<button class="${plan.done ? 'secondary' : 'primary'} wide" id="nextLesson">${returnScreen === 'street' ? 'Điểm học tiếp' : `Học tiếp Bài ${nextL.n}`}: ${esc(nextL.title)} →</button>` : ''}
      <button class="${plan.done || !nextL ? 'primary' : 'secondary'} wide" id="finishRun">${returnLabel}</button></div>`;
    $('#stepTitle', stage).focus();
    $('#finishRun').onclick = () => { const lessonId = run.lessonId, returnLevel = run.returnLevel; closeRun({ silent: true }); show(returnScreen, { streetLevel: returnLevel, streetChapter: B.Street.chapterFor(lessonId)?.id }); };
    const nb = $('#nextLesson'); if (nb) nb.onclick = () => { closeRun({ silent: true }); if (returnScreen === 'street') { show('street', { focus: false, streetLesson: next }); street.start(next); } else startLesson(next); };
    const retry = $('#retryLesson'); if (retry) retry.onclick = () => { const id = run.lessonId; closeRun({ silent: true }); if (returnScreen === 'street') { show('street', { focus: false, streetLesson: id }); street.start(id); } else startLesson(id); };
    const retryAssessment = $('#retryAssessment'); if (retryAssessment) retryAssessment.onclick = () => { const { kind, unit, level } = run; closeRun({ silent: true }); if (kind === 'checkpoint') startCheckpoint(unit); else startPlacement(level); };
  }

  function completeAssessment() {
    const sections = B.LessonGen.assessmentReport(run.assessmentSteps, run.results);
    const answered = sections.reduce((sum, section) => sum + section.answered, 0);
    const saved = store.saveAssessment(run.level, sections);
    if (saved && cloud) cloud.syncSoon();
    bar.style.width = '100%'; bar.parentElement.setAttribute('aria-valuenow', 100);
    $('#lessonCount').textContent = '';
    setFooter('hidden');
    const missedIds = new Set(run.results.filter((result) => !result.correct && !result.skipped && result.verified).map((result) => result.sid));
    const missed = run.assessmentSteps.filter((step) => missedIds.has(step.id));
    stage.innerHTML = `<div class="complete"><h2 id="stepTitle" tabindex="-1">Kết quả tự kiểm tra HSK ${run.level}</h2>
      <p class="lead">Đã làm ${answered}/${run.assessmentSteps.length} mục. Phần viết, dịch và nói dùng tiêu chí tự đánh giá.</p>
      <ul class="assessment-rows">${assessmentRows(sections)}</ul>
      ${missed.length ? `<div class="mistakes"><h3>Câu cần xem lại</h3><ul>${missed.map((step) => `<li><b>${esc(step.title)} · ${esc(step.prompt)}</b><span>${esc(step.options[step.answer][0])} · ${esc(step.explain)}</span></li>`).join('')}</ul></div>` : ''}
      <p class="hint">${!saved ? 'Chưa có bài làm để lưu.' : store.isPersistent() ? 'Đã lưu kết quả lần này.' : 'Kết quả được giữ trong phiên hiện tại.'}</p>
      <button class="primary wide" id="finishAssessment" type="button">Về lộ trình</button></div>`;
    $('#stepTitle', stage).focus();
    $('#finishAssessment').onclick = () => { closeRun({ silent: true }); show('path'); };
  }

  /* ---------- các điểm vào ---------- */
  function startLesson(lessonId) {
    const id = typeof lessonId === 'string' ? lessonId : nextLessonId();
    if (!id) return startRoom('mix');
    const sess = store.state.session, lesson = C.lessons[id];
    if (!lesson) return toast('Chưa tải được bài học. Hãy chọn lại cấp HSK để thử lại.');
    const returnScreen = $('#street').classList.contains('active') || (sess && sess.lessonId === id && sess.returnScreen === 'street') ? 'street' : 'home';
    if (sess && sess.lessonId === id) {
      openRun({ kind: 'lesson', lessonId: id, title: lesson.title, queue: sess.queue, index: B.Store.resumeIndex(sess), results: sess.results, xp: sess.xp, startedAt: sess.startedAt, noSchedule: !!lesson.foundation, returnScreen });
    } else {
      if (sess) { // người học chủ động chọn bài khác: bỏ phần dở của bài cũ và nói rõ
        const old = C.lessons[sess.lessonId];
        store.clearSession();
        if (old) toast(`Đã bỏ phần đang dở của Bài ${old.n}. Kết quả các câu đã làm vẫn được giữ.`);
      }
      clearWorkshopDraft();
      openRun({ kind: 'lesson', lessonId: id, title: lesson.title, queue: ensureLessonSteps(id).map((sid) => ({ sid })), noSchedule: !!lesson.foundation, returnScreen });
    }
  }
  function startCheckpoint(unit) {
    const qs = LG.checkpoint(unit, C.lessons, { pool: learnedPool() });
    if (!qs.length) return toast('Chưa đủ câu cho bài kiểm tra này.');
    openRun({ kind: 'checkpoint', unit, title: `Kiểm tra chương: ${unit.title}`, queue: qs.map(remember) });
  }
  function startAdvancedAssessment(level, unit) {
    const assessmentSteps = LG.advancedAssessment(unit.lessonIds.map((id) => C.lessons[id]));
    if (!assessmentSteps.length) return;
    openRun({ kind: 'assessment', level, title: `Tự kiểm tra HSK ${level}`, assessmentSteps, queue: assessmentSteps.map(remember), noSchedule: true, returnScreen: 'path' });
  }
  function startTranslation(lessonId) {
    const lesson = C.lessons[lessonId];
    const queue = ensureLessonSteps(lessonId)
      .filter((sid) => generated.get(sid)?.translationSource)
      .map((sid) => ({ sid }));
    if (!queue.length) return;
    openRun({ kind: 'practice', lessonId, title: `Luyện dịch · ${lesson.title}`, queue, noSchedule: true, returnScreen: 'path' });
  }
  function startPlacement(level) {
    ensurePack(level).then((ok) => {
      if (!ok) return toast('Chưa tải được nội dung cấp này.');
      const qs = LG.placement(level, { n: 20 });
      openRun({ kind: 'placement', level, title: `Tự kiểm tra HSK ${level}`, queue: qs.map(remember), noSchedule: true });
    });
  }

  const lessonOfStep = (st) => stepLesson[st.id] || st.id.split(':')[0];
  const openLessonSteps = (type, { doneOnly = false } = {}) => C.lessonOrder.filter((id) => lessonDone(id) || (!doneOnly && isUnlocked(id))).flatMap((id) => {
    const L = C.lessons[id]; const ids = L.generated ? ensureLessonSteps(id) : L.stepIds;
    return ids.map((sid) => C.stepById[sid] || generated.get(sid)).filter((st) => st && st.type === type);
  });
  const ROOMS = {
    shadow: { title: 'Shadowing có hướng dẫn', noSchedule: true, build: (pool) => {
      const known = openLessonSteps('speak').filter((step) => pool.includes(step.itemId));
      const source = (known.length ? shuffle(known) : openLessonSteps('speak').slice(0, 1))[0];
      return source ? [remember(B.Shadowing.asStep(source, C.items[source.itemId]?.vi))] : [];
    } },
    listen: { title: 'Phòng Nghe', build: (pool) => QB.set(pool, ['audio', 'tone'], 6).map(remember) },
    read: { title: 'Phòng Đọc', build: (pool) => QB.set(pool, ['meaning', 'read'], 6).map(remember) },
    mix: { title: 'Luyện tổng hợp', build: (pool) => QB.set(pool, CHOICE_SKILLS, 10).map(remember) },
    speak: { title: 'Phòng Nói', build: (pool) => { const s = openLessonSteps('speak'); const mine = s.filter((x) => pool.includes(x.itemId)); return shuffle(mine.length ? mine : s.slice(0, 1)).slice(0, 3).map((x) => ({ sid: x.id })); } },
    write: { title: 'Phòng Viết', build: (pool) => { const s = openLessonSteps('write'); const mine = s.filter((x) => pool.includes(x.itemId)); return shuffle(mine.length ? mine : s.slice(0, 2)).slice(0, 3).map((x) => ({ sid: x.id })); } },
    produce: { title: 'Tự đặt câu · Phản biện', build: () => { const done = openLessonSteps('compose', { doneOnly: true }); const s = done.length ? done : openLessonSteps('compose').slice(0, 1); return shuffle(s).slice(0, 3).map((x) => ({ sid: x.id })); } },
    mistakes: { title: 'Luyện câu hay sai', noSchedule: true, build: (pool) => shuffle(mistakePairs()).slice(0, 8).map(([id, sk]) => B.ReviewLearning.has(id) ? B.ReviewLearning.question(id) : QB.generate(id, sk, { pool })).filter(Boolean).map(remember) },
    chat: { title: 'Trò chuyện với Blu', build: () => [{ sid: 'chat-greet' }] },
  };
  function startRoom(key) {
    const room = ROOMS[key];
    const queue = room.build(learnedPool());
    if (!queue.length) return toast(key === 'mistakes' ? 'Chưa có câu sai nào để luyện. Tuyệt!' : 'Chưa có câu nào cho phòng này.');
    openRun({ kind: 'practice', room: key, title: room.title, queue, noSchedule: !!room.noSchedule });
  }
  function startContextRecall(level, returnScreen) {
    const steps = B.Recall.session(level, store.state, Date.now());
    if (steps.length) openRun({ kind: 'practice', title: `Điền từ · HSK ${level}`, returnScreen, queue: steps.map(remember) });
  }

  function startGamePractice(itemIds) {
    const steps = [...new Set(itemIds)].map((id) => B.ReviewLearning.question(id)).filter(Boolean);
    if (!steps.length) return;
    const level = B.ReviewLearning.get(steps[0].itemId).level;
    openRun({ kind: 'practice', title: `Luyện lại trong phố · HSK ${level}`, returnScreen: 'review', returnLevel: level,
      queue: steps.map(remember), noSchedule: true, noReward: true });
  }

  function startReview(limit = 20) {
    const count = Number.isInteger(limit) && limit > 0 ? Math.min(limit, 20) : 20;
    const due = store.dueCards().slice(0, count);
    if (!due.length) return toast('Chưa có thẻ nào đến hạn.');
    openRun({ kind: 'review', title: 'Ôn tập', queue: due.map((c) => ({ cardKey: c.key })) });
  }
  $('#heroCta').onclick = () => startLesson();
  document.querySelectorAll('[data-skill]').forEach((b) => (b.onclick = () => startRoom(b.dataset.skill)));

  /* ---------- onboarding + cá nhân ---------- */
  const onboard = $('#onboard');
  function openOnboarding() {
    onboard.hidden = false; shell.inert = true; bottomNav.inert = true;
    $('#onboardForm').hidden = false; $('#obCloud').hidden = true;
    $('#obName').focus();
  }
  function closeOnboarding() { onboard.hidden = true; shell.inert = false; bottomNav.inert = false; }
  $('#onboardForm').onsubmit = (e) => {
    e.preventDefault();
    const f = e.target;
    store.setProfile({ name: f.name.value.trim().slice(0, 30) || 'bạn', goal: f.goal.value, minutes: +f.minutes.value, level: f.level.value });
    closeOnboarding();
    refresh();
    toast(f.level.value === 'some' ? 'Cả chín cấp HSK đều mở. Chọn điểm đến trong Bản đồ HSK.' : 'Sẵn sàng rồi, mình học thôi!');
    const h = $('#home h1, #home h2'); if (h) { h.setAttribute('tabindex', '-1'); h.focus(); }
  };

  $('#profileForm').onsubmit = (e) => {
    e.preventDefault();
    const f = e.target;
    store.setProfile({ name: f.name.value.trim().slice(0, 30) || 'bạn', goal: f.goal.value, minutes: +f.minutes.value, coachConsent: !!f.coach.checked });
    toast(store.isPersistent() ? 'Đã lưu cài đặt.' : 'Đã áp dụng cho phiên này (trình duyệt chặn lưu trữ).');
  };
  $('#exportBtn').onclick = () => {
    const blob = new Blob([store.exportJSON()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `buzzlingo-du-lieu-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const resetBox = $('#resetBox');
  $('#resetBtn').onclick = () => { resetBox.hidden = false; $('#resetNo').focus(); };
  $('#resetNo').onclick = () => { resetBox.hidden = true; $('#resetBtn').focus(); };
  $('#resetYes').onclick = async () => {
    resetBox.hidden = true;
    if (cloudOn && cloud.status().signedIn) { // xoá trên máy = đăng xuất; tiến độ trong tài khoản vẫn giữ
      await cloud.signOut({ force: true }); refresh(); toast('Đã xoá dữ liệu trên máy này và đăng xuất. Tiến độ trong tài khoản vẫn còn.'); openOnboarding(); return;
    }
    store.reset(); refresh(); toast('Đã xoá toàn bộ dữ liệu học trên thiết bị này.'); openOnboarding();
  };
  $('#bpLink').onclick = () => show('blueprint');

  /* ---------- tài khoản & đồng bộ ---------- */
  const hhmm = (ts) => new Date(ts).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  function cloudLine(s) {
    if (s.state === 'syncing') return 'Đang đồng bộ…';
    if (s.state === 'offline') return '⚠ Đang ngoại tuyến. Tiến độ vẫn lưu trên máy và sẽ tự gửi lên khi có mạng.';
    if (s.state === 'error') return `⚠ Chưa đồng bộ được: ${s.error}`;
    if (s.lastSync) return `✓ Đã đồng bộ lúc ${hhmm(s.lastSync)}.${s.dirty ? ' Có thay đổi mới, sẽ tự gửi sau ít giây.' : ''}`;
    return 'Tiến độ tự đồng bộ trong lúc bạn học.';
  }
  function renderCloud() {
    if (!cloudOn) return;
    const s = cloud.status();
    $('#cloudHead').hidden = false; $('#cloudCard').hidden = false; $('#obLoginBtn').hidden = false;
    $('#cloudOut').hidden = s.signedIn; $('#cloudIn').hidden = !s.signedIn;
    if (s.signedIn) { $('#cloudEmail').textContent = s.email; $('#cloudStatus').textContent = cloudLine(s); }
  }
  /** Sau khi đăng nhập/đồng bộ kéo dữ liệu về: nạp các cấp HSK cần thiết, đóng onboarding nếu đã có hồ sơ, vẽ lại. */
  async function afterCloudChange() {
    const need = neededLevels();
    if (need.length) await Promise.all(need.map(ensurePack)).catch(() => {});
    reviewGame.sync(); // Re-evaluate completed topics after their content packs arrive.
    if (store.state.profile && !onboard.hidden) closeOnboarding();
    if (!run) refresh();
  }
  function cloudForm(slot) {
    const onlyLogin = slot.hasAttribute('data-only-login');
    slot.innerHTML = `<form class="form cloud-form" novalidate>
      <label>Email<input type="email" name="email" autocomplete="email" inputmode="email" autocapitalize="off" spellcheck="false"></label>
      <label>Mật khẩu<input type="password" name="password" autocomplete="current-password" minlength="6"></label>
      <div class="skill-actions"><button class="primary" type="submit" data-mode="in">Đăng nhập</button>${onlyLogin ? '' : '<button class="secondary" type="submit" data-mode="up">Tạo tài khoản</button>'}</div>
      <p class="hint cloud-msg" role="status"></p></form>`;
    const f = slot.querySelector('form'), msg = f.querySelector('.cloud-msg');
    let mode = 'in';
    f.querySelectorAll('button[data-mode]').forEach((b) => b.addEventListener('click', () => { mode = b.dataset.mode; }));
    f.onsubmit = async (e) => {
      e.preventDefault();
      const email = f.email.value.trim(), pw = f.password.value, m = mode; mode = 'in';
      if (!/^\S+@\S+\.\S+$/.test(email)) { msg.textContent = 'Hãy nhập email hợp lệ.'; f.email.focus(); return; }
      if (pw.length < 6) { msg.textContent = 'Mật khẩu cần ít nhất 6 ký tự.'; f.password.focus(); return; }
      const btns = f.querySelectorAll('button'); btns.forEach((b) => (b.disabled = true));
      msg.textContent = m === 'up' ? 'Đang tạo tài khoản…' : 'Đang đăng nhập và tải tiến độ…';
      const r = m === 'up' ? await cloud.signUp(email, pw) : await cloud.signIn(email, pw);
      btns.forEach((b) => (b.disabled = false));
      if (!r.ok) { msg.textContent = r.error; return; }
      if (r.needConfirm) { msg.textContent = `Đã gửi thư xác nhận tới ${email}. Bấm link trong thư, rồi quay lại đây bấm Đăng nhập.`; return; }
      f.password.value = ''; msg.textContent = '';
      await afterCloudChange();
      if (!onboard.hidden) { // tài khoản mới chưa có tiến độ → trả lời 3 câu như bình thường
        $('#obCloud').hidden = true; $('#onboardForm').hidden = false; $('#obName').focus();
        toast('Tài khoản chưa có tiến độ. Trả lời 3 câu để bắt đầu nhé!');
        return;
      }
      toast(r.synced ? (store.state.attempts.length ? 'Đã đăng nhập. Tiến độ đã được đồng bộ.' : 'Đã đăng nhập. Tiến độ sẽ tự lưu lên tài khoản.') : `Đã đăng nhập nhưng chưa đồng bộ được: ${r.error}`);
    };
  }
  if (cloudOn) {
    document.querySelectorAll('[data-cloud-form]').forEach(cloudForm);
    cloud.onStatus(() => { renderCloud(); if (!run) renderProfileStorage(); });
    let wasIn = cloud.status().signedIn;
    cloud.onStatus((s) => { if (wasIn && !s.signedIn && s.state === 'signedout') toast(s.error); wasIn = s.signedIn; });
    // đồng bộ kéo dữ liệu mới từ máy khác về → nạp gói cấp mới và vẽ lại
    store.subscribe((meta) => { if (meta && meta.source === 'cloud') afterCloudChange(); });
    $('#obLoginBtn').onclick = () => { $('#onboardForm').hidden = true; $('#obCloud').hidden = false; const i = $('#obCloud input[name=email]'); if (i) i.focus(); };
    $('#obBackBtn').onclick = () => { $('#obCloud').hidden = true; $('#onboardForm').hidden = false; $('#obName').focus(); };
    $('#cloudSyncBtn').onclick = async () => { const r = await cloud.sync(); toast(r.ok ? 'Đã đồng bộ.' : r.error); };
    const outBox = $('#cloudOutBox');
    $('#cloudOutBtn').onclick = () => { outBox.hidden = false; $('#cloudOutNo').focus(); };
    $('#cloudOutNo').onclick = () => { outBox.hidden = true; };
    $('#cloudOutYes').onclick = async () => {
      const r = await cloud.signOut();
      outBox.hidden = true;
      if (!r.ok) return toast(r.error);
      refresh(); toast('Đã đăng xuất.'); openOnboarding();
    };
    document.addEventListener('visibilitychange', () => {
      const s = cloud.status(); if (!s.signedIn) return;
      if (document.visibilityState === 'hidden') cloud.flush();
      else if (!s.lastSync || Date.now() - s.lastSync > 5 * 60 * 1000) cloud.sync(); // quay lại app → lấy tiến độ học trên máy khác
    });
    window.addEventListener('pagehide', () => cloud.flush());
    window.addEventListener('online', () => { if (cloud.status().dirty) cloud.sync(); });
  }
  function renderProfileStorage() { if (!($('#profileForm').contains(document.activeElement))) renderProfile(); }
  // Tab có thể mở qua nửa đêm: cập nhật mục tiêu/lịch khi người học quay lại.
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !run) refresh(); });

  /* ---------- khởi động ---------- */
  function start() {
    show((location.hash || '#home').slice(1), { focus: false, push: false });
    if (cloudOn && cloud.status().signedIn) cloud.sync();
    if (!store.state.profile) openOnboarding();
    else if (store.state.attempts.length) toast('Mừng bạn quay lại! Tiến độ của bạn vẫn còn nguyên.');
    // Open access must not download all nine packs at startup.
    // Restore progress packs above; fetch other destinations only when selected.
  }
  const need = neededLevels();
  if (need.length) Promise.all(need.map(ensurePack)).then(start); else start();
})();
