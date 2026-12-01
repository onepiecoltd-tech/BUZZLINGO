/* Dữ liệu kiểm thử riêng; không gọi coach hoặc tài khoản thật. */
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/npm-tools/node_modules/playwright');
const url = 'file://' + path.resolve(__dirname, '../dist/index.html');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  let checks = 0;
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.route('https://**/*', (r) => r.abort());
    await ctx.addInitScript(() => { window.BuzzConfig = { coachEndpoint: '', supabaseUrl: '', supabaseAnonKey: '' }; });
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(url);
    await page.fill('#obName', 'Lan');
    await page.check('#onboardForm input[name=minutes][value="5"]');
    await page.click('#onboardForm button[type=submit]');
    assert.match(await page.textContent('#planCta'), /bài đầu tiên/); checks++;
    assert.equal(await page.locator('#activityWeek .active').count(), 0); checks++;
    await page.click('#planCta');
    assert.equal(await page.evaluate(() => Buzz.debug.run.lessonId), 'l1-nihao'); checks++;
    await page.click('#closeLesson');
    await page.reload();
    assert.match(await page.textContent('#planCta'), /đang dở/); checks++;

    // Tạo nhiều thẻ tới hạn; phiên dở vẫn được ưu tiên, rồi giới hạn ôn ở 4 thẻ.
    await page.evaluate(() => {
      for (const id of ['你', '好', '你好']) for (const skill of ['read', 'meaning']) Buzz.store.gradeCard(id, skill, 1);
      for (const card of Buzz.store.allCards()) card.dueAt = Date.now() - 1000;
      Buzz.store.setProfile({ minutes: 5 });
    });
    assert.match(await page.textContent('#planCta'), /đang dở/); checks++;
    await page.evaluate(() => Buzz.store.clearSession());
    assert.equal(await page.textContent('#planCta'), 'Ôn 4 thẻ →'); checks++;
    await page.click('#planCta');
    assert.equal(await page.evaluate(() => Buzz.debug.run.kind), 'review');
    assert.equal(await page.evaluate(() => Buzz.debug.run.queue.length), 4); checks++;
    assert.equal(await page.evaluate(() => Buzz.store.dueCards().length), 6); checks++;
    // Trả lời thật qua giao diện, tới kết quả và quay về; không gọi finish giả.
    for (let i = 0; i < 4; i++) {
      const answer = await page.evaluate(() => Buzz.debug.step.answer);
      await page.click(`.answer[data-i="${answer}"]`);
      await page.click('#lessonBtn'); await page.click('#lessonBtn');
    }
    await page.waitForSelector('#finishRun');
    assert.equal(await page.evaluate(() => Buzz.store.stats().today.attempts), 4); checks++;
    assert.equal(await page.evaluate(() => Buzz.store.dueCards().length), 2); checks++;
    await page.click('#finishRun');
    assert.equal(await page.textContent('#planCta'), 'Ôn 2 thẻ →'); checks++;
    assert.equal(await page.locator('#activityWeek .active').count(), 1); checks++;

    await page.evaluate(() => {
      for (let i = 0; i < 4; i++) Buzz.store.recordAttempt({ itemId: '你', skill: 'read', correct: true, xp: 10 });
    });
    assert.match(await page.textContent('#planTitle'), /Đủ một bước tiến/); checks++;
    assert.match(await page.textContent('#planDetail'), /nghỉ và quay lại ngày mai/); checks++;
    await page.reload();
    assert.match(await page.textContent('#planTitle'), /Đủ một bước tiến/); checks++;
    assert.equal(await page.locator('#activityWeek .active').count(), 1); checks++;
    assert.equal(await page.locator('#activityWeek [aria-current=date]').count(), 1); checks++;
    for (const width of [320, 390, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `overflow at ${width}`); checks++;
    }
    await page.setViewportSize({ width: 390, height: 844 });
    fs.mkdirSync(path.resolve(__dirname, '../.shots'), { recursive: true });
    await page.screenshot({ path: path.resolve(__dirname, '../.shots/daily-plan-mobile.png'), fullPage: true });

    // Phiên cũ đã bỏ qua mọi bước không được tính hoàn thành bài.
    await page.evaluate(() => {
      Buzz.store.reset(); Buzz.store.setProfile({ name: 'Lan', minutes: 5 });
      Buzz.store.setSession({ kind: 'lesson', lessonId: 'l1-nihao', queue: [], index: 0, results: [{ skipped: true }], xp: 0 });
    });
    await page.click('#planCta');
    await page.waitForSelector('#retryLesson');
    assert.equal(await page.evaluate(() => Buzz.store.state.lessons['l1-nihao']), undefined); checks++;
    assert.equal(await page.evaluate(() => Buzz.store.stats().totalXp), 0); checks++;
    await page.click('#retryLesson');
    assert.equal(await page.evaluate(() => Buzz.debug.run.lessonId), 'l1-nihao'); checks++;
    assert.ok(await page.evaluate(() => Buzz.debug.run.queue.length > 0)); checks++;
    assert.deepEqual(errors, []); checks++;
    console.log(`PASS: ${checks} daily-plan browser checks; no external service calls.`);
  } finally { await browser.close(); }
})().catch((e) => { console.error(e); process.exitCode = 1; });
