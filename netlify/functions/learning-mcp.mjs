import { handleLearningMcp } from '../../server/learning-mcp.mjs';
export default request => handleLearningMcp(request, {
  allowedOrigins: [process.env.URL, process.env.DEPLOY_PRIME_URL, 'https://chatgpt.com', 'https://claude.ai', 'https://gemini.google.com', ...(process.env.MCP_ALLOWED_ORIGINS || '').split(',')].filter(Boolean),
});
export const config = { path: '/api/learning-mcp' };
