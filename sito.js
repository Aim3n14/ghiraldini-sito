'use strict';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), dolce = x => (x = lim(x), x * x * (3 - 2 * x)), tra = (a, b, x) => dolce((x - a) / (b - a));
const calma = matchMedia('(prefers-reduced-motion:reduce)').matches, TELEFONO = matchMedia('(max-width:760px) and (orientation:portrait),(max-width:760px) and (min-height:501px)'), stretto = () => TELEFONO.matches;
const barra = () => 0; /* la barra è trasparente: ogni sezione arriva a filo dello schermo */

/* ---------- le soste: ogni immagine ferma del percorso ---------- */
/* poi = come si passa alla sosta seguente: lama, stendi (direzione), video */
const SOSTE = [
  { g: 'inizio', img: 'sera', poi: { t: 'lama', l: 1.7 } },
  { g: 'dove', img: 'raggi', poi: { t: 'lama', l: .8 } },
  { g: 'problema', img: 'prima', poi: { t: 'video', v: 'v1', l: 1.5 } },
  { g: 'bitume', img: 'b0', poi: { t: 'stendi', d: [.86, .3, .3, .5], l: .7 } },
  { g: 'bitume', img: 'b1', poi: { t: 'stendi', d: [.86, .3, .3, .5], l: .7 } },
  { g: 'bitume', img: 'b2', poi: { t: 'stendi', d: [.86, .3, .3, .5], l: .7 } },
  { g: 'bitume', img: 'b3', poi: { t: 'stendi', d: [.86, .3, .3, .5], l: .7 } },
  { g: 'bitume', img: 'b4', poi: { t: 'video', v: 'v2', l: 1.4 } },
  { g: 'sintetico', img: 's0', poi: { t: 'stendi', d: [.34, .3, .86, .3], l: .8 } },
  { g: 'sintetico', img: 's1', poi: { t: 'stendi', d: [.34, .3, .86, .3], l: .8 } },
  { g: 'sintetico', img: 's2', poi: { t: 'video', v: 'v3', l: 1.4 } },
  { g: 'terrazze', img: 't0', poi: { t: 'stendi', d: [.36, .6, .95, .5], l: .7 } },
  { g: 'terrazze', img: 't1', poi: { t: 'stendi', d: [.36, .6, .95, .5], l: .7 } },
  { g: 'terrazze', img: 't2', poi: { t: 'stendi', d: [.95, .3, .36, .7], l: .7 } },
  { g: 'terrazze', img: 't3', poi: { t: 'video', v: 'v4', l: 1.4 } },
  { g: 'fondazioni', img: 'f0', poi: { t: 'stendi', d: [.5, 1, .5, .24], l: .8 } },
  { g: 'fondazioni', img: 'f1', poi: { t: 'stendi', d: [.1, .5, .95, .5], l: .8 } },
  { g: 'fondazioni', img: 'f2', poi: { t: 'video', v: 'v5', l: 1.5 } },
  { g: 'risultato', img: 'dopo' },
];
const LARGHE = new Set(['sera', 'raggi', 'prima', 'dopo']), FERMO = .3, RITMO = .5; /* quanto è lunga la casa: più bassi, più corta */
const SPOSTA = { b: .015, s: .05, t: .05, f: .1 };
/* sul telefono: centro orizzontale e larghezza (in larghezze di schermo) dell'immagine */
const TEL = { sera: [.53, 1.6], raggi: [.53, 1.6], prima: [.53, 1.6], dopo: [.53, 1.6], b: [.64, 1.75], s: [.62, 1.85], t: [.66, 1.8], f: [.42, 1.75] };

/* i testi della casa sono in index.html, così si leggono anche senza JavaScript; qui solo quante fasi ha ogni sistema */
const FASI = { bitume: 5, sintetico: 3, terrazze: 4, fondazioni: 3 };
for (const g in FASI) $$(`.blocco[data-g="${g}"] li`).forEach((e, n) => { e.dataset.passo = `Fase ${n + 1} di ${FASI[g]}`; });
const PUNTI = [['Coperture piane e capannoni', 'Membrana in bitume', 700, 690, 'su', 'bitume', .56], ['Coperture inclinate o curve', 'Membrana sintetica', 1672, 560, 'dx', 'sintetico', .72], ['Terrazze', 'Malta cementizia', 1950, 822, 'dx', 'terrazze', .82], ['Fondazioni e interrati', 'Membrana bentonitica', 1956, 1120, 'dx', 'fondazioni', .92]];

/* ---------- posizioni lungo lo scorrimento (in altezze di schermo) ---------- */
let pos = 0; SOSTE.forEach((s, i) => { s.a = pos; pos += i === SOSTE.length - 1 ? .5 : FERMO; s.b = pos; if (s.poi) pos += s.poi.l *= RITMO; });
const TOT = pos, prima = g => SOSTE.findIndex(s => s.g === g), VG = $('#viaggio');
VG.style.height = (TOT + 1) * 100 + 'vh';
const H = () => (VG.offsetHeight) / (TOT + 1), base = () => VG.offsetTop, yDi = i => base() + (i === 0 ? 0 : (SOSTE[i].a + SOSTE[i].b) / 2) * H();
function dove(p) { for (let i = 0; i < SOSTE.length; i++) { if (p <= SOSTE[i].b) return [i, 0]; const n = SOSTE[i + 1]; if (n && p < n.a) return [i, (p - SOSTE[i].b) / SOSTE[i].poi.l]; } return [SOSTE.length - 1, 0]; }

/* ---------- immagini ---------- */
const FOTO = {}, FILM = {};
const carica = src => new Promise(ok => { const im = new Image(); im.decoding = 'async'; im.onload = () => (im.decode ? im.decode().catch(() => {}) : Promise.resolve()).then(() => ok(im)); im.onerror = () => ok(null); im.src = src; });
const q = matchMedia('(min-width:1500px) and (min-height:501px),(min-width:761px) and (min-height:501px) and (min-resolution:1.3dppx)').matches ? '' : stretto() && !(navigator.connection && (navigator.connection.saveData || /2g|3g/.test(navigator.connection.effectiveType || ''))) ? 't/' : 'm/'; /* uguale ai preload di index.html; t/ = telefono ad alta definizione, m/ = leggere */
const NF = q ? 36 : 72, ANTE = {}; /* ANTE: anteprime leggere di tutta la casa, sempre pronte */
const immagine = n => (FOTO[n] && FOTO[n].im) || ANTE[n];
const prendi = n => FOTO[n] || (FOTO[n] = { p: carica(`img/${q}${n}.webp`).then(im => { if (im && FOTO[n]) FOTO[n].im = im; else delete FOTO[n]; sporco = true; return im; }) });
async function prendiFilm(v) { if (FILM[v]) return; const f = FILM[v] = []; const lav = async k => { for (let i = k; i < NF && FILM[v] === f; i += 8) f[i] = await carica(`img/${q}${v}/${String(i).padStart(2, '0')}.webp`); }; await Promise.all([...Array(8).keys()].map(lav)); f.pronto = f.filter(Boolean).length === NF; sporco = true; }
async function caricaTutto() { await prendi('sera').p; await Promise.all(SOSTE.slice(1).map(s => carica(`img/a/${s.img}.webp`).then(im => { ANTE[s.img] = im; sporco = true; }))); vicini(0); }
/* si carica solo ciò che sta per servire; i video lontani si liberano */
function vicini(i) { for (const k of [i, i + 1, i - 1, i + 2, i + 3]) if (SOSTE[k]) prendi(SOSTE[k].img); SOSTE.forEach((s, k) => { if (!s.poi || !s.poi.v) return; if (scrollY > 0 && k >= i - 1 && k <= i + 2) prendiFilm(s.poi.v); else if (Math.abs(k - i) > (stretto() ? 3 : 5)) delete FILM[s.poi.v]; }); if (stretto()) SOSTE.forEach((s, k) => { if (Math.abs(k - i) > 4 && s.img !== 'sera' && s.img !== 'prima' && FOTO[s.img] && FOTO[s.img].im) delete FOTO[s.img]; }); /* sul telefono si tiene in memoria solo ciò che è vicino */ }

/* ---------- disegno ---------- */
const T = $('#tela'), c = T.getContext('2d', { alpha: false }), T2 = document.createElement('canvas'), c2 = T2.getContext('2d'), T3 = document.createElement('canvas'), c3 = T3.getContext('2d');
let W = 0, A = 0, R = 1, sporco = true;
function misura() { const w = $('#palco').clientWidth, h = $('#palco').clientHeight, r = stretto() ? Math.min(devicePixelRatio || 1, 3, Math.sqrt(3.4e6 / (w * h || 1))) : Math.min(devicePixelRatio || 1, 1.75); if (w === W && h === A && r === R) return; W = w; A = h; R = r; for (const t of [T, T2, T3]) { t.width = Math.round(W * R); t.height = Math.round(A * R); } impagina(); sporco = true; }
/* sul telefono si misurano i testi e la casa va nello spazio libero: così regge anche con caratteri o zoom grandi */
const Z = { alto: 0, dove: [0, 0], lato: {} }; let PIEDE = 70;
function impagina() {
  const p = $('#palco').style, sotto = e => e.offsetTop + e.offsetHeight; if (!stretto()) { $$('.blocco.lato').forEach(e => e.style.removeProperty('--su')); Z.alto = Math.max(...['inizio', 'problema', 'risultato'].map(g => sotto($(`.blocco[data-g="${g}"]`)))); return; }
  PIEDE = W < 231 ? 16 : 70; Z.alto = Math.max(...['inizio', 'problema', 'risultato'].map(g => sotto($(`.blocco[data-g="${g}"]`)))); p.setProperty('--testo', Z.alto + 'px');
  for (const g in FASI) { const e = $(`.blocco[data-g="${g}"]`), giu = A - PIEDE - e.offsetHeight; Z.lato[g[0]] = Math.max(barra() + 64, Math.min(giu, Math.max(W * 1.14, giu * .88))); e.style.setProperty('--su', Z.lato[g[0]] + 'px'); }
  const l = $$('.punto a'), w = (W - 50) / 2; l.forEach(e => { e.style.cssText = `width:${w}px`; }); const r1 = Math.max(l[0].offsetHeight, l[1].offsetHeight), r2 = Math.max(l[2].offsetHeight, l[3].offsetHeight); Z.righe = [A - 18 - r2 - 10 - r1, A - 18 - r2, r1, r2]; const d = $('.blocco[data-g="dove"]'); d.classList.remove('corto'); if (Z.righe[0] - sotto(d) < 96) d.classList.add('corto'); Z.dove = [sotto(d), Z.righe[0]]; const s = $('.giu'); s.hidden = false; s.hidden = s.offsetWidth + $('.oltre').offsetWidth > W - 50;
}
if (document.fonts) document.fonts.ready.then(() => { if (!stretto()) { W = 0; sporco = true; } });
{ const rifai = new ResizeObserver(() => { if (stretto() && W) { W = 0; stato = ''; sporco = true; } }); $$('.blocco').forEach(e => rifai.observe(e)); }
/* dove cade l'immagine sullo schermo */
const ZOOM = { b1: 1.05, b2: 1.1, b3: 1.15, b4: 1.2, s1: 1.07, s2: 1.14, t1: 1.08, t2: 1.14, t3: 1.06, f1: 1.12, f2: 1.2 }, FUOCO = { b: [.6, .44], s: [.6, .24], t: [.66, .66], f: [.36, .62] };
function quadro(n) { const r = telaio(n), z = ZOOM[n]; if (!z) return r; const [x, y] = FUOCO[n[0]]; return { x: r.x - r.w * (z - 1) * x, y: r.y - r.h * (z - 1) * y, w: r.w * z, h: r.h * z }; }
function telaio(n) {
  const largo = LARGHE.has(n), rap = 16 / 9;
  if (stretto()) {
    const t = TEL[n] || TEL[n[0]]; let w, h, y;
    if (largo) { const su = (n === 'raggi' ? Z.dove[0] : Z.alto) + 6, giu = n === 'raggi' ? Z.dove[1] - 8 : A - PIEDE; h = Math.min(W * t[1] / rap, Math.max(W * (n === 'raggi' ? .34 : .44), (giu - su) / .6)); w = h * rap; y = Math.min((su + giu) / 2 - h * .655, giu + h * .03 - h * .95); } /* la casa occupa dal 35% al 95% dell'immagine */
    else { const fine = Z.lato[n[0]] + 52; h = Math.max(W * t[1] / rap, fine * 1.02); w = h * rap; y = lim((60 + fine - 60) / 2 - h * .5, fine - h, 0); }
    return { x: w < W ? (W - w) / 2 : lim(W / 2 - w * t[0], W - w, 0), y, w, h };
  }
  const b = 0, alt = A - b; let w = Math.max(W, alt * rap), h = w / rap;
  if (largo) { const m = Math.max(A * .75, (A * .985 - Z.alto - 10) / .595); if (h > m) { h = m; w = h * rap; } } /* monitor larghi e bassi: la casa (dal 32% al 91,5% dell'immagine) resta intera sotto il titolo */
  let y = largo ? A - h + Math.min(h * .045, 40) : b + (alt - h) * (n[0] === 'f' ? .5 : .3) + (n[0] === 's' ? A * .045 : 0); if (largo) y = Math.min(Math.max(y, Math.min(240, A * .27) - h * .2), A * .985 - h * .915);
  return { x: (W - w) / 2 + (largo ? 0 : W * SPOSTA[n[0]]), y, w, h };
}
const mescola = (a, b, f) => ({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, w: a.w + (b.w - a.w) * f, h: a.h + (b.h - a.h) * f });
const BORDI = new WeakMap(); /* monitor larghi: cielo e acqua continuano ai lati, sfumati e senza righe */
function bordi(im) {
  let b = BORDI.get(im); if (b) return b; const iw = im.naturalWidth, ih = im.naturalHeight, L = Math.round(iw * .04);
  b = [0, iw - L].map((sx, dx) => { const p = document.createElement('canvas'), kp = p.getContext('2d'); p.width = 1; p.height = 40; kp.imageSmoothingQuality = 'high'; kp.drawImage(im, sx, 0, L, ih, 0, 0, 1, 40); const f = document.createElement('canvas'), kf = f.getContext('2d'); f.width = 64; f.height = 400; kf.imageSmoothingQuality = 'high'; kf.drawImage(p, 0, 0, 1, 40, 0, 0, 64, 400); const g = kf.createLinearGradient(dx ? 64 : 0, 0, dx ? 0 : 64, 0); g.addColorStop(0, '#000'); g.addColorStop(.5, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); const pieno = document.createElement('canvas'); pieno.width = 4; pieno.height = 400; pieno.getContext('2d').drawImage(f, 0, 0, 4, 400, 0, 0, 4, 400); kf.globalCompositeOperation = 'destination-in'; kf.fillStyle = g; kf.fillRect(0, 0, 64, 400); return [pieno, f]; });
  BORDI.set(im, b); return b;
}
function stampa(k, im, r) { /* disegna e prolunga i bordi alto e basso */
  if (!im) return; const iw = im.naturalWidth, ih = im.naturalHeight; k.setTransform(R, 0, 0, R, 0, 0);
  if (r.w < W) { const d = r.x + r.w; k.drawImage(im, 0, 0, iw, 3, 0, 0, W, r.y + 1); k.drawImage(im, 0, 0, 3, ih, 0, r.y, r.x + 1, r.h); k.drawImage(im, iw - 3, 0, 3, ih, d - 1, r.y, W - d + 1, r.h); } else if (r.y > 0) k.drawImage(im, 0, 0, iw, 3, r.x, 0, r.w, r.y + 1); const g = r.y + r.h; if (g < A) k.drawImage(im, 0, ih - 3, iw, 3, r.x, g - 1, r.w, A - g + 1);
  if (r.x > 0 && r.w >= W) { k.save(); k.translate(r.x + .5, 0); k.scale(-1, 1); k.drawImage(im, 0, r.y, r.w, r.h); k.restore(); }
  k.drawImage(im, r.x, r.y, r.w, r.h);
  if (r.w < W - 1 && !stretto()) { const [s, d] = bordi(im), f = r.w * .05, x = r.x + r.w; k.drawImage(s[0], 0, r.y, r.x + 1, r.h); k.drawImage(s[1], r.x, r.y, f, r.h); k.drawImage(d[0], x - 1, r.y, W - x + 1, r.h); k.drawImage(d[1], x - f, r.y, f, r.h); }
  if (stretto() && g < A) { const z = k.createLinearGradient(0, g - r.h * .16, 0, g); z.addColorStop(0, 'rgba(5,7,12,0)'); z.addColorStop(1, '#05070c'); k.fillStyle = z; k.fillRect(0, g - r.h * .16, W, r.h * .16 + 1); k.fillStyle = '#05070c'; k.fillRect(0, g, W, A - g); }
}
/* linea blu: dove si ferma l'acqua, in frazioni dell'immagine */
const BLU = { b4: [[.334, .392], [.4705, .611], [.852, .469]], s2: [[.337, .148], [.4515, .362], [.834, .276]], t2: [[.348, .574], [.86, .905], [.977, .432]], t3: [[.348, .574], [.86, .905], [.977, .432]], f1: [[.3635, .322], [.3635, .965]], f2: [[.364, .322], [.364, .965]] };
let filo = 0, filoDi = '';
function blu(n, q) { const P = BLU[n]; if (!P || q <= 0) return; const r = quadro(n); c.save(); c.setTransform(R, 0, 0, R, 0, 0); c.beginPath(); let L = 0; P.forEach((p, i) => { const x = r.x + p[0] * r.w, y = r.y + p[1] * r.h; if (i) { L += Math.hypot(x - P.x, y - P.y); c.lineTo(x, y); } else c.moveTo(x, y); P.x = x; P.y = y; }); c.lineCap = c.lineJoin = 'round'; c.setLineDash([L * q, L * 2]); c.strokeStyle = 'rgba(44,98,255,.35)'; c.lineWidth = stretto() ? 9 : 14; c.stroke(); c.strokeStyle = '#4c80ff'; c.lineWidth = stretto() ? 2.5 : 4; c.stroke(); c.restore(); }
const LINEA = new Path2D('M291.5 683L309.4 682.4L310.3 710.9L1217.9 675.9L1218 455.8L1235 455.7L1235 479.8L1660.9 475L1661.2 452.3L1675.8 452.2L1669.5 833.8L1950 815.6L1950.3 805L1964.9 804.1L1956.2 1129.2L1979.4 1126.6L1978.9 1142.2L1235.5 1228.4L1235.7 1054.1');
const VIA = document.createElementNS('http://www.w3.org/2000/svg', 'path'); VIA.setAttribute('d', 'M291.5 683L309.4 682.4L310.3 710.9L1217.9 675.9L1218 455.8L1235 455.7L1235 479.8L1660.9 475L1661.2 452.3L1675.8 452.2L1669.5 833.8L1950 815.6L1950.3 805L1964.9 804.1L1956.2 1129.2L1979.4 1126.6L1978.9 1142.2L1235.5 1228.4L1235.7 1054.1'); const LUNGA = VIA.getTotalLength();
function scena(k, n, linea = 1, r = quadro(n)) {
  const im = immagine(n); if (n !== 'raggi') { if (im) stampa(k, im, r); else { k.setTransform(R, 0, 0, R, 0, 0); k.fillStyle = '#05070c'; k.fillRect(0, 0, W, A); } return !!im; }
  k.setTransform(R, 0, 0, R, 0, 0); const g = k.createRadialGradient(W * .52, r.y + r.h * .62, 0, W * .52, r.y + r.h * .62, r.w * .6); g.addColorStop(0, '#0b1630'); g.addColorStop(.75, '#05070c'); k.fillStyle = g; k.fillRect(0, 0, W, A);
  if (im) { if (W < 231) k.globalAlpha *= .3; k.globalCompositeOperation = 'lighter'; k.drawImage(im, r.x, r.y, r.w, r.h); k.globalCompositeOperation = 'source-over'; if (W < 231) k.globalAlpha /= .3; }
  if (linea > .002 && W > 230) { const s = r.w / 2400, p = VIA.getPointAtLength(LUNGA * linea); k.save(); k.translate(r.x, r.y); k.scale(s, s); k.lineJoin = k.lineCap = 'round'; k.setLineDash([LUNGA * linea, LUNGA]); k.strokeStyle = 'rgba(44,98,255,.28)'; k.lineWidth = 26; k.stroke(LINEA); k.strokeStyle = '#3d74ff'; k.lineWidth = 9; k.stroke(LINEA); k.setLineDash([]);
    if (linea < .995) { const d = k.createRadialGradient(p.x - 5, p.y - 6, 1, p.x, p.y, 20); d.addColorStop(0, '#fff'); d.addColorStop(.5, '#bcd3ff'); d.addColorStop(1, '#3b73ff'); k.fillStyle = 'rgba(127,166,255,.3)'; k.beginPath(); k.arc(p.x, p.y, 38, 0, 7); k.fill(); k.fillStyle = d; k.beginPath(); k.arc(p.x, p.y, 19, 0, 7); k.fill(); } k.restore(); }
  return !!im;
}
function lama(x) { c.setTransform(R, 0, 0, R, 0, 0); let g = c.createLinearGradient(x - 50, 0, x + 50, 0); g.addColorStop(0, 'rgba(92,141,255,0)'); g.addColorStop(.5, 'rgba(92,141,255,.5)'); g.addColorStop(1, 'rgba(92,141,255,0)'); c.fillStyle = g; c.fillRect(x - 50, 0, 100, A); c.fillStyle = '#e6eeff'; c.fillRect(x - 1, 0, 2, A); }
let inCorso = -1, conFilm = false;
function disegna(i, f) {
  const a = SOSTE[i], b = SOSTE[i + 1]; if (!f || a.poi.t !== 'video') inCorso = -1;
  if (!f || !b) { scena(c, a.img, 1); blu(a.img, dolce(filo)); if (a.g === 'risultato') confronta(); return; }
  if (a.poi.t === 'lama') { const primo = i === 0, s = primo ? tra(0, .42, f) : dolce(f), r = mescola(quadro(a.img), quadro(b.img), dolce(f)); scena(c, a.img, 1, r); c.save(); c.setTransform(R, 0, 0, R, 0, 0); c.beginPath(); c.rect(0, 0, W * s, A); c.clip(); scena(c, b.img, primo ? tra(.42, 1, f) : 1, r); c.restore(); if (s > .001 && s < .999) lama(W * s); return; }
  if (a.poi.t === 'stendi') { const r = mescola(quadro(a.img), quadro(b.img), dolce(f)); scena(c, a.img, 1, r); if (!immagine(b.img)) return; const d = a.poi.d, X = r.x + r.w * d[0], Y = r.y + r.h * d[1], X2 = r.x + r.w * d[2], Y2 = r.y + r.h * d[3]; c2.globalCompositeOperation = 'source-over'; scena(c2, b.img, 1, r); c2.setTransform(R, 0, 0, R, 0, 0); const g = c2.createLinearGradient(X, Y, X2, Y2), s = dolce(f) * 1.06; g.addColorStop(0, `rgba(0,0,0,${s > 0 ? 1 : 0})`); if (s < 1) { g.addColorStop(lim(s - .05), '#000'); g.addColorStop(lim(s), 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0)'); } c2.globalCompositeOperation = 'destination-in'; c2.fillStyle = s >= 1 ? '#000' : g; c2.fillRect(0, 0, W, A); c2.globalCompositeOperation = 'source-over'; c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(T2, 0, 0); return; }
  const film = FILM[a.poi.v]; if (inCorso !== i) { inCorso = i; conFilm = !!film && !!film.pronto; } const im = film && conFilm && (film[Math.round(f * (NF - 1))]), r = mescola(quadro(a.img), quadro(b.img), dolce(f)); /* video */
  const sfuma = (n, o) => { if (o <= 0) return; c.globalAlpha = o; scena(c, n); c.globalAlpha = 1; };
  if (im) { stampa(c, im, r); sfuma(a.img, 1 - f / .06); sfuma(b.img, (f - .92) / .08); } else { scena(c, a.img); sfuma(b.img, tra(.3, .7, f)); }
}
let taglio = 0, taglioVero = 50, mosso = false;
function confronta() { const x = W * taglio / 100; if (x <= 0 || !immagine('prima')) return; c.save(); c.setTransform(R, 0, 0, R, 0, 0); c.beginPath(); c.rect(0, 0, x, A); c.clip(); scena(c, 'prima'); c.restore(); }

/* ---------- ciclo ---------- */
const PALCO = $('#palco'); let v = 0, stato = '', salto = null, viaggioIn = true, ultimo = '', quieto = false, visto = '';
function giro() {
  requestAnimationFrame(giro); const ora = scrollY + '|' + innerWidth + '|' + innerHeight; if (quieto && ora === visto && !sporco && !salto) return; visto = ora; quieto = false; misura(); const y = scrollY - base(), t = lim(y / H(), 0, TOT); viaggioIn = y < VG.offsetHeight - A * .5;
  if (!viaggioIn && !salto) { v = t; quieto = true; if (sporco) { sporco = false; ultimo = ''; } evidenzia(); return; }
  v += (t - v) * (calma || salto ? 1 : .22); if (Math.abs(t - v) < .0008) v = t;
  const [i, f] = dove(v), ris = SOSTE[i].g === 'risultato' && !f;
  const mira = ris ? taglioVero : 0, dt = mira - taglio; if (Math.abs(dt) > .1) { taglio += dt * (mosso ? 1 : .09); sporco = true; } else taglio = mira;
  const fd = !f && BLU[SOSTE[i].img] ? SOSTE[i].img : ''; if (fd !== filoDi) { filo = 0; filoDi = fd; } if (fd && filo < 1) { filo = calma ? 1 : Math.min(1, filo + .022); sporco = true; }
  const st = i + '|' + f.toFixed(4);
  if (st !== ultimo || sporco || salto) { ultimo = st; sporco = false; disegna(i, f); if (salto) { const o = 1 - (performance.now() - salto.t) / 480; if (o <= 0) salto = null; else { c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = dolce(o); c.drawImage(T3, 0, 0); c.globalAlpha = 1; } sporco = true; } scrivi(i, f); }
  quieto = v === t && taglio === mira && (!fd || filo >= 1); PALCO.style.setProperty('--avanti', t / TOT); evidenzia();
}
function scrivi(i, f) {
  const a = SOSTE[i], b = SOSTE[i + 1], video = f && a.poi.t !== 'stendi'; let g = a.g, k = i;
  if (f) { if (a.poi.t === 'lama') g = i === 0 ? (f < .1 ? 'inizio' : f > .4 ? 'dove' : '') : (f < .2 ? 'dove' : f > .7 ? 'problema' : ''); else if (a.poi.t === 'video') g = f < .07 ? a.g : f > .93 ? b.g : ''; if (f > .5) k = i + 1; }
  const lato = !!FASI[g], chiave = g + k; const pt = i === 0 ? f : i === 1 ? (f < .06 ? 1 : 0) : 0, r = f && i < 2 ? mescola(quadro(a.img), quadro(b.img), dolce(f)) : quadro('raggi');
  $$('.punto').forEach((e, n) => { const P = PUNTI[n]; e.classList.toggle('on', pt > P[6] || pt === 1); e.style.left = r.x + P[2] / 2400 * r.w + 'px'; e.style.top = r.y + P[3] / 1350 * r.h + 'px'; const l = e.lastElementChild; if (stretto()) { const w = (W - 50) / 2, q = n > 1 ? 1 : 0; l.style.cssText = `width:${w}px;height:${Z.righe[2 + q]}px;left:${20 + (n % 2) * (w + 10) - parseFloat(e.style.left)}px;top:${Z.righe[q] - parseFloat(e.style.top)}px`; } else { l.style.cssText = ''; if (P[4] === 'dx') { const e2 = parseFloat(e.style.left) + 22 + l.offsetWidth - (W - 36); if (e2 > 0) l.style.left = 22 - e2 + 'px'; if (n === 3) l.style.top = '-64px'; } } });
  $('#confronto').classList.toggle('on', a.g === 'risultato' && !f); $('#confronto').style.setProperty('--x', taglio + '%'); if (stretto()) { const d = quadro('dopo'); $('#confronto').style.setProperty('--su', Math.max(Z.alto + 10, d.y + d.h * .2) + 'px'); $('#confronto').style.setProperty('--giu', Math.max(PIEDE, A - d.y - d.h) + 'px'); }
  if (chiave === stato) return; stato = chiave; if (lato && stretto()) PALCO.style.setProperty('--lato-su', Z.lato[g[0]] + 'px');
  $$('.blocco').forEach(e => { e.classList.toggle('on', e.dataset.g === g); }); $('.giu').classList.toggle('on', g === 'inizio'); PALCO.dataset.g = lato ? 'lato' : g; const o = $('.ombra'); o.classList.toggle('sx', lato); o.classList.toggle('su', !!g && !lato && g !== 'dove');
  if (lato) { const n = k - prima(g), bl = $(`.blocco[data-g="${g}"]`); bl.classList.toggle('fine', n === FASI[g] - 1); $$(`.blocco[data-g="${g}"] li`).forEach((e, j) => { e.classList.toggle('on', j === n); e.classList.toggle('fatto', j < n); e.firstElementChild.setAttribute('aria-current', j === n ? 'step' : 'false'); }); }
  vicini(i);
}
let voceOra = '', aperta = null; /* aperta: 'contatti', 'progetti' o niente */ const sez = ['servizi', 'come', 'storia', 'clienti', 'lavoro', 'domande'];
function evidenzia() {  let s = aperta || (viaggioIn ? SOSTE[dove(v)[0]].g : ''); if (!viaggioIn && !aperta) for (const id of sez) if ($('#' + id).getBoundingClientRect().top < innerHeight * .4) s = id; if (s === voceOra) return; voceOra = s; $$('.lista a').forEach(a => a.classList.toggle('qui', a.hash === '#' + s)); }

/* ---------- con le dita: un gesto, una fermata ---------- */
/* dentro la casa lo scorrimento libero è spento (touch-action in stile.css): ogni gesto fa partire il passaggio intero e nessun tocco lo interrompe */
const ingrandita = () => !!window.visualViewport && visualViewport.scale > 1.05, nellaCasa = e => !ingrandita() && !!(e.target.closest && e.target.closest('#palco'));
let gesto = null, meta = -1, metaDa = 0, trattieni = 0;
function passo(d) {
  const ora = performance.now(), U = SOSTE.length - 1; let n;
  if (anima && meta >= 0) { if (ora - metaDa < 320) return; n = meta + d; } else { const p = (scrollY - base()) / H(); if (p > TOT + .02) n = d > 0 ? U + 1 : U; else { const [i, f] = dove(p); n = f ? (d > 0 ? i + 1 : i) : i + d; } }
  if (n < 0) return; const t = (SOSTE[Math.min(n, n - d)] || {}).poi, ms = n > U || !t ? 650 : t.t === 'video' ? 1150 : n + (d < 0) === 1 ? 1100 : 760;
  clearTimeout(timer); scorri(n > U ? base() + VG.offsetHeight : yDi(n), ms); meta = Math.min(n, U + 1); metaDa = ora;
}
/* prima e dopo: la freccia segue il dito, da qualunque punto si trascini in orizzontale; partendo dalla freccia basta sfiorarla */
const sulRisultato = () => !anima && !salto && SOSTE[dove(v)[0]].g === 'risultato' && v <= TOT, sposta = x => { mosso = true; taglioVero = lim(x / W * 100, 5, 95); cur.value = taglioVero; sporco = true; quieto = false; };
$('#palco').addEventListener('touchstart', e => {
  if (e.touches.length > 1 || ingrandita()) { gesto = null; return; } const t = e.touches[0]; gesto = { x: t.clientX, y: t.clientY, modo: '' };
  if (sulRisultato() && !e.target.closest('a,button')) { gesto.puo = true; const l = $('#confronto i').getBoundingClientRect(), cy = l.top + l.height * .48 + 24; gesto.presa = Math.abs(t.clientX - l.left) < 40 && Math.abs(t.clientY - cy) < 44; gesto.scarto = gesto.presa ? l.left + 1 - t.clientX : 0; }
}, { passive: true });
$('#palco').addEventListener('touchmove', e => {
  if (!gesto) return; if (e.touches.length > 1) { gesto = null; return; } const t = e.touches[0], x = t.clientX - gesto.x, y = t.clientY - gesto.y, ax = Math.abs(x), ay = Math.abs(y);
  if (gesto.modo === 'cursore') return sposta(t.clientX + gesto.scarto);
  if (gesto.puo && ax > (gesto.presa ? 3 : 10) && ax > ay * (gesto.presa ? .6 : 1)) { gesto.modo = 'cursore'; return sposta(t.clientX + gesto.scarto); }
  if (ay < (gesto.presa ? 30 : 16) || ay < ax * 1.2) return; gesto = null; passo(y < 0 ? 1 : -1);
}, { passive: true });
$('#palco').addEventListener('touchend', () => { gesto = null; }, { passive: true });
if (window.visualViewport) visualViewport.addEventListener('resize', () => document.documentElement.classList.toggle('ingrandita', ingrandita()));
/* risalendo dalle altre sezioni lo slancio si ferma all'ultima fermata, invece di attraversare la casa */
function frena() { const u = yDi(SOSTE.length - 1), ora = performance.now(); if (anima || scrollY >= u) return; if (yPrec > u && matchMedia('(pointer:coarse)').matches && !salto && !ingrandita()) { trattieni = ora + 380; const r = document.documentElement.style; r.overflow = 'hidden'; setTimeout(() => { if (!sopra()) r.overflow = ''; }, 90); } if (ora < trattieni) scrollTo({ top: u, behavior: 'instant' }); }

/* ---------- mai fermi a metà di un passaggio ---------- */
let richiesta = 0, anima = 0, timer = 0, toccando = false, verso = 1, yPrec = 0;
function ferma() { meta = -1; richiesta++; cancelAnimationFrame(anima); anima = 0; }
function scorri(y, ms) { ferma(); const da = scrollY, t0 = performance.now(); if (calma) return scrollTo(0, y); const p = t => { const x = lim((t - t0) / ms); scrollTo(0, da + (y - da) * (x < .5 ? 2 * x * x : 1 - (2 - 2 * x) ** 2 / 2)); if (x < 1) anima = requestAnimationFrame(p); else anima = 0; }; anima = requestAnimationFrame(p); }
function assesta() { if (anima || toccando) return; const y = scrollY - base(), p = y / H(); if (p < 0 || p > TOT) return; const [i, f] = dove(p); if (!f) return; const n = verso > 0 ? (f > .12 ? i + 1 : i) : (f < .88 ? i : i + 1), s = SOSTE[n], arr = n === i ? s.b - .04 : s.a + .04, d = Math.abs(arr - p); scorri(base() + arr * H(), 220 + d * 560); }
addEventListener('scroll', () => { frena(); if (scrollY !== yPrec) verso = scrollY > yPrec ? 1 : -1; yPrec = scrollY; clearTimeout(timer); if (!anima) timer = setTimeout(assesta, 150); }, { passive: true });
addEventListener('wheel', ferma, { passive: true }); addEventListener('touchstart', e => { if (nellaCasa(e)) return; toccando = true; ferma(); }, { passive: true }); for (const e of ['touchend', 'touchcancel']) addEventListener(e, () => { toccando = false; clearTimeout(timer); timer = setTimeout(assesta, 180); }, { passive: true });
addEventListener('keydown', e => { if (!sopra() && ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' '].includes(e.key)) { ferma(); if (!viaggioIn || e.target.closest('input,textarea,select,button,a,summary') || !['ArrowDown', 'ArrowUp'].includes(e.key)) return; const [i, f] = dove((scrollY - base()) / H()), n = e.key === 'ArrowDown' ? i + 1 : f ? i : i - 1; if (SOSTE[n]) { e.preventDefault(); scorri(yDi(n), 900); } } });

/* ---------- menu: si arriva sempre su un'immagine ferma ---------- */
async function vai(i, lontano) {
  ferma(); trattieni = 0; yPrec = 0; clearTimeout(timer); const s = SOSTE[i]; if (!lontano && viaggioIn && Math.abs(i - dove(v)[0]) <= 1 && SOSTE[Math.min(i, dove(v)[0])].poi.t === 'stendi') return scorri(yDi(i), 800);
  const mia = richiesta; if (immagine(s.img)) prendi(s.img); else await prendi(s.img).p; if (mia !== richiesta) return; /* nel frattempo è stata scelta un'altra voce */ if (viaggioIn) { c3.setTransform(1, 0, 0, 1, 0, 0); c3.drawImage(T, 0, 0); salto = { t: performance.now() }; } scrollTo({ top: yDi(i), behavior: 'instant' }); v = (yDi(i) - base()) / H(); sporco = true;
}
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]'), fase = e.target.closest('.fasi button'); if (fase) return vai(prima(fase.closest('.blocco').dataset.g) + +fase.parentElement.dataset.i);
  if (a) { chiudi(); if (a.hash === '#contatti' || a.hash === '#progetti') { e.preventDefault(); return a.id === 'scrivi' && aperta === 'contatti' ? lascia() : contatti(true, a.hash.slice(1)); } lascia(false); if (a.dataset.vai) { e.preventDefault(); history.replaceState(null, '', a.dataset.vai === 'inizio' ? location.pathname : a.hash); vai(prima(a.dataset.vai), true); } else { const m = $(a.hash); if (m) { e.preventDefault(); ferma(); history.replaceState(null, '', a.hash); scrollTo({ top: m.getBoundingClientRect().top + scrollY - barra(), behavior: 'instant' }); m.tabIndex = -1; m.focus({ preventScroll: true }); } } return; }
});
/* ---------- menu e pagina dei contatti ---------- */
const menu = $('#menu'), apri = $('.apri'), velo = $('#velo'), pag = $('#pagina'), prog = $('#progetti'), testa = $('#barra'), pil = $('#scrivi'), segno = pil.querySelector('path'), freccia = segno.getAttribute('d');
const sopra = () => menu.classList.contains('su') || !!aperta;
function blocca() { const s = sopra(), l = innerWidth - document.documentElement.clientWidth, r = document.documentElement.style; if (s && r.overflow !== 'hidden') { r.overflow = 'hidden'; document.body.style.paddingRight = l ? l + 'px' : ''; } if (!s) { r.overflow = ''; document.body.style.paddingRight = ''; } const m = menu.classList.contains('su'), p = aperta === 'contatti'; menu.inert = !m; pag.inert = !p || m; prog.inert = aperta !== 'progetti' || m; testa.inert = m; $('main').inert = s; }
function apriMenu() { prepara(); menu.classList.add('su'); velo.classList.add('su'); apri.setAttribute('aria-expanded', 'true'); blocca(); $('.serra').focus({ preventScroll: true }); }
function chiudi() { if (!menu.classList.contains('su')) return; menu.classList.remove('su'); velo.classList.remove('su'); apri.setAttribute('aria-expanded', 'false'); blocca(); apri.focus({ preventScroll: true }); }
let mossa = false, tornaA = null; const TITOLI = { '': document.title, progetti: 'Padiglione degli Ufficiali, Peschiera del Garda | Ghiraldini Impermeabilizzazioni', contatti: 'Contatti | Ghiraldini Impermeabilizzazioni' };
/* i contatti si aprono sopra i progetti: chiudendoli si torna dov'eri */
const prepara = () => prog.classList.add('pronta'); /* le foto dei progetti si caricano solo quando servono */
function mostra(n) {
  if (n === aperta) return; const p = n === 'contatti'; aperta = n; document.title = TITOLI[n || '']; if (n === 'progetti') { prepara(); prog.offsetHeight; } if (!p) prog.classList.toggle('su', n === 'progetti'); pag.classList.toggle('su', p);
  pil.firstElementChild.textContent = p ? 'Chiudi' : 'Contattaci'; segno.setAttribute('d', p ? 'M6 6l12 12M18 6L6 18' : freccia); pil.classList.toggle('chiude', p); colore(); blocca(); evidenzia(); if (n === 'progetti') storiaFoto();
}
function contatti(nuova, n = 'contatti') { const e = n === 'contatti' ? pag : prog; if (aperta === n) { e.scrollTo({ top: 0, behavior: calma ? 'instant' : 'smooth' }); return; } ferma(); if (nuova) { tornaA = document.activeElement; history.pushState({ pagina: n, da: aperta }, '', '#' + n); } if (nuova || n === 'contatti') e.scrollTop = 0; mostra(n); e.focus({ preventScroll: true }); }
/* chiudendo si torna al punto di prima; indietro = false quando si va in un'altra sezione */
function lascia(indietro = true) { if (!aperta) return; const s = history.state; mostra(indietro && s && s.da || null); if (indietro) { if (s && s.pagina) { mossa = true; history.back(); } else history.replaceState(null, '', location.pathname); (tornaA && tornaA.isConnected && !tornaA.closest('[inert]') ? tornaA : pil).focus({ preventScroll: true }); } }
const scure = ['#viaggio', '#servizi', '#storia', '#invito', '#sede'].map($);
function colore() { testa.classList.toggle('scura', !aperta && scure.some(e => { const r = e.getBoundingClientRect(); return r.top <= 38 && r.bottom > 38; })); }
apri.onclick = apriMenu; $('.serra').onclick = velo.onclick = chiudi; addEventListener('keydown', e => { if (e.key === 'Escape') menu.classList.contains('su') ? chiudi() : lascia(); });
const cur = $('#confronto input'); cur.oninput = () => { mosso = true; taglioVero = +cur.value; sporco = true; };

/* ---------- scene sotto la casa ---------- */
const met = $('#come'), passi = $$('#passi li'), quadri = $$('#quadri figure'), mant = $('#storia .fissa'), voci = $$('.voci p');
const corsa = e => { const r = e.getBoundingClientRect(); return lim(-r.top / Math.max(1, r.height - innerHeight)); };
function sotto() {
  colore();
  const h = innerHeight; for (const s of $$('.scena')) { const r = s.getBoundingClientRect(); if (r.top < h && r.bottom > 0) s.style.setProperty('--p', calma ? 0 : corsa(s).toFixed(4)); }
  const t = corsa($('#storia')), n = t < .08 ? -1 : t < .54 ? 0 : 1; mant.classList.toggle('dice', n >= 0); mant.classList.toggle('oggi', n === 1); voci.forEach((e, i) => e.classList.toggle('on', i === n));
  const ora = Math.min(3, Math.floor(corsa(met) * 4)); passi.forEach((e, i) => e.classList.toggle('ora', i === ora)); quadri.forEach((e, i) => e.classList.toggle('on', i === ora)); met.style.setProperty('--t', (ora + 1) / 4);
}
let inCoda = false; const chiedi = () => { if (!inCoda) { inCoda = true; requestAnimationFrame(() => { inCoda = false; sotto(); }); } };
addEventListener('scroll', chiedi, { passive: true }); addEventListener('resize', chiedi); sotto();
const casi = $$('.elenco article'); casi.forEach(e => { e.firstElementChild.onclick = () => casi.forEach(x => { x.classList.toggle('on', x === e); x.firstElementChild.setAttribute('aria-expanded', x === e); }); });

/* ---------- galleria ---------- */
const LARGHE_FOTO = { saldatura: 2268, malta: 2800, primer: 1900 };
const GESTI = [['saldatura', 'Saldatura a caldo.', 'La fiamma unisce i teli di bitume lungo le sovrapposizioni.', '50% 55%'], ['malta', 'Malta cementizia elastica.', 'Si applica in due mani, con la rete di rinforzo.', '30% 50%'], ['primer', 'Preparazione del fondo.', 'La superficie viene pulita e trattata prima della posa.', '50% 50%']];
const na = $('#nastro'); na.innerHTML = GESTI.map(x => `<figure><img src="foto/${x[0]}.webp" srcset="foto/m/${x[0]}.webp 1280w, foto/${x[0]}.webp ${LARGHE_FOTO[x[0]]}w" sizes="(max-width:760px) 90vw, 70vw" alt="" loading="lazy" style="object-position:${x[3]}"><figcaption><b>${x[1]}</b> ${x[2]}</figcaption></figure>`).join('');
let mezzo = 0; const largoFoto = () => na.children[1].offsetLeft - na.children[0].offsetLeft, inFondo = () => na.scrollLeft >= na.scrollWidth - na.clientWidth - 4;
function centro() { mezzo = Math.round(na.scrollLeft / largoFoto()); $$('.frecce button').forEach((x, i) => { x.disabled = i ? inFondo() : na.scrollLeft < 4; }); }
const muovi = d => na.scrollTo({ left: Math.max(0, (mezzo + d) * largoFoto()), behavior: calma ? 'instant' : 'smooth' });
na.addEventListener('scroll', centro, { passive: true }); addEventListener('resize', centro); $$('.frecce button').forEach(x => { x.onclick = () => muovi(+x.dataset.passo); }); na.onkeydown = e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); muovi(e.key === 'ArrowRight' ? 1 : -1); } }; requestAnimationFrame(centro);

/* ---------- progetti ---------- */
const giostra = $$('#giostra figure'), pallini = $$('.pallini button:not(.pausa)'), capitoli = $$('.colonna article'), cornice = $('#cornice'); let foto = 0, aspetta = 0, ferme = calma; const pausa = $('#pausa'), giro3 = $('#giostra');
function mostraFoto(i) { foto = (i + giostra.length) % giostra.length; giostra.forEach((e, k) => e.classList.toggle('on', k === foto)); pallini.forEach((e, k) => k === foto ? e.setAttribute('aria-current', 'true') : e.removeAttribute('aria-current')); }
pallini.forEach((e, i) => { e.onclick = () => { aspetta = 3; mostraFoto(i); }; }); const segnaPausa = () => { pausa.setAttribute('aria-pressed', ferme); pausa.setAttribute('aria-label', ferme ? 'Fai scorrere le foto' : 'Ferma le foto'); }; pausa.onclick = () => { ferme = !ferme; segnaPausa(); }; segnaPausa();
setInterval(() => { if (ferme || aperta !== 'progetti' || document.hidden || giro3.matches(':hover') || giro3.querySelector(':focus-visible')) return; aspetta ? aspetta-- : mostraFoto(foto + 1); }, 5500);
cornice.append(...capitoli.map((a, i) => { const f = a.querySelector('figure').cloneNode(true); f.style.zIndex = 9 - i; return f; }));
/* ogni foto si ritira dal basso mentre sale il capitolo seguente */
function storiaFoto() { const h = innerHeight; capitoli.forEach((a, i) => { const n = capitoli[i + 1]; if (n) cornice.children[i].style.setProperty('--via-foto', (lim((h * .82 - n.getBoundingClientRect().top) / (h * .68)) * 100).toFixed(2) + '%'); }); }
prog.addEventListener('scroll', () => requestAnimationFrame(storiaFoto), { passive: true }); addEventListener('resize', storiaFoto); prog.append($('footer').cloneNode(true)); storiaFoto();

/* ---------- modulo ---------- */
/* INVIO DIRETTO: quando c'è l'hosting, qui va l'indirizzo che riceve il modulo (POST in JSON, oppure in multipart con i file nel campo «foto» quando ci sono immagini). Finché è vuoto si apre l'app di posta. Quando lo riempi, aggiorna in privacy.html i paragrafi «Come funziona il modulo» e «A chi li comunichiamo». */
let invio = '';
let posta = u => { location.href = u; }, testoPronto = '';
const VOCI = [['Nome', 'nome'], ['Telefono', 'telefono'], ['Azienda o studio', 'azienda'], ['Comune del cantiere', 'comune'], ['Chi scrive', 'ruolo'], ['Tipo di intervento', 'intervento'], ['Parte dell’edificio', 'parte'], ['Descrizione', 'messaggio']];
/* foto: rimpicciolite sul dispositivo di chi scrive (lato lungo 2000 px), senza dati di posizione */
const ALLEGATI = [], MAX_FOTO = 5;
function notaFoto(t) { const n = $('#nota-foto'), q = ALLEGATI.length; n.className = t ? 'no' : ''; n.textContent = t || (!q ? 'Facoltative, fino a 5 immagini.' : (q === 1 ? '1 foto scelta.' : q + ' foto scelte.')) + (invio ? '' : ' Potrai allegarle all’email che si apre.'); }
function mostraAllegati(t) {
  const u = $('#fila-foto'); u.hidden = !ALLEGATI.length; u.innerHTML = '';
  ALLEGATI.forEach((f, i) => { const li = document.createElement('li'), im = new Image(), b = document.createElement('button'); im.src = f.url; im.alt = 'Foto ' + (i + 1); b.type = 'button'; b.setAttribute('aria-label', 'Togli la foto ' + (i + 1)); b.innerHTML = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8"/></svg>'; b.onclick = () => { URL.revokeObjectURL(f.url); ALLEGATI.splice(i, 1); mostraAllegati(); $('#foto').focus(); }; li.append(im, b); u.append(li); });
  const pieno = ALLEGATI.length >= MAX_FOTO; $('#foto').disabled = pieno; $('.aggiungi').classList.toggle('piena', pieno); notaFoto(t);
}
async function riduci(file) {
  const im = await createImageBitmap(file), s = Math.min(1, 2000 / Math.max(im.width, im.height)), k = document.createElement('canvas'); k.width = Math.round(im.width * s); k.height = Math.round(im.height * s); k.getContext('2d').drawImage(im, 0, 0, k.width, k.height); im.close();
  const b = await new Promise(ok => k.toBlob(ok, 'image/jpeg', .85)); if (!b) throw 0; return new File([b], file.name.replace(/\.[^.]*$/, '') + '.jpg', { type: 'image/jpeg' });
}
$('#foto').onchange = async e => {
  const scelte = [...e.target.files]; e.target.value = ''; let rotte = 0, troppe = 0;
  for (const f of scelte) { if (ALLEGATI.length >= MAX_FOTO) { troppe++; continue; } try { const file = await riduci(f); ALLEGATI.push({ file, nome: f.name, url: URL.createObjectURL(file) }); } catch { rotte++; } }
  mostraAllegati(rotte ? 'Non riusciamo a leggere ' + (rotte === 1 ? 'un file' : rotte + ' file') + '. Usa immagini JPG o PNG.' : troppe ? 'Puoi aggiungere al massimo 5 foto.' : '');
};
function modoInvio() { notaFoto(); if (!invio) return; $('#modulo .invia button span').textContent = 'Invia la richiesta'; $('#come-invia').textContent = 'Usiamo questi dati solo per risponderti.'; }
modoInvio();
$('#modulo').onsubmit = async e => {
  e.preventDefault(); const m = e.target, es = $('#esito'), bot = m.querySelector('.invia button'), dice = (t, no) => { es.className = 'esito largo' + (no ? ' no' : ''); es.textContent = t; };
  const manca = [...m.querySelectorAll('[required]')].filter(x => { const no = !x.value.trim() || (x.name === 'telefono' && x.value.replace(/\D/g, '').length < 6); x.setAttribute('aria-invalid', no); return no; });
  if (manca.length) { dice(manca.length === 2 ? 'Inserisci il tuo nome e un numero di telefono valido.' : manca[0].name === 'nome' ? 'Inserisci il tuo nome.' : 'Inserisci un numero di telefono valido.', true); manca[0].focus(); return; }
  const d = new FormData(m); if (d.get('sito')) return; d.delete('sito'); testoPronto = VOCI.filter(x => d.get(x[1])).map(x => x[0] + ': ' + d.get(x[1])).join('\n'); if (ALLEGATI.length && !invio) testoPronto += '\nFoto da allegare: ' + ALLEGATI.map(f => f.nome).join(', ');
  if (!invio) { dice('Il messaggio è pronto nella tua app di posta.' + (ALLEGATI.length ? ' Prima di inviarlo, allega ' + (ALLEGATI.length === 1 ? 'la foto che hai scelto' : 'le foto che hai scelto') + '.' : '') + ' Se non si apre, copialo e scrivici a info@copertureghiraldini.com, oppure chiama lo 0376 849519.'); $('#copia').hidden = false; $('#copia').textContent = 'Copia il messaggio'; return posta('mailto:info@copertureghiraldini.com?subject=' + encodeURIComponent('Richiesta di contatto dal sito') + '&body=' + encodeURIComponent(testoPronto)); }
  bot.disabled = true; dice('Invio in corso.');
  ALLEGATI.forEach(f => d.append('foto', f.file, f.file.name));
  try { const r = await fetch(invio, ALLEGATI.length ? { method: 'POST', headers: { Accept: 'application/json' }, body: d } : { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(Object.fromEntries(d)) }); if (!r.ok) throw 0; m.reset(); ALLEGATI.splice(0).forEach(f => URL.revokeObjectURL(f.url)); mostraAllegati(); dice('Richiesta inviata. Ti ricontatteremo al numero che hai indicato.'); }
  catch { dice('L’invio non è riuscito e i dati sono ancora qui. Riprova tra poco o chiama lo 0376 849519.', true); }
  bot.disabled = false;
};
$('#copia').onclick = async e => { try { await navigator.clipboard.writeText(testoPronto); e.target.textContent = 'Messaggio copiato'; } catch { e.target.textContent = 'Copia non riuscita, chiama lo 0376 849519'; } };
$('#modulo').addEventListener('input', e => { e.target.removeAttribute('aria-invalid'); $('#esito').textContent = ''; $('#copia').hidden = true; });

/* ---------- partenza ---------- */
history.scrollRestoration = 'manual'; addEventListener('resize', () => { const [i] = dove(v); const dentro = viaggioIn; misura(); sporco = true; if (dentro && !toccando && !stretto()) scrollTo(0, yDi(i)); });
function daIndirizzo() { if (mossa) { mossa = false; return; } const q = location.hash.slice(1); if (q === 'contatti' || q === 'progetti') return contatti(false, q); if (aperta) return lascia(false); const h = location.hash.slice(1), i = prima(h); if (h && i >= 0) vai(i, true); else if (sez.includes(h)) scrollTo(0, $('#' + h).offsetTop - barra()); }
addEventListener('hashchange', daIndirizzo); prendi('sera').p.then(() => { daIndirizzo(); caricaTutto(); });
blocca(); giro(); window.partito = true;
