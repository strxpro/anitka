// Polaczenie dwoch telefonow. Host (kto zalozyl pokoj) liczy swiat, gosc dostaje wynik.
const rid = () => Math.random().toString(36).slice(2, 10).padEnd(8, 'x');

export const newCode = () => {
  const a = 'ABCDEFGHJKMNPRSTUWXYZ23456789';
  return Array.from({ length: 4 }, () => a[(Math.random() * a.length) | 0]).join('');
};

export class Net {
  constructor() {
    this.id = sessionStorage.getItem('sm_id') || rid();
    sessionStorage.setItem('sm_id', this.id);
    this.handlers = new Map();
    this.host = true;
    this.solo = true;
    this.room = null;
    this.lastSeen = 0;
    this.peerHere = false;
    this.onPresence = () => {};
    this.onStatus = () => {};
    this.ping = 0;
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && this.room && (!this.ws || this.ws.readyState > 1)) this.open();
    });
  }

  on(type, fn) { this.handlers.set(type, fn); }

  join(room, host) {
    this.room = room;
    this.host = host;
    this.solo = false;
    this.closed = false;
    this.open();
    clearInterval(this.beat);
    this.beat = setInterval(() => {
      this.send('hb', performance.now());
      const here = performance.now() - this.lastSeen < 6000;
      if (here !== this.peerHere) { this.peerHere = here; this.onPresence(here); }
    }, 1000);
  }

  leave() {
    this.closed = true;
    clearInterval(this.beat);
    this.ws?.close();
    this.ws = null;
    this.room = null;
    this.solo = true;
    this.host = true;
    this.peerHere = false;
  }

  open() {
    clearTimeout(this.retry);
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    const ws = new WebSocket(`${proto}://${location.host}/ws?room=${this.room}&id=${this.id}`);
    this.ws = ws;
    ws.onopen = () => { this.onStatus('open'); this.onOpen?.(); };
    ws.onmessage = (e) => {
      let m;
      try { m = JSON.parse(e.data); } catch { return; }
      this.lastSeen = performance.now();
      if (!this.peerHere) { this.peerHere = true; this.onPresence(true); }
      if (m.t === 'hb') return this.send('hb2', m.d);
      if (m.t === 'hb2') { this.ping = performance.now() - m.d; return; }
      this.handlers.get(m.t)?.(m.d);
    };
    ws.onclose = (e) => {
      if (this.ws !== ws || this.closed) return;
      if (e.code === 4001) return this.onStatus('full');
      this.onStatus('lost');
      this.retry = setTimeout(() => this.open(), 1200);
    };
  }

  send(t, d) {
    if (this.ws?.readyState === 1) this.ws.send(JSON.stringify({ t, d }));
  }
}
