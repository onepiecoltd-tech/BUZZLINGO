(function () {
  'use strict';
  let context, worker, pending, serial = 0;
  // Resume during the original tap, before a failed native voice or network request.
  function unlock() {
    try {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context || !window.Worker) return;
      if (!context || context.state === 'closed') context = new Context();
      if (context.state !== 'running') context.resume().catch(() => {});
    } catch { /* File playback and native speech remain available. */ }
  }
  function stop() {
    if (!pending) return;
    const { source, done } = pending;
    pending = null;
    if (source) { source.onended = null; try { source.stop(); } catch { /* Already stopped. */ } }
    done(false);
  }
  function speak(text, rate, onStart, done) {
    if (!context || !text) { done(false); return; }
    const id = ++serial;
    try {
      if (!worker) {
        worker = new Worker('js/mandarin-worker.js', { type: 'module' });
        worker.onerror = () => { worker.terminate(); worker = null; stop(); };
        worker.onmessage = ({ data }) => {
          if (data.id !== pending?.id) return;
          const job = pending;
          try {
            if (!data.pcm?.some(value => Math.abs(value) > 100) || context.state !== 'running') { stop(); return; }
            const buffer = context.createBuffer(1, data.pcm.length, data.sampleRate);
            const channel = buffer.getChannelData(0);
            for (let i = 0; i < channel.length; i++) channel[i] = data.pcm[i] / 32768;
            const source = context.createBufferSource();
            source.buffer = buffer;
            source.connect(context.destination);
            source.onended = () => { if (pending === job) { pending = null; job.done(true); } };
            job.source = source;
            source.start();
            job.onStart();
          } catch { stop(); }
        };
      }
      pending = { id, onStart, done };
      worker.postMessage({ id, text, rate });
    } catch { pending = null; done(false); }
  }
  (window.Buzz = window.Buzz || {}).MandarinFallback = { unlock, speak, stop };
})();
