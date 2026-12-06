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
      const task = { cancel() {
        if (media) { media.onended = media.onerror = null; try { media.pause(); } catch (_) {} }
        finish(false);
      } };
      active = task;
      const armTimeout = (ms) => {
        clearTimeout(guard);
        guard = setTimeout(() => { task.cancel(); if (hasTTS) { try { speechSynthesis.cancel(); } catch (_) {} } }, ms);
      };
      armTimeout(30000);
      const tts = () => {
        if (closed) return;
        if (voiceState() === 'no' || !spec?.text) return finish(false);
        opts.onSource?.('device');
        const u = new SpeechSynthesisUtterance(spec.text);
        current = u; u.lang = 'zh-CN'; u.rate = rate;
        const v = zhVoice(); if (v) u.voice = v;
        u.onstart = () => {
          if (closed) return;
          // A full passage at the slow setting can take much longer than a word.
          armTimeout(Math.max(30000, 10000 + spec.text.length * 650 / Math.max(0.5, rate)));
          if (!opts.wait) settle(true);
        };
        u.onend = () => finish(true);
        u.onerror = () => finish(false);
        const launch = () => {
          if (closed) return;
          try {
            if (speechSynthesis.paused && speechSynthesis.resume) speechSynthesis.resume();
            speechSynthesis.speak(u);
            // Giữ tương thích bước cũ; shadowing luôn chờ sự kiện kết thúc.
            if (!opts.wait && voiceState() === 'yes') settle(true);
          } catch (_) { finish(false); }
        };
        if (wasBusy) delayed = setTimeout(launch, 80); else launch();
      };
      if (spec?.src) {
        let fallback = false;
        const useTts = () => {
          if (closed || fallback) return;
          fallback = true;
          if (media) { media.onended = media.onerror = null; try { media.pause(); } catch (_) {} }
          tts();
        };
        try {
          media = new Audio(spec.src); media.playbackRate = Math.max(0.5, Math.min(1.5, rate));
          media.preservesPitch = true;
          media.onended = () => finish(true); media.onerror = useTts;
          media.onloadedmetadata = () => {
            if (!closed && !fallback && Number.isFinite(media.duration)) armTimeout(Math.max(30000, 10000 + media.duration * 1000 / media.playbackRate));
          };
          Promise.resolve(media.play()).then(() => { if (!closed && !fallback) { opts.onSource?.('recording'); if (!opts.wait) settle(true); } }).catch(useTts);
        } catch (_) { useTts(); }
      } else tts();
    });
  }
  const speak = (text, rate, opts) => play({ text }, rate, opts);
  window.Buzz = window.Buzz || {};
  window.Buzz.Audio = { canSpeak, voiceState, whenReady, speak, play, stop };
})();
