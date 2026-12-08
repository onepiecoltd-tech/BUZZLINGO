/* A deterministic side-scrolling world. Answers unlock jumps; walking alone
 * cannot cross an uncleared obstacle. No DOM, animation timers or persistence. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.Buzz = root.Buzz || {}).RescuePlatformer = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const WALK_SPEED = 220, MAX_WALK_STEP_MS = 64, JUMP_PEAK = 130, FALL_MS = 700;
  const HERO_WIDTH = 48, HERO_HEIGHT = 80, GROUND_Y = 280, WORLD_WIDTH = 4560;
  const JUMP_REACH = 120, EPSILON = 0.0001;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const obstacleSpecs = [
    ['gap', 500, 120, 80], ['monster', 1000, 64, 52], ['block', 1500, 90, 60],
    ['gap', 2000, 150, 80], ['monster', 2500, 72, 56], ['block', 3000, 100, 60],
    ['gap', 3500, 160, 80], ['monster', 4000, 72, 56],
  ];
  const obstacles = Object.freeze(obstacleSpecs.map(([kind, x, width, height], index) => Object.freeze({
    id: 'rescue-obstacle-' + (index + 1), kind, x, y: kind === 'gap' ? GROUND_Y : GROUND_Y - height,
    width, height, triggerX: x - HERO_WIDTH / 2 - 42,
    landingX: x + width + HERO_WIDTH / 2 + 42,
    checkpointX: x - HERO_WIDTH / 2 - 132,
  })));
  const platforms = [];
  let platformStart = 0;
  for (const obstacle of obstacles.filter(value => value.kind === 'gap')) {
    platforms.push(Object.freeze({ x: platformStart, y: GROUND_Y, width: obstacle.x - platformStart, height: 80 }));
    platformStart = obstacle.x + obstacle.width;
  }
  platforms.push(Object.freeze({ x: platformStart, y: GROUND_Y, width: WORLD_WIDTH - platformStart, height: 80 }));
  const WORLD = Object.freeze({ width: WORLD_WIDTH, height: 360, groundY: GROUND_Y,
    startX: 100, finishX: 4400, finishReachX: 4336, platforms: Object.freeze(platforms), obstacles,
    checkpoints: Object.freeze(obstacles.map((obstacle, index) => Object.freeze({
      obstacleIndex: index, x: obstacle.checkpointX, y: GROUND_Y,
    }))),
  });
  const viewWidth = value => Number.isFinite(value) && value > 0 ? clamp(value, 240, WORLD_WIDTH) : 960;
  function validQuestion(question) {
    return question && Array.isArray(question.options) && question.options.length >= 2
      && question.options.every(value => typeof value === 'string' && value.trim())
      && new Set(question.options).size === question.options.length
      && typeof question.correct === 'string' && question.options.includes(question.correct);
  }

  function create({ questions = [], durationMs = 9000, lives = 3, onAnswer, viewportWidth = 960 } = {}) {
    // Reject a malformed queue as a whole: filtering individual questions would
    // change the indices sent to the caller's learning-record callback.
    const queue = Array.isArray(questions) && questions.every(validQuestion)
      ? questions.map(question => Object.freeze({ ...question, options: Object.freeze([...question.options]) })) : [];
    const limit = Number.isFinite(durationMs) && durationMs >= 0 ? durationMs : 9000;
    const initialLives = Number.isSafeInteger(lives) && lives > 0 ? lives : 3;
    let width = viewWidth(viewportWidth), phase = 'ready', index = -1, used = 0, cleared = 0;
    let hearts = initialLives, correct = 0, combo = 0, score = 0, held = 0;
    let x = WORLD.startX, y = GROUND_Y, facing = 1;
    let clock = null, lastStepAt = null, phaseStart = 0, questionStart = 0;
    let pausedAt = 0, pausedFrom = null, lastResult = null, endReason = null;
    let launchX = x, landingX = x, jumpMs = 800;

    function time(value) {
      const candidate = Number.isFinite(value) ? Math.max(0, value) : clock ?? 0;
      clock = clock === null ? candidate : Math.max(clock, candidate);
      return clock;
    }
    const nextObstacle = () => obstacles[cleared] || null;
    const nearby = () => {
      const obstacle = nextObstacle();
      return !!obstacle && x >= obstacle.triggerX - JUMP_REACH - EPSILON && x <= obstacle.triggerX + EPSILON;
    };
    function leftBound() {
      // Cleared gaps remain real holes, and blocks remain solid. Stop at the
      // nearest ledge/block behind the hero rather than walking through it.
      let bound = HERO_WIDTH / 2;
      for (let i = 0; i < cleared; i++) {
        const obstacle = obstacles[i], right = obstacle.x + obstacle.width + HERO_WIDTH / 2;
        if (obstacle.kind !== 'monster' && right <= x + EPSILON) bound = Math.max(bound, right);
      }
      return bound;
    }
    function loseForMissingQuestions(now) {
      phase = 'lost'; phaseStart = now; held = 0; endReason = 'questions-exhausted';
    }
    function openQuestion(now) {
      if (phase !== 'walk' || !nextObstacle() || !nearby()) return;
      if (used >= queue.length) { loseForMissingQuestions(now); return; }
      index = used; phase = 'question'; phaseStart = questionStart = now;
    }
    function record(optionIndex, timedOut, now) {
      if (phase !== 'question') return;
      const question = queue[index], obstacle = nextObstacle();
      const isCorrect = !timedOut && question.options[optionIndex] === question.correct;
      lastResult = Object.freeze({ index, optionIndex: timedOut ? null : optionIndex,
        correct: isCorrect, timedOut, responseMs: timedOut ? limit : Math.max(0, now - questionStart) });
      used++;
      launchX = x; phaseStart = now;
      if (isCorrect) {
        correct++; combo++; score += 100 + Math.min(combo - 1, 4) * 25;
        // An early takeoff needs equally generous room after the obstacle.
        // Keeping the normal landing point would put the descending hero's
        // feet inside a crate while its rear half still overlaps the crate.
        landingX = Math.max(obstacle.landingX, obstacle.x + obstacle.width + (obstacle.x - launchX));
        jumpMs = clamp((landingX - launchX) / 300 * 1000, 800, 1300);
        facing = 1; phase = 'jump';
      } else { hearts--; combo = 0; held = 0; phase = 'fall'; }
      // Commit before calling learning/persistence: callback reentrancy must
      // never create a second result, jump or heart loss for this obstacle.
      if (typeof onAnswer === 'function') onAnswer(lastResult);
    }
    function advance(now) {
      const elapsed = lastStepAt === null ? 0 : Math.max(0, now - lastStepAt);
      lastStepAt = now;
      if (phase === 'walk') {
        if (!held) return;
        facing = held;
        const delta = held * WALK_SPEED * Math.min(elapsed, MAX_WALK_STEP_MS) / 1000;
        if (held < 0) { x = Math.max(leftBound(), x + delta); return; }
        const obstacle = nextObstacle();
        const bound = obstacle ? obstacle.triggerX : WORLD.finishReachX;
        x = Math.min(bound, x + delta);
        if (x >= bound - EPSILON) {
          x = bound;
          if (obstacle) openQuestion(now);
          else { phase = 'won'; phaseStart = now; held = 0; endReason = 'rescued'; }
        }
      } else if (phase === 'question') {
        if (limit > 0 && now - questionStart >= limit) record(null, true, now);
      } else if (phase === 'jump') {
        const p = clamp((now - phaseStart) / jumpMs, 0, 1);
        x = launchX + (landingX - launchX) * p;
        y = GROUND_Y - JUMP_PEAK * Math.sin(Math.PI * p);
        if (p === 1) {
          x = landingX; y = GROUND_Y; cleared++;
          phase = 'walk'; phaseStart = now; index = used;
          if (cleared < obstacles.length && used >= queue.length) loseForMissingQuestions(now);
        }
      } else if (phase === 'fall') {
        const obstacle = nextObstacle(), p = clamp((now - phaseStart) / FALL_MS, 0, 1);
        if (obstacle.kind === 'gap') {
          x = launchX + (obstacle.x + obstacle.width / 2 - launchX) * Math.min(1, p * 2.5);
          y = GROUND_Y + 240 * Math.pow(Math.max(0, (p - 0.2) / 0.8), 2);
        } else {
          const contactX = obstacle.x - HERO_WIDTH / 2 + 4;
          x = p < 0.3 ? launchX + (contactX - launchX) * (p / 0.3) : contactX - 65 * ((p - 0.3) / 0.7);
          y = GROUND_Y - 28 * Math.sin(Math.PI * p);
        }
        if (p === 1) {
          phase = hearts > 0 ? 'feedback' : 'lost'; phaseStart = now;
          if (!hearts) endReason = 'no-hearts';
        }
      }
    }
    function snapshot() {
      const at = phase === 'paused' ? pausedAt : clock ?? 0;
      const current = phase === 'paused' ? pausedFrom : phase;
      let progress = 0;
      if (current === 'question' && limit > 0) progress = clamp((at - questionStart) / limit, 0, 1);
      else if (current === 'jump') progress = clamp((at - phaseStart) / jumpMs, 0, 1);
      else if (current === 'fall') progress = clamp((at - phaseStart) / FALL_MS, 0, 1);
      const obstacle = nextObstacle();
      const canMove = held < 0 ? x > leftBound() + EPSILON : x < (obstacle?.triggerX ?? WORLD.finishReachX) - EPSILON;
      return {
        phase, index, total: queue.length, question: queue[index] || null,
        remainingMs: limit === 0 ? null : current === 'question' ? Math.max(0, limit - (at - questionStart)) : limit,
        durationMs: limit, phaseProgress: progress, lives: hearts, correct, combo, score, lastResult, pausedFrom,
        obstacle: obstacle?.kind || null, obstacleIndex: cleared, obstacleCount: obstacles.length, cleared,
        hero: { x, y, width: HERO_WIDTH, height: HERO_HEIGHT, facing,
          moving: phase === 'walk' && held !== 0 && canMove },
        cameraX: clamp(x - width * 0.3, 0, Math.max(0, WORLD_WIDTH - width)), viewportWidth: width,
        world: WORLD, nearObstacle: nearby(), canJump: phase === 'walk' && nearby(),
        checkpointX: obstacle?.checkpointX ?? WORLD.finishReachX, endReason,
      };
    }
    return {
      start(now) {
        const at = time(now); lastStepAt = at;
        if (phase === 'ready') {
          if (!queue.length) loseForMissingQuestions(at);
          else { phase = 'walk'; phaseStart = at; index = 0; }
        }
        return snapshot();
      },
      tick(now) { advance(time(now)); return snapshot(); },
      setMove(direction, now) {
        const at = time(now); advance(at);
        if (['walk', 'question', 'jump'].includes(phase)) {
          held = [-1, 0, 1].includes(direction) ? direction : 0;
          if (phase === 'walk' && held) facing = held;
        } else held = 0;
        return snapshot();
      },
      requestJump(now) {
        const at = time(now); advance(at);
        if (phase === 'walk') openQuestion(at);
        return snapshot();
      },
      answer(optionIndex, now) {
        const at = time(now), beforeIndex = index;
        // An old answer handler cannot advance a jump/landing as a side effect,
        // including if it is called synchronously by the recording callback.
        if (phase !== 'question') return snapshot();
        advance(at);
        if (phase !== 'question' || index !== beforeIndex) return snapshot();
        if (Number.isInteger(optionIndex) && optionIndex >= 0 && optionIndex < queue[index].options.length)
          record(optionIndex, false, at);
        return snapshot();
      },
      next(now) {
        const at = time(now);
        if (phase === 'feedback') {
          if (used >= queue.length) loseForMissingQuestions(at);
          else {
            x = nextObstacle().checkpointX; y = GROUND_Y; facing = 1; held = 0;
            phase = 'walk'; phaseStart = lastStepAt = at; index = used;
          }
        }
        return snapshot();
      },
      pause(now) {
        const at = time(now); advance(at); held = 0;
        if (['walk', 'question', 'jump', 'fall', 'feedback'].includes(phase)) {
          pausedFrom = phase; phase = 'paused'; pausedAt = at;
        }
        return snapshot();
      },
      resume(now) {
        const at = time(now); held = 0;
        if (phase === 'paused') {
          const delay = Math.max(0, at - pausedAt);
          phaseStart += delay; questionStart += delay; lastStepAt = at;
          phase = pausedFrom; pausedFrom = null;
        }
        return snapshot();
      },
      resize(value) { width = viewWidth(value); return snapshot(); },
      close() { phase = 'closed'; pausedFrom = null; held = 0; return snapshot(); },
      snapshot,
    };
  }
  return { create, WORLD, WALK_SPEED, MAX_WALK_STEP_MS, JUMP_PEAK, FALL_MS };
});
