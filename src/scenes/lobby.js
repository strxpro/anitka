import * as THREE from 'three';
import * as A from '../audio.js';
import { V3, prop, rng, damp, litMaterial, paletteTexture, blob } from '../assets.js';
import { Hero, SKINS, HAIR, wearKey } from '../character.js';
import { Snow, skyDome, marker } from '../fx.js';
import { newCode } from '../net.js';
import { DIFF } from '../main.js';
import { Base } from './base.js';
import { add, clearUI, el, button, seg, ICON, confirmBox } from '../ui.js';
import { hers, mailButton } from '../listy.js';
import { owns, bag } from '../profil.js';
import { openShop, purse, PAINT, kit } from '../sklep.js';

const SAVE = 'sm_profile', LAST = 'sm_last';
const DEF = { Claudio: { name: 'Claudio', char: 'santa', skin: 0, hair: 0 }, Anitka: { name: 'Anitka', char: 'mrs', skin: 0, hair: 0 } };
/** miejsce na lawce w ukladzie san (postac w pozie siedzacej) */
export const SEAT = { y: 0.27, z: -0.2 };
const paints = new Map();
/** lakier san: kazdy kolor to osobny material */
export function sleighMatOf(k = 'roz') {
  const [, , a, b, c, d] = PAINT[k] || PAINT.roz;
  if (!paints.has(k)) paints.set(k, litMaterial(paletteTexture({ primary: a, secondary: b, accent: c, extra: d }), { rim: 0.8 }));
  return paints.get(k);
}
/** sanie w kolorze, ktory ktores z was kupilo (pierwszenstwo ma inny niz fabryczny roz) */
export const paintOf = (g) => [g.players[1], g.players[0]].map((p) => p?.sl).find((k) => k && k !== 'roz') || 'roz';
export function makeSleigh(k) {
  const mat = sleighMatOf(k), g = new THREE.Group(), b = prop('sleigh', mat), f = prop('flap', mat);
  f.position.set(0, 1.46, -1.47);
  g.add(b, f);
  g.flap = f; g.body = b;
  g.paint = (q) => { b.material = f.material = sleighMatOf(q); };
  return g;
}
kit.sleigh = makeSleigh;
/** zimowa polana: wspolna dla lobby i finalu */
export function glade(scene, seed = 4) {
  const R = rng(seed);
  const gr = new THREE.PlaneGeometry(120, 120, 60, 60).rotateX(-Math.PI / 2), p = gr.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), d = Math.max(0, Math.hypot(x, z) - 5);
    p.setY(i, Math.min(1, d / 9) * (Math.sin(x * 0.35) * Math.cos(z * 0.28) * 0.5 + 0.35) + Math.max(0, d - 14) * 0.075);
  }
  gr.computeVertexNormals();
  const ground = new THREE.Mesh(gr, new THREE.MeshLambertMaterial({ color: 0xe9eeff, flatShading: true }));
  ground.userData.own = true;
  scene.add(ground);
  const h = (x, z) => { const d = Math.max(0, Math.hypot(x, z) - 5); return Math.min(1, d / 9) * (Math.sin(x * 0.35) * Math.cos(z * 0.28) * 0.5 + 0.35) + Math.max(0, d - 14) * 0.075; };
  const set = (n, x, z, s = 1, r = 0) => { const m = prop(n); m.position.set(x, h(x, z) - 0.05, z); m.scale.setScalar(s); m.rotation.y = r; scene.add(m); return m; };
  for (let i = 0; i < 46; i++) {
    const a = R() * 6.28, d = 10 + R() * 22, x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (z > 3) continue;
    set(R() < 0.6 ? 'pine1' : 'pine2', x, z, 0.9 + R() * 0.7, R() * 6);
  }
  return { set, h };
}
export function nightLights(scene) {
  const hemi = new THREE.HemisphereLight(0xb9c8ff, 0x6a5a8e, 1.75), key = new THREE.DirectionalLight(0xffe3c4, 2.2), back = new THREE.DirectionalLight(0xff9ec4, 1.1);
  key.position.set(3, 6, 7); back.position.set(-5, 4, -6);
  scene.add(hemi, key, back);
  scene.fog = new THREE.Fog(0x34407c, 22, 62);
}

export class Lobby extends Base {
  static title() { return 'Lobby'; }
  static sub() { return ''; }
  async load() {
    const s = this.scene;
    this.sky = skyDome();
    s.add(this.sky);
    nightLights(s);
    const { set } = glade(s);
    set('houseA', -7.5, -11, 1.15, 0.5);
    set('houseC', 7.8, -13, 1.15, -0.5);
    set('lamp', 3.1, -1.6, 1);
    set('snowman', -3.4, -0.9, 1, 0.5);
    this.sl = makeSleigh(bag.eq.s);
    this.sl.position.set(0.2, 0, -2.6);
    this.sl.rotation.y = 0.62;
    s.add(this.sl);
    const sb = blob(4.4); sb.position.set(0.2, 0.03, -2.6); s.add(sb);
    const warm = new THREE.PointLight(0xffb066, 14, 9); warm.position.set(3.1, 2.6, -1.2); s.add(warm);
    this.snow = new Snow(700, [18, 12, 18], { size: 0.07, speed: 0.9 });
    s.add(this.snow.points);
    this.heroes = [null, null];
    this.spot = marker(0.55, 0xff6fa8);
    this.spot.visible = false;
    s.add(this.spot);
    this.cp = new V3(0, 1.5, 7);
  }
  start() {
    const g = this.g;
    g.lens(34, 58, 26);
    A.playMusic('lobby', 0.8);
    const saved = sessionStorage.getItem('sm_room'), q = new URLSearchParams(location.search).get('p');
    let pr = null;
    try { pr = JSON.parse(localStorage.getItem(SAVE)); } catch { /* pierwszy raz */ }
    if (pr?.name && DEF[pr.name]) g.players[g.me] = { ...DEF[pr.name], ...pr, ready: false };
    this.fix();
    if (g.net.room) { if (g.players[g.me]) g.players[g.me].ready = false; g.sendWho(); return this.room(); }
    g.sendWho();
    if (saved && g.players[g.me] && this.args.boot) {
      const r = JSON.parse(saved);
      return this.enter(r.code, r.host);
    }
    this.invite = /^[A-Za-z0-9]{4}$/.test(q || '') ? q.toUpperCase() : null;
    this.home();
  }
  /** zapisany stroj musi byc kupiony (np. po wyczyszczeniu danych) */
  fix() { const p = this.g.players[this.g.me]; if (p && !this.has(p.char, p.skin)) p.skin = 0; }
  has(char, i) { const k = SKINS[char][i]; return !!k && (!k.price || owns(`s:${char}:${i}`)); }
  save() { const p = this.g.players[this.g.me]; localStorage.setItem(SAVE, JSON.stringify({ name: p.name, char: p.char, skin: p.skin, hair: p.hair })); }
  /** po zakupie albo zmianie w sklepie */
  restyle() { this.save(); this.g.sendWho(); this.sl.paint(bag.eq.s); this.refresh(); if (this.view === 'room') this.refreshRoom(); }

  // ------------------------------------------------------------ ekran startowy
  topBar() {
    const g = this.g, me = g.players[g.me];
    this.pu?.off();
    const b = el('button.ico', { type: 'button', 'aria-label': 'Dźwięk', html: ICON[A.isMuted() ? 'mute' : 'snd'], onclick: () => { A.unlock(); A.setMuted(!A.isMuted()); b.innerHTML = ICON[A.isMuted() ? 'mute' : 'snd']; } });
    const shop = me ? el('button.ico.shopb', { type: 'button', 'aria-label': 'Sklep', onclick: () => { A.unlock(); A.play('tap'); openShop(g, { onChange: () => this.restyle() }); } }, el('i', { html: ICON.shop }), (this.pu = purse())) : null;
    return el('div.topr', null, shop, hers(g) ? mailButton() : null, b);
  }
  home(msg) {
    const g = this.g, me = g.players[g.me];
    this.view = 'home';
    clearUI();
    add(el('img.logo', { src: '/logo.png', alt: 'Scuderia Mikołaj' }), this.topBar());
    const pick = seg([['Claudio', 'Claudio'], ['Anitka', 'Anitka']], me?.name, (v) => {
      let old = null;
      try { old = JSON.parse(localStorage.getItem(SAVE)); } catch { /* brak */ }
      g.players[g.me] = old?.name === v ? { ...DEF[v], ...old } : { ...DEF[v] };
      this.fix(); this.save(); g.sendWho(); this.home();
      this.heroes[g.me]?.play('wave');
    });
    const sheet = el('div.sheet', null, el('div', null, el('div.lbl', { style: 'margin-bottom:6px' }, 'Kto gra na tym telefonie?'), pick));
    if (me) {
      let last = null;
      try { last = JSON.parse(localStorage.getItem(LAST)); } catch { /* brak */ }
      if (this.invite) sheet.append(button('btn', `Wsiadam: pokój ${this.invite}`, () => this.enter(this.invite, false)), button('btn.alt', 'Załóż własny pokój', () => this.enter(newCode(), true)));
      else {
        const inp = el('input.codein', { maxlength: 4, placeholder: 'KOD', 'aria-label': 'Kod pokoju', autocapitalize: 'characters', autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'go',
          oninput: () => { inp.value = inp.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (inp.value.length === 4) { inp.blur(); this.enter(inp.value, false); } } });
        if (last?.code && Date.now() - last.t < 3 * 3600e3) sheet.append(button('btn', `Wróć do pokoju ${last.code}`, () => this.enter(last.code, last.host)), button('btn.alt', 'Załóż nowy pokój', () => this.enter(newCode(), true)));
        else sheet.append(button('btn', 'Załóż pokój', () => this.enter(newCode(), true)));
        sheet.append(el('div.row', null, inp, button('btn.alt', 'Pogram solo', () => this.solo())));
      }
    }
    sheet.append(el('div.hint' + (msg ? '.err' : ''), null, msg || (me ? 'Kod wpisz, jeśli druga osoba już założyła pokój.' : 'Gra dla dwojga, na dwóch telefonach.')));
    const ios = /iPhone|iPad/.test(navigator.userAgent), app = navigator.standalone || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
    if (ios && !app && me) sheet.append(el('button.link', { type: 'button', onclick: () => this.install() }, 'Zainstaluj na ekranie iPhone’a'));
    add(sheet);
    this.refresh();
  }
  install() {
    const m = el('div.modal', { onclick: (e) => { if (e.target === m) m.remove(); } }, el('div.card', null, el('h2', null, 'Na pełny ekran'),
      el('p', null, '1. Otwórz tę stronę w Safari i dotknij Udostępnij.'), el('div', { html: ICON.share, style: 'width:44px;color:var(--pink)' }), el('p', null, '2. Wybierz „Do ekranu początkowego”.'), el('p', null, '3. Włącz grę z nowej ikony i wpisz kod pokoju.'),
      button('btn', 'Jasne', () => m.remove())));
    add(m);
  }
  solo() { this.g.net.leave(); this.g.players[0] = { ...(this.g.players[this.g.me] || DEF.Claudio) }; this.g.players[1] = null; this.training = true; this.g.sendWho(); this.room(); }

  enter(code, host) {
    const g = this.g, p = g.players[g.me];
    g.players = host ? [p, null] : [null, p];
    p.ready = false;
    this.training = false;
    sessionStorage.setItem('sm_room', JSON.stringify({ code, host }));
    localStorage.setItem(LAST, JSON.stringify({ code, host, t: Date.now() }));
    g.net.join(code, host);
    g.awake();
    this.room();
  }
  exit(msg) {
    const g = this.g, p = g.players[g.me];
    sessionStorage.removeItem('sm_room');
    if (msg) localStorage.removeItem(LAST);
    g.net.leave();
    g.players = [p, null];
    this.training = false;
    this.home(msg);
  }
  /** strzalka w rogu i gest "wstecz": najpierw pytanie, zeby nie wyrzucalo z pokoju przez przypadek */
  onBack() {
    if (this.view !== 'room' || document.querySelector('.modal.ask')) return;
    if (this.training || !this.here) return this.exit();
    confirmBox('Wyjść z pokoju?', `${this.g.mate} zostanie w pokoju ${this.g.net.room}. Możesz potem wrócić tym samym kodem.`, 'Zostaję', 'Wychodzę', () => this.exit());
  }
  onStatus(s) {
    if (s === 'full') this.exit('W tym pokoju są już dwie osoby. Sprawdź kod.');
    else if (this.view === 'room') { this.lost = s === 'lost'; this.refreshRoom(); }
  }
  onPresence(here) {
    if (!here) { if (this.g.players[this.g.other]) this.g.players[this.g.other].ready = false; } else A.play('radio');
    this.onWho();
  }
  onWho() {
    const g = this.g, o = g.players[g.other], me = g.players[g.me];
    // dwa telefony z tym samym imieniem: gosc bierze drugie
    if (o && me && o.name === me.name && !g.net.host && !this.fixing) {
      this.fixing = true;
      g.players[g.me] = { ...DEF[o.name === 'Claudio' ? 'Anitka' : 'Claudio'], ready: false };
      this.save(); g.sendWho();
      this.fixing = false;
    }
    this.refresh();
    if (this.view === 'room') this.refreshRoom();
  }

  // ------------------------------------------------------------ pokoj
  room() {
    this.view = 'room';
    clearUI();
    this.tab = 'look';
    this.sheet = el('div.sheet');
    this.hairs = el('div.hair', { style: 'position:absolute;right:14px;flex-direction:column;z-index:3' });
    add(this.sheet, this.hairs, el('div.topr', { style: 'right:auto;left:calc(12px + var(--sl))' }, el('button.ico', { type: 'button', 'aria-label': 'Wyjdź z pokoju', html: ICON.back, onclick: () => { A.play('back'); this.onBack(); } })), this.topBar());
    this.refreshRoom();
    this.refresh();
  }
  get here() { return this.g.solo || this.g.net.peerHere; }
  change(o) {
    const p = this.g.players[this.g.me];
    Object.assign(p, o, { ready: false });
    this.save(); this.g.sendWho();
    this.refresh(); this.refreshRoom();
    this.heroes[this.g.me]?.play('cheer');
    this.cheerT = 1.4;
  }
  refreshRoom() {
    const g = this.g, me = g.players[g.me], o = g.players[g.other], host = g.net.host, solo = this.training, s = this.sheet;
    s.replaceChildren();
    const here = this.here && (solo || o);
    if (!here) {
      s.append(el('div.code', null, el('b', { 'aria-label': 'Kod pokoju' }, g.net.room), button('btn.gold', 'Wyślij link', () => this.share(), 'share')),
        el('div.hint', null, this.lost ? 'Łączę z boksem…' : host ? 'Druga osoba otwiera link albo wpisuje ten kod.' : 'Szukam drugiej osoby w tym pokoju…'));
    }
    if (host) s.append(seg([['look', 'Strój'], ['night', 'Wyścig']], this.tab, (v) => { this.tab = v; this.refreshRoom(); this.refresh(); }));
    if (this.tab === 'night') {
      s.append(seg(Object.entries(DIFF).map(([k, d]) => [k, d.name]), g.cfg.diff, (v) => this.setCfg({ diff: v })),
        seg([['short', 'Krótka noc'], ['long', 'Cała noc']], g.cfg.mode, (v) => this.setCfg({ mode: v })),
        el('div.hint', { style: 'text-align:left;min-height:63px' }, this.cfgText()));
    } else {
      const mine = SKINS[me.char].map((k, i) => [k, i]).filter(([, i]) => this.has(me.char, i));
      s.append(seg([['santa', 'Mikołaj'], ['mrs', 'Mikołajowa']], me.char, (v) => this.change({ char: v, skin: 0 })),
        el('div.skins', null, mine.map(([k, i]) => {
          const a = '#' + (k.pal.primary || 'C9283C'), b = '#' + (k.pal.trim || 'FFF6EC'), c = '#' + (k.pal.secondary || '8E1B30');
          return el('button.skin', { type: 'button', 'aria-pressed': String(me.skin === i), onclick: () => { A.play('tap'); this.change({ skin: i }); } }, el('i', { style: `background:linear-gradient(100deg,${a} 0 58%,${b} 58% 72%,${c} 72%)` }), k.name);
        }), el('button.skin.more', { type: 'button', onclick: () => { A.play('tap'); openShop(g, { onChange: () => this.restyle() }); } }, el('i', { html: ICON.shop }), 'Więcej w sklepie')));
    }
    const fem = me.name === 'Anitka';
    if (host) {
      const ok = solo || (here && o?.ready), race = this.tab === 'night';
      const b = button('btn', solo || ok ? (race ? 'Zaczynamy' : 'Do miasteczka') : !here ? 'Czekamy na drugą osobę' : `${o.name} jeszcze się szykuje`, () => (race ? this.go() : this.town()));
      b.disabled = !ok;
      s.append(b);
      if (!race) s.append(el('div.hint', null, 'Miasteczko: questy, sklep, fabryka zabawek i nocne misje.'));
    } else {
      const b = button('btn' + (me.ready ? '.alt' : ''), me.ready ? `Gotow${fem ? 'a' : 'y'}! ${o?.name || 'Host'} startuje` : fem ? 'Jestem gotowa' : 'Jestem gotowy', () => { me.ready = !me.ready; if (me.ready) { A.play('ok'); this.heroes[g.me]?.play('cheer'); this.cheerT = 1.6; } g.sendWho(); this.refreshRoom(); this.refresh(); });
      b.disabled = !here;
      s.append(b);
    }
    this.hairs.replaceChildren();
    if (me.char === 'mrs' && this.tab === 'look') HAIR.forEach(([n, c], i) => this.hairs.append(el('button', { type: 'button', 'aria-label': 'Włosy: ' + n, 'aria-pressed': String(me.hair === i), style: `background:#${c}`, onclick: () => { A.play('tap'); this.change({ hair: i }); } })));
    requestAnimationFrame(() => this.resize());
  }
  setCfg(o) { Object.assign(this.g.cfg, o); this.g.net.send('cfg', this.g.cfg); this.refreshRoom(); }
  cfgText() {
    const d = DIFF[this.g.cfg.diff];
    return `${{ easy: 'Domownicy śpią jak susły, a lista prezentów jest wspólna.', mid: 'Każde z was widzi listę drugiej osoby: dyktujcie sobie. Hałas budzi.', hard: 'Czujni domownicy, pies na straży i tylko dwa życia.' }[this.g.cfg.diff]} ${d.time / 60} min na dom, ${this.g.cfg.mode === 'short' ? 'jeden dom' : 'trzy domy'}.`;
  }
  async share() {
    const url = `${location.origin}/?p=${this.g.net.room}`, b = this.sheet.querySelector('.code .btn');
    try {
      if (navigator.share) await navigator.share({ title: 'Scuderia Mikołaj', text: 'Sanie czekają. Wsiadasz?', url });
      else { await navigator.clipboard.writeText(url); b.lastChild.textContent = 'Skopiowano'; }
    } catch (e) { if (e.name !== 'AbortError') b.lastChild.textContent = 'Podaj kod'; }
  }
  go() {
    const g = this.g;
    g.goto('warehouse', { seed: (Math.random() * 1e9) | 0, route: g.cfg.mode === 'short' ? ['dom3'] : ['dom1', 'dom2', 'dom3'], stats: newStats(), cfg: g.cfg });
  }
  town() { this.g.goto('town', { map: 'miasto' }); }

  // ------------------------------------------------------------ postacie
  refresh() {
    const g = this.g;
    g.labels.clear();
    [0, 1].forEach((i) => {
      const p = g.players[i], show = p && (i === g.me || g.net.peerHere);
      if (!show) { this.heroes[i]?.group.removeFromParent(); this.heroes[i] = null; return; }
      if (!this.heroes[i]) {
        this.heroes[i] = Hero.of(p);
        this.scene.add(this.heroes[i].group);
        g.parts.poof(this.xOf(i), 0, 0.2);
        this.heroes[i].play(i === g.me ? 'idle' : 'wave');
        if (i !== g.me) this.waveT = 2.4;
      } else if (this.heroes[i].key !== wearKey(p)) {
        this.heroes[i].apply(p);
        g.parts.poof(this.xOf(i), 0, 0.2, 0xffd6e6);
        A.play('poof');
      }
      const h = this.heroes[i];
      if (this.view === 'room' && !this.training) g.labels.tag(p.name + (p.ready ? ' ✓' : ''), () => new V3(h.group.position.x, 2.12, 0), p.ready ? 'ok' : '');
    });
    this.spot.visible = this.view === 'room' && !this.training && !g.net.peerHere;
    this.resize();
  }
  xOf(i) { const two = this.view === 'room' && !this.training; return two ? (i === 0 ? -0.8 : 0.8) : 0; }
  resize() {
    const s = document.querySelector('.sheet');
    if (!s) return;
    const r = s.getBoundingClientRect(), wide = this.g.w > this.g.h && this.g.h < 520, g = this.g;
    if (wide) { g.frame(r.width / 2, 0); this.tz = 6.4; g.lens(40, 34, 20); } else {
      const free = g.h - s.offsetHeight;
      g.frame(0, s.offsetHeight / 2 - (this.view === 'home' ? free * 0.16 : free * 0.02));
      g.lens(34, 58, 26);
      // postacie maja zmiescic sie nad panelem
      const hWorld = this.view === 'home' ? 3.5 : 2.75, dist = (hWorld * (g.h / free)) / (2 * Math.tan((g.cam.fov * Math.PI) / 360));
      const wWorld = this.view === 'room' && !this.training ? 3.6 : 2.6, dw = wWorld / (2 * Math.tan((g.cam.fov * Math.PI) / 360) * g.cam.aspect);
      this.tz = Math.max(dist, dw, 4.4);
    }
    if (this.hairs) this.hairs.style.bottom = wide ? '20px' : s.offsetHeight + 22 + 'px';
    if (this.hairs) this.hairs.style.right = wide ? r.width + 14 + 'px' : '14px';
  }
  update(dt) {
    const g = this.g;
    this.heroes.forEach((h, i) => {
      if (!h) return;
      h.group.position.x = damp(h.group.position.x, this.xOf(i), 6, dt);
      h.group.rotation.y = -h.group.position.x * 0.22;
      h.update(dt);
    });
    if (this.cheerT > 0 && (this.cheerT -= dt) <= 0) this.heroes[g.me]?.play('idle');
    if (this.waveT > 0 && (this.waveT -= dt) <= 0) this.heroes[g.other]?.play('idle');
    this.spot.position.x = this.xOf(g.other);
    this.spot.tick(this.t);
    this.cp.z = damp(this.cp.z, this.tz || 7, 5, dt);
    g.cam.position.set(Math.sin(this.t * 0.22) * 0.35, 1.45 + this.cp.z * 0.06, this.cp.z);
    g.cam.lookAt(0, 1.05, 0);
    this.sky.tick(dt);
    this.snow.update(dt, g.cam, g.uScale);
  }
  dispose() { this.pu?.off(); this.snow.dispose(); super.dispose(); }
}
export const newStats = () => ({ gates: 0, gatesMax: 0, hits: 0, shots: 0, gifts: 0, giftsMax: 0, caught: 0, pit: null, react: null, saved: 0, cookies: 0, pets: 0, fails: 0, coins: 0 });
