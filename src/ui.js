import * as THREE from 'three';
import * as A from './audio.js';

export const $ = (s, r = document) => r.querySelector(s);
/** maly pomocnik DOM: el('button.btn', {onclick}, 'tekst', dziecko) */
export function el(sel, props, ...kids) {
  const [tag, ...cls] = sel.split('.');
  const n = document.createElement(tag || 'div');
  if (cls.length) n.className = cls.join(' ');
  for (const [k, v] of Object.entries(props || {})) {
    if (k === 'html') n.innerHTML = v;
    else if (k.startsWith('on')) n[k] = v;
    else if (k === 'style') n.style.cssText = v;
    else if (v !== undefined && v !== false) n.setAttribute(k, v);
  }
  for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) n.append(c);
  return n;
}
const svg = (d, vb = 32) => `<svg viewBox="0 0 ${vb} ${vb}" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const ICON = {
  elf: svg('<path d="M5 23c1-9 5-16 13-18 4-1 8 2 8 6l-4-1c2 4 4 8 4 13z" fill="currentColor" stroke="none"/><circle cx="26.5" cy="12.500" r="2.800" fill="currentColor" stroke="none"/><path d="M4 26.500h24" stroke-width="4"/>'),
  hand: svg('<path d="M9 17V9.500a2 2 0 0 1 4 0V15M13 14V6.500a2 2 0 0 1 4 0V14M17 14V7.500a2 2 0 0 1 4 0V16M21 15v-3.500a2 2 0 0 1 4 0V19c0 5-3 9-8 9-4 0-6-2-8-6l-3-5c-1-2 1.500-3.500 3-2z"/>'),
  gift: svg('<path d="M4 12h24v5H4zM6 17h20v11H6zM16 12v16"/><path d="M16 12c-2-6-9-7-9-3 0 3 5 3 9 3zM16 12c2-6 9-7 9-3 0 3-5 3-9 3z"/>'),
  warn: svg('<path d="M16 5v14" stroke-width="5"/><circle cx="16" cy="26.500" r="2.800" fill="currentColor" stroke="none"/>'),
  up: svg('<path d="M16 28V6M7 14l9-9 9 9" stroke-width="4"/>'),
  down: svg('<path d="M16 4v22M7 18l9 9 9-9" stroke-width="4"/>'),
  paw: svg('<g fill="currentColor" stroke="none"><ellipse cx="9" cy="13" rx="3" ry="4"/><ellipse cx="23" cy="13" rx="3" ry="4"/><ellipse cx="13.500" cy="7.500" rx="2.800" ry="3.800"/><ellipse cx="19" cy="7.500" rx="2.800" ry="3.800"/><path d="M16 15c5 0 8 5 8 8 0 4-4 4-8 3-4 1-8 1-8-3 0-3 3-8 8-8z"/></g>'),
  cookie: svg('<circle cx="16" cy="16" r="11"/><g fill="currentColor" stroke="none"><circle cx="12" cy="12" r="2"/><circle cx="20" cy="14" r="2"/><circle cx="14" cy="20" r="2"/><circle cx="21" cy="21" r="1.600"/></g>'),
  ball: svg('<circle cx="19" cy="14" r="8" fill="currentColor" stroke="none"/><path d="M3 24l6-4M4 17l5-2M9 28l5-4"/>'),
  drs: svg('<path d="M4 9h24M4 16h24" stroke-width="4"/><path d="M7 5v22M25 5v22"/>'),
  seat: svg('<path d="M5 8c0 10 2 13 9 13h14M9 27h16M11 21v6M22 21v6"/>'),
  snd: svg('<path d="M5 12v8h5l7 6V6l-7 6z" fill="currentColor"/><path d="M21 12c2 2 2 6 0 8M24.500 8.500c4 4 4 11 0 15"/>'),
  mute: svg('<path d="M5 12v8h5l7 6V6l-7 6z" fill="currentColor"/><path d="M22 12l7 8M29 12l-7 8"/>'),
  menu: svg('<path d="M6 9h20M6 16h20M6 23h20" stroke-width="3.600"/>'),
  share: svg('<path d="M16 20V4M10 9l6-6 6 6M7 15H5v13h22V15h-2"/>'),
  smile: svg('<circle cx="16" cy="16" r="12"/><path d="M10.500 18.500c1.500 3 3.500 4 5.500 4s4-1 5.500-4"/><g fill="currentColor" stroke="none"><circle cx="11.500" cy="13" r="2"/><circle cx="20.500" cy="13" r="2"/></g>'),
  x: svg('<path d="M8 8l16 16M24 8L8 24" stroke-width="4"/>'),
  back: svg('<path d="M20 6L9 16l11 10" stroke-width="4"/>'),
  cane: svg('<path d="M11 28V11.500a6 6 0 0 1 12 0V14" stroke-width="6"/><path d="M11 22l-.1 0M11 16l-.1 0M14 7l-.1 0M21 8l-.1 0" stroke="#d5263a" stroke-width="5.500"/>'),
  shop: svg('<path d="M5 12h22l-2 15H7zM11 12V10a5 5 0 0 1 10 0v2"/>'),
  door: svg('<path d="M9 28V5h14v23M5 28h22"/><circle cx="19" cy="17" r="1.800" fill="currentColor" stroke="none"/>'),
  talk: svg('<path d="M5 7h22v14H16l-6 6v-6H5z"/>'),
  moto: svg('<circle cx="7.500" cy="22.500" r="4.500"/><circle cx="24.500" cy="22.500" r="4.500"/><path d="M7.500 22.500l5-9h7l5 9M17 8h5l1 4M10 13.500h5"/>'),
  dig: svg('<path d="M21 4l7 7M24.500 7.500L12 20M5 27c0-5 3-9 6-9l3 3c0 3-4 6-9 6z"/>'),
  cam: svg('<path d="M4 10h6l2-3h8l2 3h6v16H4z"/><circle cx="16" cy="18" r="5"/>'),
  lever: svg('<path d="M16 26V9M9 27h14" stroke-width="4"/><circle cx="16" cy="7" r="4.500" fill="currentColor" stroke="none"/>'),
  map: svg('<path d="M4 8l8-3 8 3 8-3v19l-8 3-8-3-8 3zM12 5v19M20 8v19"/>'),
  heart: svg('<path d="M16 27C6 20 4 14 6 10c2-4 8-4 10 .500 2-4.500 8-4.500 10-.500 2 4 0 10-10 17z" fill="currentColor" stroke="none"/>'),
  push: svg('<path d="M4 16h13M11 9l7 7-7 7" stroke-width="4"/><circle cx="25" cy="16" r="4.500"/>'),
  lock: svg('<path d="M8 15h16v12H8zM12 15v-4a4 4 0 0 1 8 0v4"/>'),
  swap: svg('<path d="M5 11h20l-5-5M27 21H7l5 5" stroke-width="3.400"/>'),
  flag: svg('<path d="M7 28V5M7 6h17l-4 5 4 5H7"/>'),
  jump: svg('<path d="M7 17l9-9 9 9M7 27l9-9 9 9" stroke-width="4.400"/>'),
  pizza: svg('<path d="M4 9c8-4 16-4 24 0L16 28z"/><g fill="currentColor" stroke="none"><circle cx="12.500" cy="12.500" r="1.900"/><circle cx="19.500" cy="13" r="1.900"/><circle cx="16" cy="19" r="1.900"/></g>'),
  gas: svg('<path d="M16 5v22M9 12l7-7 7 7M9 20l7 7 7-7" stroke-width="3.600"/>'),
  steer: svg('<circle cx="16" cy="16" r="11.500"/><circle cx="16" cy="16" r="3" fill="currentColor" stroke="none"/><path d="M5 14h8M19 14h8M16 19v8"/>'),
  fish: svg('<path d="M3 16c4-6 10-8 16-5 2 1 4 3 5 5-1 2-3 4-5 5-6 3-12 1-16-5z"/><path d="M24 16l5-4.500v9z" fill="currentColor"/><circle cx="10" cy="14.500" r="1.500" fill="currentColor" stroke="none"/>'),
  cone: svg('<path d="M9 15.500h14L16 30z"/><path d="M12.200 21.500l6.300-6M19.800 21.500l-6.300-6" stroke-width="1.600"/><path d="M8.500 15.500a7.500 7.500 0 0 1 15 0z" fill="currentColor" stroke="none"/><circle cx="16" cy="5.200" r="3" fill="currentColor" stroke="none"/>'),
  wrench: svg('<path d="M20 4a6 6 0 0 0-5.600 8.200L5 21.600l5.400 5.400 9.400-9.400A6 6 0 0 0 28 12l-4.200 2.800-2.600-2.600L24 8a6 6 0 0 0-4-4z"/>'),
  coin: svg('<circle cx="16" cy="16" r="11.500"/><path d="M16 9.500v13M12.500 12.500h5.500a2 2 0 0 1 0 4h-4a2 2 0 0 0 0 4h6"/>'),
  star: '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 2.500l4.200 8.700 9.500 1.300-6.900 6.600 1.700 9.500L16 24l-8.500 4.600 1.700-9.500-6.900-6.600 9.500-1.300z" fill="#ffc94d"/></svg>',
  star0: '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 2.500l4.200 8.700 9.500 1.300-6.900 6.600 1.700 9.500L16 24l-8.500 4.600 1.700-9.500-6.900-6.600 9.500-1.300z" fill="#141a38"/></svg>',
  hat: '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M6 22C7 12 12 6 19 6c5 0 8 4 8 9l-4-3c1 4 2 7 2 10z" fill="#d5263a"/><rect x="4" y="20.500" width="23" height="6" rx="3" fill="#fff6ec"/><circle cx="27" cy="16" r="3" fill="#fff6ec"/></svg>',
  seal: '<svg viewBox="0 0 80 80" aria-hidden="true"><path d="M40 3c7 0 9 6 15 8s12 3 14 9-1 11 1 17 6 10 3 16-10 6-14 11-5 11-12 12-11-4-17-4-12 3-17-1-3-11-6-16-8-9-7-16 8-9 10-15 2-13 9-16 14-5 21-5z" fill="#b51e33"/><circle cx="40" cy="41" r="25" fill="#d5263a"/><path d="M40 56C27 47 24 40 26.500 34.500c2.500-5 10-5 13.500 1 3.500-6 11-6 13.500-1C56 40 53 47 40 56z" fill="#ffd1df"/></svg>',
  sleigh: '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M4 12h5l2 5h12l4-6h3c-1 7-4 11-9 11H9c-3 0-5-4-5-10z" fill="#ff6fa8"/><path d="M3 27h22c3 0 4-2 4-4" stroke="#ffc94d" stroke-width="2.600" fill="none" stroke-linecap="round"/></svg>',
};

const root = () => document.getElementById('ui');
export const clearUI = () => root().replaceChildren();
export const add = (...n) => { root().append(...n); return n[0]; };
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function button(cls, label, fn, icon) {
  const b = el('button.' + cls, { type: 'button', onclick: () => { A.unlock(); A.play('tap'); fn(b); } }, icon ? el('span', { html: ICON[icon], style: 'width:26px' }) : null, label);
  return b;
}
export function seg(opts, val, fn) {
  const w = el('div.seg', { role: 'group' });
  const set = (v) => [...w.children].forEach((b, i) => b.setAttribute('aria-pressed', String(opts[i][0] === v)));
  opts.forEach(([v, t]) => w.append(el('button', { type: 'button', onclick: () => { A.unlock(); A.play('tap'); set(v); fn(v); } }, t)));
  set(val);
  w.set = set;
  return w;
}

// ---------------------------------------------------------------- ekran ladowania
const TIPS = ['Drążek wychylony do połowy to skradanie. Na maksa to bieg i hałas.', 'Kto stoi na czatach, ten widzi schody. Reszta musi mu zaufać.', 'Jak chrapanie ucichnie, robi się ciekawie.', 'Figurka elfa nie kicha. Teoretycznie.',
  'Skrzypiące deski są ciemniejsze. Omijaj je szerokim łukiem.', 'Pogłaskany jamnik to cichy jamnik.', 'Pierścienie ładują DRS. Dwa wystarczą na jedno otwarcie skrzydła.', 'Rekord pit stopu w Scuderii to 1,8 sekundy.'];
export class Loading {
  constructor(title, sub) {
    this.lamps = Array.from({ length: 5 }, () => el('div.lamp', null, el('i'), el('i')));
    this.n = 0;
    this.tip = el('p.tip', null, TIPS[(Math.random() * TIPS.length) | 0]);
    this.node = el('div.load', null, el('div.gantry', null, ...this.lamps), el('div.stage', null, el('span', null, sub), el('h2', null, title)), this.tip);
    add(this.node);
  }
  set(n) {
    while (this.n < n && this.n < 5) { this.lamps[this.n++].classList.add('on'); A.play('light'); }
  }
  note(t) { this.tip.textContent = t; }
  async go() {
    for (let i = this.n; i < 5; i++) { this.set(i + 1); await wait(170); }
    await wait(350 + Math.random() * 450);
    this.lamps.forEach((l) => l.classList.remove('on'));
    A.play('go');
    this.node.classList.add('off');
    setTimeout(() => this.node.remove(), 700);
  }
  kill() { this.node.remove(); }
}

// ---------------------------------------------------------------- radio zespolu
let radioN, radioT;
export function radio(who, text, { alarm = false, t = 3.2, quiet = false } = {}) {
  if (!radioN || !radioN.isConnected) {
    radioN = el('div.radio', { role: 'status' }, el('header', null, el('span'), el('div.wave', { html: '<i></i>'.repeat(9) })), el('p'));
    add(radioN);
    void radioN.offsetWidth;
  }
  radioN.classList.toggle('alarm', alarm);
  $('header span', radioN).textContent = who;
  $('p', radioN).textContent = text;
  const h = $('#ui .hud');
  radioN.style.top = h && !(innerWidth > innerHeight && innerHeight < 520) ? Math.max(h.getBoundingClientRect().bottom + 10, 70) + 'px' : '';
  radioN.classList.add('on');
  if (!quiet) A.play('radio');
  clearTimeout(radioT);
  const n = radioN;
  radioT = setTimeout(() => n.classList.remove('on'), t * 1000);
}
export function big(text, small, t = 1.5, color) {
  const n = el('div.big', { style: color ? `color:${color}` : '' }, text, small ? el('small', null, small) : null);
  add(n);
  setTimeout(() => { n.style.transition = 'opacity .25s'; n.style.opacity = 0; setTimeout(() => n.remove(), 280); }, t * 1000);
  return n;
}
/** mala wiadomosc na dole ekranu, ktora niczego nie zaslania */
export function toast(text, t = 1.8) {
  const n = el('div.toast', { role: 'status' }, text);
  add(n);
  setTimeout(() => n.remove(), t * 1000);
  return n;
}

// ---------------------------------------------------------------- przyciski akcji
export function actButton(cls, icon, label, { onDown, onUp } = {}) {
  const t = el('span', null, label), ic = el('span', { html: ICON[icon] });
  const b = el('button.act' + (cls ? '.' + cls : ''), { type: 'button' }, ic, t);
  const ring = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  ring.setAttribute('class', 'pr');
  ring.setAttribute('viewBox', '0 0 116 116');
  ring.innerHTML = '<circle cx="58" cy="58" r="55" fill="none" stroke="#ffc94d" stroke-width="6" stroke-dasharray="345.600" stroke-dashoffset="345.600" stroke-linecap="round"/>';
  b.append(ring);
  const down = (e) => { e?.preventDefault(); A.unlock(); b.classList.add('press'); b.held = true; onDown?.(); };
  const up = () => { if (!b.held) return; b.classList.remove('press'); b.held = false; onUp?.(); };
  b.addEventListener('pointerdown', (e) => { try { b.setPointerCapture(e.pointerId); } catch { /* syntetyczny wskaznik */ } down(e); });
  b.addEventListener('pointerup', up);
  b.addEventListener('pointercancel', up);
  b.down = down; b.up = up;
  let cur = icon + label;
  b.set = (i, l, c = '') => {
    if (cur !== i + l) { cur = i + l; ic.innerHTML = ICON[i]; t.textContent = l; }
    b.classList.toggle('hot', c === 'hot');
    b.classList.toggle('on', c === 'on');
  };
  b.show = (v) => { b.classList.toggle('hide', !v); if (!v) up(); };
  b.progress = (p) => ring.firstChild.setAttribute('stroke-dashoffset', 345.6 * (1 - p));
  return b;
}

// ---------------------------------------------------------------- napisy w swiecie 3D
const v = new THREE.Vector3();
export class Labels {
  constructor() { this.root = document.getElementById('labels'); this.items = new Set(); }
  place(n, pos, cam) {
    v.copy(pos).project(cam);
    const vis = v.z < 1 && Math.abs(v.x) < 1.3;
    n.style.display = vis ? '' : 'none';
    if (!vis) return;
    const hw = (n.hw ||= n.offsetWidth / 2 + 8), x = n.classList.contains('say') ? Math.min(innerWidth - hw, Math.max(hw, ((v.x + 1) / 2) * innerWidth)) : ((v.x + 1) / 2) * innerWidth;
    n.style.transform = `translate(${x}px,${((1 - v.y) / 2) * innerHeight}px) translate(-50%,-100%)`;
  }
  tag(text, getPos, cls = '') {
    const n = el('div.tag' + (cls ? '.' + cls : ''), null, text);
    this.root.append(n);
    const it = { n, getPos };
    this.items.add(it);
    it.remove = () => { n.remove(); this.items.delete(it); };
    return it;
  }
  say(text, getPos, t = 1.8) { const it = this.tag(text, getPos, 'say'); setTimeout(it.remove, t * 1000); return it; }
  float(text, pos, color = '#fff1e3') {
    const n = el('div.float', { style: `color:${color}` }, text), p = pos.clone();
    this.root.append(n);
    const it = { n, t: 0, getPos: () => p, up: true, p };
    this.items.add(it);
  }
  update(dt, cam) {
    for (const it of this.items) {
      if (it.up) {
        it.t += dt; it.p.y += dt * 0.9;
        it.n.style.opacity = Math.min(1, (1.3 - it.t) * 3);
        if (it.t > 1.3) { it.n.remove(); this.items.delete(it); continue; }
      }
      const p = it.getPos();
      if (p) this.place(it.n, p, cam); else it.n.style.display = 'none';
    }
  }
  clear() { for (const it of this.items) it.n.remove(); this.items.clear(); }
}

/** okno z pytaniem: pierwszy przycisk zostawia wszystko po staremu */
export function confirmBox(title, text, stay, leave, fn) {
  const m = el('div.modal.ask', { onclick: (e) => { if (e.target === m) m.remove(); } });
  m.append(el('div.card', null, el('h2', null, title), text ? el('p', null, text) : null, button('btn', stay, () => m.remove()), button('btn.alt', leave, () => { m.remove(); fn(); })));
  add(m);
  return m;
}
/** strzalka na brzegu ekranu, gdy cel jest poza kadrem */
export class Way {
  constructor(cls = '') {
    this.lab = el('b');
    this.n = el('div.way' + (cls ? '.' + cls : ''), null, this.ar = el('i', { html: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4l18 8-18 8 5-8z" fill="currentColor"/></svg>' }), this.lab);
    this.n.style.display = 'none';
    document.getElementById('labels').append(this.n);
  }
  /** pos: Vector3 celu albo null; from: skad liczyc odleglosc */
  set(pos, cam, from, text = '') {
    if (!pos) { this.n.style.display = 'none'; return; }
    v.copy(pos).project(cam);
    let x = v.x, y = v.y;
    if (v.z > 1) { x = -x; y = -y; }
    const on = v.z < 1 && Math.abs(x) < 0.88 && y < 0.72 && y > -0.7;
    this.n.style.display = on ? 'none' : '';
    if (on) return;
    const k = 1 / Math.max(Math.abs(x) / 0.84, y > 0 ? y / 0.66 : -y / 0.6, 1e-3);
    x *= k; y *= k;
    this.n.style.transform = `translate(${((x + 1) / 2) * innerWidth}px,${((1 - y) / 2) * innerHeight}px) translate(-50%,-50%)`;
    this.ar.style.transform = `rotate(${Math.atan2(-y, x * (innerWidth / innerHeight))}rad)`;
    const d = from ? Math.hypot(pos.x - from.x, pos.z - from.z) : 0, t = text + (d > 3 ? (text ? ' ' : '') + Math.round(d) + ' m' : '');
    if (this.lab.textContent !== t) this.lab.textContent = t;
  }
  remove() { this.n.remove(); }
}

export const cover = (on, fast = false) => { const c = document.getElementById('cover'); c.classList.toggle('fast', fast); c.classList.toggle('on', on); };
export const fmt = (s) => { s = Math.max(0, s); const m = Math.floor(s / 60); return `${m}:${String(Math.floor(s % 60)).padStart(2, '0')}`; };
export const dec = (n, d = 1) => n.toFixed(d).replace('.', ',');
