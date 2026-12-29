/* Raum und Wohnung von oben (Aufträge 41, 69, 91, 96, 97). Hängt sich in entwurf-app.js ein.
   Wahr ist je Raum: Wände der Reihe nach mit Länge l, Richtung d (Bogenmass), m = gemessen. Punkte werden gerechnet. */
window.RAUMTEIL = N => {
'use strict';
const { S, nav, melde, ic, app, blatt, seiten, WANDF } = N, PI = Math.PI, ruhig = matchMedia('(prefers-reduced-motion:reduce)');
const el = document.createElement('div'); el.id = 'plan'; el.innerHTML = '<svg data-k="messen/waende:Von oben" aria-label="Raum von oben"></svg><button class="pille" id="zurwohnung" hidden>Wohnung</button>'; N.vor.before(el);
const svg = el.firstChild, pille = el.lastChild;
const css = document.createElement('style'); css.textContent = `
#plan{position:absolute;z-index:3;left:0;top:52px;opacity:0;visibility:hidden;transition:opacity 200ms ease,visibility 0s 200ms;touch-action:none}
#plan[data-auf]{opacity:1;visibility:visible;transition:opacity 260ms ease 160ms,visibility 0s}
#plan svg{display:block;width:100%;height:100%;overflow:visible;font-family:inherit;cursor:default}
#plan text{font-variant-numeric:tabular-nums;pointer-events:none}
#zurwohnung{position:absolute;left:14px;bottom:10px;background:var(--desk);color:var(--ink)}
.oben .s{padding-top:0;overflow:visible}.oben.tippt #griff .k{visibility:visible}.oben .s.lang{overflow-y:auto}
.reihe{display:flex;gap:8px;overflow-x:auto;margin:0 -16px;padding:0 16px;scrollbar-width:none;height:72px;padding-top:12px!important;padding-bottom:12px!important;margin-top:-12px!important;margin-bottom:-12px!important;align-items:stretch}.reihe::-webkit-scrollbar{display:none}
.reihe .w{height:48px;border-radius:15px}.reihe .w.g{background:var(--pick);color:var(--pickt);font-weight:600;flex:1 0 auto}.reihe .w.f{flex:1 0 auto}
.reihe .w.offen{background:none;box-shadow:inset 0 0 0 1px #0000;border:1.5px dashed var(--soft)}
.reihe .w:disabled{opacity:.35}
.feld{display:flex;align-items:center;flex:1 1 74px;min-width:74px;height:48px;border-radius:15px;background:var(--chip);padding:0 10px;border:1.5px solid #0000}.feld.offen{border:1.5px dashed var(--soft)}
.feld input{width:100%;min-width:0;height:44px;border:0;background:none;outline:0;font-size:17px;font-variant-numeric:tabular-nums}.feld:focus-within{box-shadow:0 0 12px 1px color-mix(in srgb,var(--pick) 35%,#0000)}.feld small{color:var(--soft);font-size:14px}
.lb{flex:none;width:44px;height:44px;border-radius:12px;background:var(--chip);display:grid;place-items:center}.lb[aria-pressed=true]{background:var(--on);box-shadow:0 0 12px 1px color-mix(in srgb,var(--pick) 40%,#0000)}.lb:disabled{opacity:.3}
.mu{flex:none;width:48px;height:48px;border-radius:13px;overflow:hidden}.mu[aria-pressed=true],.to[aria-pressed=true]{box-shadow:0 0 14px 5px color-mix(in srgb,var(--pick) 55%,#0000)}
.to{flex:none;width:44px;height:44px;border-radius:50%}.to i{display:block;width:34px;height:34px;margin:5px;border-radius:50%;box-shadow:inset 0 0 0 1px #0003}
#pfeile{display:flex}#pfeile .k{padding:0;min-width:40px}
.oben .z .quer{display:flex;gap:6px}.oben .z .quer>.w{flex:1 1 0;min-width:max-content;padding:0 6px}.quer>.w[data-r]{flex:1 1 0;min-width:max-content}@media(max-width:350px){#pfeile{display:none!important}}.karte{flex:none;width:132px;height:104px;border-radius:15px;background:var(--chip);display:grid;place-items:center;align-content:space-between;padding:12px 8px 8px;font-size:14px}.karte[aria-pressed=true]{background:var(--on)}.karte svg{width:96px;height:58px}
@media(max-width:1100px){.breit .reihe{margin:0 -12px;padding:0 12px;gap:6px}.breit .reihe .w{padding:0 9px;font-size:14px}.breit .reihe.l{gap:3px}.breit .lb{width:43px}}@media(max-width:350px),(max-height:430px){.reihe{margin:0 -12px;padding:0 12px;gap:4px}.reihe .w{padding:0 8px;font-size:14px;letter-spacing:-.02em}#pfeile .k{min-width:36px}.lb{width:44px}.reihe.l{gap:4px}}`; document.head.append(css);

/* ---------- Räume ---------- */
let nr = 1; const neuW = (l, d, m) => ({ id: 'w' + (++nr), l, d, m: !!m });
S.raeume = [{ id: 1, name: 'Raum 1', erste: 0, zu: false, o: { x: 0, y: 0 }, boden: 'Parkett', ton: 0, walls: [{ id: 'w1', l: 400, d: 0, m: true }] }];
S.raum = 1; S.akt = 'w1'; S.waende = {}; S.P = { was: 'raum' };
const teile = r => [r, ...(r.lose || [])], alleW = r => teile(r).flatMap(t => t.walls), teilVon = (r, id) => teile(r).find(t => t.walls.some(w => w.id === id));
const R = (id = S.raum) => S.raeume.find(r => r.id === id), W = (id, r = R()) => alleW(r).find(w => w.id === id), istLos = (r, id) => !!id && !r.walls.some(w => w.id === id) && !!W(id, r), an = () => /^messen\/waende$/.test(S.route);
const raumVon = wid => S.raeume.find(r => alleW(r).some(w => w.id === wid));
const bst = (r, i) => r.walls[i].bs || 'ABCDEFGH'[(i - r.erste + r.walls.length) % r.walls.length], bw = (r, w) => w.bs || bst(r, r.walls.indexOf(w));
/* Solange etwas lose ist, behält jede Wand ihren Buchstaben. */
const halteBs = r => { if (!alleW(r)[0].bs) { const n = r.walls.map((_, i) => bst(r, i)); r.walls.forEach((w, i) => { w.bs = n[i]; }); } }, freiBs = r => [...'ABCDEFGH'].find(b => !alleW(r).some(w => w.bs === b)), loseBs = r => { if (!r.lose?.length) { delete r.lose; r.walls.forEach(w => delete w.bs); } };
const rechts = r => r.walls.map((_, i) => (r.erste + i) % r.walls.length);
const dinge = wid => wid === S.akt ? S.objs : S.waende[wid] || [];
const mind = w => Math.max(50, ...dinge(w.id).map(o => o.x + o.w));
const pkt = r => { const p = [{ ...r.o }]; for (const w of r.walls) { const q = p.at(-1); p.push({ x: q.x + Math.cos(w.d) * w.l, y: q.y + Math.sin(w.d) * w.l }); } return p; };
const rest = r => { const p = pkt(r), a = p[0], b = p.at(-1); return { x: b.x - a.x, y: b.y - a.y, g: Math.hypot(b.x - a.x, b.y - a.y) }; };
const luecke = r => r.zu ? rest(r).g : 0;
const nachbar = (r, i, s) => { const n = r.walls.length, k = i + s; return r.zu ? (k + n) % n : k < 0 || k >= n ? -1 : k; };
const flaeche = r => { const p = pkt(r).slice(0, -1); let s = 0; p.forEach((a, i) => { const b = p[(i + 1) % p.length]; s += a.x * b.y - b.x * a.y; }); return Math.abs(s) / 20000; };
const norm = a => { while (a > PI) a -= 2 * PI; while (a <= -PI) a += 2 * PI; return a; };
const innen = (r, i) => { const a = r.walls[i], b = r.walls[nachbar(r, i, 1)]; return Math.round(180 - norm(b.d - a.d) * 180 / PI); };   // Winkel im Raum nach Wand i
function kreuzt(r) { const p = pkt(r), n = r.walls.length, c = (a, b, d) => (b.x - a.x) * (d.y - a.y) - (b.y - a.y) * (d.x - a.x); for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) { if (r.zu && !i && j === n - 1) continue; const [a, b, d, e] = [p[i], p[i + 1], p[j], p[j + 1]]; if (c(a, b, d) * c(a, b, e) < -1 && c(d, e, a) * c(d, e, b) < -1) return true; } return false; }
function ausPunkten(r, p) { r.o = { ...p[0] }; r.walls.forEach((w, i) => { const a = p[i], b = p[(i + 1) % p.length]; w.d = Math.atan2(b.y - a.y, b.x - a.x); if (!w.m) w.l = Math.hypot(b.x - a.x, b.y - a.y); }); }
/* Gestrichelte Längen gleichen aus: das letzte Paar, das nicht gleich liegt. Gemessenes bleibt. */
function schluss(r) {
  if (!r.zu) return {}; const v = rechts(r).map(i => r.walls[i]).filter(w => !w.m), c = rest(r); if (c.g < .01) return {};
  const kreuz = (a, b) => Math.cos(a.d) * Math.sin(b.d) - Math.sin(a.d) * Math.cos(b.d), neu = new Map();
  let paar = null; for (let j = v.length - 1; j > 0 && !paar; j--) for (let i = j - 1; i >= 0 && !paar; i--) if (Math.abs(kreuz(v[i], v[j])) > .2) paar = [v[i], v[j]];
  if (paar) { const [a, b] = paar, k = kreuz(a, b), x = -c.x, y = -c.y; neu.set(a, a.l + (x * Math.sin(b.d) - y * Math.cos(b.d)) / k); neu.set(b, b.l + (Math.cos(a.d) * y - Math.sin(a.d) * x) / k); }
  else if (v.length) { const a = v.at(-1); neu.set(a, a.l - c.x * Math.cos(a.d) - c.y * Math.sin(a.d)); }
  for (const [w, l] of neu) if (l < 49.99) return { kurz: w }; for (const [w, l] of neu) w.l = Math.round(l * 100) / 100;
  const g = rest(r).g; if (g > .5 && g <= 5) { biege(r); return { gab: g }; } return { g };
}
function biege(r) {                                                                       // Längen bleiben, Ecken geben nach
  const p = pkt(r).slice(0, -1), n = p.length, f = r.walls[r.erste], d0 = f.d, L = r.walls.map(w => w.l); p.forEach((q, i) => { q.x += i * .013; q.y -= i * .011; });
  for (let k = 0; k < 6000; k++) for (let i = 0; i < n; i++) { if (!r.walls[i].m && k % 9) continue; const a = p[i], b = p[(i + 1) % n], h = Math.hypot(b.x - a.x, b.y - a.y) || 1, e = (h - L[i]) / h / 2, x = (b.x - a.x) * e, y = (b.y - a.y) * e; a.x += x; a.y += y; b.x -= x; b.y -= y; }
  ausPunkten(r, p); const t = d0 - f.d; r.walls.forEach(w => w.d += t); return rest(r).g < 1;
}
/* Lage der Räume in der Wohnung: Raum an einer Wand oder frei */
function ort(r, tief = 0) {
  if (r.liegt && tief < 9) { const h = R(r.liegt.raum), i = h && h.walls.findIndex(w => w.id === r.liegt.wand); if (i >= 0) { const H = ort(h, tief + 1), p = pkt(h).map(H.f), a = p[i], b = p[i + 1], l = Math.hypot(b.x - a.x, b.y - a.y), dx = (b.x - a.x) / l, dy = (b.y - a.y) / l;
    const D = dicke(r); return lege(r, b.x - dx * r.liegt.versatz + dy * D, b.y - dy * r.liegt.versatz - dx * D, Math.atan2(-dy, -dx), eigen(r)); } }
  return r.frei ? lege(r, r.frei.x, r.frei.y, r.frei.t || 0) : { t: 0, f: p => p };
}
const dicke = r => r.liegt?.dicke ?? 15, eigen = r => { const i = r.walls.findIndex(w => w.id === r.liegt?.eigen); return i < 0 ? r.erste : i; };
function lege(r, x, y, t, i = r.erste) { const q = pkt(r)[i], a = t - r.walls[i].d, c = Math.cos(a), s = Math.sin(a); return { t: a, f: p => ({ x: x + (p.x - q.x) * c - (p.y - q.y) * s, y: y + (p.x - q.x) * s + (p.y - q.y) * c }) }; }
const welt = r => pkt(r).map(ort(r).f), weltAlle = r => { const f = ort(r).f; return teile(r).flatMap(t => pkt(t).map(f)); };

/* ---------- Formen ---------- */
const nurA = r => r.walls.every((w, i) => i === r.erste || !w.m && !dinge(w.id).length);
function kette(r, laengen, links) { const A = r.walls[r.erste]; let d = A.d; r.o = { x: 0, y: 0 }; r.walls = [A]; r.erste = 0; for (let i = 1; i < laengen.length; i++) { d += links === i - 1 ? -PI / 2 : PI / 2; r.walls.push(neuW(laengen[i], norm(d))); } r.zu = true; }
const LS = [[[400, 150, 200, 150, 200, 300], 2], [[400, 200, 150, 200, 550, 400], 1], [[400, 150, 200, 300, 600, 150], 0], [[400, 200, 550, 400, 150, 200], 5], [[400, 300, 600, 150, 200, 150], 4], [[400, 400, 200, 200, 200, 200], 3]];
const lMass = (i, A) => LS[i][0].map((l, k) => k ? Math.round(l * A / 400 / 5) * 5 : A);
function lForm(r, i) { const A = r.walls[r.erste]; kette(r, lMass(i, A.l), LS[i][1]); schluss(r); }
const lBild = i => { const [l, k] = LS[i]; let d = 0, x = 0, y = 0; const p = [[0, 0]]; l.forEach((q, j) => { x += Math.round(Math.cos(d)) * q; y += Math.round(Math.sin(d)) * q; p.push([x, y]); d += j === k ? -PI / 2 : PI / 2; }); const X = p.map(q => q[0]), Y = p.map(q => q[1]), a = Math.min(...X), b = Math.min(...Y), s = 26 / Math.max(Math.max(...X) - a, Math.max(...Y) - b), t = q => `${(q[0] - a) * s + 5} ${(q[1] - b) * s + 5}`; return `<svg viewBox="0 0 36 36" width="34" height="34" fill="none" stroke-width="2.500" aria-hidden="true"><path d="M${p.map(t).join('L')}" stroke="currentColor"/><path d="M${t(p[0])}L${t(p[1])}" stroke="var(--pick)" stroke-width="4"/></svg>`; };
function dazu(r, links) {
  if (alleW(r).length >= 8) return; const n = r.walls, k = links ? n[0] : n.at(-1), gegen = n.length > 1 ? (links ? n[1] : n.at(-2)).l : 300, w = neuW(gegen, norm(k.d + (links ? -PI / 2 : PI / 2)));
  if (n[0].bs) w.bs = freiBs(r); if (links) { const p = pkt(r)[0]; r.o = { x: p.x - Math.cos(w.d) * w.l, y: p.y - Math.sin(w.d) * w.l }; n.unshift(w); r.erste++; } else n.push(w); return w;
}
function schliesse(r) { if (r.walls.length < 2) return; while (r.walls.length < 4) { const w = dazu(r); if (r.walls.length > 3) w.d = norm(r.walls[1].d + PI); } r.zu = true; const e = schluss(r); if (e.kurz) { r.zu = false; } return e; }

/* ---------- Ändern: ein Schritt für Rückgängig ---------- */
function tue(f) { const vorher = N.abbild(), e = f(); if (N.abbild() !== vorher) N.merkAls(vorher); N.zeichne(); return e; }
const GAB = {};
function laenge(w, v, gemessen = true) {
  const r = raumVon(w.id); if (v < 50) return melde('Mindestens 50 cm.'), false; if (v > 2000) return melde('Höchstens 2000 cm.'), false;
  if (istLos(r, w.id)) { tue(() => { w.l = v; w.m = gemessen; if (w.id === S.akt) N.breite(v); }); return true; }
  const alt = JSON.stringify(r), e = tue(() => { w.l = v; w.m = gemessen; const e = schluss(r) || {}; if (e.kurz || kreuzt(r)) { const b = e.kurz && bw(r, e.kurz); Object.assign(r, JSON.parse(alt)); return { nein: b ? `Dann wird ${b} zu kurz.` : 'Wände können sich nicht kreuzen.' }; } if (w.id === S.akt) N.breite(v); return e; });
  if (e.nein) { melde(e.nein); return false; }
  const raus = dinge(w.id).find(o => o.x + o.w > v + .1); if (raus) melde(`${raus.name} ragt ${N.rund(raus.x + raus.w - v)} cm hinaus.`); else if (e.gab && !GAB[r.id]) { GAB[r.id] = 1; melde(`${Math.round(e.gab)} cm Unterschied. Die Ecken geben nach.`); }
  return true;
}

/* ---------- Ansicht: alles gleitet in Bildschirmpunkten ---------- */
let V = { k: 1, x: 0, y: 0 }, G = null, von = null, tw = 0, kbd = 0;
const box = () => ({ w: el.clientWidth || 390, h: el.clientHeight || 500 });
function ansicht() {
  const b = box(), P = S.P, alle = P.was === 'wohnung', l = alle ? S.raeume.flatMap(weltAlle) : weltAlle(R()), l1 = welt(R()), rand = P.was === 'hinter' ? 60 : 60, unten = 64, X = l.map(p => p.x), Y = l.map(p => p.y), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), h = b.h - 56 - unten;
  let k = Math.min((b.w - 2 * rand) / Math.max(120, x1 - x0), h / Math.max(100, y1 - y0), 1.3), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, my = 54 + h / 2;
  if (R().walls.length === 1 && !alle) my = b.h * .36;
  const w = P.w && W(P.w); if (w && w.l * k < 132 && !alle && !istLos(R(), w.id)) { const i = R().walls.indexOf(w); k = Math.min(132 / w.l, 2.6); cx = (l1[i].x + l1[i + 1].x) / 2; cy = (l1[i].y + l1[i + 1].y) / 2; my = b.h / 2; }
  const v = { k, x: b.w / 2 - cx * k, y: my - cy * k };
  if (w && P.feld && kbd) { const T = teilVon(R(), w.id), i = T.walls.indexOf(w), q = pkt(T).map(ort(R()).f), m = (q[i].y + q[i + 1].y) / 2 * k + v.y, frei = innerHeight - kbd - 116 - el.getBoundingClientRect().top; v.y += Math.max(44, frei / 2) - m; }
  return v;
}
const bild = () => { const g = new Map(); for (const r of S.raeume) for (const T of teile(r)) { const p = pkt(T).map(ort(r).f); T.walls.forEach((w, i) => g.set(w.id, { a: { x: p[i].x * V.k + V.x, y: p[i].y * V.k + V.y }, b: { x: p[i + 1].x * V.k + V.x, y: p[i + 1].y * V.k + V.y }, l: w.l })); } return g; };
const ml = (a, b, u) => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
function zeig(sofort, dauer = 340) {
  if (!an()) return; if (!zug) V = ansicht(); const ziel = bild(); cancelAnimationFrame(tw); hefte();
  if (sofort || ruhig.matches || !G) { G = ziel; return male(); }
  von = G; for (const [id, z] of ziel) if (!von.has(id)) { const r = raumVon(id), i = r.walls.findIndex(w => w.id === id), q = nachbar(r, i, -1), a = r.liegt && !von.has(r.walls[0].id) && ziel.get(r.liegt.wand), s = a ? ml(a.a, a.b, .5) : von.get(r.walls[q]?.id)?.b || z.a; von.set(id, { a: s, b: s, l: z.l }); }
  const t0 = performance.now(), start = von; const lauf = t => { const u = Math.min(1, (t - t0) / dauer), e = 1 - (1 - u) ** 4; G = new Map([...ziel].map(([id, z]) => { const q = start.get(id) || z; return [id, { a: ml(q.a, z.a, e), b: ml(q.b, z.b, e), l: q.l + (z.l - q.l) * e }]; })); male(); if (u < 1) tw = requestAnimationFrame(lauf); }; tw = requestAnimationFrame(lauf);
}
const n1 = v => Math.round(v * 10) / 10, TON = { Parkett: ['#c9a273', '#a67c4e', '#6d4a2e'], Fischgrat: ['#c9a273', '#a67c4e', '#6d4a2e'], Fliesen: ['#e8e4da', '#c9c5bb', '#6f7873'], Teppich: ['#ddd3c2', '#a7a294', '#5a6478'], Beton: ['#c5c3be', '#a5a39d', '#75736e'] };
const muster = (id, art, c, k) => { const t = `id="${id}" patternUnits="userSpaceOnUse" patternTransform="scale(${k})"`, s = 'stroke="#0003" fill="none"'; return { Parkett: `<pattern ${t} width="120" height="48"><rect width="120" height="48" fill="${c}"/><path d="M0 0H120M0 16H120M0 32H120M40 0V16M96 16V32M16 32V48" ${s}/></pattern>`, Fischgrat: `<pattern ${t} width="48" height="24"><rect width="48" height="24" fill="${c}"/><path d="M0 24L24 0L48 24M0 12L12 0M12 24L24 12L36 24M36 0L48 12" ${s}/></pattern>`, Fliesen: `<pattern ${t} width="40" height="40"><rect width="40" height="40" fill="${c}"/><path d="M0 0H40M0 0V40" ${s} stroke-width="2"/></pattern>`, Teppich: `<pattern ${t} width="8" height="8"><rect width="8" height="8" fill="${c}"/><path d="M1 2h2M5 6h2" ${s}/></pattern>`, Beton: `<pattern ${t} width="90" height="90"><rect width="90" height="90" fill="${c}"/><ellipse cx="30" cy="30" rx="26" ry="14" fill="#fff2"/></pattern>` }[art]; };
let griff = null, dickeZiel = null, loMagnet = null, zug = null, hell = null, magnet = null;
/* Ziele: was gezeichnet ist, ist auch greifbar */
function ziele() {
  const r = R(), P = S.P, E = [], Z = [], X = []; if (P.was !== 'raum') return { E, Z, X, Q: [] };
  const g = r.walls.map(w => G.get(w.id)), lang = g.map(q => Math.hypot(q.b.x - q.a.x, q.b.y - q.a.y));
  r.walls.forEach((w, i) => { const q = g[i], L = lang[i] || 1, dx = (q.b.x - q.a.x) / L, dy = (q.b.y - q.a.y) / L, j = nachbar(r, i, 1);
    if (L >= 60 || P.w === w.id) Z.push({ w: w.id, x: (q.a.x + q.b.x) / 2 + dy * (Math.abs(dy) > .5 ? 30 : 24), y: (q.a.y + q.b.y) / 2 - dx * 24, t: Math.round(q.l * 10) / 10, m: w.m });
    if (j >= 0 && !(r.zu && i === g.length - 1 && luecke(r) > 5) && (lang[i] >= 132 && lang[j] >= 132 || [w.id, r.walls[j].id].includes(P.w) || P.e === w.id)) E.push({ e: w.id, x: q.b.x, y: q.b.y, ring: w.m || r.walls[j].m });
    if (!r.zu && r.walls.length < 8) { const frei = p => !enden(r).some(f => f.T !== r && f.b && Math.hypot(f.b.x - p.x, f.b.y - p.y) < 44); if (j < 0 && frei(q.b)) X.push({ links: 0, x: q.b.x + dx * 25, y: q.b.y + dy * 25 }); if (!i && frei(q.a)) X.push({ links: 1, x: q.a.x - dx * 25, y: q.a.y - dy * 25 }); } });
  const Q = []; if (r.lose) { teile(r).slice(1).forEach(T => { T.walls.forEach(w => { const q = G.get(w.id), L = Math.hypot(q.b.x - q.a.x, q.b.y - q.a.y) || 1, dx = (q.b.x - q.a.x) / L, dy = (q.b.y - q.a.y) / L; Z.push({ w: w.id, x: (q.a.x + q.b.x) / 2 + dy * (Math.abs(dy) > .5 ? 30 : 24), y: (q.a.y + q.b.y) / 2 - dx * 24, t: Math.round(q.l * 10) / 10, m: w.m }); }); });
    for (const f of enden(r)) if (f.T !== r) Q.push({ T: f.T.id, s: f.s, ring: f.w.m, x: f.b.x, y: f.b.y }); }
  return { E, Z, X, Q };
}
/* Freie Enden des Raums und seiner losen Teile: s 0 = Anfang, 1 = Ende */
const enden = r => teile(r).filter(T => !(T === r && r.zu)).flatMap(T => { const p = pkt(T); return [0, 1].map(s => { const w = s ? T.walls.at(-1) : T.walls[0], q = G?.get(w.id); return { T, s, w, p: s ? p.at(-1) : p[0], b: q && (s ? q.b : q.a) }; }); });
function male() {
  const P = S.P, cur = R(), alle = P.was === 'wohnung'; let o = '', defs = '', spaeter = ''; griff = dickeZiel = null; const schief = P.was === 'wohnung' ? tuerSchief() : new Set();
  for (const r of [...S.raeume].sort((a, b) => (a === cur) - (b === cur))) {
    const da = r === cur || alle, g = r.walls.map(w => G.get(w.id)), zu = r.zu && luecke(r) < 5.1; let h = '';
    if (zu) { const pts = g.map(q => `${n1(q.a.x)},${n1(q.a.y)}`).join(' '); h += `<polygon points="${pts}" fill="#fff" opacity=".07"/>`; if (P.was === 'boden' && r === cur) { defs = muster('fb', r.boden, TON[r.boden][r.ton || 0], V.k); h += `<polygon points="${pts}" fill="url(#fb)"/>`; } }
    if (r.zu && !zu) { const a = g.at(-1).b, b = g[0].a; h += `<path d="M${n1(a.x)} ${n1(a.y)}L${n1(b.x)} ${n1(b.y)}" stroke="var(--pick)" stroke-width="22" stroke-linecap="round" opacity=".75"/>`; }
    if (alle && r.liegt) { const w = g[eigen(r)], H = G.get(r.liegt.wand); if (H) { const L = Math.hypot(w.b.x - w.a.x, w.b.y - w.a.y) || 1, x = (w.b.y - w.a.y) / L * dicke(r) / 2 * V.k, y = -(w.b.x - w.a.x) / L * dicke(r) / 2 * V.k; h += `<path d="M${n1(w.a.x + x)} ${n1(w.a.y + y)}L${n1(w.b.x + x)} ${n1(w.b.y + y)}" stroke="#fff" opacity=".35" stroke-width="${n1(Math.max(3, dicke(r) * V.k - 4))}"/>`; } }
    for (const T of teile(r)) T.walls.forEach((w, i) => { const q = G.get(w.id), L = Math.hypot(q.b.x - q.a.x, q.b.y - q.a.y) || 1, dx = (q.b.x - q.a.x) / L, dy = (q.b.y - q.a.y) / L, l = `M${n1(q.a.x)} ${n1(q.a.y)}L${n1(q.b.x)} ${n1(q.b.y)}`, s = L / q.l, dort = (x, n) => `${n1(q.a.x + dx * x * s - dy * n)} ${n1(q.a.y + dy * x * s + dx * n)}`;
      if (P.w === w.id && r === cur && !alle || hell === w.id) h += `<path d="${l}" stroke="var(--pick)" stroke-width="18" stroke-linecap="round" opacity=".4"/>`;
      h += `<path d="${l}" stroke="${P.w === w.id && r === cur && !alle ? 'var(--pick)' : 'currentColor'}" stroke-width="5" ${w.m ? 'stroke-linecap="square"' : 'stroke-dasharray="9 5"'} fill="none"/>`;
      if (L > 30) for (const t of dinge(w.id)) { const a = t.x, b = t.x + t.w; if (t.art === 'bild' && da) h += `<path d="M${dort(a, 9)}L${dort(b, 9)}" stroke="${hell === t.id || b > w.l + .1 ? 'var(--pick)' : 'var(--soft)'}" stroke-width="4"/>`; if (t.art === 'einbau' && t.name === 'Tür' && P.was === 'wohnung' && schief.has(t.id)) h += `<path d="M${dort(a, 0)}L${dort(b, 0)}" stroke="var(--pick)" stroke-width="26" stroke-linecap="round" opacity=".5"/>`; if (t.art === 'einbau') h += t.name === 'Tür' ? `<path d="M${dort(a, 0)}L${dort(b, 0)}" stroke="var(--ground)" stroke-width="8"/><path d="M${dort(a, -5)}V0M0 0" opacity="0"/><path d="M${dort(a, -6)}L${dort(a, 6)}M${dort(b, -6)}L${dort(b, 6)}" stroke="currentColor" stroke-width="2.500"/>` : `<path d="M${dort(a, 0)}L${dort(b, 0)}" stroke="var(--ground)" stroke-width="3"/>`; }
      if ((P.was === 'raum' || P.was === 'hinter' || P.was === 'l') && r === cur && L > 26 && !zug) h += `<text x="${n1((q.a.x + q.b.x) / 2 - dy * 25)}" y="${n1((q.a.y + q.b.y) / 2 + dx * 25 + 4.500)}" text-anchor="middle" font-size="13" fill="var(--soft)">${bst(T, i)}</text>`; });
    if (alle || r !== cur) { const m = g.reduce((s, q) => ({ x: s.x + q.a.x / g.length, y: s.y + q.a.y / g.length }), { x: 0, y: 0 }); if (alle || m.x > 44 && m.x < box().w - 44) h += `<text x="${n1(m.x)}" y="${n1(m.y + (alle ? 5 : 26))}" text-anchor="middle" font-size="15" font-weight="500" fill="currentColor">${N.esc(r.name)}</text>`; if (alle && P.r === r.id && (r.liegt || r.frei)) { const w = g[eigen(r)], hoch = Math.max(...g.map(q => q.a.y)) - Math.min(...g.map(q => q.a.y)) > 96, x = hoch ? m.x : m.x + r.name.length * 4.500 + 30, gy = hoch ? m.y + 32 : m.y, a = Math.atan2(w.b.y - w.a.y, w.b.x - w.a.x) * 180 / PI; griff = { x, y: gy, r }; h += `<circle cx="${n1(x)}" cy="${n1(gy)}" r="17" fill="var(--pick)"/><path transform="translate(${n1(x)} ${n1(gy)}) rotate(${n1(a)})" d="M-9 0h18m-15-3-3 3 3 3m12-6 3 3-3 3M0-9v18m-3-15 3-3 3 3m-6 12 3 3 3-3" stroke="var(--pickt)" stroke-width="2" fill="none"/>`;
      if (r.liegt) { const u = ml(w.a, w.b, .2), L = Math.hypot(w.b.x - w.a.x, w.b.y - w.a.y) || 1, X = u.x + (w.b.y - w.a.y) / L * dicke(r) / 2 * V.k, Y = u.y - (w.b.x - w.a.x) / L * dicke(r) / 2 * V.k, t = String(dicke(r)), W2 = t.length * 8.6 + 18; dickeZiel = { x: X, y: Y, r: r.id }; spaeter += `<rect x="${n1(X - W2 / 2)}" y="${n1(Y - 13)}" width="${n1(W2)}" height="26" rx="9" fill="${r.liegt.dm ? 'var(--desk)' : 'var(--ground)'}" ${r.liegt.dm ? '' : 'stroke="var(--soft)" stroke-width="1.500" stroke-dasharray="4 3"'}/><text x="${n1(X)}" y="${n1(Y + 5)}" text-anchor="middle" font-size="14.500" font-weight="500" fill="currentColor">${t}</text>`; } } }
    o += `<g opacity="${da ? 1 : .45}">${h}</g>`;
  }
  const { E, Z, X, Q } = ziele();
  if (cur.lose && P.was === 'raum' && !alle) for (const f of enden(cur)) { const ziel = zug?.lose && f.T !== teilVon(cur, zug.lose), am = loMagnet && loMagnet.zT === f.T.id && loMagnet.zs === f.s; if (ziel && f.b) o += `<circle cx="${n1(f.b.x)}" cy="${n1(f.b.y)}" r="${am ? 26 : 19}" fill="var(--pick)" opacity="${am ? .75 : .4}"/>`; }
  for (const e of Q) o += `<circle cx="${n1(e.x)}" cy="${n1(e.y)}" r="${e.ring ? 7 : 7.5}" fill="${e.ring ? 'var(--ground)' : '#fff'}" stroke="${e.ring ? '#fff' : 'var(--ground)'}" stroke-width="2.500"/>`;
  if (zug) { for (const z of Z) if (zug.anders?.has(z.w)) o += `<text x="${n1(z.x)}" y="${n1((zug.sy && Math.hypot(z.x - zug.sx, z.y - zug.sy) < 50 ? zug.sy - 64 : z.y) + 8)}" text-anchor="middle" font-size="22" font-weight="500" fill="currentColor">${Math.round(z.t)}</text>`; }
  else for (const z of Z) { const t = String(z.t), w = t.length * 8.6 + 18, y = P.w === z.w; o += `<rect x="${n1(z.x - w / 2)}" y="${n1(z.y - 13)}" width="${n1(w)}" height="26" rx="9" fill="${z.m ? y ? 'var(--pick)' : 'var(--desk)' : 'var(--ground)'}" ${z.m ? '' : `stroke="${y ? 'var(--pick)' : 'var(--soft)'}" stroke-width="1.500" stroke-dasharray="4 3"`}/><text x="${n1(z.x)}" y="${n1(z.y + 5)}" text-anchor="middle" font-size="14.500" font-weight="500" fill="${z.m && y ? 'var(--pickt)' : 'currentColor'}">${t}</text>`; }
  for (const e of E) { const y = P.e === e.e || zug?.e === e.e; o += (y ? `<circle cx="${n1(e.x)}" cy="${n1(e.y)}" r="17" fill="var(--pick)" opacity=".4"/>` : '') + `<circle cx="${n1(e.x)}" cy="${n1(e.y)}" r="${e.ring ? 7 : 7.5}" fill="${e.ring ? 'var(--ground)' : '#fff'}" stroke="${e.ring ? '#fff' : 'var(--ground)'}" stroke-width="2.500"/>`; }
  if (P.e && !zug) { const i = cur.walls.findIndex(w => w.id === P.e), q = G.get(P.e), j = nachbar(cur, i, 1); if (q && j >= 0) { const v = G.get(cur.walls[j].id), a = { x: q.a.x - q.b.x, y: q.a.y - q.b.y }, b = { x: v.b.x - v.a.x, y: v.b.y - v.a.y }, la = Math.hypot(a.x, a.y) || 1, lb = Math.hypot(b.x, b.y) || 1, s = innen(cur, i) > 180 ? -1 : 1, x = q.b.x + (a.x / la + b.x / lb) * 27 * s, y = q.b.y + (a.y / la + b.y / lb) * 27 * s; o += `<text x="${n1(x)}" y="${n1(y + 5)}" text-anchor="middle" font-size="15" font-weight="500" fill="var(--pick)">${innen(cur, i)}°</text>`; } }
  if (P.was === 'hinter') cur.walls.forEach((w, i) => { if (belegt(w)) return; const q = G.get(w.id), L = Math.hypot(q.b.x - q.a.x, q.b.y - q.a.y) || 1; X.push({ x: (q.a.x + q.b.x) / 2 + (q.b.y - q.a.y) / L * 30, y: (q.a.y + q.b.y) / 2 - (q.b.x - q.a.x) / L * 30 }); });
  if (!zug) for (const x of X) o += `<circle cx="${n1(x.x)}" cy="${n1(x.y)}" r="14" fill="var(--pick)"/><path d="M${n1(x.x - 6)} ${n1(x.y)}h12M${n1(x.x)} ${n1(x.y - 6)}v12" stroke="var(--pickt)" stroke-width="2"/>`;
  svg.innerHTML = `<defs>${defs}</defs>${o}${spaeter}`;
}

/* ---------- Blatt ---------- */
const belegt = w => S.raeume.some(r => r.liegt?.wand === w.id) || R().liegt && R().walls[R().erste] === w;
const offene = r => rechts(r).map(i => r.walls[i]).filter(w => !w.m), frisch = r => r.walls.length === 1;
const lz = r => { const m = Math.max(...r.walls.map(w => w.l)), s = r.walls.reduce((a, w) => a + w.l, 0); return m > s - m ? r.walls.find(w => w.l === m) : null; };
const kn = (t, tu, k = '', x = '') => `<button class="w ${k}" data-r="${tu}" ${x}>${t}</button>`, reihe = (h, k = '') => `<div class="reihe ${k}">${h}</div>`, schloss = () => N.gratis() ? ic('lock', 16) : '';
function titel() {
  const P = S.P, r = R(), w = P.w && W(P.w);
  if (P.was === 'wohnung' && P.dicke) return 'Dicke der Wand'; if (P.was === 'wohnung') return P.r ? R(P.r).name : 'Wohnung'; if (P.was === 'hinter') return 'Hinter welcher Wand?'; if (P.was === 'l') return 'Wie liegt das L?'; if (P.was === 'name') return 'Name'; if (P.was === 'boden') return r.boden; if (P.was === 'farbe') return 'Farbe';
  if (P.weg) return `Wand ${bw(r, w)} löschen?`; if (w) return `Wand ${bw(r, w)}${istLos(r, w.id) && innerWidth > 350 ? ', lose' : ''}`; if (P.e) { const i = r.walls.findIndex(q => q.id === P.e); return `Ecke ${bst(r, i)} und ${bst(r, nachbar(r, i, 1))}`; }
  if (frisch(r) && S.raeume.length < 2) return 'Wände'; if (r.zu && luecke(r) > 5) return `${Math.round(luecke(r))} cm offen`; return r.name;
}
const hoehe = () => N.breit() ? 0 : (S.P.was === 'boden' || S.P.was === 'farbe' ? 168 : 116);
function inhalt() {
  const P = S.P, r = R(), w = P.w && W(P.w), spalte = N.breit() && !P.feld && ['raum'].includes(P.was) && !P.weg && !frisch(r);
  if (P.alles) return `<div class="s lang">${liste()}</div>`;
  let h = '';
  if (P.was === 'wohnung' && P.dicke) { const q = R(P.r).liegt; h = `<label class="feld ${P.gem ?? q.dm ? '' : 'offen'}"><input id="wd" inputmode="decimal" enterkeyhint="done" value="${dicke(R(P.r))}" aria-label="Dicke der Wand"><small>cm</small></label>` + kn('Gemessen', 'dgem', '', `aria-pressed="${!!(P.gem ?? q.dm)}"`) ; }
  else if (P.was === 'wohnung') { const q = P.r && R(P.r), pf = (t, tu, d) => `<button class="w" style="padding:0;width:44px;flex:0 0 44px" data-r="${tu}" aria-label="${t}"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.750" aria-hidden="true"><path d="${d}"/></svg></button>`;
    h = !q ? kn('Raum dazu', 'hinter', 'f') + S.raeume.map(q => kn(N.esc(q.name), 'waehle:' + q.id, 'f')).join('') : !q.liegt && !q.frei ? kn('Näher', 'naeher', 'g') : q.liegt ? (tuerSchief(q).size ? kn('Ausrichten', 'tuerricht', 'g') : kn('Näher', 'naeher', 'g')) + seitlich(q).map(([t, tu, d]) => pf(t, tu, d)).join('') + (tuerSchief(q).size ? '' : kn('Trennen', 'trennen', 'f')) : kn('Näher', 'naeher', 'g') + kn('Drehen', 'raumdreh', 'f') + kn('Anlegen', 'anlegen', 'f'); }
  else if (P.was === 'hinter') h = rechts(r).map(i => r.walls[i]).filter(q => !belegt(q)).map(q => kn(bw(r, q), 'dahinter:' + q.id, 'f')).join('') + kn('Woanders', 'dahinter:', 'f');
  else if (P.was === 'l') h = LS.map((_, i) => `<button class="lb" data-r="l:${i}" aria-label="Lage ${i + 1}" aria-pressed="${P.i === i}" ${lMass(i, r.walls[r.erste].l).some(l => l < 50) ? 'disabled' : ''}>${lBild(i)}</button>`).join('');
  else if (P.was === 'name') h = `<label class="feld" style="flex:1 0 150px"><input id="rname" value="${N.esc(r.name)}" aria-label="Name"></label>` + ['Wohnzimmer', 'Schlafzimmer', 'Küche', 'Flur', 'Kinderzimmer', 'Büro', 'Bad'].map(t => kn(t, 'heisst:' + t)).join('');
  else if (P.was === 'boden') return `<div class="s">${reihe(Object.keys(TON).map(a => `<button class="mu" data-r="boden:${a}" aria-label="${a}" aria-pressed="${r.boden === a}"><svg width="48" height="48" aria-hidden="true"><defs>${muster('m' + a, a, TON[a][r.ton || 0], .6)}</defs><rect width="48" height="48" fill="url(#m${a})"/></svg></button>`).join(''))}<div style="height:4px"></div>${reihe(TON[r.boden].map((c, i) => `<button class="to" data-r="ton:${i}" aria-label="Ton ${i + 1}" aria-pressed="${(r.ton || 0) === i}"><i style="background:${c}"></i></button>`).join('') + kn('Eigene', 'nur:Eigene Farbe'))}</div>`;
  else if (P.was === 'farbe') return `<div class="s">${reihe(WANDF.map(([c, n]) => `<button class="to" data-r="farbe:${c}" aria-label="${n}" aria-pressed="${S.wf === c}"><i style="background:${c}"></i></button>`).join(''))}<div style="height:4px"></div>${reihe(kn('Alle Wände', 'nur:Alle Wände', 'f', 'aria-pressed="true"') + kn('Eigene', 'nur:Eigene Farbe', 'f'))}</div>`;
  else if (P.weg) h = kn((n => n ? `Mit ${n} ${n > 1 ? 'Bildern' : 'Bild'} löschen` : 'Löschen')(dinge(w.id).filter(o => o.art === 'bild').length), 'wegja', 'g') + kn('Behalten', 'zurueck', 'f');
  else if (w && P.feld) h = `<label class="feld ${P.gem ?? w.m ? '' : 'offen'}"><input id="wl" inputmode="decimal" enterkeyhint="next" value="${Math.round(w.l * 10) / 10}" aria-label="Länge von Wand ${bw(r, w)}"><small>cm</small></label>` + kn('Gemessen', 'gem', '', `aria-pressed="${P.gem ?? w.m}"`) + kn(offene(r).some(q => q !== w) ? 'Weiter' : 'Fertig', 'weiter', 'g');
  else if (w && P.verb) h = zielListe(r, w).map(z => kn(z.text, `verbinde:${z.zT}:${z.zs}`, 'f')).join('');
  else if (w && istLos(r, w.id)) h = kn('Verbinden', 'verb', 'g') + kn(`${Math.round(w.l * 10) / 10} cm`, 'feld', w.m ? 'f' : 'f offen') + (spalte ? '' : kn('Drehen', 'losdreh:15', 'f'));
  else if (w) h = kn(`${Math.round(w.l * 10) / 10} cm`, 'feld', w.m ? 'f' : 'f offen') + kn('Von vorn', 'vorn', 'f') + kn('Abtrennen', 'abtrennen', 'f', r.walls.length < 2 ? 'hidden' : '');
  else if (P.e) { const i = r.walls.findIndex(q => q.id === P.e), a = innen(r, i), art = a === 90 ? 0 : a === 270 ? 1 : 2; h = P.grad ? `<label class="feld"><input id="grad" inputmode="numeric" value="${a}" aria-label="Winkel"><small>Grad</small></label>` + kn('Minus', 'grad-') + kn('Plus', 'grad+') + kn('Fertig', 'gradok', 'g') : ['Zimmerecke', 'Vorsprung', 'Schräg'].map((t, k) => kn(t, 'ecke:' + k, 'f', `aria-pressed="${k === art}"`)).join(''); }
  else if (frisch(r)) h = kn(schloss() + 'Rechteck', 'rechteck', 'f') + kn(schloss() + 'L-Form', 'lform', 'f') + kn(schloss() + 'Eine Wand', 'dazu', 'f');
  else if (r.lose?.length) { const q = r.lose[0].walls[0]; h = kn(`Wand ${bw(r, q)} verbinden`, 'losw:' + q.id, 'g') + (r.zu ? '' : kn('Raum schliessen', 'schliessen', 'f')); }
  else if (r.zu && luecke(r) > 5) h = kn('Nachmessen', 'nachmessen', 'g') + (lz(r) ? '' : kn('Ecken anpassen', 'anpassen', 'f'));
  else if (offene(r)[0]) h = kn(`Wand ${bw(r, offene(r)[0])} messen`, 'messen', 'g') + (r.liegt && !dinge(r.walls[r.erste].id).some(o => o.name === 'Tür') ? kn('Tür dazwischen', 'tuer', 'f') : r.zu ? kn('Boden', 'geh:boden') + kn('Farbe', 'geh:farbe') : kn('Raum schliessen', 'schliessen', 'f'));
  else h = r.zu ? kn('Boden', 'geh:boden', 'f') + kn('Farbe', 'geh:farbe', 'f') + kn('Raum dazu', 'hinter', 'f') : kn('Raum schliessen', 'schliessen', 'g');
  return `<div class="s${spalte ? ' lang' : ''}">${reihe(h, P.was === 'l' ? 'l' : '')}${spalte ? `<div style="height:12px"></div>${liste()}` : ''}</div>`;
}
const z = (t, tu, wert = '', k = '') => `<button class="zeile" data-r="${tu}" ${k ? `data-k="messen/waende:${k}"` : ''}><span>${t}</span>${wert === '' ? '' : `<small>${wert}</small>`}</button>`;
const sch = (t, tu, ja, k = '') => `<button class="zeile" role="switch" aria-checked="${ja}" data-r="${tu}" ${k ? `data-k="messen/waende:${k}"` : ''}><span>${t}</span><span class="schalter"></span></button>`;
const wahl = (t, l, k = '') => `<div class="z" ${k ? `data-k="messen/waende:${k}"` : ''}><b>${t}</b><div class="quer">${l.map(([n, tu, p]) => `<button class="w" data-r="${tu}" ${p === undefined ? '' : `aria-pressed="${p}"`}>${n}</button>`).join('')}</div></div>`;
function liste() {
  const P = S.P, r = R(), w = P.w && W(P.w);
  if (w && istLos(r, w.id)) return (N.breit() && !P.alles ? '' : z('Länge', 'feld', `${Math.round(w.l * 10) / 10} cm`)) + sch('Gemessen', 'gemw', w.m) + (N.breit() && !P.alles ? '' : wahl('Verbinden mit', zielListe(r, w).map(z => [z.text, `verbinde:${z.zT}:${z.zs}`]))) + wahl('Drehen', [['15° links', 'losdreh:-15'], ['15° rechts', 'losdreh:15']]) + wahl('Schieben', [['Links', 'losschieb:-1:0'], ['Rechts', 'losschieb:1:0'], ['Hoch', 'losschieb:0:-1'], ['Runter', 'losschieb:0:1']]) + z('Von vorn', 'vorn') + z('Farbe', 'geh:farbe') + z('Wand löschen', 'weg');
  if (w) { const i = r.walls.indexOf(w); return z('Länge', 'feld', `${Math.round(w.l * 10) / 10} cm`) + sch('Gemessen', 'gemw', w.m) + wahl('Schieben', [['Nach aussen', 'schieb-'], ['Nach innen', 'schieb+']]) + (nachbar(r, i, -1) >= 0 ? z('Ecke links', 'e:' + r.walls[nachbar(r, i, -1)].id, innen(r, nachbar(r, i, -1)) + '°') : '') + (nachbar(r, i, 1) >= 0 ? z('Ecke rechts', 'e:' + w.id, innen(r, i) + '°') : '') + z('Farbe', 'geh:farbe') + (r.walls.length > 1 ? (N.breit() && !P.alles ? '' : z('Wand abtrennen', 'abtrennen', '', 'Wand abtrennen')) + z('Wand löschen', 'weg') : ''); }
  if (P.e) { const i = r.walls.findIndex(q => q.id === P.e), a = innen(r, i); return wahl('Form', ['Zimmerecke', 'Vorsprung', 'Schräg'].map((t, k) => [t, 'ecke:' + k, (a === 90 ? 0 : a === 270 ? 1 : 2) === k]), 'Ecke') + z('Winkel', 'ecke:2', a + '°') + z('Aus drei Längen', 'nur:Aus drei Längen') + z('Abstand zur Ecke', 'nur:Abstand zur Ecke', '', 'Abstand zur Ecke') + (r.zu ? z('Ecke lösen', 'loesen') : ''); }
  return z('Name', 'geh:name', N.esc(r.name)) + (r.zu && luecke(r) < 5.1 ? `<div class="zeile info"><span>Fläche</span><small>${offene(r).length ? 'etwa ' + Math.round(flaeche(r)) : flaeche(r).toFixed(1)} m²</small></div>` : '') + z('Höhe', 'hoehe', '250 cm') + z('Boden', 'geh:boden', r.boden) + z('Farbe', 'geh:farbe') + (r.zu ? '' : wahl('Wand dazu', [['Links', 'dazulinks'], ['Rechts', 'dazu']], 'Wand dazu')) + (r.walls.length > 1 ? sch('Raum schliessen', r.zu ? 'oeffnen' : 'schliessen', r.zu, 'Raum schliessen') : '') + z('Raum dazu', 'hinter', '', 'Raum dazu') + (r.liegt ? z('Dicke der Wand', 'dickevon', dicke(r) + ' cm', 'Dicke der Wand') : '') + (S.raeume.length > 1 ? z('Raum löschen', 'raumweg') : '');
}
function hefte() { pille.hidden = S.raeume.length < 2 || S.P.was !== 'raum'; }
function pn(P, o = {}) { nav('messen/waende', { modus: 'messen', p: P, ...o }); }
const weiterP = (p = {}) => pn({ was: 'raum', ...p });

/* ---------- Tippen ---------- */
const LO = {
  raus: (r, id) => {                                              // Wand aus ihrem Teil nehmen; was dahinter hängt, wird selbst ein loser Teil
    halteBs(r); r.lose ||= []; const T = teilVon(r, id), i = T.walls.findIndex(w => w.id === id), w = T.walls[i], p = pkt(T), f = T.walls[T.erste || 0].id; let rest = null;
    if (T.zu) { T.o = p[(i + 1) % T.walls.length]; T.walls = [...T.walls.slice(i + 1), ...T.walls.slice(0, i)]; T.zu = false; }
    else { const v = T.walls.slice(0, i), h = T.walls.slice(i + 1), haupt = !h.length || v.length && v.some(q => q.id === f) || T !== r && v.length ? 'v' : 'h'; if (v.length && h.length) rest = haupt === 'v' ? { o: p[i + 1], walls: h } : { o: p[0], walls: v }; if (haupt === 'v') T.walls = v; else { T.o = p[i + 1]; T.walls = h; } }
    if (rest) r.lose.push({ id: neuT(r), zu: false, erste: 0, ...rest });
    if (T === r) r.erste = Math.max(0, r.walls.findIndex(q => q.id === f)); else if (!T.walls.length) r.lose = r.lose.filter(q => q !== T); return { w, p: p[i] }; },
  wende: T => { T.o = pkt(T).at(-1); T.walls = T.walls.reverse(); T.walls.forEach(w => { w.d = norm(w.d + PI); }); },   // die Wand bleibt liegen, ihre Bilder zeigen auf die andere Seite
  fuege: (r, tid, s, zT, zs, frei) => {                                  // Ende s von Teil tid an Ende zs von Teil zT
    const T = r.lose.find(t => t.id === tid), Z = zT ? r.lose.find(t => t.id === zT) : r, um = s === zs; if (um) { LO.wende(T); s = 1 - s; }
    if (s === 0) Z.walls.push(...T.walls); else { const p = pkt(T), a = p[0], b = p.at(-1); Z.o = { x: Z.o.x - (b.x - a.x), y: Z.o.y - (b.y - a.y) }; Z.walls = [...T.walls, ...Z.walls]; if (Z === r) r.erste += T.walls.length; }
    r.lose = r.lose.filter(t => t !== T);
    if (Z === r && T.walls.length === 1 && r.walls.length > 2) { const w = T.walls[0], p = pkt(r), hinten = r.walls.at(-1) === w, g = hinten ? p.at(-2) : p[1], z = hinten ? p[0] : p.at(-1), d = Math.hypot(z.x - g.x, z.y - g.y), a = Math.atan2(z.y - g.y, z.x - g.x) + (hinten ? 0 : PI); if (Math.abs(d - w.l) < (w.m ? 5 : 40) && d >= mind(w) && (!frei || Math.abs(norm(a - w.d)) < .3)) { w.d = norm(a); if (!w.m) w.l = d; if (!hinten) r.o = { x: g.x - Math.cos(w.d) * w.l, y: g.y - Math.sin(w.d) * w.l }; } }
    let zu = false; if (Z === r && r.walls.length > 2 && rest(r).g < 40) { const alt = JSON.stringify(r); r.zu = true; const e = schluss(r) || {}; if (e.kurz || kreuzt(r)) Object.assign(r, JSON.parse(alt), { zu: false }); else zu = true; }
    loseBs(r); return { um: um && T.walls.some(w => dinge(w.id).some(o => o.art === 'bild')), zu }; },
  sag: e => melde(e.zu ? 'Der Raum ist zu.' : e.um ? 'Verbunden. Die Bilder zeigen nach innen.' : 'Verbunden.', true),
  dreh: (T, a, um) => { const p = pkt(T), m = um || { x: (p[0].x + p.at(-1).x) / 2, y: (p[0].y + p.at(-1).y) / 2 }, c = Math.cos(a), s = Math.sin(a), x = T.o.x - m.x, y = T.o.y - m.y; T.o = { x: m.x + x * c - y * s, y: m.y + x * s + y * c }; T.walls.forEach(w => { w.d = norm(w.d + a); }); }
};
const neuT = r => Math.max(0, ...(r.lose || []).map(t => t.id)) + 1;
/* Wohin eine lose Wand passt: jedes freie Ende trägt den Buchstaben seiner Wand */
const zielListe = (r, w) => { const T = teilVon(r, w.id), l = enden(r).filter(f => f.T !== T); return l.map(f => ({ zT: f.T === r ? 0 : f.T.id, zs: f.s, p: f.p, text: 'An ' + bw(r, f.w) + (f.T.walls.length === 1 ? f.s ? ' rechts' : ' links' : '') })); };
/* ---------- Räume: anlegen, trennen, Türen ---------- */
const seitlich = r => { const p = welt(r), i = eigen(r), x = p[i + 1].x - p[i].x, y = p[i + 1].y - p[i].y, quer = Math.abs(x) >= Math.abs(y), plus = quer ? x > 0 : y > 0, A = quer ? ['Nach links', 'M15 5 8 12l7 7'] : ['Nach oben', 'm5 15 7-7 7 7'], B = quer ? ['Nach rechts', 'm9 5 7 7-7 7'] : ['Nach unten', 'm5 9 7 7 7-7']; return [[A[0], plus ? 'versatz-' : 'versatz+', A[1]], [B[0], plus ? 'versatz+' : 'versatz-', B[1]]]; };
const kinder = id => S.raeume.filter(r => r.liegt?.raum === id).flatMap(r => [r.id, ...kinder(r.id)]);
function haften(r, lage, px) {                                      // nächste Wand, an der der frei liegende Raum anliegen kann
  const alt = { liegt: r.liegt, frei: r.frei }; delete r.liegt; r.frei = lage; const p = welt(r), tabu = [r.id, ...kinder(r.id)]; let best = null;
  r.walls.forEach((w, i) => { if (S.raeume.some(q => q.liegt?.wand === w.id)) return; const a = p[i], b = p[i + 1], l = Math.hypot(b.x - a.x, b.y - a.y); for (const h of S.raeume) { if (tabu.includes(h.id) || !h.zu) continue; const P = welt(h); h.walls.forEach((v, j) => { if (S.raeume.some(q => q !== r && q.liegt?.wand === v.id)) return; if (h.liegt && eigen(h) === j) return; const A = P[j], B = P[j + 1], L = Math.hypot(B.x - A.x, B.y - A.y), dx = (B.x - A.x) / L, dy = (B.y - A.y) / L; if ((b.x - a.x) / l * dx + (b.y - a.y) / l * dy > -.999) return;
    const D = alt.liegt?.wand === v.id ? alt.liegt.dicke ?? 15 : 15, quer = (a.x - B.x) * dy - (a.y - B.y) * dx, vs = (B.x - a.x) * dx + (B.y - a.y) * dy, ueber = Math.min(L, L - vs) - Math.max(0, L - vs - l); if (Math.abs(quer - D) > px / V.k || ueber < 60) return; const e = Math.abs(quer - D); if (!best || e < best.e) best = { e, raum: h.id, wand: v.id, eigen: w.id, versatz: Math.round(vs / 5) * 5, dicke: D, dm: alt.liegt?.wand === v.id ? alt.liegt.dm : false }; }); } });
  delete r.frei; Object.assign(r, alt.liegt ? { liegt: alt.liegt } : {}, alt.frei ? { frei: alt.frei } : {}); if (!alt.frei) delete r.frei; if (best) delete best.e; return best;
}
const drin = (p, l) => { let c = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) if (l[i].y > p.y !== l[j].y > p.y && p.x < (l[j].x - l[i].x) * (p.y - l[i].y) / (l[j].y - l[i].y) + l[i].x) c = !c; return c; };
function ueberein(r) { const enger = q => { const p = welt(q).slice(0, -1), m = p.reduce((s, a) => ({ x: s.x + a.x / p.length, y: s.y + a.y / p.length }), { x: 0, y: 0 }); return p.map(a => ml(a, m, .03)); }, a = enger(r); return S.raeume.some(q => { if (q === r) return false; const b = enger(q), n = 24, rand = l => l.flatMap((p, i) => Array.from({ length: n }, (_, k) => ml(p, l[(i + 1) % l.length], k / n))); return rand(a).some(p => drin(p, b)) || rand(b).some(p => drin(p, a)); }); }
function tuerPaar(r) { if (!r?.liegt) return null; const A = r.walls[eigen(r)], h = R(r.liegt.raum), w = h && W(r.liegt.wand, h); if (!w) return null; const t = l => l.filter(o => o.name === 'Tür'); for (const o of t(dinge(A.id))) { const soll = w.l - r.liegt.versatz - o.x - o.w, q = t(dinge(w.id)).sort((x, y) => Math.abs(x.x - soll) - Math.abs(y.x - soll))[0]; if (q) return { o, q, weg: soll - q.x }; } return null; }
function tuerSchief(nur) { const s = new Set(); for (const r of nur ? [nur] : S.raeume) { const p = tuerPaar(r); if (p && Math.abs(p.weg) > 2) s.add(p.o.id).add(p.q.id); } return s; }
const TU = {
  abtrennen: () => { const r = R(), id = S.P.w; if (S.raeume.some(q => q.liegt?.wand === id) || r.liegt && r.walls[eigen(r)].id === id) { const q = S.raeume.find(q => q.liegt?.wand === id) || R(r.liegt.raum); return melde(`Hier liegt ${q.name} an. Trenn zuerst die Räume.`); } tue(() => { const { w, p } = LO.raus(r, id); r.lose.push({ id: neuT(r), zu: false, erste: 0, o: { x: p.x + Math.sin(w.d) * 95, y: p.y - Math.cos(w.d) * 95 }, walls: [w] }); }); weiterP({ w: id }); melde(`Wand ${bw(r, W(id))} ist lose.`, true); },
  losw: id => weiterP({ w: id }), verb: () => { const r = R(), w = W(S.P.w), l = zielListe(r, w); if (!l.length) return melde('Hier ist kein freies Ende.'); if (l.length === 1) return TU.verbinde(`${l[0].zT}:${l[0].zs}`); pn({ was: 'raum', w: w.id, verb: 1 }); },
  verbinde: a => { const [zT, zs] = a.split(':').map(Number), r = R(), id = S.P.w, T = teilVon(r, id), z = zielListe(r, W(id)).find(q => q.zT === zT && q.zs === zs), p = pkt(T), s = Math.hypot(p[0].x - z.p.x, p[0].y - z.p.y) <= Math.hypot(p.at(-1).x - z.p.x, p.at(-1).y - z.p.y) ? 0 : 1; const e = tue(() => LO.fuege(r, T.id, s, zT, zs)); weiterP({ w: id }); LO.sag(e); },
  losdreh: g => { const r = R(); tue(() => LO.dreh(teilVon(r, S.P.w), g * PI / 180)); N.seite(); zeig(); }, losschieb: a => { const [x, y] = a.split(':').map(Number), T = teilVon(R(), S.P.w); tue(() => { T.o = { x: T.o.x + x * 10, y: T.o.y + y * 10 }; }); N.seite(); zeig(); },
  dickevon: () => { pn({ was: 'wohnung', r: S.raum, dicke: 1, feld: 1 }); dickeAn(); }, dgem: () => { const i = $('#wd'); S.P.gem = !(S.P.gem ?? R(S.P.r).liegt.dm); N.seite(); dickeAn(i.value); }, dok: () => { if (dickeNimm()) pn({ was: 'wohnung', r: S.P.r }); },
  trennen: () => { const r = R(S.P.r), t = !!tuerPaar(r), i = eigen(r), p = welt(r), a = p[i], b = p[i + 1], l = Math.hypot(b.x - a.x, b.y - a.y), q = p[r.erste], e = p[r.erste + 1], w = Math.atan2(e.y - q.y, e.x - q.x); tue(() => { r.frei = { x: q.x - (b.y - a.y) / l * 70, y: q.y + (b.x - a.x) / l * 70, t: w }; delete r.liegt; }); pn({ was: 'wohnung', r: r.id }, { still: 1 }); melde(t ? 'Getrennt. Beide Türen bleiben.' : 'Getrennt.', true); },
  raumdreh: () => { const r = R(S.P.r), alt = JSON.stringify(r); tue(() => { r.frei.t = norm((r.frei.t || 0) + PI / 2); if (ueberein(r)) { const p = S.raeume.filter(q => q !== r).flatMap(welt), m = welt(r); r.frei.x += Math.max(...p.map(q => q.x)) + 60 - Math.min(...m.map(q => q.x)); } }); N.seite(); zeig(); },
  anlegen: () => { const r = R(S.P.r); let e = null; for (let px = 40; px < 1600 && !e; px += 40) e = haften(r, r.frei, px); if (!e) return melde('Dreh den Raum, damit eine Wand passt.'); const alt = JSON.stringify(r); tue(() => { r.liegt = e; delete r.frei; if (ueberein(r)) { delete r.liegt; Object.assign(r, JSON.parse(alt)); e = null; } }); pn({ was: 'wohnung', r: r.id }, { still: 1 }); melde(e ? `Liegt jetzt an ${R(e.raum).name}.` : 'Dafür ist dort kein Platz.', !!e); },
  tuerricht: () => { const r = R(S.P.r), p = tuerPaar(r); tue(() => { r.liegt.versatz = Math.round((r.liegt.versatz + p.weg) * 10) / 10; }); N.seite(); zeig(); melde('Die Türen passen zusammen.', true); },
  rechteck: () => frei(() => { const r = R(); tue(() => { kette(r, [r.walls[r.erste].l, 300, r.walls[r.erste].l, 300], -1); }); weiterP(); if (!TU.sagte) { TU.sagte = 1; melde('Zieh an Wand oder Ecke.'); } }),
  lform: () => frei(() => { tue(() => lForm(R(), 0)); pn({ was: 'l', i: 0 }); }), l: i => { tue(() => lForm(R(), +i)); pn({ was: 'l', i: +i }, { still: 1 }); },
  dazu: () => frei(() => { let w; tue(() => { w = dazu(R()); }); w ? weiterP({ w: w.id }) : melde('Acht Wände sind genug für einen Raum.'); }), dazulinks: () => frei(() => { let w; tue(() => { w = dazu(R(), 1); }); w && weiterP({ w: w.id }); }),
  schliessen: () => frei(() => { const e = tue(() => schliesse(R())); weiterP(); if (e?.kurz) melde('So geht der Raum nicht zu.'); }), oeffnen: () => { tue(() => { R().zu = false; }); weiterP(); },
  messen: () => feld(offene(R())[0].id), nachmessen: () => feld(R().zuletzt && W(R().zuletzt) ? R().zuletzt : R().walls.at(-1).id), feld: () => feld(S.P.w),
  anpassen: () => { const g = Math.round(luecke(R())); tue(() => biege(R())); weiterP(); melde(`Die Ecken gleichen ${g} cm aus.`); },
  vorn: () => vorn(S.P.w), gem: () => { const i = $('#wl'); S.P.gem = !(S.P.gem ?? W(S.P.w).m); N.seite(); feldAn(i.value); }, gemw: () => { const w = W(S.P.w); tue(() => { w.m = !w.m; }); N.seite(); zeig(); },
  weiter: () => { const w = W(S.P.w), r = R(); if (!nimm()) return; if (istLos(r, w.id)) return weiterP({ w: w.id }); const l = offene(r).filter(q => q !== w), i = r.walls.indexOf(w), n = l.find(q => ((r.walls.indexOf(q) - r.erste + 8 * r.walls.length) % r.walls.length) > ((i - r.erste + 8 * r.walls.length) % r.walls.length)) || l[0]; n ? feld(n.id) : weiterP(); },
  'geh': t => pn({ was: t, w: S.P.w }), hoehe: () => nav('messen/groesse', { licht: 'messen/groesse:Höhe' }), boden: a => { tue(() => { R().boden = a; if (R().ton > 2) R().ton = 0; }); N.seite(); zeig(1); }, ton: i => { tue(() => { R().ton = +i; }); N.seite(); zeig(1); },
  farbe: c => { tue(() => { S.wf = c; }); N.seite(); }, heisst: t => { tue(() => { R().name = t; }); weiterP(); }, nur: t => melde(`${t}: im Entwurf nur der Platz.`),
  'schieb+': () => schieb(5), 'schieb-': () => schieb(-5), e: id => weiterP({ e: id }), ecke: k => ecke(+k), 'grad+': () => grad(1), 'grad-': () => grad(-1), gradok: () => { grad(0); weiterP({ e: S.P.e }); },
  loesen: () => { const r = R(), i = r.walls.findIndex(w => w.id === S.P.e); tue(() => { const p = pkt(r), n = r.walls.length, f = r.walls[r.erste].id; r.o = p[(i + 1) % n]; r.walls = [...r.walls.slice(i + 1), ...r.walls.slice(0, i + 1)]; r.erste = r.walls.findIndex(w => w.id === f); r.zu = false; const w = r.walls.at(-1); if (w.m || mind(w) > w.l - 28) w.d += .12; else w.l -= 28; }); weiterP(); },
  weg: () => pn({ was: 'raum', w: S.P.w, weg: 1 }), wegja: () => { const r = R(), id = S.P.w, t = teilVon(r, id); if (t === r && r.walls.length < 2) return melde('Die letzte Wand bleibt.'); tue(() => { if (S.akt === id) wechsle(alleW(r).find(w => w.id !== id && r.walls.includes(w)).id); LO.raus(r, id); loseBs(r); delete S.waende[id]; }); weiterP(); melde('Die Wand ist weg.', true); },
  zurueck: () => history.back(),
  hinter: () => frei(() => pn({ was: 'hinter' })), dahinter: id => { const h = R(), w = id && W(id, h); let r; tue(() => { r = { id: Math.max(...S.raeume.map(q => q.id)) + 1, erste: 0, zu: true, o: { x: 0, y: 0 }, boden: 'Parkett', ton: 0, walls: [neuW(w ? w.l : 400, 0)] }; r.name = 'Raum ' + r.id; if (w) r.liegt = { raum: h.id, wand: w.id, versatz: 0 }; else { const p = S.raeume.flatMap(welt); r.frei = { x: Math.max(...p.map(q => q.x)) + 100, y: Math.min(...p.map(q => q.y)), t: 0 }; } kette(r, [r.walls[0].l, 300, r.walls[0].l, 300], -1); S.raeume.push(r); S.raum = r.id; }); wechsle(r.walls[0].id); weiterP(); },
  waehle: id => pn({ was: 'wohnung', r: +id }), naeher: () => { S.raum = S.P.r; wechsle(R().walls[R().erste].id); weiterP(); }, 'versatz+': () => versatz(20), 'versatz-': () => versatz(-20),
  raumweg: () => { const r = R(); tue(() => { r.walls.forEach(w => delete S.waende[w.id]); S.raeume.forEach(q => { if (q.liegt?.raum === r.id) { const p = welt(q)[q.erste]; q.frei = { ...p, t: 0 }; delete q.liegt; } }); S.raeume = S.raeume.filter(q => q !== r); S.raum = S.raeume[0].id; wechsle(R().walls[R().erste].id, 1); }); weiterP(); melde(`${r.name} ist weg.`, true); },
  tuer: () => { const r = R(), A = r.walls[r.erste], h = R(r.liegt.raum), w = W(r.liegt.wand, h), x2 = N.rund(A.l / 2 - 40), x1 = w.l - r.liegt.versatz - x2 - 80; const da = dinge(w.id).find(o => o.art === 'bild' && o.x < x1 + 80 && o.x + o.w > x1); tue(() => { const t = (id, x) => { const o = { id: ++N.nid.n, art: 'einbau', name: 'Tür', x, y: 50, w: 80, h: 200, v: {} }; if (id === S.akt) S.objs.push(o); else (S.waende[id] ||= []).push(o); }; t(A.id, x2); t(w.id, x1); }); weiterP(); melde(da ? `In ${h.name} hängt dort ${da.name}.` : `Auch in ${h.name}.`); }
};
const $ = q => blatt.querySelector(q), frei = f => N.gratis() ? nav('ort/pass', { modus: 'messen' }) : f();
function versatz(d) { const r = R(S.P.r); tue(() => { r.liegt.versatz += d / 2; }); N.seite(); zeig(); if (tuerSchief(r).size && !versatz.sagte) { versatz.sagte = 1; melde('Die Türen passen nicht zusammen.'); } }
function dickeAn(v) { const i = $('#wd'); if (!i) return; if (v !== undefined) i.value = v; i.focus({ preventScroll: true }); i.select(); i.oninput = () => { if (!(S.P.gem ?? R(S.P.r).liegt.dm)) { S.P.gem = true; $('[data-r=dgem]').setAttribute('aria-pressed', true); i.parentNode.classList.remove('offen'); } }; }
function dickeNimm() { const i = $('#wd'), q = R(S.P.r).liegt; if (!i) return true; const v = parseFloat(i.value.trim().replace(',', '.')); if (!isFinite(v)) return true; if (v < 3 || v > 100) { melde('Zwischen 3 und 100 cm.'); return false; } const g = !!(S.P.gem ?? q.dm); tue(() => { q.dicke = Math.round(v * 10) / 10; q.dm = g; }); S.P.gem = undefined; return true; }
function feld(id) { pn({ was: 'raum', w: id, feld: 1 }); feldAn(); }
function feldAn(v) { const i = $('#wl'); if (!i) return; if (v !== undefined) i.value = v; i.focus({ preventScroll: true }); i.select(); i.oninput = () => { if (!(S.P.gem ?? W(S.P.w).m)) { S.P.gem = true; $('[data-r=gem]').setAttribute('aria-pressed', true); i.parentNode.classList.remove('offen'); } }; }
function nimm() { const i = $('#wl'), w = S.P.w && W(S.P.w); if (!i || !w || !S.P.feld) return true; const t = i.value.trim().replace(',', '.'), v = parseFloat(t), g = S.P.gem ?? w.m; if (!isFinite(v)) return true; if (v < 20 && /\./.test(t)) { i.value = Math.round(v * 100); melde(`Meinst du ${i.value} cm?`); return false; } if (Math.abs(v - w.l) < .06 && g === w.m) return true; R().zuletzt = w.id; const ok = laenge(w, Math.round(v * 10) / 10, g); S.P.gem = undefined; return ok; }
function ecke(k) {
  const r = R(), i = r.walls.findIndex(w => w.id === S.P.e), j = nachbar(r, i, 1), a = r.walls[i], b = r.walls[j], ist = innen(r, i);
  if (k === 2) return pn({ was: 'raum', e: S.P.e, grad: 1 }); const soll = k ? 270 : 90; if (ist === soll) return;
  if (k === 1 && r.zu) { for (const w of [a, b]) { if (w.m) return melde(`${bw(r, w)} ist gemessen und bleibt so lang.`); if (dinge(w.id).length) return melde(`An ${bw(r, w)} hängt schon etwas.`); } if (r.walls.length > 6) return melde('Mehr als acht Wände gehen nicht.'); const s = Math.max(50, Math.round(Math.min(a.l, b.l) / 15) * 5); if (a.l - s < 50 || b.l - s < 50) return melde('Dafür sind die Wände zu kurz.');
    tue(() => { const f = r.walls[r.erste].id; a.l -= s; b.l -= s; if (j === 0) r.o = { x: r.o.x + Math.cos(b.d) * s, y: r.o.y + Math.sin(b.d) * s }; r.walls.splice(i + 1, 0, neuW(s, b.d), neuW(s, a.d)); r.erste = r.walls.findIndex(w => w.id === f); }); return weiterP(); }
  dreheEcke(i, soll);
}
function dreheEcke(i, grad) { const r = R(), alt = JSON.stringify(r), j = nachbar(r, i, 1), t = norm(r.walls[i].d + (180 - grad) * PI / 180 - r.walls[j].d); const e = tue(() => { if (r.zu) r.walls[j].d = norm(r.walls[j].d + t); else for (let q = j; q < r.walls.length; q++) r.walls[q].d = norm(r.walls[q].d + t); const s = schluss(r) || {}; if (s.kurz || kreuzt(r) || r.zu && rest(r).g > .6) { Object.assign(r, JSON.parse(alt)); return { nein: 1 }; } return s; }); if (e.nein) melde('Das lassen die gemessenen Wände nicht zu.'); N.seite(); zeig(); }
function grad(d) { const r = R(), i = r.walls.findIndex(w => w.id === S.P.e), g = Math.max(30, Math.min(330, Math.round(+$('#grad')?.value || innen(r, i)) + d)); if (g > 170 && g < 190) return melde('Gerader geht es nicht.'); if (g !== innen(r, i)) dreheEcke(i, g); }
function schieb(d) { const r = R(), i = r.walls.findIndex(w => w.id === S.P.w); let e; tue(() => { e = rueck(r, i, d); }); if (e) haelt(e); N.seite(); zeig(); }

/* Wand quer schieben: Nachbarn werden länger oder kürzer. Gibt zurück, was festhält. */
function rueck(r, i, d) {
  const w = r.walls[i], nx = -Math.sin(w.d), ny = Math.cos(w.d), ux = Math.cos(w.d), uy = Math.sin(w.d), a = nachbar(r, i, -1), b = nachbar(r, i, 1), p = r.walls[a], q = r.walls[b]; let dl = 0, da = 0, db = 0, v0 = { x: nx * d, y: ny * d }, v1 = { ...v0 };
  if (p) { const k = Math.cos(p.d) * nx + Math.sin(p.d) * ny; if (Math.abs(k) < .15) return { w: p }; da = d / k; v0 = { x: Math.cos(p.d) * da, y: Math.sin(p.d) * da }; dl -= v0.x * ux + v0.y * uy; }
  if (q) { const k = Math.cos(q.d) * nx + Math.sin(q.d) * ny; if (Math.abs(k) < .15) return { w: q }; db = -d / k; v1 = { x: -Math.cos(q.d) * db, y: -Math.sin(q.d) * db }; dl += v1.x * ux + v1.y * uy; }
  if (p?.m) return { w: p }; if (q?.m) return { w: q }; if (w.m && Math.abs(dl) > .3) return { w };
  for (const [n, l] of [[p, da], [q, db], [w, dl]]) if (n && l < 0 && n.l + l < mind(n) - .01) { const o = dinge(n.id).find(t => t.x + t.w > n.l + l); return o ? { o, w: n } : { w: n, kurz: 1 }; }
  const alt = JSON.stringify(r); if (p) p.l += da; if (q) q.l += db; w.l += dl; if (!i) { r.o.x += v0.x; r.o.y += v0.y; } else if (r.zu && b === 0) { r.o.x += v1.x; r.o.y += v1.y; }
  if (kreuzt(r)) { Object.assign(r, JSON.parse(alt)); return { kreuz: 1 }; }
}
function haelt(e) { const r = R(); melde(e.kreuz ? 'Wände können sich nicht kreuzen.' : e.o ? e.o.art === 'einbau' ? `Hier ist ${e.o.name === 'Tür' ? 'die Tür' : 'das ' + e.o.name}.` : `Hier hängt ${e.o.name}.` : e.kurz ? `Dann wird ${bw(r, e.w)} zu kurz.` : `${bw(r, e.w)} misst ${Math.round(e.w.l * 10) / 10} cm. Tipp auf die Zahl.`); hell = e.o ? e.o.id : e.w?.id; male(); setTimeout(() => { hell = null; if (an()) male(); }, 800); }

/* ---------- Finger ---------- */
const wo = e => { const b = svg.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
function trifft(m) {
  const { E, Z, X, Q } = ziele(), d = p => Math.hypot(p.x - m.x, p.y - m.y), nah = (l, r) => l.map(p => [d(p), p]).filter(q => q[0] < r).sort((a, b) => a[0] - b[0])[0]?.[1];
  if (dickeZiel && S.P.was === 'wohnung' && Math.abs(dickeZiel.x - m.x) < 26 && Math.abs(dickeZiel.y - m.y) < 22) return { dicke: dickeZiel.r }; let t = nah(Q, 22); if (t) return { le: t, lw: R().lose.find(q => q.id === t.T).walls[0].id }; t = nah(X, 24); if (t) return { plus: t }; t = nah(E, 22); if (t) return { e: t.e }; t = Z.find(z => Math.abs(z.x - m.x) < 26 && Math.abs(z.y - m.y) < 22); if (t) return { zahl: t.w };
  let best = null; for (const r of S.P.was === 'raum' ? [R()] : S.raeume) for (const w of alleW(r)) { const g = G.get(w.id), l2 = (g.b.x - g.a.x) ** 2 + (g.b.y - g.a.y) ** 2 || 1, u = Math.max(0, Math.min(1, ((m.x - g.a.x) * (g.b.x - g.a.x) + (m.y - g.a.y) * (g.b.y - g.a.y)) / l2)), h = d(ml(g.a, g.b, u)); if (h < 22 && (!best || h < best.h)) best = { h, w: w.id, r }; }
  if (best && S.P.was === 'raum') return { w: best.w }; if (best && S.P.was === 'hinter' && best.r === R()) return { h: best.w };
  for (const r of S.raeume) { const p = r.walls.map(w => G.get(w.id).a); let c = false; p.forEach((a, i) => { const b = p[(i + p.length - 1) % p.length]; if (a.y > m.y !== b.y > m.y && m.x < (b.x - a.x) * (m.y - a.y) / (b.y - a.y) + a.x) c = !c; }); if (c) return { raum: r.id }; } return {};
}
const finger = new Set();
svg.addEventListener('pointerdown', e => { finger.add(e.pointerId); if (finger.size > 1) { if (zug) { Object.assign(R(), JSON.parse(zug.alt)); zug = null; zeig(); } return; } if (S.P.feld && !nimm()) return; svg.setPointerCapture(e.pointerId); const m = wo(e); zug0 = { m, t: trifft(m), alt: JSON.stringify(R()), griff: griff && Math.hypot(griff.x - m.x, griff.y - m.y) < 24 ? { r: griff.r, war: !!griff.r.liegt, p: welt(griff.r)[griff.r.erste], t: ort(griff.r).t + griff.r.walls[griff.r.erste].d, alt: JSON.stringify(griff.r) } : null, ab: N.abbild(), r: JSON.parse(JSON.stringify(R())) }; });
let zug0 = null;
svg.addEventListener('pointermove', e => {
  if (!zug0 || finger.size > 1) return; const m = wo(e), z0 = zug0, dx = m.x - z0.m.x, dy = m.y - z0.m.y, r = R();
  if (z0.griff) { if (!z0.los && Math.hypot(dx, dy) < 5) return; z0.los = 1; const q = z0.griff.r, lage = { x: z0.griff.p.x + dx / V.k, y: z0.griff.p.y + dy / V.k, t: z0.griff.t }, alt = JSON.parse(z0.griff.alt); if (alt.liegt) q.liegt = alt.liegt; const e = haften(q, lage, q.liegt && z0.griff.war ? 48 : 24); delete q.liegt; delete q.frei; if (e) { if (Math.abs(e.versatz) * V.k < 8) e.versatz = 0; q.liegt = e; } else q.frei = lage; z0.griff.war = !!e; hell = e ? e.wand : null; G = bild(); return male(); }
  if (!z0.los) { if (Math.hypot(dx, dy) < 7) return; z0.los = 1; if (z0.t.plus && !N.gratis()) { const w = dazu(r, z0.t.plus.links); z0.neu = w?.id; z0.links = z0.t.plus.links; z0.r = JSON.parse(JSON.stringify(r)); } if (z0.t.w || z0.t.zahl || z0.t.e || z0.neu || z0.t.le) zug = { lose: [z0.t.lw, z0.t.w, z0.t.zahl].find(id => istLos(r, id)), alt: z0.alt, e: z0.t.e, anders: new Set() }; }
  if (!zug) { V.x += e.movementX || 0; V.y += e.movementY || 0; G = bild(); return male(); }
  zug.sx = m.x; zug.sy = m.y; const D = { x: dx / V.k, y: dy / V.k }, t = ort(z0.r).t, c = Math.cos(-t), s = Math.sin(-t), L = { x: D.x * c - D.y * s, y: D.x * s + D.y * c }; Object.assign(r, JSON.parse(JSON.stringify(z0.r))); z0.halt = null; if (zug.lose) { loseZug(r, z0, L); G = bild(); return male(); }
  const f5 = v => Math.round(v / 5) * 5, quer = (i, v) => { const w = r.walls[i], n = v.x * -Math.sin(w.d) + v.y * Math.cos(w.d); let k = f5(n), h; while (k && (h = rueck(r, i, k))) { z0.halt = h; k -= Math.sign(k) * 5; } };
  if (z0.neu) ende(r, L, z0); else if (z0.t.e) { const i = r.walls.findIndex(w => w.id === z0.t.e), j = nachbar(r, i, 1); if (r.walls[i].m || r.walls[j].m) gelenk(r, i, j, L, Math.hypot(dx, dy)); else { quer(i, L); quer(j, L); } } else quer(r.walls.findIndex(w => w.id === (z0.t.w || z0.t.zahl)), L);
  for (const w of r.walls) { const q = z0.r.walls.find(o => o.id === w.id); if (!q || Math.abs(q.l - w.l) > .4 || w.id === z0.neu) zug.anders.add(w.id); else zug.anders.delete(w.id); }
  G = bild(); male();
});
function loseZug(r, z0, L) {                                       // lose Wand: am Strich schieben, am Ende drehen
  const T = teilVon(r, zug.lose), ziel = enden(r).filter(f => f.T !== T), nahe = p => ziel.map(f => [Math.hypot(f.p.x - p.x, f.p.y - p.y) * V.k, f]).filter(q => q[0] < 24).sort((a, b) => a[0] - b[0])[0], p = pkt(T); loMagnet = null; let best = null; zug.anders.clear();
  if (z0.t.le) { const s = z0.t.le.s, um = s ? p[0] : p.at(-1), alt = s ? p.at(-1) : p[0], q = { x: alt.x + L.x, y: alt.y + L.y }, eine = T.walls.length === 1, w = T.walls[0], n = nahe(q); let zu = n && (!w.m && eine || Math.abs(Math.hypot(n[1].p.x - um.x, n[1].p.y - um.y) - Math.hypot(alt.x - um.x, alt.y - um.y)) < 5) ? n[1].p : q, a = Math.atan2(zu.y - um.y, zu.x - um.x); if (zu === q) { const g = Math.round(a / (PI / 2)) * PI / 2; if (Math.abs(norm(a - g)) < .14) a = g; } else best = { s, f: n[1] };
    LO.dreh(T, a - Math.atan2(alt.y - um.y, alt.x - um.x), um); if (eine && !w.m) { const l = best ? Math.hypot(zu.x - um.x, zu.y - um.y) : Math.max(mind(w), Math.round(Math.hypot(q.x - um.x, q.y - um.y) / 5) * 5); w.l = l; if (!s) T.o = { x: um.x - Math.cos(w.d) * l, y: um.y - Math.sin(w.d) * l }; zug.anders.add(w.id); } }
  else { const v = { x: Math.round(L.x / 5) * 5, y: Math.round(L.y / 5) * 5 }; for (const s of [0, 1]) { const e = s ? p.at(-1) : p[0], n = nahe({ x: e.x + L.x, y: e.y + L.y }); if (n && (!best || n[0] < best.n)) best = { n: n[0], s, f: n[1], v: { x: n[1].p.x - e.x, y: n[1].p.y - e.y } }; } const d = best ? best.v : v; T.o = { x: T.o.x + d.x, y: T.o.y + d.y }; }
  if (best) loMagnet = { T: T.id, s: best.s, zT: best.f.T === r ? 0 : best.f.T.id, zs: best.f.s };
}
function ende(r, L, z0) { const w = W(z0.neu, r), p = pkt(r), a = z0.links ? p[1] : p.at(-2), q0 = pkt(z0.r), b0 = z0.links ? q0[1] : q0.at(-2), b = { x: b0.x + L.x, y: b0.y + L.y }, ziel = z0.links ? p.at(-1) : p[0]; let x = b.x - a.x, y = b.y - a.y; magnet = null;
  if (r.walls.length > 2 && Math.hypot(b.x - ziel.x, b.y - ziel.y) * V.k < 24) { x = ziel.x - a.x; y = ziel.y - a.y; magnet = 1; } let d = Math.atan2(y, x), l = Math.max(50, Math.round(Math.hypot(x, y) / 5) * 5); if (magnet) l = Math.hypot(x, y); else { const n = Math.round(d / (PI / 2)) * PI / 2; if (Math.abs(norm(d - n)) < .22) d = n; } w.l = l; w.d = z0.links ? norm(d + PI) : d; if (z0.links) r.o = { x: a.x + Math.cos(d) * l, y: a.y + Math.sin(d) * l }; }
function gelenk(r, i, j, L, px) {                                                             // gemessene Wände drehen, gestrichelte passen sich an
  if (px < 12) return; const alt = JSON.stringify(r), n = r.walls.length, zu = r.zu, p = zu ? pkt(r).slice(0, -1) : pkt(r), k = (i + 1) % p.length, vor = i, o = p[vor], u = r.walls[i], v = r.walls[j], q = { x: p[k].x + L.x, y: p[k].y + L.y }, um = u.m ? o : p[(k + 1) % p.length], l = u.m ? u.l : v.l; let a = Math.atan2(q.y - um.y, q.x - um.x); const fest = Math.round(a / (PI / 2)) * PI / 2; if (Math.abs(norm(a - fest)) * l * V.k < 11) a = fest;
  const m = r.walls.map((w, x) => [x, w]).filter(x => x[1].m), pin = new Set([vor, k]); if (!u.m) { pin.delete(vor); pin.add((k + 1) % p.length); } if (p.length > 3) pin.add(u.m ? (vor - 1 + p.length) % p.length : (k + 2) % p.length);
  p[k] = { x: um.x + Math.cos(a) * l, y: um.y + Math.sin(a) * l }; const innenN = zu ? n : n + 1; for (let s = 0; s < 500; s++) for (const [x, w] of m) { const A = p[x], B = p[(x + 1) % innenN], h = Math.hypot(B.x - A.x, B.y - A.y) || 1, e = (h - w.l) / h, pa = pin.has(x), pb = pin.has((x + 1) % innenN); if (pa && pb) continue; const fa = pa ? 0 : pb ? 1 : .5, X = (B.x - A.x) * e, Y = (B.y - A.y) * e; A.x += X * fa; A.y += Y * fa; B.x -= X * (1 - fa); B.y -= Y * (1 - fa); }
  ausPunkten(r, p); if (zu ? rest(r).g > 1 : false) return Object.assign(r, JSON.parse(alt)); if (kreuzt(r) || r.walls.some(w => w.l < mind(w) - .5) || r.walls.some((w, x) => { const g = nachbar(r, x, 1) >= 0 ? innen(r, x) : 90; return g < 30 || g > 170 && g < 190 || g > 330; })) Object.assign(r, JSON.parse(alt));
}
const auf = e => {
  finger.delete(e.pointerId); const z0 = zug0; if (!z0) return; zug0 = null; const r = R(); if (z0.griff && z0.los) { const q = z0.griff.r, alt = JSON.parse(z0.griff.alt); hell = null; if (e.type === 'pointercancel' || ueberein(q)) { delete q.liegt; delete q.frei; Object.assign(q, alt); if (e.type !== 'pointercancel') melde('Räume können nicht übereinander liegen.'); } else if (tuerSchief(q).size) melde('Die Türen passen nicht zusammen.'); else if (q.liegt && q.liegt.wand !== alt.liegt?.wand) melde(`Liegt jetzt an ${R(q.liegt.raum).name}.`); if (N.abbild() !== z0.ab) N.merkAls(z0.ab); N.zeichne(); N.seite(); return zeig(); }
  if (z0.los && zug?.lose && e.type !== 'pointercancel') { const id = zug.lose, m = loMagnet; zug = loMagnet = null; let v = null; if (m) v = LO.fuege(r, m.T, m.s, m.zT, m.zs, 1); if (JSON.stringify(r) !== z0.alt) { N.merkAls(z0.ab); const w = W(S.akt); w && N.breite(w.l); } N.zeichne(); weiterP({ w: id }); if (v) LO.sag(v); return; }
  if (z0.los) { const war = zug; zug = loMagnet = null; if (!war) return; if (e.type === 'pointercancel') { Object.assign(r, JSON.parse(z0.alt)); return zeig(); }
    if (z0.neu && magnet) { r.zu = true; } if (kreuzt(r)) { Object.assign(r, JSON.parse(z0.alt)); melde('Wände können sich nicht kreuzen.'); return zeig(); }
    if (JSON.stringify(r) !== z0.alt) { N.merkAls(z0.ab); const w = W(S.akt); w && N.breite(w.l); } else if (z0.halt) haelt(z0.halt); N.zeichne(); weiterP(z0.t.e ? { e: z0.t.e } : { w: z0.neu || z0.t.w || z0.t.zahl }); if (z0.neu && magnet) melde('Der Raum ist zu.'); magnet = null; return; }
  if (e.type === 'pointercancel') return; const t = z0.t; if (t.dicke) { pn({ was: 'wohnung', r: t.dicke, dicke: 1, feld: 1 }); return dickeAn(); } if (t.le) return weiterP({ w: t.lw });
  if (t.plus) return S.P.was === 'hinter' ? TU.dahinter(S.P.was && trifftWand(z0.m)) : t.plus.links ? TU.dazulinks() : TU.dazu(); if (t.h) return TU.dahinter(t.h); if (S.P.was === 'hinter') { const w = trifftWand(z0.m); return w ? TU.dahinter(w) : 0; }
  if (t.zahl) return feld(t.zahl); if (t.e) return weiterP({ e: t.e }); if (t.w) return S.P.w === t.w && !S.P.feld ? 0 : weiterP({ w: t.w });
  if (S.P.was === 'wohnung') return t.raum ? S.P.r === t.raum ? TU.naeher() : pn({ was: 'wohnung', r: t.raum }) : pn({ was: 'wohnung' }); if (t.raum && t.raum !== S.raum) { S.raum = t.raum; wechsle(R().walls[R().erste].id); return weiterP(); }
  if (S.P.was !== 'raum' || S.P.w || S.P.e || S.P.alles) weiterP(); else zeig();
};
const trifftWand = m => { let b = null; for (const w of R().walls) { if (belegt(w)) continue; const q = G.get(w.id), L = Math.hypot(q.b.x - q.a.x, q.b.y - q.a.y) || 1, x = (q.a.x + q.b.x) / 2 + (q.b.y - q.a.y) / L * 30, y = (q.a.y + q.b.y) / 2 - (q.b.x - q.a.x) / L * 30, d = Math.hypot(x - m.x, y - m.y); if (d < 28 && (!b || d < b.d)) b = { d, w: w.id }; } return b?.w; };
svg.addEventListener('pointerup', auf); svg.addEventListener('pointercancel', auf);
pille.onclick = () => pn({ was: 'wohnung' });
app.addEventListener('click', e => { const b = e.target.closest('button[data-r]'); if (!b) return; e.stopPropagation(); const [k, ...a] = b.dataset.r.split(':'); TU[k]?.(a.join(':')); }, true);
seiten.addEventListener('keydown', e => { if (e.key === 'Enter') { if (e.target.id === 'wl') { e.preventDefault(); TU.weiter(); } if (e.target.id === 'wd') { e.preventDefault(); TU.dok(); } if (e.target.id === 'grad') { e.preventDefault(); TU.gradok(); } if (e.target.id === 'rname') { e.preventDefault(); e.target.value.trim() && TU.heisst(e.target.value.trim().slice(0, 40)); } } });
seiten.addEventListener('pointerdown', e => { if (e.target.closest('[data-r=gem],[data-r=weiter],[data-r=dgem]')) e.preventDefault(); });         // Tastatur bleibt offen

/* ---------- Wand öffnen: von oben nach vorn ---------- */
function wechsle(id, ohne) { if (id === S.akt) return; if (!ohne) S.waende[S.akt] = S.objs; S.objs = S.waende[id] || []; S.akt = id; S.raum = raumVon(id).id; S.sel = null; N.breite(W(id).l); }
function vorn(id) { tue(() => wechsle(id)); nav('messen', { modus: 'messen' }); }
function klappe(auf) {                                                                          // die Wand kippt um ihre Bodenlinie zum Strich
  const w = N.wandEl, g = G && G.get(S.akt); if (!g || ruhig.matches) return; const r = w.getBoundingClientRect(), b = el.getBoundingClientRect(), L = Math.hypot(g.b.x - g.a.x, g.b.y - g.a.y), t = `translate(${b.left + g.a.x - w.offsetLeft}px,${b.top + g.a.y - w.offsetTop}px) rotate(${Math.atan2(g.b.y - g.a.y, g.b.x - g.a.x)}rad) scale(${L / w.offsetWidth},.012)`;
  w.style.transformOrigin = '0 0'; const k = [{ transform: 'none', opacity: 1 }, { opacity: 1, offset: .8 }, { transform: t, opacity: 0 }]; w.animate(auf ? k : k.map(q => ({ ...q, offset: q.offset && .2 })).reverse(), { duration: 440, easing: 'cubic-bezier(.32,.72,0,1)' }).finished.catch(() => {}).then(() => { w.style.transformOrigin = ''; });
}
const pfeile = document.createElement('span'); pfeile.id = 'pfeile'; pfeile.innerHTML = ['M15 5 8 12l7 7', 'm9 5 7 7-7 7'].map((d, i) => `<button class="k" aria-label="${i ? 'Nächste' : 'Vorige'} Wand"><svg class="icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.750"><path d="${d}"/></svg></button>`).join(''); blatt.querySelector('#alles').before(pfeile);
[...pfeile.children].forEach((b, i) => { b.addEventListener('pointerdown', e => e.preventDefault()); b.onclick = e => { e.stopPropagation(); if (!nimm()) return; const r = R(), l = alleW(r).sort((a, b) => bw(r, a) < bw(r, b) ? -1 : 1), k = l.findIndex(w => w.id === S.P.w), n = l[(k + (i ? 1 : -1) + l.length) % l.length].id; S.P.feld ? feld(n) : weiterP({ w: n }); }; });

const karte = r => { const p = pkt(r), X = p.map(q => q.x), Y = p.map(q => q.y), x = Math.min(...X), y = Math.min(...Y), s = Math.min(88 / Math.max(1, Math.max(...X) - x), 50 / Math.max(1, Math.max(...Y) - y)), bx = (96 - (Math.max(...X) - x) * s) / 2, by = (58 - (Math.max(...Y) - y) * s) / 2; return `<svg viewBox="0 0 96 58" aria-hidden="true"><path d="M${p.map(q => `${n1((q.x - x) * s + bx)} ${n1((q.y - y) * s + by)}`).join('L')}" fill="none" stroke="var(--pick)" stroke-width="3"/></svg>`; };
document.addEventListener('click', e => { const b = e.target.closest('[data-raumk],[data-wandk]'); if (!b) return; if (b.dataset.raumk) { S.raum = +b.dataset.raumk; wechsle(R().walls[R().erste].id); N.zeichne(); N.seite(); } else { wechsle(b.dataset.wandk); N.zeichne(); nav('', { modus: S.modus }); } });
let warAn = false;
return {
  an, hoehe, titel, inhalt, voll: () => !!S.P.alles, zeig,
  karten: () => `<div class="quer">${S.raeume.map(r => `<button class="karte" data-raumk="${r.id}" aria-pressed="${r.id === S.raum}">${karte(r)}<span>${N.esc(r.name)}</span></button>`).join('')}<button class="karte" data-tut="Neuer Raum">${ic('plus')}<span>Neuer Raum</span></button></div><div class="quer" style="margin-top:10px">${rechts(R()).map(i => `<button class="w" data-wandk="${R().walls[i].id}" aria-label="Wand ${bst(R(), i)}" aria-pressed="${R().walls[i].id === S.akt}">${bst(R(), i)}</button>`).join('')}</div>`,
  neuerRaum: () => frei(() => { nav('messen/waende', { modus: 'messen', p: { was: 'raum' } }); TU.dahinter(''); }),
  ort: () => an() ? S.P.was === 'wohnung' ? 'Wohnung' : R().name : S.raeume.length > 1 ? `${R().name}, ${bw(R(), W(S.akt))}` : `Wand ${bw(R(), W(S.akt))}`,
  naechste: () => { const r = R(); if (istLos(r, S.akt)) return null; const i = r.walls.findIndex(w => w.id === S.akt), j = nachbar(r, i, 1); return j >= 0 && r.walls.length > 1 ? { id: r.walls[j].id, name: 'Wand ' + bst(r, j) } : null; },
  gemessen: () => W(S.akt)?.m, setzeBreite: v => laenge(W(S.akt), v), wechsle,
  kopf: () => { const P = S.P, da = an(); pfeile.hidden = !da || !P.w || P.weg || P.was !== 'raum' || P.alles; return { alles: da && P.was === 'raum' && !P.feld && !P.weg && !P.alles && !P.grad && !P.verb && !N.breit() || da && P.was === 'l', text: P.was === 'l' || P.dicke ? 'Fertig' : 'Alles' }; },
  alles: () => S.P.dicke ? TU.dok() : S.P.was === 'l' ? weiterP() : pn({ ...S.P, alles: 1 }), griff: hoch => hoch ? S.P.was === 'raum' && !S.P.feld ? pn({ ...S.P, alles: 1 }) : 0 : S.P.alles ? weiterP({ w: S.P.w, e: S.P.e }) : nav(''),
  zurueck: () => { const P = S.P; if (P.feld) nimm(); if (P.alles) return weiterP({ w: P.w, e: P.e }); if (P.was === 'l') { const A = R().walls[R().erste]; tue(() => { R().walls = [A]; R().erste = 0; R().zu = false; R().o = { x: 0, y: 0 }; }); return weiterP(); } if (P.dicke) { dickeNimm(); return pn({ was: 'wohnung', r: P.r }); } if (P.feld || P.grad || P.weg || P.verb) return weiterP({ w: P.w, e: P.e }); if (P.was === 'hinter' && S.raeume.length > 1) return pn({ was: 'wohnung' }); if (P.was === 'wohnung' && P.r) return pn({ was: 'wohnung' }); if (P.was !== 'raum' || P.w || P.e) return weiterP(); nav('messen'); },
  zu: () => { S.P.dicke ? dickeNimm() : nimm(); },
  zeigeZu: k => { const n = k.split(':')[1], r = R(); if (/Ecke|Abstand/.test(n)) return r.walls.length > 1 ? pn({ was: 'raum', e: r.walls[r.zu || r.erste < r.walls.length - 1 ? r.erste : 0].id, alles: 1 }) : (weiterP(), melde('Dafür braucht es zwei Wände.')); if (n === 'Dicke der Wand') return R().liegt ? TU.dickevon() : (weiterP(), melde('Dafür braucht es zwei Räume an einer Wand.')); if (n === 'Wand abtrennen') return r.walls.length > 1 ? pn({ was: 'raum', w: r.walls[r.erste].id, alles: 1 }) : (weiterP(), melde('Dafür braucht es zwei Wände.')); if (n === 'Von oben') return weiterP(); if (r.walls.length < 2 && n === 'Raum schliessen') return weiterP(), melde('Dafür braucht es zwei Wände.'); pn({ was: 'raum', alles: 1 }); },
  wechsel: () => { const da = an(); app.classList.toggle('oben', da); if (da !== warAn) { warAn = da; if (da) { G = null; zeig(1); klappe(true); } else klappe(false); el.toggleAttribute('data-auf', da); el.inert = !da; } else if (da) zeig(); if (da) hefte(); },
  platz: (l, o, w, h) => { Object.assign(el.style, { left: l + 'px', top: o + 'px', width: w + 'px', height: h + 'px' }); if (an()) zeig(1); },
  tastatur: kb => { if (!an() || !S.P.feld) { kbd = 0; if (an()) app.classList.remove('tippt'); return false; } kbd = kb > 80 ? kb : 0; app.classList.toggle('tippt', !!kbd && !N.breit()); if (!N.breit()) { blatt.classList.add('zieht'); if (kbd) { blatt.style.bottom = kbd + 'px'; blatt.style.height = '116px'; blatt.style.transform = 'none'; } } zeig(); return !!kbd; },
  demo: { lose: () => { const r = R(); kette(r, [400, 300, 400, 300], -1); r.walls.forEach(w => { w.m = true; }); r.walls[3].m = false; const b = (id, name, x, w) => (S.waende[id] ||= []).push({ id: ++N.nid.n, art: 'bild', name, x, y: 60, w, h: 70, v: {} }); b(r.walls[2].id, 'Birken', 90, 60); b(r.walls[2].id, 'Hafen', 190, 70); }, rechteck: () => { kette(R(), [400, 300, 400, 300], -1); }, l: () => { TU.lform(); }, offen: () => { const r = R(); dazu(r); dazu(r).l = 250; r.walls[1].m = true; }, luecke: () => { const r = R(); kette(r, [400, 300, 400, 314], -1); r.walls.forEach(w => w.m = true); r.walls[3].l = 314; r.zuletzt = r.walls[3].id; }, wohnung: () => { const r = R(); kette(r, [400, 300, 400, 300], -1); r.walls.forEach(w => w.m = true); r.name = 'Wohnzimmer'; const q = (id, name, w, a, b, v = 0) => { const n = { id, name, erste: 0, zu: true, o: { x: 0, y: 0 }, boden: 'Fliesen', ton: 1, walls: [neuW(a, 0, 1)], liegt: { raum: 1, wand: r.walls[w].id, versatz: v } }; kette(n, [a, b, a, b], -1); S.raeume.push(n); return n; }; q(2, 'Küche', 1, 300, 240); const f = q(3, 'Flur', 2, 400, 130); const o = (id, x, w = 80) => (S.waende[id] ||= []).push({ id: ++N.nid.n, art: 'einbau', name: 'Tür', x, y: 50, w, h: 200, v: {} }); o(r.walls[2].id, 80); o(f.walls[0].id, 240); } },
  TU, pn, R, W, G: () => G, bw, enden, tuerSchief, ueberein, dickeAn
};
};
