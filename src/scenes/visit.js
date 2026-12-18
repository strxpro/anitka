// Odwiedziny: wnetrze domu bez skradania. Rozmowa z domownikiem, jamnik, ciastka i wspolne wieszanie gwiazdy.
import * as THREE from 'three';
import * as A from '../audio.js';
import { V3, prop, clamp, damp, wrapPi, rng, smooth, takeStar, glowPoints } from '../assets.js';
import { Npc, Beast, RESIDENT } from '../character.js';
import { marker } from '../fx.js';
import { onKey } from '../input.js';
import { RoomScene } from './base.js';
import { add, el, actButton, big } from '../ui.js';
import { hide } from '../listy.js';
import { purse } from '../sklep.js';
import { EMO } from '../emotki.js';
import { META } from './house.js';

const SAY = {
  dad: ['O, goście! Wchodźcie, ogrzejcie się.', 'Kominek sam się nie dopilnuje. Ktoś musi przy nim siedzieć.', 'Jamnik udaje, że pilnuje domu. Udaje świetnie.', 'Weźcie ciastko. Albo dwa, nikt nie liczy.', 'Podobno ktoś w nocy wchodzi tu kominem. Ja tam nic nie słyszałem!'],
  nonna: ['Mamma mia, jacy zmarznięci! Siadajcie.', 'Mangia, mangia! Ciastka są po to, żeby znikały.', 'Za moich czasów sanie ciągnęło osiem reniferów i nikt nie narzekał.', 'Ten pies je więcej biscotti niż ja.', 'Jak się kochacie, to i zima ciepła.'],
  kid: ['Wiedziałem, że przyjdziecie!', 'Umiecie floss? Ja umiem. Pokażcie!', 'Widziałem w nocy sanie. Serio, serio!', 'Mój pies ma na imię Parówka.', 'Mogę kiedyś pokierować skuterem?'],
};
const OUCH_RES = {
  dad: ['Ała! Ja tu mieszkam!', 'Auć! Goście tak nie robią!', 'Ej! To nie skrzynka, to moje kolano!', 'Ajć! Bo nie dam ciastek!'],
  nonna: ['Ahi! Mamma mia!', 'Auć! Laską babcię?!', 'Ajajaj! Bo nie dostaniecie biscotti!', 'Ała! Za moich czasów tak nie witano!'],
  kid: ['Ała! Powiem mamie!', 'Ej! Oddam ci!', 'Auć! To ja też chcę taką laskę!', 'Ajć! Nieładnie!'],
};
const STAR = { dad: 'Gwiazda znowu spadła z choinki. Powiesicie ją razem?', nonna: 'Gwiazda spadła, a ja nie dosięgnę. Pomożecie we dwoje?', kid: 'Gwiazda mi spadła… Tylko nie mówcie nikomu! Powiesicie?' };

export class Visit extends RoomScene {
  static title(g, a) { return (META[a.house] || META.dom1).title; }
  static sub() { return 'W odwiedzinach'; }

  async load(onP) {
    const a = this.args, key = META[a.house] ? a.house : 'dom1', M = (this.M = META[key]), R = rng(17 + (a.at | 0) * 31 + key.charCodeAt(3) * 7);
    await this.loadRoomAndHeroes(key, M, onP);
    this.scene.background = new THREE.Color(0x0e1330);
    this.hemi.color.set(0xfff0dd); this.hemi.intensity = 2.15;
    this.bounds = [-4.7, -3.75, 4.72, 3.75];
    this.camBox = [-5.25, -2.6, 5.35, 0.1];
    const P = (q) => new V3(q[0], q[2] || 0, -q[1]);
    this.hearth = P(M.hearth); this.tree = P(M.tree); this.bed = P(M.dogbed); this.cook = new V3(M.cookies[0], M.cookies[2], -M.cookies[1]);
    this.in = P(M.path[M.path.length - 1]);
    this.pl.forEach((p, i) => this.put(i, this.in.x - 0.1, this.in.z + (this.pl.length > 1 ? (i ? 0.42 : -0.42) : 0), -Math.PI / 2));

    this.cookies = prop('cookies');
    this.cookies.position.copy(this.cook);
    this.scene.add(this.cookies);
    this.cookN = 3;
    this.toys = M.toys.map(([x, y], i) => { const m = prop('squeaky'); m.position.set(x, 0, -y); m.rotation.y = i * 2 + 1; this.scene.add(m); return { x, z: -y, m, t: 0, q: 0 }; });

    // gwiazda z czubka choinki czeka na powieszenie we dwoje
    this.star = prop('star');
    const sb = takeStar(this.room.bulbs, this.tree), so = new THREE.Box3().setFromObject(this.star);
    this.hasStar = !!sb;
    this.starH = sb ? sb.max.y - sb.min.y : 0.5;
    this.starS = this.starH / (so.max.y - so.min.y);
    this.starY = sb ? sb.min.y - so.min.y * this.starS : 2.5;
    if (sb) { this.room.glow.geometry.dispose(); this.room.glow.geometry = glowPoints(this.room.bulbs.geometry).geometry; }
    this.star.visible = false;
    this.starP = 0;
    this.ring = marker(1.75, 0xffc94d);
    this.ring.arrow.visible = false; this.ring.visible = false;
    this.ring.position.set(this.tree.x, 0.05, this.tree.z);
    this.out = marker(0.5, 0x5fd08a);
    this.out.position.set(this.in.x + 0.25, 0.06, this.in.z);
    this.scene.add(this.star, this.ring, this.out);
    this.fire = new THREE.PointLight(0xff9a4a, 9, 5.5);
    this.fire.position.set(this.hearth.x, 0.8, this.hearth.z - 0.2);
    this.scene.add(this.fire);
    if (this.room.door) { this.room.door.position.set(5.07, 0, 0); this.doorA = 1.2; }
    this.room.hall?.material.color.setScalar(0.5);

    // domownik stoi tam, gdzie w nocy zwykle sie rozglada
    this.kind = M.resident;
    this.who = RESIDENT[this.kind].name;
    this.npc = new Npc(this.kind);
    const w = M.way.map(P).sort((p, q) => Math.hypot(p.x - this.hearth.x, p.z - this.hearth.z) - Math.hypot(q.x - this.hearth.x, q.z - this.hearth.z))[0];
    this.res = { n: this.npc, x: w.x, z: w.z, r: 0, r0: Math.atan2(this.in.x - w.x, this.in.z - w.z), talk: 0, tall: 2.15 * RESIDENT[this.kind].scale };
    this.res.r = this.res.r0;
    this.npc.group.position.set(w.x, 0, w.z);
    this.npc.play('idle');
    this.scene.add(this.npc.group);
    this.rects.push([w.x - 0.3, w.z - 0.3, w.x + 0.3, w.z + 0.3]);

    this.dog = new Beast('dog');
    this.scene.add(this.dog.group);
    this.dg = { st: 'sleep', x: this.bed.x, z: this.bed.z, r: 0.6, t: 3.5, a: 'sleep' };

    this.initSmash();
    this.floorSpots(3, { clear: 0.75, apart: 1.8, far: 1.6, R }).forEach(([x, z], i) => this.addBrk(i ? 'gift1' : 'skrzynia', x, z, { r: R() * 6, re: 1e9, s: i ? 1.3 : 0.9 }));
    // monety te same na obu telefonach; ostatnia jest duza i wisi wysoko: trzeba do niej doskoczyc dwa razy
    this.floorSpots(10, { apart: 1.1, far: 1.3, skip: this.brk.map((b) => [b.x, b.z]), R }).forEach(([x, z], i, l) => (i === l.length - 1 && l.length > 3 ? this.coins.put(x, 3.3, z, 5) : this.coins.put(x, 0.32, z)));
    hide(this, 2);
    onP(1);
  }

  start(snap) {
    const g = this.g;
    g.lens(34, 64, 36);
    this.off.set(0, 9.4, 6.5);
    this.tags();
    this.pu = purse();
    this.act = actButton('', 'door', 'Wyjdź', { onDown: () => { this.hold = true; this.ctx?.fn?.(); }, onUp: () => { this.hold = false; } });
    this.act.show(false);
    this.caneB = actButton('sm', 'cane', 'Laska', { onDown: () => this.swing() });
    this.jumpB = actButton('sm.jump', 'jump', 'Skok', { onDown: () => this.jump() });
    add(el('div.hud', null, this.pu, el('div.plate', null, `${this.who} · w gościach`)), g.menuButton(this), el('div.acts', null, this.caneB, el('div.duo', null, this.act, this.jumpB)));
    onKey('KeyF', (d) => d && this.swing()); onKey('KeyE', (d) => (d ? this.act.down() : this.act.up())); onKey('Space', (d) => d && this.jump());
    this.music();
    if (snap) return this.restore(snap);
    big(this.M.title, 'w odwiedzinach', 1.6, '#ffc94d');
    this.after(1.4, () => { this.line(SAY[this.kind][0]); this.npc.play('wave', { restart: true }); this.resT = this.t + 2.2; });
    if (this.hasStar) this.after(5.2, () => !this.starDone && this.line(STAR[this.kind], 3.6));
  }
  music() { A.playMusic('dom', 0.75); }
  snapshot() { return { star: this.starDone, cook: this.cookN, talk: this.res.talk, off: this.brk.filter((b) => !b.on).map((b) => b.i) }; }
  restore(s) {
    this.cookN = s.cook; this.res.talk = s.talk;
    this.cookies.visible = s.cook > 0;
    if (s.star) { this.starDone = true; this.star.visible = true; this.starA = 1; }
    for (const i of s.off) { const b = this.brk[i]; if (b) { b.on = false; b.m.visible = false; } }
  }
  line(text, t = 2.8) {
    const it = this.g.labels.say(text, () => new V3(this.res.x, 2.15 * RESIDENT[this.kind].scale, this.res.z), t);
    it.n.classList.add('long');
  }

  // ------------------------------------------------------------ czynnosci
  rq_talk() { if ((this.talkT || 0) < this.t) { this.talkT = this.t + 2.4; this.cast('talk', { i: this.res.talk }); } }
  on_talk({ i }) {
    const L = SAY[this.kind], r = this.res;
    r.talk = i + 1;
    this.line(!this.starDone && this.hasStar && i % 3 === 1 ? STAR[this.kind] : L[1 + (i % (L.length - 1))]);
    A.play('tap');
    this.npc.play('wave', { restart: true }); this.resT = this.t + 2;
    if (i === 0) { this.coins.burst(r.x, 1.3, r.z, 5); this.g.labels.float('Na drogę!', new V3(r.x, 2.4, r.z), '#ffc94d'); }
  }
  rq_pet(_, p) { this.cast('pet', { p, first: !this.petted }); this.petted = true; }
  on_pet({ p, first }) {
    const pl = this.pl[p], d = this.dg;
    pl.busy = true; pl.busyAnim = 'pet';
    if (pl.me) pl.r = Math.atan2(d.x - pl.x, d.z - pl.z);
    d.st = 'happy'; d.t = 2.8; d.a = 'happy';
    this.after(0.35, () => { this.g.parts.hearts(d.x, 0.8, d.z, 7); A.play('pant'); });
    this.after(0.9, () => { this.g.parts.hearts(d.x, 0.8, d.z, 5); if (first) this.coins.burst(d.x, 0.8, d.z, 3); });
    this.after(1.4, () => { pl.busy = false; });
  }
  rq_cookie(_, p) { if (this.cookN > 0) this.cast('cookie', { p }); }
  on_cookie({ p }) {
    const pl = this.pl[p];
    this.cookN--;
    if (!this.cookN) this.cookies.visible = false;
    A.play('munch');
    this.g.labels.float('Pycha!', new V3(pl.x, 2, pl.z), '#ffc94d');
    this.g.parts.hearts(pl.x, 1.7, pl.z, 3);
    this.g.parts.burst(10, pl.x, 1.2, pl.z + 0.2, () => ({ vx: Math.random() - 0.5, vy: Math.random(), vz: Math.random() - 0.5, g: 4, color: 0xb5764a, size: 0.09, life: 0.6 }));
  }
  on_toy({ i }) { const c = this.toys[i]; c.q = 1; A.play('squeak'); this.g.labels.float('piii!', new V3(c.x, 0.8, c.z), '#ff8fbd'); }
  on_bark() { A.play('bark'); this.g.labels.say('Hau!', () => new V3(this.dg.x, 1.1, this.dg.z), 0.9); }
  on_star() {
    const T = this.tree;
    this.starDone = true;
    this.star.visible = true; this.starA = 0;
    A.play('perfect'); A.play('jingle');
    this.g.parts.confetti(T.x, 2.4, T.z, 30, 3.5);
    for (let i = 0; i < 5; i++) this.after(i * 0.15, () => this.g.parts.sparkle(T.x + (Math.random() - 0.5) * 1.2, 0.6 + i * 0.4, T.z + 0.4, 9));
    this.after(0.7, () => { this.coins.burst(T.x, 1.6, T.z + 0.7, 12); big('Gwiazda wisi!', this.g.solo ? null : 'razem raźniej', 1.6, '#ffc94d'); });
    this.after(1.6, () => { this.line('Brawo! Teraz to są święta.'); this.npc.play('cheer', { restart: true }); this.resT = this.t + 2.4; });
  }
  /** domownik odpowiada na emotki */
  emoted(p, k) {
    const q = this.pl[p], r = this.res;
    if (this.dist(q, r.x, r.z) < 4.2) { this.npc.play(EMO[k].clip, { restart: true }); this.resT = this.t + EMO[k].t; }
  }
  /** laska: domownik krzyczy "ala!", jamnik szczeka i podskakuje */
  hitList() { const l = super.hitList(), r = this.res, d = this.dg; l.push({ id: 'r', x: r.x, z: r.z }, { id: 'd', x: d.x, z: d.z }); return l; }
  ouch(id, by) {
    if (id === 'd') { if ((this.barkT || 0) < this.t) { this.barkT = this.t + 0.8; this.dg.hop = 0.001; this.on_bark(); } return; }
    this.ouchNpc(this.res, by, OUCH_RES[this.kind]);
    this.resT = this.t + 1.3;
  }
  rq_go(_, by = 0) { if (!this.gone && !this.reading) { this.gone = true; this.g.goto('town', { map: this.args.home || 'miasto', at: this.args.at, by, veh: this.args.veh }, true); } }

  // ------------------------------------------------------------ host: jamnik i gwiazda
  host(dt) {
    const d = this.dg;
    d.t -= dt;
    const near = this.pl.filter((p) => !p.rd).map((p) => [p, this.dist(p, d.x, d.z)]).sort((a, b) => a[1] - b[1])[0];
    if (d.st === 'sleep') { d.a = 'sleep'; if (d.t <= 0 || (near && near[1] < 1.6)) { d.st = 'idle'; d.t = 0; } } else if (d.st === 'happy') { d.a = 'happy'; if (d.t <= 0) d.st = 'idle'; } else if (near) {
      const [p, l] = near;
      d.r += wrapPi(Math.atan2(p.x - d.x, p.z - d.z) - d.r) * Math.min(1, dt * 7);
      if (l > 1.45) { d.x += Math.sin(d.r) * 1.7 * dt; d.z += Math.cos(d.r) * 1.7 * dt; this.collide(d, 0.28); d.a = 'walk'; } else d.a = Math.sin(this.t * 0.5) > 0.3 ? 'sniff' : 'idle';
    }
    if (this.hasStar && !this.starDone) {
      const all = this.pl.every((p) => this.dist(p, this.tree.x, this.tree.z) < 1.75 && (p.me ? this.hold && this.ctx?.star : p.hold));
      this.starP = clamp(this.starP + (all ? dt / 1.3 : -dt), 0, 1);
      if (this.starP >= 1) { this.starP = 0; this.cast('star', {}); }
    }
    this.wT = (this.wT || 0) - dt;
    if (this.wT <= 0 && !this.g.solo) { this.wT = 0.1; const f = (v) => +v.toFixed(2); this.g.net.send('w', { d: [f(d.x), f(d.z), f(d.r), d.a, d.st], p: f(this.starP) }); }
  }
  extra() { return { h: this.hold && this.ctx?.star ? 1 : 0 }; }
  hostSees(p, d) { p.hold = d.h; }
  onWorld(w) { const d = this.dg; [d.tx, d.tz, d.tr, d.a, d.st] = w.d; this.starP = w.p; }

  // ------------------------------------------------------------ klatka
  update(dt) {
    const g = this.g, d = this.dg;
    if (this.live) {
      this.walk(dt);
      this.lerpPeer(dt);
      if (g.net.host) this.host(dt); else if (d.tx !== undefined) { d.x = damp(d.x, d.tx, 10, dt); d.z = damp(d.z, d.tz, 10, dt); d.r += wrapPi(d.tr - d.r) * Math.min(1, dt * 10); }
      this.ui(dt);
    }
    this.heroes(dt);
    this.bum(dt);
    this.looks(dt);
    this.follow(dt);
  }
  looks(dt) {
    const g = this.g, d = this.dg, r = this.res, T = this.tree;
    const near = this.pl.reduce((a, q) => (this.dist(q, r.x, r.z) < this.dist(a, r.x, r.z) ? q : a));
    r.r += wrapPi((this.dist(near, r.x, r.z) < 4 ? Math.atan2(near.x - r.x, near.z - r.z) : r.r0) - r.r) * Math.min(1, dt * 4);
    this.npc.group.rotation.y = r.r;
    this.npc.group.position.y = this.hopNpc(r, dt);
    if (this.resT && this.t > this.resT) { this.resT = 0; this.npc.play('idle'); }
    this.npc.update(dt);
    this.dog.group.position.set(d.x, (d.st === 'sleep' ? 0.12 : 0) + this.hopNpc(d, dt) * 0.7, d.z); this.dog.group.rotation.y = d.r;
    this.dog.play(d.a);
    this.dog.update(dt);
    for (const c of this.toys) if (c.q > 0) { c.q = Math.max(0, c.q - dt * 4); c.m.scale.set(1 + c.q * 0.4, 1 - c.q * 0.5, 1 + c.q * 0.4); }
    this.fire.intensity = 8 + Math.sin(this.t * 11) * 1.2 + Math.sin(this.t * 17.3);
    const atDoor = this.pl.some((p) => this.dist(p, this.in.x + 0.6, this.in.z) < 1.5);
    this.doorA = damp(this.doorA, atDoor ? 1.75 : 1.0, 6, dt);
    if (this.room.door) this.room.door.rotation.y = this.doorA;
    this.out.tick(this.t);
    if (this.star.visible) {
      this.starA = Math.min(1, (this.starA ?? 1) + dt * 1.4);
      const k = smooth(this.starA);
      this.star.position.set(T.x, 1.2 + (this.starY - 1.2) * k, T.z + 0.6 * (1 - k)); this.star.rotation.y = (1 - k) * 9; this.star.scale.setScalar(this.starS);
      if (Math.random() < dt * 3) g.parts.sparkle(T.x, this.starY + 0.2, T.z, 1);
    }
  }
  ui() {
    const g = this.g, p = this.my, d = this.dg, r = this.res, n = (q, l) => this.dist(p, q.x, q.z) < l;
    const starOn = this.hasStar && !this.starDone, mateOn = !this.peer || (this.peer.hold && this.dist(this.peer, this.tree.x, this.tree.z) < 1.75);
    this.ring.visible = starOn;
    if (starOn) this.ring.tick(this.t * (this.starP > 0 ? 2.2 : 1));
    let c = null;
    if (!p.busy && !p.rd) {
      if (starOn && n(this.tree, 1.7)) c = { icon: 'up', label: !this.hold ? 'Trzymaj' : mateOn ? 'Razem!' : 'Czekamy', star: true, on: this.hold && mateOn };
      else if (n(d, 1.15)) c = { icon: 'paw', label: 'Pogłaszcz', fn: () => this.ask('pet', {}) };
      else if (n(r, 1.5)) c = { icon: 'talk', label: 'Pogadaj', fn: () => this.ask('talk', {}) };
      else if (this.cookN > 0 && n(this.cook, 1.25)) c = { icon: 'cookie', label: 'Ciastko', fn: () => this.ask('cookie', {}) };
      else if (this.dist(p, this.in.x + 0.25, this.in.z) < 0.95) c = { icon: 'door', label: 'Wyjdź', fn: () => this.pass({ k: 'out' }) };
    }
    this.ctx = c;
    this.act.show(!!c);
    if (c) { this.act.set(c.icon, c.label, c.on ? 'on' : ''); this.act.progress(c.star ? this.starP : 0); }
    if (starOn && !g.solo && this.hold && c?.star && !mateOn && (this.waitT || 0) < this.t) { this.waitT = this.t + 2.4; g.labels.say(`${g.mate}, trzymaj ze mną!`, () => new V3(p.x, 2.3, p.z), 1.6); }
    // piszczace zabawki na podlodze
    if (p.v > 0.3) this.toys.forEach((t, i) => { if (t.t < this.t && this.dist(p, t.x, t.z) < 0.42) { t.t = this.t + 1.6; this.cast('toy', { i }); } });
  }
  dispose() {
    for (const k of ['KeyF', 'KeyE', 'Space']) onKey(k, null);
    this.pu?.off();
    super.dispose();
  }
}
