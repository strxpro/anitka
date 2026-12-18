// Drazek pojawia sie tam, gdzie dotkniesz. Drugi palec przeciagany w bok obraca kamere.
// Na komputerze: WASD/strzalki, E lub spacja = akcja, Q = elf, F = laska, Z/X = kamera.
const joy = { x: 0, y: 0, on: false };
const keys = new Set();
let el, knob, pid = null, ox = 0, oy = 0, lid = null, lx = 0, ly = 0, look = 0, lookV = 0, zone = false;
const R = 58;
export const drag = { x: 0, y: 0, down: false };
const taps = [];
const keyFns = {};

export function initInput() {
  el = document.getElementById('joy');
  knob = el.firstElementChild;
  const area = document.getElementById('touch');
  area.addEventListener('pointerdown', (e) => {
    taps.push({ x: e.clientX / innerWidth, y: e.clientY / innerHeight });
    // w otwartym swiecie prawa polowa ekranu obraca kamere, lewa to drazek
    if (pid !== null || (zone && e.clientX > innerWidth * 0.5)) { if (lid === null) { lid = e.pointerId; lx = e.clientX; ly = e.clientY; try { area.setPointerCapture(lid); } catch { /* syntetyczny wskaznik */ } } return; }
    pid = e.pointerId;
    try { area.setPointerCapture(pid); } catch { /* syntetyczny wskaznik */ }
    ox = e.clientX; oy = e.clientY;
    drag.down = true;
    joy.on = true;
    el.style.transform = `translate(${ox}px,${oy}px)`;
    el.classList.add('on');
    move(e);
  });
  const move = (e) => {
    if (e.pointerId === lid) { look += (e.clientX - lx) / innerWidth; lookV += (e.clientY - ly) / innerHeight; lx = e.clientX; ly = e.clientY; return; }
    if (e.pointerId !== pid) return;
    let dx = e.clientX - ox, dy = e.clientY - oy;
    const d = Math.hypot(dx, dy);
    if (d > R) { // srodek podaza za palcem
      ox += dx * (1 - R / d); oy += dy * (1 - R / d);
      dx *= R / d; dy *= R / d;
      el.style.transform = `translate(${ox}px,${oy}px)`;
    }
    joy.x = dx / R; joy.y = dy / R;
    knob.style.transform = `translate(${dx}px,${dy}px)`;
  };
  const up = (e) => {
    if (e.pointerId === lid) { lid = null; return; }
    if (e.pointerId !== pid) return;
    pid = null; joy.x = joy.y = 0; joy.on = false; drag.down = false;
    el.classList.remove('on');
    knob.style.transform = '';
  };
  area.addEventListener('pointermove', move);
  area.addEventListener('pointerup', up);
  area.addEventListener('pointercancel', up);
  addEventListener('keydown', (e) => {
    if (e.target.matches?.('input')) return;
    if (!e.repeat) keyFns[e.code]?.(true);
    keys.add(e.code);
    if (['ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
  });
  addEventListener('keyup', (e) => { keys.delete(e.code); keyFns[e.code]?.(false); });
  addEventListener('blur', () => keys.clear());
  for (const t of ['gesturestart', 'dblclick', 'contextmenu']) document.addEventListener(t, (e) => e.preventDefault());
}
export const onKey = (code, fn) => (keyFns[code] = fn);
export function readStick() {
  let x = joy.x, y = joy.y;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
  if (keys.has('ShiftLeft')) { x *= 0.5; y *= 0.5; }
  const d = Math.hypot(x, y);
  if (d < 0.14) return { x: 0, y: 0, m: 0 };
  const m = Math.min(1, d);
  return { x: (x / d) * m, y: (y / d) * m, m };
}
/** o ile ekranow przesunal sie palec obracajacy kamere od ostatniego odczytu */
export function readLook(dt = 0) {
  const v = look + ((keys.has('KeyX') ? 1 : 0) - (keys.has('KeyZ') ? 1 : 0)) * dt * 0.5;
  look = 0;
  return v;
}
/** to samo w pionie: palec w gore albo w dol */
export function readLookV(dt = 0) {
  const v = lookV + ((keys.has('KeyC') ? 1 : 0) - (keys.has('KeyV') ? 1 : 0)) * dt * 0.5;
  lookV = 0;
  return v;
}
/** otwarty swiat: prawa polowa ekranu to kamera */
export const lookZone = (on) => { zone = !!on; };
export const takeTaps = () => taps.splice(0);
export const releaseStick = () => { pid = null; lid = null; look = lookV = 0; joy.x = joy.y = 0; el?.classList.remove('on'); };
