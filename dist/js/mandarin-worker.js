// Loaded on demand. Synthesis stays on this device.
import loadEngine from '../vendor/mandarin/espeak-ng.js';
const voice = loadEngine().then(module => {
  const speaker = new module.eSpeakNGWorker();
  speaker.set_voice('cmn', '');
  return speaker;
});
self.onmessage = async ({ data: { id, text, rate } }) => {
  try {
    const speaker = await voice;
    speaker.set_rate(Math.round(165 * rate));
    const parts = [];
    speaker.synthesize(text, samples => { if (samples.length) parts.push(samples); return 0; });
    const pcm = new Int16Array(parts.reduce((size, part) => size + part.length, 0));
    let offset = 0;
    for (const part of parts) { pcm.set(part, offset); offset += part.length; }
    self.postMessage({ id, pcm, sampleRate: speaker.get_samplerate() }, [pcm.buffer]);
  } catch {
    self.postMessage({ id });
  }
};
