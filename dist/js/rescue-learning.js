/* Rescue-game questions review one completed curriculum topic at a time.
 * This deliberately does not use QBank's broad distractor fallback. A fast tap
 * is a game action; missing the timer alone is not evidence of forgetting. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.Buzz = root.Buzz || {}).RescueLearning = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const WORD_KINDS = new Set(['char', 'word']);
  const clean = value => String(value || '').normalize('NFKC').trim().replace(/\s+/g, ' ');
  // A punctuation change or a shared listed synonym must not create a rival
  // answer: “xin chào.” = “Xin chào”; “tốt; khỏe” overlaps “khỏe”. This is a
  // conservative lexical check, not an inferred translation or new content.
  function meaningParts(value) {
    return [...new Set(clean(value).toLocaleLowerCase('vi').replace(/\([^)]*\)/g, ' ')
      .split(/[,;；，/|]/).map(part => part.replace(/[^\p{L}\p{N}\s]/gu, ' ').trim().replace(/\s+/g, ' ')).filter(Boolean))];
  }
  const separateMeanings = (left, right) => left.length > 0 && right.length > 0 && !left.some(part => right.includes(part));
  function meaningEntries(words) { return words.map(word => ({ word, parts: meaningParts(word.vi) })); }
  function canPlay(words = []) {
    const entries = meaningEntries(words);
    for (let i = 0; i < entries.length; i++) {
      for (let j = i + 1; j < entries.length; j++) {
        if (separateMeanings(entries[i].parts, entries[j].parts)) return true;
      }
    }
    return false;
  }

  const lessonLevel = lesson => Number(lesson?.level || 1);
  function lessonWords(content, lessonIds) {
    const included = new Set(lessonIds), declared = new Set();
    for (const id of lessonIds) {
      const lesson = content.lessons?.[id];
      for (const wordId of [...(lesson?.words || []), ...(lesson?.extra || [])]) declared.add(wordId);
    }
    return Object.entries(content.items || {}).filter(([key, item]) => item && WORD_KINDS.has(item.kind)
      && (included.has(item.lesson) || declared.has(item.id || key)));
  }

  /** Only complete, real curriculum units unlock a topic. Street chapters are
   * curated samplers across units, so their visit stamps do not unlock this
   * review. Missing lesson definitions never shrink a completion denominator.
   * HSK 1 requires the complete loaded unit list to agree with lessonOrder. */
  function gate(content = {}, state = {}) {
    const lessons = content.lessons || {}, units = Array.isArray(content.hskUnits) ? content.hskUnits : [];
    const done = id => state.lessons?.[id]?.status === 'done';
    // Scan the catalog once even when every HSK pack is loaded. A gate check
    // also runs during answers, so per-unit full-catalog scans would add delay.
    const vocabularyIds = new Set(), vocabularyLessons = new Set();
    for (const [key, item] of Object.entries(content.items || {})) {
      if (!item || !WORD_KINDS.has(item.kind)) continue;
      vocabularyIds.add(item.id || key);
      if (item.lesson) vocabularyLessons.add(item.lesson);
    }
    const idCounts = new Map();
    units.forEach(unit => idCounts.set(unit?.id, (idCounts.get(unit?.id) || 0) + 1));
    const topics = [];
    for (const unit of units) {
      const level = Number(unit?.level), raw = unit?.lessonIds;
      if (!unit?.id || idCounts.get(unit.id) !== 1 || unit.foundation || unit.phonetic
        || !Number.isInteger(level) || level < 1 || level > 9 || !Array.isArray(raw)
        || !raw.length || raw.some(id => typeof id !== 'string' || !id)) continue;
      const lessonIds = [...new Set(raw)];
      if (lessonIds.length !== raw.length || lessonIds.some(id => lessons[id]?.foundation || lessons[id]?.phonetic)) continue;
      const present = id => !!lessons[id] && lessonLevel(lessons[id]) === level;
      const allPresent = lessonIds.every(present);
      const hasVocabulary = lessonIds.some(id => vocabularyLessons.has(id)
        || [...(lessons[id]?.words || []), ...(lessons[id]?.extra || [])].some(word => vocabularyIds.has(word)));
      if (allPresent && !hasVocabulary) continue; // Phonetics-only units are not vocabulary topics.
      const ready = allPresent && hasVocabulary;
      const completed = lessonIds.filter(id => present(id) && done(id)).length;
      topics.push({ id: unit.id, title: clean(unit.title || unit.id), level, lessonIds,
        done: completed, total: lessonIds.length, remaining: lessonIds.length - completed,
        ready, complete: ready && completed === lessonIds.length,
        nextLessonId: lessonIds.find(id => !done(id)) || null });
    }
    const declaredHsk1 = units.filter(unit => Number(unit?.level) === 1 && !unit.foundation && !unit.phonetic);
    const listedHsk1 = [...new Set(declaredHsk1.flatMap(unit => Array.isArray(unit.lessonIds)
      ? unit.lessonIds.filter(id => typeof id === 'string' && id) : []))];
    const orderedHsk1 = [...new Set((Array.isArray(content.lessonOrder) ? content.lessonOrder : [])
      .filter(id => lessons[id] && !lessons[id].foundation && !lessons[id].phonetic && lessonLevel(lessons[id]) === 1))];
    const hsk1Ids = [...new Set([...listedHsk1, ...orderedHsk1])];
    const readyHsk1 = declaredHsk1.length > 0 && orderedHsk1.length > 0
      && declaredHsk1.every(unit => topics.some(topic => topic.id === unit.id && topic.ready))
      && listedHsk1.length === orderedHsk1.length && listedHsk1.every(id => orderedHsk1.includes(id));
    const hsk1Done = hsk1Ids.filter(id => lessons[id] && done(id)).length;
    const hsk1 = { done: hsk1Done, total: hsk1Ids.length, ready: readyHsk1,
      complete: readyHsk1 && hsk1Ids.length > 0 && hsk1Done === hsk1Ids.length, lessonIds: hsk1Ids };
    const completedTopics = topics.filter(topic => topic.complete);
    const scopes = completedTopics.map(topic => ({ id: 'topic:' + topic.id, kind: 'topic',
      title: topic.title, level: topic.level, lessonIds: [...topic.lessonIds] }));
    if (hsk1.complete) scopes.push({ id: 'hsk1', kind: 'hsk1', title: 'Ôn tổng hợp HSK 1', level: 1, lessonIds: [...hsk1Ids] });
    const nearestTopic = topics.filter(topic => !topic.complete).sort((a, b) =>
      (b.done / b.total) - (a.done / a.total) || a.remaining - b.remaining || a.level - b.level)[0] || null;
    return { unlocked: scopes.length > 0, reason: hsk1.complete ? 'hsk1' : completedTopics.length ? 'topic' : 'locked',
      scopes, completedTopicTitles: completedTopics.map(topic => topic.title), topics, nearestTopic, hsk1 };
  }

  function chooseScope(access, requested) {
    return requested == null ? access.scopes.find(scope => scope.kind === 'topic') || access.scopes[0]
      : access.scopes.find(scope => scope.id === requested);
  }

  /** The default is the first finished topic. Explicit unknown or unfinished
   * scopes stay empty; never fall back to another topic or all learned words.
   * All targets AND distractors belong to the chosen scope's word lists. */
  function pool(content = {}, state = {}, { scope } = {}) {
    const selected = chooseScope(gate(content, state), scope);
    if (!selected) return [];
    const seen = new Set(), result = [];
    for (const [key, item] of lessonWords(content, selected.lessonIds)) {
      const id = item.id || key, hanzi = clean(item.hanzi), vi = clean(item.vi);
      const itemLevel = Number(item.level || content.lessons?.[item.lesson]?.level || 1);
      if (!id || !hanzi || !meaningParts(vi).length) continue;
      if (seen.has(hanzi)) continue;
      seen.add(hanzi);
      result.push({ id, itemId: id, hanzi, pinyin: clean(item.pinyin), vi, level: itemLevel, lesson: item.lesson || null });
    }
    return result;
  }

  function shuffle(values, random) {
    const result = [...values];
    for (let i = result.length - 1; i > 0; i--) {
      const value = Number(random());
      const j = Math.floor(Math.max(0, Math.min(0.999999999, Number.isFinite(value) ? value : 0)) * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  /**
   * createRun(store, content, { scope, count = 8, now = Date.now, random })
   * questions: { id, itemId, hanzi, pinyin, vi, level, prompt,
   *              options: string[], correct: string, explain: string }
   * Call begin(index) when a question becomes visible; then answer it once with
   * an exact option string, or null and { timedOut: true }. An optional finite,
   * nonnegative responseMs uses the game clock's elapsed time excluding pauses.
   * Duplicate word
   * encounters remain playable but cannot award or schedule it again this run.
   */
  function createRun(store, content, { scope, count = 8, now = Date.now, random = Math.random } = {}) {
    const clock = typeof now === 'function' ? now : () => now;
    const identity = () => JSON.stringify([store.state.owner || null, store.state.profile?.createdAt || null]);
    const owner = identity();
    const access = gate(content, store.state), selectedScope = chooseScope(access, scope);
    const scopeId = selectedScope?.id || null;
    const words = selectedScope ? pool(content, store.state, { scope: scopeId }) : [];
    const entries = meaningEntries(words);
    const available = entries.filter(entry => entries.some(other => separateMeanings(entry.parts, other.parts)));
    const length = Number.isFinite(count) ? Math.max(0, Math.min(30, Math.floor(count))) : 8;
    // A minimum of two known meanings is necessary for a genuine choice.
    const questions = [], queue = [];
    while (available.length >= 2 && queue.length < length) {
      const cycle = shuffle(available, random);
      // Avoid an immediate repeat when a small word pool wraps to a new cycle.
      if (cycle.length > 1 && queue.at(-1)?.word.id === cycle[0].word.id) [cycle[0], cycle[1]] = [cycle[1], cycle[0]];
      queue.push(...cycle.slice(0, length - queue.length));
    }
    queue.forEach(({ word, parts }, index) => {
      const used = [parts], otherMeanings = [];
      for (const other of shuffle(entries, random)) {
        if (!used.every(previous => separateMeanings(previous, other.parts))) continue;
        used.push(other.parts); otherMeanings.push(other.word.vi);
        if (otherMeanings.length === 2) break;
      }
      questions.push({ id: `rescue:${index}:${word.id}`, itemId: word.id,
        hanzi: word.hanzi, pinyin: word.pinyin, vi: word.vi, level: word.level,
        prompt: 'Từ này có nghĩa gì?', options: shuffle([word.vi, ...otherMeanings], random), correct: word.vi,
        explain: `${word.hanzi}${word.pinyin ? ' · ' + word.pinyin : ''} · ${word.vi}` });
    });
    const records = questions.map(question => ({ question, startedAt: null, result: null }));
    const encountered = new Set();
    let closed = false;
    const live = () => !closed && owner === identity() && gate(content, store.state).scopes.some(value => value.id === scopeId);
    function recordAt(index) {
      return live() && Number.isInteger(index) ? records[index] : null;
    }
    function begin(index) {
      const record = recordAt(index);
      if (!record || record.result || record.startedAt !== null) return false;
      record.startedAt = clock();
      return true;
    }
    function answer(index, selected, { timedOut = false, responseMs } = {}) {
      const record = recordAt(index);
      if (!record || record.result || record.startedAt === null) return { accepted: false };
      const question = record.question;
      if (!timedOut && !question.options.includes(selected)) return { accepted: false };
      // Resetting/restoring progress can retain the same owner identity. Both
      // the target and every distractor must still be known before recording.
      const currentPool = pool(content, store.state, { scope: scopeId });
      const currentMeanings = new Set(currentPool.map(word => word.vi));
      if (!currentPool.some(word => word.id === question.itemId)
        || !question.options.every(option => currentMeanings.has(option))) return { accepted: false };
      const retry = encountered.has(question.itemId);
      const card = store.getCard(question.itemId, 'meaning');
      const eligible = !card || card.state === 'new' || card.dueAt <= clock();
      const correct = !timedOut && selected === question.correct;
      const grade = timedOut ? null : correct ? 3 : 1;
      const xp = correct && !retry && eligible ? 10 : 0;
      const result = { accepted: true, correct, timedOut: !!timedOut, retry, eligible,
        answer: timedOut ? null : selected, grade, xp, explain: question.explain, scheduled: false };
      // Lock before Store notifies UI subscribers, preventing reentrant taps.
      record.result = result;
      encountered.add(question.itemId);
      store.recordAttempt({ itemId: question.itemId, skill: 'meaning', stepId: question.id, mode: 'rescue',
        correct, grade, retry, hintLevel: 0, xp, answer: result.answer,
        responseMs: Number.isFinite(responseMs) && responseMs >= 0 ? responseMs : Math.max(0, clock() - record.startedAt), verified: !timedOut,
        stage: timedOut || retry || !eligible ? 'game-practice' : null });
      if (!timedOut && !retry && live()) {
        const updated = store.gradeCard(question.itemId, 'meaning', grade, { deferToTomorrow: true });
        result.scheduled = !correct && !!updated.applied;
      }
      return { ...result };
    }
    function summary() {
      const answered = records.filter(record => record.result);
      const mistakes = answered.filter(record => !record.result.correct)
        .map(record => ({ ...record.question, options: [...record.question.options],
          yourAnswer: record.result.answer, timedOut: record.result.timedOut }));
      return { total: questions.length, answered: answered.length,
        correct: answered.filter(record => record.result.correct).length,
        firstCorrect: answered.filter(record => record.result.correct && !record.result.retry).length,
        xp: answered.reduce((sum, record) => sum + record.result.xp, 0),
        timeouts: answered.filter(record => record.result.timedOut).length,
        mistakes, reviewIds: [...new Set(mistakes.map(question => question.itemId))],
        scheduledIds: [...new Set(answered.filter(record => record.result.scheduled).map(record => record.question.itemId))],
        complete: questions.length > 0 && answered.length === questions.length };
    }
    return { gate: access, scope: scopeId, pool: words, questions, begin, answer, summary, close() { closed = true; } };
  }

  return { gate, pool, canPlay, createRun };
});
