// Local protocol testing only. Remote ChatGPT/Claude need a deployed HTTPS URL.
import { createServer } from 'node:http';
import { handleLearningMcp } from '../server/learning-mcp.mjs';
const port = Number(process.env.BUZZLINGO_MCP_PORT || 8788);
const server = createServer(async (req, res) => {
  if (req.url !== '/api/learning-mcp') { res.writeHead(404); return res.end(); }
  try {
    const request = new Request(`http://127.0.0.1:${port}${req.url}`, { method: req.method, headers: req.headers, ...(['GET', 'HEAD'].includes(req.method) ? {} : { body: req, duplex: 'half' }) });
    const response = await handleLearningMcp(request, { allowedOrigins: [`http://127.0.0.1:${port}`] });
    res.writeHead(response.status, Object.fromEntries(response.headers)); res.end(await response.text());
  } catch { res.writeHead(500); res.end('Request failed'); }
});
server.requestTimeout = 10000;
server.listen(port, '127.0.0.1', () => console.log(`BUZZLINGO MCP: http://127.0.0.1:${port}/api/learning-mcp`));
