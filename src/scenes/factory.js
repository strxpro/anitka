// Fabryka zabawek: dwie polowy hali i jedna maszyna. Czesci podaje sie przez lade, a dzwignie ciagnie sie razem.
import * as THREE from 'three';
import * as A from '../audio.js';
import ROOM from '../rooms/fabryka.json';
import { V3, prop, geo, clamp, damp, rng } from '../assets.js';
import { marker } from '../fx.js';
import { onKey } from '../input.js';
import { RoomScene } from './base.js';
import { add, el, actButton, button, radio, big, fmt } from '../ui.js';
import { hide } from '../listy.js';
import { purse } from '../sklep.js';
import { bag, save, earn } from '../profil.js';

/** nazwa, poczatek zlepki (gdy czesc jest na gorze), koniec zlepki (gdy na dole), co robi, haczyk */
const BASE = {
  kask: ['Kask', 'Kasko', 'kask', 'Chroni głowę', 'i nie boi się upadków'],
  gozdziki: ['Goździki', 'Goździko', 'ździk', 'Pachnie jak bukiet', 'ale trzeba to podlewać'],
  piesek: ['Piesek', 'Pieso', 'piesek', 'Merda ogonem', 'i aportuje'],
  bolid: ['Bolid', 'Bolido', 'lid', 'Robi 300 na godzinę', 'i co 20 okrążeń zjeżdża na pit stop'],
  kawiarka: ['Kawiarka', 'Kawo', 'wiarka', 'Parzy espresso', 'i gwiżdże, gdy jest gotowe'],
  panettone: ['Panettone', 'Panetto', 'ttone', 'Smakuje świętami', 'ale znika w pięć minut'],
  skuter: ['Skuter', 'Skutero', 'kuter', 'Trąbi na zakrętach', 'i mieści dwie osoby'],
  kula: ['Śnieżna kula', 'Kulo', 'kula', 'Sypie śniegiem', 'ale lepiej tym nie trząść'],
  pizza: ['Pizza', 'Pizzo', 'zza', 'Ciągnie się serem', 'i najlepiej smakuje we dwoje'],
};
const EXTRA = {
  x_skrzydla: ['Skrzydła', 'ze skrzydłami', 'Podobno lata.'], x_smiglo: ['Śmigło', 'ze śmigłem', 'Uwaga na palce!'], x_kola: ['Kółka', 'na kółkach', 'Samo wraca do domu.'],
  x_rakiety: ['Rakiety', 'z rakietami', 'Nie odpalać w salonie.'], x_poroze: ['Poroże', 'z porożem', 'Renifery są zazdrosne.'],
};
const PARTS = [...Object.keys(BASE), ...Object.keys(EXTRA)], ALL = 9 * 9 * 6;
const label = (k) => (BASE[k] || EXTRA[k])[0];
export const toyName = (a, b, e) => (a === b ? 'Mega' + (a === 'kula' ? 'kula' : BASE[a][0].toLowerCase()) : BASE[b][1] + BASE[a][2]) + (e ? ' ' + EXTRA[e][1] : '');
const toyLine = (a, b, e) => (a === b ? `Dwa razy ${BASE[a][0].toLowerCase()}. Dwa razy lepiej.` : `${BASE[b][3]} ${BASE[a][4]}.`) + (e ? ' ' + EXTRA[e][2] : '');

const HOP = ROOM.hopper.map(([x, y]) => [x, -y]), LEV = ROOM.lever.map(([x, y]) => [x, -y]), DOME = new V3(ROOM.dome[0], ROOM.dome[2], -ROOM.dome[1]);
const SLOT = ROOM.slots.map(([x, y, h]) => [x, -y, h]), STAND = ROOM.stands.map(([x, y, h]) => [x, -y, h]);
const PADS = [['out', 'Wyjście', 4.7, 0x5fd08a], ['album', 'Album', 3.1, 0xff6fa8], ['shift', 'Zmiana', 1.5, 0xffc94d]];
const QUAL = ['Krzywo, ale z sercem', 'Prawie równo', 'Dobra robota!', 'Idealnie razem!'];
const tri = (u) => 1 - Math.abs((((u % 2) + 2) % 2) - 1);
const box = (n) => { const g = geo(n); if (!g.boundingBox) g.computeBoundingBox(); return g.boundingBox; };

/** zlepka: dol, na nim gora, do tego dodatek */
function makeToy(a, b, e) {
  const g = new THREE.Group(), Ba = box(a), Bb = box(b), foot = (q) => Math.max(q.max.x - q.min.x, q.max.z - q.min.z);
  const sa = 0.62 / foot(Ba), sb = 0.44 / foot(Bb), ha = Ba.max.y * sa, hb = Bb.max.y * sb, bot = prop(a), top = prop(b);
  bot.scale.setScalar(sa); top.scale.setScalar(sb);
  top.position.y = ha - 0.03; top.rotation.y = a === b ? 0.7 : 0;
  g.add(bot, top);
  let lift = 0;
  if (e) {
    const x = prop(e), E = box(e), back = Ba.min.z * sa;
    if (e === 'x_kola') { const s = 0.66 / (E.max.x - E.min.x); x.scale.setScalar(s); lift = E.max.y * s * 0.8; x.position.y = -lift; }
    else if (e === 'x_smiglo') { x.scale.setScalar(1.25); x.position.y = ha + hb - 0.02; g.spin = x; }
    else if (e === 'x_poroze') { x.scale.setScalar(1.1); x.position.y = ha + hb - 0.05; }
    else if (e === 'x_skrzydla') { x.scale.setScalar(1.5); x.position.set(0, ha * 0.55, back * 0.7); g.wing = x; }
    else { x.scale.setScalar(1.15); x.position.set(0, ha * 0.28, back * 0.95); g.jet = x; }
    g.add(x);
  }
  for (const o of g.children) o.position.y += lift;
  g.h = ha + hb + lift;
  return g;
}
function lever(x, z, color) {
  const g = new THREE.Group(), piv = new THREE.Group(), mat = (c, e = 0) => new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: e });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.1, 14), mat(0x2c3566)), stick = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.62, 8), mat(0xdfe6ff)), knob = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 10), mat(color, 0.4));
  stick.position.y = 0.31; knob.position.y = 0.64;
  piv.add(stick, knob); g.add(base, piv);
  for (const o of [base, stick, knob]) o.userData.own = true;
  g.position.set(x, 0.7, z); piv.rotation.x = -0.55;
  g.piv = piv;
  return g;
}

export class Factory extends RoomScene {
  static title() { return 'Fabryka zabawek'; }
  static sub(g) { return g.solo ? 'Mieszamy zabawki' : 'Mieszamy razem'; }

  async load(onP) {
    const g = this.g, R = rng((this.args.seed | 0) + 91);
    await this.loadRoomAndHeroes('fabryka', ROOM, onP);
    this.scene.background = new THREE.Color(0x141a38);
    const [x0, y0, x1, y1] = ROOM.bounds;
    this.bounds = [x0, -y1, x1, -y0];
    this.camBox = [-6.7, -3.3, 6.7, 0.9];
    // Mikolajowa pracuje po rozowej (lewej) stronie
    const mrs = this.pl.map((p) => p.info.char === 'mrs');
    this.side = this.pl.length < 2 ? [0] : mrs[1] && !mrs[0] ? [1, 0] : [0, 1];
    this.pl.forEach((p, i) => { const [x, y] = ROOM.spawn[this.side[i]]; this.put(i, x, -y, Math.PI); });
    // klapa w ladzie: zamknieta, gdy gracie we dwoje
    const flap = this.room.door;
    if (flap) flap.position.set(0, 0, 2.81);
    if (g.solo) { if (flap) flap.rotation.y = Math.PI / 2; this.rects.push([0, 2.68, 1.45, 2.94]); } else this.rects.push([-0.14, 2.8, 0.14, 4.3]);

    this.st = STAND.map(([x, z, h], s) => ({ s, x, z, h, m: null, part: null }));
    this.slots = SLOT.map(([x, z, h]) => ({ x, z, h, m: null, part: null }));
    this.hop = [null, null]; this.ex = null; this.exH = -1; this.hopM = [null, null, null];
    this.levT = [0, 0]; this.levA = [0, 0];
    this.levG = LEV.map(([x, z], l) => { const m = lever(x, z, l ? 0x3e9c95 : 0xff6fa8); this.scene.add(m); return m; });
    this.pads = [];
    for (const sd of g.solo ? [0] : [0, 1]) for (const [k, name, x, color] of PADS) { const m = marker(0.5, color), px = sd ? x : -x; m.position.set(px, 0.06, 2.9); m.arrow.visible = false; this.scene.add(m); this.pads.push({ k, name, x: px, z: 2.9, m }); }
    const perm = PARTS.map((_, i) => i);
    for (let i = perm.length - 1; i > 0; i--) { const j = (R() * (i + 1)) | 0; [perm[i], perm[j]] = [perm[j], perm[i]]; }
    this.setPerm(perm, true);

    this.initSmash();
    for (const sd of g.solo ? [0] : [0, 1]) {
      const from = { x: sd ? 2.2 : -2.2, z: 1.9 };
      this.floorSpots(2, { from, clear: 0.85, apart: 2.2, far: 1.8, R }).forEach(([x, z], i) => this.addBrk(i ? 'beczka' : 'skrzynia', x, z, { r: R() * 6, re: 45 }));
      for (const [x, z] of this.floorSpots(5, { from, apart: 1.3, far: 1.4, skip: this.brk.map((b) => [b.x, b.z]), R })) this.coins.put(x, 0.32, z);
    }
    hide(this, 1);
    onP(1);
  }

  start(snap) {
    const g = this.g;
    g.lens(34, 64, 36);
    this.off.set(0, 9.4, 6.5);
    this.tags();
    this.pu = purse();
    this.hudBox = el('div', { style: 'display:flex;flex-direction:column;gap:6px;align-items:flex-start' });
    this.act = actButton('', 'hand', 'Weź', { onDown: () => this.ctx?.fn?.() });
    this.act.show(false);
    this.caneB = actButton('sm', 'cane', 'Laska', { onDown: () => this.swing() });
    this.jumpB = actButton('sm.jump', 'jump', 'Skok', { onDown: () => this.jump() });
    add(el('div.hud', null, this.pu, this.hudBox), g.menuButton(this), el('div.acts', null, this.caneB, el('div.duo', null, this.act, this.jumpB)));
    onKey('KeyF', (d) => d && this.swing()); onKey('KeyE', (d) => d && this.ctx?.fn?.()); onKey('Space', (d) => d && this.jump());
    for (const s of this.st) s.tag = g.labels.tag(label(s.part), () => (this.dist(this.my, s.x, s.z) < 2.3 ? new V3(s.x, s.h + 1, s.z) : null), 'npc');
    this.hopTag = HOP.map(([x, z], h) => g.labels.tag(h ? 'Góra' : 'Dół', () => (this.dist(this.my, x, z) < 7 ? new V3(x, 2.55, z) : null)));
    for (const p of this.pads) g.labels.tag(p.name, () => (p.m.visible && this.dist(this.my, p.x, p.z) < 4.5 ? new V3(p.x, 0.9, p.z) : null), 'npc');
    this.music();
    if (snap) this.restore(snap);
    else {
      big('Fabryka zabawek', g.solo ? 'mieszaj, co chcesz' : 'mieszajcie, co chcecie', 1.7, '#ffc94d');
      this.after(2, () => radio('Majster', g.solo ? 'Lewy lej to dół zabawki, prawy to góra. Wrzuć po jednej części i pociągnij dźwignię!' : 'Lewy lej to dół zabawki, prawy to góra. Części podawajcie sobie przez ladę, a dźwignie ciągnijcie razem!', { t: 6.5 }));
    }
    this.drawHud();
  }
  music() { A.playMusic('factory', 0.7); }
  level() { return Math.max(bag.shift, ...this.g.players.map((p) => p?.shift || 1)); }
  get shift() { const S = this.sh; return S && !S.over ? S : null; }

  // ------------------------------------------------------------ stan hali
  /** co lezy na ktorym stojaku */
  setPerm(perm, quiet) {
    this.perm = perm;
    this.st.forEach((s, i) => {
      const part = PARTS[perm[i]];
      if (s.part === part) return;
      s.m?.removeFromParent();
      s.part = part;
      s.m = prop(part);
      s.m.position.set(s.x, s.h, s.z); s.m.scale.setScalar(BASE[part] ? 1.15 : 1.6); s.m.rotation.y = i;
      this.scene.add(s.m);
      if (s.tag) s.tag.n.textContent = label(part);
      if (!quiet) this.g.parts.poof(s.x, s.h, s.z);
    });
  }
  give(pl, part) { pl.part = part || null; this.carry(pl, part || null, part && EXTRA[part] ? 1.45 : 1); }
  setSlot(i, part) {
    const s = this.slots[i];
    s.m?.removeFromParent();
    s.part = part || null; s.m = null;
    if (!part) return;
    s.m = prop(part);
    s.m.position.set(s.x, s.h + 0.02, s.z); s.m.scale.setScalar(EXTRA[part] ? 1.45 : 1);
    this.scene.add(s.m);
  }
  showHop() {
    const put = (i, part, x, y, z) => {
      this.hopM[i]?.removeFromParent(); this.hopM[i] = null;
      if (!part) return;
      const m = (this.hopM[i] = prop(part));
      m.position.set(x, y, z); m.scale.setScalar(EXTRA[part] ? 1.5 : 1.1); m.userData.y = y;
      this.scene.add(m);
    };
    HOP.forEach(([x, z], h) => { put(h, this.hop[h], x, 1.72, z); this.hopTag?.[h].n.classList.toggle('ok', !!this.hop[h]); });
    put(2, this.ex, this.exH >= 0 ? HOP[this.exH][0] * 0.72 : 0, 2.12, HOP[0][1] + 0.25);
  }
  reset() {
    for (const p of this.pl) this.give(p, null);
    this.hop = [null, null]; this.ex = null; this.exH = -1; this.levT = [0, 0];
    this.slots.forEach((_, i) => this.setSlot(i, null));
    this.gg?.box.remove(); this.gg = null;
    this.showHop();
  }

  // ------------------------------------------------------------ czesci: stojaki, lada, leje
  rq_take({ s }, p) { const pl = this.pl[p], st = this.st[s]; if (st && !pl.part && this.dist(pl, st.x, st.z) < 2.3) this.cast('take', { p, s }); }
  on_take({ p, s }) { const pl = this.pl[p], st = this.st[s]; this.give(pl, st.part); A.play('pick'); this.g.parts.sparkle(st.x, st.h + 0.4, st.z, 5); }
  rq_put(_, p) { if (this.pl[p].part) this.cast('put', { p }); }
  on_put({ p }) { const pl = this.pl[p]; this.give(pl, null); A.play('back'); this.g.parts.poof(pl.x + Math.sin(pl.r) * 0.5, 0.5, pl.z + Math.cos(pl.r) * 0.5); }
  rq_slot({ i }, p) {
    const pl = this.pl[p], s = this.slots[i];
    if (!s || this.dist(pl, s.x, s.z) > 2.3) return;
    if (pl.part && !s.part) this.cast('slot', { p, i, part: pl.part }); else if (!pl.part && s.part) this.cast('slot', { p, i });
  }
  on_slot({ p, i, part }) {
    const pl = this.pl[p], s = this.slots[i];
    if (part) { this.give(pl, null); this.setSlot(i, part); A.play('place'); this.g.parts.sparkle(s.x, s.h + 0.3, s.z, 6); } else { this.give(pl, s.part); this.setSlot(i, null); A.play('pick'); }
  }
  rq_hop({ h }, p) {
    const pl = this.pl[p], q = HOP[h];
    if (!q || this.mixing || this.gg || this.dist(pl, q[0], q[1] + 0.7) > 2.3) return;
    if (pl.part) { if (EXTRA[pl.part] ? !this.ex : !this.hop[h]) this.cast('hop', { p, h, part: pl.part }); } else if (this.hop[h] || (this.ex && this.exH === h)) this.cast('hop', { p, h });
  }
  on_hop({ p, h, part }) {
    const pl = this.pl[p], [x, z] = HOP[h];
    if (part) {
      this.give(pl, null);
      if (EXTRA[part]) { this.ex = part; this.exH = h; } else this.hop[h] = part;
      A.play('place'); this.g.parts.sparkle(x, 1.8, z, 10);
      if (this.hop[0] && this.hop[1] && !EXTRA[part]) { A.play('ding'); this.g.labels.float(this.g.solo ? 'Dźwignia!' : 'Dźwignie!', new V3(0, 2.2, -3.1), '#ffc94d'); }
    } else {
      const out = this.hop[h] || this.ex;
      if (this.hop[h]) this.hop[h] = null; else { this.ex = null; this.exH = -1; }
      this.give(pl, out); A.play('pick');
    }
    this.levT = [0, 0];
    this.showHop();
  }

  // ------------------------------------------------------------ dzwignie i wskaznik
  rq_lev({ l }, p) {
    const pl = this.pl[p], q = LEV[l];
    if (!q || this.mixing || this.gg || !this.hop[0] || !this.hop[1] || this.levT[l] > this.t || this.dist(pl, q[0], q[1] + 0.45) > 2) return;
    this.cast('lev', { l });
    if (this.g.solo || (this.levT[0] > this.t && this.levT[1] > this.t)) {
      const L = this.shift ? this.shift.L : 0, f = (v) => +v.toFixed(3);
      this.cast('gauge', { z: f(0.28 + Math.random() * 0.44), w: f(clamp(0.3 - 0.012 * L, 0.15, 0.3) + 0.035 * this.team('rekawice')), sp: [0, 1].map(() => f(0.95 + Math.random() * 0.35 + Math.min(0.5, L * 0.03))), ph: [0, 1].map(() => f(Math.random() * 2)) });
    }
  }
  on_lev({ l, off }) {
    this.levT[l] = off ? 0 : this.t + 6;
    A.play(off ? 'back' : 'lever');
    if (!off && !this.g.solo && !(this.levT[1 - l] > this.t)) this.g.labels.say('Teraz druga dźwignia!', () => new V3(LEV[1 - l][0], 1.9, LEV[1 - l][1]), 2.4);
  }
  on_gauge({ z, w, sp, ph }) {
    const duo = !this.g.solo, me = this.my.i, pin = [];
    pin[me] = el('div.pin');
    if (duo) pin[1 - me] = el('div.pin.b');
    const b = el('button.btn', { type: 'button' }, 'Stop!');
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); this.stopPin(); });
    const bx = el('div.mini', null, el('h3', null, duo ? 'Oba w zielone. Razem!' : 'Zatrzymaj w zielonym!'), el('div.gauge', null, el('div.zone', { style: `left:${(z - w / 2) * 100}%;width:${w * 100}%` }), pin.filter(Boolean)), b);
    add(bx);
    this.gg = { z, w, sp, ph, t0: this.t, x: [0, 0], stop: [null, null], at: [0, 0], box: bx, pin, b };
    A.play('tension');
  }
  stopPin() {
    const G = this.gg, me = this.my.i;
    if (!G || G.sent || G.stop[me] !== null) return;
    G.sent = true;
    this.ask('stop', { x: +G.x[me].toFixed(3) });
  }
  rq_stop({ x }, p) { const G = this.gg; if (G && G.stop[p] === null) this.cast('stop', { p, x: clamp(+x || 0, 0, 1), at: +(this.t - G.t0).toFixed(2) }); }
  on_stop({ p, x, at }) {
    const G = this.gg;
    if (!G || G.stop[p] !== null) return;
    G.stop[p] = x; G.at[p] = at;
    const ok = Math.abs(x - G.z) <= G.w / 2 + 0.015, n = G.pin[p];
    if (n) { n.style.left = clamp(x, 0, 1) * 100 + '%'; n.style.boxShadow = `0 0 0 3px ${ok ? '#5fd08a' : '#ff5a6e'}`; }
    if (p === this.my.i) G.b.disabled = true;
    A.play(ok ? 'ok' : 'bad');
    if (this.g.net.host && !G.done && this.pl.every((q) => G.stop[q.i] !== null)) { G.done = true; this.after(0.6, () => this.resolve(G)); }
  }
  /** host: jak wyszlo i czy to ta zabawka, o ktora chodzilo */
  resolve(G) {
    if (this.gg !== G) return;
    const hit = (i) => Math.abs(G.stop[i] - G.z) <= G.w / 2 + 0.015, [a, b] = this.hop, e = this.ex || 0, S = this.shift;
    let q;
    if (this.g.solo) q = hit(0) ? (Math.abs(G.stop[0] - G.z) < G.w / 5 ? 3 : 2) : 0;
    else { q = (hit(0) ? 1 : 0) + (hit(1) ? 1 : 0); if (q === 2 && Math.abs(G.at[0] - G.at[1]) < 0.5) q = 3; }
    const o = S?.orders[S.n], ok = !!o && o[0] === a && o[1] === b && (o[2] || 0) === e;
    this.cast('mix', { a, b, e, q, ok, n: S ? S.n + (ok ? 1 : 0) : 0 });
  }
  on_mix({ a, b, e, q, ok, n }) {
    const P = this.g.parts;
    this.gg?.box.remove(); this.gg = null;
    this.mixing = true;
    this.hop = [null, null]; this.ex = null; this.exH = -1;
    this.showHop();
    A.play('machine'); A.buzz(40);
    this.shake = 0.7;
    for (const [x, z] of HOP) P.poof(x, 1.5, z, 0xffc2d6);
    this.after(1.5, () => this.reveal(a, b, e, q, ok, n));
  }
  reveal(a, b, e, q, ok, n) {
    const g = this.g, P = g.parts, p = this.my, S = this.shift, key = `${a}|${b}|${e || ''}`, fresh = !bag.toys[key];
    this.mixing = false; this.levT = [0, 0];
    this.toy?.removeFromParent();
    this.toy = makeToy(a, b, e);
    this.toy.position.copy(DOME);
    this.toyA = 0;
    this.scene.add(this.toy);
    if (fresh) { bag.toys[key] = 1; save(); }
    P.confetti(DOME.x, DOME.y + 0.6, DOME.z, 34, 4.5); P.sparkle(DOME.x, DOME.y + 0.5, DOME.z, 18);
    A.play(q >= 2 ? 'perfect' : 'ok'); if (fresh) A.play('unlock');
    this.coins.burst(p.x, p.y + 1.5, p.z, 1 + q + (fresh ? 6 : 0) + (ok ? 3 : 0));
    this.card?.remove();
    const card = (this.card = el('div.toycard', null, el('span', null, fresh ? 'Nowa w albumie!' : QUAL[q]), el('h3', null, toyName(a, b, e)), el('p', null, toyLine(a, b, e) + (fresh ? ` ${QUAL[q]}` : ''))));
    add(card);
    setTimeout(() => card.remove(), 3600);
    this.lookT = this.t + 2.4;
    if (S) {
      if (ok) { S.n = n; A.play('gate', n); } else this.after(0.9, () => big('To nie to zamówienie', 'ale do albumu się liczy', 1.3, '#ff9dc4'));
      if (g.net.host) {
        if (ok && S.n >= S.goal) this.after(1.7, () => this.shift === S && this.cast('fin', { win: true }));
        else if (ok && S.L >= 6) this.after(1.4, () => this.shift === S && this.cast('perm', { perm: this.mixed() }));
      }
    }
    this.drawHud();
  }
  mixed() { const a = [...this.perm]; for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }
  on_perm({ perm }) { this.setPerm(perm); A.play('whoosh'); big('Przemeblowanie!', 'części zmieniły miejsca', 1.2, '#8fd3f0'); }

  // ------------------------------------------------------------ zmiana na czas
  rq_go(w, by = 0) {
    if (w?.k === 'out') { if (!this.gone && !this.reading) { this.gone = true; this.g.goto('town', { map: this.args.home || 'miasto', at: this.args.at, by, veh: this.args.veh }, true); } return; }
    if (w?.k !== 'shift' || this.shift || this.mixing || this.gg) return;
    const L = this.level(), goal = Math.min(8, 3 + (L >> 1)), solo = this.g.solo, R = Math.random, pick = (o) => { const k = Object.keys(o); return k[(R() * k.length) | 0]; };
    this.cast('shift', { L, goal, time: Math.round((goal * 34 + 20 - Math.min(goal * 8, L * 2.5)) * (solo ? 1.35 : 1)), blind: L >= 4 && !solo ? 1 : 0, perm: this.mixed(),
      orders: Array.from({ length: goal }, () => [pick(BASE), pick(BASE), L >= 2 && R() < 0.5 ? pick(EXTRA) : 0]) });
  }
  on_shift(d) {
    this.modal?.remove(); this.modal = null;
    this.reset();
    this.setPerm(d.perm);
    this.sh = { ...d, n: 0, t: d.time, over: false };
    big(`Zmiana nr ${d.L}`, `${d.goal} zabawek · ${fmt(d.time)}`, 1.8, '#ffc94d'); A.play('quest');
    if (d.blind && !this.blindTip) { this.blindTip = true; this.after(2.2, () => radio('Majster', 'Od tej zmiany każde z was widzi tylko to, co ma wrzucić druga osoba. Mówcie do siebie!', { t: 6 })); }
    this.drawHud();
  }
  on_fin({ win }) {
    const S = this.shift, g = this.g;
    if (!S) return;
    S.over = true;
    this.gg?.box.remove(); this.gg = null;
    const coins = win ? 15 + 6 * S.L + 4 * S.n : 3 * S.n;
    if (win && bag.shift < S.L + 1) { bag.shift = S.L + 1; save(); g.sendWho(); }
    A.play(win ? 'win' : 'lose');
    if (win) for (const p of this.pl) g.parts.confetti(p.x, 2, p.z, 26, 4.5);
    if (coins) this.after(0.8, () => { earn(coins); this.coins.burst(this.my.x, 1.5, this.my.z, Math.min(14, coins), 0); });
    this.after(win ? 1.1 : 0.6, () => {
      if (this.sh !== S) return;
      this.modal = el('div.modal', null, el('div.card', null, el('h2', { style: 'text-align:center' }, win ? 'Zmiana zaliczona!' : 'Koniec zmiany'),
        el('div.res', null, el('div', null, 'Zabawki', el('b', null, `${S.n} / ${S.goal}`)), el('div', null, 'Zmiana', el('b', null, `nr ${S.L}`)), coins ? el('div', null, 'Monety', el('b', null, `+${coins}`)) : null, el('div', null, 'Album', el('b', null, `${Object.keys(bag.toys).length} / ${ALL}`))),
        button('btn', win ? `Zmiana nr ${S.L + 1}` : 'Jeszcze raz', (b) => { b.disabled = true; this.ask('go', { k: 'shift' }); }),
        button('btn.alt', 'Wolne mieszanie', () => this.cast('free', {})),
        button('btn.alt', 'Do miasteczka', (b) => { b.disabled = true; this.ask('go', { k: 'out' }); })));
      add(this.modal);
    });
    this.drawHud();
  }
  on_free() { this.modal?.remove(); this.modal = null; this.sh = null; this.drawHud(); }
  drawHud() {
    const S = this.shift, n = Object.keys(bag.toys).length;
    if (!S) { this.clockB = null; this.hudBox.replaceChildren(el('div.plate', null, 'Album', el('b', { style: 'color:var(--gold)' }, `${n} / ${ALL}`))); return; }
    const o = S.orders[Math.min(S.n, S.goal - 1)], sd = this.side[this.my.i];
    const tile = (k, lab, q) => el('div' + (q ? '.q' : ''), null, q ? '?' : el('img', { src: `/icons/${k}.png`, alt: label(k), draggable: 'false' }), el('small', null, lab));
    this.hudBox.replaceChildren(
      el('div', { style: 'display:flex;gap:6px' }, this.clockBox = el('div.clock', null, el('span', null, `Zmiana ${S.L}`), this.clockB = el('b', null, fmt(S.t))), el('div.plate', null, `${S.n} / ${S.goal}`)),
      el('div.recipe', { style: 'margin-bottom:16px' }, tile(o[0], 'dół', S.blind && sd === 0), el('span', null, '+'), tile(o[1], 'góra', S.blind && sd === 1), o[2] ? [el('span', null, '+'), tile(o[2], 'dodatek')] : null));
  }
  album() {
    const keys = Object.keys(bag.toys), m = el('div.modal', { onclick: (e) => { if (e.target === m) m.remove(); } });
    m.append(el('div.card', null, el('h2', null, 'Album zabawek'), el('p', null, keys.length ? `Masz ${keys.length} z ${ALL} możliwych zlepek.` : 'Jeszcze pusto. Wrzuć po jednej części do każdego leja i pociągnij dźwignię!'),
      keys.length ? el('div.chips', { style: 'max-height:46vh;overflow-y:auto;touch-action:pan-y' }, keys.map((k) => { const [a, b, e] = k.split('|'); return el('span', null, toyName(a, b, e)); })) : null, button('btn.alt', 'Zamknij', () => m.remove())));
    add(m);
  }

  // ------------------------------------------------------------ siec
  host(dt) {
    const S = this.shift, G = this.gg;
    for (const l of [0, 1]) if (this.levT[l] && this.levT[l] < this.t && !G && !this.mixing) this.cast('lev', { l, off: 1 });
    if (G && this.t - G.t0 > 7) for (const p of this.pl) if (G.stop[p.i] === null) this.cast('stop', { p: p.i, x: 0, at: 9 + p.i });
    if (!S) return;
    if (!this.reading && !this.mixing) S.t -= dt;
    if (S.t <= 0 && !this.mixing && !G) return this.cast('fin', { win: false });
    this.wT = (this.wT || 0) - dt;
    if (this.wT <= 0 && !this.g.solo) { this.wT = 0.25; this.g.net.send('w', { t: +S.t.toFixed(1) }); }
  }
  onWorld(w) { if (this.shift) this.shift.t = w.t; }
  snapshot() {
    const S = this.shift;
    if (this.gg) { this.gg.box.remove(); this.gg = null; }
    this.levT = [0, 0];
    return { perm: this.perm, hop: this.hop, ex: this.ex, exH: this.exH, slots: this.slots.map((s) => s.part || 0), carry: this.pl.map((p) => p.part || 0), off: this.brk.filter((b) => !b.on).map((b) => b.i),
      sh: S ? { L: S.L, goal: S.goal, time: S.time, blind: S.blind, orders: S.orders, n: S.n, t: S.t } : null };
  }
  restore(s) {
    this.setPerm(s.perm, true);
    this.hop = s.hop; this.ex = s.ex; this.exH = s.exH;
    s.slots.forEach((part, i) => this.setSlot(i, part));
    s.carry.forEach((part, i) => part && this.pl[i] && this.give(this.pl[i], part));
    for (const i of s.off) { const b = this.brk[i]; if (b) { b.on = false; b.m.visible = false; } }
    if (s.sh) this.sh = { ...s.sh, over: false };
    this.showHop();
  }

  // ------------------------------------------------------------ klatka
  update(dt) {
    const g = this.g, p = this.my;
    if (this.live) {
      this.walk(dt);
      this.lerpPeer(dt);
      if (g.net.host) this.host(dt);
      this.ui();
    }
    this.heroes(dt);
    this.bum(dt);
    this.looks(dt);
    const look = this.lookT > this.t;
    this.lookX = damp(this.lookX || 0, look ? -p.x * 0.55 : 0, 4, dt); this.lookZ = damp(this.lookZ || 0, look ? (-3 - p.z) * 0.5 : 0, 4, dt);
    this.follow(dt);
  }
  looks(dt) {
    const g = this.g, t = this.t, G = this.gg, S = this.shift;
    for (const s of this.st) s.m.rotation.y += dt * 0.6;
    this.slots.forEach((s, i) => { if (s.m) { s.m.position.y = s.h + 0.05 + Math.abs(Math.sin(t * 2.4 + i)) * 0.05; s.m.rotation.y += dt; } });
    this.hopM.forEach((m, i) => { if (m) { m.position.y = m.userData.y + Math.sin(t * 2.2 + i * 2) * 0.07; m.rotation.y += dt * 1.4; } });
    this.levG.forEach((m, l) => { this.levA[l] = damp(this.levA[l], this.levT[l] > t || G || this.mixing ? 1 : 0, 12, dt); m.piv.rotation.x = -0.55 + 1.2 * this.levA[l]; });
    for (const q of this.pads) { q.m.visible = q.k !== 'shift' || (!S && !this.mixing); q.m.tick(t + q.x); }
    if (this.mixing && Math.random() < dt * 34) g.parts.emit((Math.random() - 0.5) * 3.4, 1.4 + Math.random() * 0.8, -3.5, { vy: 1.6, size: 0.4, grow: 0.9, life: 0.7, color: [0xffffff, 0xffc2d6, 0x8fd3f0][(Math.random() * 3) | 0], a: 0.7 });
    const T = this.toy;
    if (T) {
      this.toyA = Math.min(1, this.toyA + dt * 2.2);
      const k = this.toyA, pop = 1 + Math.sin(k * Math.PI) * 0.35;
      T.scale.setScalar(clamp(1.05 / T.h, 0.85, 1.5) * k * pop);
      T.rotation.y += dt * 0.9;
      T.position.y = DOME.y + Math.sin(t * 1.8) * 0.04;
      if (T.spin) T.spin.rotation.y += dt * 14;
      if (T.wing) T.wing.rotation.x = Math.sin(t * 7) * 0.25;
      if (T.jet && Math.random() < dt * 22) g.parts.emit(DOME.x - Math.sin(T.rotation.y) * 0.4, DOME.y + 0.3, DOME.z - Math.cos(T.rotation.y) * 0.4, { vy: -0.6, size: 0.16, grow: 0.3, life: 0.35, color: Math.random() < 0.5 ? 0xff9a4a : 0xffc94d, kind: 1 });
    }
    if (G) for (const q of this.pl) if (G.stop[q.i] === null) { G.x[q.i] = tri(G.ph[q.i] + (t - G.t0) * G.sp[q.i]); if (G.pin[q.i]) G.pin[q.i].style.left = G.x[q.i] * 100 + '%'; }
    if (S && this.clockB) { const s = fmt(S.t); if (this.clockB.textContent !== s) this.clockB.textContent = s; this.clockBox.classList.toggle('low', S.t < 20); }
  }
  ui() {
    const p = this.my, G = this.gg, near = (x, z, d) => this.dist(p, x, z) < d, pick = (list, d) => list.filter((s) => near(s.x, s.z, d)).sort((a, b) => this.dist(p, a.x, a.z) - this.dist(p, b.x, b.z))[0];
    let c = null;
    if (G) { if (G.stop[p.i] === null && !G.sent) c = { icon: 'lever', label: 'Stop!', hot: true, fn: () => this.stopPin() }; } else if (!this.mixing && !p.busy && !p.rd && !this.modal) {
      const h = HOP.findIndex(([x, z]) => near(x, z + 0.7, 1.25)), l = LEV.findIndex(([x, z]) => near(x, z + 0.45, 1)), sl = pick(this.slots, 1.35), st = pick(this.st, 1.35), pad = this.pads.find((q) => q.m.visible && near(q.x, q.z, 0.85));
      if (p.part) {
        if (h >= 0) c = (EXTRA[p.part] ? this.ex : this.hop[h]) ? { icon: 'warn', label: 'Pełno' } : { icon: 'down', label: 'Wrzuć', hot: true, fn: () => this.ask('hop', { h }) };
        else if (sl && !sl.part) c = { icon: 'push', label: 'Podaj', fn: () => this.ask('slot', { i: this.slots.indexOf(sl) }) };
        else if (st) c = { icon: 'x', label: 'Odłóż', fn: () => this.ask('put', {}) };
      } else if (l >= 0 && this.hop[0] && this.hop[1]) c = this.levT[l] > this.t ? { icon: 'lever', label: 'Czekamy', on: true } : { icon: 'lever', label: 'Dźwignia', hot: true, fn: () => this.ask('lev', { l }) };
      else if (h >= 0 && (this.hop[h] || (this.ex && this.exH === h))) c = { icon: 'up', label: 'Wyjmij', fn: () => this.ask('hop', { h }) };
      else if (sl?.part) c = { icon: 'hand', label: 'Weź', fn: () => this.ask('slot', { i: this.slots.indexOf(sl) }) };
      else if (st) c = { icon: 'hand', label: 'Weź', fn: () => this.ask('take', { s: st.s }) };
      else if (pad?.k === 'out') c = { icon: 'door', label: 'Wyjdź', fn: () => (this.shift ? this.propose({ k: 'out' }, 'Wracamy do miasteczka? Zmiana przepadnie.') : this.pass({ k: 'out' })) };
      else if (pad?.k === 'album') c = { icon: 'star', label: 'Album', fn: () => this.album() };
      else if (pad) c = { icon: 'flag', label: 'Zmiana', fn: () => this.propose({ k: 'shift' }, `Zaczynamy zmianę nr ${this.level()}?`) };
    }
    this.ctx = c;
    this.act.show(!!c);
    if (c) this.act.set(c.icon, c.label, c.hot ? 'hot' : c.on ? 'on' : '');
  }
  dispose() {
    for (const k of ['KeyF', 'KeyE', 'Space']) onKey(k, null);
    this.pu?.off();
    super.dispose();
  }
}
