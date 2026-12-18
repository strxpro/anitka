// Zadania w miasteczku. Liczy je host, a oba telefony widza to samo; kazde wymaga dwojga do pary.
import * as THREE from 'three';
import * as A from './audio.js';
import { V3, prop, clamp, damp, wrapPi } from './assets.js';
import { Beast } from './character.js';
import { marker } from './fx.js';
import { add, el, big, button, radio } from './ui.js';
import { bag, save, earn, upLvl } from './profil.js';
import { EMO } from './emotki.js';

const drop = (...list) => {
  for (const o of list) {
    if (!o) continue;
    o.traverse((m) => { if (m.isSkinnedMesh) m.skeleton.dispose(); if (m.userData.own) { m.geometry?.dispose(); m.material?.dispose?.(); } });
    o.removeFromParent();
  }
};
const ring = (s, r, color, x = 0, z = 0) => { const m = marker(r, color); m.position.set(x, s.groundY(x, z) + 0.07, z); s.scene.add(m); return m; };
const move = (s, m, x, z) => m.position.set(x, s.groundY(x, z) + 0.07, z);
const float = (s, t, x, z, c = '#ffc94d', y = 1.7) => s.g.labels.float(t, new V3(x, s.groundY(x, z) + y, z), c);
const f1 = (v) => +v.toFixed(1), f2 = (v) => +v.toFixed(2);
const onFoot = (p) => p.ride === undefined && !p.rd;
const any = (a) => a[(Math.random() * a.length) | 0];

export const QUESTS = {
  // ---------------------------------------------------------------- paczka, ktora parzy w rece
  kurier: {
    name: () => 'Gorąca paczka', time: 120, coins: 34,
    txt: (s) => (s.g.solo ? 'Paczka prosto z pieca parzy w ręce. Zanieś trzy pod wskazane drzwi; gdy ją upuścisz, daj jej chwilę ostygnąć.' : 'Paczka prosto z pieca parzy w ręce! Biegnijcie obok siebie i podawajcie ją sobie, zanim ktoś ją upuści. Trzy dostawy.'),
    make(s) {
      const d = s.doors.filter((x) => x.k !== 'gate').sort(() => Math.random() - 0.5).slice(0, 3), st = s.stationOf?.('kurier') || { x: s.giver.x + 1.3, z: s.giver.z + 0.9 };
      while (d.length < 3) d.push(d[0]);
      return { stops: d.map((x) => [f1(x.x), f1(x.z)]), home: [f1(st.x), f1(st.z)] };
    },
    begin(s, q) {
      Object.assign(q, { n: 0, car: -1, heat: 0, ban: -1, banT: 0, px: q.d.home[0], pz: q.d.home[1] });
      q.box = prop('gift2'); q.box.scale.setScalar(1.15); s.scene.add(q.box);
      q.mk = ring(s, 1.6, 0xffc94d, ...q.d.stops[0]);
      q.pm = ring(s, 0.6, 0xff6fa8, q.px, q.pz); q.pm.arrow.visible = false;
    },
    host(s, q, dt) {
      if (q.car < 0) return;
      const p = s.pl[q.car], [tx, tz] = q.d.stops[q.n];
      q.heat += dt / (s.g.solo ? 8.5 : 5);
      if (Math.hypot(p.x - tx, p.z - tz) < 1.8) return s.cast('qe', { e: 'in', n: q.n + 1 });
      if (q.heat >= 1) s.cast('qe', { e: 'drop', p: q.car, x: f2(p.x), z: f2(p.z) });
    },
    rq(s, q, d, p) {
      const pl = s.pl[p], o = s.pl[1 - p];
      if (d.a === 'take' && q.car < 0 && !(q.ban === p && s.t < q.banT) && onFoot(pl) && Math.hypot(pl.x - q.px, pl.z - q.pz) < 2.2) s.cast('qe', { e: 'take', p });
      else if (d.a === 'pass' && q.car === p && o && onFoot(o) && Math.hypot(o.x - pl.x, o.z - pl.z) < 2.9) s.cast('qe', { e: 'take', p: o.i, from: p });
    },
    ev(s, q, d) {
      const P = s.g.parts;
      if (d.e === 'take') {
        if (q.car >= 0) s.carry(s.pl[q.car], null);
        const pl = s.pl[d.p];
        q.car = d.p; q.heat = 0; q.box.visible = q.pm.visible = false;
        s.carry(pl, 'gift2', 0.95);
        A.play(d.from === undefined ? 'pick' : 'whoosh');
        if (d.from !== undefined) { P.sparkle(pl.x, pl.y + 1.3, pl.z, 10, 0xff9a4a); float(s, 'Mam!', pl.x, pl.z, '#5fd08a', 2.3); }
      } else if (d.e === 'drop') {
        const pl = s.pl[d.p];
        s.carry(pl, null);
        Object.assign(q, { car: -1, heat: 0, px: d.x, pz: d.z, ban: d.p, banT: s.t + (s.g.solo ? 1.5 : 3.2) });
        q.box.visible = q.pm.visible = true; move(s, q.pm, d.x, d.z);
        pl.hero.popT = 0;
        A.play('ouch'); float(s, 'Auć, parzy!', d.x, d.z, '#ff8095', 2.3);
        P.burst(10, d.x, pl.y + 1, d.z, () => ({ vx: (Math.random() - 0.5) * 2, vy: 1 + Math.random() * 2, vz: (Math.random() - 0.5) * 2, color: 0xff7a3a, size: 0.16, life: 0.6, kind: 1 }));
      } else if (d.e === 'in') {
        const [x, z] = q.d.stops[q.n];
        if (q.car >= 0) s.carry(s.pl[q.car], null);
        q.car = -1; q.heat = 0; q.n = d.n;
        P.confetti(x, 1.6, z, 24, 4); A.play('perfect'); float(s, `${q.n} / 3`, x, z);
        s.coins.burst(x, 1.2, z, 3);
        if (q.n >= 3) { if (s.g.net.host) s.qfinish(true); return; }
        [q.px, q.pz] = q.d.home; q.box.visible = q.pm.visible = true;
        move(s, q.pm, q.px, q.pz); move(s, q.mk, ...q.d.stops[q.n]);
      }
    },
    tick(s, q) {
      q.box.position.set(q.px, s.groundY(q.px, q.pz) + 0.12 + Math.abs(Math.sin(s.t * 3)) * 0.12, q.pz);
      q.box.rotation.y = s.t;
      q.mk.tick(s.t); q.pm.tick(s.t);
      const p = s.pl[q.car];
      if (p && Math.random() < q.heat * 0.5) s.g.parts.emit(p.x + Math.sin(p.r) * 0.5, p.y + 1.1, p.z + Math.cos(p.r) * 0.5, { vy: 1.2, size: 0.16, grow: 0.5, life: 0.5, color: q.heat > 0.6 ? 0xff5a3a : 0xffc94d, a: 0.7 });
    },
    pack: (q) => [f2(q.heat)],
    unpack(s, q, a) { q.heat = a[0]; },
    ctx(s, q) {
      const p = s.my, o = s.peer;
      if (q.car === p.i) return o && onFoot(o) && Math.hypot(o.x - p.x, o.z - p.z) < 2.7 ? { icon: 'swap', label: 'Podaj', hot: q.heat > 0.55, prog: q.heat, fn: () => s.ask('qa', { a: 'pass' }) } : { icon: 'warn', label: 'Parzy!', prog: q.heat };
      if (q.car < 0 && onFoot(p) && Math.hypot(p.x - q.px, p.z - q.pz) < 1.9) return q.ban === p.i && s.t < q.banT ? { icon: 'hand', label: 'Stygnie…' } : { icon: 'hand', label: 'Weź', fn: () => s.ask('qa', { a: 'take' }) };
      return null;
    },
    way(s, q) { const c = s.pl[q.car]; return q.car === s.my.i ? [q.d.stops[q.n], 'Drzwi'] : c ? [[c.x, c.z], 'Paczka'] : [[q.px, q.pz], 'Paczka']; },
    hud: (s, q) => `Dostawy: ${q.n} / 3` + (q.car === s.my.i ? (s.g.solo ? ' · szybko, parzy!' : ' · parzy, podaj dalej!') : q.car >= 0 ? ' · biegnij obok' : ''),
    prog: (q) => q.heat,
    end(s, q) { for (const p of s.pl) if (p.c) s.carry(p, null); drop(q.box, q.mk, q.pm); },
  },

  // ---------------------------------------------------------------- jamnik, ktorego trzeba wziac w kleszcze
  jamnik: {
    name: () => 'Jamnik na gigancie', time: 95, coins: 30,
    txt: (s) => (s.g.solo ? 'Jamnik zwiał z kiełbaską! Jest szybki, ale czasem przystaje powęszyć. Wtedy go łap.' : 'Jamnik zwiał z kiełbaską! Jest szybszy od was, więc sam nikt go nie dogoni. Zajdźcie go z dwóch stron.'),
    make(s) { const [p] = s.floorSpots(1, { far: 13, clear: 1.2 }); return { at: p ? p.map(f1) : [0, 12] }; },
    begin(s, q) {
      q.dog = new Beast('dog'); s.scene.add(q.dog.group);
      const [x, z] = q.d.at;
      Object.assign(q, { x, z, r: 0, tx: x, tz: z, tr: 0, st: 0, tt: 3, bk: 2 });
    },
    host(s, q, dt) {
      if (q.st === 2) return;
      let fx = 0, fz = 0, near = 99;
      for (const p of s.pl) {
        const dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz) || 1e-3;
        near = Math.min(near, l);
        if (l < 9) { const w = (9 - l) / 9 / l; fx += dx * w; fz += dz * w; }
      }
      q.tt -= dt;
      if (q.st === 0 && q.tt <= 0 && (s.g.solo || near > 5.5)) { q.st = 1; q.tt = s.g.solo ? 2.4 : 1.5; } else if (q.st === 1 && (q.tt <= 0 || (!s.g.solo && near < 3.4))) { q.st = 0; q.tt = 3.5 + Math.random() * 3; }
      let sp = 0;
      if (q.st === 0) {
        // gdy uciekac nie ma dokad (ktos z kazdej strony), jamnik zwalnia
        const conf = Math.hypot(fx, fz);
        sp = near < 9 ? (s.g.solo ? 3.0 : 4.8) * clamp(conf * 1.5, 0.3, 1) : 1.3;
        if (near >= 9) { fx = Math.sin(q.r + Math.sin(s.t * 0.6) * 0.8); fz = Math.cos(q.r + Math.sin(s.t * 0.6) * 0.8); }
        const d = Math.hypot(q.x, q.z), e = d - s.R + 5;
        if (e > 0) { fx -= (q.x / d) * e * 0.5; fz -= (q.z / d) * e * 0.5; }
        q.r += wrapPi(Math.atan2(fx, fz) - q.r) * Math.min(1, dt * 7);
        q.x += Math.sin(q.r) * sp * dt; q.z += Math.cos(q.r) * sp * dt;
        s.collide(q, 0.35);
      }
      const c = s.pl.find((p) => onFoot(p) && Math.hypot(p.x - q.x, p.z - q.z) < 1.05);
      if (c) { s.cast('qe', { e: 'got', p: c.i }); s.qfinish(true); }
    },
    ev(s, q, d) {
      const p = s.pl[d.p];
      q.st = 2;
      s.g.parts.hearts(q.x, 1, q.z, 10); A.play('bark'); A.play('pant');
      s.g.labels.say('Mam cię, parówko!', () => new V3(p.x, p.y + 2.3, p.z), 1.8);
    },
    tick(s, q, dt) {
      if (!s.g.net.host && q.st !== 2) { q.x = damp(q.x, q.tx, 10, dt); q.z = damp(q.z, q.tz, 10, dt); q.r += wrapPi(q.tr - q.r) * Math.min(1, dt * 10); }
      const G = q.dog.group;
      G.position.set(q.x, s.groundY(q.x, q.z), q.z); G.rotation.y = q.r;
      q.dog.play(q.st === 2 ? 'happy' : q.st === 1 ? 'sniff' : 'walk', { speed: q.st === 0 ? 2.2 : 1 });
      q.dog.update(dt);
      q.bk -= dt;
      if (q.bk <= 0 && q.st === 0 && s.dist(s.my, q.x, q.z) < 9) { q.bk = 2.2 + Math.random() * 2; A.play('bark'); float(s, 'Hau!', q.x, q.z, '#fff1e3', 1.1); }
    },
    pack: (q) => [f2(q.x), f2(q.z), f2(q.r), q.st],
    unpack(s, q, a) { [q.tx, q.tz, q.tr] = a; if (q.st !== 2) q.st = a[3]; },
    way: (s, q) => [[q.x, q.z], 'Jamnik'],
    hud: (s, q) => (s.g.solo ? (q.st === 1 ? 'Węszy! Teraz!' : 'Poczekaj, aż przystanie') : 'Zajdźcie go z dwóch stron'),
    end(s, q) { drop(q.dog.group); },
  },

  // ---------------------------------------------------------------- wielka kula, ktora rusza sie tylko pchana razem
  kula: {
    name: (s) => ({ toskania: 'Wielki ser', cukier: 'Guma balonowa', lod: 'Lodowa kula' }[s.args.map] || 'Wielka śnieżka'), time: 85, coins: 30,
    txt: (s) => (s.g.solo ? 'Dotocz kulę do zielonego koła. Pchasz ją, idąc prosto na nią.' : 'W pojedynkę kula ledwo drgnie. Stańcie z tej samej strony i pchajcie razem do zielonego koła!'),
    make(s) { const [a, b] = s.floorSpots(2, { clear: 2.4, apart: 16, far: 5 }); const at = a || [8, 8]; return { at: at.map(f1), to: (b || [-at[0], -at[1]]).map(f1) }; },
    begin(s, q) {
      const c = { toskania: 0xf2c14e, cukier: 0xff8fc0, lod: 0xbfe6ff }[s.args.map] || 0xffffff;
      Object.assign(q, { x: q.d.at[0], z: q.d.at[1], tx: q.d.at[0], tz: q.d.at[1], vx: 0, vz: 0, roll: 0, rad: 1.05, ax: 1, az: 0 });
      q.ball = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshLambertMaterial({ color: c, flatShading: true }));
      q.ball.userData.own = true; s.scene.add(q.ball);
      q.mk = ring(s, 2.1, 0x5fd08a, ...q.d.to);
    },
    host(s, q, dt) {
      if (q.in) return;
      let px = 0, pz = 0, n = 0;
      for (const p of s.pl) {
        if (!onFoot(p) || !/run|walk/i.test(p.a)) continue;
        const dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz);
        if (l < q.rad + 0.75 && (dx * Math.sin(p.r) + dz * Math.cos(p.r)) / l > 0.3) { px += dx / l; pz += dz / l; n++; }
      }
      const l = Math.hypot(px, pz), sp = s.g.solo ? 2.7 : n > 1 ? 1.75 * l : 0.7;
      q.vx = damp(q.vx, l > 0.01 ? (px / l) * sp : 0, 5, dt); q.vz = damp(q.vz, l > 0.01 ? (pz / l) * sp : 0, 5, dt);
      q.x += q.vx * dt; q.z += q.vz * dt;
      s.collide(q, q.rad * 0.9);
      if (Math.hypot(q.x - q.d.to[0], q.z - q.d.to[1]) < 1.7) { s.cast('qe', { e: 'in' }); s.qfinish(true); }
    },
    ev(s, q) { q.in = true; s.g.parts.confetti(q.x, 2, q.z, 30, 5); s.g.parts.poof(q.x, 0.4, q.z); A.play('perfect'); A.play('land'); },
    tick(s, q, dt) {
      const ox = q.ball.position.x, oz = q.ball.position.z;
      if (!s.g.net.host) { q.x = damp(q.x, q.tx, 10, dt); q.z = damp(q.z, q.tz, 10, dt); }
      const mx = q.x - ox, mz = q.z - oz, m = q.moved ? Math.hypot(mx, mz) : 0;
      q.moved = true;
      if (m > 1e-4 && m < 1) { q.roll += m; q.ball.rotateOnWorldAxis(new V3(mz / m, 0, -mx / m), m / q.rad); if (Math.random() < m * 3) s.g.parts.emit(q.x, 0.2, q.z, { vy: 0.8, size: 0.3, grow: 0.8, life: 0.5, color: s.dust || 0xffffff, a: 0.5 }); if ((q.snd = (q.snd || 0) + m) > 1.6) { q.snd = 0; A.play('roll'); } }
      q.rad = 1.05 + Math.min(0.4, q.roll * 0.012);
      q.ball.scale.setScalar(q.rad);
      q.ball.position.set(q.x, s.groundY(q.x, q.z) + q.rad * 0.96, q.z);
      q.mk.tick(s.t);
    },
    pack: (q) => [f2(q.x), f2(q.z)],
    unpack(s, q, a) { [q.tx, q.tz] = a; },
    solid: (q) => [[q.x, q.z, q.rad * 0.95]],
    way: (s, q) => (s.dist(s.my, q.x, q.z) > 5 ? [[q.x, q.z], 'Kula'] : [q.d.to, 'Cel']),
    hud: (s) => (s.g.solo ? 'Pchaj do zielonego koła' : 'Pchajcie razem, z tej samej strony'),
    end(s, q) { drop(q.ball, q.mk); },
  },

  // ---------------------------------------------------------------- dwie plyty naraz
  swiatla: {
    name: () => 'Dwa światełka', time: 90, coins: 28,
    txt: (s) => (s.g.solo ? 'Stań na świecącej płycie i wytrzymaj chwilę. Cztery płyty, każda dalej.' : 'Dwie płyty daleko od siebie. Zapalą się tylko wtedy, gdy staniecie na nich w tej samej chwili. Cztery rundy!'),
    make(s) {
      const pts = [];
      for (let i = 0; i < 4; i++) { const [a, b] = s.floorSpots(2, { clear: 1.3, apart: 10 + i * 2.5, far: 5 }); pts.push([...(a || [7, 7]), ...(b || [-7, -7])].map(f1)); }
      return { pts };
    },
    begin(s, q) { q.n = 0; q.pr = 0; q.m = [ring(s, 1.15, 0xff6fa8), ring(s, 1.15, 0xffc94d)]; this.place(s, q); },
    place(s, q) { const [a, b, c, d] = q.d.pts[q.n]; move(s, q.m[0], a, b); move(s, q.m[1], c, d); q.m[1].visible = !s.g.solo; },
    on: (s, x, z) => s.pl.some((p) => onFoot(p) && Math.hypot(p.x - x, p.z - z) < 1.3),
    host(s, q, dt) {
      const [a, b, c, d] = q.d.pts[q.n], ok = this.on(s, a, b) && (s.g.solo || this.on(s, c, d));
      q.pr = clamp(q.pr + (ok ? dt / 1.1 : -dt * 2), 0, 1);
      if (q.pr >= 1) { q.pr = 0; s.cast('qe', { e: 'ok', n: q.n + 1 }); }
    },
    ev(s, q, d) {
      for (const m of q.m) if (m.visible) s.g.parts.confetti(m.position.x, 1.4, m.position.z, 18, 4.5);
      A.play('gate', q.n); A.buzz(20);
      q.n = d.n; q.pr = 0;
      if (q.n >= 4) { if (s.g.net.host) s.qfinish(true); } else { this.place(s, q); big(`Runda ${q.n + 1}`, null, 0.8, '#ffc94d'); }
    },
    tick(s, q) { q.m.forEach((m, i) => { m.tick(s.t * (1 + q.pr * 3) + i * 0.5); m.arrow.visible = !this.on(s, m.position.x, m.position.z); }); },
    pack: (q) => [f2(q.pr)],
    unpack(s, q, a) { q.pr = a[0]; },
    way(s, q) {
      const [a, b, c, d] = q.d.pts[Math.min(3, q.n)], p = s.my, o = s.peer;
      if (!o) return [[a, b], 'Płyta'];
      // kazdemu ta plyta, do ktorej ma blizej niz druga osoba
      const mine = s.dist(p, a, b) - s.dist(o, a, b) <= s.dist(p, c, d) - s.dist(o, c, d);
      return [mine ? [a, b] : [c, d], 'Twoja płyta'];
    },
    hud: (s, q) => `Runda ${Math.min(4, q.n + 1)} / 4` + (q.pr > 0 ? ' · trzymajcie!' : ''),
    prog: (q) => q.pr,
    end(s, q) { drop(...q.m); },
  },

  // ---------------------------------------------------------------- fale zlych balwanow
  balwany: {
    name: () => 'Bunt bałwanów', time: 110, coins: 40,
    txt: (s) => (s.g.solo ? 'Złe bałwany maszerują na plac! Rozbij je laską, zanim trzy dojdą do środka.' : 'Złe bałwany maszerują na plac ze wszystkich stron naraz! Rozdzielcie się i rozbijajcie je laską, zanim trzy dojdą do środka.'),
    make(s) {
      const n = s.g.solo ? [3, 4, 5] : [4, 6, 8], a0 = Math.random() * 6.28;
      const spot = (a) => { for (let t = 0; t < 40; t++) { const b = a + (Math.random() - 0.5) * (0.3 + t * 0.06), x = Math.sin(b) * (s.R - 4), z = Math.cos(b) * (s.R - 4); if (s.lineFree(x, z)) return [f1(x), f1(z)]; } return [f1(Math.sin(a) * 12), f1(Math.cos(a) * 12)]; };
      return { waves: n.map((k, w) => Array.from({ length: k }, (_, i) => spot(a0 + w * 1.1 + (i / k) * 6.283))) };
    },
    begin(s, q) {
      q.w = -1; q.lost = 0; q.next = 1.5;
      q.men = Array.from({ length: 8 }, () => { const m = prop('zly', s.B.mat); m.visible = false; s.scene.add(m); return { m, on: false, x: 0, z: 0, tx: 0, tz: 0, hp: 0, wob: 0 }; });
    },
    host(s, q, dt) {
      if (q.men.every((m) => !m.on)) {
        q.next -= dt;
        if (q.next <= 0) { if (q.w >= 2) return s.qfinish(true); q.next = 2.2; s.cast('qe', { e: 'wave', w: q.w + 1 }); }
        return;
      }
      q.men.forEach((m, i) => {
        if (!m.on) return;
        const d = Math.hypot(m.x, m.z), sp = 1.05 + q.w * 0.18;
        m.x -= (m.x / d) * sp * dt; m.z -= (m.z / d) * sp * dt;
        if (d < 5.2) { s.cast('qe', { e: 'in', i, lost: q.lost + 1 }); if (q.lost >= 3) s.qfinish(false); }
      });
    },
    rq(s, q, d) {
      if (d.a !== 'hit') return;
      for (const i of d.i) {
        const m = q.men[i];
        if (!m?.on) continue;
        const l = Math.hypot(m.x, m.z) || 1;
        m.x += (m.x / l) * 1.3; m.z += (m.z / l) * 1.3;
        s.cast('qe', { e: 'hit', i, hp: m.hp - 1 - (d.pw >= 2 ? 1 : 0), x: f1(m.x), z: f1(m.z) });
      }
    },
    struck(s, q, p, reach) {
      const ids = [];
      q.men.forEach((m, i) => { if (!m.on) return; const dx = m.x - p.x, dz = m.z - p.z, d = Math.hypot(dx, dz); if (d < reach + 0.7 && (d < 1.3 || Math.abs(wrapPi(Math.atan2(dx, dz) - p.r)) < 1.3)) ids.push(i); });
      if (ids.length) s.ask('qa', { a: 'hit', i: ids, pw: upLvl('laska') });
    },
    ev(s, q, d) {
      const P = s.g.parts, m = q.men[d.i];
      if (d.e === 'wave') {
        q.w = d.w;
        q.d.waves[d.w].forEach(([x, z], i) => { const o = q.men[i]; Object.assign(o, { on: true, x, z, tx: x, tz: z, hp: 2 + (d.w > 1 ? 1 : 0), wob: 1 }); o.m.visible = true; P.poof(x, 0.2, z); });
        big(`Fala ${d.w + 1} / 3`, 'idą ze wszystkich stron', 1.1, '#8fd3f0'); A.play('tension');
      } else if (d.e === 'hit') {
        m.hp = d.hp; m.wob = 1; m.x = m.tx = d.x; m.z = m.tz = d.z;
        if (d.hp > 0) { A.play('knock'); P.sparkle(m.x, 1.2, m.z, 5, 0xffffff); return; }
        m.on = false; m.m.visible = false;
        A.play('smash', 'snow'); A.buzz(15);
        P.burst(20, m.x, 1, m.z, () => ({ vx: (Math.random() - 0.5) * 6, vy: 1.5 + Math.random() * 4, vz: (Math.random() - 0.5) * 6, g: 11, color: 0xffffff, size: 0.2, life: 0.8 }));
        s.coins.burst(m.x, 1.2, m.z, 2);
      } else if (d.e === 'in') {
        m.on = false; m.m.visible = false; q.lost = d.lost;
        P.poof(m.x, 0.2, m.z, 0xff8095); A.play('bad');
        big(`Bałwan na placu! ${q.lost} / 3`, null, 1, '#ff8095');
      }
    },
    tick(s, q, dt) {
      const host = s.g.net.host;
      for (const m of q.men) {
        if (!m.on) continue;
        if (!host) { m.x = damp(m.x, m.tx, 8, dt); m.z = damp(m.z, m.tz, 8, dt); }
        m.wob = Math.max(0, m.wob - dt * 3);
        const k = 1.25 * (1 + Math.sin(m.wob * 20) * m.wob * 0.15);
        m.m.position.set(m.x, s.groundY(m.x, m.z) + Math.abs(Math.sin(s.t * 6 + m.x)) * 0.12, m.z);
        m.m.rotation.set(0, Math.atan2(-m.x, -m.z), Math.sin(s.t * 6 + m.x) * 0.09);
        m.m.scale.set(k, 2.5 - k, k);
      }
    },
    pack: (q) => q.men.map((m) => (m.on ? [f1(m.x), f1(m.z)] : 0)),
    unpack(s, q, a) { a.forEach((v, i) => { if (v && q.men[i]) [q.men[i].tx, q.men[i].tz] = v; }); },
    way(s, q) { const m = q.men.filter((x) => x.on).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0]; return m ? [[m.x, m.z], 'Bałwan'] : null; },
    hud: (s, q) => `Fala ${Math.max(1, q.w + 1)} / 3 · na placu ${q.lost} / 3`,
    prog: (q) => q.lost / 3,
    end(s, q) { drop(...q.men.map((m) => m.m)); },
  },

  // ---------------------------------------------------------------- bramki na skuterze, liczy sie tylko jazda we dwoje
  wyscig: {
    name: (s) => (s.veh.kind === 'sanki' ? 'Saneczkowe Grand Prix' : 'Grand Prix skutera'), time: 80, coins: 36,
    txt: (s) => (s.g.solo ? 'Wsiadaj i zalicz wszystkie bramki, zanim skończy się czas.' : 'Bramki liczą się tylko wtedy, gdy jedziecie we dwoje. Jedno kieruje, drugie trzyma się mocno i macha laską!'),
    make(s) {
      const n = 8, a0 = Math.random() * 6.28, dir = Math.random() < 0.5 ? 1 : -1, cp = [];
      for (let i = 0; i < n; i++) {
        let ok = null;
        for (let t = 0; t < 40 && !ok; t++) { const a = a0 + dir * (i / n) * 6.283 + (Math.random() - 0.5) * 0.5, r = 9 + Math.random() * (s.R - 15), x = Math.sin(a) * r, z = Math.cos(a) * r; if (s.freeAt(x, z, 1.8)) ok = [f1(x), f1(z)]; }
        cp.push(ok || [f1(Math.sin(a0 + i) * 8.5), f1(Math.cos(a0 + i) * 8.5)]);
      }
      return { cp };
    },
    begin(s, q) { q.n = 0; q.m = [ring(s, 2, 0xffc94d), ring(s, 1.3, 0xffffff)]; q.m[1].arrow.visible = false; this.place(s, q); },
    place(s, q) { [0, 1].forEach((k) => { const c = q.d.cp[q.n + k], m = q.m[k]; m.visible = !!c; if (c) move(s, m, c[0], c[1]); }); },
    host(s, q) { const v = s.veh, c = q.d.cp[q.n]; if (c && v.drv >= 0 && (s.g.solo || v.pas >= 0) && Math.hypot(v.x - c[0], v.z - c[1]) < 2.6) s.cast('qe', { e: 'cp', n: q.n + 1 }); },
    ev(s, q, d) {
      const c = q.d.cp[q.n];
      s.g.parts.confetti(c[0], 1.6, c[1], 16, 4); A.play('gate', q.n); s.coins.burst(c[0], 1.2, c[1], 2);
      q.n = d.n;
      if (q.n >= q.d.cp.length) { q.m[0].visible = false; if (s.g.net.host) s.qfinish(true); } else this.place(s, q);
    },
    tick(s, q) { q.m[0].tick(s.t); },
    way(s, q) { const v = s.veh, c = q.d.cp[q.n]; return s.my.ride === undefined ? [[v.x, v.z], v.kind === 'sanki' ? 'Sanki' : 'Skuter'] : c ? [c, 'Bramka'] : null; },
    hud(s, q) { const v = s.veh; return `Bramki: ${q.n} / ${q.d.cp.length}` + (v.drv < 0 || (!s.g.solo && v.pas < 0) ? (s.g.solo ? ' · wsiadaj!' : ' · wsiadajcie oboje!') : ''); },
    prog: (q) => q.n / q.d.cp.length,
    end(s, q) { drop(...q.m); },
  },

  // ---------------------------------------------------------------- wspolna emotka i zdjecie do albumu
  zdjecie: {
    name: () => 'Zdjęcie do albumu', time: 75, coins: 26,
    txt: (s) => (s.g.solo ? 'Fotograf czeka! Stań w różowym kole i zrób emotkę, o którą prosi.' : 'Fotograf czeka! Stańcie oboje w różowym kole i zróbcie tę samą emotkę, o którą prosi. Zdjęcie trafi do albumu.'),
    make(s) { const [a] = s.floorSpots(1, { clear: 2.6, far: 7, rmin: 9, rmax: 17 }); return { emo: any(s.g.solo ? ['serce', 'hura', 'taniec', 'hej', 'piruet'] : ['serce', 'hura', 'taniec', 'tul', 'piatka', 'buziak', 'floss']), at: (a || [0, 11]).map(f1) }; },
    begin(s, q) { q.em = [-99, -99]; q.mk = ring(s, 2.3, 0xff6fa8, ...q.d.at); },
    emoted(s, q, p, k, close) {
      if (!s.g.net.host || q.shot || k !== q.d.emo) return;
      const [x, z] = q.d.at, pl = s.pl[p];
      if (Math.hypot(pl.x - x, pl.z - z) > 2.6) return;
      q.em[p] = s.t;
      if (close) q.em[1 - p] = s.t;
      if (s.g.solo || Math.abs(q.em[0] - q.em[1]) < 4) { q.shot = true; s.cast('qe', { e: 'snap' }); s.after(2.7, () => s.q === q && s.qfinish(true)); }
    },
    ev(s, q) { q.shot = true; q.mk.visible = false; s.snap(q.d.at); },
    tick(s, q) { q.mk.tick(s.t); },
    way: (s, q) => (q.shot ? null : [q.d.at, 'Fotograf']),
    hud: (s, q) => `Emotka: ${EMO[q.d.emo].i} ${EMO[q.d.emo].n}` + (s.g.solo ? '' : ' · oboje, w kole'),
    end(s, q) { drop(q.mk); },
  },

  // ---------------------------------------------------------------- jedno widzi X, drugie ma lopate
  skarb: {
    name: () => 'Mapa skarbów', time: 120, coins: 40, ctxLow: true,
    txt: (s) => (s.g.solo ? 'Trzy skarby pod ziemią. Kop i patrz: zimno, ciepło, gorąco!' : 'Jedno widzi czerwony X, ale nie ma łopaty. Drugie ma łopatę, ale nie widzi nic. Prowadźcie się! Po każdym skarbie zamiana.'),
    make(s) { const sp = s.floorSpots(3, { clear: 1.3, apart: 9, far: 8 }).map((p) => p.map(f1)); while (sp.length < 3) sp.push([sp.length * 6 - 6, 11]); return { sp, nav: (Math.random() * 2) | 0 }; },
    nav: (s, q) => (s.g.solo ? -1 : (q.d.nav + q.n) % 2),
    begin(s, q) { q.n = 0; q.chest = []; q.x = ring(s, 0.75, 0xd5263a); this.place(s, q); },
    place(s, q) { const [x, z] = q.d.sp[q.n]; move(s, q.x, x, z); q.x.visible = this.nav(s, q) === s.my.i; },
    rq(s, q, d, p) {
      if (d.a !== 'dig' || p === this.nav(s, q) || q.n >= 3) return;
      const pl = s.pl[p], [x, z] = q.d.sp[q.n], l = Math.hypot(pl.x - x, pl.z - z);
      s.cast('qe', { e: 'dig', p, x: f2(pl.x), z: f2(pl.z), h: l < 1.8 ? 3 : l < 5 ? 2 : l < 11 ? 1 : 0 });
    },
    ev(s, q, d) {
      const pl = s.pl[d.p], P = s.g.parts, y = s.groundY(d.x, d.z);
      pl.busy = true; pl.busyAnim = 'place';
      s.after(0.95, () => { pl.busy = false; });
      A.play('dig');
      P.burst(12, d.x + Math.sin(pl.r) * 0.6, y + 0.2, d.z + Math.cos(pl.r) * 0.6, () => ({ vx: (Math.random() - 0.5) * 3, vy: 2 + Math.random() * 2.5, vz: (Math.random() - 0.5) * 3, g: 10, color: s.dust || 0xffffff, size: 0.18, life: 0.6 }));
      s.after(0.6, () => {
        if (s.q !== q || q.over) return;
        if (d.h < 3) { float(s, ['Zimno', 'Ciepło', 'Gorąco!'][d.h], d.x, d.z, ['#8fd3f0', '#ffc94d', '#ff8095'][d.h], 2); A.play(d.h ? 'tick' : 'back'); return; }
        const c = prop('skrzynia', s.B.mat);
        c.position.set(d.x + Math.sin(pl.r) * 0.9, y, d.z + Math.cos(pl.r) * 0.9); c.rotation.y = pl.r + 0.4; s.scene.add(c); q.chest.push(c);
        P.confetti(c.position.x, 1.2, c.position.z, 26, 4.5); A.play('perfect'); A.play('kasa');
        s.coins.burst(c.position.x, 1.1, c.position.z, 6);
        q.n++;
        if (q.n >= 3) { q.x.visible = false; if (s.g.net.host) s.qfinish(true); return; }
        this.place(s, q);
        if (!s.g.solo) big('Zamiana!', this.nav(s, q) === s.my.i ? 'teraz ty widzisz X' : 'teraz ty kopiesz', 1.4, '#ffc94d');
      });
    },
    tick(s, q) { q.x.tick(s.t); },
    ctx(s, q) {
      const p = s.my;
      if (!onFoot(p) || p.busy || q.n >= 3 || this.nav(s, q) === p.i) return null;
      return { icon: 'dig', label: 'Kop', fn: () => { if ((q.cd || 0) < s.t) { q.cd = s.t + 1.2; s.ask('qa', { a: 'dig' }); } } };
    },
    way(s, q) { return q.n < 3 && this.nav(s, q) === s.my.i ? [q.d.sp[q.n], 'X'] : null; },
    hud(s, q) { const n = `Skarby: ${q.n} / 3 · `; return s.g.solo ? n + 'kop i szukaj' : this.nav(s, q) === s.my.i ? n + `widzisz X, prowadź: ${s.g.mate}` : n + `kop tam, gdzie pokaże ${s.g.mate}`; },
    end(s, q) { drop(q.x, ...q.chest); },
  },
};

const META = {
  kurier: ['🎁', 'Parząca paczka: podawajcie ją sobie w biegu'], jamnik: ['🐶', 'Złapcie jamnika, zachodząc go z dwóch stron'], kula: ['⚪', 'Wielka kula rusza tylko pchana razem'], swiatla: ['💡', 'Dwie płyty, na które trzeba stanąć naraz'],
  balwany: ['⛄', 'Brońcie placu przed złymi bałwanami'], wyscig: ['🏁', 'Bramki na skuterze, tylko we dwoje'], zdjecie: ['📸', 'Ta sama emotka i zdjęcie do albumu'], skarb: ['🗺️', 'Jedno widzi X, drugie ma łopatę'],
};
for (const [k, [ico, short]] of Object.entries(META)) Object.assign(QUESTS[k], { ico, short });
const POOL = Object.keys(QUESTS);
/** miesza sie do sceny miasteczka: kazda mini gra ma swoje stanowisko, a jedna jest polecana i placi wiecej */
export const questMixin = {
  initQuests() { this.q = null; this.offer = null; this.qlast = []; },
  /** host: nastepna polecana gra (bez powtorek z ostatnich trzech) */
  newOffer() {
    if (!this.g.net.host || this.q || this.dead) return;
    const pool = POOL.filter((k) => !this.qlast.includes(k)), k = any(pool);
    this.qlast = [...this.qlast, k].slice(-3);
    this.cast('offer', { k });
  },
  on_offer({ k }) { this.offer = k; if (this.t > 4) A.play('ding'); this.giver?.n.play('wave'); this.stationTags?.(); },
  qpay(Q, hot) { return Math.round((Q.coins + Math.min(30, bag.quests * 2)) * (hot ? 1.5 : 1)); },
  /** okienko przy stanowisku: co to za gra i czy gramy */
  offerBox(k = this.offer) {
    if (this.qbox || this.q || !QUESTS[k]) return;
    const Q = QUESTS[k], hot = k === this.offer, close = () => { this.qbox?.remove(); this.qbox = null; };
    this.qbox = el('div.banner.game', null, el('h3', null, `${Q.ico} ${Q.name(this)}`), el('p', null, Q.txt(this)), el('p.pay', null, `Czas: ${Q.time} s · nagroda: `, el('b', null, `${this.qpay(Q, hot)} monet`), hot ? ' ★ polecana' : ''),
      el('div.row', null, button('btn', this.g.solo ? 'Gram!' : 'Gramy!', () => { close(); this.ask('qstart', { k }); }), button('btn.alt', 'Później', close)));
    add(this.qbox);
  },
  rq_qstart({ k } = {}) { if (this.q || !QUESTS[k]) return; this.cast('q', { k, d: QUESTS[k].make(this), hot: k === this.offer ? 1 : 0 }); },
  on_q({ k, d, hot }) {
    const Q = QUESTS[k], q = (this.q = { k, d, t: Q.time, hot: !!hot });
    this.qbox?.remove(); this.qbox = null;
    this.offer = null; this.guide = null;
    this.giver?.n.play('idle');
    this.stationTags?.();
    Q.begin(this, q);
    big(`${Q.ico} ${Q.name(this)}`, 'start!', 1.5, '#ffc94d'); A.play('quest');
    this.after(1.7, () => this.q === q && radio('Elf Zadaniowy', Q.txt(this), { t: 6, quiet: true }));
  },
  qtick(dt) {
    const q = this.q;
    if (!q) return;
    const Q = QUESTS[q.k];
    if (q.over) { Q.tick?.(this, q, dt); if (this.t > q.endT) { Q.end?.(this, q); this.q = null; } return; }
    if (this.g.net.host) {
      if (!this.reading) q.t -= dt;
      Q.host?.(this, q, dt);
      if (!q.over && q.t <= 0) this.qfinish(false);
    }
    Q.tick?.(this, q, dt);
  },
  /** host: koniec zadania */
  qfinish(ok) { const q = this.q; if (q && !q.over) this.cast('qend', { ok }); },
  on_qend({ ok, quiet }) {
    const q = this.q;
    if (!q || q.over) return;
    const Q = QUESTS[q.k];
    q.over = true; q.endT = quiet ? 0 : this.t + (ok ? 2.2 : 0.7);
    if (quiet) return;
    if (ok) {
      const pay = this.qpay(Q, q.hot), was = this.quests();
      bag.quests++; save(); earn(pay); this.g.sendWho();
      A.play('win'); big('Wygrana!', `+${pay} monet`, 2, '#5fd08a');
      for (const p of this.pl) this.g.parts.confetti(p.x, (p.y || 0) + 2, p.z, 22, 4);
      this.coins?.burst(this.my.x, (this.my.y || 0) + 1.6, this.my.z, 10, 0);
      this.unlocked?.(was, Math.max(was + 1, bag.quests));
    } else { A.play('lose'); big('Nie tym razem', 'spróbujcie jeszcze raz', 1.8, '#ff8095'); }
    if (this.g.net.host) this.after(ok ? 5 : 3.5, () => this.newOffer());
  },
  rq_qa(d, p) { const q = this.q; if (q && !q.over) QUESTS[q.k].rq?.(this, q, d, p); },
  on_qe(d) { const q = this.q; if (q && !q.over) QUESTS[q.k].ev?.(this, q, d); },
  qhook(name, ...a) { const q = this.q; if (q && !q.over) QUESTS[q.k][name]?.(this, q, ...a); },
  /** przycisk zadania; low = takie, ktore ustepuja drzwiom i skuterowi */
  qctx(low) { const q = this.q; if (!q || q.over) return null; const Q = QUESTS[q.k]; return !!Q.ctxLow === !!low ? Q.ctx?.(this, q) || null : null; },
  qpack() { const q = this.q; return q && !q.over ? [+q.t.toFixed(1), ...(QUESTS[q.k].pack?.(q) || [])] : null; },
  qunpack(a) { const q = this.q; if (!q || q.over || !a) return; q.t = a[0]; QUESTS[q.k].unpack?.(this, q, a.slice(1)); },
  qsolid() { const q = this.q; return q && !q.over ? QUESTS[q.k].solid?.(q) : null; },
  qway() { const q = this.q; return q && !q.over ? QUESTS[q.k].way?.(this, q) || null : null; },
  qhud() { const q = this.q; if (!q || q.over) return null; const Q = QUESTS[q.k]; return { name: Q.name(this), t: q.t, text: Q.hud?.(this, q) || '', prog: Q.prog?.(q) }; },
};
