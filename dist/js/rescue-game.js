/* Arrow-controlled rescue platformer. The completed topic supplies every jump question. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./rescue-learning.js'), require('./rescue-platformer.js'));
  else root.Buzz.RescueGame = factory(root.Buzz.RescueLearning, root.Buzz.RescuePlatformer);
})(typeof self !== 'undefined' ? self : this, function (Learning, Platformer) {
  'use strict';
  const PACES = { gentle: 16000, normal: 9000, fast: 6000, untimed: 0 };
  const NAMES = { bap: 'Bắp', blu: 'Blu' };
  const OBSTACLE_NAMES = { gap: 'Hố phía trước', monster: 'Quái canh đường', block: 'Khối chắn phía trước' };
  const QUESTION_BUDGET = 10;

  function mount(doc, store, content, { onLearn } = {}) {
    const win = doc.defaultView, el = id => doc.getElementById(id), host = el('reviewGame');
    let active = false, blocked = false, avatar = 'blu', selectedScope = '', identity = '', engine = null, lesson = null;
    let raf = null, generation = 0, lastKey = '', artReady = false, artFailed = false, artRequest = 0;
    let obstacleNodes = [], flagNodes = [], pulseDirection = 0, pulseUntil = 0;
    const keys = new Set(), pointers = new Map();
    const clock = () => win.performance.now();
    const width = () => el('rescueStage').getBoundingClientRect?.().width || el('rescueStage').clientWidth || 800;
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
    function announce(message) { el('rescueStatus').textContent = message; }
    function focusStage() { el('rescueStage').focus({ preventScroll: true }); }
    function cancelFrame() { if (raf !== null) win.cancelAnimationFrame(raf); raf = null; }
    function direction() {
      const values = [...pointers.values()].map(value => value.direction);
      const left = keys.has('ArrowLeft') || values.includes(-1) || pulseDirection === -1;
      const right = keys.has('ArrowRight') || values.includes(1) || pulseDirection === 1;
      return Number(right) - Number(left);
    }
    function markInput() {
      el('rescueLeft').setAttribute('aria-pressed', String(direction() < 0));
      el('rescueRight').setAttribute('aria-pressed', String(direction() > 0));
    }
    function clearInput(updateEngine = true) {
      keys.clear(); pulseDirection = pulseUntil = 0;
      const captures = [...pointers.entries()]; pointers.clear();
      for (const [id, value] of captures) {
        try { if (value.node.hasPointerCapture?.(id)) value.node.releasePointerCapture(id); } catch (_) { /* Pointer already ended. */ }
      }
      markInput();
      if (updateEngine && engine) engine.setMove(0, clock());
    }
    function closeRun() {
      generation++; cancelFrame(); clearInput(false); engine?.close(); lesson?.close(); engine = lesson = null; lastKey = '';
    }
    function setCharacters() {
      host.querySelectorAll('[data-rescue-avatar]').forEach(node => node.setAttribute('aria-pressed', String(node.dataset.rescueAvatar === avatar)));
      el('rescueHeroSprite').dataset.character = avatar;
      el('rescueFriendSprite').dataset.character = friend();
      el('rescueMission').textContent = NAMES[avatar] + ' cứu ' + NAMES[friend()];
      el('rescueFriendLabel').textContent = NAMES[friend()] + ' đang chờ ở lâu đài!';
      el('rescueStage').setAttribute('aria-label', 'Bản đồ ' + NAMES[avatar] + ' đi giải cứu ' + NAMES[friend()] + '. Dùng phím mũi tên trái, phải để di chuyển.');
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
    function position(node, x, y, w, h) {
      node.style.left = x + 'px'; node.style.top = y + 'px';
      if (w !== undefined) node.style.width = w + 'px';
      if (h !== undefined) node.style.height = h + 'px';
    }
    function buildWorld(world) {
      const terrain = el('rescueTerrain'), objects = el('rescueMapObjects');
      terrain.replaceChildren(); objects.replaceChildren(); obstacleNodes = []; flagNodes = [];
      el('rescueWorld').style.width = world.width + 'px';
      el('rescueWorld').style.height = world.height + 'px';
      world.platforms.forEach(platform => {
        const node = text('div', '', terrain, 'rescue-platform');
        position(node, platform.x, platform.y, platform.width, platform.height);
      });
      world.obstacles.forEach((obstacle, index) => {
        const node = text('div', '', objects, 'rescue-map-obstacle');
        node.dataset.kind = obstacle.kind; node.dataset.cleared = 'false';
        position(node, obstacle.x, obstacle.y, obstacle.width, obstacle.height);
        obstacleNodes.push(node);
        const checkpoint = world.checkpoints[index];
        const flag = text('div', '', objects, 'rescue-checkpoint'); flag.dataset.label = String(index + 1);
        position(flag, checkpoint.x, checkpoint.y - 82); flagNodes.push(flag);
      });
      text('div', 'XUẤT PHÁT →', objects, 'rescue-start-sign');
      position(el('rescueFriend'), world.finishX, world.groundY - 96);
    }
    function drawWorld(snapshot) {
      el('rescueWorld').style.transform = 'translate3d(' + -snapshot.cameraX + 'px,0,0)';
      position(el('rescueHero'), snapshot.hero.x, snapshot.hero.y - 80);
      el('rescueHero').dataset.facing = snapshot.hero.facing < 0 ? 'left' : 'right';
      el('rescueHero').dataset.moving = String(snapshot.hero.moving);
      obstacleNodes.forEach((node, index) => {
        node.dataset.cleared = String(index < snapshot.cleared);
        node.classList.toggle('is-current', index === snapshot.obstacleIndex && snapshot.phase !== 'ready');
        flagNodes[index].classList.toggle('is-passed', index < snapshot.cleared);
      });
      const distance = snapshot.world.finishReachX - snapshot.world.startX;
      const progress = Math.max(0, Math.min(1, (snapshot.hero.x - snapshot.world.startX) / distance));
      el('rescueMapFill').style.transform = 'scaleX(' + progress + ')';
      el('rescueMapProgress').setAttribute('aria-valuenow', String(Math.round(progress * 100)));
    }
    function renderLobby() {
      const gate = Learning.gate(content, store.state), scopes = gate.scopes;
      if (!scopes.some(scope => scope.id === selectedScope)) selectedScope = scopes[0]?.id || '';
      const select = el('rescueLevel'); select.replaceChildren();
      for (const scope of scopes) { const option = text('option', scope.title, select); option.value = scope.id; }
      if (!scopes.length) { const option = text('option', 'Hoàn thành chuyên đề để mở', select); option.value = ''; }
      select.value = selectedScope; select.disabled = !gate.unlocked;
      const scope = scopes.find(value => value.id === selectedScope), pool = Learning.pool(content, store.state, { scope: selectedScope });
      const enough = gate.unlocked && Learning.canPlay(pool), nearest = gate.nearestTopic;
      el('rescuePoolBadge').textContent = gate.unlocked ? pool.length + ' từ ôn tập' : 'Chưa mở khóa';
      el('rescuePoolNote').textContent = !gate.unlocked
        ? 'Hoàn thành HSK 1 hoặc trọn một chuyên đề để mở game ôn tập.' + (nearest ? ' Chuyên đề “' + nearest.title + '”: ' + nearest.done + '/' + nearest.total + ' bài đã xong.' : ' Vào lộ trình để bắt đầu một chuyên đề.')
        : enough ? 'Ôn “' + scope.title + '”. Mọi câu hỏi và đáp án chỉ dùng ' + pool.length + ' từ của phần này. Vượt đủ 8 chướng ngại rồi đến lâu đài · 3 tim.'
          : 'Phần đã chọn chưa có đủ hai nghĩa khác nhau để tạo câu hỏi. Chọn một chuyên đề đã hoàn thành khác hoặc học tiếp.';
      el('rescueWordPreview').textContent = pool.slice(0, 8).map(word => word.hanzi).join('  ·  ');
      el('rescueWordPreview').hidden = !pool.length;
      el('rescueStart').disabled = !enough || !artReady;
      el('rescueStart').textContent = !gate.unlocked ? 'Hoàn thành chuyên đề để mở' : artFailed ? 'Chưa tải được nhân vật' : !artReady ? 'Nhân vật đang chuẩn bị…' : 'Vào bản đồ giải cứu →';
      el('rescueLearn').hidden = enough; el('rescueRetryArt').hidden = !artFailed;
      setCharacters();
    }
    function showLobby({ focus = false } = {}) {
      closeRun(); host.dataset.phase = 'ready';
      for (const id of ['rescuePlay', 'rescueSummary', 'rescueOverlay', 'rescuePause', 'rescueControls', 'rescueWalk', 'rescueFeedback']) el(id).hidden = true;
      el('rescueLobby').hidden = false;
      el('rescueHearts').textContent = '♥ ♥ ♥'; el('rescueHearts').setAttribute('aria-label', '3 tim');
      el('rescueRoute').textContent = '0 / 8'; el('rescueScore').textContent = '0';
      const preview = Platformer.create({ viewportWidth: width() }).snapshot();
      buildWorld(preview.world); drawWorld(preview); renderLobby();
      el('rescueSceneHint').textContent = 'Giữ ← → để di chuyển. Trả lời đúng để nhảy qua hố và quái.';
      if (focus) (el('rescueStart').disabled ? el('rescueLearn') : el('rescueStart')).focus({ preventScroll: true });
    }
    function wantsFrame(snapshot) {
      return ['question', 'jump', 'fall'].includes(snapshot.phase) || snapshot.phase === 'walk' && direction() !== 0;
    }
    function scheduleFrame() {
      if (raf !== null || !active || blocked || !engine || !wantsFrame(engine.snapshot())) return;
      const token = generation;
      raf = win.requestAnimationFrame(now => {
        raf = null;
        if (token !== generation || !active || blocked || !engine) return;
        if (pulseDirection && now >= pulseUntil) { pulseDirection = pulseUntil = 0; engine.setMove(direction(), now); markInput(); }
        const snapshot = engine.tick(now); render(snapshot);
        if (wantsFrame(snapshot)) scheduleFrame();
      });
    }
    function applyMovement() {
      markInput();
      if (!active || blocked || !engine || engine.snapshot().phase !== 'walk') return;
      render(engine.setMove(direction(), clock()));
      if (!direction() && engine?.snapshot().phase === 'walk') cancelFrame();
      else scheduleFrame();
    }
    function requestJump() {
      if (!active || blocked || !engine || engine.snapshot().phase !== 'walk') return;
      const snapshot = engine.requestJump(clock()); render(snapshot); scheduleFrame();
      if (snapshot.phase === 'walk') announce('Đi gần cờ của chướng ngại để mở câu hỏi.');
    }
    function choose(index) {
      if (!active || blocked || !engine || engine.snapshot().phase !== 'question') return;
      render(engine.answer(index, clock())); scheduleFrame();
    }
    function start() {
      if (!active || blocked || !artReady) return;
      closeRun();
      lesson = Learning.createRun(store, content, { scope: selectedScope, count: QUESTION_BUDGET });
      if (lesson.questions.length !== QUESTION_BUDGET) { showLobby(); return; }
      const token = generation;
      engine = Platformer.create({ questions: lesson.questions, durationMs: PACES[el('rescuePace').value] ?? PACES.normal,
        lives: 3, viewportWidth: width(), onAnswer(result) {
          if (token !== generation || !active || !lesson || identity !== identityKey()) return;
          const recorded = lesson.answer(result.index, result.timedOut ? null : lesson.questions[result.index].options[result.optionIndex], { timedOut: result.timedOut, responseMs: result.responseMs });
          if (!recorded.accepted && token === generation) { showLobby(); announce('Tiến độ vừa thay đổi. Hãy bắt đầu một lượt mới với chuyên đề đã hoàn thành.'); }
        },
      });
      buildWorld(engine.snapshot().world);
      el('rescueLobby').hidden = true; el('rescueSummary').hidden = true; el('rescueOverlay').hidden = true;
      el('rescuePause').hidden = false;
      host.scrollIntoView({ block: 'start', behavior: 'auto' });
      render(engine.start(clock())); focusStage(); scheduleFrame();
    }
    function showQuestion(snapshot) {
      clearInput();
      const q = snapshot.question, token = generation, questionIndex = snapshot.index;
      if (!lesson.begin(questionIndex)) { showLobby(); announce('Phần ôn đã thay đổi. Hãy chọn lại chuyên đề.'); return; }
      el('rescueQuestion').textContent = q.hanzi;
      el('rescueQuestionLabel').textContent = 'Chọn nghĩa đúng để nhảy';
      el('rescueObstacleLabel').textContent = OBSTACLE_NAMES[snapshot.obstacle];
      const answers = el('rescueAnswers'); answers.replaceChildren();
      q.options.forEach((option, index) => {
        const node = button('', () => { if (token === generation && engine?.snapshot().index === questionIndex) choose(index); }, answers, 'rescue-answer');
        text('kbd', String(index + 1), node); text('span', option, node);
      });
      el('rescueFeedback').hidden = true; el('rescueNext').hidden = true;
      el('rescueSceneHint').textContent = 'Chọn đúng nghĩa để nhảy qua ' + (snapshot.obstacle === 'gap' ? 'hố!' : snapshot.obstacle === 'block' ? 'khối chắn!' : 'quái!');
      announce('Chướng ngại ' + (snapshot.obstacleIndex + 1) + '/' + snapshot.obstacleCount + '. ' + q.hanzi + '. Chọn nghĩa đúng để nhảy. ' + (snapshot.durationMs ? 'Bạn có ' + snapshot.durationMs / 1000 + ' giây.' : 'Không giới hạn thời gian.'));
      el('rescueQuestion').focus({ preventScroll: true });
    }
    function showFeedback(snapshot) {
      clearInput();
      const q = snapshot.question;
      el('rescueFeedback').hidden = false;
      el('rescueFeedbackTitle').textContent = snapshot.lastResult.timedOut ? 'Chậm một nhịp — quay lại cờ nhé!' : 'Chưa đúng rồi. Mình nhớ lại từ này nhé!';
      el('rescueFeedbackWord').textContent = q.hanzi + ' · ' + q.pinyin;
      el('rescueFeedbackMeaning').textContent = q.vi;
      el('rescueFeedbackNote').textContent = snapshot.lastResult.timedOut
        ? 'Hết giờ chỉ mất tim trong game. Quay về cờ rồi trả lời câu tiếp theo để vượt chướng ngại này.'
        : 'Từ này được ghi lại để ôn thêm. Quay về cờ rồi thử vượt chính chướng ngại này bằng câu tiếp theo.';
      el('rescueNext').hidden = false; el('rescueNext').textContent = 'Quay lại checkpoint →';
      announce(el('rescueFeedbackTitle').textContent + ' ' + q.explain);
      el('rescueNext').focus({ preventScroll: true });
    }
    function showSummary(snapshot) {
      clearInput(); cancelFrame();
      const result = lesson.summary(), won = snapshot.phase === 'won', summary = el('rescueSummary');
      el('rescuePause').hidden = true; el('rescueControls').hidden = true; el('rescueWalk').hidden = true; el('rescuePlay').hidden = true; summary.hidden = false;
      summary.replaceChildren();
      const heading = text('h3', won ? 'Đã cứu được ' + NAMES[friend()] + '!' : 'Nghỉ một nhịp, rồi giải cứu tiếp!', summary); heading.tabIndex = -1;
      text('p', won ? NAMES[avatar] + ' đã vượt đủ 8 chướng ngại và đến lâu đài. Hai người bạn đã đoàn tụ!' : 'Bạn đã vượt ' + snapshot.cleared + '/' + snapshot.obstacleCount + ' chướng ngại. Ôn lại các từ dưới đây rồi thử hành trình mới.', summary, 'rescue-summary-lead');
      const stats = text('div', '', summary, 'rescue-summary-stats');
      for (const [value, label] of [[snapshot.correct + '/' + result.answered, 'trả lời đúng'], [snapshot.score, 'điểm game'], ['+' + result.xp, 'XP học tập']]) {
        const cell = text('div', '', stats); text('strong', String(value), cell); text('span', label, cell);
      }
      if (result.mistakes.length) {
        const review = text('div', '', summary, 'rescue-review-words'); text('h4', 'Những từ cần nhớ lại', review);
        const seen = new Set();
        for (const q of result.mistakes) {
          if (seen.has(q.itemId)) continue; seen.add(q.itemId);
          const row = text('div', '', review, 'rescue-review-word');
          const word = text('strong', q.hanzi, row); word.lang = 'zh-Hans';
          text('span', q.pinyin, row, 'rescue-pinyin'); text('span', q.vi, row);
        }
      }
      text('p', 'Điểm game tách riêng với XP học tập. Từ lặp hoặc chơi lại trước hạn không cộng XP lặp; hết giờ không bị ghi thành bằng chứng quên từ.', summary, 'rescue-summary-note');
      const actions = text('div', '', summary, 'rescue-summary-actions');
      button('Chơi lại →', start, actions, 'rescue-primary');
      button('Đổi nhân vật / chuyên đề', () => showLobby({ focus: true }), actions, 'rescue-secondary');
      el('rescueSceneHint').textContent = won ? NAMES[avatar] + ' + ' + NAMES[friend()] + ' · Cùng nhau trở về!' : 'Lượt sau mình sẽ tiến xa hơn!';
      el('rescueFriendLabel').textContent = won ? 'Đã giải cứu ' + NAMES[friend()] + '!' : NAMES[friend()] + ' vẫn đang chờ!';
      announce(heading.textContent + ' ' + snapshot.cleared + ' chướng ngại, ' + result.xp + ' XP.'); heading.focus({ preventScroll: true });
    }
    function render(snapshot) {
      if (!active || blocked || !engine) return;
      const state = snapshot.phase, key = state + '/' + snapshot.index + '/' + snapshot.cleared;
      host.dataset.phase = state; host.dataset.obstacle = snapshot.obstacle || 'finish';
      el('rescueControls').hidden = ['won', 'lost'].includes(state);
      el('rescueWalk').hidden = state !== 'walk';
      el('rescuePlay').hidden = !['question', 'jump', 'fall', 'feedback', 'paused'].includes(state);
      el('rescueLeft').disabled = el('rescueRight').disabled = state !== 'walk';
      el('rescueJump').disabled = state !== 'walk' || !snapshot.canJump;
      el('rescueJump').textContent = snapshot.cleared === snapshot.obstacleCount ? '→ Đi đến lâu đài' : '↑ Câu hỏi để nhảy';
      if (state === 'walk') {
        el('rescueWalkNote').textContent = snapshot.cleared === snapshot.obstacleCount
          ? 'Đã vượt đủ 8 chướng ngại! Đi tiếp sang phải đến lâu đài để giải cứu ' + NAMES[friend()] + '.'
          : snapshot.nearObstacle ? 'Đã tới vùng nhảy. Bấm ↑ / Space hoặc đi thêm để mở câu hỏi.'
            : 'Giữ ← → hoặc các nút mũi tên để đi. Tới cờ tiếp theo sẽ có câu hỏi giúp bạn nhảy.';
        el('rescueSceneHint').textContent = snapshot.cleared === snapshot.obstacleCount ? 'Lâu đài ở phía trước — đi tiếp nào!' : snapshot.nearObstacle ? '↑ / Space: trả lời để nhảy!' : '← → Di chuyển · Tìm cờ của chướng ngại tiếp theo';
      }
      if (lastKey !== key) {
        const wasPaused = lastKey.startsWith('paused/'); lastKey = key;
        el('rescueHearts').textContent = '♥ '.repeat(snapshot.lives).trim() + (snapshot.lives < 3 ? ' ' + '♡ '.repeat(3 - snapshot.lives).trim() : '');
        el('rescueHearts').setAttribute('aria-label', snapshot.lives + ' tim còn lại');
        el('rescueRoute').textContent = snapshot.cleared + ' / ' + snapshot.obstacleCount;
        el('rescueScore').textContent = String(snapshot.score);
        el('rescueOverlay').hidden = state !== 'paused';
        el('rescuePause').textContent = state === 'paused' ? 'Tiếp tục' : 'Tạm dừng';
        el('rescuePause').setAttribute('aria-pressed', String(state === 'paused'));
        if (state === 'question' && !wasPaused) showQuestion(snapshot);
        if (!engine) return;
        if (state === 'jump' || state === 'fall') {
          el('rescueAnswers').querySelectorAll('button').forEach(node => { node.disabled = true; });
          if (state === 'jump') { el('rescueSceneHint').textContent = 'Đúng rồi — nhảy qua nào!'; announce(snapshot.question.hanzi + ' · ' + snapshot.question.vi + '. Nhảy qua chướng ngại!'); }
        }
        if (state === 'feedback' && !wasPaused) showFeedback(snapshot);
        if (state === 'walk' && !wasPaused) { focusStage(); announce(el('rescueWalkNote').textContent); }
        if (state === 'paused') { clearInput(false); announce('Đã tạm dừng. Nhân vật và đồng hồ đứng yên.'); el('rescueResume').focus({ preventScroll: true }); }
        if (state === 'won' || state === 'lost') showSummary(snapshot);
      }
      if (!engine) return;
      drawWorld(snapshot);
      const remaining = snapshot.remainingMs;
      el('rescueTime').textContent = remaining === null ? 'Không tính giờ' : (Math.max(0, remaining) / 1000).toFixed(1) + 's';
      el('rescueTimeFill').style.transform = 'scaleX(' + (remaining === null || state !== 'question' ? 1 : remaining / snapshot.durationMs) + ')';
      el('rescueTimer').classList.toggle('is-urgent', remaining !== null && state === 'question' && remaining < 3000);
      el('rescueAnswers').inert = state !== 'question';
    }
    function togglePause() {
      if (!active || blocked || !engine || ['won', 'lost'].includes(engine.snapshot().phase)) return;
      const paused = engine.snapshot().phase === 'paused'; clearInput(false);
      if (paused) { render(engine.resume(clock())); if (engine?.snapshot().phase === 'walk') focusStage(); scheduleFrame(); }
      else { render(engine.pause(clock())); cancelFrame(); }
    }
    function autoPause() {
      if (!active || blocked || !engine) { clearInput(false); return; }
      clearInput(false); render(engine.pause(clock())); cancelFrame();
    }
    host.querySelectorAll('[data-rescue-avatar]').forEach(node => { node.onclick = () => { if (!engine) { avatar = node.dataset.rescueAvatar; setCharacters(); } }; });
    el('rescueLevel').onchange = () => { selectedScope = el('rescueLevel').value; renderLobby(); };
    el('rescueStart').onclick = start; el('rescueLearn').onclick = () => { if (typeof onLearn === 'function') onLearn(); };
    el('rescueRetryArt').onclick = () => { prepareArt(); renderLobby(); };
    el('rescuePause').onclick = togglePause; el('rescueResume').onclick = togglePause;
    el('rescueExit').onclick = () => showLobby({ focus: true });
    el('rescueNext').onclick = () => { if (!active || blocked || !engine) return; render(engine.next(clock())); scheduleFrame(); };
    el('rescueJump').onclick = requestJump;
    for (const [id, move] of [['rescueLeft', -1], ['rescueRight', 1]]) {
      const node = el(id);
      node.addEventListener('pointerdown', event => {
        if (!active || blocked || !engine || engine.snapshot().phase !== 'walk' || event.button > 0) return;
        event.preventDefault(); node.focus({ preventScroll: true });
        const pointerId = event.pointerId ?? 0;
        pointers.set(pointerId, { direction: move, node });
        try { node.setPointerCapture?.(pointerId); } catch (_) { /* Synthetic pointer or cancelled contact. */ }
        applyMovement();
      });
      const release = event => { if (pointers.delete(event.pointerId ?? 0)) applyMovement(); };
      node.addEventListener('pointerup', release); node.addEventListener('pointercancel', release); node.addEventListener('lostpointercapture', release);
      node.onclick = event => {
        if (event?.detail || !active || blocked || !engine || engine.snapshot().phase !== 'walk') return;
        pulseDirection = move; pulseUntil = clock() + 180; applyMovement();
      };
    }
    doc.addEventListener('keydown', event => {
      if (!active || blocked || !engine || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.target?.closest?.('input, textarea, select, [contenteditable="true"]') || host.contains && !host.contains(event.target)) return;
      if (['Escape', 'p', 'P'].includes(event.key)) { if (!event.repeat) { event.preventDefault(); togglePause(); } return; }
      if (['ArrowLeft', 'ArrowRight'].includes(event.key)) {
        if (engine.snapshot().phase !== 'walk') return;
        event.preventDefault(); if (event.repeat && !keys.has(event.key)) return;
        keys.add(event.key); applyMovement();
      } else if (event.key === 'ArrowUp' || event.key === ' ' || event.key === 'Spacebar') {
        if ((event.key === ' ' || event.key === 'Spacebar') && event.target?.closest?.('button, a')) return;
        if (!event.repeat && engine.snapshot().phase === 'walk') { event.preventDefault(); requestJump(); }
      } else if (/^[1-3]$/.test(event.key) && !event.repeat && engine.snapshot().phase === 'question') {
        event.preventDefault(); choose(Number(event.key) - 1);
      }
    });
    doc.addEventListener('keyup', event => { if (keys.delete(event.key)) applyMovement(); });
    doc.addEventListener('visibilitychange', () => { if (doc.hidden) autoPause(); });
    win.addEventListener?.('blur', autoPause);
    win.addEventListener?.('resize', () => { if (active && !blocked && engine) render(engine.resize(width())); });
    return {
      enter() { active = true; blocked = false; identity = identityKey(); if (!artRequest) prepareArt(); showLobby(); },
      leave() { active = blocked = false; closeRun(); },
      suspend() { if (active && engine) { clearInput(false); render(engine.pause(clock())); cancelFrame(); } blocked = true; },
      release() { blocked = false; if (active && engine) render(engine.resize(width())); },
      sync() {
        if (!active) return;
        if (identity !== identityKey()) { identity = identityKey(); avatar = 'blu'; selectedScope = ''; showLobby(); }
        else if (engine && !Learning.gate(content, store.state).scopes.some(scope => scope.id === selectedScope)) { showLobby(); announce('Chuyên đề vừa thay đổi. Hãy chọn phần đã học xong để chơi.'); }
        else if (!engine) renderLobby();
      },
    };
  }
  return { mount, PACES };
});
