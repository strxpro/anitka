import * as THREE from 'three';

/** snieg, ktory zawsze otacza kamere */
export class Snow {
  constructor(n = 900, box = [26, 18, 26], { size = 0.11, speed = 1.5, color = 0xffffff, opacity = 0.9 } = {}) {
    const p = new Float32Array(n * 3), r = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      p[i * 3] = Math.random() * box[0]; p[i * 3 + 1] = Math.random() * box[1]; p[i * 3 + 2] = Math.random() * box[2];
      r[i] = Math.random();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('r', new THREE.BufferAttribute(r, 1));
    this.u = { uT: { value: 0 }, uBox: { value: new THREE.Vector3(...box) }, uCam: { value: new THREE.Vector3() }, uDrift: { value: new THREE.Vector3(0.4, -speed, 0) },
      uOff: { value: new THREE.Vector3() }, uSize: { value: size }, uScale: { value: 400 }, uCol: { value: new THREE.Color(color) }, uA: { value: opacity } };
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false,
      vertexShader: `attribute float r; uniform float uT, uSize, uScale; uniform vec3 uBox, uCam, uOff; varying float vA;
        void main(){ vec3 q = position + uOff * (.7 + .6 * r) + vec3(sin(uT * .9 + r * 40.) * .35, 0., cos(uT * .7 + r * 60.) * .35);
          q = mod(q - uCam, uBox) - uBox * .5; vec3 e = abs(q) / (uBox * .5); vA = 1. - smoothstep(.75, 1., max(e.x, max(e.y, e.z)));
          vec4 m = viewMatrix * vec4(q + uCam, 1.); gl_Position = projectionMatrix * m; gl_PointSize = min(26., uSize * (.5 + r) * uScale / -m.z); vA *= smoothstep(.4, 1.6, -m.z); }`,
      fragmentShader: `uniform vec3 uCol; uniform float uA; varying float vA; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(uCol, smoothstep(1., .35, d) * vA * uA); }`,
    }));
    this.points.frustumCulled = false;
    this.points.renderOrder = 8;
  }
  update(dt, cam, scale) {
    const u = this.u;
    u.uT.value += dt;
    u.uOff.value.addScaledVector(u.uDrift.value, dt);
    u.uCam.value.copy(cam.position);
    u.uScale.value = scale;
  }
  dispose() { this.points.geometry.dispose(); this.points.material.dispose(); }
}

/** pula czastek: dymki, iskry, konfetti, serca */
const N = 420;
export class Particles {
  constructor() {
    const g = this.g = new THREE.BufferGeometry();
    this.p = new Float32Array(N * 3);
    this.c = new Float32Array(N * 4);
    this.s = new Float32Array(N * 2);
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('col', new THREE.BufferAttribute(this.c, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('siz', new THREE.BufferAttribute(this.s, 2).setUsage(THREE.DynamicDrawUsage));
    this.items = Array.from({ length: N }, () => ({ life: 0 }));
    this.i = 0;
    this.u = { uScale: { value: 400 } };
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false,
      vertexShader: `attribute vec4 col; attribute vec2 siz; uniform float uScale; varying vec4 vC; varying float vK;
        void main(){ vC = col; vK = siz.y; vec4 m = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; gl_PointSize = siz.x * uScale / -m.z; }`,
      fragmentShader: `varying vec4 vC; varying float vK;
        void main(){ vec2 q = (gl_PointCoord - .5) * 2.; float a;
          if (vK < .5) a = smoothstep(1., .55, length(q));
          else if (vK < 1.5) { vec2 b = abs(q); a = smoothstep(.16, .0, b.x * b.y) * smoothstep(1., .2, length(q)); }
          else if (vK < 2.5) { float c = cos(vK * 60.), s = sin(vK * 60.); vec2 r = mat2(c, s, -s, c) * q; a = step(abs(r.x), .62) * step(abs(r.y), .34); }
          else { q.y = -q.y + .12; q *= 1.12; q.x = abs(q.x); float d = length(q - vec2(.36, .28)) - .42; float t = max(dot(q - vec2(.0, -.78), normalize(vec2(1.05, -.86))), q.y - .28); a = (min(d, t) < 0.) ? 1. : 0.; }
          if (a < .02) discard; gl_FragColor = vec4(vC.rgb, vC.a * a); }`,
    }));
    this.points.frustumCulled = false;
    this.points.renderOrder = 9;
  }
  emit(x, y, z, o) {
    const it = this.items[(this.i = (this.i + 1) % N)];
    const c = new THREE.Color(o.color ?? 0xffffff);
    Object.assign(it, { x, y, z, vx: 0, vy: 0, vz: 0, g: 0, drag: 1.5, size: 0.2, grow: 0, kind: 0, a: 1, ...o, r: c.r, gg: c.g, b: c.b });
    it.max = it.life = o.life ?? 0.8;
  }
  burst(n, x, y, z, fn) { for (let i = 0; i < n; i++) this.emit(x, y, z, fn(i, n)); }

  poof(x, y, z, color = 0xfff0f6) {
    this.burst(16, x, y + 0.5, z, (i, n) => {
      const a = (i / n) * 6.28, s = 1.4 + Math.random() * 1.6;
      return { vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: Math.random() * 1.8, color, size: 0.42, grow: 0.5, life: 0.55 + Math.random() * 0.3, drag: 4, a: 0.95 };
    });
    this.sparkle(x, y + 0.7, z, 10);
  }
  sparkle(x, y, z, n = 8, color = 0xffe08a) {
    this.burst(n, x, y, z, () => ({ vx: (Math.random() - 0.5) * 3.4, vy: Math.random() * 3, vz: (Math.random() - 0.5) * 3.4, g: 3, color, size: 0.2 + Math.random() * 0.16, life: 0.5 + Math.random() * 0.5, kind: 1 }));
  }
  hearts(x, y, z, n = 5) {
    this.burst(n, x, y, z, () => ({ vx: (Math.random() - 0.5) * 0.9, vy: 0.9 + Math.random() * 0.7, vz: (Math.random() - 0.5) * 0.5, color: Math.random() < 0.5 ? 0xff5c9e : 0xd5263a, size: 0.24, life: 1 + Math.random() * 0.5, kind: 3, drag: 0.8 }));
  }
  confetti(x, y, z, n = 40, pow = 5) {
    const C = [0xff6fa8, 0xd5263a, 0xffc94d, 0xffffff, 0x3e9c95];
    this.burst(n, x, y, z, () => ({ vx: (Math.random() - 0.5) * pow, vy: pow * (0.6 + Math.random() * 0.7), vz: (Math.random() - 0.5) * pow, g: 5.5, drag: 1.4, color: C[(Math.random() * 5) | 0], size: 0.13, life: 1.8 + Math.random(), kind: 2 + Math.random() * 0.4 }));
  }
  soot(x, y, z) {
    this.burst(18, x, y, z, () => ({ vx: (Math.random() - 0.5) * 3, vy: Math.random() * 1.2, vz: 0.6 + Math.random() * 2.4, color: Math.random() < 0.6 ? 0x3a3440 : 0x6b6270, size: 0.34, grow: 0.7, drag: 3, life: 0.7 + Math.random() * 0.4, a: 0.85 }));
  }
  update(dt, scale) {
    this.u.uScale.value = scale;
    for (let i = 0; i < N; i++) {
      const t = this.items[i];
      if (t.life <= 0) { this.c[i * 4 + 3] = 0; this.s[i * 2] = 0; continue; }
      t.life -= dt;
      const d = Math.exp(-t.drag * dt);
      t.vx *= d; t.vz *= d; t.vy = t.vy * d - t.g * dt;
      t.x += t.vx * dt; t.y += t.vy * dt; t.z += t.vz * dt;
      t.size += t.grow * dt;
      const k = Math.max(0, t.life / t.max);
      this.p.set([t.x, t.y, t.z], i * 3);
      this.c.set([t.r, t.gg, t.b, t.a * Math.min(1, k * 2.2)], i * 4);
      this.s[i * 2] = t.size; this.s[i * 2 + 1] = t.kind;
    }
    for (const k of ['position', 'col', 'siz']) this.g.attributes[k].needsUpdate = true;
  }
  clear() { this.items.forEach((t) => (t.life = 0)); }
}

/** pulsujacy pierscien na podlodze: "tu podejdz" */
export function marker(r = 0.5, color = 0xff6fa8) {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(new THREE.RingGeometry(r * 0.82, r, 36).rotateX(-Math.PI / 2), mat);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(r * 0.8, 30).rotateX(-Math.PI / 2), mat.clone());
  disc.material.opacity = 0.22;
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.22, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color }));
  arrow.position.y = 1.15;
  g.add(ring, disc, arrow);
  for (const o of g.children) o.userData.own = true;
  g.position.y = 0.06;
  g.renderOrder = 2;
  g.tick = (t) => {
    const k = (t * 0.9) % 1;
    ring.scale.setScalar(0.86 + 0.2 * k);
    mat.opacity = 0.95 * (1 - k * 0.75);
    arrow.position.y = 1.1 + Math.abs(Math.sin(t * 3.4)) * 0.2;
    arrow.rotation.y = t * 2;
  };
  g.arrow = arrow;
  return g;
}

/** niebo: gradient, gwiazdy, ksiezyc i zorza */
export function skyDome({ low = [0.205, 0.235, 0.47], high = [0.055, 0.075, 0.205], hor = [0.5, 0.33, 0.52], aur = 0.55, stars = 1, aurA = [0.16, 0.62, 0.5], aurB = [0.85, 0.28, 0.58] } = {}) {
  const v3 = (a) => ({ value: new THREE.Vector3(...a) });
  const u = { uT: { value: 0 }, uLow: v3(low), uHigh: v3(high), uHor: v3(hor), uAur: { value: aur }, uStar: { value: stars }, uAurA: v3(aurA), uAurB: v3(aurB) };
  const m = new THREE.Mesh(new THREE.SphereGeometry(420, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: u,
    vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }`,
    fragmentShader: `varying vec3 vD; uniform float uT, uAur, uStar; uniform vec3 uLow, uHigh, uHor, uAurA, uAurB;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.98, 78.23, 37.71))) * 43758.5); }
      void main(){ vec3 d = normalize(vD); float y = d.y;
        vec3 c = mix(uLow, uHigh, smoothstep(-.02, .55, y));
        c = mix(c, uHor, smoothstep(.20, -.06, y) * .72);
        vec3 g = floor(d * 130.); float s = h(g); float tw = .6 + .4 * sin(uT * 2. + s * 600.);
        vec3 f = fract(d * 130.) - .5; c += step(.9972, s) * smoothstep(.45, .05, length(f)) * tw * smoothstep(.02, .3, y) * vec3(1., .95, .88) * uStar;
        float a = atan(d.x, -d.z); float w = sin(a * 3. + uT * .12) * .07 + sin(a * 7. - uT * .2) * .03;
        float b = smoothstep(.0, .05, y - .24 - w) * smoothstep(.36, .0, y - .26 - w); float r = .55 + .45 * sin(a * 42. + sin(a * 9.) * 4. + uT * .5);
        c += b * (.30 + .5 * r) * mix(uAurA, uAurB, smoothstep(.26, .5, y - w)) * uAur * smoothstep(1.9, .5, abs(a));
        vec3 md = normalize(vec3(.42, .36, -.83)); float k = dot(d, md);
        float disc = smoothstep(.9958, .9963, k); vec3 mp = (d - md * k) * 26.;
        float cr = smoothstep(.5, .42, length(mp.xy - vec2(.7, .5))) + smoothstep(.34, .28, length(mp.xy + vec2(.9, .2))) + smoothstep(.26, .2, length(mp.xy - vec2(-.2, 1.2)));
        c = mix(c, vec3(1., .95, .84) - cr * .09, disc); c += pow(max(k, 0.), 260.) * vec3(.55, .48, .42) * (1. - disc) + pow(max(k, 0.), 24.) * vec3(.10, .09, .13);
        gl_FragColor = vec4(pow(c, vec3(1.0)), 1.); }`,
  }));
  m.frustumCulled = false;
  m.userData.own = true;
  m.renderOrder = -10;
  m.tick = (dt) => (u.uT.value += dt);
  return m;
}
