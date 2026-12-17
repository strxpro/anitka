import * as THREE from 'three';
import * as A from './audio.js';
import { add, big, button, el, radio } from './ui.js';
import { LISTY, openLetter } from './letter.js';
import { marker } from './fx.js';

// Listy do znalezienia. Widzi je tylko telefon, na ktorym gra Anitka; kolekcja zapisuje sie na tym telefonie.
const KEY = 'sm_listy';
export const hers = (g) => g.players[g.me]?.name === 'Anitka';
export const found = () => { try { return JSON.parse(localStorage.getItem(KEY)).filter((i) => LISTY[i]); } catch { return []; } };
export function keep(i) { const f = found(); if (f.includes(i)) return false; localStorage.setItem(KEY, JSON.stringify([...f, i])); return true; }
const any = (a) => a[(Math.random() * a.length) | 0];

/** losuje list, ktorego jeszcze nie ma w kolekcji (0 to list z finalu) */
function draw(skip) {
  const ids = LISTY.map((_, i) => i).filter((i) => i > 0 && !skip.includes(i)), f = found(), fresh = ids.filter((i) => !f.includes(i));
  return any(fresh.length ? fresh : ids);
}

const PAPER = [[0xffc2d6, 0xff8fb6], [0xfff1de, 0xf0c98a], [0xcfe4ff, 0x8fb8ee], [0xd8f2dc, 0x86c79a]];
function envelope(id) {
  const g = new THREE.Group(), [c, f] = PAPER[id % PAPER.length];
  const m = (color) => new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.3, side: THREE.DoubleSide });
  const tri = new THREE.Shape([[-0.31, 0.21], [0.31, 0.21], [0, -0.06]].map(([x, y]) => new THREE.Vector2(x, y)));
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.05), m(c));
  const flap = [1, -1].map((s) => { const q = new THREE.Mesh(new THREE.ShapeGeometry(tri), m(f)); q.position.z = 0.03 * s; return q; });
  const seal = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.09, 12).rotateX(Math.PI / 2), m(0xd5263a));
  seal.position.y = -0.03;
  g.add(body, ...flap, seal);
  for (const o of g.children) o.userData.own = true;
  return g;
}

/** szuka wolnych miejsc na podlodze, do ktorych da sie dojsc */
function spots(s, n) {
  const [x0, z0, x1, z1] = s.bounds, D = 0.3, W = Math.floor((x1 - x0) / D), H = Math.floor((z1 - z0) / D);
  const at = (i, j) => [x0 + i * D, z0 + j * D];
  const free = (i, j) => { const [x, z] = at(i, j); return i >= 0 && j >= 0 && i <= W && j <= H && s.rects.every(([a, b, c, d]) => x < a - 0.36 || x > c + 0.36 || z < b - 0.36 || z > d + 0.36); };
  let best = null, bd = 1e9;
  for (let i = 0; i <= W; i++) for (let j = 0; j <= H; j++) if (free(i, j)) { const [x, z] = at(i, j), d = Math.hypot(x - s.my.x, z - s.my.z); if (d < bd) { bd = d; best = [i, j]; } }
  if (!best) return [];
  const seen = new Set([best.join()]), q = [best];
  for (let k = 0; k < q.length; k++) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const i = q[k][0] + a, j = q[k][1] + b, key = i + ',' + j; if (!seen.has(key) && free(i, j)) { seen.add(key); q.push([i, j]); } }
  const out = [];
  for (let t = 0; t < 300 && out.length < n; t++) { const [x, z] = at(...any(q)); if (Math.hypot(x - s.my.x, z - s.my.z) > 2.6 && out.every((o) => Math.hypot(o[0] - x, o[1] - z) > 2.2)) out.push([x, z]); }
  return out;
}

export function hide(s, n) {
  s.mail = [];
  if (!hers(s.g) || LISTY.length < 2) return;
  const ids = [];
  for (const [x, z] of spots(s, n)) {
    const id = draw(ids), m = envelope(id), r = marker(0.36, 0xfff1de);
    ids.push(id);
    r.arrow.visible = false; r.position.set(x, 0.06, z); m.position.set(x, 0.8, z);
    s.scene.add(m, r);
    s.mail.push({ id, x, z, m, r });
  }
}
/** co klatke: koperty wiruja, a podejscie do koperty otwiera list */
export function tick(s, dt) {
  if (!s.mail?.length) return;
  if (!s.mailTip && s.t > 8.5) { s.mailTip = true; radio('Poczta elfów', 'Gdzieś tutaj leży list do Ciebie. Wypatruj koperty!', { t: 4 }); }
  const p = s.my;
  for (const q of s.mail) {
    q.m.position.y = 0.8 + Math.sin(s.t * 2.4 + q.x) * 0.08;
    q.m.rotation.y += dt * 1.5;
    q.r.tick(s.t);
    if (!p.busy && !p.e && !p.up && !s.awake && s.phase !== 'caught' && Math.hypot(p.x - q.x, p.z - q.z) < 0.62) { open(s, q); return; }
  }
}
async function open(s, q) {
  const g = s.g;
  s.mail = s.mail.filter((o) => o !== q);
  q.m.visible = q.r.visible = false;
  g.parts.sparkle(q.x, 1, q.z, 16);
  A.play('pick');
  const fresh = keep(q.id);
  g.net.send('menu', 'read');
  g.hold('read', true);
  await openLetter(document.getElementById('ui'), { id: q.id, btn: 'Do kolekcji', onDone: () => {
    g.net.send('menu', 'unread');
    g.hold('read', false);
    if (s.name === 'warehouse') A.playMusic('depot', 0.75);
    big(fresh ? 'Nowy list!' : 'Znów ten list', `masz ${found().length} z ${LISTY.length}`, 1.6, '#ff9dc4');
  } });
}

const MAIL = '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="7" width="26" height="19" rx="3"/><path d="M4 9l12 9 12-9"/></svg>';
/** przycisk w lobby i okno z kolekcja */
export function mailButton() {
  const n = el('span'), b = el('button.ico.mail', { type: 'button', 'aria-label': 'Moje listy', onclick: () => { A.unlock(); A.play('tap'); collection(); } }, el('i', { html: MAIL }), n);
  b.count = () => { n.textContent = `${found().length}/${LISTY.length}`; };
  b.count();
  return b;
}
function collection() {
  const f = found(), m = el('div.modal', { onclick: (e) => { if (e.target === m) m.remove(); } });
  const tile = (l, i) => f.includes(i)
    ? el('button', { type: 'button', 'aria-label': `List: ${l.powitanie}`, onclick: () => { A.play('tap'); openLetter(document.getElementById('ui'), { id: i, btn: 'Zamknij', onDone: () => A.playMusic('lobby', 0.8) }); } }, el('img', { src: `/icons/${l.ikona}.png`, alt: '', draggable: 'false' }))
    : el('div', { 'aria-label': 'Jeszcze nieznaleziony' }, '?');
  m.append(el('div.card', null, el('h2', null, 'Moje listy'), el('p', null, f.length === LISTY.length ? 'Masz wszystkie!' : f.length ? `Masz ${f.length} z ${LISTY.length}. Reszta czeka w magazynie i w domach.` : 'Szukaj kopert w magazynie i w domach.'), el('div.mailgrid', null, LISTY.map(tile)), button('btn.alt', 'Zamknij', () => m.remove())));
  add(m);
}
