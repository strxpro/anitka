import './style.css';
import * as THREE from 'three';
import * as A from './audio.js';
import { Net } from './net.js';
import { initInput, releaseStick, takeTaps } from './input.js';
import { loadLibs, glowUniforms, clamp } from './assets.js';
import { Hero, Npc, Beast } from './character.js';
import { Particles } from './fx.js';
import { Labels, Loading, clearUI, add, el, button, wait, ICON, confirmBox, cover, toast } from './ui.js';
import { emoButton } from './emotki.js';
import { profile } from './profil.js';
import { hers, collection } from './listy.js';
import { levelOf } from './poziomy.js';
import { Lobby } from './scenes/lobby.js';
import { Warehouse } from './scenes/warehouse.js';
import { Flight } from './scenes/flight.js';
import { House } from './scenes/house.js';
import { Finale } from './scenes/finale.js';
import { Town, MAPS } from './scenes/town.js';
import { Coast } from './scenes/coast.js';
import { Visit } from './scenes/visit.js';
import { Factory } from './scenes/factory.js';
import { Shop } from './scenes/shop.js';
const SCENES = { lobby: Lobby, warehouse: Warehouse, flight: Flight, house: House, finale: Finale, town: Town, visit: Visit, factory: Factory, shop: Shop };
export const DIFF = {
  easy: { name: 'Łatwy', band: 'easy', list: 5, split: false, depot: 170, time: 240, gifts: 4, lives: 3, every: [44, 60], noise: 0.6, dog: false, look: 1, obst: 0.55, coin: 0.8, fog: 1, wind: 0, biome: 'zima', mods: [] },
  mid: { name: 'Średni', band: 'mid', list: 6, split: true, depot: 150, time: 180, gifts: 5, lives: 3, every: [26, 38], noise: 1, dog: true, look: 2, obst: 0.8, coin: 1, fog: 1, wind: 0, biome: 'zima', mods: [] },
  hard: { name: 'Trudny', band: 'hard', list: 8, split: true, depot: 150, time: 120, gifts: 5, lives: 2, every: [15, 24], noise: 1.25, dog: true, look: 2, obst: 1, coin: 1.4, fog: 1, wind: 0, biome: 'zima', mods: [] },
};
export const ROUTE = { short: ['dom3'], long: ['dom1', 'dom2', 'dom3'] };

class Game {
  constructor() {
    const canvas = document.getElementById('gl');
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setClearColor(0x141a38);
    this.renderer.localClippingEnabled = true;
    this.cam = new THREE.PerspectiveCamera(50, 1, 0.1, 900);
    this.parts = new Particles();
    this.labels = new Labels();
    this.net = new Net();
    this.players = [null, null];
    this.cfg = { diff: 'mid', mode: 'short' };
    this.n = 0;
    this.t = 0;
    this.speed = 1;
    this.dpr = Math.min(2, devicePixelRatio || 1);
    this.slow = 0;
    addEventListener('resize', () => this.resize());
    this.resize();
    this.wire();
    this.guardBack();
  }
  get me() { return this.net.host ? 0 : 1; }
  get other() { return 1 - this.me; }
  get solo() { return this.net.solo; }
  /** poziom trudnosci: w nieskonczonych nocach wynika z numeru nocy */
  get diff() { const l = this.cur?.args?.lvl; return l ? levelOf(l) : DIFF[this.cfg.diff]; }
  get band() { return this.diff.band; }
  get mate() { return this.players[this.other]?.name || 'druga osoba'; }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.w = w; this.h = h;
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(w, h, false);
    this.cam.aspect = w / h;
    this.lens(this.hf || 32, this.vMax || 66, this.vMin || 34);
    this.scene?.resize?.();
  }
  /** dobiera kat widzenia tak, by w pionie i w poziomie bylo widac podobna szerokosc */
  lens(hf, vMax = 66, vMin = 34) {
    this.hf = hf; this.vMax = vMax; this.vMin = vMin;
    const v = 2 * Math.atan(Math.tan((hf * Math.PI) / 360) / this.cam.aspect) * (180 / Math.PI);
    this.cam.fov = clamp(v, vMin, vMax);
    this.cam.updateProjectionMatrix();
  }
  /** przesuwa srodek kadru nad panel interfejsu */
  frame(dx = 0, dy = 0) {
    if (dx || dy) this.cam.setViewOffset(this.w, this.h, dx, dy, this.w, this.h); else this.cam.clearViewOffset();
  }
  get uScale() { return (this.h * this.dpr) / (2 * Math.tan((this.cam.fov * Math.PI) / 360)); }

  // ------------------------------------------------------------ siec
  wire() {
    const n = this.net;
    n.onOpen = () => { n.send('hi', { host: n.host, n: this.n, at: this.scene?.name }); this.sendWho(); };
    n.on('hi', (d) => {
      this.sendWho();
      if (n.host) {
        n.send('cfg', this.cfg);
        if (this.cur && this.cur.name !== 'lobby') n.send('scene', this.cur);
      } else if (d.host && d.at === 'lobby' && this.scene && this.scene.name !== 'lobby') this.toLobby();
    });
    n.on('who', (d) => { this.players[this.other] = d; this.scene?.onWho?.(); });
    n.on('cfg', (d) => { this.cfg = d; this.scene?.onWho?.(); });
    n.on('scene', (d) => { if (this.n !== d.n) this.enter(d); });
    n.on('ready', (d) => {
      if (d !== this.n) return;
      this.peerReady = d;
      if (this.started) { const s = this.scene, snap = s?.snapshot?.(); if (snap && s.coins) snap.$c = s.coins.state(); n.send('go', { n: this.n, snap }); } else this.tryGo?.();
    });
    n.on('go', (d) => { if (d.n === this.n && !this.started) this.gotGo?.(d.snap); });
    n.on('p', (d) => { if (this.started) this.scene?.onPeer?.(d); });
    n.on('w', (d) => { if (this.started) this.scene?.onWorld?.(d); });
    // co przyjdzie, zanim scena ruszy u mnie (np. po odswiezeniu strony), czeka na swoja kolej
    const run = (fn) => { const s = this.scene; if (!s || !this.started) return; if (s.live) fn(s); else (s.queue ||= []).push(fn); };
    n.on('ev', ({ k, d }) => run((s) => s['on_' + k]?.(d)));
    n.on('rq', ({ k, d }) => run((s) => s['rq_' + k]?.(d, 1)));
    n.on('menu', (d) => { if (d === 'lobby') this.toLobby(); else if (d === 'pause' || d === 'resume') this.hold('menu', d === 'pause', `${this.mate}: pauza`); });
    n.onPresence = (here) => {
      this.scene?.onPresence?.(here);
      if (this.scene && this.scene.name !== 'lobby') this.hold('lost', !here, `Czekamy na sygnał: ${this.mate}`);
    };
    n.onStatus = (s) => this.scene?.onStatus?.(s);
  }
  /** moj wyglad i ulepszenia ida na drugi telefon razem z profilem */
  sendWho() {
    const p = this.players[this.me];
    if (!p) return;
    Object.assign(p, profile());
    if (!this.solo) this.net.send('who', p);
  }

  // ------------------------------------------------------------ pauza
  hold(why, on, text) {
    this.holds ||= new Map();
    if (on) this.holds.set(why, text); else this.holds.delete(why);
    this.paused = this.holds.size > 0;
    this.holdN?.remove();
    this.holdN = null;
    if (!this.paused) return;
    const mine = this.holds.has('mine'), town = this.cur?.args?.home && this.cur.name !== 'town';
    this.holdN = el('div.modal', null, el('div.card', null, el('h2', null, 'Pauza'),
      mine ? null : el('p', null, [...this.holds.values()][0]),
      mine ? button('btn', 'Gramy dalej', () => { this.net.send('menu', 'resume'); this.hold('mine', false); }) : null,
      button('btn.alt', A.isMuted() ? 'Włącz dźwięk' : 'Wycisz dźwięk', (b) => { A.setMuted(!A.isMuted()); b.lastChild.textContent = A.isMuted() ? 'Włącz dźwięk' : 'Wycisz dźwięk'; }),
      mine && hers(this) ? button('btn.alt', 'Moje listy', () => collection(() => this.scene?.music?.())) : null,
      town && this.net.host ? button('btn.alt', 'Wróć do miasteczka', () => this.goto('town', { map: this.cur.args.home, at: this.cur.args.at, veh: this.cur.args.veh }, true)) : null,
      button('btn.alt', 'Wróć do lobby', () => confirmBox('Do lobby?', 'Ta rozgrywka skończy się dla was obojga.', 'Gramy dalej', 'Wychodzimy', () => { this.net.send('menu', 'lobby'); this.toLobby(); }))));
    add(this.holdN);
    releaseStick();
  }
  pause() { if (this.holds?.has('mine') || !this.scene || this.scene.name === 'lobby' || !this.started) return; this.net.send('menu', 'pause'); this.hold('mine', true); }
  /** prawy gorny rog: emotki (tam, gdzie sie chodzi) i pauza */
  menuButton(s) {
    const emo = s?.emote ? (s.emoB = emoButton(s)) : null;
    return el('div.topr', null, emo, el('button.ico', { type: 'button', 'aria-label': 'Pauza', html: ICON.menu, onclick: () => { A.unlock(); A.play('tap'); this.pause(); } }));
  }
  /** gest "wstecz" w przegladarce nie wyrzuca z gry: w trakcie gry wlacza pauze, w pokoju pyta */
  guardBack() {
    const push = () => { try { if (history.state?.sm !== 1) history.pushState({ sm: 1 }, ''); } catch { /* bez historii */ } };
    try { history.replaceState({ sm: 0 }, ''); } catch { return; }
    push();
    // przegladarki licza tylko wpisy dodane po dotknieciu ekranu
    addEventListener('pointerdown', push, { capture: true });
    addEventListener('popstate', () => {
      try { history.pushState({ sm: 1 }, ''); } catch { /* bez historii */ }
      if (this.scene?.name === 'lobby') this.scene.onBack?.(); else this.pause();
    });
  }

  // ------------------------------------------------------------ sceny
  /** tylko host: zmiana sceny na obu telefonach */
  goto(name, args = {}, quick = false) {
    const m = { n: Date.now(), name, args, quick };
    this.net.send('scene', m);
    return this.enter(m);
  }
  toLobby() { this.holds?.clear(); this.paused = false; return this.enter({ n: 0, name: 'lobby', args: {} }); }
  async enter(m) {
    this.cur = m;
    this.n = m.n;
    this.started = false;
    this.holds?.clear(); this.paused = false;
    this.reading = false;
    releaseStick();
    // wybrzeze to tez "miasteczko", tylko z wlasna scena: ulice na zboczu zamiast okraglego placu
    const C = m.name === 'town' && MAPS[m.args.map]?.coast ? Coast : SCENES[m.name], lobby = m.name === 'lobby', quick = !!m.quick && !lobby;
    this.labels.clear();
    clearUI();
    // drzwi w miasteczku: zamiast ekranu ladowania krotkie sciemnienie
    const ld = lobby || quick ? null : new Loading(C.title(this, m.args), C.sub(this, m.args));
    if (quick) { cover(true, true); A.play('door'); } else cover(false);
    A.stopMusic(); A.wind(0); A.motor(0);
    const t0 = performance.now();
    if (ld) await wait(380); else if (quick) await wait(190);
    this.scene?.dispose();
    this.scene = null;
    this.parts.clear();
    this.frame();
    const s = new C(this, m.args);
    s.name = m.name;
    await s.load((p) => ld?.set(Math.floor(p * 4)));
    if (this.cur !== m) return s.dispose();
    s.scene.add(this.parts.points);
    this.scene = s;
    s.resize?.();
    this.renderer.compile(s.scene, this.cam);
    await wait(Math.max(0, 1300 - (performance.now() - t0)) * (ld ? 1 : 0));
    let snap;
    if (!lobby && !this.solo) {
      ld?.set(4);
      ld?.note(`Na polach startowych: czekamy, aż ${this.mate} będzie na miejscu.`);
      snap = await new Promise((res) => {
        const once = (v) => { clearInterval(this.poke); this.tryGo = this.gotGo = null; res(v); };
        if (this.net.host) {
          this.tryGo = () => { if (this.peerReady === m.n) { this.net.send('go', { n: m.n }); once(); } };
          this.tryGo();
        } else {
          this.gotGo = once;
          this.net.send('ready', m.n);
          clearInterval(this.poke);
          this.poke = setInterval(() => this.net.send('ready', m.n), 900);
        }
      });
      if (this.cur !== m) return;
    }
    this.started = true;
    takeTaps();
    if (ld) await ld.go();
    if (this.cur !== m) return;
    s.start(snap);
    if (snap?.$c) s.coins?.restore(snap.$c);
    s.live = true;
    if (quick) cover(false, true);
    // drzwi otworzyla druga osoba: wiadomo, dlaczego nagle jestesmy gdzie indziej
    if (quick && !this.solo && m.args.by !== undefined && m.args.by !== this.me) toast(`${this.mate} otwiera drzwi`);
    for (const fn of s.queue || []) fn(s);
  }

  // ------------------------------------------------------------ petla
  run() {
    let last = performance.now(), fr = 0;
    const loop = (now) => {
      requestAnimationFrame(loop);
      const raw = (now - last) / 1000;
      last = now;
      const dt = Math.min(0.05, raw) * this.speed;
      this.adapt(raw);
      const s = this.scene;
      if (!s) return;
      this.t += dt;
      if (!this.paused) { for (let i = 0; i < (this.sub || 1); i++) s.tick(dt); this.parts.update(dt, this.uScale); }
      this.labels.update(dt, this.cam);
      // list zaslania caly ekran: swiat pod spodem rysuje sie rzadziej
      if (this.reading && ++fr % 4) return;
      glowUniforms.uT.value = this.t;
      glowUniforms.uScale.value = this.uScale;
      this.renderer.render(s.scene, this.cam);
      if (this.shot) { const f = this.shot; this.shot = null; f(this.renderer.domElement); }
    };
    requestAnimationFrame(loop);
  }
  /** jesli telefon nie wyrabia, troche mniejsza rozdzielczosc */
  adapt(raw) {
    if (raw > 0.2 || document.hidden || this.reading) return;
    this.slow = this.slow * 0.98 + (raw > 0.036 ? 1 : 0) * 0.02;
    if (this.slow > 0.6 && this.dpr > 1.15 && !this.noAdapt) { this.dpr = Math.max(1.1, this.dpr - 0.3); this.slow = 0; this.resize(); }
  }
  async awake() { try { this.lock = await navigator.wakeLock?.request('screen'); } catch { /* brak wsparcia: ekran moze przygasnac */ } }
}

async function boot() {
  initInput();
  // prosba do telefonu, zeby nie kasowal zapisanych listow, monet i postepow, gdy brakuje miejsca
  try { navigator.storage?.persist?.().catch(() => {}); } catch { /* starsza przegladarka */ }
  const g = new Game();
  window.__game = g;
  const ld = new Loading('Rozgrzewamy silnik', 'Scuderia Mikołaj');
  ld.node.style.animation = 'none';
  g.run();
  try {
    await Promise.all([loadLibs((p) => ld.set(Math.floor(p * 5))), document.fonts.load("600 20px 'Barlow Condensed'"), document.fonts.load("italic 800 20px 'Barlow Condensed'")]);
    await Promise.all([Hero.prepare(), Npc.prepare(), Beast.prepare()]);
  } catch (e) {
    console.error(e);
    ld.note('Nie udało się pobrać gry. Sprawdź internet i odśwież stronę.');
    return;
  }
  ld.node.remove();
  await g.enter({ n: 0, name: 'lobby', args: { boot: true } });
  add(ld.node);
  await ld.go();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && window.__game?.started) window.__game.awake(); });
boot();
