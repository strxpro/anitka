// Riwiera: wloskie miasteczko na zboczu nad morzem. Trzy ulice jedna nad druga, molo z latarnia, gaj cytrynowy,
// punkt widokowy z Charlesem i pizza rozwozona skuterem pod adresy. Dziedziczy po miasteczku wszystko, co wspolne.
import * as THREE from 'three';
import * as A from '../audio.js';
import { V3, prop, geo, instanced, clamp, damp, lerp, smooth, wrapPi, rng, glowAt } from '../assets.js';
import { Npc } from '../character.js';
import { readStick } from '../input.js';
import { el, big, radio, ICON } from '../ui.js';
import { hide, read, found, freshId } from '../listy.js';
import { tagged } from '../letter.js';
import { bag, save, upLvl } from '../profil.js';
import { Town, MAPS, DOOR } from './town.js';
import { QUESTS } from '../questy.js';

/** Charles zauwaza Anitke raz na przyjscie; pamieta to takze po wyjsciu z budynku, gdy scena powstaje od nowa */
let chArmed = true;
/** list od Charlesa jest juz u niej: wiedza o tym oba telefony */
const gave = () => { if (!bag.chGave) { bag.chGave = 1; save(); } };

const PI = Math.PI, Z0 = { x: 0, y: 0, m: 0 };
/** wysokosci ulic i pasy miasteczka wzdluz osi z (z rosnie ku morzu): plaza, Lungomare, zbocze A, Via Roma, zbocze B, Via dei Limoni, ostatni rzad domow */
const T1 = 5.2, T2 = 10.4, SEA = -0.3, X0 = -58, X1 = 58;
const ZB = 26, ZA0 = 14, ZA1 = 2, ZB0 = -6, ZB1 = -18, ZC0 = -25, ZC1 = -33;
/** molo [x0, x1, koniec], platforma latarni [x, z, r], rotunda z choinka [x, z, r], plac [x0, x1, tylna sciana], punkt widokowy: wszystko na zachod od BEL */
const PIER = [20, 25, 46.5], LH = [22.5, 51.5, 5.6], ROT = [0, 27.2, 5.2], PZA = [-13, 13, -16], BEL = -40;
/** uliczki w poprzek zbocza: [x0, x1, dol, gora] */
const RAMPS = [[-39, -32, ZA0, ZA1], [-3.5, 3.5, ZA0, ZA1], [32, 39, ZA0, ZA1], [-40, -33, ZB0, ZB1], [-20, -13, ZB0, ZB1], [13, 20, ZB0, ZB1]];
const GROVE = [40, X1];
/** bolid na punkcie widokowym [x, z, obrot], miejsce Charlesa, wozek z lodami */
const CAR = [-51.5, -13, 0.9], CH_HOME = [-46.8, -11.5], GEL = [-8.6, 23.9];
/** przy kazdym kole bolidu jest miejsce dla mechanika (pit stop) */
const PIT = [[2.3, 1.9], [2.3, -1.9], [-2.3, 1.9], [-2.3, -1.9]].map(([f, r]) => [+(CAR[0] + Math.sin(CAR[2]) * f + Math.cos(CAR[2]) * r).toFixed(2), +(CAR[1] + Math.cos(CAR[2]) * f - Math.sin(CAR[2]) * r).toFixed(2)]);
const pierY = (z) => 0.5 * smooth((z - ZB) / 4);

/** wysokosc ziemi w miasteczku */
function townY(x, z) {
  if (z >= ZB) return -(z - ZB) * 0.09;
  if (z >= ZA0) return 0;
  if (z >= ZA1) return ((ZA0 - z) / (ZA0 - ZA1)) * T1;
  if (z >= ZB0) return T1;
  if (z >= ZB1) {
    // punkt widokowy i plac sa plaskie: zamiast zbocza maja mur
    if (x < BEL) return z > ZB0 - 0.8 ? T1 + ((ZB0 - z) / 0.8) * (T2 - T1) : T2;
    if (x > PZA[0] && x < PZA[1]) return z > PZA[2] ? T1 : z > PZA[2] - 0.8 ? T1 + ((PZA[2] - z) / 0.8) * (T2 - T1) : T2;
    return T1 + ((ZB0 - z) / (ZB0 - ZB1)) * (T2 - T1);
  }
  return T2;
}
const noise = (x, z) => Math.sin(x * 0.045 + 1.3) * Math.cos(z * 0.052 - 0.4) + 0.5 * Math.sin(x * 0.11 - z * 0.083 + 2.1) + 0.25 * Math.sin(x * 0.23 + z * 0.19);
const shoreZ = (x) => 29.3 + 70 * smooth((Math.abs(x) - 62) / 60);
/** caly teren: miasteczko, przyladki po bokach zatoki i gory za ostatnim rzedem domow */
function landY(x, z) {
  const w = smooth((Math.abs(x) - 60) / 16);
  let y = townY(x, z);
  if (w > 0) {
    const d = shoreZ(x) - z, wild = d < 0 ? Math.max(-5, SEA + d * 0.12) : SEA + Math.min(d * 0.55, 6 + d * 0.16) + Math.max(0, noise(x, z)) * Math.min(4, d * 0.2);
    y = lerp(y, wild, w);
  }
  const n = ZC1 - z;
  if (n > 0) { const k = Math.min(1, n / 120); y += n * 0.2 + k * k * (58 + 34 * noise(x * 0.9, z)) + Math.max(0, noise(x * 2.2, z * 2.2)) * 5 * Math.min(1, n / 20); }
  return y;
}

// ------------------------------------------------------------------ skladanie bryl z kolorowych scianek
const TC = new THREE.Color();
const LIT = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), GLOW = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
class Geo {
  constructor() { this.p = []; this.c = []; }
  quad(a, b, c, d, col) { TC.set(col); for (const v of [a, b, c, a, c, d]) { this.p.push(v[0], v[1], v[2]); this.c.push(TC.r, TC.g, TC.b); } }
  tri(a, b, c, col) { TC.set(col); for (const v of [a, b, c]) { this.p.push(v[0], v[1], v[2]); this.c.push(TC.r, TC.g, TC.b); } }
  /** prostopadloscian bez dna; top = kolor gornej scianki */
  box(x0, y0, z0, x1, y1, z1, col, top = col) {
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], col);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], col);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], col);
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], top);
  }
  /** dokleja gotowa bryle (stozek, kule) przesunieta i przeskalowana */
  add(g, x, y, z, col, sx = 1, sy = sx, sz = sx) {
    const n = g.index ? g.toNonIndexed() : g, a = n.attributes.position;
    TC.set(col);
    for (let i = 0; i < a.count; i++) { this.p.push(x + a.getX(i) * sx, y + a.getY(i) * sy, z + a.getZ(i) * sz); this.c.push(TC.r, TC.g, TC.b); }
    if (n !== g) n.dispose();
  }
  mesh(mat = LIT) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.userData.geo = true;
    return m;
  }
}
/** rysowanie po scianie: O = lewy dolny rog widziany z zewnatrz, r = w prawo, n = na zewnatrz */
const face = (G, O, r, n) => {
  const P = (u, v, off) => [O[0] + r[0] * u + n[0] * off, O[1] + v, O[2] + r[2] * u + n[2] * off];
  const q = (u0, v0, u1, v1, off, col, g = G) => g.quad(P(u0, v0, off), P(u1, v0, off), P(u1, v1, off), P(u0, v1, off), col);
  q.slope = (u0, u1, v0, off0, v1, off1, col) => G.quad(P(u0, v0, off0), P(u1, v0, off0), P(u1, v1, off1), P(u0, v1, off1), col);
  q.P = P;
  return q;
};
const FL = 2.6, WALL = ['#f2c14e', '#ec8f6a', '#f4a9a0', '#dd7350', '#f6e2b3', '#f0b27a', '#ead27c', '#f7c9b0', '#e9a3a8', '#f3d9a0'], SHUT = ['#3f7a5a', '#2f6a7a', '#7a4a3a', '#4a6a3a', '#35608a'], DOORC = ['#6a4630', '#2f5a4a', '#7a2f2f', '#35506a'], ROOF = ['#c8643c', '#b5573f', '#d2774a', '#bf6a48'];
const WARM = ['#ffd98a', '#ffe9b8', '#ffc978'], AWN = [['#d5263a', '#fff3de'], ['#2f6a7a', '#fff3de'], ['#3f7a5a', '#fff3de'], ['#f0a02a', '#fff3de']];

/** okna z okiennicami, drzwi, witryna z markiza i gzymsy na jednej scianie; zwraca polozenie drzwi (u) */
function facade(q, GW, w, h, R, S, o = {}) {
  const floors = Math.max(1, Math.round(h / FL)), n = Math.max(1, Math.floor((w - 0.7) / 2.2)), sp = w / n, di = (n - 1) >> 1, pick = (a) => a[(R() * a.length) | 0];
  q(0, 0, w, 0.5, 0.03, S.base);
  q(0, h - 0.2, w, h, 0.06, S.trim);
  if (floors > 1 && !o.plain) q(0, FL - 0.07, w, FL + 0.07, 0.04, S.trim);
  for (let f = o.from || 0; f < floors; f++) {
    const y = f * FL;
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) * sp;
      if (u < (o.u0 ?? 0) || u > (o.u1 ?? w)) continue;
      if (f === 0 && o.door && i === di) {
        q(u - 0.72, 0, u + 0.72, 2.34, 0.035, S.trim); q(u - 0.56, 0, u + 0.56, 2.14, 0.06, S.door);
        q(u - 0.4, 1.42, u + 0.4, 1.96, 0.07, pick(WARM), GW);
      } else if (f === 0 && o.shop) {
        q(u - 0.9, 0.55, u + 0.9, 2.1, 0.03, S.trim); q(u - 0.8, 0.65, u + 0.8, 2, 0.05, pick(WARM), GW);
      } else {
        const y0 = y + (f ? 0.85 : 0.98), y1 = y0 + 1.25, closed = R() < 0.16, lit = !closed && R() < S.lit;
        q(u - 0.52, y0 - 0.1, u + 0.52, y1 + 0.1, 0.03, S.trim);
        if (closed) q(u - 0.44, y0, u + 0.44, y1, 0.06, S.shut);
        else {
          q(u - 0.42, y0, u + 0.42, y1, 0.05, lit ? pick(WARM) : '#40506e', lit ? GW : undefined);
          q(u - 0.84, y0 - 0.04, u - 0.46, y1 + 0.04, 0.07, S.shut); q(u + 0.46, y0 - 0.04, u + 0.84, y1 + 0.04, 0.07, S.shut);
        }
        // skrzynka z gozdzikami pod oknem
        if (f && R() < 0.4) { q(u - 0.5, y0 - 0.3, u + 0.5, y0 - 0.1, 0.16, '#b5573f'); q(u - 0.46, y0 - 0.12, u + 0.46, y0 + 0.07, 0.17, R() < 0.6 ? '#ff6fa8' : '#e0417f'); }
      }
    }
  }
  if (o.shop) {
    const [a, b] = pick(AWN), m = Math.max(2, Math.round((w - 0.6) / 0.55)), d = (w - 0.6) / m;
    for (let i = 0; i < m; i++) q.slope(0.3 + i * d, 0.3 + (i + 1) * d, 2.2, 1.15, 2.72, 0.06, i % 2 ? b : a);
    q(0.3, 1.98, w - 0.3, 2.2, 1.15, a);
  }
  return (di + 0.5) * sp;
}

/** jedna kamienica: bryla, sciany z oknami, dach (taras albo dwuspadowy) */
function house(G, GW, R, o) {
  const { x0, x1, zf, zb, y0, h } = o, w = x1 - x0, dep = zf - zb, pick = (a) => a[(R() * a.length) | 0], wall = pick(WALL), top = y0 + h;
  const S = { shut: pick(SHUT), trim: '#fff3de', base: '#bfae96', door: pick(DOORC), lit: 0.55 };
  G.box(x0, y0 - 0.5, zb, x1, top, zf, wall, o.roof === 'flat' ? '#cf9a72' : wall);
  const du = facade(face(G, [x0, y0, zf], [1, 0, 0], [0, 0, 1]), GW, w, h, R, S, { door: true, shop: o.shop });
  // boki przy uliczkach: okna tylko tam, gdzie zbocze ich nie zaslania
  if (o.sideE) facade(face(G, [x1, y0, zf], [0, 0, -1], [1, 0, 0]), GW, dep, h, R, S, { plain: true, from: 1, u1: o.slope ? 5.4 : dep });
  if (o.sideW) facade(face(G, [x0, y0, zb], [0, 0, 1], [-1, 0, 0]), GW, dep, h, R, S, { plain: true, from: 1, u0: o.slope ? dep - 5.4 : 0 });
  if (o.roof === 'flat') {
    // taras na dachu: murek dookola, donice, parasol, a czasem nadbudowka od strony morza
    const p = 0.28, ph = 0.9;
    G.box(x0, top, zf - p, x1, top + ph, zf, wall, S.trim); G.box(x0, top, zb, x1, top + ph, zb + p, wall, S.trim);
    G.box(x0, top, zb + p, x0 + p, top + ph, zf - p, wall, S.trim); G.box(x1 - p, top, zb + p, x1, top + ph, zf - p, wall, S.trim);
    if (R() < 0.45 && w > 5.4) {
      const a = x0 + 0.7, b = x1 - 0.7, f = zf - 0.95, k = zf - 5.6, ty = top + 2.7, wl = pick(WALL);
      G.box(a, top, k, b, ty, f, wl, pick(ROOF));
      facade(face(G, [a, top, f], [1, 0, 0], [0, 0, 1]), GW, b - a, 2.7, R, { ...S, shut: pick(SHUT) }, { plain: true });
      G.box(a - 0.25, ty, k - 0.25, b + 0.25, ty + 0.16, f + 0.25, pick(ROOF));
    } else if (R() < 0.7) {
      const cx = x0 + 1.4 + R() * (w - 2.8), cz = zf - 2 - R() * 2.5, c = pick(AWN)[0];
      G.box(cx - 0.04, top, cz - 0.04, cx + 0.04, top + 2.1, cz + 0.04, '#fff3de');
      G.add(CONE, cx, top + 2.25, cz, c, 1.5, 0.45, 1.5);
    }
    for (let i = 0; i < 2; i++) { const px = x0 + 0.5 + R() * (w - 2.2), pz = zb + 0.6 + R() * (dep - 7.5); G.box(px, top, pz, px + 1.2, top + 0.42, pz + 0.45, '#b5573f', R() < 0.5 ? '#5f8f3a' : '#ff6fa8'); }
  } else {
    const ov = 0.38, rh = Math.min(2.3, dep * 0.24), zm = (zf + zb) / 2, rc = pick(ROOF);
    G.quad([x0 - ov, top, zf + ov], [x1 + ov, top, zf + ov], [x1 + ov, top + rh, zm], [x0 - ov, top + rh, zm], rc);
    G.quad([x1 + ov, top, zb - ov], [x0 - ov, top, zb - ov], [x0 - ov, top + rh, zm], [x1 + ov, top + rh, zm], rc);
    G.tri([x1, top, zf], [x1, top, zb], [x1, top + rh, zm], wall); G.tri([x0, top, zb], [x0, top, zf], [x0, top + rh, zm], wall);
    const cx = x0 + 0.8 + R() * (w - 2.2), cz = zm + 1.4;
    G.box(cx, top + 0.3, cz, cx + 0.6, top + rh + 0.5, cz + 0.6, wall, '#8a5a48');
  }
  return x0 + du;
}

/** podloga miasteczka na jednej teksturze: plaza, deptak, ulice, schodki, plac i punkt widokowy */
function groundTex(R) {
  const c = document.createElement('canvas'), W = 2048, H = 1024, k = 16, x = c.getContext('2d'), X = (v) => (v + 64) * k, Y = (v) => (v + 32) * k;
  c.width = W; c.height = H;
  const rect = (x0, z0, x1, z1, col) => { x.fillStyle = col; x.fillRect(X(x0), Y(z0), (x1 - x0) * k, (z1 - z0) * k); };
  const hl = (z, col, lw = 1.5, x0 = -64, x1 = 64, dash) => { x.strokeStyle = col; x.lineWidth = lw; x.setLineDash(dash || []); x.beginPath(); x.moveTo(X(x0), Y(z)); x.lineTo(X(x1), Y(z)); x.stroke(); x.setLineDash([]); };
  const vl = (vx, col, lw, z0, z1) => { x.strokeStyle = col; x.lineWidth = lw; x.beginPath(); x.moveTo(X(vx), Y(z0)); x.lineTo(X(vx), Y(z1)); x.stroke(); };
  rect(-64, -32, 64, 32, '#8ea35c');
  // plaza: suchy piasek, mokry przy wodzie
  const sand = x.createLinearGradient(0, Y(ZB), 0, Y(32));
  sand.addColorStop(0, '#f2e0ac'); sand.addColorStop(0.45, '#e8d298'); sand.addColorStop(0.58, '#cfb884'); sand.addColorStop(1, '#bfae84');
  x.fillStyle = sand; x.fillRect(0, Y(ZB), W, H - Y(ZB));
  // deptak z plytek
  rect(-64, 22.4, 64, ZB, '#eee1c6');
  for (let z = 22.4; z < ZB; z += 0.9) hl(z, 'rgba(160,140,110,.35)', 1);
  for (let v = -64; v < 64; v += 1.8) vl(v, 'rgba(160,140,110,.28)', 1, 22.4, ZB);
  hl(ZB - 0.12, '#fff7e6', 5); hl(22.46, '#fff3de', 3);
  // Lungomare i chodnik pod domami
  rect(-64, 16.5, 64, 22.4, '#8f8a98'); hl(19.45, '#f6ecd6', 3, -64, 64, [26, 22]); hl(16.56, '#efe2c8', 4);
  rect(-64, ZA0, 64, 16.5, '#d9c8a9');
  for (let v = -64; v < 64; v += 1.25) vl(v, 'rgba(150,130,100,.3)', 1, ZA0, 16.5);
  // zbocze A, Via Roma, zbocze B, Via dei Limoni
  rect(-64, ZA1, 64, ZA0, '#c2b196');
  rect(-64, ZB0, 64, ZA1, '#dccbac'); rect(-64, -4.6, 64, 0.9, '#948e9a'); hl(-1.85, '#f6ecd6', 3, -64, 64, [26, 22]); hl(0.95, '#efe2c8', 3); hl(-4.65, '#efe2c8', 3); hl(ZA1 - 0.1, '#fff7e6', 4);
  rect(-64, ZB1, 64, ZB0, '#c2b196');
  rect(-64, -32, 64, ZB1, '#d6c5a6'); rect(-64, -24, 64, -19.3, '#a79d94'); hl(ZB1 - 0.1, '#fff7e6', 4);
  for (let v = -64; v < 64; v += 1.1) vl(v, 'rgba(120,105,95,.22)', 1, -24, -19.3);
  // gaj cytrynowy: trawa i grzadki
  rect(GROVE[0], ZB1, 64, ZB0, '#93a85a');
  for (let z = ZB1 + 0.8; z < ZB0; z += 3.5) hl(z, 'rgba(120,100,60,.45)', 9, GROVE[0] + 0.6, 63);
  // uliczki w poprzek: kamienne schodki
  for (const [a, b, z0, z1] of RAMPS) {
    rect(a, z1, b, z0, a === -3.5 ? '#eadcc0' : '#d3c3a5');
    for (let z = z1; z < z0; z += a === -3.5 ? 0.75 : 1) hl(z, 'rgba(120,100,80,.5)', 2, a, b);
    vl(a + 0.08, '#fff3de', 3, z1, z0); vl(b - 0.08, '#fff3de', 3, z1, z0);
  }
  // ogrodek pizzerii
  rect(-14.5, ZA1, -3.5, ZA0, '#8ea35c'); rect(-11.9, 9, -6.1, ZA0, '#d9a878');
  // plac: jasny kamien, szachownica i kregi wokol fontanny
  rect(PZA[0], PZA[2] - 0.8, PZA[1], ZB0, '#f0e2c6');
  for (let i = 0; i < 13; i++) for (let j = 0; j < 5; j++) if ((i + j) % 2) rect(PZA[0] + i * 2, PZA[2] + j * 2, PZA[0] + i * 2 + 2, PZA[2] + j * 2 + 2, '#e3d2b2');
  x.strokeStyle = '#c9a27c'; x.lineWidth = 5;
  for (const r of [3.6, 5.2]) { x.beginPath(); x.arc(X(0), Y(-11), r * k, 0, 6.3); x.stroke(); }
  rect(PZA[0], PZA[2] - 0.8, PZA[1], PZA[2], '#bda88a');
  // punkt widokowy
  rect(-64, ZC0, BEL, ZB0, '#efe2c6');
  for (let i = 0; i < 12; i++) for (let j = 0; j < 10; j++) if ((i + j) % 2) rect(-64 + i * 2, ZC0 + j * 2, -62 + i * 2, ZC0 + j * 2 + 2, '#e2d0ae');
  rect(-64, ZB0 - 0.8, BEL, ZB0, '#bda88a');
  x.strokeStyle = '#d5263a'; x.lineWidth = 6; x.beginPath(); x.arc(X(-51.5), Y(-13), 3.4 * k, 0, 6.3); x.stroke();
  // plamki, zeby nic nie bylo gladkie jak stol
  for (let i = 0; i < 2600; i++) { x.globalAlpha = 0.05 + R() * 0.09; x.fillStyle = R() < 0.5 ? '#fff6e0' : '#5a4a3a'; x.beginPath(); x.ellipse(R() * W, R() * H, 2 + R() * 9, 2 + R() * 6, R() * 3, 0, 6.3); x.fill(); }
  x.globalAlpha = 1;
  // brzegi przechodza w biel: dalej kolor daja wierzcholki terenu
  const fade = (x0, y0, x1, y1, w, h) => { const g = x.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(Math.min(x0, x1), Math.min(y0, y1), w, h); };
  fade(0, 0, 2 * k, 0, 2 * k, H); fade(W, 0, W - 2 * k, 0, 2 * k, H); fade(0, 0, 0, 2 * k, W, 2 * k); fade(0, H, 0, H - k, W, k);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

/** teren z siatki o zmiennym oczku: gesto w miasteczku, rzadko w gorach i pod morzem */
function terrain(tex) {
  const uniq = (a) => [...new Set(a.map((v) => +v.toFixed(2)))].sort((p, q) => p - q), span = (a, b, s) => Array.from({ length: Math.round((b - a) / s) + 1 }, (_, i) => a + i * s);
  const far = [68, 73, 79, 87, 97, 110, 126, 146, 172, 206, 250];
  const xs = uniq([...span(-64, 64, 2), BEL - 0.5, PZA[0], PZA[0] + 0.5, PZA[1] - 0.5, PZA[1], ...far, ...far.map((v) => -v)]);
  const zs = uniq([...span(-34, 32, 2), ZC1, ZC0, PZA[2] - 0.8, ZB0 - 0.8, 31, 29.3, -38, -43, -49, -57, -67, -79, -94, -112, -134, -160, -192, -232, -280, 36, 41, 48, 57, 68, 82, 100, 122, 150]);
  const nx = xs.length, nz = zs.length, P = new Float32Array(nx * nz * 3), U = new Float32Array(nx * nz * 2), C = new Float32Array(nx * nz * 3), I = [], c = new THREE.Color(), c2 = new THREE.Color();
  const SAND = 0xbfae84, GRASS = 0x8ea35c, WOOD = 0x6f8650, ROCK = 0x9a8088, SNOW = 0xffe9e0;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = xs[i], z = zs[j], y = landY(x, z), o = j * nx + i;
    P[o * 3] = x; P[o * 3 + 1] = y; P[o * 3 + 2] = z;
    U[o * 2] = (x + 64) / 128; U[o * 2 + 1] = 1 - (z + 32) / 64;
    if (Math.abs(x) <= 62 && z >= -30 && z <= 31) c.set(0xffffff);
    else if (y < 0.5) c.set(SAND).lerp(c2.set(0x7f8f86), clamp(-y / 4, 0, 1));
    else if (y < 26) c.set(SAND).lerp(c2.set(GRASS), clamp((y - 0.5) / 2, 0, 1)).lerp(c2.set(WOOD), clamp((y - 6) / 20, 0, 1) * (0.6 + 0.4 * noise(x * 3, z * 3)));
    else if (y < 95) c.set(WOOD).lerp(c2.set(ROCK), clamp((y - 26) / 45, 0, 1));
    else c.set(ROCK).lerp(c2.set(SNOW), clamp((y - 95) / 22, 0, 1));
    c.toArray(C, o * 3);
  }
  // miasteczko jest kanciaste i ma teksture, a gory i przyladki sa gladkie: dlugie trojkaty rzadkiej siatki nie rzucaja sie w oczy
  const J = [];
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + nx, cx = (xs[i] + xs[i + 1]) / 2, cz = (zs[j] + zs[j + 1]) / 2; (Math.abs(cx) < 64 && cz > -34 && cz < 32 ? I : J).push(a, b, b + 1, a, b + 1, a + 1); }
  const pa = new THREE.BufferAttribute(P, 3), ca = new THREE.BufferAttribute(C, 3);
  return [[I, new THREE.MeshLambertMaterial({ map: tex, vertexColors: true, flatShading: true })], [J, new THREE.MeshLambertMaterial({ vertexColors: true })]].map(([idx, mat]) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', pa); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('color', ca);
    g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.userData.own = true;
    return m;
  });
}

/** morze: plycizna, glebia, piana przy brzegu, drobne fale i zlota sciezka slonca */
function seaMesh(sun) {
  const u = { uT: { value: 0 }, uCam: { value: new V3() }, uSun: { value: new THREE.Vector2(sun.x, sun.z).normalize() } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1500, 900).rotateX(-PI / 2), new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec3 vW; uniform float uT; uniform vec3 uCam; uniform vec2 uSun;
      float hs(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        float shore = 29.3 + 70. * smoothstep(62., 122., abs(vW.x)), d = vW.z - shore;
        vec3 c = mix(vec3(.30, .76, .76), vec3(.09, .27, .52), smoothstep(0., 42., d));
        c = mix(c, vec3(.16, .2, .46), smoothstep(40., 260., d) * .6);
        float w = sin(d * 1.25 - uT * 1.3 + sin(vW.x * .19) * 1.4);
        float foam = smoothstep(.7, 1., w) * smoothstep(10., .5, d) + smoothstep(1.3, 0., d) * (.65 + .35 * sin(uT * 2. + vW.x * .7));
        c = mix(c, vec3(1., .97, .93), clamp(foam, 0., 1.) * .9);
        c += (sin(vW.x * .9 + uT * 1.1) * sin(vW.z * 1.3 - uT * .8) + sin(vW.x * 2.3 - uT * 1.7 + vW.z * .6) * sin(vW.z * 2.9 + uT * 1.3)) * .022;
        vec2 v = vW.xz - uCam.xz; float dist = length(v);
        float lane = pow(max(dot(v / max(dist, .001), uSun), 0.), 34.);
        float sp = step(.93 - lane * .45, hs(floor(vW.xz * 2.6) + floor(uT * 2.5)));
        c += vec3(1., .74, .46) * lane * (.3 + .8 * sp * (1. - smoothstep(30., 150., dist))) * smoothstep(3., 26., d);
        c = mix(c, vec3(.985, .65, .41), smoothstep(110., 640., dist) * .93);
        gl_FragColor = vec4(c, .55 + .45 * smoothstep(-.4, 3., d)); }`,
  }));
  m.position.set(0, SEA, 470);
  m.renderOrder = 1; m.frustumCulled = false; m.userData.own = true;
  m.tick = (dt, cam) => { u.uT.value += dt; u.uCam.value.copy(cam.position); };
  return m;
}

const CONE = new THREE.ConeGeometry(1, 1, 10), BALL = new THREE.IcosahedronGeometry(1, 1), BALL0 = new THREE.IcosahedronGeometry(1, 0);
/** drzewko cytrynowe: pien, zielona kula i cytryny */
function lemonTree() {
  const G = new Geo();
  G.box(-0.12, 0, -0.12, 0.12, 1.25, 0.12, '#7a5a40');
  G.add(BALL, 0, 1.95, 0, '#5f9a3a', 1.05, 0.95, 1.05); G.add(BALL0, 0.5, 2.5, 0.3, '#74ad45', 0.55);
  for (const [a, h] of [[0.3, 1.5], [1.6, 2.2], [2.7, 1.6], [3.9, 2.4], [5, 1.8], [5.8, 2.6], [1, 2.75]]) G.add(BALL0, Math.cos(a) * 0.95, h, Math.sin(a) * 0.95, '#ffe14d', 0.17, 0.2, 0.17);
  return G;
}
/** lodka: kadlub z dziobem, lawki i maszt z zaglem */
function boat(col, sail) {
  const G = new Geo();
  G.box(-0.55, 0, -1.1, 0.55, 0.5, 0.9, col, '#f3e6cc');
  G.tri([-0.55, 0, 0.9], [0.55, 0, 0.9], [0, 0, 1.7], col); G.quad([-0.55, 0, 0.9], [0, 0, 1.7], [0, 0.5, 1.75], [-0.55, 0.5, 0.9], col); G.quad([0, 0, 1.7], [0.55, 0, 0.9], [0.55, 0.5, 0.9], [0, 0.5, 1.75], col);
  G.tri([-0.55, 0.5, 0.9], [0.55, 0.5, 0.9], [0, 0.5, 1.75], '#f3e6cc');
  G.box(-0.6, 0.5, -1.15, 0.6, 0.58, 0.95, '#fff3de');
  if (sail) { G.box(-0.04, 0.5, -0.04, 0.04, 3, 0.04, '#7a5a40'); G.tri([0, 0.9, 0.08], [0, 2.9, 0.08], [0, 0.9, 1.5], sail); G.tri([0, 0.9, -0.08], [0, 0.9, -1.1], [0, 2.6, -0.08], '#fff3de'); }
  return G;
}

/** sosna pinia: cienki pien i plaski parasol z igiel */
const stonePine = (G, x, y, z, s) => {
  const h = 2.7 * s;
  G.box(x - 0.13 * s, y, z - 0.13 * s, x + 0.13 * s, y + h, z + 0.13 * s, '#7a5a40');
  G.add(BALL, x, y + h + 0.2 * s, z, '#4f7f3a', 1.7 * s, 0.62 * s, 1.7 * s); G.add(BALL0, x + 0.75 * s, y + h + 0.55 * s, z - 0.3 * s, '#63963f', 0.95 * s, 0.42 * s, 0.95 * s);
};
/** co bierze na molo: [nazwa, monety, jak czesto, kolor, ksztalt, dopowiedzenie] */
const FISH = [
  ['Sardynka', 3, 36, 0x9fc4e8, 0.8], ['Dorada', 6, 24, 0xf2c14e, 1.1], ['Ośmiornica', 9, 12, 0xe9739a, 1.2, 'Osiem rąk i żadna nie trzyma pizzy.'], ['Stary but', 1, 12, 0x7a5a40, 1, 'Ktoś tu łowił przed tobą.'],
  ['Złota rybka', 22, 6, 0xffc94d, 0.9, 'Spełnia jedno życzenie!'], ['Butelka', 8, 10, 0x8fd3b0, 0.9, 'W środku brzęczą monety.'],
];
const FISHG = new THREE.IcosahedronGeometry(0.3, 0).scale(1.5, 0.8, 0.45), TAILG = new THREE.ConeGeometry(0.2, 0.3, 4).rotateZ(PI / 2).translate(-0.52, 0, 0), BOBG = new THREE.SphereGeometry(0.14, 8, 6);
const DOLB = new THREE.IcosahedronGeometry(0.3, 1).scale(2.4, 0.82, 0.78), DOLF = new THREE.ConeGeometry(0.15, 0.36, 4).rotateZ(-0.5).translate(-0.02, 0.36, 0), DOLT = new THREE.ConeGeometry(0.24, 0.34, 4).rotateZ(-PI / 2).translate(-0.82, 0, 0).scale(1, 0.3, 1.7);
const DOLM = new THREE.MeshLambertMaterial({ color: 0x86a6c8, emissive: 0x2c4660, flatShading: true });
const RODG = new THREE.CylinderGeometry(0.016, 0.04, 1.7, 5).translate(0, 0.85, 0), RODM = new THREE.MeshLambertMaterial({ color: 0x8a6240 });
const FISHM = FISH.map((f) => new THREE.MeshLambertMaterial({ color: f[3], emissive: f[3], emissiveIntensity: 0.25, flatShading: true }));
const SMAKI = ['Pistacjowe!', 'Truskawkowe!', 'Stracciatella!', 'Cytrynowe, prosto z gaju!', 'Czekoladowe!', 'Malinowe z bitą śmietaną!'];
const CH_PIT = ['Szybciej niż moi mechanicy! Tylko im tego nie mówcie.', 'Dobre tempo. Jeszcze dwa treningi i biorę was do zespołu.', 'Spokojnie, opony i tak były zimne.'];
const CH_HELLO = (who) => ['Ciao, Anitka! Czekałem na ciebie.', 'Podobno prowadzisz sanie szybciej niż ja bolid.', `Mam dla ciebie list. ${who} prosił, żebym oddał ci go do rąk własnych!`];
const CH_AGAIN = ['Ciao, Anitka! Znowu ty!', 'List masz już w kolekcji. Ale zdjęcie zawsze możemy powtórzyć!'];
const CH_OUCH = ['Ała! To nie pit stop!', 'Ej! Kask został w bolidzie!', 'Auć! Czerwona flaga!', 'Mamma mia, za co?!'];
const FAN_SAY = [['Charles, jeszcze jedno zdjęcie!', 'To on! Naprawdę on!', 'Podpisał mi czapkę!', 'Ten bolid jest prawdziwy?'], ['Stoję tu od rana i było warto.', 'Uśmiech! Jeszcze raz!', 'Forza Ferrari!', 'On macha do wszystkich. Jaki miły!'], ['Wnuczka mi nie uwierzy.', 'Taki sławny, a taki grzeczny.', 'Zrobiłam czterdzieści zdjęć. Wszystkie ruszone.', 'Podobno czeka tu na kogoś.']];

export class Coast extends Town {
  static sub() { return 'Włoskie wybrzeże'; }

  async load(onP) {
    const M = MAPS.riwiera, B = this.base(M), sc = this.scene, R = rng(M.seed), pick = (a) => a[(R() * a.length) | 0];
    onP(0.15);
    this.split = true; this.R = 60;
    this.stnWhere = 'przy ulicach'; this.idleTip = 'Wejdź w świecące koło przy ulicy';
    this.bounds = [X0 + 0.4, ZC0 + 0.3, X1 - 0.4, 58];
    this.blocks = []; this.addr = [];
    this.env(85, 600);
    this.sun.position.set(-7, 4.4, 9);

    // znane budynki z modeli: pizzeria, sklep, oranzeria, muzeum, kosciol, brama, sanie i latarnia
    this.build(0, 'pizzeria', -9, 11.7, 0, 'pizza', null, 0, true);
    this.build(1, 'sklep', 24, ZB0 - 2.21, 0, 'shop', null, T1, true);
    this.build(2, 'oranzeria', 24, ZC0 - 2.47, 0, 'visit', 'dom6', T2, true);
    this.build(3, 'muzeum', -50, ZC0 - 2.55, 0, 'visit', 'dom5', T2, true);
    this.build(4, 'church', 0, ZC0 - 3.8, 0, null, null, T2, true);
    this.build(5, 'brama', X1 - 0.6, 19.4, -PI / 2, 'gate');
    this.build(6, 'sanie', -42.5, 24.2, PI / 2, 'night');
    // ogrodek pizzerii, zbocze za sklepem, mury placu i punktu widokowego
    this.rects.push([-14.5, ZA1, -3.5, ZA0 - 0.05], [20, ZB1, 28, ZB0 - 0.05], [PZA[0], ZB1, PZA[1], PZA[2] + 0.25], [PZA[0] - 0.3, PZA[2], PZA[0] + 0.3, -7.8], [PZA[1] - 0.3, PZA[2], PZA[1] + 0.3, -7.8], [X0 - 2, ZB0 - 1, BEL, ZB0 - 0.25], [BEL - 0.3, -17, BEL + 0.3, ZB0 - 1]);
    const hub = prop('fontanna', B.mat), tree = prop('choinka');
    hub.scale.setScalar(1.4); hub.position.set(0, T1, -11);
    tree.position.set(ROT[0], 0, ROT[1]);
    sc.add(hub, tree);
    this.circ.push([0, -11, 2.9], [ROT[0], ROT[1], 1.7]);
    this.walls.push([-2.9, -13.9, 2.9, -8.1, T1 + 3], [ROT[0] - 2.6, ROT[1] - 2.6, ROT[0] + 2.6, ROT[1] + 2.6, 9]);
    onP(0.3);

    // teren, morze, slonce nad woda
    this.gtex = groundTex(rng(M.seed + 3));
    sc.add(...terrain(this.gtex));
    this.sea = seaMesh(new V3(-0.42, 0, 1));
    sc.add(this.sea);
    const sc2 = document.createElement('canvas'), sx = sc2.getContext('2d');
    sc2.width = sc2.height = 128;
    const sg = sx.createRadialGradient(64, 64, 2, 64, 64, 64);
    sg.addColorStop(0, 'rgba(255,250,235,1)'); sg.addColorStop(0.16, 'rgba(255,214,150,.95)'); sg.addColorStop(0.42, 'rgba(255,150,90,.32)'); sg.addColorStop(1, 'rgba(255,120,80,0)');
    sx.fillStyle = sg; sx.fillRect(0, 0, 128, 128);
    this.sunTex = new THREE.CanvasTexture(sc2);
    const sun = (this.sunSp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.sunTex, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })));
    sun.position.set(-250, 42, 590); sun.scale.setScalar(230); sun.renderOrder = -5;
    sc.add(sun);

    // kamienice: trzy rzedy, kazdy dom ma numer i adres
    const G = new Geo(), GW = new Geo(), plates = [];
    const rows = [
      { st: 'Lungomare', zf: ZA0, zb: ZA1, y0: 0, h: T1, roof: 'flat', slope: 1, lv: 1, n0: 1, x: [[X0, -39], [-32, -14.5], [3.5, 32], [39, X1]] },
      { st: 'Via Roma', zf: ZB0, zb: ZB1, y0: T1, h: T2 - T1, roof: 'flat', slope: 1, lv: 1, n0: 2, x: [[-33, -20], [28, GROVE[0]]] },
      { st: 'Via dei Limoni', zf: ZC0, zb: ZC1, y0: T2, roof: 'gable', lv: 2, n0: 1, x: [[-41, -8], [8, 19.5], [28.5, X1]] },
    ];
    for (const r of rows) {
      let num = r.n0;
      for (const [xa, xb] of r.x) {
        const n = Math.max(1, Math.round((xb - xa) / 6.6)), ws = Array.from({ length: n }, () => 0.85 + R() * 0.3), sum = ws.reduce((a, b) => a + b, 0);
        let x = xa, top = 0;
        ws.forEach((w, i) => {
          const x1 = i === n - 1 ? xb : x + ((xb - xa) * w) / sum, h = r.h || FL * (3 + (R() < 0.45 ? 1 : 0));
          const dx = house(G, GW, R, { x0: x, x1, zf: r.zf, zb: r.zb, y0: r.y0, h, roof: r.roof, slope: r.slope, shop: r.roof === 'flat' && R() < 0.4, sideW: i === 0, sideE: i === n - 1 });
          this.addr.push({ x: dx, z: r.zf + 1.75, dx, dz: r.zf + 0.6, y: r.y0, name: `${r.st} ${num}`, lv: r.lv, st: r.st });
          plates.push([dx + 0.8, r.y0 + 1.76, r.zf + 0.08, num]);
          num += 2; x = x1; top = Math.max(top, r.y0 + h + (r.roof === 'flat' ? 0.9 : 2));
        });
        this.blocks.push([xa, r.zb, xb, r.zf]);
        if (r.zf > ZC0) this.rects.push([xa, r.zb, xb, r.zf]);
        this.walls.push([xa, r.zb, xb, r.zf, top]);
      }
    }
    // adresy specjalne: latarnik, muzeum i oranzeria
    this.addr.push({ x: 22.5, z: 47.2, dx: 22.5, dz: 48.9, r: PI, y: 0.5, name: 'Latarnia morska', lv: 3, st: 'Molo' }, { x: -47.9, z: ZC0 + 2.6, dx: -47.9, dz: ZC0 + 0.8, y: T2, name: 'Muzeum bolidów', lv: 2, st: 'Belvedere' }, { x: 25.7, z: ZC0 + 2.6, dx: 25.7, dz: ZC0 + 0.8, y: T2, name: 'Oranżeria', lv: 2, st: 'Via dei Limoni' });
    // molo, platforma latarni i rotunda z choinka
    for (let z = ZB - 0.5; z < PIER[2]; z += 1) { const y0 = pierY(z), y1 = pierY(z + 1), c = Math.round(z) % 2 ? '#b98a5e' : '#a87c54'; G.quad([PIER[0], y0, z], [PIER[0], y1, z + 1], [PIER[1], y1, z + 1], [PIER[1], y0, z], c); G.quad([PIER[0], y0 - 1.4, z], [PIER[0], y1 - 1.4, z + 1], [PIER[0], y1, z + 1], [PIER[0], y0, z], '#7a5a40'); G.quad([PIER[1], y0, z], [PIER[1], y1, z + 1], [PIER[1], y1 - 1.4, z + 1], [PIER[1], y0 - 1.4, z], '#7a5a40'); }
    for (let z = ZB + 1; z < PIER[2]; z += 3.4) for (const px of [PIER[0], PIER[1]]) { const y = pierY(z); G.box(px - 0.1, y - 2.2, z - 0.1, px + 0.1, y + 1, z + 0.1, '#6a4c36'); }
    for (const px of [PIER[0], PIER[1]]) G.quad([px, 0.85, ZB + 1], [px, pierY(PIER[2]) + 0.85, PIER[2]], [px, pierY(PIER[2]) + 0.97, PIER[2]], [px, 0.97, ZB + 1], '#fff3de');
    const cyl = new THREE.CylinderGeometry(1, 1, 1, 30);
    G.add(cyl, LH[0], -0.7, LH[1], '#c9b99c', LH[2], 2.4, LH[2]); G.add(cyl, ROT[0], -0.56, ROT[1], '#eee1c6', ROT[2], 1.2, ROT[2]);
    G.add(cyl, -51.5, T2 + 0.12, -13, '#d9cdb8', 3.1, 0.24, 3.1);
    // latarnia morska na koncu mola: bialo-czerwone pasy, galeryjka i swiatlo
    G.add(cyl, LH[0], 0.75, LH[1], '#c9b99c', 2.35, 0.5, 2.35);
    for (let i = 0; i < 5; i++) { const sg = new THREE.CylinderGeometry(1.77 - i * 0.13, 1.9 - i * 0.13, 1, 18); G.add(sg, LH[0], 1.85 + i * 1.7, LH[1], i % 2 ? '#d5263a' : '#fff3de', 1, 1.7, 1); sg.dispose(); }
    G.add(cyl, LH[0], 9.61, LH[1], '#3a4468', 1.75, 0.22, 1.75); GW.add(cyl, LH[0], 10.47, LH[1], '#ffe9b8', 0.95, 1.5, 0.95);
    G.add(CONE, LH[0], 11.77, LH[1], '#d5263a', 1.3, 1.1, 1.3); G.add(BALL0, LH[0], 12.4, LH[1], '#ffc94d', 0.16);
    face(G, [LH[0] + 0.55, 1, LH[1] - 1.9], [-1, 0, 0], [0, 0, -1])(0, 0, 1.1, 2, 0.02, '#6a4630');
    this.circ.push([LH[0], LH[1], 2.15]); this.walls.push([LH[0] - 2, LH[1] - 2, LH[0] + 2, LH[1] + 2, 12]);
    cyl.dispose();
    // balustrady: przy deptaku, nad placem i na punkcie widokowym
    const rail = (x0, z0, x1, z1, y) => { const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz), n = Math.max(1, Math.round(l / 2.2)); this.rects.push([Math.min(x0, x1) - 0.1, Math.min(z0, z1) - 0.1, Math.max(x0, x1) + 0.1, Math.max(z0, z1) + 0.1]); G.box(Math.min(x0, x1) - 0.06, y + 0.86, Math.min(z0, z1) - 0.06, Math.max(x0, x1) + 0.06, y + 1, Math.max(z0, z1) + 0.06, '#fff3de'); for (let i = 0; i <= n; i++) { const px = x0 + (dx * i) / n, pz = z0 + (dz * i) / n; G.box(px - 0.08, y, pz - 0.08, px + 0.08, y + 0.86, pz + 0.08, '#efe2c8'); } };
    rail(PZA[0], PZA[2] - 0.9, PZA[1], PZA[2] - 0.9, T2); rail(X0, ZB0 - 0.6, BEL, ZB0 - 0.6, T2); rail(BEL, ZB0 - 0.6, BEL, -16.5, T2);
    for (const [a, b] of [[X0, PIER[0]], [PIER[1], X1]]) for (let v = a; v < b; v += 16) { const e = Math.min(b, v + 12.5); if (e - v > 3 && Math.abs((v + e) / 2) > 7) rail(v, ZB - 0.1, e, ZB - 0.1, 0); }
    // pranie na sznurach nad uliczkami miedzy kamienicami
    const CLOTH = ['#fff3de', '#ff9dc4', '#d5263a', '#8fd3f0', '#ffe08a', '#fff3de', '#5fd08a'];
    for (const [xa, xb, z, y] of [[-39, -32, 12, 4.7], [-39, -32, 9.6, 5.6], [32, 39, 12, 4.7], [32, 39, 9.6, 5.6]]) {
      G.box(xa, y - 0.015, z - 0.015, xb, y + 0.015, z + 0.015, '#fff3de');
      for (let x = xa + 0.45; x < xb - 1;) { const w = 0.42 + R() * 0.5, h = 0.45 + R() * 0.55; G.quad([x, y - h, z], [x + w, y - h, z], [x + w, y, z], [x, y, z], pick(CLOTH)); x += w + 0.22 + R() * 0.5; }
    }
    // parasole i reczniki na plazy
    for (let x = -50; x <= 53; x += 8.5) {
      if (Math.abs(x) < 8 || (x > 16 && x < 29)) continue;
      const z = 27.5 + R() * 0.4, y = townY(x, z), [c1, c2] = pick(AWN);
      G.box(x - 0.04, y, z - 0.04, x + 0.04, y + 2.05, z + 0.04, '#fff3de');
      G.add(CONE, x, y + 2.22, z, c1, 1.45, 0.5, 1.45); G.add(BALL0, x, y + 2.5, z, c2, 0.09);
      this.circ.push([x, z, 0.16]);
      for (const s of [-1, 1]) {
        const tx = x + s * 0.95, tw = 0.36, c = pick(CLOTH);
        for (let k = 0; k < 4; k++) { const z0 = z - 0.65 + k * 0.4, z1 = z0 + 0.4; G.quad([tx - tw, townY(tx, z0) + 0.03, z0], [tx - tw, townY(tx, z1) + 0.03, z1], [tx + tw, townY(tx, z1) + 0.03, z1], [tx + tw, townY(tx, z0) + 0.03, z0], k % 2 ? '#fff3de' : c); }
      }
    }
    // wozek z lodami na deptaku
    {
      const [x, z] = GEL;
      G.box(x - 0.78, 0.4, z - 0.44, x + 0.78, 1.14, z + 0.44, '#fff3de', '#ff9dc4'); G.box(x - 0.8, 0.62, z - 0.46, x + 0.8, 0.8, z + 0.46, '#ff6fa8');
      for (const s of [-1, 1]) for (const k of [-1, 1]) { G.add(BALL0, x + s * 0.5, 0.27, z + k * 0.47, '#3a3040', 0.27, 0.27, 0.09); G.add(BALL0, x + s * 0.5, 0.27, z + k * 0.53, '#fff3de', 0.11, 0.11, 0.05); }
      G.box(x - 0.6, 0.22, z - 0.4, x + 0.6, 0.42, z + 0.4, '#e98aa8'); G.box(x + 0.78, 0.86, z - 0.04, x + 1.18, 0.92, z + 0.04, '#fff3de');
      G.box(x - 0.66, 1.14, z - 0.04, x - 0.58, 2.55, z + 0.04, '#fff3de');
      for (let i = 0; i < 8; i++) { const a0 = (i / 8) * 2 * PI, a1 = ((i + 1) / 8) * 2 * PI, cx = x - 0.62; G.tri([cx, 2.95, z], [cx + Math.sin(a0) * 1.3, 2.5, z + Math.cos(a0) * 1.3], [cx + Math.sin(a1) * 1.3, 2.5, z + Math.cos(a1) * 1.3], i % 2 ? '#fff3de' : '#ff6fa8'); }
      [['#ff9dc4', 0.1], ['#b7d98a', 0.42], ['#fff3de', 0.74]].forEach(([c, o], i) => { G.add(CONE, x - 0.2 + o, 1.26, z + (i % 2 ? 0.14 : -0.1), '#e0b070', 0.1, -0.3, 0.1); G.add(BALL0, x - 0.2 + o, 1.48, z + (i % 2 ? 0.14 : -0.1), c, 0.15); });
      this.circ.push([x, z, 0.95]);
    }
    const town = G.mesh(), wins = GW.mesh(GLOW);
    sc.add(town, wins);
    // swiatlo latarni: dwa snopy, ktore kraza nad zatoka
    {
      const lc = document.createElement('canvas'), lx = lc.getContext('2d'), lg = lx.createLinearGradient(0, 0, 0, 64);
      lc.width = 4; lc.height = 64;
      lg.addColorStop(0, '#fff'); lg.addColorStop(0.35, '#666'); lg.addColorStop(1, '#000');
      lx.fillStyle = lg; lx.fillRect(0, 0, 4, 64);
      this.lhTex = new THREE.CanvasTexture(lc);
      const bg = new THREE.ConeGeometry(4.2, 62, 14, 1, true).translate(0, -31, 0).rotateX(-PI / 2), bm = new THREE.MeshBasicMaterial({ color: 0xfff1c8, alphaMap: this.lhTex, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false });
      this.lhBeam = new THREE.Group();
      for (const r of [0, PI]) { const m = new THREE.Mesh(bg, bm); m.rotation.set(0.05, r, 0, 'YXZ'); m.renderOrder = 2; m.userData.own = true; this.lhBeam.add(m); }
      this.lhBeam.position.set(LH[0], 10.5, LH[1]);
      sc.add(this.lhBeam);
    }
    // mewy nad molo i zatoka
    {
      const wg = new THREE.BufferGeometry(), wm = new THREE.MeshBasicMaterial({ color: 0xfff6ea, side: THREE.DoubleSide });
      wg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.22, 0, 0, -0.16, 1, 0, -0.05], 3));
      this.gulls = Array.from({ length: 6 }, (_, i) => {
        const g = new THREE.Group(), a = new THREE.Mesh(wg, wm), b = new THREE.Mesh(wg, wm);
        b.scale.x = -1; a.userData.own = b.userData.own = true; g.add(a, b); g.scale.setScalar(1.25); sc.add(g);
        return { g, a, b, cx: i < 3 ? 17 + R() * 11 : -40 + R() * 70, cz: i < 3 ? 40 + R() * 14 : 46 + R() * 26, r: 6 + R() * 9, h: 8.5 + R() * 6, sp: (0.28 + R() * 0.2) * (R() < 0.5 ? -1 : 1), ph: R() * 6 };
      });
    }
    // tabliczki z numerami: jedna tekstura, jedna siatka
    const pc = document.createElement('canvas'), px = pc.getContext('2d'), PP = [], PU = [];
    pc.width = 512; pc.height = 256;
    px.textAlign = 'center'; px.textBaseline = 'middle'; px.font = "800 24px 'Barlow Condensed', sans-serif";
    plates.forEach(([x, y, z, num], i) => {
      const cx = (i % 8) * 64, cy = ((i / 8) | 0) * 32, u0 = cx / 512, u1 = (cx + 64) / 512, v1 = 1 - cy / 256, v0 = 1 - (cy + 32) / 256;
      px.fillStyle = '#fffaf0'; px.fillRect(cx + 2, cy + 2, 60, 28); px.strokeStyle = '#2f5f8a'; px.lineWidth = 3; px.strokeRect(cx + 3.5, cy + 3.5, 57, 25); px.fillStyle = '#23466a'; px.fillText(String(num), cx + 32, cy + 17);
      PP.push(x, y, z, x + 0.5, y, z, x + 0.5, y + 0.25, z, x, y, z, x + 0.5, y + 0.25, z, x, y + 0.25, z); PU.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
    });
    this.plateTex = new THREE.CanvasTexture(pc); this.plateTex.colorSpace = THREE.SRGBColorSpace;
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.Float32BufferAttribute(PP, 3)); pg.setAttribute('uv', new THREE.Float32BufferAttribute(PU, 2));
    const pm = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ map: this.plateTex }));
    pm.userData.own = true; sc.add(pm);
    onP(0.55);

    // lampy, lawki, cyprysy, stragany i lampki rozwieszone nad ulicami
    const glow = [], lamps = [], BULB = [0xffe9b8, 0xffc94d, 0xff6fa8, 0xd5263a, 0x5fd08a];
    const lamp = (x, z) => { const y = this.groundY(x, z); lamps.push([x, y, z, 0, 1.3]); glow.push([x, y + 3.15, z, B.lamp]); this.circ.push([x, z, 0.3]); };
    const string = (x0, y0, z0, x1, y1, z1, n, sag = 0.7) => { for (let i = 0; i <= n; i++) { const t = i / n; glow.push([lerp(x0, x1, t), lerp(y0, y1, t) - Math.sin(t * PI) * sag, lerp(z0, z1, t), BULB[(i + Math.round(x0)) % BULB.length]]); } };
    for (let x = -52; x <= 52; x += 13) if (Math.abs(x) > 8 && !(x > 17 && x < 28)) lamp(x, ZB - 0.75);
    for (let x = -50; x <= 54; x += 14.5) if (!RAMPS.some(([a, b]) => x > a - 1 && x < b + 1)) lamp(x, ZA1 - 0.55);
    for (let x = -36; x <= 54; x += 15) lamp(x, ZB1 - 0.6);
    for (const x of [-46, -22, 10, 44]) string(x, T1 + 4.3, ZB0 + 0.2, x, T1 + 4.3, ZA1 - 0.4, 7);
    for (const x of [-26, 22, 46]) string(x, 4.6, ZA0 + 0.2, x, 3.4, 22.6, 7);
    string(PZA[0] + 0.8, T1 + 4.6, PZA[2] + 0.4, PZA[1] - 0.8, T1 + 4.6, PZA[2] + 0.4, 14, 0.9); string(PZA[0] + 0.8, T1 + 4.6, PZA[2] + 0.4, 0, T1 + 3.6, -11, 7, 0.4); string(PZA[1] - 0.8, T1 + 4.6, PZA[2] + 0.4, 0, T1 + 3.6, -11, 7, 0.4);
    for (const x of [PIER[0], PIER[1]]) string(x, 1.25, ZB + 1, x, 1.75, PIER[2], 9, 0.25);
    string(X0 + 1, T2 + 1.3, ZB0 - 0.6, BEL, T2 + 1.3, ZB0 - 0.6, 9, 0.2);
    glow.push([LH[0], 10.9, LH[1], 0xfff1c8], [LH[0], 10.2, LH[1], 0xffc94d]);
    const benches = [], cyp = [];
    for (let x = -46; x <= 50; x += 11.5) if (Math.abs(x) > 8 && !(x > 16 && x < 29)) { benches.push([x, 0, ZB - 1.05, 0, 1.3]); this.circ.push([x, ZB - 1.05, 0.75]); }
    for (const x of [-7, 7]) { benches.push([x, T1, -15.1, 0, 1.3]); this.circ.push([x, -15.1, 0.75]); }
    for (const [x, z] of [[-13.2, 4.5], [-4.8, 4.5], [-13, 9.5], [21.2, -14], [26.8, -14], [21.5, -10.5], [-6.5, -28.5], [6.5, -28.5], [-6.6, -26], [6.6, -26], [20.6, -30], [27.6, -30], [-56.5, -29], [-43.5, -29]]) cyp.push([x, landY(x, z), z, R() * 6, 1.1 + R() * 0.5]);
    // na zboczach i przyladkach: cyprysy i pinie
    const GT = new Geo();
    for (let i = 0; i < 52; i++) { const x = -150 + R() * 300, z = ZC1 - 6 - R() * 70, y = landY(x, z) - 0.2; if (R() < 0.55) cyp.push([x, y, z, R() * 6, 1.4 + R() * 1.6]); else stonePine(GT, x, y, z, 1.3 + R() * 1.3); }
    for (let i = 0; i < 30; i++) { const s = R() < 0.5 ? -1 : 1, x = s * (66 + R() * 70), z = shoreZ(x) - 6 - R() * 60, y = landY(x, z) - 0.2; if (R() < 0.45) cyp.push([x, y, z, R() * 6, 1.4 + R() * 1.4]); else stonePine(GT, x, y, z, 1.2 + R() * 1.2); }
    for (const [x, z, s] of [[-57, -27.5, 1.5], [56.5, 23.6, 1.25], [-56.6, 23.4, 1.3]]) { stonePine(GT, x, landY(x, z), z, s); if (z > ZC0) this.circ.push([x, z, 0.3]); }
    sc.add(GT.mesh());
    for (const [m, x, z, r, s, cr] of [['stragan1', -9.5, -14.4, 0, 1.3, 1.3], ['stragan2', 9.5, -14.4, 0, 1.3, 1.3], ['stragan2', -20, ZB - 1.4, PI, 1.3, 1.3], ['stragan1', 41.6, ZB - 1.4, PI, 1.3, 1.3], ['znak', 54.5, 23.4, -PI / 2, 1.2, 0.4]]) { const o = prop(m, B.mat); o.position.set(x, this.groundY(x, z), z); o.rotation.y = r; o.scale.setScalar(s); sc.add(o); this.circ.push([x, z, cr]); }
    sc.add(instanced('lamp', lamps, B.mat), instanced('lawka', benches, B.mat), instanced('cyprys', cyp, B.mat));
    // gaj cytrynowy na wschodnim zboczu; drzewka trzesie sie laska w mini grze
    const lt = lemonTree(), ltm = lt.mesh();
    this.grove = [];
    for (let j = 0; j < 3; j++) for (let i = 0; i < 5; i++) {
      const x = GROVE[0] + 1.7 + i * 3.4 + (j % 2) * 1.2, z = -15.6 + j * 3.5, y = townY(x, z), m = new THREE.Mesh(ltm.geometry, LIT);
      m.position.set(x, y, z); m.rotation.y = R() * 6; m.scale.setScalar(0.86); sc.add(m);
      this.circ.push([x, z, 0.35]); this.grove.push({ x, z, y, m, wob: 0 });
    }
    ltm.userData.geo = true; ltm.visible = false; sc.add(ltm);
    this.groveAt = [49, -4.2]; this.groveBox = [GROVE[0] + 1, X1 - 1, 1.2];
    for (const [x, z] of [[-12.8, 6.5], [-5.2, 7], [22, -12], [-45, -22.5], [36, -23.4]]) { const m = new THREE.Mesh(ltm.geometry, LIT); m.position.set(x, landY(x, z), z); m.rotation.y = R() * 6; sc.add(m); if (z > ZC0 && !this.rects.some(([a, b, c, d]) => x > a && x < c && z > b && z < d)) this.circ.push([x, z, 0.35]); }
    // lodki na wodzie i dwie wysepki
    this.boats = [];
    [[14, 36, '#d5263a', 0], [30.5, 41, '#2f6a7a', 0], [-18, 44, '#f2c14e', '#fff3de'], [-52, 62, '#fff3de', '#d5263a'], [58, 78, '#3f7a5a', '#fff3de'], [-6, 96, '#ec8f6a', '#fff3de'], [86, 132, '#fff3de', '#ffc94d']].forEach(([x, z, c, s], i) => {
      const m = boat(c, s).mesh(); m.position.set(x, SEA - 0.12, z); m.rotation.y = R() * 6; m.scale.setScalar(i > 2 ? 1.7 : 1.25); sc.add(m); this.boats.push({ m, ph: R() * 6, r: m.rotation.y });
    });
    const isl = new Geo();
    isl.add(CONE, -190, 3, 330, '#8a7a80', 34, 16, 26); isl.add(CONE, -172, 1, 344, '#7f8a66', 22, 9, 18); isl.add(CONE, 240, 4, 420, '#8a7a80', 46, 22, 34);
    sc.add(isl.mesh());
    // obloki nad horyzontem, podswietlone zachodem; plyna powoli nad zatoka
    this.cloudM = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, opacity: 0.86, depthWrite: false });
    this.clouds = [[-360, 78, 520, 1.25], [-90, 96, 640, 1.5], [130, 66, 560, 1], [330, 88, 600, 1.4], [-560, 62, 360, 1.1], [500, 70, 320, 1]].map(([x, y, z, s]) => {
      const C = new Geo();
      for (let k = 0; k < 5; k++) { const px = (k - 2) * 15 * s + R() * 6, pz = R() * 10 - 5, w = (13 + R() * 9) * s; C.add(BALL, px, -2.2 * s, pz, '#f0a79c', w, 4.2 * s, w * 0.7); C.add(BALL, px + R() * 5, (2 + R() * 4) * s, pz, k % 2 ? '#ffe9d6' : '#ffd8c0', w * 0.82, (5 + R() * 3) * s, w * 0.6); }
      const m = C.mesh(this.cloudM); m.position.set(x, y, z); m.renderOrder = -4; sc.add(m);
      return m;
    });
    // delfiny: co jakis czas wyskakuja z wody w zatoce (host losuje gdzie, widac je na obu telefonach)
    this.dol = [0, 1].map(() => { const m = new THREE.Group(); m.add(new THREE.Mesh(DOLB, DOLM), new THREE.Mesh(DOLF, DOLM), new THREE.Mesh(DOLT, DOLM)); m.rotation.order = 'YXZ'; m.visible = false; sc.add(m); return { m, t0: -9 }; });
    this.rods = []; this.fly = [];
    onP(0.75);

    // mieszkancy, elf od mini gier i skuter pod pizzeria
    for (const [k, x, z, r] of [['rybak', 24.2, 38.5, PI / 2], ['signora', 4.4, -7.3, -2.6], ['bambina', -5.4, 23.9, 0.6], ['turysta', 9.4, 24.3, 0.2], ['signora', -24, ZC0 + 1.2, 0.3], ['rybak', 49.5, 24.4, -1.2]]) this.addFolk(k, x, z, r);
    this.addGiver(-8.6, -12.6, 0.6);
    this.addVeh('skuter', -17, 17.9, PI / 2);
    // pod drzwi wychodza po pizze
    this.res = ['signora', 'rybak', 'bambina'].map((k) => { const n = new Npc(k); n.group.visible = false; sc.add(n.group); return { n, until: 0 }; });

    // punkt widokowy: bolid, Charles i fani z aparatami
    try {
      const car = prop('bolid'), cg = geo('bolid');
      if (!cg.boundingBox) cg.computeBoundingBox();
      car.scale.setScalar(4.4); car.position.set(CAR[0], T2 + 0.24 - cg.boundingBox.min.y * 4.4, CAR[1]); car.rotation.y = CAR[2];
      sc.add(car);
    } catch (e) { console.warn('bolid', e); }
    this.circ.push([CAR[0], CAR[1], 2.5]); this.walls.push([-53.6, -15.1, -49.4, -10.9, T2 + 1.6]);
    this.pit = PIT; this.pitAt = [CAR[0], CAR[1]];
    const cn = new Npc('charles');
    this.ch = { n: cn, x: CH_HOME[0], z: CH_HOME[1], y: T2, r: 2.2, r0: 2.2, home: CH_HOME, st: 0, cd: 6, tall: 2.25 };
    cn.group.position.set(this.ch.x, T2, this.ch.z); cn.group.rotation.y = this.ch.r; cn.play('idle');
    sc.add(cn.group);
    this.fans = [['bambina', -43.7, -9.2], ['turysta', -43.1, -12.5], ['signora', -43.9, -15.7]].map(([k, x, z], i) => this.addFolk(k, x, z, Math.atan2(this.ch.x - x, this.ch.z - z), { say: FAN_SAY[i] }));

    // start: na deptaku, z widokiem na cale miasteczko
    this.spawn(-7.5, 20.6);

    // stanowiska mini gier
    this.beams();
    for (const [k, x, z] of [['pizza', -13.4, 15.4], ['zdjecie', 8.6, -9.4], ['wyscig', 31, 24.1], ['skarb', -30, 24.1], ['cytryny', this.groveAt[0], this.groveAt[1]], ['pitstop', -55, -18.6]]) this.addStation(k, x, z);
    sc.add(glowAt(this.stnGlow), glowAt(glow));
    this.photoSpots = [[-6.5, 24.2], [22.5, 42.5], [-55.4, -9.4], [0, -7.6], [10, ZC0 + 3]];

    // rzeczy do rozbicia, monety i listy
    this.initSmash();
    const stn = this.stations.map((s) => [s.x, s.z]), side = [[X0 + 2, 22.9, X1 - 4, ZB - 1.9], [X0 + 2, ZB + 0.8, X1 - 2, 29.4], [PZA[0] + 1, PZA[2] + 1, PZA[1] - 1, ZB0 - 0.5], [X0 + 1.5, ZC0 + 1, BEL - 1.5, ZB0 - 2], [X0 + 2, ZA0 + 0.5, X1 - 2, 16.2], [X0 + 2, 1, X1 - 2, ZA1 - 0.9], [-39, ZC0 + 0.8, X1 - 2, ZC0 + 1.4]];
    // pod drzwiami z adresem nic nie stoi: tam podjezdza skuter z pizza
    const bs = this.floorSpots(26, { clear: 0.9, apart: 3.6, far: 4.5, R, skip: [...stn, ...this.addr.map((a) => [a.x, a.z])], zones: side });
    bs.forEach(([x, z], i) => this.addBrk(B.brk[i % B.brk.length], x, z, { r: R() * 6, y: this.groundY(x, z), re: 40, s: 1.15 }));
    // monety: wzdluz deptaku, po schodach, na molo i wysoko nad rotunda
    for (const [a, b, z] of [[-44, -34, 24.3], [-24, -14, 24.3], [8, 18, 24.3], [34, 44, 24.3], [-30, -22, -2], [24, 32, -2], [-10, -2, -21.6], [30, 38, -21.6]]) this.coinRow(a, z, b, z, 6);
    this.coinRow(0, ZA0 - 0.5, 0, ZA1 + 0.5, 7); this.coinRow(-35.5, ZA0 - 0.5, -35.5, ZA1 + 0.5, 6); this.coinRow(16.5, ZB0 - 0.5, 16.5, ZB1 + 0.5, 6);
    this.coinRow(22.5, 29, 22.5, 44, 9);
    for (let i = 0; i < 10; i++) { const q = (i / 10) * 2 * PI; this.coins.put(Math.sin(q) * 4.1, T1 + 0.32, -11 + Math.cos(q) * 4.1); }
    for (const [x, z] of [[ROT[0] + 3.4, ROT[1]], [ROT[0] - 3.4, ROT[1]], [LH[0], LH[1] - 3.6], [-45, -21.5], [49, -12]]) this.coins.put(x, this.groundY(x, z) + 3.35, z, 5);
    bs.slice(0, 5).forEach(([x, z]) => this.coinRow(x - 1.7, z, x + 1.7, z, 5, 2.1));
    for (const [x, z] of this.floorSpots(16, { clear: 0.6, apart: 2.6, far: 2, skip: [...bs, ...stn], R })) this.coins.put(x, this.groundY(x, z) + 0.32, z);
    hide(this, 3);
    onP(1);
  }

  // ------------------------------------------------------------ teren i kolizje
  groundY(x, z) {
    if (z > ZB) {
      if (x > PIER[0] && x < PIER[1] && z < PIER[2] + 0.6) return pierY(z);
      if (Math.hypot(x - LH[0], z - LH[1]) < LH[2]) return 0.5;
      if (Math.hypot(x - ROT[0], z - ROT[1]) < ROT[2]) return 0;
    }
    return townY(x, z);
  }
  /** brzeg mapy: w morze wchodzi sie tylko po molo i na platforme latarni */
  edge(p, rad) {
    const zs = 30.6 - rad;
    if (p.z <= zs) return;
    const dx = p.x - LH[0], dz = p.z - LH[1], l = Math.hypot(dx, dz), a = PIER[0] + rad, b = PIER[1] - rad;
    if (l <= LH[2] - rad) return;
    if (p.x > a - 0.7 && p.x < b + 0.7 && p.z <= PIER[2] + 1) { p.x = clamp(p.x, a, b); return; }
    if (l < LH[2] + 2.5 && p.z > PIER[2] - 1) { const r = LH[2] - rad; p.x = LH[0] + (dx / (l || 1)) * r; p.z = LH[1] + (dz / (l || 1)) * r; return; }
    p.z = zs;
  }
  freeAt(x, z, c = 0.5) {
    const [a, b, e, f] = this.bounds;
    return x > a + c && x < e - c && z > b + c && z < f - c && this.rects.every(([p, q, r, s]) => x < p - c || x > r + c || z < q - c || z > s + c) && this.circ.every(([cx, cz, r]) => Math.hypot(x - cx, z - cz) > r + c);
  }
  /** plaskie miejsca, po ktorych sie chodzi: ulice, deptak, plaza, plac, punkt widokowy i molo */
  get flat() {
    return (this.zones ||= [[X0 + 2, 22.8, X1 - 3, ZB - 0.6], [X0 + 2, ZA0 + 0.6, X1 - 3, 22], [X0 + 2, ZB + 0.8, X1 - 2, 29.6], [X0 + 2, ZB0 + 0.5, X1 - 2, ZA1 - 0.7], [PZA[0] + 1, PZA[2] + 0.8, PZA[1] - 1, ZB0], [-39, ZC0 + 0.7, X1 - 2, ZB1 - 0.7], [X0 + 1.5, ZC0 + 0.8, BEL - 1.2, ZB0 - 1.6], [PIER[0] + 0.7, ZB + 2, PIER[1] - 0.7, PIER[2] - 1.5]]);
  }
  floorSpots(n, { clear = 0.5, apart = 2.2, far = 2.4, R = Math.random, skip = [], zones = this.flat } = {}) {
    const out = [], area = zones.map(([a, b, c, d]) => (c - a) * (d - b)), sum = area.reduce((p, q) => p + q, 0);
    for (let t = 0; t < 900 && out.length < n; t++) {
      let k = R() * sum, i = 0;
      while (i < zones.length - 1 && k > area[i]) k -= area[i++];
      const [a, b, c, d] = zones[i], x = a + R() * (c - a), z = b + R() * (d - b);
      if (!this.freeAt(x, z, clear + 0.25) || this.doors.some((q) => Math.hypot(q.x - x, q.z - z) < 2.4 + clear) || Math.hypot(x - this.veh.x, z - this.veh.z) < 2.6) continue;
      if (this.pl.every((p) => Math.hypot(x - p.x, z - p.z) > far) && [...out, ...skip].every((o) => Math.hypot(o[0] - x, o[1] - z) > apart)) out.push([x, z]);
    }
    return out;
  }

  // ------------------------------------------------------------ to, czego potrzebuja mini gry
  pizzaLvl() { return Math.max(bag.pizza || 1, ...this.g.players.map((p) => p?.pizza || 1)); }
  /** Grand Prix: petla przez wszystkie trzy ulice, raz w jedna, raz w druga strone */
  track() {
    const cp = [[16, 19.4], [-14, 19.4], [-35.5, 12], [-35.5, 2.5], [-24, -2], [-16.5, -8], [-16.5, -17.5], [0, -21.6], [16.5, -17.5], [16.5, -8], [28, -2], [35.5, 4], [35.5, 12], [27, 20.5]];
    return { cp: Math.random() < 0.5 ? cp : [...cp].reverse(), T: 105 };
  }
  /** zdjecie robi sie z morzem za plecami: aparat staje od strony gor */
  shotDir() { return [0.25, -1]; }
  /** skarby zakopane sa w piasku na plazy */
  digSpots() { return this.floorSpots(3, { clear: 1.2, apart: 12, far: 6, zones: [[X0 + 3, ZB + 0.9, PIER[0] - 2, 29.5], [PIER[1] + 2, ZB + 0.9, X1 - 3, 29.5]] }); }
  /** ktos wychodzi przed drzwi po pizze i dziekuje */
  knock(a, text) {
    const r = this.res[(this.resI = ((this.resI || 0) + 1) % this.res.length)], y = a.y ?? this.groundY(a.dx, a.dz);
    Object.assign(r, { x: a.dx, z: a.dz, y, until: this.t + 4.2 });
    r.n.group.visible = true; r.n.group.position.set(a.dx, y, a.dz); r.n.group.rotation.y = a.r || 0;
    r.n.play('cheer', { restart: true });
    this.g.parts.poof(a.dx, y, a.dz);
    const it = this.g.labels.say(text, () => new V3(a.dx, y + 2.3, a.dz), 3.4);
    it.n.classList.add('long');
  }

  // ------------------------------------------------------------ skuter we dwoje: jedno gaz i hamulec, drugie kierownica
  get duoRide() { const v = this.veh; return !this.g.solo && v.drv >= 0 && v.pas >= 0; }
  mounted(q) {
    if (!this.duoRide) { if (q.me && q.ride === 0 && !this.vehTip) { this.vehTip = true; radio('Mechanik', this.g.solo ? 'Drążek pokazuje, dokąd jechać. Pod górkę skuter też daje radę!' : `W pojedynkę kierujesz normalnie. Gdy wsiądzie ${this.g.mate}, podzielicie się: ty gaz i hamulec, a ${this.g.mate} kierownica.`, { t: 5 }); } return; }
    const v = this.veh;
    v.st = v.stIn = 0; v.th = 0;
    if (!this.splitTip) { this.splitTip = true; radio('Mechanik', this.my.ride === 0 ? `We dwoje jedziecie razem: ty dodajesz gazu i hamujesz (drążek w górę i w dół), a ${this.g.mate} skręca.` : `We dwoje jedziecie razem: ty skręcasz (drążek w lewo i w prawo), a ${this.g.mate} dodaje gazu i hamuje.`, { t: 6.5 }); }
  }
  drive(dt) {
    const v = this.veh;
    if (!this.duoRide) return super.drive(dt);
    const K = v.K, p = this.my, s = p.rd ? Z0 : readStick(), max = K.v * (1 + 0.12 * upLvl('nitro')), th = Math.abs(s.y) > 0.16 ? clamp(-s.y * 1.15, -1, 1) : 0, tv = th >= 0 ? max * th : max * 0.42 * th;
    this.look(dt);
    v.th = th;
    v.v = damp(v.v, tv, Math.abs(tv) > Math.abs(v.v) ? K.acc : 3.2, dt);
    // kierownice trzyma druga osoba; gdy przestaje przysylac, kola wracaja na wprost
    if (this.t - (v.stAt || 0) > 0.45) v.stIn = 0;
    v.st = damp(v.st || 0, v.stIn || 0, 13, dt);
    v.r -= v.st * K.turn * 0.78 * dt * clamp(Math.abs(v.v) / 2.4, 0, 1) * (v.v < 0 ? -1 : 1);
    this.roll(dt);
    // w ruchu 30 razy na sekunde, na postoju wystarczy kilka
    const gap = Math.abs(v.v) < 0.05 && !th && Math.abs(v.st) < 0.02 ? 0.25 : 0.033;
    this.vpT = Math.min(this.vpT || 0, gap) - dt;
    if (this.vpT <= 0) { this.vpT = gap; this.g.net.send('ev', { k: 'vp', d: [+v.x.toFixed(2), +v.z.toFixed(2), +v.r.toFixed(3), +v.v.toFixed(1), +th.toFixed(2), +v.st.toFixed(2)] }); }
  }
  /** pasazer: drazek w lewo i w prawo to kierownica */
  steer(dt) {
    const v = this.veh;
    if (!this.duoRide) return;
    const s = this.my.rd ? Z0 : readStick(), st = Math.abs(s.x) > 0.14 ? clamp(s.x * 1.25, -1, 1) : 0;
    v.st = st;
    this.stT = (this.stT || 0) - dt;
    if (this.stT <= 0 && (st || this.stSent)) { this.stT = 0.033; this.stSent = st; this.g.net.send('ev', { k: 'st', d: +st.toFixed(2) }); }
  }
  on_st(d) { const v = this.veh; if (v.drv === this.my.i) { v.stIn = clamp(+d || 0, -1, 1); v.stAt = this.t; } }
  on_vp(d) { const v = this.veh; if (v.drv >= 0 && v.drv !== this.my.i) { [v.tx, v.tz, v.tr, v.tv, v.th] = d; if (v.pas !== this.my.i) v.st = d[5]; } }
  extra() { return this.duoRide ? null : super.extra(); }
  rq_swapseat(_, p) { const v = this.veh; if (this.duoRide && Math.abs(v.v) < 1.6 && this.pl[p]?.ride !== undefined) this.cast('swapseat', {}); }
  on_swapseat() {
    const v = this.veh, a = this.pl[v.drv], b = this.pl[v.pas];
    if (!a || !b) return;
    [v.drv, v.pas] = [v.pas, v.drv];
    a.ride = 1; b.ride = 0;
    a.hero.group.position.z = v.K.dz[1]; b.hero.group.position.z = v.K.dz[0];
    Object.assign(v, { v: 0, st: 0, stIn: 0, th: 0, tx: undefined });
    A.play('whoosh'); this.g.parts.poof(v.x, this.groundY(v.x, v.z) + 0.6, v.z);
    big('Zamiana!', this.my.ride === 0 ? 'teraz ty dodajesz gazu' : 'teraz ty skręcasz', 1.3, '#ffc94d');
  }

  // ------------------------------------------------------------ poczatek i to, co dzieje sie co klatke
  startMore() {
    const g = this.g, c = this.ch, bar = () => { const b = el('b'); return [el('div.bar', null, b), b]; };
    const [tb, td] = bar(), [sb, sd] = bar();
    this.spl = { box: el('div.split'), th: el('div.sp', null, el('i', { html: ICON.gas }), tb, el('span')), st: el('div.sp', null, el('i', { html: ICON.steer }), sb, el('span')), td, sd };
    this.spl.box.append(this.spl.th, this.spl.st, el('button', { type: 'button', 'aria-label': 'Zamiana miejsc', html: ICON.swap, onclick: () => { A.unlock(); A.play('tap'); if (Math.abs(this.veh.v) < 1.6) this.ask('swapseat', {}); else big('Najpierw stańcie', null, 0.9, '#ff9dc4'); } }));
    this.spl.box.style.display = 'none';
    this.hud.append(this.spl.box);
    g.labels.tag('Charles', () => (this.dist(this.my, c.x, c.z) < 16 ? this.tv2.set(c.x, c.y + 2.35, c.z) : null), 'npc');
    g.labels.tag('Lody', () => (this.dist(this.my, GEL[0], GEL[1]) < 9 && this.my.ride === undefined ? new V3(GEL[0] - 0.6, 3.3, GEL[1]) : null), 'npc');
    g.labels.tag('Łowisko', () => (this.my.z > 27 && this.my.z < 40 && Math.abs(this.my.x - LH[0]) < 4 && !this.my.fish && this.my.ride === undefined ? new V3(LH[0], 2.9, 40) : null), 'npc');
    this.adrTag = g.labels.tag('', () => { const a = this.adr; return a ? new V3(a.dx, a.y + 3.3, a.dz) : null; }, 'st');
    if (!bag.riw) { bag.riw = 1; save(); }
  }
  hello() {
    radio('Elf Zadaniowy', this.g.solo ? 'Benvenuta na Riwierze! Pizza czeka pod pizzerią, a mini gry w świecących kołach. Na punkcie widokowym, wysoko po lewej, ktoś sławny robi sobie zdjęcia…' : 'Benvenuti na Riwierze! Pizza czeka pod pizzerią, a mini gry w świecących kołach. Na punkcie widokowym, wysoko po lewej, ktoś sławny robi sobie zdjęcia…', { t: 7 });
  }
  helpMore(row) {
    return [row('pizza', 'Pizza', this.g.solo ? ': koło pod pizzerią. Rozwieź zamówienia pod adresy z tabliczek na domach, zanim pizza wystygnie.' : ': koło pod pizzerią. Rozwieźcie zamówienia pod adresy z tabliczek na domach, zanim pizza wystygnie.'),
      row('steer', 'Skuter we dwoje', ': kto siedzi z przodu, dodaje gazu i hamuje (drążek w górę i w dół). Kto siedzi z tyłu, skręca (drążek w lewo i w prawo). W pojedynkę kieruje się normalnie.'),
      row('fish', 'Molo', ': przy brzegu mola zarzuć wędkę i zatnij, gdy spławik zanurkuje. Czasem bierze coś więcej niż ryba.'),
      row('wrench', 'Pit stop', ': koło przy bolidzie na punkcie widokowym. Cztery koła na czas, a Charles patrzy na stoper.')];
  }
  more(dt) {
    const g = this.g, p = this.my, v = this.veh, t = this.t;
    this.sea.tick(dt, g.cam);
    for (const b of this.boats) { b.m.position.y = SEA - 0.1 + Math.sin(t * 1.1 + b.ph) * 0.09; b.m.rotation.set(Math.sin(t * 0.9 + b.ph) * 0.05, b.r + Math.sin(t * 0.2 + b.ph) * 0.12, Math.sin(t * 1.3 + b.ph) * 0.07); }
    for (const tr of this.grove) if (tr.wob > 0) { tr.wob = Math.max(0, tr.wob - dt * 2.6); const q = Math.sin(tr.wob * 24) * tr.wob * 0.13; tr.m.scale.set(0.86 * (1 + q), 0.86 * (1 - q), 0.86 * (1 + q)); tr.m.rotation.z = q * 0.5; }
    for (const r of this.res) if (r.n.group.visible) { r.n.update(dt); if (t > r.until) { r.n.group.visible = false; g.parts.poof(r.x, r.y, r.z); } }
    // latarnia omiata zatoke, mewy kraza nad molo
    this.lhBeam.rotation.y = t * 0.45;
    for (const b of this.gulls) { const a = t * b.sp + b.ph, fl = Math.sin(t * 7 + b.ph) * 0.55; b.g.position.set(b.cx + Math.sin(a) * b.r, b.h + Math.sin(t * 0.6 + b.ph) * 0.9, b.cz + Math.cos(a) * b.r); b.g.rotation.y = a + (b.sp > 0 ? PI / 2 : -PI / 2); b.a.rotation.z = fl; b.b.rotation.z = -fl; }
    for (const c of this.clouds) { c.position.x += dt * 0.55; if (c.position.x > 640) c.position.x = -640; }
    if (g.net.host && this.live && t > (this.dolT ?? 8)) {
      this.dolT = t + 9 + Math.random() * 10;
      let x = -34 + Math.random() * 78; if (x > 12 && x < 33) x += 22;
      this.cast('dolph', { x: +x.toFixed(1), z: +(38 + Math.random() * 15).toFixed(1), r: +(Math.random() * 6.28).toFixed(2), n: Math.random() < 0.45 ? 2 : 1 });
    }
    for (const d of this.dol) {
      const k = (t - d.t0) / 1.45, m = d.m;
      if (!(k >= 0 && k <= 1)) { if (m.visible) { m.visible = false; g.parts.sparkle(m.position.x, SEA + 0.2, m.position.z, 9, 0xffffff); } continue; }
      const s = k * 4.4, fx = Math.sin(d.r), fz = Math.cos(d.r);
      if (!m.visible) { m.visible = true; g.parts.sparkle(d.x, SEA + 0.2, d.z, 9, 0xffffff); }
      m.position.set(d.x + fx * s, SEA - 0.45 + Math.sin(k * PI) * 1.75, d.z + fz * s); m.rotation.set(0, d.r - PI / 2, Math.cos(k * PI) * 0.95);
    }
    // wedki: moja pilnuje brania, a zylke i splawik widac u obojga
    const mf = p.fish;
    if (mf && this.live) { if (mf.st === 1 && t > mf.biteT) this.cast('fish', { p: p.i, e: 'bite' }); else if (mf.st === 2 && t > mf.t0 + 1.05) this.cast('fish', { p: p.i, e: 'end', k: -3 }); }
    this.pl.forEach((q, i) => {
      const f = q.fish, r = this.rods?.[i];
      if (!f || !r) return;
      const by = SEA + 0.07 + Math.sin(t * 3 + i) * 0.03 - (f.st === 2 ? 0.16 + Math.sin(t * 28) * 0.04 : 0), a = r.line.geometry.attributes.position;
      // wedka wychodzi z rak, zylka z jej czubka; przy braniu kij sie ugina
      const sr = Math.sin(q.r), cr = Math.cos(q.r), hx = q.x + sr * 0.32, hy = q.y + 0.95, hz = q.z + cr * 0.32, tilt = 0.85 + (f.st === 2 ? 0.22 + Math.sin(t * 30) * 0.05 : 0), st = Math.sin(tilt) * 1.7;
      r.bob.position.set(f.bx, by, f.bz);
      r.stick.position.set(hx, hy, hz); r.stick.rotation.set(tilt, q.r, 0);
      a.setXYZ(0, hx + sr * st, hy + Math.cos(tilt) * 1.7, hz + cr * st); a.setXYZ(1, f.bx, by + 0.1, f.bz); a.needsUpdate = true;
    });
    if (this.fly?.length) {
      for (const o of this.fly) {
        const k = Math.min(1, (t - o.t0) / 0.7), q = o.q;
        o.m.position.set(lerp(o.ax, q.x, k), lerp(SEA, q.y + 1.5, k) + Math.sin(k * PI) * 2.2, lerp(o.az, q.z, k)); o.m.rotation.set(0, t * 9, k * 5);
        if (k >= 1) { o.done = true; o.m.removeFromParent(); this.caught(o); }
      }
      this.fly = this.fly.filter((o) => !o.done);
    }
    // podzial sterowania: kto co robi, widac na tabliczce
    const S = this.spl, duo = this.duoRide && p.ride !== undefined;
    if (S && (S.on !== duo)) { S.on = duo; S.box.style.display = duo ? '' : 'none'; }
    if (duo) {
      const drv = p.ride === 0, mate = g.mate, set = (e, s) => { if (e.textContent !== s) e.textContent = s; };
      S.th.classList.toggle('me', drv); S.st.classList.toggle('me', !drv);
      set(S.th.lastChild, drv ? 'Ty: gaz' : `${mate}: gaz`); set(S.st.lastChild, drv ? `${mate}: skręt` : 'Ty: skręt');
      S.td.style.left = 50 + clamp(v.th || 0, -1, 1) * 42 + '%'; S.sd.style.left = 50 + clamp(v.st || 0, -1, 1) * 42 + '%';
    }
    // tabliczka z adresem najblizszego domu
    this.adrT = (this.adrT || 0) - dt;
    if (this.adrT <= 0) {
      this.adrT = 0.3;
      let best = null, bd = 8.5;
      for (const a of this.addr) { const d = Math.hypot(p.x - a.x, p.z - a.z); if (d < bd && Math.abs((a.y ?? 0) - p.y) < 2.5) { bd = d; best = a; } }
      if (best !== this.adr && this.adrTag) { this.adr = best; if (best) { this.adrTag.n.textContent = best.name; this.adrTag.n.hw = 0; } }
    }
    this.charles(dt);
  }

  // ------------------------------------------------------------ Charles na punkcie widokowym
  charles(dt) {
    const g = this.g, c = this.ch, t = this.t, n = c.n;
    // fani co chwile blyskaja aparatami
    this.flashT = (this.flashT ?? 2) - dt;
    if (this.flashT <= 0 && this.dist(this.my, c.x, c.z) < 40) {
      const f = this.fans[(Math.random() * this.fans.length) | 0];
      this.flashT = 0.9 + Math.random() * 2.4;
      g.parts.sparkle(f.x + Math.sin(f.r) * 0.4, f.y + 1.45, f.z + Math.cos(f.r) * 0.4, 5, 0xffffff);
      if (c.st === 0 && Math.random() < 0.3) { n.play(Math.random() < 0.5 ? 'wave' : 'cheer', { restart: true }); c.poseT = t + 1.6; }
    }
    if (c.poseT && t > c.poseT && c.st === 0) { c.poseT = 0; n.play('idle'); }
    const her = this.pl[c.to];
    // kiedy ona czyta list, Charles cierpliwie czeka: zegar powitania stoi
    if (her?.rd && (c.st === 1 || c.st === 2)) c.t0 += dt;
    if (c.st === 0) {
      // host wypatruje Anitki: gdy podjedzie na punkt widokowy, Charles ja zauwaza.
      // Po powitaniu musi najpierw odejsc, zeby zauwazyl ja znowu (inaczej witalby ja po kazdym wyjsciu z muzeum)
      c.r += wrapPi(c.r0 - c.r) * Math.min(1, dt * 4);
      if (g.net.host && this.live) {
        const a = this.pl.find((q) => q.info.name === 'Anitka' && q.x < BEL - 0.5 && q.z < ZB0 - 1 && this.dist(q, c.x, c.z) < 13);
        if (!a) chArmed = true; else if (chArmed && t > c.cd && !this.q && !a.rd) this.cast('chGo', { p: a.i });
      }
    } else if (c.st === 1 && her) {
      // biegnie do niej, ale nie schodzi z punktu widokowego
      const tx = clamp(her.x, X0 + 1.2, BEL - 1.2), tz = clamp(her.z, ZC0 + 1, ZB0 - 1.8), dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz), near = this.dist(her, c.x, c.z) < 2.1;
      if (d > 0.25 && !near) {
        const s = Math.min(d, 3.7 * dt);
        c.x += (dx / d) * s; c.z += (dz / d) * s; c.r += wrapPi(Math.atan2(dx, dz) - c.r) * Math.min(1, dt * 10); n.play('run');
        // bolid obiega bokiem
        const bx = c.x + 51.5, bz = c.z + 13, bl = Math.hypot(bx, bz);
        if (bl < 3 && bl > 1e-3) { c.x = -51.5 + (bx / bl) * 3; c.z = -13 + (bz / bl) * 3; }
      } else { n.play('idle'); c.r += wrapPi(Math.atan2(her.x - c.x, her.z - c.z) - c.r) * Math.min(1, dt * 8); }
      if (near && her.me && !her.rd && !c.sent) { c.sent = true; this.cast('chSay', { has: found().includes(tagged('charles')) ? 1 : 0 }); }
      if (g.net.host && t > c.t0 + 16) this.cast('chEnd', { quit: 1 });
    } else if (c.st === 2 && her) {
      c.r += wrapPi(Math.atan2(her.x - c.x, her.z - c.z) - c.r) * Math.min(1, dt * 8);
      // odjechala w polowie zdania albo cos sie zacielo: Charles wraca do bolidu
      if (g.net.host && (t > c.t0 + 75 || (!her.rd && this.dist(her, c.x, c.z) > 9))) this.cast('chEnd', { quit: 1 });
    } else if (c.st === 3) {
      const dx = c.home[0] - c.x, dz = c.home[1] - c.z, d = Math.hypot(dx, dz);
      if (d < 0.15) { c.st = 0; n.play('idle'); } else { const s = Math.min(d, 2.1 * dt); c.x += (dx / d) * s; c.z += (dz / d) * s; c.r += wrapPi(Math.atan2(dx, dz) - c.r) * Math.min(1, dt * 8); n.play('walk'); }
    }
    n.group.position.set(c.x, c.y + this.hopNpc(c, dt), c.z); n.group.rotation.y = c.r;
    n.update(dt);
  }
  say(text, t = 2.8) { const c = this.ch, it = this.g.labels.say(text, () => new V3(c.x, c.y + 2.5, c.z), t); it.n.classList.add('long'); return it; }
  on_chGo({ p }) {
    const c = this.ch;
    if (c.st !== 0) return;
    Object.assign(c, { st: 1, to: p, t0: this.t, sent: false });
    this.say('Anitka?! To naprawdę ty?', 2.2);
    A.play('ding'); this.g.parts.sparkle(c.x, c.y + 2.4, c.z, 10, 0xffe08a);
    for (const f of this.fans) { f.n.play('shock', { restart: true }); f.emoT = this.t + 1.4; }
    if (this.pl[p]?.me) A.buzz(30);
  }
  on_chSay({ has }) {
    const c = this.ch, her = this.pl[c.to], L = has ? CH_AGAIN : CH_HELLO(this.pl.find((q) => q !== her)?.info.name || 'Claudio');
    if (c.st !== 1 || !her) return;
    // numer powitania: spoznione zegary z poprzedniego nie wtracaja sie do nastepnego
    const run = (c.run = (c.run || 0) + 1), on = () => c.st === 2 && c.run === run;
    c.st = 2; c.t0 = this.t;
    if (has) gave();
    c.n.play('wave', { restart: true });
    L.forEach((s, i) => this.after(i * 2.9, () => { if (on()) { this.say(s); A.play('tap'); if (i) c.n.play(i === L.length - 1 ? 'place' : 'idle', { restart: true }); } }));
    // list dostaje tylko ona, na swoim telefonie; druga osoba widzi, ze czyta
    if (her.me) this.after(L.length * 2.9, () => {
      if (!on()) return;
      const id = tagged('charles'), end = (fresh) => this.cast('chEnd', { fresh: fresh ? 1 : 0 });
      if (has || id < 0) return end(false);
      // akurat czyta inny list: Charles poczeka ze swoim
      const give = () => {
        if (!on()) return;
        if (her.rd) return this.after(0.5, give);
        this.g.parts.sparkle(her.x, her.y + 1.4, her.z, 14, 0xff9dc4); A.play('pick');
        if (!read(this, id, end)) end(false);
      };
      give();
    });
  }
  on_chEnd({ fresh, quit }) {
    const c = this.ch, her = this.pl[c.to], g = this.g;
    if (c.st === 0 || c.st === 3) return;
    c.cd = this.t + (quit ? 12 : 50);
    chArmed = false;
    if (fresh) gave();
    if (quit || !her) { if (c.st === 1) this.say('Uciekła mi! Poczekam tutaj.', 2.2); c.st = 3; return; }
    c.st = 4;
    c.n.play('cheer', { restart: true });
    this.say(fresh ? 'Forza, Anitka! A teraz wspólne zdjęcie!' : 'Uśmiech! Wspólne zdjęcie!', 2.6);
    A.play('love'); g.parts.hearts(c.x, c.y + 2.2, c.z, 10); g.parts.confetti(her.x, her.y + 2, her.z, 26, 4.5);
    if (fresh) this.coins.burst(c.x, c.y + 1.6, c.z, 16);
    // zdjecie z Charlesem trafia do albumu na obu telefonach; morze i zachod slonca w tle
    // druga osoba tez sie zalapie, jesli stoi tuz obok
    this.after(1.1, () => {
      const dir = Math.min(her.z, c.z) < ZC0 + 6 ? [1, -0.3] : [0.25, -1], o = this.pl.find((q) => q !== her), my = this.my;
      // bez niej nie ma zdjecia; a komus, kto wlasnie jedzie albo lowi daleko stad, nie zabieramy kamery
      if (this.dist(her, c.x, c.z) > 6 || (!her.me && this.dist(my, c.x, c.z) > 20 && (my.ride !== undefined || my.fish))) return;
      c.r = Math.atan2(dir[0], dir[1]); this.snap(dir, o && o.ride === undefined && this.dist(o, her.x, her.z) < 3 ? [her, c, o] : [her, c]);
    });
    this.after(4.4, () => { if (c.st === 4) { c.st = 3; this.say('Wesołych Świąt!', 1.8); } });
  }
  /** rozmowa z Charlesem, gdy akurat nikogo nie wita */
  spotCtx(p) {
    const c = this.ch, g = this.g;
    if (this.dist(p, GEL[0], GEL[1]) < 2.2) return { icon: 'cone', label: 'Lody', fn: () => {
      if (this.t < (this.gelT || 0)) return g.labels.float('Jeszcze jem poprzednie!', new V3(p.x, p.y + 2.3, p.z), '#ff9dc4');
      this.gelT = this.t + 12; this.cast('gelato', { p: p.i, f: (Math.random() * SMAKI.length) | 0 });
    } };
    const b = this.fishSpot(p);
    if (b) return { icon: 'fish', label: 'Łów', fn: () => this.cast('fish', { p: p.i, e: 'cast', bx: +b[0].toFixed(2), bz: +b[1].toFixed(2) }) };
    if (c.st || this.dist(p, c.x, c.z) > 2.4) return null;
    return { icon: 'talk', label: 'Pogadaj', fn: () => {
      if (this.t < (c.sayT || 0)) return;
      c.sayT = this.t + 2.6;
      const me = p.info.name, L = me === 'Anitka' ? ['Forza, Anitka!', 'To zdjęcie powieszę w garażu.', 'Pozdrów Mikołaja. Ma dobry gust.', 'Wesołych Świąt!'] : [`Ciao! Ty jesteś ${me}? Słyszałem o tobie same dobre rzeczy.`, bag.chGave ? 'List oddałem do rąk własnych. Słowo kierowcy!' : 'Twój list czeka u mnie. Przyprowadzisz tu Anitkę?', 'Ładny skuter. Tylko spokojnie na zakrętach!', 'Forza! I wesołych Świąt.'];
      this.say(L[(c.i = (c.i || 0) + 1) % L.length], 3.2); A.play('tap');
      c.n.play('wave', { restart: true }); c.poseT = this.t + 2.2;
    } };
  }
  /** pit stop nie rusza, dopoki Charles kogos wita albo pozuje do zdjecia */
  offerBox(k = this.offer) {
    const c = this.ch;
    if (k === 'pitstop' && c.st && c.st !== 3) { if (this.t > (c.waitT || 0)) { c.waitT = this.t + 2; this.g.labels.float('Chwila, Charles zaraz wróci do bolidu', new V3(this.my.x, this.my.y + 2.3, this.my.z), '#ff9dc4'); } return; }
    super.offerBox(k);
  }
  /** ...takze wtedy, gdy okienko otwarto chwile przed powitaniem */
  rq_qstart(d, p) { const c = this.ch; if (d?.k === 'pitstop' && c.st && c.st !== 3) return; super.rq_qstart(d, p); }
  on_dolph({ x, z, r, n = 1 }) { const t = this.t, sx = Math.cos(r), sz = -Math.sin(r); this.dol?.forEach((d, i) => { if (i < n) Object.assign(d, { t0: t + i * 0.38, x: x + sx * i * 1.5, z: z + sz * i * 1.5, r }); }); }
  /** po pit stopie Charles ocenia czas */
  pitSay(i) { const c = this.ch; this.after(1.4, () => { if (c.st === 0) { this.say(CH_PIT[i], 3.6); c.n.play(i ? 'wave' : 'cheer', { restart: true }); c.poseT = this.t + 2.4; } }); }

  // ------------------------------------------------------------ lody na deptaku i wedka na molo
  on_gelato({ p, f }) {
    const q = this.pl[p], o = this.pl[1 - p], g = this.g;
    if (!q) return;
    A.play('munch'); g.parts.hearts(q.x, q.y + 1.8, q.z, 5);
    g.labels.float(SMAKI[f % SMAKI.length], new V3(q.x, q.y + 2.3, q.z), '#ff9dc4');
    // gdy druga osoba stoi obok, lody sa na pol
    if (o && o.ride === undefined && this.dist(o, q.x, q.z) < 3.5) this.after(0.8, () => {
      const mx = (q.x + o.x) / 2, mz = (q.z + o.z) / 2;
      g.parts.hearts(o.x, o.y + 1.8, o.z, 5); g.labels.float('Lody na pół!', new V3(mx, q.y + 2.9, mz), '#ffc94d'); this.coins.burst(mx, q.y + 1.6, mz, 4); A.play('love');
    });
  }
  /** stoje przy brzegu mola albo platformy latarni: zwraca miejsce, w ktore wpadnie splawik */
  fishSpot(p) {
    if (p.ride !== undefined || p.fish || p.z < 31.5) return null;
    const dx = p.x - LH[0], dz = p.z - LH[1], l = Math.hypot(dx, dz);
    if (l < LH[2] && l > LH[2] - 1.6) return Math.abs(dx) < 3.4 && dz < 0 ? null : [LH[0] + (dx / l) * (LH[2] + 2.8), LH[1] + (dz / l) * (LH[2] + 2.8)];
    if (p.z < PIER[2] - 0.6 && p.x > PIER[0] && p.x < PIER[1]) { const s = p.x < PIER[0] + 1.25 ? -1 : p.x > PIER[1] - 1.25 ? 1 : 0; if (s) return [p.x + s * 3.6, p.z]; }
    return null;
  }
  rod(i) {
    if (!this.rods[i]) {
      const lg = new THREE.BufferGeometry(), line = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: 0xfff3de, transparent: true, opacity: 0.85 })), bob = new THREE.Mesh(BOBG, new THREE.MeshLambertMaterial({ color: 0xd5263a, emissive: 0x7a1020 }));
      lg.setAttribute('position', new THREE.Float32BufferAttribute(6, 3));
      const stick = new THREE.Mesh(RODG, RODM);
      stick.rotation.order = 'YXZ';
      line.frustumCulled = false; line.userData.own = true;
      this.scene.add(line, bob, stick);
      this.rods[i] = { line, bob, stick };
    }
    return this.rods[i];
  }
  /** zarzucenie, branie i koniec lowienia widac na obu telefonach; ryba leci do tego, kto zlowil */
  on_fish({ p, e, bx, bz, k, L }) {
    const q = this.pl[p], g = this.g, t = this.t;
    if (!q) return;
    if (e === 'cast') {
      if (q.fish || q.ride !== undefined) return;
      const r = this.rod(p);
      q.fish = { st: 1, bx, bz, t0: t, biteT: t + 2.2 + Math.random() * 4.5 };
      r.line.visible = r.bob.visible = r.stick.visible = true;
      if (q.me) {
        Object.assign(q, { busy: true, busyAnim: 'idle', v: 0, r: Math.atan2(bx - q.x, bz - q.z) });
        if (!this.fishTip) { this.fishTip = true; radio('Rybak', 'Patrz na spławik. Gdy zanurkuje, naciśnij „Zatnij!”. Za późno i ryba ucieknie.', { t: 5 }); }
      }
      A.play('whoosh'); this.after(0.35, () => { A.play('pop'); g.parts.sparkle(bx, SEA + 0.25, bz, 6, 0xffffff); });
      return;
    }
    const f = q.fish;
    if (!f) return;
    if (e === 'bite') {
      f.st = 2; f.t0 = t;
      g.parts.sparkle(f.bx, SEA + 0.3, f.bz, 10, 0xffffff); A.play('pop');
      if (q.me) { A.play('ding'); A.buzz(40); g.labels.float('!', new V3(q.x, q.y + 2.4, q.z), '#ffc94d'); }
      return;
    }
    const r = this.rods[p];
    if (r) r.line.visible = r.bob.visible = r.stick.visible = false;
    q.fish = null;
    if (q.me) q.busy = false;
    if (!(k >= 0)) { if (q.me) { g.labels.float(k === -3 ? 'Uciekła…' : 'Zwinięte', new V3(q.x, q.y + 2.3, q.z), '#ff9dc4'); A.play('back'); } return; }
    const m = new THREE.Group();
    m.add(new THREE.Mesh(FISHG, FISHM[k])); if (k !== 3 && k !== 5) m.add(new THREE.Mesh(TAILG, FISHM[k]));
    m.scale.setScalar(FISH[k][4]); this.scene.add(m);
    this.fly.push({ m, t0: t, q, ax: f.bx, az: f.bz, k, L });
    g.parts.sparkle(f.bx, SEA + 0.3, f.bz, 14, 0xffffff); A.play('whoosh');
  }
  /** przycisk w trakcie lowienia: przed braniem zwija zylke, po braniu zacina */
  reel() {
    const p = this.my, f = p.fish;
    if (!f) return;
    // zaraz po zarzuceniu przycisk jeszcze nie zwija (podwojne stukniecie), ale zaciac mozna od razu
    if (f.st === 1) { if (this.t > f.t0 + 0.3) this.cast('fish', { p: p.i, e: 'end', k: -1 }); return; }
    // we dwoje biora lepsze sztuki; trzeci polow Anitki to zawsze butelka z listem, jesli jakis list jeszcze czeka
    // (jeden list z butelki na wizyte: listy maja zostac czyms wyjatkowym)
    const lucky = this.peer?.fish ? 2 : 1, w = FISH.map((F, i) => F[2] * (i >= 4 ? lucky : 1)), has = !this.botL && freshId(this) >= 0;
    let r = Math.random() * w.reduce((a, b) => a + b, 0), k = 0;
    while (k < w.length - 1 && r > w[k]) r -= w[k++];
    this.fishN = (this.fishN || 0) + 1;
    if (has && this.fishN === 3) k = 5;
    if (k === 5 && has) this.botL = true;
    this.cast('fish', { p: p.i, e: 'end', k, L: k === 5 && has ? 1 : 0 });
  }
  caught({ q, k, L }) {
    const g = this.g, F = FISH[k], who = q.me ? '' : `${q.info.name}: `, at = new V3(q.x, q.y + 2.4, q.z);
    A.play(k === 4 ? 'love' : k === 3 ? 'back' : 'pick');
    g.parts.sparkle(q.x, q.y + 1.5, q.z, k === 4 ? 26 : 10, F[3]);
    if (L) {
      // butelka z listem: list otwiera sie tylko u tej, ktora ja wylowila
      g.labels.float(`${who}butelka z listem!`, at, '#ff9dc4');
      if (q.me) this.after(0.6, () => { const id = freshId(this); if (id < 0 || !read(this, id)) this.coins.burst(q.x, q.y + 1.5, q.z, F[1]); });
      return;
    }
    g.labels.float(`${who}${F[0]}! +${F[1]}`, at, '#ffc94d');
    this.coins.burst(q.x, q.y + 1.5, q.z, F[1]);
    if (q.me && F[5]) big(F[0], F[5], 1.8, k === 4 ? '#ffc94d' : '#ff9dc4');
    if (k === 4) g.parts.confetti(q.x, q.y + 2, q.z, 20, 4);
  }
  on_q(d) { for (const q of this.pl) if (q.fish) this.on_fish({ p: q.i, e: 'end', k: -1 }); super.on_q(d); }
  ui(dt) {
    super.ui(dt);
    const f = this.my.fish;
    if (!f) return;
    const c = (this.ctx = { icon: 'fish', label: f.st === 2 ? 'Zatnij!' : 'Zwiń', hot: f.st === 2, fn: () => this.reel() });
    this.act.show(true); this.act.set(c.icon, c.label, c.hot ? 'hot' : ''); this.act.progress(0);
  }
  /** ktos wraca do gry w polowie powitania: Charles zaczyna od nowa */
  snapshot() {
    const c = this.ch;
    if (c.st === 1 || c.st === 2) { c.st = 3; c.cd = this.t + 5; }
    for (const q of this.pl) if (q.fish) this.on_fish({ p: q.i, e: 'end', k: -1 });
    return super.snapshot();
  }
  hitList() { const l = super.hitList(), c = this.ch; l.push({ id: 'c', x: c.x, z: c.z }); return l; }
  ouch(id, by) { if (id === 'c') { this.ouchNpc(this.ch, by, CH_OUCH); this.ch.poseT = this.t + 1.1; } else super.ouch(id, by); }

  // ------------------------------------------------------------ plan miasteczka: prostokat z morzem na dole
  planView(close) {
    const x0 = -60, x1 = 60, z0 = -34, z1 = 58, W = 640, K = W / (x1 - x0), H = Math.round((z1 - z0) * K), c = document.createElement('canvas'), x = c.getContext('2d'), X = (v) => (v - x0) * K, Y = (v) => (v - z0) * K;
    const pc = (v, a, b) => ((v - a) / (b - a)) * 100 + '%';
    c.width = W; c.height = H;
    x.fillStyle = '#2f8fb4'; x.fillRect(0, 0, W, H);
    const k = this.gtex.image.width / 128;
    x.drawImage(this.gtex.image, (x0 + 64) * k, (Math.max(z0, -32) + 32) * k, (x1 - x0) * k, (32 - Math.max(z0, -32)) * k, 0, Y(Math.max(z0, -32)), W, (32 - Math.max(z0, -32)) * K);
    const dot = (px, pz, r, col) => { x.fillStyle = col; x.beginPath(); x.arc(X(px), Y(pz), r * K, 0, 6.3); x.fill(); };
    // gory za miasteczkiem i morze: plycizna przy plazy, glebia dalej, drobne fale
    const hill = x.createLinearGradient(0, 0, 0, Y(-29.5)); hill.addColorStop(0, '#6f8650'); hill.addColorStop(1, '#8ea35c');
    x.fillStyle = hill; x.fillRect(0, 0, W, Y(-29.5));
    const sea = x.createLinearGradient(0, Y(29.6), 0, H); sea.addColorStop(0, 'rgba(96,196,200,.9)'); sea.addColorStop(0.3, 'rgba(47,143,180,.94)'); sea.addColorStop(1, '#1f5f96');
    x.fillStyle = sea; x.fillRect(0, Y(29.6), W, H - Y(29.6));
    x.strokeStyle = 'rgba(255,255,255,.75)'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(0, Y(29.7)); x.lineTo(W, Y(29.7)); x.stroke();
    x.strokeStyle = 'rgba(255,255,255,.3)'; x.lineWidth = 1.6; x.lineCap = 'round';
    for (let i = 0; i < 46; i++) { const wx = ((i * 97) % 118) - 59, wz = 32 + ((i * 53) % 24); x.beginPath(); x.moveTo(X(wx), Y(wz)); x.quadraticCurveTo(X(wx + 1.2), Y(wz - 0.7), X(wx + 2.4), Y(wz)); x.stroke(); }
    for (const b of this.boats) if (b.m.position.z < z1 - 2 && Math.abs(b.m.position.x) < 58) { x.fillStyle = '#fff3de'; x.beginPath(); x.ellipse(X(b.m.position.x), Y(b.m.position.z), 1.6 * K, 0.7 * K, 0.5, 0, 6.3); x.fill(); }
    // molo, latarnia, rotunda z choinka, parasole na plazy, gaj, fontanna
    x.fillStyle = '#b98a5e'; x.fillRect(X(PIER[0]), Y(ZB), (PIER[1] - PIER[0]) * K, (PIER[2] - ZB) * K);
    x.strokeStyle = 'rgba(90,60,40,.5)'; x.lineWidth = 1; for (let z = ZB + 1; z < PIER[2]; z += 1.5) { x.beginPath(); x.moveTo(X(PIER[0]), Y(z)); x.lineTo(X(PIER[1]), Y(z)); x.stroke(); }
    dot(LH[0], LH[1], LH[2], '#c9b99c'); dot(LH[0], LH[1], 2.6, '#d5263a'); dot(LH[0], LH[1], 1.7, '#fff3de'); dot(LH[0], LH[1], 0.8, '#ffc94d');
    dot(ROT[0], ROT[1], ROT[2], '#eee1c6'); dot(ROT[0], ROT[1], 1.8, '#3f7a5a'); dot(ROT[0], ROT[1], 0.6, '#ffc94d');
    for (let px = -50; px <= 53; px += 8.5) if (!(Math.abs(px) < 8 || (px > 16 && px < 29))) dot(px, 27.7, 1.2, ['#d5263a', '#2f6a7a', '#f0a02a', '#3f7a5a'][Math.abs(Math.round(px)) % 4]);
    for (const tr of this.grove) dot(tr.x, tr.z, 1.1, '#5f9a3a');
    dot(0, -11, 2.4, '#bda88a'); dot(0, -11, 1.7, '#7fc9dc');
    dot(CAR[0], CAR[1], 1.5, '#d5263a'); dot(GEL[0], GEL[1], 1, '#ff9dc4');
    // dachy kamienic: dachowka, jasna krawedz i kalenica
    x.lineCap = 'butt';
    for (const [a, b, e, f] of this.blocks) {
      x.fillStyle = b < ZC0 ? '#c8643c' : '#d98a5c'; x.strokeStyle = '#fff1e3'; x.lineWidth = 2;
      x.beginPath(); if (x.roundRect) x.roundRect(X(a), Y(b), (e - a) * K, (f - b) * K, 4); else x.rect(X(a), Y(b), (e - a) * K, (f - b) * K); x.fill(); x.stroke();
      x.strokeStyle = 'rgba(90,40,25,.4)'; x.lineWidth = 1.5; x.beginPath();
      if (b < ZC0) { x.moveTo(X(a + 0.6), Y((b + f) / 2)); x.lineTo(X(e - 0.6), Y((b + f) / 2)); } else for (let v = a + 6.6; v < e - 3; v += 6.6) { x.moveTo(X(v), Y(b + 0.5)); x.lineTo(X(v), Y(f - 0.5)); }
      x.stroke();
    }
    x.font = "italic 800 15px 'Barlow Condensed', sans-serif"; x.fillStyle = '#fff1e3'; x.textAlign = 'center';
    // nazwy ulic tam, gdzie nie zaslaniaja ich pinezki
    for (const [s, px, z] of [['LUNGOMARE', 9, 20.2], ['VIA ROMA', -22, -1.2], ['VIA DEI LIMONI', -14, -20.8], ['MOLO', 31, 38]]) { x.strokeStyle = 'rgba(20,26,56,.8)'; x.lineWidth = 4; x.strokeText(s, X(px), Y(z)); x.fillText(s, X(px), Y(z)); }
    const pin = (cls, px, pz, kids, fn) => el('button.pin.' + cls, { type: 'button', style: `left:${pc(px, x0, x1)};top:${pc(pz, z0, z1)}`, onclick: fn ? () => { A.play('tap'); fn(); } : undefined, disabled: !fn }, kids);
    const go = (t, px, pz) => () => { this.guide = { x: px, z: pz, t }; close(); big(t, 'strzałka na brzegu ekranu prowadzi', 1.3, '#ffc94d'); };
    const w = el('div.planw.rect', { style: `aspect-ratio:${W}/${H}` }, c), v = this.veh, ch = this.ch;
    for (const d of this.doors) if (d.k !== 'pizza') w.append(pin('door', d.x, d.z, [el('i', { html: ICON[DOOR[d.k][0]] }), el('span', null, d.name)], go(d.name, d.x, d.z)));
    for (const s of this.stations) { const Q = QUESTS[s.k]; w.append(pin('game' + (s.k === this.offer ? '.hot' : ''), s.x, s.z, Q.ico, go(Q.name(this), s.x, s.z))); }
    w.append(pin('door', ch.home[0], ch.home[1], [el('i', { html: ICON.cam }), el('span', null, 'Charles')], go('Charles', ch.home[0] + 1.5, ch.home[1] + 2)));
    w.append(pin('door.sm', GEL[0], GEL[1], el('i', { html: ICON.cone }), go('Lody', GEL[0], GEL[1] - 1.6)), pin('door.sm', LH[0], 39, el('i', { html: ICON.fish }), go('Łowisko', LH[0], 36)));
    w.append(pin('veh', v.x, v.z, el('i', { html: ICON.moto }), go('Skuter', v.x, v.z)));
    for (const p of this.pl) w.append(pin(p.me ? 'me' : 'mate', p.x, p.z, p.me ? el('i', { style: `transform:rotate(${PI - p.r}rad)`, html: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l8 19-8-5-8 5z" fill="currentColor"/></svg>' }) : el('span', null, p.info.name)));
    return el('div.two.rectp', null, w, el('p.hint', null, 'Dotknij domu albo mini gry, a strzałka cię tam zaprowadzi. Morze jest na dole mapy.'));
  }
  dispose() {
    this.sunTex?.dispose(); this.sunSp?.material.dispose(); this.plateTex?.dispose(); this.lhTex?.dispose(); this.cloudM?.dispose();
    for (const r of this.rods || []) r?.bob.material.dispose();
    this.spl?.box.remove();
    super.dispose();
  }
}
