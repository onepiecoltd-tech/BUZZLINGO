/* Deterministic rescue-run rules. Rendering and learning records live outside this module. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.Buzz = root.Buzz || {}).RescueRun = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const JUMP_MS = 800, FALL_MS = 700;
  const clamp = value => Math.max(0, Math.min(1, value));

  function create({ questions = [], durationMs = 9000, lives = 3, onAnswer } = {}) {
    // Snapshot the answer choices so a caller cannot change a live question's answer.
    const queue = (Array.isArray(questions) ? questions : []).filter(question => question
      && Array.isArray(question.options) && question.options.length >= 2
      && question.options.every(option => typeof option === 'string')
      && typeof question.correct === 'string' && question.options.includes(question.correct))
      .map(question => Object.freeze({ ...question, options: Object.freeze([...question.options]) }));
    const limit = Number.isFinite(durationMs) && durationMs >= 0 ? durationMs : 9000;
    const initialLives = Number.isSafeInteger(lives) && lives > 0 ? lives : 3;
    let phase = 'ready', index = -1, hearts = initialLives, correct = 0, combo = 0, score = 0;
    let clock = null, phaseStart = 0, questionStart = 0, pausedAt = 0, pausedFrom = null, lastResult = null;

    function time(value) {
      if (Number.isFinite(value)) clock = clock === null ? value : Math.max(clock, value);
      else if (clock === null) clock = 0;
      return clock;
    }
    function openQuestion(now) {
      index++;
      if (index >= queue.length) {
        index = queue.length - 1; phase = queue.length ? 'won' : 'lost'; phaseStart = now;
        return;
      }
      phase = 'question'; phaseStart = questionStart = now;
    }
    function result(optionIndex, timedOut, now) {
      if (phase !== 'question') return;
      const answerCorrect = !timedOut && queue[index].options[optionIndex] === queue[index].correct;
      const elapsed = Math.max(0, now - questionStart);
      lastResult = Object.freeze({ index, optionIndex: timedOut ? null : optionIndex,
        correct: answerCorrect, timedOut, responseMs: timedOut ? limit : elapsed });
      if (answerCorrect) {
        correct++; combo++;
        // Arcade score is separate from learning XP. Every failed obstacle resets the streak.
        score += 100 + Math.min(combo - 1, 4) * 25;
        phase = 'jump';
      } else { hearts--; combo = 0; phase = 'fall'; }
      phaseStart = now;
      // Commit first: a re-entrant tap, pause or close cannot write this answer twice.
      if (typeof onAnswer === 'function') onAnswer(lastResult);
    }
    function advance(now) {
      if (phase === 'question' && limit > 0 && now - questionStart >= limit) result(null, true, now);
      else if (phase === 'jump' && now - phaseStart >= JUMP_MS) openQuestion(now);
      else if (phase === 'fall' && now - phaseStart >= FALL_MS) {
        phase = hearts > 0 ? 'feedback' : 'lost'; phaseStart = now;
      }
    }
    function snapshot() {
      const at = phase === 'paused' ? pausedAt : clock ?? 0;
      const currentPhase = phase === 'paused' ? pausedFrom : phase;
      let progress = 0;
      if (currentPhase === 'question' && limit > 0) progress = clamp((at - questionStart) / limit);
      else if (currentPhase === 'jump') progress = clamp((at - phaseStart) / JUMP_MS);
      else if (currentPhase === 'fall') progress = clamp((at - phaseStart) / FALL_MS);
      return {
        phase, index, total: queue.length, question: queue[index] || null,
        remainingMs: limit === 0 ? null : currentPhase === 'question' ? Math.max(0, limit - (at - questionStart)) : limit,
        durationMs: limit, phaseProgress: progress, lives: hearts, correct, combo, score,
        obstacle: index % 2 === 1 ? 'monster' : 'gap', lastResult, pausedFrom,
      };
    }
    return {
      start(now) {
        const at = time(now);
        if (phase === 'ready') openQuestion(at);
        return snapshot();
      },
      tick(now) {
        const at = time(now);
        if (phase !== 'paused' && phase !== 'closed') advance(at);
        return snapshot();
      },
      answer(optionIndex, now) {
        const at = time(now);
        // A click received during an animation must not answer the next question.
        if (phase !== 'question') return snapshot();
        advance(at);
        if (phase !== 'question') return snapshot();
        if (Number.isInteger(optionIndex) && optionIndex >= 0 && optionIndex < queue[index].options.length)
          result(optionIndex, false, at);
        return snapshot();
      },
      next(now) {
        const at = time(now);
        if (phase === 'feedback') openQuestion(at);
        return snapshot();
      },
      pause(now) {
        const at = time(now);
        if (phase === 'paused' || phase === 'closed') return snapshot();
        advance(at);
        if (['question', 'jump', 'fall', 'feedback'].includes(phase)) {
          pausedFrom = phase; phase = 'paused'; pausedAt = at;
        }
        return snapshot();
      },
      resume(now) {
        const at = time(now);
        if (phase === 'paused') {
          const delay = Math.max(0, at - pausedAt);
          phaseStart += delay; questionStart += delay;
          phase = pausedFrom; pausedFrom = null;
        }
        return snapshot();
      },
      close() { phase = 'closed'; pausedFrom = null; return snapshot(); },
      snapshot,
    };
  }
  return { create, JUMP_MS, FALL_MS };
});
