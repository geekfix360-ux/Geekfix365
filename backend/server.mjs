import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { appendCallbackRequest } from './connectors/google-sheets.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const mime = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.png':'image/png', '.webp':'image/webp', '.svg':'image/svg+xml', '.ico':'image/x-icon' };

async function loadEnv() {
  try {
    const raw = await readFile(path.join(here, '.env'), 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
      if (match && process.env[match[1]] === undefined) process.env[match[1]] = match[2].replace(/^(["'])(.*)\1$/, '$2');
    }
  } catch {}
}
const sendJson = (res, status, body) => { res.writeHead(status, { 'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store' }); res.end(JSON.stringify(body)); };
async function bodyJson(req) {
  let raw=''; for await (const chunk of req) { raw += chunk; if (raw.length > 20000) throw new Error('Request is too large'); }
  return JSON.parse(raw || '{}');
}
function validRecord(r) {
  return typeof r.name === 'string' && r.name.trim() && typeof r.phone === 'string' && r.phone.trim() &&
    typeof r.state === 'string' && r.state.trim() && typeof r.problem === 'string' && r.problem.trim() && r.privacyConsent === true;
}

await loadEnv();
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (req.method === 'GET' && url.pathname === '/api/health') return sendJson(res, 200, { ok:true });
  if (req.method === 'GET' && url.pathname === '/api/site-config') return sendJson(res, 200, { phone:process.env.SUPPORT_PHONE || '', email:process.env.SUPPORT_EMAIL || '' });
  if (req.method === 'POST' && url.pathname === '/api/callback') {
    try {
      const record = await bodyJson(req);
      if (!validRecord(record)) return sendJson(res, 400, { ok:false, error:'Please complete all required fields and accept the privacy notice.' });
      record.submittedAt = new Date().toISOString();
      await appendCallbackRequest(record);
      return sendJson(res, 200, { ok:true });
    } catch (error) {
      console.error('Callback submission failed:', error.message);
      return sendJson(res, 503, { ok:false, error:'We could not save your request right now. Please try again later or call us.' });
    }
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return sendJson(res, 405, { ok:false, error:'Method not allowed' });
  let requested;
  try {
    requested = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
  } catch {
    return sendJson(res, 400, { ok:false, error:'Invalid path' });
  }

  // Never serve hidden files, environment files, credentials, or private keys.
  const segments = requested.split('/').filter(Boolean);
  const blockedSegment = segments.some((segment) =>
    segment.startsWith('.') ||
    /^\\.env(?:\\.|$)/i.test(segment) ||
    /^(?:credentials|service-account|secrets)(?:[-_.].*)?\\.json$/i.test(segment) ||
    /\\.(?:pem|key|p12|pfx)$/i.test(segment)
  );
  if (blockedSegment) return sendJson(res, 404, { ok:false, error:'Not found' });

  const resolved = path.resolve(root, `.${requested}`);
  if (!resolved.startsWith(root + path.sep) && resolved !== root) return sendJson(res, 403, { ok:false });
  try {
    const info = await stat(resolved);
    if (!info.isFile()) throw new Error('Not a file');
    const data = await readFile(resolved);
    res.writeHead(200, { 'Content-Type':mime[path.extname(resolved)] || 'application/octet-stream' });
    return res.end(req.method === 'HEAD' ? undefined : data);
  } catch { return sendJson(res, 404, { ok:false, error:'Not found' }); }
});
const port = Number(process.env.PORT || 3000);
server.listen(port, () => console.log(`GeekFix365 running at http://localhost:${port}`));
