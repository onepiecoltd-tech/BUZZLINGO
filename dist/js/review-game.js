(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./review-learning.js'));
  else root.Buzz.ReviewGame = factory(root.Buzz.ReviewLearning);
})(typeof self !== 'undefined' ? self : this, function (learning) {
  'use strict';
  const talks = learning.talks;
  const stops = { talk: [1, 0], pairs: [3, 1], listen: [1, 2] };
  const directions = { left: [-1, 0], up: [0, -1], down: [0, 1], right: [1, 0] };
  function move([x, y], dir) {
    const [dx, dy] = directions[dir];
    return [Math.max(0, Math.min(4, x + dx)), Math.max(0, Math.min(2, y + dy))];
  }
  function spot([x, y]) { return Object.keys(stops).find(key => stops[key][0] === x && stops[key][1] === y); }
  const shuffle = learning.shuffle;
  function mount(doc, store, scenes, chapters, vocabulary, audio, { onPractice } = {}) {
    const el = id => doc.getElementById(id), host = el('reviewGame'), map = el('rgMap'), box = el('rgChallenge');
    let level = 1, avatar = 'bap', pos = [0, 2], active = false, task = null, walking, identity, encounter = null, generation = 0;
    const scene = () => scenes[level - 1], friend = () => avatar === 'bap' ? 'Blu' : 'Bắp';
    const stamps = () => store.state.gameStamps || {};
    const stopWalk = () => { clearInterval(walking); walking = null; };
    const text = (tag, value, parent = box, className) => {
      const node = doc.createElement(tag); node.textContent = value;
      if (className) node.className = className;
      parent.appendChild(node); return node;
    };
    function button(label, fn, parent = box) {
      const node = text('button', label, parent); node.type = 'button'; node.onclick = () => fn(node); return node;
    }
    function place(node, [x, y]) { node.style.left = x * 25 + '%'; node.style.top = y * 50 + '%'; }
    function identityKey() { return JSON.stringify([store.state.owner, store.state.profile?.createdAt]); }
    function progress() {
      const marks = stamps(), count = Object.keys(stops).filter(key => marks[level + '/' + key]).length;
      for (const option of el('rgLevel').options) {
        const done = Object.keys(stops).filter(key => marks[option.value + '/' + key]).length;
        const label = 'HSK ' + option.value + (done ? ' · ' + done + '/3' : '');
        if (option.textContent !== label) option.textContent = label;
      }
      const labels = { talk: 'Gặp ' + friend(), pairs: 'Quầy ghép từ', listen: 'Trạm nghe' };
      el('rgProgress').textContent = count === 3 ? '✓ Đã ghé đủ 3/3 điểm luyện.' : count + '/3 điểm đã luyện';
      for (const [key, label] of Object.entries(labels)) {
        host.querySelector('[data-stop="' + key + '"]').textContent = (marks[level + '/' + key] ? '✓ ' : '') + label;
      }
    }
    function draw() {
      const player = el('rgPlayer'), near = spot(pos);
      map.style.setProperty('--rg-friend', `url("assets/${avatar === 'bap' ? 'blu' : 'bap'}-avatar-128.webp")`);
      player.src = 'assets/' + avatar + '-avatar-128.webp'; player.alt = avatar === 'bap' ? 'Bắp' : 'Blu'; place(player, pos);
      host.querySelectorAll('[data-avatar]').forEach(node => node.setAttribute('aria-pressed', String(node.dataset.avatar === avatar)));
      host.querySelectorAll('[data-step]').forEach(node => { node.disabled = !!task; });
      el('rgMeet').hidden = !near || !!task;
      el('rgMeet').textContent = near === 'talk' ? 'Trò chuyện với ' + friend() : near === 'listen' ? 'Vào trạm nghe' : 'Chơi nối từ';
      el('rgLocation').textContent = near === 'talk' ? 'Bạn đã gặp ' + friend() + '.' : near === 'pairs' ? 'Bạn đang ở quầy ghép từ.' : near === 'listen' ? 'Bạn đang ở trạm nghe.' : 'Chạm một điểm hẹn để vào chơi, hoặc dùng các phím mũi tên để đi.';
      el('rgTitle').textContent = level === 1 ? 'Gọi đồ uống với ' + friend() : scene().scene;
      progress();
    }
    function closeTask() {
      generation++;
      if (task === 'listen') audio.stop();
      encounter?.close(); encounter = null; task = null;
      el('rgTask').hidden = true; box.replaceChildren(); el('rgFeedback').textContent = '';
      host.querySelectorAll('[data-step]').forEach(node => { node.disabled = false; });
    }
    function changeLevel(n) {
      stopWalk(); closeTask(); level = scenes.some(value => value.level === n) ? n : 1; pos = [0, 2];
      el('rgLevel').value = String(level);
      const art = chapters.find(chapter => chapter.level === level)?.scene || 'neighborhood';
      map.style.backgroundImage = `url("assets/street/${art}-1120.webp")`;
      draw();
    }
    function walkTo(key) {
      stopWalk(); closeTask();
      const [x, y] = stops[key];
      function tick() {
        if (pos[0] !== x) pos = move(pos, pos[0] < x ? 'right' : 'left');
        else if (pos[1] !== y) pos = move(pos, pos[1] < y ? 'down' : 'up');
        draw();
        if (spot(pos) === key) startEncounter();
      }
      walking = setInterval(tick, 145); tick();
    }
    function step(dir) {
      if (task) return;
      stopWalk(); pos = move(pos, dir); draw();
    }
    function finish(key) {
      const result = encounter.summary();
      if (!result.complete) return;
      if (result.canStamp) store.stampGame(level, key);
      box.replaceChildren(); el('rgFeedback').textContent = '';
      const panel = doc.createElement('section'); panel.className = 'rg-summary'; box.appendChild(panel);
      const title = text('h4', result.transcriptIds.length ? 'Đã luyện với câu mẫu' : 'Đã hoàn thành lượt luyện', panel);
      title.tabIndex = -1;
      const stats = doc.createElement('div'); stats.className = 'rg-summary-stats'; panel.appendChild(stats);
      for (const [value, label] of [[result.firstCorrect + '/' + result.total, 'tự trả lời đúng lần đầu'], [String(result.hints), 'mục có gợi ý'], ['+' + result.xp, 'XP nhận được']]) {
        const cell = doc.createElement('p'); stats.appendChild(cell); text('strong', value, cell); text('span', label, cell);
      }
      if (result.transcriptIds.length) text('p', 'Bạn đã mở câu mẫu để đọc. Những câu này không tính điểm nghe và chưa nhận dấu trạm nghe. Có thể quay lại nghe vào một lượt khác.', panel, 'rg-summary-note');
      if (result.scheduledIds.length) text('p', result.scheduledIds.length + ' mục cần luyện thêm đã được thêm vào lịch ôn.', panel, 'rg-summary-note');
      if (result.firstCorrect === result.total && !result.xp) text('p', 'Các mục này chưa đến hạn ôn. Luyện lại vẫn hữu ích, nhưng không cộng thêm XP.', panel, 'rg-summary-note');
      if (result.needsReviewIds.length) {
        const details = doc.createElement('details'); details.className = 'rg-summary-review'; details.open = true; panel.appendChild(details);
        text('summary', result.needsReviewIds.length + ' mục cần luyện thêm', details);
        const list = doc.createElement('ul'); details.appendChild(list);
        for (const id of result.needsReviewIds) text('li', learning.get(id).explain, list);
        if (typeof onPractice === 'function') {
          const actions = doc.createElement('div'); actions.className = 'rg-summary-actions'; panel.appendChild(actions);
          button('Luyện lại các mục này', () => {
            const ids = [...result.needsReviewIds]; closeTask(); draw(); onPractice(ids);
          }, actions).className = 'primary';
        }
      } else text('p', 'Lịch ôn đã ghi nhận các câu trả lời. Bạn có thể ghé điểm tiếp theo.', panel, 'rg-summary-note');
      progress(); title.focus();
    }
    function conversation(round) {
      const item = encounter.items[round];
      box.replaceChildren(); encounter.begin(item.id);
      const question = text('p', item.hanzi); question.lang = 'zh-Hans';
      const gloss = doc.createElement('details');
      text('summary', 'Xem nghĩa tiếng Việt', gloss); text('p', item.vi, gloss); box.appendChild(gloss);
      gloss.ontoggle = () => { if (gloss.open) encounter?.markHint(item.id); };
      const row = doc.createElement('div'); row.className = 'rg-answers'; box.appendChild(row);
      for (const reply of shuffle(item.options)) button(reply, node => {
        if (gloss.open) encounter.markHint(item.id);
        const result = encounter.answer(item.id, reply);
        if (!result.accepted) return;
        if (!result.correct) {
          node.disabled = true;
          el('rgFeedback').textContent = 'Chưa đúng ý người hỏi. ' + item.explain + ' Hãy chọn lại để nối tiếp câu chuyện.';
          row.querySelector('button:not(:disabled)')?.focus(); return;
        }
        row.querySelectorAll('button').forEach(choice => { choice.disabled = true; });
        if (round === encounter.items.length - 1) { finish('talk'); return; }
        el('rgFeedback').textContent = (result.retry || result.hintLevel ? 'Bạn đã sửa được câu này. ' : 'Đúng ý rồi. ') + item.explain;
        button('Câu tiếp theo', () => {
          conversation(round + 1); el('rgFeedback').textContent = ''; el('rgTaskTitle').focus();
        }).focus();
      }, row).lang = 'zh-Hans';
    }
    function matching() {
      const words = encounter.items, left = new Map(), right = new Map();
      let selected = null;
      const grid = doc.createElement('div'); grid.className = 'rg-pairs'; box.appendChild(grid);
      const cols = [doc.createElement('div'), doc.createElement('div')]; grid.append(...cols);
      for (const word of words) {
        const node = button(word.hanzi, () => {
          selected = word;
          for (const [item, choice] of left) choice.setAttribute('aria-pressed', String(item === word));
          hint.disabled = false;
          el('rgFeedback').textContent = 'Chọn nghĩa của ' + word.hanzi + '.';
        }, cols[0]);
        node.lang = 'zh-Hans'; node.setAttribute('aria-pressed', 'false'); left.set(word, node);
      }
      for (const word of shuffle(words)) right.set(word, button(word.correct, () => {
        if (!selected) { el('rgFeedback').textContent = 'Chọn một chữ Hán bên trái trước.'; return; }
        const result = encounter.answer(selected.id, word.correct);
        if (!result.accepted) return;
        if (!result.correct) {
          el('rgFeedback').textContent = 'Hai ô chưa cùng nghĩa. ' + selected.explain + ' Thử ghép lại nhé.';
          return;
        }
        const matched = selected;
        left.get(matched).disabled = right.get(matched).disabled = true;
        left.get(matched).setAttribute('aria-pressed', 'false'); selected = null; hint.disabled = true;
        if (encounter.summary().complete) { finish('pairs'); return; }
        el('rgFeedback').textContent = '✓ ' + matched.explain;
        cols[0].querySelector('button:not(:disabled)')?.focus();
      }, cols[1]));
      const hint = button('Gợi ý cách đọc từ đang chọn', () => {
        if (!selected) return;
        encounter.markHint(selected.id); el('rgFeedback').textContent = selected.hint + ' Chọn nghĩa phù hợp nhé.';
      });
      hint.className = 'linkbtn'; hint.disabled = true;
      text('p', 'Lần chọn nghĩa đầu tiên của từng từ được ghi nhận. Sửa lại giúp luyện thêm, không cộng điểm lần đầu.', box, 'rg-learning-note');
    }
    function listening() {
      const session = encounter, words = session.items;
      function round(index) {
        generation++; const token = generation;
        box.replaceChildren(); el('rgFeedback').textContent = '';
        const word = words[index]; session.begin(word.id);
        let playVersion = 0, reading = false;
        const prompt = text('p', 'Câu ' + (index + 1) + '/3 · Nghe rồi chọn nghĩa của cả câu.');
        const controls = doc.createElement('div'); controls.className = 'rg-audio-controls'; box.appendChild(controls);
        const source = text('p', 'Nghe trọn câu để mở các đáp án. Có thể nghe lại tùy ý.', box, 'rg-learning-note');
        source.setAttribute('role', 'status');
        const live = () => token === generation && encounter === session && play.isConnected;
        async function playAt(rate) {
          const request = ++playVersion;
          play.disabled = slow.disabled = true; play.textContent = 'Đang phát…';
          let played = false, audioSource = '';
          try {
            played = await audio.play(word.audio, rate, { wait: true, onSource: value => { audioSource = value; } });
          } catch (_) { played = false; }
          finally {
            if (live() && request === playVersion) {
              play.disabled = slow.disabled = false; play.textContent = played ? 'Nghe lại' : 'Thử phát lại';
            }
          }
          if (!live() || request !== playVersion) return;
          if (!played) {
            source.textContent = 'Chưa phát được hết câu. Thử lại hoặc mở câu mẫu để luyện đọc; luyện đọc không tính điểm nghe.';
            return;
          }
          session.markHeard(word.id); choices.hidden = false;
          source.textContent = (audioSource === 'device' ? 'Đã phát giọng đọc của thiết bị.' : 'Đã phát âm thanh của bài.') + (reading ? ' Câu này vẫn được ghi nhận là đọc có hỗ trợ.' : ' Chọn nghĩa bạn vừa nghe.');
        }
        const play = button('Nghe câu', () => playAt(0.9), controls);
        const slow = button('Nghe chậm', () => playAt(0.7), controls);
        const transcript = text('p', word.model, box, 'rg-transcript'); transcript.lang = 'zh-Hans'; transcript.hidden = true;
        const fallback = button('Xem câu mẫu để đọc', node => {
          reading = true; playVersion++; audio.stop(); session.revealTranscript(word.id);
          transcript.hidden = false; choices.hidden = false; node.disabled = true;
          play.disabled = slow.disabled = false; play.textContent = 'Nghe câu';
          source.textContent = 'Đang đọc có hỗ trợ. Câu này không tính điểm nghe và không nhận dấu trạm nghe trong lượt này.';
        });
        fallback.className = 'linkbtn';
        const choices = doc.createElement('div'); choices.className = 'rg-answers'; choices.hidden = true; box.appendChild(choices);
        for (const choice of shuffle(word.options)) button(choice, option => {
          const result = session.answer(word.id, choice);
          if (!result.accepted) return;
          if (!result.correct) {
            option.disabled = true;
            el('rgFeedback').textContent = 'Chưa đúng nghĩa câu. ' + word.explain + ' Thử chọn lại nhé.';
            choices.querySelector('button:not(:disabled)')?.focus(); return;
          }
          playVersion++; audio.stop(); controls.remove(); fallback.remove(); transcript.remove(); source.remove(); choices.remove();
          prompt.lang = 'zh-Hans'; prompt.textContent = word.model;
          el('rgFeedback').textContent = word.translation;
          if (index === words.length - 1) finish('listen');
          else button('Nghe câu tiếp theo', () => round(index + 1)).focus();
        }, choices);
        play.focus();
      }
      round(0);
    }
    for (const value of scenes) {
      const option = doc.createElement('option'); option.value = value.level; option.textContent = 'HSK ' + value.level; el('rgLevel').appendChild(option);
    }
    host.querySelectorAll('[data-stop]').forEach(node => { place(node, stops[node.dataset.stop]); node.onclick = () => walkTo(node.dataset.stop); });
    host.querySelectorAll('[data-step]').forEach(node => { node.onclick = () => step(node.dataset.step); });
    host.querySelectorAll('[data-avatar]').forEach(node => { node.onclick = () => { stopWalk(); closeTask(); avatar = node.dataset.avatar; draw(); }; });
    el('rgLevel').onchange = () => changeLevel(Number(el('rgLevel').value));
    map.onkeydown = event => {
      if (task) return;
      if (event.target === map && event.key === 'Enter' && spot(pos)) { event.preventDefault(); startEncounter(); return; }
      const dir = event.key.startsWith('Arrow') && event.key.slice(5).toLowerCase();
      if (directions[dir]) { event.preventDefault(); step(dir); }
    };
    function startEncounter() {
      const key = spot(pos);
      if (!key || task) return;
      stopWalk(); task = key; encounter = learning.createEncounter(store, level, key);
      el('rgMeet').hidden = true; el('rgTask').hidden = false;
      host.querySelectorAll('[data-step]').forEach(node => { node.disabled = true; });
      const titles = { talk: 'Trò chuyện với ' + friend(), pairs: 'Nối chữ Hán với nghĩa Việt', listen: 'Nghe câu trong phố' };
      el('rgTaskTitle').textContent = titles[key];
      if (key === 'talk') conversation(0);
      if (key === 'pairs') matching();
      if (key === 'listen') listening();
      else el('rgTaskTitle').focus();
    }
    el('rgMeet').onclick = startEncounter;
    el('rgBack').onclick = () => { closeTask(); draw(); el('rgMeet').focus(); };
    return {
      enter(n) { active = true; identity = identityKey(); changeLevel(Number(n)); },
      leave() { active = false; stopWalk(); closeTask(); },
      sync() {
        if (!active) return;
        if (identity !== identityKey()) { identity = identityKey(); avatar = 'bap'; changeLevel(Number(store.state.profile?.hskLevel)); }
        else progress();
      },
    };
  }
  return { talks, move, spot, mount };
});
