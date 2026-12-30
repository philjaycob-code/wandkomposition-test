window.WandRoomFlat = window.WandRoomFlat || {};
(function () {
const X = WandRoomFlat, I = WandRoomDraw._in, F = WandFlat, RAD = Math.PI / 180, PALE = 0.45, SLOW_MS = 8;
const GRIP = 'M-9 0h18m-15-3-3 3 3 3m12-6 3 3-3 3M0-9v18m-3-15 3-3 3 3m-6 12 3 3 3-3';
const n1 = I.n1, round = I.round, clamp = I.clamp;
let f = null, still = null, seen = null, laid = new Map(), rooms = new Map(), off = new Map(), dims = new Map(), born = new Map(), odd = [], gaps = [], sig = '', says = '';
X.reset = function () { f = still = null; laid = new Map(); rooms = new Map(); off = new Map(); dims = new Map(); born = new Map(); odd = []; gaps = []; sig = says = ''; };
function model(r, was) {
const site = WandLooseForm.read(r.id); if (!site) return null;
const by = new Map([site.main, ...site.parts].flatMap(p => p.walls.map(w => [w.id, w])));
const walls = WandLoose.lay(site).map(q => { const w = by.get(q.wallId); return { id: q.wallId, letter: q.letter, loose: q.part >= 0, x1: q.x1, y1: q.y1, x2: q.x2, y2: q.y2, len: w.len, sure: !!w.sure, things: I.thingsOf(q.wallId).out }; });
const row = walls.filter(w => !w.loose), closed = site.main.closed && !WandGeo.gap(site.main), key = JSON.stringify([r.name, closed, walls]);
if (was && was.key === key) return was;
const ring = row.map(w => [w.x1, w.y1]); if (!closed) ring.push([row[row.length - 1].x2, row[row.length - 1].y2]);
return { key, id: r.id, name: r.name, walls, row, closed, ring, at: middle(ring), paths: null };
}
const inside = (p, ring) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if (a[1] > p[1] !== b[1] > p[1] && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
const edge = (p, ring) => Math.min(...ring.map((a, i) => { const b = ring[(i + 1) % ring.length], dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy || 1, t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l, 0, 1); return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t); }));
function middle(ring) {
const n = ring.length, m = [0, 1].map(k => ring.reduce((s, p) => s + p[k] / n, 0)); if (n < 5) return m;
const x = ring.map(p => p[0]), y = ring.map(p => p[1]), x0 = Math.min(...x), x1 = Math.max(...x), y0 = Math.min(...y), y1 = Math.max(...y); let best = inside(m, ring) ? [edge(m, ring) * 1.1, m] : [-1, m];
for (let i = 1; i < 12; i++) for (let j = 1; j < 12; j++) { const p = [x0 + (x1 - x0) * i / 12, y0 + (y1 - y0) * j / 12], d = inside(p, ring) ? edge(p, ring) : -1; if (d > best[0]) best = [d, p]; }
return best[1];
}
const turnBy = (a, b) => ((a - b + 540) % 360) - 180;
function where(id, t = I.now()) {
const l = laid.get(id); if (!l) return null;
const d = off.get(id), e = d ? 1 - I.ease((t - d.t0) / d.ms) : 0;
return e > 0 ? { x: l.x + d.x * e, y: l.y + d.y * e, turn: l.turn + d.turn * e } : l;
}
const place = list => { laid = new Map(list.map(l => [l.roomId, l])); };
X.load = function (ms, first, knew) {
const was = new Map([...laid.keys()].map(id => [id, where(id)])), before = laid, now = I.now(), old = rooms, f0 = still;
f = still = WandFlatForm.read(); place(F.lay(f));
rooms = new Map(f.rooms.map(r => [r.id, model(r, old.get(r.id))]).filter(q => q[1]));
const next = JSON.stringify([f.key, [...laid.values()].map(l => [l.roomId, round(l.x), round(l.y), round(l.turn), l.host]), [...rooms.values()].map(m => m.key), f.rooms.map(r => r.place)]), changed = next !== sig; sig = next;
for (const id of born.keys()) if (!laid.has(id)) born.delete(id);
for (const id of laid.keys()) if (!born.has(id)) born.set(id, first || (!f0 && knew(id)) ? -1e9 : now);
if (changed || drawn) {                                                        // drawn: a pull or a draft showed them elsewhere, also when nothing of it was kept
off = new Map(); drawn = false;
if (ms) for (const [id, l] of laid) { const w = was.get(id); if (!w) continue; const d = { x: w.x - l.x, y: w.y - l.y, turn: turnBy(w.turn, l.turn), t0: now, ms }; if (Math.hypot(d.x, d.y) > 0.05 || Math.abs(d.turn) > 0.05) off.set(id, d); }
odd = F.mismatch(f); gaps = F.gaps(f).filter(g => g.cm >= 5);
says = !f0 ? '' : told(before, f0);
} else says = '';
return changed;
};
function told(before, f0) {
for (const r of f.rooms) {
const a = before.get(r.id), b = laid.get(r.id), o = f0.rooms.find(q => q.id === r.id); if (!a || !b || !o || a.host !== b.host || JSON.stringify(o.place) === JSON.stringify(r.place)) continue;
if (b.host && odd.some(p => p.roomId === r.id)) return '';                 // that has a message
if (Math.abs(turnBy(a.turn, b.turn)) > 0.1) return `${r.name} gedreht`;
if (b.host ? o.place.offset !== r.place.offset : o.place && Math.hypot(a.x - b.x, a.y - b.y) > 0.1) return `${r.name} verschoben`;
}
return '';
}
X.spoken = () => says;
X.fresh = id => I.now() - (born.get(id) ?? -1e9) < 200;
X.pose = id => { const l = laid.get(id); return l ? { x: l.x, y: l.y, turn: l.turn } : null; };
X.follows = function (s, from) {
if (!still || !still.rooms.some(r => r.id === I.room)) return null;
const move = WandLoose.from({ turn: 0, ...from }, { turn: 0, ...s.pose });
return F.follow(F.shaped(still, I.room, s, move), F.pin(still).flat, { roomId: I.room, move });
};
X.follow = function (r, ms = 0) {
if (!r) return null;
const was = new Map([...laid.keys()].map(id => [id, where(id)])), before = laid, t = I.now(), kept = off; drawn = true; f = r.flat; place(F.lay(f)); off = new Map();
for (const [id, l] of laid) {
const w = was.get(id), b = before.get(id); if (!w || id === I.room) continue;
const far = Math.hypot(b.x - l.x, b.y - l.y) > 0.05, long = ms || (r.apart.includes(id) || (ups.has(id) && !r.apart.includes(id)) ? 200 : 0);
if (!far && kept.has(id)) off.set(id, kept.get(id)); else if (far && long) off.set(id, { x: w.x - l.x, y: w.y - l.y, turn: turnBy(w.turn, l.turn), t0: t, ms: long });
}
ups = new Set(r.apart);
for (const m of rooms.values()) for (const w of m.walls) for (const o of w.things) if (o.kind === 'door') { const d = f.doors.find(q => q.zoneId === o.id); if (d && Math.abs(d.x - o.x) > 0.005) { o.x = d.x; m.paths = null; m.key = ''; } }      // a door nobody measured on that side
return X.pose(I.room);
};
let ups = new Set(), drawn = false;
X.doors = () => (f ? f.doors.map(d => [d.zoneId, d.x]) : []);
const goal = id => (I.flat || id === I.room ? 1 : PALE), dim = (id, t) => { const d = dims.get(id); return d ? d.to + (d.from - d.to) * (1 - clamp((t - d.t0) / d.ms, 0, 1)) : goal(id); };
X.shade = function (ms) { const t = I.now(); for (const id of laid.keys()) { const to = goal(id), d = dims.get(id); if (d && d.to === to && !(t - d.t0 >= d.ms)) continue; const from = d ? dim(id, t) : to; dims.set(id, { from, to, t0: t, ms: ms || 1 }); } dims.set('', { from: dims.has('') ? dim('', t) : I.flat ? 1 : PALE, to: I.flat ? 1 : PALE, t0: t, ms: ms || 1 }); };
X.busy = t => [...off.values()].some(d => t - d.t0 < d.ms) || [...dims.values()].some(d => d.from !== d.to && t - d.t0 < d.ms);
const segs = id => { const m = rooms.get(id), l = laid.get(id); return m && l ? m.walls.map(w => { const a = F.point(l, w.x1, w.y1), b = F.point(l, w.x2, w.y2); return { x1: a[0], y1: a[1], x2: b[0], y2: b[1], sure: w.sure, id: w.id, loose: w.loose }; }) : []; };
X.lines = () => [...laid.keys()].flatMap(segs);
X.small = () => [...laid.keys()].map(id => { const m = rooms.get(id), l = laid.get(id); return { lines: segs(id), ring: m.closed ? m.ring.map(p => F.point(l, ...p)) : null, strong: id === I.room || id === (WandWalls.active(state) || {}).roomId }; }).filter(q => q.lines.length);
const D = list => list.map(([a, b]) => `M${n1(a[0])} ${n1(a[1])}L${n1(b[0])} ${n1(b[1])}`).join('');
function paths(m, k) {
if (m.paths && m.paths.k === k) return m.paths;
const sure = [], guess = [], jamb = [], thin = [], bars = [], away = [];
for (const w of m.walls) {
const L = Math.hypot(w.x2 - w.x1, w.y2 - w.y1) || 1, d = [(w.x2 - w.x1) / L, (w.y2 - w.y1) / L], n = [-d[1], d[0]], on = (cm, px) => [(w.x1 + d[0] * cm) * k + n[0] * px, (w.y1 + d[1] * cm) * k + n[1] * px]; let from = 0;
const holes = w.things.filter(o => (o.kind === 'door' || o.kind === 'window') && o.x < w.len && o.x + o.w > 0).sort((a, b) => a.x - b.x), to = w.sure ? sure : guess;
for (const o of holes) {
if (o.x > from) to.push([on(from, 0), on(o.x, 0)]); from = Math.max(from, o.x + o.w); const a = Math.max(0, o.x), b = Math.min(w.len, o.x + o.w);
if (o.kind === 'window') thin.push([on(a, -2.2), on(b, -2.2)], [on(a, 2.2), on(b, 2.2)]); else jamb.push([on(a, -5.5), on(a, 5.5)], [on(b, -5.5), on(b, 5.5)]);
}
if (from < w.len) to.push([on(from, 0), on(w.len, 0)]);
if (L * k > 30) for (const o of w.things) if (o.kind === 'picture') (o.x + o.w > w.len + 0.05 || o.x < -0.05 ? away : bars).push([on(o.x, 8.5), on(o.x + o.w, 8.5)]);
}
const ring = m.ring.map(p => `${n1(p[0] * k)} ${n1(p[1] * k)}`).join('L');
return (m.paths = { k, floor: m.closed ? `M${ring}Z` : '', sure: D(sure), guess: D(guess), jamb: D(jamb), thin: D(thin), bars: D(bars), away: D(away), out: `M${ring}${m.closed ? 'Z' : ''}` });
}
const px = (p, v) => [p[0] * v.k + v.x, p[1] * v.k + v.y];
const ringOf = (id, v, t) => { const m = rooms.get(id), l = where(id, t); return m && l ? m.ring.map(p => px(F.point(l, ...p), v)) : []; };
const boxOf = r => ({ x0: Math.min(...r.map(p => p[0])), y0: Math.min(...r.map(p => p[1])), x1: Math.max(...r.map(p => p[0])), y1: Math.max(...r.map(p => p[1])) });
function between(l, v, t) {
const r = f.rooms.find(q => q.id === l.roomId), p = r && r.place; if (!l.host || !p) return null;
const h = rooms.get(l.host), o = rooms.get(l.roomId), A = h && h.walls.find(w => w.id === p.toWallId), B = o && o.walls.find(w => w.id === p.wallId); if (!A || !B) return null;
const H = where(l.host, t), W = where(l.roomId, t), off1 = p.offset || 0, lo = Math.max(0, A.len - off1 - B.len), hi = Math.min(A.len, A.len - off1); if (hi - lo < 1) return null;
const on = (w, at, s) => { const q = s / (w.len || 1); return px(F.point(at, w.x1 + (w.x2 - w.x1) * q, w.y1 + (w.y2 - w.y1) * q), v); };
return { p, lo, hi, host: s => on(A, H, s), own: s => on(B, W, A.len - off1 - s), doors: [...A.things.filter(q => q.kind === 'door').map(q => [q.x, q.x + q.w]), ...B.things.filter(q => q.kind === 'door').map(q => [A.len - off1 - q.x - q.w, A.len - off1 - q.x])].filter(q => q[1] > lo && q[0] < hi).sort((a, b) => a[0] - b[0]) };
}
const mid = (a, b, u = 0.5) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
X.paint = function (out, v, t) {
const hot = I.pull && I.pull.on && I.pull.by === X ? I.pull : null, sel = I.sel && I.sel.room;
const dimAll = dim('', t);
for (const l of laid.values()) {
const s = between(l, v, t); if (!s) continue;
const pieces = []; let from = s.lo; for (const [a, b] of s.doors) { if (a > from) pieces.push([from, a]); from = Math.max(from, b); } if (from < s.hi) pieces.push([from, s.hi]);
if (I.mode === 'dicke' && sel === l.roomId && !hot) out.push(I.shineLine(`gb|${l.roomId}`, [mid(s.host(s.lo), s.own(s.lo)), mid(s.host(s.hi), s.own(s.hi))], 1));
out.push([`b|${l.roomId}`, 'path', { class: 'rd-between', opacity: round(dimAll), d: pieces.map(([a, b]) => `M${[s.host(a), s.host(b), s.own(b), s.own(a)].map(p => p.map(n1).join(' ')).join('L')}Z`).join('') }]);
}
const free = I.place();
for (const id of laid.keys()) {
if (!I.flat && id === I.room) continue;
const m = rooms.get(id), l = where(id, t), g = m && paths(m, v.k); if (!m) continue;
if (!I.flat && !I.going) { const b = boxOf(ringOf(id, v, t)); if (b.x1 < free.x - 40 || b.x0 > free.x + free.w + 40 || b.y1 < free.y - 40 || b.y0 > free.y + free.h + 120) continue; }      // out of sight
const [x, y] = px([l.x, l.y], v), lit = Math.max(I.light(`r|${id}`, t), I.flat && sel === id ? 0.4 : 0, I.hover && !hot && (I.hover.room === id || I.hover.pale === id) ? 0.3 : 0);
const kids = [];
if (g.floor) kids.push(['f', 'path', { class: 'rd-floor', d: g.floor }]);
if (lit > 0.01) kids.push(['t', 'path', { class: 'rd-tint', d: g.out, opacity: round(lit) }]);
if (g.bars) kids.push(['p', 'path', { class: 'rd-bar', d: g.bars }]);
if (g.away) kids.push(['a', 'path', { class: 'rd-bar is-out', d: g.away }]);
if (g.guess) kids.push(['d', 'path', { class: 'rd-line is-guess', d: g.guess }]);
if (g.sure) kids.push(['s', 'path', { class: 'rd-line', d: g.sure }]);
if (g.jamb) kids.push(['j', 'path', { class: 'rd-jamb', d: g.jamb }]);
if (g.thin) kids.push(['w', 'path', { class: 'rd-thin', d: g.thin }]);
out.push([`r|${id}`, 'g', { class: 'rd-room', transform: `translate(${n1(x)} ${n1(y)})${Math.abs(l.turn % 360) > 0.01 ? ` rotate(${Math.round(l.turn * 100) / 100})` : ''}`, opacity: round(dim(id, t)) }, kids]);
}
if (hot && hot.stops && laid.has(hot.stops)) { const q = ringOf(hot.stops, v, t); out.push(I.shineLine('stops', [...q, q[0]], 1)); }      // the room that is in the way
if (hot && hot.at) { const s = wallPx(hot.at, v, t); if (s) out.push(I.shineLine('caught', s, 1)); }
if (I.flat && !hot) for (const q of odd) for (const z of [q.a, q.b]) { const s = doorPx(z, v, t); if (s) out.push(I.shineLine(`gd|${z}`, s, 1)); }
};
const ofWall = id => { for (const m of rooms.values()) { const w = m.walls.find(q => q.id === id); if (w) return [m, w]; } return null; };
function wallPx(id, v, t) { const q = ofWall(id), l = q && where(q[0].id, t); return l ? [px(F.point(l, q[1].x1, q[1].y1), v), px(F.point(l, q[1].x2, q[1].y2), v)] : null; }
function doorPx(zone, v, t) {
for (const m of rooms.values()) for (const w of m.walls) { const o = w.things.find(q => q.id === zone); if (o) { const s = wallPx(w.id, v, t); return [mid(...s, clamp(o.x / w.len, 0, 1)), mid(...s, clamp((o.x + o.w) / w.len, 0, 1))]; } }
return null;
}
function chord(ring, x, y) {
let l = -Infinity, r = Infinity;
ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]; if (a[1] > y === b[1] > y) return; const q = a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]); if (q <= x) l = Math.max(l, q); else r = Math.min(r, q); });
return [l, r];
}
const cut = (text, size, w) => { if (I.wide(text, size) <= w) return text; let n = text.length - 1; while (n > 1 && I.wide(`${text.slice(0, n)}…`, size) > w) n--; return `${text.slice(0, n).trimEnd()}…`; };
function nameOf(id, v, t) {
const m = rooms.get(id), l = where(id, t); if (!m || !l) return null;
const [x, y] = px(F.point(l, ...m.at), v), ring = ringOf(id, v, t), b = boxOf(ring); let [a, z] = chord(ring, x, y); if (!Number.isFinite(a) || !Number.isFinite(z)) { a = b.x0; z = b.x1; }
let w = 2 * Math.min(x - a, z - x) - 16; const size = I.wide(m.name, 15) <= w ? 15 : 12; if (size < 15) w += 8; if (z - a < 40 || b.y1 - b.y0 < 22) return null;
const c = I.wide(m.name, size) <= w ? x : (a + z) / 2, most = I.wide(m.name, size) <= w ? w : z - a - 8, text = cut(m.name, size, most);
return { x: c, y, text, size, w: I.wide(text, size), box: b };
}
const chosen = () => (I.flat && I.sel && I.sel.room !== undefined && laid.has(I.sel.room) ? I.sel.room : null);
const base = id => F.kids(f, id).length === laid.size - 1;
function gripOf(v, t) {
const id = chosen(); if (id === null || I.mode !== 'wohnung' || base(id)) return null;
const n = nameOf(id, v, t), ring = ringOf(id, v, t), b = boxOf(ring), p = I.place(); let [x, y] = px(F.point(where(id, t), ...rooms.get(id).at), v);
if (n) [x, y] = [n.x, n.y];
if (b.y1 - b.y0 >= 96 && b.x1 - b.x0 >= 60) return { id, x, y: y + 30 };
const l = laid.get(id), s = l.host && between(l, v, t); let w = [0, 1];
if (s) { const a = mid(s.host(s.lo), s.host(s.hi)), o = mid(s.own(s.lo), s.own(s.hi)); w = [o[0] - a[0], o[1] - a[1]]; }
const h = Math.abs(w[0]) > Math.abs(w[1]), first = h ? [Math.sign(w[0]), 0] : [0, Math.sign(w[1]) || 1], sides = [first, h ? [0, 1] : [1, 0], h ? [0, -1] : [-1, 0], [-first[0], -first[1]]];
const others = [...laid.keys()].filter(q => q !== id).map(q => boxOf(ringOf(q, v, t))).filter(q => Number.isFinite(q.x0)), at = d => [d[0] ? (d[0] > 0 ? b.x1 + 26 : b.x0 - 26) : (b.x0 + b.x1) / 2, d[1] ? (d[1] > 0 ? b.y1 + 26 : b.y0 - 26) : (b.y0 + b.y1) / 2];
const good = sides.map(at).find(([gx, gy]) => gx >= p.x + 20 && gx <= p.x + p.w - 20 && gy >= p.y + 20 && gy <= p.y + p.h - 20 && !others.some(q => gx > q.x0 - 17 && gx < q.x1 + 17 && gy > q.y0 - 17 && gy < q.y1 + 17));
[x, y] = good || at(first);
return { id, x: clamp(x, p.x + 25, p.x + p.w - 25), y: clamp(y, p.y + 25, p.y + p.h - 25) };
}
function thickOf(v, t, grip) {
const id = chosen(), s = id !== null && ['wohnung', 'dicke'].includes(I.mode) ? between(laid.get(id), v, t) : null; if (!s) return null;
const text = I.typed(id) || I.cmText(s.p.thick == null ? F.THICK_CM : s.p.thick), w = I.pillWide(text), words = [id, laid.get(id).host].map(q => nameOf(q, v, t)).filter(Boolean);
const out = 15 / v.k, all = s.hi - s.lo;                                       // the last two: at its end, where a door leaves no place between
for (const u of [0.2, 0.5, 0.8, 0.08, 0.92, 1 + out / all, -out / all]) {
const c = s.lo + all * u, [x, y] = mid(s.host(c), s.own(c)), far = s.doors.every(d => { const [a, b] = [mid(s.host(d[0]), s.own(d[0])), mid(s.host(d[1]), s.own(d[1]))]; return [0, 0.25, 0.5, 0.75, 1].every(q => { const m = mid(a, b, q); return Math.abs(m[0] - x) > w / 2 + 5 || Math.abs(m[1] - y) > 17; }); });
if (far && !words.some(n => Math.abs(n.x - x) < (n.w + w) / 2 + 2 && Math.abs(n.y - y) < 13 + n.size / 2) && !(grip && Math.hypot(grip.x - x, grip.y - y) < 46)) return { id, x, y, w, text, sure: !!s.p.thickSure };
}
return null;
}
const names = t => (!I.going ? 1 : I.flat ? clamp((t - I.going.t0 - I.going.ms + 120) / 120, 0, 1) : (e => Math.max(I.going.from === 'flat' ? 1 - clamp(e / 120, 0, 1) : 0, clamp((e - I.going.ms + 120) / 120, 0, 1)))(t - I.going.t0));
X.top = function (out, v, t) {
const hot = I.pull && I.pull.on ? I.pull : null, op = names(t), free = I.place(), nums = I.flat ? [] : figures(v), kids = [];
if (op <= 0) return;
for (const id of laid.keys()) {
if (!I.flat && id === I.room) continue;
const n = nameOf(id, v, t); if (!n) continue;
let y = n.y;
if (!I.flat) {
if (n.x < free.x + 20 || n.x > free.x + free.w - 20 || n.y < free.y + 12 || n.y > free.y + free.h + 40) continue;
const clash = q => nums.some(o => Math.abs(o.x - n.x) < (o.w + n.w) / 2 + 4 && Math.abs(o.y - q) < 24), tries = [0, 26, -26].map(d => n.y + d).filter(q => q > n.box.y0 + 12 && q < n.box.y1 - 12 && !clash(q)); if (!tries.length) continue; y = tries[0];
}
kids.push([`n|${id}`, 'text', { class: `rd-name${n.size < 14 ? ' is-small' : ''}`, x: n.x, y: y + (n.size < 14 ? 4 : 5), opacity: round(dim(id, t)) }, n.text]);
}
if (I.flat && !hot) {
const grip = gripOf(v, t), th = thickOf(v, t, grip), id = chosen(), pairs = new Set();
if (id !== null) for (const g of gaps) if (g.a === id || g.b === id) {
const pair = [g.a, g.b].sort().join(); if (pairs.has(pair)) continue; pairs.add(pair);
const [x, y] = px(g.at, v), text = I.cmText(Math.round(g.cm)), w = I.pillWide(text); if ([grip, th].some(q => q && Math.abs(q.x - x) < (w + (q.w || 34)) / 2 + 4 && Math.abs(q.y - y) < 32)) continue;
kids.push([`gap|${pair}`, 'text', { class: 'rd-gap', x, y: y + 4.5 }, text]);
}
if (th) kids.push(I.pill('thick', I.mode === 'dicke' ? 'is-chosen' : '', th));
if (grip) kids.push(gripAt(grip));
} else if (I.flat && hot && hot.by === X) { const g = gripOf(v, t); if (g) kids.push(gripAt(g)); }
out.push(...(op < 1 ? [['names', 'g', { opacity: round(op) }, kids]] : kids));
const b = pillBox(); if (b && !I.going) out.push(['flat', 'g', { class: `rd-flat${I.hover && I.hover.flat ? ' is-over' : ''}` }, [['r', 'rect', { x: b.x, y: b.y, width: b.w, height: b.h }], ['t', 'text', { x: b.x + b.w / 2, y: b.y + b.h / 2 + 5 }, 'Wohnung']]]);
};
const gripAt = g => ['grip', 'g', { class: 'rd-grip', transform: `translate(${n1(g.x)} ${n1(g.y)})` }, [['c', 'circle', { r: 17 }], ['p', 'path', { d: GRIP }]]];
function figures(v) { const l = I.lines(I.every(), v); return I.targets(l).nums; }
function pillBox() {
if (I.flat || I.sel || I.floorOn || I.mode !== 'raum' || (I.pull && I.pull.on) || laid.size < 2) return null;
const p = I.place(), beside = document.documentElement.dataset.handy === 'quer';
return { x: 14, y: beside ? p.y + p.h - 52 : p.strip.y + 6, w: Math.ceil(I.wide('Wohnung', 14.5, 600)) + 28, h: 44 };
}
X.onPill = (x, y) => { const b = pillBox(); return !!b && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h; };
X.peek = () => { seen = WandFlatForm.read(); };
function plusses(v) {
if (I.mode !== 'hinter' || !seen) return [];
return I.lines(I.T, v).map((w, i) => ({ ...w, name: I.wallName(i) })).filter(w => F.canBehind(seen, w.key) === null).map(w => ({ id: w.key, name: w.name, x: (w.a[0] + w.b[0]) / 2 - w.n[0] * 30, y: (w.a[1] + w.b[1]) / 2 - w.n[1] * 30 }));
}
X.over = function (out, v) {
for (const p of plusses(v)) { if (I.hover && I.hover.behind === p.id) out.push(I.shineDot(`h|${p.id}`, p.x, p.y, 0.6)); out.push([`h+|${p.id}`, 'g', { class: 'rd-plus' }, [['c', 'circle', { cx: p.x, cy: p.y, r: 14 }], ['s', 'path', { d: `M${n1(p.x - 6)} ${n1(p.y)}h12M${n1(p.x)} ${n1(p.y - 6)}v12` }]]]); }
};
X.hitBehind = (x, y, v) => { const p = plusses(v).filter(q => Math.abs(q.x - x) <= 22 && Math.abs(q.y - y) <= 22).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]; return p ? { behind: p.id } : null; };
function roomAt(x, y, v, list) {
const t = I.now(), rings = list.map(id => [id, ringOf(id, v, t)]).filter(q => q[1].length > 1), hit = rings.filter(q => inside([x, y], q[1])).pop(); if (hit) return hit[0];
const near = rings.map(([id, r]) => { const b = boxOf(r), gx = Math.max(0, 44 - (b.x1 - b.x0)) / 2, gy = Math.max(0, 44 - (b.y1 - b.y0)) / 2; return [x >= b.x0 - gx && x <= b.x1 + gx && y >= b.y0 - gy && y <= b.y1 + gy ? Math.hypot((b.x0 + b.x1) / 2 - x, (b.y0 + b.y1) / 2 - y) : Infinity, id]; }).sort((a, b) => a[0] - b[0])[0];
return near && near[0] < Infinity ? near[1] : null;
}
X.hit = function (x, y, v) {
const t = I.now(), g = gripOf(v, t), th = thickOf(v, t, g);
if (g && Math.hypot(g.x - x, g.y - y) <= 24) return { grip: g.id };
if (th && Math.abs(th.x - x) <= Math.max(22, th.w / 2) && Math.abs(th.y - y) <= 22) return { thick: th.id };
const id = roomAt(x, y, v, [...laid.keys()]); return id === null ? {} : { room: id };
};
X.under = function (x, y, v) {
if (I.floorOn || !['raum', null, undefined].includes(I.mode)) return null;
const p = I.place(); if (x < p.x || x > p.x + p.w || y < p.y) return null;
if (inside([x, y], ringOf(I.room, v, I.now()))) return null;                   // the floor of the open room itself
const id = roomAt(x, y, v, [...laid.keys()].filter(q => q !== I.room)); return id === null ? null : { pale: id };
};
X.ways = function (ways, v) {
const t = I.now(), spot = (key, x, y, r, o) => ways.push([key, 'g', { role: 'button', tabindex: 0, ...o }, [['h', 'circle', { class: 'rd-focus', cx: x, cy: y, r }]]]), area = (key, id, o) => ways.push([key, 'g', { role: 'button', tabindex: 0, ...o }, [['h', 'polygon', { class: 'rd-focus is-area', points: ringOf(id, v, t).map(p => p.map(n1).join(',')).join(' ') }]]]);
const nameAt = id => (rooms.get(id) || {}).name || '';
if (I.flat) {
const g = gripOf(v, t), th = thickOf(v, t, g);
for (const [id, l] of laid) {
const m = rooms.get(id), n = m.walls.length;
area(`r|${id}`, id, { 'data-rd-room': id, 'aria-pressed': String(chosen() === id), 'aria-label': `${m.name}, ${n === 1 ? '1 Wand' : `${n} Wände`}, ${l.host ? `liegt an ${nameAt(l.host)}` : 'frei'}${odd.some(p => p.roomId === id) ? ', Türen passen nicht zusammen' : ''}` });
if (th && th.id === id) spot('thick', th.x, th.y, 18, { 'data-rd-thick': id, 'aria-label': `Dicke der Wand zu ${nameAt(l.host)}, ${I.spoken(f.rooms.find(r => r.id === id).place.thick)}, ${th.sure ? 'gemessen' : 'angenommen'}` });
}
return;
}
if (I.mode === 'hinter') { for (const p of plusses(v)) spot(`h|${p.id}`, p.x, p.y, 19, { 'data-rd-behind': p.id, 'aria-label': `Raum hinter ${p.name}` }); return; }
if (I.mode === 'verb' || I.floorOn) return;
for (const id of laid.keys()) if (id !== I.room) area(`p|${id}`, id, { 'data-rd-pale': id, 'aria-label': `${nameAt(id)} öffnen` });
const b = pillBox(); if (b) ways.push(['flat', 'g', { role: 'button', tabindex: 0, 'data-rd-flat': '1', 'aria-label': 'Wohnung' }, [['h', 'rect', { class: 'rd-focus is-box', x: b.x, y: b.y, width: b.w, height: b.h }]]]);
};
X.wants = function (v) { const id = I.sel && I.sel.room, l = id !== undefined && laid.get(id), s = l && I.mode === 'dicke' && between(l, v, Infinity); if (!s) return null; const y = mid(s.host((s.lo + s.hi) / 2), s.own((s.lo + s.hi) / 2))[1]; return [y - 24, y + 24]; };
X.begin = function (what, o) {
if (!f || !laid.has(o.id)) return null;
return { id: o.id, f: WandFlatForm.read(), was: undefined, at: null, stops: null, slow: false, skipped: false, cm: 0, host: laid.get(o.id).host };
};
function reckon(p, dx, dy) {
const t = I.now(), r = p.keys && p.slides ? F.slide(p.f, p.id, p.cm) : F.move(p.f, p.id, dx / p.k, dy / p.k, p.keys ? 0.01 : 1 / p.k, p.was);
p.slow = I.now() - t > SLOW_MS; p.skipped = false;
if (!r.ok) return r;
p.r = r; p.was = r.place === undefined ? p.was : r.place; p.at = p.keys ? null : r.at || null; p.stops = r.held && r.held[0] && r.held[0].why === 'space' ? r.held[0].room : null;
f = r.flat; place(F.lay(f)); off = new Map();
return r;
}
X.go = function (p, dx, dy) {
p.x = dx; p.y = dy;
if (p.slow) { p.slow = false; p.skipped = true; return 'later'; }              // the last one took longer than half a frame: this frame rests, the way from the start is always whole
reckon(p, dx, dy); I.paint(); return undefined;
};
X.up = function (p) {
const R = I.sheet(), say = (key, n) => { if (R.say) R.say(key, n); };
if (p.skipped) reckon(p, p.x, p.y);
const r = p.r, held = r && r.held && r.held[0];
if (!r || !r.rooms.length) { if (held && !p.keys) say('no', { ok: false, held: [held], text: F.say(held) }); return null; }
const n = WandFlatForm.apply(r); if (!n.ok) { say('no', n); return n; }
const l = laid.get(p.id), host = l && l.host, text = n.mismatch.some(q => q.roomId === p.id) ? 'Die Türen passen nicht zusammen.' : host && host !== p.host ? `Liegt jetzt an ${rooms.get(host).name}.` : !host && p.host ? 'Getrennt.' : held && !p.keys ? F.say(held) : '';
if (text) say('done', { ...n, text });
else I.say(`${(rooms.get(p.id) || {}).name || ''} verschoben`);
return n;
};
X.nudge = function (way, cm, end, pull) {
const id = chosen(); if (id === null || I.mode !== 'wohnung' || base(id)) return null;
const step = cm === 1 ? 1 : 10, l = laid.get(id); let along = 0;
if (l.host) { const s = wallPx(f.rooms.find(r => r.id === id).place.toWallId, { k: 1, x: 0, y: 0 }, Infinity), d = [s[1][0] - s[0][0], s[1][1] - s[0][1]], k = Math.abs(d[0]) >= Math.abs(d[1]) ? 0 : 1; if (!way[k]) return null; along = way[k] * d[k] > 0 ? -1 : 1; }      // cm > 0 goes to the left end of the wall it lies at
if (pull && pull.id !== id) { WandRoomDraw.settle(); pull = null; }
if (!pull && !I.begin('room', { id, keys: true })) return null;
const p = I.pull; if (!p) return null;
p.slides = !!l.host; const was = [p.dx, p.dy, p.cm]; p.cm += along * step; if (!l.host) { p.dx += way[0] * step; p.dy += way[1] * step; }
const r = reckon(p, p.dx * p.k, p.dy * p.k), held = r.held && r.held[0]; if (held) [p.dx, p.dy, p.cm] = was;
I.paint();
return held ? { held, text: F.say(held) } : {};
};
X.look = v => { const t = I.now(), g = gripOf(v, t); return { grip: g, thick: thickOf(v, t, g), pill: pillBox(), behind: plusses(v), names: [...laid.keys()].map(id => ({ id, ...(nameOf(id, v, t) || {}) })), rooms: [...laid.values()].map(l => ({ id: l.roomId, x: l.x, y: l.y, turn: l.turn, host: l.host, ring: ringOf(l.roomId, v, t) })), odd, gaps }; };
})();
