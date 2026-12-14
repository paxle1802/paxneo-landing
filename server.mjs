import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 8087);
const HOST = process.env.HOST || '127.0.0.1';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.dmg': 'application/x-apple-diskimage',
  '.pdf': 'application/pdf',
};

const BLOCKED_TOP = new Set(['api', 'lib', 'node_modules', '.git', '.vercel']);
const BLOCKED_FILES = new Set(['server.mjs', 'package.json', 'package-lock.json', 'vercel.json', 'CNAME', 'admin.html']);

function checkRedirect(pathname) {
  if (pathname === '/hp10x') return '/hp-printer-driver-macos';
  if (pathname.startsWith('/hp10x/')) return '/hp-printer-driver-macos/' + pathname.slice('/hp10x/'.length);
  if (pathname === '/cardcycle' || pathname.startsWith('/cardcycle/')) return '/memcredit' + pathname.slice('/cardcycle'.length);
  if (pathname === '/memcard' || pathname.startsWith('/memcard/')) return '/memcredit' + pathname.slice('/memcard'.length);
  return null;
}

function safeResolve(urlPath) {
  let decoded;
  try { decoded = decodeURIComponent(urlPath); } catch { return null; }
  const clean = path.posix.normalize('/' + decoded).replace(/^\/+/, '');
  const firstSeg = clean.split('/')[0];
  if (!clean || BLOCKED_TOP.has(firstSeg) || firstSeg.startsWith('.')) return null;
  if (BLOCKED_FILES.has(clean)) return null;
  const full = path.resolve(ROOT, clean);
  if (!full.startsWith(ROOT)) return null;
  return full;
}

function findFile(urlPath) {
  const candidates = [];
  if (urlPath === '/' || urlPath === '') {
    candidates.push('/index.html');
  } else {
    const trimmed = urlPath.replace(/\/+$/, '');
    candidates.push(trimmed);
    candidates.push(trimmed + '.html');
    candidates.push(trimmed + '/index.html');
  }
  for (const c of candidates) {
    const fp = safeResolve(c);
    if (!fp) continue;
    try {
      const st = fs.statSync(fp);
      if (st.isFile()) return fp;
    } catch {}
  }
  return null;
}

const server = http.createServer((req, res) => {
  const u = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  if (u.pathname === '/healthz') {
    const body = JSON.stringify({ ok: true, service: 'paxneo-web' });
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    return res.end(body);
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain' });
    return res.end('Method Not Allowed');
  }
  const redir = checkRedirect(u.pathname);
  if (redir) {
    res.writeHead(301, { Location: redir + u.search });
    return res.end();
  }
  const fp = findFile(u.pathname);
  if (!fp) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Not Found');
  }
  const ext = path.extname(fp).toLowerCase();
  const isAsset = u.pathname.startsWith('/assets/') || ext === '.dmg' || ext === '.png' || ext === '.svg' || ext === '.woff2';
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': isAsset ? 'public, max-age=604800' : 'public, max-age=300',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
  });
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(fp).pipe(res);
});

server.listen(PORT, HOST, () => {
  console.log(`[paxneo-web] listening on http://${HOST}:${PORT}`);
});
