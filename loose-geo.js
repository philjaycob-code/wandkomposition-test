(function (root) {
const WandLoose = root.WandLoose = root.WandLoose || {};
const RAD = Math.PI / 180;
WandLoose.AWAY_CM = 95;                    // so far out a wall goes when it is taken off: its signs do not touch the others
WandLoose.GAP_CM = 60;                     // free floor beside everything, for a wall nobody has placed
WandLoose.MOST = 7;                        // walls of a part: eight in a room, and one of them is the anchor
const _parts = room => (Array.isArray(room.loose) ? room.loose : []);
WandLoose.anchor = function (room, walls) {
if (room.row) return room.row.first;
const tied = new Set(_parts(room).flatMap(p => p.wallIds)), own = walls.filter(w => !tied.has(w.id));
return (own.find(w => !w.place) || own[0] || walls[0] || { id: null }).id;
};
WandLoose.any = function (room, walls) {
const a = WandLoose.anchor(room, walls), row = room.row ? room.row.wallIds : [a];
return _parts(room).length > 0 || walls.some(w => !row.includes(w.id) && !!(w.place || w.letter));
};
const LETTERS = 'ABCDEFGH';
WandLoose.nextLetter = walls => (walls.some(w => w.letter) ? [...LETTERS].find(l => !walls.some(w => w.letter === l)) || null : null);
WandLoose.cleanRoom = function (room, walls, len, live = false) {
const byId = new Map(walls.map(w => [w.id, w])), taken = new Set(room.row ? room.row.wallIds : []), parts = [];
for (const p of _parts(room)) {
if (!p || typeof p !== 'object' || !Array.isArray(p.wallIds)) continue;
const ids = p.wallIds.map(String), q = root.WandRoom.sanitizeRow({ wallIds: ids, corners: p.corners, angleSure: p.angleSure, first: ids[0] }, walls.map(w => w.id).filter(id => !taken.has(id)));
if (!q) continue;
const n = Math.min(q.wallIds.length, WandLoose.MOST), wallIds = q.wallIds.slice(0, n);
wallIds.forEach(id => taken.add(id));
parts.push({ wallIds, corners: q.corners.slice(0, n - 1), angleSure: q.angleSure.slice(0, n - 1) });
}
if (parts.length && !room.row && walls.every(w => taken.has(w.id))) { const p = parts.shift(); room.row = root.WandRoom.sanitizeRow({ ...p, closed: false, closing: 90, lines: [], first: p.wallIds[0] }, p.wallIds); }
room.loose = parts;
for (const w of walls) if ((room.row && room.row.wallIds.includes(w.id)) || parts.some(p => p.wallIds.indexOf(w.id) > 0)) w.place = null;
for (const p of parts) if (!byId.get(p.wallIds[0]).place) byId.get(p.wallIds[0]).place = WandLoose.beside(_spots(room, walls, len));
if (!WandLoose.any(room, walls)) {
const a = live && room.row && room.row.wallIds.find(id => byId.get(id).letter === 'A');
if (a) room.row.first = a;
for (const w of walls) w.letter = null;
return room;
}
const seen = new Set();
for (const w of walls) if (typeof w.letter === 'string' && w.letter.length === 1 && LETTERS.includes(w.letter) && !seen.has(w.letter)) seen.add(w.letter); else w.letter = null;
const row = room.row ? root.WandRoom.order({ walls, rooms: [room], activeWallId: null }, room.row.first) : [WandLoose.anchor(room, walls)];
for (const id of new Set([...row, ...parts.flatMap(p => p.wallIds), ...walls.map(w => w.id)])) {
const w = byId.get(id), l = w && !w.letter && [...LETTERS].find(q => !seen.has(q));
if (l) { w.letter = l; seen.add(l); }
}
return room;
};
function _spots(room, walls, len) {
const G = root.WandGeo, w = ids => ids.map(id => len(walls.find(q => q.id === id))), at = id => (walls.find(q => q.id === id) || {}).place, row = room.row, out = [];
out.push(...G.points(G.shape(row ? { walls: w(row.wallIds), turns: [...row.corners, row.closing], closed: row.closed, first: row.wallIds.indexOf(row.first) } : { walls: w([WandLoose.anchor(room, walls)]) })));
for (const p of _parts(room)) if (at(p.wallIds[0])) out.push(...G.points(G.shape({ walls: w(p.wallIds), turns: p.corners, pose: at(p.wallIds[0]) })));
for (const q of walls) if (q.place && !(row && row.wallIds.includes(q.id)) && !_parts(room).some(p => p.wallIds.includes(q.id))) out.push(...G.points(G.shape({ walls: w([q.id]), pose: q.place })));
return out;
}
WandLoose.beside = spots => ({ x: Math.round((Math.max(...spots.flatMap(p => [p.x1, p.x2])) + WandLoose.GAP_CM) * 100) / 100, y: Math.round(Math.min(...spots.flatMap(p => [p.y1, p.y2])) * 100) / 100 + 0, turn: 0 });
const G = () => root.WandGeo, r2 = v => Math.round(v * 100) / 100 + 0, mod = (i, n) => ((i % n) + n) % n, norm = deg => mod(deg + 180, 360) - 180;
const FREE = w => !w.sure && !w.hold && !w.used;                           // its length may follow
const _pose = p => ({ x: r2(p.x1), y: r2(p.y1), turn: mod(r2(p.turn), 360) });
const _shape = (walls, turns, first, pose) => G().shape({ walls: walls.map(w => ({ ...w })), turns: turns.map(t => ({ ...t })), first, pose });
const SQUARE = () => ({ deg: 90, sure: false });
WandLoose.add = (p, q) => { const c = Math.cos(p.turn * RAD), s = Math.sin(p.turn * RAD); return { x: r2(p.x + q.x * c - q.y * s), y: r2(p.y + q.x * s + q.y * c), turn: mod(r2(p.turn + q.turn), 360) }; };
WandLoose.from = (p, q) => WandLoose.add(_inv(p), q);
const _inv = p => { const c = Math.cos(p.turn * RAD), s = Math.sin(p.turn * RAD); return { x: -(p.x * c + p.y * s), y: p.x * s - p.y * c, turn: -p.turn }; };
const _all = site => [site.main, ...site.parts];
const _find = (site, id) => { const l = _all(site), c = l.findIndex(q => q.walls.some(w => w.id === id)); return c < 0 ? null : { c, chain: l[c], i: l[c].walls.findIndex(w => w.id === id) }; };
const _at = (chain, e) => { const p = G().points(chain); return e.side === 'left' ? [p[0].x1, p[0].y1] : [p[p.length - 1].x2, p[p.length - 1].y2]; };
const _ends = chain => (chain.closed ? [] : [{ wallId: chain.walls[0].id, side: 'left' }, { wallId: chain.walls[chain.walls.length - 1].id, side: 'right' }]);
const _is = (chain, e) => _ends(chain).some(q => q.wallId === e.wallId && q.side === e.side);
WandLoose.letters = function (site) {
const out = { ...site.letters }, free = () => [...LETTERS].find(l => !Object.values(out).includes(l)) || '';
for (const id of [...G().order(site.main).map(i => site.main.walls[i].id), ...site.parts.flatMap(p => p.walls.map(w => w.id))]) if (!out[id]) out[id] = free();
return out;
};
WandLoose.lay = function (site) {
const l = WandLoose.letters(site);
return _all(site).flatMap((q, c) => G().points(q).map((p, i) => ({ wallId: q.walls[i].id, letter: l[q.walls[i].id], ...p, turn: mod(p.turn, 360), part: c - 1 })));
};
WandLoose.freeEnds = function (site) {
const l = WandLoose.letters(site);
return _all(site).flatMap((q, c) => _ends(q).map(e => { const [x, y] = _at(q, e); return { ...e, letter: l[e.wallId], part: c - 1, x, y, both: q.walls.length === 1 }; }));
};
const _no = (site, held) => ({ ok: false, site, held: [held], move: { x: 0, y: 0, turn: 0 }, turned: [], stretched: null, closed: false, relettered: [] });
const _why = (site, why, id, more = {}) => ({ why, wall: id, letter: WandLoose.letters(site)[id] || '', ...more });
function _done(was, main, parts, more = {}) {
const old = WandLoose.letters(was), a = main.walls.findIndex(w => old[w.id] === 'A'), move = { x: 0, y: 0, turn: 0 };
if (a >= 0 && a !== main.first) main = _first(main, a);
let at = main.pose;
if (Math.abs(at.x) > 0.004 || Math.abs(at.y) > 0.004 || Math.abs(norm(at.turn)) > 0.004) { Object.assign(move, { x: r2(at.x), y: r2(at.y), turn: mod(r2(at.turn), 360) }); const back = _inv(at); parts = parts.map(p => ({ ...p, pose: WandLoose.add(back, p.pose) })); }
main = { ...main, pose: { x: 0, y: 0, turn: 0 } };
const site = { ...was, main, parts, letters: {} };
if (parts.length) site.letters = Object.fromEntries(_all(site).flatMap(q => q.walls.map(w => [w.id, old[w.id]])).filter(([, l]) => l));
const now = WandLoose.letters(site), named = q => ({ ...q, walls: q.walls.map(({ letter, ...w }) => (site.letters[w.id] ? { ...w, letter: site.letters[w.id] } : w)) });
site.main = named(site.main); site.parts = site.parts.map(named);
return { ok: true, site, held: [], move, turned: [], stretched: null, closed: false, ...more, relettered: Object.keys(now).filter(id => (old[id] || '') !== now[id]).map(id => ({ wallId: id, from: old[id] || '', to: now[id] })) };
}
const _first = (s, i) => ({ ...s, first: i, pose: { ..._raw(G().points(s)[i]) } });
const _raw = p => ({ x: p.x1, y: p.y1, turn: p.turn });
WandLoose.free = function (site, id) {
const f = _find(site, id); if (!f) return _no(site, { why: 'stale' });
const { c, chain, i } = f, n = chain.walls.length;
if (n < 2) return _no(site, _why(site, 'only', id));
if (site.busy && site.busy[id]) return _no(site, _why(site, 'room', id, { name: site.busy[id] }));
const cut = _out(site, f); if (!cut) { const b = Object.keys(site.busy)[0]; return _no(site, _why(site, 'room', b, { name: site.busy[b] })); }
const p = G().points(chain)[i], t = p.turn * RAD, loose = _shape([chain.walls[i]], [], 0, { x: r2(p.x1 + Math.sin(t) * WandLoose.AWAY_CM), y: r2(p.y1 - Math.cos(t) * WandLoose.AWAY_CM), turn: mod(r2(p.turn), 360) });
return _done(site, cut.main, [...cut.parts, loose]);
};
function _out(site, { c, chain, i }) {
const p = G().points(chain), n = chain.walls.length, W = chain.walls, T = chain.turns, run = (from, len, first = 0) => { const k = Array.from({ length: len }, (_, q) => mod(from + q, n)); return { ..._shape(k.map(q => W[q]), k.map((q, j) => (j < len - 1 ? T[q] : SQUARE())), first, _pose(p[k[first]])), ids: k }; };
const keep = s => { const { ids, ...o } = s; return o; };
if (!c && chain.closed) { const off = mod(chain.first - i - 1, n), first = off < n - 1 ? off : 0; return { main: _raws(keep(run(i + 1, n - 1, first)), p[mod(i + 1 + first, n)]), parts: site.parts }; }
const L = i, R = n - 1 - i, others = site.parts.filter(q => q !== chain);
if (c) return { main: site.main, parts: [...others, ...(L ? [keep(run(0, L))] : []), ...(R ? [keep(run(i + 1, R))] : [])] };
if (!L && !R) return null;
const busy = k => W.slice(k ? i + 1 : 0, k ? n : i).some(w => site.busy && site.busy[w.id]);
let right = !L || (R > 0 && chain.first >= i);
if (L && R) { if (busy(0) && busy(1)) return null; if (busy(right ? 0 : 1)) right = !right; }
const a = right ? Math.max(0, chain.first - i - 1) : chain.first < i ? chain.first : i - 1, main = right ? run(i + 1, R, a) : run(0, L, a);
return { main: _raws(keep(main), p[right ? i + 1 + a : a]), parts: [...others, ...(L && R ? [keep(right ? run(0, L) : run(i + 1, R))] : [])] };
}
const _raws = (s, p) => ({ ...s, pose: _raw(p) });
WandLoose.drop = function (site, id) {
const f = _find(site, id); if (!f) return _no(site, { why: 'stale' });
if (f.chain.walls.length > 1) { const cut = _out(site, f); return cut ? _done(site, cut.main, cut.parts) : _no(site, _why(site, 'room', id, { name: site.busy[Object.keys(site.busy)[0]] })); }
if (f.c) return _done(site, site.main, site.parts.filter(q => q !== f.chain));
if (!site.parts.length) return _no(site, _why(site, 'only', id));
const [main, ...parts] = site.parts;                                        // the anchor goes: the next part stands still
return _done(site, main, parts);
};
function _loose(site, id) {
const f = _find(site, id);
return !f || (!f.c && (f.chain.walls.length > 1 || !site.parts.length)) ? null : f;
}
const _put = (site, f, chain, more) => (f.c ? _done(site, site.main, site.parts.map(q => (q === f.chain ? chain : q)), more) : _done(site, chain, site.parts, more));
const _posed = (chain, pose) => ({ ...chain, pose: { x: r2(pose.x), y: r2(pose.y), turn: mod(r2(pose.turn), 360) } });
const _spin = (chain, deg, [x, y]) => { const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD), p = chain.pose, a = p.x - x, b = p.y - y; return _posed(chain, { x: x + a * c - b * s, y: y + a * s + b * c, turn: p.turn + deg }); };
const _middle = chain => { const a = _at(chain, { side: 'left' }), b = _at(chain, { side: 'right' }); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
WandLoose.move = function (site, id, dx, dy, { step = 5, cm = 0 } = {}) {
const f = _loose(site, id); if (!f) return _no(site, _why(site, 'joined', id));
const m = cm ? WandLoose.magnet(site, id, cm, { dx, dy }) : null, d = m ? [m.dx, m.dy] : [Math.round(dx / step) * step, Math.round(dy / step) * step];
return _put(site, f, _posed(f.chain, { ...f.chain.pose, x: f.chain.pose.x + d[0], y: f.chain.pose.y + d[1] }), { caught: m && { side: m.side, target: m.target } });
};
WandLoose.turn = function (site, id, deg) {
const f = _loose(site, id); if (!f) return _no(site, _why(site, 'joined', id));
return _put(site, f, _spin(f.chain, deg, _middle(f.chain)));
};
WandLoose.pullEnd = function (site, id, side, dx, dy, { cm = 0 } = {}) {
const f = _loose(site, id); if (!f) return _no(site, _why(site, 'joined', id));
const T = f.chain, o = _at(T, { side: side === 'left' ? 'right' : 'left' }), e = _at(T, { side }), q = [e[0] + dx, e[1] + dy], w = T.walls[0], bend = T.walls.length === 1 && FREE(w), far = Math.hypot(e[0] - o[0], e[1] - o[1]);
const near = cm ? WandLoose.freeEnds(site).filter(t => t.part !== f.c - 1).map(t => ({ t, d: Math.hypot(t.x - q[0], t.y - q[1]), l: Math.hypot(t.x - o[0], t.y - o[1]) })).filter(t => t.d < cm && (bend ? t.l >= G().MIN_CM && t.l <= G().MAX_CM : Math.abs(t.l - far) < 5) && (T.walls.length === 1 || t.t.side !== side)).sort((a, b) => a.d - b.d)[0] : null;
const to = near ? [near.t.x, near.t.y] : q; let a = Math.atan2(to[1] - o[1], to[0] - o[0]) / RAD;
if (!near && Math.hypot(to[0] - o[0], to[1] - o[1]) < 1) return _put(site, f, T);
if (!near) { const s = Math.round(a / 90) * 90; if (Math.abs(norm(a - s)) < 8) a = s; }
let chain = _spin(T, norm(a - Math.atan2(e[1] - o[1], e[0] - o[0]) / RAD), o), stretched = null;
if (bend) {
const len = near ? (Math.abs(near.l - w.len) <= 0.5 ? w.len : r2(near.l)) : Math.min(G().MAX_CM, Math.max(G().MIN_CM, Math.round(Math.hypot(to[0] - o[0], to[1] - o[1]) / 5) * 5));
if (Math.abs(len - w.len) > 0.004) { stretched = { wallId: id, from: w.len, to: len }; chain = { ...chain, walls: [{ ...w, len }] }; if (side === 'left') { const t = chain.pose.turn * RAD; chain = _posed(chain, { x: o[0] - Math.cos(t) * len, y: o[1] - Math.sin(t) * len, turn: chain.pose.turn }); } }
}
return _put(site, f, chain, { stretched, caught: near ? { side, target: { wallId: near.t.wallId, side: near.t.side } } : null });
};
WandLoose.ends = function (site, id) {
const f = _loose(site, id); if (!f) return [];
return WandLoose.freeEnds(site).filter(t => t.part !== f.c - 1).map(t => ({ wallId: t.wallId, side: t.side, letter: t.letter, both: t.both, x: t.x, y: t.y, end: t.side === 'left' ? 'right' : 'left' }))
.filter(t => WandLoose.join(site, id, t.end, t, { by: 'button' }).ok);
};
WandLoose.magnet = function (site, id, cm, { dx = 0, dy = 0 } = {}) {
const f = _loose(site, id); if (!f) return null;
const list = [];
for (const e of _ends(f.chain)) { const [x, y] = _at(f.chain, e); for (const t of WandLoose.freeEnds(site)) if (t.part !== f.c - 1 && (f.chain.walls.length === 1 || t.side !== e.side)) { const d = Math.hypot(t.x - x - dx, t.y - y - dy); if (d < cm) list.push({ side: e.side, target: { wallId: t.wallId, side: t.side }, cm: r2(d), dx: r2(t.x - x), dy: r2(t.y - y) }); } }
return list.sort((a, b) => a.cm - b.cm).find(m => WandLoose.join(site, id, m.side, m.target).ok) || null;
};
WandLoose.join = function (site, id, side, target, { by = 'finger' } = {}) {
let f = _loose(site, id), z = _find(site, target.wallId);
if (!f && z && z.c && _find(site, id)) { const own = _find(site, id), e = _ends(own.chain).find(q => q.side === side && q.wallId === id); if (!e) return _no(site, _why(site, 'taken', id)); return WandLoose.join(site, target.wallId, target.side, e, { by }); }      // told from the row: the loose one comes
if (!f || !z) return _no(site, f || z ? _why(site, 'joined', id) : { why: 'stale' });
if (f.chain === z.chain || !_is(z.chain, target) || !_is({ ...f.chain, closed: false }, { wallId: f.chain.walls[side === 'left' ? 0 : f.chain.walls.length - 1].id, side })) return _no(site, _why(site, 'taken', target.wallId));
let T = f.chain, Z = z.chain; const single = T.walls.length === 1, before = T.pose.turn;
if (side === target.side) {
if (!single) return Z.walls.length === 1 && (z.c || site.parts.length) ? WandLoose.join(site, target.wallId, target.side, { wallId: T.walls[side === 'left' ? 0 : T.walls.length - 1].id, side }, { by }) : _no(site, _why(site, 'sides', id));
T = _spin(T, 180, _middle(T)); side = side === 'left' ? 'right' : 'left';
}
const n = Z.walls.length + T.walls.length, right = side === 'left', zp = G().points(Z), tp = G().points(T);      // right: T goes on at the right end of Z
if (n > G().MAX_WALLS) return _no(site, _why(site, 'full', id));
let deg = 90;
if (by !== 'button') { const d = right ? tp[0].turn - zp[zp.length - 1].turn : zp[0].turn - tp[tp.length - 1].turn; deg = r2(180 - norm(d)); for (const s of [90, 270]) if (Math.abs(deg - s) < 8) deg = s; }
const walls = right ? [...Z.walls, ...T.walls] : [...T.walls, ...Z.walls], cut = (q, m) => q.turns.slice(0, m), at = right ? Z.walls.length : 0;      // at: where a single T stands in it
const make = (d, len, last) => { const A = right ? Z : T, B = right ? T : Z, turns = [...cut(A, A.walls.length - 1), { deg: d, sure: false }, ...cut(B, B.walls.length - 1), last || SQUARE()]; return _shape(walls.map((w, k) => (single && k === at && len ? { ...w, len } : w)), turns, right ? Z.first : Z.first + T.walls.length, Z.pose); };
let done = null, stretched = null;
if (single && !z.c && n > 2) {
const g = right ? [zp[zp.length - 1].x2, zp[zp.length - 1].y2] : [zp[0].x1, zp[0].y1], o = right ? [zp[0].x1, zp[0].y1] : [zp[zp.length - 1].x2, zp[zp.length - 1].y2], d = Math.hypot(o[0] - g[0], o[1] - g[1]), w = T.walls[0];
const a = Math.atan2(o[1] - g[1], o[0] - g[0]) / RAD + (right ? 0 : 180), bridge = r2(180 - norm(right ? a - zp[zp.length - 1].turn : zp[0].turn - a));
if ((by === 'button' || Math.abs(norm(a - (right ? zp[zp.length - 1].turn + 180 - deg : zp[0].turn - 180 + deg))) < 0.3 / RAD) && d >= G().MIN_CM && d <= G().MAX_CM) {
if (FREE(w) && Math.abs(d - w.len) < 40) {
const len = Math.abs(d - w.len) <= 0.5 ? w.len : r2(d), s = _shut(make(bridge, len)); if (s) { done = s; if (Math.abs(len - w.len) > 0.004) stretched = { wallId: w.id, from: w.len, to: len }; }
} else if (!FREE(w) && Math.abs(d - w.len) <= G().GIVE_CM) done = _shut(make(bridge));
}
} else if (!z.c && n > 2 && !single) done = _shut(make(deg));
const closed = !!done; if (!done) { if (!G().angleOk(deg)) return _no(site, _why(site, 'angle', id, { deg })); done = make(deg); }
const x = G().crossing(done); if (x && !G().crossing(Z)) return _no(site, _why(site, 'crosses', done.walls[x[0]].id, { with: done.walls[x[1]].id }));
const k = done.walls.findIndex(w => w.id === T.walls[0].id), turned = single && Math.abs(norm(G().points(done)[k].turn - before)) > 90 ? [T.walls[0].id] : [], more = { turned, stretched, closed };
if (z.c) { const p = G().points(done)[0]; done = { ...done, first: 0, pose: _pose(p) }; }
const rest = site.parts.filter(q => q !== f.chain && q !== z.chain);
if (!f.c) return _done(site, done, rest, more);                              // the anchor itself was joined to a part: together they are the row
return z.c ? _done(site, site.main, [...rest, done], more) : _done(site, done, rest, more);
};
function _shut(open) {
const stiff = { ...open, closed: true, walls: open.walls.map(w => ({ ...w, sure: true })) };
if (Math.hypot(...[0, 1].map(k => G().ends(open).from[k] - G().ends(open).to[k])) > G().GIVE_CM + 0.005) return null;
let s = G().shape(stiff);
if (Math.abs(s.turns.reduce((q, t) => q + 180 - t.deg, 0) - 360) > 0.2 || !s.turns.every(t => G().angleOk(t.deg))) return null;      // once around, the room inside
if (G().ends(s).cm > G().CLOSED_CM / 2) { const f = G().fit(s); if (!f.ok || f.gap || f.shape.walls.some((w, i) => Math.abs(w.len - open.walls[i].len) > 0.004) || !f.shape.turns.every((t, i) => G().angleOk(t.deg) && (!open.turns[i].sure || Math.abs(t.deg - open.turns[i].deg) < 0.05))) return null; s = f.shape; }
return { ...s, walls: open.walls.map(w => ({ ...w })) };
}
WandLoose.say = function (h) {
if (!h) return '';
switch (h.why) {
case 'only':    return 'Diese Wand steht schon allein.';
case 'room':    return `Hier liegt ${h.name} an. Trenn zuerst die Räume.`;
case 'joined':  return 'Diese Wand ist verbunden. Trenn sie zuerst ab.';
case 'taken':   return 'Hier ist kein freies Ende.';
case 'sides':   return 'Nimm das andere Ende.';
case 'angle':   return h.deg > 150 && h.deg < 210 ? 'Dreh die Wand zuerst etwas.' : 'So wird die Ecke zu spitz.';
case 'crosses': return 'Wände können sich nicht kreuzen.';
case 'stale':   return 'Der Raum hat sich inzwischen geändert.';
default:        return G().say(h);
}
};
if (typeof module !== 'undefined' && module.exports) module.exports = WandLoose;
})(typeof window !== 'undefined' ? window : globalThis);
