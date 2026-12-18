// Nieskonczone noce: kazdy numer nocy to inna trasa, kraina, utrudnienia i nagrody (te same na obu telefonach).
import { rng } from './assets.js';

export const HOUSES = ['dom3', 'dom1', 'dom2', 'dom4', 'dom5', 'dom6'];
export const MODS = {
  mgla: ['Mgła', 'W locie widać mniej.'], sowy: ['Sowi szczyt', 'Więcej sów i balonów na trasie.'], czujni: ['Lekki sen', 'Domownicy budzą się częściej.'],
  skrzypi: ['Stara podłoga', 'Każdy hałas liczy się mocniej.'], zloto: ['Złota noc', 'Podwójne monety!'], wiatr: ['Wichura', 'Wiatr znosi sanie.'], sprint: ['Sprint', 'Mniej czasu, ale więcej monet.'],
};
const cache = new Map();
export function levelOf(n) {
  n = Math.max(1, n | 0);
  if (cache.has(n)) return cache.get(n);
  const R = rng(n * 7919 + 13), len = n < 3 ? 1 : n < 7 ? 2 : 3, k = Math.min(1, (n - 1) / 14);
  const pool = HOUSES.map((h, i) => HOUSES[(i + n - 1) % 6]), route = [pool[0]];
  while (route.length < len) { const h = pool[1 + ((R() * 5) | 0)]; if (!route.includes(h)) route.push(h); }
  const biome = ['zima', 'toskania', 'cukier', 'lod'][(n - 1) % 4];
  const names = Object.keys(MODS), mods = [];
  for (let i = 0; i < (n < 3 ? 0 : n < 8 ? 1 : 2); i++) { const m = names[(R() * names.length) | 0]; if (!mods.includes(m)) mods.push(m); }
  const has = (m) => mods.includes(m);
  const d = {
    name: 'Noc ' + n, lvl: n, biome, mods, route,
    list: Math.min(9, 4 + Math.floor(n / 2)), split: n >= 2, depot: Math.max(110, 176 - n * 4),
    time: Math.round((205 - 90 * k) * (has('sprint') ? 0.8 : 1)), gifts: n < 2 ? 4 : n < 6 ? 5 : n < 12 ? 6 : 7, lives: 3,
    every: [44 - 28 * k, 60 - 34 * k].map((v) => v * (has('czujni') ? 0.7 : 1)), noise: (0.7 + 0.6 * k) * (has('skrzypi') ? 1.3 : 1), dog: n >= 2, look: n < 4 ? 1 : n < 10 ? 2 : 3,
    obst: (0.5 + 0.6 * k) * (has('sowy') ? 1.45 : 1), band: k < 0.25 ? 'easy' : k < 0.65 ? 'mid' : 'hard',
    coin: (1 + n * 0.08) * (has('zloto') ? 2 : 1) * (has('sprint') ? 1.4 : 1), fog: has('mgla') ? 0.55 : 1, wind: has('wiatr') ? 1 : 0,
  };
  cache.set(n, d);
  return d;
}
export const BIOME_NAME = { zima: 'Zimowa dolina', toskania: 'Toskania', cukier: 'Kraina cukru', lod: 'Lodowa kraina' };
