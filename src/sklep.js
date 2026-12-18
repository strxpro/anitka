// Sklep: stroje, dodatki, laski, malowanie san i ulepszenia. Dotkniecie rzeczy to przymiarka; monety schodza dopiero po "Kup".
import * as A from './audio.js';
import { add, el, button, seg, ICON } from './ui.js';
import { SKINS } from './character.js';
import { bag, owns, pay, save, UP, upLvl, onCoins } from './profil.js';
import { Preview } from './podglad.js';

export const HEAD = [['a_kokarda', 'Kokarda', 45], ['a_okulary', 'Serduszka', 60], ['a_nauszniki', 'Nauszniki', 70], ['a_poroze', 'Poroże', 90], ['a_uszy', 'Jamnicze uszy', 110], ['a_gondolier', 'Gondolier', 130], ['a_kucharz', 'Kucharz', 130], ['a_aureola', 'Aureola', 180], ['a_korona', 'Korona', 350]];
export const BACK = [['a_skrzydla', 'Skrzydła', 220], ['a_plecak', 'Odrzutowiec', 260]];
export const CANE = [['w_laska', 'Laska', 0], ['w_lizak', 'Wielki lizak', 120], ['w_mlot', 'Piernikowy młot', 240]];
export const PAINT = { roz: ['Różowe', 0, 'FF6FA8', 'E0417F', 'D5263A', 'FFE9CF'], rosso: ['Rosso Corsa', 110, 'DC1B32', '9C1B2E', 'FFC94D', 'FFF6EC'], mieta: ['Miętowe', 110, '7FD8C4', '3E9C95', 'FF6FA8', 'FFF6EC'], noc: ['Nocne niebo', 160, '2C3C78', '1C2854', 'FFC94D', 'DCE6FF'], zloto: ['Złote', 320, 'F4B83F', 'C98A1E', 'D5263A', 'FFF6EC'], goz: ['Goździkowe', 160, 'FFC2D6', 'FF8FB6', 'E0417F', 'FFFFFF'] };
export const NAMES = Object.fromEntries([...HEAD, ...BACK, ...CANE].map(([i, n]) => [i, n]));
/** fabryka san do podgladu: podaje ja lobby (sklep nie zna scen) */
export const kit = { sleigh: null };

const coinI = '<i class="coin"></i>';
export const purse = () => {
  const n = el('b', null, String(bag.c)), w = el('div.purse', { 'aria-label': 'Monety' }, el('i.coin'), n);
  let shown = bag.c, raf = 0;
  w.off = onCoins((c, d) => {
    w.classList.remove('bump'); void w.offsetWidth; w.classList.add('bump');
    if (d < 0) { cancelAnimationFrame(raf); shown = c; n.textContent = c; return; }
    cancelAnimationFrame(raf);
    const step = () => { shown += Math.max(1, Math.ceil((bag.c - shown) / 8)); if (shown >= bag.c) shown = bag.c; n.textContent = shown; if (shown !== bag.c) raf = requestAnimationFrame(step); };
    step();
  });
  return w;
};

const TABS = [['stroje', 'Stroje'], ['dodatki', 'Dodatki'], ['sprzet', 'Sprzęt'], ['ulepszenia', 'Ulepszenia']];
const BASE_VIEW = { stroje: 'body', dodatki: 'head', sprzet: 'cane' };

/** okno sklepu; po kazdym zakupie i przebraniu wola onChange (nowy wyglad idzie na drugi telefon) */
export function openShop(g, { onChange, onClose, tab = 'stroje' } = {}) {
  const me = g.players[g.me];
  const sw = (a, b, c) => `background:linear-gradient(100deg,#${a} 0 58%,#${b} 58% 72%,#${c} 72%)`;
  const LIST = {
    stroje: SKINS[me.char].map((k, i) => ({ slot: 'skin', key: i, id: `s:${me.char}:${i}`, free: !k.price, price: k.price || 0, name: k.name, sub: k.parts[0] === 'suit' ? 'kombinezon' : 'płaszcz', sw: sw(k.pal.primary || 'C9283C', k.pal.trim || 'FFF6EC', k.pal.secondary || '8E1B30'), view: 'body' })),
    dodatki: [...HEAD.map(([i, n, p]) => ({ slot: 'h', key: i, id: i, price: p, name: n, sub: 'na głowę', img: i, view: 'head' })), ...BACK.map(([i, n, p]) => ({ slot: 'b', key: i, id: i, price: p, name: n, sub: 'na plecy', img: i, view: 'back' }))],
    sprzet: [...CANE.map(([i, n, p]) => ({ slot: 'w', key: i, id: i, price: p, free: !p, name: n, sub: 'do rozbijania', img: i, view: 'cane' })), ...Object.entries(PAINT).map(([k, [n, p, a, b, c]]) => ({ slot: 's', key: k, id: 'sl:' + k, price: p, free: !p, name: n, sub: 'lakier na sanie', sw: sw(a, c, b), view: 'sleigh' }))],
  };
  const owned = (it) => !!it.free || owns(it.id);
  const isOn = (it) => (it.slot === 'skin' ? me.skin === it.key : bag.eq[it.slot] === it.key);
  const equip = (it) => { if (it.slot === 'skin') me.skin = it.key; else bag.eq[it.slot] = it.key; };
  let sel = null, pv = null;

  const pu = purse(), grid = el('div.shopgrid'), bar = el('div.buybar'), badge = el('div.trying'), stage = el('div.stage3', null, badge, el('small', null, 'przeciągnij, żeby obrócić'));
  const m = el('div.modal.shop');
  const close = () => { pu.off(); pv?.dispose(); m.remove(); A.play('back'); onClose?.(); };
  const nope = () => { A.play('bad'); pu.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-8px)' }, { transform: 'translateX(8px)' }, { transform: 'translateX(0)' }], 220); };
  /** co widac w przymierzalni: to, co mam na sobie, plus wybrana rzecz */
  const look = () => {
    const wear = { h: bag.eq.h, b: bag.eq.b, w: bag.eq.w }, o = { char: me.char, skin: me.skin, hair: me.hair, wear, paint: bag.eq.s };
    if (sel?.slot === 'skin') o.skin = sel.key; else if (sel?.slot === 's') o.paint = sel.key; else if (sel) wear[sel.slot] = sel.key;
    return o;
  };
  const show = (pop) => pv?.show(look(), sel?.view || BASE_VIEW[tab] || 'body', pop);
  const confetti = () => {
    const C = ['#ffc94d', '#ff6fa8', '#fff1e3', '#5fd08a', '#8fd3f0'];
    for (let i = 0; i < 18; i++) {
      const a = Math.random() * 6.28, d = 60 + Math.random() * 110, n = el('i.cf', { style: `--x:${Math.cos(a) * d}px;--y:${Math.sin(a) * d - 40}px;--r:${(Math.random() - 0.5) * 720}deg;background:${C[i % C.length]}` });
      stage.append(n);
      setTimeout(() => n.remove(), 900);
    }
  };
  const done = (bought) => {
    save();
    onChange?.();
    if (bought) { pv?.cheer(); confetti(); A.play('buy'); A.buzz(25); }
    draw();
  };
  const buy = () => { const it = sel; if (!it || owned(it)) return; if (!pay(it.price)) return nope(); bag.own[it.id] = 1; equip(it); done(true); };
  const wear = () => { if (!sel || !owned(sel)) return; equip(sel); A.play('pick'); done(false); show(true); };
  const off = () => { if (!sel) return; bag.eq[sel.slot] = null; sel = null; A.play('back'); done(false); };
  const pick = (it) => { sel = sel === it && !isOn(it) && !owned(it) ? null : it; A.play('pick'); draw(true); };

  const tile = (it) => {
    const has = owned(it), on = isOn(it);
    return el('button.good' + (sel === it ? '.sel' : '') + (on ? '.on' : '') + (has ? '.has' : '') + (!has && bag.c < it.price ? '.poor' : ''), { type: 'button', 'aria-pressed': String(sel === it), onclick: () => pick(it) },
      it.img ? el('img', { src: `/icons/${it.img}.png`, alt: '', draggable: 'false' }) : el('i.sw', { style: it.sw }), el('span', null, it.name),
      el('em', { html: on ? 'Założone' : has ? 'Masz' : coinI + it.price }));
  };
  const upgrade = ([k, u]) => {
    const l = upLvl(k), full = l >= u.max, price = u.cost[l];
    return el('div.upg', null, el('div', null, el('b', null, u.name), el('p', null, u.txt), el('div.pips', { html: Array.from({ length: u.max }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('') })),
      el('button.btn' + (full ? '.alt' : '.gold'), { type: 'button', disabled: full, html: full ? 'Maks' : `Kup ${coinI}${price}`, onclick: () => { if (!pay(price)) return nope(); bag.up[k] = l + 1; A.play('perfect'); pv?.cheer(); save(); onChange?.(); draw(); } }));
  };
  const drawBar = () => {
    if (tab === 'ulepszenia') return bar.replaceChildren(el('p', null, 'Ulepszenia działają od razu i zostają na zawsze.'));
    if (!sel) return bar.replaceChildren(el('p', null, 'Dotknij rzeczy, żeby ją przymierzyć. Monety schodzą dopiero po „Kup”.'));
    const has = owned(sel), on = isOn(sel), lack = sel.price - bag.c;
    const b = !has ? (lack > 0 ? el('button.btn.alt', { type: 'button', onclick: nope, html: `Brakuje ${coinI}${lack}` }) : el('button.btn.gold', { type: 'button', onclick: buy, html: `Kup · ${coinI}${sel.price}` }))
      : !on ? button('btn', 'Załóż', wear) : sel.slot === 'h' || sel.slot === 'b' ? button('btn.alt', 'Zdejmij', off) : el('button.btn.alt', { type: 'button', disabled: true }, 'Założone');
    bar.replaceChildren(el('div', null, el('b', null, sel.name), el('span', null, has ? (on ? 'masz na sobie' : 'kupione, w szafie') : sel.sub)), b);
  };
  const draw = (pop) => {
    const top = grid.scrollTop, up = tab === 'ulepszenia';
    m.classList.toggle('noprev', up);
    grid.className = 'shopgrid' + (up ? ' wide' : '');
    grid.replaceChildren(...(up ? Object.entries(UP).map(upgrade) : LIST[tab].map(tile)));
    grid.scrollTop = top;
    const trying = sel && !owned(sel);
    badge.textContent = trying ? 'Przymiarka' : '';
    badge.classList.toggle('on', !!trying);
    drawBar();
    if (!up) show(pop);
  };

  m.append(el('div.card', null,
    el('div.shophead', null, el('h2', null, 'Sklep'), pu, el('button.ico', { type: 'button', 'aria-label': 'Zamknij sklep', html: ICON.x, onclick: close })),
    stage,
    seg(TABS, tab, (v) => { tab = v; sel = null; grid.scrollTop = 0; draw(); }),
    grid, bar));
  add(m);
  try { pv = new Preview(stage, kit.sleigh); } catch (e) { console.warn('przymierzalnia', e); stage.classList.add('off'); }
  draw();
  return close;
}
