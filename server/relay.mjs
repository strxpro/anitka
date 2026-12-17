// Przekaznik pokoi: wiadomosc od jednego gracza trafia do drugiego w tym samym pokoju. Nic nie zapisuje.
import { WebSocketServer } from 'ws';

const MAX_PLAYERS = 2;
const MAX_ROOMS = 200;

export function attachRelay(httpServer, { path = '/ws', only = false } = {}) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });
  const rooms = new Map();

  httpServer.on('upgrade', (req, sock, head) => {
    let url;
    try { url = new URL(req.url, 'http://x'); } catch { return sock.destroy(); }
    // w trybie dev inne sciezki obsluguje Vite
    if (url.pathname !== path) { if (only) sock.destroy(); return; }
    const room = (url.searchParams.get('room') || '').toUpperCase();
    const id = url.searchParams.get('id') || '';
    if (!/^[A-Z0-9]{4}$/.test(room) || !/^[a-z0-9]{6,16}$/.test(id)) return sock.destroy();
    wss.handleUpgrade(req, sock, head, (ws) => join(ws, room, id));
  });

  function join(ws, room, id) {
    let r = rooms.get(room);
    if (!r) {
      if (rooms.size >= MAX_ROOMS) return ws.close(4002, 'full');
      rooms.set(room, (r = new Map()));
    }
    const old = r.get(id);
    if (!old && r.size >= MAX_PLAYERS) return ws.close(4001, 'room full');
    if (old) old.close(4000, 'replaced');
    r.set(id, ws);
    ws.alive = true;
    ws.on('pong', () => (ws.alive = true));
    ws.on('message', (data, bin) => {
      if (bin) return;
      const s = data.toString();
      for (const [k, o] of r) if (k !== id && o.readyState === 1) o.send(s);
    });
    const leave = () => {
      if (r.get(id) === ws) r.delete(id);
      if (!r.size) rooms.delete(room);
    };
    ws.on('close', leave);
    ws.on('error', leave);
  }

  const timer = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.alive) { ws.terminate(); continue; }
      ws.alive = false;
      ws.ping();
    }
  }, 15000);
  httpServer.on('close', () => clearInterval(timer));
}
