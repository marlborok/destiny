/** 在本機看網站版：先建置，再放在 http://localhost:5180/destiny/，路徑和 GitHub Pages 一樣有一層資料夾。 */
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize, sep } from 'node:path';
import { build } from './build.mjs';

const root = build(), TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.jpg': 'image/jpeg' };
createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  if (path === '/') return res.writeHead(302, { location: '/destiny/' }).end();
  const file = normalize(join(root, path.replace(/^\/destiny\//, '') || 'index.html'));
  if (!path.startsWith('/destiny/') || !file.startsWith(root + sep) || !existsSync(file) || !statSync(file).isFile()) return res.writeHead(404).end('not found');
  res.writeHead(200, { 'content-type': TYPE[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(readFileSync(file));
}).listen(5180, '127.0.0.1', () => console.log('http://localhost:5180/destiny/'));
