// Krainy: kolory nieba, ziemi i swiatla, drzewa, to co mozna rozbic i mieszkancy. Wspolne dla miasteczek i lotu.
import { tinted, stdLit } from './assets.js';

const mat = (o) => (o ? tinted(o) : stdLit);
export const BIOME = {
  zima: {
    name: 'Zimowa dolina',
    sky: { low: [0.205, 0.235, 0.47], high: [0.055, 0.075, 0.205], hor: [0.5, 0.33, 0.52], aur: 0.55, stars: 1 },
    fog: 0x4a4a86, hemi: [0xc3ccff, 0x7a6a9e, 1.95], sun: [0xffe3c4, 1.9], back: [0xff9ec4, 0.9],
    ground: ['#e9eeff', '#cfdaf7', '#f7f9ff'], path: '#c2cdee', hill: [0xe9eeff, 0xb9c8ee], water: [0x8fb4e6, 0xdcebff],
    mat: mat(), trees: ['pine1', 'pine2'], bush: 'zaspa', snow: { n: 620, size: 0.075, speed: 1, color: 0xffffff, a: 0.9 }, snowy: true, dust: 0xffffff,
    brk: ['skrzynia', 'beczka', 'zaspa', 'snowman', 'gift1', 'zaspa'], folk: ['piekarz', 'mala', 'mechanik', 'cukierniczka'], music: 'town', lamp: 0xffc56b,
  },
  toskania: {
    name: 'Toskania',
    sky: { low: [0.62, 0.36, 0.42], high: [0.13, 0.13, 0.36], hor: [1.0, 0.62, 0.34], aur: 0, stars: 0.45 },
    fog: 0x9a6a78, hemi: [0xffd9c0, 0x8a7a4e, 2.0], sun: [0xffc48a, 2.3], back: [0xff8fa0, 0.8],
    ground: ['#c9b46a', '#b39c52', '#dcc987'], path: '#e3cfa2', hill: [0xb7b060, 0x7f9a4a], water: [0x6fb7c8, 0xbfe6ea],
    mat: mat({ snow: 'D9825B', snow2: 'B5573F', pine: '5F7F3A', pine2: '47632E', wallA: 'F0D9A8', wallC: 'F2C48A', stone: 'C9B79A', stone2: '9C8A72' }),
    trees: ['cyprys', 'cyprys', 'pine2'], bush: 'beczka', snow: { n: 160, size: 0.07, speed: -0.12, color: 0xffe08a, a: 0.8 }, snowy: false, dust: 0xe3cfa2,
    brk: ['beczka', 'skrzynia', 'beczka', 'tyres', 'skrzynia', 'gift1'], folk: ['ogrodniczka', 'piekarz', 'urwis', 'mechanik'], music: 'toskania', lamp: 0xffb45a,
  },
  riwiera: {
    name: 'Riwiera',
    sky: { low: [0.96, 0.56, 0.42], high: [0.15, 0.19, 0.48], hor: [1.0, 0.7, 0.4], aur: 0, stars: 0.35 },
    fog: 0xd6a08c, hemi: [0xffe2c8, 0x80708a, 2.15], sun: [0xffc08a, 2.5], back: [0xff9db8, 0.95],
    ground: ['#e2c88e', '#3fa9c8', '#f3e2b4'], path: '#e9d9b4', hill: [0x8fa860, 0x5f7f4a], water: [0x3fa9c8, 0x9fe0e8],
    mat: mat({ snow: 'D9825B', snow2: 'B5573F', pine: '5F8F3A', pine2: '3F6B2E', wallA: 'F4DDB0', wallC: 'F6C89A', stone: 'D6C6AA', stone2: 'A8957A' }),
    trees: ['cyprys', 'cyprys', 'pine2'], bush: 'beczka', snow: { n: 110, size: 0.06, speed: -0.1, color: 0xffe9b0, a: 0.7 }, snowy: false, dust: 0xe9d9b4,
    brk: ['beczka', 'skrzynia', 'beczka', 'skrzynia', 'gift1', 'tyres'], folk: ['rybak', 'signora', 'bambina', 'turysta'], music: 'riwiera', lamp: 0xffc070,
  },
  cukier: {
    name: 'Kraina cukru',
    sky: { low: [0.6, 0.3, 0.55], high: [0.2, 0.1, 0.34], hor: [1.0, 0.6, 0.72], aur: 0.9, stars: 0.9, aurA: [1.0, 0.45, 0.7], aurB: [0.6, 0.9, 1.0] },
    fog: 0xa85c96, hemi: [0xffd6f0, 0xb06a9a, 2.05], sun: [0xfff0d6, 1.8], back: [0xff7fc0, 1.1],
    ground: ['#ffd9e8', '#ffc2d9', '#fff1f6'], path: '#fff6ec', hill: [0xffc2d9, 0xf59ac0], water: [0xff9dc4, 0xffe3ee],
    mat: mat({ snow: 'FFF6EC', snow2: 'FFC2D6', pine: 'FF8FB6', pine2: 'E0417F', bark: 'FFF6EC', stone: 'FFC2D6', stone2: 'FF8FB6' }),
    trees: ['lizak', 'lizak2', 'lizak'], bush: 'zelek', snow: { n: 380, size: 0.085, speed: 0.6, color: 0xffd6e6, a: 0.9 }, snowy: true, dust: 0xffd6e6,
    brk: ['zelek', 'lizak2', 'zelek', 'gift1', 'lizak2', 'skrzynia'], folk: ['cukierniczka', 'mala', 'urwis', 'piekarz'], music: 'cukier', lamp: 0xff9dc4,
  },
  lod: {
    name: 'Lodowa kraina',
    sky: { low: [0.1, 0.26, 0.42], high: [0.02, 0.05, 0.16], hor: [0.3, 0.6, 0.72], aur: 1.3, stars: 1.3, aurA: [0.2, 0.95, 0.6], aurB: [0.4, 0.5, 1.0] },
    fog: 0x2c5a86, hemi: [0xbfe6ff, 0x4a6a9e, 1.9], sun: [0xdcefff, 1.7], back: [0x7fe0d0, 0.9],
    ground: ['#dcecff', '#bcd9f5', '#f2f9ff'], path: '#a9cdee', hill: [0xdcecff, 0x9cc4ea], water: [0x7fc6e8, 0xe6f6ff],
    mat: mat({ pine: '5FA9CF', pine2: '356A9C', wallA: '8FD3F0', wallB: 'DCEBFF', wallC: 'BFE0F5', brick: '6C9CCB', brick2: '4E78A8' }),
    trees: ['krysztal', 'pine1', 'pine2'], bush: 'lod', snow: { n: 760, size: 0.07, speed: 1.5, color: 0xe6f6ff, a: 0.9 }, snowy: true, dust: 0xe6f6ff,
    brk: ['lod', 'krysztal', 'lod', 'zaspa', 'snowman', 'krysztal'], folk: ['polarnik', 'urwis', 'mala', 'mechanik'], music: 'lod', lamp: 0x8fd3f0,
  },
};
export const biomeOf = (k) => BIOME[k] || BIOME.zima;
