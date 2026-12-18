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
/** pizza na skuterze: ile adresow, ile czasu i jak dlugo pizza trzyma cieplo na danym poziomie */
const PZ = { n: (l) => Math.min(6, 3 + ((l - 1) >> 1)), T: (l) => 40 + PZ.n(l) * Math.max(19, 28 - l), warm: (l) => Math.max(24, 44 - l * 2) };
const PIZZE = ['Margherita', 'Capricciosa', 'Quattro Formaggi', 'Diavola', 'Prosciutto', 'Funghi', 'Marinara', 'Hawajska (ciii…)'];
const GRAZIE = ['Grazie mille!', 'Mamma mia, jeszcze ciepła!', 'Bravissimi! Reszty nie trzeba.', 'Najszybsza pizza na wybrzeżu!', 'Che bella! Dziękuję!', 'Pachnie jak u nonny!', 'Grazie! Wesołych Świąt!'];
const BOXG = new THREE.BoxGeometry(0.52, 0.09, 0.52), BOXC = new THREE.MeshLambertMaterial({ color: 0xfff1de }), BOXM = [BOXC, BOXC, new THREE.MeshLambertMaterial({ color: 0xd5263a }), BOXC, BOXC, BOXC];
const LEMG = new THREE.IcosahedronGeometry(0.2, 1).scale(0.86, 1, 0.86), LEMM = new THREE.MeshLambertMaterial({ color: 0xffe14d, emissive: 0x6a5200, flatShading: true });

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
    txt: (s) => (s.g.solo ? 'Wsiadaj i zalicz wszystkie bramki, zanim skończy się czas.' : s.split ? 'Bramki liczą się tylko wtedy, gdy jedziecie we dwoje. Jedno dodaje gazu i hamuje, drugie skręca. Zgrajcie się!' : 'Bramki liczą się tylko wtedy, gdy jedziecie we dwoje. Jedno kieruje, drugie trzyma się mocno i macha laską!'),
    make(s) {
      if (s.track) return s.track();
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
      const c = q.d.cp[q.n], y = s.groundY(c[0], c[1]);
      s.g.parts.confetti(c[0], y + 1.6, c[1], 16, 4); A.play('gate', q.n); s.coins.burst(c[0], y + 1.2, c[1], 2);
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
    make(s) { const [a] = s.photoSpots ? [any(s.photoSpots)] : s.floorSpots(1, { clear: 2.6, far: 7, rmin: 9, rmax: 17 }); return { emo: any(s.g.solo ? ['serce', 'hura', 'taniec', 'hej', 'piruet'] : ['serce', 'hura', 'taniec', 'tul', 'piatka', 'buziak', 'floss']), at: (a || [0, 11]).map(f1) }; },
    begin(s, q) { q.em = [-99, -99]; q.mk = ring(s, 2.3, 0xff6fa8, ...q.d.at); },
    emoted(s, q, p, k, close) {
      if (!s.g.net.host || q.shot || k !== q.d.emo) return;
      const [x, z] = q.d.at, pl = s.pl[p];
      if (Math.hypot(pl.x - x, pl.z - z) > 2.6) return;
      q.em[p] = s.t;
      if (close) q.em[1 - p] = s.t;
      if (s.g.solo || Math.abs(q.em[0] - q.em[1]) < 4) { q.shot = true; q.t = Math.max(q.t, 3.5); s.cast('qe', { e: 'snap' }); s.after(2.7, () => s.q === q && s.qfinish(true)); }
    },
    ev(s, q) { q.shot = true; q.mk.visible = false; s.snap(s.shotDir?.(q.d.at) || q.d.at); },
    tick(s, q) { q.mk.tick(s.t); },
    way: (s, q) => (q.shot ? null : [q.d.at, 'Fotograf']),
    hud: (s, q) => `Emotka: ${EMO[q.d.emo].i} ${EMO[q.d.emo].n}` + (s.g.solo ? '' : ' · oboje, w kole'),
    end(s, q) { drop(q.mk); },
  },

  // ---------------------------------------------------------------- jedno widzi X, drugie ma lopate
  skarb: {
    name: () => 'Mapa skarbów', time: 120, coins: 40, ctxLow: true,
    txt: (s) => (s.g.solo ? 'Trzy skarby pod ziemią. Kop i patrz: zimno, ciepło, gorąco!' : 'Jedno widzi czerwony X, ale nie ma łopaty. Drugie ma łopatę, ale nie widzi nic. Prowadźcie się! Po każdym skarbie zamiana.'),
    make(s) { const sp = (s.digSpots?.() || s.floorSpots(3, { clear: 1.3, apart: 9, far: 8 })).map((p) => p.map(f1)); while (sp.length < 3) sp.push([sp.length * 6 - 6, 11]); return { sp, nav: (Math.random() * 2) | 0 }; },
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
        P.confetti(c.position.x, y + 1.2, c.position.z, 26, 4.5); A.play('perfect'); A.play('kasa');
        s.coins.burst(c.position.x, y + 1.1, c.position.z, 6);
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

  // ---------------------------------------------------------------- wybrzeze: pizza na skuterze pod adresy z zamowien
  pizza: {
    where: 'coast', name: () => 'Pizza na skuterze', time: 121, coins: (s) => 24 + 4 * Math.min(10, s.pizzaLvl()),
    timeOf: (s) => PZ.T(s.pizzaLvl()),
    info: (s) => { const l = s.pizzaLvl(); return `Poziom ${l} · adresy: ${PZ.n(l)} · `; },
    txt: (s) => (s.g.solo ? 'Wsiadaj na skuter i rozwieź pizze pod adresy z zamówień. Zatrzymaj się pod domem i naciśnij „Podaj”. Im cieplejsza pizza, tym większy napiwek!' : 'Rozwieźcie pizze pod adresy z zamówień. We dwoje na skuterze jedno dodaje gazu i hamuje, a drugie skręca. Ciepła pizza to większy napiwek!'),
    make(s) {
      const lvl = s.pizzaLvl(), n = PZ.n(lvl), L = s.addr, pool = L.map((a, i) => i).filter((i) => L[i].lv <= lvl), stops = [];
      // kolejne adresy nie leza obok siebie: jest po co jechac
      for (let t = 0; t < 200 && stops.length < n && pool.length; t++) {
        const k = (Math.random() * pool.length) | 0, a = L[pool[k]], last = stops.length ? L[stops.at(-1)[0]] : { x: s.veh.home[0], z: s.veh.home[1] };
        if (t < 150 && Math.hypot(a.x - last.x, a.z - last.z) < 22) continue;
        stops.push([pool.splice(k, 1)[0], (Math.random() * PIZZE.length) | 0]);
      }
      return { lvl, T: PZ.T(lvl), stops };
    },
    begin(s, q) {
      const v = s.veh, N = q.d.stops.length;
      Object.assign(q, { n: 0, heat: 1, tips: 0 });
      // skuter czeka pod pizzeria, chyba ze ktos na nim wlasnie siedzi
      if (v.drv < 0 && v.pas < 0) { [v.x, v.z, v.r] = v.home; v.tx = undefined; v.v = 0; }
      q.mk = ring(s, 2.6, 0xff8a4a);
      q.bag = new THREE.Group();
      for (let i = 0; i < N; i++) { const b = new THREE.Mesh(BOXG, BOXM); b.position.y = i * 0.1; b.rotation.y = (i % 3) * 0.12; q.bag.add(b); }
      q.bag.position.set(0, 0.86, -1.16); v.tilt.add(q.bag);
      this.place(s, q);
      s.after(3.3, () => { const st = q.d.stops[q.n]; if (s.q === q && !q.over && st) big(s.addr[st[0]].name, `${PIZZE[st[1]]} · 1 z ${N}`, 1.7, '#ffc94d'); });
    },
    place(s, q) { const a = s.addr[q.d.stops[q.n][0]]; move(s, q.mk, a.x, a.z); q.bag.children.forEach((b, i) => (b.visible = i < q.d.stops.length - q.n)); },
    /** k > 1: host patrzy lagodniej, bo pozycje skutera z drugiego telefonu zna z malym opoznieniem */
    near(s, q, k = 1) { const v = s.veh, a = s.addr[q.d.stops[q.n]?.[0]]; return !!a && Math.hypot(v.x - a.x, v.z - a.z) < 4.6 * k && Math.abs(v.v) < 3.2 * k; },
    host(s, q, dt) { if (!s.reading) q.heat = Math.max(0, q.heat - dt / PZ.warm(q.d.lvl)); },
    rq(s, q, d, p) {
      if (d.a !== 'give' || q.n >= q.d.stops.length || s.pl[p]?.ride === undefined || !this.near(s, q, 1.4)) return;
      const duo = !s.g.solo && s.veh.drv >= 0 && s.veh.pas >= 0;
      s.cast('qe', { e: 'ok', n: q.n + 1, tip: 2 + Math.round(q.heat * (4 + q.d.lvl * 0.5)) + (duo ? 2 : 0), duo: duo ? 1 : 0 });
    },
    ev(s, q, d) {
      if (d.e !== 'ok' || d.n !== q.n + 1) return;
      const a = s.addr[q.d.stops[q.n][0]], y = s.groundY(a.x, a.z), N = q.d.stops.length;
      q.n = d.n; q.heat = 1; q.tips += d.tip;
      s.knock?.(a, any(GRAZIE));
      s.g.parts.confetti(a.x, y + 1.6, a.z, 18, 4); A.play('ding'); A.play('perfect'); A.buzz(20);
      s.coins.burst(a.x, y + 1.3, a.z, d.tip);
      float(s, `+${d.tip} napiwku${d.duo ? ' · we dwoje!' : ''}`, a.x, a.z, '#ffc94d', 2.7);
      // ostatnia pizza podana rzutem na tasme tez sie liczy: zegar nie moze juz przegrac tej gry
      if (q.n >= N) { q.mk.visible = false; q.bag.visible = false; if (s.g.net.host) { q.t = Math.max(q.t, 2); s.after(1.2, () => s.q === q && s.qfinish(true)); } return; }
      this.place(s, q);
      const st = q.d.stops[q.n];
      big(s.addr[st[0]].name, `${PIZZE[st[1]]} · ${q.n + 1} z ${N}`, 1.6, '#ffc94d');
    },
    tick(s, q, dt) {
      const v = s.veh;
      q.mk.tick(s.t);
      if (q.n < q.d.stops.length && Math.random() < dt * 6 * q.heat) s.g.parts.emit(v.x - Math.sin(v.r) * 1.15, s.groundY(v.x, v.z) + 1.25, v.z - Math.cos(v.r) * 1.15, { vy: 0.9, size: 0.13, grow: 0.5, life: 0.6, color: 0xfff1e3, a: 0.4 });
    },
    pack: (q) => [f2(q.heat)],
    unpack(s, q, a) { q.heat = a[0]; },
    ctx(s, q) { return s.my.ride !== undefined && this.near(s, q) ? { icon: 'pizza', label: 'Podaj', hot: true, fn: () => s.ask('qa', { a: 'give' }) } : null; },
    way(s, q) { const v = s.veh, st = q.d.stops[q.n]; if (!st) return null; const a = s.addr[st[0]]; return s.my.ride === undefined ? [[v.x, v.z], 'Skuter'] : [[a.x, a.z], a.name]; },
    hud(s, q) { const st = q.d.stops[q.n], N = q.d.stops.length; return st ? `${q.n + 1} / ${N} · ${PIZZE[st[1]]} → ${s.addr[st[0]].name}` + (s.my.ride === undefined ? ' · wsiadaj!' : '') : `Rozwiezione! Napiwki: ${q.tips}`; },
    prog: (q) => q.heat,
    won(s, q) { if (q.d.lvl >= (bag.pizza || 1)) { bag.pizza = q.d.lvl + 1; s.after(2.7, () => !s.dead && big(`Pizza: poziom ${bag.pizza}`, 'więcej adresów, większe napiwki', 2, '#ff9dc4')); } },
    end(s, q) { drop(q.mk, q.bag); },
  },

  // ---------------------------------------------------------------- wybrzeze: jedno trzesie drzewkami, drugie lapie cytryny pod gorka
  cytryny: {
    where: 'coast', name: () => 'Cytrynowy deszcz', time: 95, coins: 32,
    txt: (s) => (s.g.solo ? 'Stuknij laską w drzewko cytrynowe i łap cytryny, zanim stoczą się na ulicę!' : 'Jedno stuka laską w drzewka na górze gaju, drugie łapie cytryny na dole, zanim stoczą się na ulicę. Zamieniajcie się!'),
    make: (s) => ({ need: s.g.solo ? 10 : 16 }),
    begin(s, q) {
      q.n = 0; q.lost = 0;
      q.lem = Array.from({ length: 14 }, () => { const m = new THREE.Mesh(LEMG, LEMM); m.visible = false; s.scene.add(m); return { m, on: false, x: 0, z: 0, tx: 0, tz: 0, vx: 0, vz: 0 }; });
      q.mk = ring(s, 2.2, 0xffe14d, ...s.groveAt);
    },
    struck(s, q, p, reach) {
      const ids = [];
      s.grove.forEach((t, i) => { const dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz); if (d < reach + 0.9 && (d < 1.2 || Math.abs(wrapPi(Math.atan2(dx, dz) - p.r)) < 1.3)) ids.push(i); });
      if (ids.length) s.ask('qa', { a: 'shake', i: ids });
    },
    rq(s, q, d) {
      if (d.a !== 'shake') return;
      for (const i of d.i) {
        const t = s.grove[i];
        if (!t || (t.cd || 0) > s.t) continue;
        t.cd = s.t + 2.2;
        const free = q.lem.map((l, k) => (l.on ? -1 : k)).filter((k) => k >= 0).slice(0, s.g.solo ? 2 : 3);
        if (free.length) s.cast('qe', { e: 'drop', i, l: free.map((k) => [k, f2((Math.random() - 0.5) * 2.4), f2(1 + Math.random() * 1.2)]) });
      }
    },
    host(s, q, dt) {
      const [x0, x1, zEnd] = s.groveBox, sp = s.g.solo ? 2.6 : 3.6;
      q.lem.forEach((l, k) => {
        if (!l.on) return;
        l.vz = Math.min(sp, l.vz + 3 * dt);
        l.x += l.vx * dt; l.z += l.vz * dt;
        if (l.x < x0 || l.x > x1) { l.x = clamp(l.x, x0, x1); l.vx *= -1; }
        const c = s.pl.find((p) => onFoot(p) && Math.hypot(p.x - l.x, p.z - l.z) < 1.15);
        if (c) { l.on = false; s.cast('qe', { e: 'got', k, p: c.i, n: q.n + 1 }); } else if (l.z > zEnd) { l.on = false; s.cast('qe', { e: 'splat', k }); }
      });
    },
    ev(s, q, d) {
      const P = s.g.parts;
      if (d.e === 'drop') {
        const t = s.grove[d.i];
        t.wob = 1; A.play('knock'); A.play('pop');
        P.burst(8, t.x, t.y + 2.2, t.z, () => ({ vx: (Math.random() - 0.5) * 3, vy: 1 + Math.random() * 2, vz: (Math.random() - 0.5) * 3, g: 8, color: 0x5f9a3a, size: 0.14, life: 0.6, kind: 2.2 }));
        for (const [k, vx, vz] of d.l) { const l = q.lem[k]; Object.assign(l, { on: true, x: t.x, z: t.z + 0.7, tx: t.x, tz: t.z + 0.7, vx, vz }); l.m.visible = true; }
      } else if (d.e === 'got') {
        const l = q.lem[d.k], p = s.pl[d.p];
        l.on = false; l.m.visible = false; q.n = d.n;
        A.play('pick'); P.sparkle(l.x, s.groundY(l.x, l.z) + 0.6, l.z, 6, 0xffe14d);
        float(s, `${q.n} / ${q.d.need}`, p.x, p.z, '#ffe14d', 2.3);
        if (q.n >= q.d.need && s.g.net.host) s.qfinish(true);
      } else if (d.e === 'splat') {
        const l = q.lem[d.k];
        l.on = false; l.m.visible = false; q.lost++;
        P.poof(l.x, s.groundY(l.x, l.z), l.z, 0xffe14d);
        if (s.dist(s.my, l.x, l.z) < 14) A.play('thump', 0.3);
      }
    },
    tick(s, q, dt) {
      const host = s.g.net.host;
      for (const l of q.lem) {
        if (!l.on) continue;
        if (!host) { l.x = damp(l.x, l.tx, 10, dt); l.z = damp(l.z, l.tz, 10, dt); }
        l.m.position.set(l.x, s.groundY(l.x, l.z) + 0.2, l.z);
        l.m.rotation.x += dt * 7; l.m.rotation.z += dt * 2;
      }
      q.mk.tick(s.t);
    },
    pack: (q) => q.lem.map((l) => (l.on ? [f1(l.x), f1(l.z)] : 0)),
    unpack(s, q, a) { a.forEach((v, i) => { if (v && q.lem[i]) [q.lem[i].tx, q.lem[i].tz] = v; }); },
    way(s, q) { const l = q.lem.filter((x) => x.on).sort((a, b) => s.dist(s.my, a.x, a.z) - s.dist(s.my, b.x, b.z))[0]; return l ? [[l.x, l.z], 'Cytryna'] : [s.groveAt, 'Gaj']; },
    hud: (s, q) => `Cytryny: ${q.n} / ${q.d.need}` + (q.lem.some((l) => l.on) ? ' · łap!' : ' · stuknij drzewko laską'),
    prog: (q) => q.n / q.d.need,
    end(s, q) { drop(q.mk, ...q.lem.map((l) => l.m)); },
  },

  // ---------------------------------------------------------------- wybrzeze: pit stop przy bolidzie Charlesa, cztery kola na czas
  pitstop: {
    where: 'coast', name: () => 'Pit stop', time: 40, coins: 30,
    timeOf: (s) => (s.g.solo ? 40 : 30),
    info: () => (bag.best.pit ? `Rekord: ${bag.best.pit.toFixed(1)} s · ` : ''),
    txt: (s) => (s.g.solo ? 'Cztery koła bolidu do wymiany! Przy każdym trzy ruchy: odkręć, załóż, dokręć. Charles mierzy czas.' : 'Cztery koła bolidu do wymiany! Przy każdym trzy ruchy: odkręć, załóż, dokręć. Podzielcie się kołami, bo Charles mierzy czas.'),
    make: (s) => ({ T: s.g.solo ? 40 : 30 }),
    begin(s, q) {
      q.n = 0; q.cd = [0, 0];
      q.w = s.pit.map(([x, z]) => {
        const m = ring(s, 0.66, 0xd5263a, x, z), t = prop('tyres'), c = s.pitAt, k = 0.8;
        m.arrow.visible = false;
        t.scale.setScalar(0.62); t.position.set(c[0] + (x - c[0]) * k, s.groundY(x, z) + 0.24, c[1] + (z - c[1]) * k); s.scene.add(t);
        return { x, z, n: 0, m, t };
      });
      s.say?.('Box, box! Cztery koła, czas start!', 2.4);
    },
    /** kolo, przy ktorym stoi gracz i ktore jeszcze nie jest gotowe */
    at(s, q, p) { return q.w.findIndex((w) => w.n < 3 && Math.hypot(p.x - w.x, p.z - w.z) < 1.35); },
    rq(s, q, d, p) {
      const pl = s.pl[p], w = q.w[d.i];
      if (d.a !== 'w' || !w || w.n >= 3 || !onFoot(pl) || q.cd[p] > s.t || Math.hypot(pl.x - w.x, pl.z - w.z) > 2.2) return;
      q.cd[p] = s.t + 0.42;
      s.cast('qe', { e: 'w', i: d.i, n: w.n + 1, p, T: q.n === 11 ? f1(q.d.T - q.t) : undefined });
    },
    ev(s, q, d) {
      const w = q.w[d.i], pl = s.pl[d.p], P = s.g.parts, y = s.groundY(w.x, w.z);
      if (d.e !== 'w' || !w || d.n !== w.n + 1) return;
      w.n = d.n; q.n++;
      pl.busy = true; pl.busyAnim = 'place'; pl.r = Math.atan2(s.pitAt[0] - pl.x, s.pitAt[1] - pl.z);
      s.after(0.3, () => { pl.busy = false; });
      if (w.n === 1) { A.play('knock'); w.t.visible = false; P.poof(w.t.position.x, y + 0.4, w.t.position.z, 0x3a3040); }
      else if (w.n === 2) { A.play('pop'); w.t.visible = true; w.t.scale.setScalar(0.3); w.pop = s.t; }
      else { A.play('ding'); A.play('gate', q.n / 3); w.m.visible = false; P.confetti(w.x, y + 1.2, w.z, 12, 3.5); float(s, `${q.w.filter((x) => x.n >= 3).length} / 4`, w.x, w.z, '#5fd08a', 2); }
      if (pl.me) A.buzz(15);
      if (q.n >= 12) { q.res = d.T ?? f1(q.d.T - q.t); if (s.g.net.host) s.qfinish(true); }
    },
    tick(s, q) { for (const w of q.w) { w.m.tick(s.t + w.x); if (w.pop) { const k = Math.min(1, (s.t - w.pop) / 0.25); w.t.scale.setScalar(0.3 + 0.32 * k * (2 - k)); if (k >= 1) w.pop = 0; } } },
    ctx(s, q) {
      const p = s.my, i = onFoot(p) && !p.busy ? this.at(s, q, p) : -1;
      return i < 0 ? null : { icon: 'wrench', label: ['Odkręć', 'Załóż', 'Dokręć'][q.w[i].n], hot: true, fn: () => s.ask('qa', { a: 'w', i }) };
    },
    way(s, q) { const p = s.my, w = q.w.filter((x) => x.n < 3).sort((a, b) => s.dist(p, a.x, a.z) - s.dist(p, b.x, b.z))[0]; return w && s.dist(p, w.x, w.z) > 1.3 ? [[w.x, w.z], 'Koło'] : null; },
    hud: (s, q) => `Koła: ${q.w.filter((w) => w.n >= 3).length} / 4 · ${(q.res ?? q.d.T - q.t).toFixed(1)} s` + (s.g.solo ? '' : ' · podzielcie się!'),
    prog: (q) => q.n / 12,
    won(s, q) {
      const t = q.res ?? 99, best = bag.best.pit, rec = !(best <= t), fast = s.g.solo ? 17 : 11;
      if (rec) bag.best.pit = t;
      s.after(2.5, () => !s.dead && big(`Pit stop: ${t.toFixed(1)} s`, rec ? 'nowy rekord!' : `rekord: ${best.toFixed(1)} s`, 2.2, '#ff9dc4'));
      s.pitSay?.(t < fast ? 0 : t < fast + 7 ? 1 : 2);
    },
    end(s, q) { drop(...q.w.flatMap((w) => [w.m, w.t])); },
  },
};

const META = {
  kurier: ['🎁', 'Parząca paczka: podawajcie ją sobie w biegu'], jamnik: ['🐶', 'Złapcie jamnika, zachodząc go z dwóch stron'], kula: ['⚪', 'Wielka kula rusza tylko pchana razem'], swiatla: ['💡', 'Dwie płyty, na które trzeba stanąć naraz'],
  balwany: ['⛄', 'Brońcie placu przed złymi bałwanami'], wyscig: ['🏁', 'Bramki na skuterze, tylko we dwoje'], zdjecie: ['📸', 'Ta sama emotka i zdjęcie do albumu'], skarb: ['🗺️', 'Jedno widzi X, drugie ma łopatę'],
  pizza: ['🍕', 'Pizza pod adresy: jedno gaz, drugie skręt'], cytryny: ['🍋', 'Trzęś drzewkami i łap cytryny pod górką'], pitstop: ['🏎️', 'Cztery koła bolidu na czas'],
};
for (const [k, [ico, short]] of Object.entries(META)) Object.assign(QUESTS[k], { ico, short });
/** miesza sie do sceny miasteczka: kazda mini gra ma swoje stanowisko, a jedna jest polecana i placi wiecej */
export const questMixin = {
  initQuests() { this.q = null; this.offer = null; this.qlast = []; },
  /** host: nastepna polecana gra sposrod tych, ktore maja tu swoje kola (bez powtorek z ostatnich) */
  newOffer() {
    if (!this.g.net.host || this.q || this.dead || !this.stations?.length) return;
    const all = this.stations.map((s) => s.k), pool = all.filter((k) => !this.qlast.includes(k)), k = any(pool.length ? pool : all);
    this.qlast = [...this.qlast, k].slice(-Math.max(1, Math.min(3, all.length - 2)));
    this.cast('offer', { k });
  },
  on_offer({ k }) { this.offer = k; if (this.t > 4) A.play('ding'); this.giver?.n.play('wave'); this.stationTags?.(); },
  qpay(Q, hot) { return Math.round(((typeof Q.coins === 'function' ? Q.coins(this) : Q.coins) + Math.min(30, bag.quests * 2)) * (hot ? 1.5 : 1)); },
  /** okienko przy stanowisku: co to za gra i czy gramy */
  offerBox(k = this.offer) {
    if (this.qbox || this.q || !QUESTS[k]) return;
    const Q = QUESTS[k], hot = k === this.offer, close = () => { this.qbox?.remove(); this.qbox = null; };
    this.qbox = el('div.banner.game', null, el('h3', null, `${Q.ico} ${Q.name(this)}`), el('p', null, Q.txt(this)), el('p.pay', null, `${Q.info?.(this) || ''}Czas: ${Q.timeOf?.(this) ?? Q.time} s · nagroda: `, el('b', null, `${this.qpay(Q, hot)} monet`), hot ? ' ★ polecana' : ''),
      el('div.row', null, button('btn', this.g.solo ? 'Gram!' : 'Gramy!', () => { close(); this.ask('qstart', { k }); }), button('btn.alt', 'Później', close)));
    add(this.qbox);
  },
  rq_qstart({ k } = {}) { if (this.q || !QUESTS[k]) return; this.cast('q', { k, d: QUESTS[k].make(this), hot: k === this.offer ? 1 : 0 }); },
  on_q({ k, d, hot }) {
    const Q = QUESTS[k], q = (this.q = { k, d, t: d.T || Q.time, hot: !!hot });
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
      bag.quests++; Q.won?.(this, q); save(); earn(pay); this.g.sendWho();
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
