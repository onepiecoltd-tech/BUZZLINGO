const test = require('node:test');
const assert = require('node:assert/strict');
const { evaluate } = require('../dist/js/assessment.js');

const queue = Array.from({ length: 10 }, (_, i) => ({ sid: `q${i}` }));
const answers = (correct) => queue.map(({ sid }, i) => ({ sid, correct: i < correct, verified: true }));

test('a complete checkpoint requires at least 80 percent of its whole question set', () => {
  const pass = evaluate(answers(8), queue);
  assert.equal(pass.status, 'passed');
  assert.equal(pass.passed, true);
  assert.equal(pass.correct, 8);
  assert.equal(pass.total, 10);
  assert.equal(pass.answered, 10);
  assert.equal(pass.requiredCorrect, 8);
  assert.equal(pass.ratio, 0.8);
  const practice = evaluate(answers(7), queue);
  assert.equal(practice.status, 'needs-practice');
  assert.equal(practice.passed, false);
  assert.equal(practice.answered, 10);
});

test('missing or skipped listening cannot award a pass from the remaining correct answers', () => {
  for (const patch of [{ skipped: true }, { degraded: true }, { verified: false }]) {
    const results = answers(10);
    results[9] = { ...results[9], ...patch };
    const report = evaluate(results, queue);
    assert.equal(report.status, 'incomplete');
    assert.equal(report.passed, false);
    assert.equal(report.total, 10);
    assert.equal(report.answered, 9);
    assert.equal(report.correct, 9);
    assert.equal(report.ratio, 0.9);
    assert.equal(report.skipped + report.degraded + report.unverified, 1);
  }
  const partial = evaluate(answers(10).slice(0, 1), queue);
  assert.equal(partial.status, 'incomplete');
  assert.equal(partial.correct, 1);
  assert.equal(partial.missing, 9);
  assert.equal(partial.total, 10);
  assert.equal(evaluate(queue.map(({ sid }) => ({ sid, skipped: true })), queue).skipped, 10);
});

test('a retry or duplicate submission cannot replace the first response or inflate coverage', () => {
  const original = answers(7);
  const repeated = [...original, { sid: 'q7', correct: true, retry: true }, { sid: 'q8', correct: true }];
  const report = evaluate(repeated, queue);
  assert.equal(report.status, 'needs-practice');
  assert.equal(report.correct, 7);
  assert.equal(report.answered, 10);
  const unfinished = evaluate([
    { sid: 'q0', correct: true }, { sid: 'q0', correct: true },
    { sid: 'q1', correct: true, again: true },
  ], 2);
  assert.equal(unfinished.status, 'incomplete');
  assert.equal(unfinished.answered, 1);
  assert.equal(unfinished.missing, 1);
});

test('identity matching leaves missing questions incomplete even when other results have the same count', () => {
  const results = answers(10);
  results[9] = { sid: 'another-question', correct: true };
  const report = evaluate(results, queue);
  assert.equal(report.status, 'incomplete');
  assert.equal(report.missing, 1);
  assert.equal(report.correct, 9);
});

test('original queues ignore added retries and unscored preparation without changing caller data', () => {
  const required = [{ id: 'intro', unscored: true }, ...queue, { sid: 'q7', retry: true }, { sid: 'q7', again: true }];
  const results = [{ sid: 'intro', unscored: true }, ...answers(8), { sid: 'q7', correct: true, retry: true }];
  const snapshot = JSON.stringify({ results, required });
  assert.equal(evaluate(results, required).status, 'passed');
  assert.equal(evaluate(results, required).total, 10);
  assert.equal(JSON.stringify({ results, required }), snapshot);
});

test('expected-count mode supports complete first attempts and rounds the required score up', () => {
  assert.equal(evaluate(answers(8), 10).status, 'passed');
  const short = evaluate([{ correct: true }, { correct: true }, { correct: false }], 3);
  assert.equal(short.status, 'needs-practice');
  assert.equal(short.requiredCorrect, 3);
  assert.equal(short.ratio, 2 / 3);
});

test('empty, malformed or unverified results never create a passing checkpoint', () => {
  for (const required of [[], 0, -1, NaN, undefined]) {
    assert.equal(evaluate([], required).status, 'incomplete');
    assert.equal(evaluate([], required).passed, false);
  }
  assert.equal(evaluate(null, queue).missing, 10);
  assert.equal(evaluate([{ sid: 'q0' }], ['q0']).unverified, 1);
  assert.equal(evaluate([{ sid: 'q0', correct: true }], [null]).missing, 1);
});
