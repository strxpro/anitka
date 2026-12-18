import * as A from './audio.js';
import { el, ICON } from './ui.js';

// Tresc listu jest w pliku list.txt (nie trafia do repozytorium); wkleja ja vite.config.js.
// Akapity dzieli pusta linia: pierwszy to powitanie, ostatni to podpis.
/* global __LIST__ */
// Po liniach "=== obrazek" sa krotkie listy do znalezienia w grze: pierwszy akapit to tytul, reszta to tresc.
// "=== obrazek @charles" to list, ktory wrecza Charles na wybrzezu; ostatni akapit zaczety od "~" jest wtedy podpisem.
const par = (s) => s.split(/\n\s*\n/).map((q) => q.trim()).filter(Boolean);
const [head, ...rest] = __LIST__.split(/^===[ \t]*([^\s@]*)(?:[ \t]*@(\w+))?[ \t]*$/m), P = par(head);
export const LISTY = [{ powitanie: P[0], akapity: P.slice(1, -1), podpis: P.at(-1), ikona: 'gozdziki' }];
for (let i = 0; i + 2 < rest.length; i += 3) {
  const q = par(rest[i + 2]), own = q.length > 1 && q.at(-1).startsWith('~');
  if (q.length) LISTY.push({ powitanie: q[0], akapity: q.slice(1, own ? -1 : undefined), podpis: own ? q.at(-1).slice(1).trim() : P.at(-1), ikona: rest[i] || 'gozdziki', tag: rest[i + 1] || undefined });
}
// bez wpisu w list.txt Charles i tak ma co wreczyc
if (!LISTY.some((l) => l.tag === 'charles')) LISTY.push({ powitanie: 'Ciao, Anitka!', akapity: ['Podobno prowadzisz sanie szybciej niż ja bolid. Trzymam kciuki za każdy Twój wyścig.', 'A ten list kazał mi oddać ktoś, kto kibicuje Ci najmocniej na świecie. Poznasz go po czapce Mikołaja.'], podpis: 'Charles', ikona: 'kask', tag: 'charles' });
/** numer listu o danym znaczniku */
export const tagged = (tag) => LISTY.findIndex((l) => l.tag === tag);

// co list, to inna koperta, inne wejscie i co innego sypie sie z nieba
const SNOW = (c) => `<svg viewBox="0 0 40 40" fill="none" stroke="${c}" stroke-width="3.500" stroke-linecap="round"><path d="M20 4v32M6 12l28 16M34 12L6 28M15 7l5 5 5-5M15 33l5-5 5 5"/></svg>`;
const HEART = (c) => `<svg viewBox="0 0 40 40"><path d="M20 35C6 25 3 17 6 11c3-6 11-6 14 1 3-7 11-7 14-1 3 6 0 14-14 24z" fill="${c}"/></svg>`;
const STAR = (c) => `<svg viewBox="0 0 40 40"><path d="M20 3l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z" fill="${c}"/></svg>`;

const PETAL = (c) => `<svg viewBox="0 0 40 40"><path d="M20 38C9 31 3 21 6 12c2-2 4 0 5-3s3-5 6-3 3-4 6-2 1 3 5 2 3 4 6 6c2 10-4 19-14 26z" fill="${c}"/><path d="M20 36c-2-9-3-16-1-25" stroke="#fff" stroke-opacity=".35" stroke-width="1.600" fill="none"/></svg>`;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** koperta z pieczecia, rozkladany papier i pismo slowo po slowie */
export async function openLetter(root, { id = 0, btn = 'Wyślij buziaka', onKiss, onDone } = {}) {
  const L = LISTY[id], k = id % 4, rain = [PETAL, STAR, SNOW, HEART][k];
  const env = el('div.env.k' + k, null, el('div.back'), el('div.inner'), el('div.front'), el('div.flap'), el('div.to', null, 'Dla Anitki'),
    el('button.seal', { type: 'button', 'aria-label': 'Złam pieczęć i otwórz list', html: ICON.seal }));
  const hint = el('div', { class: 'it', style: 'position:absolute;bottom:calc(13% + var(--sb));left:0;right:0;text-align:center;font-size:25px' }, 'Złam pieczęć');
  const wrap = el('div.letterwrap', null, env, hint);
  root.append(wrap);
  A.play('whoosh');
  const C = [['#ff6fa8', '#ffa9c6', '#e0417f', '#ffd6e4', '#d5263a'], ['#ffc94d', '#ffe3a1', '#fff1de'], ['#cfe4ff', '#ffffff', '#8fb8ee'], ['#ff6fa8', '#d5263a', '#ffa9c6']][k];
  const petals = setInterval(() => {
    if (!wrap.isConnected) return clearInterval(petals);
    const p = el('div.petal', { html: rain(C[(Math.random() * C.length) | 0]), style: `left:${Math.random() * 100}%;--dx:${(Math.random() - 0.5) * 220}px;--r:${200 + Math.random() * 500}deg;animation-duration:${6 + Math.random() * 5}s;width:${16 + Math.random() * 16}px` });
    wrap.append(p);
    p.onanimationend = () => p.remove();
  }, 330);
  const close = () => { clearInterval(petals); wrap.remove(); };
  await new Promise((r) => { env.querySelector('.seal').onclick = r; });
  hint.remove();
  A.unlock(); A.stopMusic(); A.play('seal'); A.buzz(30);
  env.classList.add('open');
  await wait(620); A.play('paper');
  env.classList.add('pull');
  A.playMusic('letter', 1.1);
  await wait(1050);
  env.classList.add('gone');
  await wait(450); A.play('paper');

  // pismo
  let t = 0.9;
  const words = (txt) => txt.split(' ').flatMap((w) => { const s = el('span.w', { style: `animation-delay:${t.toFixed(2)}s` }, w); t += 0.075 + w.length * 0.016 + (/[.,!?]$/.test(w) ? 0.22 : 0); return [s, ' ']; });
  const paper = el('div.paper.k' + k, { role: 'document', tabindex: '0' });
  paper.append(el('p', { style: 'font-size:33px;color:var(--hot)' }, words(L.powitanie)));
  for (const a of L.akapity) { t += 0.25; paper.append(el('p', null, words(a))); }
  t += 0.3;
  paper.append(el('div.sig', null, words(L.podpis)));
  const img = el('img', { src: `/icons/${L.ikona}.png`, alt: '', style: `display:block;width:124px;height:124px;margin:-46px 0 2px -8px;opacity:0;animation:ink .6s ${t}s both` });
  const kiss = el('button.btn', { type: 'button', style: `animation-delay:${t + 0.4}s`, onclick: () => { kiss.disabled = true; if (!onKiss) { A.play('paper'); A.stopMusic(); close(); onDone?.(); return; } A.play('perfect'); onKiss(); kiss.textContent = 'Wysłano!'; setTimeout(() => { close(); onDone?.(); }, 900); } }, btn);
  // obrazek z listem szykuje sie w tle, zeby przycisk mogl go od razu oddac telefonowi (zapis w zdjeciach albo wyslanie)
  const save = el('button.btn.alt.save', { type: 'button', disabled: true, style: `animation-delay:${t + 0.6}s` }, el('i', { html: ICON.share || '' }), 'Zapisz lub wyślij');
  let file = null;
  letterFile(id).then((f) => { file = f; save.disabled = false; }).catch((e) => { console.warn('list jako obrazek', e); save.remove(); });
  save.onclick = async () => {
    if (!file) return;
    A.play('tap');
    const r = await shareFile(file);
    if (r === 'saved') { save.lastChild.textContent = 'Zapisano w pobranych'; setTimeout(() => (save.lastChild.textContent = 'Zapisz lub wyślij'), 2200); }
  };
  paper.append(img, kiss, save);
  env.remove();
  wrap.append(paper);
  // dotkniecie papieru: pokaz od razu calosc
  let fast = false;
  const tip = el('div.lettertip', null, 'Dotknij listu, żeby pokazać całość');
  if (t > 9) { wrap.append(tip); }
  paper.addEventListener('click', (e) => { if (fast || kiss.contains(e.target) || save.contains(e.target)) return; fast = true; tip.remove(); paper.querySelectorAll('.w, img, .btn').forEach((n) => (n.style.animation = 'none', n.style.opacity = 1)); });
  setTimeout(() => tip.remove(), (t + 0.5) * 1000);
  // tekst dluzszy niz ekran przewija sie za pismem
  const follow = setInterval(() => {
    if (!paper.isConnected) return clearInterval(follow);
    if (fast || paper.scrollHeight <= paper.clientHeight + 4) return;
    const now = [...paper.querySelectorAll('.w')].filter((n) => +getComputedStyle(n).opacity > 0.3).pop();
    if (now) paper.scrollTo({ top: Math.max(0, now.offsetTop - paper.clientHeight * 0.72), behavior: 'smooth' });
    if (kiss.isConnected && +getComputedStyle(kiss).opacity > 0.5) { paper.scrollTo({ top: 9999, behavior: 'smooth' }); clearInterval(follow); }
  }, 350);
  return close;
}

const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
/** list narysowany na kartce: plik PNG, ktory telefon zapisze w zdjeciach albo wysle dalej */
export async function letterFile(id) {
  const L = LISTY[id], W = 1080, M = 100, F1 = "600 88px 'Caveat', cursive", F2 = "600 62px 'Caveat', cursive";
  await Promise.all([document.fonts.load(F2, [L.powitanie, ...L.akapity, L.podpis].join(' ')), document.fonts.load("600 30px 'Barlow Condensed'", 'Scuderia Mikołaj')]).catch(() => {});
  const icon = await loadImg(`/icons/${L.ikona}.png`).catch(() => null);
  const c = document.createElement('canvas'), x = c.getContext('2d');
  const lines = (txt, font) => { x.font = font; const out = []; let l = ''; for (const w of txt.split(/\s+/)) { const t = l ? l + ' ' + w : w; if (l && x.measureText(t).width > W - 2 * M) { out.push(l); l = w; } else l = t; } if (l) out.push(l); return out; };
  const head = lines(L.powitanie, F1), body = L.akapity.map((a) => lines(a, F2));
  const H = 170 + head.length * 98 + 24 + body.reduce((s, b) => s + b.length * 78 + 36, 0) + 330 + 110;
  c.width = W; c.height = H;
  x.fillStyle = '#fff8ee'; x.fillRect(0, 0, W, H);
  // pasek jak na kopercie lotniczej, u gory i u dolu
  const band = (y) => { for (let i = -1, n = 0; i * 62 < W + 62; i++, n++) { x.fillStyle = n % 2 ? '#ff6fa8' : '#d5263a'; x.beginPath(); x.moveTo(i * 62, y + 30); x.lineTo(i * 62 + 18, y); x.lineTo(i * 62 + 48, y); x.lineTo(i * 62 + 30, y + 30); x.fill(); } };
  band(0); band(H - 30);
  let y = 200;
  x.textBaseline = 'alphabetic'; x.fillStyle = '#e0417f'; x.font = F1;
  for (const l of head) { x.fillText(l, M, y); y += 98; }
  y += 24; x.fillStyle = '#43243a'; x.font = F2;
  for (const b of body) { for (const l of b) { x.fillText(l, M, y); y += 78; } y += 36; }
  x.save(); x.translate(W - M, y + 80); x.rotate(-0.05); x.textAlign = 'right'; x.fillStyle = '#e0417f'; x.font = "600 92px 'Caveat', cursive"; x.fillText(L.podpis, 0, 0); x.restore();
  if (icon) x.drawImage(icon, M - 26, y + 60, 250, 250);
  x.textAlign = 'center'; x.fillStyle = 'rgba(67,36,58,.45)'; x.font = "600 30px 'Barlow Condensed', sans-serif";
  x.fillText(`Scuderia Mikołaj · ${id ? 'list nr ' + id : 'list z finału'}`, W / 2, H - 58);
  const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
  return new File([blob], `list-${String(id).padStart(2, '0')}.png`, { type: 'image/png' });
}
/** oddaje plik telefonowi: okno udostepniania (tam jest tez "Zachowaj obraz"), a gdzie go nie ma, zwykle pobranie */
export async function shareFile(file) {
  try { if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); return 'shared'; } } catch (e) { if (e?.name === 'AbortError') return 'abort'; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = file.name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  return 'saved';
}
