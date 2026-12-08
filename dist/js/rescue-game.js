/* Rescue adventure: the selected answer is the jump control. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./rescue-learning.js'), require('./rescue-run.js'));
  else root.Buzz.RescueGame = factory(root.Buzz.RescueLearning, root.Buzz.RescueRun);
})(typeof self !== 'undefined' ? self : this, function (Learning, Run) {
  'use strict';
  const PACES = { gentle: 16000, normal: 9000, fast: 6000, untimed: 0 };
  const NAMES = { bap: 'Bắp', blu: 'Blu' };

  function mount(doc, store, content, { onLearn } = {}) {
    const win = doc.defaultView, el = id => doc.getElementById(id), host = el('reviewGame');
    let active = false, blocked = false, avatar = 'blu', selectedScope = '', identity = '', engine = null, lesson = null;
    let raf = null, generation = 0, lastKey = '', sceneOffset = 0, obstacleX = 78, launchX = 78;
    let artReady = false, artFailed = false, artRequest = 0;
    const clock = () => win.performance.now();
    const identityKey = () => JSON.stringify([store.state.owner, store.state.profile?.createdAt]);
    const friend = () => avatar === 'blu' ? 'bap' : 'blu';
    const text = (tag, value, parent, cls) => {
      const node = doc.createElement(tag); node.textContent = value;
      if (cls) node.className = cls;
      if (parent) parent.appendChild(node);
      return node;
    };
    const button = (label, action, parent, cls) => {
      const node = text('button', label, parent, cls); node.type = 'button'; node.onclick = action; return node;
    };
    function cancelFrame() { if (raf !== null) win.cancelAnimationFrame(raf); raf = null; }
    function closeRun() {
      generation++; cancelFrame(); engine?.close(); lesson?.close(); engine = lesson = null; lastKey = '';
    }
    function announce(message) { el('rescueStatus').textContent = message; }
    function setCharacters() {
      host.querySelectorAll('[data-rescue-avatar]').forEach(node => {
        node.setAttribute('aria-pressed', String(node.dataset.rescueAvatar === avatar));
      });
      el('rescueHeroSprite').dataset.character = avatar;
      el('rescueFriendSprite').dataset.character = friend();
      el('rescueMission').textContent = NAMES[avatar] + ' cứu ' + NAMES[friend()];
      el('rescueFriendLabel').textContent = NAMES[friend()] + ' đang chờ bạn!';
      el('rescueStage').setAttribute('aria-label', NAMES[avatar] + ' toàn thân chạy qua hố và quái để giải cứu ' + NAMES[friend()]);
    }
    function prepareArt() {
      const request = ++artRequest; artReady = artFailed = false;
      Promise.all(['bap', 'blu'].map(name => new Promise((resolve, reject) => {
        const img = new win.Image(); img.onload = resolve; img.onerror = reject;
        img.src = 'assets/rescue/' + name + '-sprite.webp';
      }))).then(() => {
        if (request !== artRequest) return;
        artReady = true; if (active && !engine) renderLobby();
      }).catch(() => {
        if (request !== artRequest) return;
        artFailed = true; if (active && !engine) renderLobby();
      });
    }
    function renderLobby() {
      const gate = Learning.gate(content, store.state), scopes = gate.scopes;
      if (!scopes.some(scope => scope.id === selectedScope)) selectedScope = scopes[0]?.id || '';
      const select = el('rescueLevel'); select.replaceChildren();
      for (const scope of scopes) {
        const option = text('option', scope.title, select); option.value = scope.id;
      }
      if (!scopes.length) { const option = text('option', 'Hoàn thành chuyên đề để mở', select); option.value = ''; }
      select.value = selectedScope; select.disabled = !gate.unlocked;
      const scope = scopes.find(value => value.id === selectedScope);
      const pool = Learning.pool(content, store.state, { scope: selectedScope });
      const enough = gate.unlocked && Learning.canPlay(pool);
      el('rescuePoolBadge').textContent = gate.unlocked ? pool.length + ' từ ôn tập' : 'Chưa mở khóa';
      const nearest = gate.nearestTopic;
      el('rescuePoolNote').textContent = !gate.unlocked
        ? 'Hoàn thành HSK 1 hoặc trọn một chuyên đề để mở game ôn tập.' + (nearest ? ' Chuyên đề “' + nearest.title + '”: ' + nearest.done + '/' + nearest.total + ' bài đã xong.' : ' Vào lộ trình để bắt đầu một chuyên đề.')
        : enough ? 'Ôn “' + scope.title + '”. Câu hỏi và cả đáp án chỉ dùng ' + pool.length + ' từ của phần này. 8 chướng ngại · 3 tim.'
          : 'Phần đã chọn chưa có đủ hai nghĩa khác nhau để tạo câu hỏi. Chọn một chuyên đề đã hoàn thành khác hoặc học tiếp.';
      el('rescueWordPreview').textContent = pool.slice(0, 8).map(word => word.hanzi).join('  ·  ');
      el('rescueWordPreview').hidden = !pool.length;
      el('rescueStart').disabled = !enough || !artReady;
      el('rescueStart').textContent = !gate.unlocked ? 'Hoàn thành chuyên đề để mở' : artFailed ? 'Chưa tải được nhân vật' : !artReady ? 'Nhân vật đang chuẩn bị…' : 'Bắt đầu giải cứu →';
      el('rescueLearn').hidden = enough;
      el('rescueRetryArt').hidden = !artFailed;
      setCharacters();
    }
    function showLobby({ focus = false } = {}) {
      closeRun(); host.dataset.phase = 'ready';
      el('rescueLobby').hidden = false; el('rescuePlay').hidden = true; el('rescueSummary').hidden = true;
      el('rescueOverlay').hidden = true; el('rescuePause').hidden = true;
      el('rescueHearts').textContent = '♥ ♥ ♥'; el('rescueHearts').setAttribute('aria-label', '3 tim');
      el('rescueRoute').textContent = '0 / 8'; el('rescueScore').textContent = '0';
      el('rescueStage').style.setProperty('--rescue-jump', '0');
      el('rescueStage').style.setProperty('--rescue-fall', '0');
      el('rescueStage').style.setProperty('--rescue-obstacle-x', '76%');
      el('rescueStage').style.setProperty('--rescue-distance', '0');
      el('rescueFeedback').hidden = true; renderLobby();
      el('rescueSceneHint').textContent = 'Chọn đúng để nhảy. Đưa người bạn trở về.';
      if (focus) el('rescueStart').focus({ preventScroll: true });
    }
    function scheduleFrame() {
      if (raf !== null || !active || !engine) return;
      const token = generation;
      raf = win.requestAnimationFrame(now => {
        raf = null;
        if (token !== generation || !active || !engine) return;
        const snapshot = engine.tick(now); render(snapshot);
        if (['question', 'jump', 'fall'].includes(snapshot.phase)) scheduleFrame();
      });
    }
    function choose(index) {
      if (!active || blocked || !engine || engine.snapshot().phase !== 'question') return;
      launchX = obstacleX;
      render(engine.answer(index, clock())); scheduleFrame();
    }
    function start() {
      if (!active || blocked || !artReady) return;
      closeRun();
      lesson = Learning.createRun(store, content, { scope: selectedScope, count: 8 });
      if (!lesson.questions.length) { showLobby(); return; }
      const token = generation;
      engine = Run.create({ questions: lesson.questions, durationMs: PACES[el('rescuePace').value] ?? PACES.normal, lives: 3,
        onAnswer(result) {
          if (token !== generation || !active || !lesson || identity !== identityKey()) return;
          launchX = obstacleX;
          const recorded = lesson.answer(result.index, result.timedOut ? null : lesson.questions[result.index].options[result.optionIndex], { timedOut: result.timedOut, responseMs: result.responseMs });
          if (!recorded.accepted && token === generation) {
            showLobby(); announce('Vốn từ của bạn vừa thay đổi. Hãy bắt đầu một lượt mới với tiến độ hiện tại.');
          }
        },
      });
      sceneOffset = 0; lastKey = '';
      el('rescueLobby').hidden = true; el('rescueSummary').hidden = true; el('rescuePlay').hidden = false;
      el('rescuePause').hidden = false; el('rescueOverlay').hidden = true;
      host.scrollIntoView({ block: 'start', behavior: 'auto' });
      render(engine.start(clock())); scheduleFrame();
    }
    function showQuestion(snapshot) {
      const q = snapshot.question, token = generation;
      lesson.begin(snapshot.index);
      el('rescueQuestion').textContent = q.hanzi;
      el('rescueQuestionLabel').textContent = 'Chọn nghĩa đúng để nhảy';
      el('rescueObstacleLabel').textContent = snapshot.obstacle === 'gap' ? 'Vực phía trước' : 'Quái đang tới';
      const answers = el('rescueAnswers'); answers.replaceChildren();
      q.options.forEach((option, index) => {
        const node = button('', () => {
          if (token === generation && engine?.snapshot().index === snapshot.index) choose(index);
        }, answers, 'rescue-answer');
        text('kbd', String(index + 1), node); text('span', option, node);
      });
      el('rescueFeedback').hidden = true; el('rescueNext').hidden = true;
      el('rescueSceneHint').textContent = snapshot.obstacle === 'gap' ? 'Nhớ đúng từ, nhảy qua vực!' : 'Nhanh mắt nào, quái đang tới!';
      announce('Chướng ngại ' + (snapshot.index + 1) + '/' + snapshot.total + '. ' + q.hanzi + '. Chọn nghĩa đúng. ' + (snapshot.durationMs ? 'Bạn có ' + snapshot.durationMs / 1000 + ' giây.' : 'Không giới hạn thời gian.'));
      el('rescueQuestion').focus({ preventScroll: true });
    }
    function showFeedback(snapshot) {
      const q = snapshot.question;
      el('rescueFeedback').hidden = false;
      el('rescueFeedbackTitle').textContent = snapshot.lastResult.timedOut ? 'Chậm một nhịp — mình thử tiếp nhé!' : 'Chưa đúng rồi. Nhớ lại từ này nhé!';
      el('rescueFeedbackWord').textContent = q.hanzi + ' · ' + q.pinyin;
      el('rescueFeedbackMeaning').textContent = q.vi;
      el('rescueFeedbackNote').textContent = snapshot.lastResult.timedOut
        ? 'Hết giờ chỉ mất tim trong game; không bị đánh giá là quên từ.'
        : 'Từ này đã được ghi lại để bạn luyện thêm.';
      el('rescueNext').hidden = false;
      el('rescueNext').textContent = snapshot.index + 1 === snapshot.total ? 'Đến chỗ ' + NAMES[friend()] + ' →' : 'Tiếp tục hành trình →';
      announce(el('rescueFeedbackTitle').textContent + ' ' + q.explain);
      el('rescueNext').focus({ preventScroll: true });
    }
    function showSummary(snapshot) {
      const result = lesson.summary(), won = snapshot.phase === 'won', summary = el('rescueSummary');
      cancelFrame(); el('rescuePlay').hidden = true; el('rescuePause').hidden = true; summary.hidden = false;
      summary.replaceChildren();
      const heading = text('h3', won ? 'Đã cứu được ' + NAMES[friend()] + '!' : 'Nghỉ một nhịp, rồi giải cứu tiếp!', summary); heading.tabIndex = -1;
      text('p', won ? NAMES[avatar] + ' và ' + NAMES[friend()] + ' đã đoàn tụ. Những từ đã học giúp bạn vượt đường khó.' : 'Bạn đã đi qua ' + result.answered + '/' + snapshot.total + ' chướng ngại. Xem lại các từ dưới đây rồi thử một lượt mới.', summary, 'rescue-summary-lead');
      const stats = text('div', '', summary, 'rescue-summary-stats');
      for (const [value, label] of [[snapshot.correct + '/' + result.answered, 'trả lời đúng'], [snapshot.score, 'điểm game'], ['+' + result.xp, 'XP học tập']]) {
        const cell = text('div', '', stats); text('strong', String(value), cell); text('span', label, cell);
      }
      if (result.mistakes.length) {
        const review = text('div', '', summary, 'rescue-review-words');
        text('h4', 'Mang những từ này sang lượt tiếp theo', review);
        const seen = new Set();
        for (const q of result.mistakes) {
          if (seen.has(q.itemId)) continue; seen.add(q.itemId);
          const row = text('div', '', review, 'rescue-review-word');
          const word = text('strong', q.hanzi, row); word.lang = 'zh-Hans';
          text('span', q.pinyin, row, 'rescue-pinyin'); text('span', q.vi, row);
        }
      }
      text('p', 'Điểm game tính phản xạ trong lượt này. XP học tập chỉ cộng khi tự trả lời đúng từ mới ôn hoặc đến hạn; chơi lại không cộng XP lặp.', summary, 'rescue-summary-note');
      const actions = text('div', '', summary, 'rescue-summary-actions');
      button('Chơi lại →', start, actions, 'rescue-primary');
      button('Đổi nhân vật / tốc độ', () => showLobby({ focus: true }), actions, 'rescue-secondary');
      el('rescueSceneHint').textContent = won ? NAMES[avatar] + ' + ' + NAMES[friend()] + ' · Cùng nhau trở về!' : 'Bạn đã cố gắng rồi. Lượt sau mình sẽ tiến xa hơn!';
      el('rescueFriendLabel').textContent = won ? 'Đã giải cứu ' + NAMES[friend()] + '!' : NAMES[friend()] + ' vẫn đợi bạn!';
      announce(heading.textContent + ' ' + snapshot.correct + ' câu đúng, ' + result.xp + ' XP.');
      heading.focus({ preventScroll: true });
    }
    function render(snapshot) {
      if (!active || blocked || !engine) return;
      const state = snapshot.phase, phase = state === 'paused' ? snapshot.pausedFrom : state;
      host.dataset.phase = state; host.dataset.obstacle = snapshot.obstacle;
      const key = state + '/' + snapshot.index;
      if (lastKey !== key) {
        const wasPaused = lastKey.startsWith('paused/'); lastKey = key;
        el('rescueHearts').textContent = '♥ '.repeat(snapshot.lives).trim() + (snapshot.lives < 3 ? ' ' + '♡ '.repeat(3 - snapshot.lives).trim() : '');
        el('rescueHearts').setAttribute('aria-label', snapshot.lives + ' tim còn lại');
        el('rescueRoute').textContent = Math.min(snapshot.index + 1, snapshot.total) + ' / ' + snapshot.total;
        el('rescueScore').textContent = String(snapshot.score);
        el('rescueOverlay').hidden = state !== 'paused';
        el('rescuePause').textContent = state === 'paused' ? 'Tiếp tục' : 'Tạm dừng';
        el('rescuePause').setAttribute('aria-pressed', String(state === 'paused'));
        if (state === 'question' && !wasPaused) showQuestion(snapshot);
        if (state === 'jump' || state === 'fall') {
          el('rescueAnswers').querySelectorAll('button').forEach(node => { node.disabled = true; });
          if (state === 'jump') {
            el('rescueSceneHint').textContent = 'Nhảy nào! ' + (snapshot.combo > 1 ? 'Liên tiếp ' + snapshot.combo + ' câu đúng ✦' : '+100 điểm game');
            announce('Đúng rồi! ' + snapshot.question.hanzi + ' · ' + snapshot.question.vi);
          }
        }
        if (state === 'feedback') showFeedback(snapshot);
        if (state === 'paused') { announce('Đã tạm dừng. Thời gian được giữ lại.'); el('rescueResume').focus({ preventScroll: true }); }
        if (state === 'won' || state === 'lost') showSummary(snapshot);
      }
      const p = snapshot.phaseProgress, stage = el('rescueStage');
      if (phase === 'question') obstacleX = snapshot.durationMs ? 82 - p * 56 : 64;
      else if (phase === 'jump') obstacleX = launchX + (-18 - launchX) * p;
      else if (phase === 'fall') obstacleX = launchX + (22 - launchX) * Math.min(1, p * 3);
      stage.style.setProperty('--rescue-obstacle-x', obstacleX + '%');
      stage.style.setProperty('--rescue-jump', phase === 'jump' ? String(Math.sin(Math.PI * p)) : '0');
      stage.style.setProperty('--rescue-fall', phase === 'fall' ? String(p) : phase === 'feedback' || phase === 'lost' ? '1' : '0');
      if (state === 'question' || state === 'jump') sceneOffset = (sceneOffset + 0.13) % 100;
      stage.style.setProperty('--rescue-distance', String(sceneOffset));
      const remaining = snapshot.remainingMs;
      el('rescueTime').textContent = remaining === null ? 'Không tính giờ' : (Math.max(0, remaining) / 1000).toFixed(1) + 's';
      const fraction = remaining === null || phase !== 'question' ? 1 : remaining / snapshot.durationMs;
      el('rescueTimeFill').style.transform = 'scaleX(' + fraction + ')';
      el('rescueTimer').classList.toggle('is-urgent', remaining !== null && phase === 'question' && remaining < 3000);
      el('rescueAnswers').inert = state !== 'question';
    }
    function togglePause() {
      if (!active || blocked || !engine) return;
      const paused = engine.snapshot().phase === 'paused';
      if (paused) { render(engine.resume(clock())); scheduleFrame(); }
      else { render(engine.pause(clock())); cancelFrame(); }
    }
    host.querySelectorAll('[data-rescue-avatar]').forEach(node => { node.onclick = () => {
      if (engine) return; avatar = node.dataset.rescueAvatar; setCharacters();
    }; });
    el('rescueLevel').onchange = () => { selectedScope = el('rescueLevel').value; renderLobby(); };
    el('rescueStart').onclick = start;
    el('rescueLearn').onclick = () => { if (typeof onLearn === 'function') onLearn(); };
    el('rescueRetryArt').onclick = () => { prepareArt(); renderLobby(); };
    el('rescuePause').onclick = togglePause; el('rescueResume').onclick = togglePause;
    el('rescueExit').onclick = () => showLobby({ focus: true });
    el('rescueNext').onclick = () => { if (!engine) return; render(engine.next(clock())); scheduleFrame(); };
    doc.addEventListener('keydown', event => {
      if (!active || blocked || !engine || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.target?.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      if (['Escape', 'p', 'P'].includes(event.key)) { event.preventDefault(); togglePause(); }
      else if (/^[1-3]$/.test(event.key) && engine.snapshot().phase === 'question') { event.preventDefault(); choose(Number(event.key) - 1); }
    });
    doc.addEventListener('visibilitychange', () => {
      if (!doc.hidden || !active || !engine || engine.snapshot().phase === 'paused') return;
      render(engine.pause(clock())); cancelFrame();
    });
    return {
      enter() { active = true; blocked = false; identity = identityKey(); if (!artRequest) prepareArt(); showLobby(); },
      leave() { active = blocked = false; closeRun(); },
      suspend() {
        if (active && engine) { render(engine.pause(clock())); cancelFrame(); }
        blocked = true;
      },
      release() { blocked = false; },
      sync() {
        if (!active) return;
        if (identity !== identityKey()) { identity = identityKey(); avatar = 'blu'; selectedScope = ''; showLobby(); }
        else if (!engine) renderLobby();
      },
    };
  }
  return { mount, PACES };
});
