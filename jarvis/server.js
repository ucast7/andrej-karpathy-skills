// J.A.R.V.I.S. server: serves the UI and the /api endpoints.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as groq from './lib/groq.js';
import * as fish from './lib/fish.js';
import { createMemory } from './lib/memory.js';
import { respond } from './lib/assistant.js';

const ROOT = fileURLToPath(new URL('.', import.meta.url));
if (existsSync(join(ROOT, '.env'))) process.loadEnvFile(join(ROOT, '.env'));

const PUBLIC = join(ROOT, 'public');
const memory = createMemory(join(ROOT, 'data', 'memory.json'));
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml' };

const json = (res, code, body) => {
  res.writeHead(code, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
};

async function readBody(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return Buffer.concat(chunks);
}

async function probe(configured, ping) {
  if (!configured) return 'not_configured';
  try {
    await ping();
    return 'online';
  } catch (err) {
    console.error(err.message);
    return 'error';
  }
}

const routes = {
  'GET /api/status': async (req, res) => {
    json(res, 200, {
      ai: await probe(groq.groqConfigured(), groq.ping),
      voice: await probe(fish.fishConfigured(), fish.ping),
      market: 'not_configured',
      discord: 'not_configured',
    });
  },
  'POST /api/chat': async (req, res) => {
    const { text } = JSON.parse(await readBody(req));
    if (!text?.trim()) return json(res, 400, { error: 'Empty message' });
    json(res, 200, { reply: await respond(memory, text.trim()) });
  },
  'POST /api/stt': async (req, res) => {
    const text = await groq.transcribe(await readBody(req), req.headers['content-type'] || 'audio/webm');
    json(res, 200, { text });
  },
  'POST /api/tts': async (req, res) => {
    if (!fish.fishConfigured()) return json(res, 503, { error: 'Voice not configured' });
    const { text } = JSON.parse(await readBody(req));
    const audio = await fish.speak(text);
    res.writeHead(200, { 'Content-Type': 'audio/mpeg' });
    res.end(audio);
  },
  'GET /api/memory': async (req, res) => json(res, 200, { facts: memory.facts(), history: memory.history() }),
  'DELETE /api/memory/history': async (req, res) => {
    memory.clearHistory();
    json(res, 200, { ok: true });
  },
};

async function serveStatic(req, res) {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
  const file = join(PUBLIC, path === '/' ? 'index.html' : path);
  if (!file.startsWith(PUBLIC)) return json(res, 403, { error: 'Forbidden' });
  try {
    const data = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' });
    res.end(data);
  } catch {
    json(res, 404, { error: 'Not found' });
  }
}

const server = createServer(async (req, res) => {
  const route = routes[`${req.method} ${req.url.split('?')[0]}`];
  try {
    if (route) await route(req, res);
    else await serveStatic(req, res);
  } catch (err) {
    console.error(err);
    if (!res.headersSent) json(res, 500, { error: err.message });
  }
});

const port = Number(process.env.PORT) || 3000;
server.listen(port, '127.0.0.1', () => {
  console.log(`J.A.R.V.I.S. online at http://localhost:${port}`);
  if (!groq.groqConfigured()) console.warn('GROQ_API_KEY missing: chat and speech-to-text are offline.');
  if (!fish.fishConfigured()) console.warn('FISH_API_KEY missing: falling back to the browser voice.');
});
