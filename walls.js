window.WandWalls = window.WandWalls || {};
WandWalls.MAX_WALLS = 60;      // a flat; measured with undo over all of them (docs/DECISIONS.md)
WandWalls.MAX_ROOMS = 10;
WandWalls.FILE_WALLS = 200;            // a file may bring so many: a ceiling for a broken one, not a limit for people
WandWalls.taken = () => [];
WandWalls.LAYOUT_KEYS = ['frames', 'constraints', 'decisions', 'groups', 'guides', 'guideLocks'];
WandWalls.COUNTERS = ['nextFrameId', 'nextConstraintId', 'nextGuideId', 'nextGuideLockId', 'nextGroupId'];
function _wwClone(x) { return JSON.parse(JSON.stringify(x)); }
function _wwNow() { return new Date().toISOString(); }
function _wwName(v) { return String(v == null ? '' : v).trim().slice(0, 60); }
WandWalls.list = function (s) {
s = s || window.state;
return Array.isArray(s.walls) ? s.walls : [];
};
WandWalls.rooms = function (s) {
s = s || window.state;
return Array.isArray(s.rooms) ? s.rooms : [];
};
WandWalls.active = function (s) {
s = s || window.state;
return WandWalls.list(s).find(w => w.id === s.activeWallId) || null;
};
WandWalls.wallsOf = function (s, roomId) {
return WandWalls.list(s).filter(w => w.roomId === roomId);
};
WandWalls.dataOf = function (s, w) {
return w.data || s;
};
WandWalls.capture = function (s) {
s = s || window.state;
const data = { wall: _wwClone(s.wall) };
for (const k of WandWalls.LAYOUT_KEYS) data[k] = _wwClone(s[k] || []);
data.variants = _wwClone((s.variants || []).map(v => v.id === s.activeVariantId ? { ...v, layout: null } : v));
data.activeVariantId = data.variants.length ? s.activeVariantId : null;
const lists = [data.frames, ...data.variants.map(v => v.layout && v.layout.frames)];
for (const list of lists) for (const f of (Array.isArray(list) ? list : [])) {
if (f && f.imageId) delete f.imageDataUrl;
}
return data;
};
function _wwApply(s, data) {
s.wall = data.wall;
for (const k of WandWalls.LAYOUT_KEYS) s[k] = Array.isArray(data[k]) ? data[k] : [];
s.variants = Array.isArray(data.variants) ? data.variants : [];
s.activeVariantId = s.variants.length ? data.activeVariantId : null;
}
function _wwFresh(s) {
const w = s.wall || {};
const data = {
wall: {
width: w.width || 430, height: w.height || 242, type: 'flat', zones: [], datums: [],
hanging: { method: 'drill', railYCm: 3, cordMaxKg: null, railMaxKgPerM: null },
},
variants: [], activeVariantId: null,
};
for (const k of WandWalls.LAYOUT_KEYS) data[k] = [];
_wwClean(s, data, []);
if (typeof _wallFields === 'function') _wallFields(data.wall);      // as after loading: a step forward adds them, and the step differed from itself
return data;
}
function _wwClean(d, data, warnings, sanitize) {
sanitize = sanitize || (window.WandProjects && WandProjects.sanitizeProjectState);
if (!sanitize) return;
const pseudo = { wall: data.wall, frameTypes: _wwClone(d.frameTypes || []),
variants: Array.isArray(data.variants) ? data.variants : [],
activeVariantId: data.activeVariantId == null ? null : data.activeVariantId };
for (const k of WandWalls.LAYOUT_KEYS) pseudo[k] = Array.isArray(data[k]) ? data[k] : [];
for (const k of [...WandWalls.COUNTERS, 'nextTypeId']) pseudo[k] = d[k];
const r = sanitize(pseudo);
for (const w of (r && r.warnings) || []) warnings.push(w);
for (const k of WandWalls.COUNTERS) d[k] = Math.max(d[k] || 1, pseudo[k] || 1);
data.wall = pseudo.wall;
for (const k of WandWalls.LAYOUT_KEYS) data[k] = pseudo[k];
data.variants = pseudo.variants;
data.activeVariantId = pseudo.variants.length ? pseudo.activeVariantId : null;
}
function _wwNextId(list, prefix) {
const used = new Set([...list.map(x => x.id), ...WandWalls.taken()]);
let n = list.length + 1;
while (used.has(prefix + n)) n++;
return prefix + n;
}
function _wwUniqueName(names, base, word) {
const set = new Set(names);
if (base && !set.has(base)) return base;
for (let n = names.length + 1; ; n++) {
if (!set.has(`${word} ${n}`)) return `${word} ${n}`;
}
}
function _wwNewRoom(s, name) {
const room = { id: _wwNextId(s.rooms, 'r'), name: _wwUniqueName(s.rooms.map(r => r.name), _wwName(name), 'Raum'), row: null, floor: null, loose: [], place: null };   // row: room.js, floor: floor.js, loose: loose-geo.js, place: in the flat
s.rooms.push(room);
return room;
}
function _wwNewWall(s, roomId, name) {
const now = _wwNow();
const names = WandWalls.wallsOf(s, roomId).map(w => w.name);
const wall = { id: _wwNextId(s.walls, 'w'), name: _wwUniqueName(names, _wwName(name), 'Wand'),
roomId, createdAt: now, updatedAt: now, data: null, place: null, letter: null };      // place: where a wall in no row lies in the drawing from above
const room = window.WandLoose && s.rooms.find(r => r.id === roomId);
if (room) wall.letter = WandLoose.nextLetter(WandWalls.wallsOf(s, roomId));      // only while something in this room is loose
s.walls.push(wall);
return wall;
}
WandWalls.ensure = function (s) {
s = s || window.state;
if (!Array.isArray(s.rooms)) s.rooms = [];
if (!Array.isArray(s.walls)) s.walls = [];
if (WandWalls.active(s)) return;
s.rooms = [];
s.walls = [];
const room = _wwNewRoom(s, 'Raum 1');
s.activeWallId = _wwNewWall(s, room.id, 'Wand 1').id;
};
function _wwPark(s) {
const cur = WandWalls.active(s);
cur.data = WandWalls.capture(s);
cur.updatedAt = _wwNow();
}
WandWalls.create = function (s, opts) {
s = s || window.state;
opts = opts || {};
const hadWalls = !!WandWalls.active(s);
WandWalls.ensure(s);
if (s.walls.length >= WandWalls.MAX_WALLS) {
if (!hadWalls) { s.rooms = []; s.walls = []; s.activeWallId = null; }
return null;
}
const room = s.rooms.find(r => r.id === opts.roomId) || s.rooms.find(r => r.id === WandWalls.active(s).roomId);
const fresh = _wwFresh(s);
_wwPark(s);
const wall = _wwNewWall(s, room.id, opts.name);
_wwApply(s, fresh);
s.activeWallId = wall.id;
return wall;
};
WandWalls.createRoom = function (s, name) {
s = s || window.state;
const hadWalls = !!WandWalls.active(s);
WandWalls.ensure(s);
if (s.rooms.length >= WandWalls.MAX_ROOMS || s.walls.length >= WandWalls.MAX_WALLS) {
if (!hadWalls) { s.rooms = []; s.walls = []; s.activeWallId = null; }
return null;
}
const room = _wwNewRoom(s, name);
const wall = WandWalls.create(s, { roomId: room.id });
return { room, wall };
};
WandWalls.switchTo = function (s, id) {
s = s || window.state;
const target = WandWalls.list(s).find(w => w.id === id);
const cur = WandWalls.active(s);
if (!target || !cur || target === cur || !target.data) return false;
_wwPark(s);
_wwApply(s, target.data);
target.data = null;
s.activeWallId = target.id;
if (s === window.state && window.rememberRules) rememberRules();      // which rules are met on this wall (app.js)
return true;
};
WandWalls.rename = function (s, id, name) {
const w = WandWalls.list(s).find(x => x.id === id);
const t = _wwName(name);
if (!w || !t) return false;
if (WandWalls.wallsOf(s, w.roomId).some(x => x !== w && x.name === t)) return false;
w.name = t;
w.updatedAt = _wwNow();
return true;
};
WandWalls.renameRoom = function (s, id, name) {
const r = WandWalls.rooms(s).find(x => x.id === id);
const t = _wwName(name);
if (!r || !t) return false;
if (WandWalls.rooms(s).some(x => x !== r && x.name === t)) return false;
r.name = t;
return true;
};
WandWalls.remove = function (s, id) {
s = s || window.state;
const list = WandWalls.list(s);
const w = list.find(x => x.id === id);
if (!w || list.length < 2) return false;
if (w.id === s.activeWallId) {
const same = WandWalls.wallsOf(s, w.roomId).filter(x => x !== w);
WandWalls.switchTo(s, (same[0] || list.find(x => x !== w)).id);
}
if (window.WandRoom) WandRoom.forget(s, w.id);
const all = s.rooms;
s.walls = list.filter(x => x !== w);
s.rooms = all.filter(r => s.walls.some(x => x.roomId === r.id));
if (s === window.state && window.WandUndo) WandUndo.tookAway([w], all.filter(r => !s.rooms.includes(r)));
return true;
};
WandWalls.removeRoom = function (s, id) {
s = s || window.state;
const rooms = WandWalls.rooms(s);
if (rooms.length < 2 || !rooms.some(r => r.id === id)) return false;
const open = WandWalls.active(s);
if (open && open.roomId === id) WandWalls.switchTo(s, s.walls.find(w => w.roomId !== id).id);
const all = s.walls;
s.walls = all.filter(w => w.roomId !== id);
s.rooms = rooms.filter(r => r.id !== id);
if (s === window.state && window.WandUndo) WandUndo.tookAway(all.filter(w => w.roomId === id), rooms.filter(r => r.id === id));
return true;
};
WandWalls.allFrames = function (s) {
s = s || window.state;
const out = [];
for (const d of [s, ...WandWalls.list(s).map(w => w.data).filter(Boolean)]) {
out.push(...(Array.isArray(d.frames) ? d.frames : []));
for (const v of (Array.isArray(d.variants) ? d.variants : [])) {
if (v && v.layout && Array.isArray(v.layout.frames)) out.push(...v.layout.frames);
}
}
return out;
};
WandWalls.allImageIds = function (s) {
return [...new Set(WandWalls.allFrames(s).map(f => f && f.imageId).filter(Boolean))];
};
WandWalls.forSave = function (s) {
s = s || window.state;
return _wwClone(WandWalls.list(s).map(w => w.id === s.activeWallId ? { ...w, data: null } : w));
};
WandWalls.summary = function (s, w) {
const d = WandWalls.dataOf(s, w);
return {
width: d.wall.width, height: d.wall.height,
frames: (d.frames || []).length,
variants: (d.variants || []).length,
};
};
WandWalls.cleanPlace = function (p) {
if (!p || typeof p !== 'object' || ![p.x, p.y].every(v => Number.isFinite(v) && Math.abs(v) <= 100000)) return null;
const r = v => Math.round(v * 100) / 100 + 0, turn = Number.isFinite(p.turn) ? r(((p.turn % 360) + 360) % 360) % 360 : 0;
return { x: r(p.x), y: r(p.y), turn };
};
WandWalls.sanitize = function (d, sanitize, warnings) {
const rawRooms = (Array.isArray(d.rooms) ? d.rooms : [])
.filter(r => r && typeof r === 'object' && r.id != null && r.id !== '');
const rawWalls = (Array.isArray(d.walls) ? d.walls : [])
.filter(w => w && typeof w === 'object' && w.id != null && w.id !== '')
.map(w => ({ ...w, id: String(w.id) }));
if (d.activeWallId != null) d.activeWallId = String(d.activeWallId);
const rooms = [];
let cutRooms = 0, cutWalls = 0;
for (const r of rawRooms) {
const id = String(r.id);
if (rooms.some(x => x.id === id)) continue;                 // the same room twice: its walls find the first
if (rooms.length >= WandWalls.MAX_ROOMS * 10) { if (!cutRooms++) warnings.push(`Zu viele Räume in der Datei — nur die ersten ${WandWalls.MAX_ROOMS * 10} wurden übernommen.`); continue; }
rooms.push({ id, name: _wwUniqueName(rooms.map(x => x.name), _wwName(r.name), 'Raum'), row: r.row, floor: window.WandFloor ? WandFloor.clean(r.floor) : null, loose: r.loose, place: r.place });
}
if (rawWalls.length && !rawWalls.some(w => w.id === d.activeWallId)) {
const live = rawWalls.find(w => !w.data);
if (live) {
warnings.push('Geöffnete Wand nicht gefunden — die Wand ohne gespeicherte Daten ist geöffnet.');
d.activeWallId = live.id;
}
}
const walls = [];
for (const w of rawWalls) {
if (walls.some(x => x.id === w.id)) continue;               // the same wall twice: the first counts
if (walls.length >= WandWalls.FILE_WALLS) { if (!cutWalls++) warnings.push(`Zu viele Wände in der Datei — nur die ersten ${WandWalls.FILE_WALLS} wurden übernommen.`); continue; }
let roomId = w.roomId == null ? '' : String(w.roomId);
if (!rooms.some(r => r.id === roomId)) {
if (!rooms.length) rooms.push({ id: 'r1', name: 'Raum 1', row: null, floor: null, loose: [], place: null });
roomId = rooms[0].id;
}
const names = walls.filter(x => x.roomId === roomId).map(x => x.name);
const name = _wwUniqueName(names, _wwName(w.name), 'Wand');
let data = null;
if (w.id !== d.activeWallId) {
if (!w.data || typeof w.data !== 'object' || !w.data.wall || typeof w.data.wall !== 'object') {
warnings.push(`${name}: keine gespeicherten Daten — Wand entfernt.`);
continue;
}
data = w.data;
const own = [];
_wwClean(d, data, own, sanitize);
for (const msg of own) warnings.push(`${name}: ${msg}`);
}
walls.push({ id: w.id, name, roomId, createdAt: w.createdAt || null, updatedAt: w.updatedAt || null, data, place: WandWalls.cleanPlace(w.place), letter: w.letter });
}
if (walls.length && !walls.some(w => w.id === d.activeWallId)) {
warnings.push('Geöffnete Wand nicht gefunden — die Wand auf dem Bildschirm als eigene Wand übernommen.');
if (walls.length >= WandWalls.FILE_WALLS) walls.pop();
const cur = { id: _wwNextId(walls, 'w'), name: 'Aktuelle Wand', roomId: rooms[0].id, createdAt: null, updatedAt: null, data: null, place: null, letter: null };
walls.push(cur);
d.activeWallId = cur.id;
}
if (!walls.length) d.activeWallId = null;
d.walls = walls;
d.rooms = walls.length ? rooms.filter(r => walls.some(w => w.roomId === r.id)) : [];
for (const r of d.rooms) {
const ok = walls.filter(w => w.roomId === r.id).map(w => w.id);
r.row = window.WandRoom ? WandRoom.sanitizeRow(r.row, ok) : null;
if (r.row) for (const w of walls) if (r.row.wallIds.includes(w.id)) w.place = null;      // a wall of the row lies where the row says: never both
WandLoose.cleanRoom(r, walls.filter(w => w.roomId === r.id), w => WandWalls.dataOf(d, w).wall.width);
}
WandWalls.cleanRoomPlaces(d.rooms, walls);
};
WandWalls.THICK = { min: 3, max: 100, usual: 15 };                    // cm of a wall between two rooms
WandWalls.cleanRoomPlaces = function (rooms, walls) {
const used = new Set(), home = new Map(walls.map(w => [w.id, w.roomId])), T = WandWalls.THICK, r = (v, p) => Math.round(v * p) / p + 0, num = (v, lo, hi, or) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : or);
const stands = new Set(rooms.flatMap(q => (q.row ? q.row.wallIds : [WandLoose.anchor(q, walls.filter(w => w.roomId === q.id))])));
for (const q of rooms) {
const p = q.place, own = p && typeof p === 'object' && p.wallId != null, a = own && String(p.wallId), b = own && String(p.toWallId);
if (!own) { q.place = WandWalls.cleanPlace(p); continue; }
q.place = null;
if (home.get(a) !== q.id || !home.has(b) || home.get(b) === q.id || !stands.has(a) || !stands.has(b) || used.has(a) || used.has(b)) continue;
used.add(a); used.add(b);
q.place = { wallId: a, toWallId: b, offset: r(num(p.offset, -2000, 2000, 0), 100), thick: r(num(p.thick, T.min, T.max, T.usual), 10), thickSure: p.thickSure === true };
}
const up = q => (q.place && q.place.toWallId ? rooms.find(o => o.id === home.get(q.place.toWallId)) : null);
for (const q of rooms) for (let o = up(q), k = 0; o && k <= rooms.length; o = up(o), k++) if (o === q) { q.place = null; break; }
};
