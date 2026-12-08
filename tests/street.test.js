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
for (let level = 1; level <= 9; level++) vm.runInContext(read(`dist/content/hsk${level}.js`), ctx);
const C = ctx.window.Buzz.Content;
for (const pack of ctx.window.BuzzPacks) {
  Object.assign(C.items, pack.items);
  Object.assign(C.lessons, pack.lessons);
}

test('all 30 story stops reuse playable lessons across nine open levels and original mascots', () => {
  const generator = LessonGen.create(C);
  assert.equal(new Set(Street.stops.map((stop) => stop.lessonId)).size, 30);
  assert.equal(new Set(Street.stops.map((stop) => stop.id)).size, 30);
  assert.deepEqual([...new Set(Street.chapters.map((chapter) => chapter.level))], [1,2,3,4,5,6,7,8,9]);
  assert.equal(Street.chapters.length, 10);
  for (const stop of Street.stops) {
    const lesson = C.lessons[stop.lessonId];
    assert.ok(lesson, stop.lessonId);
    const steps = lesson.stepIds ? lesson.stepIds.map((id) => C.stepById[id]) : generator.stepsFor(lesson);
    assert.ok(steps.some((step) => step.type === 'choice' && !step.unscored));
    const phrase = Street.phraseFor(stop, lesson);
    assert.ok(phrase.zh && phrase.py && phrase.vi, stop.id);
    if (!stop.phrase) assert.equal(phrase, lesson.dialogue[stop.phraseIndex]);
    assert.equal(lesson.level || 1, stop.level);
    assert.equal(Street.chapterFor(lesson.id).id, stop.chapterId);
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
  for (const stop of Street.getChapter('hello').stops) state.lessons[stop.lessonId] = { status: 'done' };
  assert.equal(Street.snapshot(state, 'hello').completed, 3);
  assert.equal(Street.snapshot(state, 'hello').nextId, 'hello');
  assert.equal(Street.snapshot(state).nextId, 'price');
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


test('every scene ships responsive assets and branches link to stable story lessons', () => {
  for (const scene of Object.keys(Street.scenes)) {
    for (const size of [640, 1120]) assert.ok(fs.existsSync(path.join(__dirname, `../dist/assets/street/${scene}-${size}.webp`)));
  }
  for (const chapter of Street.chapters) {
    assert.equal(chapter.stops.length, 3);
    assert.equal(Street.snapshot({}, chapter.id).total, 3);
    if (chapter.level >= 7) {
      const pack = ctx.window.BuzzPacks.find((pack) => pack.level === chapter.level);
      assert.equal(pack.course, 'advanced');
      assert.equal(pack.units[1].lessonIds.length, 3);
      for (const stop of chapter.stops) assert.ok(pack.units[0].lessonIds.includes(stop.lessonId));
    }
  }
});

test('chapter progress is isolated from the full course and another chapter', () => {
  const state = { lessons: { 'h1-28': { status: 'done' }, 'h1-02': { status: 'done' }, 'h9-story-1': { status: 'done' } }, session: { lessonId: 'h1-41', returnScreen: 'street' } };
  assert.equal(Street.snapshot(state, 'market').completed, 1);
  assert.equal(Street.snapshot(state, 'market').nextId, 'directions');
  assert.equal(Street.snapshot(state, 'hello').completed, 0);
  assert.equal(Street.snapshot(state).completed, 2);
  assert.equal(Street.snapshot(state, 'unknown').total, 0);
  assert.equal(Street.snapshot(state, 'unknown').nextId, null);
});

test('resume restores its chapter, valid deep links win, and unknown links fall back safely', () => {
  const state = { profile: { hskLevel: 6 }, session: { lessonId: 'h1-41', returnScreen: 'street' } };
  assert.equal(Street.initialChapter(state).id, 'market');
  assert.equal(Street.initialChapter(state, 'world').level, 9);
  assert.equal(Street.initialChapter(state, '<bad>').id, 'market');
  state.session.returnScreen = 'home';
  assert.equal(Street.initialChapter(state).level, 6);
  assert.equal(Street.initialChapter({ profile: { hskLevel: 99 } }).id, 'hello');
});

test('next lesson finishes this chapter before advancing and never sends HSK 9 back to HSK 1', () => {
  const state = { lessons: {} };
  for (const stop of Street.getChapter('market').stops) state.lessons[stop.lessonId] = { status: 'done' };
  assert.equal(Street.nextStop(state, 'h1-39').lessonId, 'h2-34');
  delete state.lessons['h1-41'];
  assert.equal(Street.nextStop(state, 'h1-39').lessonId, 'h1-41');
  for (const stop of Street.getChapter('world').stops) state.lessons[stop.lessonId] = { status: 'done' };
  assert.equal(Street.nextStop(state, 'h9-story-3'), null);
  assert.equal(Street.nextStop(state, 'unknown'), null);
});

test('late pack responses cannot replace a more recently selected chapter', async () => {
  const resolvers = {}, states = [];
  const loader = Street.createLoader((level) => new Promise((resolve) => { resolvers[level] = resolve; }), (state) => states.push(state));
  const first = loader.load(Street.getChapter('neighbors'));
  const second = loader.load(Street.getChapter('world'));
  resolvers[9](true);
  assert.equal(await second, true);
  resolvers[2](false);
  assert.equal(await first, false);
  assert.deepEqual(states, ['loading', 'loading', 'ready']);
});

test('failed packs can retry and cancellation suppresses stale readiness', async () => {
  let attempts = 0;
  const states = [];
  const loader = Street.createLoader(async () => { if (++attempts === 1) throw Error('offline'); return true; }, (state) => states.push(state));
  assert.equal(await loader.load(Street.getChapter('research')), false);
  assert.equal(await loader.load(Street.getChapter('research')), true);
  const late = loader.load(Street.getChapter('research'));
  loader.cancel();
  assert.equal(await late, false);
  assert.deepEqual(states, ['loading', 'error', 'loading', 'ready', 'loading']);
});


test('all map shadowing phrases reference existing items without creating completion or SRS cards', () => {
  const before = JSON.stringify(C.items);
  for (const stop of Street.stops) {
    const source = Street.shadowSource(stop, C.lessons[stop.lessonId], C.items);
    assert.ok(source, stop.id);
    assert.ok(C.items[source.itemId]);
    assert.equal(source.skill, 'speak');
    assert.equal(source.hanzi, Street.phraseFor(stop, C.lessons[stop.lessonId]).zh);
  }
  assert.equal(JSON.stringify(C.items), before);
  assert.equal(Street.shadowSource(Street.get('price'), null, C.items), null);
});

test('review street reaches each encounter from spawn and movement stops at all four edges', () => {
  const game = require('../dist/js/review-game.js');
  let p = [0, 2];
  for (const d of ['left','down','right','up','up','up']) p=game.move(p,d);
  assert.deepEqual(p,[1,0]); assert.equal(game.spot(p),'talk');
  for (const d of ['right','right','down']) p=game.move(p,d);
  assert.equal(game.spot(p),'pairs');
  assert.deepEqual(game.move(game.move(p,'right'),'right'),[4,1]);
  assert.equal(game.talks.length,9);
  for(const scene of game.talks) {
    assert.equal(scene.length,2);
    for(const [question,meaning,answer,distractor] of scene) {
      assert.ok(question && meaning && answer && distractor);
      assert.notEqual(answer,distractor);
    }
  }
});

test('mission stamps survive reload and combine across devices without writing lesson scores', () => {
  const {createStore,mergeStates}=require('../dist/js/store.js');
  const mem=new Map(), storage={setItem:(k,v)=>mem.set(k,v),getItem:k=>mem.get(k),removeItem:k=>mem.delete(k)};
  const first=createStore({storage}), second=createStore();
  first.stampGame(9,'talk'); first.stampGame(9,'talk'); first.stampGame(10,'pairs');
  second.stampGame(9,'pairs');
  const saved=createStore({storage}).state, combined=mergeStates(saved,second.state);
  assert.deepEqual(saved.gameStamps,{'9/talk':true});
  assert.deepEqual(combined.gameStamps,{'9/talk':true,'9/pairs':true});
  assert.deepEqual(combined.gameStamps,mergeStates(second.state,saved).gameStamps);
  assert.deepEqual(combined.attempts,[]); assert.deepEqual(combined.lessons,{});
});

test('each listening station offers three distinct sentence meanings and playable source files', () => {
  const game = require('../dist/js/review-game.js');
  const { words } = require('../dist/js/recall.js');
  assert.equal(game.spot([1, 2]), 'listen');
  for (let level = 1; level <= 9; level++) {
    const items = [...words.values()].filter(word => word.level === level);
    assert.equal(items.length, 3);
    assert.equal(new Set(items.map(word => word.translation)).size, 3);
    for (const word of items) {
      assert.equal(word.audio.text, word.model);
      assert.ok(fs.statSync(path.join(__dirname, '../dist', word.audio.src)).size > 0);
    }
  }
});

test('new listening stamps merge with stamps from the two-stop street', () => {
  const { createStore, mergeStates } = require('../dist/js/store.js');
  const store = createStore();
  store.stampGame(1, 'listen');
  const old = {gameStamps: {'1/talk': true, '1/pairs': true}};
  assert.deepEqual(mergeStates(old, store.state).gameStamps, {
    '1/talk': true, '1/pairs': true, '1/listen': true
  });
});
