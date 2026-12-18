import * as THREE from 'three';
import * as A from './audio.js';
import { add, big, button, el, radio } from './ui.js';
import { LISTY, openLetter, tagged } from './letter.js';
import { marker } from './fx.js';
import { releaseStick } from './input.js';

// Listy do znalezienia. Widzi je tylko telefon, na ktorym gra Anitka; kolekcja zapisuje sie na tym telefonie.
const KEY = 'sm_listy';
export const hers = (g) => g.players[g.me]?.name === 'Anitka';
// zwykle listy pamieta sie po numerze, a te ze znacznikiem (np. od Charlesa) po znaczniku: numer moze sie zmienic, gdy dojda nowe
const raw = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
export const found = () => [...new Set(raw().map((v) => (typeof v === 'string' ? tagged(v) : v)).filter((i) => LISTY[i]))];
export function keep(i) {
  if (!LISTY[i] || found().includes(i)) return false;
  try { localStorage.setItem(KEY, JSON.stringify([...raw(), LISTY[i].tag || i])); } catch { /* bez pamieci: list i tak sie otworzy */ }
  return true;
}
const any = (a) => a[(Math.random() * a.length) | 0];

/** losuje list, ktorego jeszcze nie ma w kolekcji (0 to list z finalu, listy ze znacznikiem wrecza ktos osobiscie) */
function draw(skip) {
  const ids = LISTY.map((_, i) => i).filter((i) => i > 0 && !LISTY[i].tag && !skip.includes(i)), f = found(), fresh = ids.filter((i) => !f.includes(i));
  return any(fresh.length ? fresh : ids);
}

/** list, ktorego Anitka jeszcze nie ma i ktory nie lezy teraz na mapie (np. do wylowienia w butelce); -1, gdy takiego nie ma */
export function freshId(s) {
  if (!hers(s.g)) return -1;
  const f = found(), out = (s.mail || []).map((q) => q.id), ids = LISTY.map((_, i) => i).filter((i) => i > 0 && !LISTY[i].tag && !f.includes(i) && !out.includes(i));
  return ids.length ? any(ids) : -1;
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

/** wolne miejsca, do ktorych da sie dojsc (pokoj albo miasteczko) */
const spots = (s, n) => s.floorSpots(n, { from: s.my, far: 2.6, skip: (s.brk || []).map((b) => [b.x, b.z]) });

export function hide(s, n) {
  s.mail = [];
  if (!hers(s.g) || LISTY.length < 2) return;
  const ids = [];
  for (const [x, z] of spots(s, n)) {
    const id = draw(ids), m = envelope(id), r = marker(0.36, 0xfff1de), y = s.groundY?.(x, z) || 0;
    ids.push(id);
    r.arrow.visible = false; r.position.set(x, y + 0.06, z); m.position.set(x, y + 0.8, z);
    s.scene.add(m, r);
    s.mail.push({ id, x, z, y, m, r });
  }
}
/** co klatke: koperty wiruja, a podejscie do koperty otwiera list (z siodelka skutera tez, wystarczy przejechac obok) */
export function tick(s, dt) {
  if (!s.mail?.length) return;
  if (!s.mailTip && s.t > 8.5) { s.mailTip = true; radio('Poczta elfów', 'Gdzieś tutaj leży list do Ciebie. Wypatruj koperty!', { t: 4 }); }
  const p = s.my, reach = p.ride === undefined ? 0.62 : 1.6;
  for (const q of s.mail) {
    q.m.position.y = q.y + 0.8 + Math.sin(s.t * 2.4 + q.x) * 0.08;
    q.m.rotation.y += dt * 1.5;
    q.r.tick(s.t);
    if (!p.busy && !p.e && !p.up && !p.rd && !p.c && !s.awake && !s.frozen && s.phase !== 'caught' && Math.hypot(p.x - q.x, p.z - q.z) < reach) { open(s, q); return; }
  }
}
function open(s, q) {
  s.mail = s.mail.filter((o) => o !== q);
  q.m.visible = q.r.visible = false;
  s.g.parts.sparkle(q.x, q.y + 1, q.z, 16);
  A.play('pick');
  read(s, q.id);
}
/** Otwiera list o danym numerze. Tylko czytajaca osoba stoi w miejscu: druga gra dalej, a zegar czeka na obie. */
export function read(s, id, done) {
  const g = s.g, p = s.my;
  if (p.rd || !LISTY[id]) return false;
  const fresh = keep(id);
  p.rd = 1; p.v = 0; p.emo = null;
  g.reading = true;
  releaseStick();
  s.emoB?.close();
  openLetter(document.getElementById('ui'), { id, btn: 'Do kolekcji', onDone: () => {
    p.rd = 0;
    g.reading = false;
    if (g.scene === s) s.music?.();
    big(fresh ? 'Nowy list!' : 'Znów ten list', `masz ${found().length} z ${LISTY.length}`, 1.6, '#ff9dc4');
    done?.(fresh);
  } });
  return true;
}

const MAIL = '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="7" width="26" height="19" rx="3"/><path d="M4 9l12 9 12-9"/></svg>';
/** przycisk w lobby i okno z kolekcja */
export function mailButton() {
  const n = el('span'), b = el('button.ico.mail', { type: 'button', 'aria-label': 'Moje listy', onclick: () => { A.unlock(); A.play('tap'); collection(); } }, el('i', { html: MAIL }), n);
  b.count = () => { n.textContent = `${found().length}/${LISTY.length}`; };
  b.count();
  return b;
}
/** kolekcja: kazdy znaleziony list da sie otworzyc jeszcze raz, zapisac jako obrazek i wyslac */
export function collection(music = () => A.playMusic('lobby', 0.8)) {
  const f = found(), m = el('div.modal.mails', { onclick: (e) => { if (e.target === m) m.remove(); } });
  const tile = (l, i) => f.includes(i)
    ? el('button', { type: 'button', 'aria-label': `List: ${l.powitanie}`, onclick: () => { A.play('tap'); openLetter(document.getElementById('ui'), { id: i, btn: 'Zamknij', onDone: music }); } }, el('img', { src: `/icons/${l.ikona}.png`, alt: '', draggable: 'false' }))
    : el('div' + (l.tag ? '.sp' : ''), { 'aria-label': 'Jeszcze nieznaleziony' }, l.tag ? '★' : '?');
  m.append(el('div.card', null, el('h2', null, 'Moje listy'), el('p', null, f.length === LISTY.length ? 'Masz wszystkie! Dotknij listu, żeby go przeczytać, zapisać w zdjęciach albo wysłać.' : f.length ? `Masz ${f.length} z ${LISTY.length}. Dotknij listu, żeby go przeczytać, zapisać albo wysłać. Reszta czeka w krainach, w domach, w fabryce i w magazynie, a ten z gwiazdką ktoś wręczy osobiście.` : 'Szukaj kopert w krainach, w domach, w fabryce i w magazynie. List z gwiazdką ktoś wręczy osobiście.'), el('div.mailgrid', null, LISTY.map(tile)), button('btn.alt', 'Zamknij', () => m.remove())));
  add(m);
  return m;
}
