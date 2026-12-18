// Sakiewka: monety, rzeczy ze sklepu, ulepszenia, album zabawek i postep. Kazdy telefon pamieta swoje.
import * as A from './audio.js';

const KEY = 'sm_sakiewka';
const DEF = { c: 40, own: {}, eq: { h: null, b: null, w: 'w_laska', s: 'roz' }, up: {}, toys: {}, night: 1, shift: 1, quests: 0, zdj: [], best: {}, pizza: 1 };
export const bag = (() => { try { const d = JSON.parse(localStorage.getItem(KEY)) || {}; return { ...structuredClone(DEF), ...d, eq: { ...DEF.eq, ...d.eq } }; } catch { return structuredClone(DEF); } })();
let late = 0;
export function save() {
  clearTimeout(late);
  late = 0;
  try { localStorage.setItem(KEY, JSON.stringify(bag)); } catch { bag.zdj = bag.zdj.slice(-3); try { localStorage.setItem(KEY, JSON.stringify(bag)); } catch { /* brak miejsca: gramy dalej */ } }
}
const soon = () => { if (!late) late = setTimeout(save, 600); };
addEventListener('pagehide', save);

// ---------------------------------------------------------------- monety
const subs = new Set();
export const onCoins = (fn) => { subs.add(fn); return () => subs.delete(fn); };
export function earn(n) { bag.c = Math.max(0, Math.round(bag.c + n)); soon(); for (const f of subs) f(bag.c, n); }
export const owns = (id) => !!FREE[id] || !!bag.own[id];
const FREE = { w_laska: 1, 'sl:roz': 1 };

// ---------------------------------------------------------------- ulepszenia
export const UP = {
  buty: { name: 'Szybkie buty', txt: 'Szybciej chodzisz i biegasz.', max: 4, cost: [60, 130, 240, 400] },
  magnes: { name: 'Magnes na monety', txt: 'Monety same do ciebie lecą, z coraz dalszej odległości.', max: 3, cost: [50, 120, 220] },
  laska: { name: 'Mocna ręka', txt: 'Większy zamach i więcej monet z rozbijania.', max: 4, cost: [70, 150, 260, 420] },
  kapcie: { name: 'Ciche kapcie', txt: 'Mniej hałasu w domach.', max: 3, cost: [80, 170, 300] },
  termos: { name: 'Termos z kakao', txt: 'Dłuższa noc: +10 sekund w każdym domu.', max: 4, cost: [80, 170, 290, 450] },
  rekawice: { name: 'Rękawice mechanika', txt: 'Szersze zielone pole w pit stopach i w fabryce.', max: 3, cost: [70, 150, 270] },
  drs: { name: 'Lepsze skrzydło', txt: 'DRS ładuje się szybciej i dłużej działa.', max: 3, cost: [90, 190, 320] },
  zycie: { name: 'Zapasowa czapka', txt: 'Jedna wpadka więcej w nocnej misji.', max: 2, cost: [200, 420] },
  nitro: { name: 'Nitro do skutera', txt: 'Skuter jeździ szybciej.', max: 3, cost: [70, 160, 280] },
};
export const upLvl = (k) => bag.up[k] || 0;

export const profile = () => ({ wear: { h: bag.eq.h, b: bag.eq.b, w: bag.eq.w }, sl: bag.eq.s, up: { ...bag.up }, night: bag.night, shift: bag.shift, quests: bag.quests, pizza: bag.pizza });

// ---------------------------------------------------------------- zakupy
export function pay(price) {
  if (bag.c < price) { A.play('bad'); return false; }
  earn(-price);
  A.play('kasa');
  return true;
}
