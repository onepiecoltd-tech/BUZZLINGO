/* BuzzLingo · phát âm Mandarin.
 * Ưu tiên tệp của bài học và mẫu từ theo cách đọc. Nếu lỗi, thử giọng Mandarin rồi bộ đọc cục bộ.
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
  }
  if (typeof document !== 'undefined') {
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

  // A single written form can have several pronunciations, e.g. 还 hái / huán.
  // Never strip the tone marks or select an arbitrary reading from an ambiguous entry.
  function wordClip(text, pinyin) {
    const bank = window.Buzz?.wordRecordings;
    if (!bank || !Object.hasOwn(bank, text)) return null;
    const entry = bank[text];
    if (typeof entry === 'string') return entry;
    const key = String(pinyin || '').toLowerCase().normalize('NFC').replace(/[^\p{L}]/gu, '');
    return Object.hasOwn(entry, key) ? entry[key] : null;
  }

  /** wait=true chỉ thành công khi mẫu kết thúc; lỗi/timeout/huỷ không mở chặng luyện. */
  function play(spec, rate = 0.85, opts = {}) {
    let wasBusy = false;
    try { wasBusy = hasTTS && (speechSynthesis.speaking || speechSynthesis.pending); } catch (_) {}
    stop();
    const bank = window.Buzz?.lessonRecordings;
    const clip = bank && Object.hasOwn(bank, spec?.text) ? bank[spec.text] : null;
    const fromBank = !!clip && (!spec?.src || /^https?:/.test(spec.src));
    const word = !fromBank && !spec?.src && wordClip(spec?.text, spec?.pinyin);
    const src = fromBank ? 'assets/audio/lessons/' + clip + '.mp3'
      : word ? 'assets/audio/words/' + word + '.mp3' : spec?.src;
    const offline = window.Buzz?.MandarinFallback;
    const alternative = word && typeof window.Buzz.wordRecordings?.[spec.text] === 'object'
      && window.Buzz.wordAlternatives?.[word];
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
      let usingOffline = false, triedOffline = false;
      const task = { cancel() {
        const cancelOffline = usingOffline;
        // Resolve first so the offline cancellation callback cannot launch TTS.
        finish(false);
        if (cancelOffline) offline.stop();
        if (media) { media.onended = media.onerror = null; try { media.pause(); } catch (_) {} }
      } };
      active = task;
      const armTimeout = (ms) => {
        clearTimeout(guard);
        guard = setTimeout(() => { task.cancel(); if (hasTTS) { try { speechSynthesis.cancel(); } catch (_) {} } }, ms);
      };
      armTimeout(30000);
      const backup = () => {
        if (closed || usingOffline) return;
        if (!offline || !spec?.text || triedOffline) return finish(false);
        triedOffline = true;
        usingOffline = true;
        if (current) {
          current.onstart = current.onerror = current.onend = null;
          try { speechSynthesis.cancel(); } catch (_) {}
        }
        armTimeout(60000);
        // For a polyphone, prefer the known syllables over a device guessing
        // from a lone character. If Web Audio is unavailable, still try TTS.
        const complete = ok => {
          if (closed) return;
          usingOffline = false;
          if (!ok && alternative && !current) { armTimeout(30000); tts(); }
          else finish(ok);
        };
        offline.speak(alternative || spec.text, rate, () => {
          if (closed) return;
          opts.onSource?.('offline');
          armTimeout(Math.max(30000, 10000 + spec.text.length * 650 / Math.max(.5, rate)));
          if (!opts.wait) settle(true);
        }, complete);
      };
      const tts = () => {
        if (closed) return;
        if (voiceState() === 'no' || !spec?.text) return backup();
        let u, started = false;
        try { u = new SpeechSynthesisUtterance(spec.text); } catch (_) { return backup(); }
        current = u; u.lang = 'zh-CN'; u.rate = rate;
        const v = zhVoice(); if (v) u.voice = v;
        u.onstart = () => {
          if (closed) return;
          started = true;
          opts.onSource?.('device');
          // A full passage at the slow setting can take much longer than a word.
          armTimeout(Math.max(30000, 10000 + spec.text.length * 650 / Math.max(0.5, rate)));
          if (!opts.wait) settle(true);
        };
        // Some devices report an immediate end with no start when the voice is missing.
        u.onend = () => { if (!started && offline) backup(); else finish(true); };
        u.onerror = backup;
        const launch = () => {
          if (closed) return;
          try {
            if (speechSynthesis.paused && speechSynthesis.resume) speechSynthesis.resume();
            if (offline && !triedOffline) { clearTimeout(guard); guard = setTimeout(backup, 2200); }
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
          if (alternative && offline) backup(); else tts();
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
            opts.onSource?.(fromBank ? bundledSource : word ? 'model' : 'recording');
            if (!opts.wait) settle(true);
          }).catch(useTts);
        } catch (_) { useTts(); }
      } else tts();
    });
  }
  const speak = (text, rate, opts) => play({ text }, rate, opts);
  window.Buzz = window.Buzz || {};
  window.Buzz.Audio = { canSpeak, voiceState, whenReady, wordClip, speak, play, stop };
})();
