const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Street = require('../dist/js/street.js');
const LessonGen = require('../dist/js/lessongen.js');
const { createStore } = require('../dist/js/store.js');
const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const ctx = { window: { BuzzPacks: [] } };
vm.createContext(ctx);
vm.runInContext(read('dist/js/content.js'), ctx);
vm.runInContext(read('dist/content/hsk1.js'), ctx);
const C = ctx.window.Buzz.Content;
for (const pack of ctx.window.BuzzPacks) {
  Object.assign(C.items, pack.items);
  Object.assign(C.lessons, pack.lessons);
}

test('all street stops reuse playable HSK 1 lessons and existing mascot assets', () => {
  const generator = LessonGen.create(C);
  assert.equal(new Set(Street.stops.map((stop) => stop.lessonId)).size, 3);
  for (const stop of Street.stops) {
    const lesson = C.lessons[stop.lessonId];
    assert.ok(lesson, stop.lessonId);
    const steps = lesson.stepIds ? lesson.stepIds.map((id) => C.stepById[id]) : generator.stepsFor(lesson);
    assert.ok(steps.some((step) => step.type === 'choice' && !step.unscored));
    assert.ok(stop.phrase.zh && stop.phrase.py && stop.phrase.vi);
    assert.ok(fs.existsSync(path.join(__dirname, `../dist/assets/story/${stop.coach}-${stop.expression}.webp`)));
  }
});

test('street exploration reads actual progress without awarding XP or mutating the store', () => {
  const store = createStore({ storage: null });
  const before = JSON.stringify(store.state);
  for (const stop of Street.stops) {
    Street.get(stop.id);
    Street.storyFor(stop.lessonId);
    assert.equal(Street.snapshot(store.state).completed, 0);
  }
  assert.equal(Street.snapshot(store.state).nextId, 'hello');
  assert.equal(store.stats().totalXp, 0);
  assert.equal(JSON.stringify(store.state), before);
  store.completeLesson('l1-nihao', { score: 0, total: 0 });
  assert.equal(Street.snapshot(store.state).completed, 0, 'skipping every exercise does not complete a stop');
  store.completeLesson('l1-nihao', { score: 3, total: 4 });
  assert.equal(Street.snapshot(store.state).completed, 1);
  assert.equal(Street.snapshot(store.state).nextId, 'name');
});

test('resumed retakes remain completed and are preferred over unvisited stops', () => {
  const state = { lessons: { 'h1-24': { status: 'done' } }, session: { lessonId: 'h1-24' } };
  const snap = Street.snapshot(state);
  assert.equal(snap.completed, 1);
  assert.equal(snap.nextId, 'breakfast');
  assert.equal(snap.entries[2].status, 'resume');
  assert.equal(snap.entries[2].completed, true);
  state.session.lessonId = 'h9-01';
  assert.equal(Street.snapshot(state).nextId, 'hello');
  for (const stop of Street.stops) state.lessons[stop.lessonId] = { status: 'done' };
  assert.equal(Street.snapshot(state).completed, 3);
  assert.equal(Street.snapshot(state).nextId, 'hello');
});

test('session reload keeps return route, queue position and completed progress', () => {
  const values = new Map();
  const storage = { getItem: (key) => values.get(key) || null, setItem: (key, value) => values.set(key, value), removeItem: (key) => values.delete(key) };
  const store = createStore({ storage });
  store.completeLesson('l1-nihao', { score: 4, total: 5 });
  const session = { kind: 'lesson', lessonId: 'h1-01', returnScreen: 'street', queue: [{ sid: 'h1-01:story' }], index: 0, results: [], xp: 0 };
  store.setSession(session);
  const restored = createStore({ storage });
  assert.deepEqual(restored.state.session, session);
  assert.equal(Street.snapshot(restored.state).nextId, 'name');
  assert.equal(Street.snapshot(restored.state).completed, 1);
});

test('street narratives preserve exercise IDs and leave original course stories untouched', () => {
  const original = { id: 'h1-01:story', type: 'story', unscored: true, story: { epTitle: 'Original campus', open: [] } };
  const before = JSON.stringify(original);
  const adapted = Street.adaptStep(original, 'h1-01');
  assert.equal(adapted.id, original.id);
  assert.equal(adapted.story.epTitle, 'Sân nhà bên');
  assert.equal(adapted.unscored, true);
  assert.equal(JSON.stringify(original), before);
  const exercise = { id: 'h1-01:q1', type: 'choice', answer: 2 };
  assert.equal(Street.adaptStep(exercise, 'h1-01'), exercise);
  assert.equal(Street.adaptStep(original, 'h9-01'), original);
  assert.equal(Street.adaptStep(undefined, 'h1-01'), undefined);
});
