const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { daily, recentDays } = require('../dist/js/plan.js');
const { emptyState, createStore, dayKey, mergeStates } = require('../dist/js/store.js');
const T = new Date(2026, 10, 30, 10).getTime();
const lesson = { id: 'l1', title: 'Chào hỏi', minutes: 8, level: 1 };
const plan = (state, extra = {}) => daily({ state, nextLesson: lesson, now: T, ...extra });

test('Người mới: bài đầu tiên, lịch trống, mục tiêu mặc định', () => {
  const p = plan(emptyState());
  assert.equal(p.kind, 'lesson');
  assert.equal(p.cta, 'Bắt đầu bài đầu tiên →');
  assert.equal(p.target, 16);
  assert.equal(p.done, false);
  assert.equal(p.days.filter((d) => d.active).length, 0);
});
test('Ưu tiên bài dở, rồi ôn đến hạn trước nội dung mới; không bỏ phiên cũ', () => {
  const state = emptyState(); state.session = { lessonId: 'l1' };
  assert.equal(plan(state, { dueCount: 30 }).kind, 'resume');
  state.session = null;
  assert.equal(plan(state, { dueCount: 30 }).kind, 'review');
  assert.equal(plan(state).kind, 'lesson');
  assert.equal(plan(state, { nextLesson: null }).kind, 'practice');
});
test('Quỹ thời gian giới hạn lượt ôn; hàng đợi ngắn không bị đếm dư', () => {
  for (const [minutes, limit, target] of [[5, 4, 8], [10, 6, 16], [15, 8, 24]]) {
    const state = emptyState(); state.profile = { minutes };
    const p = plan(state, { dueCount: 40 });
    assert.equal(p.reviewLimit, limit); assert.equal(p.target, target);
    assert.equal(p.title, `Ôn ${limit} thẻ đến hạn`);
    assert.equal(plan(state, { dueCount: 2 }).title, 'Ôn 2 thẻ đến hạn');
  }
});
test('Mục tiêu ngày và nhịp học độc lập; không cộng hôm qua vào hôm nay', () => {
  const state = emptyState(); state.profile = { minutes: 5, goal: 'travel' };
  state.days['2026-11-29'] = { attempts: 100, xp: 1000 };
  state.days['2026-11-30'] = { attempts: 1, xp: 10 };
  let p = plan(state);
  assert.equal(p.done, false); assert.equal(p.days.at(-1).active, true);
  assert.equal(p.attempts, 1); assert.match(p.purpose, /du lịch/);
  state.days['2026-11-30'].attempts = 8;
  assert.equal(plan(state).done, true);
  p = plan(state, { now: T + 86400000 });
  assert.equal(p.done, false); assert.equal(p.attempts, 0);
});
test('Lịch qua tháng/năm, ngày rỗng không tính là có học', () => {
  const days = recentDays({ '2026-12-31': { attempts: 1 }, '2027-01-01': { attempts: 0 } }, new Date(2027, 0, 1, 10).getTime());
  assert.deepEqual(days.map((d) => d.key), ['2026-12-26', '2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01']);
  assert.equal(days.filter((d) => d.active).length, 1);
  assert.equal(days.at(-1).today, true);
});
test('XP tích luỹ không mất sau giới hạn 3.000 lượt, reload hoặc gộp cloud', () => {
  const data = new Map();
  const storage = { getItem: (k) => data.get(k), setItem: (k, v) => data.set(k, v), removeItem: (k) => data.delete(k) };
  let now = T;
  const s = createStore({ now: () => now });
  for (let i = 0; i < 3010; i++) { now++; s.recordAttempt({ itemId: '你', skill: 'read', correct: true, xp: 10 }); }
  assert.equal(s.state.attempts.length, 3000);
  assert.equal(s.stats().totalXp, 30100);
  const loaded = createStore({ storage, now: () => now });
  loaded.replaceState(mergeStates(s.state, s.state));
  assert.equal(createStore({ storage }).stats().totalXp, 30100);
});
test('Bỏ qua mọi bước không đánh dấu hoàn thành; làm sai vẫn được ghi tiến độ', () => {
  const s = createStore({ now: () => T });
  assert.equal(s.completeLesson('l1', { score: 0, total: 0 }), false);
  assert.equal(s.state.lessons.l1, undefined);
  assert.equal(s.completeLesson('l1', { score: 0, total: 3 }), true);
  assert.equal(s.state.lessons.l1.status, 'done');
});
test('Streak và lịch không lặp/mất ngày qua DST', () => {
  // 00:30 ngay sau ngày đồng hồ lùi: trừ 24h sẽ lặp lại 1/11.
  const script = `const assert = require('node:assert/strict');
    const { createStore, dayKey } = require('./dist/js/store.js');
    const { recentDays } = require('./dist/js/plan.js');
    const now = new Date(2026, 10, 2, 0, 30).getTime();
    const s = createStore({ now: () => now });
    for (const key of ['2026-10-31','2026-11-01','2026-11-02']) s.state.days[key] = { attempts: 1, xp: 10 };
    assert.equal(s.stats().streak, 3); assert.equal(s.stats().weekDays, 3);
    assert.equal(new Set(recentDays(s.state.days, now).map(d => d.key)).size, 7);`;
  execFileSync(process.execPath, ['-e', script], { cwd: require('node:path').resolve(__dirname, '..'), env: { ...process.env, TZ: 'America/New_York' } });
});

test('Returning home uses learning state, including old activity, but not a profile alone', () => {
  const { isReturning } = require('../dist/js/plan.js');
  const state = emptyState(); state.profile = { name: 'Lan' };
  assert.equal(isReturning(state), false);
  for (const patch of [{ session: { lessonId: 'l1' } }, { attempts: [{}] }, { lessons: { l1: { status: 'done' } } }, { cards: { c: {} } }, { days: { '2020-01-01': { attempts: 1 } } }]) {
    assert.equal(isReturning({ ...state, ...patch }), true);
  }
  assert.equal(isReturning(emptyState()), false);
});
test('Foundation suggestions do not masquerade as HSK lessons', () => {
  assert.match(plan(emptyState(), { nextLesson: { ...lesson, foundation: true } }).detail, /Nền tảng phát âm/);
});
