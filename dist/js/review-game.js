(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Buzz.ReviewGame = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  // In each exchange the first answer advances the conversation. Shuffle for display.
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
  const stops = { talk: [1, 0], pairs: [3, 1], listen: [1, 2] };
  const directions = { left: [-1, 0], up: [0, -1], down: [0, 1], right: [1, 0] };
  function move([x,y], dir) {
    const [dx,dy] = directions[dir];
    return [Math.max(0,Math.min(4,x+dx)),Math.max(0,Math.min(2,y+dy))];
  }
  function spot([x,y]) { return Object.keys(stops).find(key => stops[key][0] === x && stops[key][1] === y); }
  function shuffle(items) {
    const a = [...items];
    for (let i=a.length-1; i>0; i--) { const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; }
    return a;
  }
  function mount(doc, store, scenes, chapters, vocabulary, audio) {
    const el = id => doc.getElementById(id), host = el('reviewGame'), map = el('rgMap'), box = el('rgChallenge');
    let level = 1, avatar = 'bap', pos = [0,2], active = false, task = null, walking, identity;
    const scene = () => scenes[level-1], friend = () => avatar === 'bap' ? 'Blu' : 'Bắp';
    const stamps = () => store.state.gameStamps || {};
    const stopWalk = () => { clearInterval(walking); walking = null; };
    function place(node,[x,y]) { node.style.left = x*25+'%'; node.style.top = y*50+'%'; }
    function identityKey() { return JSON.stringify([store.state.owner,store.state.profile?.createdAt]); }
    function progress() {
      const marks = stamps(), count = Object.keys(stops).filter(k => marks[level+'/'+k]).length;
      for (const option of el('rgLevel').options) {
        const done = Object.keys(stops).filter(key => marks[option.value + '/' + key]).length;
        const label = 'HSK ' + option.value + (done ? ' · ' + done + '/3' : '');
        if (option.textContent !== label) option.textContent = label;
      }
      const labels = { talk: 'Gặp ' + friend(), pairs: 'Quầy ghép từ', listen: 'Trạm nghe' };
      el('rgProgress').textContent = count === 3 ? '✓ 3/3 nhiệm vụ · Đã hoàn thành phố này.' : count + '/3 nhiệm vụ';
      for (const [key, label] of Object.entries(labels)) {
        host.querySelector('[data-stop="' + key + '"]').textContent = (marks[level+'/'+key] ? '✓ ' : '') + label;
      }
    }
    function draw() {
      const player = el('rgPlayer'), near = spot(pos);
      map.style.setProperty('--rg-friend', `url("assets/${avatar==='bap'?'blu':'bap'}-avatar-128.webp")`);
      player.src = 'assets/'+avatar+'-avatar-128.webp'; player.alt = avatar === 'bap' ? 'Bắp' : 'Blu'; place(player,pos);
      host.querySelectorAll('[data-avatar]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.avatar===avatar)));
      el('rgMeet').hidden = !near || !!task;
      el('rgMeet').textContent = near === 'talk' ? 'Trò chuyện với '+friend() : near === 'listen' ? 'Vào trạm nghe' : 'Chơi nối từ';
      el('rgLocation').textContent = near === 'talk' ? 'Bạn đã gặp '+friend()+'.' : near === 'pairs' ? 'Bạn đang ở quầy ghép từ.' : near === 'listen' ? 'Bạn đang ở trạm nghe.' : 'Chạm một điểm hẹn để vào chơi, hoặc dùng các phím mũi tên để đi.';
      el('rgTitle').textContent = level === 1 ? 'Gọi đồ uống với ' + friend() : scene().scene;
      progress();
    }
    function closeTask() { if (task === 'listen') audio.stop(); task = null; el('rgTask').hidden = true; box.replaceChildren(); el('rgFeedback').textContent = ''; }
    function changeLevel(n) {
      stopWalk(); closeTask(); level = scenes.some(s=>s.level===n) ? n : 1; pos = [0,2];
      el('rgLevel').value = String(level);
      const art = chapters.find(c=>c.level===level)?.scene || 'neighborhood';
      map.style.backgroundImage = `url("assets/street/${art}-1120.webp")`;
      draw();
    }
    function walkTo(key) {
      stopWalk(); closeTask();
      const [x,y] = stops[key];
      function tick() {
        if (pos[0] !== x) pos = move(pos, pos[0]<x?'right':'left');
        else if (pos[1] !== y) pos = move(pos, pos[1]<y?'down':'up');
        draw();
        if (spot(pos) === key) { startEncounter(); }
      }
      walking = setInterval(tick,145); tick();
    }
    function step(dir) { stopWalk(); closeTask(); pos=move(pos,dir); draw(); }
    function button(text, fn, parent=box) {
      const b=doc.createElement('button'); b.type='button'; b.textContent=text; b.onclick=()=>fn(b); parent.appendChild(b); return b;
    }
    function finish(key) {
      store.stampGame(level,key); box.replaceChildren();
      el('rgFeedback').textContent = key==='talk'?'✓ Bạn đã hoàn thành cuộc trò chuyện.':'✓ Bạn đã nối đúng cả ba cặp từ.';
      progress(); el('rgBack').focus();
    }
    function conversation(round) {
      const [zh,vi,correct,other]=talks[level-1][round];
      box.replaceChildren();
      const question=doc.createElement('p'); question.lang='zh-Hans'; question.textContent=zh; box.appendChild(question);
      const gloss = doc.createElement('details');
      const summary = doc.createElement('summary'); summary.textContent = 'Xem nghĩa tiếng Việt';
      gloss.append(summary, vi); box.appendChild(gloss);
      const row=doc.createElement('div'); row.className='rg-answers'; box.appendChild(row);
      for(const reply of shuffle([correct,other])) button(reply,b=>{
        if(reply!==correct){ b.disabled=true; el('rgFeedback').textContent='Câu trả lời chưa đúng ý người hỏi. Thử câu còn lại nhé.'; row.querySelector('button:not(:disabled)').focus(); return; }
        if(round===1) return finish('talk');
        conversation(1); el('rgFeedback').textContent='Đúng ý rồi. Hãy đáp lại câu tiếp theo.'; el('rgTaskTitle').focus();
      },row).lang='zh-Hans';
    }
    function matching() {
      const words=scene().words, matched=new Set(), left=new Map(), right=new Map();
      let selected=null;
      const grid=doc.createElement('div'); grid.className='rg-pairs'; box.appendChild(grid);
      const cols=[doc.createElement('div'),doc.createElement('div')]; grid.append(...cols);
      for(const w of shuffle(words)) {
        const b=button(w.hanzi,()=>{
          selected=w; for(const [word,node] of left) node.setAttribute('aria-pressed',String(word===w));
          el('rgFeedback').textContent='Chọn nghĩa của '+w.hanzi+'.';
        },cols[0]); b.lang='zh-Hans'; b.setAttribute('aria-pressed','false'); left.set(w,b);
      }
      for(const w of shuffle(words)) right.set(w,button(w.vi,()=>{
        if(!selected){ el('rgFeedback').textContent='Chọn một chữ Hán bên trái trước.'; return; }
        if(selected!==w){ el('rgFeedback').textContent='Hai ô chưa cùng nghĩa. Hãy thử lại.'; return; }
        matched.add(w); left.get(w).disabled=right.get(w).disabled=true; left.get(w).setAttribute('aria-pressed','false'); selected=null;
        if(matched.size===words.length) return finish('pairs');
        el('rgFeedback').textContent=`✓ ${w.hanzi} · ${w.pinyin} · ${w.vi}. ${matched.size}/${words.length} cặp.`;
        cols[0].querySelector('button:not(:disabled)').focus();
      },cols[1]));
    }
    function listening() {
      const words = shuffle(scene().words.map(word => vocabulary.get('recall-' + word.hanzi)));
      function round(index) {
        box.replaceChildren();
        el('rgFeedback').textContent = '';
        const word = words[index];
        const prompt = doc.createElement('p');
        prompt.textContent = 'Câu ' + (index + 1) + '/3 · Nghe rồi chọn nghĩa của cả câu.';
        box.appendChild(prompt);
        const play = button('Nghe câu', async () => {
          play.disabled = true;
          const played = await audio.play(word.audio, 0.9, { wait: true });
          if (!play.isConnected) return;
          play.disabled = false;
          if (!played) {
            el('rgFeedback').textContent = 'Âm thanh chưa phát hết. Bấm nghe lại để tiếp tục.';
            return;
          }
          play.textContent = 'Nghe lại';
          choices.hidden = false;
          el('rgFeedback').textContent = '';
        });
        const choices = doc.createElement('div');
        choices.className = 'rg-answers';
        choices.hidden = true;
        box.appendChild(choices);
        for (const choice of shuffle(words)) {
          button(choice.translation, option => {
            if (choice !== word) {
              option.disabled = true;
              el('rgFeedback').textContent = 'Chưa đúng nghĩa câu. Bạn có thể nghe lại.';
              return;
            }
            play.remove();
            audio.stop();
            choices.remove();
            prompt.lang = 'zh-Hans';
            prompt.textContent = word.model;
            el('rgFeedback').textContent = word.translation;
            if (index === words.length - 1) {
              store.stampGame(level, 'listen');
              el('rgFeedback').textContent = word.translation + ' ✓ Bạn đã nghe và hiểu cả ba câu.';
              el('rgBack').focus();
            } else {
              button('Nghe câu tiếp theo', () => round(index + 1)).focus();
            }
          }, choices);
        }
        play.focus();
      }
      round(0);
    }
    for(const s of scenes){ const o=doc.createElement('option'); o.value=s.level; o.textContent='HSK '+s.level; el('rgLevel').appendChild(o); }
    host.querySelectorAll('[data-stop]').forEach(b=>{ place(b,stops[b.dataset.stop]); b.onclick=()=>walkTo(b.dataset.stop); });
    host.querySelectorAll('[data-step]').forEach(b=>{ b.onclick=()=>step(b.dataset.step); });
    host.querySelectorAll('[data-avatar]').forEach(b=>{ b.onclick=()=>{ stopWalk(); closeTask(); avatar=b.dataset.avatar; draw(); }; });
    el('rgLevel').onchange=()=>changeLevel(Number(el('rgLevel').value));
    map.onkeydown = e => {
      if (e.target === map && e.key === 'Enter' && spot(pos)) { e.preventDefault(); startEncounter(); return; }
      const dir = e.key.startsWith('Arrow') && e.key.slice(5).toLowerCase();
      if (directions[dir]) { e.preventDefault(); step(dir); }
    };
    function startEncounter() {
      const key = spot(pos);
      if (!key || task) return;
      stopWalk();
      task = key;
      el('rgMeet').hidden = true;
      el('rgTask').hidden = false;
      const titles = { talk: 'Trò chuyện với ' + friend(), pairs: 'Nối chữ Hán với nghĩa Việt', listen: 'Nghe câu trong phố' };
      el('rgTaskTitle').textContent = titles[key];
      if (key === 'talk') conversation(0);
      if (key === 'pairs') matching();
      if (key === 'listen') listening();
      else el('rgTaskTitle').focus();
    }
    el('rgMeet').onclick = startEncounter;
    el('rgBack').onclick=()=>{ closeTask(); draw(); el('rgMeet').focus(); };
    return {
      enter(n){ active=true; identity=identityKey(); changeLevel(Number(n)); },
      leave(){ active=false; stopWalk(); closeTask(); },
      sync(){ if(!active) return; if(identity!==identityKey()){ identity=identityKey(); avatar='bap'; changeLevel(Number(store.state.profile?.hskLevel)); } else progress(); },
    };
  }
  return { talks, move, spot, mount };
});
