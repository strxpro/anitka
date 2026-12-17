import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { loadGLB, paletteTexture, litMaterial, blob } from './assets.js';

export const HAIR = [['Brąz', '6E4126'], ['Blond', 'E3B566'], ['Czarne', '2A2028'], ['Rude', 'B8562B']];

const WHITE = 'F7F2EA';
export const SKINS = {
  santa: [
    { name: 'Klasyk', parts: ['coat', 'hat'], pal: { hair: WHITE } },
    { name: 'Scuderia 16', parts: ['suit', 'helmet'], pal: { hair: WHITE, primary: 'DC1B32', secondary: '17141F', accent: 'FFC94D', trim: 'FFFFFF', glove: '1D1A26', lens: '8FD3F0' } },
    { name: 'Nocna zmiana', parts: ['coat', 'hat'], pal: { hair: WHITE, primary: '2C3C78', secondary: '1C2854', trim: 'DCE6FF', glove: 'DCE6FF', belt: '151A33', boots: '151A33' } },
    { name: 'Dolce Vita', parts: ['coat', 'hat'], pal: { hair: WHITE, primary: '2E8B57', secondary: '1F6A41', trim: 'FFF6EC', belt: 'C9283C', boots: '5A2E22' } },
  ],
  mrs: [
    { name: 'Różowy bolid', parts: ['suit', 'helmet'], pal: { primary: 'FF6FA8', secondary: 'D93A78', accent: 'FFFFFF', trim: 'FFF6EC', boots: 'FFFFFF', belt: '3A2030', lens: 'FFD6E6' } },
    { name: 'Goździk', parts: ['coat', 'crown'], pal: { primary: 'FFA9C6', secondary: 'FF6FA8', belt: 'D93A78', boots: 'D93A78', trim: 'FFF6EC' } },
    { name: 'Klasyk', parts: ['coat', 'hat'], pal: {} },
    { name: 'Scuderia 16', parts: ['suit', 'helmet'], pal: { primary: 'DC1B32', secondary: '17141F', accent: 'FFC94D', trim: 'FFFFFF', glove: '1D1A26', boots: '17141F', lens: 'FFD98A' } },
  ],
};
export const ELF = {
  santa: { primary: 'C9283C', secondary: '8E1B30', accent: 'FFF6EC', hair: 'B9672F' },
  mrs: { primary: 'FF6FA8', secondary: 'C93671', accent: 'FFFFFF' },
  green: { primary: '4FA35B', secondary: '2C6B57', accent: 'D5263A', hair: 'C9712E' },
  navy: { primary: '3E5AA8', secondary: '263A78', accent: 'FFC94D', hair: '3A2A22' },
  red: { primary: 'D5263A', secondary: '8E1B30', accent: '4FA35B', hair: 'E3B566' },
  yellow: { primary: 'F0B23A', secondary: 'B8741E', accent: 'D5263A', hair: '6E4126' },
};
export const RESIDENT = {
  dad: { pal: { primary: '6F9FD8', secondary: '4C74AE', hair: '5A4636', extra: '3C4A78', trim: 'FFF6EC' }, scale: 1.04, name: 'Tata' },
  nonna: { pal: { primary: 'B57BC9', secondary: '8A54A3', hair: 'D9D5DC', accent: 'FF7DB5', trim: 'FFF6EC' }, scale: 0.96, name: 'Nonna' },
  kid: { pal: { primary: '3E9C95', secondary: '2C7A74', hair: 'B8562B', accent: 'FFC94D', trim: 'FFF6EC' }, scale: 0.74, name: 'Mały fan' },
};

const matCache = new Map();
function charMat(key, pal) {
  if (!matCache.has(key)) matCache.set(key, litMaterial(paletteTexture(pal), { rim: 0.7 }));
  return matCache.get(key);
}

// ---------------------------------------------------------------- klipy
const ARMS = ['armL', 'armR', 'foreL', 'foreR', 'handL', 'handR'];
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
  // gorne cialo niesie prezent, nogi ida
  const mix = (name, legs, arms) => {
    const L = clips[legs], A = clips[arms];
    const tr = L.tracks.filter((t) => !ARMS.includes(t.name.split('.')[0]));
    for (const t of A.tracks) if (ARMS.includes(t.name.split('.')[0])) {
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
  // rzut na siedzaco
  const S = clips.sit, T = clips.throw;
  clips.sitThrow = new THREE.AnimationClip('sitThrow', T.duration, [...S.tracks.filter((t) => !ARMS.includes(t.name.split('.')[0])), ...T.tracks.filter((t) => ARMS.includes(t.name.split('.')[0]))]);
}

const ONCE = new Set(['place', 'throw', 'sitThrow', 'shock']);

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

/** Gracz: pelna postac + wersja "figurka elfa" */
export class Hero {
  constructor(char, skin, hair) {
    this.group = new THREE.Group();
    this.shadow = blob(1.15);
    this.group.add(this.shadow);
    this.elf = false;
    this.k = 1;
    this.set(char, skin, hair);
  }
  static async prepare() { await Promise.all([loadClips(), ...['santa', 'mrs', 'elf'].map(loadGLB)]); Hero.g = { santa: await loadGLB('santa'), mrs: await loadGLB('mrs'), elf: await loadGLB('elf') }; }
  set(char, skin = 0, hair = 0) {
    const key = char + skin + hair;
    if (key === this.key) return;
    this.key = key;
    this.char = char;
    for (const r of [this.main, this.mini]) if (r) { r.root.removeFromParent(); for (const m of Object.values(r.meshes)) m.skeleton.dispose(); }
    const s = SKINS[char][skin] || SKINS[char][0];
    const pal = { ...s.pal };
    if (char === 'mrs') pal.hair = HAIR[hair]?.[1] || HAIR[0][1];
    this.main = new Rig(Hero.g[char], charMat(key, pal), clips);
    for (const [n, m] of Object.entries(this.main.meshes)) {
      const p = n.split('_')[1];
      m.visible = p === 'base' || s.parts.includes(p);
    }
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
    (this.elf ? this.mini : this.main).update(dt);
  }
  bone(n) { return (this.elf ? this.mini : this.main).bones[n]; }
}

/** elfy z warsztatu i domownicy */
export class Npc {
  constructor(kind, style) {
    this.group = new THREE.Group();
    this.kind = kind;
    const isElf = kind === 'elf';
    const pal = isElf ? ELF[style] : RESIDENT[kind].pal;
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
