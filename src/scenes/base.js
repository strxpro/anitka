import * as THREE from 'three';
import * as A from '../audio.js';
import { V3, clamp, damp, wrapPi, loadRoom, prop } from '../assets.js';
import { Hero } from '../character.js';
import { readStick } from '../input.js';
import { add, actButton } from '../ui.js';
import { tick as mail } from '../listy.js';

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
  dispose() {
    this.dead = true;
    this.scene.traverse((o) => { if (o.isSkinnedMesh) o.skeleton.dispose(); if (o.userData.own) { o.geometry?.dispose(); o.material?.dispose?.(); } });
  }
}

const tmp = new V3();

/** Scena w pokoju: chodzenie, kolizje, niesienie, kamera za postacia i wygladzanie ruchu drugiej osoby */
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
    this.pl = this.g.players.slice(0, this.g.solo ? 1 : 2).map((p, i) => {
      const hero = new Hero(p.char, p.skin, p.hair);
      this.scene.add(hero.group);
      return { i, me: i === this.g.me, hero, info: p, x: 0, z: 0, r: Math.PI, y: 0, a: 'idle', e: 0, c: null, buf: [], step: 0, v: 0 };
    });
    this.my = this.pl.find((p) => p.me);
    this.peer = this.pl.find((p) => !p.me);
    this.cf = new V3();
    this.off = new V3(0, 9.2, 7.4);
    this.sendT = 0;
    this.run = 3.5;
    this.slowV = 1.45;
    this.stealth = false;
  }
  put(i, x, z, r = Math.PI) { const p = this.pl[i]; if (p) Object.assign(p, { x, z, r, buf: [] }); }
  tags() { for (const p of this.pl) if (!p.me) p.tag = this.g.labels.tag(p.info.name, () => (p.hero.elf ? null : tmp.set(p.x, p.y + 2.1, p.z).clone())); }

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
  /** ruch mojej postaci; zwraca predkosc */
  walk(dt) {
    const p = this.my, s = this.frozen || p.e || p.busy ? { x: 0, y: 0, m: 0 } : readStick();
    const sneak = this.stealth && s.m < 0.66;
    const max = s.m ? (sneak ? this.slowV * Math.max(0.6, s.m / 0.66) : this.stealth ? 2 + (this.run - 2) * ((s.m - 0.66) / 0.34) : this.run * Math.max(0.4, s.m)) * (p.c ? 0.88 : 1) : 0;
    p.v = damp(p.v, max, 13, dt);
    if (s.m) {
      const want = Math.atan2(s.x, s.y);
      p.r += wrapPi(want - p.r) * (1 - Math.exp(-13 * dt));
      p.x += (s.x / s.m) * p.v * dt;
      p.z += (s.y / s.m) * p.v * dt;
      this.collide(p);
    }
    p.run = p.v > 2.4;
    if (p.busy) { if (p.busyAnim) p.a = p.busyAnim; } else if (p.v > 0.25 && s.m) p.a = p.run ? (p.c ? 'carryRun' : 'run') : this.stealth ? (p.c ? 'carryTip' : 'tiptoe') : p.c ? 'carryWalk' : 'walk';
    else p.a = p.c ? 'carry' : this.idleAnim || 'idle';
    return p.v;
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
    const s = k > 0.5 ? c : a;
    p.a = s.a; p.run = s.a === 'run' || s.a === 'carryRun';
    if (!!s.e !== !!p.e) { p.e = s.e; this.elfFx(p); }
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
      h.group.position.set(p.x, p.y, p.z);
      h.group.rotation.y = p.r;
      const sp = { walk: p.v / 1.7, carryWalk: p.v / 1.7, run: p.v / 3.4, carryRun: p.v / 3.4, tiptoe: p.v / 1.3, carryTip: p.v / 1.3 }[p.a];
      if (!p.e) h.play(p.a, { speed: sp ? clamp(sp, 0.65, 1.5) : 1 });
      h.update(dt);
      if (p.cm && !p.e) p.cm.position.y = 0.74 + (h.main.bones.bob?.position.y || 0) * 0.5;
      if (p.v > 0.3 && !p.e) {
        p.step += p.v * dt;
        const len = p.run ? 1.05 : 0.62;
        if (p.step > len) { p.step = 0; A.play('step', (p.run ? 0.75 : this.stealth ? 0.08 : 0.35) * (p.me ? 1 : 0.5)); if (p.run) this.g.parts.emit(p.x, 0.1, p.z, { vy: 0.5, size: 0.14, grow: 0.5, life: 0.4, color: 0xe8d8d0, a: 0.5 }); }
      }
    }
    this.sendT -= dt;
    if (this.sendT <= 0 && !this.g.solo) {
      this.sendT = 0.075;
      const p = this.my;
      this.g.net.send('p', { x: +p.x.toFixed(3), z: +p.z.toFixed(3), r: +p.r.toFixed(2), a: p.a, e: p.e, ...this.extra?.() });
    }
  }
  /** kamera podaza za mna, ale nie wyjezdza poza pokoj */
  follow(dt, k = 4.5) {
    const p = this.my, [x0, z0, x1, z1] = this.camBox;
    const half = Math.tan((this.g.cam.fov * Math.PI) / 360) * this.g.cam.aspect * this.off.length();
    const fx = x1 - x0 < half * 2 ? (x0 + x1) / 2 : clamp(p.x + (this.lookX || 0), x0 + half, x1 - half);
    const fz = clamp(p.z + (this.lookZ || 0), z0, this.g.cam.aspect > 1 ? z1 + 2.9 : z1);
    if (!this.cfSet) { this.cf.set(fx, 0, fz); this.cfSet = true; }
    this.cf.x = damp(this.cf.x, fx, k, dt); this.cf.z = damp(this.cf.z, fz, k, dt);
    const c = this.g.cam, sh = (this.shake = Math.max(0, (this.shake || 0) - dt * 1.6));
    c.position.set(this.cf.x + this.off.x + Math.sin(this.t * 71) * sh * 0.14, this.off.y + Math.sin(this.t * 83) * sh * 0.12, this.cf.z + this.off.z);
    c.lookAt(this.cf.x, 0.4, this.cf.z - 0.5);
  }
  near(x, z, d) { const p = this.my; return Math.hypot(p.x - x, p.z - z) < d; }
  dist(p, x, z) { return Math.hypot(p.x - x, p.z - z); }
  addAction(...a) { const b = actButton(...a); return b; }
  dispose() {
    super.dispose();
    this.room?.dispose();
  }
}
export { add };
