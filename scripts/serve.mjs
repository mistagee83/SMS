// Dependency-free local server for public/ (and engines/ at /engines/), with the same clean URLs as Firebase Hosting.
// Usage: node scripts/serve.mjs [port]
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { dirname, extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'public');
const port = Number(process.argv[2] || process.env.PORT || 5180);

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

const repo = resolve(root, '..');

async function resolveFile(urlPath) {
  // /engines/ comes straight from the repo (the deploy copies it into public/engines/).
  const engines = urlPath.startsWith('/engines/');
  const base = engines ? join(repo, 'engines') : root;
  const full = normalize(join(base, decodeURIComponent(engines ? urlPath.slice('/engines'.length) : urlPath)));
  if (!full.startsWith(base + sep) && full !== base) return null; // no path traversal
  for (const candidate of [full, `${full}.html`, join(full, 'index.html')]) {
    try { if ((await stat(candidate)).isFile()) return candidate; } catch { /* next */ }
  }
  return null;
}

createServer(async (req, res) => {
  const file = await resolveFile(new URL(req.url, 'http://localhost').pathname);
  if (!file) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
    return;
  }
  res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' });
  res.end(await readFile(file));
}).listen(port, () => console.log(`SMS dev server: http://localhost:${port}`));
