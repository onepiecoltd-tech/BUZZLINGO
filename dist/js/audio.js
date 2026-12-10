/* BuzzLingo · phát âm Mandarin.
 * Ưu tiên file audio đã thu (assets/audio/*.mp3 khai báo trong spec.src); nếu không có thì dùng giọng zh-* của thiết bị.
 * Nếu thiết bị không phát được tiếng Trung, play() trả false và UI phải nói thật (không giả vờ đã phát).
 *
 * Xử lý riêng cho Safari iOS:
 * - getVoices() có thể rỗng lúc mở trang và sự kiện voiceschanged không bắn → đọc lại danh sách mỗi lần cần,
 *   và khi chưa biết danh sách giọng thì vẫn thử đọc với lang zh-CN, chờ onstart để biết có phát thật không.
 * - Bộ đọc có thể kẹt ở trạng thái "đang nói"/"tạm dừng" (sau khi app vào nền, sau ghi âm) → cancel, resume,
 *   rồi mới speak; speak ngay sau cancel có thể bị nuốt nên lùi một nhịp ngắn.
 * - Utterance phải được giữ tham chiếu, nếu không Safari có thể thu hồi giữa chừng và các lần đọc sau im lặng. */
(function () {
  'use strict';
  const hasTTS = typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
  let voices = [];
  let ready = false;
  let current = null; // giữ utterance đang đọc
  const waiters = [];

  function refresh() {
    if (!hasTTS) return;
    let v = [];
    try { v = speechSynthesis.getVoices() || []; } catch (e) { v = []; }
    if (v.length) voices = v;
    if (voices.length && !ready) { ready = true; waiters.splice(0).forEach((fn) => fn()); }
  }
  if (hasTTS) {
    refresh();
    if (speechSynthesis.addEventListener) speechSynthesis.addEventListener('voiceschanged', refresh);
    // quay lại từ nền: xoá hàng đợi có thể đang kẹt
    document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  }

  const zhVoice = () => {
    if (!voices.length) refresh();
    const lang = (v) => String(v.lang || '').replace(/_/g, '-');
    return voices.find((v) => /^zh-(?:Hans-)?CN(?:-|$)/i.test(lang(v)))
      || voices.find((v) => /^(?:cmn(?:-|$)|zh(?:-(?:Hans|Hant))?(?:-(?:CN|SG|TW))?$)/i.test(lang(v))) || null;
  };
  /** 'yes' có giọng Mandarin · 'no' có danh sách giọng nhưng không có tiếng Trung · 'unknown' chưa đọc được danh sách. */
  function voiceState() {
    if (!hasTTS) return 'no';
    if (zhVoice()) return 'yes';
    return voices.length ? 'no' : 'unknown';
  }
  const canSpeak = () => voiceState() === 'yes';

  /** Resolve khi danh sách giọng đã tải, hoặc sau ms mili giây. */
  function whenReady(ms = 1200) {
    return new Promise((resolve) => {
      if (ready || !hasTTS) return resolve();
      waiters.push(resolve);
      const t0 = Date.now();
      const poll = () => { refresh(); if (ready) return; if (Date.now() - t0 >= ms) return resolve(); setTimeout(poll, 200); };
      setTimeout(poll, 200);
    });
  }

  let active = null;
  function stop() {
    if (active) active.cancel();
    if (hasTTS) { try { speechSynthesis.cancel(); } catch (_) {} }
  }

  /** wait=true chỉ thành công khi mẫu kết thúc; lỗi/timeout/huỷ không mở chặng luyện. */
  function play(spec, rate = 0.85, opts = {}) {
    let wasBusy = false;
    try { wasBusy = hasTTS && (speechSynthesis.speaking || speechSynthesis.pending); } catch (_) {}
    stop();
    const bank = window.Buzz?.lessonRecordings;
    const clip = bank && Object.hasOwn(bank, spec?.text) ? bank[spec.text] : null;
    const fromBank = !!clip && (!spec?.src || /^https?:/.test(spec.src));
    const src = fromBank ? 'assets/audio/lessons/' + clip + '.mp3' : spec?.src;
    const offline = window.Buzz?.MandarinFallback;
    offline?.unlock();
    return new Promise((resolve) => {
      let closed = false, settled = false, media = null, guard, delayed;
      const settle = (ok) => { if (!settled) { settled = true; resolve(ok); } };
      const finish = (ok) => {
        if (closed) return;
        closed = true; clearTimeout(guard); clearTimeout(delayed);
        if (active === task) active = null;
        current = null;
        settle(ok);
      };
      let usingOffline = false;
      const task = { cancel() {
        if (usingOffline) offline.stop();
        if (media) { media.onended = media.onerror = null; try { media.pause(); } catch (_) {} }
        finish(false);
      } };
      active = task;
      const armTimeout = (ms) => {
        clearTimeout(guard);
        guard = setTimeout(() => { task.cancel(); if (hasTTS) { try { speechSynthesis.cancel(); } catch (_) {} } }, ms);
      };
      armTimeout(30000);
      const backup = () => {
        if (closed || usingOffline) return;
        if (!offline || !spec?.text) return finish(false);
        usingOffline = true;
        if (current) {
          current.onstart = current.onerror = current.onend = null;
          try { speechSynthesis.cancel(); } catch (_) {}
        }
        armTimeout(60000);
        offline.speak(spec.text, rate, () => {
          if (closed) return;
          opts.onSource?.('offline');
          armTimeout(Math.max(30000, 10000 + spec.text.length * 650 / Math.max(.5, rate)));
          if (!opts.wait) settle(true);
        }, finish);
      };
      const tts = () => {
        if (closed) return;
        if (voiceState() === 'no' || !spec?.text) return backup();
        const u = new SpeechSynthesisUtterance(spec.text);
        current = u; u.lang = 'zh-CN'; u.rate = rate;
        const v = zhVoice(); if (v) u.voice = v;
        u.onstart = () => {
          if (closed) return;
          opts.onSource?.('device');
          // A full passage at the slow setting can take much longer than a word.
          armTimeout(Math.max(30000, 10000 + spec.text.length * 650 / Math.max(0.5, rate)));
          if (!opts.wait) settle(true);
        };
        u.onend = () => finish(true);
        u.onerror = backup;
        const launch = () => {
          if (closed) return;
          try {
            if (speechSynthesis.paused && speechSynthesis.resume) speechSynthesis.resume();
            if (offline) { clearTimeout(guard); guard = setTimeout(backup, 2200); }
            speechSynthesis.speak(u);
          } catch (_) { backup(); }
        };
        if (wasBusy) delayed = setTimeout(launch, 80); else launch();
      };
      if (src) {
        let fallback = false;
        const useTts = () => {
          if (closed || fallback) return;
          fallback = true;
          clearTimeout(guard);
          armTimeout(30000);
          if (media) { media.onended = media.onerror = null; try { media.pause(); } catch (_) {} }
          tts();
        };
        try {
          media = new Audio(src); media.playbackRate = Math.max(0.5, Math.min(1.5, rate));
          media.preservesPitch = true;
          media.onended = () => finish(true); media.onerror = useTts;
          clearTimeout(guard);
          guard = setTimeout(useTts, 8000);
          Promise.resolve(media.play()).then(() => {
            if (closed || fallback) return;
            const duration = Number.isFinite(media.duration) ? media.duration : 20;
            armTimeout(Math.max(30000, 10000 + duration * 1000 / media.playbackRate));
            const bundledSource = window.Buzz?.nativeSamples?.includes(spec.text) ? 'shtooka' : 'model';
            opts.onSource?.(fromBank ? bundledSource : 'recording');
            if (!opts.wait) settle(true);
          }).catch(useTts);
        } catch (_) { useTts(); }
      } else tts();
    });
  }
  const speak = (text, rate, opts) => play({ text }, rate, opts);
  window.Buzz = window.Buzz || {};
  window.Buzz.Audio = { canSpeak, voiceState, whenReady, speak, play, stop };
})();
