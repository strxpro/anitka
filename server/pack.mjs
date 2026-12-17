// Po budowaniu: pakuje pliki z dist raz, zeby serwer nie robil tego przy kazdym wejsciu
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist');
let a = 0, b = 0;
for (const f of fs.readdirSync(root, { recursive: true })) {
  if (!/\.(html|js|css|json|webmanifest|svg|glb)$/.test(f)) continue;
  const src = fs.readFileSync(path.join(root, f)), gz = zlib.gzipSync(src, { level: 9 });
  if (gz.length > src.length * 0.95) continue;
  fs.writeFileSync(path.join(root, f + '.gz'), gz);
  a += src.length; b += gz.length;
}
console.log(`spakowane: ${(a / 1e6).toFixed(1)} -> ${(b / 1e6).toFixed(1)} MB`);
