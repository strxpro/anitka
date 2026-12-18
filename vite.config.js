import fs from 'node:fs';
import { defineConfig } from 'vite';
import { attachRelay } from './server/relay.mjs';

// list: na serwerze ze zmiennej LIST, na komputerze z pliku list.txt
const txt = process.env.LIST || (fs.existsSync('list.txt') ? fs.readFileSync('list.txt', 'utf8') : '');
if (!txt.trim()) console.warn('UWAGA: brak tresci listu (zmienna LIST albo plik list.txt)');
const list = (txt.trim() ? txt : 'Anitko,\n\nWesołych Świąt!\n\nTwój Claudio').replace(/\r/g, '').replace(/^\uFEFF/, '');

export default defineConfig({
  define: { __LIST__: JSON.stringify(list) },
  server: { port: 5180, strictPort: true },
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 },
  plugins: [
    // zmiana w list.txt uruchamia serwer od nowa, zeby gra miala swieza tresc listow
    { name: 'pokoje', configureServer(s) { attachRelay(s.httpServer); s.watcher.add('list.txt'); s.watcher.on('change', (f) => { if (f.replace(/\\/g, '/').endsWith('/list.txt')) s.restart(); }); } },
    // obrazek w podgladzie linku musi miec pelny adres
    { name: 'podglad', transformIndexHtml: (h) => h.replace('content="/icon-512.png"', `content="${process.env.RENDER_EXTERNAL_URL || ''}/icon-512.png"`) },
  ],
});
