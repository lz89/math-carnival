import { subjects } from './src/site/subjects.js';
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REAL_ROOT = await fs.realpath(__dirname);
const args = process.argv.slice(2);
function getArg(flag, fallback) {
  const idx = args.indexOf(flag);
  return idx !== -1 && args[idx + 1] ? args[idx + 1] : fallback;
}

const PORT = Number(getArg('--port', process.env.PORT || 4173));
const HOST = getArg('--host', process.env.HOST || '127.0.0.1');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.wav': 'audio/wav',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
};

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' https://dictionary.cambridge.org/us/media/english/us_pron/ https://dictionary.cambridge.org/media/english/us_pron/; object-src 'none'; base-uri 'self'; frame-ancestors 'self'",
};

const publicPages = new Set(['/index.html', '/transfer.html', ...subjects.map(subject => '/' + subject.page)]);

function isAllowedPublicPath(pathname) {
  if (publicPages.has(pathname)) return true;
  if (pathname.startsWith('/src/') || pathname.startsWith('/styles/')) {
    const segments = pathname.split('/').filter(Boolean);
    // Reject hidden files/dirs (dotfiles) and path traversal segments
    return segments.every((seg) => seg !== '.' && seg !== '..' && !seg.startsWith('.'));
  }
  return false;
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { ...SECURITY_HEADERS, Allow: 'GET, HEAD', 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Method Not Allowed');
      return;
    }

    let pathname;
    try {
      const reqUrl = new URL(req.url || '/', `http://${HOST}:${PORT}`);
      pathname = decodeURIComponent(reqUrl.pathname);
    } catch {
      res.writeHead(400, { ...SECURITY_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Bad Request');
      return;
    }

    if (pathname === '/') pathname = '/index.html';

    if (!isAllowedPublicPath(pathname)) {
      res.writeHead(403, { ...SECURITY_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }

    const candidate = path.resolve(REAL_ROOT, `.${pathname}`);
    const realFile = await fs.realpath(candidate).catch(() => null);
    if (!realFile || (!realFile.startsWith(REAL_ROOT + path.sep) && realFile !== path.join(REAL_ROOT, 'index.html'))) {
      res.writeHead(404, { ...SECURITY_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }

    const ext = path.extname(realFile).toLowerCase();
    const contentType = MIME_TYPES[ext];
    if (!contentType) {
      res.writeHead(403, { ...SECURITY_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }

    const stat = await fs.stat(realFile).catch(() => null);
    if (!stat || !stat.isFile()) {
      res.writeHead(404, { ...SECURITY_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }

    const headers = {
      ...SECURITY_HEADERS,
      'Content-Type': contentType,
      'Cache-Control': 'no-cache',
      'Content-Length': String(stat.size),
    };

    if (req.method === 'HEAD') {
      res.writeHead(200, headers);
      res.end();
      return;
    }

    const content = await fs.readFile(realFile);
    res.writeHead(200, headers);
    res.end(content);
  } catch {
    res.writeHead(500, { ...SECURITY_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Internal Server Error');
  }
});

server.listen(PORT, HOST, () => {
  console.log(`🎪 趣味数学游园会 已启动: http://${HOST}:${PORT}`);
});
