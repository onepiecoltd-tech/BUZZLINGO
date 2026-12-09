/* Checkpoint results describe the whole required set, including unavailable questions. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.Buzz = root.Buzz || {}).Assessment = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const PASS_RATE = 0.8;
  const questionId = (entry) => {
    if (typeof entry === 'string') return entry;
    for (const key of ['sid', 'id', 'cardKey']) {
      if (typeof entry?.[key] === 'string' && entry[key]) return entry[key];
    }
    return null;
  };

  /** required: original queue/steps, or the expected number of scored questions.
   * Retries and duplicate submissions never replace a first answer.
   * A skipped, missing, degraded or unverified answer leaves the check incomplete. */
  function evaluate(results, required) {
    const first = [], byId = new Map();
    for (const result of Array.isArray(results) ? results : []) {
      if (!result || typeof result !== 'object' || result.retry || result.again || result.unscored) continue;
      const id = questionId(result);
      if (id && byId.has(id)) continue;
      first.push(result);
      if (id) byId.set(id, result);
    }

    let answers;
    if (Array.isArray(required)) {
      const seen = new Set();
      answers = [];
      for (const entry of required) {
        if (entry?.retry || entry?.again || entry?.unscored) continue;
        const id = questionId(entry);
        if (id && seen.has(id)) continue;
        if (id) seen.add(id);
        answers.push(id ? byId.get(id) : undefined);
      }
    } else {
      const count = Number.isSafeInteger(required) && required > 0 ? required : 0;
      answers = Array.from({ length: count }, (_, index) => first[index]);
    }

    const report = {
      status: 'incomplete', passed: false, total: answers.length,
      answered: 0, correct: 0, skipped: 0, degraded: 0, unverified: 0, missing: 0,
      requiredCorrect: Math.ceil(answers.length * PASS_RATE), ratio: null,
    };
    for (const answer of answers) {
      if (!answer) report.missing++;
      else if (answer.skipped) report.skipped++;
      else if (answer.degraded) report.degraded++;
      else if (answer.verified === false || typeof answer.correct !== 'boolean') report.unverified++;
      else {
        report.answered++;
        if (answer.correct) report.correct++;
      }
    }
    if (report.total) report.ratio = report.correct / report.total;
    if (report.total && report.answered === report.total) {
      report.passed = report.correct >= report.requiredCorrect;
      report.status = report.passed ? 'passed' : 'needs-practice';
    }
    return report;
  }

  return { evaluate, PASS_RATE };
});
