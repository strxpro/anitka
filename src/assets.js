import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import PAL from './palette.json';

const NS = 64, H = 32;
export const V3 = THREE.Vector3;
/** wspolrzedne z Blendera (x, y, z) -> three (x, z, -y) */
export const bp = (x, y, z = 0) => new V3(x, z, -y);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const wrapPi = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const rng = (seed) => () => {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// ---------------------------------------------------------------- paleta jako tekstura: kolumna = kolor, wiersz = AO
export function paletteTexture(over = {}) {
  const px = new Uint8Array(NS * H * 4);
  PAL.order.forEach((n, i) => {
    const hex = over[n] || PAL.colors[n];
    const r = parseInt(hex.slice(0, 2), 16), g = parseInt(hex.slice(2, 4), 16), b = parseInt(hex.slice(4, 6), 16);
    const em = PAL.emit[n];
    for (let y = 0; y < H; y++) {
      const t = em ? 1 : 1 - y / (H - 1), k = 0.34 + 0.66 * t, o = (y * NS + i) * 4;
      px[o] = r * k * (0.94 + 0.06 * t);
      px[o + 1] = g * k * (0.86 + 0.14 * t);
      px[o + 2] = Math.min(255, b * (k + 0.09 * (1 - t)));
      px[o + 3] = 255;
    }
  });
  return tex(px, NS, H);
}
function tex(px, w, h) {
  const t = new THREE.DataTexture(px, w, h, THREE.RGBAFormat);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
}
const emitTex = (() => {
  const px = new Uint8Array(NS * 4);
  PAL.order.forEach((n, i) => {
    if (!PAL.emit[n]) return;
    const h = PAL.colors[n];
    px.set([parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), 255], i * 4);
  });
  return tex(px, NS, 1);
})();
export const basePal = paletteTexture();

/** matowy material z miekkim swiatlem krawedziowym */
export function litMaterial(map = basePal, { rim = 0.55, rimColor = 0xffc9de, emit = true, side } = {}) {
  const m = new THREE.MeshLambertMaterial({ map });
  if (side) m.side = side;
  if (emit) { m.emissiveMap = emitTex; m.emissive = new THREE.Color(0xffffff); }
  const c = new THREE.Color(rimColor);
  m.onBeforeCompile = (s) => {
    s.uniforms.uRim = { value: new V3(c.r * rim, c.g * rim, c.b * rim) };
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uRim;')
      .replace('#include <opaque_fragment>', `float rr = 1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
        outgoingLight += uRim * rr * rr * rr * (0.35 + 0.65 * clamp(normal.y * .5 + .6, 0., 1.)) * (diffuseColor.rgb * .7 + .3);
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'rim' + (emit ? 1 : 0);
  return m;
}
export const stdLit = litMaterial();
export const bulbMat = new THREE.MeshBasicMaterial({ map: basePal });

// ---------------------------------------------------------------- pliki
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const cache = new Map();
export function loadGLB(name) {
  if (!cache.has(name)) cache.set(name, loader.loadAsync(`/models/${name}.glb`).catch((e) => { cache.delete(name); throw e; }));
  return cache.get(name);
}
const texLoader = new THREE.TextureLoader();

const lib = {};
const glassG = new THREE.SphereGeometry(0.165, 20, 14), glassM = new THREE.MeshLambertMaterial({ color: 0xd9f0ff, transparent: true, opacity: 0.28, depthWrite: false });
/** gotowa siatka rekwizytu (wspoldzielona geometria) */
export function prop(name, mat = stdLit) {
  const src = lib[name];
  if (!src) throw new Error('brak modelu ' + name);
  const m = new THREE.Mesh(src.geometry, mat);
  if (name === 'kula') {
    const glass = new THREE.Mesh(glassG, glassM);
    glass.position.y = 0.245;
    m.add(glass);
  }
  m.name = name;
  return m;
}
export const geo = (name) => lib[name].geometry;
/** wiele kopii jednego modelu w jednym wywolaniu rysowania: list = [[x, y, z, obrot, skala], ...] */
export function instanced(name, list, mat = stdLit) {
  const im = new THREE.InstancedMesh(geo(name), mat, list.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new V3(0, 1, 0);
  list.forEach(([x, y, z, r = 0, s = 1], i) => im.setMatrixAt(i, m.compose(new V3(x, y, z), q.setFromAxisAngle(up, r), new V3(s, s, s))));
  im.computeBoundingSphere();
  return im;
}
const palMats = new Map();
/** material z podmienionymi kolorami palety (np. inny tynk domu) */
export function tinted(over) {
  const k = JSON.stringify(over);
  if (!palMats.has(k)) palMats.set(k, litMaterial(paletteTexture(over)));
  return palMats.get(k);
}

export async function loadLibs(onP = () => {}) {
  const names = ['props', 'world', 'town', 'sleigh', 'podium', 'santa', 'mrs', 'elf', 'anim_human', 'reindeer', 'dog', 'dad', 'nonna', 'kid'];
  let n = 0;
  await Promise.all(names.map((k) => loadGLB(k).then((g) => {
    if (['props', 'world', 'town', 'sleigh', 'podium'].includes(k)) g.scene.traverse((o) => { if (o.isMesh) lib[o.name] = o; });
    onP(++n / names.length);
  })));
}

/** pobiera pokoj zawczasu, zeby wejscie przez drzwi nie czekalo na siec */
const warm = new Map();
export function warmRoom(name) {
  if (warm.has(name)) return;
  warm.set(name, fetch(`/models/${name}.glb`).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null));
  new Image().src = `/models/${name}_lm.webp`;
}
/** pokoj z wypieczonym swiatlem */
export async function loadRoom(name, meta) {
  const buf = warm.has(name) ? await warm.get(name) : null;
  const [g, lm] = await Promise.all([buf ? loader.parseAsync(buf.slice(0), '/models/') : loader.loadAsync(`/models/${name}.glb`), texLoader.loadAsync(`/models/${name}_lm.webp`)]);
  lm.flipY = false;
  lm.colorSpace = THREE.SRGBColorSpace;
  lm.channel = 1;
  lm.generateMipmaps = true;
  lm.minFilter = THREE.LinearMipmapLinearFilter;
  lm.anisotropy = 4;
  const out = { group: new THREE.Group(), lm };
  const mk = () => new THREE.MeshBasicMaterial({ map: basePal, lightMap: lm, lightMapIntensity: Math.PI * meta.lmScale });
  const meshes = [];
  g.scene.traverse((o) => { if (o.isMesh) meshes.push(o); });
  for (const o of meshes) {
    o.material = o.name === 'bulbs' ? bulbMat : o.name === 'door' ? stdLit : mk();
    out[o.name] = o;
    out.group.add(o);
  }
  if (out.bulbs) { out.glow = glowPoints(out.bulbs.geometry); out.group.add(out.glow); }
  out.dispose = () => {
    lm.dispose();
    meshes.forEach((o) => { o.geometry.dispose(); if (o.material !== bulbMat && o.material !== stdLit) o.material.dispose(); });
    out.glow?.geometry.dispose();
  };
  return out;
}

/** wyjmuje z siatki lampek gwiazde z czubka choinki (zawiesza ja gracz); zwraca jej srodek */
export function takeStar(mesh, tree) {
  const g = mesh.geometry, p = g.attributes.position, uv = g.attributes.uv, ix = g.index, keep = [], a = new V3(), box = new THREE.Box3();
  const col = PAL.order.indexOf('fire2');
  for (let i = 0; i < ix.count; i += 3) {
    const t = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)];
    const star = t.every((k) => p.getY(k) > 2.7 && Math.hypot(p.getX(k) - tree.x, p.getZ(k) - tree.z) < 0.6 && Math.floor(uv.getX(k) * NS) === col);
    if (star) t.forEach((k) => box.expandByPoint(a.fromBufferAttribute(p, k))); else keep.push(...t);
  }
  if (box.isEmpty()) return null;
  g.setIndex(keep);
  return box;
}

// ---------------------------------------------------------------- poswiata zarowek: srodki wysp siatki -> punkty
const glowMat = new THREE.ShaderMaterial({
  uniforms: { uT: { value: 0 }, uScale: { value: 400 } },
  vertexShader: `attribute vec3 color; attribute float ph; varying vec3 vC; uniform float uT, uScale;
    void main(){ vec4 p = modelViewMatrix * vec4(position,1.); gl_Position = projectionMatrix * p;
      float b = .55 + .45 * sin(uT * 2.2 + ph * 6.283); vC = color * (.35 + .65 * b);
      gl_PointSize = uScale * .34 * (.8 + .3 * b) / -p.z; }`,
  fragmentShader: `varying vec3 vC; void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = pow(max(0., 1. - d), 2.4); gl_FragColor = vec4(vC * a * .85, 1.); }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
});
export const glowUniforms = glowMat.uniforms;

/** poswiata w podanych miejscach: list = [[x, y, z, kolor], ...] */
export function glowAt(list) {
  const P = [], C = [], Q = [], col = new THREE.Color();
  for (const [x, y, z, c = 0xffc56b] of list) { P.push(x, y, z); col.set(c); C.push(col.r, col.g, col.b); Q.push(Math.random()); }
  const b = new THREE.BufferGeometry();
  b.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  b.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  b.setAttribute('ph', new THREE.Float32BufferAttribute(Q, 1));
  const o = new THREE.Points(b, glowMat);
  o.frustumCulled = false; o.renderOrder = 5; o.userData.geo = true;
  return o;
}

export function glowPoints(g) {
  const idx = g.index.array, pos = g.attributes.position, uv = g.attributes.uv, n = pos.count;
  const key = new Map(), root = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    const k = `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`;
    if (!key.has(k)) key.set(k, i);
    root[i] = key.get(k);
  }
  const find = (a) => { while (root[a] !== a) a = root[a] = root[root[a]]; return a; };
  for (let i = 0; i < idx.length; i += 3) {
    const a = find(idx[i]), b = find(idx[i + 1]), c = find(idx[i + 2]);
    root[b] = a; root[find(c)] = find(a);
  }
  const acc = new Map(), used = new Uint8Array(n);
  for (const i of idx) used[i] = 1;
  for (let i = 0; i < n; i++) {
    if (!used[i]) continue;
    const r = find(i);
    const e = acc.get(r) || acc.set(r, { x: 0, y: 0, z: 0, n: 0, u: uv.getX(i) }).get(r);
    e.x += pos.getX(i); e.y += pos.getY(i); e.z += pos.getZ(i); e.n++;
  }
  const P = [], C = [], Q = [], col = new THREE.Color();
  for (const e of acc.values()) {
    P.push(e.x / e.n, e.y / e.n, e.z / e.n);
    col.set('#' + PAL.colors[PAL.order[Math.floor(e.u * NS)]]);
    C.push(col.r, col.g, col.b);
    Q.push(Math.random());
  }
  const b = new THREE.BufferGeometry();
  b.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  b.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  b.setAttribute('ph', new THREE.Float32BufferAttribute(Q, 1));
  const o = new THREE.Points(b, glowMat);
  o.frustumCulled = false;
  o.renderOrder = 5;
  return o;
}

// ---------------------------------------------------------------- cien-plama
const blobTex = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 32);
  g.addColorStop(0, 'rgba(12,8,30,.62)');
  g.addColorStop(0.5, 'rgba(12,8,30,.34)');
  g.addColorStop(1, 'rgba(12,8,30,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
const blobGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
export function blob(size = 1) {
  const m = new THREE.Mesh(blobGeo, new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.scale.setScalar(size);
  m.position.y = 0.035;
  m.renderOrder = 1;
  return m;
}
