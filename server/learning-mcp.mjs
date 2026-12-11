/* Public curriculum only. No user database, credentials, model calls or billing.
 * Stateless Streamable HTTP: 2026-07-28 plus legacy initialize clients. */
import Foundations from '../dist/js/foundations.js';
import Shadowing from '../dist/js/shadowing.js';
import VoicePractice from '../dist/js/voice-practice.js';
import SpeakingTutor from '../dist/js/speaking-tutor.js';
const course = Foundations.create();
const modernVersion = '2026-07-28';
export const versions = [modernVersion, '2025-11-25', '2025-06-18', '2025-03-26'];
const info = { name: 'buzzlingo-learning', version: '0.4.0' };
const capabilities = { tools: { listChanged: false } };
const instructions = 'For guided speaking lessons, use buzzlingo_get_speaking_tutor with the requested HSK level, or no arguments for a complete beginner. Teach only the returned stage and wait for a response. For spoken Mandarin roleplay, get the voice scenario for the requested HSK level (1–9). The host conducts the conversation, one turn at a time. For beginners studying phonetics, use the six foundation lessons. Start with meaning and listening, then initials/finals/tones, rhythm and useful phrases. Do not expose quiz answers before the learner tries. Audio and pronunciation assessment are not provided by this connector. The six foundation lessons are a pilot. Do not claim web-app progress is synchronized. Never ask for an API key or provider credential.';
const schema = (properties = {}, required = []) => ({ type: 'object', properties, required, additionalProperties: false });
const lessonId = { type: 'string', enum: course.order };
const annotations = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
export const toolDefinitions = [
  { name: 'buzzlingo_list_lessons', description: 'List the six pilot Mandarin phonetics lessons in recommended order. Public curriculum; no personal progress.', inputSchema: schema() },
  { name: 'buzzlingo_get_lesson', description: 'Get an authored explanation, examples, an unanswered quiz and a guided Shadowing sequence. Teach one stage at a time.', inputSchema: schema({ lesson_id: lessonId }, ['lesson_id']) },
  { name: 'buzzlingo_get_voice_scenario', description: 'Get one Mandarin speaking roleplay for a Vietnamese learner at HSK 1–9. Returns roles, vocabulary, an opening question and coaching. The host handles voice.', inputSchema: schema({ level: { type: 'integer', minimum: 1, maximum: 9 } }, ['level']) },
  { name: 'buzzlingo_get_speaking_tutor', description: 'Teach a live Mandarin speaking session for Vietnamese learners from zero through HSK 9. Start with {} for beginners or level 1–9. After each stage, request the next teaching move using only the lesson, stage and outcome. The host speaks and listens. Do not send transcripts or audio.',
    inputSchema: schema({ lesson: { type: 'string', enum: SpeakingTutor.lessons.map(l => l.id) },
      level: { type: 'integer', minimum: 0, maximum: 9 }, stage: { type: 'string', enum: SpeakingTutor.stages }, outcome: { type: 'string', enum: SpeakingTutor.outcomes } }) },
  { name: 'buzzlingo_check_answer', description: 'Check a learner-selected option in a pilot lesson, only after the learner answers. Returns feedback; no XP or progress writes. Not a pronunciation score.', inputSchema: schema({ lesson_id: lessonId, choice: { type: 'integer', minimum: 1, maximum: 4 } }, ['lesson_id', 'choice']) },
].map(t => ({ ...t, annotations, securitySchemes: [{ type: 'noauth' }] }));
const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const textResult = value => ({ content: [{ type: 'text', text: JSON.stringify(value) }], structuredContent: value, isError: false });
function callTool(name, args) {
  const definition = toolDefinitions.find(t => t.name === name);
  if (!definition) return { error: { code: -32602, message: 'Unknown tool' } };
  const s = definition.inputSchema;
  if (!object(args) || Object.keys(args).some(k => !Object.hasOwn(s.properties, k)) || s.required.some(k => !Object.hasOwn(args, k))) return { error: { code: -32602, message: 'Invalid tool arguments' } };
  if (name === 'buzzlingo_list_lessons') return { result: textResult({ pilot: true, progressSync: false, lessons: course.order.map(id => ({ id, title: course.lessons[id].title, goal: course.lessons[id].intro })) }) };
  if (name === 'buzzlingo_get_voice_scenario') {
    const scenario = VoicePractice.scenario(args.level);
    return scenario ? { result: textResult(scenario) } : { error: { code: -32602, message: 'level must be an integer from 1 to 9' } };
  }
  if (name === 'buzzlingo_get_speaking_tutor') {
    const turn = SpeakingTutor.lessonTurn(args);
    return turn ? { result: textResult(turn) } : { error: { code: -32602, message: 'Unknown speaking lesson, level, stage or outcome' } };
  }
  if (!course.order.includes(args.lesson_id)) return { error: { code: -32602, message: 'Unknown lesson_id' } };
  const lesson = course.lessons[args.lesson_id];
  const [note, quiz, shadow] = lesson.stepIds.map(id => course.steps.find(s => s.id === id));
  if (name === 'buzzlingo_get_lesson') return { result: textResult({
    id: lesson.id, title: lesson.title, goal: lesson.intro, explanation: note.grammar.note, examples: note.grammar.ex,
    quiz: { question: quiz.prompt, options: quiz.options.map((o, i) => ({ choice: i + 1, text: o[0] })), requiresAudio: !!quiz.audio },
    shadowing: { hanzi: shadow.hanzi, pinyin: shadow.pinyin, meaning: shadow.meaning, stages: [...Shadowing.stages, { title: '4 · Che mẫu và tự nói lại', text: 'Thử nói từ ý nghĩa khi che mẫu, sau đó mở mẫu đối chiếu. Tự đánh giá, chưa chấm phát âm.' }] },
    limits: ['Nội dung thử nghiệm cần giáo viên duyệt.', 'Connector không cung cấp audio hoặc ghi âm. Nếu nền tảng không phát được Mandarin, bỏ qua bài chỉ kiểm tra bằng âm thanh; không đưa chữ đáp án thay âm mẫu.', 'Không lưu kết quả vào tài khoản BUZZLINGO.'],
  }) };
  if (!Number.isInteger(args.choice) || args.choice < 1 || args.choice > quiz.options.length) return { error: { code: -32602, message: 'Choice is outside this question' } };
  return { result: textResult({ correct: args.choice - 1 === quiz.answer, correctChoice: quiz.answer + 1, answer: quiz.options[quiz.answer][0], explanation: quiz.explain, pronunciationAssessed: false, progressSaved: false }) };
}

const maxBytes = 16384;
async function boundedBody(request) {
  if (Number(request.headers.get('content-length')) > maxBytes) throw new RangeError('large');
  const reader = request.body?.getReader(); if (!reader) return '';
  const parts = []; let length = 0;
  try {
    while (true) {
      const { value, done } = await reader.read(); if (done) break;
      length += value.byteLength;
      if (length > maxBytes) { await reader.cancel(); throw new RangeError('large'); }
      parts.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(length); let offset = 0;
  for (const p of parts) { bytes.set(p, offset); offset += p.length; }
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}
function decodeName(value) {
  if (!value?.startsWith('=?base64?') || !value.endsWith('?=')) return value;
  try { return Buffer.from(value.slice(9, -2), 'base64').toString('utf8'); } catch { return null; }
}
export async function handleLearningMcp(request, { allowedOrigins = [] } = {}) {
  const origin = request.headers.get('origin');
  const headers = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', vary: 'Origin' };
  const reply = (body, status = 200) => new Response(body === null ? null : JSON.stringify(body), { status, headers });
  const error = (id, code, message, status = 400, data) => reply({ jsonrpc: '2.0', ...(id == null ? {} : { id }), error: { code, message, ...(data ? { data } : {}) } }, status);
  // Empty Origin is normal for cloud MCP clients. An Origin must be explicitly trusted.
  if (origin && !allowedOrigins.includes(origin)) return error(null, -32600, 'Origin not allowed', 403);
  if (origin) headers['access-control-allow-origin'] = origin;
  if (request.method === 'OPTIONS') {
    headers['access-control-allow-methods'] = 'POST, OPTIONS';
    headers['access-control-allow-headers'] = 'Content-Type, Accept, MCP-Protocol-Version, Mcp-Method, Mcp-Name';
    return reply(null, 204);
  }
  if (request.method !== 'POST') { headers.allow = 'POST, OPTIONS'; return error(null, -32600, 'Use MCP POST', 405); }
  if (!(request.headers.get('content-type') || '').toLowerCase().startsWith('application/json')) return error(null, -32600, 'JSON required', 415);
  const accept = (request.headers.get('accept') || '').toLowerCase();
  if (!accept.includes('application/json') || !accept.includes('text/event-stream')) return error(null, -32600, 'Accept JSON and event streams', 406);
  let message;
  try { message = JSON.parse(await boundedBody(request)); } catch (e) { return error(null, e instanceof RangeError ? -32600 : -32700, e instanceof RangeError ? 'Request too large' : 'Invalid JSON', e instanceof RangeError ? 413 : 400); }
  if (!object(message) || message.jsonrpc !== '2.0' || typeof message.method !== 'string' || (message.params !== undefined && !object(message.params))) return error(null, -32600, 'Invalid JSON-RPC request');
  const hasId = Object.hasOwn(message, 'id');
  if (hasId && typeof message.id !== 'string' && !Number.isSafeInteger(message.id)) return error(null, -32600, 'Invalid request ID');
  const { id, method } = message, params = message.params || {};
  if (method === 'initialize' && hasId) {
    if (typeof params.protocolVersion !== 'string' || !object(params.capabilities) || !object(params.clientInfo) || typeof params.clientInfo.name !== 'string' || typeof params.clientInfo.version !== 'string') return error(id, -32602, 'Invalid initialization');
    const version = versions.slice(1).includes(params.protocolVersion) ? params.protocolVersion : '2025-11-25';
    return reply({ jsonrpc: '2.0', id, result: { protocolVersion: version, capabilities, serverInfo: info, instructions } });
  }
  const meta = params._meta || {}, bodyVersion = meta['io.modelcontextprotocol/protocolVersion'];
  const headerVersion = request.headers.get('mcp-protocol-version');
  const modern = !!bodyVersion || headerVersion === modernVersion;
  const version = bodyVersion || headerVersion || '2025-03-26';
  if (!versions.includes(version)) return error(id, -32022, 'Unsupported protocol version', 400, { supported: versions, requested: version });
  if (modern) {
    if (!object(meta) || typeof bodyVersion !== 'string' || !object(meta['io.modelcontextprotocol/clientCapabilities'])) return error(id, -32602, 'Missing per-request metadata');
    if (bodyVersion !== modernVersion) return error(id, -32022, 'Use initialization for legacy versions', 400, { supported: [modernVersion], requested: bodyVersion });
    if (headerVersion !== bodyVersion || request.headers.get('mcp-method') !== method || (method === 'tools/call' && decodeName(request.headers.get('mcp-name')) !== params.name)) return error(id, -32020, 'Header mismatch');
  }
  if (!hasId) {
    if (!modern && ['notifications/initialized', 'notifications/cancelled'].includes(method)) return reply(null, 202);
    return error(null, -32600, 'Unsupported notification');
  }
  let result;
  if (method === 'ping') result = {};
  else if (method === 'server/discover' && modern) result = { supportedVersions: versions, capabilities, instructions };
  else if (method === 'tools/list') {
    if (params.cursor !== undefined) return error(id, -32602, 'Invalid cursor');
    result = { tools: toolDefinitions };
  } else if (method === 'tools/call') {
    const call = callTool(params.name, params.arguments ?? {});
    if (call.error) return error(id, call.error.code, call.error.message);
    result = call.result;
  } else return error(id, -32601, 'Method not found', modern ? 404 : 200);
  if (modern) result = { ...result, resultType: 'complete', _meta: { 'io.modelcontextprotocol/serverInfo': info } };
  return reply({ jsonrpc: '2.0', id, result });
}
