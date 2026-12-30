(function (root) {
const F = root.WandFlat = root.WandFlat || {}, G = () => root.WandGeo, RAD = Math.PI / 180;
F.THICK_CM = 15; F.THICK_MIN = 3; F.THICK_MAX = 100;
F.COMMON_CM = 60;                          // two walls lie at each other from this much on
F.DEPTH_CM = 300; F.ASIDE_CM = 100; F.APART_CM = 70;
F.FIT_CM = 2;                              // doors nearer than this are one door
const r2 = v => Math.round(v * 100) / 100 + 0, deg = t => r2(((t % 360) + 360) % 360) % 360, near = (a, b) => Math.abs(a - b) < 0.0051;
const dir = t => [Math.cos(t * RAD), Math.sin(t * RAD)], out = t => [Math.sin(t * RAD), -Math.cos(t * RAD)];
const _copy = f => ({ ...f, rooms: f.rooms.map(r => ({ ...r })), doors: f.doors.map(d => ({ ...d })), walls: { ...f.walls } });
const _room = (f, id) => f.rooms.find(r => r.id === id);
const _len = (f, id) => f.walls[id].len;
function _links(f) {
const by = new Map(), used = new Set(), out = new Map();
for (const r of f.rooms) r.shape.walls.forEach((w, i) => by.set(w.id, { room: r, i }));
for (const r of f.rooms) {
const p = r.place, a = p && p.toWallId != null && by.get(p.wallId), b = a && by.get(p.toWallId);
if (!a || !b || a.room !== r || b.room === r || used.has(p.wallId) || used.has(p.toWallId)) continue;
let up = b.room, ring = false;
for (let n = 0; up && n <= f.rooms.length; n++) { if (up === r) { ring = true; break; } up = out.has(up.id) ? out.get(up.id).host : null; }
if (ring) continue;
used.add(p.wallId); used.add(p.toWallId);
out.set(r.id, { room: r, host: b.room, own: a.i, at: b.i, place: p });
}
return out;
}
F.kids = function (f, roomId, links = _links(f)) {
const own = [...links.values()].filter(l => l.host.id === roomId).map(l => l.room.id);
return own.flatMap(id => [id, ...F.kids(f, id, links)]);
};
F.shared = function (f, wallId) {
for (const l of _links(f).values()) if (l.place.wallId === wallId || l.place.toWallId === wallId) return { roomId: l.room.id, toRoomId: l.host.id, ...l.place };
return null;
};
F.behind = function (host, hostLen, offset, thick) {
const d = dir(host.turn), o = out(host.turn), k = hostLen - offset;
return { x: host.x + d[0] * k + o[0] * thick, y: host.y + d[1] * k + o[1] * thick, turn: host.turn + 180 };
};
F.across = (hostLen, offset, x, width) => r2(hostLen - offset - x - width);
const _put = (s, x, y) => { const d = dir(s.turn); return [s.x + d[0] * x - d[1] * y, s.y + d[1] * x + d[0] * y]; };
F.point = (laid, x, y) => _put(laid, x, y);
const _pts = r => G().points(r.shape);
const _wallAt = (s, p) => { const a = _put(s, p.x1, p.y1), b = _put(s, p.x2, p.y2); return { x1: a[0], y1: a[1], x2: b[0], y2: b[1], turn: s.turn + p.turn }; };
function _from(at, p) { const turn = at.turn - p.turn, q = _put({ x: 0, y: 0, turn }, p.x1, p.y1); return { x: at.x - q[0], y: at.y - q[1], turn }; }
const _ends = l => [...l.walls.flatMap(w => [[w.x1, w.y1], [w.x2, w.y2]]), ...(l.more || [])];
const _box = list => { const p = list.flatMap(_ends); return p.length ? { x: Math.min(...p.map(q => q[0])), y: Math.min(...p.map(q => q[1])), right: Math.max(...p.map(q => q[0])), bottom: Math.max(...p.map(q => q[1])) } : null; };
F.lay = function (f) {
const links = _links(f), done = new Map(), pts = new Map(f.rooms.map(r => [r.id, _pts(r)]));
const set = (r, s, drawn) => {
const o = { roomId: r.id, x: s.x, y: s.y, turn: deg(s.turn), walls: pts.get(r.id).map((p, i) => ({ wallId: r.shape.walls[i].id, letter: r.shape.walls[i].letter || G().letter(r.shape, i), ..._wallAt(s, p) })), more: (r.more || []).map(p => _put(s, p[0], p[1])), closed: r.shape.closed, host: links.has(r.id) ? links.get(r.id).host.id : null, drawn };
done.set(r.id, o);
const all = [o];
for (const l of links.values()) if (l.host === r) {
const w = o.walls[l.at], b = F.behind({ x: w.x1, y: w.y1, turn: w.turn }, r.shape.walls[l.at].len, l.place.offset || 0, l.place.thick == null ? F.THICK_CM : l.place.thick);
all.push(...set(l.room, _from(b, pts.get(l.room.id)[l.own]), drawn));
}
return all;
};
const roots = f.rooms.filter(r => !links.has(r.id)), placed = r => r.place && r.place.toWallId == null && Number.isFinite(r.place.x);
for (const r of roots) if (placed(r)) set(r, { turn: 0, ...r.place }, false);
for (const r of roots) if (!placed(r)) {
const all = _box([...done.values()]), group = set(r, { x: 0, y: 0, turn: 0 }, true);
if (!all) continue;
const b = _box(group);
group.forEach(o => done.delete(o.roomId));
set(r, { x: r2(all.right + F.ASIDE_CM - b.x), y: r2(all.y - b.y), turn: 0 }, true);
}
return f.rooms.map(r => { const o = done.get(r.id); return o.turn < 0 ? { ...o, turn: o.turn + 360 } : o; });
};
const _line = l => (l.closed ? l.walls.map(w => [w.x1, w.y1]) : [...l.walls.map(w => [w.x1, w.y1]), [l.walls[l.walls.length - 1].x2, l.walls[l.walls.length - 1].y2]]);
const _less = (p, k) => { const m = [0, 1].map(i => p.reduce((s, q) => s + q[i] / p.length, 0)); return p.map(q => [q[0] + (m[0] - q[0]) * k, q[1] + (m[1] - q[1]) * k]); };
const _inside = (p, ring) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if (a[1] > p[1] !== b[1] > p[1] && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
const _cut = (a, b, c, d) => { const cr = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return cr(a, b, c) * cr(a, b, d) < 0 && cr(c, d, a) * cr(c, d, b) < 0; };
const _over = (a, b) => _apart(_range(_line(a)), _range(_line(b))) ? false : _cross(_less(_line(a), 0.03), a, _less(_line(b), 0.028), b);
const _range = p => [Math.min(...p.map(v => v[0])), Math.min(...p.map(v => v[1])), Math.max(...p.map(v => v[0])), Math.max(...p.map(v => v[1]))];
const _apart = (a, b, x = 0, y = 0) => a[2] + x <= b[0] || b[2] <= a[0] + x || a[3] + y <= b[1] || b[3] <= a[1] + y;
function _cross(p, a, q, b) {
const edges = (l, closed) => l.slice(0, closed ? l.length : -1).map((v, i) => [v, l[(i + 1) % l.length]]);
return edges(p, a.closed).some(e => edges(q, b.closed).some(g => _cut(...e, ...g))) || (b.closed && p.some(v => _inside(v, q))) || (a.closed && q.some(v => _inside(v, p)));
}
const _pairsOver = (laid, ids) => laid.flatMap((a, i) => laid.slice(i + 1).filter(b => (!ids || ids.has(a.roomId) !== ids.has(b.roomId)) && _over(a, b)).map(b => `${a.roomId}|${b.roomId}`));
F.overlaps = f => _pairsOver(F.lay(f)).map(s => s.split('|'));
function _hits(was, now, ids) {
const set = new Set(ids), old = new Set(_pairsOver(F.lay(was), set)), hit = _pairsOver(F.lay(now), set).find(s => !old.has(s));
if (!hit) return null;
const id = hit.split('|').find(q => !set.has(q));
return { why: 'space', room: id, name: (_room(now, id) || {}).name || '' };
}
function _glide(s, roomId, l, ids) {
const mine = new Set(ids), old = new Set(_pairsOver(F.lay(s), mine)), laid = F.lay(_placed(s, roomId, _spot(l))), pairs = [];
const of = laid.map(o => { const p = _line(o); return { o, p: _less(p, 0.03), q: _less(p, 0.028), box: _range(p) }; });
of.forEach((a, i) => of.slice(i + 1).forEach(b => { if (mine.has(a.o.roomId) !== mine.has(b.o.roomId) && !old.has(`${a.o.roomId}|${b.o.roomId}`)) pairs.push([a, b, mine.has(a.o.roomId) ? 1 : -1]); }));      // the first one is moved, or the second the other way
return (x, y) => pairs.some(([a, b, d]) => !_apart(a.box, b.box, x * d, y * d) && _cross(a.p.map(v => [v[0] + x * d, v[1] + y * d]), a.o, b.q, b.o));
}
F.gaps = function (f, upTo = 60) {
const laid = F.lay(f), links = _links(f), out1 = [];
laid.forEach((a, i) => laid.slice(i + 1).forEach(b => {
if (!a.closed || !b.closed) return;
for (const v of a.walls) for (const w of b.walls) {
if ([a, b].some(r => { const l = links.get(r.roomId); return l && [v.wallId, w.wallId].every(id => id === l.place.wallId || id === l.place.toWallId); })) continue;
const c = _face(v, w);
if (c && c.away > -0.5 && c.away <= upTo && c.common > 5) out1.push({ a: a.roomId, b: b.roomId, wallA: v.wallId, wallB: w.wallId, cm: r2(Math.max(0, c.away)), at: _put({ x: v.x1, y: v.y1, turn: v.turn }, (c.from + c.to) / 2, -c.away / 2) });
}
}));
return out1.sort((p, q) => p.cm - q.cm);
};
function _face(v, w) {
const L = Math.hypot(v.x2 - v.x1, v.y2 - v.y1), l = Math.hypot(w.x2 - w.x1, w.y2 - w.y1), d = dir(v.turn), e = dir(w.turn), o = out(v.turn);
if (d[0] * e[0] + d[1] * e[1] > -0.999) return null;
const offset = (v.x2 - w.x1) * d[0] + (v.y2 - w.y1) * d[1], from = Math.max(0, L - offset - l), to = Math.min(L, L - offset);
return { away: (w.x1 - v.x2) * o[0] + (w.y1 - v.y2) * o[1], offset, common: to - from, from, to };
}
F.doorSure = d => !(d.twinId != null && d.twinX != null && Math.abs(d.x - d.twinX) < 0.0051 && !d.right && !d.told);
function _pairs(f, links = _links(f)) {
const list = [];
for (const l of links.values()) {
const L = _len(f, l.place.toWallId), own = f.doors.filter(d => d.wallId === l.place.wallId), host = f.doors.filter(d => d.wallId === l.place.toWallId), used = new Set(), offset = l.place.offset || 0;
const add = (a, b, offered) => { used.add(a.zoneId); used.add(b.zoneId); list.push({ a: a.zoneId, b: b.zoneId, roomId: l.room.id, off: r2(L - offset - b.x - b.width / 2 - a.x - a.width / 2), measuredA: F.doorSure(a), measuredB: F.doorSure(b), offered }); };
const free = d => !used.has(d.zoneId), says = (a, b) => a.twinId === b.zoneId;
for (const both of [true, false]) for (const a of own.filter(free)) { const b = host.filter(free).find(q => (both ? says(a, q) && says(q, a) : says(a, q) || says(q, a))); if (b) add(a, b, false); }
const l1 = _len(f, l.place.wallId), from = Math.max(0, L - offset - l1), to = Math.min(L, L - offset), here = x => x >= from && x <= to;
const off = (a, b) => Math.abs(L - offset - b.x - b.width / 2 - a.x - a.width / 2), open = [];
for (const a of own.filter(free)) for (const b of host.filter(free)) if (here(b.x + b.width / 2) && here(L - offset - a.x - a.width / 2)) open.push([a, b]);
for (const [a, b] of open.sort((p, q) => off(...p) - off(...q))) if (free(a) && free(b)) add(a, b, true);
}
return list;
}
F.pairs = (f, roomId) => _pairs(f).filter(p => !roomId || p.roomId === roomId);
F.mismatch = f => _pairs(f).filter(p => Math.abs(p.off) > F.FIT_CM);
function _blocked(f, wallId, box, self) {
const w = f.walls[wallId], hit = (f.things[wallId] || []).find(t => !self.includes(t.id) && Math.min(t.x + t.width, box.x + box.width) - Math.max(t.x, box.x) > 0.05 && Math.min(t.y + t.height, box.y + box.height) - Math.max(t.y, box.y) > 0.05);
if (box.x < -0.005 || box.x + box.width > w.len + 0.005 || box.y < -0.05) return { why: 'nofit', wall: wallId };
if (w.wall && w.wall.slope && root.WandZones && root.WandZones.sides && root.WandZones.sides(box, w.wall).top < -0.05) return { why: 'nofit', wall: wallId };
return hit ? { why: 'thing', wall: wallId, by: { kind: hit.kind, name: hit.name, id: hit.id, idea: hit.idea || null } } : null;
}
function _twins(f) {
const at = new Map(f.doors.map(d => [d.zoneId, d])), links = _links(f);
for (const d of f.doors) if (d.twinX != null && F.doorSure(d)) d.twinX = null;      // moved, typed or confirmed: measured from now on, also when it comes back to that figure
for (const p of _pairs(f, links)) {
if (p.offered) continue;
const a = at.get(p.a), b = at.get(p.b), l = links.get(p.roomId), L = _len(f, l.place.toWallId), go = d => !F.doorSure(d) && !d.nailed;
const d = go(a) ? a : go(b) ? b : null, o = d === a ? b : a;                      // nobody measured either: the one at the neighbour's wall leads
if (!d) continue;
const x = F.across(L, l.place.offset || 0, o.x + (o.width - d.width) / 2, d.width);
if (near(x, d.x) || _blocked(f, d.wallId, { ...d, x }, [d.zoneId, o.zoneId])) continue;
d.x = d.twinX = x;
}
}
const _no = (f, ...held) => ({ ok: false, key: f.key, flat: f, held, rooms: [], doors: [], mismatch: [] });
function _done(was, now, held = [], more = {}) {
_twins(now);
const old = new Map(was.doors.map(d => [d.zoneId, d])), diff = (a, b) => !a || ['x', 'width', 'height', 'twinId', 'twinX'].some(k => (a[k] == null ? null : a[k]) !== (b[k] == null ? null : b[k]));
return { ok: true, key: was.key, flat: now, held: held.filter(Boolean), rooms: now.rooms.filter(r => { const o = _room(was, r.id); return !o || JSON.stringify(o.place) !== JSON.stringify(r.place); }).map(r => r.id), doors: now.doors.filter(d => diff(old.get(d.zoneId), d)).map(d => d.zoneId), mismatch: F.mismatch(now), ...more };
}
const _spot = l => ({ x: r2(l.x), y: r2(l.y), turn: deg(l.turn) });
function _start(f) {
const o = _copy(f), links = _links(f), laid = F.lay(f);
o.rooms.forEach((r, i) => { if (!links.has(r.id) && !(r.place && r.place.toWallId == null && Number.isFinite(r.place.x))) r.place = _spot(laid[i]); });
return o;
}
F.pin = f => _done(f, _start(f));
const _group = (f, id) => [id, ...F.kids(f, id)];
const _at = (f, id) => F.lay(f).find(l => l.roomId === id);
function _rect(f, len) {
const ids = [0, 1, 2, 3].map(i => `+${i}`), lens = [len, F.DEPTH_CM, len, F.DEPTH_CM];
f.rooms.push({ id: '+', name: '', shape: G().shape({ walls: ids.map((id, i) => ({ id, len: lens[i] })), closed: true }), place: null, more: [] });
ids.forEach((id, i) => { f.walls[id] = { len: lens[i], roomId: '+', wall: null }; });
return ids;
}
const _full = f => (f.rooms.length >= f.max.rooms ? { why: 'rooms' } : Object.keys(f.walls).length + 4 > f.max.walls ? { why: 'walls', max: f.max.walls } : null);
F.canBehind = function (f, wallId) {
const r = f.rooms.find(q => q.shape.walls.some(w => w.id === wallId)), s = F.shared(f, wallId);
if (!r || !r.shape.closed) return { why: 'open' };
if (s) { const id = s.wallId === wallId ? s.toRoomId : s.roomId; return { why: 'taken', room: id, name: (_room(f, id) || {}).name || '' }; }
return _full(f);
};
F.fresh = function (f, toWallId, thick = F.THICK_CM) {
const no = F.canBehind(f, toWallId); if (no) return _no(f, no);
const s = _start(f), len = _len(f, toWallId), [A] = _rect(s, len);
_room(s, '+').place = { wallId: A, toWallId, offset: 0, thick, thickSure: false };
const hit = _hits(_start(f), s, ['+']); if (hit) return _no(f, hit);
for (const d of s.doors.filter(q => q.wallId === toWallId)) _mirror(s, d, A);
return _done(f, s);
};
function _mirror(f, d, wallId) {
const link = F.shared(f, wallId), x = F.across(_len(f, link.toWallId), link.offset, d.x, d.width);
if (x < -0.005 || x + d.width > _len(f, wallId) + 0.005) return null;
const n = { zoneId: `+${d.zoneId}`, copyOf: d.zoneId, wallId, x, y: d.y, width: d.width, height: d.height, twinId: d.zoneId, twinX: x, right: false, told: false, nailed: false };
d.twinId = n.zoneId; d.twinX = null; f.doors.push(n);                                // what is there already counts as measured: the new side follows it
return n;
}
F.aside = function (f, len = 400) {
const no = _full(f) || (typeof len === 'number' && len >= G().MIN_CM && len <= G().MAX_CM ? null : { why: 'rigid' }); if (no) return _no(f, no);
const s = _start(f), b = _box(F.lay(s)); _rect(s, len);
_room(s, '+').place = b ? { x: r2(b.right + F.ASIDE_CM), y: r2(b.y), turn: 0 } : { x: 0, y: 0, turn: 0 };
return _done(f, s);
};
function _catches(s, roomId, spot, limit, zero, start) {
const t = _copy(s), r = _room(t, roomId); r.place = _spot(spot);
const links = _links(s), mine = new Set(_group(s, roomId)), taken = new Set([...links.values()].filter(l => l.room.id !== roomId).flatMap(l => [l.place.wallId, l.place.toWallId])), laid = F.lay(t), me = laid.find(l => l.roomId === roomId), old = start && start.toWallId != null ? start : null, list = [];
for (const w of me.walls) if (!taken.has(w.wallId)) for (const h of laid) if (!mine.has(h.roomId)) for (const v of h.walls) {
const same = !!old && old.toWallId === v.wallId && old.wallId === w.wallId;
if (taken.has(v.wallId) || (!h.closed && !same)) continue;      // an open room holds the one that lies there, it catches no other
const c = _face(v, w); if (!c) continue;
const thick = old && old.toWallId === v.wallId ? old.thick : F.THICK_CM, e = Math.abs(c.away - thick);
if (e > limit(v.wallId, w.wallId) + 1e-6) continue;
const by = same ? Math.round((c.offset - old.offset) / 5) * 5 : 0;
let offset = same ? r2(old.offset + by) : Math.round(c.offset / 5) * 5;
if (Math.abs(c.offset) < zero && !(same && !by)) offset = 0;
const L = Math.hypot(v.x2 - v.x1, v.y2 - v.y1), l = Math.hypot(w.x2 - w.x1, w.y2 - w.y1);
if (Math.min(L, L - offset) - Math.max(0, L - offset - l) < F.COMMON_CM) continue;
list.push({ e, slip: Math.abs(offset - c.offset), place: { wallId: w.wallId, toWallId: v.wallId, offset: offset + 0, thick, thickSure: !!old && old.toWallId === v.wallId && !!old.thickSure } });
}
return list.sort((a, b) => a.e - b.e || a.slip - b.slip).map(q => q.place);
}
const _placed = (s, id, place) => { const t = _copy(s); _room(t, id).place = place; return t; };
F.magnet = function (f, roomId, dx, dy, k = 1, was) {
const s = _start(f), l = _at(s, roomId), place = _room(s, roomId).place, on = was === undefined ? (place.toWallId != null ? place : null) : was;
const list = _catches(s, roomId, { x: l.x + dx, y: l.y + dy, turn: l.turn }, (to, own) => (on && on.toWallId === to && on.wallId === own ? 48 : 24) * k, 8 * k, place);
return list.find(p => !_hits(s, _placed(s, roomId, p), _group(s, roomId))) || null;
};
F.move = function (f, roomId, dx, dy, k = 1, was) {
const s = _start(f), r = _room(s, roomId); if (!r) return _no(f, { why: 'stale' });
const p = F.magnet(f, roomId, dx, dy, k, was);
if (p) return _done(f, _placed(s, roomId, p), [], { place: p, at: p.toWallId });
const l = _at(s, roomId), ids = _group(s, roomId), to = (x, y) => _placed(s, roomId, _spot({ x: l.x + x, y: l.y + y, turn: l.turn })), hit = _hits(s, to(dx, dy), ids);
if (!hit) { const t = to(dx, dy); return _done(f, t, [], { place: _room(t, roomId).place, at: null }); }
const over = _glide(s, roomId, l, ids), free = (x0, y0, x1, y1) => { const n = Math.min(80, Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 5))); let best = [x0, y0]; for (let i = n - 1; i >= 1; i--) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; if (!over(x, y)) { best = [x, y]; break; } } return best; };
const stop = free(0, 0, dx, dy), full = (x, y) => (!over(x, y) ? [x, y] : free(...stop, x, y)), a = full(dx, stop[1]), b = full(stop[0], dy), left = q => Math.hypot(q[0] - dx, q[1] - dy), end = left(a) < left(b) ? a : b, t = to(...end);
if (r.place.toWallId != null && !end[0] && !end[1]) return _done(f, s, [hit], { place: r.place, at: r.place.toWallId });      // it did not get away from its wall
return _done(f, t, [hit], { place: _room(t, roomId).place, at: null });
};
F.letGo = function (f, roomId) {
const s = _start(f), link = _links(s).get(roomId); if (!link) return _no(f, { why: 'loose' });
const all = F.lay(s), l = all.find(q => q.roomId === roomId), o = out(all.find(q => q.roomId === link.host.id).walls[link.at].turn), ids = _group(s, roomId), had = _pairs(s).some(p => p.roomId === roomId && !p.offered);
for (let cm = F.APART_CM; cm <= F.APART_CM + 400; cm += 20) { const t = _placed(s, roomId, _spot({ x: l.x + o[0] * cm, y: l.y + o[1] * cm, turn: l.turn })); if (!_hits(s, t, ids)) return _done(f, t, [], { bothDoors: had }); }
return _done(f, _besides(s, roomId, l), [], { bothDoors: had, placed: true });
};
function _besides(s, roomId, l) {
const ids = new Set(_group(s, roomId)), t = _placed(s, roomId, _spot(l)), laid = F.lay(t), b = _box(laid.filter(q => !ids.has(q.roomId))), g = _box(laid.filter(q => ids.has(q.roomId)));
return b ? _placed(s, roomId, _spot({ x: l.x + b.right + 60 - g.x, y: l.y, turn: l.turn })) : t;
}
F.slide = function (f, roomId, cm) {
const s = _start(f), link = _links(s).get(roomId); if (!link) return _no(f, { why: 'loose' });
const L = _len(s, link.place.toWallId), l = _len(s, link.place.wallId), common = o => Math.min(L, L - o) - Math.max(0, L - o - l), to = r2(link.place.offset + cm);
if (common(to) < F.COMMON_CM - 0.005 && common(to) < common(link.place.offset)) return _no(f, { why: 'edge' });
const t = _placed(s, roomId, { ...link.place, offset: to }), hit = _hits(s, t, _group(s, roomId));
return hit ? _no(f, hit) : _done(f, t);
};
F.turn90 = function (f, roomId) {
const s = _start(f), r = _room(s, roomId), link = _links(s).get(roomId); if (!r) return _no(f, { why: 'stale' });
if (link) return _no(f, { why: 'docked', room: link.host.id, name: link.host.name });
const p = { ...r.place, turn: deg((r.place.turn || 0) + 90) }, t = _placed(s, roomId, p);
return _hits(s, t, _group(s, roomId)) ? _done(f, _besides(s, roomId, p), [], { placed: true }) : _done(f, t);
};
function _beside(s, roomId) {
const taken = new Set([..._links(s).values()].flatMap(l => [l.place.wallId, l.place.toWallId])), mine = new Set(_group(s, roomId)), laid = F.lay(s), me = laid.find(l => l.roomId === roomId), list = [];
for (const w of me.walls) if (!taken.has(w.wallId)) for (const h of laid) if (!mine.has(h.roomId) && h.closed) for (const v of h.walls) {
const c = !taken.has(v.wallId) && _face(v, w); if (!c) continue;
const L = _len(s, v.wallId), l = _len(s, w.wallId), offset = r2(Math.min(Math.max(c.offset, Math.min(0, L - l)), Math.max(0, L - l)));
if (Math.min(L, l) >= F.COMMON_CM) list.push({ far: Math.hypot(c.away - F.THICK_CM, offset - c.offset), place: { wallId: w.wallId, toWallId: v.wallId, offset: offset + 0, thick: F.THICK_CM, thickSure: false } });
}
return list.sort((a, b) => a.far - b.far).map(q => q.place);
}
F.nearer = function (f, roomId) {
const s = _start(f), r = _room(s, roomId); if (!r) return _no(f, { why: 'stale' });
if (_links(s).has(roomId)) return _no(f, { why: 'docked' });
const list = [..._catches(s, roomId, _at(s, roomId), () => 1600, 8, null), ..._beside(s, roomId)], p = list.find(q => !_hits(s, _placed(s, roomId, q), _group(s, roomId)));
return p ? _done(f, _placed(s, roomId, p), [], { place: p, at: p.toWallId }) : _no(f, { why: list.length ? 'space' : 'none' });
};
F.thickness = function (f, roomId, cm, sure = true) {
const s = _start(f), link = _links(s).get(roomId), v = Math.round(Number(cm) * 10) / 10; if (!link) return _no(f, { why: 'loose' });
if (!(v >= F.THICK_MIN && v <= F.THICK_MAX)) return _no(f, { why: 'thick' });
const t = _placed(s, roomId, { ...link.place, thick: v, thickSure: !!sure }), hit = _hits(s, t, _group(s, roomId));
return hit && !sure ? _no(f, hit) : _done(f, t, [hit]);
};
F.release = function (f, what) {
const s = _start(f), laid = F.lay(s);
for (const l of _links(s).values()) if (what.roomId != null ? l.host.id === what.roomId : l.place.toWallId === what.wallId || l.place.wallId === what.wallId) _room(s, l.room.id).place = _spot(laid.find(q => q.roomId === l.room.id));
return _done(f, s);
};
const _size = v => typeof v === 'number' && v >= 0.5 && v <= 10000;
F.doorPlace = function (f, wallId, width = 80, height = 200, zoneId) {
const s = _start(f), p = F.shared(s, wallId); if (!p) return _no(f, { why: 'alone' });
const over = p.wallId === wallId ? p.toWallId : p.wallId, L = _len(s, p.toWallId), old = zoneId != null ? s.doors.find(d => d.zoneId === zoneId && d.wallId === wallId) : null;
if (zoneId != null && !old) return _no(f, { why: 'stale' });
if (old) ({ width, height } = old);
if (!_size(width) || !_size(height)) return _no(f, { why: 'nofit', wall: wallId });
const from = Math.max(0, L - p.offset - _len(s, p.wallId)), to = Math.min(L, L - p.offset), H = id => (s.walls[id].wall ? s.walls[id].wall.height : height), up = old ? H(wallId) - old.y - old.height : 0;
if (!old && to - from < width) return _no(f, { why: 'nofit', wall: wallId });
const mid = Math.round(Math.max(from, Math.min(to - width, (from + to - width) / 2))), xHost = mid < from || mid + width > to ? r2((from + to - width) / 2) : mid;
const x = old ? old.x : wallId === p.toWallId ? xHost : F.across(L, p.offset, xHost, width), x2 = F.across(L, p.offset, x, width);
const box = (id, q) => ({ x: q, y: H(id) - up - height, width, height }), self = old ? [old.zoneId] : [], no = old ? null : _blocked(s, wallId, box(wallId, x), self);
if (no) return _no(f, no);
if (_pairs(s).some(q => !q.offered && old && (q.a === old.zoneId || q.b === old.zoneId))) return _no(f, { why: 'twin' });
const bad = _blocked(s, over, box(over, x2), []), a = '+here', b = '+there';
if (!old) s.doors.push({ zoneId: a, wallId, ...box(wallId, x), twinId: bad ? null : b, twinX: bad ? null : x, right: false, told: false, nailed: false });
else if (bad) return _no(f, bad);
else { old.twinId = b; old.twinX = null; }
if (!bad) s.doors.push({ zoneId: b, ...(old ? { copyOf: old.zoneId } : {}), wallId: over, ...box(over, x2), twinId: old ? old.zoneId : a, twinX: x2, right: false, told: false, nailed: false });
const other = s.rooms.find(r => r.id === (p.wallId === wallId ? p.toRoomId : p.roomId));
return _done(f, s, [bad], { here: { x }, there: bad ? null : { x: x2 }, other: { room: other.id, name: other.name }, ...(bad ? { why: bad.why, by: bad.by || null } : {}) });
};
const _twin = (f, zoneId) => { const p = _pairs(f).find(q => !q.offered && (q.a === zoneId || q.b === zoneId)); return p ? f.doors.find(d => d.zoneId === (p.a === zoneId ? p.b : p.a)) : null; };
F.twin = (f, zoneId) => { const d = _twin(f, zoneId); return d ? d.zoneId : null; };
F.doorSize = function (f, zoneId, width, height) {
const s = _start(f), d = s.doors.find(q => q.zoneId === zoneId); if (!d) return _no(f, { why: 'stale' });
if (d.nailed) return _no(f, { why: 'nailed', wall: d.wallId });
const o = _twin(s, zoneId), size = q => { const w = width == null ? q.width : width, h = height == null ? q.height : height; return { x: q.right ? r2(q.x + q.width - w) : q.x, y: q.y + q.height - h, width: w, height: h }; };
if (![width, height].every(v => v == null || _size(v))) return _no(f, { why: 'nofit', wall: d.wallId });
let other = null;
if (o) {
const to = size(o), p = F.shared(s, o.wallId);
if (!F.doorSure(o)) { const me = size(d); to.x = F.across(_len(s, p.toWallId), p.offset, me.x, me.width); }
other = o.nailed ? { why: 'nailed', wall: o.wallId } : _blocked(s, o.wallId, to, [o.zoneId, d.zoneId]);
if (!other) { const free = !F.doorSure(o); Object.assign(o, to); if (free) o.twinX = to.x; }
}
const free = !F.doorSure(d); Object.assign(d, size(d)); if (free) d.twinX = d.x;
return _done(f, s, [other], { other: o ? { zoneId: o.zoneId, ok: !other, held: other } : null });
};
F.doorDelete = function (f, zoneId) {
const s = _start(f), d = s.doors.find(q => q.zoneId === zoneId); if (!d) return _no(f, { why: 'stale' });
if (d.nailed) return _no(f, { why: 'nailed', wall: d.wallId });
const o = _twin(s, zoneId), gone = [zoneId, ...(o && !o.nailed ? [o.zoneId] : [])];
s.doors = s.doors.filter(q => !gone.includes(q.zoneId));
if (o && o.nailed) { o.twinId = null; o.twinX = null; }
return _done(f, s, [], { gone, other: o ? { zoneId: o.zoneId, ok: !o.nailed, held: o.nailed ? { why: 'nailed', wall: o.wallId } : null } : null });
};
F.setDoorSure = function (f, zoneId, on = true) {
const s = _start(f), d = s.doors.find(q => q.zoneId === zoneId); if (!d) return _no(f, { why: 'stale' });
if (on) d.twinX = null; else { if (!_twin(s, zoneId)) return _no(f, { why: 'alone' }); if (d.right || d.told) return _no(f, { why: 'told', wall: d.wallId }); d.twinX = d.x; }
return _done(f, s);
};
F.align = function (f, zoneId) {
const s = _start(f), all = _pairs(s), p = all.find(q => q.a === zoneId || q.b === zoneId); if (!p) return _no(f, { why: 'alone' });
if (all.some(q => q !== p && q.roomId === p.roomId && !q.offered && q.measuredA && q.measuredB && Math.abs(q.off - p.off) > F.FIT_CM)) return _no(f, { why: 'other' });
const place = _room(s, p.roomId).place, t = _placed(s, p.roomId, { ...place, offset: r2(place.offset + p.off) }), hit = _hits(s, t, _group(s, p.roomId));
if (hit) return _no(f, hit);
if (Math.abs(place.offset + p.off) > 2000) return _no(f, { why: 'edge' });
if (p.offered) for (const [x, y] of [[p.a, p.b], [p.b, p.a]]) Object.assign(t.doors.find(d => d.zoneId === x), { twinId: y, twinX: null });
return _done(f, t);
};
F.follow = function (f, before, hint) {
const r = _follow(f, before, hint, true);
return r.stuck ? { ..._follow(f, before, hint, false), stuck: r.stuck } : r;
};
function _follow(f, before, hint, along) {
const s = _copy(f), offsets = [];
if (before) {
const links = _links(s), old = _links(before);
const alone = s.rooms.filter(r => r.place && r.place.toWallId != null && !links.has(r.id) && old.has(r.id)), laid = alone.length ? F.lay(before) : [];
const stay = r => { const l = laid.find(q => q.roomId === r.id), a = r.shape.walls[r.shape.first].id, w = l && l.walls.find(q => q.wallId === a); if (l) r.place = _spot(w ? { x: w.x1, y: w.y1, turn: w.turn } : l); };
if (alone.length) s.rooms.filter(r => alone.includes(r) || !r.place).forEach(stay);      // those nobody placed, too, or they would be drawn beside it anew
for (const r of s.rooms) {
const o = _room(before, r.id), id = r.shape.walls[r.shape.first].id;
if (!o || !r.place || r.place.toWallId != null || o.shape.walls[o.shape.first].id === id || JSON.stringify(o.place) !== JSON.stringify(r.place)) continue;
const w = _at(before, r.id).walls.find(q => q.wallId === id); if (w) r.place = _spot({ x: w.x1, y: w.y1, turn: w.turn });
}
const was = new Map(_pairs(before, old).map(p => [`${p.a}|${p.b}`, p])), now = _pairs(s, _links(s));
for (const l of _links(s).values()) {
const o = old.get(l.room.id), id = l.place.toWallId;
if (!o || o.place.toWallId !== id || o.place.wallId !== l.place.wallId || !before.walls[id] || near(_len(before, id), _len(s, id))) continue;
const by = now.filter(p => p.roomId === l.room.id && !p.offered && p.measuredA && p.measuredB && was.has(`${p.a}|${p.b}`)).map(p => r2(p.off - was.get(`${p.a}|${p.b}`).off));
if (!by.length || by.some(v => Math.abs(v - by[0]) > 0.01) || Math.abs(by[0]) < 0.005) continue;
l.room.place = { ...l.place, offset: r2((l.place.offset || 0) + by[0]) }; offsets.push(l.room.id);
}
const sizes = new Map(before.doors.map(d => [d.zoneId, d])), same = (a, b) => near(a.width, b.width) && near(a.height, b.height);
for (const p of _pairs(s)) if (!p.offered) {
const [a, b] = [p.a, p.b].map(id => s.doors.find(d => d.zoneId === id)), [oa, ob] = [a, b].map(d => sizes.get(d.zoneId));
if (!oa || !ob || same(a, oa) === same(b, ob) || !same(oa, ob)) continue;        // only when exactly one of two equal ones changed
const [from, to] = same(b, ob) ? [a, b] : [b, a]; if (to.nailed) continue;
const box = { x: to.right ? r2(to.x + to.width - from.width) : to.x, y: to.y + to.height - from.height, width: from.width, height: from.height };
if (!F.doorSure(to)) { const q = F.shared(s, to.wallId); box.x = F.across(_len(s, q.toWallId), q.offset, from.x, from.width); }
if (_blocked(s, to.wallId, box, [a.zoneId, b.zoneId])) continue;
const free = !F.doorSure(to); Object.assign(to, box); if (free) to.twinX = to.x;
}
}
const keep = before && along ? _stays(s, before, hint) : null, news = { stuck: null }, apart = before ? _clear(s, before, keep, news) : [];
return _done(f, s, [], { offsets, apart, stuck: news.stuck });
}
function _stays(s, before, hint) {
const now = _links(s), old = _links(before); let was = null, keep = null;
for (const l of now.values()) {
const r = l.room, o = old.get(r.id), b = o && o.room; if (!o || o.place.wallId !== l.place.wallId || o.place.toWallId !== l.place.toWallId) continue;
const form = q => JSON.stringify([q.shape.walls.map(w => [w.id, w.len]), q.shape.turns.map(t => t.deg), q.shape.closed]);
if (form(r) === form(b) || r.shape.walls[r.shape.first].id !== b.shape.walls[b.shape.first].id) continue;
was = was || F.lay(before);
let to = was.find(q => q.roomId === r.id); const at = _at(s, r.id), m = hint && hint.roomId === r.id ? hint.move : null;
if (m) { const [x, y] = _put(to, m.x, m.y); to = { x, y, turn: to.turn + m.turn }; }
if (Math.abs((((at.turn - to.turn) % 360) + 540) % 360 - 180) > 0.05) continue;      // the wall between them was turned: this room turns in the drawing, as before
let dx = to.x - at.x, dy = to.y - at.y;
const e = dir(at.walls[l.own].turn), by = r2(dx * e[0] + dy * e[1]);
if (Math.abs(by) > 0.005 && !_pairs(s, now).some(p => p.roomId === r.id && !p.offered && p.measuredA && p.measuredB)) {
const from = l.place.offset || 0, offset = r2(Math.min(_len(s, l.place.toWallId) - F.COMMON_CM, Math.max(F.COMMON_CM - _len(s, l.place.wallId), from + by)));
r.place = l.place = { ...l.place, offset }; dx -= e[0] * (offset - from); dy -= e[1] * (offset - from);
}
if (Math.hypot(dx, dy) < 0.01) continue;
for (const q of s.rooms) if (!now.has(q.id) && !(q.place && q.place.toWallId == null && Number.isFinite(q.place.x))) { const p = was.find(w => w.roomId === q.id); if (p) q.place = _spot(p); }      // those nobody placed would be drawn beside it anew
let root = l.host; while (now.has(root.id)) root = now.get(root.id).host;
root.place = _spot({ turn: 0, ...root.place, x: root.place.x + dx, y: root.place.y + dy });
keep = new Set([...(keep || []), ..._group(s, root.id)]);
}
return keep;
}
F.shaped = function (f, roomId, shape, move) {
const s = _start(f), r = _room(s, roomId), walls = shape.walls.map((w, i) => ({ ...w, id: w.id == null ? `+${i}` : w.id }));
r.shape = { ...shape, walls, pose: { x: 0, y: 0, turn: 0 } };
for (const w of walls) s.walls[w.id] = { ...(s.walls[w.id] || { roomId, wall: null }), len: w.len };
if (r.place.toWallId == null) { const [x, y] = _put(r.place, move.x, move.y); r.place = _spot({ x, y, turn: (r.place.turn || 0) + move.turn }); }
return s;
};
function _clear(s, before, keep, news = {}) {
const old = new Set(_pairsOver(F.lay(before))), fresh = (t, ids) => _pairsOver(F.lay(t), ids).filter(p => !old.has(p)), moved = [];
const changed = id => { const a = _room(before, id), b = _room(s, id); return !a || JSON.stringify(a.shape) !== JSON.stringify(b.shape); };
for (let n = 0; n < s.rooms.length * 2; n++) {
const all = fresh(s), hit = all[0]; if (!hit) break;
const both = keep && all.map(p => p.split('|')).find(p => p.every(q => keep.has(q))); if (both) { const q = both.find(id => !changed(id)) || both[0]; news.stuck = { why: 'space', room: q, name: (_room(s, q) || {}).name || '' }; break; }
const pair = hit.split('|'), may = pair.filter((id, i) => !(keep && keep.has(id)) && !_group(s, id).includes(pair[1 - i])), id = may.find(q => !changed(q) && !moved.includes(q)) || may.find(q => !changed(q)) || may[1] || may[0];
if (!id) break;
const ids = new Set(_group(s, id)), l = _at(s, id), to = (d, cm) => _placed(s, id, _spot({ x: l.x + d[0] * cm, y: l.y + d[1] * cm, turn: l.turn })), free = (d, cm) => !fresh(to(d, cm), ids).length;
let best = null;
for (let cm = 10; cm <= 800 && !best; cm += 10) { const d = [[1, 0], [0, 1], [-1, 0], [0, -1]].find(q => free(q, cm)); if (d) best = to(d, free(d, cm + F.THICK_CM) ? cm + F.THICK_CM : cm); }
s.rooms = (best || _besides(s, id, l)).rooms;
if (!moved.includes(id)) moved.push(id);
}
if (keep && !news.stuck) { const p = fresh(s)[0]; if (p) { const q = p.split('|').find(id => !keep.has(id)); news.stuck = { why: 'space', room: q, name: (_room(s, q) || {}).name || '' }; } }
return moved;
}
const _THERE = { door: 'ist dort schon eine Tür', window: 'ist dort das Fenster', outlet: 'ist dort die Steckdose', switch: 'ist dort der Schalter', niche: 'ist dort die Nische' };
F.say = function (h, room) {
if (!h) return '';
const b = h.by || {};
switch (h.why) {
case 'space':  return 'Dafür ist dort kein Platz.';
case 'none':   return 'Dreh den Raum, damit eine Wand passt.';
case 'docked': return 'Trenn zuerst die Räume.';
case 'taken':  return h.name ? `Hier liegt schon ${h.name}.` : 'Hier liegt schon ein Raum.';
case 'open':   return 'Schliess zuerst den Raum.';
case 'rooms':  return 'Mehr Räume gehen in ein neues Projekt.';
case 'walls':  return `Ein Projekt hat höchstens ${h.max} Wände.`;
case 'alone':  return 'Hinter dieser Wand liegt kein Raum.';
case 'loose':  return 'Der Raum liegt an keiner Wand.';
case 'edge':   return 'Weiter geht es nicht.';
case 'thick':  return 'Zwischen 3 und 100 cm.';
case 'nailed': return 'Hier hat das Aufhängen schon begonnen.';
case 'told':   return 'Der Abstand ist gemessen.';
case 'twin':   return 'Die Tür ist schon auf beiden Seiten.';
case 'other':  return 'Zwei Türen widersprechen sich. Miss nochmals.';
case 'nofit':  return room ? `In ${room} passt die Tür dort nicht hin.` : 'Die Tür passt hier nicht hin.';
case 'thing':  return room ? (b.kind === 'picture' ? `In ${room} ist dort ${b.name}.` : `In ${room} ${_THERE[b.kind] || `ist dort „${b.name}“`}.`) : b.kind === 'picture' ? `Hier ist schon ${b.name}.` : b.kind === 'door' ? 'Hier ist schon eine Tür.' : `Hier ist „${b.name}“.`;
case 'stale':  return 'Der Raum hat sich inzwischen geändert.';
default:       return 'So geht es nicht.';
}
};
if (typeof module !== 'undefined' && module.exports) module.exports = F;
})(typeof window !== 'undefined' ? window : globalThis);
