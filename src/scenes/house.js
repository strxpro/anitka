import * as THREE from 'three';
import * as A from '../audio.js';
import DOM1 from '../rooms/dom1.json';
import DOM2 from '../rooms/dom2.json';
import DOM3 from '../rooms/dom3.json';
import DOM4 from '../rooms/dom4.json';
import DOM5 from '../rooms/dom5.json';
import DOM6 from '../rooms/dom6.json';
import { earn } from '../profil.js';
import { V3, prop, clamp, damp, wrapPi, rng, smooth, takeStar, glowPoints } from '../assets.js';
import { Npc, Beast, RESIDENT } from '../character.js';
import { marker } from '../fx.js';
import { onKey } from '../input.js';
import { RoomScene } from './base.js';
import { add, el, actButton, button, radio, big, fmt, cover, ICON } from '../ui.js';
import { hide } from '../listy.js';

export const META = { dom1: DOM1, dom2: DOM2, dom3: DOM3, dom4: DOM4, dom5: DOM5, dom6: DOM6 };
const VIEW = 5.6, HALF = 0.72; // zasieg i polowa kata latarki
const SAY = {
  dad: { stir: 'Hm? Co to było?', look: ['Halo? Kto tu chodzi?', 'Pewnie znowu kaloryfer…', 'Czy ja zostawiłem włączone lampki?'], elf: 'Nowa figurka? Ładna.', back: 'Nikogo. Wracam do łóżka.', shock: 'Święty Mikołaj?!' },
  nonna: { stir: 'Mamma mia…', look: ['Chi è? Kto tam?', 'Ktoś ruszał moje biscotti?', 'Te stare oczy…'], elf: 'Che bello, jaki elfik!', back: 'Buonanotte, do łóżka.', shock: 'Babbo Natale?!' },
  kid: { stir: 'To on? To na pewno on!', look: ['Mikołaju, jesteś tu?', 'Słyszałem dzwoneczki!', 'Widzę cię… chyba.'], elf: 'O, elf! Ale fajny.', back: 'Ech. Jeszcze pięć minut…', shock: 'MIKOŁAAAJ!' },
};
const SPEED = { dad: 1.55, nonna: 1.2, kid: 1.85 };

export class House extends RoomScene {
  static title(g, a) { return META[a.route[a.h]].title; }
  static sub(g, a) { return a.lvl ? `Noc ${a.lvl} · operacja: choinka` : 'Operacja: choinka'; }

  async load(onP) {
    const g = this.g, a = this.args, d = (this.d = g.diff), key = a.route[a.h], M = META[key];
    await this.loadRoomAndHeroes(key, M, onP);
    this.scene.background = new THREE.Color(0x0e1330);
    this.hemi.color.set(0xffe6cf); this.hemi.groundColor.set(0x5a3d6a); this.hemi.intensity = 1.75;
    this.sun.color.set(0xffd2a0); this.sun.intensity = 1.5;
    this.stealth = true;
    this.run = 3.3;
    this.bounds = [-4.7, -3.75, 4.72, 3.75];
    this.camBox = [-5.25, -2.6, 5.35, 0.1];
    this.R = rng(a.seed + 31 * (a.h + 1) + (a.try || 0) * 7);
    const P = (q) => new V3(q[0], q[2] || 0, -q[1]);
    this.hearth = P(M.hearth); this.tree = P(M.tree); this.lookAt = P(M.look); this.cook = new V3(M.cookies[0], M.cookies[2], -M.cookies[1]);
    this.bed = P(M.dogbed);
    this.sackP = new V3(this.hearth.x - 1.2, 0, this.hearth.z + 0.1);
    this.rects.push([this.sackP.x - 0.35, this.sackP.z - 0.35, this.sackP.x + 0.35, this.sackP.z + 0.35]);
    this.pl.forEach((p, i) => { this.put(i, this.hearth.x + (this.pl.length > 1 ? (i ? 0.42 : -0.42) : 0), this.hearth.z + 0.25, 0); });

    this.N = Math.min(d.gifts, M.spots.length);
    this.left = this.N;
    this.sack = prop('sack');
    this.sack.position.copy(this.sackP);
    this.scene.add(this.sack);
    this.spots = M.spots.slice(0, 7).map((q) => { const m = marker(0.3, 0xffc94d); m.position.set(q[0], 0.06, -q[1]); m.arrow.scale.setScalar(0.8); m.visible = false; this.scene.add(m); return { x: q[0], z: -q[1], m, full: false }; });
    this.creaks = M.creaks.map(([x, y]) => ({ x, z: -y, t: 0 }));
    this.toys = M.toys.map(([x, y], i) => { const m = prop('squeaky'); m.position.set(x, 0, -y); m.rotation.y = i * 2 + 1; this.scene.add(m); return { x, z: -y, m, t: 0, q: 0 }; });
    this.cookies = prop('cookies');
    this.cookies.position.copy(this.cook);
    this.scene.add(this.cookies);
    this.cookN = 2;
    this.star = prop('star');
    const sb = takeStar(this.room.bulbs, this.tree), so = new THREE.Box3().setFromObject(this.star);
    this.starH = sb ? sb.max.y - sb.min.y : 0.5;
    this.starY = sb ? sb.min.y - so.min.y * (this.starH / (so.max.y - so.min.y)) : 2.5;
    if (sb) { this.room.glow.geometry.dispose(); this.room.glow.geometry = glowPoints(this.room.bulbs.geometry).geometry; }
    this.starS = this.starH / (so.max.y - so.min.y);
    this.star.visible = false;
    this.scene.add(this.star);
    this.mk = marker(0.55, 0xff6fa8);
    // gwiazda: duzy pierscien dokladnie wokol choinki, oboje stajecie w srodku
    this.ring = marker(1.75, 0xffc94d);
    this.ring.arrow.visible = false; this.ring.visible = false;
    this.ring.position.set(this.tree.x, 0.05, this.tree.z);
    this.scene.add(this.mk, this.ring);
    this.lk = marker(0.42, 0x6cb8ff);
    this.lk.position.set(this.lookAt.x, 0.06, this.lookAt.z);
    this.scene.add(this.lk);
    this.fire = new THREE.PointLight(0xff9a4a, 9, 5.5);
    this.fire.position.set(this.hearth.x, 0.8, this.hearth.z - 0.2);
    this.scene.add(this.fire);

    // domownik
    this.kind = M.resident;
    this.who = RESIDENT[this.kind].name;
    this.npc = new Npc(this.kind);
    this.scene.add(this.npc.group);
    this.path = M.path.map(P);
    this.ways = M.way.map(P);
    this.res = { st: 'sleep', t: 13 + this.R() * 5, x: this.path[0].x, y: 2, z: this.path[0].z, r: 0, a: 'sleepy', seen: 0 };
    this.beam = this.makeBeam();
    this.npc.group.add(this.beam);
    if (this.room.door) { this.room.door.position.set(5.07, 0, 0); this.door = 0.55; }
    this.hallK = 0.1;

    // pies
    this.dog = new Beast('dog');
    this.scene.add(this.dog.group);
    this.dg = { st: 'sleep', x: this.bed.x, z: this.bed.z, r: 0.6, t: 0, cool: 12, a: 'sleep' };

    this.time = Math.max(30, d.time + (a.bonus || 0) + 10 * this.team('termos'));
    this.time0 = this.time;
    this.quiet = 1 - 0.12 * this.team('kapcie');
    this.noise = Math.min(70, (a.loud || 0) * 32 * d.noise * this.quiet);
    this.lives = this.lives0 = d.lives + this.team('zycie');
    this.sus = [0, 0];
    this.phase = 'play';
    this.stage = 'gifts';
    this.caughtN = 0; this.pets = 0; this.eaten = 0; this.starP = 0;
    this.initSmash();
    for (const [x, z] of this.floorSpots(6, { apart: 1.2, far: 1.4, R: rng(71 + (a.seed | 0) + (a.h | 0) * 13 + (a.try | 0)) })) this.coins.put(x, 0.32, z);
    hide(this, 2);
    onP(1);
  }
  makeBeam() {
    const g = new THREE.Group(), n = 22, p = [0, 0.05, 0.1], c = [1, 1, 1], ix = [];
    for (let i = 0; i <= n; i++) { const a = -HALF + (2 * HALF * i) / n; p.push(Math.sin(a) * VIEW, 0.05, Math.cos(a) * VIEW); const e = Math.abs(i / n - 0.5) * 2; c.push(0.12 * (1 - e * e), 0.12 * (1 - e * e), 0.12 * (1 - e * e)); if (i) ix.push(0, i, i + 1); }
    const q = new THREE.BufferGeometry();
    q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); q.setIndex(ix);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffd98a, vertexColors: true, transparent: true, opacity: 0.46, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      clippingPlanes: [[1, 0, 5.02], [-1, 0, 5.02], [0, 1, 4.02], [0, -1, 4.02]].map(([x, z, d]) => new THREE.Plane(new V3(x, 0, z), d)) });
    const floor = new THREE.Mesh(q, mat);
    floor.renderOrder = 3;
    floor.userData.own = true;
    g.add(floor);
    g.mat = mat;
    g.visible = false;
    return g;
  }

  start(snap) {
    const g = this.g;
    g.lens(34, 64, 36);
    this.off.set(0, 9.4, 6.5);
    this.tags();
    this.clock = el('b', null, fmt(this.time));
    this.livesN = el('div.lives');
    this.giftN = el('b', { class: 'it' });
    this.noiseI = el('i');
    this.stat = el('div.plate');
    this.hud = el('div.hud', null,
      el('div', { style: 'display:flex;gap:6px' }, this.clockBox = el('div.clock', null, el('span', null, 'Do świtu'), this.clock)),
      el('div', { style: 'display:flex;gap:6px' }, el('div.plate', null, el('span', { html: ICON.gift, style: 'width:22px' }), this.giftN), el('div.plate', null, this.livesN)),
      el('div.plate', null, el('span', { html: ICON.snd, style: 'width:21px' }), el('div.noise', { role: 'img', 'aria-label': 'Hałas' }, this.noiseI)), this.stat);
    this.act = actButton('sm', 'hand', 'Weź', { onDown: () => { this.hold = true; this.ctx?.fn?.(); }, onUp: () => { this.hold = false; } });
    this.elfB = actButton('', 'elf', 'Elf!', { onDown: () => this.toggleElf() });
    this.act.show(false);
    this.vig = el('div.vig');
    add(this.vig, this.hud, g.menuButton(this), el('div.acts', null, this.act, this.elfB));
    onKey('KeyE', (d) => (d ? this.act.down() : this.act.up())); onKey('Space', (d) => { if (this.snz) { if (d) this.snzTap(); } else if (d) this.act.down(); else this.act.up(); }); onKey('KeyQ', (d) => d && this.toggleElf());
    this.refreshHud();
    A.playMusic('sneak', 0.6);
    this.pl.forEach((p) => g.parts.soot(p.x, 0.3, p.z - 0.2));
    A.play('land');
    if (snap) this.restore(snap);
    else {
      big('Ciii…', this.args.loud ? 'lądowanie było głośne!' : `${this.who} śpi na górze`, 1.7, '#ff9dc4');
      this.after(1.9, () => radio('Baza', g.solo ? 'Drążek lekko wychylony to skradanie. Gdy ktoś idzie, dotknij „Elf” i ani drgnij.' : 'Jedno pilnuje przy drzwiach, drugie nosi prezenty pod choinkę. Gdy ktoś idzie: „Elf” i ani drgnij!', { t: 5.5 }));
    }
  }
  snapshot() { return { time: this.time, lives: this.lives, left: this.left, full: this.spots.map((s) => s.full), stage: this.stage, noise: this.noise, pos: this.pl.map((p) => [p.x, p.z]), c: this.pl.map((p) => p.gk ?? -1), cook: this.cookN }; }
  restore(s) {
    Object.assign(this, { time: s.time, lives: s.lives, left: s.left, noise: s.noise, stage: s.stage, cookN: s.cook });
    s.pos.forEach(([x, z], i) => this.put(i, x, z));
    s.full.forEach((f, i) => f !== false && this.giftAt(i, f));
    s.c.forEach((k, i) => { if (k >= 0) { this.pl[i].gk = k; this.carry(this.pl[i], 'gift' + k, 0.85); } });
    this.refreshHud();
  }
  refreshHud() {
    this.livesN.innerHTML = Array.from({ length: this.lives0 }, (_, i) => ICON.hat.replace('<svg', `<svg class="${i < this.lives ? '' : 'x'}"`)).join('');
    this.giftN.textContent = this.stage === 'gifts' ? `${this.spots.filter((s) => s.full !== false).length} / ${this.N}` : this.stage === 'star' ? 'Gwiazda' : 'Do komina';
  }
  get watch() { return this.g.solo || this.dist(this.my, this.lookAt.x, this.lookAt.z) < 0.85; }
  get awake() { return this.res.st !== 'sleep'; }
  inRoom() { return this.res.x < 5.05 && this.res.y < 0.2; }

  // ------------------------------------------------------------ czynnosci
  toggleElf() {
    const p = this.my;
    if (this.phase !== 'play' || p.up || this.elfT > this.t) return;
    if (p.busy && !p.e) return;
    this.elfT = this.t + 0.4;
    p.e = p.e ? 0 : 1 + ((Math.random() * 3) | 0);
    p.v = 0;
    this.elfFx(p);
    this.elfB.set('elf', p.e ? 'Odczaruj' : 'Elf!', p.e ? 'on' : '');
    if (!p.e) this.endSneeze();
  }
  rq_grab(_, p) {
    const pl = this.pl[p];
    if (this.phase !== 'play' || this.left <= 0 || pl.gk >= 0) return;
    this.cast('grab', { p, k: 1 + (this.left % 4) });
  }
  on_grab({ p, k }) {
    const pl = this.pl[p];
    this.left--; pl.gk = k;
    this.carry(pl, 'gift' + k, 0.85);
    this.sack.scale.setScalar(0.62 + (0.38 * this.left) / this.N);
    A.play('pick');
  }
  rq_put({ s }, p) {
    const pl = this.pl[p], q = this.spots[s];
    if (this.phase !== 'play' || !(pl.gk >= 0) || q.full !== false) return;
    this.cast('put', { p, s, k: pl.gk });
    this.addNoise(4);
  }
  on_put({ p, s, k }) {
    const pl = this.pl[p], q = this.spots[s];
    q.full = k;
    pl.gk = -1;
    pl.busy = true; pl.busyAnim = 'place';
    if (pl.me) pl.r = Math.atan2(q.x - pl.x, q.z - pl.z);
    this.after(0.42, () => { this.carry(pl, null); this.giftAt(s, k); this.g.parts.sparkle(q.x, 0.6, q.z, 10); A.play('place'); });
    this.after(0.85, () => { pl.busy = false; });
    const n = this.spots.filter((x) => x.full !== false).length;
    this.g.labels.float(`${n} / ${this.N}`, new V3(q.x, 1.3, q.z), '#ffc94d');
    this.refreshHud();
    if (n === this.N && this.g.net.host) this.after(1, () => this.cast('stage', { s: 'star' }));
  }
  giftAt(i, k) {
    const q = this.spots[i], m = prop('gift' + k);
    q.full = k;
    m.position.set(q.x, 0, q.z); m.rotation.y = i * 1.3; m.scale.setScalar(0.85);
    this.scene.add(m);
  }
  on_stage({ s }) {
    this.stage = s;
    this.refreshHud();
    if (s === 'star') { big('Jeszcze gwiazda', this.g.solo ? 'podejdź do choinki' : 'powieście ją razem', 1.8, '#ffc94d'); A.play('ok'); } else { big('Do komina!', null, 1.4, '#5fd08a'); this.star.visible = true; }
  }
  on_star() {
    this.star.visible = true;
    this.starA = 0;
    const T = this.tree;
    A.play('perfect'); A.play('jingle');
    this.g.parts.confetti(T.x, 2.4, T.z, 30, 3.5);
    for (let i = 0; i < 5; i++) this.after(i * 0.15, () => this.g.parts.sparkle(T.x + (Math.random() - 0.5) * 1.2, 0.6 + i * 0.4, T.z + 0.4, 9));
    if (this.g.net.host) this.after(1.1, () => this.cast('stage', { s: 'leave' }));
  }
  rq_up(_, p) {
    const pl = this.pl[p];
    if (this.phase !== 'play' || this.stage !== 'leave' || pl.up) return;
    this.cast('up', { p });
    if (this.pl.every((q) => q.up)) this.after(1.2, () => this.finish(true));
  }
  on_up({ p }) {
    const pl = this.pl[p];
    pl.up = this.t + 0.01; pl.busy = true; pl.busyAnim = 'rope';
    pl.x = this.hearth.x; pl.z = this.hearth.z - 0.55; pl.r = 0; pl.buf = [];
    this.g.parts.soot(pl.x, 0.3, pl.z + 0.2); A.play('zip');
    if (pl.me) { this.act.show(false); this.elfB.show(false); }
  }
  rq_cookie(_, p) { if (this.cookN > 0 && this.phase === 'play') this.cast('cookie', { p }); }
  on_cookie({ p }) {
    const pl = this.pl[p];
    this.cookN--; this.eaten++;
    this.time += 5;
    if (!this.cookN) this.cookies.visible = false;
    A.play('munch');
    this.g.labels.float('+5 s, pycha', new V3(pl.x, 2, pl.z), '#ffc94d');
    this.g.parts.burst(10, pl.x, 1.2, pl.z + 0.2, () => ({ vx: Math.random() - 0.5, vy: Math.random(), vz: Math.random() - 0.5, g: 4, color: 0xb5764a, size: 0.09, life: 0.6 }));
  }
  rq_pet(_, p) { if (this.phase === 'play') this.cast('pet', { p }); }
  on_pet({ p }) {
    const pl = this.pl[p], d = this.dg;
    pl.busy = true; pl.busyAnim = 'pet';
    if (pl.me) pl.r = Math.atan2(d.x - pl.x, d.z - pl.z);
    this.pets++;
    if (d.st !== 'sleep') { d.st = 'happy'; d.t = 2.6; d.cool = 38; }
    this.after(0.35, () => { this.g.parts.hearts(d.x, 0.8, d.z, 7); A.play('pant'); });
    this.after(0.9, () => this.g.parts.hearts(d.x, 0.8, d.z, 5));
    this.after(1.4, () => { pl.busy = false; });
  }
  rq_warn(_, p) { this.cast('warn', { p }); }
  on_warn({ p }) {
    if (p === this.g.me) { this.g.labels.say('Psst!', () => new V3(this.my.x, 2.3, this.my.z), 1.2); A.play('tap'); return; }
    A.play('scare'); A.buzz([80, 60, 80]);
    this.warnV = 1;
    big('Ktoś idzie!', 'zamień się w elfa', 1.4, '#ff8095');
    const q = this.pl[p];
    this.g.labels.say('Elf! Już!', () => new V3(q.x, 2.3, q.z), 2);
  }

  // ------------------------------------------------------------ kichniecie
  on_sneeze({ p }) {
    if (p !== this.g.me || !this.my.e) return;
    const R = Math.random, w = { easy: 0.34, mid: 0.26, hard: 0.2 }[this.g.band], z = 0.25 + R() * 0.5;
    const pin = el('div.pin'), b = el('button.btn', { type: 'button' }, 'Wstrzymaj');
    const box = el('div.mini', null, el('h3', null, 'Aaa… aaa…'), el('div.trk', null, el('div.zone', { style: `left:${(z - w / 2) * 100}%;width:${w * 100}%` }), pin), b);
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); this.snzTap(); });
    box.style.bottom = 'calc(26px + var(--sb))';
    this.elfB.show(false);
    add(box);
    this.snz = { box, pin, z, w, t: 0, x: 0 };
    A.play('heart');
  }
  snzTap() {
    const s = this.snz;
    if (!s) return;
    const ok = Math.abs(s.x - s.z) < s.w / 2 + 0.02;
    this.endSneeze();
    if (ok) { A.play('relief'); this.g.labels.float('Uff!', new V3(this.my.x, 1.5, this.my.z), '#5fd08a'); } else this.ask('achoo', {});
  }
  endSneeze() { if (!this.snz) return; this.snz.box.remove(); this.snz = null; this.elfB.show(this.phase === 'play' || this.phase === 'caught'); }
  rq_achoo(_, p) { this.cast('achoo', { p }); this.addNoise(30); const r = this.res, q = this.pl[p]; if (r.st === 'look' || r.st === 'walk') { r.st = 'look'; r.t = 2.6; r.base = Math.atan2(q.x - r.x, q.z - r.z); } }
  on_achoo({ p }) { const q = this.pl[p]; A.play('sneeze'); this.g.labels.say('A psik!', () => new V3(q.x, 1.4, q.z), 1.3); this.g.parts.burst(12, q.x, 0.7, q.z, () => ({ vx: Math.sin(q.r) * 3 + Math.random() - 0.5, vz: Math.cos(q.r) * 3 + Math.random() - 0.5, vy: Math.random(), size: 0.14, life: 0.5, color: 0xd9f0ff })); }

  // ------------------------------------------------------------ host: halas, domownik, pies
  addNoise(v) { this.noise = clamp(this.noise + v * this.d.noise * this.quiet, 0, 110); }
  on_creak({ i }) { const c = this.creaks[i]; A.play('creak'); this.g.labels.float('skrzyp', new V3(c.x, 0.7, c.z), '#ffb27a'); }
  on_toy({ i }) { const c = this.toys[i]; c.q = 1; A.play('squeak'); this.g.labels.float('piii!', new V3(c.x, 0.8, c.z), '#ff8fbd'); }
  on_bark() { A.play('bark'); this.g.labels.say('Hau!', () => new V3(this.dg.x, 1.1, this.dg.z), 0.9); }
  on_resay({ k, i }) { if (this.watch || this.inRoom()) { const s = SAY[this.kind][k], t = Array.isArray(s) ? s[i % s.length] : s; this.g.labels.say(t, () => new V3(this.npc.group.position.x, this.npc.group.position.y + 2.1 * RESIDENT[this.kind].scale, this.npc.group.position.z), 2.1); } }
  host(dt) {
    const r = this.res, d = this.d;
    for (const p of this.pl) {
      if (p.e || p.up) continue;
      if (p.run && p.v > 2) this.addNoise(23 * dt);
      if (p.v < 0.3) continue;
      this.creaks.forEach((c, i) => { c.t -= dt / this.pl.length; if (c.t <= 0 && this.dist(p, c.x, c.z) < 0.46) { c.t = 1.3; this.cast('creak', { i }); this.addNoise(p.run ? 30 : 11); } });
      this.toys.forEach((c, i) => { c.t -= dt / this.pl.length; if (c.t <= 0 && this.dist(p, c.x, c.z) < 0.42) { c.t = 2.4; this.cast('toy', { i }); this.addNoise(26); } });
    }
    this.noise = Math.max(0, this.noise - 8.5 * dt);
    this.hostRes(dt, r, d);
    this.hostDog(dt, this.dg);
    if (this.stage === 'star') {
      const all = this.pl.every((p) => this.dist(p, this.tree.x, this.tree.z) < 1.75 && (p.me ? this.hold && this.ctx?.star : p.hold));
      this.starP = clamp(this.starP + (all ? dt / 1.3 : -dt), 0, 1);
      if (this.starP >= 1) { this.stage = 'wait'; this.cast('star', {}); }
    }
    // kto czyta list, tego czas nie goni
    if (!this.reading) this.time -= dt;
    if (this.time <= 0) this.finish(false, 'time');
  }
  toRoute(r, pts) { r.route = pts; r.i = 0; }
  step(r, dt, sp) {
    const q = r.route[r.i];
    if (!q) return true;
    const dx = q.x - r.x, dy = q.y - r.y, dz = q.z - r.z, l = Math.hypot(dx, dy, dz), s = sp * dt;
    if (l <= s) { r.x = q.x; r.y = q.y; r.z = q.z; r.i++; return r.i >= r.route.length; }
    r.x += (dx / l) * s; r.y += (dy / l) * s; r.z += (dz / l) * s;
    if (Math.hypot(dx, dz) > 0.02) r.r += wrapPi(Math.atan2(dx, dz) - r.r) * Math.min(1, dt * 7);
    return false;
  }
  hostRes(dt, r, d) {
    const sp = SPEED[this.kind];
    if (!(r.st === 'sleep' && this.reading)) r.t -= dt;
    if (r.st === 'sleep') {
      r.a = 'sleepy';
      if (this.noise >= 100 || r.t <= 0) { r.forced = this.noise >= 100; r.st = 'stir'; r.t = 1.9; this.noise = Math.min(this.noise, 55); this.cast('stir', {}); }
    } else if (r.st === 'stir') {
      if (r.t <= 0) {
        if (!r.forced && this.R() < 0.2) { r.st = 'sleep'; r.t = 7 + this.R() * 8; return; }
        r.st = 'walk'; r.a = 'walk'; r.ways = [...this.ways].sort(() => this.R() - 0.5).slice(0, d.look + (r.forced ? 1 : 0)); r.snz = false;
        this.toRoute(r, [...this.path.slice(1), ...r.ways]);
      }
    } else if (r.st === 'walk') {
      const n = r.i, end = this.step(r, dt, sp);
      r.a = 'walk';
      if (r.i > n && r.i >= this.path.length - 1) { r.st = 'look'; r.end = end; r.t = 2.5; r.base = r.r; this.cast('resay', { k: 'look', i: (this.R() * 9) | 0 }); this.maybeSneeze(r); }
    } else if (r.st === 'look') {
      r.a = 'look';
      r.r += wrapPi(r.base + Math.sin(this.t * 1.7) * 0.85 - r.r) * Math.min(1, dt * 4);
      if (r.t <= 0) {
        if (r.end) { r.st = 'back'; this.toRoute(r, [...this.path].reverse()); this.cast('resay', { k: 'back', i: 0 }); } else r.st = 'walk';
      }
    } else if (r.st === 'back') {
      r.a = 'walk';
      if (this.step(r, dt, sp * (r.fast ? 1.7 : 1))) { r.st = 'sleep'; r.fast = false; r.t = d.every[0] + this.R() * (d.every[1] - d.every[0]); this.cast('asleep', {}); }
    }
    // czy kogos widac
    const inside = r.x < 5.3 && r.y < 0.2 && (r.st === 'walk' || r.st === 'look' || r.st === 'back');
    this.pl.forEach((p, i) => {
      const dx = p.x - r.x, dz = p.z - r.z, l = Math.hypot(dx, dz), a = Math.abs(wrapPi(Math.atan2(dx, dz) - r.r));
      const see = inside && !p.up && !p.rd && (l < 1.1 || (l < VIEW && a < HALF));
      if (see && p.e && l < 1.9 && !r.saidElf) { r.saidElf = true; this.cast('resay', { k: 'elf', i: 0 }); this.after(9, () => (r.saidElf = false)); }
      this.sus[i] = clamp(this.sus[i] + (see && !p.e ? dt * (l < 2 ? 3.4 : 2) : -dt * 0.8), 0, 1);
      if (this.sus[i] >= 1 && this.phase === 'play') this.cast('caught', { p: i });
    });
  }
  maybeSneeze(r) {
    if (r.snz) return;
    this.pl.forEach((p, i) => { if (p.e && this.dist(p, r.x, r.z) < 4.5 && this.R() < 0.65) { r.snz = true; this.after(0.5, () => this.cast('sneeze', { p: i })); } });
  }
  hostDog(dt, d) {
    d.cool -= dt; d.t -= dt;
    const near = this.pl.filter((p) => !p.up && !p.rd).map((p) => [p, this.dist(p, d.x, d.z)]).sort((a, b) => a[1] - b[1])[0];
    if (d.st === 'sleep') {
      d.a = 'sleep';
      if (this.d.dog && d.cool <= 0 && near && ((near[0].run && near[1] < 2.6) || this.noise > 58)) { d.st = 'chase'; d.t = 14; d.b = 0.9; }
    } else if (d.st === 'chase' && near) {
      const [p, l] = near;
      if (l > 0.95) { d.r += wrapPi(Math.atan2(p.x - d.x, p.z - d.z) - d.r) * Math.min(1, dt * 8); d.x += Math.sin(d.r) * 1.7 * dt; d.z += Math.cos(d.r) * 1.7 * dt; d.a = 'walk'; } else d.a = p.e ? 'sniff' : 'bark';
      d.b -= dt;
      if (d.b <= 0 && l < 1.7 && !p.e) { d.b = 2.8; this.cast('bark', {}); this.addNoise(22); }
      if (d.t <= 0) { d.st = 'home'; d.cool = 20; }
    } else if (d.st === 'happy') { d.a = 'happy'; if (d.t <= 0) d.st = 'home'; } else if (d.st === 'home') {
      d.a = 'walk';
      const l = Math.hypot(this.bed.x - d.x, this.bed.z - d.z);
      d.r += wrapPi(Math.atan2(this.bed.x - d.x, this.bed.z - d.z) - d.r) * Math.min(1, dt * 8);
      d.x += ((this.bed.x - d.x) / Math.max(l, 0.01)) * 1.3 * dt; d.z += ((this.bed.z - d.z) / Math.max(l, 0.01)) * 1.3 * dt;
      if (l < 0.1) { d.st = 'sleep'; d.r = 0.6; }
    }
  }
  on_stir() { this.res.st = 'stir'; A.play('stir'); A.buzz(30); if (this.watch) { this.g.labels.say(SAY[this.kind].stir, () => new V3(6.2, 3.4, -3.4), 1.8); A.play('tension'); } }
  on_asleep() { this.res.st = 'sleep'; A.play('relief'); if (!this.g.solo && !this.watch) radio('Cisza', `${this.who} znowu śpi.`, { t: 1.8, quiet: true }); }
  on_caught({ p }) {
    this.phase = 'caught';
    this.caughtN++; this.lives--;
    this.time = Math.max(5, this.time - 15);
    this.noise = 15;
    this.sus = [0, 0];
    this.endSneeze();
    const r = this.res, q = this.pl[p];
    r.a = 'shock'; r.st = 'shock'; r.r = Math.atan2(q.x - r.x, q.z - r.z);
    A.play('scare'); A.buzz([90, 50, 90, 50, 160]);
    this.shake = 1.2; this.warnV = 1;
    this.g.labels.say(SAY[this.kind].shock, () => new V3(r.x, 2.3 * RESIDENT[this.kind].scale, r.z), 1.8);
    big('Zdemaskowani!', `${q.info.name} na widoku, −15 s`, 1.9, '#ff8095');
    this.pl.forEach((x) => { x.busy = true; x.busyAnim = 'shock'; });
    this.refreshHud();
    this.after(1.9, () => {
      this.pl.forEach((x, i) => {
        this.g.parts.poof(x.x, 0, x.z);
        if (x.e) { x.e = 0; x.hero.setElf(false); if (x.me) this.elfB.set('elf', 'Elf!'); }
        if (x.gk >= 0) { x.gk = -1; this.left++; this.carry(x, null); this.sack.scale.setScalar(0.62 + (0.38 * this.left) / this.N); }
        x.busy = false;
        this.put(i, this.hearth.x + (this.pl.length > 1 ? (i ? 0.42 : -0.42) : 0), this.hearth.z + 0.25, 0);
        this.g.parts.poof(x.x, 0, x.z);
      });
      A.play('poof');
      r.st = 'back'; r.fast = true;
      if (this.g.net.host) { this.toRoute(r, [this.path[4], ...[...this.path].reverse().slice(1)]); if (this.lives <= 0) return this.finish(false, 'lives'); }
      if (this.lives > 0) this.phase = 'play';
    });
  }
  finish(win, why) {
    if (this.phase === 'over') return;
    const n = this.spots.filter((s) => s.full !== false).length, frac = this.time / this.time0;
    const stars = win ? 1 + (this.caughtN === 0 ? 1 : 0) + (frac > 0.25 ? 1 : 0) : 0;
    const coins = win ? Math.round((18 + 9 * stars + 3 * n + 2 * this.pets) * this.d.coin) : Math.round(2 * n * this.d.coin);
    this.cast('over', { win, why, n, stars, coins, left: Math.max(0, this.time), caught: this.caughtN, pets: this.pets, eaten: this.eaten });
  }
  on_over(o) {
    this.phase = 'over';
    this.over = o;
    this.frozen = true;
    this.endSneeze();
    this.act.show(false); this.elfB.show(false);
    A.stopMusic(); A.play(o.win ? 'win' : 'lose');
    this.emoB?.close();
    const a = this.args, last = a.h + 1 >= a.route.length;
    if (o.coins) this.after(1.1, () => { earn(o.coins); this.coins.burst(this.my.x, 1.4, this.my.z, Math.min(14, o.coins), 0); });
    const why = { time: 'Świt was zaskoczył', lives: 'Za dużo świadków' }[o.why];
    this.after(o.win ? 0.9 : 0.5, () => add(el('div.modal', null, el('div.card', null,
      el('h2', { style: 'text-align:center' }, o.win ? 'Dom zaliczony' : why),
      o.win ? el('div.stars', { html: [0, 1, 2].map((i) => (i < o.stars ? ICON.star : ICON.star0)).join('') }) : null,
      el('div.res', null, el('div', null, 'Prezenty', el('b', null, `${o.n} / ${this.N}`)), el('div', null, 'Zostało do świtu', el('b', null, fmt(o.left))), el('div', null, 'Wpadki', el('b', null, String(o.caught))), o.pets ? el('div', null, 'Pogłaskany jamnik', el('b', null, `${o.pets} ×`)) : null, o.coins ? el('div', null, 'Monety', el('b', null, `+${o.coins}`)) : null),
      button('btn', o.win ? (last ? 'Na podium' : 'Następny dom') : 'Jeszcze raz', (b) => { b.disabled = true; this.ask('next', { retry: !o.win }); }),
      o.win ? null : button('btn.alt', last ? 'Kończymy noc' : 'Lecimy dalej', (b) => { b.disabled = true; this.ask('next', {}); })))));
    if (o.win) for (let i = 0; i < 3; i++) this.after(0.9 + i * 0.25, () => i < o.stars && A.play('perfect'));
  }
  rq_next({ retry }) {
    if (this.nexted) return;
    this.nexted = true;
    const a = this.args, o = this.over, s = { ...a.stats };
    if (retry) { s.fails++; return this.g.goto('house', { ...a, stats: s, loud: 0, bonus: Math.max(0, a.bonus || 0), try: (a.try || 0) + 1 }); }
    s.gifts += o.n; s.giftsMax += this.N; s.caught += o.caught; s.cookies += o.eaten; s.pets += o.pets; s.coins = (s.coins || 0) + (o.coins || 0);
    s.stars = [...(s.stars || []), o.stars]; s.left = (s.left || 0) + o.left;
    if (a.h + 1 < a.route.length) this.g.goto('flight', { ...a, stats: s, h: a.h + 1, drv: this.g.solo ? 0 : 1 - a.drv, boost: 0, bonus: 0, loud: 0, try: 0 });
    else this.g.goto('finale', { ...a, stats: s });
  }

  // ------------------------------------------------------------ siec
  extra() { return { h: this.hold && this.ctx?.star ? 1 : 0 }; }
  hostSees(p, d) { p.hold = d.h; }
  onWorld(w) {
    if (this.phase === 'over') return;
    this.time = w.t; this.noise = w.n; this.sus = w.s; this.starP = w.p;
    const r = this.res;
    if (this.phase === 'play' || w.r[5] === 'back') r.st = w.r[5];
    [r.tx, r.ty, r.tz, r.tr, r.a] = w.r;
    const d = this.dg;
    [d.tx, d.tz, d.tr, d.a, d.st] = w.d;
  }
  send(dt) {
    this.wT = (this.wT || 0) - dt;
    if (this.wT > 0 || this.g.solo) return;
    this.wT = 0.1;
    const f = (v) => +v.toFixed(2), r = this.res, d = this.dg;
    this.g.net.send('w', { t: f(this.time), n: f(this.noise), s: this.sus.map(f), p: f(this.starP), r: [f(r.x), f(r.y), f(r.z), f(r.r), r.a, r.st], d: [f(d.x), f(d.z), f(d.r), d.a, d.st] });
  }

  // ------------------------------------------------------------ klatka
  update(dt) {
    const g = this.g, r = this.res, d = this.dg;
    if (this.live) {
      if (this.phase === 'play') this.walk(dt); else { this.my.v = 0; this.my.run = false; if (this.my.busy) this.my.a = this.my.busyAnim; }
      if (g.net.host) { if (this.phase === 'play') this.host(dt); else if (r.st === 'back') this.hostRes(dt, r, this.d); this.send(dt); } else {
        for (const [k, v] of [['x', r.tx], ['y', r.ty], ['z', r.tz]]) if (v !== undefined) r[k] = damp(r[k], v, 10, dt);
        if (r.tr !== undefined && r.st !== 'shock') r.r += wrapPi(r.tr - r.r) * Math.min(1, dt * 10);
        if (d.tx !== undefined) { d.x = damp(d.x, d.tx, 10, dt); d.z = damp(d.z, d.tz, 10, dt); d.r += wrapPi(d.tr - d.r) * Math.min(1, dt * 10); }
      }
      this.lerpPeer(dt);
      this.ui(dt);
    }
    for (const p of this.pl) if (p.up) { p.y = Math.max(0, (this.t - p.up - 0.25) * 2.6); p.x = this.hearth.x; p.z = this.hearth.z - 0.55; p.hero.group.visible = p.y < 1.5; p.a = 'rope'; }
    this.heroes(dt);
    this.bum(dt);
    this.looks(dt);
    this.lookX = this.watch && !g.solo ? 2.6 : 0;
    this.camBox[2] = damp(this.camBox[2], this.watch ? 7.35 : 5.35, 5, dt);
    this.follow(dt);
  }
  looks(dt) {
    const g = this.g, r = this.res, d = this.dg, G = this.npc.group, watch = this.watch && this.live;
    // domownik widoczny w salonie albo dla osoby na czatach
    const inside = r.x < 5.25;
    G.position.set(r.x, r.y, r.z); G.rotation.y = r.r;
    G.visible = r.st !== 'sleep' && (inside || watch);
    this.npc.play(r.a, { speed: r.a === 'walk' ? SPEED[this.kind] / (1.75 * RESIDENT[this.kind].scale) * (r.fast ? 1.7 : 1) : 1 });
    this.npc.update(dt);
    this.beam.visible = ['walk', 'look', 'back'].includes(r.st) && r.y < 0.3 && r.x < 5.35;
    this.beam.mat.color.set(Math.max(...this.sus) > 0.15 ? 0xff6a5a : 0xffd98a);
    // korytarz ciemny, jesli nikt nie patrzy
    const hk = watch ? (r.st === 'sleep' ? 0.42 : 1) : 0.1;
    this.hallK = damp(this.hallK, hk, 6, dt);
    this.room.hall?.material.color.setScalar(this.hallK);
    const nearDoor = Math.hypot(r.x - 5.07, r.z - 0.6) < 1.5 && r.st !== 'sleep';
    this.door = damp(this.door, nearDoor ? 1.75 : 0.55, 6, dt);
    if (this.room.door) this.room.door.rotation.y = this.door;
    this.dog.group.position.set(d.x, d.st === 'sleep' ? 0.12 : 0, d.z); this.dog.group.rotation.y = d.r;
    this.dog.play(d.a);
    this.dog.update(dt);
    for (const c of this.toys) if (c.q > 0) { c.q = Math.max(0, c.q - dt * 4); c.m.scale.set(1 + c.q * 0.4, 1 - c.q * 0.5, 1 + c.q * 0.4); }
    this.fire.intensity = 8 + Math.sin(this.t * 11) * 1.2 + Math.sin(this.t * 17.3);
    if (this.star.visible) {
      this.starA = Math.min(1, (this.starA ?? 1) + dt * 1.4);
      const k = smooth(this.starA), T = this.tree;
      this.star.position.set(T.x, 1.2 + (this.starY - 1.2) * k, T.z + 0.6 * (1 - k)); this.star.rotation.y = (1 - k) * 9; this.star.scale.setScalar(this.starS);
      if (Math.random() < dt * 3) g.parts.sparkle(T.x, this.starY + 0.2, T.z, 1);
    }
    // oddech domu: chrapanie
    this.snT = (this.snT || 0) - dt;
    if (this.live && r.st === 'sleep' && this.snT <= 0 && this.phase === 'play') { this.snT = 3.4; A.play('snore'); if (watch) g.labels.float('Z z z', new V3(6.3, 3.1, -3.2), '#aeb8de'); }
    if (this.live && r.a === 'walk' && r.st !== 'sleep') { this.thT = (this.thT || 0) - dt; if (this.thT <= 0) { this.thT = 0.48; A.play('thump', inside || watch ? 0.5 : 0.24, 0.5); } }
  }
  ui(dt) {
    const g = this.g, r = this.res, p = this.my;
    this.clock.textContent = fmt(this.time);
    this.clockBox.classList.toggle('low', this.time < 25);
    this.noiseI.style.transform = `scaleX(${clamp(this.noise / 100, 0, 1)})`;
    this.noiseI.style.background = this.noise > 72 ? '#ff5a6e' : this.noise > 42 ? '#ffc94d' : '#5fd08a';
    const guard = this.peer && this.dist(this.peer, this.lookAt.x, this.lookAt.z) < 0.85;
    const txt = this.watch || (this.inRoom() && r.st !== 'sleep') ? { sleep: `${this.who} śpi`, stir: `${this.who} wstaje!`, walk: this.inRoom() ? `${this.who} w salonie!` : `${this.who} schodzi po schodach!`, look: `${this.who} się rozgląda`, back: `${this.who} wraca na górę`, shock: 'O nie!' }[r.st] : guard ? `${g.mate} pilnuje schodów` : 'Nikt nie pilnuje schodów';
    if (this.stat.textContent !== txt) this.stat.textContent = txt;
    const danger = r.st !== 'sleep' && r.st !== 'stir' && (this.watch || this.inRoom());
    this.stat.style.background = danger ? 'var(--red)' : '';
    if (this.phase === 'play' && !p.rd) A.playMusic(danger ? 'danger' : 'sneak', danger ? 0.8 : 0.6);
    this.warnV = Math.max(0, (this.warnV || 0) - dt * 0.8);
    this.vig.style.opacity = Math.max(this.warnV * 0.8, this.sus[g.me] || 0, danger && !p.e && this.inRoom() ? 0.35 : 0);
    if (danger && this.inRoom()) { this.hbT = (this.hbT || 0) - dt; if (this.hbT <= 0) { this.hbT = 0.85; A.play('heart'); } }
    // przycisk kontekstowy
    let c = null;
    this.spots.forEach((s) => (s.m.visible = false));
    this.mk.visible = this.lk.visible = false;
    const starOn = this.stage === 'star' && this.phase === 'play', mateOn = !this.peer || (this.peer.hold && this.dist(this.peer, this.tree.x, this.tree.z) < 1.75);
    this.ring.visible = starOn;
    if (starOn) this.ring.tick(this.t * (this.starP > 0 ? 2.2 : 1));
    if (this.phase === 'play' && !p.up) {
      const n = (q, l) => this.dist(p, q.x, q.z) < l;
      if (!p.busy && !p.e) {
        if (p.gk >= 0) {
          const f = this.spots.filter((s) => s.full === false).sort((a, b) => this.dist(p, a.x, a.z) - this.dist(p, b.x, b.z));
          f.forEach((s, i) => { s.m.visible = i < Math.max(1, this.left + this.pl.filter((q) => q.gk >= 0).length); s.m.arrow.visible = i === 0; s.m.tick(this.t + i); });
          if (f[0] && n(f[0], 1.15)) c = { icon: 'gift', label: 'Połóż', fn: () => this.ask('put', { s: this.spots.indexOf(f[0]) }) };
        } else {
          const dl = this.dist(p, this.dg.x, this.dg.z);
          if (this.stage === 'leave' && n(this.hearth, 1)) c = { icon: 'up', label: 'W górę', fn: () => this.ask('up', {}) };
          else if (this.stage === 'star' && n(this.tree, 1.7)) c = { icon: 'up', label: !this.hold ? 'Trzymaj' : mateOn ? 'Razem!' : 'Czekamy', star: true, on: this.hold && mateOn };
          else if (dl < 1.15 && (this.dg.st !== 'sleep' || !this.petted)) c = { icon: 'paw', label: 'Pogłaszcz', fn: () => { if (this.dg.st === 'sleep') this.petted = true; this.ask('pet', {}); } };
          else if (this.stage === 'gifts' && this.left > 0 && n(this.sackP, 1.15)) c = { icon: 'gift', label: 'Weź', fn: () => this.ask('grab', {}) };
          else if (this.cookN > 0 && n(this.cook, 1.25)) c = { icon: 'cookie', label: 'Ciastko', fn: () => this.ask('cookie', {}) };
        }
      }
      if (!c && !g.solo && this.watch && this.awake) c = { icon: 'warn', label: 'Ostrzeż', hot: true, fn: () => { if ((this.wrn || 0) < this.t) { this.wrn = this.t + 1.5; this.ask('warn', {}); } } };
      if (!(p.gk >= 0)) {
        const tgt = this.stage === 'gifts' ? (this.left > 0 ? this.sackP : null) : this.stage === 'star' ? this.tree : this.stage === 'leave' ? this.hearth : null;
        if (tgt && tgt !== this.tree && !c && !(this.watch && !g.solo)) { this.mk.visible = true; this.mk.position.set(tgt.x, 0.06, tgt.z + (tgt === this.sackP ? 0.55 : 0)); this.mk.tick(this.t); }
      }
      this.lk.visible = !g.solo && !this.watch && !guard;
      this.lk.tick(this.t);
    }
    if (this.snz) c = null;
    this.ctx = c;
    this.act.show(!!c);
    if (c) { this.act.set(c.icon, c.label, c.hot ? 'hot' : c.on ? 'on' : ''); this.act.progress(c.star ? this.starP : 0); }
    if (starOn && !g.solo && this.hold && c?.star && !mateOn && (this.waitT || 0) < this.t) { this.waitT = this.t + 2.4; g.labels.say(`${g.mate}, trzymaj ze mną!`, () => new V3(p.x, 2.3, p.z), 1.6); }
    if (this.snz) {
      const s = this.snz;
      s.t += dt;
      const k = (s.t * 1.15) % 2;
      s.x = k < 1 ? k : 2 - k; s.pin.style.left = s.x * 100 + '%';
      if (s.t > 3.6) { this.endSneeze(); this.ask('achoo', {}); }
    }
  }
  dispose() { for (const k of ['KeyE', 'Space', 'KeyQ']) onKey(k, null); this.endSneeze(); super.dispose(); cover(false); }
}
