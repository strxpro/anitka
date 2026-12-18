import * as THREE from 'three';
import * as A from '../audio.js';
import { V3, prop, smooth, blob } from '../assets.js';
import { Hero, Npc, Beast } from '../character.js';
import { Snow, skyDome } from '../fx.js';
import { Base } from './base.js';
import { glade, nightLights, makeSleigh, paintOf, newStats } from './lobby.js';
import { META } from './house.js';
import { bag, earn, save } from '../profil.js';
import { levelOf } from '../poziomy.js';
import { openLetter } from '../letter.js';
import { keep } from '../listy.js';
import { add, el, button, ICON, dec, fmt, big } from '../ui.js';

export class Finale extends Base {
  static title() { return 'Ceremonia'; }
  static sub(g, a) { return a.lvl ? 'Noc ' + a.lvl : 'Meta'; }
  async load(onP) {
    const g = this.g, s = this.scene;
    this.sky = skyDome();
    s.add(this.sky);
    nightLights(s);
    const { set } = glade(s, 9);
    set('houseC', -7.2, -9.5, 1.2, 0.5); set('houseA', 7.4, -10.5, 1.2, -0.5);
    set('lamp', -4.4, -1.8, 1.05); set('lamp', 4.4, -1.8, 1.05); set('snowman', 4.9, 0.4, 1, -0.5);
    onP(0.4);
    s.add(prop('podium'));
    const pb = blob(1); pb.scale.set(7.6, 1, 2.9); s.add(pb);
    this.cup = prop('trophy');
    this.cup.position.set(0, 0.98, 0.42); this.cup.scale.setScalar(0.85);
    s.add(this.cup);
    this.sl = makeSleigh(paintOf(g));
    this.sl.position.set(-4.3, 0, -4.6); this.sl.rotation.y = 0.75;
    const sb = blob(4.2); sb.position.set(-4.3, 0.03, -4.6);
    s.add(this.sl, sb);
    const list = g.players.slice(0, g.solo ? 1 : 2);
    this.heroes = list.map((p, i) => {
      const h = Hero.of(p);
      h.group.position.set(list.length > 1 ? (i ? 0.78 : -0.78) : 0, 1.0, list.length > 1 ? 0 : -0.25);
      h.play(i ? 'dance' : 'cheer');
      s.add(h.group);
      return h;
    });
    this.extra = [];
    const npc = (kind, style, x, y, z, r, a) => { const n = new Npc(kind, style); n.group.position.set(x, y, z); n.group.rotation.y = r; n.play(a); n.update(Math.random()); s.add(n.group); this.extra.push(n); };
    npc('elf', 'green', -2.45, 0.66, 0.1, 0.2, 'cheer'); npc('elf', 'yellow', 2.45, 0.48, 0.1, -0.2, 'dance');
    npc('elf', 'navy', 3.5, 0, 1.2, -0.7, 'cheer');
    const who = [...new Set(this.args.route.map((r) => META[r].resident))];
    who.forEach((k, i) => npc(k, undefined, -3.7 - i * 0.85, 0, 0.9 - i * 0.7, 0.7, i % 2 ? 'wave' : 'cheer'));
    this.dog = new Beast('dog');
    this.dog.group.position.set(1.75, 0.48, 0.25); this.dog.group.rotation.y = -0.3;
    this.dog.play('happy');
    s.add(this.dog.group);
    this.extra.push(this.dog);
    for (const [x, z, r] of [[-5.9, -2.7, 0.9], [-5.0, -2.0, 0.6]]) { const d = new Beast('reindeer'); d.group.position.set(x, 0, z); d.group.rotation.y = r; d.play('idle'); s.add(d.group, (() => { const b = blob(1.2); b.position.set(x, 0.03, z); return b; })()); this.extra.push(d); }
    const warm = new THREE.PointLight(0xffb066, 22, 11); warm.position.set(0, 3.4, 3.2); s.add(warm);
    this.snow = new Snow(700, [20, 13, 20], { size: 0.075, speed: 0.9 });
    s.add(this.snow.points);
    onP(1);
  }
  start() {
    const g = this.g;
    g.lens(38, 60, 30);
    A.playMusic('finale', 0.8);
    this.shots = 0;
    for (let i = 0; i < 7; i++) this.after(0.3 + i * 0.75, () => this.firework());
    this.after(0.6, () => g.parts.confetti(0, 2.6, 0.6, 60, 6));
    big('Mistrzowie nocy', null, 2.2, '#ffc94d');
    this.after(2.6, () => this.results());
  }
  firework() {
    const x = (Math.random() - 0.5) * 9, y = 6 + Math.random() * 3.5, z = -9 - Math.random() * 4, c = [0xff6fa8, 0xffc94d, 0xd5263a, 0x8fd3f0, 0xffffff][(this.shots++) % 5];
    A.play('firework');
    this.after(0.55, () => this.g.parts.burst(44, x, y, z, (i, n) => { const a = Math.acos(1 - (2 * (i + 0.5)) / n), b = i * 2.4, v = 5.5; return { vx: Math.sin(a) * Math.cos(b) * v, vy: Math.cos(a) * v, vz: Math.sin(a) * Math.sin(b) * v, g: 2.2, drag: 1.3, size: 0.42, life: 1.5 + Math.random() * 0.4, color: c, kind: 1 }; }));
  }
  results() {
    const g = this.g, s = this.args.stats, me = g.players[g.me], her = me.name === 'Anitka';
    const st = s.stars || [], max = st.length * 3, sum = st.reduce((a, b) => a + b, 0), a = this.args, host = g.net.host;
    const row = (a, b) => el('div', null, a, el('b', null, b));
    const bonus = Math.round((8 + sum * 7) * (g.diff.coin || 1)), won = sum > 0;
    if (!this.paid) {
      this.paid = true;
      earn(bonus);
      if (a.lvl && won && bag.night <= a.lvl) { bag.night = a.lvl + 1; save(); g.sendWho(); }
    }
    const lvl = a.lvl ? a.lvl + (won ? 1 : 0) : 0;
    const night = () => g.goto('warehouse', { seed: (Math.random() * 1e9) | 0, lvl, route: levelOf(lvl).route, stats: newStats(), home: a.home });
    const next = !a.home ? [button('btn.alt', 'Jeszcze jedna noc', () => { g.net.send('menu', 'lobby'); g.toLobby(); })]
      : host ? [el('div.row', null, button('btn', won ? `Noc ${lvl}` : 'Jeszcze raz', night), button('btn.alt', 'Miasteczko', () => g.goto('town', { map: a.home })))]
        : [el('div.hint', null, `${g.mate} wybiera, co dalej.`)];
    this.sheet = el('div.sheet', null,
      el('div', { style: 'display:flex;justify-content:space-between;align-items:center' }, el('h2', { style: 'font-size:34px' }, 'Wyniki'), el('div', { style: 'display:flex;align-items:center;gap:7px;font-size:27px', class: 'it' }, el('span', { html: ICON.star, style: 'width:32px' }), `${sum} / ${max}`)),
      el('div.res', { style: 'grid-template-columns:1fr 1fr' },
        row('Prezenty', `${s.gifts}/${s.giftsMax}`), row('Pierścienie', `${s.gates}/${s.gatesMax}`),
        row('Pit stop', s.pit ? dec(s.pit, 2) + ' s' : '–'), row('Refleks', s.react ? dec(s.react / 1000, 3) + ' s' : 'falstart'),
        row('Wpadki', String(s.caught)), row('Monety', '+' + ((s.coins || 0) + bonus))),
      her ? button('btn.gold', 'Masz list!', () => this.letter()) : g.solo ? button('btn.gold', 'Podgląd listu', () => this.letter()) : el('div.hint', { style: 'color:var(--cream);font-size:19px' }, this.wait = el('span', null, 'Anitka ma pocztę. Zerknij na jej minę.')),
      ...next);
    if (her || g.solo) { const b = this.sheet.querySelector('.btn.gold'); b.style.animation = 'beat 1.1s infinite'; A.play('jingle'); }
    add(this.sheet);
    this.frameIt();
  }
  async letter() {
    if (this.g.players[this.g.me]?.name === 'Anitka') keep(0);
    this.g.net.send('ev', { k: 'reading', d: 1 });
    this.close = await openLetter(document.getElementById('ui'), { onKiss: () => this.cast('kiss', {}), onDone: () => { A.playMusic('finale', 0.7); this.read = true; } });
  }
  on_reading() { if (this.wait) this.wait.textContent = 'Anitka otwiera list…'; }
  on_kiss() {
    A.play('perfect');
    if (this.wait) this.wait.textContent = 'Buziak od Anitki!';
    const h = this.heroes;
    h.forEach((x) => x.play('wave'));
    for (let i = 0; i < 5; i++) this.after(0.9 + i * 0.35, () => { this.g.parts.hearts((Math.random() - 0.5) * 1.4, 2.6, 0.5, 8); });
    this.after(3, () => h.forEach((x, i) => x.play(i ? 'dance' : 'cheer')));
    for (let i = 0; i < 5; i++) this.after(1 + i * 0.6, () => this.firework());
  }
  frameIt() { this.resize(); }
  resize() {
    const g = this.g, s = this.sheet?.isConnected ? this.sheet : null, wide = g.w > g.h && g.h < 520;
    if (wide) { g.frame(s ? s.getBoundingClientRect().width / 2 : 0, 0); g.lens(40, 36, 20); this.tz = 8.6; return; }
    const hs = s ? s.offsetHeight : 0, free = g.h - hs;
    g.frame(0, hs / 2);
    g.lens(38, 60, 30);
    const tv = 2 * Math.tan((g.cam.fov * Math.PI) / 360);
    this.tz = Math.max((3.4 * (g.h / free)) / tv, 4.7 / (tv * g.cam.aspect));
  }
  update(dt) {
    const c = this.g.cam;
    this.heroes.forEach((h) => h.update(dt));
    this.extra.forEach((n) => n.update(dt));
    this.sky.tick(dt);
    this.snow.update(dt, c, this.g.uScale);
    this.cz = (this.cz ?? 13) + ((this.tz || 9) - (this.cz ?? 13)) * (1 - Math.exp(-2.4 * dt));
    const k = smooth(Math.min(1, this.t / 3)), a = Math.sin(this.t * 0.2) * 0.12;
    c.position.set(Math.sin(a) * this.cz, 1.9 + (1 - k) * 4, Math.cos(a) * this.cz);
    c.lookAt(new V3(0, 1.65, 0));
  }
  dispose() { this.close?.(); this.snow.dispose(); super.dispose(); }
}
