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
.karte{flex:none;width:132px;height:104px;border-radius:15px;background:var(--chip);display:grid;place-items:center;align-content:space-between;padding:12px 8px 8px;font-size:14px}.karte[aria-pressed=true]{background:var(--on)}.karte svg{width:96px;height:58px}
@media(max-width:1100px){.breit .reihe{margin:0 -12px;padding:0 12px;gap:6px}.breit .reihe .w{padding:0 9px;font-size:14px}.breit .reihe.l{gap:3px}.breit .lb{width:43px}}@media(max-width:350px){.reihe{margin:0 -12px;padding:0 12px;gap:6px}.reihe .w{padding:0 11px}#pfeile .k{min-width:36px}.lb{width:44px}.reihe.l{gap:4px}}`; document.head.append(css);

/* ---------- Räume ---------- */
const SK = window.SKIZZE = { art: 'blau', stelle(a) { SK.art = el.dataset.art = a; app.dataset.skizze = a; if (an()) { V = ansicht(); zeig(true); } } }; el.dataset.art = app.dataset.skizze = SK.art;
css.textContent += `
#plan{--leise:#b9c7e6;--gelb:#f7cc55;--karo:#ffffff14;--boden:#ffffff0d}
#plan svg{position:relative}`;
let nr = 1; const neuW = (l, d, m) => ({ id: 'w' + (++nr), l, d, m: !!m });
S.raeume = [{ id: 1, name: 'Raum 1', erste: 0, zu: false, o: { x: 0, y: 0 }, boden: 'Parkett', ton: 0, walls: [{ id: 'w1', l: 400, d: 0, m: true }] }];
S.raum = 1; S.akt = 'w1'; S.waende = {}; S.P = { was: 'raum' };
const R = (id = S.raum) => S.raeume.find(r => r.id === id), W = (id, r = R()) => r.walls.find(w => w.id === id), an = () => /^messen\/waende$/.test(S.route);
const raumVon = wid => S.raeume.find(r => r.walls.some(w => w.id === wid));
const bst = (r, i) => 'ABCDEFGH'[(i - r.erste + r.walls.length) % r.walls.length], bw = (r, w) => bst(r, r.walls.indexOf(w));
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
    return lege(r, b.x - dx * r.liegt.versatz + dy * 15, b.y - dy * r.liegt.versatz - dx * 15, Math.atan2(-dy, -dx)); } }
  return r.frei ? lege(r, r.frei.x, r.frei.y, r.frei.t || 0) : { t: 0, f: p => p };
}
function lege(r, x, y, t) { const q = pkt(r)[r.erste], a = t - r.walls[r.erste].d, c = Math.cos(a), s = Math.sin(a); return { t: a, f: p => ({ x: x + (p.x - q.x) * c - (p.y - q.y) * s, y: y + (p.x - q.x) * s + (p.y - q.y) * c }) }; }
const welt = r => pkt(r).map(ort(r).f);

/* ---------- Formen ---------- */
const nurA = r => r.walls.every((w, i) => i === r.erste || !w.m && !dinge(w.id).length);
function kette(r, laengen, links) { const A = r.walls[r.erste]; let d = A.d; r.o = { x: 0, y: 0 }; r.walls = [A]; r.erste = 0; for (let i = 1; i < laengen.length; i++) { d += links === i - 1 ? -PI / 2 : PI / 2; r.walls.push(neuW(laengen[i], norm(d))); } r.zu = true; }
const LS = [[[400, 150, 200, 150, 200, 300], 2], [[400, 200, 150, 200, 550, 400], 1], [[400, 150, 200, 300, 600, 150], 0], [[400, 200, 550, 400, 150, 200], 5], [[400, 300, 600, 150, 200, 150], 4], [[400, 400, 200, 200, 200, 200], 3]];
const lMass = (i, A) => LS[i][0].map((l, k) => k ? Math.round(l * A / 400 / 5) * 5 : A);
function lForm(r, i) { const A = r.walls[r.erste]; kette(r, lMass(i, A.l), LS[i][1]); schluss(r); }
const lBild = i => { const [l, k] = LS[i]; let d = 0, x = 0, y = 0; const p = [[0, 0]]; l.forEach((q, j) => { x += Math.round(Math.cos(d)) * q; y += Math.round(Math.sin(d)) * q; p.push([x, y]); d += j === k ? -PI / 2 : PI / 2; }); const X = p.map(q => q[0]), Y = p.map(q => q[1]), a = Math.min(...X), b = Math.min(...Y), s = 26 / Math.max(Math.max(...X) - a, Math.max(...Y) - b), t = q => `${(q[0] - a) * s + 5} ${(q[1] - b) * s + 5}`; return `<svg viewBox="0 0 36 36" width="34" height="34" fill="none" stroke-width="2.500" aria-hidden="true"><path d="M${p.map(t).join('L')}" stroke="currentColor"/><path d="M${t(p[0])}L${t(p[1])}" stroke="var(--pick)" stroke-width="4"/></svg>`; };
function dazu(r, links) {
  if (r.walls.length >= 8) return; const n = r.walls, k = links ? n[0] : n.at(-1), gegen = n.length > 1 ? (links ? n[1] : n.at(-2)).l : 300, w = neuW(gegen, norm(k.d + (links ? -PI / 2 : PI / 2)));
  if (links) { const p = pkt(r)[0]; r.o = { x: p.x - Math.cos(w.d) * w.l, y: p.y - Math.sin(w.d) * w.l }; n.unshift(w); r.erste++; } else n.push(w); return w;
}
function schliesse(r) { if (r.walls.length < 2) return; while (r.walls.length < 4) { const w = dazu(r); if (r.walls.length > 3) w.d = norm(r.walls[1].d + PI); } r.zu = true; const e = schluss(r); if (e.kurz) { r.zu = false; } return e; }

/* ---------- Ändern: ein Schritt für Rückgängig ---------- */
function tue(f) { const vorher = N.abbild(), e = f(); if (N.abbild() !== vorher) N.merkAls(vorher); N.zeichne(); return e; }
const GAB = {};
function laenge(w, v, gemessen = true) {
  const r = raumVon(w.id); if (v < 50) return melde('Mindestens 50 cm.'), false; if (v > 2000) return melde('Höchstens 2000 cm.'), false;
  const alt = JSON.stringify(r), e = tue(() => { w.l = v; w.m = gemessen; const e = schluss(r) || {}; if (e.kurz || kreuzt(r)) { const b = e.kurz && bw(r, e.kurz); Object.assign(r, JSON.parse(alt)); return { nein: b ? `Dann wird ${b} zu kurz.` : 'Wände können sich nicht kreuzen.' }; } if (w.id === S.akt) N.breite(v); return e; });
  if (e.nein) { melde(e.nein); return false; }
  const raus = dinge(w.id).find(o => o.x + o.w > v + .1); if (raus) melde(`${raus.name} ragt ${N.rund(raus.x + raus.w - v)} cm hinaus.`); else if (e.gab && !GAB[r.id]) { GAB[r.id] = 1; melde(`${Math.round(e.gab)} cm Unterschied. Die Ecken geben nach.`); }
  return true;
}

/* ---------- Ansicht: alles gleitet in Bildschirmpunkten ---------- */
let V = { k: 1, x: 0, y: 0 }, G = null, von = null, tw = 0, kbd = 0;
const box = () => ({ w: el.clientWidth || 390, h: el.clientHeight || 500 });
function ansicht() {
  const b = box(), P = S.P, alle = P.was === 'wohnung', l = alle ? S.raeume.flatMap(welt) : welt(R()), rand = SK.art === 'aus' ? 60 : 26 + Math.max(42, ...(alle ? [] : R().walls.filter(w => Math.abs(Math.sin(w.d)) > .5).map(w => handB(Math.round(w.l * 10) / 10, 14.500) + 16))), unten = 64, X = l.map(p => p.x), Y = l.map(p => p.y), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), h = b.h - 56 - unten;
  let k = Math.min((b.w - 2 * rand) / Math.max(120, x1 - x0), h / Math.max(100, y1 - y0), 1.3), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, my = 54 + h / 2;
  if (R().walls.length === 1 && !alle) my = b.h * .36;
  const w = P.w && W(P.w); if (w && w.l * k < 132 && !alle) { const i = R().walls.indexOf(w); k = Math.min(132 / w.l, 2.6); cx = (l[i].x + l[i + 1].x) / 2; cy = (l[i].y + l[i + 1].y) / 2; my = b.h / 2; }
  const v = { k, x: b.w / 2 - cx * k, y: my - cy * k };
  if (w && P.feld && kbd) { const i = R().walls.indexOf(w), m = (l[i].y + l[i + 1].y) / 2 * k + v.y, frei = innerHeight - kbd - 116 - el.getBoundingClientRect().top; v.y += Math.max(44, frei / 2) - m; }
  return v;
}
const bild = () => { const g = new Map(); for (const r of S.raeume) { const p = welt(r); r.walls.forEach((w, i) => g.set(w.id, { a: { x: p[i].x * V.k + V.x, y: p[i].y * V.k + V.y }, b: { x: p[i + 1].x * V.k + V.x, y: p[i + 1].y * V.k + V.y }, l: w.l })); } return g; };
const ml = (a, b, u) => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
function zeig(sofort, dauer = 340) {
  if (!an()) return; if (!zug) V = ansicht(); const ziel = bild(); cancelAnimationFrame(tw); hefte();
  if (sofort || ruhig.matches || !G) { G = ziel; return male(); }
  von = G; for (const [id, z] of ziel) if (!von.has(id)) { const r = raumVon(id), i = r.walls.findIndex(w => w.id === id), q = nachbar(r, i, -1), a = r.liegt && !von.has(r.walls[0].id) && ziel.get(r.liegt.wand), s = a ? ml(a.a, a.b, .5) : von.get(r.walls[q]?.id)?.b || z.a; von.set(id, { a: s, b: s, l: z.l }); }
  const t0 = performance.now(), start = von; const lauf = t => { const u = Math.min(1, (t - t0) / dauer), e = 1 - (1 - u) ** 4; G = new Map([...ziel].map(([id, z]) => { const q = start.get(id) || z; return [id, { a: ml(q.a, z.a, e), b: ml(q.b, z.b, e), l: q.l + (z.l - q.l) * e }]; })); male(); if (u < 1) tw = requestAnimationFrame(lauf); }; tw = requestAnimationFrame(lauf);
}
const n1 = v => Math.round(v * 10) / 10, TON = { Parkett: ['#c9a273', '#a67c4e', '#6d4a2e'], Fischgrat: ['#c9a273', '#a67c4e', '#6d4a2e'], Fliesen: ['#e8e4da', '#c9c5bb', '#6f7873'], Teppich: ['#ddd3c2', '#a7a294', '#5a6478'], Beton: ['#c5c3be', '#a5a39d', '#75736e'] };
const muster = (id, art, c, k) => { const t = `id="${id}" patternUnits="userSpaceOnUse" patternTransform="scale(${k})"`, s = 'stroke="#0003" fill="none"'; return { Parkett: `<pattern ${t} width="120" height="48"><rect width="120" height="48" fill="${c}"/><path d="M0 0H120M0 16H120M0 32H120M40 0V16M96 16V32M16 32V48" ${s}/></pattern>`, Fischgrat: `<pattern ${t} width="48" height="24"><rect width="48" height="24" fill="${c}"/><path d="M0 24L24 0L48 24M0 12L12 0M12 24L24 12L36 24M36 0L48 12" ${s}/></pattern>`, Fliesen: `<pattern ${t} width="40" height="40"><rect width="40" height="40" fill="${c}"/><path d="M0 0H40M0 0V40" ${s} stroke-width="2"/></pattern>`, Teppich: `<pattern ${t} width="8" height="8"><rect width="8" height="8" fill="${c}"/><path d="M1 2h2M5 6h2" ${s}/></pattern>`, Beton: `<pattern ${t} width="90" height="90"><rect width="90" height="90" fill="${c}"/><ellipse cx="30" cy="30" rx="26" ry="14" fill="#fff2"/></pattern>` }[art]; };
let griff = null, zug = null, hell = null, magnet = null;
/* Ziele: was gezeichnet ist, ist auch greifbar */
function ziele() {
  const r = R(), P = S.P, E = [], Z = [], X = []; if (P.was !== 'raum') return { E, Z, X };
  const g = r.walls.map(w => G.get(w.id)), lang = g.map(q => Math.hypot(q.b.x - q.a.x, q.b.y - q.a.y));
  r.walls.forEach((w, i) => { const q = g[i], L = lang[i] || 1, dx = (q.b.x - q.a.x) / L, dy = (q.b.y - q.a.y) / L, j = nachbar(r, i, 1);
    if (L >= 60 || P.w === w.id) Z.push({ w: w.id, dx, dy, L, x: (q.a.x + q.b.x) / 2 + dy * (SK.art === 'aus' ? Math.abs(dy) > .5 ? 30 : 24 : Math.abs(dy) > .5 ? 20 + (handB(Math.round(q.l * 10) / 10, 14.500) + 16) / 2 : 32), y: (q.a.y + q.b.y) / 2 - dx * (SK.art === 'aus' ? 24 : 32), t: Math.round(q.l * 10) / 10, m: w.m });
    if (j >= 0 && !(r.zu && i === g.length - 1 && luecke(r) > 5) && (lang[i] >= 132 && lang[j] >= 132 || [w.id, r.walls[j].id].includes(P.w) || P.e === w.id)) E.push({ e: w.id, x: q.b.x, y: q.b.y, ring: w.m || r.walls[j].m });
    if (!r.zu && r.walls.length < 8) { if (j < 0) X.push({ links: 0, x: q.b.x + dx * 25, y: q.b.y + dy * 25 }); if (!i) X.push({ links: 1, x: q.a.x - dx * 25, y: q.a.y - dy * 25 }); } });
  if (SK.art !== 'aus') { const W = box().w, br2 = z => handB(z.t, 14.500) + 22, trifft2 = (a, b) => Math.abs(a.x - b.x) < (br2(a) + br2(b)) / 2 && Math.abs(a.y - b.y) < 32;
    for (let i = 0; i < Z.length; i++) for (let j = i + 1; j < Z.length; j++) { const a = Z[i], b = Z[j]; if (!trifft2(a, b)) continue; const sa = Math.sign((a.x - b.x) * a.dx + (a.y - b.y) * a.dy) || 1, wa = g[r.walls.findIndex(w => w.id === a.w)], wb = g[r.walls.findIndex(w => w.id === b.w)], va = Math.hypot(wa.b.x - wb.a.x, wa.b.y - wb.a.y) < Math.hypot(wa.a.x - wb.b.x, wa.a.y - wb.b.y) ? -1 : 1; /* jede rutscht auf ihrer Wand von der gemeinsamen Ecke weg */
      for (let k = 0; k < 70 && trifft2(a, b); k++) { if (k < a.L * .8) { a.x += a.dx * va; a.y += a.dy * va; } if (k < b.L * .8) { b.x -= b.dx * va; b.y -= b.dy * va; } } } for (const z of Z) { const h = (handB(z.t, 14.500) + 16) / 2 + 6; z.x = Math.max(h, Math.min(W - h, z.x)); } } /* keine Zahl am Bildschirmrand */
  return { E, Z, X };
}
function male() {
  if (SK.art !== 'aus') return skizze();
  const P = S.P, cur = R(), alle = P.was === 'wohnung'; let o = '', defs = ''; griff = null;
  for (const r of [...S.raeume].sort((a, b) => (a === cur) - (b === cur))) {
    const da = r === cur || alle, g = r.walls.map(w => G.get(w.id)), zu = r.zu && luecke(r) < 5.1; let h = '';
    if (zu) { const pts = g.map(q => `${n1(q.a.x)},${n1(q.a.y)}`).join(' '); h += `<polygon points="${pts}" fill="#fff" opacity=".07"/>`; if (P.was === 'boden' && r === cur) { defs = muster('fb', r.boden, TON[r.boden][r.ton || 0], V.k); h += `<polygon points="${pts}" fill="url(#fb)"/>`; } }
    if (r.zu && !zu) { const a = g.at(-1).b, b = g[0].a; h += `<path d="M${n1(a.x)} ${n1(a.y)}L${n1(b.x)} ${n1(b.y)}" stroke="var(--pick)" stroke-width="22" stroke-linecap="round" opacity=".75"/>`; }
    if (alle && r.liegt) { const w = g[r.erste], H = G.get(r.liegt.wand); if (H) { const L = Math.hypot(w.b.x - w.a.x, w.b.y - w.a.y) || 1, x = (w.b.y - w.a.y) / L * 7.5 * V.k, y = -(w.b.x - w.a.x) / L * 7.5 * V.k; h += `<path d="M${n1(w.a.x + x)} ${n1(w.a.y + y)}L${n1(w.b.x + x)} ${n1(w.b.y + y)}" stroke="#fff" opacity=".35" stroke-width="${n1(Math.max(3, 15 * V.k - 4))}"/>`; } }
    r.walls.forEach((w, i) => { const q = g[i], L = Math.hypot(q.b.x - q.a.x, q.b.y - q.a.y) || 1, dx = (q.b.x - q.a.x) / L, dy = (q.b.y - q.a.y) / L, l = `M${n1(q.a.x)} ${n1(q.a.y)}L${n1(q.b.x)} ${n1(q.b.y)}`, s = L / q.l, dort = (x, n) => `${n1(q.a.x + dx * x * s - dy * n)} ${n1(q.a.y + dy * x * s + dx * n)}`;
      if (P.w === w.id && r === cur && !alle || hell === w.id) h += `<path d="${l}" stroke="var(--pick)" stroke-width="18" stroke-linecap="round" opacity=".4"/>`;
      h += `<path d="${l}" stroke="${P.w === w.id && r === cur && !alle ? 'var(--pick)' : 'currentColor'}" stroke-width="5" ${w.m ? 'stroke-linecap="square"' : 'stroke-dasharray="9 5"'} fill="none"/>`;
      if (L > 30) for (const t of dinge(w.id)) { const a = t.x, b = t.x + t.w; if (t.art === 'bild' && da) h += `<path d="M${dort(a, 9)}L${dort(b, 9)}" stroke="${hell === t.id || b > w.l + .1 ? 'var(--pick)' : 'var(--soft)'}" stroke-width="4"/>`; if (t.art === 'einbau') h += t.name === 'Tür' ? `<path d="M${dort(a, 0)}L${dort(b, 0)}" stroke="var(--ground)" stroke-width="8"/><path d="M${dort(a, -5)}V0M0 0" opacity="0"/><path d="M${dort(a, -6)}L${dort(a, 6)}M${dort(b, -6)}L${dort(b, 6)}" stroke="currentColor" stroke-width="2.500"/>` : `<path d="M${dort(a, 0)}L${dort(b, 0)}" stroke="var(--ground)" stroke-width="3"/>`; }
      if ((P.was === 'raum' || P.was === 'hinter' || P.was === 'l') && r === cur && L > 26 && !zug) h += `<text x="${n1((q.a.x + q.b.x) / 2 - dy * 25)}" y="${n1((q.a.y + q.b.y) / 2 + dx * 25 + 4.500)}" text-anchor="middle" font-size="13" fill="var(--soft)">${bst(r, i)}</text>`; });
    if (alle || r !== cur) { const m = g.reduce((s, q) => ({ x: s.x + q.a.x / g.length, y: s.y + q.a.y / g.length }), { x: 0, y: 0 }); if (alle || m.x > 44 && m.x < box().w - 44) h += `<text x="${n1(m.x)}" y="${n1(m.y + (alle ? 5 : 26))}" text-anchor="middle" font-size="15" font-weight="500" fill="currentColor">${N.esc(r.name)}</text>`; if (alle && P.r === r.id && r.liegt) { const w = g[r.erste], x = (w.a.x + w.b.x) / 2 * .18 + m.x * .82 + r.name.length * 4.500 + 30, a = Math.atan2(w.b.y - w.a.y, w.b.x - w.a.x) * 180 / PI; griff = { x, y: m.y, r }; h += `<circle cx="${n1(x)}" cy="${n1(m.y)}" r="17" fill="var(--pick)"/><path transform="translate(${n1(x)} ${n1(m.y)}) rotate(${n1(a)})" d="M-9 0h18m-14-4-4 4 4 4m10-8 4 4-4 4" stroke="var(--pickt)" stroke-width="2" fill="none"/>`; } }
    o += `<g opacity="${da ? 1 : .45}">${h}</g>`;
  }
  const { E, Z, X } = ziele();
  if (zug) { for (const z of Z) if (zug.anders?.has(z.w)) o += `<text x="${n1(z.x)}" y="${n1((zug.sy && Math.hypot(z.x - zug.sx, z.y - zug.sy) < 50 ? zug.sy - 64 : z.y) + 8)}" text-anchor="middle" font-size="22" font-weight="500" fill="currentColor">${Math.round(z.t)}</text>`; }
  else for (const z of Z) { const t = String(z.t), w = t.length * 8.6 + 18, y = P.w === z.w; o += `<rect x="${n1(z.x - w / 2)}" y="${n1(z.y - 13)}" width="${n1(w)}" height="26" rx="9" fill="${z.m ? y ? 'var(--pick)' : 'var(--desk)' : 'var(--ground)'}" ${z.m ? '' : `stroke="${y ? 'var(--pick)' : 'var(--soft)'}" stroke-width="1.500" stroke-dasharray="4 3"`}/><text x="${n1(z.x)}" y="${n1(z.y + 5)}" text-anchor="middle" font-size="14.500" font-weight="500" fill="${z.m && y ? 'var(--pickt)' : 'currentColor'}">${t}</text>`; }
  for (const e of E) { const y = P.e === e.e || zug?.e === e.e; o += (y ? `<circle cx="${n1(e.x)}" cy="${n1(e.y)}" r="17" fill="var(--pick)" opacity=".4"/>` : '') + `<circle cx="${n1(e.x)}" cy="${n1(e.y)}" r="${e.ring ? 7 : 7.5}" fill="${e.ring ? 'var(--ground)' : '#fff'}" stroke="${e.ring ? '#fff' : 'var(--ground)'}" stroke-width="2.500"/>`; }
  if (P.e && !zug) { const i = cur.walls.findIndex(w => w.id === P.e), q = G.get(P.e), j = nachbar(cur, i, 1); if (q && j >= 0) { const v = G.get(cur.walls[j].id), a = { x: q.a.x - q.b.x, y: q.a.y - q.b.y }, b = { x: v.b.x - v.a.x, y: v.b.y - v.a.y }, la = Math.hypot(a.x, a.y) || 1, lb = Math.hypot(b.x, b.y) || 1, s = innen(cur, i) > 180 ? -1 : 1, x = q.b.x + (a.x / la + b.x / lb) * 27 * s, y = q.b.y + (a.y / la + b.y / lb) * 27 * s; o += `<text x="${n1(x)}" y="${n1(y + 5)}" text-anchor="middle" font-size="15" font-weight="500" fill="var(--pick)">${innen(cur, i)}°</text>`; } }
  if (P.was === 'hinter') cur.walls.forEach((w, i) => { if (belegt(w)) return; const q = G.get(w.id), L = Math.hypot(q.b.x - q.a.x, q.b.y - q.a.y) || 1; X.push({ x: (q.a.x + q.b.x) / 2 + (q.b.y - q.a.y) / L * 30, y: (q.a.y + q.b.y) / 2 - (q.b.x - q.a.x) / L * 30 }); });
  if (!zug) for (const x of X) o += `<circle cx="${n1(x.x)}" cy="${n1(x.y)}" r="14" fill="var(--pick)"/><path d="M${n1(x.x - 6)} ${n1(x.y)}h12M${n1(x.x)} ${n1(x.y - 6)}v12" stroke="var(--pickt)" stroke-width="2"/>`;
  svg.innerHTML = `<defs>${defs}</defs>${o}`;
}

/* ---------- Bleistift ----------
   Locker und hell = angenommen, doppelt und schraffiert = gemessen. Alle Linien sind mit dem Lineal gezogen: ganz gerade und genau auf dem Mass (Phil: «präzise und gerade»). Den Bleistift zeigen Korn, Druck an den Enden, Überstand an den Ecken und Schraffur. */
const rnd = (s, i) => { const v = Math.sin(s * 127.1 + i * 311.7) * 43758.5453; return v - Math.floor(v); };
const zitter = (s, x) => { const i = Math.floor(x), u = x - i, e = u * u * (3 - 2 * u); return (rnd(s, i) + (rnd(s, i + 1) - rnd(s, i)) * e) * 2 - 1; };
const samen = id => [...id].reduce((a, c) => a * 31 + c.charCodeAt(0) & 1023, 7) + 1;
/* Strich von a nach b, seitlich n versetzt, vorn und hinten übers Ziel hinaus */
function strich(a, b, { n = 0, vor = 0, nach = 0, von = 0, bis = 1e9 } = {}) {
  const L = Math.hypot(b.x - a.x, b.y - a.y); if (L < .5) return ''; const dx = (b.x - a.x) / L, dy = (b.y - a.y) / L, x0 = Math.max(-vor, von), x1 = Math.min(L + nach, bis); if (x1 <= x0) return '';
  return `M${n1(a.x + dx * x0 - dy * n)} ${n1(a.y + dy * x0 + dx * n)}L${n1(a.x + dx * x1 - dy * n)} ${n1(a.y + dy * x1 + dx * n)}`;
}
const kreis = (x, y, r, s, amp = .7, runden = 1.12) => { let o = ''; const n = 18; for (let i = 0; i <= n * runden; i++) { const w = i / n * 2 * PI - 1.900 + s, q = r; o += `${i ? 'L' : 'M'}${n1(x + Math.cos(w) * q)} ${n1(y + Math.sin(w) * q)}`; } return o; };
const kasten = (x, y, w, h, s) => { const p = [[-w, -h], [w, -h], [w, h], [-w, h]].map(([a, b]) => ({ x: x + a / 2, y: y + b / 2 })); return p.map((a, i) => strich(a, p[(i + 1) % 4], { s: s + i, amp: .6, vor: 1.500, nach: 2.500 })).join(''); };
/* Zahlen und Buchstaben von Hand: ein Strich je Zeichen, Feld 10 auf 14 */
const HAND = { 0: 'M5.500 0C2.200 0 .8 3 .8 7S2.200 14 5 14 9.200 11 9.200 7 8 .4 4.600 .2', 1: 'M1.200 3.600L5 .2V14', 2: 'M1 3.400C1.400 1 3 0 5 0 7.600 0 9 1.600 9 3.700 9 7 4 10 .8 14H9.600', 3: 'M1.200 1.700C2.300 .5 3.600 0 5 0 7.400 0 8.900 1.300 8.900 3.300 8.900 5.400 7.200 6.500 4.400 6.500 7.600 6.500 9.300 8 9.300 10.200 9.300 12.600 7.500 14 5 14 3 14 1.500 13.200 .7 11.800', 4: 'M6.900 14V0L.6 9.800H9.900', 5: 'M8.800 0H2.200L1.500 6.200C2.500 5.300 3.700 4.900 5 4.900 7.600 4.900 9.300 6.700 9.300 9.300 9.300 12.200 7.500 14 4.800 14 3 14 1.600 13.300 .7 12', 6: 'M8 .4C4 1.500 1 5 1 9.200 1 12.200 2.600 14 5 14S9.200 12.200 9.200 9.600 7.600 5.400 5.200 5.400C3.200 5.400 1.600 6.600 1.100 8.400', 7: 'M.6 0H9.200L3.800 14', 8: 'M5 6.500C2.800 6 1.500 4.900 1.500 3.200 1.500 1.300 2.900 0 5 0S8.500 1.300 8.500 3.200C8.500 5 7.200 6 5 6.500 2.500 7.100 .9 8.300 .9 10.400 .9 12.600 2.500 14 5 14S9.100 12.600 9.100 10.400C9.100 8.300 7.500 7.100 5 6.500', 9: 'M9 5C8.600 7.200 7 8.600 4.900 8.600 2.500 8.600 .8 6.900 .8 4.400 .8 1.800 2.500 0 4.900 0S9 1.800 9 4.800C9 9 6.500 12.800 2.500 14', '.': 'M1 13V14', '°': 'M2.500 0C1 0 .4 1 .4 2.200S1.200 4.400 2.500 4.400 4.600 3.400 4.600 2.200 3.800 0 2.300 .1',
  A: 'M.2 14.400L5 0L9.700 14M2 9.200H8.200', B: 'M1.200 -.4V14H5.200C7.800 14 9.200 12.600 9.200 10.400S7.800 6.800 5.200 6.800H1.200M.6 0H4.800C7 0 8.300 1.200 8.300 3.400S7 6.800 4.800 6.800', C: 'M9.200 2.400C8.200 .8 6.900 0 5.300 0 2.500 0 .8 2.800 .8 7S2.500 14 5.300 14C7 14 8.300 13.200 9.200 11.600', D: 'M1.200 -.4V14H4C7.500 14 9.400 11.400 9.400 7S7.500 0 4 0H.6', E: 'M8.600 0H1.200V14H9M1.200 6.800H7.400', F: 'M8.800 0H1.200V14.400M1.200 6.800H7.400', G: 'M9 2.400C8 .8 6.900 0 5.300 0 2.500 0 .8 2.800 .8 7S2.500 14 5.300 14C8 14 9.200 12.200 9.200 7.800H5.600', H: 'M1.200 -.2V14.200M8.800 0V14M1 7H9' };
const br = c => c === '1' ? 6.500 : c === '.' ? 2 : c === '°' ? 5 : 10;
function hand(t, x, y, h, farbe, w) { t = String(t); const k = h / 14, lu = 3.200, W = [...t].reduce((a, c) => a + br(c) + lu, -lu); let q = -W / 2, o = ''; [...t].forEach((c, i) => { if (HAND[c]) o += `<path transform="translate(${n1(x + q * k)} ${n1(y - h / 2 + 0)}) scale(${k.toFixed(3)})" d="${HAND[c]}" stroke="${farbe}" stroke-width="${n1(w / k)}"/>`; q += br(c) + lu; }); return `<g role="img" aria-label="${t}">${o}</g>`; }
const handB = (t, h) => ([...String(t)].reduce((a, c) => a + br(c) + 3.200, -3.200)) * h / 14;
/* Korn: das Papier lässt den Stift stellenweise aus. Eine Kachel je Farbe, kein Filter, damit das Ziehen auf dem Handy flüssig bleibt. */
let korn = '', kornFuer = ''; const ohneKorn = /ohnekorn/.test(location.search);
function kornNeu() {
  const c = getComputedStyle(el), f = { t: c.color, h: c.getPropertyValue('--leise').trim() || '#a9b7d6', g: c.getPropertyValue('--gelb').trim() || '#f7cc55' }, k = JSON.stringify(f); if (k === kornFuer) return; kornFuer = k; let j = 0;
  korn = Object.entries(f).map(([n, farbe]) => { const N2 = 192, cv = document.createElement('canvas'); cv.width = cv.height = N2; const x = cv.getContext('2d'); x.fillStyle = farbe; x.fillRect(0, 0, N2, N2); const d = x.getImageData(0, 0, N2, N2); for (let i = 3; i < d.data.length; i += 4) { const v = rnd(17, j++), u = rnd(29, Math.floor((i >> 2) % N2 / 2) + Math.floor((i >> 2) / N2 / 2) * 97); d.data[i] = ohneKorn ? 255 : u > .87 ? 70 : u > .7 ? 165 : 255 - v * 50; } x.putImageData(d, 0, 0); return `<pattern id="st${n}" patternUnits="userSpaceOnUse" width="96" height="96"><image width="96" height="96" href="${cv.toDataURL()}"/></pattern>`; }).join('');
}
const T = ohneKorn ? { t: 'currentColor', h: 'var(--leise)', g: 'var(--gelb)' } : { t: 'url(#stt)', h: 'url(#sth)', g: 'url(#stg)' };
const schraff = new Map(); let sr = 0;                                              // seit wann eine Wand gemessen ist: dann schraffiert sie sich einmal
function skizze() {
  kornNeu(); const P = S.P, cur = R(), alle = P.was === 'wohnung', D = Math.max(6, Math.min(12, 15 * V.k)), jetzt = performance.now(), B = box(); let o = '', defs = korn, weiter = false; griff = null;
  const p = (d, farbe, w, op = 1, x = '') => d ? `<path d="${d}" stroke="${farbe}" stroke-width="${w}"${op < 1 ? ` opacity="${op}"` : ''} ${x}/>` : '';
  { let z = 50 * V.k; while (z < 17) z *= 2; let d = ''; for (let x = ((V.x % z) + z) % z; x < B.w + 900; x += z) d += `M${n1(x)} -60V${B.h + 900}`; for (let y = ((V.y % z) + z) % z - z; y < B.h + 900; y += z) d += `M0 ${n1(y)}H${B.w + 900}`; o += `<path d="${d}" stroke="var(--karo)" stroke-width="1"/>`; }
  for (const r of [...S.raeume].sort((a, b) => (a === cur) - (b === cur))) {
    const da = r === cur || alle, g = r.walls.map(w => G.get(w.id)), zu = r.zu && luecke(r) < 5.1; let h = '';
    if (zu) { const pts = g.map(q => `${n1(q.a.x)},${n1(q.a.y)}`).join(' '); h += `<polygon points="${pts}" fill="var(--boden)"/>`; if (P.was === 'boden' && r === cur) { defs += muster('fb', r.boden, TON[r.boden][r.ton || 0], V.k); h += `<polygon points="${pts}" fill="url(#fb)"/>`; } }
    if (r.zu && !zu) { const a = g.at(-1).b, b = g[0].a; h += p(strich(a, b, { s: 5, amp: 3, vor: 6, nach: 6 }) + strich(a, b, { s: 6, amp: 3, n: 5, vor: 4, nach: 8 }) + strich(a, b, { s: 8, amp: 3, n: -5, vor: 7, nach: 3 }), T.g, 7, .8); }
    r.walls.forEach((w, i) => {
      const q = g[i], L = Math.hypot(q.b.x - q.a.x, q.b.y - q.a.y) || 1, dx = (q.b.x - q.a.x) / L, dy = (q.b.y - q.a.y) / L, k = L / q.l, sm = samen(w.id), dort = (x, n) => ({ x: q.a.x + dx * x * k - dy * n, y: q.a.y + dy * x * k + dx * n }), wahl = P.w === w.id && r === cur && !alle || hell === w.id;
      if (wahl) h += p([-5, 0, 5].map((n, z) => strich(q.a, q.b, { s: sm + 60 + z, amp: 1.200, n: n - (w.m ? D / 2 : 0), vor: 5 + 4 * rnd(sm, z), nach: 5 + 5 * rnd(sm, z + 4) })).join(''), T.g, 7, .6);
      const ecke = s => { const j = nachbar(r, i, s); if (j < 0) return 0; const t = norm(s > 0 ? r.walls[j].d - w.d : w.d - r.walls[j].d); return Math.max(-2, Math.min(2, Math.tan(t / 2))) * D; };
      const va = ecke(-1), na = ecke(1), einbau = L > 30 ? dinge(w.id).filter(t => t.art === 'einbau').map(t => [t.x * k, (t.x + t.w) * k, t]).sort((a, b) => a[0] - b[0]) : [];
      if (w.m) {
        if (!schraff.has(w.id)) schraff.set(w.id, schraff.size ? jetzt : 0); const u = ruhig.matches || zug ? 1 : Math.min(1, (jetzt - schraff.get(w.id)) / 520), e = 1 - (1 - u) ** 3; if (u < 1) weiter = true;
        const stuecke = []; let x = -1e3; for (const [a, b] of einbau) { stuecke.push([x, a]); x = b; } stuecke.push([x, 1e4]);
        for (const [a, b] of stuecke) { const vorn = a < 0, hint = b > L;
          h += p(strich(q.a, q.b, { s: sm, amp: .7, vor: vorn ? 7 : 0, nach: hint ? 8 : 0, von: a, bis: b }), T.t, 2.600) + (vorn ? p(strich(q.a, q.b, { vor: 7, bis: Math.min(b, 12) }), T.t, 3.400) : '') + (hint ? p(strich(q.a, q.b, { nach: 8, von: Math.max(a, L - 12) }), T.t, 3.400) : '');
          h += p(strich(q.a, q.b, { s: sm + 80, amp: .8, n: -D, vor: vorn ? va + 6 : 0, nach: hint ? na + 7 : 0, von: vorn ? -1e3 : a, bis: b }), T.t, 1.700, .9); }
        let d = ''; const ende = (L + Math.max(0, na)) * e; for (let x = -Math.max(0, va) + 2; x < ende; x += 5.200) { if (einbau.some(([a, b]) => x > a - D && x < b)) continue; const j = 0; d += `M${n1(q.a.x + dx * x + dy * -.5)} ${n1(q.a.y + dy * x + dx * .5)}L${n1(q.a.x + dx * (x + D * .8 + j) + dy * (D + j))} ${n1(q.a.y + dy * (x + D * .8 + j) - dx * (D + j))}`; } h += p(d, T.t, 1.100, .62);
        for (const [a, b, t] of einbau) { const m = [[a, 0], [b, 0]].map(([x]) => { const A = { x: q.a.x + dx * x, y: q.a.y + dy * x }, E = { x: A.x + dy * D, y: A.y - dx * D }; return strich(A, E, { s: sm + x, amp: .4, vor: 3, nach: 3 }); }).join(''); h += p(m, T.t, 2); if (t.name !== 'Tür') h += p(strich(q.a, q.b, { s: sm + 11, amp: .4, n: 0, von: a, bis: b }) + strich(q.a, q.b, { s: sm + 12, amp: .4, n: -D / 2, von: a, bis: b }) + strich(q.a, q.b, { s: sm + 13, amp: .4, n: -D, von: a, bis: b }), T.t, 1.100, .85); }
      } else {
        schraff.delete(w.id); h += p(strich(q.a, q.b, { s: sm, amp: 1.300, vor: 16, nach: 18 }), T.h, 1, .55);
        let d = ''; for (let x = 0, c = 0; x < L; c++) { const l = 11, f = 6; d += strich(q.a, q.b, { s: sm + 1, amp: 1.200, von: x, bis: Math.min(L, x + l) }); x += l + f; } h += p(d, T.t, 2.200, .95);
        for (const [a, b] of einbau) h += p(strich(q.a, q.b, { s: sm, amp: .5, n: -4, von: a, bis: b }) + strich(q.a, q.b, { s: sm, amp: .5, n: 4, von: a, bis: b }), T.t, 1.300);
      }
      if (L > 30) for (const t of dinge(w.id)) if (t.art === 'bild' && da) { const a = dort(t.x, 8), b = dort(t.x + t.w, 8), rot = hell === t.id || t.x + t.w > w.l + .1; h += p(strich(a, b, { s: samen(String(t.id)), amp: .5 }) + strich(a, b, { s: 4, amp: .6, n: 1.800 }), rot ? T.g : T.h, 2); }
      if ((P.was === 'raum' || P.was === 'hinter' || P.was === 'l') && r === cur && L > 26 && !zug) h += hand(bst(r, i), (q.a.x + q.b.x) / 2 - dy * 27, (q.a.y + q.b.y) / 2 + dx * 27, 12, T.h, 1.500); });
    if (alle || r !== cur) { const m = g.reduce((s, q) => ({ x: s.x + q.a.x / g.length, y: s.y + q.a.y / g.length }), { x: 0, y: 0 }); if (alle || m.x > 44 && m.x < B.w - 44) h += `<text x="${n1(m.x)}" y="${n1(m.y + (alle ? 5 : 26))}" text-anchor="middle" font-size="15" font-weight="500" fill="currentColor" stroke="none">${N.esc(r.name)}</text>`; if (alle && P.r === r.id && r.liegt) { const w = g[r.erste], x = (w.a.x + w.b.x) / 2 * .18 + m.x * .82 + r.name.length * 4.500 + 30, a = Math.atan2(w.b.y - w.a.y, w.b.x - w.a.x) * 180 / PI; griff = { x, y: m.y, r }; h += `<circle cx="${n1(x)}" cy="${n1(m.y)}" r="17" fill="var(--pick)" stroke="none"/><path transform="translate(${n1(x)} ${n1(m.y)}) rotate(${n1(a)})" d="M-9 0h18m-14-4-4 4 4 4m10-8 4 4-4 4" stroke="var(--pickt)" stroke-width="2"/>`; } }
    o += `<g opacity="${da ? 1 : .45}">${h}</g>`;
  }
  const { E, Z, X } = ziele();
  if (zug) { for (const z of Z) if (zug.anders?.has(z.w)) o += hand(Math.round(z.t), z.x, zug.sy && Math.hypot(z.x - zug.sx, z.y - zug.sy) < 50 ? zug.sy - 64 : z.y, 22, 'currentColor', 2.600); }
  else for (const z of Z) { const y = P.w === z.w, H = z.m ? 14.500 : 14, w = handB(z.t, H) + 16, sm = samen(z.w), k = kasten(z.x, z.y, w, 26, sm); o += `<rect x="${n1(z.x - w / 2)}" y="${n1(z.y - 13)}" width="${n1(w)}" height="26" fill="${y ? 'var(--pick)' : 'var(--ground)'}" stroke="none"/>` + p(k, T.t, z.m ? 1.700 : 1.200, z.m ? 1 : .8, z.m ? '' : 'stroke-dasharray="6 4"') + hand(z.t, z.x, z.y, H, y ? 'var(--pickt)' : 'currentColor', z.m ? 2.100 : 1.500); }
  for (const e of E) { const y = P.e === e.e || zug?.e === e.e, s = samen(e.e) % 6; o += (y ? p(kreis(e.x, e.y, 14, s, 1.500, 1.900), T.g, 6, .75) : '') + `<circle cx="${n1(e.x)}" cy="${n1(e.y)}" r="7" fill="${e.ring ? 'var(--ground)' : 'currentColor'}" stroke="none"/>` + p(kreis(e.x, e.y, 7.500, s, .8, 1.700), T.t, 1.700); }
  if (P.e && !zug) { const i = cur.walls.findIndex(w => w.id === P.e), q = G.get(P.e), j = nachbar(cur, i, 1); if (q && j >= 0) { const v = G.get(cur.walls[j].id), a = { x: q.a.x - q.b.x, y: q.a.y - q.b.y }, b = { x: v.b.x - v.a.x, y: v.b.y - v.a.y }, la = Math.hypot(a.x, a.y) || 1, lb = Math.hypot(b.x, b.y) || 1, s = innen(cur, i) > 180 ? -1 : 1; o += hand(innen(cur, i) + '°', q.b.x + (a.x / la + b.x / lb) * 34 * s, q.b.y + (a.y / la + b.y / lb) * 34 * s, 14, 'currentColor', 2); } }
  if (P.was === 'hinter') cur.walls.forEach((w, i) => { if (belegt(w)) return; const q = G.get(w.id), L = Math.hypot(q.b.x - q.a.x, q.b.y - q.a.y) || 1; X.push({ x: (q.a.x + q.b.x) / 2 + (q.b.y - q.a.y) / L * 30, y: (q.a.y + q.b.y) / 2 - (q.b.x - q.a.x) / L * 30 }); });
  if (!zug) for (const x of X) o += `<path d="${kreis(x.x, x.y, 14, 2 + x.y % 3, .9, 1)}Z" fill="var(--pick)" stroke="none"/><path d="${strich({ x: x.x - 6, y: x.y }, { x: x.x + 6, y: x.y }, { s: 3, amp: .5 })}${strich({ x: x.x, y: x.y - 6 }, { x: x.x, y: x.y + 6 }, { s: 4, amp: .5 })}" stroke="var(--pickt)" stroke-width="2.200"/>`;
  svg.innerHTML = `<defs>${defs}</defs><g fill="none" stroke-linecap="round" stroke-linejoin="round">${o}</g>`;
  cancelAnimationFrame(sr); if (weiter) sr = requestAnimationFrame(() => an() && SK.art !== 'aus' && skizze());
}

/* ---------- Blatt ---------- */
const belegt = w => S.raeume.some(r => r.liegt?.wand === w.id) || R().liegt && R().walls[R().erste] === w;
const offene = r => rechts(r).map(i => r.walls[i]).filter(w => !w.m), frisch = r => r.walls.length === 1;
const lz = r => { const m = Math.max(...r.walls.map(w => w.l)), s = r.walls.reduce((a, w) => a + w.l, 0); return m > s - m ? r.walls.find(w => w.l === m) : null; };
const kn = (t, tu, k = '', x = '') => `<button class="w ${k}" data-r="${tu}" ${x}>${t}</button>`, reihe = (h, k = '') => `<div class="reihe ${k}">${h}</div>`, schloss = () => N.gratis() ? ic('lock', 16) : '';
function titel() {
  const P = S.P, r = R(), w = P.w && W(P.w);
  if (P.was === 'wohnung') return P.r ? R(P.r).name : 'Wohnung'; if (P.was === 'hinter') return 'Hinter welcher Wand?'; if (P.was === 'l') return 'Wie liegt das L?'; if (P.was === 'name') return 'Name'; if (P.was === 'boden') return r.boden; if (P.was === 'farbe') return 'Farbe';
  if (P.weg) return `Wand ${bw(r, w)} löschen?`; if (w) return `Wand ${bw(r, w)}`; if (P.e) { const i = r.walls.findIndex(q => q.id === P.e); return `Ecke ${bst(r, i)} und ${bst(r, nachbar(r, i, 1))}`; }
  if (frisch(r) && S.raeume.length < 2) return 'Wände'; if (r.zu && luecke(r) > 5) return `${Math.round(luecke(r))} cm offen`; return r.name;
}
const hoehe = () => N.breit() ? 0 : (S.P.was === 'boden' || S.P.was === 'farbe' ? 168 : 116);
function inhalt() {
  const P = S.P, r = R(), w = P.w && W(P.w), spalte = N.breit() && !P.feld && ['raum'].includes(P.was) && !P.weg && !frisch(r);
  if (P.alles) return `<div class="s lang">${liste()}</div>`;
  let h = '';
  if (P.was === 'wohnung') h = P.r ? kn('Näher', 'naeher', 'g') + (R(P.r).liegt ? kn('Nach links', 'versatz-', 'f') + kn('Nach rechts', 'versatz+', 'f') : '') : kn('Raum dazu', 'hinter', 'f') + S.raeume.map(q => kn(N.esc(q.name), 'waehle:' + q.id, 'f')).join('');
  else if (P.was === 'hinter') h = rechts(r).map(i => r.walls[i]).filter(q => !belegt(q)).map(q => kn(bw(r, q), 'dahinter:' + q.id, 'f')).join('') + kn('Woanders', 'dahinter:', 'f');
  else if (P.was === 'l') h = LS.map((_, i) => `<button class="lb" data-r="l:${i}" aria-label="Lage ${i + 1}" aria-pressed="${P.i === i}" ${lMass(i, r.walls[r.erste].l).some(l => l < 50) ? 'disabled' : ''}>${lBild(i)}</button>`).join('');
  else if (P.was === 'name') h = `<label class="feld" style="flex:1 0 150px"><input id="rname" value="${N.esc(r.name)}" aria-label="Name"></label>` + ['Wohnzimmer', 'Schlafzimmer', 'Küche', 'Flur', 'Kinderzimmer', 'Büro', 'Bad'].map(t => kn(t, 'heisst:' + t)).join('');
  else if (P.was === 'boden') return `<div class="s">${reihe(Object.keys(TON).map(a => `<button class="mu" data-r="boden:${a}" aria-label="${a}" aria-pressed="${r.boden === a}"><svg width="48" height="48" aria-hidden="true"><defs>${muster('m' + a, a, TON[a][r.ton || 0], .6)}</defs><rect width="48" height="48" fill="url(#m${a})"/></svg></button>`).join(''))}<div style="height:4px"></div>${reihe(TON[r.boden].map((c, i) => `<button class="to" data-r="ton:${i}" aria-label="Ton ${i + 1}" aria-pressed="${(r.ton || 0) === i}"><i style="background:${c}"></i></button>`).join('') + kn('Eigene', 'nur:Eigene Farbe'))}</div>`;
  else if (P.was === 'farbe') return `<div class="s">${reihe(WANDF.map(([c, n]) => `<button class="to" data-r="farbe:${c}" aria-label="${n}" aria-pressed="${S.wf === c}"><i style="background:${c}"></i></button>`).join(''))}<div style="height:4px"></div>${reihe(kn('Alle Wände', 'nur:Alle Wände', 'f', 'aria-pressed="true"') + kn('Eigene', 'nur:Eigene Farbe', 'f'))}</div>`;
  else if (P.weg) h = kn((n => n ? `Mit ${n} ${n > 1 ? 'Bildern' : 'Bild'} löschen` : 'Löschen')(dinge(w.id).filter(o => o.art === 'bild').length), 'wegja', 'g') + kn('Behalten', 'zurueck', 'f');
  else if (w && P.feld) h = `<label class="feld ${P.gem ?? w.m ? '' : 'offen'}"><input id="wl" inputmode="decimal" enterkeyhint="next" value="${Math.round(w.l * 10) / 10}" aria-label="Länge von Wand ${bw(r, w)}"><small>cm</small></label>` + kn('Gemessen', 'gem', '', `aria-pressed="${P.gem ?? w.m}"`) + kn(offene(r).some(q => q !== w) ? 'Weiter' : 'Fertig', 'weiter', 'g');
  else if (w) h = kn(`${Math.round(w.l * 10) / 10} cm`, 'feld', w.m ? 'f' : 'f offen') + kn('Von vorn', 'vorn', 'f');
  else if (P.e) { const i = r.walls.findIndex(q => q.id === P.e), a = innen(r, i), art = a === 90 ? 0 : a === 270 ? 1 : 2; h = P.grad ? `<label class="feld"><input id="grad" inputmode="numeric" value="${a}" aria-label="Winkel"><small>Grad</small></label>` + kn('Minus', 'grad-') + kn('Plus', 'grad+') + kn('Fertig', 'gradok', 'g') : ['Zimmerecke', 'Vorsprung', 'Schräg'].map((t, k) => kn(t, 'ecke:' + k, 'f', `aria-pressed="${k === art}"`)).join(''); }
  else if (frisch(r)) h = kn(schloss() + 'Rechteck', 'rechteck', 'f') + kn(schloss() + 'L-Form', 'lform', 'f') + kn(schloss() + 'Eine Wand', 'dazu', 'f');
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
  if (w) { const i = r.walls.indexOf(w); return z('Länge', 'feld', `${Math.round(w.l * 10) / 10} cm`) + sch('Gemessen', 'gemw', w.m) + wahl('Schieben', [['Nach aussen', 'schieb-'], ['Nach innen', 'schieb+']]) + (nachbar(r, i, -1) >= 0 ? z('Ecke links', 'e:' + r.walls[nachbar(r, i, -1)].id, innen(r, nachbar(r, i, -1)) + '°') : '') + (nachbar(r, i, 1) >= 0 ? z('Ecke rechts', 'e:' + w.id, innen(r, i) + '°') : '') + z('Farbe', 'geh:farbe') + (r.walls.length > 1 ? z('Wand abtrennen', 'nur:Wand abtrennen', '', 'Wand abtrennen') + z('Wand löschen', 'weg') : ''); }
  if (P.e) { const i = r.walls.findIndex(q => q.id === P.e), a = innen(r, i); return wahl('Form', ['Zimmerecke', 'Vorsprung', 'Schräg'].map((t, k) => [t, 'ecke:' + k, (a === 90 ? 0 : a === 270 ? 1 : 2) === k]), 'Ecke') + z('Winkel', 'ecke:2', a + '°') + z('Aus drei Längen', 'nur:Aus drei Längen') + z('Abstand zur Ecke', 'nur:Abstand zur Ecke', '', 'Abstand zur Ecke') + (r.zu ? z('Ecke lösen', 'loesen') : ''); }
  return z('Name', 'geh:name', N.esc(r.name)) + (r.zu && luecke(r) < 5.1 ? `<div class="zeile info"><span>Fläche</span><small>${offene(r).length ? 'etwa ' + Math.round(flaeche(r)) : flaeche(r).toFixed(1)} m²</small></div>` : '') + z('Höhe', 'hoehe', '250 cm') + z('Boden', 'geh:boden', r.boden) + z('Farbe', 'geh:farbe') + (r.zu ? '' : wahl('Wand dazu', [['Links', 'dazulinks'], ['Rechts', 'dazu']], 'Wand dazu')) + (r.walls.length > 1 ? sch('Raum schliessen', r.zu ? 'oeffnen' : 'schliessen', r.zu, 'Raum schliessen') : '') + z('Raum dazu', 'hinter', '', 'Raum dazu') + (S.raeume.length > 1 ? z('Raum löschen', 'raumweg') : '');
}
function hefte() { pille.hidden = S.raeume.length < 2 || S.P.was !== 'raum'; }
function pn(P, o = {}) { nav('messen/waende', { modus: 'messen', p: P, ...o }); }
const weiterP = (p = {}) => pn({ was: 'raum', ...p });

/* ---------- Tippen ---------- */
const TU = {
  rechteck: () => frei(() => { const r = R(); tue(() => { kette(r, [r.walls[r.erste].l, 300, r.walls[r.erste].l, 300], -1); }); weiterP(); if (!TU.sagte) { TU.sagte = 1; melde('Zieh an Wand oder Ecke.'); } }),
  lform: () => frei(() => { tue(() => lForm(R(), 0)); pn({ was: 'l', i: 0 }); }), l: i => { tue(() => lForm(R(), +i)); pn({ was: 'l', i: +i }, { still: 1 }); },
  dazu: () => frei(() => { let w; tue(() => { w = dazu(R()); }); w ? weiterP({ w: w.id }) : melde('Acht Wände sind genug für einen Raum.'); }), dazulinks: () => frei(() => { let w; tue(() => { w = dazu(R(), 1); }); w && weiterP({ w: w.id }); }),
  schliessen: () => frei(() => { const e = tue(() => schliesse(R())); weiterP(); if (e?.kurz) melde('So geht der Raum nicht zu.'); }), oeffnen: () => { tue(() => { R().zu = false; }); weiterP(); },
  messen: () => feld(offene(R())[0].id), nachmessen: () => feld(R().zuletzt && W(R().zuletzt) ? R().zuletzt : R().walls.at(-1).id), feld: () => feld(S.P.w),
  anpassen: () => { const g = Math.round(luecke(R())); tue(() => biege(R())); weiterP(); melde(`Die Ecken gleichen ${g} cm aus.`); },
  vorn: () => vorn(S.P.w), gem: () => { const i = $('#wl'); S.P.gem = !(S.P.gem ?? W(S.P.w).m); N.seite(); feldAn(i.value); }, gemw: () => { const w = W(S.P.w); tue(() => { w.m = !w.m; }); N.seite(); zeig(); },
  weiter: () => { const w = W(S.P.w), r = R(); if (!nimm()) return; const l = offene(r).filter(q => q !== w), i = r.walls.indexOf(w), n = l.find(q => ((r.walls.indexOf(q) - r.erste + 8 * r.walls.length) % r.walls.length) > ((i - r.erste + 8 * r.walls.length) % r.walls.length)) || l[0]; n ? feld(n.id) : weiterP(); },
  'geh': t => pn({ was: t, w: S.P.w }), hoehe: () => nav('messen/groesse', { licht: 'messen/groesse:Höhe' }), boden: a => { tue(() => { R().boden = a; if (R().ton > 2) R().ton = 0; }); N.seite(); zeig(1); }, ton: i => { tue(() => { R().ton = +i; }); N.seite(); zeig(1); },
  farbe: c => { tue(() => { S.wf = c; }); N.seite(); }, heisst: t => { tue(() => { R().name = t; }); weiterP(); }, nur: t => melde(`${t}: im Entwurf nur der Platz.`),
  'schieb+': () => schieb(5), 'schieb-': () => schieb(-5), e: id => weiterP({ e: id }), ecke: k => ecke(+k), 'grad+': () => grad(1), 'grad-': () => grad(-1), gradok: () => { grad(0); weiterP({ e: S.P.e }); },
  loesen: () => { const r = R(), i = r.walls.findIndex(w => w.id === S.P.e); tue(() => { const p = pkt(r), n = r.walls.length, f = r.walls[r.erste].id; r.o = p[(i + 1) % n]; r.walls = [...r.walls.slice(i + 1), ...r.walls.slice(0, i + 1)]; r.erste = r.walls.findIndex(w => w.id === f); r.zu = false; const w = r.walls.at(-1); if (w.m || mind(w) > w.l - 28) w.d += .12; else w.l -= 28; }); weiterP(); },
  weg: () => pn({ was: 'raum', w: S.P.w, weg: 1 }), wegja: () => { const r = R(), i = r.walls.findIndex(w => w.id === S.P.w), id = S.P.w; tue(() => { const p = pkt(r), f = r.walls[r.erste].id; if (S.akt === id) wechsle(r.walls[nachbar(r, i, 1) >= 0 ? nachbar(r, i, 1) : i - 1].id); if (r.zu) { r.o = p[(i + 1) % r.walls.length]; r.walls = [...r.walls.slice(i + 1), ...r.walls.slice(0, i)]; r.zu = false; } else if (i < r.walls.length / 2) { r.o = p[i + 1]; r.walls = r.walls.slice(i + 1); } else r.walls = r.walls.slice(0, i); r.erste = Math.max(0, r.walls.findIndex(w => w.id === f)); delete S.waende[id]; }); weiterP(); melde('Die Wand ist weg.', true); },
  zurueck: () => history.back(),
  hinter: () => frei(() => pn({ was: 'hinter' })), dahinter: id => { const h = R(), w = id && W(id, h); let r; tue(() => { r = { id: Math.max(...S.raeume.map(q => q.id)) + 1, erste: 0, zu: true, o: { x: 0, y: 0 }, boden: 'Parkett', ton: 0, walls: [neuW(w ? w.l : 400, 0)] }; r.name = 'Raum ' + r.id; if (w) r.liegt = { raum: h.id, wand: w.id, versatz: 0 }; else { const p = S.raeume.flatMap(welt); r.frei = { x: Math.max(...p.map(q => q.x)) + 100, y: Math.min(...p.map(q => q.y)), t: 0 }; } kette(r, [r.walls[0].l, 300, r.walls[0].l, 300], -1); S.raeume.push(r); S.raum = r.id; }); wechsle(r.walls[0].id); weiterP(); },
  waehle: id => pn({ was: 'wohnung', r: +id }), naeher: () => { S.raum = S.P.r; wechsle(R().walls[R().erste].id); weiterP(); }, 'versatz+': () => versatz(20), 'versatz-': () => versatz(-20),
  raumweg: () => { const r = R(); tue(() => { r.walls.forEach(w => delete S.waende[w.id]); S.raeume.forEach(q => { if (q.liegt?.raum === r.id) { const p = welt(q)[q.erste]; q.frei = { ...p, t: 0 }; delete q.liegt; } }); S.raeume = S.raeume.filter(q => q !== r); S.raum = S.raeume[0].id; wechsle(R().walls[R().erste].id, 1); }); weiterP(); melde(`${r.name} ist weg.`, true); },
  tuer: () => { const r = R(), A = r.walls[r.erste], h = R(r.liegt.raum), w = W(r.liegt.wand, h), x2 = N.rund(A.l / 2 - 40), x1 = w.l - r.liegt.versatz - x2 - 80; const da = dinge(w.id).find(o => o.art === 'bild' && o.x < x1 + 80 && o.x + o.w > x1); tue(() => { const t = (id, x) => { const o = { id: ++N.nid.n, art: 'einbau', name: 'Tür', x, y: 50, w: 80, h: 200, v: {} }; if (id === S.akt) S.objs.push(o); else (S.waende[id] ||= []).push(o); }; t(A.id, x2); t(w.id, x1); }); weiterP(); melde(da ? `In ${h.name} hängt dort ${da.name}.` : `Auch in ${h.name}.`); }
};
const $ = q => blatt.querySelector(q), frei = f => N.gratis() ? nav('ort/pass', { modus: 'messen' }) : f();
function versatz(d) { const r = R(S.P.r); tue(() => { r.liegt.versatz += d; }); zeig(); }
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
  const { E, Z, X } = ziele(), d = p => Math.hypot(p.x - m.x, p.y - m.y), nah = (l, r) => l.map(p => [d(p), p]).filter(q => q[0] < r).sort((a, b) => a[0] - b[0])[0]?.[1];
  let t = nah(X, 24); if (t) return { plus: t }; t = nah(E, 22); if (t) return { e: t.e }; t = Z.find(z => Math.abs(z.x - m.x) < 26 && Math.abs(z.y - m.y) < 22); if (t) return { zahl: t.w };
  let best = null; for (const r of S.P.was === 'raum' ? [R()] : S.raeume) for (const w of r.walls) { const g = G.get(w.id), l2 = (g.b.x - g.a.x) ** 2 + (g.b.y - g.a.y) ** 2 || 1, u = Math.max(0, Math.min(1, ((m.x - g.a.x) * (g.b.x - g.a.x) + (m.y - g.a.y) * (g.b.y - g.a.y)) / l2)), h = d(ml(g.a, g.b, u)); if (h < 22 && (!best || h < best.h)) best = { h, w: w.id, r }; }
  if (best && S.P.was === 'raum') return { w: best.w }; if (best && S.P.was === 'hinter' && best.r === R()) return { h: best.w };
  for (const r of S.raeume) { const p = r.walls.map(w => G.get(w.id).a); let c = false; p.forEach((a, i) => { const b = p[(i + p.length - 1) % p.length]; if (a.y > m.y !== b.y > m.y && m.x < (b.x - a.x) * (m.y - a.y) / (b.y - a.y) + a.x) c = !c; }); if (c) return { raum: r.id }; } return {};
}
const finger = new Set();
svg.addEventListener('pointerdown', e => { finger.add(e.pointerId); if (finger.size > 1) { if (zug) { Object.assign(R(), JSON.parse(zug.alt)); zug = null; zeig(); } return; } if (S.P.feld && !nimm()) return; svg.setPointerCapture(e.pointerId); const m = wo(e); zug0 = { m, t: trifft(m), alt: JSON.stringify(R()), griff: griff && Math.hypot(griff.x - m.x, griff.y - m.y) < 24 ? { r: griff.r, v: griff.r.liegt.versatz } : null, ab: N.abbild(), r: JSON.parse(JSON.stringify(R())) }; });
let zug0 = null;
svg.addEventListener('pointermove', e => {
  if (!zug0 || finger.size > 1) return; const m = wo(e), z0 = zug0, dx = m.x - z0.m.x, dy = m.y - z0.m.y, r = R();
  if (z0.griff) { z0.los = 1; const w = G.get(z0.griff.r.walls[z0.griff.r.erste].id), l = Math.hypot(w.b.x - w.a.x, w.b.y - w.a.y) || 1; let v = z0.griff.v + (dx * (w.b.x - w.a.x) + dy * (w.b.y - w.a.y)) / l / V.k; v = Math.round(v / 5) * 5; if (Math.abs(v) * V.k < 8) v = 0; const h = W(z0.griff.r.liegt.wand, R(z0.griff.r.liegt.raum)), A = z0.griff.r.walls[z0.griff.r.erste]; z0.griff.r.liegt.versatz = Math.max(60 - A.l, Math.min(h.l - 60, v)); G = bild(); return male(); }
  if (!z0.los) { if (Math.hypot(dx, dy) < 7) return; z0.los = 1; if (z0.t.plus && !N.gratis()) { const w = dazu(r, z0.t.plus.links); z0.neu = w?.id; z0.links = z0.t.plus.links; z0.r = JSON.parse(JSON.stringify(r)); } if (z0.t.w || z0.t.zahl || z0.t.e || z0.neu) zug = { alt: z0.alt, e: z0.t.e, anders: new Set() }; }
  if (!zug) { V.x += e.movementX || 0; V.y += e.movementY || 0; G = bild(); return male(); }
  zug.sx = m.x; zug.sy = m.y; const D = { x: dx / V.k, y: dy / V.k }, t = ort(z0.r).t, c = Math.cos(-t), s = Math.sin(-t), L = { x: D.x * c - D.y * s, y: D.x * s + D.y * c }; Object.assign(r, JSON.parse(JSON.stringify(z0.r))); z0.halt = null;
  const f5 = v => Math.round(v / 5) * 5, quer = (i, v) => { const w = r.walls[i], n = v.x * -Math.sin(w.d) + v.y * Math.cos(w.d); let k = f5(n), h; while (k && (h = rueck(r, i, k))) { z0.halt = h; k -= Math.sign(k) * 5; } };
  if (z0.neu) ende(r, L, z0); else if (z0.t.e) { const i = r.walls.findIndex(w => w.id === z0.t.e), j = nachbar(r, i, 1); if (r.walls[i].m || r.walls[j].m) gelenk(r, i, j, L, Math.hypot(dx, dy)); else { quer(i, L); quer(j, L); } } else quer(r.walls.findIndex(w => w.id === (z0.t.w || z0.t.zahl)), L);
  for (const w of r.walls) { const q = z0.r.walls.find(o => o.id === w.id); if (!q || Math.abs(q.l - w.l) > .4 || w.id === z0.neu) zug.anders.add(w.id); else zug.anders.delete(w.id); }
  G = bild(); male();
});
function ende(r, L, z0) { const w = W(z0.neu, r), p = pkt(r), a = z0.links ? p[1] : p.at(-2), q0 = pkt(z0.r), b0 = z0.links ? q0[1] : q0.at(-2), b = { x: b0.x + L.x, y: b0.y + L.y }, ziel = z0.links ? p.at(-1) : p[0]; let x = b.x - a.x, y = b.y - a.y; magnet = null;
  if (r.walls.length > 2 && Math.hypot(b.x - ziel.x, b.y - ziel.y) * V.k < 24) { x = ziel.x - a.x; y = ziel.y - a.y; magnet = 1; } let d = Math.atan2(y, x), l = Math.max(50, Math.round(Math.hypot(x, y) / 5) * 5); if (magnet) l = Math.hypot(x, y); else { const n = Math.round(d / (PI / 2)) * PI / 2; if (Math.abs(norm(d - n)) < .22) d = n; } w.l = l; w.d = z0.links ? norm(d + PI) : d; if (z0.links) r.o = { x: a.x + Math.cos(d) * l, y: a.y + Math.sin(d) * l }; }
function gelenk(r, i, j, L, px) {                                                             // gemessene Wände drehen, gestrichelte passen sich an
  if (px < 12) return; const alt = JSON.stringify(r), n = r.walls.length, zu = r.zu, p = zu ? pkt(r).slice(0, -1) : pkt(r), k = (i + 1) % p.length, vor = i, o = p[vor], u = r.walls[i], v = r.walls[j], q = { x: p[k].x + L.x, y: p[k].y + L.y }, um = u.m ? o : p[(k + 1) % p.length], l = u.m ? u.l : v.l; let a = Math.atan2(q.y - um.y, q.x - um.x); const fest = Math.round(a / (PI / 2)) * PI / 2; if (Math.abs(norm(a - fest)) * l * V.k < 11) a = fest;
  const m = r.walls.map((w, x) => [x, w]).filter(x => x[1].m), pin = new Set([vor, k]); if (!u.m) { pin.delete(vor); pin.add((k + 1) % p.length); } if (p.length > 3) pin.add(u.m ? (vor - 1 + p.length) % p.length : (k + 2) % p.length);
  p[k] = { x: um.x + Math.cos(a) * l, y: um.y + Math.sin(a) * l }; const innenN = zu ? n : n + 1; for (let s = 0; s < 500; s++) for (const [x, w] of m) { const A = p[x], B = p[(x + 1) % innenN], h = Math.hypot(B.x - A.x, B.y - A.y) || 1, e = (h - w.l) / h, pa = pin.has(x), pb = pin.has((x + 1) % innenN); if (pa && pb) continue; const fa = pa ? 0 : pb ? 1 : .5, X = (B.x - A.x) * e, Y = (B.y - A.y) * e; A.x += X * fa; A.y += Y * fa; B.x -= X * (1 - fa); B.y -= Y * (1 - fa); }
  ausPunkten(r, p); if (zu ? rest(r).g > 1 : false) return Object.assign(r, JSON.parse(alt)); if (kreuzt(r) || r.walls.some(w => w.l < mind(w) - .5) || r.walls.some((w, x) => { const g = nachbar(r, x, 1) >= 0 ? innen(r, x) : 90; return g < 30 || g > 170 && g < 190 || g > 330; })) Object.assign(r, JSON.parse(alt));
}
const auf = e => {
  finger.delete(e.pointerId); const z0 = zug0; if (!z0) return; zug0 = null; const r = R(); if (z0.griff && z0.los) { if (N.abbild() !== z0.ab) N.merkAls(z0.ab); N.zeichne(); return zeig(); }
  if (z0.los) { const war = zug; zug = null; if (!war) return; if (e.type === 'pointercancel') { Object.assign(r, JSON.parse(z0.alt)); return zeig(); }
    if (z0.neu && magnet) { r.zu = true; } if (kreuzt(r)) { Object.assign(r, JSON.parse(z0.alt)); melde('Wände können sich nicht kreuzen.'); return zeig(); }
    if (JSON.stringify(r) !== z0.alt) { N.merkAls(z0.ab); const w = W(S.akt); w && N.breite(w.l); } else if (z0.halt) haelt(z0.halt); N.zeichne(); weiterP(z0.t.e ? { e: z0.t.e } : { w: z0.neu || z0.t.w || z0.t.zahl }); if (z0.neu && magnet) melde('Der Raum ist zu.'); magnet = null; return; }
  if (e.type === 'pointercancel') return; const t = z0.t;
  if (t.plus) return S.P.was === 'hinter' ? TU.dahinter(S.P.was && trifftWand(z0.m)) : t.plus.links ? TU.dazulinks() : TU.dazu(); if (t.h) return TU.dahinter(t.h); if (S.P.was === 'hinter') { const w = trifftWand(z0.m); return w ? TU.dahinter(w) : 0; }
  if (t.zahl) return feld(t.zahl); if (t.e) return weiterP({ e: t.e }); if (t.w) return S.P.w === t.w && !S.P.feld ? 0 : weiterP({ w: t.w });
  if (S.P.was === 'wohnung') return t.raum ? S.P.r === t.raum ? TU.naeher() : pn({ was: 'wohnung', r: t.raum }) : pn({ was: 'wohnung' }); if (t.raum && t.raum !== S.raum) { S.raum = t.raum; wechsle(R().walls[R().erste].id); return weiterP(); }
  if (S.P.was !== 'raum' || S.P.w || S.P.e || S.P.alles) weiterP(); else zeig();
};
const trifftWand = m => { let b = null; for (const w of R().walls) { if (belegt(w)) continue; const q = G.get(w.id), L = Math.hypot(q.b.x - q.a.x, q.b.y - q.a.y) || 1, x = (q.a.x + q.b.x) / 2 + (q.b.y - q.a.y) / L * 30, y = (q.a.y + q.b.y) / 2 - (q.b.x - q.a.x) / L * 30, d = Math.hypot(x - m.x, y - m.y); if (d < 28 && (!b || d < b.d)) b = { d, w: w.id }; } return b?.w; };
svg.addEventListener('pointerup', auf); svg.addEventListener('pointercancel', auf);
pille.onclick = () => pn({ was: 'wohnung' });
app.addEventListener('click', e => { const b = e.target.closest('button[data-r]'); if (!b) return; e.stopPropagation(); const [k, ...a] = b.dataset.r.split(':'); TU[k]?.(a.join(':')); }, true);
seiten.addEventListener('keydown', e => { if (e.key === 'Enter') { if (e.target.id === 'wl') { e.preventDefault(); TU.weiter(); } if (e.target.id === 'grad') { e.preventDefault(); TU.gradok(); } if (e.target.id === 'rname') { e.preventDefault(); e.target.value.trim() && TU.heisst(e.target.value.trim().slice(0, 40)); } } });
seiten.addEventListener('pointerdown', e => { if (e.target.closest('[data-r=gem],[data-r=weiter]')) e.preventDefault(); });         // Tastatur bleibt offen

/* ---------- Wand öffnen: von oben nach vorn ---------- */
function wechsle(id, ohne) { if (id === S.akt) return; if (!ohne) S.waende[S.akt] = S.objs; S.objs = S.waende[id] || []; S.akt = id; S.raum = raumVon(id).id; S.sel = null; N.breite(W(id).l); }
function vorn(id) { tue(() => wechsle(id)); nav('messen', { modus: 'messen' }); }
function klappe(auf) {                                                                          // die Wand kippt um ihre Bodenlinie zum Strich
  const w = N.wandEl, g = G && G.get(S.akt); if (!g || ruhig.matches) return; const r = w.getBoundingClientRect(), b = el.getBoundingClientRect(), L = Math.hypot(g.b.x - g.a.x, g.b.y - g.a.y), t = `translate(${b.left + g.a.x - w.offsetLeft}px,${b.top + g.a.y - w.offsetTop}px) rotate(${Math.atan2(g.b.y - g.a.y, g.b.x - g.a.x)}rad) scale(${L / w.offsetWidth},.012)`;
  w.style.transformOrigin = '0 0'; const k = [{ transform: 'none', opacity: 1 }, { opacity: 1, offset: .8 }, { transform: t, opacity: 0 }]; w.animate(auf ? k : k.map(q => ({ ...q, offset: q.offset && .2 })).reverse(), { duration: 440, easing: 'cubic-bezier(.32,.72,0,1)' }).finished.catch(() => {}).then(() => { w.style.transformOrigin = ''; });
}
const pfeile = document.createElement('span'); pfeile.id = 'pfeile'; pfeile.innerHTML = ['M15 5 8 12l7 7', 'm9 5 7 7-7 7'].map((d, i) => `<button class="k" aria-label="${i ? 'Nächste' : 'Vorige'} Wand"><svg class="icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.750"><path d="${d}"/></svg></button>`).join(''); blatt.querySelector('#alles').before(pfeile);
[...pfeile.children].forEach((b, i) => { b.addEventListener('pointerdown', e => e.preventDefault()); b.onclick = e => { e.stopPropagation(); if (!nimm()) return; const r = R(), k = r.walls.findIndex(w => w.id === S.P.w), n = r.walls[(k + (i ? 1 : -1) + r.walls.length) % r.walls.length].id; S.P.feld ? feld(n) : weiterP({ w: n }); }; });

const karte = r => { const p = pkt(r), X = p.map(q => q.x), Y = p.map(q => q.y), x = Math.min(...X), y = Math.min(...Y), s = Math.min(88 / Math.max(1, Math.max(...X) - x), 50 / Math.max(1, Math.max(...Y) - y)), bx = (96 - (Math.max(...X) - x) * s) / 2, by = (58 - (Math.max(...Y) - y) * s) / 2; return `<svg viewBox="0 0 96 58" aria-hidden="true"><path d="M${p.map(q => `${n1((q.x - x) * s + bx)} ${n1((q.y - y) * s + by)}`).join('L')}" fill="none" stroke="var(--pick)" stroke-width="3"/></svg>`; };
document.addEventListener('click', e => { const b = e.target.closest('[data-raumk],[data-wandk]'); if (!b) return; if (b.dataset.raumk) { S.raum = +b.dataset.raumk; wechsle(R().walls[R().erste].id); N.zeichne(); N.seite(); } else { wechsle(b.dataset.wandk); N.zeichne(); nav('', { modus: S.modus }); } });
let warAn = false;
return {
  an, hoehe, titel, inhalt, voll: () => !!S.P.alles, zeig,
  karten: () => `<div class="quer">${S.raeume.map(r => `<button class="karte" data-raumk="${r.id}" aria-pressed="${r.id === S.raum}">${karte(r)}<span>${N.esc(r.name)}</span></button>`).join('')}<button class="karte" data-tut="Neuer Raum">${ic('plus')}<span>Neuer Raum</span></button></div><div class="quer" style="margin-top:10px">${rechts(R()).map(i => `<button class="w" data-wandk="${R().walls[i].id}" aria-label="Wand ${bst(R(), i)}" aria-pressed="${R().walls[i].id === S.akt}">${bst(R(), i)}</button>`).join('')}</div>`,
  neuerRaum: () => frei(() => { nav('messen/waende', { modus: 'messen', p: { was: 'raum' } }); TU.dahinter(''); }),
  ort: () => an() ? S.P.was === 'wohnung' ? 'Wohnung' : R().name : S.raeume.length > 1 ? `${R().name}, ${bw(R(), W(S.akt))}` : `Wand ${bw(R(), W(S.akt))}`,
  naechste: () => { const r = R(), i = r.walls.findIndex(w => w.id === S.akt), j = nachbar(r, i, 1); return j >= 0 && r.walls.length > 1 ? { id: r.walls[j].id, name: 'Wand ' + bst(r, j) } : null; },
  gemessen: () => W(S.akt)?.m, setzeBreite: v => laenge(W(S.akt), v), wechsle,
  kopf: () => { const P = S.P, da = an(); pfeile.hidden = !da || !P.w || P.weg || P.was !== 'raum' || P.alles; return { alles: da && P.was === 'raum' && !P.feld && !P.weg && !P.alles && !P.grad && !N.breit() || da && P.was === 'l', text: P.was === 'l' ? 'Fertig' : 'Alles' }; },
  alles: () => S.P.was === 'l' ? weiterP() : pn({ ...S.P, alles: 1 }), griff: hoch => hoch ? S.P.was === 'raum' && !S.P.feld ? pn({ ...S.P, alles: 1 }) : 0 : S.P.alles ? weiterP({ w: S.P.w, e: S.P.e }) : nav(''),
  zurueck: () => { const P = S.P; if (P.feld) nimm(); if (P.alles) return weiterP({ w: P.w, e: P.e }); if (P.was === 'l') { const A = R().walls[R().erste]; tue(() => { R().walls = [A]; R().erste = 0; R().zu = false; R().o = { x: 0, y: 0 }; }); return weiterP(); } if (P.feld || P.grad || P.weg) return weiterP({ w: P.w, e: P.e }); if (P.was === 'hinter' && S.raeume.length > 1) return pn({ was: 'wohnung' }); if (P.was === 'wohnung' && P.r) return pn({ was: 'wohnung' }); if (P.was !== 'raum' || P.w || P.e) return weiterP(); nav('messen'); },
  zu: () => { nimm(); },
  zeigeZu: k => { const n = k.split(':')[1], r = R(); if (/Ecke|Abstand/.test(n)) return r.walls.length > 1 ? pn({ was: 'raum', e: r.walls[r.zu || r.erste < r.walls.length - 1 ? r.erste : 0].id, alles: 1 }) : (weiterP(), melde('Dafür braucht es zwei Wände.')); if (n === 'Wand abtrennen') return r.walls.length > 1 ? pn({ was: 'raum', w: r.walls[r.erste].id, alles: 1 }) : (weiterP(), melde('Dafür braucht es zwei Wände.')); if (n === 'Von oben') return weiterP(); if (r.walls.length < 2 && n === 'Raum schliessen') return weiterP(), melde('Dafür braucht es zwei Wände.'); pn({ was: 'raum', alles: 1 }); },
  wechsel: () => { const da = an(); app.classList.toggle('oben', da); if (da !== warAn) { warAn = da; if (da) { G = null; zeig(1); klappe(true); } else klappe(false); el.toggleAttribute('data-auf', da); el.inert = !da; } else if (da) zeig(); if (da) hefte(); },
  platz: (l, o, w, h) => { Object.assign(el.style, { left: l + 'px', top: o + 'px', width: w + 'px', height: h + 'px' }); if (an()) zeig(1); },
  tastatur: kb => { if (!an() || !S.P.feld) { kbd = 0; if (an()) app.classList.remove('tippt'); return false; } kbd = kb > 80 ? kb : 0; app.classList.toggle('tippt', !!kbd && !N.breit()); if (!N.breit()) { blatt.classList.add('zieht'); if (kbd) { blatt.style.bottom = kbd + 'px'; blatt.style.height = '116px'; blatt.style.transform = 'none'; } } zeig(); return !!kbd; },
  demo: { rechteck: () => { kette(R(), [400, 300, 400, 300], -1); }, l: () => { TU.lform(); }, offen: () => { const r = R(); dazu(r); dazu(r).l = 250; r.walls[1].m = true; }, luecke: () => { const r = R(); kette(r, [400, 300, 400, 314], -1); r.walls.forEach(w => w.m = true); r.walls[3].l = 314; r.zuletzt = r.walls[3].id; }, wohnung: () => { const r = R(); kette(r, [400, 300, 400, 300], -1); r.walls.forEach(w => w.m = true); r.name = 'Wohnzimmer'; const q = (id, name, w, a, b, v = 0) => { const n = { id, name, erste: 0, zu: true, o: { x: 0, y: 0 }, boden: 'Fliesen', ton: 1, walls: [neuW(a, 0, 1)], liegt: { raum: 1, wand: r.walls[w].id, versatz: v } }; kette(n, [a, b, a, b], -1); S.raeume.push(n); return n; }; q(2, 'Küche', 1, 300, 240); const f = q(3, 'Flur', 2, 400, 130); const o = (id, x, w = 80) => (S.waende[id] ||= []).push({ id: ++N.nid.n, art: 'einbau', name: 'Tür', x, y: 50, w, h: 200, v: {} }); o(r.walls[2].id, 80); o(f.walls[0].id, 240); } },
  TU, pn
};
};
