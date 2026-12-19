import http from 'node:http';
import { URL } from 'node:url';
const PORT = Number(process.env.PORT || 8080);
const MAX_BYTES = Number(process.env.MAX_BYTES || 2_000_000);
const TIMEOUT_MS = Number(process.env.TIMEOUT_MS || 20_000);
const USER_AGENT = '2G-Bridge/1.0 (low-bandwidth gateway)';

function send(res, status, body, type = 'text/plain; charset=utf-8') {
  res.writeHead(status, {
    'Content-Type': type,
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body)
  });
  res.end(body);
}

function page() {
  return `<!doctype html><meta name="viewport" content="width=device-width"><title>2G Bridge</title>
<h1>2G Bridge</h1><p>Enter a web address. Images, scripts, stylesheets and large downloads are removed to save data.</p>
<form action="/go"><input name="url" type="url" placeholder="https://example.com" required><button>Open</button></form>`;
}

function cleanHtml(html, baseUrl) {
  return html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<link\b[^>]*>/gi, '')
    .replace(/<img\b[^>]*>/gi, '<p>[image removed]</p>')
    .replace(/<video\b[^>]*>[\s\S]*?<\/video>/gi, '<p>[video removed]</p>')
    .replace(/<audio\b[^>]*>[\s\S]*?<\/audio>/gi, '<p>[audio removed]</p>')
    .replace(/\s(?:src|srcset|poster)=("[^"]*"|'[^']*')/gi, '')
    .replace(/<base\b[^>]*>/gi, '')
    .replace(/href=("|')((?!#|mailto:|tel:|javascript:)[^"']+)\1/gi, (_, q, href) => {
      try { return `href=${q}/go?url=${encodeURIComponent(new URL(href, baseUrl).href)}${q}`; }
      catch { return `href=${q}#${q}`; }
    });
}

function isAllowedTarget(target) {
  if (!['http:', 'https:'].includes(target.protocol)) return false;
  const host = target.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.localhost') || host === '0.0.0.0' || host === '::1') return false;
  if (/^(10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)) return false;
  const allowed = process.env.ALLOWED_HOSTS?.split(',').map(x => x.trim().toLowerCase()).filter(Boolean);
  return !allowed?.length || allowed.some(x => host === x || host.endsWith(`.${x}`));
}

async function fetchPage(rawUrl) {
  const target = new URL(rawUrl);
  if (!isAllowedTarget(target)) throw new Error('Target is not allowed');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const upstream = await fetch(target, {
      signal: controller.signal,
      redirect: 'follow',
      headers: { 'User-Agent': USER_AGENT, 'Accept': 'text/html,text/plain;q=0.9,*/*;q=0.1', 'Accept-Encoding': 'gzip, deflate' }
    });
    if (!isAllowedTarget(new URL(upstream.url))) throw new Error('Redirect target is not allowed');
    if (!upstream.ok) throw new Error(`Upstream returned ${upstream.status}`);
    const type = upstream.headers.get('content-type') || '';
    if (!type.includes('text/html') && !type.includes('text/plain')) throw new Error('Only HTML and text pages are supported');
    const length = Number(upstream.headers.get('content-length') || 0);
    if (length > MAX_BYTES) throw new Error('Page is larger than the configured limit');
    const reader = upstream.body.getReader();
    const chunks = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.length;
      if (total > MAX_BYTES) throw new Error('Page is larger than the configured limit');
      chunks.push(value);
    }
    const body = Buffer.concat(chunks).toString('utf8');
    return { body: type.includes('html') ? cleanHtml(body, target.href) : `<pre>${body.replace(/[&<>]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]))}</pre>`, type: 'text/html; charset=utf-8' };
  } finally { clearTimeout(timer); }
}

const server = http.createServer(async (req, res) => {
  try {
    const requestUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    if (requestUrl.pathname === '/' || requestUrl.pathname === '/index.html') return send(res, 200, page(), 'text/html; charset=utf-8');
    if (requestUrl.pathname !== '/go') return send(res, 404, 'Not found');
    const raw = requestUrl.searchParams.get('url');
    if (!raw) return send(res, 400, 'Missing url parameter');
    const result = await fetchPage(raw);
    send(res, 200, result.body, result.type);
  } catch (error) {
    send(res, 502, `2G Bridge error: ${error.message}`);
  }
});

if (import.meta.url === `file://${process.argv[1].replaceAll('\\', '/')}`) {
  server.listen(PORT, () => console.log(`2G Bridge listening on http://0.0.0.0:${PORT}`));
}

export { cleanHtml, isAllowedTarget, server };

