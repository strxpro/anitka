// Serwer produkcyjny: pliki z dist + przekaznik pokoi. Start: npm run build && npm start
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { pipeline } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { attachRelay } from './relay.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.glb': 'model/gltf-binary', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff', '.svg': 'image/svg+xml' };

const server = http.createServer((req, res) => {
  let p;
  try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400).end(); return; }
  let file = path.join(root, p);
  if (file !== root && !file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(root, 'index.html');
  const ext = path.extname(file);
  const st = fs.statSync(file), etag = `"${st.size.toString(36)}-${Math.round(st.mtimeMs).toString(36)}"`;
  const head = { etag, 'cache-control': p.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache', 'x-content-type-options': 'nosniff' };
  if (req.headers['if-none-match'] === etag) { res.writeHead(304, head).end(); return; }
  head['content-type'] = TYPES[ext] || 'application/octet-stream';
  // spakowane wersje powstaja przy budowaniu (server/pack.mjs)
  const gz = /\bgzip\b/.test(req.headers['accept-encoding'] || '') && fs.existsSync(file + '.gz');
  if (gz) { head['content-encoding'] = 'gzip'; head.vary = 'accept-encoding'; }
  res.writeHead(200, head);
  if (req.method === 'HEAD') { res.end(); return; }
  pipeline(fs.createReadStream(gz ? file + '.gz' : file), res, () => {});
});
attachRelay(server, { only: true });
const port = process.env.PORT || 8080;
server.listen(port, () => console.log('Scuderia Mikolaj: http://localhost:' + port));
