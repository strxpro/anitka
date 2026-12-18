// Przymierzalnia: maly podglad 3D postaci (albo san) w oknie sklepu. Ma wlasny, maly ekran, wiec dziala w kazdej scenie.
import * as THREE from 'three';
import { Hero } from './character.js';
import { damp, wrapPi } from './assets.js';

/** kadry: [wysokosc celu, odleglosc kamery, obrot postaci] */
const VIEW = { body: [0.93, 4.5, 0.38], head: [1.3, 3.3, 0.3], back: [1.0, 4.3, Math.PI - 0.62], cane: [0.95, 4.9, -0.5], sleigh: [0.6, 5.9, 0.78] };

export class Preview {
  /** box: element, w ktorym ma stanac podglad; sleigh(k): fabryka san w danym lakierze */
  constructor(box, sleigh) {
    this.box = box;
    this.mkSleigh = sleigh;
    const cv = (this.cv = document.createElement('canvas'));
    box.append(cv);
    const r = (this.r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }));
    r.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
    const hemi = new THREE.HemisphereLight(0xfff3e4, 0x9a6a96, 2.25), sun = new THREE.DirectionalLight(0xffe6c8, 2.1), back = new THREE.DirectionalLight(0xff9dc4, 1.1);
    sun.position.set(-3, 7, 6); back.position.set(4, 3, -6);
    this.turn = new THREE.Group();
    const lam = (c) => new THREE.MeshLambertMaterial({ color: c });
    const top = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.3, 0.14, 44), lam(0xff8fb6)), rim = new THREE.Mesh(new THREE.CylinderGeometry(1.34, 1.42, 0.1, 44), lam(0xffc94d)), base = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.56, 0.12, 44), lam(0xd93a78));
    top.position.y = -0.07; rim.position.y = -0.19; base.position.y = -0.3;
    this.pod = new THREE.Group();
    this.pod.add(top, rim, base);
    this.own = [top, rim, base];
    this.turn.add(this.pod);
    this.scene.add(hemi, sun, back, this.turn);
    this.view = 'body'; this.v = [...VIEW.body];
    this.spin = 0; this.t = 0;
    // obracanie palcem
    let id = null, lx = 0;
    cv.style.touchAction = 'none';
    cv.addEventListener('pointerdown', (e) => { id = e.pointerId; lx = e.clientX; try { cv.setPointerCapture(id); } catch { /* syntetyczny wskaznik */ } });
    cv.addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; this.spin += (e.clientX - lx) * 0.013; lx = e.clientX; this.held = 3; });
    const up = (e) => { if (e.pointerId === id) id = null; };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    this.ro = new ResizeObserver(() => this.size());
    this.ro.observe(box);
    this.size();
    let last = performance.now();
    const loop = (now) => {
      if (this.dead) return;
      this.raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (box.offsetParent !== null) this.tick(dt);
    };
    this.raf = requestAnimationFrame(loop);
  }
  size() {
    const w = Math.max(40, this.box.clientWidth), h = Math.max(40, this.box.clientHeight);
    this.r.setSize(w, h, false);
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
  }
  /** look: { char, skin, hair, wear, paint }; view: body | head | back | cane | sleigh */
  show(look, view = 'body', pop = false) {
    const sl = view === 'sleigh';
    if (!this.hero) { this.hero = new Hero(look.char, look.skin, look.hair, look.wear); this.turn.add(this.hero.group); } else this.hero.set(look.char, look.skin, look.hair, look.wear);
    this.hero.group.visible = !sl;
    if (sl) {
      if (!this.sl) { this.sl = this.mkSleigh(look.paint); this.sl.scale.setScalar(0.74); this.turn.add(this.sl); } else this.sl.paint(look.paint);
    }
    if (this.sl) this.sl.visible = sl;
    this.pod.scale.setScalar(sl ? 1.32 : 1);
    if (view !== this.view) { this.view = view; this.spin = 0; this.held = 0; }
    if (pop) { this.hero.popT = 0; this.popT = 0; }
    this.cane = view === 'cane';
    if (this.cane) { this.swingT = 0.35; } else if (this.hero.want !== 'idle') this.hero.play('idle');
  }
  /** radosc po zakupie */
  cheer() { if (this.hero && this.view !== 'sleigh') { this.hero.play('cheer', { restart: true }); this.cheerT = 1.7; } this.popT = 0; }
  tick(dt) {
    this.t += dt;
    const V = VIEW[this.view], v = this.v, h = this.hero, tall = this.cam.aspect < 0.95 ? 1.12 : 1;
    for (let i = 0; i < 2; i++) v[i] = damp(v[i], V[i], 6, dt);
    this.held = Math.max(0, (this.held || 0) - dt);
    if (!this.held) this.spin = damp(this.spin, 0, 1.2, dt);
    v[2] += wrapPi(V[2] + this.spin + Math.sin(this.t * 0.7) * 0.14 - v[2]) * Math.min(1, dt * 7);
    this.turn.rotation.y = v[2];
    if (this.popT < 1) { this.popT = Math.min(1, (this.popT ?? 1) + dt * 3); const s = 1 + Math.sin(this.popT * Math.PI * 3) * (1 - this.popT) * 0.07; this.turn.scale.set(s, 2 - s, s); }
    if (h) {
      if (this.cheerT > 0 && (this.cheerT -= dt) <= 0) h.play('idle');
      if (this.cane && !(this.cheerT > 0) && (this.swingT -= dt) <= 0) { this.swingT = 2.3; h.swing(); this.backT = 0.75; }
      if (this.backT > 0 && (this.backT -= dt) <= 0 && !(this.cheerT > 0)) h.play('idle');
      h.update(dt);
      if (h.gear.w) h.gear.w.visible = this.cane;
    }
    this.cam.position.set(0, v[0] + v[1] * 0.07, v[1] * tall);
    this.cam.lookAt(0, v[0], 0);
    this.r.render(this.scene, this.cam);
  }
  dispose() {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    if (this.hero) for (const rig of [this.hero.main, this.hero.mini]) for (const m of Object.values(rig?.meshes || {})) m.skeleton.dispose();
    for (const m of this.own) { m.geometry.dispose(); m.material.dispose(); }
    this.r.dispose();
    try { this.r.forceContextLoss(); } catch { /* juz zwolniony */ }
    this.cv.remove();
  }
}
