// Caly dzwiek powstaje tutaj: efekty i koledy (melodie z domeny publicznej) grane na wlasnych instrumentach.
let ctx, master, sfx, music, verb, noiseBuf;
let muted = localStorage.getItem('sm_mute') === '1';
const M = (n) => 440 * 2 ** ((n - 69) / 12);
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midi = (s) => { const m = /^([A-G])([#b]?)(\d)$/.exec(s); return NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (+m[3] + 1) * 12; };

export function unlock() {
  const fresh = !ctx;
  if (!ctx) {
    // iPhone: graj tez przy wlaczonym trybie cichym
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* starszy system */ }
    ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 5;
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.95;
    master.connect(comp).connect(ctx.destination);
    sfx = ctx.createGain(); sfx.gain.value = 0.9; sfx.connect(master);
    music = ctx.createGain(); music.gain.value = 0.42; music.connect(master);
    const len = ctx.sampleRate * 2.2, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3; }
    const con = ctx.createConvolver(); con.buffer = ir;
    verb = ctx.createGain(); verb.gain.value = 0.5; verb.connect(con).connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state !== 'running') ctx.resume();
  if (fresh && wanted) playMusic(...wanted);
}
for (const e of ['touchend', 'click', 'keydown']) document.addEventListener(e, () => { if (!ctx || ctx.state !== 'running') unlock(); }, { capture: true, passive: true });
document.addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend() : ctx.resume(); });
export const isMuted = () => muted;
export function setMuted(v) { muted = v; localStorage.setItem('sm_mute', v ? '1' : '0'); if (ctx) master.gain.setTargetAtTime(v ? 0 : 0.95, ctx.currentTime, 0.05); }

// ---------------------------------------------------------------- cegielki
function env(g, t, a, peak, d, end = 0.0001) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(end, t + a + d);
}
function tone(f, { t = ctx.currentTime, type = 'sine', a = 0.004, d = 0.2, v = 0.2, to, out = sfx, wet = 0, pan = 0, det = 0 } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.detune.value = det;
  o.frequency.setValueAtTime(f, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + a + d);
  env(g, t, a, v, d);
  o.connect(g); route(g, out, wet, pan);
  o.start(t); o.stop(t + a + d + 0.05);
}
function noise({ t = ctx.currentTime, d = 0.2, a = 0.002, v = 0.2, type = 'bandpass', f = 1000, to, q = 1, out = sfx, wet = 0, pan = 0 } = {}) {
  const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; s.loop = true;
  b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t);
  if (to) b.frequency.exponentialRampToValueAtTime(to, t + a + d);
  env(g, t, a, v, d);
  s.connect(b).connect(g); route(g, out, wet, pan);
  s.start(t, Math.random()); s.stop(t + a + d + 0.05);
}
function route(node, out, wet, pan) {
  if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; node.connect(p); node = p; }
  node.connect(out);
  if (wet) { const w = ctx.createGain(); w.gain.value = wet; node.connect(w).connect(verb); }
}
function bell(f, t, v = 0.2, d = 1.2, out = sfx, wet = 0.4) {
  [[1, 1], [2.01, 0.45], [3.02, 0.22], [5.4, 0.12], [8.1, 0.05]].forEach(([k, a]) => { if (f * k < 16000) tone(f * k, { t, d: d / Math.sqrt(k), v: v * a, out, wet: wet * a }); });
}

// ---------------------------------------------------------------- efekty
const S = {
  tap: () => { tone(620, { d: 0.06, v: 0.14, type: 'triangle', to: 880 }); },
  back: () => tone(520, { d: 0.08, v: 0.12, type: 'triangle', to: 330 }),
  step: (loud = 0.5, snow) => snow ? noise({ f: 2600, q: 0.6, d: 0.09, v: 0.05 + loud * 0.08, type: 'highpass' })
    : (noise({ f: 260 + Math.random() * 120, q: 1.4, d: 0.07, v: 0.05 + loud * 0.28 }), tone(95, { d: 0.05, v: loud * 0.16, to: 60 })),
  creak: () => {
    const t = ctx.currentTime, o = ctx.createOscillator(), b = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'sawtooth'; b.type = 'bandpass'; b.Q.value = 9;
    o.frequency.setValueAtTime(62, t);
    for (let i = 1; i < 14; i++) { o.frequency.linearRampToValueAtTime(58 + Math.random() * 55 + i * 3, t + i * 0.036); b.frequency.linearRampToValueAtTime(720 + Math.random() * 520 + i * 40, t + i * 0.036); }
    env(g, t, 0.05, 0.9, 0.48); o.connect(b).connect(g); route(g, sfx, 0.25, 0); o.start(t); o.stop(t + 0.6);
  },
  squeak: () => { const t = ctx.currentTime; tone(950, { t, to: 1900, d: 0.09, v: 0.3, type: 'triangle' }); tone(1800, { t: t + 0.12, to: 800, d: 0.14, v: 0.26, type: 'triangle' }); },
  poof: () => { const t = ctx.currentTime; noise({ t, f: 700, to: 3200, q: 0.7, d: 0.28, v: 0.4 }); [72, 79, 84, 88].forEach((n, i) => bell(M(n), t + i * 0.045, 0.1, 0.5)); },
  unpoof: () => { const t = ctx.currentTime; noise({ t, f: 2600, to: 500, q: 0.7, d: 0.22, v: 0.3 }); [84, 79, 72].forEach((n, i) => bell(M(n), t + i * 0.045, 0.08, 0.4)); },
  pick: () => { const t = ctx.currentTime; tone(420, { t, to: 760, d: 0.09, v: 0.22, type: 'triangle' }); tone(760, { t: t + 0.07, to: 1100, d: 0.08, v: 0.16, type: 'triangle' }); },
  place: () => { const t = ctx.currentTime; noise({ t, f: 320, d: 0.09, v: 0.3 }); [76, 81, 88].forEach((n, i) => bell(M(n), t + 0.05 + i * 0.07, 0.13, 0.8)); },
  pit: () => { const t = ctx.currentTime; for (let i = 0; i < 2; i++) { noise({ t: t + i * 0.2, f: 3200, to: 5200, q: 2, d: 0.14, v: 0.26 }); tone(190, { t: t + i * 0.2, to: 420, d: 0.14, v: 0.12, type: 'sawtooth' }); } },
  perfect: () => { const t = ctx.currentTime; [79, 83, 86, 91].forEach((n, i) => bell(M(n), t + i * 0.06, 0.17, 1)); },
  ok: () => { const t = ctx.currentTime; [74, 79].forEach((n, i) => bell(M(n), t + i * 0.08, 0.15, 0.7)); },
  bad: () => { const t = ctx.currentTime; tone(230, { t, to: 150, d: 0.22, v: 0.2, type: 'square' }); tone(180, { t: t + 0.14, to: 110, d: 0.26, v: 0.2, type: 'square' }); },
  light: () => tone(466, { d: 0.22, v: 0.24, type: 'square', a: 0.01 }),
  go: () => { const t = ctx.currentTime; tone(932, { t, d: 0.7, v: 0.22, type: 'square' }); tone(466, { t, d: 0.7, v: 0.14, type: 'sawtooth' }); },
  radio: () => { const t = ctx.currentTime; noise({ t, f: 1800, q: 1, d: 0.06, v: 0.2 }); tone(1180, { t: t + 0.04, d: 0.07, v: 0.2, type: 'square' }); tone(1480, { t: t + 0.14, d: 0.1, v: 0.2, type: 'square' }); },
  whoosh: () => noise({ f: 400, to: 2600, q: 0.9, d: 0.5, a: 0.1, v: 0.4 }),
  gate: (n = 0) => { const t = ctx.currentTime; noise({ t, f: 600, to: 3600, q: 0.8, d: 0.35, v: 0.3 }); [0, 4, 7].forEach((k, i) => bell(M(74 + (n % 6) * 2 + k), t + i * 0.05, 0.16, 0.9)); },
  hit: () => { const t = ctx.currentTime; noise({ t, f: 300, to: 90, q: 0.6, d: 0.3, v: 0.6 }); tone(120, { t, to: 48, d: 0.3, v: 0.5 }); },
  thump: (v = 0.5, pan = 0) => { const t = ctx.currentTime; tone(88, { t, to: 44, d: 0.15, v, pan }); noise({ t, f: 170, d: 0.1, v: v * 0.6, pan }); },
  snore: () => { const t = ctx.currentTime; noise({ t, a: 0.55, d: 0.45, f: 190, to: 330, q: 5, v: 0.5, wet: 0.2, pan: 0.5 }); noise({ t: t + 1.25, a: 0.3, d: 0.8, f: 620, to: 300, q: 2, v: 0.09, wet: 0.2, pan: 0.5 }); },
  stir: () => { const t = ctx.currentTime; noise({ t, a: 0.1, d: 0.4, f: 500, q: 0.8, v: 0.16, pan: 0.5 }); [0.35, 0.8].forEach((k) => { tone(70, { t: t + k, to: 46, d: 0.16, v: 0.5, pan: 0.5 }); }); },
  bark: () => { const t = ctx.currentTime; [0, 0.24].forEach((k) => { [720, 1250].forEach((f, j) => { const o = ctx.createOscillator(), b = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(330, t + k); o.frequency.exponentialRampToValueAtTime(520, t + k + 0.04); o.frequency.exponentialRampToValueAtTime(210, t + k + 0.14); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 4; env(g, t + k, 0.012, j ? 0.5 : 0.9, 0.13); o.connect(b).connect(g); route(g, sfx, 0.15, 0); o.start(t + k); o.stop(t + k + 0.2); }); noise({ t: t + k, f: 900, d: 0.06, v: 0.14 }); }); },
  pant: () => { const t = ctx.currentTime; for (let i = 0; i < 5; i++) noise({ t: t + i * 0.15, f: i % 2 ? 1500 : 2100, q: 1.5, d: 0.08, a: 0.03, v: 0.09 }); },
  sneeze: () => { const t = ctx.currentTime; noise({ t, a: 0.28, d: 0.06, f: 900, to: 2000, q: 1.5, v: 0.16 }); noise({ t: t + 0.42, f: 3400, to: 700, q: 0.7, d: 0.28, v: 0.6, wet: 0.2 }); tone(520, { t: t + 0.42, to: 220, d: 0.2, v: 0.24, type: 'sawtooth' }); },
  scare: () => { const t = ctx.currentTime; [51, 54, 57, 63].forEach((n) => tone(M(n), { t, type: 'sawtooth', d: 0.9, v: 0.11, a: 0.02, wet: 0.3 })); tone(520, { t, to: 1150, d: 0.5, v: 0.2, type: 'triangle' }); },
  tension: () => { const t = ctx.currentTime; tone(M(40), { t, type: 'triangle', d: 1.6, v: 0.28, a: 0.3 }); tone(M(41), { t: t + 0.1, type: 'triangle', d: 1.5, v: 0.2, a: 0.3 }); },
  heart: () => { const t = ctx.currentTime; tone(62, { t, to: 40, d: 0.12, v: 0.6 }); tone(58, { t: t + 0.2, to: 38, d: 0.12, v: 0.42 }); },
  relief: () => { const t = ctx.currentTime; [67, 71, 74, 79].forEach((n, i) => bell(M(n), t + i * 0.09, 0.12, 0.9)); },
  jingle: (v = 1) => { const t = ctx.currentTime; [5200, 6700, 8300].forEach((f) => noise({ t, f, q: 18, d: 0.12, v: 0.16 * v })); },
  zip: () => noise({ f: 900, to: 2400, q: 3, d: 0.2, a: 0.04, v: 0.16 }),
  land: () => { const t = ctx.currentTime; tone(110, { t, to: 50, d: 0.18, v: 0.45 }); noise({ t, f: 420, d: 0.2, v: 0.28 }); },
  paper: () => { for (let i = 0; i < 5; i++) noise({ t: ctx.currentTime + i * 0.06 + Math.random() * 0.03, f: 3000 + Math.random() * 2500, q: 1.2, d: 0.07, v: 0.14 }); },
  seal: () => { const t = ctx.currentTime; noise({ t, f: 1800, d: 0.05, v: 0.5 }); tone(260, { t, to: 120, d: 0.1, v: 0.3 }); },
  win: () => { const t = ctx.currentTime; [[67, 0], [67, 0.14], [67, 0.28], [72, 0.42], [76, 0.62], [79, 0.82], [84, 1.05]].forEach(([n, k]) => { tone(M(n), { t: t + k, type: 'sawtooth', d: 0.35, v: 0.09, a: 0.01, wet: 0.3 }); tone(M(n - 12), { t: t + k, type: 'square', d: 0.3, v: 0.05 }); bell(M(n + 12), t + k, 0.1, 0.8); }); },
  lose: () => { const t = ctx.currentTime; [63, 62, 61, 60].forEach((n, i) => tone(M(n), { t: t + i * 0.26, type: 'triangle', d: 0.34, v: 0.22, a: 0.02 })); },
  munch: () => { const t = ctx.currentTime; for (let i = 0; i < 4; i++) noise({ t: t + i * 0.16, f: 1300, q: 1.2, d: 0.07, v: 0.3 }); },
  firework: () => { const t = ctx.currentTime; tone(500, { t, to: 1500, d: 0.5, v: 0.05 }); noise({ t: t + 0.55, f: 900, to: 160, q: 0.4, d: 0.9, v: 0.35, wet: 0.6 }); },
  // monety, laska i sklep
  coin: (n = 1) => { const t = ctx.currentTime, k = 84 + Math.min(12, n - 1); tone(M(k), { t, d: 0.07, v: 0.13, type: 'square' }); tone(M(k + 7), { t: t + 0.055, d: 0.22, v: 0.13, type: 'square' }); bell(M(k + 12), t + 0.05, 0.07, 0.35); },
  swish: (v = 1) => noise({ f: 700, to: 4200, q: 1.6, d: 0.16, a: 0.03, v: 0.24 * v }),
  knock: () => { const t = ctx.currentTime; noise({ t, f: 520, to: 220, q: 1.2, d: 0.08, v: 0.5 }); tone(170, { t, to: 90, d: 0.09, v: 0.35 }); },
  smash: (fx = 'wood') => {
    const t = ctx.currentTime;
    if (fx === 'ice') { noise({ t, f: 4200, to: 1500, q: 1, d: 0.3, v: 0.4, type: 'highpass' }); [96, 91, 100, 88, 95].forEach((n, i) => bell(M(n), t + i * 0.035, 0.09, 0.5)); }
    else if (fx === 'snow') { noise({ t, f: 900, to: 260, q: 0.6, d: 0.3, v: 0.5 }); noise({ t: t + 0.05, f: 2400, q: 0.6, d: 0.2, v: 0.1, type: 'highpass' }); }
    else if (fx === 'jelly') { tone(180, { t, to: 520, d: 0.16, v: 0.36, type: 'triangle' }); tone(520, { t: t + 0.13, to: 240, d: 0.22, v: 0.26, type: 'triangle' }); noise({ t, f: 700, d: 0.1, v: 0.2 }); }
    else if (fx === 'candy') { noise({ t, f: 2600, to: 900, q: 0.8, d: 0.2, v: 0.45 }); [88, 93, 96].forEach((n, i) => bell(M(n), t + 0.03 + i * 0.05, 0.1, 0.5)); tone(210, { t, to: 90, d: 0.12, v: 0.3 }); }
    else { noise({ t, f: 480, to: 140, q: 0.7, d: 0.26, v: 0.65 }); tone(140, { t, to: 55, d: 0.2, v: 0.5 }); for (let i = 0; i < 4; i++) noise({ t: t + 0.06 + i * 0.05 + Math.random() * 0.03, f: 900 + Math.random() * 900, q: 3, d: 0.05, v: 0.2 }); }
  },
  kasa: () => { const t = ctx.currentTime; noise({ t, f: 2400, q: 2, d: 0.04, v: 0.3 }); noise({ t: t + 0.07, f: 3000, q: 2, d: 0.04, v: 0.3 }); bell(M(88), t + 0.14, 0.2, 1); bell(M(93), t + 0.2, 0.16, 1.1); },
  kiss: () => { const t = ctx.currentTime; noise({ t, f: 1400, to: 3800, q: 5, d: 0.09, a: 0.04, v: 0.3 }); tone(700, { t: t + 0.1, to: 1500, d: 0.12, v: 0.16, type: 'triangle' }); },
  love: () => { const t = ctx.currentTime; [72, 76, 79, 84, 88].forEach((n, i) => bell(M(n), t + i * 0.1, 0.11, 1.1)); },
  haha: () => { const t = ctx.currentTime; [0, 1, 2, 3, 4].forEach((i) => tone(M(76 - i * 2 + (i % 2) * 3), { t: t + i * 0.15, d: 0.1, v: 0.17, type: 'triangle', to: M(72 - i * 2) })); },
  boing: () => { const t = ctx.currentTime; tone(160, { t, to: 520, d: 0.2, v: 0.3, type: 'triangle' }); },
  // fabryka, questy, skuter
  lever: () => { const t = ctx.currentTime; for (let i = 0; i < 5; i++) noise({ t: t + i * 0.045, f: 1800 + i * 200, q: 4, d: 0.03, v: 0.25 }); tone(130, { t: t + 0.26, to: 70, d: 0.16, v: 0.5 }); noise({ t: t + 0.26, f: 320, d: 0.12, v: 0.4 }); },
  machine: (d = 1.6) => { const t = ctx.currentTime; tone(60, { t, to: 220, d, a: 0.2, v: 0.22, type: 'sawtooth' }); tone(120, { t, to: 660, d, a: 0.3, v: 0.08, type: 'square' }); for (let i = 0; i < d * 9; i++) noise({ t: t + i * 0.11, f: 1200 + (i % 3) * 500, q: 6, d: 0.04, v: 0.16 }); noise({ t: t + d, f: 500, to: 5000, q: 0.8, d: 0.35, v: 0.45 }); },
  ding: () => bell(M(91), ctx.currentTime, 0.22, 1.3),
  tick: () => tone(1200, { d: 0.04, v: 0.16, type: 'square' }),
  horn: () => { const t = ctx.currentTime; [0, 0.17].forEach((k) => { tone(466, { t: t + k, d: 0.11, v: 0.16, type: 'square', a: 0.01 }); tone(587, { t: t + k, d: 0.11, v: 0.12, type: 'square', a: 0.01 }); }); },
  photo: () => { const t = ctx.currentTime; noise({ t, f: 3200, q: 1, d: 0.035, v: 0.5 }); noise({ t: t + 0.09, f: 2200, q: 1, d: 0.06, v: 0.45 }); bell(M(96), t + 0.1, 0.08, 0.6); },
  dig: () => { const t = ctx.currentTime; noise({ t, f: 700, to: 1600, q: 1.2, d: 0.16, a: 0.03, v: 0.32 }); noise({ t: t + 0.2, f: 300, q: 0.8, d: 0.12, v: 0.3 }); },
  quest: () => { const t = ctx.currentTime; [[67, 0], [72, 0.11], [76, 0.22], [79, 0.36]].forEach(([n, k]) => { tone(M(n), { t: t + k, type: 'sawtooth', d: 0.26, v: 0.08, a: 0.01, wet: 0.3 }); bell(M(n + 12), t + k, 0.11, 0.7); }); },
  unlock: () => { const t = ctx.currentTime; [72, 74, 76, 79, 81, 84, 88, 91].forEach((n, i) => bell(M(n), t + i * 0.055, 0.12, 0.9)); },
  roll: () => noise({ f: 240, to: 420, q: 1.5, d: 0.2, a: 0.05, v: 0.14 }),
  /** kreskowkowe "a-la!": dwie sylaby z formantami samoglosek */
  ouch: (hi = Math.random()) => {
    const t = ctx.currentTime, base = 250 * (1 + hi * 0.55);
    const voice = (t0, d, f, fa, fb, v) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f[0], t0); o.frequency.linearRampToValueAtTime(f[1], t0 + d * 0.35); o.frequency.linearRampToValueAtTime(f[2], t0 + d);
      env(g, t0, 0.02, v, d);
      for (const [a, b, q, k] of [[fa[0], fa[1], 5, 1], [fb[0], fb[1], 8, 0.7]]) {
        const bq = ctx.createBiquadFilter(), w = ctx.createGain();
        bq.type = 'bandpass'; bq.Q.value = q; bq.frequency.setValueAtTime(a, t0); bq.frequency.linearRampToValueAtTime(b, t0 + d * 0.45);
        w.gain.value = k; o.connect(bq).connect(w).connect(g);
      }
      route(g, sfx, 0.18, 0); o.start(t0); o.stop(t0 + d + 0.1);
    };
    voice(t, 0.09, [base * 1.2, base * 1.3, base * 1.25], [780, 860], [1250, 1300], 0.7);
    voice(t + 0.12, 0.32, [base * 0.9, base * 1.95, base * 1.0], [360, 900], [820, 1380], 0.9);
    noise({ t, f: 700, d: 0.06, v: 0.25 });
  },
  jump: (two = 0) => { const t = ctx.currentTime; tone(two ? 430 : 290, { t, to: two ? 1040 : 700, d: 0.15, v: 0.2, type: 'triangle' }); noise({ t, f: 900, to: 2800, q: 1.2, d: 0.11, v: 0.07 }); if (two) { bell(M(93), t + 0.04, 0.07, 0.4); bell(M(98), t + 0.1, 0.06, 0.4); } },
  door: () => { const t = ctx.currentTime; noise({ t, f: 260, to: 900, q: 1, d: 0.16, a: 0.03, v: 0.22 }); tone(170, { t, to: 110, d: 0.1, v: 0.22 }); bell(M(84), t + 0.13, 0.1, 0.7); bell(M(88), t + 0.22, 0.08, 0.8); },
  bigcoin: () => { const t = ctx.currentTime; [84, 88, 91, 96, 100].forEach((n, i) => { tone(M(n), { t: t + i * 0.05, d: 0.12, v: 0.12, type: 'square' }); bell(M(n + 12), t + i * 0.05, 0.08, 0.6); }); },
  combo: (n = 3) => { const t = ctx.currentTime, k = Math.min(10, n); [0, 4, 7, 12].forEach((s, i) => bell(M(79 + k + s), t + i * 0.045, 0.1, 0.7)); },
  buy: () => { const t = ctx.currentTime; [[72, 0], [76, 0.09], [79, 0.18], [84, 0.3], [88, 0.3]].forEach(([n, k]) => { tone(M(n), { t: t + k, type: 'sawtooth', d: 0.3, v: 0.07, a: 0.01, wet: 0.3 }); bell(M(n + 12), t + k, 0.12, 0.9); }); for (let i = 0; i < 6; i++) noise({ t: t + 0.3 + i * 0.05, f: 6000 + Math.random() * 2500, q: 14, d: 0.08, v: 0.12 }); },
  pop: () => { const t = ctx.currentTime; tone(520, { t, to: 1300, d: 0.06, v: 0.2, type: 'sine' }); },
};
export function play(name, ...a) { if (ctx && ctx.state === 'running' && S[name]) S[name](...a); }

// ciagly szum wiatru w locie
let windN;
export function wind(v, speed = 1) {
  if (!ctx) return;
  if (!windN && v > 0) {
    const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; s.loop = true; b.type = 'bandpass'; b.Q.value = 0.8; g.gain.value = 0;
    s.connect(b).connect(g).connect(sfx); s.start();
    windN = { s, b, g };
  }
  if (!windN) return;
  windN.g.gain.setTargetAtTime(v, ctx.currentTime, 0.25);
  windN.b.frequency.setTargetAtTime(260 + speed * 420, ctx.currentTime, 0.2);
  if (v === 0) { const w = windN; windN = null; setTimeout(() => w.s.stop(), 1200); }
}

// silnik skutera: ton zalezny od predkosci
let motorN;
export function motor(v, speed = 0) {
  if (!ctx) return;
  if (!motorN && v > 0) {
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), b = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'sawtooth'; o2.type = 'square'; b.type = 'lowpass'; b.frequency.value = 520; g.gain.value = 0;
    o.connect(b); o2.connect(b); b.connect(g).connect(sfx); o.start(); o2.start();
    motorN = { o, o2, g };
  }
  if (!motorN) return;
  const f = 52 + speed * 9;
  motorN.g.gain.setTargetAtTime(v, ctx.currentTime, 0.12);
  motorN.o.frequency.setTargetAtTime(f, ctx.currentTime, 0.1);
  motorN.o2.frequency.setTargetAtTime(f * 1.5, ctx.currentTime, 0.1);
  if (v === 0) { const m = motorN; motorN = null; setTimeout(() => { m.o.stop(); m.o2.stop(); }, 700); }
}

// ---------------------------------------------------------------- muzyka
/** akompaniament z akordow: '4' = um-pa na cztery, '2' = bas i akord, '3' = walc, '6' = tarantela */
const chord = (c) => { const m = /^([A-G])([#b]?)(m?)$/.exec(c); return [NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0), !!m[3]]; };
const mid = (n) => { let x = 48 + (n % 12); if (x < 52) x += 12; return x; };
/** dlugie akordy pod melodie: jeden na `beats` uderzen */
const pads = (chords, beats) => chords.trim().split(/\s+/).map((c) => { const [r, m] = chord(c); return [[mid(r), mid(r + (m ? 3 : 4)), mid(r + 7)], beats]; });
/** rozlozone akordy osemkami (harfa) */
function arp(chords, beats) {
  const out = [], o = [0, 2, 1, 2, 3, 2, 1, 2];
  for (const c of chords.trim().split(/\s+/)) {
    const [r, m] = chord(c), b = 55 + ((r + 5) % 12), t = [b, b + (m ? 3 : 4), b + 7, b + 12];
    for (let i = 0; i < beats * 2; i++) out.push([[t[o[i % 8]]], 0.5]);
  }
  return out;
}
const shift = (seq, n) => seq.map(([c, d]) => [c && c.map((x) => x + n), d]);
function acc(chords, pat) {
  const out = [];
  chords.trim().split(/\s+/).forEach((c, i) => {
    const [r, minor] = chord(c);
    let b = 36 + r; if (b > 45) b -= 12;
    const ch = [mid(r + (minor ? 3 : 4)), mid(r + 7)], b5 = b + 7 > 47 ? b - 5 : b + 7;
    if (pat === '4') out.push([[b], 1], [ch, 1], [[b5], 1], [ch, 1]);
    else if (pat === '2') out.push([[i % 2 ? b5 : b], 1], [ch, 1]);
    else if (pat === '3') out.push([[b], 1], [ch, 1], [ch, 1]);
    else out.push([[b], 0.5], [ch, 0.5], [ch, 0.5], [[b5], 0.5], [ch, 0.5], [ch, 0.5]);
  });
  return out;
}
const parse =(s) => s.trim().split(/\s+/).filter((x) => x !== '|').map((x) => { const [n, d] = x.split(':'); return [n === '-' ? null : n.split('+').map(midi), +(d || 1)]; });
const INST = {
  box: (n, t, d, v) => bell(M(n), t, v * 0.34, 1.1, music, 0.5),
  cel: (n, t, d, v) => { bell(M(n), t, v * 0.3, 0.75, music, 0.6); },
  pizz: (n, t, d, v) => { tone(M(n), { t, type: 'triangle', d: 0.22, v: v * 0.5, out: music, wet: 0.25 }); tone(M(n) * 2, { t, type: 'sine', d: 0.1, v: v * 0.16, out: music }); },
  bass: (n, t, d, v) => tone(M(n), { t, type: 'triangle', d: Math.max(0.2, d * 0.9), v: v * 0.6, a: 0.01, out: music }),
  str: (n, t, d, v) => { for (const k of [-7, 7]) { const o = ctx.createOscillator(), b = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = M(n); o.detune.value = k; b.type = 'lowpass'; b.frequency.value = 900 + v * 1500; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * 0.11, t + Math.min(0.12, d * 0.3)); g.gain.setValueAtTime(v * 0.11, t + d * 0.8); g.gain.linearRampToValueAtTime(0.0001, t + d + 0.12); o.connect(b).connect(g); route(g, music, 0.45, k / 20); o.start(t); o.stop(t + d + 0.2); } },
  brass: (n, t, d, v) => { tone(M(n), { t, type: 'sawtooth', a: 0.03, d: d * 1.1, v: v * 0.16, out: music, wet: 0.35 }); tone(M(n), { t, type: 'square', a: 0.03, d, v: v * 0.05, out: music }); },
  kick: (n, t, d, v) => tone(120, { t, to: 42, d: 0.16, v: v * 0.8, out: music }),
  hat: (n, t, d, v) => noise({ t, f: 8200, q: 1, d: 0.04, v: v * 0.22, type: 'highpass', out: music }),
  bells: (n, t, d, v) => noise({ t, f: 6400, q: 8, d: 0.09, v: v * 0.6, out: music }),
  snr: (n, t, d, v) => { noise({ t, f: 1900, q: 0.6, d: 0.12, v: v * 0.4, out: music }); },
  mand: (n, t, d, v) => { const k = Math.max(1, Math.round(d / 0.11)); for (let i = 0; i < Math.min(k, 6); i++) { tone(M(n), { t: t + i * 0.1, type: 'triangle', d: 0.13, v: v * 0.34, out: music, wet: 0.2, det: i % 2 ? 6 : -6 }); tone(M(n) * 2, { t: t + i * 0.1, type: 'square', d: 0.05, v: v * 0.05, out: music }); } },
  anvil: (n, t, d, v) => { noise({ t, f: 5200, q: 14, d: 0.1, v: v * 0.5, out: music }); tone(M(n) * 4, { t, d: 0.12, v: v * 0.08, out: music, type: 'square' }); },
  tamb: (n, t, d, v) => { noise({ t, f: 7400, q: 3, d: 0.07, v: v * 0.4, out: music }); },
  harp: (n, t, d, v) => { const f = M(n), p = Math.max(-0.6, Math.min(0.6, (n - 66) / 30)); tone(f, { t, type: 'triangle', d: 0.95, v: v * 0.3, out: music, wet: 0.45, pan: p }); tone(f * 2, { t, d: 0.35, v: v * 0.09, out: music, pan: p }); tone(f * 3, { t, d: 0.12, v: v * 0.035, out: music }); },
  glock: (n, t, d, v) => { const f = M(n); tone(f, { t, d: 0.55, v: v * 0.25, out: music, wet: 0.5, pan: -0.2 }); tone(f * 2.76, { t, d: 0.2, v: v * 0.09, out: music, wet: 0.3 }); tone(f * 5.4, { t, d: 0.07, v: v * 0.045, out: music }); },
  flute: (n, t, d, v) => {
    const f = M(n), L = Math.max(0.14, d * 0.92), o = ctx.createOscillator(), l = ctx.createOscillator(), lg = ctx.createGain(), g = ctx.createGain();
    o.frequency.value = f; l.frequency.value = 5.2; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * 0.007, t + Math.min(0.3, L));
    l.connect(lg).connect(o.frequency);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * 0.2, t + 0.05); g.gain.setValueAtTime(v * 0.2, t + L * 0.8); g.gain.linearRampToValueAtTime(0.0001, t + L + 0.07);
    o.connect(g); route(g, music, 0.5, 0.25); o.start(t); l.start(t); o.stop(t + L + 0.12); l.stop(t + L + 0.12);
    tone(f * 2, { t, type: 'triangle', d: Math.min(0.3, L), v: v * 0.025, out: music });
    noise({ t, f: f * 2, q: 2, d: 0.06, v: v * 0.045, out: music });
  },
  pad: (n, t, d, v) => { for (const k of [-8, 8]) { const o = ctx.createOscillator(), b = ctx.createBiquadFilter(), g = ctx.createGain(), a = Math.min(0.45, d * 0.35); o.type = 'triangle'; o.frequency.value = M(n); o.detune.value = k; b.type = 'lowpass'; b.frequency.value = 1500; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * 0.085, t + a); g.gain.setValueAtTime(v * 0.085, t + d * 0.85); g.gain.linearRampToValueAtTime(0.0001, t + d + 0.3); o.connect(b).connect(g); route(g, music, 0.5, k / 14); o.start(t); o.stop(t + d + 0.4); } },
  accn: (n, t, d, v) => { for (const [k, ty] of [[-9, 'square'], [9, 'sawtooth']]) { const o = ctx.createOscillator(), b = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = ty; o.frequency.value = M(n); o.detune.value = k; b.type = 'lowpass'; b.frequency.value = 1700; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * 0.045, t + 0.05); g.gain.setValueAtTime(v * 0.04, t + d * 0.7); g.gain.linearRampToValueAtTime(0.0001, t + d * 0.95); o.connect(b).connect(g); route(g, music, 0.3, k / 20); o.start(t); o.stop(t + d + 0.1); } },
  shake: (n, t, d, v) => noise({ t, f: 6800, q: 1.2, d: 0.05, a: 0.012, v: v * 0.2, type: 'highpass', out: music, pan: 0.3 }),
  clap: (n, t, d, v) => { for (let i = 0; i < 3; i++) noise({ t: t + i * 0.012, f: 1500, q: 1.2, d: 0.07, v: v * 0.2, out: music, wet: 0.2, pan: -0.25 }); },
  wood: (n, t, d, v) => tone(M(n) * 2, { t, to: M(n) * 1.5, d: 0.05, v: v * 0.3, out: music, pan: 0.35 }),
};
const SONGS = {
  lobby: { bpm: 112, tr: [
    ['box', 0.8, `B4 B4 B4:2 | B4 B4 B4:2 | B4 D5 G4:1.5 A4:.5 | B4:4 | C5 C5 C5:1.5 C5:.5 | C5 B4 B4 B4:.5 B4:.5 | B4 A4 A4 B4 | A4:2 D5:2 | B4 B4 B4:2 | B4 B4 B4:2 | B4 D5 G4:1.5 A4:.5 | B4:4 | C5 C5 C5:1.5 C5:.5 | C5 B4 B4 B4:.5 B4:.5 | D5 D5 C5 A4 | G4:4`],
    ['pizz', 0.5, `G2 D4+B3 D3 D4+B3 | G2 D4+B3 D3 D4+B3 | G2 D4+B3 D3 D4+B3 | G2 D4+B3 D3 D4+B3 | C3 E4+G3 G2 E4+G3 | G2 D4+B3 D3 D4+B3 | A2 E4+C4 E3 E4+C4 | D3 F#4+C4 A2 F#4+C4 | G2 D4+B3 D3 D4+B3 | G2 D4+B3 D3 D4+B3 | G2 D4+B3 D3 D4+B3 | G2 D4+B3 D3 D4+B3 | C3 E4+G3 G2 E4+G3 | G2 D4+B3 D3 D4+B3 | D3 F#4+C4 A2 F#4+C4 | G2 D4+B3 G2 -`],
    ['bells', 0.5, `C4 C4 C4 C4:.5 C4:.5`]] },
  depot: { bpm: 152, tr: [
    ['cel', 0.75, `C5:1.5 Bb4:.5 A4 G4 | F4 G4 A4 F4 | G4:.5 A4:.5 Bb4:.5 G4:.5 A4:1.5 G4:.5 | F4 E4 F4:2 | C5:1.5 Bb4:.5 A4 G4 | F4 G4 A4 F4 | G4:.5 A4:.5 Bb4:.5 G4:.5 A4:1.5 G4:.5 | F4 E4 F4:2 | G4:1.5 A4:.5 Bb4 G4 | A4:1.5 Bb4:.5 C5 G4 | A4:.5 B4:.5 C5 D5:.5 E5:.5 F5 | E5 D5 C5:2 | C5:1.5 Bb4:.5 A4 G4 | F4 G4 A4 F4 | D5:.5 D5:.5 D5:.5 D5:.5 C5:1.5 Bb4:.5 | A4 G4 F4:2`],
    ['pizz', 0.55, `F2 C4+A3 C3 C4+A3 | F2 C4+A3 C3 C4+A3 | C3 E4+Bb3 F2 C4+A3 | C3 E4+Bb3 F2 C4+A3 | F2 C4+A3 C3 C4+A3 | F2 C4+A3 C3 C4+A3 | C3 E4+Bb3 F2 C4+A3 | C3 E4+Bb3 F2 C4+A3 | C3 E4+Bb3 G2 E4+Bb3 | F2 C4+A3 C3 C4+E4 | F2 C4+A3 G2 D4+B3 | G2 F4+B3 C3 E4+G3 | F2 C4+A3 C3 C4+A3 | F2 C4+A3 C3 C4+A3 | Bb2 D4+F4 F2 C4+A3 | C3 E4+Bb3 F2 -`],
    ['kick', 0.5, `C2 - C2 -`], ['hat', 0.6, `C4:.5 C4:.5`], ['snr', 0.28, `- C4 - C4`]] },
  flight: { bpm: 178, tr: [
    ['cel', 0.7, `Bb4 A4:.5 Bb4:.5 G4 | Bb4 A4:.5 Bb4:.5 G4 | Bb4 A4:.5 Bb4:.5 G4 | Bb4 A4:.5 Bb4:.5 G4 | Bb4 A4:.5 Bb4:.5 G4 | Bb4 A4:.5 Bb4:.5 G4 | Bb4 A4:.5 Bb4:.5 G4 | Bb4 A4:.5 Bb4:.5 G4 | D5 C5:.5 D5:.5 Bb4 | D5 C5:.5 D5:.5 Bb4 | D5 C5:.5 D5:.5 Bb4 | D5 C5:.5 D5:.5 Bb4 | G5 F5:.5 G5:.5 D5 | F5 Eb5:.5 F5:.5 D5 | Eb5 D5:.5 Eb5:.5 C5 | D5 C5:.5 D5:.5 A4`],
    ['str', 0.85, `G3+Bb3:3 | F3+Bb3:3 | Eb3+G3:3 | D3+G3:3 | G3+Bb3:3 | F3+Bb3:3 | Eb3+G3:3 | D3+F#3:3 | G3+D4:3 | F3+D4:3 | Eb3+Bb3:3 | D3+Bb3:3 | Eb3+Bb3:3 | Bb2+D4:3 | C3+G3:3 | D3+F#3:3`],
    ['bass', 0.7, `G2:1.5 G2:1.5 | F2:1.5 F2:1.5 | Eb2:1.5 Eb2:1.5 | D2:1.5 D2:1.5 | G2:1.5 G2:1.5 | F2:1.5 F2:1.5 | Eb2:1.5 Eb2:1.5 | D2:1.5 D2:1.5 | G2:1.5 G2:1.5 | F2:1.5 F2:1.5 | Eb2:1.5 Eb2:1.5 | D2:1.5 D2:1.5 | Eb2:1.5 Eb2:1.5 | Bb2:1.5 Bb2:1.5 | C2:1.5 C2:1.5 | D2:1.5 D2:1.5`],
    ['kick', 0.75, `C2 - - | C2 - C2:.5 C2:.5`], ['snr', 0.4, `- C4 C4`], ['bells', 0.5, `C4:.5 C4:.5`]] },
  sneak: { bpm: 96, tr: [
    ['cel', 0.55, `-:.5 G5:.25 E5:.25 G5:.5 F#5:.5 D#5:.5 E5:.5 D5:.25 D5:.25 D5:.5 C#5:.25 C#5:.25 C#5:.5 C5:.25 C5:.25 C5:.5 B4:.25 E5:.25 C5:.25 E5:.25 B4:.5 -:.5 -:16 -:.5 C5:.25 A4:.25 C5:.5 B4:.5 E5:.5 D#5:.5 A5:.25 A5:.25 A5:.5 G5:.25 G5:.25 G5:.5 F#5:.25 F#5:.25 F#5:.5 E5:.25 G5:.25 F#5:.25 G5:.25 E5:.5 -:.5 -:16`],
    ['pizz', 0.5, `E2:.5 B3+G3:.5 E2:.5 B3+G3:.5 | E2:.5 B3+G3:.5 F#2:.5 A3+D#4:.5 | G2:.5 B3+E4:.5 F#2:.5 A3+D#4:.5 | E2:.5 B3+G3:.5 B2:.5 -:.5`]] },
  danger: { bpm: 132, tr: [
    ['pizz', 0.75, `E2:.5 F2:.5 E2:.5 F2:.5 E2:.5 G2:.5 F2:.5 D#2:.5`], ['str', 0.5, `E4+F4:4 | D#4+E4:4`], ['kick', 0.5, `C2 - C2 -`]] },
  finale: { bpm: 152, tr: [
    ['brass', 0.7, `D4 | G4 G4:.5 A4:.5 G4:.5 F#4:.5 | E4 E4 E4 | A4 A4:.5 B4:.5 A4:.5 G4:.5 | F#4 D4 D4 | B4 B4:.5 C5:.5 B4:.5 A4:.5 | G4 E4 D4:.5 D4:.5 | E4 A4 F#4 | G4:2`],
    ['box', 0.6, `D5 | G5 G5:.5 A5:.5 G5:.5 F#5:.5 | E5 E5 E5 | A5 A5:.5 B5:.5 A5:.5 G5:.5 | F#5 D5 D5 | B5 B5:.5 C6:.5 B5:.5 A5:.5 | G5 E5 D5:.5 D5:.5 | E5 A5 F#5 | G5:2`],
    ['pizz', 0.6, `- | G2 D4+B3 D4+B3 | C3 E4+G3 E4+G3 | A2 E4+C#4 E4+C#4 | D3 F#4+A3 F#4+A3 | G2 D4+B3 D4+B3 | E2 E4+G3 E4+G3 | C3 E4+A3 D3 | G2 D4+B3`],
    ['bells', 0.6, `C4:.5 C4:.5`], ['kick', 0.5, `- | C2 - - | C2 - - | C2 - - | C2 - - | C2 - - | C2 - - | C2 - C2 | C2 -`]] },
  letter: { bpm: 84, tr: [
    ['box', 0.75, `G4:1.5 A4:.5 G4 | E4:3 | G4:1.5 A4:.5 G4 | E4:3 | D5:2 D5 | B4:3 | C5:2 C5 | G4:3 | A4:2 A4 | C5:1.5 B4:.5 A4 | G4:1.5 A4:.5 G4 | E4:3 | A4:2 A4 | C5:1.5 B4:.5 A4 | G4:1.5 A4:.5 G4 | E4:3 | D5:2 D5 | F5:1.5 D5:.5 B4 | C5:3 | E5:3 | C5:1.5 G4:.5 E4 | G4:1.5 F4:.5 D4 | C4:3 | -:3`],
    ['str', 0.42, `C3+G3+E4:3 | C3+G3+E4:3 | C3+G3+E4:3 | C3+G3+E4:3 | G2+D4+F3:3 | G2+D4+F3:3 | C3+G3+E4:3 | C3+G3+E4:3 | F2+C4+A3:3 | F2+C4+A3:3 | C3+G3+E4:3 | C3+G3+E4:3 | F2+C4+A3:3 | F2+C4+A3:3 | C3+G3+E4:3 | C3+G3+E4:3 | G2+D4+F3:3 | G2+D4+F3:3 | C3+G3+E4:3 | C3+G3+E4:3 | C3+G3+E4:3 | G2+D4+F3:3 | C3+G3+E4:3 | C3+G3:3`]] },
};
// miasteczko: Joy to the World
SONGS.town = { bpm: 108, tr: [
  ['box', 0.75, `D5:2 C#5:1.5 B4:.5 | A4:3 G4 | F#4:2 E4:2 | D4:3 A4 | B4:3 B4 | C#5:3 C#5 | D5:3 D5 | D5 C#5 B4 A4 | A4:1.5 G4:.5 F#4 D5 | D5 C#5 B4 A4 | A4:1.5 G4:.5 F#4 F#4 | F#4 F#4 F#4 F#4:.5 G4:.5 | A4:3 G4:.5 F#4:.5 | E4 E4 E4 E4:.5 F#4:.5 | G4:3 F#4:.5 E4:.5 | D4 D5:2 B4 | A4:1.5 G4:.5 F#4 G4 | F#4:2 E4:2 | D4:4`],
  ['pizz', 0.5, acc('D D D D D A D D G G A A D D D D D D D D D D D D D D A A A A D G D D D A D D', '2')],
  ['bells', 0.4, `- C4 - C4`]] };
// fabryka: Jolly Old Saint Nicholas, z kowadlem
SONGS.factory = { bpm: 144, tr: [
  ['cel', 0.75, `B4 B4 B4 B4 | A4 A4 A4:2 | G4 G4 G4 G4 | B4:4 | E4 E4 E4 E4 | D4 D4 G4:2 | A4 G4 A4 B4 | A4:4 | B4 B4 B4 B4 | A4 A4 A4:2 | G4 G4 G4 G4 | B4:4 | E4 E4 E4 E4 | D4 D4 G4:2 | A4 G4 A4 B4 | G4:4`],
  ['pizz', 0.55, acc('G D Em Bm C G Am D G D Em Bm C G D G', '4')],
  ['kick', 0.6, `C2 - C2 -`], ['hat', 0.5, `C4:.5 C4:.5`], ['anvil', 0.5, `- C5 - C5:.5 C5:.5`]] };
// kraina cukru i domy: O Tannenbaum
SONGS.cukier = { bpm: 112, tr: [
  ['cel', 0.75, `-:2 D4 | G4:.75 G4:.25 G4:1.5 A4:.5 | B4:.75 B4:.25 B4:1.5 B4:.5 | A4:.5 B4:.5 C5 F#4 | A4 G4 D4 | G4:.75 G4:.25 G4:1.5 A4:.5 | B4:.75 B4:.25 B4:1.5 B4:.5 | A4:.5 B4:.5 C5 F#4 | A4 G4 -:.5 D5:.5 | D5:.5 B4:.5 E5:1.5 D5:.5 | D5:.5 C5:.5 C5:1.5 C5:.5 | C5:.5 A4:.5 D5:1.5 C5:.5 | C5:.5 B4:.5 B4 D4 | G4:.75 G4:.25 G4:1.5 A4:.5 | B4:.75 B4:.25 B4:1.5 B4:.5 | A4:.5 B4:.5 C5 F#4 | A4 G4:2`],
  ['pizz', 0.5, acc('G G G D G G G D G G Am D G G G D G', '3')],
  ['bells', 0.35, `C4 - -`]] };
// lodowa kraina: Good King Wenceslas
SONGS.lod = { bpm: 124, tr: [
  ['box', 0.7, `G4 G4 G4 A4 | G4 G4 D4:2 | E4 D4 E4 F#4 | G4:2 G4:2 | G4 G4 G4 A4 | G4 G4 D4:2 | E4 D4 E4 F#4 | G4:2 G4:2 | D5 C5 B4 A4 | B4 A4 G4:2 | E4 D4 E4 F#4 | G4:2 G4:2 | D4 D4 E4 F#4 | G4 G4 A4:2 | D5 C5 B4 A4 | G4:2 C5:2 | G4:4`],
  ['cel', 0.3, `G5:.5 D5:.5 B5:.5 D5:.5 G5:.5 D5:.5 B5:.5 D5:.5`],
  ['pizz', 0.5, acc('G G C G G G C G G G C G D G G C G', '4')],
  ['bells', 0.4, `C4:.5 C4:.5 C4 C4:.5 C4:.5 C4`]] };
// Toskania: tarantela
SONGS.toskania = { bpm: 164, tr: [
  ['mand', 0.8, `A4:.5 A4:.5 A4:.5 A4:.5 B4:.5 C5:.5 | B4:.5 B4:.5 B4:.5 B4:.5 C5:.5 D5:.5 | C5:.5 C5:.5 C5:.5 C5:.5 D5:.5 E5:.5 | D5:.5 C5:.5 B4:.5 A4:1.5 | E5:.5 E5:.5 E5:.5 E5:.5 F5:.5 E5:.5 | D5:.5 D5:.5 D5:.5 D5:.5 E5:.5 D5:.5 | C5:.5 C5:.5 C5:.5 C5:.5 D5:.5 C5:.5 | B4:.5 A4:.5 G#4:.5 A4:1.5 | E5 E5:.5 F5 E5:.5 | D5 D5:.5 E5 D5:.5 | C5 C5:.5 D5 C5:.5 | B4:.5 C5:.5 B4:.5 A4:1.5 | G4:.5 C5:.5 E5:.5 G5 E5:.5 | F5:.5 E5:.5 D5:.5 C5 G4:.5 | A4:.5 C5:.5 E5:.5 A5 G5:.5 | F5:.5 E5:.5 D5:.5 E5:1.5`],
  ['pizz', 0.55, acc('Am E Am Am Am Dm Am E Am Dm Am E C G F E', '6')],
  ['tamb', 0.5, `C4 C4:.5 C4 C4:.5`], ['kick', 0.45, `C2:1.5 C2:1.5`]] };
// Riwiera: wlasna barkarola na mandoline, lagodnie bujana jak lodka przy molo
SONGS.riwiera = { bpm: 136, tr: [
  ['mand', 0.75, `B4 B4:.5 D5 B4:.5 | G4 B4:.5 D5:1.5 | C5 C5:.5 E5 C5:.5 | A4 C5:.5 F#5:1.5 | F#5 E5:.5 D5 C5:.5 | A4 B4:.5 C5:1.5 | B4 A4:.5 G4 B4:.5 | D5:3 | G5 G5:.5 F#5 E5:.5 | D5 B4:.5 D5:1.5 | E5 E5:.5 D5 C5:.5 | E5 G5:.5 E5:1.5 | D5 E5:.5 F#5 A5:.5 | G5:.5 F#5:.5 E5:.5 D5 C5:.5 | B4 D5:.5 G5 B4:.5 | G4:2 -`],
  ['pizz', 0.5, acc('G G D D D D G G G Em C C D D G G', '6')],
  ['tamb', 0.28, `- C4:.5 - C4:.5`], ['kick', 0.3, `C2:3`]] };
// sklep Mikolaja: wlasna, bujana melodyjka
SONGS.shop = { bpm: 124, sw: 0.17, tr: [
  ['glock', 0.85, `E5 G5:.5 E5:.5 C5 E5 | D5 F5:.5 D5:.5 B4 D5 | C5 E5:.5 C5:.5 A4 C5 | B4:.5 C5:.5 D5:.5 B4:.5 G4:2 | E5 G5:.5 E5:.5 C5 E5 | D5 F5:.5 D5:.5 B4 D5 | C5:.5 D5:.5 E5:.5 F5:.5 G5 B4 | C5:1.5 G4:.5 C5 - | A5 F5:.5 A5:.5 G5 E5 | F5 D5:.5 F5:.5 E5 C5 | D5 B4:.5 D5:.5 B4 G4 | B4:.5 A4:.5 B4:.5 C5:.5 D5:2 | E5 G5:.5 E5:.5 C5 E5 | D5 F5:.5 D5:.5 B4 D5 | C5:.5 E5:.5 G5:.5 C6:.5 B5:.5 G5:.5 A5:.5 B5:.5 | C6:1.5 G5:.5 C6 -`],
  ['pizz', 0.5, acc('C G Am G C G C C F C G G C G C C', '4')],
  ['pad', 0.5, pads('C G Am G C G C C F C G G C G C C', 4)],
  ['shake', 0.45, `C4:.5 C4:.5`], ['clap', 0.3, `- C4 - C4`],
  ['wood', 0.35, `-:3 C5:.5 C5:.5 | -:4 | -:2.5 G4:.5 C5 | -:4`]] };
// domy: The First Noel, harfa przy kominku
SONGS.dom = { bpm: 96, tr: [
  ['harp', 0.85, `-:2 F#4:.5 E4:.5 | D4:1.5 E4:.5 F#4:.5 G4:.5 | A4:2 B4:.5 C#5:.5 | D5 C#5 B4 | A4:2 B4:.5 C#5:.5 | D5 C#5 B4 | A4 B4 C#5 | D5 A4 G4 | F#4:2 F#4:.5 E4:.5 | D4:1.5 E4:.5 F#4:.5 G4:.5 | A4:2 B4:.5 C#5:.5 | D5 C#5 B4 | A4:2 B4:.5 C#5:.5 | D5 C#5 B4 | A4 B4 C#5 | D5 A4 G4 | F#4:2 F#4:.5 E4:.5 | D4:1.5 E4:.5 F#4:.5 G4:.5 | A4:2 D5:.5 C#5:.5 | B4:2 B4 | A4:3 | D5 C#5 B4 | A4 B4 C#5 | D5 A4 G4 | F#4:3`],
  ['pad', 0.6, pads('D D D G D G A D D D D G D G A D D D D G D G A D D', 3)],
  ['pizz', 0.3, acc('D D D G D G A D D D D G D G A D D D D G D G A D D', '3')]] };
for (const s of Object.values(SONGS)) for (const t of s.tr) if (typeof t[2] === 'string') t[2] = parse(t[2]);
// pelniejszy sklad: tlo z akordow, a co drugie przejscie melodii dochodzi drugi glos
const ALT = { from: 1, mod: 2 }, mel = (n) => SONGS[n].tr[0][2], layer = (n, ...tr) => SONGS[n].tr.push(...tr);
layer('lobby', ['pad', 0.55, pads('G G G G C G A D G G G G C G D G', 4)], ['glock', 0.3, shift(mel('lobby'), 12), ALT]);
layer('depot', ['glock', 0.32, shift(mel('depot'), 12), ALT]);
layer('town', ['pad', 0.5, pads('D D D D D A D D G G A A D D D D D D D D D D D D D D A A A A D G D D D A D D', 2)], ['flute', 0.6, shift(mel('town'), 12), ALT], ['shake', 0.3, parse(`-:.5 C4:.5`)]);
layer('factory', ['pad', 0.45, pads('G D Em Bm C G Am D G D Em Bm C G D G', 4)], ['brass', 0.3, shift(mel('factory'), -12), ALT], ['clap', 0.3, parse(`- C4 - C4`), ALT]);
layer('cukier', ['pad', 0.5, pads('G G G D G G G D G G Am D G G G D G', 3)], ['glock', 0.34, shift(mel('cukier'), 12), ALT]);
layer('lod', ['pad', 0.5, pads('G G C G G G C G G G C G D G G C G', 4)], ['flute', 0.5, shift(mel('lod'), 12), ALT]);
layer('toskania', ['accn', 0.6, pads('Am E Am Am Am Dm Am E Am Dm Am E C G F E', 3)]);
layer('riwiera', ['accn', 0.5, pads('G G D D D D G G G Em C C D D G G', 3)], ['flute', 0.42, mel('riwiera'), ALT]);
layer('shop', ['flute', 0.5, mel('shop'), ALT]);
layer('dom', ['flute', 0.5, shift(mel('dom'), 12), ALT], ['harp', 0.3, arp('D D D G D G A D D D D G D G A D D D D G D G A D D', 3), ALT]);
for (const s of Object.values(SONGS)) s.len = s.tr[0][2].reduce((a, x) => a + x[1], 0);
/** do sprawdzania aranzacji: dlugosc kazdej sciezki w uderzeniach */
export const songInfo = () => Object.fromEntries(Object.entries(SONGS).map(([k, s]) => [k, s.tr.map((t) => t[0] + ':' + t[2].reduce((a, x) => a + x[1], 0))]));

let song = null, timer = null, wanted = null;
export function playMusic(name, vol = 1) {
  wanted = name ? [name, vol] : null;
  if (!ctx) return;
  if (song?.name === name) return;
  const cut = !!song;
  clearInterval(timer); song = null;
  const bus = music, now = ctx.currentTime;
  // stara piosenka cichnie, nowa wchodzi miekko (bez zlepku dwoch tonacji)
  bus.gain.cancelScheduledValues(now);
  bus.gain.setValueAtTime(Math.max(0.0001, bus.gain.value), now);
  if (cut) bus.gain.linearRampToValueAtTime(0.0001, now + 0.14);
  if (!name || !SONGS[name]) return;
  const s = SONGS[name], beat = 60 / s.bpm, t0 = now + (cut ? 0.42 : 0.12);
  if (cut) bus.gain.setValueAtTime(0.0001, t0 - 0.04);
  bus.gain.linearRampToValueAtTime(0.42 * vol, t0 + (cut ? 0.3 : 0.05));
  song = { name, heads: s.tr.map(() => ({ i: 0, t: t0, b: 0 })) };
  const my = song;
  const tick = () => {
    if (song !== my || ctx.state !== 'running') return;
    const lim = ctx.currentTime + 0.35;
    s.tr.forEach(([ins, v, seq, o], k) => {
      const h = my.heads[k];
      if (h.t < ctx.currentTime - 1) h.t = ctx.currentTime + 0.05;
      while (h.t < lim) {
        const [n, d] = seq[h.i];
        const on = !o || Math.floor((h.b + 1e-4) / s.len) % o.mod >= o.from;
        const late = s.sw && Math.abs((h.b % 1) - 0.5) < 0.01 ? s.sw * beat : 0;
        if (n && on) for (const x of n) INST[ins](x, Math.max(h.t + late, ctx.currentTime), d * beat, v * (0.92 + Math.random() * 0.08));
        h.t += d * beat; h.b += d;
        h.i = (h.i + 1) % seq.length;
      }
    });
  };
  tick();
  timer = setInterval(tick, 90);
}
export function stopMusic() { clearInterval(timer); song = null; wanted = null; }
export const buzz = (p) => { try { navigator.vibrate?.(p); } catch { /* iPhone nie wspiera wibracji w Safari */ } };
