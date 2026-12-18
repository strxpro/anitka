// Emotki: koleczko z minami. Przytulas i piatka dzialaja najlepiej, gdy stoicie obok siebie.
import * as A from './audio.js';
import { add, el, big, ICON } from './ui.js';
import { V3 } from './assets.js';

export const EMO = {
  hej: { i: '👋', n: 'Hej', clip: 'wave', t: 2.2 },
  serce: { i: '❤️', n: 'Serce', clip: 'heart', t: 2.6 },
  buziak: { i: '😘', n: 'Buziak', clip: 'kiss', t: 1.7 },
  tul: { i: '🤗', n: 'Przytulas', clip: 'hug', t: 2.8, duo: 1 },
  haha: { i: '😂', n: 'Haha', clip: 'laugh', t: 2.6 },
  piatka: { i: '✋', n: 'Piątka', clip: 'five', t: 1.1, duo: 1 },
  taniec: { i: '💃', n: 'Taniec', clip: 'dance', t: 6 },
  floss: { i: '🕺', n: 'Floss', clip: 'floss', t: 6 },
  piruet: { i: '🌀', n: 'Piruet', clip: 'spin', t: 2 },
  hura: { i: '🎉', n: 'Hura', clip: 'cheer', t: 2.4 },
};

export function emoButton(s) {
  let pop = null;
  const close = () => { pop?.remove(); pop = null; };
  const b = el('button.ico.emob', { type: 'button', 'aria-label': 'Emotki', html: ICON.smile, onclick: () => {
    A.unlock(); A.play('tap');
    if (pop) return close();
    pop = el('div.emos', { onclick: (e) => { if (e.target === pop) close(); } }, el('div', null, ...Object.entries(EMO).map(([k, e]) => el('button', { type: 'button', onclick: () => { close(); s.emote(k); } }, el('i', null, e.i), e.n))));
    add(pop);
  } });
  b.close = close;
  return b;
}

/** wspolne dla wszystkich scen z chodzeniem (miesza sie do RoomScene) */
export const emoMixin = {
  emote(k) {
    const p = this.my;
    if (p.busy || p.e || p.up || p.rd || p.c || p.seat !== undefined || this.frozen) return;
    this.cast('emo', { p: p.i, k });
  },
  on_emo({ p, k }) {
    const e = EMO[k], q = this.pl[p], o = this.pl.find((x) => x !== q);
    if (!q || !e) return;
    const free = (x) => !x.busy && !x.fish && !x.e && !x.c && !x.rd && x.ride === undefined && x.seat === undefined;
    const close = !!(o && e.duo && Math.hypot(o.x - q.x, o.z - q.z) < 2.3 && free(o));
    const set = (w) => { w.emo = { k, t0: this.t, until: this.t + e.t, duo: close }; w.hero.play(e.clip, { restart: true }); };
    set(q);
    const P = this.g.parts, y = q.y || 0;
    this.g.labels.float(e.i, new V3(q.x, y + 2.3, q.z), '#fff');
    if (k === 'buziak') { A.play('kiss'); for (let i = 0; i < 4; i++) this.after(0.55 + i * 0.12, () => P.hearts(q.x + Math.sin(q.r) * (0.5 + i * 0.4), y + 1.4 + i * 0.15, q.z + Math.cos(q.r) * (0.5 + i * 0.4), 2)); }
    else if (k === 'serce') { A.play('love'); for (let i = 0; i < 5; i++) this.after(0.2 + i * 0.4, () => P.hearts(q.x, y + 2, q.z, 4)); }
    else if (k === 'haha') A.play('haha');
    else if (k === 'hura') { A.play('ok'); P.confetti(q.x, y + 1.8, q.z, 22, 4); }
    else if (k === 'taniec' || k === 'floss' || k === 'piruet') { A.play('ok'); for (let i = 0; i < (k === 'piruet' ? 3 : 8); i++) this.after(i * 0.6, () => q.emo?.k === k && P.sparkle(q.x, y + 1.2, q.z, 4, [0xff6fa8, 0xffc94d, 0x8fd3f0][i % 3])); }
    else if (k === 'hej') A.play('tap');
    this.emoted?.(p, k, close);
    if (!close) { if (e.duo && q.me && o) this.g.labels.float('Podejdź bliżej!', new V3(q.x, y + 2.8, q.z), '#ff9dc4'); return; }
    // razem: obie postacie zwracaja sie do siebie
    const mx = (q.x + o.x) / 2, mz = (q.z + o.z) / 2, a = Math.atan2(o.x - q.x, o.z - q.z), d = k === 'tul' ? 0.3 : 0.46;
    set(o);
    for (const [w, s] of [[q, -1], [o, 1]]) if (w.me) { w.x = mx + Math.sin(a) * d * s; w.z = mz + Math.cos(a) * d * s; w.r = s < 0 ? a : a + Math.PI; w.v = 0; }
    if (k === 'tul') { A.play('love'); for (let i = 0; i < 7; i++) this.after(i * 0.35, () => P.hearts(mx, y + 1.9, mz, 6)); big('Przytulas', null, 1.2, '#ff9dc4'); } else this.after(0.32, () => { A.play('hit'); A.play('perfect'); P.sparkle(mx, y + 1.9, mz, 26); P.confetti(mx, y + 1.7, mz, 14, 3); A.buzz(25); });
  },
};
