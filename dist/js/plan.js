/* Kế hoạch học hằng ngày: chỉ dùng tiến độ thật, không gọi mạng. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./store.js'));
  else (root.Buzz = root.Buzz || {}).Plan = factory(root.Buzz.Store);
})(typeof self !== 'undefined' ? self : this, function (Store) {
  'use strict';
  const GOALS = { 5: 8, 10: 16, 15: 24 };
  const REVIEW_LIMITS = { 5: 4, 10: 6, 15: 8 };
  const PURPOSES = { talk: 'Giao tiếp mỗi ngày', travel: 'Tự tin khi đi du lịch', study: 'Tiếng Trung cho học tập và công việc', hsk: 'Xây nền tảng HSK' };

  function recentDays(days, now) {
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(now);
      d.setDate(d.getDate() - (6 - i)); // ngày lịch, không trừ 24h qua DST
      const key = Store.dayKey(d.getTime());
      return { key, label: `${d.getDate()}/${d.getMonth() + 1}`, today: i === 6, active: (days[key]?.attempts || 0) > 0 };
    });
  }

  function isReturning(state) {
    return !!(state.session || state.attempts?.length || Object.keys(state.lessons || {}).length || Object.keys(state.cards || {}).length || Object.values(state.days || {}).some(d => d.attempts > 0));
  }

  function daily({ state, dueCount = 0, nextLesson = null, now = Date.now() }) {
    const profile = state.profile || {}, minutes = GOALS[profile.minutes] ? profile.minutes : 10;
    const today = state.days[Store.dayKey(now)] || {};
    const target = GOALS[minutes], attempts = today.attempts || 0;
    const reviewLimit = REVIEW_LIMITS[minutes], reviewCount = Math.min(dueCount, reviewLimit);
    const done = attempts >= target;
    let action;
    if (state.session && nextLesson && state.session.lessonId === nextLesson.id) {
      action = { kind: 'resume', title: 'Tiếp tục từ chỗ bạn dừng', detail: nextLesson.title, cta: 'Tiếp tục bài đang dở →' };
    } else if (dueCount > 0) {
      action = { kind: 'review', title: `Ôn ${reviewCount} thẻ đến hạn`, detail: `${dueCount} thẻ đang chờ. Bắt đầu một lượt ngắn, không cần ôn hết hôm nay.`, cta: `Ôn ${reviewCount} thẻ →` };
    } else if (nextLesson) {
      action = { kind: 'lesson', title: nextLesson.title, detail: `${nextLesson.foundation ? 'Nền tảng phát âm' : `HSK ${nextLesson.level || 1}`} · Khoảng ${nextLesson.minutes} phút · Có thể dừng và học tiếp sau.`, cta: attempts || Object.keys(state.lessons).length ? 'Học bài tiếp theo →' : 'Bắt đầu bài đầu tiên →' };
    } else {
      action = { kind: 'practice', title: 'Củng cố những gì đã học', detail: 'Một lượt luyện tổng hợp từ những nội dung bạn đã gặp.', cta: 'Luyện tổng hợp →' };
    }
    return { ...action, minutes, target, attempts, done, reviewLimit, purpose: PURPOSES[profile.goal] || PURPOSES.talk, days: recentDays(state.days, now) };
  }
  return { daily, recentDays, isReturning, GOALS, REVIEW_LIMITS };
});
