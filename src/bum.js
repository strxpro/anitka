// Monety i rozbijanie rzeczy cukrowa laska. Monety widzi i zbiera kazdy u siebie; rozbicie liczy host, a nagrode dostaja oboje.
import * as THREE from 'three';
import * as A from './audio.js';
import { V3, geo, prop, litMaterial, basePal, wrapPi, clamp } from './assets.js';
import { earn, upLvl } from './profil.js';

export const coinMat = litMaterial(basePal, { rim: 1.5, rimColor: 0xfff0b0 });
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new V3(0, 1, 0), P = new V3(), S = new V3();

/** Monety w swiecie sa wspolne: leza w tych samych miejscach na obu telefonach, a gdy ktos jedna zbierze, znika u obojga i oboje dostaja nagrode. */
export class Coins {
  constructor(scene, max = 170) {
    this.im = new THREE.InstancedMesh(geo('moneta'), coinMat, max);
    this.im.count = 0;
    this.im.frustumCulled = false;
    this.max = max;
    this.list = [];
    this.nid = 0;
    this.combo = 0; this.comboT = 0; this.sum = 0;
    this.mx = 0; this.mz = 0;
    scene.add(this.im);
  }
  /** moneta lezaca w swiecie; numer jest ten sam na obu telefonach */
  put(x, y, z, v = 1) {
    const id = this.nid++;
    if (this.list.length < this.max) this.list.push({ id, x, y, z, v, st: 0, ph: (id * 1.7) % 6.28, t: 0 });
    return id;
  }
  /** ktos zebral monete: leci do niego */
  take(id, to) {
    const c = this.list.find((q) => q.id === id && q.st === 0);
    if (c) { c.st = 2; c.t = 0; c.to = to; }
  }
  get left() { let n = 0; for (const c of this.list) if (c.st === 0) n++; return n; }
  /** stan dla osoby, ktora dolacza w trakcie */
  state() { const f = (v) => +v.toFixed(2); return [this.nid, ...this.list.filter((c) => c.st === 0).map((c) => [c.id, f(c.x), f(c.y), f(c.z), c.v])]; }
  restore([nid, ...l]) {
    this.list = this.list.filter((c) => c.st !== 0);
    for (const [id, x, y, z, v] of l) this.list.push({ id, x, y, z, v, st: 0, ph: (id * 1.7) % 6.28, t: 0 });
    this.nid = nid;
  }
  /** monety wyskakuja i same leca do gracza (z daleka od razu wpadaja do sakiewki) */
  burst(x, y, z, n, v = 1) {
    if (Math.hypot(x - this.mx, z - this.mz) > 20) return earn(n * v);
    for (let i = 0; i < n; i++) {
      if (this.list.length >= this.max) { earn(v); continue; }
      const a = Math.random() * 6.28, s = 1.2 + Math.random() * 2.2;
      this.list.push({ x, y, z, v, st: 1, ph: Math.random() * 6, t: -i * 0.03, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: 4 + Math.random() * 3 });
    }
  }
  /** me: moja postac { x, y, z, jy } */
  update(dt, t, me, parts) {
    const R = 1.3 + 0.9 * upLvl('magnes'), mx = me.x, mz = me.z, my = me.y, mh = my + (me.jy || 0);
    this.mx = mx; this.mz = mz;
    if (this.comboT > 0 && (this.comboT -= dt) <= 0) { if (this.sum >= 3) this.onCombo?.(this.sum); this.combo = 0; this.sum = 0; }
    let k = 0;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const c = this.list[i];
      let sc = 1;
      if (c.st === 0) {
        if (Math.abs(c.x - mx) < R && Math.abs(c.z - mz) < R && Math.hypot(c.x - mx, c.z - mz) < R && Math.abs(c.y - mh - 0.75) < 1.05) { if (this.onPick) this.onPick(c); else this.take(c.id, me); }
      } else if (c.st === 1) {
        c.t += dt;
        if (c.t > 0) { c.vy -= 15 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; if (c.y < my + 0.28) { c.y = my + 0.28; c.vy *= -0.45; c.vx *= 0.6; c.vz *= 0.6; } }
        if (c.t > 0.6) { c.st = 2; c.t = 0; }
      }
      if (c.st === 2) {
        c.t += dt;
        const to = c.to || me, dx = to.x - c.x, dy = to.y + (to.jy || 0) + 0.95 - c.y, dz = to.z - c.z, d = Math.hypot(dx, dy, dz), sp = (7 + c.t * 30) * dt;
        if (d < 0.4 || d < sp) {
          this.list.splice(i, 1);
          earn(c.v);
          if (to === me) {
            this.combo++; this.comboT = 0.55; this.sum += c.v;
            A.play(c.v > 1 ? 'bigcoin' : 'coin', this.combo);
            parts?.sparkle(mx, mh + 1.1, mz, c.v > 1 ? 12 : 3, 0xffe08a);
            if (c.v > 1) this.onBig?.(c);
          }
          continue;
        }
        c.x += (dx / d) * sp; c.y += (dy / d) * sp; c.z += (dz / d) * sp;
        sc = clamp(d * 1.4, 0.45, 1);
      }
      if (k >= this.max) continue;
      const bob = c.st === 0 ? Math.sin(t * 2.6 + c.ph) * 0.07 : 0;
      this.im.setMatrixAt(k++, M.compose(P.set(c.x, c.y + bob, c.z), Q.setFromAxisAngle(UP, t * 3.4 + c.ph), S.setScalar(sc * (c.v > 1 ? 1.6 : 1))));
    }
    this.im.count = k;
    this.im.instanceMatrix.needsUpdate = true;
  }
}

/** co mozna rozbic: wytrzymalosc, monety, promien i rodzaj okruchow */
export const KINDS = {
  skrzynia: { hp: 2, c: [3, 5], r: 0.52, fx: 'wood' }, beczka: { hp: 2, c: [2, 4], r: 0.45, fx: 'wood' }, zelek: { hp: 1, c: [1, 3], r: 0.6, fx: 'jelly' },
  zaspa: { hp: 1, c: [1, 2], r: 0.6, fx: 'snow' }, lod: { hp: 2, c: [2, 4], r: 0.42, fx: 'ice' }, krysztal: { hp: 3, c: [5, 8], r: 0.62, fx: 'ice' },
  lizak2: { hp: 2, c: [3, 5], r: 0.3, fx: 'candy' }, snowman: { hp: 2, c: [2, 4], r: 0.6, fx: 'snow' }, gift1: { hp: 1, c: [2, 4], r: 0.3, fx: 'candy' }, tyres: { hp: 2, c: [2, 4], r: 0.45, fx: 'wood' },
};
export const OUCH = ['Ała!', 'Ajć!', 'Auć!', 'Ej, za co?!', 'No wiesz co!', 'Ałaaa!', 'Uważaj z tą laską!', 'Moja czapka!', 'Oj!'];
const FX = { wood: [0xb5764a, 0x8a5436, 0xffe9cf], jelly: [0xff6fa8, 0xffc2d6, 0xffffff], snow: [0xffffff, 0xc9d8f5, 0xffffff], ice: [0x8fd3f0, 0xdcebff, 0xffffff], candy: [0xd5263a, 0xffffff, 0xff6fa8] };

export const smashMixin = {
  initSmash() {
    this.brk = [];
    this.coins = new Coins(this.scene);
    this.coins.onPick = (c) => { if (!c.asked) { c.asked = 1; this.cast('coin', { i: c.id, p: this.my.i }); } };
    this.coins.onCombo = (n) => { const p = this.my; this.g.labels.float('+' + n, new V3(p.x, p.y + (p.jy || 0) + 2.35, p.z), '#ffc94d'); if (n >= 5) A.play('combo', n); };
    this.coins.onBig = (c) => { const p = this.my; this.g.labels.float('+' + c.v + '!', new V3(p.x, p.y + (p.jy || 0) + 2.6, p.z), '#ffc94d'); this.g.parts.confetti(p.x, p.y + (p.jy || 0) + 1.4, p.z, 12, 3); A.buzz(15); };
  },
  on_coin({ i, p }) { this.coins.take(i, this.pl[p] || this.my); },
  /** host dosypuje monety: te same miejsca i numery na obu telefonach */
  on_coins({ l }) { for (const [x, y, z, v] of l) this.coins.put(x, y, z, v || 1); },
  /** rzadek monet od a do b, n sztuk; h > 0 robi z niego luk do przeskoczenia */
  coinRow(ax, az, bx, bz, n, h = 0, y = (x, z) => this.groundY?.(x, z) || 0) {
    for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : 0.5, x = ax + (bx - ax) * t, z = az + (bz - az) * t; this.coins.put(x, y(x, z) + 0.32 + Math.sin(t * Math.PI) * h, z); }
  },
  /** stawia cos do rozbicia; zwraca wpis (kolizje dodaje scena) */
  addBrk(kind, x, z, { s = 1, r = Math.random() * 6, y = 0, re = 50, solid = true } = {}) {
    const K = KINDS[kind], m = prop(kind);
    m.position.set(x, y, z); m.rotation.y = r; m.scale.setScalar(s);
    this.scene.add(m);
    const b = { i: this.brk.length, kind, x, y, z, m, s, hp: K.hp, on: true, re, rad: K.r * s, wob: 0, solid };
    this.brk.push(b);
    return b;
  },
  canSwing() { const p = this.my; return !(p.busy || p.e || p.c || p.rd || p.up || this.frozen || p.seat !== undefined || (p.swT || 0) > this.t); },
  swing() {
    const p = this.my;
    if (!this.canSwing()) return;
    p.emo = null;
    if (p.jy > 0.4) p.pound = true;
    this.cast('swing', { p: p.i });
    this.after(0.16, () => this.strike(p));
  },
  on_swing({ p }) {
    const q = this.pl[p];
    if (!q) return;
    q.swT = this.t + 0.46;
    q.hero.swing(q.ride !== undefined ? 'sitSwing' : q.v > 1 ? 'swingRun' : 'swing');
    A.play('swish', q.me ? 1 : 0.5);
  },
  strike(p) {
    const reach = 1.5 + 0.14 * upLvl('laska'), ids = [];
    for (const b of this.brk) {
      if (!b.on) continue;
      const dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz);
      if (d < reach + b.rad && (d < 0.7 + b.rad || Math.abs(wrapPi(Math.atan2(dx, dz) - p.r)) < 1.3)) ids.push(b.i);
    }
    if (ids.length) this.ask('smash', { i: ids, pw: upLvl('laska') });
    else this.g.parts.emit(p.x + Math.sin(p.r) * 1.1, p.y + 1, p.z + Math.cos(p.r) * 1.1, { size: 0.5, grow: 1.5, life: 0.18, a: 0.35 });
    // stukniety mieszkaniec albo druga osoba: "ala!" i podskok
    const hit = [];
    for (const h of this.hitList?.() || []) { const dx = h.x - p.x, dz = h.z - p.z, d = Math.hypot(dx, dz); if (d < reach + 0.3 && (d < 0.8 || Math.abs(wrapPi(Math.atan2(dx, dz) - p.r)) < 1.25)) hit.push(h.id); }
    if (hit.length) this.cast('ouch', { n: hit, p: p.i });
    this.struck?.(p, reach);
  },
  on_ouch({ n, p }) {
    const by = this.pl[p];
    for (const id of n) {
      if (typeof id === 'number') this.ouchPlayer(this.pl[id], by); else this.ouch?.(id, by);
    }
  },
  /** stukniety gracz podskakuje na swoim telefonie; drugi widzi to w jego ruchu */
  ouchPlayer(q, by) {
    if (!q || (q.ouchT || 0) > this.t) return;
    q.ouchT = this.t + 0.5;
    if (q.me && q.ride === undefined && q.seat === undefined && !q.busy && !q.e && !q.rd && !(q.jy > 0)) { q.vy = 5.6; q.oh = true; q.jy = 0.001; }
    if (q.me) A.buzz(35);
    q.hero.popT = 0;
    q.emo = null;
    A.play('ouch'); A.play('boing');
    this.g.labels.say(OUCH[(Math.random() * OUCH.length) | 0], () => new V3(q.x, q.y + (q.jy || 0) + 2.3, q.z), 1.1);
    this.g.parts.burst(9, q.x, q.y + 1.9, q.z, () => ({ vx: (Math.random() - 0.5) * 3.4, vy: 1.5 + Math.random() * 2.5, vz: (Math.random() - 0.5) * 3.4, g: 7, color: [0xffe08a, 0xffffff, 0xff9dc4][(Math.random() * 3) | 0], size: 0.16, life: 0.6, kind: 1 }));
    if (by && !q.me && by.me) this.g.labels.float('Bonk!', new V3(q.x, q.y + 3.3, q.z), '#ffc94d');
  },
  /** stukniety mieszkaniec: n = { n: Npc, x, z, y?, say? }; podskok liczy hopNpc co klatke */
  ouchNpc(n, by, lines = OUCH) {
    if (!n || (n.ouchT || 0) > this.t) return;
    n.ouchT = this.t + 0.7; n.hop = 0.001;
    if (by) n.r = Math.atan2(by.x - n.x, by.z - n.z);
    n.n.play('shock', { restart: true });
    n.emoT = this.t + 1.1;
    A.play('ouch'); A.play('boing');
    const y = (n.y || 0) + (n.tall || 2.1);
    const it = this.g.labels.say(lines[(Math.random() * lines.length) | 0], () => new V3(n.x, y + 0.2, n.z), 1.5);
    it.n.classList.add('long');
    this.g.parts.burst(9, n.x, y - 0.2, n.z, () => ({ vx: (Math.random() - 0.5) * 3.4, vy: 1.5 + Math.random() * 2.5, vz: (Math.random() - 0.5) * 3.4, g: 7, color: [0xffe08a, 0xffffff, 0xff9dc4][(Math.random() * 3) | 0], size: 0.16, life: 0.6, kind: 1 }));
  },
  /** wysokosc podskoku stuknietego mieszkanca */
  hopNpc(n, dt) {
    if (!n.hop) return 0;
    n.hop += dt / 0.46;
    if (n.hop >= 1) { n.hop = 0; return 0; }
    return Math.sin(n.hop * Math.PI) * 0.62;
  },
  rq_smash({ i, pw = 0, ram }, p) {
    const out = [];
    for (const id of i) {
      const b = this.brk[id];
      if (!b?.on || b.lock) continue;
      // taran skuterem rozbija od razu
      const hp = ram ? 0 : Math.max(0, b.hp - 1 - (pw >= 2 ? 1 : 0)), K = KINDS[b.kind];
      out.push([id, hp, hp ? 0 : K.c[0] + ((Math.random() * (K.c[1] - K.c[0] + 1)) | 0) + (pw > 0 ? 1 : 0) + (pw > 3 ? 1 : 0)]);
    }
    if (out.length) this.cast('smash', { h: out, p });
  },
  on_smash({ h, p }) {
    const g = this.g, who = this.pl[p];
    for (const [id, hp, n] of h) {
      const b = this.brk[id];
      if (!b) continue;
      const C = FX[KINDS[b.kind].fx];
      b.hp = hp; b.wob = 1;
      const y = b.y + 0.5 * b.s;
      if (hp > 0) {
        A.play('knock');
        g.parts.burst(6, b.x, y, b.z, () => ({ vx: (Math.random() - 0.5) * 3, vy: 1 + Math.random() * 2, vz: (Math.random() - 0.5) * 3, g: 8, color: C[(Math.random() * 3) | 0], size: 0.12, life: 0.5, kind: 2.1 }));
        continue;
      }
      b.on = false; b.m.visible = false; b.back = this.t + b.re;
      A.play('smash', KINDS[b.kind].fx); A.buzz(18);
      this.shake = Math.max(this.shake || 0, 0.35);
      g.parts.burst(22, b.x, y, b.z, () => ({ vx: (Math.random() - 0.5) * 6, vy: 1.5 + Math.random() * 4.5, vz: (Math.random() - 0.5) * 6, g: 11, drag: 1, color: C[(Math.random() * 3) | 0], size: 0.13 + Math.random() * 0.12, life: 0.7 + Math.random() * 0.5, kind: 2 + Math.random() * 0.4 }));
      g.parts.poof(b.x, b.y, b.z, C[1]);
      this.coins.burst(b.x, y + 0.2, b.z, n);
      if (who?.me) g.labels.float('+' + n, new V3(b.x, y + 0.9, b.z), '#ffc94d');
      this.smashed?.(b, p);
    }
  },
  /** co klatke: monety, chwianie po uderzeniu i odrastanie */
  bum(dt) {
    const p = this.my;
    this.coins.update(dt, this.t, p, this.g.parts);
    for (const b of this.brk) {
      if (b.wob > 0) { b.wob = Math.max(0, b.wob - dt * 3.2); const q = Math.sin(b.wob * 22) * b.wob * 0.16; b.m.scale.set(b.s * (1 + q), b.s * (1 - q), b.s * (1 + q)); }
      // o odrastaniu decyduje host, zeby na obu telefonach stalo to samo
      if (!b.on && b.back && this.t > b.back && !b.gone && this.g.net.host && this.pl.every((q) => Math.hypot(q.x - b.x, q.z - b.z) > 2.2)) { b.back = 0; this.cast('regrow', { i: b.i }); }
    }
  },
  on_regrow({ i }) {
    const b = this.brk[i], p = this.my;
    if (!b) return;
    b.on = true; b.hp = KINDS[b.kind].hp; b.m.visible = true; b.wob = 1; b.back = 0;
    if (Math.hypot(p.x - b.x, p.z - b.z) < 14) this.g.parts.sparkle(b.x, b.y + 0.6, b.z, 6, 0xffffff);
  },
};
