import * as THREE from 'three';
import * as A from '../audio.js';
import META from '../rooms/magazyn.json';
import { hide } from '../listy.js';
import { V3, bp, prop, rng, clamp, damp, lerp, smooth, stdLit, blob } from '../assets.js';
import { Npc } from '../character.js';
import { Snow, marker, skyDome } from '../fx.js';
import { takeTaps, onKey } from '../input.js';
import { RoomScene } from './base.js';
import { makeSleigh, paintOf, SEAT } from './lobby.js';
import { add, el, actButton, radio, big, fmt, dec, cover } from '../ui.js';

export const ITEMS = [['kask', 'Kask'], ['gozdziki', 'Goździki'], ['piesek', 'Piesek'], ['bolid', 'Bolid'], ['kawiarka', 'Kawiarka'], ['panettone', 'Panettone'], ['skuter', 'Skuter'], ['kula', 'Śnieżna kula'], ['pizza', 'Pizza']];
const BOSS = 'Szef elfów';

export class Warehouse extends RoomScene {
  static title() { return 'Magazyn prezentów'; }
  static sub(g, a) { return a.lvl ? 'Noc ' + a.lvl : 'Baza Scuderii'; }
  async load(onP) {
    const g = this.g, d = g.diff;
    await this.loadRoomAndHeroes('magazyn', META, onP);
    this.bounds = [-6.6, -5.6, 6.6, 4.15];
    this.camBox = [-7.1, -3.2, 7.1, -0.95];
    this.rects.push([3.5, -2.9, 5.5, 0.75], [1.8, -0.55, 2.9, 0.35]);
    META.spawn.forEach(([x, y], i) => this.put(i, x, -y));
    const R = rng(this.args.seed);

    // kto co przynosi
    const order = ITEMS.map((_, i) => i).sort(() => R() - 0.5).slice(0, d.list);
    this.split = d.split && !g.solo;
    this.list = order.map((it, k) => ({ it, who: this.split ? k % 2 : -1, st: 0 }));
    this.stands = META.items.map(([x, y, z], i) => {
      const m = prop(ITEMS[i][0]);
      m.position.copy(bp(x, y, z));
      m.rotation.y = x < -5.5 ? 1.2 : 0.3;
      this.scene.add(m);
      return { m, x, z: -y, y: z, on: true };
    });
    this.st = META.stations.map(([x, y], i) => {
      const s = { x, z: -y, item: -1, p: -1, elves: [] };
      [[-1.05, 0.1, 1.45], [1.05, -0.1, -1.45]].forEach(([dx, dz, r], k) => {
        const e = new Npc('elf', [['green', 'red'], ['navy', 'yellow']][i][k]);
        e.group.position.set(x + dx, 0, -y + dz);
        e.group.rotation.y = r;
        e.play(k ? 'look' : 'idle');
        this.scene.add(e.group);
        s.elves.push(e);
        this.rects.push([x + dx - 0.22, -y + dz - 0.22, x + dx + 0.22, -y + dz + 0.22]);
      });
      return s;
    });
    const ham = new Npc('elf', 'yellow');
    ham.group.position.set(1.2, 0, -2.08); ham.group.rotation.y = Math.PI; ham.play('hammer');
    const sig = this.sig = new Npc('elf', 'red');
    sig.group.position.set(2.95, 0, -4.1); sig.group.rotation.y = 0.5; sig.play('idle');
    this.scene.add(ham.group, sig.group);
    this.rects.push([0.95, -2.3, 1.45, -1.85], [2.7, -4.35, 3.2, -3.85]);
    this.npcs = [...this.st.flatMap((s) => s.elves), ham, sig];

    // sanie, worek, brama i swiatla startowe
    this.sl = makeSleigh(paintOf(g));
    this.sl.position.set(META.sleigh[0], 0.02, -META.sleigh[1]);
    this.sl.rotation.y = Math.PI;
    const sh = blob(1); sh.scale.set(2.8, 1, 4.6); sh.position.set(META.sleigh[0], 0.03, -META.sleigh[1]);
    this.sack = prop('sack');
    this.sack.position.set(META.sack[0], 0, -META.sack[1]);
    this.sack.scale.setScalar(0.85);
    this.scene.add(this.sl, sh, this.sack);
    const [dx0, dx1, dy] = META.door;
    this.doors = [1, -1].map((s) => {
      const leaf = s === 1 ? this.room.door : this.room.door.clone();
      if (s === -1) { leaf.scale.x = -1; leaf.material = stdLit.clone(); leaf.material.side = THREE.DoubleSide; leaf.material.onBeforeCompile = stdLit.onBeforeCompile; }
      leaf.position.set(s === 1 ? dx0 : dx1, 0, -dy - 0.1);
      this.scene.add(leaf);
      return { leaf, x: leaf.position.x, s };
    });
    this.open = 0;
    this.bulbs = META.lamps.map(([x, y, zs]) => zs.map((z) => {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 10), new THREE.MeshBasicMaterial({ color: 0x3a1820 }));
      b.position.set(x, z, -y + 0.1); b.userData.own = true;
      this.scene.add(b);
      return b;
    }));
    // dwor za brama
    this.sky = skyDome();
    const snowG = new THREE.Mesh(new THREE.PlaneGeometry(70, 60).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xaab6e8 }));
    snowG.position.set(4, -0.04, -36.3); snowG.userData.own = true;
    this.scene.add(this.sky, snowG);
    for (let i = 0; i < 16; i++) { const p = prop(i % 2 ? 'pine1' : 'pine2'), s = i % 2 ? 1 : -1; p.position.set(4.5 + s * (3.6 + R() * 7), 0, -9 - i * 1.7); p.scale.setScalar(1 + R() * 0.8); this.scene.add(p); }
    this.snow = new Snow(500, [16, 9, 22], { size: 0.08, speed: 1.1 });
    this.snow.points.visible = false;
    this.scene.add(this.snow.points);
    this.mark = marker(0.5);
    this.mark.visible = false;
    this.scene.add(this.mark);
    this.fly = [];
    this.time = d.depot;
    this.pits = [];
    this.phase = 'pack';
    // skrzynki do rozbicia laska i monety na podlodze
    this.initSmash();
    const S = this.floorSpots(3, { clear: 1.1, apart: 2.6, far: 1.8, R });
    S.forEach(([x, z], i) => this.addBrk(i % 2 ? 'beczka' : 'skrzynia', x, z, { r: R() * 6, re: 1e9 }));
    for (const [x, z] of this.floorSpots(8, { apart: 1.3, far: 1.5, skip: S, R })) this.coins.put(x, 0.32, z);
    hide(this, 1);
    onP(1);
  }

  start(snap) {
    const g = this.g;
    g.lens(34, 64, 34);
    this.off.set(0, 9.6, 6.6);
    this.tags();
    this.clock = el('b', null, fmt(this.time));
    this.hud = el('div.hud', null, this.clockBox = el('div.clock', null, el('span', null, 'Start za'), this.clock));
    this.buildList();
    this.act = actButton('', 'hand', 'Weź', { onDown: () => this.ctx?.fn() });
    this.act.show(false);
    this.caneB = actButton('sm', 'cane', 'Laska', { onDown: () => this.swing() });
    this.jumpB = actButton('sm.jump', 'jump', 'Skok', { onDown: () => this.jump() });
    add(this.hud, g.menuButton(this), el('div.acts', null, this.caneB, el('div.duo', null, this.act, this.jumpB)));
    onKey('KeyF', (d) => d && this.swing()); onKey('KeyJ', (d) => d && this.jump());
    onKey('KeyE', (d) => d && this.ctx?.fn()); onKey('Space', (d) => { if (d) { if (this.arm) this.keyTap = true; else if (this.miniTap) this.miniTap(); else this.ctx?.fn(); } });
    this.music();
    if (!snap) big('Do roboty!', 'spakujcie wszystko z listy', 1.5);
    if (!snap) this.after(1.6, () => radio(BOSS, this.split ? `Widzisz listę drugiej osoby. ${g.mate} widzi twoją. Dyktujcie sobie!` : g.solo ? 'Przeciągnij palcem, żeby iść. Weź prezenty z listy i zanieś elfom do pakowania.' : 'Lista jest wspólna. Bierzcie prezenty z półek i nieście elfom do pakowania.', { t: 5.2 }));
    if (snap) this.restore(snap);
  }
  music() { if (this.phase === 'pack' || this.phase === 'board') A.playMusic('depot', 0.75); }
  snapshot() { return { st: this.list.map((l) => l.st), c: this.pl.map((p) => p.ci ?? -1), table: this.st.map((s) => [s.item, s.p]), time: this.time, phase: this.phase, pits: this.pits, pos: this.pl.map((p) => [p.x, p.z]), seats: this.pl.map((p) => p.seat ?? -1), hold: this.hold, lt: this.lt0 === undefined ? 0 : this.t - this.lt0 }; }
  restore(s) {
    this.time = s.time; this.pits = s.pits;
    s.pos.forEach(([x, z], i) => this.put(i, x, z));
    this.list.forEach((l, k) => { l.st = s.st[k]; if (l.st) { this.stands[l.it].on = false; this.stands[l.it].m.visible = false; } });
    s.c.forEach((i, k) => { if (i >= 0) { this.carry(this.pl[k], ITEMS[i][0]); this.pl[k].ci = i; } });
    this.buildList();
    // prezent zostal na stole: pit stop trwa dalej
    s.table.forEach(([i, p], k) => { if (i >= 0) this.on_table({ s: k, p, i }); });
    if (s.phase === 'pack') return;
    this.on_board0();
    s.seats.forEach((seat, p) => { if (seat >= 0) this.on_board({ p, seat }); });
    if (s.phase !== 'board') this.on_lights({ hold: s.hold, skip: s.lt });
  }
  buildList() {
    this.lists?.remove();
    const me = this.g.me, box = el('div', { style: 'display:grid;gap:6px' });
    const tiles = (arr, hide) => el('div.list', null, arr.map((l) => {
      l.el = el('div' + (l.st === 2 ? '.got' : l.st === 1 ? '.wip' : ''));
      l.hide = hide && !l.st;
      l.el.append(l.hide ? el('b', { style: 'font:italic 800 28px Barlow Condensed;color:var(--dim)' }, '?') : el('img', { src: `/icons/${ITEMS[l.it][0]}.png`, alt: ITEMS[l.it][1], draggable: 'false' }));
      return l.el;
    }));
    if (this.split) {
      box.append(el('div.plate', { style: 'justify-self:start;background:var(--pink);color:#3a0d22' }, el('b', { class: 'it' }, `Dyktuj: ${this.g.mate}`)), tiles(this.list.filter((l) => l.who !== me), false),
        el('div.plate', { style: 'justify-self:start' }, `Ty bierzesz (wie ${this.g.mate})`), tiles(this.list.filter((l) => l.who === me), true));
    } else box.append(tiles(this.list, false));
    this.lists = box;
    this.hud.append(box);
  }
  mark1(l) {
    if (l.hide) { l.hide = false; l.el.replaceChildren(el('img', { src: `/icons/${ITEMS[l.it][0]}.png`, alt: ITEMS[l.it][1] })); }
    l.el.className = l.st === 2 ? 'got' : l.st === 1 ? 'wip' : '';
  }

  // ------------------------------------------------------------ prosby (host)
  rq_take({ i }, p) {
    const l = this.list.find((q) => q.it === i);
    if (!l || (l.who >= 0 && l.who !== p)) return this.cast('nope', { i, p });
    if (l.st || (this.pl[p].ci ?? -1) >= 0 || !this.stands[i].on) return;
    this.cast('take', { i, p });
  }
  rq_table({ s }, p) {
    const st = this.st[s], i = this.pl[p].ci ?? -1;
    if (st.item >= 0 || i < 0) return;
    this.cast('table', { s, p, i });
  }
  rq_pit({ s, t, q }, p) { const st = this.st[s]; if (st.p === p && st.item >= 0) this.cast('packed', { s, p, i: st.item, t, q }); }
  rq_board(_, p) {
    if (this.phase !== 'board' || this.pl[p].seat !== undefined) return;
    this.cast('board', { p, seat: this.pl.some((q) => q.seat === 0) ? 1 : 0 });
    if (this.pl.every((q) => q.seat !== undefined)) this.after(0.9, () => this.cast('lights', { hold: 0.7 + Math.random() * 2 }));
  }
  rq_react(ms, p) {
    if (this.phase !== 'lights' || this.reacts?.[p] !== undefined) return;
    (this.reacts ||= [])[p] = ms;
    if (!this.pl.every((_, i) => this.reacts[i] !== undefined)) return;
    // falstart: sanie i tak czekaja, az swiatla zgasna
    const fire = () => (this.outT ? this.cast('launch', { r: this.reacts }) : this.after(0.25, fire));
    fire();
  }

  // ------------------------------------------------------------ zdarzenia
  on_nope({ i, p }) {
    if (p !== this.g.me) return;
    A.play('bad');
    const l = this.list.find((q) => q.it === i), s = this.stands[i];
    this.g.labels.float(l ? `To bierze ${this.g.mate}` : 'Nie ma na liście', new V3(s.x, 1.6, s.z), '#ff9db0');
  }
  on_take({ i, p }) {
    const pl = this.pl[p], s = this.stands[i], l = this.list.find((q) => q.it === i);
    s.on = false; s.m.visible = false;
    l.st = 1; pl.ci = i;
    this.carry(pl, ITEMS[i][0]);
    this.mark1(l);
    this.g.parts.sparkle(s.x, 1.1, s.z, 10);
    this.g.labels.float(ITEMS[i][1], new V3(s.x, 1.6, s.z), '#ffc94d');
    A.play('pick');
    if (p === this.g.me && !this.told) { this.told = true; radio(BOSS, 'Teraz do stołu z elfami. Pit stop w trzech ruchach!', { t: 3.5 }); }
  }
  on_table({ s, p, i }) {
    const st = this.st[s], pl = this.pl[p];
    st.item = i; st.p = p; pl.ci = -1;
    this.carry(pl, null);
    st.m = prop(ITEMS[i][0]);
    st.m.position.set(st.x, 0.86, st.z);
    this.scene.add(st.m);
    st.elves.forEach((e) => e.play('wrap', { speed: 1.5 }));
    A.play('place');
    pl.busy = true; pl.busyAnim = 'wrap';
    if (pl.me) this.pitGame(s);
  }
  on_packed({ s, p, t, q }) {
    const st = this.st[s], pl = this.pl[p], l = this.list.find((k) => k.it === st.item);
    this.scene.remove(st.m);
    st.item = -1; st.p = -1; pl.busy = false;
    st.elves.forEach((e) => { e.play('cheer'); });
    this.after(1.3, () => { if (st.item < 0) st.elves.forEach((e, k) => e.play(k ? 'look' : 'idle')); });
    l.st = 2;
    this.mark1(l);
    this.pits.push(t);
    const best = Math.min(...this.pits) === t;
    this.g.labels.float(`${dec(t, 2)} s`, new V3(st.x, 1.9, st.z), q ? '#5fd08a' : '#ffc94d');
    if (pl.me) { A.play(q ? 'perfect' : 'ok'); if (q) big('Perfekcyjnie', `pit stop ${dec(t, 2)} s`, 1.1, '#5fd08a'); else if (best && this.pits.length > 1) this.after(0.3, () => radio('Pomiar czasu', `Najszybszy pit stop nocy: ${dec(t, 2)} s`, { t: 2.2, quiet: true })); }
    const m = prop('gift' + (1 + (l.it % 4)));
    m.scale.setScalar(0.9);
    this.scene.add(m);
    this.g.parts.poof(st.x, 0.5, st.z);
    this.fly.push({ m, t: -0.35, a: new V3(st.x, 0.9, st.z), b: new V3(META.sack[0], 0.8, -META.sack[1]) });
    if (this.list.every((k) => k.st === 2) && this.g.net.host) this.after(1.6, () => this.cast('board0', {}));
  }
  on_board0() {
    this.phase = 'board';
    this.mark.visible = true;
    this.snow.points.visible = true;
    this.sig.play('signal');
    A.play('jingle');
    big('Do sań!', 'wszystko spakowane', 1.5, '#ff9dc4');
    this.after(1.2, () => radio(BOSS, this.g.solo ? 'Wskakuj za kierownicę!' : 'Kto pierwszy, ten prowadzi. Druga osoba rzuca śnieżkami!', { t: 3.5 }));
  }
  on_board({ p, seat }) {
    const pl = this.pl[p];
    pl.seat = seat;
    pl.busy = true; pl.busyAnim = 'sit';
    pl.tag?.remove();
    this.g.parts.poof(pl.x, 0, pl.z);
    A.play('boing'); A.play('jingle');
    pl.emo = null;
    pl.hop = { t: 0, x: pl.x, z: pl.z };
    pl.jy = 0; pl.vy = 0; pl.j2 = false;
    pl.seatX = this.g.solo || seat === 0 ? 0.34 : -0.34; // w ukladzie san: kierowca po prawej
    if (pl.me) { this.boarded = true; this.act.show(false); this.caneB.show(false); this.jumpB.show(false); this.emoB?.close(); this.ctx = null; this.lists?.remove(); }
  }
  /** wskok na lawke; potem postac jest przypieta do san i jedzie razem z nimi */
  sit(p, dt) {
    const h = p.hero.group, q = p.hop;
    p.v = 0;
    p.a = this.phase === 'go' && this.goT < 1.3 ? 'sitCheer' : this.t < (p.waveT || 0) ? 'sitWave' : 'sit';
    if (p.fixed) return;
    this.sl.updateMatrixWorld();
    const w = this.sl.localToWorld(new V3(p.seatX, SEAT.y, SEAT.z));
    q.t = Math.min(1, q.t + dt / 0.45);
    const k = smooth(q.t);
    p.x = lerp(q.x, w.x, k); p.z = lerp(q.z, w.z, k); p.y = w.y * k + Math.sin(k * Math.PI) * 0.8; p.r = Math.PI;
    if (q.t < 1) return;
    p.fixed = true; p.waveT = this.t + 1.6;
    p.hero.shadow.visible = false;
    this.sl.add(h);
    h.position.set(p.seatX, SEAT.y, SEAT.z); h.rotation.y = 0;
    A.play('land');
    this.g.parts.sparkle(w.x, w.y + 1, w.z, 8, 0xff9dc4);
  }
  /** skip: ile sekund swiatel juz minelo, gdy ktos wraca po odswiezeniu strony */
  on_lights({ hold, skip = 0 }) {
    this.phase = 'lights';
    this.hold = hold; this.lt0 = this.t - skip;
    const at = (s, fn) => this.after(Math.max(0, s - skip), fn), out = 3 + 4 * 0.85 + 0.9 + hold;
    this.mark.visible = false;
    this.hud.remove();
    document.querySelector('.topr')?.remove();
    this.emoB?.close();
    A.stopMusic(); A.wind(0.05, 0.2);
    for (const p of this.pl) p.waveT = this.t + 2.2 - skip;
    const tip = el('div.mini', { style: 'bottom:calc(60px + var(--sb))' }, el('h3', null, 'Dotknij, gdy światła zgasną'), el('div', { class: 'lbl' }, 'Za wcześnie to falstart.'));
    if (skip < out) at(2.3, () => { add(tip); takeTaps(); this.arm = true; });
    if (skip < out) for (let i = 0; i < 5; i++) at(3 + i * 0.85, () => { this.bulbs[i].forEach((b) => b.material.color.set(0xff2b3f)); A.play('light'); });
    at(out, () => {
      this.bulbs.flat().forEach((b) => b.material.color.set(0x3a1820));
      this.outT = performance.now();
      A.play('go');
      tip.remove();
    });
    at(out + 1.4, () => { if (!this.reacted) this.react(1400); });
  }
  react(ms) {
    this.reacted = true;
    this.ask('react', ms);
    if (ms < 0) { A.play('bad'); big('Falstart!', 'kara: sekunda postoju', 1.4, '#ff8095'); } else big(`${dec(ms / 1000, 3)} s`, ms < 260 ? 'refleks mistrza' : ms < 420 ? 'dobry start' : 'zimowa drzemka?', 1.5, ms < 260 ? '#5fd08a' : '#fff1e3');
  }
  on_launch({ r }) {
    this.phase = 'go';
    this.goT = 0;
    const ok = r.filter((x) => x > 0), best = ok.length ? Math.min(...ok) : null;
    A.play('whoosh'); A.play('jingle'); A.wind(0.3, 2);
    this.sig.play('cheer');
    this.st.flatMap((s) => s.elves).forEach((e) => e.play('wave'));
    if (!this.g.net.host) { this.after(1.7, () => cover(true)); return; }
    this.after(1.7, () => {
      cover(true);
      const s = this.args.stats, late = this.time <= 0, drv = this.pl.findIndex((p) => p.seat === 0);
      s.pit = Math.min(...this.pits); s.react = best; s.late = late;
      this.after(0.35, () => this.g.goto('flight', { ...this.args, stats: s, h: 0, drv, boost: best && best < 420 ? 2 : best ? 1 : 0, bonus: late ? -20 : 0 }));
    });
  }

  // ------------------------------------------------------------ pit stop: trzy trafienia w zielone
  pitGame(s) {
    const d = { easy: [0.34, 1.5], mid: [0.26, 1.25], hard: [0.2, 1.05] }[this.g.band].slice();
    d[0] += 0.035 * this.team('rekawice');
    const pin = el('div.pin'), zone = el('div.zone'), zp = el('div.zone.p'), dots = el('div.dots', { html: '<i></i><i></i><i></i>' });
    const box = el('div.mini', null, el('h3', null, 'Pit stop!'), el('div.trk', null, zone, zp, pin), dots);
    const btn = el('button.btn', { type: 'button' }, 'Teraz');
    box.append(btn);
    add(box);
    const R = rng(this.args.seed + s + this.pits.length * 7);
    const G = (this.pg = { t0: this.t, hit: 0, miss: 0, pin, ph: 0, z: 0.5, w: d[0], per: d[1] });
    const newZone = () => { G.z = 0.2 + R() * 0.6; zone.style.cssText = `left:${(G.z - G.w / 2) * 100}%;width:${G.w * 100}%`; zp.style.cssText = `left:${(G.z - G.w * 0.16) * 100}%;width:${G.w * 32}%`; };
    newZone();
    const st = this.st[s];
    this.my.r = Math.atan2(st.x - this.my.x, st.z - this.my.z);
    this.miniTap = () => {
      if (!this.pg) return;
      const e = Math.abs(G.x - G.z);
      if (e < G.w / 2 + 0.015) {
        dots.children[G.hit].className = 'on';
        G.hit++; G.perf = (G.perf || 0) + (e < G.w * 0.2 ? 1 : 0);
        A.play('pit');
        this.g.parts.sparkle(st.x, 1.2, st.z, 8);
        if (G.hit === 3) {
          const t = this.t - G.t0;
          this.pg = null; this.miniTap = null;
          box.remove();
          this.ask('pit', { s, t: +t.toFixed(2), q: !G.miss && (G.perf >= 2 || t < 2.6) });
          this.my.busy = false;
        } else newZone();
      } else { G.miss++; A.play('bad'); box.animate([{ transform: 'translateX(-50%)' }, { transform: 'translateX(calc(-50% - 9px))' }, { transform: 'translateX(calc(-50% + 9px))' }, { transform: 'translateX(-50%)' }], 200); }
    };
    btn.addEventListener('pointerdown', (e) => { e.preventDefault(); A.unlock(); this.miniTap?.(); });
  }

  // ------------------------------------------------------------ klatka
  update(dt) {
    const g = this.g;
    if (!this.live) { this.follow(dt); this.heroes(dt); return; }
    if (this.phase === 'pack' || this.phase === 'board') {
      this.walk(dt);
      this.time -= dt * (this.phase === 'pack' && !this.reading ? 1 : 0);
      this.clock.textContent = fmt(this.time);
      this.clockBox.classList.toggle('low', this.time < 20);
      if (this.time <= 0 && !this.late) { this.late = true; radio(BOSS, 'Okno startowe minęło! Zabraknie wam 20 sekund w domu.', { alarm: true, t: 4 }); A.play('bad'); }
      this.context();
      this.follow(dt);
    } else this.cine(dt);
    this.lerpPeer(dt);
    for (const p of this.pl) if (p.seat !== undefined) this.sit(p, dt);
    this.heroes(dt);
    this.bum(dt);
    this.npcs.forEach((n) => n.update(dt));
    if (this.pg) { const G = this.pg; G.ph += (dt * 2) / G.per; const k = G.ph % 2; G.x = k < 1 ? k : 2 - k; G.pin.style.left = G.x * 100 + '%'; }
    for (const s of this.st) if (s.item >= 0 && s.m) { s.m.position.y = 0.86 + Math.abs(Math.sin(this.t * 9)) * 0.05; s.m.rotation.y += dt * 2.4; }
    this.stands.forEach((s, i) => {
      if (!s.on) return;
      const hot = this.ctx?.i === i;
      s.m.scale.setScalar(damp(s.m.scale.x, hot ? 1.22 : 1, 10, dt));
      s.m.rotation.y += dt * (hot ? 1.8 : 0);
    });
    this.fly = this.fly.filter((f) => {
      f.t += dt;
      const k = clamp(f.t / 0.85, 0, 1);
      f.m.position.lerpVectors(f.a, f.b, smooth(k)); f.m.position.y += Math.sin(k * Math.PI) * 1.9;
      f.m.rotation.y += dt * 5; f.m.scale.setScalar(0.9 - 0.35 * k);
      if (k < 1) return true;
      this.scene.remove(f.m); this.sackT = 0.5; A.play('jingle', 0.7); g.parts.sparkle(f.b.x, 1.3, f.b.z, 8);
      return false;
    });
    if (this.sackT > 0) { this.sackT -= dt; const q = Math.sin(this.sackT * 20) * this.sackT * 0.3; this.sack.scale.set(0.85 + q, 0.85 - q, 0.85 + q); }
    this.open = damp(this.open, this.phase === 'pack' ? 0 : 1, 1.6, dt);
    for (const d of this.doors) d.leaf.position.x = d.x - d.s * this.open * 1.9;
    this.sky.tick(dt);
    this.snow.update(dt, g.cam, g.uScale);
    if (this.mark.visible) { this.mark.position.set(3.05, 0.06, -0.9); this.mark.tick(this.t); }
  }
  context() {
    const p = this.my;
    let c = null;
    if (p.busy) c = null;
    else if (this.phase === 'board') {
      if (!this.boarded && this.dist(p, 4.5, -1.1) < 2.35) c = { icon: 'seat', label: this.pl.some((q) => q.seat === 0) ? 'Na śnieżki' : 'Za kierownicę', fn: () => this.ask('board', {}) };
    } else if ((p.ci ?? -1) >= 0) {
      const s = this.st.findIndex((q) => this.dist(p, q.x, q.z) < 1.75);
      if (s >= 0) c = this.st[s].item < 0 ? { icon: 'gift', label: 'Pakuj', fn: () => this.ask('table', { s }) } : null;
      const free = this.st.filter((q) => q.item < 0).sort((a, b) => this.dist(p, a.x, a.z) - this.dist(p, b.x, b.z))[0];
      this.mark.visible = !!free && s < 0;
      if (free) this.mark.position.set(free.x, 0.06, free.z + 1.1);
    } else {
      let bd = 1.45, bi = -1;
      this.stands.forEach((s, i) => { const q = this.dist(p, s.x, s.z); if (s.on && q < bd) { bd = q; bi = i; } });
      if (bi >= 0) c = { i: bi, icon: 'hand', label: 'Weź', fn: () => this.ask('take', { i: bi }) };
      if (this.phase === 'pack') this.mark.visible = false;
    }
    this.ctx = c;
    this.act.show(!!c);
    if (c) this.act.set(c.icon, c.label);
    if (this.mark.visible && this.phase === 'pack') this.mark.tick(this.t);
  }
  cine(dt) {
    const c = this.g.cam, s = this.sl.position, T = this.t - this.lt0;
    if (!this.c0) this.c0 = { p: c.position.clone(), q: new V3(this.cf.x, 0.4, this.cf.z - 0.5), x: s.x, z: s.z };
    // najpierw ujecie z przodu: oboje siedza w saniach, dopiero potem kamera staje za nimi
    const k1 = smooth(clamp(T / 0.8, 0, 1)), k = smooth(clamp((T - 1.9) / 1.2, 0, 1)), z0 = this.c0;
    const fp = new V3(z0.x + 1.75, 1.7, z0.z - 3.5), fq = new V3(z0.x, 1.0, z0.z);
    if (this.phase === 'go') {
      this.goT += dt;
      const v = Math.min(26, this.goT * 22);
      s.z -= v * dt;
      s.y = 0.02 + Math.max(0, -s.z - 7) * 0.12;
      this.sl.rotation.x = clamp(this.goT * 0.5, 0, 0.16);
      this.sl.flap.rotation.x = -0.5;
      for (let i = 0; i < 2; i++) this.g.parts.emit(s.x + (i ? 0.64 : -0.64), s.y + 0.1, s.z + 1.5, { vx: (Math.random() - 0.5) * 2, vy: 1 + Math.random(), vz: 3, size: 0.35, grow: 1, life: 0.5, a: 0.8, kind: 0 });
    }
    const tz = this.phase === 'go' ? s.z * 0.55 + 4.4 : 4.4;
    const p = new V3(4.5 + Math.sin(this.t * 0.6) * 0.1, 2.75, tz), q = new V3(4.5, 1.95, -5 + Math.min(0, s.z + 2));
    c.position.lerpVectors(z0.p, fp, k1).lerp(p, k);
    c.lookAt(new V3().lerpVectors(z0.q, fq, k1).lerp(q, k));
    if (this.arm && !this.reacted && (takeTaps().length || this.keyTap)) this.react(this.outT ? Math.max(60, Math.round(performance.now() - this.outT)) : -1);
  }
  dispose() { onKey('KeyE', null); onKey('Space', null); onKey('KeyF', null); onKey('KeyJ', null); this.snow.dispose(); super.dispose(); cover(false); }
}
