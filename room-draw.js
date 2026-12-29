window.WandRoomDraw = window.WandRoomDraw || {};
(function () {
const V = WandRoomDraw, NS = 'http://www.w3.org/2000/svg', byId = id => document.getElementById(id);
const EDGE = 52, STRIP = 56, FLOOR_PAGE = 218, DOCK = 62, MOST_K = 1.6, NEAR_K = 2.6, LONG = 132, NUMBER_FROM = 60, PULL_PX = 7, MEET_PX = 24, REST_MS = 400, KEYS_MS = 600, GIVE_PX = 8;
const HERE = '*', MS = { shape: 320, fresh: 380, corner: 300, back: 280, near: 320, come: 460, glow: 260, sure: 200, fade: 160 };
const n1 = v => Math.round(v * 10) / 10 + 0, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = t => 1 - (1 - clamp(t, 0, 1)) ** 4, now = () => performance.now();
const sheet = () => window.WandRoomSheet || {}, idOf = id => (id == null ? HERE : id), sameSel = (a, b) => JSON.stringify(a || null) === JSON.stringify(b || null);
const moves = () => WandFeel.gliding() && !document.hidden, free = () => !!window.WandPlan && WandPlan.isFree();
let host = null, svg = null, live = null;
let S = null, pose, trial = null, room = null;                                 // the shape that is drawn, where A lies, a shape that is only shown
let T = null, D = null;                                                        // T: where everything belongs; D: how far off it is seen now, running to zero
let base = { k: 1, x: 0, y: 0 }, lift = 0, vD = null;                          // the view: px = cm * k + x; lift: px up for the keyboard; vD: how far off it is seen
let things = new Map(), spots = new Map(), pictures = new Map(), sel = null, was = null, glowWay = null, close = null, near = false, typed = null, cover = null, keyboard = null;
let glows = new Map(), floorOn = false, floorTry = null, floorAt = 0, floorD = null, pull = null, down = null, hover = null, last = null, frame = 0, later = 0, top = null, mode;
const fingers = new Map(); let pinch = null;
const chosen = () => { const s = sheet().sel; return !s ? null : 'corner' in s ? { corner: idOf(s.corner) } : 'wall' in s ? { wall: idOf(s.wall) } : null; };
const at = id => (S ? S.walls.findIndex(w => idOf(w.id) === idOf(id)) : -1);
const keyOf = (s, i) => (s.walls[i].id == null ? `new${s.walls.length ? (i - s.first + s.walls.length) % s.walls.length : 0}` : s.walls[i].id);
const live0 = id => (id === HERE || !id ? state : WandRoom.stateOf(state, id));
const wallRec = id => WandWalls.list(state).find(w => w.id === id);
const letter = i => { const w = S.walls.length === 1 && wallRec(S.walls[i].id); return w ? WandHome.wallName(w).replace(/^Wand (?=.$)/, '') : WandGeo.letter(S, i); };
const wallName = i => { const l = letter(i); return l.length === 1 ? `Wand ${l}` : l; };
const short = t => (t.length > 18 ? `${t.slice(0, 17)}…` : t);
const cmText = cm => WandUnits.screen(cm);
const spoken = cm => (WandUnits.isImperial() ? WandUnits.screenLength(cm) : `${cmText(cm)} Zentimeter`);
const degText = d => String(Math.round(d * 10) / 10), gapHere = () => (S && S.closed ? WandGeo.gap(S) : 0);
function readThings() {
things = new Map(); pictures = new Map();
for (const w of S.walls) {
const id = idOf(w.id), d = w.id == null ? null : live0(id), out = [];
things.set(keyOf(S, S.walls.indexOf(w)), out);
if (!d) continue;
const zones = WandZones.list(d), frames = d.frames || [];
pictures.set(id, frames.length);
for (const z of zones) if (z.kind === 'door' || z.kind === 'window' || z.kind === 'niche' || z.kind === 'outlet' || z.kind === 'switch') out.push({ kind: z.kind, id: z.id, x: z.x, w: z.width });
else if (z.kind === 'furniture') out.push({ kind: 'furniture', id: z.id, x: z.x, w: z.width, deep: (z.furniture && z.furniture.depthCm) || WandRoom.FURNITURE_DEPTH_CM });
for (const f of frames) out.push({ kind: 'picture', id: f.id, x: f.x, w: f.width });
}
}
const sigThings = () => JSON.stringify([...things]);
const scene = s => { const p = WandGeo.points(s); return s.walls.map((w, i) => ({ key: keyOf(s, i), x1: p[i].x1, y1: p[i].y1, x2: p[i].x2, y2: p[i].y2, len: w.len, f: w.sure ? 1 : 0 })); };
const PARTS = ['x1', 'y1', 'x2', 'y2', 'len'];
function seen(t = now()) {
if (!T) return [];
return T.map(w => {
const d = D && D.off.get(w.key), o = { ...w };
if (d) { const e = 1 - ease((t - D.t0 - d.late) / d.ms); if (e > 0) for (const k of PARTS) o[k] += d[k] * e; const s = 1 - clamp((t - D.t0 - d.late) / MS.sure, 0, 1); if (s > 0) o.f = clamp(w.f + d.f * s, 0, 1); }
return o;
});
}
const whole = () => ({ k: base.k, x: base.x, y: base.y + lift });
function view(t = now()) {
const v = whole(); if (!vD) return v;
const e = 1 - ease((t - vD.t0) / vD.ms);
return e > 0 ? { k: v.k + vD.k * e, x: v.x + vD.x * e, y: v.y + vD.y * e } : v;
}
function setShape(s, ms = 0) {
const before = ms ? seen() : [], old = new Map(before.map(w => [w.key, w])), orderWas = S && ms ? WandGeo.order(S).map(i => before[i]) : [], next = scene(s), ids = new Set(next.map(w => w.key));
if (ms && before.length) {
const off = new Map(), order = WandGeo.order(s); let fresh = 0;
const find = (i, k) => old.get(next[i].key) || (orderWas[k] && !ids.has(orderWas[k].key) && (/^new\d+$|^\*$/.test(orderWas[k].key) || /^new\d+$/.test(next[i].key)) ? orderWas[k] : null);
const from = new Map(order.map((i, k) => [i, find(i, k)]));
for (const i of order) {
const w = next[i]; let p = from.get(i), late = 0, long = ms;
if (!p) {                                                                 // a new wall
const b = WandGeo.beside(s, i, -1), a = WandGeo.beside(s, i, 1), pb = b >= 0 && from.get(b), pa = a >= 0 && from.get(a), [x, y] = pb ? [pb.x2, pb.y2] : pa ? [pa.x1, pa.y1] : [w.x1, w.y1];
p = { x1: x, y1: y, x2: x, y2: y, len: w.len, f: w.f }; late = 40 * fresh++; long = Math.max(200, MS.fresh - late);
from.set(i, p);
}
const d = { late, ms: long, f: p.f - w.f }; let any = Math.abs(d.f) > 0.001;
for (const k of PARTS) { d[k] = p[k] - w[k]; if (Math.abs(d[k]) > 0.005) any = true; }
if (any) off.set(w.key, d);
}
D = off.size ? { t0: now(), off } : null;
} else D = null;
S = s; T = next; pose = s.pose;
}
function setView(v, l, ms = 0) {
const a = view(); base = { k: v.k, x: v.x, y: v.y }; lift = l;
const b = whole();
vD = ms && (Math.abs(a.k - b.k) > 1e-4 || Math.abs(a.x - b.x) > 0.3 || Math.abs(a.y - b.y) > 0.3) ? { t0: now(), ms, k: a.k - b.k, x: a.x - b.x, y: a.y - b.y } : null;
}
let placed = null;
function place() {
const h = host.getBoundingClientRect(), key = [innerWidth, innerHeight, Math.round(h.width), Math.round(h.height), document.documentElement.dataset.handy].join();
const bar = byId('home-dock'), seenBar = !!bar && bar.checkVisibility(), handy = document.documentElement.dataset.handy;
if (placed && placed.key === key && (placed.sure || !seenBar)) return placed;
const head = document.querySelector('.app-header').getBoundingClientRect().bottom - h.top, b = seenBar ? bar.getBoundingClientRect() : null, css = getComputedStyle(document.documentElement), px = (n, or) => { const v = parseFloat(css.getPropertyValue(n)); return v >= 0 ? v : or; };
let x1 = h.width, y1, strip;
if (handy === 'quer') {
const mx = px('--mx', h.width * 0.61), mw = px('--mw', 316), low = (b ? b.bottom : innerHeight - 12) - h.top - 162;
x1 = mx - h.left; y1 = h.height;
strip = { x: x1, y: low - STRIP, w: mw, h: STRIP };
} else if (handy) {
const end = (b ? b.bottom : innerHeight - px('--mb', 14)) - h.top;
y1 = end - FLOOR_PAGE; strip = { x: 0, y: y1, w: h.width, h: STRIP };
} else {
const w = byId('svg-wrapper').getBoundingClientRect();
x1 = Math.min(h.width, w.right - h.left);
if (!WandFull.wide() && WandFull.sideways()) x1 -= Math.min(320, innerWidth * 0.46) + (b ? Math.max(0, w.right - b.left) : 80);
y1 = (WandFull.sideways() ? h.height : (b ? b.top - h.top : h.height)) - 60; strip = { x: 0, y: y1, w: x1, h: STRIP };
}
const y0 = Math.max(0, head);
placed = { key, sure: seenBar, x: 0, y: y0, w: Math.max(120, x1), h: Math.max(110, y1 - y0), strip };
return placed;
}
const measure = document.createElement('canvas').getContext('2d'), widths = new Map(); let font = '';
function wide(text, size = 14.5, weight = 500) {
const k = `${text}|${size}|${weight}`; if (widths.has(k)) return widths.get(k);
font = font || getComputedStyle(document.body).fontFamily || 'sans-serif'; measure.font = `${weight} ${size}px ${font}`;
const w = measure.measureText(text.replace(/\d/g, '0')).width;                // all figures are equally wide in the drawing (tabular), the narrow 1 too
widths.set(k, w); return w;
}
if (document.fonts) document.fonts.ready.then(() => { widths.clear(); font = ''; });
const pillWide = text => Math.max(30, Math.ceil(wide(text)) + 14);
const bounds = l => ({ x0: Math.min(...l.flatMap(w => [w.x1, w.x2])), y0: Math.min(...l.flatMap(w => [w.y1, w.y2])), x1: Math.max(...l.flatMap(w => [w.x1, w.x2])), y1: Math.max(...l.flatMap(w => [w.y1, w.y2])) });
function beside() {
let side = EDGE;
for (const w of T) if (Math.abs(w.y2 - w.y1) > Math.abs(w.x2 - w.x1)) { const q = pillWide(cmText(w.len)); side = Math.max(side, q + 10); }      // 8 to the wall, 2 to the edge: the figure itself keeps 9
return Math.min(side, place().w * 0.32);
}
function fitted() {
const p = place(), b = bounds(T), W = b.x1 - b.x0, H = b.y1 - b.y0, side = beside();
const k = clamp(Math.min((p.w - 2 * side) / Math.max(W, 1), (p.h - 2 * EDGE) / Math.max(H, 1), MOST_K), 0.02, MOST_K);
return { k, x: p.x + (p.w - W * k) / 2 - b.x0 * k, y: (T.length === 1 ? p.y + p.h / 3 - H * k / 2 : p.y + (p.h - H * k) / 2) - b.y0 * k };
}
const longOf = w => Math.hypot(w.x2 - w.x1, w.y2 - w.y1);
function nearer(f) {
if (!sel || mode === 'l') return null;
const i = at(sel.wall !== undefined ? sel.wall : sel.corner), q = i >= 0 ? WandGeo.beside(S, i, 1) : -1; if (i < 0) return null;
const p = place(), list = sel.wall !== undefined ? [T[i]] : q < 0 ? [] : [T[i], T[q]], least = Math.min(...list.map(w => w.len)); if (!list.length || least * f.k >= LONG - 14) return null;      // a few px less do not make the whole room jump
const k = Math.min(LONG / least, NEAR_K), [cx, cy] = sel.wall !== undefined ? [(T[i].x1 + T[i].x2) / 2, (T[i].y1 + T[i].y2) / 2] : [T[i].x2, T[i].y2];
if (k <= f.k) return null;
const b = bounds(list), v = { k, x: cx * (base.k - k) + base.x, y: cy * (base.k - k) + base.y }, into = (lo, hi, a, e) => (e - a > hi - lo ? (lo + hi - a - e) / 2 : Math.max(0, lo - a) + Math.min(0, hi - e)), m = EDGE;
for (const q of [b, { x0: cx, x1: cx, y0: cy, y1: cy }]) { v.x += into(p.x + m, p.x + p.w - m, q.x0 * k + v.x, q.x1 * k + v.x); v.y += into(p.y + m, p.y + p.h - m, q.y0 * k + v.y, q.y1 * k + v.y); }      // walls longer than the place: at least the corner itself is seen
return v;
}
const inPlace = i => { const p = place(), x = T[i].x2 * base.k + base.x, y = T[i].y2 * base.k + base.y; return x > p.x + 40 && x < p.x + p.w - 40 && y > p.y + 40 && y < p.y + p.h - 40; };
function outside(v) {
const p = place(), b = bounds(T), m = 40, s = beside() - 1;      // so much and the number still has its place
return b.x0 * v.k + v.x < p.x + s || b.x1 * v.k + v.x > p.x + p.w - s || b.y0 * v.k + v.y < p.y + (T.length === 1 ? 20 : m) || b.y1 * v.k + v.y > p.y + p.h - m;
}
function settleView(how, ms = 0) {
if (!host || !T || !T.length || pull || V.freeze) return;
let v = base;
if (!near) {
const f = fitted(), n = nearer(f), who = n ? JSON.stringify(sel) : null;
if (n) { if (close !== who && !(close && sel.corner !== undefined && shownAt(at(sel.corner)) && inPlace(at(sel.corner)))) { v = n; close = who; } else if (how === 'all') v = n; }
else if (close || how === 'all' || outside(base) || (how !== 'out' && base.k < 0.6 * f.k)) { v = f; close = null; }
}
setView(v, lifted(v), ms);
}
function lifted(v) {
const c = cover || keyboard; if (!c || !sel) return 0;
const i = at(sel.wall !== undefined ? sel.wall : sel.corner); if (i < 0) return 0;
const h = host.getBoundingClientRect(), p = place(), end = c.top - h.top; if (c.left - h.left >= p.x + p.w - 1 || end > p.y + p.h + STRIP) return 0;
const lo = p.y, hi = Math.max(lo + 60, end), w = T[i], N = inward(w), oy = Math.abs(N[1]) * 25 + 15, ys = sel.wall !== undefined ? [w.y1, w.y2] : [w.y2, w.y2];
const a = Math.min(...ys) * v.k + v.y - (N[1] > 0.3 ? oy : 14), b = Math.max(...ys) * v.k + v.y + (N[1] < -0.3 ? oy : 14);
if (a >= lo && b <= hi) return 0;                                             // it is seen already: nothing moves
return b - a > hi - lo ? lo - a : (lo + hi) / 2 - (a + b) / 2;                // a side wall longer than the strip: its upper corner is in it, its number moves into what is seen
}
function keys() {
const v = window.visualViewport; if (!v || !host) return;
const f = document.activeElement, field = f && !host.contains(f) && f.matches('input:not([type="range"], [type="checkbox"], [type="radio"], [type="color"], [type="file"]), textarea'), kb = Math.abs(v.scale - 1) > 0.02 ? 0 : innerHeight - v.height;
let next = null;
if (field && kb >= 120) {
const page = f.closest('#blatt, #room-page'), low = v.offsetTop + v.height, r = page && page.getBoundingClientRect(), beside = document.documentElement.dataset.handy === 'quer';
next = { left: 0, top: beside ? low : Math.min(low - 110, r && r.height && r.top > 60 ? r.top : Infinity) };
}
if (JSON.stringify(next) === JSON.stringify(keyboard)) return;
const closing = !next; keyboard = next;
if (!pull) { setView(base, lifted(base), moves() ? (closing ? MS.back : MS.shape) : 0); spot(); paint(); }
}
const dirOf = w => { const l = longOf(w); if (l > 0.01) return [(w.x2 - w.x1) / l, (w.y2 - w.y1) / l]; const t = T && T.find(q => q.key === w.key), m = t ? longOf(t) : 0; return m > 0.01 ? [(t.x2 - t.x1) / m, (t.y2 - t.y1) / m] : [1, 0]; };
const inward = w => { const d = dirOf(w); return [-d[1], d[0]]; };
const outBy = (N, text) => Math.max(25, 8 + Math.abs(N[0]) * pillWide(text) / 2 + Math.abs(N[1]) * 13);      // from the wall to the middle of its number
const numberText = i => (typed && idOf(typed.id) === idOf(S.walls[i].id) ? typed.text : cmText(S.walls[i].len));
function crosses(a, b, c, w, h) {
let from = 0, to = 1;
for (const [p, d, lo, hi] of [[a[0], b[0] - a[0], c[0] - w, c[0] + w], [a[1], b[1] - a[1], c[1] - h, c[1] + h]]) {
if (Math.abs(d) < 1e-6) { if (p < lo || p > hi) return false; continue; }
const m = (lo - p) / d, n = (hi - p) / d; from = Math.max(from, Math.min(m, n)); to = Math.min(to, Math.max(m, n));
}
return from <= to;
}
function spot() {
const v = whole(), l = T.map(w => ({ a: [w.x1 * v.k + v.x, w.y1 * v.k + v.y], b: [w.x2 * v.k + v.x, w.y2 * v.k + v.y], N: inward(w) })), taken = [];
spots = new Map();
const c = cover || keyboard, h = c && host.getBoundingClientRect(), p = place();
const order = l.map((q, i) => i).sort((a, b) => (isSel(b) - isSel(a)) || longOf(T[b]) - longOf(T[a]));
for (const what of ['num', 'letter']) for (const i of order) {
const q = l[i], L = Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]), text = what === 'num' ? numberText(i) : short(letter(i));
if (what === 'num' ? L < NUMBER_FROM && !isSel(i) : L < 26) continue;
const W = what === 'num' ? pillWide(text) / 2 : wide(text, 13) / 2 + 2, H = what === 'num' ? 13 : 8, far = what === 'num' ? -outBy(q.N, text) : Math.max(18, 10 + Math.abs(q.N[0]) * W + Math.abs(q.N[1]) * H);
const pos = t => [q.a[0] + (q.b[0] - q.a[0]) * t + q.N[0] * far, q.a[1] + (q.b[1] - q.a[1]) * t + q.N[1] * far];
let tries = [0.5, 0.36, 0.64, 0.24, 0.76];
if (what === 'num' && c && isSel(i) && Math.abs(q.b[1] - q.a[1]) > 40) {     // only a part of it is seen: the number stands in the middle of that
const lo = p.y + 16, hi = c.top - h.top - 16, f = y => (y - q.a[1]) / (q.b[1] - q.a[1]), [s, e] = [f(lo), f(hi)].sort((m, n) => m - n), t = (clamp(s, 0, 1) + clamp(e, 0, 1)) / 2;
if (Math.abs(t - 0.5) > 0.02) tries = [t];
}
const bad = t => { const m = pos(t); return 4 * taken.filter(o => Math.abs(o[0] - m[0]) < o[2] + W + 2 && Math.abs(o[1] - m[1]) < o[3] + H + 2).length + 2 * l.filter((o, j) => j !== i && crosses(o.a, o.b, m, W + 3, H + 3)).length + (m[0] - W < 8 || m[0] + W > p.w - 4 ? 1 : 0); };
const [cost, , best] = tries.map((t, k) => [bad(t), k, t]).sort((a, b) => a[0] - b[0] || a[1] - b[1])[0];
if (cost >= 4 && !isSel(i)) continue;                                        // two in one small niche: the shorter wall says its number once it is chosen
taken.push([...pos(best), W, H]); spots.set(`${what}|${T[i].key}`, best);
}
}
const isSel = i => !!sel && sel.wall !== undefined && idOf(S.walls[i].id) === sel.wall;
const lines = (l, v) => l.map(w => { const a = [w.x1 * v.k + v.x, w.y1 * v.k + v.y], b = [w.x2 * v.k + v.x, w.y2 * v.k + v.y], d = dirOf(w); return { ...w, a, b, d, n: [-d[1], d[0]], L: Math.hypot(b[0] - a[0], b[1] - a[1]) }; });
function shownAt(i, v = whole()) {
const q = i < 0 ? -1 : WandGeo.beside(S, i, 1); if (q < 0 || mode === 'l' || (gapHere() && q === S.first)) return false;
const id = idOf(S.walls[i].id);
return (T[i].len * v.k >= LONG - 0.5 && T[q].len * v.k >= LONG - 0.5) || isSel(i) || isSel(q) || (!!sel && sel.corner === id) || (!!pull && pull.corner === i);
}
function bisector(l, i) {
const q = WandGeo.beside(S, i, 1), a = l[i], b = l[q], v = [b.d[0] - a.d[0], b.d[1] - a.d[1]], m = Math.hypot(...v), s = S.turns[i].deg > 180 ? -1 : 1;
return m < 0.05 ? [(a.n[0] + b.n[0]) / 2, (a.n[1] + b.n[1]) / 2] : [v[0] / m * s, v[1] / m * s];
}
function targets(l) {
const out = { corners: [], nums: [], plus: [], angle: null }, n = l.length;
if (floorOn) return out;                                                      // only the room and its floor, as in the draft
for (let i = 0; i < n; i++) {
const w = l[i], id = idOf(S.walls[i].id);
if (shownAt(i)) { const b = bisector(l, i); out.corners.push({ id, i, x: w.b[0], y: w.b[1], tx: w.b[0] - b[0] * 10, ty: w.b[1] - b[1] * 10, ring: WandGeo.corner(S, i) === 'turn' }); }
const t = mode === 'l' ? undefined : spots.get(`num|${w.key}`);            // while one chooses how the L lies its figures only distract
if (t !== undefined) { const text = numberText(i), far = outBy(w.n, text); out.nums.push({ id, i, text, w: pillWide(text), x: w.a[0] + (w.b[0] - w.a[0]) * t - w.n[0] * far, y: w.a[1] + (w.b[1] - w.a[1]) * t - w.n[1] * far, sure: S.walls[i].sure }); }
}
if (!S.closed && n < WandGeo.MAX_WALLS && mode !== 'l') {
out.plus.push({ side: 'left', x: l[0].a[0] - l[0].d[0] * 25, y: l[0].a[1] - l[0].d[1] * 25 }, { side: 'right', x: l[n - 1].b[0] + l[n - 1].d[0] * 25, y: l[n - 1].b[1] + l[n - 1].d[1] * 25 });
}
if (sel && sel.corner !== undefined) { const i = at(sel.corner); if (i >= 0 && shownAt(i)) { const b = bisector(l, i), text = `${degText(S.turns[i].deg)}°`, w = pillWide(text); out.angle = { id: sel.corner, i, text, w, sure: S.turns[i].sure, x: l[i].b[0] + b[0] * (20 + Math.abs(b[0]) * w / 2 + Math.abs(b[1]) * 13), y: l[i].b[1] + b[1] * (20 + Math.abs(b[0]) * w / 2 + Math.abs(b[1]) * 13) }; } }
return out;
}
function hit(x, y) {
if (!S || mode === 'l') return {};
const l = lines(seen(), view()), t = targets(l), dist = (a, b) => Math.hypot(a - x, b - y), pick = list => list.sort((a, b) => a[0] - b[0])[0];
const c = pick([...t.corners.map(c => [dist(c.tx, c.ty), { corner: c.id, i: c.i }, c.tx, c.ty]), ...t.plus.map(p => [dist(p.x, p.y), { plus: p.side }, p.x, p.y])].filter(q => Math.abs(q[2] - x) <= 22 && Math.abs(q[3] - y) <= 22));
if (c) return c[1];
const m = pick([...t.nums.map(q => [dist(q.x, q.y), { number: q.id, i: q.i }, q]), ...(t.angle ? [[dist(t.angle.x, t.angle.y), { angle: t.angle.id, i: t.angle.i }, t.angle]] : [])].filter(q => Math.abs(q[2].x - x) <= Math.max(22, q[2].w / 2) && Math.abs(q[2].y - y) <= 22));
if (m) return m[1];
const w = pick(l.map((w, i) => {
const s = (x - w.a[0]) * w.d[0] + (y - w.a[1]) * w.d[1], before = WandGeo.beside(S, i, -1), from = before >= 0 && shownAt(before) ? 22 : 0, to = w.L - (shownAt(i) ? 22 : 0), q = clamp(s, 0, w.L);
return [(from && s < from) || (to < w.L && s > to) ? 99 : dist(w.a[0] + w.d[0] * q, w.a[1] + w.d[1] * q), { wall: idOf(S.walls[i].id), i }];      // the last 22 px belong to the corner
}).filter(q => q[0] <= 22));
return w ? w[1] : {};
}
function patch(parent, list) {
const old = parent._kids || new Map(), next = new Map(); let here = parent.firstChild;
for (const [key, tag, attrs, inner] of list) {
let e = old.get(key);
if (!e || e._tag !== tag) { e = document.createElementNS(NS, tag); e._tag = tag; e._was = {}; }
for (const k in attrs) { const v = attrs[k]; if (e._was[k] === v) continue; e._was[k] = v; if (v == null || v === false) e.removeAttribute(k); else e.setAttribute(k, v === true ? '' : typeof v === 'number' && k !== 'opacity' ? n1(v) : v); }
for (const k in e._was) if (!(k in attrs) && e._was[k] != null) { e.removeAttribute(k); delete e._was[k]; }
if (Array.isArray(inner)) patch(e, inner); else if (inner !== undefined && e._text !== inner) e.textContent = e._text = inner;
next.set(key, e);
if (e !== here) parent.insertBefore(e, here); else here = here.nextSibling;
}
for (const [k, e] of old) if (next.get(k) !== e) e.remove();
parent._kids = next;
}
const L = (key, cls, a, b, more) => [key, 'line', { class: cls, x1: a[0], y1: a[1], x2: b[0], y2: b[1], ...more }];
const round = v => Math.round(v * 100) / 100;
const shineLine = (key, pts, op) => [key, 'g', { class: 'rd-glow', opacity: round(op) }, [36, 25, 14].map((w, i) => [i, 'polyline', { class: `is-${i}`, points: pts.map(p => p.map(n1).join(',')).join(' '), 'stroke-width': w }])];
const shineDot = (key, x, y, op) => [key, 'g', { class: 'rd-glow is-dot', opacity: round(op) }, [27, 21, 15].map((r, i) => [i, 'circle', { class: `is-${i}`, cx: x, cy: y, r }])];
const shineBox = (key, q, h, op) => [key, 'g', { class: 'rd-glow is-dot', opacity: round(op) }, [11, 7, 3].map((m, i) => [i, 'rect', { class: `is-${i}`, x: q.x - q.w / 2 - m, y: q.y - h / 2 - m, width: q.w + 2 * m, height: h + 2 * m, rx: 9 + m }])];
const light = (g, t) => clamp((t - g.t0) / 200, 0, 1) * (t < g.end ? 1 : 1 - clamp((t - g.end) / 600, 0, 1));
const pill = (key, cls, q, h = 26) => [key, 'g', { class: `rd-pill ${cls}${q.sure ? '' : ' is-guess'}` }, [['r', 'rect', { x: q.x - q.w / 2, y: q.y - h / 2, width: q.w, height: h, rx: 9 }], ['t', 'text', { x: q.x, y: q.y + 5 }, q.text]]];
function paint() {
if (!host || !T || !S) return;
cancelAnimationFrame(frame); frame = 0;
const t = now();
if (D && [...D.off.values()].every(d => t - D.t0 - d.late >= Math.max(d.ms, MS.sure))) D = null;
if (vD && t - vD.t0 >= vD.ms) vD = null;
if (glowWay && t - glowWay.t0 >= MS.glow) glowWay = null;
if (floorD && t - floorD.t0 >= MS.back) floorD = null;
for (const [k, g] of glows) if (t > g.end + 600) glows.delete(k);
const v = view(t), cur = seen(t), l = lines(cur, v), n = l.length, tg = targets(l), hot = pull && pull.on ? pull : null, out = [], gap = gapHere(), glow = key => (glows.has(key) ? light(glows.get(key), t) : 0);
if (S.closed && !gap && n > 2) {
const pts = cur.map(w => `${n1(w.x1)},${n1(w.y1)}`).join(' '), want = floorTry || (window.WandForm && WandForm.floor(S.walls[0].id === HERE ? undefined : S.walls[0].id)) || (floorOn || floorD ? WandFloor.make('dielen') : null), f = floorD ? floorAt + (floorD.from - floorAt) * (1 - ease((t - floorD.t0) / MS.back)) : floorAt;
const kids = [['trace', 'polygon', { class: 'rd-floor', points: pts, opacity: D && [...D.off.values()].some(d => d.late) ? round(ease((t - D.t0) / MS.fresh)) : null }]];
if (f > 0.001 && want) { defs(want); kids.push(['pattern', 'polygon', { fill: 'url(#rd-floor)', points: pts, opacity: round(f) }]); }
out.push(['floor', 'g', { transform: `translate(${n1(v.x)} ${n1(v.y)}) scale(${Math.round(v.k * 1e5) / 1e5})` }, kids]);
}
const lit = floorAt > 0 || !!floorD;         // over a floor of wood or stone everything white gets a dark edge
const on = (w, cm, into) => { const s = w.L / (w.len || 1); return [w.a[0] + w.d[0] * cm * s + w.n[0] * into, w.a[1] + w.d[1] * cm * s + w.n[1] * into]; };
for (const w of l) for (const o of things.get(w.key) || []) if (o.kind === 'furniture') out.push([`f|${w.key}|${o.id}`, 'polygon', { class: 'rd-thing', points: [on(w, o.x, 0), on(w, o.x + o.w, 0), on(w, o.x + o.w, o.deep * v.k), on(w, o.x, o.deep * v.k)].map(p => p.map(n1).join(',')).join(' ') }]);
if (sel && sel.wall !== undefined) {
const i = at(sel.wall);
if (i >= 0) {
const j = glowWay && glowWay.from != null ? at(glowWay.from) : -1, e = glowWay ? ease((t - glowWay.t0) / MS.glow) : 1, right = j >= 0 && WandGeo.beside(S, j, 1) === i, left = j >= 0 && WandGeo.beside(S, j, -1) === i;
if (e < 1 && (right || left)) {                                           // the light goes round the corner
const mix = (p, q, u) => [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u], A = l[j], B = l[i];
out.push(shineLine('chosen', right ? [mix(A.a, A.b, e), A.b, mix(B.a, B.b, e)] : [mix(A.b, A.a, e), A.a, mix(B.b, B.a, e)], 1));
} else out.push(shineLine('chosen', [l[i].a, l[i].b], glowWay ? e : 1));
}
}
if (hot && !hot.keys && hot.i >= 0 && hot.what === 'wall' && !isSel(hot.i) && l[hot.i]) out.push(shineLine('pulled', [l[hot.i].a, l[hot.i].b], 0.8));      // what the finger has
if (hot && hot.corner != null && !(sel && sel.corner !== undefined) && l[hot.corner]) out.push(shineDot('pulled-corner', ...l[hot.corner].b, 1));
for (const c of tg.corners) if (sel && sel.corner === c.id) out.push(shineDot('chosen-corner', c.x, c.y, glowWay ? ease((t - glowWay.t0) / MS.glow) : 1));
if (hover && !hot) { const i = at(hover.wall ?? hover.number), c = hover.corner !== undefined && tg.corners.find(q => q.id === hover.corner); if (i >= 0 && !isSel(i)) out.push(shineLine('hover', [l[i].a, l[i].b], 0.45)); if (c) out.push(shineDot('hover-corner', c.x, c.y, 0.5)); }
l.forEach((w, i) => { const g = glow(`w|${idOf(S.walls[i].id)}`); if (g) out.push(shineLine(`gw|${w.key}`, [w.a, w.b], g)); });
for (const c of tg.corners) { const g = glow(`c|${c.id}`); if (g) out.push(shineDot(`gc|${c.id}`, c.x, c.y, g)); }
if (gap) { const z = l[(S.first - 1 + n) % n].b, a = l[S.first].a; out.push(shineLine('gap', [z, a], 1)); }
if (hot && hot.meets) { const a = l[0].a, z = l[n - 1].b; out.push(shineDot('meet-a', ...a, 1), shineDot('meet-z', ...z, 1)); }
for (const w of l) {
const holes = (things.get(w.key) || []).filter(o => (o.kind === 'door' || o.kind === 'window') && o.x < w.len && o.x + o.w > 0).sort((a, b) => a.x - b.x), pieces = []; let from = 0;
for (const o of holes) { if (o.x > from) pieces.push([from, o.x]); from = Math.max(from, o.x + o.w); }
if (from < w.len) pieces.push([from, w.len]);
pieces.forEach(([a, b], k) => {
if (lit) out.push(L(`e|${w.key}|${k}`, 'rd-case', on(w, a, 0), on(w, b, 0)));
if (w.f < 1) out.push(L(`d|${w.key}|${k}`, 'rd-line is-guess', on(w, a, 0), on(w, b, 0), { opacity: round(0.75 * (1 - w.f)) }));
if (w.f > 0) out.push(L(`s|${w.key}|${k}`, 'rd-line', on(w, a, 0), on(w, b, 0), { opacity: w.f < 1 ? round(w.f) : null }));
});
for (const o of holes) {
const a = Math.max(0, o.x), b = Math.min(w.len, o.x + o.w), g = glow(`t|${o.id}`);
if (g) out.push(shineLine(`gt|${w.key}|${o.id}`, [on(w, a, 0), on(w, b, 0)], g));
if (o.kind === 'window') out.push(L(`o1|${w.key}|${o.id}`, 'rd-thin', on(w, a, -2.2), on(w, b, -2.2)), L(`o2|${w.key}|${o.id}`, 'rd-thin', on(w, a, 2.2), on(w, b, 2.2)));
else out.push(L(`o1|${w.key}|${o.id}`, 'rd-jamb', on(w, a, -5.5), on(w, a, 5.5)), L(`o2|${w.key}|${o.id}`, 'rd-jamb', on(w, b, -5.5), on(w, b, 5.5)));
}
if (w.L > 30) for (const o of things.get(w.key) || []) if (o.kind === 'picture' || o.kind === 'niche' || o.kind === 'outlet' || o.kind === 'switch') {
const g = glow(`t|${o.id}`), a = on(w, o.x, 8.5), b = on(w, o.x + o.w, 8.5);
if (g) out.push(shineLine(`gt|${w.key}|${o.id}`, [a, b], g));
if (o.kind === 'picture' && lit) out.push(L(`e|${w.key}|${o.id}`, 'rd-case', a, b));
if (o.kind === 'picture') out.push(L(`p|${w.key}|${o.id}`, `rd-bar${o.x + o.w > w.len + 0.05 || o.x < -0.05 ? ' is-out' : ''}`, a, b));
}
}
if (!hot && !floorOn) l.forEach((w, i) => {
const s = spots.get(`letter|${w.key}`); if (s === undefined || w.L < 26) return;
const text = short(letter(i)), far = Math.max(18, 10 + Math.abs(w.n[0]) * (wide(text, 13) / 2 + 2) + Math.abs(w.n[1]) * 8);
out.push([`l|${w.key}`, 'text', { class: `rd-letter${lit ? ' is-cased' : ''}`, x: w.a[0] + (w.b[0] - w.a[0]) * s + w.n[0] * far, y: w.a[1] + (w.b[1] - w.a[1]) * s + w.n[1] * far + 4.5 }, text]);
});
if (!hot || hot.what === 'plus') for (const p of tg.plus) if (!hot || (p.side !== hot.side && n > 2 && !hot.meets)) {
const kids = [['c', 'circle', { cx: p.x, cy: p.y, r: 14 }], ['s', 'path', { d: `M${n1(p.x - 6)} ${n1(p.y)}h12M${n1(p.x)} ${n1(p.y - 6)}v12` }]];
if (free()) kids.push(['b', 'circle', { class: 'rd-lock', cx: p.x + 11, cy: p.y - 11, r: 9 }], ['k', 'path', { class: 'rd-key', transform: `translate(${n1(p.x + 5)} ${n1(p.y - 17)}) scale(.5)`, d: 'M8 10.5V7a4 4 0 0 1 8 0v3.5M5 10.5h14V21H5z' }]);
const m = V.mark === p.side; if (m) out.push(shineDot(`mark|${p.side}`, p.x, p.y, 1));
out.push([`+|${p.side}`, 'g', { class: 'rd-plus' }, kids]);
}
for (const c of tg.corners) if (!hot || hot.corner === c.i) out.push([`c|${c.id}`, 'circle', { class: `rd-dot${c.ring ? ' is-ring' : ''}`, cx: c.x, cy: c.y, r: c.ring ? 7 : 7.5 }]);
if (gap && !hot) {
const z = l[(S.first - 1 + n) % n], a = l[S.first], m = [(z.b[0] + a.a[0]) / 2, (z.b[1] + a.a[1]) / 2], c = l.reduce((s, w) => [s[0] + w.a[0] / n, s[1] + w.a[1] / n], [0, 0]), d = Math.hypot(c[0] - m[0], c[1] - m[1]) || 1, u = [(c[0] - m[0]) / d, (c[1] - m[1]) / d], text = cmText(gap < 1 ? gap : Math.round(gap)), w = pillWide(text), far = 24 + Math.abs(u[0]) * w / 2 + Math.abs(u[1]) * 13;
out.push(pill('gap-n', 'is-gap', { x: m[0] + u[0] * far, y: m[1] + u[1] * far, w, text, sure: true }));
}
if (!hot) {
for (const q of tg.nums) {
const g = glow(`w|${q.id}`), moving = D && Math.abs(cur[q.i].len - T[q.i].len) > 0.4;
if (g) out.push(shineBox(`gn|${q.id}`, q, 26, g));
if (moving) { q.text = cmText(Math.round(cur[q.i].len)); q.w = pillWide(q.text); }
out.push(pill(`n|${T[q.i].key}`, isSel(q.i) ? 'is-chosen' : '', q));
}
if (tg.angle) out.push(pill('angle', 'is-chosen', tg.angle));
} else {
const held = hot.held && hot.held.index != null && ['measured', 'holes', 'keeps', 'thing'].includes(hot.held.why) ? hot.held.index : -1; let up = 0;
for (const w of [...hot.changed]) {
const q = l[w]; if (!q) continue;
const text = WandUnits.isImperial() ? cmText(S.walls[w].len) : String(Math.round(S.walls[w].len)), big = wide(text, 22, 600), far = Math.max(28, 10 + Math.abs(q.n[0]) * big / 2 + Math.abs(q.n[1]) * 14), p = place();
let x = (q.a[0] + q.b[0]) / 2 - q.n[0] * far, y = (q.a[1] + q.b[1]) / 2 - q.n[1] * far;
if (Math.abs(q.n[0]) > 0.7 && (x < big / 2 + 3 || x > p.w - big / 2 - 3)) x += q.n[0] * far * 2;      // no room outside: the number stands inside, never on the line
if (Math.hypot(x - hot.x, y - hot.y) < 50 || (Math.abs(x - hot.x) < big / 2 + 24 && y > hot.y - 24 && y < hot.y + 90)) { x = hot.x; y = hot.y - 64 - 28 * up++; }
out.push([`big|${w}`, 'text', { class: 'rd-big', x: clamp(x, big / 2 + 8, p.w - big / 2 - 8), y: Math.max(p.y + 20, y) + 8 }, text]);
}
if (held >= 0 && !hot.changed.has(held)) { const q = tg.nums.find(o => o.i === held), g = glow(`w|${idOf(S.walls[held].id)}`); if (q) { if (g) out.push(shineBox(`gn|${q.id}`, q, 26, g)); out.push(pill(`n|${T[held].key}`, '', q)); } }
const c = hot.corner; if (c != null && hot.turned.has(c) && l[c]) { const b = bisector(l, c); out.push(['big-a', 'text', { class: 'rd-big', x: l[c].b[0] + b[0] * 46, y: l[c].b[1] + b[1] * 40 + 8 }, `${Math.round(S.turns[c].deg)}°`]); }
}
const ways = [], count = S.walls.length;
for (const i of WandGeo.order(S)) {
const w = l[i], id = idOf(S.walls[i].id), m = pictures.get(id) || 0, q = WandGeo.beside(S, i, 1);
ways.push([`w|${T[i].key}`, 'g', { role: 'button', tabindex: 0, 'data-rd-wall': id, 'aria-pressed': String(isSel(i)), 'aria-label': `${wallName(i)}, ${spoken(S.walls[i].len)}, ${S.walls[i].sure ? 'gemessen' : 'angenommen'}${m ? `, ${m === 1 ? '1 Bild' : `${m} Bilder`}` : ''}` }, [L('h', 'rd-focus', w.a, w.b)]]);
if (q >= 0 && !(gap && q === S.first)) ways.push([`c|${T[i].key}`, 'g', { role: 'button', tabindex: 0, 'data-rd-corner': id, 'aria-pressed': String(!!sel && sel.corner === id), 'aria-label': `Ecke ${letter(i)} und ${letter(q)}, ${degText(S.turns[i].deg)} Grad` }, [['h', 'circle', { class: 'rd-focus', cx: w.b[0], cy: w.b[1], r: 14 }]]]);
}
for (const p of tg.plus) ways.push([`+|${p.side}`, 'g', { role: 'button', tabindex: 0, 'data-rd-plus': p.side, 'aria-label': `Wand dazu, ${p.side === 'left' ? 'links' : 'rechts'}${free() ? ', mit dem Pass' : ''}` }, [['h', 'circle', { class: 'rd-focus', cx: p.x, cy: p.y, r: 19 }]]]);
const act = document.activeElement, mine = act && svg._ways.contains(act) ? act : null, place0 = mine ? [...svg._ways.children].indexOf(mine) : -1;
patch(svg._draw, out); patch(svg._ways, ways);
if (mine && !mine.isConnected) { const next = svg._ways.children[Math.min(place0, svg._ways.children.length - 1)]; if (next) next.focus({ preventScroll: true }); }      // the wall got its name in the project only now
const name = roomName(), say = `${name} von oben, ${count === 1 ? '1 Wand' : `${count} Wände`}`;
if (host._say !== say) host.setAttribute('aria-label', host._say = say);
grid(v);
if (D || vD || glowWay || floorD || [...glows.values()].some(g => t < g.t0 + 200 || (t >= g.end && t <= g.end + 600) || (g.end < Infinity))) frame = requestAnimationFrame(paint);
}
let gridWas = '';
function grid(v) {
const g = [v.x, v.y, 50 * v.k, (v.k < 0.5 ? 50 : 10) * v.k].map(n1), k = g.join();
if (k === gridWas) return; gridWas = k;
['--rp-x', '--rp-y', '--rp-coarse', '--rp-fine'].forEach((n, i) => host.style.setProperty(n, `${g[i]}px`));
}
let defsWas = '';
function defs(floor) {
const a = S.pose, html = WandFloor.pattern(floor, 'rd-floor', { k: 1, x: a.x, y: a.y, turn: a.turn });
if (html !== defsWas) svg._defs.innerHTML = defsWas = html;
}
const roomOf = () => { const w = window.WandWalls && WandWalls.active(state); return w ? WandWalls.rooms(state).find(r => r.id === w.roomId) || null : null; };
const roomName = () => { const r = roomOf(); return (r && r.name) || 'Raum 1'; };
const sig = s => JSON.stringify([s.walls.map(w => [w.id, Math.round(w.len * 100), w.sure, w.hold]), s.turns.map(t => [Math.round(t.deg * 100), t.sure]), s.closed, s.first]);
function stepped() {
const end = state.history[state.history.length - 1], i = state.historyIndex, r = !!top && top.end === end && top.i !== i;
top = { end, i }; return r;
}
let stood = '';
function turned() {
const k = place().key; if (k === stood) return false;
const first = !stood; stood = k; if (first || !T) return false;
near = false; settleView('all', moves() ? MS.near : 0); return true;
}
let rest = null, dirty = null;                                                  // the last shape that is saved; a draft was drawn: whatever is saved is new to the drawing
function read(ms) {
if (!host || (pull && pull.on)) return;
turned();
const r = roomOf(), rid = r ? r.id : '', other = room !== null && room !== rid && !(room === '' && S && S.walls[0].id === HERE), undone = stepped();
if (other) { pose = undefined; close = null; near = false; typed = null; spots = new Map(); }
room = rid;
const s = sheet().draft || trial || WandForm.read(undefined, pose), first = !S || other, changed = first || !!dirty || sig(s) !== sig(S) || (s.pose && S.pose && (s.pose.x !== S.pose.x || s.pose.y !== S.pose.y || s.pose.turn !== S.pose.turn)), before = rest;
const selNow = chosen(), selNew = !sameSel(selNow, sel), modeWas = mode; mode = sheet().mode;
let glide = dirty ? dirty.ms : ms !== undefined ? ms : undone || first ? 0 : MS.shape;
if (!moves()) glide = 0;
if (changed && !first && glide === 0 && !undone && !dirty && ms !== 0) crossfade();      // "Weniger Bewegung": it fades
if (changed) setShape(s, first ? 0 : glide);
const old = sigThings.was; readThings(); sigThings.was = sigThings();
if (selNew) {
const from = sel && sel.wall; sel = selNow;
glowWay = moves() && !undone && ms !== 0 ? { t0: now(), from: sel && sel.wall !== undefined ? from : null } : null;
} else if (sel && at(sel.wall ?? sel.corner) < 0) sel = null;
if (typed && at(typed.id) < 0) typed = null;
if (!first && !changed && !selNew && modeWas === mode && old === sigThings.was && glide !== 0) { spot(); paint(); return; }
const seenOnly = !!(trial || sheet().draft);
dirty = null; if (!seenOnly) rest = S;
if (first) { near = false; settleView('all', 0); }
else if (changed || selNew) {
if (now() < quiet) wait(); else settleView(changed ? (mode === 'l' ? 'all' : '') : 'out', glide);
} else setView(base, lifted(base), glide);
spot(); paint();
if (changed && !first && !seenOnly && before && sig(before) !== sig(s)) speak(before, s);
}
let quiet = 0;
function wait() { clearTimeout(later); later = setTimeout(() => { if (pull || !host) { return; } settleView('out', moves() ? MS.near : 0); spot(); paint(); }, Math.max(0, quiet - now()) + 10); }
function speak(a, b) {
if (!live) return;
const was0 = new Map(a.walls.map(w => [idOf(w.id), w])), diff = b.walls.map((w, i) => i).filter(i => { const o = was0.get(idOf(b.walls[i].id)); return !o || Math.abs(o.len - b.walls[i].len) > 0.005 || o.sure !== b.walls[i].sure; }), s = sel && sel.wall !== undefined ? at(sel.wall) : -1;
const say = diff.includes(s) ? [s] : diff.length <= 2 ? diff : [], out = say.map(i => `${wallName(i)}, ${spoken(b.walls[i].len)}, ${b.walls[i].sure ? 'gemessen' : 'angenommen'}.`);
const c = sel && sel.corner !== undefined ? at(sel.corner) : -1, q = c >= 0 ? WandGeo.beside(b, c, 1) : -1, area = WandGeo.area(b), gap = b.closed ? WandGeo.gap(b) : 0;
if (q >= 0) out.push(`Ecke ${letter(c)} und ${letter(q)}, ${degText(b.turns[c].deg)} Grad.`);
if (area != null) out.push(`Raum ${b.walls.every(w => w.sure) ? String(Math.round(area * 10) / 10) : `etwa ${Math.round(area)}`} Quadratmeter.`);
else if (gap) out.push(`${spoken(Math.round(gap))} offen.`);
else if (a.closed && !b.closed) out.push('Der Raum ist offen.');
live.textContent = out.join(' ');
}
function crossfade() {
if (!svg || !svg.animate || !WandFeel.wanted() || document.hidden) return;
host.querySelectorAll('.rd-ghost').forEach(e => e.remove());
const g = svg._draw.cloneNode(true), s = document.createElementNS(NS, 'svg'); s.setAttribute('class', 'rd-ghost'); s.setAttribute('aria-hidden', 'true'); s.append(g); host.append(s);
s.animate([{ opacity: 1 }, { opacity: 0 }], { duration: MS.fade, easing: 'linear' }).onfinish = () => s.remove();
svg._draw.animate([{ opacity: 0 }, { opacity: 1 }], { duration: MS.fade, easing: 'linear' });
}
function limited(p, dx, dy) {
const make = t => reckon(p, dx * t, dy * t), most = window.WandPlan ? WandPlan.FREE.wallWidthCm : Infinity;
let r = make(1); if (!free()) return r;
const over = q => q.shape.walls.findIndex((w, i) => { const o = p.s.walls.find(b => b.id === w.id && b.id != null) || (p.what === 'plus' ? null : p.s.walls[i]); return w.len > Math.max(most, o ? o.len : 0) + 0.005; });
let i = over(r); if (i < 0) return r;
const held = { why: 'free', wall: r.shape.walls[i].id, index: i, letter: WandGeo.letter(r.shape, i), cm: most };
for (let t = 0.95; t > 0; t -= 0.05) { r = make(t); if (over(r) < 0) return { ...r, held: [held, ...r.held] }; }
return { ...make(0), held: [held] };
}
function reckon(p, dx, dy) {
const px = p.keys ? 0 : 1, k = p.k;
if (p.what === 'corner') return WandGeo.dragCorner(p.s, p.i, dx, dy, { snap: 11 / k, loose: 12 * px / k, ...(p.step ? { step: p.step } : {}) });
if (p.what === 'wall') return WandGeo.dragWall(p.s, p.i, dx, dy, { loose: 12 * px / k, ...(p.step ? { step: p.step } : {}) });
const a = WandGeo.addWall(p.s, p.side), left = p.side === 'left', w = a.added; if (!a.ok) return a;
const turn = s => { const e = WandGeo.points(s)[w]; return [e, [(e.x2 - e.x1) / s.walls[w].len * (left ? -1 : 1), (e.y2 - e.y1) / s.walls[w].len * (left ? -1 : 1)]]; };
let s = a.shape, [e, d] = turn(s); const o = left ? [e.x2, e.y2] : [e.x1, e.y1], tip = [p.from[0] + dx, p.from[1] + dy], along = q => (tip[0] - o[0]) * q[0] + (tip[1] - o[1]) * q[1];
if (along(d) < 0) { const n = WandGeo.setCorner(s, left ? 0 : w - 1, 'nook'); if (n.ok) { s = n.shape; [e, d] = turn(s); } }
if (left) { const q = WandGeo.points(s)[w], b = WandGeo.points(p.s)[0]; s = { ...s, pose: { ...s.pose, x: s.pose.x + b.x1 - q.x2, y: s.pose.y + b.y1 - q.y2 } }; [e, d] = turn(s); }
const want = Math.max(WandGeo.MIN_CM, Math.round(along(d) / 5) * 5) - s.walls[w].len, r = WandGeo.dragEnd(s, p.side, d[0] * want, d[1] * want), z = r.shape || s, n = z.walls.length;
const other = WandGeo.points(p.s)[left ? p.s.walls.length - 1 : 0], end = left ? [other.x2, other.y2] : [other.x1, other.y1];
const meets = n > 2 && !p.s.closed && Math.hypot(tip[0] - end[0], tip[1] - end[1]) * k < MEET_PX ? WandGeo.closeRoom(z) : null;
return { ok: true, shape: z, held: r.held || [], changed: [w], turned: [], gap: 0, added: w, meets: meets && meets.ok ? meets : null };
}
function begin(what, o) {
if (sheet().take && sheet().take() === false) return false;
if (what === 'plus' && window.WandPlan && !WandPlan.allow('walls')) return false;
const v = view(); vD = null; base = { k: v.k, x: v.x, y: v.y - lift };         // the scale stands still where it is seen
read(0); clearTimeout(later);
const s = WandForm.read(undefined, pose), i = o.id !== undefined ? s.walls.findIndex(w => idOf(w.id) === o.id) : -1;
if (o.id !== undefined && i < 0) return false;
pull = { on: true, what, s, i, k: v.k, side: o.side, corner: what === 'corner' ? i : null, changed: new Set(), turned: new Set(), held: null, r: null, x: 0, y: 0, keys: !!o.keys, step: o.step || 0, dx: 0, dy: 0 };
if (what === 'plus') { const p = WandGeo.points(s), e = o.side === 'left' ? p[0] : p[p.length - 1], q = targets(lines(seen(), v)).plus.find(q => q.side === o.side); pull.from = q ? [(q.x - v.x) / v.k, (q.y - v.y) / v.k] : o.side === 'left' ? [e.x1, e.y1] : [e.x2, e.y2]; }
host.dataset.pull = what; hover = null;
return true;
}
function go(dx, dy, x, y) {
const p = pull, cm = [dx / p.k, dy / p.k], r = limited(p, ...cm);
p.r = r; p.x = x; p.y = y; p.way = Math.hypot(dx, dy); p.meets = r.meets;
const s = r.shape || p.s, n = scene(s), h = r.held && r.held[0] ? r.held[0] : null;
if (h && !p.keys) {                                                            // it gives way by at most 8 px, and what holds it glows
const b = WandGeo.points(p.s), a = n; let away = null;
if (p.what === 'wall') { const d = dirOf(n[p.i]), N = [-d[1], d[0]], far = (dx * N[0] + dy * N[1]) - ((a[p.i].x1 - b[p.i].x1) * N[0] + (a[p.i].y1 - b[p.i].y1) * N[1]) * p.k; away = [N[0] * far, N[1] * far]; }
else if (p.what === 'corner') away = [dx - (a[p.i].x2 - b[p.i].x2) * p.k, dy - (a[p.i].y2 - b[p.i].y2) * p.k];
const m = away ? Math.hypot(...away) : 0;
if (m > 3 && moves()) { const g = GIVE_PX * (1 - Math.exp(-m / 60)) / m / p.k, by = away.map(q => q * g), q1 = WandGeo.beside(s, p.i, -1), q2 = WandGeo.beside(s, p.i, 1), add = (w, e) => { if (w) { w[`x${e}`] += by[0]; w[`y${e}`] += by[1]; } }; if (p.what === 'wall') { add(n[p.i], 1); add(n[p.i], 2); add(n[q1], 2); add(n[q2], 1); } else { add(n[p.i], 2); add(n[q2], 1); } }
}
const key = h && JSON.stringify([h.why, h.wall, h.corner, h.by && h.by.id]);
if (key !== p.heldKey) { release(); p.heldKey = key; p.held = h; if (h) lightHeld(h, s, Infinity); }
if (!S || S.walls.length !== s.walls.length) D = null;
S = s; T = n;
if (p.what === 'plus') { things.set(keyOf(s, r.added), []); pose = p.s.pose; }
p.changed = new Set(r.changed || []); p.turned = new Set(r.turned || []);
if (p.meets) p.changed = new Set([r.added]);
paint();
}
const release = () => { const t = now(); for (const g of glows.values()) if (g.end === Infinity && g.held) { g.end = Math.max(t, g.t0 + 200); } };
function let_go() {
const p = pull; pull = null; delete host.dataset.pull; release();
const r = p.r && p.r.meets ? { ...p.r.meets, held: [] } : p.r, any = r && r.ok && (p.r.added !== undefined || r.changed.length || r.turned.length);
quiet = now() + REST_MS;
dirty = { ms: p.keys || !moves() ? 0 : MS.back };                             // what is drawn is the draft: from there it glides to what counts
let n = null;
if (any) {
const was0 = pose; pose = (r.shape && r.shape.pose) || pose;
n = WandForm.apply({ ...r, held: r.held || [] });
if (!n.ok) { pose = was0; dirty = { ms: moves() ? MS.back : 0 }; }
}
read();
const R = sheet();
if (n && !n.ok) { lightHeld(n.held[0], S, 600); tell('held', n.held[0]); }
else if (n && n.text) tell('news', n);
else if (p.held) tell('held', p.held);
else if (!any && !p.keys && p.what === 'corner' && p.r && WandGeo.corner(p.s, p.i) === 'turn' && p.way > 24) {      // pulled along a measured wall: it can only turn, and somebody wanted it longer
const q = WandGeo.beside(p.s, p.i, 1), i = p.s.walls[p.i].sure ? p.i : q;
if (p.s.walls[i].sure) tell('held', { why: 'measured', wall: p.s.walls[i].id, index: i, letter: WandGeo.letter(p.s, i), cm: p.s.walls[i].len });
}
if (n && n.ok && p.what === 'plus' && n.added.length && !p.r.meets && R.choose) R.choose({ wall: n.added[0] });
if (n && n.step) WandFeel.tick();
wait();
return n;
}
const tell = (key, data) => { if (sheet().say) sheet().say(key, data); };
V.cancel = function () {
if (!pull) return false;
clearTimeout(pull.timer); pull = null; delete host.dataset.pull; release();
dirty = { ms: moves() ? MS.back : 0 }; quiet = now() + REST_MS; read(); wait();
return true;
};
const local = e => { const r = host.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
const firstTwo = () => { const [a, b] = [...fingers.values()]; return { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; };
function byHand(v) {
const f = fitted(), p = place(), b = bounds(T), k = clamp(v.k, f.k, 3 * f.k), keep = 72;
const x = clamp(v.x, p.x + keep - b.x1 * k, p.x + p.w - keep - b.x0 * k), y = clamp(v.y, p.y + keep - b.y1 * k, p.y + p.h - keep - b.y0 * k);
const was0 = near; near = true; close = null; vD = null; lift = 0; base = { k, x, y }; spot(); paint();
if (!was0) document.dispatchEvent(new CustomEvent('raum'));                    // "Ganz zeigen" stands in the lines now
}
const zoomed = (v, k, x, y) => { const f = fitted(), q = clamp(k, f.k, 3 * f.k) / v.k; return { k: v.k * q, x: x - (x - v.x) * q, y: y - (y - v.y) * q }; };
function onDown(e) {
if (e.pointerType === 'mouse' && e.button !== 0) return;
settleKeys();
const m = local(e); fingers.set(e.pointerId, m);
if (fingers.size === 2) { if (pull) V.cancel(); down = null; const v = view(); pinch = { ...firstTwo(), v }; return; }
if (fingers.size > 2) return;
down = { id: e.pointerId, x: m[0], y: m[1], t: hit(...m), v: view(), far: false };
try { host.setPointerCapture(e.pointerId); } catch (_) { /* the finger is gone already */ }
}
let next = null, asked = 0;
function onMove(e) {
const m = local(e);
if (!fingers.has(e.pointerId)) { if (e.pointerType === 'mouse') over(m); return; }
fingers.set(e.pointerId, m);
if (pinch && fingers.size >= 2) { const q = firstTwo(), k = pinch.v.k * q.d / pinch.d, z = zoomed(pinch.v, k, pinch.x, pinch.y); byHand({ k: z.k, x: z.x + q.x - pinch.x, y: z.y + q.y - pinch.y }); return; }
if (!down || down.id !== e.pointerId) return;
if (!down.far) {
if (Math.hypot(m[0] - down.x, m[1] - down.y) < PULL_PX) return;
down.far = true;
const t = down.t;
if (mode === 'l') { down.pan = false; return; }
if (t.corner !== undefined) down.ok = begin('corner', { id: t.corner }); else if (t.wall !== undefined || t.number !== undefined) down.ok = begin('wall', { id: t.wall ?? t.number }); else if (t.plus) down.ok = begin('plus', { side: t.plus }); else if (t.angle !== undefined) down.ok = begin('corner', { id: t.angle }); else { down.pan = true; down.v = view(); host.dataset.pull = 'view'; }
}
next = m;
if (!asked) asked = requestAnimationFrame(step);
}
function step() {
asked = 0; const m = next; next = null; if (!m || !down) return;
if (down.pan) byHand({ k: down.v.k, x: down.v.x + m[0] - down.x, y: down.v.y + m[1] - down.y });
else if (pull && pull.on) go(m[0] - down.x, m[1] - down.y, ...m);
}
function onUp(e) {
if (!fingers.delete(e.pointerId)) return;
if (pinch) { if (!fingers.size) { pinch = null; const f = fitted(); if (base.k < f.k * 1.02) { near = false; settleView('all', moves() ? MS.near : 0); spot(); paint(); } } down = null; return; }
if (!down || down.id !== e.pointerId) return;
if (next) { cancelAnimationFrame(asked); step(); }
const d = down; down = null;
if (d.pan) { delete host.dataset.pull; return; }
if (e.type === 'pointercancel') { V.cancel(); return; }
if (pull) { let_go(); return; }
if (!d.far) tap = { x: d.x, y: d.y, t: d.t, at: now() };
}
let tap = null, lastTap = null;
function onClick(e) {
let t = null; const q = tap; tap = null;
if (q && now() - q.at < 700) {
if (lastTap && now() - lastTap.at < WandFull.TURN_MS && Math.hypot(lastTap.x - q.x, lastTap.y - q.y) < 30) return;      // the second half of a double tap
lastTap = { x: q.x, y: q.y, at: now() }; t = q.t;
} else if (!q && e.detail === 0) { const g = e.target.closest && e.target.closest('[data-rd-wall], [data-rd-corner], [data-rd-plus]'); if (!g) return; press(g); return; }
if (t) act(t);
}
function act(t) {
const R = sheet();
if (mode === 'l') { if (R.done) R.done(); return; }
if (t.number !== undefined) R.figure && R.figure(t.number);
else if (t.angle !== undefined) (R.angle || (id => R.choose && R.choose({ corner: id })))(t.angle);
else if (t.corner !== undefined) R.choose && R.choose({ corner: t.corner });
else if (t.plus) plus(t.plus);
else if (t.wall !== undefined) { if (!(sel && sel.wall === t.wall && !['zahl', 'winkel'].includes(mode))) R.choose && R.choose({ wall: t.wall }); }
else if (R.choose) R.choose(null);
}
function plus(side) {
const R = sheet(); V.mark = null;
if (R.add) return R.add(side);                                                // the sheet knows whether there are loose walls to offer
if (R.take && R.take() === false) return null;
if (window.WandPlan && !WandPlan.allow('walls')) return null;
const n = V.apply(WandGeo.addWall(WandForm.read(undefined, pose), side));
if (!n.ok) tell('held', n.held[0]); else if (n.added.length && R.choose) R.choose({ wall: n.added[0] });
return n;
}
const TURNS = ['ew-resize', 'nwse-resize', 'ns-resize', 'nesw-resize'];
function over(m) {
const t = hit(...m), key = JSON.stringify(t);
if (hover && hover.key === key) return;
const had = hover; hover = Object.keys(t).length ? { ...t, key } : null; let c = '';
if (t.wall !== undefined) { const d = dirOf(T[t.i]), a = Math.atan2(d[0], -d[1]) * 180 / Math.PI; c = S.walls.length > 1 ? TURNS[((Math.round(a / 45) % 4) + 4) % 4] : 'pointer'; } else if (t.corner !== undefined) c = WandGeo.corner(S, t.i) === 'turn' ? 'grab' : 'move'; else if (hover) c = 'pointer';
host.style.cursor = c; if (had || hover) paint();
}
const WAYS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
function press(g) {
const d = g.dataset, R = sheet(), s = chosen();
if (d.rdPlus) {
plus(d.rdPlus);
requestAnimationFrame(() => requestAnimationFrame(() => {                    // the plus went with the end it stood on: the keyboard goes on at the new wall
const f = document.activeElement, n = host && sel && sel.wall !== undefined && [...svg._ways.children].find(q => q.dataset.rdWall === sel.wall);
if (n && (!f || f === document.body || host.contains(f))) n.focus({ preventScroll: true });
}));
return;
}
if (d.rdWall) { if (s && s.wall === d.rdWall) R.figure && R.figure(d.rdWall); else R.choose && R.choose({ wall: d.rdWall }); }
else if (s && s.corner === d.rdCorner && R.angle) R.angle(d.rdCorner); else R.choose && R.choose({ corner: d.rdCorner });
}
function onKey(e) {
if (['Shift', 'Control', 'Alt', 'Meta', 'CapsLock'].includes(e.key)) return;
if (e.altKey || e.ctrlKey || e.metaKey) { settleKeys(); return; }
const g = e.target.closest && e.target.closest('[data-rd-wall], [data-rd-corner], [data-rd-plus]'), way = WAYS[e.key], done = () => { e.preventDefault(); e.stopPropagation(); };
if (e.key === 'Escape') { done(); if (pull) V.cancel(); else if (sheet().back) sheet().back(); return; }
if (way && sel) { done(); nudge(way, e.shiftKey ? 1 : 5, e.repeat); return; }
if (way) { done(); return; }                                                   // nothing is chosen: no picture on the wall behind may move
settleKeys();
if ((e.key === 'Enter' || e.key === ' ') && g) {
done();
if (e.key === ' ' && g.dataset.rdWall && chosen() && chosen().wall === g.dataset.rdWall) return;      // the space bar only chooses
if (!e.repeat) press(g); return;
}
if ((e.key === 'Delete' || e.key === 'Backspace') && sel && sel.wall !== undefined) { done(); if (sheet().remove) sheet().remove('wall', sel.wall); }
}
function nudge(way, cm, again) {
const what = sel.corner !== undefined ? 'corner' : 'wall', id = sel.corner ?? sel.wall;
if (pull && (!pull.keys || pull.what !== what)) return;
if (!pull && !begin(what, { id, keys: true, step: cm })) return;
const p = pull; if (!p) return;
p.step = p.step ? Math.min(p.step, cm) : cm;
const had = p.r, x = p.dx, y = p.dy; p.dx += way[0] * cm; p.dy += way[1] * cm;
D = null; go(p.dx * p.k, p.dy * p.k, -999, -999);
if (p.r.held && p.r.held[0]) { const same = had && JSON.stringify(sizes(had)) === JSON.stringify(sizes(p.r)); if (same || !had) { p.dx = x; p.dy = y; } if (p.told !== p.heldKey || !again) { p.told = p.heldKey; tell('held', p.held); } p.spoken = true; }
clearTimeout(p.timer); p.timer = setTimeout(settleKeys, KEYS_MS);
}
const sizes = r => [r.shape.walls.map(w => w.len), r.shape.turns.map(t => t.deg)];
function settleKeys() { if (!pull || !pull.keys) return null; clearTimeout(pull.timer); if (pull.spoken) pull.held = null; return let_go(); }
V.settle = () => { settleKeys(); };
const shine = (key, end, held) => { const g = glows.get(key), t = now(); glows.set(key, { t0: g && t < g.end ? g.t0 : t, end, held }); };
function lightHeld(h, s, ms) {
if (!h) return;
const end = ms === Infinity ? Infinity : now() + Math.max(200, ms), id = i => (s && s.walls[i] ? idOf(s.walls[i].id) : null), add = k => shine(k, end, true);
const here = h.by && h.by.id && [...things.values()].some(l => l.some(o => o.id === h.by.id));
if (h.corner != null && id(h.corner) != null && ['angle', 'straight', 'sharp'].includes(h.why)) add(`c|${id(h.corner)}`);
else if (here) add(`t|${h.by.id}`);
else if (h.index != null) add(`w|${id(h.index)}`); else if (h.wall) add(`w|${idOf(h.wall)}`);
if (h.withIndex != null && id(h.withIndex) != null) add(`w|${id(h.withIndex)}`);
}
V.glow = function (ids, ms = 600) {
if (!host) return;
if (!ids) { const t = now(); for (const g of glows.values()) if (g.end === Infinity) g.end = t; } else for (const q of [].concat(ids)) shine(q && q.corner !== undefined ? `c|${idOf(q.corner)}` : at(q) >= 0 ? `w|${idOf(q)}` : `t|${q}`, ms === Infinity ? Infinity : now() + Math.max(200, ms));
paint();
};
V.hold = function (h) { if (!host || !h) return; lightHeld(h, S, 600); paint(); };
V.mark = null;                                                                  // 'left' | 'right': this plus glows, somebody came from the wall's edge
V.freeze = false;
Object.defineProperty(V, 'near', { get: () => near, configurable: true });
Object.defineProperty(V, 'pulling', { get: () => !!(pull && pull.on), configurable: true });
Object.defineProperty(V, 'pose', { get: () => pose, set: p => { pose = p; }, configurable: true });
const heard = () => { if (host) read(); };
let watch = null;
V.mount = function (el) {
if (el === host) return;
if (host) V.leave();
if (!el) return;
host = el; el.textContent = ''; el.setAttribute('role', 'group');
svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'rd');
svg._defs = document.createElementNS(NS, 'defs'); svg._draw = document.createElementNS(NS, 'g'); svg._ways = document.createElementNS(NS, 'g');
svg._draw.setAttribute('aria-hidden', 'true'); svg._draw.setAttribute('class', 'rd-draw'); svg._ways.setAttribute('class', 'rd-ways');
svg.append(svg._defs, svg._draw, svg._ways);
live = document.createElement('p'); live.className = 'rd-live'; live.setAttribute('aria-live', 'polite');
el.append(svg, live);
for (const [n, f, o] of LISTEN) el.addEventListener(n, f, o);
document.addEventListener('raum', heard);
if (window.visualViewport) { visualViewport.addEventListener('resize', keysSoon); visualViewport.addEventListener('scroll', keysSoon); }
document.addEventListener('focusin', keysSoon); document.addEventListener('focusout', keysSoon);
addEventListener('pagehide', V.settle); document.addEventListener('pointerdown', outsideDown, true); addEventListener('keydown', outsideKey, true);
S = T = D = vD = rest = dirty = null; pose = undefined; room = null; close = null; near = false; typed = null; cover = keyboard = null; lift = 0; sel = null; glows.clear(); spots.clear(); defsWas = gridWas = stood = ''; placed = null; top = null; hover = null; floorAt = floorOn ? 1 : 0; floorD = null; fingers.clear(); down = pinch = tap = null; pull = null;
read(0); come();
watch = new ResizeObserver(() => { if (!host || !S || (pull && !pull.keys)) return; if (turned()) { spot(); paint(); } });
watch.observe(el);
};
let soon = 0;
const keysSoon = () => { cancelAnimationFrame(soon); soon = requestAnimationFrame(() => { soon = requestAnimationFrame(keys); }); };      // home-typing.js lowers the page first
const outsideDown = e => { if (!host || host.contains(e.target)) return; settleKeys(); if (pull) { V.cancel(); down = null; } }, outsideKey = e => {      // a second finger ends a pull, wherever it goes down
if (pull && (e.key === 'Escape' || (!pull.keys && (e.metaKey || e.ctrlKey) && /^[zy]$/i.test(e.key)))) { e.preventDefault(); e.stopImmediatePropagation(); V.cancel(); down = null; return; }      // the finger is down: only this pull ends, no page goes and no step before it
if (host && (e.metaKey || e.ctrlKey || !host.contains(e.target))) settleKeys();      // a step back means the row of arrows, too
};
const onWheel = e => { if (!T || pull || mode === 'l') return; e.preventDefault(); const m = local(e), v = view(), z = zoomed(v, v.k * Math.exp(-clamp(e.deltaY * (e.deltaMode ? 16 : 1), -120, 120) * (e.ctrlKey ? 0.01 : 0.0022)), ...m), f = fitted(); if (z.k <= f.k * 1.005) { if (near) { near = false; settleView('all', moves() ? MS.near : 0); spot(); paint(); } } else byHand(z); };
const onOut = () => { if (hover) { hover = null; host.style.cursor = ''; paint(); } }, noMenu = e => { if (fingers.size) e.preventDefault(); };
const onBlur = e => { if (!host || !host.contains(e.relatedTarget)) settleKeys(); };
const LISTEN = [['pointerdown', onDown], ['pointermove', onMove], ['pointerup', onUp], ['pointercancel', onUp], ['pointerleave', onOut], ['click', onClick], ['keydown', onKey], ['wheel', onWheel, { passive: false }], ['contextmenu', noMenu], ['focusout', onBlur]];
function come() {
if (!T || !WandFeel.wanted() || document.hidden || !svg.animate) return;
svg.animate([{ opacity: 0 }, { opacity: 1 }], { duration: moves() ? 240 : MS.fade, easing: 'linear' });
if (!moves()) return;
const i = Math.max(0, at(state.activeWallId)), w = T[i], k0 = state.view.pxPerCm * state.view.zoom, b = byId('svg-wrapper').getBoundingClientRect(), h = host.getBoundingClientRect(), z = whole();
const k = clamp(k0, z.k * 0.6, z.k * 1.8), mx = b.left - h.left + state.view.panX + state.wall.width * k0 / 2, my = b.top - h.top + state.view.panY + state.wall.height * k0, v = { k, x: mx - (w.x1 + w.x2) / 2 * k, y: my - (w.y1 + w.y2) / 2 * k };
vD = { t0: now(), ms: MS.come, k: v.k - z.k, x: v.x - z.x, y: v.y - z.y }; paint();
}
V.leave = function () {
if (!host) return;
settleKeys(); if (pull) V.cancel();
const el = host, p = el.parentElement;
cancelAnimationFrame(frame); cancelAnimationFrame(asked); cancelAnimationFrame(soon); clearTimeout(later); frame = asked = 0;
if (p && svg && WandFeel.wanted() && !document.hidden && svg.animate) {
const g = document.createElement('div'), r = el.getBoundingClientRect(), q = p.getBoundingClientRect(), s = document.createElementNS(NS, 'svg');
g.className = 'rd-away'; g.setAttribute('aria-hidden', 'true'); s.append(svg._draw.cloneNode(true)); g.append(s); if (r.width) { p.append(g); g.style.cssText = `left:${r.left - q.left}px;top:${r.top - q.top}px;width:${r.width}px;height:${r.height}px`; g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: moves() ? 220 : MS.fade, easing: 'linear' }).onfinish = () => g.remove(); }
}
if (watch) watch.disconnect(); watch = null;
for (const [n, f, o] of LISTEN) el.removeEventListener(n, f, o);
document.removeEventListener('raum', heard); document.removeEventListener('focusin', keysSoon); document.removeEventListener('focusout', keysSoon);
if (window.visualViewport) { visualViewport.removeEventListener('resize', keysSoon); visualViewport.removeEventListener('scroll', keysSoon); }
removeEventListener('pagehide', V.settle); document.removeEventListener('pointerdown', outsideDown, true); removeEventListener('keydown', outsideKey, true);
el.textContent = ''; el._say = null; el.removeAttribute('role'); el.removeAttribute('aria-label'); el.style.cursor = '';
host = svg = live = null; trial = null; S = T = null; floorOn = false; floorTry = null; V.mark = null; V.freeze = false;
};
V.update = () => { if (host) read(); };
V.draw = () => { if (host) read(0); };
V.apply = function (r) {
settleKeys();
const was0 = pose; if (r && r.ok !== false && r.shape && r.shape.pose) pose = r.shape.pose;
const n = WandForm.apply(r); if (!n.ok) pose = was0; else trial = null;
read(); return n;
};
V.show = function (s) { if (!host) return; trial = s || null; if (s && s.pose) pose = s.pose; read(moves() ? MS.corner : undefined); settleView('all', moves() ? MS.corner : 0); spot(); paint(); };
V.fit = function (glide = true) { if (!host) return; near = false; close = null; settleView('all', glide && moves() ? MS.near : 0); spot(); paint(); };
V.free = function (r) {
if (!host) return;
const c = r ? { left: r.left ?? 0, top: r.top } : null; if (JSON.stringify(c) === JSON.stringify(cover)) return;
cover = c; if (!pull) { setView(base, lifted(base), moves() ? (c ? MS.shape : MS.back) : 0); spot(); paint(); }
};
V.type = function (id, text) { const t = text == null || text === '' ? null : { id: idOf(id), text: String(text) }; if (JSON.stringify(t) === JSON.stringify(typed)) return; typed = t; if (host && S) { spot(); paint(); } };
V.floor = function (on, floor) {
const was0 = floorAt; floorOn = !!on; floorTry = (floor && WandFloor.clean(floor)) || null; if (!host) return;
if (was0 !== +floorOn) { floorAt = +floorOn; floorD = moves() ? { t0: now(), from: was0 } : null; if (!moves()) crossfade(); }
paint();
};
V.noteSpot = function (w, h) {
if (!host) return null;
const r = host.getBoundingClientRect(), p = place(), s = p.strip, side = document.documentElement.dataset.handy === 'quer', head = r.top + p.y + 4;
const pages = ['blatt', 'room-page'].map(byId).filter(e => e && e.checkVisibility({ visibilityProperty: true }) && !e.closest('[aria-hidden="true"]')).map(e => e.getBoundingClientRect()).filter(q => q.height > 4 && (side || q.left < r.left + p.w - 1)), lid = Math.min(Infinity, ...pages.map(q => q.top));
let y = r.top + s.y + (side ? s.h - h - 4 : Math.max(4, (s.h - h) / 2)), x = r.left + s.x + s.w / 2, most = s.w - 16;
if (y + h > lid - 2) { y = lid - h - 8; if (y < head) { y = head; if (side) { x = r.left + p.w / 2; most = p.w - 16; } } }
return { x, y, most: Math.min(most, 420) };
};
V.small = function (roomId, w = 96, h = 58) {
const r = WandWalls.rooms(state).find(q => q.id === roomId), first = r && ((r.row && (r.row.first || r.row.wallIds[0])) || (WandWalls.wallsOf(state, r.id)[0] || {}).id), s = roomId && !r ? null : WandForm.read(first == null ? undefined : first);
if (!s) return '';
const p = WandGeo.points(s), b = bounds(p), W = b.x1 - b.x0, H = b.y1 - b.y0, k = Math.min((w - 12) / Math.max(W, 1), (h - 12) / Math.max(H, 1), 0.4), X = v => n1((w - W * k) / 2 + (v - b.x0) * k), Y = v => n1((h - H * k) / 2 + (v - b.y0) * k);
const floor = s.closed && !WandGeo.gap(s) ? `<polygon class="rd-small-floor" points="${p.map(q => `${X(q.x1)},${Y(q.y1)}`).join(' ')}"/>` : '';
return `<svg class="rd-small" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true" focusable="false">${floor}${p.map((q, i) => `<line${s.walls[i].sure ? '' : ' class="is-guess"'} x1="${X(q.x1)}" y1="${Y(q.y1)}" x2="${X(q.x2)}" y2="${Y(q.y2)}"/>`).join('')}</svg>`;
};
V._look = () => { const l = lines(seen(), view()); return { view: view(), place: place(), near, close, lift, walls: l.map((w, i) => ({ id: idOf(S.walls[i].id), a: w.a, b: w.b, L: w.L, len: w.len })), ...targets(l), spots: [...spots] }; };
V._hit = hit;
})();
