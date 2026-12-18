import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { loadGLB, paletteTexture, litMaterial, blob, prop } from './assets.js';

// blond jest pierwszy: to kolor Anitki
export const HAIR = [['Blond', 'F2CC7A'], ['Miodowe', 'DDA450'], ['Platyna', 'F8EBC8'], ['Brąz', '6E4126'], ['Czarne', '2A2028'], ['Rude', 'B8562B'], ['Różowe', 'FF9DC4']];

const WHITE = 'F7F2EA';
export const SKINS = {
  santa: [
    { name: 'Klasyk', parts: ['coat', 'hat'], pal: { hair: WHITE } },
    { name: 'Scuderia 16', parts: ['suit', 'helmet'], pal: { hair: WHITE, primary: 'DC1B32', secondary: '17141F', accent: 'FFC94D', trim: 'FFFFFF', glove: '1D1A26', lens: '8FD3F0' } },
    { name: 'Nocna zmiana', parts: ['coat', 'hat'], pal: { hair: WHITE, primary: '2C3C78', secondary: '1C2854', trim: 'DCE6FF', glove: 'DCE6FF', belt: '151A33', boots: '151A33' } },
    { name: 'Dolce Vita', parts: ['coat', 'hat'], pal: { hair: WHITE, primary: '2E8B57', secondary: '1F6A41', trim: 'FFF6EC', belt: 'C9283C', boots: '5A2E22' } },
    { name: 'Piernikowy', price: 120, parts: ['coat', 'hat'], pal: { hair: WHITE, primary: '9A5B34', secondary: '6E3D22', trim: 'FFF6EC', belt: 'D5263A', boots: '4A2A1C' } },
    { name: 'Lodowy', price: 150, parts: ['coat', 'hat'], pal: { hair: WHITE, primary: '8FD3F0', secondary: '4E9CC8', trim: 'FFFFFF', belt: '26335F', boots: '26335F' } },
    { name: 'Papaya', price: 180, parts: ['suit', 'helmet'], pal: { hair: WHITE, primary: 'F08A3C', secondary: '17141F', accent: '6CB8FF', trim: 'FFFFFF', glove: '1D1A26', lens: '8FD3F0' } },
    { name: 'Srebrna strzała', price: 220, parts: ['suit', 'helmet'], pal: { hair: WHITE, primary: 'C9D2E0', secondary: '17141F', accent: '3EC9B0', trim: 'FFFFFF', glove: '1D1A26', lens: '3EC9B0' } },
    { name: 'Złoty mistrz', price: 400, parts: ['suit', 'helmet'], pal: { hair: WHITE, primary: 'F4B83F', secondary: '8E1B30', accent: 'FFFFFF', trim: 'FFF6EC', glove: 'FFF6EC', lens: 'FFD98A' } },
  ],
  mrs: [
    { name: 'Różowy bolid', parts: ['suit', 'helmet'], pal: { primary: 'FF6FA8', secondary: 'D93A78', accent: 'FFFFFF', trim: 'FFF6EC', boots: 'FFFFFF', belt: '3A2030', lens: 'FFD6E6' } },
    { name: 'Goździk', parts: ['coat', 'crown'], pal: { primary: 'FFA9C6', secondary: 'FF6FA8', belt: 'D93A78', boots: 'D93A78', trim: 'FFF6EC' } },
    { name: 'Klasyk', parts: ['coat', 'hat'], pal: {} },
    { name: 'Scuderia 16', parts: ['suit', 'helmet'], pal: { primary: 'DC1B32', secondary: '17141F', accent: 'FFC94D', trim: 'FFFFFF', glove: '1D1A26', boots: '17141F', lens: 'FFD98A' } },
    { name: 'Miętowa', price: 120, parts: ['coat', 'crown'], pal: { primary: '9BE3CF', secondary: '3E9C95', belt: 'FF6FA8', boots: 'FFFFFF', trim: 'FFF6EC' } },
    { name: 'Lawenda', price: 150, parts: ['coat', 'hat'], pal: { primary: 'C9A7F5', secondary: '8A5FD0', trim: 'FFF6EC', belt: 'FFC94D', boots: '5B3F94' } },
    { name: 'Papaya', price: 180, parts: ['suit', 'helmet'], pal: { primary: 'F08A3C', secondary: '17141F', accent: '6CB8FF', trim: 'FFFFFF', glove: '1D1A26', boots: '17141F', lens: '8FD3F0' } },
    { name: 'Królowa śniegu', price: 200, parts: ['coat', 'crown'], pal: { primary: 'DCEBFF', secondary: '8FB8EE', trim: 'FFFFFF', belt: '6CB8FF', boots: 'FFFFFF', gold: 'DCE6FF' } },
    { name: 'Cukierek', price: 220, parts: ['suit', 'helmet'], pal: { primary: 'FFFFFF', secondary: 'D5263A', accent: 'D5263A', trim: 'FFC2D6', boots: 'D5263A', belt: 'D5263A', lens: 'FFD6E6' } },
    { name: 'Złota mistrzyni', price: 400, parts: ['coat', 'crown'], pal: { primary: 'F4B83F', secondary: 'D93A78', trim: 'FFF6EC', belt: 'D93A78', boots: 'FFF6EC' } },
  ],
};
export const ELF = {
  santa: { primary: 'C9283C', secondary: '8E1B30', accent: 'FFF6EC', hair: 'B9672F' },
  mrs: { primary: 'FF6FA8', secondary: 'C93671', accent: 'FFFFFF' },
  green: { primary: '4FA35B', secondary: '2C6B57', accent: 'D5263A', hair: 'C9712E' },
  navy: { primary: '3E5AA8', secondary: '263A78', accent: 'FFC94D', hair: '3A2A22' },
  red: { primary: 'D5263A', secondary: '8E1B30', accent: '4FA35B', hair: 'E3B566' },
  yellow: { primary: 'F0B23A', secondary: 'B8741E', accent: 'D5263A', hair: '6E4126' },
  pink: { primary: 'FF9DC4', secondary: 'D93A78', accent: 'FFFFFF', hair: 'F2CC7A' },
  ice: { primary: '8FD3F0', secondary: '4E9CC8', accent: 'FFFFFF', hair: 'F7F2EA' },
};
export const RESIDENT = {
  dad: { pal: { primary: '6F9FD8', secondary: '4C74AE', hair: '5A4636', extra: '3C4A78', trim: 'FFF6EC' }, scale: 1.04, name: 'Tata' },
  nonna: { pal: { primary: 'B57BC9', secondary: '8A54A3', hair: 'D9D5DC', accent: 'FF7DB5', trim: 'FFF6EC' }, scale: 0.96, name: 'Nonna' },
  kid: { pal: { primary: '3E9C95', secondary: '2C7A74', hair: 'B8562B', accent: 'FFC94D', trim: 'FFF6EC' }, scale: 0.74, name: 'Mały fan' },
};
/** inne ubrania dla mieszkancow miasteczek */
export const FOLK = {
  piekarz: { kind: 'dad', pal: { primary: 'FFF6EC', secondary: 'D9C7B0', hair: '3A2A22', extra: '8E1B30', trim: 'D5263A' } },
  mechanik: { kind: 'dad', pal: { primary: 'D5263A', secondary: '8E1B30', hair: '2A2028', extra: '17141F', trim: 'FFC94D' } },
  ogrodniczka: { kind: 'nonna', pal: { primary: '7DBE62', secondary: '4F8F4A', hair: 'B8562B', accent: 'FFC94D', trim: 'FFF6EC' } },
  cukierniczka: { kind: 'nonna', pal: { primary: 'FFC2D6', secondary: 'FF6FA8', hair: 'F7F2EA', accent: 'D5263A', trim: 'FFFFFF' } },
  urwis: { kind: 'kid', pal: { primary: 'F08A3C', secondary: 'B8562B', hair: 'F2CC7A', accent: '6CB8FF', trim: 'FFF6EC' } },
  mala: { kind: 'kid', pal: { primary: 'C9A7F5', secondary: '8A5FD0', hair: '6E4126', accent: 'FF6FA8', trim: 'FFF6EC' } },
  polarnik: { kind: 'dad', pal: { primary: '8FD3F0', secondary: '4E9CC8', hair: 'F7F2EA', extra: '26335F', trim: 'FFFFFF' } },
  // wybrzeze
  rybak: { kind: 'dad', pal: { primary: '2F6FB0', secondary: '1F4E86', hair: 'E6E1E8', extra: 'F2E6CF', trim: 'FFF6EC' } },
  signora: { kind: 'nonna', pal: { primary: 'E0574F', secondary: 'A83A3A', hair: '3A2A22', accent: 'FFC94D', trim: 'FFF6EC' } },
  bambina: { kind: 'kid', pal: { primary: 'FFD24D', secondary: 'E0A22A', hair: '5A3A26', accent: 'FF6FA8', trim: 'FFF6EC' } },
  turysta: { kind: 'dad', pal: { primary: 'F4F1EA', secondary: 'B9C6D9', hair: 'C98F4A', extra: '3E9C95', trim: 'FF8A4A' } },
  charles: { kind: 'dad', pal: { primary: 'DC1B32', secondary: '8E1220', hair: '2B1D16', extra: '17141F', trim: 'FFFFFF' } },
};

const matCache = new Map();
function charMat(key, pal) {
  if (!matCache.has(key)) matCache.set(key, litMaterial(paletteTexture(pal), { rim: 0.7 }));
  return matCache.get(key);
}

// ---------------------------------------------------------------- klipy
const ARMS = ['armL', 'armR', 'foreL', 'foreR', 'handL', 'handR'];
const TOP = [...ARMS, 'chest', 'spine', 'head'];
let clips = null;
const clean = (c) => {
  c.tracks = c.tracks.filter((t) => t.name.endsWith('.quaternion') || t.name.startsWith('bob.'));
  return c;
};
export async function loadClips() {
  if (clips) return;
  const g = await loadGLB('anim_human');
  clips = {};
  for (const a of g.animations) clips[a.name] = clean(a);
  const bone = (t) => t.name.split('.')[0];
  // gorne cialo niesie prezent, nogi ida
  const mix = (name, legs, arms) => {
    const L = clips[legs], A = clips[arms];
    const tr = L.tracks.filter((t) => !ARMS.includes(bone(t)));
    for (const t of A.tracks) if (ARMS.includes(bone(t))) {
      const c = t.clone();
      c.times = new Float32Array([0, L.duration]);
      c.values = new Float32Array([...t.values.slice(0, 4), ...t.values.slice(0, 4)]);
      tr.push(c);
    }
    clips[name] = new THREE.AnimationClip(name, L.duration, tr);
  };
  mix('carryWalk', 'walk', 'carry');
  mix('carryRun', 'run', 'carry');
  mix('carryTip', 'tiptoe', 'carry');
  // nogi z jednego klipu, gora z drugiego
  const split = (name, legs, top, set = ARMS) => { const L = clips[legs], T = clips[top]; clips[name] = new THREE.AnimationClip(name, T.duration, [...L.tracks.filter((t) => !set.includes(bone(t))), ...T.tracks.filter((t) => set.includes(bone(t)))]); };
  split('sitThrow', 'sit', 'throw');
  split('sitSwing', 'sit', 'swing', TOP);
  split('sitWave', 'sit', 'wave');
  split('sitCheer', 'sit', 'cheer');
  // zamach w biegu: nogi biegna dalej (zapetlone do dlugosci zamachu)
  const S = clips.swing, Rn = clips.run, tr = S.tracks.filter((t) => TOP.includes(bone(t)));
  for (const t of Rn.tracks) if (!TOP.includes(bone(t))) {
    const c = t.clone(), n = t.times.length, w = t.values.length / n, times = [...t.times], vals = [...t.values];
    for (let i = 1; i < n; i++) { times.push(Rn.duration + t.times[i]); vals.push(...t.values.slice(i * w, i * w + w)); }
    c.times = new Float32Array(times); c.values = new Float32Array(vals);
    tr.push(c);
  }
  clips.swingRun = new THREE.AnimationClip('swingRun', S.duration, tr);
  // poza w locie: nogi w wykroku z biegu, rece w gorze z wiwatu
  const still = (t, at) => { const n = t.times.length, w = t.values.length / n, i = Math.min(n - 1, Math.round(at * (n - 1))), c = t.clone(), v = t.values.slice(i * w, i * w + w); c.times = new Float32Array([0, 0.5]); c.values = new Float32Array([...v, ...v]); return c; };
  clips.jump = new THREE.AnimationClip('jump', 0.5, [...Rn.tracks.filter((t) => !TOP.includes(bone(t)) && !t.name.startsWith('bob.')).map((t) => still(t, 0.3)), ...clips.cheer.tracks.filter((t) => TOP.includes(bone(t))).map((t) => still(t, 0.5))]);
}
export const clipLen = (n) => clips[n]?.duration || 1;

const ONCE = new Set(['place', 'throw', 'sitThrow', 'shock', 'swing', 'swingRun', 'sitSwing', 'kiss', 'five']);

class Rig {
  constructor(gltf, mat, animClips) {
    this.root = clone(gltf.scene);
    this.meshes = {};
    this.bones = {};
    this.root.traverse((o) => {
      if (o.isSkinnedMesh) { o.material = mat; o.frustumCulled = false; this.meshes[o.name] = o; }
      if (o.isBone) this.bones[o.name] = o;
    });
    this.mixer = new THREE.AnimationMixer(this.root);
    this.clips = animClips;
    this.actions = {};
    this.blinkT = 1 + Math.random() * 3;
  }
  play(name, { fade = 0.18, speed = 1, restart = false } = {}) {
    const clip = this.clips[name];
    if (!clip) return;
    let a = this.actions[name];
    if (!a) {
      a = this.actions[name] = this.mixer.clipAction(clip);
      if (ONCE.has(name)) { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; }
    }
    a.timeScale = speed;
    if (this.cur === a && !restart) return a;
    const old = this.cur;
    a.reset().setEffectiveWeight(1).play();
    if (old && old !== a) { a.crossFadeFrom(old, fade, false); }
    this.cur = a;
    this.curName = name;
    return a;
  }
  update(dt) {
    this.mixer.update(dt);
    const e = this.bones.eyes;
    if (e) {
      this.blinkT -= dt;
      if (this.blinkT < 0) this.blinkT = 2 + Math.random() * 3.5;
      e.scale.y = this.blinkT < 0.12 ? 0.12 : this.squint || 1;
    }
  }
}

// ---------------------------------------------------------------- dodatki: czapki, skrzydla, laska
// Siatki dodatkow sa wymodelowane w ukladzie stojacej postaci, wiec do kosci trafiaja z odwrotnoscia jej pozy spoczynkowej.
const SLOT = { h: 'head', b: 'chest', w: 'handR' };
const NOHAT = new Set(['a_poroze', 'a_korona', 'a_kucharz', 'a_gondolier', 'a_uszy', 'a_nauszniki', 'a_kokarda']);
const rest = {};
function restInv(char, bone) {
  const k = char + bone;
  if (!rest[k]) {
    const src = Hero.g[char].scene;
    src.updateMatrixWorld(true);
    let b = null;
    src.traverse((o) => { if (o.isBone && o.name === bone) b = o; });
    rest[k] = new THREE.Matrix4().copy(src.matrixWorld).invert().multiply(b.matrixWorld).invert();
  }
  return rest[k];
}
export const wearKey = (p) => [p.char, p.skin | 0, p.hair | 0, p.wear?.h || '', p.wear?.b || '', p.wear?.w || ''].join('|');

/** Gracz: pelna postac + wersja "figurka elfa" */
export class Hero {
  constructor(char, skin, hair, wear) {
    this.group = new THREE.Group();
    this.shadow = blob(1.15);
    this.group.add(this.shadow);
    this.elf = false;
    this.k = 1;
    this.set(char, skin, hair, wear);
  }
  static of(p) { return new Hero(p.char, p.skin, p.hair, p.wear); }
  static async prepare() { await Promise.all([loadClips(), ...['santa', 'mrs', 'elf'].map(loadGLB)]); Hero.g = { santa: await loadGLB('santa'), mrs: await loadGLB('mrs'), elf: await loadGLB('elf') }; }
  apply(p) { this.set(p.char, p.skin, p.hair, p.wear); }
  set(char, skin = 0, hair = 0, wear = {}) {
    wear ||= {};
    const key = wearKey({ char, skin, hair, wear });
    if (key === this.key) return;
    this.key = key;
    this.char = char;
    for (const r of [this.main, this.mini]) if (r) { r.root.removeFromParent(); for (const m of Object.values(r.meshes)) m.skeleton.dispose(); }
    const s = SKINS[char][skin] || SKINS[char][0];
    const pal = { ...s.pal };
    if (char === 'mrs') pal.hair = HAIR[hair]?.[1] || HAIR[0][1];
    const mk = char + '|' + skin + '|' + hair;
    this.main = new Rig(Hero.g[char], charMat(mk, pal), clips);
    const bare = NOHAT.has(wear.h);
    for (const [n, m] of Object.entries(this.main.meshes)) {
      const p = n.split('_')[1];
      m.visible = p === 'base' || (s.parts.includes(p) && !(bare && ['hat', 'helmet', 'crown'].includes(p)));
    }
    this.gear = {};
    for (const [slot, bone] of Object.entries(SLOT)) {
      const id = wear[slot];
      if (!id) continue;
      let m;
      try { m = prop(id); } catch { continue; }
      m.matrixAutoUpdate = false;
      m.matrix.copy(restInv(char, bone));
      m.frustumCulled = false;
      this.main.bones[bone].add(m);
      this.gear[slot] = m;
    }
    if (this.gear.w) this.gear.w.visible = false;
    const ep = { ...ELF[char] };
    if (char === 'mrs') ep.hair = pal.hair;
    this.mini = new Rig(Hero.g.elf, charMat('elf_' + char + hair, ep), clips);
    this.mini.root.scale.setScalar(0.62);
    this.mini.root.visible = false;
    this.group.add(this.main.root, this.mini.root);
    this.main.play(this.want || 'idle', { fade: 0 });
    this.mini.play('elfA', { fade: 0 });
    this.setElf(this.elf);
  }
  play(name, o) { this.want = name; return this.main.play(name, o); }
  /** zamach: bron pojawia sie w rece i po chwili znika */
  swing(kind = 'swing') {
    if (this.gear.w) { this.gear.w.visible = true; this.armT = 1.25; }
    this.want = kind;
    return this.main.play(kind, { fade: 0.06, restart: true, speed: 1.35 });
  }
  setElf(on, pose = 'elfA') {
    this.elf = on;
    this.main.root.visible = !on;
    this.mini.root.visible = on;
    this.shadow.scale.setScalar(on ? 0.62 : 1.15);
    if (on) this.mini.play(pose, { fade: 0 });
    this.popT = 0;
  }
  update(dt) {
    if (this.popT < 1) {
      this.popT = Math.min(1, this.popT + dt * 3.2);
      const t = this.popT, s = 1 + Math.sin(t * Math.PI * 3) * (1 - t) * 0.28;
      (this.elf ? this.mini : this.main).root.scale.set(s, 2 - s, s).multiplyScalar(this.elf ? 0.62 : 1);
    }
    if (this.armT > 0 && (this.armT -= dt) <= 0 && this.gear.w) this.gear.w.visible = false;
    (this.elf ? this.mini : this.main).update(dt);
  }
  bone(n) { return (this.elf ? this.mini : this.main).bones[n]; }
}

/** elfy z warsztatu, domownicy i mieszkancy miasteczek */
export class Npc {
  constructor(kind, style) {
    this.group = new THREE.Group();
    const folk = FOLK[kind];
    if (folk) { style = kind; kind = folk.kind; }
    this.kind = kind;
    const isElf = kind === 'elf';
    const pal = folk ? folk.pal : isElf ? ELF[style] : RESIDENT[kind].pal;
    this.rig = new Rig(Npc.g[kind], charMat('npc_' + kind + (style || ''), pal), clips);
    this.scale = isElf ? 0.66 : RESIDENT[kind].scale;
    this.rig.root.scale.setScalar(this.scale);
    this.group.add(blob(isElf ? 0.75 : 1.15), this.rig.root);
  }
  static async prepare() { await loadClips(); Npc.g = {}; for (const k of ['elf', 'dad', 'nonna', 'kid']) Npc.g[k] = await loadGLB(k); }
  play(n, o) { return this.rig.play(n, o); }
  update(dt) { this.rig.update(dt); }
}

export class Beast {
  constructor(kind) {
    const g = Beast.g[kind];
    const c = {};
    for (const a of g.animations) c[a.name] = clean(a);
    this.group = new THREE.Group();
    this.rig = new Rig(g, charMat('beast_' + kind, {}), c);
    this.group.add(this.rig.root);
    if (kind === 'dog') { this.rig.root.scale.setScalar(1.2); this.group.add(blob(0.95)); }
  }
  static async prepare() { Beast.g = { dog: await loadGLB('dog'), reindeer: await loadGLB('reindeer') }; }
  play(n, o) { return this.rig.play(n, o); }
  update(dt) { this.rig.update(dt); }
}
