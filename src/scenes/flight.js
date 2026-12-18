import * as THREE from 'three';
import * as A from '../audio.js';
import { V3, bp, prop, geo, rng, clamp, damp, lerp, smooth, wrapPi, tinted } from '../assets.js';
import { Hero, Beast } from '../character.js';
import { biomeOf } from '../biomy.js';
import { MODS } from '../poziomy.js';
import { coinMat } from '../bum.js';
import { earn } from '../profil.js';
import { Snow, skyDome } from '../fx.js';
import { readStick, takeTaps, onKey } from '../input.js';
import { Base } from './base.js';
import { makeSleigh, paintOf, SEAT } from './lobby.js';
import { add, el, actButton, radio, big, cover, ICON } from '../ui.js';

const GAP = 66;
const ballG = new THREE.IcosahedronGeometry(0.2, 1), ballM = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x8890b8 });
/** dom docelowy: model, kominy (Blender) i skala */
const HOUSE = {
  dom1: ['houseA', [0.85, 0.45, 4.2]], dom2: ['houseB', [-0.75, 0.4, 5.05]], dom3: ['houseC', [0.8, 0.5, 4.75]],
  dom4: ['piernik', [0.9, 0.55, 4.2]], dom5: ['houseB', [-0.75, 0.4, 5.05], { wallB: 'D5263A', wallC: 'DC1B32', snow: 'F3F7FF', brick: '2A2733' }], dom6: ['houseC', [0.8, 0.5, 4.75], { wallA: 'FFC2D6', wallB: 'FFE9CF', wallC: 'FF8FB6', brick: '4FA35B' }],
};
const HS = 1.5;
const TITLE = { dom1: 'Chata pod lasem', dom2: 'Villa Nonny', dom3: 'Dom Anitki', dom4: 'Cukiernia Dolce', dom5: 'Garaż kolekcjonera', dom6: 'Oranżeria goździków' };

export class Flight extends Base {
  static title(g, a) { return 'Lot: ' + TITLE[a.route[a.h]]; }
  static sub(g, a) { return (a.lvl ? `Noc ${a.lvl} · ` : '') + (a.route.length > 1 ? `etap ${a.h + 1} z ${a.route.length}` : 'w powietrzu'); }
  async load(onP) {
    const g = this.g, a = this.args, d = g.diff, R = rng(a.seed + a.h * 977), s = this.scene;
    this.drv = g.solo ? 0 : a.drv;
    this.iDrive = g.me === this.drv;
    this.iThrow = g.solo || !this.iDrive;
    const gates = { easy: 10, mid: 12, hard: 13 }[g.band], B = (this.B = biomeOf(d.biome));
    this.dd = d;
    this.L = GAP * (gates + 1.6);
    s.fog = new THREE.Fog(d.biome === 'zima' ? 0x6b4d82 : B.fog, 45 * d.fog, 190 * d.fog);
    this.sky = skyDome(B.sky);
    s.add(this.sky, new THREE.HemisphereLight(B.hemi[0], B.hemi[1], 1.9));
    const moon = new THREE.DirectionalLight(d.biome === 'zima' ? 0xdfe6ff : B.sun[0], 1.7), warm = new THREE.DirectionalLight(0xffb9a0, 0.9);
    moon.position.set(5, 7, -6); warm.position.set(-4, 5, 8);
    s.add(moon, warm);
    onP(0.2);
    this.village(R);
    onP(0.6);

    // pierscienie, cukierki i przeszkody: to samo ziarno na obu telefonach
    this.gates = [];
    this.candy = [];
    this.obs = [];
    this.gold = [];
    let px = 0, py = 7;
    for (let i = 0; i < gates; i++) {
      const x = clamp(px + (R() - 0.5) * 11, -6.5, 6.5), y = clamp(py + (R() - 0.5) * 7, 4, 11.5), z = GAP * (i + 1.4);
      const m = prop('gate');
      m.position.set(x, y, -z);
      s.add(m);
      this.gates.push({ m, x, y, z, st: 0 });
      for (let k = 1; k <= 5; k++) {
        const t = smooth(k / 6), c = prop('candy');
        const cx = lerp(px, x, t), cy = lerp(py, y, t), cz = z - GAP + (GAP * k) / 6;
        c.position.set(cx, cy, -cz); c.scale.setScalar(1.3);
        s.add(c);
        if (i > 0) this.candy.push({ m: c, x: cx, y: cy, z: cz, on: true }); else c.visible = false;
      }
      // monety lekko z boku trasy: kto chce zarobic, musi zboczyc
      if (i > 0) for (let k = 0; k < 2; k++) {
        const t = 0.3 + 0.4 * k + R() * 0.1, sd = R() < 0.5 ? -1 : 1, c = prop('moneta', coinMat);
        const cx = clamp(lerp(px, x, t) + sd * (2.6 + R() * 2), -8.5, 8.5), cy = clamp(lerp(py, y, t) + (R() - 0.5) * 3, 3, 12.5), cz = z - GAP + GAP * t;
        c.position.set(cx, cy, -cz); c.scale.setScalar(2.2);
        s.add(c);
        this.gold.push({ m: c, x: cx, y: cy, z: cz, on: true });
      }
      if (i > 0) {
        const n = Math.round((1 + i / gates * 2.4) * d.obst + R() * 0.8);
        for (let k = 0; k < n; k++) {
          const t = (k + 0.6 + R() * 0.5) / (n + 0.6), owl = R() < 0.6;
          const ox = lerp(px, x, t) + (R() - 0.5) * 5.5, oy = clamp(lerp(py, y, t) + (R() - 0.5) * 4, 3, 12), oz = z - GAP + GAP * clamp(t, 0.15, 0.85);
          const grp = new THREE.Group(), b = prop(owl ? 'owl' : 'balloon');
          grp.add(b);
          const o = { i: this.obs.length, g: grp, owl, x0: ox, y0: oy, z: oz, amp: owl ? 1.5 + R() * 2.5 : 0.35, ph: R() * 6.28, r: owl ? 1.35 : 1.6, on: true };
          if (owl) {
            o.w = [1, -1].map((q) => { const w = prop('owlwing'); w.scale.x = q; grp.add(w); return w; });
            grp.scale.setScalar(1.7);
          } else grp.scale.setScalar(1.15);
          s.add(grp);
          this.obs.push(o);
        }
      }
      px = x; py = y;
    }

    // sanie z zaloga i renifery
    this.ship = new THREE.Group();
    this.body = new THREE.Group();
    this.body.rotation.y = Math.PI;
    this.sl = makeSleigh(paintOf(g));
    this.body.add(this.sl);
    this.ship.add(this.body);
    s.add(this.ship);
    this.heroes = g.players.slice(0, g.solo ? 1 : 2).map((p, i) => {
      const h = Hero.of(p);
      h.shadow.visible = false;
      h.group.position.set(g.solo || i === this.drv ? 0.34 : -0.34, SEAT.y, SEAT.z);
      h.play('sit', { fade: 0 });
      this.body.add(h.group);
      return h;
    });
    this.deer = [-0.62, 0.62].map((x, k) => {
      const b = new Beast('reindeer');
      b.group.position.set(x, -0.15, 4.6);
      b.play('gallop', { speed: 1.25 });
      b.update(k * 0.13);
      this.body.add(b.group);
      return b;
    });
    const rope = new THREE.MeshLambertMaterial({ color: 0x8a2438 });
    for (const x of [-0.62, 0.62]) {
      const c = new THREE.CatmullRomCurve3([new V3(x * 0.5, 0.75, 1.5), new V3(x * 0.8, 0.62, 2.7), new V3(x, 0.95, 4.3)]);
      const m = new THREE.Mesh(new THREE.TubeGeometry(c, 10, 0.022, 5), rope);
      m.userData.own = true;
      this.body.add(m);
    }
    // dom z kominem
    const [hm, ch, tint] = HOUSE[a.route[a.h]];
    this.home = prop(hm, tint ? tinted(tint) : undefined);
    this.home.scale.setScalar(HS);
    this.hz = -(this.L + 46);
    this.home.position.set(0, 0, this.hz);
    s.add(this.home);
    this.top = bp(...ch).multiplyScalar(HS).add(new V3(0, 0, this.hz));
    this.ret = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.64, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffc94d, transparent: true, depthTest: false }));
    this.ret.userData.own = true; this.ret.visible = false; this.ret.renderOrder = 6;
    this.aim = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.3, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff6fa8, transparent: true, depthTest: false }));
    this.aim.userData.own = true; this.aim.visible = false; this.aim.renderOrder = 7;
    s.add(this.ret, this.aim);
    this.snow = new Snow(800, [40, 26, 60], { size: 0.12, speed: 1.2, color: B.snow.color });
    s.add(this.snow.points);
    Object.assign(this, { d: 0, x: 0, y: 1.2, vx: 0, vy: 0, v: 17, phase: 'fly', charge: [0, 0.5, 1][a.boost || 0], drsT: 0, bonus: a.bonus || 0, chain: 0, balls: [], reload: 0, sendT: 0, nG: 0, nH: 0, nS: 0, ships: 0 });
    this.cp = new V3(0, 4, 10);
    this.cq = new V3(0, 3, -10);
    onP(1);
  }

  /** dolina z domkami, lasem i zamarznieta rzeka */
  village(R) {
    const s = this.scene, len = this.L + 260, CH = 90;
    const river = (z) => Math.sin(z * 0.018) * 5 + Math.sin(z * 0.041) * 2;
    const H = (x, z) => { const r = Math.abs(x - river(z)), e = Math.max(0, Math.abs(x) - 17); return -0.35 * Math.max(0, 1 - r / 4) + Math.min(1, e / 22) * (7 + 5 * Math.sin(z * 0.03 + x * 0.02)) + Math.sin(x * 0.4 + z * 0.23) * 0.22; };
    const gm = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), B = this.B, T = B.trees;
    const c1 = new THREE.Color(B.hill[0]), c2 = new THREE.Color(B.water[0]), c = new THREE.Color();
    this.chunks = [];
    for (let k = 0; k * CH < len; k++) {
      const z0 = k * CH - 50, grp = new THREE.Group();
      const pg = new THREE.PlaneGeometry(150, CH, 46, 26).rotateX(-Math.PI / 2), p = pg.attributes.position, col = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), z = -(z0 + CH / 2) + p.getZ(i);
        p.setY(i, H(x, z));
        c.copy(c1).lerp(c2, smooth(1.5 - Math.abs(x - river(z)) / 3));
        col.set([c.r, c.g, c.b], i * 3);
      }
      pg.setAttribute('color', new THREE.BufferAttribute(col, 3));
      pg.computeVertexNormals();
      const ground = new THREE.Mesh(pg, gm);
      ground.position.z = -(z0 + CH / 2);
      ground.userData.own = true;
      grp.add(ground);
      const put = {};
      const M = (n, x, z, sc, ry) => (put[n] ||= []).push(new THREE.Matrix4().compose(new V3(x, H(x, z) - 0.1, z), new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), ry), new V3(sc, sc, sc)));
      const farEnd = (z) => Math.abs(z + this.L + 46) > 17;
      for (let i = 0; i < 34; i++) { const sd = R() < 0.5 ? -1 : 1, x = sd * (12 + R() * R() * 52), z = -(z0 + R() * CH); M(T[(R() * T.length) | 0], x, z, 1.3 + R() * 1.4, R() * 6); }
      for (let i = 0; i < 5; i++) { const sd = i % 2 ? -1 : 1, x = sd * (8.5 + R() * 7), z = -(z0 + ((i + R() * 0.6) / 5) * CH); if (farEnd(z)) M(['houseA', 'houseB', 'houseC'][(R() * 3) | 0], x, z, 1.15 + R() * 0.25, (sd > 0 ? -1 : 1) * (0.7 + R() * 0.6)); }
      for (let i = 0; i < 5; i++) { const z = -(z0 + (i / 5) * CH); if (farEnd(z)) M('lamp', river(z) + (i % 2 ? 4.6 : -4.6), z, 1.25, i % 2 ? Math.PI : 0); }
      if (k % 4 === 2) M('church', 17, -(z0 + CH * 0.5), 1.5, -0.8);
      for (const [n, arr] of Object.entries(put)) {
        if (!arr.length) continue;
        const im = new THREE.InstancedMesh(geo(n), B.mat, arr.length);
        arr.forEach((m, i) => im.setMatrixAt(i, m));
        im.computeBoundingSphere();
        grp.add(im);
      }
      s.add(grp);
      this.chunks.push({ grp, z0, z1: z0 + CH });
    }
    this.clouds = [];
    for (let i = 0; i < 16; i++) {
      const m = prop('cloud'), z = R() * len;
      m.position.set((R() < 0.5 ? -1 : 1) * (14 + R() * 26), 14 + R() * 10, -z);
      m.scale.setScalar(1.6 + R() * 1.6);
      s.add(m);
      this.clouds.push(m);
    }
  }

  start(snap) {
    const g = this.g;
    g.lens(40, 74, 52);
    this.bar = el('i');
    this.prog = el('div.bar', null, this.bar, this.pin = el('span', { html: ICON.sleigh, style: 'position:absolute;top:0;left:0' }));
    this.bonusN = el('b');
    this.hud = el('div.hud', null, el('div.clock', null, el('span', null, 'Zapas'), this.bonusN), el('div.plate', null, this.prog));
    this.drsB = actButton('sm', 'drs', 'DRS', { onDown: () => this.drs() });
    this.thr = actButton('', 'ball', 'Śnieżka', { onDown: () => this.shoot(null) });
    this.drsB.show(this.iThrow); this.thr.show(this.iThrow);
    this.acts = el('div.acts', null, this.drsB, this.thr);
    add(this.hud, g.menuButton(), this.acts);
    onKey('Space', (d) => { if (d) (this.phase === 'fly' ? (this.iThrow ? this.shoot(null) : 0) : this.thr.down()); else if (this.phase !== 'fly') this.thr.up(); });
    onKey('KeyQ', (d) => d && this.drs());
    this.showBonus();
    const mods = this.dd.mods.filter((m) => ['mgla', 'sowy', 'wiatr', 'zloto'].includes(m));
    if (mods.length && !snap) this.after(6.8, () => radio('Prognoza', mods.map((m) => MODS[m].join(': ')).join(' '), { t: 4 }));
    A.playMusic('flight', 0.7);
    A.wind(0.22, 1);
    takeTaps();
    if (snap) { this.d = snap.d; this.charge = snap.charge; this.bonus = snap.bonus; this.showBonus(); if (snap.phase !== 'fly') this.on_hover(); }
    big(g.solo ? 'Lecimy!' : this.iDrive ? 'Prowadzisz' : 'Śnieżki!', g.solo ? 'sterujesz i rzucasz' : this.iDrive ? 'leć przez pierścienie' : 'dotykaj sów i balonów', 1.8, '#ff9dc4');
    this.after(2, () => radio('Inżynier wyścigu', g.solo ? 'Przeciągaj palcem, żeby sterować. Cukierki i pierścienie ładują DRS.' : this.iDrive ? `Każdy pierścień to dodatkowa sekunda w domu. ${g.mate} oczyszcza drogę.` : 'Dotknij celu, żeby rzucić. Gdy pasek DRS się naładuje, otwórz skrzydło!', { t: 4.5 }));
  }
  snapshot() { return { d: this.d, charge: this.charge, bonus: this.bonus, phase: this.phase }; }
  showBonus() { this.bonusN.textContent = (this.bonus >= 0 ? '+' : '−') + Math.abs(this.bonus) + ' s'; }

  // ------------------------------------------------------------ sniezki i DRS
  posOf(o) { const t = this.d * 0.055 + o.ph; return o.owl ? [o.x0 + Math.sin(t) * o.amp, o.y0 + Math.sin(t * 1.7) * 0.5] : [o.x0, o.y0 + Math.sin(t) * o.amp]; }
  shoot(tap) {
    if (this.phase !== 'fly' || this.reload > 0) return;
    const c = this.g.cam, v = new V3();
    let best = null, bs = tap ? 0.19 : 9;
    for (const o of this.obs) {
      const ahead = o.z - this.d;
      if (!o.on || o.tag || ahead < 5 || ahead > (tap ? 95 : 70)) continue;
      const [x, y] = this.posOf(o);
      const k = tap ? (v.set(x, y, -o.z).project(c), Math.hypot(((v.x + 1) / 2 - tap.x) * this.g.cam.aspect, (1 - v.y) / 2 - tap.y)) : Math.hypot(x - this.x, y - this.y) * 0.06 + ahead * 0.02;
      if (k < bs) { bs = k; best = o; }
    }
    this.reload = this.g.solo ? 0.65 : 0.36;
    this.cast('throw', { i: best ? best.i : -1, tx: tap ? +(tap.x - 0.5).toFixed(2) : 0 });
  }
  on_throw({ i, tx }) {
    const o = this.obs[i], m = new THREE.Mesh(ballG, ballM);
    this.scene.add(m);
    if (o) o.tag = true;
    const a = this.ship.position.clone().add(new V3(0.3, 1.4, 0));
    this.balls.push({ m, o, a, t: 0, b: new V3(this.x + tx * 30, this.y + 2, -(this.d + 60)) });
    const h = this.heroes[this.g.solo ? 0 : 1 - this.drv];
    h.play('sitThrow', { fade: 0.05, restart: true }); this.after(0.45, () => this.phase === 'fly' && h.play('sit'));
    A.play('zip');
  }
  drs() {
    if (!this.iThrow || this.phase !== 'fly' || this.charge < 1) return;
    this.cast('drs', {});
  }
  on_drs() { this.charge = 0; this.drsT = 3.4 + 0.5 * this.team('drs'); A.play('whoosh'); A.play('pit'); big('DRS otwarty', 'pierścienie liczą się podwójnie', 1.2, '#5fd08a'); A.buzz(40); }

  // ------------------------------------------------------------ zdarzenia kierowcy
  on_gate({ i, ok }) {
    const q = this.gates[i];
    q.st = ok ? 1 : 2;
    q.t = 0;
    if (!ok) { this.chain = 0; return; }
    const pts = this.drsT > 0 ? 2 : 1;
    this.chain++; this.nG++;
    this.bonus += pts; this.showBonus();
    this.charge = Math.min(1, this.charge + 0.22 * (1 + 0.2 * this.team('drs')));
    A.play('gate', this.chain);
    this.g.parts.burst(26, q.x, q.y, -q.z, (k, n) => { const t = (k / n) * 6.28; return { x: q.x + Math.cos(t) * 2.5, y: q.y + Math.sin(t) * 2.5, vx: Math.cos(t) * 3, vy: Math.sin(t) * 3, vz: -this.v * 0.9, color: k % 2 ? 0xffc94d : 0xff8fbd, size: 0.5, life: 0.8, kind: 1, drag: 0.4 }; });
    this.g.labels.float(`+${pts} s`, new V3(this.x, this.y + 2.4, -(this.d + 6)), '#5fd08a');
  }
  on_hit({ i }) {
    const o = this.obs[i];
    if (!o.on) return;
    o.on = false; this.nH++;
    this.boom(o);
    this.v = 9; this.drsT = 0; this.shake = 1; this.chain = 0;
    this.bonus -= 2; this.showBonus();
    A.play('hit'); A.buzz([60, 40, 60]);
    this.flash ||= add(el('div.vig'));
    this.flash.style.opacity = 1; this.after(0.35, () => (this.flash.style.opacity = 0));
    this.g.labels.float('−2 s', new V3(this.x, this.y + 2.4, -(this.d + 4)), '#ff8095');
  }
  boom(o) {
    const p = o.g.position;
    if (o.owl) this.g.parts.burst(16, p.x, p.y, p.z, () => ({ vx: (Math.random() - 0.5) * 6, vy: Math.random() * 4, vz: (Math.random() - 0.5) * 5 - this.v * 0.6, g: 4, color: Math.random() < 0.6 ? 0xffffff : 0xb98552, size: 0.4, life: 1, a: 0.95 }));
    else this.g.parts.confetti(p.x, p.y, p.z, 34, 7);
    o.fall = 0.01;
  }
  on_hover() {
    this.phase = 'hover';
    this.hover = { x: 2.2, z: 2.4, vx: 0, vz: 0, p: 0 };
    this.camK = 0;
    this.drsB.show(false);
    this.hud.children[1].remove();
    this.thr.show(false);
    A.stopMusic(); A.playMusic('sneak', 0.6); A.wind(0.12, 0.4);
    big('Komin!', this.iDrive ? 'ustaw sanie nad nim' : 'przygotuj linę', 1.6, '#ffc94d');
    if (!this.iDrive) { this.thr.set('down', 'Lina'); this.thr.show(true); }
    this.tip = add(el('div.mini', { style: 'bottom:auto;top:calc(120px + var(--st));padding:9px 14px' }, el('div.trk', { style: 'height:16px' }, this.hb = el('div.zone', { style: 'left:0;width:0' }))));
    this.ret.visible = this.aim.visible = true;
  }
  on_rope() {
    this.phase = 'rope';
    this.ropeT = 0; this.camK = 0;
    this.tip.remove();
    this.ret.visible = this.aim.visible = false;
    A.play('zip'); A.play('jingle');
    const mat = new THREE.MeshLambertMaterial({ color: 0xe9c48a });
    this.ro = this.heroes.map((h, i) => {
      const sx = this.heroes.length > 1 ? (i ? 0.36 : -0.36) : 0;
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 6), mat);
      r.userData.own = true;
      this.scene.add(r, h.group);
      h.group.rotation.set(0, Math.PI, 0);
      h.play('rope');
      return { h, r, sx, y: 7.2, v: 0, tgt: 7.2, down: false };
    });
    this.myR = this.ro[this.g.me];
    const b = this.thr;
    b.set('down', 'Trzymaj: w dół'); b.show(true);
    this.holdHint = add(el('div.mini', null, el('h3', null, 'Przed kominem puść przycisk'), el('div.trk', { style: 'height:22px' }, el('div.zone', { style: 'left:72%;width:28%' }), this.rp = el('div.pin')), el('div.lbl', { style: 'margin-top:8px' }, 'Szybkie lądowanie narobi hałasu.')));
    this.holdHint.style.bottom = 'calc(150px + var(--sb))';
  }
  on_down({ p, soft }) {
    const q = this.ro[p];
    q.down = true; q.soft = soft; q.tgt = -1;
    this.g.parts.soot(this.top.x + q.sx, this.top.y + 0.2, this.top.z);
    A.play(soft ? 'zip' : 'hit');
    if (p === this.g.me) { this.holdHint.remove(); this.thr.show(false); big(soft ? 'Cichutko' : 'Łubudu!', soft ? 'jak po maśle' : 'ktoś mógł to usłyszeć', 1.2, soft ? '#5fd08a' : '#ff8095'); }
    if (this.ro.every((r) => r.down)) this.after(1.1, () => {
      cover(true);
      if (!this.g.net.host) return;
      const s = this.args.stats;
      s.gates += this.nG; s.gatesMax += this.gates.length; s.hits += this.nH; s.shots += this.nS; s.saved += this.bonus; s.coins = (s.coins || 0) + (this.coinN || 0);
      this.after(0.35, () => this.g.goto('house', { ...this.args, stats: s, bonus: this.bonus, loud: this.ro.filter((r) => !r.soft).length }));
    });
  }

  // ------------------------------------------------------------ siec
  onPeer(d) {
    if (this.phase === 'rope') { if (d.ry !== undefined) this.ro[this.g.other].tgt = d.ry; return; }
    if (this.iDrive) return;
    if (d.hx !== undefined && this.hover) { Object.assign(this.hover, { tx: d.hx, tz: d.hz, p: d.hp }); return; }
    this.rx = d; this.err = d.d + (d.v * this.g.net.ping) / 2000 - this.d;
  }
  push(dt) {
    this.sendT -= dt;
    if (this.sendT > 0 || this.g.solo) return;
    this.sendT = 0.066;
    const n = this.g.net, f = (v) => +v.toFixed(2);
    if (this.phase === 'rope') n.send('p', { ry: f(this.myR.y) });
    else if (!this.iDrive) return;
    else if (this.phase === 'hover') n.send('p', { hx: f(this.hover.x), hz: f(this.hover.z), hp: f(this.hover.p) });
    else n.send('p', { d: f(this.d), v: f(this.v), x: f(this.x), y: f(this.y), vx: f(this.vx), vy: f(this.vy) });
  }

  // ------------------------------------------------------------ klatka
  update(dt) {
    const g = this.g;
    this.sky.tick(dt);
    this.heroes.forEach((h) => h.update(dt));
    this.deer.forEach((b) => b.update(dt));
    if (!this.live) { this.pose(dt); return; }
    if (this.phase === 'fly') this.fly(dt); else if (this.phase === 'hover') this.hovering(dt); else this.roping(dt);
    this.push(dt);
    // pociski
    this.balls = this.balls.filter((b) => {
      b.t += dt / (b.o ? 0.42 : 0.7);
      const e = b.o ? b.o.g.position : b.b;
      b.m.position.lerpVectors(b.a, e, Math.min(1, b.t)); b.m.position.y += Math.sin(Math.min(1, b.t) * Math.PI) * 1.3;
      g.parts.emit(b.m.position.x, b.m.position.y, b.m.position.z, { size: 0.16, life: 0.3, color: 0xffffff, a: 0.7 });
      if (b.t < 1) return true;
      this.scene.remove(b.m);
      if (b.o?.on) { b.o.on = false; this.nS++; this.boom(b.o); A.play(b.o.owl ? 'squeak' : 'poof'); this.charge = Math.min(1, this.charge + 0.06); g.labels.float(b.o.owl ? 'Hu-hu!' : 'Bum!', b.o.g.position, '#ffc94d'); }
      return false;
    });
    this.snow.u.uDrift.value.set(0.4, -1.2, this.phase === 'fly' ? this.v * 0.25 : 0);
    this.snow.update(dt, g.cam, g.uScale);
  }
  fly(dt) {
    const end = this.L - 34;
    this.drsT = Math.max(0, this.drsT - dt);
    const want = this.d > end ? Math.max(7, 24 * (1 - (this.d - end) / 50)) : this.drsT > 0 ? 40 : 24;
    if (this.iDrive) {
      const s = this.d > end ? { x: clamp((0 - this.x) * 0.3, -1, 1), y: clamp((this.y - 9.5) * 0.3, -1, 1), m: 1 } : readStick();
      this.v = damp(this.v, want, this.v < want ? 1.5 : 2.5, dt);
      this.vx = damp(this.vx, s.x * 12 + (this.d > end ? 0 : Math.sin(this.d * 0.021) * 5.5 * this.dd.wind), 6, dt);
      this.vy = damp(this.vy, -s.y * 10, 6, dt);
      this.x = clamp(this.x + this.vx * dt, -9, 9);
      this.y = clamp(this.y + this.vy * dt, 2.2, 13.5);
      const d0 = this.d;
      this.d += this.v * dt;
      this.gates.forEach((q, i) => { if (q.st === 0 && d0 < q.z && this.d >= q.z) this.cast('gate', { i, ok: Math.hypot(this.x - q.x, this.y + 0.6 - q.y) < 2.75 }); });
      for (const o of this.obs) if (o.on && Math.abs(o.z - this.d) < 2) { const [x, y] = this.posOf(o); if (Math.hypot(x - this.x, y - this.y - 0.5) < o.r + 0.35) this.cast('hit', { i: o.i }); }
      if (this.d >= this.L) this.cast('hover', {});
    } else {
      const r = this.rx;
      this.v = damp(this.v, r ? r.v : want, 5, dt);
      const k = (this.err || 0) * Math.min(1, dt * 5);
      this.err = (this.err || 0) - k;
      this.d += this.v * dt + k;
      if (r) { this.vx = damp(this.vx, r.vx, 8, dt); this.vy = damp(this.vy, r.vy, 8, dt); r.x += r.vx * dt; r.y += r.vy * dt; this.x = damp(this.x, r.x, 9, dt); this.y = damp(this.y, r.y, 9, dt); }
    }
    for (const c of this.candy) if (c.on && Math.abs(c.z - this.d) < 1.6 && Math.hypot(c.x - this.x, c.y - this.y - 0.6) < 1.7) { c.on = false; c.m.visible = false; this.charge = Math.min(1, this.charge + 0.035); A.play('pick'); this.g.parts.sparkle(c.x, c.y, -c.z - 2, 6, 0xff9dc4); }
    for (const c of this.gold) if (c.on && Math.abs(c.z - this.d) < 1.8 && Math.hypot(c.x - this.x, c.y - this.y - 0.6) < 1.9) { c.on = false; c.m.visible = false; const n = Math.round(3 * this.dd.coin); earn(n); this.coinN = (this.coinN || 0) + n; A.play('coin', (this.coinC = (this.coinC || 0) + 1)); this.g.parts.sparkle(c.x, c.y, -c.z - 2, 8, 0xffe08a); this.g.labels.float('+' + n, new V3(c.x, c.y + 1, -c.z - 3), '#ffc94d'); }
    // sterowanie drugiej osoby
    this.reload -= dt;
    const taps = takeTaps();
    if (this.iThrow && !this.g.solo && taps.length) this.shoot(taps[0]);
    this.drsB.progress(this.charge);
    this.drsB.set('drs', this.charge >= 1 ? 'Otwórz' : 'DRS', this.charge >= 1 ? 'on' : '');
    const p = clamp(this.d / this.L, 0, 1);
    this.bar.style.width = `calc(${p * 100}% - 6px)`; this.pin.style.left = p * 100 + '%';
    A.wind(0.2 + (this.drsT > 0 ? 0.15 : 0), this.v / 16);
    this.pose(dt);
  }
  /** ustawienie san, swiata i kamery w locie */
  pose(dt) {
    const s = this.ship, c = this.g.cam;
    s.position.set(this.x, this.y, -this.d);
    s.rotation.set(this.vy * 0.035, -this.vx * 0.022, -this.vx * 0.045, 'YXZ');
    this.sl.flap.rotation.x = damp(this.sl.flap.rotation.x, this.drsT > 0 ? -1.2 : 0, 10, dt);
    for (const x of [-0.64, 0.64]) if (Math.random() < 0.7) this.g.parts.emit(this.x + x, this.y + 0.1, -this.d + 1.5, { vz: 4, vy: -0.4, size: this.drsT > 0 ? 0.3 : 0.2, color: this.drsT > 0 ? 0xff8fbd : 0xffe9a8, life: 0.6, kind: 1, a: 0.9 });
    for (const q of this.gates) {
      const a = q.z - this.d;
      q.m.visible = a > -12 && a < 190;
      if (q.st === 1) { q.t += dt; q.m.scale.setScalar(1 + Math.sin(Math.min(1, q.t * 4) * Math.PI) * 0.18); }
      q.m.rotation.z += dt * 0.4;
    }
    for (const k of this.candy) if (k.on) { const a = k.z - this.d; k.m.visible = a > -5 && a < 130; k.m.rotation.y += dt * 2.6; }
    for (const k of this.gold) if (k.on) { const a = k.z - this.d; k.m.visible = a > -5 && a < 150; k.m.rotation.y += dt * 3.4; }
    for (const o of this.obs) {
      const a = o.z - this.d;
      o.g.visible = a > -8 && a < 170 && (o.on || o.fall < 1.4);
      if (!o.g.visible) continue;
      if (o.on) { const [x, y] = this.posOf(o); o.g.position.set(x, y, -o.z); } else { o.fall += dt; o.g.position.y -= o.fall * 14 * dt; o.g.position.z -= this.v * 0.6 * dt; o.g.rotation.x += dt * 9; if (!o.owl) o.g.visible = false; }
      if (o.w) { const f = Math.sin(this.t * 13 + o.ph) * 0.7; o.w[0].rotation.z = f; o.w[1].rotation.z = -f; }
    }
    for (const k of this.chunks) k.grp.visible = k.z1 > this.d - 25 && k.z0 < this.d + 200;
    const sh = (this.shake = Math.max(0, (this.shake || 0) - dt * 2));
    const fast = clamp((this.v - 24) / 16, 0, 1);
    this.cp.set(this.x * 0.82, this.y * 0.86 + 3.3, -this.d + 8.8 + fast * 1.8);
    this.cq.set(this.x * 0.9, this.y * 0.92 + 1.1, -this.d - 14);
    c.position.lerp(this.cp, this.live ? 1 - Math.exp(-14 * dt) : 1);
    c.position.z = this.cp.z;
    c.position.x += Math.sin(this.t * 67) * sh * 0.3; c.position.y += Math.sin(this.t * 81) * sh * 0.3;
    c.lookAt(this.cq);
    if (this.live) { const f = 40 + fast * 8; if (Math.abs((this.hfv ||= 40) - f) > 0.05) { this.hfv = damp(this.hfv, f, 4, dt); this.g.lens(this.hfv, 80, 52); } }
  }
  camTo(p, q, dt, sp = 1.1) {
    const c = this.g.cam;
    if (!this.camK) { this.c0 = [c.position.clone(), this.cq.clone()]; this.g.lens(34, 62, 44); }
    this.camK = Math.min(1, this.camK + dt * sp);
    const k = smooth(this.camK);
    c.position.lerpVectors(this.c0[0], p, k);
    this.cq.lerpVectors(this.c0[1], q, k);
    c.lookAt(this.cq);
  }
  hovering(dt) {
    const h = this.hover, T = this.top, R = { easy: 0.85, mid: 0.68, hard: 0.54 }[this.g.band];
    if (this.iDrive) {
      const s = readStick(), t = this.t, w = { easy: 0.5, mid: 0.9, hard: 1.4 }[this.g.band] * (1 + 0.6 * this.dd.wind);
      h.vx += (s.x * 7 + Math.sin(t * 1.3) * w + Math.sin(t * 2.7) * w * 0.5 - h.vx * 2.3) * dt;
      h.vz += (s.y * 7 + Math.cos(t * 1.1) * w - h.vz * 2.3) * dt;
      h.x = clamp(h.x + h.vx * dt, -4, 4); h.z = clamp(h.z + h.vz * dt, -4, 4);
      h.p = clamp(h.p + (Math.hypot(h.x, h.z) < R ? dt / 1.5 : -dt / 2), 0, 1);
    } else if (h.tx !== undefined) { h.x = damp(h.x, h.tx, 9, dt); h.z = damp(h.z, h.tz, 9, dt); }
    const on = Math.hypot(h.x, h.z) < R, p = new V3(T.x + h.x, T.y + 4.4, T.z + h.z);
    this.ship.position.lerp(p, 1 - Math.exp(-(this.camK >= 1 ? 16 : 3) * dt));
    this.ship.rotation.set(h.vz * 0.05, 0, -h.vx * 0.07);
    this.ret.position.copy(T).y += 0.12; this.ret.scale.setScalar((R / 0.57) * (1 + Math.sin(this.t * 6) * 0.04));
    this.aim.position.set(this.ship.position.x, T.y + 0.14, this.ship.position.z);
    this.ret.material.color.set(on ? 0x5fd08a : 0xffc94d); this.aim.material.color.set(on ? 0x5fd08a : 0xff6fa8);
    this.hb.style.width = h.p * 100 + '%';
    this.camTo(new V3(T.x * 0.8, T.y + 9.5, T.z + 9.5), new V3(T.x, T.y + 1.4, T.z - 0.6), dt);
    const ok = h.p >= 1;
    if (ok && !this.ropeOk) { this.ropeOk = true; A.play('ok'); }
    if (!ok) this.ropeOk = false;
    if (this.g.solo) { if (ok) this.cast('rope', {}); } else if (!this.iDrive) {
      this.thr.set('down', ok ? 'Spuść linę' : 'Czekaj', ok ? 'on' : '');
      this.thr.progress(h.p);
      if (ok && this.thr.held) { this.thr.up(); this.cast('rope', {}); }
    }
  }
  roping(dt) {
    const T = this.top;
    this.ropeT += dt;
    this.ship.position.lerp(new V3(T.x, T.y + 8.6, T.z), 1 - Math.exp(-2.5 * dt));
    this.ship.rotation.set(0, 0, Math.sin(this.t * 1.5) * 0.03);
    this.camTo(new V3(T.x + 1.6, T.y + 4.6, T.z + 12.5), new V3(T.x, T.y + 1.7, T.z), dt, 1.3);
    const m = this.myR;
    if (!m.down && this.ropeT > 0.7) {
      m.v = this.thr.held ? Math.min(6.6, m.v + 6.5 * dt) : damp(m.v, 0.35, 5, dt);
      m.y -= m.v * dt;
      this.rp.style.left = clamp(1 - m.y / 7.2, 0, 1) * 100 + '%';
      if (m.y <= 0.1) this.cast('down', { p: this.g.me, soft: m.v < 2.4 });
    }
    this.ro.forEach((r, i) => {
      if (i !== this.g.me && !r.down) r.y = damp(r.y, r.tgt, 10, dt);
      if (r.down) r.y -= dt * 3;
      const k = clamp((r.y + 0.6) / 1.1, 0, 1);
      r.h.group.visible = r.y > -1.4;
      r.h.group.scale.setScalar(0.45 + 0.55 * k);
      r.h.group.position.set(T.x + r.sx * (0.35 + 0.65 * k), T.y + r.y + Math.sin(this.t * 3 + i) * 0.02, T.z);
      r.h.group.rotation.y = wrapPi(Math.PI + Math.sin(this.t * 2 + i * 2) * 0.5);
      const a = this.ship.position.y + 0.3, b = T.y - 0.4;
      r.r.position.set(T.x + r.sx * 0.9, (a + b) / 2, T.z - 0.14); r.r.scale.y = a - b;
    });
  }
  dispose() { onKey('Space', null); onKey('KeyQ', null); A.wind(0); this.snow.dispose(); super.dispose(); cover(false); }
}
