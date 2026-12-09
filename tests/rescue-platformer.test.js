const test = require('node:test');
const assert = require('node:assert/strict');
const { create, WORLD, WALK_SPEED, MAX_WALK_STEP_MS, JUMP_PEAK, FALL_MS } = require('../dist/js/rescue-platformer.js');

const questions = (count = 10) => Array.from({ length: count }, (_, index) => ({
  id: 'known-word-' + index, hanzi: '字' + index, options: ['đúng', 'sai', 'khác'], correct: 'đúng',
}));
function fixture(options = {}) {
  let now = 0;
  const recorded = [], run = create({ questions: questions(), onAnswer: value => recorded.push(value), ...options });
  function frame(ms = 16) { now += ms; return run.tick(now); }
  function until(predicate, maxFrames = 4000) {
    for (let i = 0; i < maxFrames; i++) { const value = run.snapshot(); if (predicate(value)) return value; frame(); }
    assert.fail('state did not reach the expected condition: ' + JSON.stringify(run.snapshot()));
  }
  const move = direction => run.setMove(direction, now);
  const reachQuestion = () => { move(1); return until(value => value.phase === 'question'); };
  return { run, recorded, frame, until, move, reachQuestion,
    start: () => run.start(now), answer: choice => run.answer(choice, now), next: () => run.next(now),
    pause: () => run.pause(now), resume: () => run.resume(now), jump: () => run.requestJump(now),
    get now() { return now; }, set now(value) { now = value; } };
}

test('a rescue starts stationary and held arrows move both directions until keyup', () => {
  const h = fixture();
  assert.equal(h.start().phase, 'walk');
  const origin = h.run.snapshot().hero.x;
  h.frame(10000);
  assert.equal(h.run.snapshot().hero.x, origin);
  assert.equal(h.run.snapshot().remainingMs, 9000, 'walking does not start a question timer');
  h.move(1); h.frame(50);
  assert.equal(h.run.snapshot().hero.x, origin + WALK_SPEED * 0.05);
  assert.equal(h.run.snapshot().hero.facing, 1);
  assert.equal(h.run.snapshot().hero.moving, true);
  h.move(0); h.frame(1000);
  assert.equal(h.run.snapshot().hero.x, origin + WALK_SPEED * 0.05);
  assert.equal(h.run.snapshot().hero.moving, false);
  h.move(-1); h.frame(50);
  assert.equal(h.run.snapshot().hero.x, origin);
  assert.equal(h.run.snapshot().hero.facing, -1);
  h.move(0);
  assert.equal(h.recorded.length, 0);
});

test('large frame gaps cannot sprint through obstacles or spend an unseen question deadline', () => {
  const h = fixture(); h.start(); h.move(1);
  h.frame(60000);
  assert.equal(h.run.snapshot().hero.x, WORLD.startX + WALK_SPEED * MAX_WALK_STEP_MS / 1000);
  assert.equal(h.run.snapshot().phase, 'walk');
  const question = h.reachQuestion();
  assert.equal(question.hero.x, WORLD.obstacles[0].triggerX);
  assert.equal(question.hero.y, WORLD.groundY);
  assert.equal(question.cleared, 0);
  assert.equal(question.remainingMs, 9000);
  assert.equal(h.recorded.length, 0);
  h.run.setMove(1, h.now);
  h.frame(500);
  assert.equal(h.run.snapshot().hero.x, question.hero.x);
  assert.equal(h.run.snapshot().remainingMs, 8500);
});

test('jump requests work only near the next obstacle and never bypass a question', () => {
  const h = fixture(); h.start();
  assert.equal(h.jump().phase, 'walk');
  assert.equal(h.run.snapshot().hero.y, WORLD.groundY);
  h.move(1); h.until(value => value.canJump); h.move(0);
  const origin = h.run.snapshot().hero.x;
  assert.ok(origin < WORLD.obstacles[0].triggerX);
  assert.equal(h.jump().phase, 'question');
  h.jump(); h.run.setMove(1, h.now); h.frame(100);
  assert.equal(h.run.snapshot().hero.x, origin);
  assert.equal(h.run.snapshot().hero.y, WORLD.groundY);
  assert.equal(h.run.snapshot().cleared, 0);
  assert.equal(h.recorded.length, 0);
});

test('a correct answer makes a real arc and clears a gap only on safe landing', () => {
  const h = fixture(); h.start(); h.reachQuestion(); h.move(0);
  h.frame(200); const launched = h.answer(0);
  assert.equal(launched.phase, 'jump');
  assert.equal(launched.cleared, 0);
  assert.equal(launched.correct, 1);
  const firstX = launched.hero.x;
  h.until(value => value.phaseProgress >= 0.5);
  assert.ok(h.run.snapshot().hero.x > firstX);
  assert.ok(h.run.snapshot().hero.y < WORLD.groundY - JUMP_PEAK + 2);
  assert.equal(h.run.snapshot().cleared, 0);
  const landed = h.until(value => value.phase === 'walk');
  assert.equal(landed.hero.x, WORLD.obstacles[0].landingX);
  assert.equal(landed.hero.y, WORLD.groundY);
  assert.equal(landed.cleared, 1);
  assert.equal(landed.obstacleIndex, 1);
  assert.equal(landed.index, 1);
  assert.equal(landed.score, 100);
  assert.deepEqual(h.recorded, [{ index: 0, optionIndex: 0, correct: true, timedOut: false, responseMs: 200 }]);
});

test('early and automatic jumps keep the entire hero above every obstacle until its collision box clears', () => {
  for (const early of [false, true]) {
    const h = fixture(); h.start();
    for (let index = 0; index < WORLD.obstacles.length; index++) {
      const obstacle = WORLD.obstacles[index];
      if (early) {
        h.move(1); h.until(value => value.canJump); h.move(0); h.jump();
      } else { h.reachQuestion(); h.move(0); }
      const launchX = h.run.snapshot().hero.x;
      assert.equal(h.run.snapshot().phase, 'question');
      if (early) assert.ok(launchX < obstacle.triggerX, 'the test really takes off before the automatic trigger');
      h.answer(0);
      let overlappingSamples = 0;
      while (h.run.snapshot().phase === 'jump') {
        const { hero } = h.run.snapshot();
        const overlaps = hero.x + hero.width / 2 > obstacle.x
          && hero.x - hero.width / 2 < obstacle.x + obstacle.width;
        if (overlaps) {
          overlappingSamples++;
          assert.ok(hero.y <= obstacle.y + 0.000001,
            `${early ? 'early' : 'automatic'} ${obstacle.kind} ${index}: feet ${hero.y} clip top ${obstacle.y} at x=${hero.x}`);
        }
        h.frame(1);
      }
      const landed = h.run.snapshot();
      assert.ok(overlappingSamples > 0, 'collision sampling must actually cover the obstacle');
      assert.equal(landed.phase, 'walk');
      assert.equal(landed.hero.y, WORLD.groundY);
      assert.ok(landed.hero.x - landed.hero.width / 2 > obstacle.x + obstacle.width);
      assert.ok(landed.hero.x < (WORLD.obstacles[index + 1]?.triggerX ?? WORLD.finishReachX), 'landing cannot bypass the next gate');
      assert.equal(landed.hero.x, Math.max(obstacle.landingX, obstacle.x + obstacle.width + (obstacle.x - launchX)));
      if (!early) assert.equal(landed.hero.x, obstacle.landingX, 'normal trigger landing remains unchanged');
    }
  }
});

test('wrong answers fall into a real gap and retry the same obstacle from its checkpoint', () => {
  const h = fixture(); h.start(); h.reachQuestion(); h.move(0);
  h.answer(1); h.answer(0);
  assert.equal(h.run.snapshot().lives, 2);
  assert.equal(h.recorded.length, 1);
  const feedback = h.until(value => value.phase === 'feedback');
  assert.ok(feedback.hero.y > WORLD.groundY + 100);
  assert.equal(feedback.cleared, 0);
  assert.equal(feedback.obstacleIndex, 0);
  const reset = h.next();
  assert.equal(reset.phase, 'walk');
  assert.equal(reset.hero.x, WORLD.obstacles[0].checkpointX);
  assert.equal(reset.hero.y, WORLD.groundY);
  assert.equal(reset.index, 1);
  assert.equal(reset.cleared, 0);
  assert.equal(reset.hero.moving, false);
  h.jump(); h.answer(0);
  const landed = h.until(value => value.phase === 'walk');
  assert.equal(landed.cleared, 1);
  assert.equal(landed.index, 2);
  assert.equal(landed.lives, 2);
});

test('timeouts lose one heart once and do not clear the obstacle', () => {
  const h = fixture({ durationMs: 1000 }); h.start(); h.reachQuestion(); h.move(0);
  h.frame(1000); h.answer(0); h.frame(100); h.answer(0);
  assert.equal(h.recorded.length, 1);
  assert.deepEqual(h.recorded[0], { index: 0, optionIndex: null, correct: false, timedOut: true, responseMs: 1000 });
  assert.equal(h.run.snapshot().lives, 2);
  assert.equal(h.run.snapshot().cleared, 0);
  h.until(value => value.phase === 'feedback');
  h.frame(100000);
  assert.equal(h.run.snapshot().phase, 'feedback');
  assert.equal(h.recorded.length, 1);
});

test('the question deadline also wins against an answer delivered exactly at expiry', () => {
  const h = fixture({ durationMs: 1000 }); h.start(); h.reachQuestion(); h.move(0);
  h.now += 1000;
  h.answer(0);
  assert.equal(h.run.snapshot().phase, 'fall');
  assert.equal(h.recorded[0].timedOut, true);
  assert.equal(h.run.snapshot().score, 0);
});

test('walking, question time and held input stay frozen through pause/resume', () => {
  const h = fixture(); h.start(); h.move(1); h.frame(32);
  const walkingX = h.run.snapshot().hero.x;
  h.pause(); h.frame(60000); h.move(1); h.jump();
  assert.equal(h.run.snapshot().phase, 'paused');
  assert.equal(h.run.snapshot().hero.x, walkingX);
  h.resume(); h.frame(1000);
  assert.equal(h.run.snapshot().hero.x, walkingX, 'held movement was cleared');
  h.reachQuestion(); h.frame(400); h.pause();
  const remaining = h.run.snapshot().remainingMs;
  h.frame(60000); h.answer(0); h.move(1);
  assert.equal(h.recorded.length, 0);
  assert.equal(h.run.snapshot().remainingMs, remaining);
  h.resume(); h.frame(300); h.answer(0);
  assert.equal(h.recorded[0].responseMs, 700);
});

test('pausing a physical jump or fall holds its exact position and resumes its remaining animation', () => {
  for (const option of [0, 1]) {
    const h = fixture(); h.start(); h.reachQuestion(); h.move(0); h.answer(option); h.frame(160);
    h.pause(); const paused = h.run.snapshot(); h.frame(60000); h.pause();
    assert.equal(h.run.snapshot().hero.x, paused.hero.x);
    assert.equal(h.run.snapshot().hero.y, paused.hero.y);
    assert.equal(h.run.snapshot().phaseProgress, paused.phaseProgress);
    h.resume(); h.frame(16);
    assert.notEqual(h.run.snapshot().hero.x, paused.hero.x);
    h.until(value => value.phase === (option === 0 ? 'walk' : 'feedback'));
    assert.equal(h.run.snapshot().cleared, option === 0 ? 1 : 0);
  }
});

test('the world has real ground gaps; cleared holes and blocks cannot be walked through backwards', () => {
  const gaps = WORLD.obstacles.filter(value => value.kind === 'gap');
  for (const gap of gaps) {
    assert.ok(!WORLD.platforms.some(platform => platform.x < gap.x + gap.width && platform.x + platform.width > gap.x));
  }
  const h = fixture(); h.start(); h.reachQuestion(); h.move(0); h.answer(0);
  h.until(value => value.phase === 'walk'); h.move(-1);
  for (let i = 0; i < 300; i++) h.frame();
  assert.equal(h.run.snapshot().hero.x, gaps[0].x + gaps[0].width + h.run.snapshot().hero.width / 2);
  assert.equal(h.run.snapshot().hero.y, WORLD.groundY);
  assert.equal(h.run.snapshot().hero.moving, false);
  assert.equal(h.run.snapshot().cleared, 1);
});

test('camera follows world coordinates and resize preserves position, question and progress', () => {
  const h = fixture({ viewportWidth: 360 }); h.start(); h.reachQuestion(); h.move(0);
  const before = h.run.snapshot();
  assert.ok(before.cameraX > 0);
  assert.equal(before.cameraX, before.hero.x - 360 * 0.3);
  const resized = h.run.resize(1024);
  assert.equal(resized.viewportWidth, 1024);
  assert.equal(resized.hero.x, before.hero.x);
  assert.equal(resized.question.id, before.question.id);
  assert.equal(resized.remainingMs, before.remainingMs);
  assert.equal(resized.cleared, 0);
  const wide = h.run.resize(10000);
  assert.equal(wide.viewportWidth, WORLD.width);
  assert.equal(wide.cameraX, 0);
});

test('all eight obstacles need correct answers and victory additionally requires walking to the friend', () => {
  const h = fixture(); h.start();
  for (let obstacle = 0; obstacle < 8; obstacle++) {
    const prompt = h.reachQuestion(); h.move(0);
    assert.equal(prompt.obstacleIndex, obstacle);
    assert.equal(prompt.obstacle, WORLD.obstacles[obstacle].kind);
    const heldX = prompt.hero.x;
    h.frame(32);
    assert.equal(h.run.snapshot().hero.x, heldX);
    h.answer(0);
    const landed = h.until(value => value.phase === 'walk');
    assert.equal(landed.cleared, obstacle + 1);
    assert.equal(landed.hero.x, WORLD.obstacles[obstacle].landingX);
  }
  assert.equal(h.recorded.length, 8);
  assert.equal(h.run.snapshot().correct, 8);
  assert.equal(h.run.snapshot().score, 1350);
  assert.equal(h.run.snapshot().phase, 'walk');
  h.frame(60000);
  assert.equal(h.run.snapshot().phase, 'walk', 'there is no automatic final rescue');
  h.jump(); assert.equal(h.run.snapshot().phase, 'walk');
  h.move(1);
  const won = h.until(value => value.phase === 'won');
  assert.equal(won.hero.x, WORLD.finishReachX);
  assert.equal(won.cleared, 8);
  assert.equal(won.endReason, 'rescued');
  h.answer(0); h.move(-1); h.frame(10000); h.next();
  assert.equal(h.run.snapshot().phase, 'won');
  assert.equal(h.recorded.length, 8);
});

test('ten questions support eight successful jumps plus two checkpoint retries', () => {
  const h = fixture(); h.start();
  h.reachQuestion(); h.move(0); h.answer(1); h.until(value => value.phase === 'feedback'); h.next();
  h.jump(); h.answer(1); h.until(value => value.phase === 'feedback'); h.next();
  assert.equal(h.run.snapshot().lives, 1);
  assert.equal(h.run.snapshot().cleared, 0);
  for (let obstacle = 0; obstacle < 8; obstacle++) {
    h.reachQuestion(); h.move(0); h.answer(0); h.until(value => value.phase === 'walk');
  }
  h.move(1); h.until(value => value.phase === 'won');
  assert.equal(h.recorded.length, 10);
  assert.deepEqual(h.recorded.map(result => result.index), Array.from({ length: 10 }, (_, i) => i));
  assert.equal(h.run.snapshot().lives, 1);
  assert.equal(h.run.snapshot().correct, 8);
});

test('three failures lose without clearing anything, and short or malformed queues cannot fabricate a rescue', () => {
  const h = fixture(); h.start();
  for (let attempt = 0; attempt < 3; attempt++) {
    h.reachQuestion(); h.move(0); h.answer(1);
    h.until(value => value.phase === (attempt === 2 ? 'lost' : 'feedback'));
    h.next();
  }
  assert.equal(h.run.snapshot().phase, 'lost');
  assert.equal(h.run.snapshot().cleared, 0);
  assert.equal(h.run.snapshot().lives, 0);
  assert.equal(h.recorded.length, 3);
  assert.equal(create().start(0).phase, 'lost');
  assert.equal(create({ questions: [...questions(8), { options: ['a'], correct: 'a' }] }).start(0).phase, 'lost');
  const short = fixture({ questions: questions(1) }); short.start(); short.reachQuestion(); short.answer(0);
  assert.equal(short.until(value => value.phase === 'lost').endReason, 'questions-exhausted');
  assert.equal(short.run.snapshot().cleared, 1);
});

test('stale timestamps, invalid choices and callbacks after close cannot advance or duplicate the run', () => {
  const h = fixture(); h.start(); h.reachQuestion(); h.move(0); h.frame(500);
  const remaining = h.run.snapshot().remainingMs;
  h.run.tick(h.now - 1000);
  assert.equal(h.run.snapshot().remainingMs, remaining);
  for (const value of [-1, 3, '0', undefined, NaN, 0.5]) h.answer(value);
  assert.equal(h.recorded.length, 0);
  h.answer(0); h.answer(1);
  assert.equal(h.recorded.length, 1);
  h.run.close(); h.move(1); h.jump(); h.frame(90000); h.answer(0); h.pause(); h.resume(); h.next();
  assert.equal(h.run.snapshot().phase, 'closed');
  assert.equal(h.run.snapshot().cleared, 0);
  assert.equal(h.recorded.length, 1);
});

test('a reentrant learning callback can close the world safely after its single committed answer', () => {
  let run, calls = 0;
  run = create({ questions: questions(), onAnswer() { calls++; run.answer(0, 100000); run.close(); } });
  run.start(0); run.setMove(1, 0);
  let now = 0;
  while (run.snapshot().phase === 'walk') run.tick(now += 16);
  run.answer(0, now);
  assert.equal(run.snapshot().phase, 'closed');
  assert.equal(calls, 1);
  assert.equal(run.snapshot().correct, 1);
  assert.equal(run.snapshot().cleared, 0);
});

test('untimed practice still requires a correct answer and a jump before any obstacle can be cleared', () => {
  const h = fixture({ durationMs: 0 }); h.start(); h.reachQuestion(); h.move(0);
  h.frame(1000000);
  assert.equal(h.run.snapshot().phase, 'question');
  assert.equal(h.run.snapshot().remainingMs, null);
  assert.equal(h.run.snapshot().cleared, 0);
  assert.equal(h.recorded.length, 0);
  h.answer(0); h.until(value => value.phase === 'walk');
  assert.equal(h.run.snapshot().cleared, 1);
});
