window.WandFlatForm = window.WandFlatForm || {};
(function () {
const X = WandFlatForm;
const dataOf = (w, s = state) => (w.id === s.activeWallId || !w.data ? s : w.data), wallOf = id => WandWalls.list(state).find(w => w.id === id), roomOf = id => WandWalls.rooms(state).find(r => r.id === id);
const near = (a, b) => Math.abs(a - b) < 0.0051;
function _nailed(d) {
const m = WandMounting.get(d), off = h => h && h.plan && h.plan.left === WandMounting.OFF_WALL;
return new Set([...Object.keys(m.marks), ...Object.keys(m.putOff), ...Object.keys(m.hung).filter(id => !off(m.hung[id]))]);
}
const _name = f => (typeof WandChecks !== 'undefined' && WandChecks.called ? WandChecks.called(f).replace(/^„(.*)“$/, '$1') : f.name || '');
function _things(d) {
const box = (o, kind, name, idea) => ({ id: o.id, kind, idea, x: o.x, y: o.y, width: o.width, height: o.height, get name() { return name(); } });
const list = Array.isArray(d.variants) ? d.variants : [], ideas = [[null, d.frames || []], ...list.filter(v => v && v.layout && v.id !== d.activeVariantId).map(v => [`Idee ${String.fromCharCode(65 + list.indexOf(v))}`, v.layout.frames || []])];
return [...ideas.flatMap(([idea, frames]) => frames.map(f => box(f, 'picture', () => _name(f), idea))), ...WandZones.list(d).filter(z => !WandZones.isArea(z)).map(z => box(z, z.kind, () => z.label || '', null))];
}
function _read(s = state) {
const all = WandWalls.list(s), walls = {}, doors = [], things = {}, live = all.filter(w => w.id === s.activeWallId || (w.data && w.data.wall)), at = id => live.find(w => w.id === id);
for (const w of live) {
const d = dataOf(w, s), nailed = _nailed(d);
walls[w.id] = { len: d.wall.width, roomId: w.roomId, wall: d.wall };
things[w.id] = _things(d);
for (const z of WandZones.list(d)) if (z.kind === 'door') doors.push({ zoneId: z.id, wallId: w.id, x: z.x, y: z.y, width: z.width, height: z.height, twinId: z.twinId || null, twinX: z.twinX == null ? null : z.twinX, right: !!(z.from && z.from.right !== undefined), told: WandMounting.fromLeft(z, d), nailed: nailed.has(z.id) });
}
const rooms = WandWalls.rooms(s).map(r => {
const own = live.filter(w => w.roomId === r.id), row = r.row, ids = row ? row.wallIds : [WandLoose.anchor(r, own)].filter(id => walls[id]);
const shape = ids.length ? WandGeo.shape({ walls: ids.map(id => ({ id, len: walls[id].len, sure: WandReady.widthSure(dataOf(at(id), s)), letter: at(id).letter || null })), turns: ids.map((id, i) => ({ deg: !row ? 90 : i < row.corners.length ? row.corners[i] : row.closing, sure: !!(row && row.angleSure && row.angleSure[i]) })), closed: !!(row && row.closed), first: row ? Math.max(0, ids.indexOf(row.first)) : 0 }) : null;
return { id: r.id, name: r.name, shape, place: r.place ? { ...r.place } : null, more: _more(r, own, s) };
}).filter(r => r.shape);
const key = JSON.stringify([rooms.map(r => [r.id, r.place, r.shape.closed, r.shape.first, r.shape.walls.map(w => [w.id, w.len]), r.shape.turns.map(t => t.deg)]), doors, all.length]);
return { key, rooms, walls, doors, things, max: { rooms: WandWalls.MAX_ROOMS, walls: WandWalls.MAX_WALLS } };
}
function _more(r, own, s) {
const parts = Array.isArray(r.loose) ? r.loose : [], inPart = new Map(parts.map(p => [p.wallIds[0], p])), row = r.row ? r.row.wallIds : [];
return own.filter(w => w.place && !row.includes(w.id)).flatMap(w => {
const p = inPart.get(w.id), ids = p ? p.wallIds : [w.id], len = id => { const q = own.find(o => o.id === id); return q ? dataOf(q, s).wall.width : 1; };
return WandGeo.points(WandGeo.shape({ walls: ids.map(len), turns: p ? [...p.corners, 90] : [90], pose: w.place })).flatMap(q => [[q.x1, q.y1], [q.x2, q.y2]]);
});
}
let seen = null;
const _step = () => state.history && state.history[state.historyIndex];
function _see(flat) { const s = seen = { flat, step: undefined }; queueMicrotask(() => { s.step = _step(); }); return flat; }
function _before() {
if (seen && (seen.step === undefined || seen.step === _step())) return seen.flat;
const s = WandUndo.at(_step());
return s ? _read(s) : null;
}
X.seen = () => { seen = null; if (WandWalls.rooms(state).some(_placed)) _see(_read()); };
const _placed = r => !!r.place;
X.read = () => _read();
const _refuse = (held, more) => ({ ok: false, step: false, held: [held], text: WandFlat.say(held), ...more });
function _write(r) {
const undo = [], ids = new Map(), flat = r.flat, real = id => (ids.has(id) ? ids.get(id) : id), back = () => { while (undo.length) undo.pop()(); };
const set = (o, k, v) => { const had = Object.prototype.hasOwnProperty.call(o, k), old = o[k]; if (v === undefined ? !had : had && old === v) return; undo.push(() => { if (had) o[k] = old; else delete o[k]; }); if (v === undefined) delete o[k]; else o[k] = v; };
try {
for (const n of flat.rooms.filter(q => q.id[0] === '+')) {
const over = n.place && n.place.toWallId ? dataOf(wallOf(n.place.toWallId)) : state, lists = [state.rooms, state.walls].map(l => [l, l.length]);
undo.push(() => lists.forEach(([l, k]) => l.splice(k)));
const room = _wwNewRoom(state, r.name); ids.set(n.id, room.id);
for (const w of n.shape.walls) {
const data = _wwFresh(state), wall = _wwNewWall(state, room.id);                  // closed from the start: the open wall is not touched, no hanging, no selection
Object.assign(data.wall, { width: w.len, height: over.wall.height, color: over.wall.color || null }); delete data.wall.widthConfirmed;
wall.data = data; ids.set(w.id, wall.id);
}
const own = n.shape.walls.map(w => ids.get(w.id));
room.row = WandRoom.sanitizeRow({ wallIds: own, corners: n.shape.turns.slice(0, -1).map(t => t.deg), closed: true, closing: n.shape.turns[own.length - 1].deg, lines: [], first: own[n.shape.first], angleSure: [] }, own);
}
for (const q of flat.rooms) {
const room = roomOf(real(q.id)), p = q.place; if (!room || JSON.stringify(room.place || null) === JSON.stringify(p)) continue;
if (p && p.toWallId == null && !WandWalls.cleanPlace(p)) { back(); return null; }      // no place at all (not a number): never written as "nobody placed it"
set(room, 'place', p && p.toWallId != null ? { wallId: real(p.wallId), toWallId: real(p.toWallId), offset: p.offset || 0, thick: p.thick, thickSure: !!p.thickSure } : WandWalls.cleanPlace(p));
}
const wanted = JSON.stringify(state.rooms.map(q => q.place || null));
const kept = state.rooms.map(q => q.place); undo.push(() => state.rooms.forEach((q, i) => { if (i < kept.length) q.place = kept[i]; }));
WandWalls.cleanRoomPlaces(state.rooms, state.walls);
if (JSON.stringify(state.rooms.map(q => q.place || null)) !== wanted) { back(); return null; }                    // loading would not keep it: then it is not written either
const zones = new Map(WandWalls.list(state).flatMap(w => { const d = dataOf(w); return WandZones.list(d).map(z => [z.id, [z, d]]); }));
const list = d => { if (!Array.isArray(d.wall.zones)) set(d.wall, 'zones', []); return d.wall.zones; };
for (const id of r.gone || []) { const [, d] = zones.get(id) || []; if (d) set(d.wall, 'zones', list(d).filter(z => z.id !== id)); }
const fresh = [];
for (const q of flat.doors.filter(o => o.zoneId[0] === '+')) {
const d = dataOf(wallOf(real(q.wallId))), from = q.copyOf && zones.get(q.copyOf), look = from && from[0].look ? { ...from[0].look, ...(from[0].look.hinge ? { hinge: from[0].look.hinge === 'left' ? 'right' : 'left' } : {}) } : null;      // from behind the hinge is on the other side
const z = WandZones.create('door', d.wall, { x: q.x, y: q.y, width: q.width, height: q.height, look }), names = list(d).map(o => o.label), name = z.label;
for (let k = 2; names.includes(z.label); k++) z.label = `${name} ${k}`;
ids.set(q.zoneId, z.id); fresh.push([z, d]);
}
for (const [z, d] of fresh) set(d.wall, 'zones', [...list(d), z]);
for (const [z] of fresh) zones.set(z.id, [z]);
for (const q of flat.doors) {
const [z, d] = zones.get(real(q.zoneId)) || []; if (!z) continue;
const up = Math.abs(z.y - q.y) > 1e-9;
for (const k of ['x', 'y', 'width', 'height']) if (Math.abs(z[k] - q[k]) > 1e-9) set(z, k, q[k]);
if (up && d && z.from && z.from.top !== undefined && WandZones.unmet(z, { top: z.from.top }, d.wall).length) { const { top, ...rest } = z.from; set(z, 'from', Object.keys(rest).length ? rest : undefined); }
set(z, 'twinId', q.twinId == null ? undefined : real(q.twinId)); set(z, 'twinX', q.twinId == null || q.twinX == null ? undefined : q.twinX);
}
return { back, ids };
} catch (e) { back(); throw e; }
}
X.apply = function (r, o = {}) {
if (!r || r.ok === false) return { ok: false, step: false, held: (r && r.held) || [], text: WandFlat.say(((r && r.held) || [])[0]) };
if (r.key !== _read().key) return _refuse({ why: 'stale' });
if (r.flat.rooms.some(q => q.id[0] === '+')) WandRoomUI._ensure();
const w = _write(r); if (!w) return _refuse({ why: 'space' });
const ui = state.ui || {}, real = id => (w.ids.has(id) ? w.ids.get(id) : id), was = _step(), selected = ui.selectedZoneId;
if (selected && (r.gone || []).includes(selected)) { ui.selectedZoneId = null; if (window.WandHome && WandHome.on() && typeof setEditMode === 'function') setEditMode('frames'); }
const flat = _see(_read()), out = { ok: true, step: false, held: r.held || [], text: '', rooms: r.rooms.map(real), doors: r.doors.map(real), mismatch: WandFlat.mismatch(flat) };
const n = r.flat.rooms.find(q => q.id === '+');
if (n) Object.assign(out, { roomId: real('+'), walls: n.shape.walls.map(q => real(q.id)) });
for (const k of ['other', 'here', 'there', 'by', 'placed', 'bothDoors', 'place', 'at']) if (r[k] !== undefined) out[k] = r[k];
if (o.step !== false) {
saveToHistory();
out.step = _step() !== was;
if (r.rooms.length || r.doors.length || (r.gone || []).length) if (!out.step && window.WandProjects && WandProjects.markProjectDirty) WandProjects.markProjectDirty();      // never written and not saved
if (!o.quiet) refreshUI();
}
return out;
};
const _do = (fn, ...a) => X.apply(fn(X.read(), ...a));
X.newRoom = function ({ behind, name } = {}) { const r = behind != null ? WandFlat.fresh(X.read(), behind) : WandFlat.aside(X.read()); return X.apply(name ? { ...r, name } : r); };
X.letGo = id => { const n = _do(WandFlat.letGo, id); if (n.ok) n.text = n.bothDoors ? 'Getrennt. Beide Türen bleiben.' : 'Getrennt.'; return n; };
X.slide = (id, cm = 10) => _said(_do(WandFlat.slide, id, cm));
X.turn90 = id => _do(WandFlat.turn90, id);
X.nearer = id => { const n = _do(WandFlat.nearer, id); if (n.ok) { const w = wallOf(n.at); n.text = `Liegt jetzt an ${roomOf(w.roomId).name}.`; } return n; };
X.thickness = (id, cm, sure = true) => _do(WandFlat.thickness, id, cm, sure);
X.align = zoneId => { const n = _do(WandFlat.align, zoneId); if (n.ok) n.text = 'Die Türen passen zusammen.'; return n; };
const _said = n => { if (n.ok && n.mismatch.length) n.text = 'Die Türen passen nicht zusammen.'; return n; };
X.door = function (wallId, { zoneId, width = 80, height = 200 } = {}) {
const r = WandFlat.doorPlace(X.read(), wallId, width, height, zoneId), n = X.apply(r); if (!n.ok) return n;
n.text = n.there ? `Auch in ${n.other.name}.` : WandFlat.say({ why: r.why, by: r.by }, n.other.name);
return n;
};
X.doorSize = (zoneId, width, height) => { const n = _do(WandFlat.doorSize, zoneId, width, height); if (n.ok && n.other && !n.other.ok) n.text = WandFlat.say(n.other.held, _roomOfDoor(n.other.zoneId)); return _said(n); };
X.doorDelete = zoneId => { const n = _do(WandFlat.doorDelete, zoneId); if (n.ok && n.other && !n.other.ok) n.text = `In ${_roomOfDoor(n.other.zoneId)} bleibt die Tür.`; return n; };
X.doorSure = (zoneId, on = true) => _said(_do(WandFlat.setDoorSure, zoneId, on));
const _roomOfDoor = zoneId => { const w = WandWalls.list(state).find(q => WandZones.list(dataOf(q)).some(z => z.id === zoneId)); return w ? roomOf(w.roomId).name : ''; };
X.release = what => X.apply(WandFlat.release(_read(), what), { step: false });
X.leaving = ids => { for (const wallId of ids) if (WandFlat.shared(_read(), wallId)) X.release({ wallId }); };
X.pin = () => { if (WandWalls.rooms(state).length > 1 && state.rooms.some(r => !r.place)) X.apply(WandFlat.pin(_read()), { step: false }); };
X.followed = function () {
if (!WandWalls.rooms(state).some(_placed)) { seen = null; return null; }
const now = _read(); if (!(state.history || []).length) { _see(now); return null; }      // just opened, or another idea on the wall: nobody changed anything
const r = WandFlat.follow(now, _before(), _hint), any = r.rooms.length || r.doors.length;
if (!any) { _see(now); return null; }
const w = _write(r);
_see(_read());
if (w && r.apart.length) setTimeout(() => _madeRoom(r.apart), 0);      // when the step is saved and whatever it says itself is said
return w ? { rooms: r.rooms, doors: r.doors } : null;
};
let _hint = null;
X.moving = function (roomId, move, fn) { _hint = { roomId, move }; try { return fn(); } finally { _hint = null; } };
X.tight = function (roomId, shape, move) {
if (WandWalls.rooms(state).length < 2 || !WandWalls.rooms(state).some(_placed)) return null;
const f = _read(); if (!f.rooms.some(r => r.id === roomId)) return null;
return WandFlat.follow(WandFlat.shaped(f, roomId, shape, move), WandFlat.pin(f).flat, { roomId, move }).stuck;
};
function _madeRoom(ids) {
const n = ids.map(id => (roomOf(id) || {}).name).filter(Boolean), text = n.length === 1 ? `${n[0]} hat Platz gemacht.` : `${n.length} Räume haben Platz gemacht.`;
if (!n.length) return;
if (window.WandRoomSheet && WandRoomSheet.say) WandRoomSheet.say('done', { text, step: true }); else if (typeof showRuleToast === 'function') showRuleToast(text);
}
})();
