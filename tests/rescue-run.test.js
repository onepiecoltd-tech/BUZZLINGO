const test = require('node:test');
const assert = require('node:assert/strict');
const { create, JUMP_MS, FALL_MS } = require('../dist/js/rescue-run.js');

const questions = count => Array.from({ length: count }, (_, index) => ({
  id: 'word-' + index, options: ['đúng', 'sai', 'khác'], correct: 'đúng',
}));

test('a correct choice jumps before advancing and scores the first answer only', () => {
  const recorded = [];
  const run = create({ questions: questions(2), onAnswer: result => recorded.push(result) });
  assert.equal(run.snapshot().phase, 'ready');
  assert.equal(run.start(100).index, 0);
  const jump = run.answer(0, 1100);
  assert.equal(jump.phase, 'jump');
  assert.equal(jump.score, 100);
  assert.equal(jump.combo, 1);
  assert.equal(jump.correct, 1);
  assert.equal(jump.lives, 3);
  assert.deepEqual(recorded, [{ index: 0, optionIndex: 0, correct: true, timedOut: false, responseMs: 1000 }]);
  run.answer(1, 1150);
  assert.equal(recorded.length, 1);
  assert.equal(run.tick(1100 + JUMP_MS - 1).index, 0);
  const next = run.tick(1100 + JUMP_MS);
  assert.equal(next.phase, 'question');
  assert.equal(next.index, 1);
  assert.equal(next.obstacle, 'monster');
  assert.equal(next.remainingMs, 9000);
  run.answer(0, 2200);
  assert.equal(run.snapshot().score, 225);
  assert.equal(run.tick(2200 + JUMP_MS).phase, 'won');
  assert.equal(recorded.length, 2);
});

test('incorrect answers fall, require correction acknowledgement, and consume exactly one heart', () => {
  const recorded = [];
  const run = create({ questions: questions(3), onAnswer: result => recorded.push(result) });
  run.start(0); run.answer(1, 250);
  assert.equal(run.snapshot().phase, 'fall');
  assert.equal(run.snapshot().lives, 2);
  run.answer(0, 300); run.next(350);
  assert.equal(run.snapshot().index, 0);
  assert.equal(run.snapshot().score, 0);
  assert.equal(recorded.length, 1);
  assert.equal(run.tick(250 + FALL_MS).phase, 'feedback');
  run.tick(100000);
  assert.equal(run.snapshot().phase, 'feedback');
  const next = run.next(100100);
  assert.equal(next.index, 1);
  assert.equal(next.remainingMs, 9000);
});

test('a deadline is enforced by answers as well as ticks and cannot be beaten at equality', () => {
  for (const deliver of [(run) => run.tick(1000), (run) => run.answer(0, 1000)]) {
    const recorded = [];
    const run = create({ questions: questions(2), durationMs: 1000, onAnswer: result => recorded.push(result) });
    run.start(0); deliver(run);
    assert.equal(run.snapshot().phase, 'fall');
    assert.equal(run.snapshot().lives, 2);
    assert.deepEqual(recorded, [{ index: 0, optionIndex: null, correct: false, timedOut: true, responseMs: 1000 }]);
    run.tick(1500); run.answer(0, 1600); run.tick(1700); run.tick(10000);
    assert.equal(recorded.length, 1);
    assert.equal(run.snapshot().lives, 2);
    assert.equal(run.snapshot().phase, 'feedback');
  }
});

test('the last heart ends the round only after the fall and never awards a rescue', () => {
  const recorded = [];
  const run = create({ questions: questions(1), lives: 1, onAnswer: result => recorded.push(result) });
  run.start(0); run.answer(1, 100);
  assert.equal(run.snapshot().phase, 'fall');
  const lost = run.tick(100 + FALL_MS);
  assert.equal(lost.phase, 'lost');
  assert.equal(lost.lives, 0);
  run.next(2000); run.start(3000); run.answer(0, 4000); run.tick(5000);
  assert.equal(run.snapshot().phase, 'lost');
  assert.equal(recorded.length, 1);
});

test('finishing the route with hearts remaining rescues the friend after acknowledging mistakes', () => {
  const run = create({ questions: questions(2), lives: 3 });
  run.start(0); run.answer(0, 100); run.tick(100 + JUMP_MS);
  run.answer(1, 1000);
  assert.equal(run.snapshot().combo, 0);
  run.tick(1000 + FALL_MS);
  assert.equal(run.snapshot().phase, 'feedback');
  assert.equal(run.next(2000).phase, 'won');
  assert.equal(run.snapshot().correct, 1);
  assert.equal(run.snapshot().total, 2);
  assert.equal(run.snapshot().lives, 2);
  assert.equal(run.snapshot().score, 100);
});

test('pausing a question freezes its deadline and its recorded response time', () => {
  const recorded = [];
  const run = create({ questions: questions(2), durationMs: 1000, onAnswer: result => recorded.push(result) });
  run.start(10);
  assert.equal(run.pause(410).remainingMs, 600);
  run.tick(9000); run.answer(0, 9500); run.next(9800);
  assert.equal(run.snapshot().phase, 'paused');
  assert.equal(run.snapshot().remainingMs, 600);
  assert.equal(recorded.length, 0);
  assert.equal(run.resume(10000).phase, 'question');
  assert.equal(run.tick(10200).remainingMs, 400);
  run.answer(0, 10300);
  assert.equal(recorded[0].responseMs, 700);
});

test('pausing preserves jump and fall animation progress, including repeated pause/resume', () => {
  for (const choice of [0, 1]) {
    const run = create({ questions: questions(2) });
    run.start(0); run.answer(choice, 100);
    const animation = choice === 0 ? 'jump' : 'fall';
    const duration = choice === 0 ? JUMP_MS : FALL_MS;
    run.pause(300);
    assert.equal(run.snapshot().pausedFrom, animation);
    assert.equal(run.snapshot().phaseProgress, 200 / duration);
    run.tick(5000); run.pause(6000);
    assert.equal(run.snapshot().phaseProgress, 200 / duration);
    run.resume(10000); run.resume(10000);
    assert.equal(run.tick(10000 + duration - 201).phase, animation);
    assert.equal(run.tick(10000 + duration - 200).phase, choice === 0 ? 'question' : 'feedback');
  }
});

test('pause requested after the deadline preserves the already earned fall and lost heart', () => {
  const recorded = [];
  const run = create({ questions: questions(1), durationMs: 1000, onAnswer: result => recorded.push(result) });
  run.start(0);
  assert.equal(run.pause(1200).pausedFrom, 'fall');
  assert.equal(run.snapshot().lives, 2);
  assert.equal(recorded.length, 1);
  run.resume(5000); run.tick(5000 + FALL_MS);
  assert.equal(run.snapshot().phase, 'feedback');
});

test('untimed mode has no timeout while keeping jump, heart, and correction rules', () => {
  const recorded = [];
  const run = create({ questions: questions(1), durationMs: 0, onAnswer: result => recorded.push(result) });
  run.start(0); run.tick(999999);
  assert.equal(run.snapshot().remainingMs, null);
  assert.equal(run.snapshot().phaseProgress, 0);
  assert.equal(run.snapshot().phase, 'question');
  run.answer(0, 1000000);
  assert.equal(recorded[0].timedOut, false);
  assert.equal(run.tick(1000000 + JUMP_MS).phase, 'won');
});

test('stale timestamps never refund time and invalid choices cannot consume an attempt', () => {
  const recorded = [];
  const run = create({ questions: questions(2), durationMs: 1000, onAnswer: result => recorded.push(result) });
  run.start(100); run.tick(600);
  assert.equal(run.tick(200).remainingMs, 500);
  for (const choice of [-1, 4, NaN, undefined, '0', 0.5]) run.answer(choice, 600);
  assert.equal(recorded.length, 0);
  assert.equal(run.snapshot().phase, 'question');
  run.answer(0, 300);
  assert.equal(recorded[0].responseMs, 500);
});

test('a late tap received during a completed animation cannot answer the unseen next question', () => {
  const recorded = [];
  const run = create({ questions: questions(2), onAnswer: result => recorded.push(result) });
  run.start(0); run.answer(0, 100);
  run.answer(0, 10000);
  assert.equal(recorded.length, 1);
  assert.equal(run.snapshot().index, 0);
  const next = run.tick(10001);
  assert.equal(next.index, 1);
  assert.equal(next.remainingMs, 9000);
});

test('closed runs reject every callback and interaction; reentrant callbacks are first-answer-only', () => {
  const recorded = [];
  let run;
  run = create({ questions: questions(2), onAnswer: result => {
    recorded.push(result); run.answer(0, 100); run.close();
  } });
  run.start(0); run.answer(0, 100);
  assert.equal(run.snapshot().phase, 'closed');
  run.tick(90000); run.start(90000); run.answer(0, 90000); run.next(90000); run.pause(90000); run.resume(90000);
  assert.equal(run.snapshot().phase, 'closed');
  assert.equal(recorded.length, 1);
  const pending = create({ questions: questions(2), onAnswer: () => assert.fail('closed question emitted a timeout') });
  pending.start(0); pending.close(); pending.tick(90000);
});

test('empty or malformed queues cannot report a rescue and input choices are snapshotted', () => {
  assert.equal(create().start(0).phase, 'lost');
  assert.equal(create({ questions: [null, {}, { options: ['a'], correct: 'a' }, { options: ['a', 'b'], correct: 'c' }] }).start(0).total, 0);
  const input = questions(1), run = create({ questions: input });
  input[0].options[0] = 'modified'; input[0].correct = 'modified'; input.length = 0;
  run.start(0);
  assert.equal(run.answer(0, 100).correct, 1);
});
