import test from 'node:test';
import assert from 'node:assert/strict';
import { handleLearningMcp, versions } from '../server/learning-mcp.mjs';
import netlifyHandler from '../netlify/functions/learning-mcp.mjs';
const endpoint = 'https://buzzlingo.example/api/learning-mcp';
function request(method, params = {}, { modern = false, headers = {}, id = 1, omitId = false } = {}) {
  const h = { 'content-type': 'application/json', accept: 'application/json, text/event-stream', 'mcp-protocol-version': modern ? '2026-07-28' : '2025-11-25' };
  if (modern) { params = { ...params, _meta: { 'io.modelcontextprotocol/protocolVersion': '2026-07-28', 'io.modelcontextprotocol/clientCapabilities': {}, ...params._meta } }; h['mcp-method'] = method; if (method === 'tools/call') h['mcp-name'] = params.name; }
  return new Request(endpoint, { method: 'POST', headers: { ...h, ...headers }, body: JSON.stringify({ jsonrpc: '2.0', ...(omitId ? {} : { id }), method, params }) });
}
const call = (name, args = {}, options) => handleLearningMcp(request('tools/call', { name, arguments: args }, options));

test('legacy initialization negotiates supported versions and notifications have empty 202', async () => {
  for (const version of ['2025-11-25', '2025-03-26', 'future']) {
    const r = await handleLearningMcp(request('initialize', { protocolVersion: version, capabilities: {}, clientInfo: { name: 'test', version: '1' } }));
    const j = await r.json(); assert.equal(j.result.protocolVersion, version === 'future' ? '2025-11-25' : version); assert.ok(j.result.capabilities.tools);
  }
  const n = await handleLearningMcp(request('notifications/initialized', {}, { omitId: true }));
  assert.equal(n.status, 202); assert.equal(await n.text(), '');
});
test('modern discovery and catalog work without a session or initialize', async () => {
  const r = await handleLearningMcp(request('server/discover', {}, { modern: true }));
  const j = await r.json(); assert.deepEqual(j.result.supportedVersions, versions); assert.equal(j.result.resultType, 'complete');
  const list = await (await handleLearningMcp(request('tools/list', {}, { modern: true }))).json();
  assert.ok(list.result.tools.some(t => t.name === 'buzzlingo_get_speaking_tutor'));
  assert.ok(list.result.tools.every(t => t.annotations.readOnlyHint && !t.annotations.openWorldHint));
});
test('modern metadata, version, method and encoded name are validated', async () => {
  let r = await handleLearningMcp(request('tools/list', {}, { modern: true, headers: { 'mcp-method': 'tools/call' } }));
  assert.equal(r.status, 400); assert.equal((await r.json()).error.code, -32020);
  r = await handleLearningMcp(request('tools/list', { _meta: { 'io.modelcontextprotocol/clientCapabilities': null } }, { modern: true }));
  assert.equal((await r.json()).error.code, -32602);
  r = await handleLearningMcp(request('tools/list', {}, { headers: { 'mcp-protocol-version': '2099-01-01' } }));
  assert.equal((await r.json()).error.code, -32022);
  const name = 'buzzlingo_list_lessons';
  r = await call(name, {}, { modern: true, headers: { 'mcp-name': `=?base64?${Buffer.from(name).toString('base64')}?=` } });
  assert.equal(r.status, 200);
});
test('all six lesson IDs resolve, omit quiz solutions and describe audio limits', async () => {
  const catalog = (await (await call('buzzlingo_list_lessons')).json()).result.structuredContent;
  assert.equal(catalog.lessons.length, 6);
  for (const l of catalog.lessons) {
    const result = (await (await call('buzzlingo_get_lesson', { lesson_id: l.id })).json()).result.structuredContent;
    assert.equal(result.id, l.id); assert.equal(result.shadowing.stages.length, 4);
    assert.equal(result.quiz.answer, undefined); assert.equal(result.quiz.correctChoice, undefined);
    assert.ok(result.limits.some(s => s.includes('audio')));
  }
});
test('quiz feedback matches authored answers and makes no progress or pronunciation claim', async () => {
  const args = { lesson_id: 'foundation-initials', choice: 2 };
  const a = (await (await call('buzzlingo_check_answer', args)).json()).result;
  const b = (await (await call('buzzlingo_check_answer', args)).json()).result;
  assert.deepEqual(a, b); assert.equal(a.structuredContent.correct, true);
  assert.equal(a.structuredContent.pronunciationAssessed, false); assert.equal(a.structuredContent.progressSaved, false);
  const wrong = (await (await call('buzzlingo_check_answer', { ...args, choice: 1 })).json()).result.structuredContent;
  assert.equal(wrong.correct, false); assert.equal(wrong.correctChoice, 2);
});
test('rejects credentials, extra fields, arbitrary lesson paths, invalid indices and unknown tools', async () => {
  for (const [name, args] of [
    ['buzzlingo_list_lessons', { access_token: 'not-a-real-token' }],
    ['buzzlingo_get_lesson', { lesson_id: '../../secret' }],
    ['buzzlingo_check_answer', { lesson_id: 'foundation-initials', choice: 4 }],
    ['buzzlingo_check_answer', { lesson_id: 'foundation-initials', choice: '2' }],
    ['buzzlingo_get_lesson', []], ['save_progress', {}],
  ]) {
    const r = await call(name, args); assert.equal(r.status, 400); assert.ok((await r.json()).error);
  }
});
test('rejects untrusted Origin, including null, and permits explicit allowlist only', async () => {
  for (const origin of ['https://evil.example', 'null']) {
    const r = await handleLearningMcp(request('tools/list', {}, { headers: { origin } })); assert.equal(r.status, 403);
  }
  const origin = 'https://chatgpt.com';
  const r = await handleLearningMcp(request('tools/list', {}, { headers: { origin } }), { allowedOrigins: [origin] });
  assert.equal(r.status, 200); assert.equal(r.headers.get('access-control-allow-origin'), origin);
});
test('invalid JSON, batches, malformed IDs and large bodies are bounded errors', async () => {
  for (const [body, expected] of [['{', 400], ['[]', 400], [JSON.stringify({ jsonrpc: '2.0', id: null, method: 'ping' }), 400], [' '.repeat(17000), 413]]) {
    const r = await handleLearningMcp(new Request(endpoint, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body }));
    assert.equal(r.status, expected);
  }
});
test('GET does not pretend to provide SSE; invalid Accept and unknown modern method are explicit', async () => {
  assert.equal((await handleLearningMcp(new Request(endpoint))).status, 405);
  assert.equal((await handleLearningMcp(request('ping', {}, { headers: { accept: 'text/html' } }))).status, 406);
  const r = await handleLearningMcp(request('not/a/method', {}, { modern: true })); assert.equal(r.status, 404); assert.equal((await r.json()).error.code, -32601);
});
test('Netlify adapter returns curriculum with no provider key or user account', async () => {
  const r = await netlifyHandler(request('tools/call', { name: 'buzzlingo_list_lessons', arguments: {} }));
  assert.equal(r.status, 200); assert.equal((await r.json()).result.structuredContent.progressSync, false);
});

test('voice roleplays resolve on both protocol paths and the host provides the conversation', async () => {
  for (const modern of [true, false]) {
    for (let level = 1; level <= 9; level++) {
      const response = await call('buzzlingo_get_voice_scenario', { level }, { modern });
      assert.equal(response.status, 200);
      const { result } = await response.json();
      const s = result.structuredContent;
      assert.deepEqual(JSON.parse(result.content[0].text), s);
      assert.equal(s.level, level);
      assert.ok(s.partner && s.learner && s.goal && /[\u4e00-\u9fff]/.test(s.opening));
      assert.equal(s.vocabulary.length, 3);
      assert.equal(s.progressSync, false);
    }
  }
  for (const args of [{}, { level: '2' }, { level: 3.5 }, { level: 0 }, { level: 10 }, { level: 1, transcript: 'example' }]) {
    const r = await call('buzzlingo_get_voice_scenario', args);
    assert.equal((await r.json()).error.code, -32602);
  }
});

test('speaking tutor waits, coaches one sound and moves on only when ready', async () => {
  const tool = 'buzzlingo_get_speaking_tutor';
  for (const modern of [false, true]) {
    const turn = async args => (await (await call(tool, args, { modern })).json()).result.structuredContent;
    assert.equal((await turn({})).stage, 'listen');
    let lesson = 'hello';
    const seen = new Set();
    while (lesson) {
      assert.ok(!seen.has(lesson));
      seen.add(lesson);
      let step = await turn({ lesson });
      assert.ok(step.model.zh.includes(step.chunk), 'The echo must be a chunk from the model sentence: ' + lesson);
      for (const stage of ['listen', 'echo', 'reply', 'transfer']) {
        assert.equal(step.stage, stage);
        const hint = await turn({ lesson, stage, outcome: 'needs_help' });
        assert.equal(hint.stage, stage);
        assert.notEqual(hint.action, step.action);
        const correction = await turn({ lesson, stage, outcome: 'retry_sound' });
        assert.equal(correction.stage, stage);
        assert.ok(correction.pronunciation.exampleTip);
        assert.notEqual(correction.action, hint.action);
        step = await turn({ lesson, stage, outcome: 'ready' });
      }
      assert.equal(step.stage, 'complete');
      assert.equal(step.progressSync, false);
      lesson = step.nextLesson;
    }
    assert.equal(seen.size, 33);
    for (let level = 1; level <= 9; level++) {
      const first = await turn({ level });
      assert.equal(first.level, level);
      assert.ok(first.expectation && first.model.vi && first.partnerLine && first.challenge);
      const second = await turn({ lesson: (await turn({ lesson: first.lesson, stage: 'transfer', outcome: 'ready' })).nextLesson });
      const checkpoint = await turn({ lesson: (await turn({ lesson: second.lesson, stage: 'transfer', outcome: 'ready' })).nextLesson });
      assert.equal(checkpoint.level, level);
      assert.equal(checkpoint.checkpoint, true);
    }
    for (const args of [{ lesson: 'unknown' }, { level: 10 }, { level: null }, { level: '8' }, { level: 9, lesson: 'hello' }, { outcome: 'perfect' }, { stage: 3 }, { transcript: '你好' }]) {
      assert.equal((await (await call(tool, args, { modern })).json()).error.code, -32602);
    }
  }
});
