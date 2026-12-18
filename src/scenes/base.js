import * as THREE from 'three';
import * as A from '../audio.js';
import { V3, clamp, damp, wrapPi, loadRoom, prop } from '../assets.js';
import { Hero } from '../character.js';
import { readStick, readLook } from '../input.js';
import { add, actButton, button, el, big } from '../ui.js';
import { tick as mail } from '../listy.js';
import { EMO, emoMixin } from '../emotki.js';
import { smashMixin } from '../bum.js';
import { upLvl } from '../profil.js';

/** Wspolna podstawa scen: zegary w czasie gry, zdarzenia i prosby do hosta */
export class Base {
  constructor(g, args) {
    this.g = g;
    this.args = args;
    this.scene = new THREE.Scene();
    this.t = 0;
    this.timers = [];
  }
  after(s, fn) { this.timers.push({ at: this.t + s, fn }); }
  tick(dt) {
    this.t += dt;
    for (let i = this.timers.length - 1; i >= 0; i--) if (this.timers[i].at <= this.t) this.timers.splice(i, 1)[0].fn();
    this.update(dt);
  }
  /** zdarzenie u obu graczy */
  cast(k, d) { this.g.net.send('ev', { k, d }); this['on_' + k]?.(d); }
  /** prosba do hosta (host obsluguje od razu) */
  ask(k, d) { if (this.g.net.host) this['rq_' + k]?.(d, 0); else this.g.net.send('rq', { k, d }); }
  /** najwyzszy poziom ulepszenia w zespole */
  team(k) { return Math.max(0, ...this.g.players.map((p) => p?.up?.[k] || 0)); }
  dispose() {
    this.dead = true;
    this.scene.traverse((o) => { if (o.isSkinnedMesh) o.skeleton.dispose(); if (o.userData.geo) o.geometry.dispose(); if (o.userData.own) { o.geometry?.dispose(); o.material?.dispose?.(); } });
  }
}

const tmp = new V3(), Z0 = { x: 0, y: 0, m: 0 };

/** Scena z chodzeniem: kolizje, niesienie, kamera za postacia i wygladzanie ruchu drugiej osoby */
export class RoomScene extends Base {
  async loadRoomAndHeroes(name, meta, onP) {
    this.meta = meta;
    onP(0.2);
    this.room = await loadRoom(name, meta);
    this.scene.add(this.room.group);
    onP(0.8);
    this.rects = meta.col.map(([a, b, c, d]) => [a, -d, c, -b]);
    this.hemi = new THREE.HemisphereLight(0xfff0dd, 0x6a4a6e, 2.1);
    this.sun = new THREE.DirectionalLight(0xffe0b8, 1.9);
    this.sun.position.set(-3, 8, 5);
    this.scene.add(this.hemi, this.sun);
    this.makeHeroes();
  }
  makeHeroes() {
    this.pl = this.g.players.slice(0, this.g.solo ? 1 : 2).map((p, i) => {
      const hero = Hero.of(p);
      this.scene.add(hero.group);
      return { i, me: i === this.g.me, hero, info: p, x: 0, z: 0, r: Math.PI, y: 0, a: 'idle', e: 0, c: null, buf: [], step: 0, v: 0 };
    });
    this.my = this.pl.find((p) => p.me);
    this.peer = this.pl.find((p) => !p.me);
    this.rects ||= [];
    this.cf = new V3();
    this.off = new V3(0, 9.2, 7.4);
    this.lead = new V3();
    this.sendT = 0;
    this.run = 3.5;
    this.slowV = 1.45;
    this.stealth = false;
    this.yaw = 0; this.yawA = 0; this.yawU = 0;
    this.yawMax = 0.3;
    this.boots = 1 + 0.07 * upLvl('buty');
  }
  put(i, x, z, r = Math.PI) { const p = this.pl[i]; if (p) Object.assign(p, { x, z, r, buf: [] }); }
  tags() { for (const p of this.pl) if (!p.me) p.tag = this.g.labels.tag(p.info.name, () => (p.hero.elf || p.hideTag ? null : tmp.set(p.x, p.y + 2.1, p.z).clone())); }
  /** ktos czyta list: jego czas stoi */
  get reading() { return this.pl.some((p) => p.rd); }

  collide(p, rad = 0.3) {
    const [bx0, bz0, bx1, bz1] = this.bounds;
    p.x = clamp(p.x, bx0, bx1); p.z = clamp(p.z, bz0, bz1);
    for (const [x0, z0, x1, z1] of this.rects) {
      const cx = clamp(p.x, x0, x1), cz = clamp(p.z, z0, z1);
      let dx = p.x - cx, dz = p.z - cz;
      const d = Math.hypot(dx, dz);
      if (d >= rad) continue;
      if (d > 1e-5) { p.x = cx + (dx / d) * rad; p.z = cz + (dz / d) * rad; } else {
        const l = p.x - x0, r = x1 - p.x, t = p.z - z0, b = z1 - p.z, m = Math.min(l, r, t, b);
        if (m === l) p.x = x0 - rad; else if (m === r) p.x = x1 + rad; else if (m === t) p.z = z0 - rad; else p.z = z1 + rad;
      }
    }
  }
  /** skrzynki i beczki stoja na drodze, dopoki ich nie rozbijesz */
  bump(p, rad = 0.3) {
    if (p.jy > 0.7) return; // w skoku przelatuje sie nad skrzynkami
    for (const b of this.brk || []) {
      if (!b.on || !b.solid) continue;
      const dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz), r = rad + b.rad * 0.78;
      if (d < r && d > 1e-4) { p.x = b.x + (dx / d) * r; p.z = b.z + (dz / d) * r; }
    }
  }
  /** wolne miejsca na podlodze, do ktorych da sie dojsc; z R z ziarna sa takie same na obu telefonach */
  floorSpots(n, { clear = 0.36, apart = 2.2, far = 2.4, R = Math.random, from = this.pl[0], skip = [] } = {}) {
    const [x0, z0, x1, z1] = this.bounds, D = 0.3, W = Math.floor((x1 - x0) / D), H = Math.floor((z1 - z0) / D), rects = this.rects;
    const at = (i, j) => [x0 + i * D, z0 + j * D];
    const ok = (x, z, c) => rects.every(([a, b, e, f]) => x < a - c || x > e + c || z < b - c || z > f + c);
    const free = (i, j) => i >= 0 && j >= 0 && i <= W && j <= H && ok(...at(i, j), 0.36);
    let best = null, bd = 1e9;
    for (let i = 0; i <= W; i++) for (let j = 0; j <= H; j++) if (free(i, j)) { const [x, z] = at(i, j), d = Math.hypot(x - from.x, z - from.z); if (d < bd) { bd = d; best = [i, j]; } }
    if (!best) return [];
    const seen = new Set([best.join()]), q = [best];
    for (let k = 0; k < q.length; k++) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const i = q[k][0] + a, j = q[k][1] + b, key = i + ',' + j; if (!seen.has(key) && free(i, j)) { seen.add(key); q.push([i, j]); } }
    const out = [], edge = clear > 0.4 ? clear : 0;
    for (let t = 0; t < 500 && out.length < n; t++) {
      const [x, z] = at(...q[(R() * q.length) | 0]);
      if (x < x0 + edge || x > x1 - edge || z < z0 + edge || z > z1 - edge || !ok(x, z, clear)) continue;
      if (this.pl.every((p) => Math.hypot(x - p.x, z - p.z) > far) && [...out, ...skip].every((o) => Math.hypot(o[0] - x, o[1] - z) > apart)) out.push([x, z]);
    }
    return out;
  }
  /** kamera lekko skreca w strone, w ktora idziesz; drugi palec obraca ja recznie */
  camTurn(s, dt) {
    const look = readLook(dt);
    if (look) { this.yawU = clamp(this.yawU - look * 2.4, -0.6, 0.6); this.yawHold = 2.5; }
    this.yawHold = Math.max(0, (this.yawHold || 0) - dt);
    if (!this.yawHold) this.yawU = damp(this.yawU, 0, 0.7, dt);
    this.yawA = damp(this.yawA, s.m ? -s.x * this.yawMax * (this.stealth && s.m < 0.66 ? 0.6 : 1) : this.yawA * 0.6, s.m ? 1.5 : 0.35, dt);
    this.yaw = this.yawA + this.yawU;
  }
  /** ruch mojej postaci; zwraca predkosc */
  walk(dt) {
    const p = this.my, t = this.t;
    const lock = this.frozen || p.e || p.busy || p.rd || (p.emo?.duo && t < p.emo.t0 + 0.7);
    const s = lock ? Z0 : readStick();
    if (s.m && p.emo && t > p.emo.t0 + 0.2) p.emo = null;
    const sneak = this.stealth && s.m < 0.66, run = this.run * this.boots;
    const max = s.m ? (sneak ? this.slowV * Math.max(0.6, s.m / 0.66) : this.stealth ? 2 + (run - 2) * ((s.m - 0.66) / 0.34) : run * Math.max(0.4, s.m)) * (p.c ? 0.88 : 1) * (this.slowK || 1) : 0;
    p.v = damp(p.v, max, 13, dt);
    this.camTurn(s, dt);
    const grip = this.gripAt ? this.gripAt(p) : 0;
    let wx = 0, wz = 0;
    if (s.m) {
      const c = Math.cos(this.yaw), q = Math.sin(this.yaw);
      wx = (s.x * c + s.y * q) / s.m; wz = (-s.x * q + s.y * c) / s.m;
      p.r += wrapPi(Math.atan2(wx, wz) - p.r) * (1 - Math.exp(-13 * dt));
    }
    if (grip) { // lod: postac nabiera i wytraca predkosc powoli
      p.sx = damp(p.sx || 0, wx * p.v * 1.15, grip, dt); p.sz = damp(p.sz || 0, wz * p.v * 1.15, grip, dt);
      p.x += p.sx * dt; p.z += p.sz * dt;
      this.bump(p); this.collide(p);
    } else if (s.m) {
      p.sx = wx * p.v; p.sz = wz * p.v;
      p.x += p.sx * dt; p.z += p.sz * dt;
      this.bump(p); this.collide(p);
    } else p.sx = p.sz = 0;
    p.run = p.v > 2.4;
    if (p.busy) { if (p.busyAnim) p.a = p.busyAnim; } else if (p.v > 0.25 && s.m) p.a = p.run ? (p.c ? 'carryRun' : 'run') : this.stealth ? (p.c ? 'carryTip' : 'tiptoe') : p.c ? 'carryWalk' : 'walk';
    else p.a = p.c ? 'carry' : this.idleAnim || 'idle';
    this.fall(p, dt);
    return p.v;
  }
  /** kogo mozna stuknac laska: wszedzie druga osobe, sceny dodaja swoich mieszkancow */
  hitList() { const o = this.peer; return o && !o.rd ? [{ id: o.i, x: o.x, z: o.z }] : []; }
  // ------------------------------------------------------------ skok
  /** skok; drugi raz w powietrzu to piruet */
  jump() {
    const p = this.my;
    if (!this.live || this.frozen || this.boarded || p.e || p.busy || p.rd || p.up || p.ride !== undefined || p.seat !== undefined) return;
    const air = p.jy > 0.02 || p.vy > 0;
    if (air && (p.j2 || p.oh)) return;
    p.emo = null;
    p.vy = air ? 6.4 : 7.6; p.j2 = air; p.jy ||= 0.001;
    A.play('jump', air ? 1 : 0);
    if (air) this.g.parts.sparkle(p.x, p.y + p.jy + 0.4, p.z, 10, 0xfff1e3);
    else this.g.parts.burst(7, p.x, p.y + 0.1, p.z, () => ({ vx: (Math.random() - 0.5) * 2.4, vy: 0.4 + Math.random(), vz: (Math.random() - 0.5) * 2.4, size: 0.2, grow: 0.6, life: 0.4, color: this.dust || 0xe8d8d0, a: 0.6 }));
  }
  /** lot i ladowanie mojej postaci */
  fall(p, dt) {
    if (!(p.jy > 0) && !(p.vy > 0)) return;
    p.vy = (p.vy || 0) - 21 * dt;
    p.jy = (p.jy || 0) + p.vy * dt;
    if (p.jy > 0) return;
    const hard = p.vy < -8.5;
    p.jy = 0; p.vy = 0; p.j2 = p.oh = false;
    this.touchdown(p, hard);
    if (p.pound) { p.pound = false; this.pound(p); }
  }
  touchdown(p, hard) {
    p.hero.popT = hard ? 0.35 : 0.6;
    A.play('land', p.me ? (hard ? 1 : 0.6) : 0.3);
    this.g.parts.burst(hard ? 10 : 6, p.x, p.y + 0.08, p.z, () => { const a = Math.random() * 6.28; return { vx: Math.cos(a) * 2.2, vy: 0.3 + Math.random() * 0.5, vz: Math.sin(a) * 2.2, size: 0.2, grow: 0.7, life: 0.4, color: this.dust || 0xe8d8d0, a: 0.55 }; });
  }
  /** zamach w locie: uderzenie o ziemie rozbija wszystko dookola */
  pound(p) {
    const R = 2.5, ids = (this.brk || []).filter((b) => b.on && Math.hypot(b.x - p.x, b.z - p.z) < R + b.rad).map((b) => b.i);
    this.cast('pound', { p: p.i });
    if (ids.length) this.ask('smash', { i: ids, pw: Math.max(2, upLvl('laska')) });
    const hit = (this.hitList?.() || []).filter((h) => Math.hypot(h.x - p.x, h.z - p.z) < R).map((h) => h.id);
    if (hit.length) this.cast('ouch', { n: hit, p: p.i });
  }
  on_pound({ p }) {
    const q = this.pl[p];
    if (!q) return;
    A.play('hit');
    if (q.me) A.buzz(30);
    this.shake = Math.max(this.shake || 0, q.me ? 0.6 : 0.25);
    for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.283; this.g.parts.emit(q.x + Math.cos(a) * 0.5, q.y + 0.15, q.z + Math.sin(a) * 0.5, { vx: Math.cos(a) * 5.5, vz: Math.sin(a) * 5.5, vy: 0.5, drag: 3, size: 0.26, grow: 0.9, life: 0.45, color: this.dust || 0xffffff, a: 0.7 }); }
    this.g.parts.sparkle(q.x, q.y + 0.4, q.z, 14, 0xffe08a);
  }
  lerpPeer(dt) {
    const p = this.peer;
    if (!p) return;
    const now = performance.now() - 130, b = p.buf;
    while (b.length > 2 && b[1].t <= now) b.shift();
    if (!b.length) return;
    const a = b[0], c = b[1] || a, k = c === a ? 1 : clamp((now - a.t) / Math.max(1, c.t - a.t), 0, 1);
    const ox = p.x, oz = p.z;
    p.x = a.x + (c.x - a.x) * k; p.z = a.z + (c.z - a.z) * k;
    p.r = a.r + wrapPi(c.r - a.r) * k;
    p.v = damp(p.v, Math.hypot(p.x - ox, p.z - oz) / Math.max(dt, 1e-3), 10, dt);
    const s = k > 0.5 ? c : a, was = p.jy || 0;
    p.jy = (a.j || 0) + ((c.j || 0) - (a.j || 0)) * k; p.j2 = s.j === undefined ? false : !!s.j2;
    if (was > 0.12 && !p.jy) this.touchdown(p, false);
    p.a = s.a; p.run = s.a === 'run' || s.a === 'carryRun';
    if (!!s.e !== !!p.e) { p.e = s.e; this.elfFx(p); }
    p.pn = !!s.pn;
    if (!!s.rd !== !!p.rd) { p.rd = s.rd ? 1 : 0; if (p.tag) p.tag.n.textContent = p.info.name + (p.rd ? ' czyta list' : ''); if (p.rd) this.g.parts.hearts(p.x, 2, p.z, 4); }
  }
  onPeer(d) {
    const p = this.peer;
    if (!p) return;
    d.t = performance.now();
    if (p.buf.length > 8) p.buf.splice(0, p.buf.length - 3);
    p.buf.push(d);
    this.hostSees?.(p, d);
  }
  elfFx(p) {
    p.hero.setElf(!!p.e, ['elfA', 'elfB', 'elfC'][(p.e || 1) - 1]);
    this.g.parts.poof(p.x, 0, p.z, p.e ? 0xffd6e6 : 0xfff6ea);
    A.play(p.e ? 'poof' : 'unpoof');
    this.placeCarry(p);
  }
  carry(p, name, scale = 1, mat) {
    p.cm?.removeFromParent();
    p.cm = null;
    p.c = name;
    if (!name) return;
    p.cm = prop(name, mat);
    p.cs = scale;
    p.hero.group.add(p.cm);
    this.placeCarry(p);
  }
  placeCarry(p) {
    if (!p.cm) return;
    if (p.e) p.cm.position.set(0.62, 0, 0.05); else p.cm.position.set(0, 0.74, 0.5);
    p.cm.scale.setScalar(p.cs);
  }
  heroes(dt) {
    if (this.live && !this.boarded) mail(this, dt);
    for (const p of this.pl) {
      const h = p.hero;
      const jy = p.fixed ? 0 : p.jy || 0;
      p.spin = p.j2 && jy > 0 ? (p.spin || 0) + dt * 13 : 0;
      if (!p.fixed) { h.group.position.set(p.x, p.y + jy, p.z); h.group.rotation.y = p.r + p.spin; }
      h.shadow.position.y = (h.sy0 ??= h.shadow.position.y) - jy;
      h.shadow.scale.setScalar((h.elf ? 0.62 : 1.15) * (1 - Math.min(0.45, jy * 0.3)));
      let a = p.a;
      if (p.emo) { if (this.t > p.emo.until || (!p.me && p.v > 0.7 && this.t > p.emo.t0 + 0.6)) p.emo = null; else a = EMO[p.emo.k].clip; }
      if (jy > 0.03 && !p.e) a = p.c ? 'carry' : 'jump';
      const sp = { walk: p.v / 1.7, carryWalk: p.v / 1.7, run: p.v / 3.4, carryRun: p.v / 3.4, tiptoe: p.v / 1.3, carryTip: p.v / 1.3 }[a];
      if (!p.e && !((p.swT || 0) > this.t)) h.play(a, { speed: sp ? clamp(sp, 0.65, 1.5) : 1 });
      h.update(dt);
      if (p.cm && !p.e) p.cm.position.y = 0.74 + (h.main.bones.bob?.position.y || 0) * 0.5;
      if (p.v > 0.3 && !p.e && p.ride === undefined) {
        p.step += p.v * dt;
        const len = p.run ? 1.05 : 0.62;
        if (p.step > len) { p.step = 0; A.play('step', (p.run ? 0.75 : this.stealth ? 0.08 : 0.35) * (p.me ? 1 : 0.5), this.snowy); if (p.run) this.g.parts.emit(p.x, p.y + 0.1, p.z, { vy: 0.5, size: 0.14, grow: 0.5, life: 0.4, color: this.dust || 0xe8d8d0, a: 0.5 }); }
      }
    }
    this.sendT -= dt;
    if (this.sendT <= 0 && !this.g.solo) {
      this.sendT = 0.075;
      const p = this.my;
      this.g.net.send('p', { x: +p.x.toFixed(3), z: +p.z.toFixed(3), r: +p.r.toFixed(2), a: p.a, e: p.e, rd: p.rd ? 1 : undefined, j: p.jy > 0 ? +p.jy.toFixed(2) : undefined, j2: p.jy > 0 && p.j2 ? 1 : undefined, ...this.extra?.() });
    }
  }
  /** kamera podaza za mna, ale nie wyjezdza poza pokoj */
  follow(dt, k = 4.5) {
    const p = this.my, [x0, z0, x1, z1] = this.camBox, L = this.lead, mv = p.v > 0.5 && !p.busy ? Math.min(1, p.v / 3) : 0;
    L.x = damp(L.x, Math.sin(p.r) * mv * 0.9, 1.6, dt); L.z = damp(L.z, Math.cos(p.r) * mv * 0.55, 1.6, dt);
    const half = Math.tan((this.g.cam.fov * Math.PI) / 360) * this.g.cam.aspect * this.off.length();
    const fx = x1 - x0 < half * 2 ? (x0 + x1) / 2 : clamp(p.x + (this.lookX || 0) + L.x, x0 + half, x1 - half);
    const fz = clamp(p.z + (this.lookZ || 0) + L.z, z0, this.g.cam.aspect > 1 ? z1 + 2.9 : z1);
    if (!this.cfSet) { this.cf.set(fx, 0, fz); this.cfSet = true; }
    this.cf.x = damp(this.cf.x, fx, k, dt); this.cf.z = damp(this.cf.z, fz, k, dt);
    const c = this.g.cam, sh = (this.shake = Math.max(0, (this.shake || 0) - dt * 1.6)), sn = Math.sin(this.yaw), cs = Math.cos(this.yaw), o = this.off;
    c.position.set(this.cf.x + o.x * cs + o.z * sn + Math.sin(this.t * 71) * sh * 0.14, o.y + Math.sin(this.t * 83) * sh * 0.12, this.cf.z - o.x * sn + o.z * cs);
    c.lookAt(this.cf.x - sn * 0.5, 0.4, this.cf.z - cs * 0.5);
  }
  /** drzwi: wchodzi sie od razu i razem, bez pytania. Czeka sie tylko, gdy druga osoba czyta list albo przymierza w sklepie. */
  pass(w) {
    const o = this.peer;
    if (o && (o.rd || o.pn)) { A.play('back'); big(o.rd ? `${o.info.name} czyta list` : `${o.info.name} przymierza`, 'jeszcze chwilka', 1.2, '#ff9dc4'); return; }
    if (this.q && !this.q.over) { A.play('back'); big('Najpierw mini gra', 'drzwi poczekają', 1.1, '#ff9dc4'); return; }
    this.ask('go', w);
  }
  /** wieksze decyzje (nocna misja, inna kraina, zmiana w fabryce): druga osoba dostaje pytanie, a zgoda leci do hosta jako prosba 'go' */
  propose(w, label) {
    if (this.g.solo) return this.ask('go', w);
    if (!this.inv) this.cast('inv', { p: this.g.me, w, label });
  }
  on_inv({ p, w, label }) {
    this.closeInv();
    const mine = p === this.g.me, who = this.pl[p]?.info.name || this.g.mate;
    const n = el('div.banner', null, el('h3', null, mine ? 'Czekamy…' : `${who} zaprasza`), el('p', null, mine ? `${label} ${this.g.mate} musi się zgodzić.` : label),
      el('div.row', null, mine ? button('btn.alt', 'Anuluj', () => this.cast('invno', { p })) : [button('btn', 'Chodźmy', () => { this.closeInv(); this.ask('go', w); }), button('btn.alt', 'Nie teraz', () => this.cast('invno', { p: this.g.me }))]));
    add(n);
    this.inv = { n, p };
    this.after(25, () => { if (this.inv?.n === n) this.closeInv(); });
    if (!mine) { A.play('radio'); A.buzz(30); }
  }
  on_invno({ p }) {
    const i = this.inv;
    if (!i) return;
    this.closeInv();
    if (i.p === this.g.me && p !== this.g.me) big('Nie teraz', `${this.g.mate} prosi o chwilę`, 1.3, '#ff9dc4');
  }
  closeInv() { this.inv?.n.remove(); this.inv = null; }
  near(x, z, d) { const p = this.my; return Math.hypot(p.x - x, p.z - z) < d; }
  dist(p, x, z) { return Math.hypot(p.x - x, p.z - z); }
  addAction(...a) { const b = actButton(...a); return b; }
  dispose() {
    super.dispose();
    this.room?.dispose();
  }
}
Object.assign(RoomScene.prototype, emoMixin, smashMixin);
export { add };
