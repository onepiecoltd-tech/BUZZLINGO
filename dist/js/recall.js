(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./recall-data.js'), require('./qbank.js'));
  else root.Buzz.Recall = factory(root.Buzz.recallScenes, root.Buzz.QBank);
})(typeof self !== 'undefined' ? self : this, function (scenes, QBank) {
  'use strict';
  const words = new Map();
  for (const scene of scenes) {
    for (const [index, word] of scene.words.entries()) {
      words.set('recall-' + word.hanzi, { ...word, id: 'recall-' + word.hanzi, level: scene.level, scene: scene.scene,
        audio: { text: word.model, src: `assets/audio/recall/h${scene.level}-${index + 1}.mp3` } });
    }
  }

  function lastAttempt(attempts, id) {
    return attempts.findLast(a => a.itemId === id && a.skill === 'recall');
  }

  function question(id, previous) {
    const word = words.get(id);
    if (!word) return null;
    const variant = previous?.stepId === id + '/0' ? 1 : 0;
    return { id: id + '/' + variant, type: 'contextRecall', itemId: id, skill: 'recall',
      title: word.scene, word, prompt: word.prompts[variant] };
  }

  function session(level, state, now) {
    const choices = [...words.values()].filter(word => word.level === level);
    const card = word => state.cards[word.id + ':recall'];
    const due = choices.filter(w => card(w) && card(w).dueAt <= now).sort((a, b) => card(a).dueAt - card(b).dueAt);
    const fresh = choices.filter(w => !card(w));
    const active = due.length || fresh.length ? [...due, ...fresh] : choices;
    const questions = active.map(w => question(w.id, lastAttempt(state.attempts, w.id)));
    const steps = [];
    if (fresh.length) {
      steps.push({ id: 'recall-intro-' + level, type: 'recallIntro', unscored: true, title: choices[0].scene, words: fresh });
    }
    return [...steps, ...questions];
  }

  function normalize(value) {
    return String(value || '').normalize('NFKC').toLowerCase().trim()
      .replace(/u:|v/g, 'ü')
      .replace(/[a-zü]+[0-5]/g, syl => QBank.numberToMark(syl))
      .replace(/[\s'’\-]/g, '');
  }

  function judge(word, answer) {
    const key = normalize(answer);
    if (key === word.hanzi || [word.pinyin, ...(word.otherPinyin || [])].some(p => normalize(p) === key)) return 'correct';
    if (QBank.stripTones(key) === QBank.stripTones(normalize(word.pinyin))) return 'tone';
    return 'different';
  }

  function toneFeedback(word, answer) {
    const expected = QBank.splitSyllables(word.pinyin);
    const supplied = QBank.splitSyllables(normalize(answer));
    if (!expected || expected.length !== supplied?.length) return word.pinyin;
    return expected.flatMap((syl, i) => syl === supplied[i] ? [] : [
      `${syl} (${QBank.TONE_NAMES[QBank.toneOf(syl)].toLowerCase()})`
    ]).join(', ');
  }

  // A seven-day gap since the most recent actual response, including classroom-style retries.
  function isDelayed(attempts, id, now) {
    const last = lastAttempt(attempts, id);
    return !!last && now - last.createdAt >= 7 * 86400000;
  }
  return { words, session, question, lastAttempt, judge, toneFeedback, isDelayed };
});
