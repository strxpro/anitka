// Sklep Mikolaja: wnetrze, do ktorego wchodzi sie z miasteczka. Manekin i gabloty pokazuja towar,
// a przy kazdej otwiera sie przymierzalnia. Kazde kupuje u siebie, ale w sklepie jestescie razem.
import * as THREE from 'three';
import * as A from '../audio.js';
import { V3, prop, geo, instanced, rng, glowAt, wrapPi } from '../assets.js';
import { Hero, Npc, SKINS } from '../character.js';
import { marker } from '../fx.js';
import { onKey } from '../input.js';
import { RoomScene } from './base.js';
import { add, el, actButton, big, radio } from '../ui.js';
import { hide } from '../listy.js';
import { openShop, purse, kit, HEAD, PAINT } from '../sklep.js';
import { bag, owns, upLvl } from '../profil.js';

// DF: podloga i boczne sciany ciagna sie pod kamere, zeby na wysokim ekranie nie bylo widac pustki
const W = 12, D = 8.4, DF = D + 5.6, H = 4.2, PI = Math.PI;
const STANDS = [
  { k: 'stroje', name: 'Stroje', label: 'Przymierz', x: -3.3, z: -2.0, c: 0xff6fa8 },
  { k: 'dodatki', name: 'Czapki i skrzydła', label: 'Oglądaj', x: -0.6, z: -2.75, c: 0xffc94d },
  { k: 'sprzet', name: 'Laski', label: 'Oglądaj', x: 1.5, z: -2.75, c: 0xff8095 },
  { k: 'sprzet', name: 'Lakier na sanie', label: 'Oglądaj', x: -3.9, z: 1.35, c: 0x8fd3f0, big: true },
  { k: 'ulepszenia', name: 'Ulepszenia', label: 'Ulepsz', x: 4.0, z: -1.2, c: 0x5fd08a, desk: true },
];
const SAY = ['Witajcie! Przymiarka nic nie kosztuje.', 'Monety schodzą dopiero po „Kup”.', 'Korona? Dla najlepszych kierowców sań.', 'Ulepszenia zostają na zawsze. Polecam buty!', 'Złoty lakier widać z księżyca.', 'Dziś wszystko świeże, prosto z fabryki.'];
const OUCH = ['Ała! Reklamacje składa się na piśmie!', 'Auć! Za to podniosę ceny! Żartuję.', 'Ej! Laski testujemy na skrzynkach!', 'Ajć! Klient nasz pan, ale bez przesady!'];

function tex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
/** podloga w szachownice z okraglym dywanem */
const floorTex = () => tex(1024, Math.round((1024 / W) * DF), (x, w, h) => {
  const k = w / W, rows = Math.ceil(DF);
  for (let i = 0; i < W; i++) for (let j = 0; j < rows; j++) { x.fillStyle = (i + j) % 2 ? '#ffe2ea' : '#fff4e8'; x.fillRect(i * k, j * k, k + 1, k + 1); }
  x.strokeStyle = 'rgba(140,35,80,.12)'; x.lineWidth = 2;
  for (let i = 0; i <= W; i++) { x.beginPath(); x.moveTo(i * k, 0); x.lineTo(i * k, h); x.stroke(); }
  for (let j = 0; j <= rows; j++) { x.beginPath(); x.moveTo(0, j * k); x.lineTo(w, j * k); x.stroke(); }
  // prog: pas przy wyjsciu, dalej podloga ciemnieje
  x.fillStyle = '#a81c30'; x.fillRect(0, (D - 0.14) * k, w, 0.14 * k);
  const fade = x.createLinearGradient(0, D * k, 0, h);
  fade.addColorStop(0, 'rgba(40,10,40,.18)'); fade.addColorStop(1, 'rgba(16,22,58,.9)');
  x.fillStyle = fade; x.fillRect(0, D * k, w, h - D * k);
  const cx = w / 2, cy = (D / 2 + 0.5) * k;
  [[2.15, '#b51e33'], [2.0, '#fff1e3'], [1.82, '#ff6fa8'], [1.2, '#fff1e3'], [1.05, '#ffc94d'], [0.92, '#d5263a']].forEach(([r, c]) => { x.fillStyle = c; x.beginPath(); x.arc(cx, cy, r * k, 0, 6.3); x.fill(); });
  x.fillStyle = '#fff1e3'; x.beginPath();
  for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283 - PI / 2, r = (i % 2 ? 0.3 : 0.68) * k; x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
  x.fill();
  const g = x.createRadialGradient(cx, (D / 2) * k, D * k * 0.3, cx, (D / 2) * k, w * 0.62);
  g.addColorStop(0, 'rgba(60,13,34,0)'); g.addColorStop(1, 'rgba(60,13,34,.34)');
  x.fillStyle = g; x.fillRect(0, 0, w, D * k);
});
/** sciana: boazeria, pasy jak na lasce i granatowy fryz pod lampki */
const wallTex = (len, sign) => tex(Math.round(len * 85), 358, (x, w, h) => {
  const k = h / H;
  for (let i = 0; i * 0.5 * k < w; i++) { x.fillStyle = i % 2 ? '#ffe3ec' : '#fff4e8'; x.fillRect(i * 0.5 * k, 0, 0.5 * k + 1, h); }
  x.fillStyle = '#232c5e'; x.fillRect(0, 0, w, 0.5 * k);
  x.fillStyle = '#ffc94d'; x.fillRect(0, 0.5 * k, w, 5);
  x.fillStyle = '#a81c30'; x.fillRect(0, h - 1.15 * k, w, 1.15 * k);
  x.strokeStyle = 'rgba(60,8,20,.35)'; x.lineWidth = 2;
  for (let i = 0; i * 0.4 * k < w; i++) { x.beginPath(); x.moveTo(i * 0.4 * k, h - 1.15 * k); x.lineTo(i * 0.4 * k, h); x.stroke(); }
  x.fillStyle = '#ffc94d'; x.fillRect(0, h - 1.15 * k - 6, w, 8);
  if (sign) {
    x.font = "italic 800 78px 'Barlow Condensed'"; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.lineWidth = 16; x.lineJoin = 'round'; x.strokeStyle = '#fff4e8'; x.strokeText(sign, w / 2, 1.2 * k);
    x.fillStyle = '#d5263a'; x.fillText(sign, w / 2, 1.2 * k);
  }
});
const fit = (name, size) => { const g = geo(name); if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox; return { s: size / Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z), b }; };
const own = (m) => { m.userData.own = true; return m; };

export class Shop extends RoomScene {
  static title() { return 'Sklep Mikołaja'; }
  static sub() { return 'Przymierzalnia'; }

  async load(onP) {
    const g = this.g, sc = this.scene, a = this.args, R = rng(203 + (a.at | 0) * 17), me = g.players[g.me];
    onP(0.2);
    this.makeHeroes();
    sc.background = new THREE.Color(0x10163a);
    this.bounds = [-W / 2 + 0.45, -D / 2 + 0.5, W / 2 - 0.45, D / 2 - 0.55];
    this.camBox = [-6.3, -2.7, 6.3, 0.3];
    const hemi = new THREE.HemisphereLight(0xfff0e0, 0x7a4a6e, 2.3), sun = new THREE.DirectionalLight(0xffe2c0, 1.7);
    sun.position.set(-3, 8, 6);
    sc.add(hemi, sun);

    // pokoj: podloga i trzy sciany (czwartej nie ma, stamtad patrzy kamera)
    this.tx = [floorTex(), wallTex(W, 'Sklep Mikołaja'), wallTex(DF)];
    const lam = (map) => new THREE.MeshLambertMaterial({ map });
    const floor = own(new THREE.Mesh(new THREE.PlaneGeometry(W, DF).rotateX(-PI / 2), lam(this.tx[0])));
    floor.position.z = (DF - D) / 2;
    const back = own(new THREE.Mesh(new THREE.PlaneGeometry(W, H), lam(this.tx[1])));
    back.position.set(0, H / 2, -D / 2);
    const sideM = lam(this.tx[2]);
    const left = own(new THREE.Mesh(new THREE.PlaneGeometry(DF, H), sideM)), right = new THREE.Mesh(left.geometry, sideM);
    left.position.set(-W / 2, H / 2, (DF - D) / 2); left.rotation.y = PI / 2;
    right.position.set(W / 2, H / 2, (DF - D) / 2); right.rotation.y = -PI / 2;
    sc.add(floor, back, left, right);
    const glow = [];
    for (let i = 0; i < 17; i++) glow.push([-W / 2 + 0.5 + i * ((W - 1) / 16), H - 0.62 + Math.sin(i * 1.4) * 0.07, -D / 2 + 0.12, [0xff6fa8, 0xffc94d, 0x8fd3f0, 0x5fd08a][i % 4]]);
    onP(0.4);

    // meble z prostych bryl
    const box = (w, h, d, color, x, y, z, solid) => { const m = own(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color }))); m.position.set(x, y, z); sc.add(m); if (solid) this.rects.push([x - w / 2, z - d / 2, x + w / 2, z + d / 2]); return m; };
    const cyl = (r, h, color, x, y, z, r2 = r) => { const m = own(new THREE.Mesh(new THREE.CylinderGeometry(r, r2, h, 28), new THREE.MeshLambertMaterial({ color }))); m.position.set(x, y, z); sc.add(m); return m; };
    // polki z prezentami na tylnej scianie i lada
    const gifts = { gift1: [], gift2: [], gift3: [], gift4: [], kula: [], piesek: [], kawiarka: [], panettone: [] }, names = Object.keys(gifts);
    for (const sx of [3.9]) for (const y of [1.55, 2.3, 3.05]) { box(3.3, 0.09, 0.46, 0xb5764a, sx, y, -D / 2 + 0.25); for (let i = 0; i < 6; i++) gifts[names[(R() * names.length) | 0]].push([sx - 1.4 + i * 0.56 + (R() - 0.5) * 0.1, y + 0.045, -D / 2 + 0.26, R() * 6, 0.85 + R() * 0.3]); }
    box(3.4, 0.95, 0.8, 0xa81c30, 4.0, 0.475, -2.25, true); box(3.6, 0.1, 0.96, 0xfff1e3, 4.0, 1.0, -2.25);
    box(0.5, 0.55, 0.5, 0x8a5436, 4.0, 0.275, -3.15, true);
    for (let i = 0; i < 3; i++) gifts[names[i]].push([2.9 + i * 0.45, 1.05, -2.2, i, 0.8]);
    // choinka w rogu i prezenty pod nia
    const tr = fit('choinka', 2.9), tree = prop('choinka');
    tree.scale.setScalar(tr.s); tree.position.set(-5.05, 0, -3.3);
    sc.add(tree); this.rects.push([-5.6, -3.9, -4.5, -2.75]);
    for (let i = 0; i < 5; i++) gifts['gift' + (1 + (i % 4))].push([-4.5 + Math.cos(i * 1.3) * 0.75, 0, -2.9 + Math.sin(i * 1.3) * 0.5 + 0.3, i * 1.1, 1 + (i % 2) * 0.25]);
    for (const [k, l] of Object.entries(gifts)) if (l.length) sc.add(instanced(k, l));
    onP(0.6);

    // gabloty: manekin w najdrozszym stroju, czapka, laski, sanie na obrotnicy
    this.stands = STANDS.map((S) => ({ ...S }));
    const [sSkin, sHat, sCane, sSl, sUp] = this.stands;
    const sk = SKINS[me.char], best = sk.reduce((b, s, i) => ((s.price || 0) >= (sk[b].price || 0) && !owns(`s:${me.char}:${i}`) ? i : b), 0);
    const hat = [...HEAD].reverse().find(([id]) => !owns(id))?.[0] || 'a_korona';
    for (const s of this.stands) {
      if (s.desk) continue;
      const r = s.big ? 1.35 : 0.62;
      cyl(r, 0.34, 0xfff1e3, s.x, 0.17, s.z, r * 1.08); cyl(r * 0.86, 0.06, s.c, s.x, 0.37, s.z);
      const q = r * (s.big ? 0.95 : 0.85);
      this.rects.push([s.x - q, s.z - q, s.x + q, s.z + q]);
      glow.push([s.x, 0.6, s.z + r, s.c], [s.x + r, 0.6, s.z, s.c], [s.x - r, 0.6, s.z, s.c]);
    }
    this.doll = new Hero(me.char, best, me.hair, { h: hat });
    this.doll.group.position.set(sSkin.x, 0.4, sSkin.z);
    this.doll.shadow.visible = false;
    this.doll.play('idle');
    sc.add(this.doll.group);
    this.spin = [];
    const show = (name, size, x, y, z, tilt = 0) => { const f = fit(name, size), m = prop(name), gp = new THREE.Group(); m.scale.setScalar(f.s); m.position.set(-((f.b.max.x + f.b.min.x) / 2) * f.s, -f.b.min.y * f.s, -((f.b.max.z + f.b.min.z) / 2) * f.s); m.rotation.z = tilt; gp.add(m); gp.position.set(x, y, z); gp.userData.y = y; sc.add(gp); this.spin.push(gp); return gp; };
    show(hat, 0.62, sHat.x, 0.75, sHat.z);
    show('a_skrzydla', 0.7, sHat.x + 1.02, 1.5, -D / 2 + 0.5);
    show('w_lizak', 1.15, sCane.x - 0.22, 0.45, sCane.z); show('w_mlot', 1.0, sCane.x + 0.26, 0.45, sCane.z + 0.1);
    const paint = Object.keys(PAINT).reverse().find((k) => !owns('sl:' + k)) || 'zloto';
    this.sleigh = kit.sleigh(paint);
    this.sleigh.scale.setScalar(0.42); this.sleigh.position.set(sSl.x, 0.4, sSl.z);
    sc.add(this.sleigh);
    // sprzedawca: elf na stolku za lada
    this.elf = new Npc('elf', 'green');
    this.elf.group.position.set(4.0, 0.55, -3.15);
    this.elf.play('idle');
    sc.add(this.elf.group);
    this.keeper = { n: this.elf, x: 4.0, z: -3.15, y: 0.55, r: 0, tall: 1.9, i: 0 };
    sUp.z = -1.35;
    sc.add(glowAt(glow));

    // wyjscie i start
    this.in = new V3(0, 0, D / 2 - 1.0);
    this.out = marker(0.55, 0x5fd08a);
    this.out.position.set(this.in.x, 0.06, this.in.z + 0.25);
    sc.add(this.out);
    this.pl.forEach((p, i) => this.put(i, this.pl.length > 1 ? (i ? 0.5 : -0.5) : 0, this.in.z - 0.9, PI));

    this.initSmash();
    this.floorSpots(2, { clear: 0.8, apart: 2.4, far: 2, R }).forEach(([x, z], i) => this.addBrk(i ? 'gift1' : 'skrzynia', x, z, { r: R() * 6, re: 60, s: i ? 1.3 : 0.9 }));
    this.floorSpots(9, { apart: 1.3, far: 1.4, skip: this.brk.map((b) => [b.x, b.z]), R }).forEach(([x, z], i, l) => (i === l.length - 1 && l.length > 3 ? this.coins.put(x, 3.3, z, 5) : this.coins.put(x, 0.32, z)));
    hide(this, 1);
    onP(1);
  }

  start(snap) {
    const g = this.g;
    g.lens(36, 64, 36);
    this.off.set(0, 9.2, 6.9);
    this.tags();
    this.pu = purse();
    this.act = actButton('', 'shop', 'Oglądaj', { onDown: () => this.ctx?.fn?.() });
    this.act.show(false);
    this.caneB = actButton('sm', 'cane', 'Laska', { onDown: () => this.swing() });
    this.jumpB = actButton('sm.jump', 'jump', 'Skok', { onDown: () => this.jump() });
    add(el('div.hud', null, this.pu, el('div.plate', null, 'Sklep Mikołaja')), g.menuButton(this), el('div.acts', null, this.caneB, el('div.duo', null, this.act, this.jumpB)));
    onKey('KeyF', (d) => d && this.swing()); onKey('KeyE', (d) => d && this.ctx?.fn?.()); onKey('Space', (d) => d && this.jump());
    for (const s of this.stands) g.labels.tag(s.name, () => (this.dist(this.my, s.x, s.z) < 4.6 ? new V3(s.x, s.desk ? 2.1 : s.big ? 1.9 : 2.5, s.desk ? -2.6 : s.z) : null), 'st');
    g.labels.tag('Wyjście', () => (this.dist(this.my, this.in.x, this.in.z) < 3.5 ? new V3(this.in.x, 1, this.in.z + 0.25) : null), 'npc');
    this.music();
    if (snap) return this.restore(snap);
    big('Sklep Mikołaja', 'przymiarka nic nie kosztuje', 1.6, '#ffc94d');
    this.after(1.5, () => { this.line(SAY[0]); this.elf.play('wave', { restart: true }); this.keeper.emoT = this.t + 2.2; });
    if (!bag.shopTip) this.after(4.2, () => { bag.shopTip = 1; radio('Elf Sprzedawca', 'Podejdź do gabloty i naciśnij „Oglądaj”. Dotknięta rzecz od razu ląduje na tobie, a monety schodzą dopiero po „Kup”.', { t: 6 }); });
  }
  music() { A.playMusic('shop', 0.7); }
  snapshot() { return { off: this.brk.filter((b) => !b.on).map((b) => b.i) }; }
  restore(s) { for (const i of s.off) { const b = this.brk[i]; if (b) { b.on = false; b.m.visible = false; } } }
  line(text, t = 2.8) { const it = this.g.labels.say(text, () => new V3(this.keeper.x, 2.3, this.keeper.z), t); it.n.classList.add('long'); }
  /** po zakupach: nowy wyglad u mnie i na drugim telefonie */
  restyle() {
    const g = this.g, me = g.players[g.me], p = this.my;
    try { localStorage.setItem('sm_profile', JSON.stringify({ name: me.name, char: me.char, skin: me.skin, hair: me.hair })); } catch { /* bez pamieci */ }
    g.sendWho();
    p.info = me; p.hero.apply(me); p.hero.popT = 0;
    this.boots = 1 + 0.07 * upLvl('buty');
    g.parts.sparkle(p.x, 1.2, p.z, 12);
  }
  onWho() { for (const p of this.pl) { const d = this.g.players[p.i]; if (d && !p.me) { p.info = d; p.hero.apply(d); p.hero.popT = 0; this.g.parts.sparkle(p.x, 1.2, p.z, 10); } } }
  browse(s) {
    if (this.panel) return;
    A.play('tap');
    this.panel = openShop(this.g, { tab: s.k, onChange: () => this.restyle(), onClose: () => { this.panel = null; } });
  }
  chat() {
    const k = this.keeper;
    if (this.t < (k.sayT || 0)) return;
    k.sayT = this.t + 2.4;
    this.line(SAY[1 + (k.i++ % (SAY.length - 1))]);
    A.play('tap');
    this.elf.play('wave', { restart: true }); k.emoT = this.t + 2;
  }
  hitList() { const l = super.hitList(), k = this.keeper; l.push({ id: 'k', x: k.x, z: k.z + 0.9 }); return l; }
  ouch(id, by) { this.ouchNpc(this.keeper, by, OUCH); }
  rq_go(_, by = 0) { if (!this.gone && !this.reading) { this.gone = true; this.g.goto('town', { map: this.args.home || 'miasto', at: this.args.at, by, veh: this.args.veh }, true); } }
  /** druga osoba wie, ze przymierzam: nie wyciagnie mnie ze sklepu w pol zakupu */
  extra() { return this.panel ? { pn: 1 } : null; }

  update(dt) {
    const g = this.g, p = this.my, k = this.keeper, t = this.t;
    if (this.live) {
      this.walk(dt);
      this.lerpPeer(dt);
      this.ui();
    }
    this.heroes(dt);
    this.bum(dt);
    // towar sie kreci, manekin pozuje, elf patrzy na najblizsza osobe
    this.spin.forEach((m, i) => { m.rotation.y += dt * (0.9 + i * 0.13); m.position.y = m.userData.y + Math.sin(t * 1.7 + i * 1.9) * 0.05; });
    this.sleigh.rotation.y += dt * 0.5;
    this.doll.group.rotation.y = Math.sin(t * 0.45) * 0.7;
    if ((this.poseT || 0) < t) { this.poseT = t + 5 + Math.random() * 4; const c = ['wave', 'cheer', 'spin', 'heart'][(Math.random() * 4) | 0]; this.doll.play(c, { restart: true }); this.after(2.2, () => this.doll.play('idle')); }
    this.doll.update(dt);
    const near = this.pl.reduce((a, q) => (this.dist(q, k.x, k.z) < this.dist(a, k.x, k.z) ? q : a));
    k.r += wrapPi(Math.atan2(near.x - k.x, near.z - k.z) - k.r) * Math.min(1, dt * 4);
    this.elf.group.rotation.y = k.r;
    this.elf.group.position.y = k.y + this.hopNpc(k, dt);
    if (k.emoT && t > k.emoT) { k.emoT = 0; this.elf.play('idle'); }
    this.elf.update(dt);
    this.out.tick(t);
    if (Math.random() < dt * 2.5) { const s = this.stands[(Math.random() * 4) | 0]; g.parts.sparkle(s.x + (Math.random() - 0.5), 1 + Math.random() * 1.2, s.z + (Math.random() - 0.5) * 0.6, 1, 0xfff1e3); }
    this.follow(dt);
  }
  ui() {
    const p = this.my;
    let c = null;
    if (!p.busy && !p.rd && !this.panel) {
      const s = this.stands.filter((q) => this.dist(p, q.x, q.z) < (q.big ? 2.3 : q.desk ? 1.5 : 1.7)).sort((a, b) => this.dist(p, a.x, a.z) - this.dist(p, b.x, b.z))[0];
      if (s) c = { icon: s.desk ? 'up' : 'shop', label: s.label, hot: true, fn: () => this.browse(s) };
      else if (this.dist(p, this.keeper.x, this.keeper.z + 1.9) < 2) c = { icon: 'talk', label: 'Pogadaj', fn: () => this.chat() };
      else if (this.dist(p, this.in.x, this.in.z + 0.25) < 1) c = { icon: 'door', label: 'Wyjdź', fn: () => this.pass({ k: 'out' }) };
    }
    this.ctx = c;
    this.act.show(!!c);
    if (c) this.act.set(c.icon, c.label, c.hot ? 'hot' : '');
  }
  dispose() {
    for (const k of ['KeyF', 'KeyE', 'Space']) onKey(k, null);
    this.pu?.off();
    this.panel?.();
    for (const t of this.tx || []) t.dispose();
    super.dispose();
  }
}
