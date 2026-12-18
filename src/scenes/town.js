// Miasteczka: otwarte mapy z domami, sklepem, skuterem, mieszkancami i zadaniami od elfa.
import * as THREE from 'three';
import * as A from '../audio.js';
import { V3, prop, geo, instanced, clamp, damp, wrapPi, rng, glowAt, blob, warmRoom } from '../assets.js';
import { Npc } from '../character.js';
import { Snow, skyDome, marker } from '../fx.js';
import { onKey, readStick, readLook, readLookV, lookZone } from '../input.js';
import { RoomScene } from './base.js';
import { add, el, actButton, button, seg, radio, big, ICON, Way, fmt, dec } from '../ui.js';
import { EMO } from '../emotki.js';
import { hide } from '../listy.js';
import { biomeOf } from '../biomy.js';
import { bag, save, upLvl } from '../profil.js';
import { purse } from '../sklep.js';
import { levelOf, MODS, BIOME_NAME } from '../poziomy.js';
import { newStats, makeSleigh, paintOf } from './lobby.js';
import { META } from './house.js';
import { questMixin, QUESTS } from '../questy.js';

const PI = Math.PI, S = 1.7, Z0 = { x: 0, y: 0, m: 0 };
/** co wisi nad stanowiskiem mini gry i jakim kolorem swieci kolo */
const STN = { kurier: ['gift2', 0xff6fa8], jamnik: ['bone', 0xffc94d], kula: ['snowman', 0x8fd3f0], swiatla: ['krysztal', 0xffe08a], balwany: ['zly', 0xff8095], wyscig: ['tyres', 0x5fd08a], zdjecie: ['star', 0xff9dc4], skarb: ['skrzynia', 0xffb35c], pizza: ['pizza', 0xff8a4a], cytryny: [null, 0xffe14d], pitstop: ['bolid', 0xd5263a] };
const LAND = {
  miasto: ['<path d="M16 3l6 8h-3l6 8h-4l6 8H5l6-8H7l6-8h-3z" fill="currentColor" stroke="none"/>', [27, 83], [15, 68]],
  riwiera: ['<circle cx="16" cy="10.500" r="5.500" fill="currentColor" stroke="none"/><path d="M3 21c3-3 6-3 9 0s6 3 9 0 6-3 8-1M3 27.500c3-3 6-3 9 0s6 3 9 0 6-3 8-1"/>', [73, 66.25], [32.5, 30]],
  toskania: ['<path d="M11 29V12c0-5 2.500-9 2.500-9S16 7 16 12v17z" fill="currentColor" stroke="none"/><circle cx="23.500" cy="9" r="4.500" fill="currentColor" stroke="none"/><path d="M4 29h24"/>', [27, 49.5], [50, 68]],
  cukier: ['<circle cx="16" cy="11.500" r="8.500"/><path d="M16 11.500c0-3 4-3 4 0 0 5-8 5-8 0 0-6 9-7 11-2M16 20v10"/>', [73, 32.75], [67.5, 30]],
  lod: ['<path d="M16 3l8 10-8 16-8-16z"/><path d="M8 13h16M16 3l-3 10 3 16 3-16z"/>', [27, 16], [85, 68]],
};
/** rysunki na wyspach mapki: [ksztalt, x, y, szerokosc] w procentach wyspy */
const GL = {
  pine: '<path d="M12 2l5 7h-3l5 7h-5v6h-4v-6H5l5-7H7z"/>', house: '<path d="M2 12l10-9 10 9h-3v9H5v-9z"/>', flake: '<path d="M12 2v20M3.300 7l17.400 10M3.300 17l17.400-10" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round"/>',
  boat: '<path d="M13 2l7 13h-7zM11 6v9H5zM2 17h20l-3 5H5z"/>', light: '<path d="M12 1l4 3.500H8zM9 5.500h6V9H9zM9.500 10h5L17 23H7z"/>', cypress: '<path d="M12 1c3 4 4 9 4 13s-2 6-4 6-4-2-4-6 1-9 4-13zM11 19h2v4h-2z"/>',
  tower: '<path d="M7 3h2.500v2h1.500V3h2v2h1.500V3H17v6h-1v13H8V9H7z"/>', sun: '<circle cx="12" cy="12" r="4.500"/><path d="M12 1v4M12 19v4M1 12h4M19 12h4M4.200 4.200l2.800 2.800M17 17l2.800 2.800M4.200 19.800L7 17M17 7l2.800-2.800" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"/>',
  lolly: '<circle cx="12" cy="8" r="6.500"/><path d="M11 14h2v9h-2z"/>', cane: '<path d="M9 22V8.500a4.500 4.500 0 0 1 9 0V11" fill="none" stroke="currentColor" stroke-width="3.400" stroke-linecap="round"/>', heart: '<path d="M12 21C5 15 2.500 12 2.500 8.300A4.800 4.800 0 0 1 12 6.200a4.800 4.800 0 0 1 9.500 2.100C21.500 12 19 15 12 21z"/>',
  gem: '<path d="M12 2l7 9-7 11-7-11z"/>', igloo: '<path d="M2 20a10 10 0 0 1 20 0h-7v-3.500a3 3 0 0 0-6 0V20z"/>', wave: '<path d="M2 9c3-4 6-4 9 0s6 4 9 0M4 17c3-4 6-4 9 0s6 4 9 0" fill="none" stroke="currentColor" stroke-width="2.400" stroke-linecap="round"/>',
};
const ISLE = {
  miasto: [['pine', 4, 40, 17], ['pine', 15, 62, 13], ['house', 95, 46, 16], ['flake', 84, 12, 12]],
  riwiera: [['light', 96, 38, 15], ['boat', 3, 54, 17], ['wave', 88, 92, 16], ['cypress', 14, 14, 12]],
  toskania: [['cypress', 5, 42, 13], ['cypress', 14, 58, 11], ['tower', 95, 44, 15], ['sun', 86, 8, 15]],
  cukier: [['lolly', 5, 42, 15], ['cane', 95, 46, 15], ['heart', 14, 12, 12], ['heart', 86, 90, 10]],
  lod: [['gem', 5, 44, 14], ['igloo', 95, 50, 18], ['flake', 16, 12, 13], ['flake', 88, 12, 10]],
};
const ROSE = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="13" fill="none" stroke="currentColor" stroke-width="1.200" opacity=".55"/><path d="M20 3l3.500 13.500L37 20l-13.500 3.500L20 37l-3.500-13.500L3 20l13.500-3.500z" fill="currentColor" opacity=".5"/><path d="M20 3l3.500 13.500L20 20z" fill="#ff6fa8"/><circle cx="20" cy="20" r="2" fill="#fff1e3"/></svg>';
const SEAW = [[6, 12], [46, 12], [58, 44], [20, 92], [72, 90], [92, 36], [4, 34], [38, 50]].map(([x, y]) => `<path d="M${x} ${y}c1.500-1.800 3-1.800 4.500 0s3 1.800 4.500 0" fill="none" stroke="rgba(160,205,240,.3)" stroke-width=".8" stroke-linecap="round"/>`).join('');
/** droga miedzy krainami na mapce: esy-floresy od miasteczka w gore (telefon pionowo) albo w bok (poziomo) */
const ROAD = 'M 27 83 C 55 92 78 81 73 66.25 S 22 65 27 49.5 S 78 48 73 32.75 S 22 31.5 27 16', ROAD_L = 'M 15 68 C 16 40 27 28 32.5 30 S 44.5 70 50 68 S 62 32 67.5 30 S 80 66 85 68';
const road = (d, cls) => `<g class="${cls}"><path d="${d}" fill="none" stroke="rgba(20,26,56,.55)" stroke-width="5" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#fff1e3" stroke-width="1.400" stroke-dasharray="0.200 3.400" stroke-linecap="round"/></g>`;
const OUCH_FOLK = ['Ała! A to za co?!', 'Ej, ja tu tylko stoję!', 'Ajć! Moja czapka!', 'No wiecie co!', 'Auć! Powiem Mikołajowi!', 'Ałaaa! To nie ja jestem skrzynką!', 'Oj! Laska nie służy do tego!'];
const OUCH_ELF = ['Ała! Tak się nie prosi o zadanie!', 'Auć! Odejmę wam monetę! Żartuję.', 'Ej! Elfy też mają uczucia!', 'Ajć! Mini gry są w kołach, nie we mnie!'];
/** bryly budynkow w jednostkach modelu: w x d sciany, dx = drzwi, f = przod, R = kopiec sniegu, h = wysokosc, ex = dobudowka, r = walec */
export const BLD = {
  sklep: { w: 3.8, d: 2.6, dx: 1.05, R: 3.5, h: 3.4 }, fabryka_dom: { w: 4.6, d: 3, dx: 0, R: 4.1, h: 5.1 }, garaz: { w: 4.4, d: 3, dx: 0.1, R: 4, h: 3.4 },
  piernik: { w: 3.2, d: 2.6, dx: 0.75, R: 3.4, h: 4.3 }, muzeum: { w: 4.2, d: 3, dx: 1.25, R: 3.9, h: 4 }, oranzeria: { w: 4.2, d: 2.9, dx: 1, R: 3.8, h: 3.4 }, pizzeria: { w: 3.4, d: 2.7, dx: 0.85, R: 3.5, h: 4 },
  houseA: { w: 3.2, d: 2.6, dx: 0.75, R: 3.2, h: 4.3 }, houseB: { w: 3, d: 2.8, dx: 0.75, R: 3.5, h: 5.2, ex: [2, -0.25, 1.4, 2.2] }, houseC: { w: 3, d: 2.7, dx: 0.75, R: 3.5, h: 4.9, ex: [1.95, -0.3, 1.1, 1.7] },
  wiatrak: { r: 1.3, dx: -0.25, f: 1.27, R: 2.4, h: 4.7 }, wieza: { r: 1.35, R: 2.2, h: 7.8, s: 1.5 }, igloo: { r: 1.7, f: 2.1, tun: 2.1, R: 2.7, h: 1.9, s: 1.9 }, church: { w: 4.4, d: 5.6, R: 4.6, h: 8.5, s: 1.35 },
  stragan1: { w: 2.2, d: 1, f: 0.6, s: 1.4, h: 2.4 }, stragan2: { w: 2.2, d: 1, f: 0.6, s: 1.4, h: 2.4 }, sanie: { w: 1.5, d: 3.1, s: 1, h: 1.5, side: 1 }, brama: { posts: 2.6, f: 0.2, s: 1.5 },
};
const VEH = { skuter: { s: 2.6, y: 0.58, dz: [-0.13, -0.7], v: 8.2, turn: 2.9, acc: 2.6 }, sanki: { s: 1.7, y: 0.2, dz: [0.35, -0.55], v: 9, turn: 2.1, acc: 2 } };
/** mapy: b = [model, x, z, obrot w cwiartkach, drzwi, argument] */
export const MAPS = {
  miasto: { name: 'Miasteczko Mikołaja', txt: 'Fabryka zabawek, garaż Scuderii i domy przyjaciół.', biome: 'zima', need: 0, R: 33, seed: 11, hub: ['choinka', 1.25, 2.1, 9], veh: ['skuter', -6, 7, 2.4], pond: [-12.5, 17, 5.6],
    b: [['fabryka_dom', -10, -23, 0, 'factory'], ['garaz', 10, -23, 0, 'night'], ['sklep', -24, -8, 1, 'shop'], ['houseC', -24, 8.5, 1, 'visit', 'dom3'], ['houseA', 24, -8, -1, 'visit', 'dom1'], ['houseB', 24, 8.5, -1, 'visit', 'dom2']],
    folk: [[-3.5, -16.5, 0.2], [16.5, 1, -1.6], [14.8, -17.6, -0.5], [-18, -3.5, 1.4]], giver: [4.8, 4.4, -0.8],
    deco: [['lawka', 5.6, -4.6, -0.9, 1.3, 0.8], ['lawka', -5.6, -4.6, 0.9, 1.3, 0.8], ['znak', 3.4, 27, 2.6, 1.2, 0.4], ['stragan1', 10, 12.5, -2.4, 1.3, 1.4], ['ognisko', -7.2, 12.2, 0, 1.3, 0.8, 0xff9a4a], ['skrzynka', -19.4, 10.6, 1.6, 1.2, 0.3], ['skrzynka', 19.6, -4.2, -1.6, 1.2, 0.3], ['sanki', 14, 14, 0.7, 1.4, 0.9]] },
  // wybrzeze ma wlasna scene (coast.js): ulice na zboczu zamiast okraglego placu
  riwiera: { name: 'Riwiera', txt: 'Włoskie wybrzeże: pizza na skuterze, molo z latarnią i ktoś sławny na punkcie widokowym.', biome: 'riwiera', need: 0, R: 60, seed: 71, coast: true },
  toskania: { name: 'Toskania', txt: 'Pizzeria, muzeum bolidów i oranżeria pełna goździków.', biome: 'toskania', need: 2, R: 33, seed: 23, hub: ['fontanna', 1.4, 2.9, 3], veh: ['skuter', -6, 7, 2.4],
    b: [['pizzeria', -10, -23, 0, 'pizza'], ['muzeum', 10, -23, 0, 'visit', 'dom5'], ['oranzeria', -24, 8.5, 1, 'visit', 'dom6'], ['houseB', 24, 8.5, -1, 'visit', 'dom2'], ['stragan1', -22, -8, 1, 'shop'], ['sanie', 10, 22, 1, 'night'], ['wieza', 23, -9, 0]],
    folk: [[-19, 13, 1.2], [-4.5, -17, 0.3], [6, -6, -2.2], [15.5, -17.6, -0.6]], giver: [4.8, 4.4, -0.8],
    deco: [['lawka', 6.4, -5.2, -0.9, 1.3, 0.8], ['lawka', -6.4, -5.2, 0.9, 1.3, 0.8], ['stragan2', 9, 11.5, -2.4, 1.3, 1.4], ['znak', 3.4, 27, 2.6, 1.2, 0.4], ['skrzynka', 19.6, 12, -1.6, 1.2, 0.3]] },
  cukier: { name: 'Kraina cukru', txt: 'Piernikowa cukiernia, wiatrak-mikser i jezioro z lukru.', biome: 'cukier', need: 5, R: 32, seed: 37, hub: ['choinka', 1.15, 2, 8], veh: ['skuter', -6, 7, 2.4], pond: [-13, 15, 5.2],
    b: [['piernik', -10, -22, 0, 'visit', 'dom4'], ['wiatrak', 10, -22, 0, 'factory'], ['stragan2', -21, -7, 1, 'shop'], ['houseA', 23, -8, -1, 'visit', 'dom1'], ['houseC', 23, 8.5, -1, 'visit', 'dom3'], ['sanie', 10, 21, 1, 'night']],
    folk: [[-17, -3.5, 1.4], [16, 0.5, -1.6], [4.5, -16, -0.3], [-4.5, -16, 0.3]], giver: [4.8, 4.4, -0.8],
    deco: [['lizak', 6, -5, 0, 1.5, 0.4], ['lizak', -6, -5, 1, 1.5, 0.4], ['lizak2', 7.5, 9, 0, 1.6, 0.4], ['znak', 3.4, 26, 2.6, 1.2, 0.4], ['lawka', -3, 12, 2.6, 1.3, 0.8]] },
  lod: { name: 'Lodowa kraina', txt: 'Igloo, pingwiny i wielkie zamarznięte jezioro. Ślisko!', biome: 'lod', need: 9, R: 34, seed: 53, hub: ['krysztal', 3.2, 1.7, 4], veh: ['sanki', 6, 6, 2.4], pond: [-13, 13, 11],
    b: [['igloo', -11, -22, 0, 'visit', 'dom1'], ['igloo', 11, -22, 0, 'visit', 'dom4'], ['igloo', 24, 4, -1, 'shop'], ['sanie', 10, 23, 1, 'night'], ['wieza', -24, -8, 0]],
    folk: [[-4.5, -15.5, 0.3], [17, -3, -1.6], [5, -15, -0.3], [15, 13, -2.4]], giver: [4.8, 4.4, -0.8],
    deco: [['pingwin', -6, 4.2, 2.2, 1.3, 0.4], ['pingwin', -4.6, 5.6, 2.6, 1.1, 0.4], ['pingwin', -1.4, 15, -1.6, 1.3, 0.4], ['pingwin', -8, 25.2, 3, 1.2, 0.4], ['pingwin', -24.6, 10, 1.4, 1.3, 0.4], ['znak', 3.4, 28, 2.6, 1.2, 0.4], ['ognisko', 9, -6, 0, 1.3, 0.8, 0xff9a4a]] },
};
export const DOOR = { shop: ['shop', 'Sklep', 'Sklep'], gate: ['map', 'Krainy', 'Inne krainy'], night: ['flag', 'Misja', 'Nocna misja'], factory: ['lever', 'Fabryka', 'Fabryka zabawek'], visit: ['door', 'Wejdź'], pizza: ['cookie', 'Pizza', 'Pizzeria'] };
const FOLK_SAY = {
  piekarz: ['Panettone prosto z pieca. Prawie nieprzypalone!', 'Sekret ciasta? Dużo masła i zero pośpiechu.', 'Jamnik znowu ukradł mi bagietkę.', 'Dla was zawsze największy kawałek.'],
  mechanik: ['Opony zmieniam w 1,8 sekundy. W saniach też.', 'Skuter chodzi jak marzenie. Tylko nie w zaspy!', 'Charles pytał o wasze czasy okrążeń.', 'Dokręciłem wszystko. No, prawie wszystko.'],
  ogrodniczka: ['Goździki lubią, jak się do nich mówi.', 'Te różowe sadziłam specjalnie dla Anitki.', 'W Toskanii nawet zima pachnie.', 'Podlewam, śpiewam i samo rośnie.'],
  cukierniczka: ['Lizaka? Dwa? No dobrze, trzy.', 'Żelki same się nie rozbiją. Śmiało!', 'Lukier jest śliski, uważajcie na zakrętach.', 'Słodkiego nigdy za wiele.'],
  urwis: ['Ścigamy się do bramy? Ja liczę!', 'Widziałem bałwana, który mrugał.', 'Też chcę taką laskę!', 'Jak dorosnę, będę kierowcą sań.'],
  mala: ['Macie piękne czapki!', 'Mój jamnik umie dać głos. I łapę.', 'Zrobicie sobie zdjęcie? Proszę!', 'Wy to się chyba bardzo lubicie.'],
  polarnik: ['Minus trzydzieści. Czyli ciepło.', 'Pingwiny pilnują lodu, a ja pingwinów.', 'Na lodzie hamuje się wcześniej. Dużo wcześniej.', 'Zorza dziś jak na zamówienie.'],
  rybak: ['Morze dziś spokojne jak jamnik po obiedzie.', 'Latarnia świeci nawet w Wigilię. Ktoś musi.', 'Złowiłem buta. Lewego. Szukam prawego.', 'Z molo widać całe miasteczko. Najładniej o zachodzie.'],
  signora: ['Pizza najlepsza prosto z pieca. Jedźcie szybko!', 'Na Via Roma mieszka się najpiękniej, mówię wam.', 'Cytryny z naszego gaju są słodsze od pomarańczy.', 'Ale z was ładna para. Jak z pocztówki!'],
  bambina: ['Widziałam Charlesa! Naprawdę! Na górze, przy bolidzie!', 'Też chcę jeździć skuterem!', 'Lody cytrynowe są najlepsze. Nawet zimą.', 'Zrobicie sobie zdjęcie na molo?'],
  turysta: ['Przepraszam, którędy do pizzerii?', 'Tu jest piękniej niż w przewodniku.', 'Zdjęcie z Charlesem to moje marzenie.', 'Te schody mnie wykończą. Ale warto!'],
};
const hex = (n) => '#' + n.toString(16).padStart(6, '0');

/** ziemia: plamy, sciezki do drzwi, plac i staw namalowane na jednej teksturze */
function groundTex(M, B, G, doors) {
  const c = document.createElement('canvas'), N = 1024, k = N / (2 * G), X = (v) => (v + G) * k, R = rng(M.seed + 5), x = c.getContext('2d');
  c.width = c.height = N;
  x.fillStyle = B.ground[0]; x.fillRect(0, 0, N, N);
  for (let i = 0; i < 320; i++) { x.globalAlpha = 0.16 + R() * 0.3; x.fillStyle = B.ground[1 + (i % 2)]; x.beginPath(); x.ellipse(R() * N, R() * N, 6 + R() * 34, 5 + R() * 20, R() * 3, 0, 6.3); x.fill(); }
  x.globalAlpha = 1;
  if (M.pond) {
    const [px, pz, pr] = M.pond, gr = x.createRadialGradient(X(px), X(pz), pr * k * 0.15, X(px), X(pz), pr * k);
    gr.addColorStop(0, hex(B.water[1])); gr.addColorStop(0.82, hex(B.water[0])); gr.addColorStop(1, B.ground[2]);
    x.fillStyle = gr; x.beginPath(); x.arc(X(px), X(pz), pr * k, 0, 6.3); x.fill();
    x.strokeStyle = 'rgba(255,255,255,.6)'; x.lineWidth = 1.3;
    for (let i = 0; i < 6 + pr * 2; i++) { const a = R() * 6.3, d = R() * pr * 0.8, l = 0.8 + R() * 2.6, b = a + 1 + R(); x.beginPath(); x.moveTo(X(px + Math.cos(a) * d), X(pz + Math.sin(a) * d)); x.lineTo(X(px + Math.cos(a) * d + Math.cos(b) * l), X(pz + Math.sin(a) * d + Math.sin(b) * l)); x.stroke(); }
  }
  x.strokeStyle = x.fillStyle = B.path; x.lineCap = 'round'; x.lineWidth = 2.9 * k;
  for (const d of doors) { x.beginPath(); x.moveTo(X(0), X(0)); x.lineTo(X(d.x), X(d.z)); x.stroke(); x.beginPath(); x.arc(X(d.x), X(d.z), 2 * k, 0, 6.3); x.fill(); }
  x.beginPath(); x.arc(X(0), X(0), 8.2 * k, 0, 6.3); x.fill();
  x.strokeStyle = B.ground[1]; x.lineWidth = 0.3 * k; x.globalAlpha = 0.8;
  for (const r of [8.2, 5.4]) { x.beginPath(); x.arc(X(0), X(0), r * k, 0, 6.3); x.stroke(); }
  x.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export class Town extends RoomScene {
  static title(g, a) { return (MAPS[a.map] || MAPS.miasto).name; }
  static sub() { return 'Otwarty świat'; }

  /** wspolny poczatek miasteczka i wybrzeza: postacie, zadania i puste listy kolizji */
  base(M) {
    const B = (this.B = biomeOf(M.biome));
    this.M = M;
    this.makeHeroes();
    this.initQuests();
    this.circ = []; this.walls = []; this.mounds = []; this.doors = []; this.folkN = []; this.stations = [];
    this.snowy = B.snowy; this.dust = B.dust;
    this.run = 3.7;
    this.tv = new V3(); this.tv2 = new V3();
    return B;
  }
  /** niebo i swiatlo krainy */
  env(near = 34, far = 125) {
    const B = this.B, sc = this.scene;
    this.sky = skyDome(B.sky);
    const hemi = new THREE.HemisphereLight(...B.hemi), sun = (this.sun = new THREE.DirectionalLight(...B.sun)), back = new THREE.DirectionalLight(...B.back);
    sun.position.set(5, 9, 6); back.position.set(-6, 4, -7);
    sc.add(this.sky, hemi, sun, back);
    sc.fog = new THREE.Fog(B.fog, near, far);
    this.snow = new Snow(B.snow.n, [34, 16, 34], { size: B.snow.size, speed: B.snow.speed, color: B.snow.color, opacity: B.snow.a });
    sc.add(this.snow.points);
  }
  /** mieszkaniec: stoi, odwraca sie do was i gada */
  addFolk(kind, x, z, r, o) {
    const n = new Npc(kind), y = this.groundY(x, z), f = { n, x, z, y, r, r0: r, kind, i: (Math.random() * 4) | 0, ...o };
    n.group.position.set(x, y, z); n.group.rotation.y = r; n.play(this.folkN.length % 2 ? 'idle' : 'look');
    this.scene.add(n.group); this.circ.push([x, z, 0.42]);
    this.folkN.push(f);
    return f;
  }
  /** elf od mini gier */
  addGiver(x, z, r) {
    const n = new Npc('elf', 'red'), y = this.groundY(x, z);
    n.group.position.set(x, y, z); n.group.rotation.y = r; n.play('idle');
    this.scene.add(n.group); this.circ.push([x, z, 0.4]);
    this.giver = { n, x, z, y, r, r0: r };
  }
  /** skuter albo sanki */
  addVeh(kind, x, z, r) {
    const K = VEH[kind], g = new THREE.Group(), tilt = new THREE.Group(), m = prop(kind), sh = blob(1);
    m.scale.setScalar(K.s); sh.scale.set(1.5, 1, 2.7);
    tilt.add(m); g.add(tilt, sh); this.scene.add(g);
    // po wyjsciu z budynku pojazd stoi tam, gdzie zostal zaparkowany
    const [px, pz, pr] = this.args.veh || [x, z, r];
    this.veh = { kind, K, g, tilt, x: px, z: pz, r: pr, v: 0, drv: -1, pas: -1, home: [x, z, r] };
  }
  /** start: przy drzwiach, z ktorych wracacie, albo w podanym miejscu */
  spawn(x, z, r = PI) {
    const at = this.doors.find((d) => d.i === this.args.at);
    this.pl.forEach((p, i) => {
      const o = this.pl.length > 1 ? (i ? 0.65 : -0.65) : 0;
      if (at) { const c = Math.cos(at.r), s = Math.sin(at.r); this.put(i, at.x + o * c + 1.3 * s, at.z - o * s + 1.3 * c, at.r); } else this.put(i, x - o * 1.2 * Math.cos(r), z + o * 1.2 * Math.sin(r), r);
      p.y = this.groundY(p.x, p.z);
    });
    this.yawU = this.yaw = (at ? at.r : r) + PI;
  }
  /** slup swiatla nad kolem mini gry: widac go z daleka */
  beams() {
    const bc = document.createElement('canvas'), bx = bc.getContext('2d');
    bc.width = 4; bc.height = 64;
    const bg = bx.createLinearGradient(0, 0, 0, 64);
    bg.addColorStop(0, '#000'); bg.addColorStop(0.55, '#555'); bg.addColorStop(1, '#fff');
    bx.fillStyle = bg; bx.fillRect(0, 0, 4, 64);
    this.beamTex = new THREE.CanvasTexture(bc);
    this.beamG = new THREE.CylinderGeometry(1.05, 1.28, 4.2, 28, 1, true);
    this.stnGlow = [];
  }
  /** stanowisko mini gry: swiecace kolo, nad nim wirujacy znak gry */
  addStation(k, x, z) {
    const [name, color] = STN[k], y = this.groundY(x, z), grp = new THREE.Group(), ring = marker(1.35, color), spin = new THREE.Group();
    let it;
    if (name) {
      const gb = geo(name);
      it = prop(name, name === 'zly' ? this.B.mat : undefined);
      if (!gb.boundingBox) gb.computeBoundingBox();
      const bb = gb.boundingBox, sz = 0.95 / Math.max(bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z);
      it.scale.setScalar(sz); it.position.y = -((bb.max.y + bb.min.y) / 2) * sz;
    } else { it = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4, 1), new THREE.MeshLambertMaterial({ color, flatShading: true })); it.scale.set(0.86, 1.12, 0.86); it.userData.own = true; }
    spin.add(it); spin.position.y = 2.05;
    ring.arrow.visible = false;
    const beam = new THREE.Mesh(this.beamG, new THREE.MeshBasicMaterial({ color, alphaMap: this.beamTex, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }));
    beam.position.y = 2.1; beam.renderOrder = 3;
    grp.add(ring, spin, beam); grp.position.set(x, y, z);
    this.scene.add(grp);
    this.stnGlow.push([x, y + 2.05, z, color]);
    this.stations.push({ k, x, z, y, grp, ring, spin, beam, color });
  }
  /** ktore mini gry maja tu swoje kola */
  questKeys() { return Object.keys(QUESTS).filter((k) => !QUESTS[k].where); }

  async load(onP) {
    const a = this.args, M = MAPS[a.map] || MAPS.miasto, B = this.base(M), sc = this.scene, R = (this.R = M.R), rnd = rng(M.seed);
    onP(0.2);
    this.bounds = [-R, -R, R, R];
    this.env();

    // budynki, brama i srodek placu
    M.b.forEach(([m, x, z, q, k, arg], i) => this.build(i, m, x, z, (q * PI) / 2, k, arg));
    this.build(M.b.length, 'brama', 0, R - 0.7, PI, 'gate');
    const [hm, hs, hr, hh] = M.hub, hub = prop(hm, B.mat);
    hub.scale.setScalar(hs); sc.add(hub);
    this.circ.push([0, 0, hr]); this.walls.push([-hr, -hr, hr, hr, hh]);
    onP(0.4);

    // ziemia, wzgorza i plot
    const G = R + 12, pond = M.pond;
    this.gtex = groundTex(M, B, G, this.doors);
    const gm = new THREE.Mesh(new THREE.PlaneGeometry(2 * G, 2 * G).rotateX(-PI / 2), new THREE.MeshLambertMaterial({ map: this.gtex }));
    gm.userData.own = true; sc.add(gm);
    const hillY = (x, z) => { const d = Math.hypot(x, z) - R - 1.5; return d <= 0 ? 0 : Math.min(1, d / 26) ** 1.5 * Math.max(1.2, 5.5 + 4 * Math.sin(Math.atan2(x, z) * 3 + M.seed) + 2.5 * Math.sin(x * 0.11 + z * 0.07)); };
    const hg = new THREE.RingGeometry(R + 1.5, R + 95, 56, 8).rotateX(-PI / 2), hp = hg.attributes.position, col = new Float32Array(hp.count * 3), c0 = new THREE.Color(B.hill[0]), c1 = new THREE.Color(B.hill[1]), cc = new THREE.Color();
    for (let i = 0; i < hp.count; i++) { const y = hillY(hp.getX(i), hp.getZ(i)); hp.setY(i, y + 0.02); cc.lerpColors(c0, c1, clamp(y / 9, 0, 1)).toArray(col, i * 3); }
    hg.setAttribute('color', new THREE.BufferAttribute(col, 3)); hg.computeVertexNormals();
    const hills = new THREE.Mesh(hg, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
    hills.userData.own = true; sc.add(hills);
    const fence = [], fn = Math.floor((2 * PI * R) / 2.02);
    for (let i = 0; i < fn; i++) { const q = (i / fn) * 2 * PI, x = Math.sin(q) * R, z = Math.cos(q) * R; if (!(z > 0 && Math.abs(x) < 5.2)) fence.push([x, 0, z, q, 1]); }
    sc.add(instanced('plot', fence, B.mat));

    // ozdoby, lampy, drzewa
    const glow = [], lamps = [];
    const lamp = (x, z) => { if (!this.freeAt(x, z, 0.4)) return; const y = this.groundY(x, z); lamps.push([x, y, z, 0, 1.3]); glow.push([x, y + 3.15, z, B.lamp]); this.circ.push([x, z, 0.3]); };
    for (const [m, x, z, r, s, cr, gl] of M.deco || []) { const o = prop(m, B.mat); o.position.set(x, this.groundY(x, z), z); o.rotation.y = r; o.scale.setScalar(s); sc.add(o); if (cr) this.circ.push([x, z, cr]); if (gl) glow.push([x, 0.7, z, gl], [x + 0.2, 1, z, 0xffc94d]); }
    for (let i = 0; i < 4; i++) lamp(Math.sin(PI / 4 + (i * PI) / 2) * 9.6, Math.cos(PI / 4 + (i * PI) / 2) * 9.6);
    for (const d of this.doors) { const c = Math.cos(d.r), s = Math.sin(d.r); lamp(d.x + 2.6 * c + 0.3 * s, d.z - 2.6 * s + 0.3 * c); }
    const nearPath = (x, z) => this.doors.some((d) => { const l2 = d.x * d.x + d.z * d.z, t = clamp((x * d.x + z * d.z) / l2, 0, 1); return Math.hypot(x - d.x * t, z - d.z * t) < 3; });
    const trees = {};
    for (let i = 0, n = 0; i < 500 && n < 26; i++) {
      const q = rnd() * 6.283, d = R - 2.2 - rnd() * 10, x = Math.sin(q) * d, z = Math.cos(q) * d;
      if (!this.freeAt(x, z, 2.1) || nearPath(x, z) || (pond && Math.hypot(x - pond[0], z - pond[1]) < pond[2] + 1.2)) continue;
      (trees[B.trees[(rnd() * B.trees.length) | 0]] ||= []).push([x, this.groundY(x, z), z, rnd() * 6.28, 1.25 + rnd() * 0.7]);
      this.circ.push([x, z, 0.55]); n++;
    }
    for (let i = 0; i < 80; i++) { const q = rnd() * 6.283, d = R + 3 + rnd() * rnd() * 52, x = Math.sin(q) * d, z = Math.cos(q) * d; if (z > R && Math.abs(x) < 4) continue; (trees[B.trees[(rnd() * B.trees.length) | 0]] ||= []).push([x, hillY(x, z) - 0.1, z, rnd() * 6.28, 1.3 + rnd() * 1.3]); }
    for (const [k, list] of Object.entries(trees)) sc.add(instanced(k, list, B.mat));
    sc.add(instanced('lamp', lamps, B.mat), glowAt(glow));
    onP(0.6);

    // mieszkancy i elf od zadan
    M.folk.forEach(([x, z, r], i) => this.addFolk(B.folk[i % B.folk.length], x, z, r));
    this.addGiver(...M.giver);

    // skuter albo sanki
    const [, vx, vz] = M.veh;
    this.addVeh(...M.veh);

    // start: przy drzwiach, z ktorych wracacie, albo na placu
    this.spawn(0, 9.5);

    // stanowiska mini gier: swiecace kola dookola placu, kazde z wlasna gra
    const keys = this.questKeys(), pondFar = (x, z) => !pond || Math.hypot(x - pond[0], z - pond[1]) > pond[2] + 1.8;
    this.beams();
    const onPath = (x, z) => this.doors.some((d) => { const l2 = d.x * d.x + d.z * d.z, t = clamp((x * d.x + z * d.z) / l2, 0, 1); return Math.hypot(x - d.x * t, z - d.z * t) < 2.1; });
    keys.forEach((k, i) => {
      let at = null;
      for (let t = 0; t < 60 && !at; t++) {
        const a = PI / 8 + (i / keys.length) * 2 * PI + (t % 2 ? 1 : -1) * Math.ceil(t / 2) * 0.06, r = t < 30 ? 13.2 : 16, x = Math.sin(a) * r, z = Math.cos(a) * r;
        if (this.freeAt(x, z, 1.9) && !onPath(x, z) && pondFar(x, z) && Math.hypot(x - vx, z - vz) > 3.4 && this.stations.every((s) => Math.hypot(s.x - x, s.z - z) > 4.2)) at = [x, z];
      }
      at ||= [Math.sin(PI / 8 + (i / keys.length) * 2 * PI) * 11, Math.cos(PI / 8 + (i / keys.length) * 2 * PI) * 11];
      this.addStation(k, ...at);
    });
    sc.add(glowAt(this.stnGlow));

    // rzeczy do rozbicia, monety i listy
    this.initSmash();
    const stn = this.stations.map((s) => [s.x, s.z]);
    const bs = this.floorSpots(26, { clear: 1.1, apart: 3.4, far: 4.5, R: rnd, rmin: 6.5, skip: stn });
    bs.forEach(([x, z], i) => this.addBrk(B.brk[i % B.brk.length], x, z, { r: rnd() * 6, y: this.groundY(x, z), re: 40, s: 1.15 }));
    // monety leza tak samo na obu telefonach: wzdluz sciezek, wokol placu, w lukach nad skrzynkami i wysoko (duze)
    for (const d of this.doors) { const l = Math.hypot(d.x, d.z), ux = d.x / l, uz = d.z / l; this.coinRow(ux * 10.6, uz * 10.6, ux * (l - 3.4), uz * (l - 3.4), 5); }
    for (let i = 0; i < 12; i++) { const q = (i / 12) * 2 * PI + 0.26; this.coins.put(Math.sin(q) * 6.9, 0.32, Math.cos(q) * 6.9); }
    bs.slice(0, 6).forEach(([x, z]) => { const l = Math.hypot(x, z), tx = (-z / l) * 1.7, tz = (x / l) * 1.7; this.coinRow(x - tx, z - tz, x + tx, z + tz, 5, 2.1); });
    for (let i = 0; i < 4; i++) { const q = (i * PI) / 2, x = Math.sin(q) * 11.4, z = Math.cos(q) * 11.4; this.coins.put(x, this.groundY(x, z) + 3.35, z, 5); }
    for (const [x, z] of this.floorSpots(18, { clear: 0.6, apart: 2.4, far: 2, skip: [...bs, ...stn], R: rnd })) this.coins.put(x, this.groundY(x, z) + 0.32, z);
    hide(this, 2);
    onP(1);
  }
  stationOf(k) { return this.stations.find((s) => s.k === k); }

  /** stawia budynek: siatka, kolizje, kopiec pod nim i miejsce przed drzwiami */
  build(i, m, x, z, r, k, arg, y = 0, flat = false) {
    const D = BLD[m], s = D.s || S, c = Math.cos(r), sn = Math.sin(r), W = (lx, lz) => [x + lx * c + lz * sn, z - lx * sn + lz * c], odd = Math.abs(sn) > 0.5;
    const o = m === 'sanie' ? makeSleigh(paintOf(this.g)) : prop(m, this.B.mat);
    // flat: bez kopca pod spodem, podstawa modelu chowa sie pod ziemia (wybrzeze)
    o.position.set(x, y - (flat && D.R ? 0.19 * s : 0), z); o.rotation.y = r; o.scale.setScalar(s);
    this.scene.add(o);
    const box = (cx, cz, w, d) => { const [wx, wz] = W(cx * s, cz * s), hx = ((odd ? d : w) * s) / 2, hz = ((odd ? w : d) * s) / 2; this.rects.push([wx - hx, wz - hz, wx + hx, wz + hz]); this.walls.push([wx - hx, wz - hz, wx + hx, wz + hz, y + D.h * s]); };
    if (D.w) box(0, 0, D.w, D.d);
    if (D.ex) box(...D.ex);
    if (D.tun) box(0, D.tun / 2, 1.2, D.tun);
    if (D.r) { this.circ.push([x, z, D.r * s]); this.walls.push([x - D.r * s, z - D.r * s, x + D.r * s, z + D.r * s, y + D.h * s]); }
    if (D.posts) for (const q of [1, -1]) this.circ.push([...W(q * D.posts * s, 0), 0.8]);
    if (D.R && !flat) this.mounds.push([x, z, D.R * s, 0.17 * s]);
    if (m === 'wiatrak') { this.blades = prop('smigla', this.B.mat); this.blades.position.set(0, 3.35, 1.42); o.add(this.blades); }
    if (!k) return o;
    const [dx, dz] = D.side ? W((D.w / 2) * s + 1.05, 0) : W((D.dx || 0) * s, (D.f ?? D.d / 2) * s + 1);
    this.doors.push({ i, k, a: arg, x: dx, z: dz, r, name: k === 'visit' ? META[arg].title : DOOR[k][2] });
    return o;
  }
  /** wysokosc ziemi: kopce sniegu pod budynkami */
  groundY(x, z) {
    let y = 0;
    for (const [mx, mz, R, h] of this.mounds) { const d = Math.hypot(x - mx, z - mz) / R; if (d < 1) y = Math.max(y, d > 0.86 ? ((1 - d) / 0.14) * 0.75 * h : d > 0.5 ? h * (0.75 + (0.25 * (0.86 - d)) / 0.36) : h); }
    return y;
  }
  freeAt(x, z, c = 0.5) {
    return Math.hypot(x, z) < this.R - 1 - c && this.rects.every(([a, b, e, f]) => x < a - c || x > e + c || z < b - c || z > f + c) && this.circ.every(([cx, cz, r]) => Math.hypot(x - cx, z - cz) > r + c);
  }
  /** czy prosta droga stad na plac jest wolna */
  lineFree(x, z) {
    const d = Math.hypot(x, z), n = Math.ceil(d);
    for (let i = 0; i <= n; i++) { const t = 1 - i / n; if (d * t < 5.6) break; if (!this.freeAt(x * t, z * t, 0.7)) return false; }
    return true;
  }
  floorSpots(n, { clear = 0.5, apart = 2.2, far = 2.4, R = Math.random, skip = [], rmin = 4, rmax = this.R - 2.5 } = {}) {
    const out = [];
    for (let t = 0; t < 700 && out.length < n; t++) {
      const a = R() * 6.283, d = rmin + Math.sqrt(R()) * (rmax - rmin), x = Math.sin(a) * d, z = Math.cos(a) * d;
      if (!this.freeAt(x, z, clear + 0.25) || this.doors.some((q) => Math.hypot(q.x - x, q.z - z) < 2.4 + clear)) continue;
      if (this.pl.every((p) => Math.hypot(x - p.x, z - p.z) > far) && [...out, ...skip].every((o) => Math.hypot(o[0] - x, o[1] - z) > apart)) out.push([x, z]);
    }
    return out;
  }
  /** brzeg mapy: w miasteczku okragly plot */
  edge(p, rad) {
    const d = Math.hypot(p.x, p.z), R = this.R - 0.7 - rad;
    if (d > R) { p.x *= R / d; p.z *= R / d; }
  }
  collide(p, rad = 0.3) {
    super.collide(p, rad);
    this.edge(p, rad);
    const push = (cx, cz, cr) => { const dx = p.x - cx, dz = p.z - cz, l = Math.hypot(dx, dz), r = cr + rad; if (l < r && l > 1e-4) { p.x = cx + (dx / l) * r; p.z = cz + (dz / l) * r; } };
    for (const c of this.circ) push(c[0], c[1], c[2]);
    if (p.hero) for (const c of this.qsolid() || []) push(c[0], c[1], c[2]);
  }
  /** lod i lukier: slisko */
  gripAt(p) { const P = this.M.pond; return P && Math.hypot(p.x - P[0], p.z - P[1]) < P[2] - 0.3 ? 1.5 : 0; }

  start(snap) {
    const g = this.g, n = (this.qn = { box: el('div.quest.idle'), h: el('span'), tm: el('b'), p: el('p'), bar: el('i') });
    g.lens(40, 66, 42);
    this.tags();
    this.pu = purse();
    n.barW = el('div.qb', null, n.bar);
    n.box.append(el('h4', null, n.h, n.tm), n.p, n.barW);
    this.hud = el('div.hud', null, this.pu, n.box);
    this.act = actButton('', 'door', 'Wejdź', { onDown: () => this.ctx?.fn?.() });
    this.act.show(false);
    this.caneB = actButton('sm', 'cane', 'Laska', { onDown: () => this.swing() });
    this.jumpB = actButton('sm.jump', 'jump', 'Skok', { onDown: () => this.jump() });
    const top = g.menuButton(this);
    top.prepend(el('button.ico', { type: 'button', 'aria-label': 'Mapa', html: ICON.map, onclick: () => { A.unlock(); A.play('tap'); this.mapMenu(); } }));
    add(this.hud, top, el('div.acts', null, this.caneB, el('div.duo', null, this.act, this.jumpB)));
    onKey('KeyF', (d) => d && this.swing()); onKey('KeyE', (d) => d && this.ctx?.fn?.()); onKey('Space', (d) => d && this.jump()); onKey('KeyM', (d) => d && this.mapMenu());
    lookZone(true);
    this.wayQ = new Way(); this.wayP = new Way('p');
    for (const d of this.doors) g.labels.tag(d.name, () => (this.dist(this.my, d.x, d.z) < 10 && this.my.ride === undefined ? this.tv.set(d.x, this.groundY(d.x, d.z) + 3, d.z) : null), 'npc');
    for (const s of this.stations) s.tag = g.labels.tag('', () => (!this.q && this.dist(this.my, s.x, s.z) < 15 ? new V3(s.x, s.y + 3, s.z) : null), 'st');
    this.stationTags();
    g.labels.tag('Mini gry', () => (!this.q && this.dist(this.my, this.giver.x, this.giver.z) < 9 ? this.tv2.set(this.giver.x, this.giver.y + 2.05, this.giver.z) : null), 'npc');
    this.music();
    this.after(1.5, () => { for (const d of this.doors) if (d.k === 'visit') warmRoom(d.a); else if (d.k === 'factory') warmRoom('fabryka'); });
    this.startMore?.();
    if (snap) return this.restore(snap);
    big(this.M.name, this.B.name === this.M.name ? 'otwarty świat' : this.B.name, 1.8, '#ffc94d');
    if (g.net.host) this.after(2.6, () => this.newOffer());
    if (!bag.tut) this.after(2.1, () => this.intro());
    else this.after(3, () => this.hello());
  }
  /** pierwsze slowa po wejsciu: nowa kraina albo przypomnienie o mini grach */
  hello() {
    const g = this.g;
    if (!bag.riw) return radio('Elf Zadaniowy', (g.solo ? 'Otworzyła się nowa kraina: Riwiera! Pizza na skuterze i ktoś sławny czekają nad morzem. Podejdź do bramy' : 'Otworzyła się nowa kraina: Riwiera! Pizza na skuterze i ktoś sławny czekają nad morzem. Podejdźcie do bramy') + ' i wybierz „Krainy”.', { t: 7 });
    radio('Elf Zadaniowy', g.solo ? 'Mini gry czekają w świecących kołach dookoła placu. Polecana daje dziś więcej monet!' : 'Mini gry czekają na was w świecących kołach dookoła placu. Polecana daje dziś więcej monet!', { t: 5.5 });
  }
  /** napisy nad stanowiskami; polecana gra ma gwiazdke */
  stationTags() {
    for (const s of this.stations) {
      const Q = QUESTS[s.k], hot = s.k === this.offer;
      s.tag.n.textContent = `${Q.ico} ${Q.name(this)}${hot ? ' ★' : ''}`;
      s.tag.n.classList.toggle('hot', hot); s.tag.n.hw = 0;
    }
  }
  music() { A.playMusic(this.B.music, 0.7); }
  quests() { return Math.max(bag.quests, ...this.g.players.map((p) => p?.quests || 0)); }
  nightMax() { return Math.max(bag.night, ...this.g.players.map((p) => p?.night || 1)); }
  /** po zakupach: nowy wyglad u mnie i na drugim telefonie */
  restyle() {
    const g = this.g, me = g.players[g.me];
    try { localStorage.setItem('sm_profile', JSON.stringify({ name: me.name, char: me.char, skin: me.skin, hair: me.hair })); } catch { /* bez pamieci */ }
    g.sendWho();
    this.my.info = me; this.my.hero.apply(me);
    this.boots = 1 + 0.07 * upLvl('buty');
  }
  onWho() { for (const p of this.pl) { const d = this.g.players[p.i]; if (d) { p.info = d; p.hero.apply(d); } } }
  emote(k) { if (this.my.ride === undefined) super.emote(k); }
  emoted(p, k, close) {
    const q = this.pl[p];
    // mieszkancy stojacy obok odpowiadaja tym samym
    for (const n of [...this.folkN, this.giver]) if (this.dist(q, n.x, n.z) < 4.5) { n.n.play(EMO[k].clip, { restart: true }); n.emoT = this.t + EMO[k].t; }
    this.qhook('emoted', p, k, close);
  }
  /** zamach: w zadaniach bije sie balwany */
  struck(p, reach) { this.qhook('struck', p, reach); }
  /** kogo mozna stuknac laska: druga osobe, mieszkancow i elfa */
  hitList() {
    const l = super.hitList();
    this.folkN.forEach((n, i) => l.push({ id: 'f' + i, x: n.x, z: n.z }));
    l.push({ id: 'g', x: this.giver.x, z: this.giver.z });
    return l;
  }
  ouch(id, by) {
    const n = id === 'g' ? this.giver : this.folkN[+id.slice(1)];
    if (n) this.ouchNpc(n, by, n === this.giver ? OUCH_ELF : OUCH_FOLK);
  }
  unlocked(a, b) {
    for (const M of Object.values(MAPS)) if (M.need > a && M.need <= b) this.after(2.5, () => { A.play('unlock'); big('Nowa kraina!', `${M.name} · brama na końcu drogi`, 2.8, '#ff9dc4'); });
  }

  // ------------------------------------------------------------ drzwi i zaproszenia
  door(d) {
    if (this.t < (this.doorT || 0)) return;
    this.doorT = this.t + 0.5;
    A.play('tap');
    if (d.k === 'shop') return this.pass({ k: 'shop', b: d.i });
    if (d.k === 'gate') return this.mapMenu('krainy');
    if (d.k === 'night') return this.nightMenu();
    if (d.k === 'pizza') return this.pizzaT > this.t ? this.g.labels.float('Jeszcze trawię…', new V3(this.my.x, this.my.y + 2.2, this.my.z)) : this.cast('pizza', { p: this.my.i });
    if (d.k === 'factory') return this.pass({ k: 'factory', b: d.i });
    this.pass({ k: 'visit', b: d.i, house: d.a });
  }
  on_pizza({ p }) {
    const q = this.pl[p];
    if (q.me) { this.pizzaT = this.t + 50; big('Pizza!', 'turbo w nogach na 50 s', 1.3, '#ffc94d'); }
    A.play('munch'); this.g.parts.hearts(q.x, q.y + 1.8, q.z, 6);
    this.g.labels.float('Mniam!', new V3(q.x, q.y + 2.3, q.z), '#ffc94d');
  }
  rq_go(w, by = 0) {
    const g = this.g, map = this.args.map || 'miasto';
    if (this.gone || !w || this.reading) return;
    if (w.k === 'map') { if (!MAPS[w.map] || this.quests() < MAPS[w.map].need) return; this.gone = true; return g.goto('town', { map: w.map }); }
    this.gone = true;
    if (w.k === 'night') { const lvl = clamp(w.lvl | 0, 1, this.nightMax()); return g.goto('warehouse', { seed: (Math.random() * 1e9) | 0, lvl, route: levelOf(lvl).route, stats: newStats(), home: map }); }
    // drzwi w miasteczku: bez ekranu ladowania i bez pytania; by = kto otworzyl, veh = gdzie zostal pojazd
    const v = this.veh, veh = [+v.x.toFixed(2), +v.z.toFixed(2), +v.r.toFixed(2)];
    if (w.k === 'factory') return g.goto('factory', { home: map, at: w.b, seed: (Math.random() * 1e9) | 0, by, veh }, true);
    if (w.k === 'visit' && META[w.house]) return g.goto('visit', { home: map, at: w.b, house: w.house, by, veh }, true);
    if (w.k === 'shop') return g.goto('shop', { home: map, at: w.b, by, veh }, true);
    this.gone = false;
  }
  modal(...kids) { const m = el('div.modal', { onclick: (e) => { if (e.target === m) m.remove(); } }); m.append(el('div.card', null, ...kids, button('btn.alt', 'Zamknij', () => m.remove()))); add(m); return m; }

  // ------------------------------------------------------------ mapa: plan miasteczka, krainy i pomoc
  mapMenu(tab = 'plan') {
    this.mapM?.remove();
    const body = el('div.mbody'), close = () => { m.remove(); this.mapM = null; };
    const draw = (v) => body.replaceChildren(v === 'plan' ? this.planView(close) : v === 'krainy' ? this.landsView(close) : this.helpView());
    const m = (this.mapM = el('div.modal.mapm', { onclick: (e) => { if (e.target === m) close(); } }, el('div.card', null, seg([['plan', 'Miasteczko'], ['krainy', 'Krainy'], ['pomoc', 'Jak grać']], tab, draw), body, button('btn.alt', 'Zamknij', close))));
    draw(tab);
    add(m);
  }
  /** plan: ziemia z gry, na niej domy, mini gry i wy; dotkniecie pinezki prowadzi tam strzalka */
  planView(close) {
    const M = this.M, G = this.R + 1.5, Gt = this.R + 12, N = 560, c = document.createElement('canvas'), x = c.getContext('2d'), src = this.gtex.image, k = src.width / (2 * Gt);
    c.width = c.height = N;
    x.beginPath(); x.arc(N / 2, N / 2, N / 2 - 3, 0, 6.3); x.clip();
    x.drawImage(src, (Gt - G) * k, (Gt - G) * k, 2 * G * k, 2 * G * k, 0, 0, N, N);
    const K = N / (2 * G), X = (v) => (v + G) * K, pc = (v) => ((v + G) / (2 * G)) * 100 + '%';
    // bryly budynkow
    x.fillStyle = 'rgba(20,26,56,.78)'; x.strokeStyle = '#fff1e3'; x.lineWidth = 2.5;
    for (const [a, b, e, f] of this.rects) { x.beginPath(); if (x.roundRect) x.roundRect(X(a), X(b), (e - a) * K, (f - b) * K, 5); else x.rect(X(a), X(b), (e - a) * K, (f - b) * K); x.fill(); x.stroke(); }
    for (const [cx, cz, r] of this.circ) if (r > 1.2) { x.beginPath(); x.arc(X(cx), X(cz), r * K, 0, 6.3); x.fill(); x.stroke(); }
    x.strokeStyle = 'rgba(255,241,227,.55)'; x.lineWidth = 4; x.beginPath(); x.arc(N / 2, N / 2, N / 2 - 3, 0, 6.3); x.stroke();
    const pin = (cls, px, pz, kids, fn) => el('button.pin.' + cls, { type: 'button', style: `left:${pc(px)};top:${pc(pz)}`, onclick: fn ? () => { A.play('tap'); fn(); } : undefined, disabled: !fn }, kids);
    const go = (t, px, pz) => () => { this.guide = { x: px, z: pz, t }; close(); big(t, 'strzałka na brzegu ekranu prowadzi', 1.3, '#ffc94d'); };
    const w = el('div.planw', null, c);
    for (const d of this.doors) w.append(pin('door', d.x, d.z, [el('i', { html: ICON[DOOR[d.k][0]] }), el('span', null, d.name)], go(d.name, d.x, d.z)));
    for (const s of this.stations) { const Q = QUESTS[s.k]; w.append(pin('game' + (s.k === this.offer ? '.hot' : ''), s.x, s.z, Q.ico, go(Q.name(this), s.x, s.z))); }
    const v = this.veh;
    w.append(pin('veh', v.x, v.z, el('i', { html: ICON[v.kind === 'skuter' ? 'moto' : 'seat'] }), go(v.kind === 'skuter' ? 'Skuter' : 'Sanki', v.x, v.z)));
    for (const p of this.pl) w.append(pin(p.me ? 'me' : 'mate', p.x, p.z, p.me ? el('i', { style: `transform:rotate(${PI - p.r}rad)`, html: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l8 19-8-5-8 5z" fill="currentColor"/></svg>' }) : el('span', null, p.info.name)));
    return el('div.two', null, w, el('p.hint', null, 'Dotknij domu albo mini gry, a strzałka cię tam zaprowadzi.'));
  }
  /** krainy na jednej mapie: droga od miasteczka przez Toskanie i cukier az po lod */
  landsView(close) {
    const q = this.quests(), cur = this.args.map || 'miasto', info = el('div.linfo'), nodes = {};
    const pick = (k) => {
      const M = MAPS[k], lock = q < M.need, here = k === cur;
      for (const [id, n] of Object.entries(nodes)) n.setAttribute('aria-pressed', String(id === k));
      info.replaceChildren(el('h3', null, M.name), el('p', null, lock ? `Zamknięta. Wygrajcie jeszcze ${M.need - q} ${M.need - q === 1 ? 'mini grę' : 'mini gry'}, a brama się otworzy.` : M.txt),
        here ? el('p.here', null, 'Tu teraz jesteście') : button('btn', lock ? 'Jeszcze zamknięta' : 'Jedziemy!', () => { close(); this.propose({ k: 'map', map: k }, `Jedziemy: ${M.name}`); }));
      if (lock) info.lastChild.disabled = true;
    };
    // morze z falami i szlakiem, na nim wyspy w kolorach krain, a dopiero na wyspach guziki
    const w = el('div.wmap', { html: `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${SEAW}${road(ROAD, 'rp')}${road(ROAD_L, 'rl')}</svg>` });
    w.append(el('span.rose', { html: ROSE }));
    for (const [k, M] of Object.entries(MAPS)) {
      const B = biomeOf(M.biome), [px, py] = LAND[k][1], [lx, ly] = LAND[k][2];
      w.append(el('span.isle' + (q < M.need ? '.lock' : ''), { style: `--x:${px}%;--y:${py}%;--lx:${lx}%;--ly:${ly}%;--g0:${B.ground[0]};--g1:${B.ground[1]};--g2:${B.ground[2]}` },
        ISLE[k].map(([gl, dx, dy, s]) => el('em', { style: `left:${dx}%;top:${dy}%;width:${s}%`, html: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${GL[gl]}</svg>` }))));
    }
    for (const [k, M] of Object.entries(MAPS)) {
      const B = biomeOf(M.biome), lock = q < M.need, [px, py] = LAND[k][1], [lx, ly] = LAND[k][2];
      const n = (nodes[k] = el('button.land' + (lock ? '.lock' : '') + (k === cur ? '.here' : ''), { type: 'button', style: `--x:${px}%;--y:${py}%;--lx:${lx}%;--ly:${ly}%;--g0:${B.ground[0]};--g1:${B.ground[1]};--g2:${B.ground[2]}`, onclick: () => { A.play('tap'); pick(k); } },
        el('i', { html: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${LAND[k][0]}</svg>` }), el('b', null, M.name), lock ? el('small', { html: `${ICON.lock}<span>${q} / ${M.need}</span>` }) : null));
      w.append(n);
    }
    pick(cur);
    return el('div.two.wide', null, w, el('div', { style: 'display:grid;gap:8px' }, info, button('btn.alt', 'Album zdjęć', () => this.album())));
  }
  helpView() {
    const duo = !this.g.solo, W = this.stnWhere || 'dookoła placu', row = (ic, t, s) => el('div', null, el('i', { html: ICON[ic] }), el('p', null, el('b', null, t), s));
    return el('div.help', null,
      ...(this.helpMore?.(row) || []),
      row('flag', 'Mini gry', duo ? ` to świecące koła ${W}. Wejdźcie w koło i naciśnijcie „Graj”. Prawie każda wymaga was obojga, a za wygraną są monety. Gra z gwiazdką płaci więcej.` : ` to świecące koła ${W}. Wejdź w koło i naciśnij „Graj”. Za wygraną są monety, a gra z gwiazdką płaci więcej.`),
      row('jump', 'Skok', ' i drugi skok w powietrzu: piruet. Duże monety wiszą wysoko, a łuki monet przeskakuje się nad skrzynkami.'),
      row('cane', 'Laska', ' rozbija skrzynki, zaspy i żelki, a z nich lecą monety. Zamach w skoku to uderzenie o ziemię. Stuknięty mieszkaniec krzyknie „ała!”.'),
      row('hand', 'Kamera', ': przeciągnij palcem po prawej połowie ekranu. Lewa połowa to drążek do chodzenia.'),
      row('door', 'Drzwi', duo ? ': domy znajomych, fabryka zabawek, sklep i garaż z nocną misją. Kto naciśnie „Wejdź”, ten zabiera was oboje od razu.' : ': domy znajomych, fabryka zabawek, sklep i garaż z nocną misją.'),
      row('map', 'Krainy', ': brama na końcu drogi. Każda wygrana mini gra przybliża otwarcie następnej krainy.'));
  }
  /** pierwsza wizyta: o co tu chodzi */
  intro() {
    if (this.dead || this.introM) return;
    const done = () => { m.remove(); this.introM = null; bag.tut = 1; save(); A.play('ok'); };
    const m = (this.introM = el('div.modal.mapm', null, el('div.card', null, el('h2', null, this.g.solo ? 'Witaj w miasteczku!' : 'Witajcie w miasteczku!'), this.helpView(), button('btn', 'Gramy!', done))));
    add(m);
  }
  /** elf przy placu: spis mini gier */
  gamesMenu() {
    const m = this.modal(el('h2', null, 'Mini gry'), el('p', null, `Wygrane: ${bag.quests}. Każda gra ma swoje świecące koło. Wybierz, a strzałka cię zaprowadzi.`),
      el('div.games', null, this.stations.map((s) => {
        const k = s.k, Q = QUESTS[k], hot = k === this.offer;
        return el('button' + (hot ? '.hot' : ''), { type: 'button', onclick: () => { A.play('tap'); m.remove(); this.guide = { x: s.x, z: s.z, t: Q.name(this) }; } }, el('i', null, Q.ico), el('div', null, el('b', null, Q.name(this) + (hot ? ' ★' : '')), el('span', null, Q.short)), el('em', null, `+${this.qpay(Q, hot)}`));
      })));
  }
  album() {
    const z = bag.zdj;
    this.modal(el('h2', null, 'Album'), z.length ? el('div.album', null, [...z].reverse().map((f) => el('div', null, el('img', { src: f.u, alt: '' }), el('small', null, `${f.m} · ${f.d}`)))) : el('p', null, 'Pierwsze zdjęcie zrobicie w mini grze „Zdjęcie do albumu”. Jej koło z aparatem stoi przy placu.'));
  }
  nightMenu() {
    const max = this.nightMax(), num = el('b'), info = el('div.chips'), chip = (t, b) => el('span', null, t, b ? el('b', null, ' ' + b) : null);
    let lvl = max;
    const draw = () => {
      const d = levelOf(lvl);
      num.textContent = 'Noc ' + lvl;
      info.replaceChildren(chip(BIOME_NAME[d.biome]), chip('domy', String(d.route.length)), chip('monety', '×' + dec(d.coin)), ...d.mods.map((k) => chip(MODS[k][0])));
    };
    const step = (s) => el('button.ico', { type: 'button', 'aria-label': s < 0 ? 'Wcześniejsza noc' : 'Późniejsza noc', html: ICON.back, style: s > 0 ? 'transform:scaleX(-1)' : '', onclick: () => { A.play('tap'); lvl = clamp(lvl + s, 1, max); draw(); } });
    const m = this.modal(el('h2', null, 'Nocna misja'), el('p', null, 'Magazyn, lot saniami i prezenty pod choinkę. Każda wygrana noc otwiera następną, trudniejszą i lepiej płatną.'), el('div.night', null, step(-1), num, step(1)), info,
      button('btn', 'Lecimy!', () => { m.remove(); this.propose({ k: 'night', lvl }, `Nocna misja: noc ${lvl}`); }));
    draw();
  }
  chat(n) {
    if (this.t < (n.sayT || 0)) return;
    n.sayT = this.t + 2.6;
    const L = n.say || FOLK_SAY[n.kind], it = this.g.labels.say(L[n.i++ % L.length], () => new V3(n.x, (n.y || 0) + (n.tall || 2.2), n.z), 3.2);
    it.n.classList.add('long');
    A.play('tap');
    n.n.play('wave', { restart: true });
    this.after(2.3, () => n.n.play('idle'));
  }

  // ------------------------------------------------------------ skuter i sanki
  rq_mount(_, p) {
    const q = this.pl[p], v = this.veh;
    if (!q || q.ride !== undefined || q.c) return;
    const s = v.drv < 0 ? 0 : v.pas < 0 ? 1 : -1;
    if (s >= 0) this.cast('mount', { p, s });
  }
  on_mount({ p, s }) {
    const q = this.pl[p], v = this.veh;
    if (!q || q.ride !== undefined) return;
    q.ride = s; q.fixed = true; q.emo = null; q.buf = [];
    if (s === 0) v.drv = p; else v.pas = p;
    v.tilt.add(q.hero.group);
    q.hero.group.position.set(0, v.K.y, v.K.dz[s]); q.hero.group.rotation.y = 0; q.hero.shadow.visible = false;
    A.play(v.kind === 'skuter' ? 'horn' : 'whoosh');
    this.g.parts.poof(v.x, this.groundY(v.x, v.z) + 0.2, v.z);
    this.mounted?.(q, s);
    if (q.me) { this.emoB?.close(); if (s === 0 && !this.vehTip && !this.split) { this.vehTip = true; radio('Mechanik', v.kind === 'skuter' ? 'Drążek pokazuje, dokąd jechać. Rozpędzony skuter rozbija wszystko po drodze!' : 'Sanki suną jak po maśle. Skręcaj wcześniej i taranuj, co chcesz!', { t: 4.5 }); } }
  }
  /** gdzie stoi pojazd, wie najlepiej ten, kto kieruje: wysiadajac, podaje to obu telefonom */
  rq_dismount(d, p) { if (this.pl[p]?.ride !== undefined) this.cast('dismount', { p, v: this.veh.drv === p ? d?.v : undefined }); }
  on_dismount({ p, v: pose }) {
    const q = this.pl[p], v = this.veh;
    if (!q || q.ride === undefined) return;
    if (pose) { [v.x, v.z, v.r] = pose; v.tx = undefined; }
    const side = q.ride ? -1 : 1;
    if (q.ride === 0) { v.drv = -1; v.v = 0; } else v.pas = -1;
    q.ride = undefined; q.fixed = false; q.buf = [];
    // kto zostal sam z tylu, przesiada sie do przodu i moze jechac dalej
    const o = this.pl[v.pas];
    if (v.drv < 0 && o) { v.drv = o.i; v.pas = -1; o.ride = 0; o.hero.group.position.z = v.K.dz[0]; v.tx = undefined; if (o.me) big('Kierujesz!', null, 1, '#ffc94d'); }
    this.scene.add(q.hero.group); q.hero.shadow.visible = true;
    q.x = v.x + Math.cos(v.r) * 1.05 * side; q.z = v.z - Math.sin(v.r) * 1.05 * side; q.r = v.r;
    this.collide(q);
    A.play('land');
  }
  /** kieruje ten, kto siedzi z przodu; jego telefon liczy jazde */
  drive(dt) {
    const v = this.veh, K = v.K, p = this.my, s = p.rd ? Z0 : readStick(), max = K.v * (1 + 0.12 * upLvl('nitro'));
    this.look(dt);
    let tv = 0;
    if (s.m) {
      const c = Math.cos(this.yaw), q = Math.sin(this.yaw), da = wrapPi(Math.atan2((s.x * c + s.y * q) / s.m, (-s.x * q + s.y * c) / s.m) - v.r);
      v.r += clamp(da, -1, 1) * K.turn * dt * clamp(Math.abs(v.v) / 2.5 + 0.35, 0, 1);
      tv = max * s.m * clamp(Math.cos(da) * 0.75 + 0.45, 0.25, 1);
    }
    v.v = damp(v.v, tv, tv > v.v ? K.acc : 2.4, dt);
    this.roll(dt);
  }
  /** pojazd toczy sie przed siebie: taranuje skrzynki i odbija sie od scian */
  roll(dt) {
    const v = this.veh;
    v.x += Math.sin(v.r) * v.v * dt; v.z += Math.cos(v.r) * v.v * dt;
    for (const b of this.brk) {
      if (!b.on) continue;
      const dx = v.x - b.x, dz = v.z - b.z, d = Math.hypot(dx, dz), r = b.rad + 0.75;
      if (d >= r) continue;
      if (v.v > 3.2) { if ((b.ramT || 0) < this.t) { b.ramT = this.t + 0.6; this.ask('smash', { i: [b.i], ram: 1 }); v.v *= 0.88; } } else if (b.solid && d > 1e-3) { v.x = b.x + (dx / d) * r; v.z = b.z + (dz / d) * r; }
    }
    const bx = v.x, bz = v.z;
    this.collide(v, 0.7);
    const hit = Math.hypot(v.x - bx, v.z - bz);
    if (hit > 0.01 && Math.abs(v.v) > 2.5) { v.v *= 1 - clamp(hit * 7, 0, 0.5); if (hit > 0.06 && (this.thT || 0) < this.t) { this.thT = this.t + 0.5; A.play('thump', 0.45); this.shake = 0.35; } }
    this.my.v = 0;
  }
  /** palec na prawej polowie ekranu: w bok obraca kamere, w gore i w dol zmienia jej wysokosc */
  look(dt) {
    const l = readLook(dt), v = readLookV(dt);
    if (l) { this.yawU -= l * 4.6; this.yawHold = 2.6; }
    if (v) this.tilt = clamp((this.tilt ?? 0.5) + v * 1.5, 0.14, 1.1);
    this.yawHold = Math.max(0, (this.yawHold || 0) - dt);
    this.yaw = this.yawU;
  }
  vehicle(dt) {
    const v = this.veh, me = this.my, K = v.K;
    if (v.drv !== me.i) { if (v.drv >= 0 && v.tx !== undefined) { v.x = damp(v.x, v.tx, 12, dt); v.z = damp(v.z, v.tz, 12, dt); v.r += wrapPi(v.tr - v.r) * Math.min(1, dt * 12); v.v = v.tv; } else v.v = damp(v.v, 0, 4, dt); }
    const y = this.groundY(v.x, v.z), turn = wrapPi(v.r - (v.pr ?? v.r)) / Math.max(dt, 1e-3), fx = Math.sin(v.r) * 0.8, fz = Math.cos(v.r) * 0.8;
    v.pr = v.r;
    v.g.position.set(v.x, y, v.z); v.g.rotation.y = v.r;
    v.tilt.rotation.z = damp(v.tilt.rotation.z, clamp(turn * 0.12 * Math.min(1, v.v / 4), -0.32, 0.32), 6, dt);
    // na zboczu pojazd pochyla sie razem z droga
    v.tilt.rotation.x = damp(v.tilt.rotation.x, -Math.atan2(this.groundY(v.x + fx, v.z + fz) - this.groundY(v.x - fx, v.z - fz), 1.6), 9, dt);
    for (const p of this.pl) if (p.ride !== undefined) { const dz = K.dz[p.ride]; p.x = v.x + Math.sin(v.r) * dz; p.z = v.z + Math.cos(v.r) * dz; p.r = v.r; p.y = y + K.y; p.v = 0; p.a = 'sit'; }
    const mine = me.ride !== undefined;
    if (mine && !this.yawHold && v.v > 1) { this.yawU += wrapPi(v.r + PI - this.yawU) * (1 - Math.exp(-2.2 * dt)); this.yaw = this.yawU; }
    A.motor(mine && v.kind === 'skuter' ? 0.16 + 0.1 * Math.min(1, v.v / K.v) : 0, Math.abs(v.v));
    if (v.v > 2 && Math.random() < dt * 16) this.g.parts.emit(v.x - Math.sin(v.r) * 0.9, y + 0.15, v.z - Math.cos(v.r) * 0.9, { vy: 0.6, size: 0.2, grow: 0.7, life: 0.45, color: this.dust || 0xffffff, a: 0.55 });
  }
  extra() { const v = this.veh; return v.drv === this.my.i ? { vh: [+v.x.toFixed(2), +v.z.toFixed(2), +v.r.toFixed(2), +v.v.toFixed(1)] } : null; }
  hostSees(p, d) { const v = this.veh; if (d.vh && v.drv === p.i) [v.tx, v.tz, v.tr, v.tv] = d.vh; }

  // ------------------------------------------------------------ siec
  send(dt) {
    this.wT = (this.wT || 0) - dt;
    if (this.wT > 0 || this.g.solo) return;
    this.wT = 0.1;
    const q = this.qpack();
    if (q) this.g.net.send('w', { q });
  }
  onWorld(w) { this.qunpack(w.q); }
  snapshot() {
    const q = this.q, v = this.veh;
    if (q && !q.over) { this.on_qend({ ok: false, quiet: true }); this.offer = q.k; }
    for (const p of this.pl) if (p.ride !== undefined) this.on_dismount({ p: p.i });
    return { offer: this.offer, v: [v.x, v.z, v.r], off: this.brk.filter((b) => !b.on).map((b) => b.i) };
  }
  restore(s) {
    const v = this.veh;
    this.offer = s.offer;
    this.stationTags();
    [v.x, v.z, v.r] = s.v;
    for (const i of s.off) { const b = this.brk[i]; if (b) { b.on = false; b.m.visible = false; } }
  }

  // ------------------------------------------------------------ kamera za plecami
  camTurn(s, dt) {
    this.look(dt);
    if (s.m && !this.yawHold) this.yawU -= s.x * 0.85 * dt;
    this.yaw = this.yawU;
  }
  follow(dt) {
    const p = this.my, c = this.g.cam, sc = this.shotCam;
    if (sc && this.t < sc.until) { c.position.set(sc.x, sc.y, sc.z); c.lookAt(sc.lx, sc.ly, sc.lz); return; }
    const tall = c.aspect < 1, D0 = (p.ride !== undefined ? 8.8 : 7.2) * (tall ? 1.08 : 1), f = this.cf;
    if (!this.cfSet) { f.set(p.x, p.y, p.z); this.cfSet = true; this.camK = 1; this.tiltS = this.tilt ?? 0.5; }
    f.x = damp(f.x, p.x, 12, dt); f.z = damp(f.z, p.z, 12, dt); f.y = damp(f.y, p.ride === undefined ? p.y + (p.jy || 0) * 0.3 : p.y - this.veh.K.y, 5, dt);
    const sn = Math.sin(this.yaw), cs = Math.cos(this.yaw), T = (this.tiltS = damp(this.tiltS, this.tilt ?? 0.5, 10, dt));
    // budynek miedzy kamera a postacia: kamera podjezdza blizej
    let k = 1;
    for (let i = 1; i <= 8 && k === 1; i++) { const t = i / 8, x = f.x + sn * D0 * t, z = f.z + cs * D0 * t, y = f.y + 1.5 + D0 * T * t; if (this.walls.some((w) => x > w[0] - 0.35 && x < w[2] + 0.35 && z > w[1] - 0.35 && z < w[3] + 0.35 && y < w[4])) k = Math.max(0.2, t - 0.16); }
    this.camK = damp(this.camK, k, k < this.camK ? 14 : 3, dt);
    const D = D0 * this.camK, sh = (this.shake = Math.max(0, (this.shake || 0) - dt * 1.6));
    // patrzymy daleko przed postac: ona stoi w dolnej czesci kadru, a przed nia widac droge
    const ah = (tall ? 4.2 : 2.4) * clamp(1.4 - T, 0.35, 1), cx = f.x + sn * D, cz = f.z + cs * D, cy = f.y + 1.5 + D * T;
    // pod gorke kamera nie wchodzi w zbocze
    this.camUp = damp(this.camUp || 0, Math.max(0, this.groundY(cx, cz) + 2.2 - cy), 9, dt);
    c.position.set(cx + Math.sin(this.t * 71) * sh * 0.14, cy + this.camUp + Math.sin(this.t * 83) * sh * 0.12, cz);
    c.lookAt(f.x - sn * ah, f.y + 1.3, f.z - cs * ah);
  }
  /** zdjecie: kamera staje przed para (albo przed kim trzeba), blysk i odbitka do albumu */
  snap([x, z], P = this.pl) {
    const g = this.g, mx = P.reduce((a, p) => a + p.x, 0) / P.length, mz = P.reduce((a, p) => a + p.z, 0) / P.length, l = Math.hypot(x, z) || 1, ox = x / l, oz = z / l, y = this.groundY(mx, mz);
    if (P.includes(this.my)) this.my.r = Math.atan2(ox, oz);
    this.shotCam = { until: this.t + 2.5, x: mx + ox * 4.4, y: y + 1.7, z: mz + oz * 4.4, lx: mx, ly: y + 1.15, lz: mz };
    this.after(0.55, () => {
      A.play('photo');
      const fl = el('div.flash');
      add(fl); setTimeout(() => fl.remove(), 750);
      g.shot = (cv) => {
        try {
          const c = document.createElement('canvas'), W = 360, H = 300, k = Math.max(W / cv.width, H / cv.height), w = W / k, h = H / k;
          c.width = W; c.height = H;
          c.getContext('2d').drawImage(cv, (cv.width - w) / 2, (cv.height - h) * 0.45, w, h, 0, 0, W, H);
          const f = { u: c.toDataURL('image/jpeg', 0.72), m: this.M.name, d: new Date().toLocaleDateString('pl-PL') };
          bag.zdj.push(f); if (bag.zdj.length > 12) bag.zdj.shift();
          save();
          const ph = el('div.photo', null, el('img', { src: f.u, alt: '' }), el('span', null, `${f.m} · ${f.d}`));
          add(ph); setTimeout(() => ph.remove(), 3500);
        } catch (e) { console.warn('zdjecie', e); }
      };
    });
  }

  // ------------------------------------------------------------ klatka
  update(dt) {
    const g = this.g, p = this.my;
    this.slowK = this.pizzaT > this.t ? 1.22 : 1;
    if (this.live) {
      if (p.ride === 0) this.drive(dt); else if (p.ride === 1) { p.v = 0; this.look(dt); this.steer?.(dt); } else this.walk(dt);
      this.lerpPeer(dt);
      this.vehicle(dt);
      this.qtick(dt);
      if (g.net.host) { this.send(dt); this.refill(dt); }
      this.ui(dt);
    }
    for (const q of this.pl) if (q.ride === undefined) q.y = this.groundY(q.x, q.z);
    this.heroes(dt);
    this.bum(dt);
    this.folk(dt);
    const idle = !this.q;
    for (const s of this.stations) {
      if (s.grp.visible !== idle) s.grp.visible = idle;
      if (!idle || this.dist(p, s.x, s.z) > 40) continue;
      const hot = s.k === this.offer;
      s.ring.tick(this.t * (hot ? 1.6 : 1) + s.x);
      s.spin.rotation.y += dt * (hot ? 2.4 : 1.1); s.spin.position.y = 2.05 + Math.sin(this.t * 2 + s.z) * 0.13;
      s.beam.material.opacity = hot ? 0.36 + Math.sin(this.t * 4) * 0.12 : 0.2;
      if (hot && Math.random() < dt * 5) g.parts.sparkle(s.x + (Math.random() - 0.5) * 1.6, s.y + 0.4 + Math.random() * 2, s.z + (Math.random() - 0.5) * 1.6, 1, 0xffe08a);
    }
    if (this.blades) this.blades.rotation.z += dt * 0.9;
    this.more?.(dt);
    this.sky.tick(dt);
    this.snow.update(dt, g.cam, g.uScale);
    this.follow(dt);
  }
  folk(dt) {
    const p = this.my;
    for (const n of [...this.folkN, this.giver]) {
      if (this.dist(p, n.x, n.z) > 36) continue;
      const near = this.pl.reduce((a, q) => (this.dist(q, n.x, n.z) < this.dist(a, n.x, n.z) ? q : a));
      n.r += wrapPi((this.dist(near, n.x, n.z) < 4.5 ? Math.atan2(near.x - n.x, near.z - n.z) : n.r0) - n.r) * Math.min(1, dt * 4);
      n.n.group.rotation.y = n.r;
      n.n.group.position.y = (n.y0 ??= n.n.group.position.y) + this.hopNpc(n, dt);
      if (n.emoT && this.t > n.emoT) { n.emoT = 0; n.n.play(n === this.giver && this.offer && !this.q ? 'wave' : 'idle'); }
      n.n.update(dt);
    }
  }
  /** host dosypuje monet, zeby zawsze bylo co zbierac; oba telefony dostaja te same miejsca */
  refill(dt) {
    this.coinT = (this.coinT ?? 25) - dt;
    if (this.coinT > 0) return;
    this.coinT = 25;
    if (this.coins.left < 48) this.cast('coins', { l: this.floorSpots(10, { clear: 0.6, apart: 2, far: 6 }).map(([x, z]) => [+x.toFixed(1), +(this.groundY(x, z) + 0.32).toFixed(2), +z.toFixed(1)]) });
  }
  ui(dt) {
    const g = this.g, p = this.my, v = this.veh, o = this.peer;
    // przycisk: zadanie, pojazd, drzwi, elf, mieszkancy
    let c = this.qctx(false);
    if (!c && p.ride !== undefined) c = { icon: 'down', label: 'Zsiądź', fn: () => this.ask('dismount', { v: [+v.x.toFixed(2), +v.z.toFixed(2), +v.r.toFixed(2)] }) };
    if (!c && !p.busy && !p.c && !p.rd) {
      const d = this.doors.find((q) => this.dist(p, q.x, q.z) < 1.8), n = this.folkN.find((q) => this.dist(p, q.x, q.z) < 2.1), st = this.q ? null : this.stations.find((q) => this.dist(p, q.x, q.z) < 1.75);
      if (this.dist(p, v.x, v.z) < 2 && (v.drv < 0 || (v.pas < 0 && v.drv !== p.i))) c = { icon: v.kind === 'skuter' ? 'moto' : 'seat', label: v.drv < 0 ? 'Jedź' : 'Wsiądź', fn: () => this.ask('mount', {}) };
      else if (d) c = { icon: DOOR[d.k][0], label: DOOR[d.k][1], fn: () => this.door(d) };
      else if (st) c = { icon: 'flag', label: 'Graj', hot: true, st, fn: () => this.offerBox(st.k) };
      else if (!this.q && this.dist(p, this.giver.x, this.giver.z) < 2.4) c = { icon: 'talk', label: 'Mini gry', fn: () => this.gamesMenu() };
      else if (n) c = { icon: 'talk', label: 'Pogadaj', fn: () => this.chat(n) };
      else c = this.spotCtx?.(p) || null;
    }
    c ||= this.qctx(true);
    this.ctx = c;
    this.act.show(!!c);
    if (c) { this.act.set(c.icon, c.label, c.hot ? 'hot' : c.on ? 'on' : ''); this.act.progress(c.prog || 0); }
    if (this.qbox && !c?.st) { this.qbox.remove(); this.qbox = null; }

    // tabliczka zadania i strzalki
    const h = this.qhud(), n = this.qn, set = (e, t) => { if (e.textContent !== t) e.textContent = t; };
    n.box.classList.toggle('idle', !h); n.box.classList.toggle('low', !!h && h.t < 15);
    set(n.h, h ? h.name : `Mini gry: ${bag.quests}`); set(n.tm, h ? fmt(h.t) : '');
    set(n.p, h ? h.text : this.offer ? `Polecana: ${QUESTS[this.offer].name(this)} ★` : this.idleTip || 'Wejdź w świecące koło przy placu');
    n.barW.style.display = h && h.prog !== undefined ? '' : 'none';
    if (h && h.prog !== undefined) n.bar.style.width = clamp(h.prog, 0, 1) * 100 + '%';
    // strzalka: zadanie, cel wybrany na mapie albo polecana gra
    const G = this.guide, hs = this.offer && !this.q ? this.stationOf(this.offer) : null;
    if (G && (this.q || this.dist(p, G.x, G.z) < 2.6)) this.guide = null;
    const w = this.qway() || (this.guide ? [[G.x, G.z], G.t] : hs && p.ride === undefined && this.stations.every((s) => this.dist(p, s.x, s.z) > 7) ? [[hs.x, hs.z], 'Mini gra'] : null);
    this.wayQ.set(w ? this.tv.set(w[0][0], this.groundY(w[0][0], w[0][1]) + 1.2, w[0][1]) : null, g.cam, p, w?.[1]);
    this.wayP.set(o && this.dist(p, o.x, o.z) > 15 ? this.tv2.set(o.x, o.y + 1.4, o.z) : null, g.cam, p, o?.info.name);
    this.jumpB.show(p.ride === undefined);
  }
  dispose() {
    for (const k of ['KeyF', 'KeyE', 'Space', 'KeyM']) onKey(k, null);
    lookZone(false);
    this.pu?.off(); this.wayQ?.remove(); this.wayP?.remove();
    this.closeInv(); this.qbox?.remove(); this.mapM?.remove(); this.introM?.remove();
    A.motor(0);
    for (const s of this.stations || []) s.beam.material.dispose();
    this.beamG?.dispose(); this.beamTex?.dispose();
    this.gtex?.dispose();
    this.snow?.dispose();
    super.dispose();
  }
}
Object.assign(Town.prototype, questMixin);
