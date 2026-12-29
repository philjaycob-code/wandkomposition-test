window.WandLooseForm = window.WandLooseForm || {};
(function () {
const wallOf = id => WandWalls.list(state).find(w => w.id === id), roomOf = id => WandWalls.rooms(state).find(r => r.id === id), copy = x => JSON.parse(JSON.stringify(x));
function _busy(room) {
const out = {}, place = r => (r.place && r.place.toWallId ? r.place : null);
if (place(room)) { const host = wallOf(room.place.toWallId), r = host && roomOf(host.roomId); if (r) out[room.place.wallId] = r.name; }
for (const r of WandWalls.rooms(state)) if (r !== room && place(r)) { const w = wallOf(r.place.toWallId); if (w && w.roomId === room.id) out[w.id] = r.name; }
return out;
}
WandLooseForm.read = function (roomId) {
const open = WandWalls.active(state), room = roomOf(roomId == null ? open && open.roomId : roomId), walls = room ? WandWalls.wallsOf(state, room.id) : [];
if (!walls.length) return null;
const anchor = WandLoose.anchor(room, walls), row = room.row, main = { ...WandForm.read(anchor), pose: { x: 0, y: 0, turn: 0 } }, parts = [], tied = new Set(row ? row.wallIds : [anchor]);
const add = (ids, turns, place) => { ids.forEach(id => tied.add(id)); parts.push(WandGeo.shape({ walls: ids.map(WandForm.wall), turns, first: 0, pose: place || WandLoose.beside([main, ...parts].flatMap(WandGeo.points)) })); };
for (const p of room.loose || []) add(p.wallIds, p.corners.map((deg, i) => ({ deg, sure: !!p.angleSure[i] })), wallOf(p.wallIds[0]).place);
for (const w of [...walls.filter(q => q.place), ...walls.filter(q => !q.place)]) if (!tied.has(w.id)) add([w.id], [], w.place);
const busy = _busy(room), one = w => { const q = WandForm.wall(w.id); return [w.id, q.len, q.sure, q.hold, q.used, w.place, w.letter]; };
return { key: JSON.stringify([room.id, row, room.loose, room.place, busy, walls.map(one)]), roomId: room.id, main, parts, letters: Object.fromEntries(walls.filter(w => w.letter).map(w => [w.id, w.letter])), busy };
};
WandLooseForm.any = roomId => { const open = WandWalls.active(state), room = roomOf(roomId == null ? open && open.roomId : roomId); return !!room && WandLoose.any(room, WandWalls.wallsOf(state, room.id)); };
WandLooseForm.kind = id => { const w = wallOf(id), s = w && WandLooseForm.read(w.roomId), c = s ? [s.main, ...s.parts].findIndex(q => q.walls.some(v => v.id === id)) : 0; return c < 1 ? 'row' : s.parts[c - 1].walls.length > 1 ? 'part' : 'loose'; };
function _wanted(site, room, gone) {
const s = site.main, n = s.walls.length, ids = s.walls.map(w => w.id), walls = WandWalls.wallsOf(state, room.id).filter(w => w.id !== gone).map(w => ({ id: w.id, place: null, letter: site.letters[w.id] || null, len: _len(site, w.id) }));
const row = n < 2 ? null : WandRoom.sanitizeRow({ wallIds: ids, corners: s.turns.slice(0, n - 1).map(t => t.deg), closed: s.closed, closing: s.closed ? s.turns[n - 1].deg : 90, lines: room.row ? room.row.lines : [], first: ids[s.first], angleSure: s.turns.map((t, i) => !!t.sure && (s.closed || i < n - 1)) }, ids);
for (const p of site.parts) { const w = walls.find(q => q.id === p.walls[0].id); if (w) w.place = WandWalls.cleanPlace(p.pose); }
const loose = site.parts.filter(p => p.walls.length > 1).map(p => ({ wallIds: p.walls.map(w => w.id), corners: p.turns.slice(0, -1).map(t => t.deg), angleSure: p.turns.slice(0, -1).map(t => !!t.sure) }));
const near = (a, b) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 0.011), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
if (n > 1 && !(row && same(row.wallIds, ids) && row.closed === s.closed && near([...row.corners, ...(s.closed ? [row.closing] : [])], s.turns.slice(0, s.closed ? n : n - 1).map(t => t.deg)))) return null;
const got = { row, loose: copy(loose) }, was = copy(walls); WandLoose.cleanRoom(got, walls, w => w.len);
if (!same(walls, was) || !same(got.row, row) || got.loose.length !== loose.length || got.loose.some((p, i) => !same(p.wallIds, loose[i].wallIds) || !same(p.angleSure, loose[i].angleSure) || !near(p.corners, loose[i].corners))) return null;
return new Set([...ids, ...site.parts.flatMap(p => p.walls.map(w => w.id))]).size === walls.length && WandLoose.anchor(got, walls) === ids[s.first] ? { ...got, walls } : null;
}
const _len = (site, id) => [site.main, ...site.parts].flatMap(p => p.walls).find(w => w.id === id)?.len;
function _write(room, want, move) {
WandFlatForm.pin();                                                          // the other rooms stay where they are drawn
room.row = want.row; room.loose = want.loose;
for (const w of want.walls) Object.assign(wallOf(w.id), { place: w.place, letter: w.letter });
if (room.place && !room.place.toWallId) room.place = WandWalls.cleanPlace(WandLoose.add(room.place, move));
}
WandLooseForm.carry = function (room, from, to) {
const move = WandLoose.from(from, to);
if (Math.abs(move.x) < 0.005 && Math.abs(move.y) < 0.005 && Math.min(move.turn, 360 - move.turn) < 0.005) return;
const back = WandLoose.from(to, from);
if (room.place && !room.place.toWallId) room.place = WandWalls.cleanPlace(WandLoose.add(room.place, move));
for (const w of WandWalls.wallsOf(state, room.id)) if (w.place) w.place = WandWalls.cleanPlace(WandLoose.add(back, w.place));
};
WandLooseForm.put = function (r, gone) {
const room = r.ok && roomOf(r.site.roomId), want = room && _wanted(r.site, room, gone);
if (!want) return false;
_write(room, want, r.move);
if (gone) Object.assign(wallOf(gone), { place: null, letter: null });
return true;
};
WandLooseForm.apply = function (r, o = {}) {
const no = held => ({ ok: false, step: false, held: [held], text: WandLoose.say(held), move: { x: 0, y: 0, turn: 0 }, turned: [], stretched: null, closed: false, relettered: [] });
if (!r || !r.ok) return no((r && r.held && r.held[0]) || { why: 'stale' });
const now = WandLooseForm.read(r.site.roomId), room = now && roomOf(now.roomId);
if (!now || now.key !== r.site.key) return no({ why: 'stale' });
const all = s => [s.main, ...s.parts].flatMap(p => p.walls), other = all(r.site).filter(w => Math.abs(w.len - _len(now, w.id)) > 0.004), w = other[0] && all(now).find(q => q.id === other[0].id);
if (other.length > 1) return no({ why: 'rigid' });
if (w && (w.sure || w.hold || w.used || now.main.walls.some(q => q.id === w.id && now.main.walls.length > 1) || now.parts.some(p => p.walls.length > 1 && p.walls.some(q => q.id === w.id)))) return no({ why: w.sure ? 'measured' : 'used', wall: w.id, letter: WandLoose.letters(now)[w.id], cm: w.len });
const want = _wanted(r.site, room);
if (!want) return no({ why: 'rigid' });
if (w) {                                                                     // first, while it still stands alone; with its own way back
const n = WandForm.read(w.id), i = n.walls.findIndex(q => q.id === w.id); n.walls[i].len = other[0].len;
const f = WandForm.apply({ shape: n }, { quiet: o.quiet, step: false });
if (!f.ok) return no(f.held[0]);
}
const step = state.history[state.historyIndex];
_write(room, want, r.move);
saveToHistory();
const out = { ok: true, step: state.history[state.historyIndex] !== step, held: [], move: r.move, turned: r.turned, stretched: w ? { wallId: w.id, from: w.len, to: other[0].len } : null, closed: r.closed, relettered: r.relettered };
out.text = WandLooseForm.news(out, { joined: r.site.parts.length < now.parts.length });
if (out.step && !o.quiet) refreshUI();
return out;
};
WandLooseForm.news = function (n, { joined = false } = {}) {
const q = n.stretched && wallOf(n.stretched.wallId), cm = q && `Wand ${WandRoom.letter(state, q.id) || q.name} ist jetzt ${WandUnits.formatLength(n.stretched.to, n.stretched.to % 1 > 0.05 && n.stretched.to % 1 < 0.95 ? 1 : 0)} lang.`;
if (n.closed) return `Der Raum ist zu.${cm ? ` ${cm}` : ''}`;
if (!joined) return '';
if (n.turned.some(id => (WandRoom.stateOf(state, id).frames || []).length)) return 'Verbunden. Die Bilder zeigen nach innen.';
return `Verbunden.${cm ? ` ${cm}` : ''}`;
};
const _do = (id, fn, o) => { const w = wallOf(id), s = w && WandLooseForm.read(w.roomId); return WandLooseForm.apply(s ? fn(s) : { ok: false, held: [{ why: w ? 'stale' : 'only' }] }, o); };
WandLooseForm.free = (id, o) => { const n = _do(id, s => WandLoose.free(s, id), o); if (n.ok) n.text = `Wand ${WandRoom.letter(state, id)} ist lose.`; return n; };
WandLooseForm.move = (id, dx, dy, o) => _do(id, s => WandLoose.move(s, id, dx, dy, o), o);
WandLooseForm.turn = (id, deg, o) => _do(id, s => WandLoose.turn(s, id, deg), o);
WandLooseForm.join = (id, end, o) => _do(id, s => WandLoose.join(s, id, end.end || (end.side === 'left' ? 'right' : 'left'), end, { by: 'button' }), o);
WandLooseForm.ends = id => { const w = wallOf(id), s = w && WandLooseForm.read(w.roomId); return s ? WandLoose.ends(s, id) : []; };
})();
