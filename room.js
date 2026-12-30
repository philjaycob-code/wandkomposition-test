window.WandRoom = window.WandRoom || {};
WandRoom.MAX_WALLS = 8;
WandRoom.PICTURE_DEPTH_CM = 2;          // when the frame type does not say (same as 3D)
WandRoom.FURNITURE_DEPTH_CM = 45;
WandRoom.cleanAngle = function (v, parts = 10) {
const n = typeof v === 'number' ? v : parseFloat(v);
return Number.isFinite(n) && ((n >= 30 && n <= 170) || (n >= 190 && n <= 330)) ? Math.round(n * parts) / parts : null;
};
const _wrTenth = a => Math.round(a * 10) / 10;
const _wrFirst = (was, first, ids) => { const i = Math.max(0, was.indexOf(first)); return was.map((q, k) => was[(i + k) % was.length]).find(q => ids.includes(q)) || ids[0]; };
const _wrSure = row => (row.angleSure = row.wallIds.map((id, i) => !!(row.angleSure || [])[i]));
const _wrTurns = row => row.wallIds.map((id, i) => ({ deg: i < row.corners.length ? row.corners[i] : row.closing, sure: !!(row.angleSure || [])[i] }));
WandRoom.angleFromChord = function (cm, arm = 100) {
const c = Number(cm);
return c > 0 && c <= 2 * arm ? WandRoom.cleanAngle(2 * Math.asin(c / (2 * arm)) * 180 / Math.PI) : null;
};
WandRoom.chordFromAngle = (deg, arm = 100) => 2 * arm * Math.sin((deg > 180 ? 360 - deg : deg) * Math.PI / 360);
WandRoom.root = s => (s && Object.prototype.hasOwnProperty.call(s, 'wallId') ? Object.getPrototypeOf(s) : s);
WandRoom.stateOf = function (s, wallId) {
s = s || window.state;
s = WandRoom.root(s);
const w = WandWalls.list(s).find(q => q.id === wallId);
if (!w || !w.data || w.id === s.activeWallId) return s;
const d = w.data, view = Object.create(s);
view.wall = d.wall;
for (const k of WandWalls.LAYOUT_KEYS) view[k] = Array.isArray(d[k]) ? d[k] : [];
view.variants = Array.isArray(d.variants) ? d.variants : [];
view.activeVariantId = view.variants.length ? d.activeVariantId : null;
view.selectedFrameIds = new Set();
view.selectedFrameId = null;
view.wallId = w.id;                       // which wall this is (the live state has activeWallId)
return view;
};
WandRoom.idOf = s => (s && (Object.prototype.hasOwnProperty.call(s, 'wallId') ? s.wallId : s.activeWallId)) || null;
WandRoom.joinable = function (s, wallId) {
return !!WandWalls.list(s).find(q => q.id === wallId);
};
WandRoom.sanitizeRow = function (raw, ids) {
if (!raw || typeof raw !== 'object' || !Array.isArray(raw.wallIds)) return null;
const wallIds = [], corners = [], angleSure = [], src = Array.isArray(raw.corners) ? raw.corners : [], sure = Array.isArray(raw.angleSure) ? raw.angleSure : [], clean = a => WandRoom.cleanAngle(a, 100);
let last = -1;                                                                 // the place in the file of the wall kept before
raw.wallIds.forEach((id, i) => {
id = String(id);
if (!ids.includes(id) || wallIds.includes(id) || wallIds.length >= WandRoom.MAX_WALLS) return;
if (wallIds.length) { const a = clean(src[i - 1]); corners.push(a || 90); angleSure.push(a != null && last === i - 1 && sure[i - 1] === true); }     // the corner on this wall's left; typed only between the two walls it was typed for
wallIds.push(id); last = i;
});
if (wallIds.length < 2) return null;
const ends = String(raw.wallIds[0]) === wallIds[0] && last === raw.wallIds.length - 1;
const closed = raw.closed === true && wallIds.length >= 3;
const lines = (Array.isArray(raw.lines) ? raw.lines : []).filter(l => l && Number.isFinite(l.fromFloorCm) && l.fromFloorCm > 0 && l.fromFloorCm < 1000)
.slice(0, 12).map((l, i) => ({ id: String(l.id || `l${i + 1}`), fromFloorCm: Math.round(l.fromFloorCm * 100) / 100, label: String(l.label || '').slice(0, 40) }));
const closing = closed ? clean(raw.closing) : null;
return { wallIds, corners, closed, closing: closing || 90, lines, first: _wrFirst(raw.wallIds.map(String), String(raw.first), wallIds), angleSure: [...angleSure, closing != null && ends && sure[raw.wallIds.length - 1] === true] };
};
function _wrRoom(s, wallId) {
const w = WandWalls.list(s).find(q => q.id === wallId);
return w ? WandWalls.rooms(s).find(r => r.id === w.roomId) || null : null;
}
WandRoom.row = function (s, wallId) {
s = s || window.state;
const room = _wrRoom(s, wallId == null ? s.activeWallId : wallId);
return room && room.row && room.row.wallIds.includes(wallId == null ? s.activeWallId : wallId) ? room.row : null;
};
WandRoom.chain = function (s, wallId) {
s = s || window.state;
const id = wallId == null ? s.activeWallId : wallId, row = WandRoom.row(s, id), room = !row && _wrRoom(s, id), p = room && (room.loose || []).find(q => q.wallIds.includes(id));
return row || (p ? { wallIds: p.wallIds, corners: p.corners, closed: false, closing: 90, lines: [], first: p.wallIds[0], angleSure: [...p.angleSure, false] } : null);
};
WandRoom.lies = function (s, wallId) {
const room = window.WandLoose && _wrRoom(s, wallId);
return !!room && !WandRoom.row(s, wallId) && !!_wrFixed(s, wallId) && WandLoose.anchor(room, WandWalls.wallsOf(s, room.id)) !== wallId;
};
WandRoom.letterAt = (row, i) => String.fromCharCode(65 + (i - Math.max(0, row.wallIds.indexOf(row.first)) + row.wallIds.length) % row.wallIds.length);
WandRoom.letter = function (s, wallId) {
const row = WandRoom.row(s, wallId), own = _wrFixed(s, wallId);
if (own) return own;
return row ? WandRoom.letterAt(row, row.wallIds.indexOf(wallId)) : '';
};
const _wrFixed = (s, wallId) => { const w = WandWalls.list(s).find(q => q.id === wallId); return (w && w.letter) || ''; };
WandRoom.order = function (s, wallId) {
const row = WandRoom.row(s, wallId), ids = row ? row.wallIds : [wallId == null ? (s || window.state).activeWallId : wallId], i = row ? Math.max(0, ids.indexOf(row.first)) : 0;
const out = [...ids.slice(i), ...ids.slice(0, i)];
return out.every(id => _wrFixed(s, id)) ? out.sort((a, b) => (_wrFixed(s, a) < _wrFixed(s, b) ? -1 : 1)) : out;
};
WandRoom.neighbours = function (s, wallId) {
const row = WandRoom.chain(s, wallId), out = { left: null, right: null };
if (!row) return out;
const ids = row.wallIds, i = ids.indexOf(wallId), n = ids.length;
if (i > 0) out.left = { wallId: ids[i - 1], angle: _wrTenth(row.corners[i - 1]) };
else if (row.closed) out.left = { wallId: ids[n - 1], angle: _wrTenth(row.closing) };
if (i < n - 1) out.right = { wallId: ids[i + 1], angle: _wrTenth(row.corners[i]) };
else if (row.closed) out.right = { wallId: ids[0], angle: _wrTenth(row.closing) };
return out;
};
WandRoom.join = function (s, wallId, side, otherId, angle, sure = false) {
s = s || window.state;
const room = _wrRoom(s, wallId), a = WandRoom.cleanAngle(angle);
if (!room || room !== _wrRoom(s, otherId) || wallId === otherId || a == null) return false;
if ((room.loose || []).some(p => p.wallIds.includes(wallId) || p.wallIds.includes(otherId)) || (WandRoom.lies(s, wallId) && WandRoom.lies(s, otherId))) return false;      // joined to others already, or two loose ones: loose-form.js
if (!WandRoom.joinable(s, wallId) || !WandRoom.joinable(s, otherId)) return false;
const row = room.row && room.row.wallIds.includes(wallId) ? room.row : { wallIds: [wallId], corners: [], closed: false, closing: 90, lines: [], first: wallId, angleSure: [false] };
const ids = row.wallIds, end = side === 'left' ? 0 : ids.length - 1;
_wrSure(row);
if (row.closed || ids[end] !== wallId) return false;
if (ids.includes(otherId)) {                                  // the far end: the room closes
if (ids.length < 3 || ids[side === 'left' ? ids.length - 1 : 0] !== otherId) return false;
row.closed = true; row.closing = a; row.angleSure[ids.length - 1] = !!sure;
} else {
if (ids.length >= WandRoom.MAX_WALLS || (room.row && room.row !== row && room.row.wallIds.includes(otherId))) return false;
if (room.row && room.row.wallIds.includes(otherId)) return false;
if (side === 'left') { ids.unshift(otherId); row.corners.unshift(a); row.angleSure.unshift(!!sure); }          // A stays A: `first` is not touched
else { ids.push(otherId); row.corners.push(a); row.angleSure.splice(ids.length - 2, 1, !!sure, false); }
for (const id of [wallId, otherId]) { const w = WandWalls.list(s).find(q => q.id === id); if (w && w.place) w.place = null; }      // in a row it lies where the row says
}
room.row = row;
_wrTidy(s, room);
return true;
};
const _wrTidy = (s, room) => { if (window.WandLoose && WandWalls.wallsOf(s, room.id).some(w => w.letter)) WandLoose.cleanRoom(room, WandWalls.wallsOf(s, room.id), w => WandWalls.dataOf(s, w).wall.width, true); };
WandRoom.separate = function (s, wallId) {
s = s || window.state;
const room = _wrRoom(s, wallId);
if (WandRoom.row(s, wallId) && window.WandLooseForm && s === window.state && WandWalls.wallsOf(s, room.id).some(w => w.letter)) return WandLooseForm.put(WandLoose.free(WandLooseForm.read(room.id), wallId));      // something is loose: this one lies beside them, too
return _wrSeparate(s, wallId);
};
function _wrSeparate(s, wallId) {
const room = _wrRoom(s, wallId), row = WandRoom.row(s, wallId);
if (!row) return false;
const i = row.wallIds.indexOf(wallId), all = row.wallIds.map((id, k) => ({ id, turn: _wrTurns(row)[k] }));
const left = i >= all.length - 1 - i;                         // an open row keeps its longer side; a closed one starts right of the wall that leaves
const kept = row.closed ? [...all.slice(i + 1), ...all.slice(0, i)] : left ? all.slice(0, i) : all.slice(i + 1), ids = kept.map(q => q.id), inner = kept.slice(0, -1).map(q => q.turn);
room.row = ids.length >= 2 ? { ...row, wallIds: ids, corners: inner.map(t => t.deg), closed: false, closing: 90, first: _wrFirst(row.wallIds, row.first, ids), angleSure: [...inner.map(t => t.sure), false] } : null;
return true;
}
WandRoom.unclose = function (s, wallId) {
const row = WandRoom.row(s, wallId);
if (!row || !row.closed) return false;
row.closed = false; row.closing = 90; _wrSure(row)[row.wallIds.length - 1] = false;
return true;
};
WandRoom.setAngle = function (s, wallId, side, angle, sure = false) {
const row = WandRoom.row(s, wallId), a = WandRoom.cleanAngle(angle);
if (!row || a == null) return false;
const i = row.wallIds.indexOf(wallId), k = side === 'left' ? i - 1 : i;
if (k >= 0 && k < row.corners.length) row.corners[k] = a;
else if (row.closed) row.closing = a;
else return false;
_wrSure(row)[(k + row.wallIds.length) % row.wallIds.length] = !!sure;
return true;
};
function _wrSize(s, id) { const w = WandWalls.dataOf(s, WandWalls.list(s).find(q => q.id === id)).wall; return { width: w.width, height: w.height }; }
WandRoom.unfold = function (s, wallId) {
s = s || window.state;
wallId = wallId == null ? s.activeWallId : wallId;
const row = WandRoom.chain(s, wallId), ids = row ? row.wallIds : [wallId];
const sizes = ids.map(id => (id == null ? { width: s.wall.width, height: s.wall.height } : _wrSize(s, id))), top = Math.max(...sizes.map(z => z.height));
let x = 0;
return ids.map((id, i) => {
const o = { wallId: id, letter: _wrFixed(s, id) || (row ? WandRoom.letterAt(row, i) : ''), x, y: top - sizes[i].height, width: sizes[i].width, height: sizes[i].height,
corner: row ? (i < ids.length - 1 ? _wrTenth(row.corners[i]) : row.closed ? _wrTenth(row.closing) : null) : null };       // the corner on its right, as it is shown
x += sizes[i].width;
return o;
});
};
WandRoom.plan = function (s, wallId) {
const flat = WandRoom.unfold(s, wallId), row = WandRoom.chain(s, wallId), turn = i => (180 - row.corners[i]) * Math.PI / 180, a = row ? Math.max(0, row.wallIds.indexOf(row.first)) : 0;
let at = [0, 0], dir = 0;                                     // dir: radians, clockwise from +x
for (let i = a - 1; i >= 0; i--) { dir -= turn(i); at = [at[0] - Math.cos(dir) * flat[i].width, at[1] + Math.sin(dir) * flat[i].width]; }      // back to the walls joined on the left of A
return flat.map((w, i) => {
const along = [Math.cos(dir), -Math.sin(dir)], out = [along[1], -along[0]];
const end = [at[0] + along[0] * w.width, at[1] + along[1] * w.width];
const o = { wallId: w.wallId, letter: w.letter, width: w.width, height: w.height, at, along, out, end, corner: w.corner };
at = end;
if (i < flat.length - 1) dir += turn(i);
return o;
});
};
WandRoom.closingGap = function (s, wallId) {
const row = WandRoom.row(s, wallId);
return row && row.closed ? WandRoom.endsApart(s, wallId) : 0;
};
WandRoom.endsApart = function (s, wallId) {
const p = WandRoom.plan(s, wallId);
return p && p.length ? Math.hypot(p[p.length - 1].end[0] - p[0].at[0], p[p.length - 1].end[1] - p[0].at[1]) : Infinity;
};
WandRoom.MEET_CM = 2;                       // nearer than this the ends of a row meet
WandRoom.meets = (s, wallId) => WandRoom.endsApart(s, wallId) <= WandRoom.MEET_CM;
WandRoom.closingAngle = function (s, wallId) {
const row = WandRoom.row(s, wallId);
if (!row) return 90;
const turned = row.corners.reduce((sum, c) => sum + 180 - c, 0), meets = WandRoom.meets(s, wallId);
const angle = meets ? ((180 + turned) % 360 + 360) % 360 : turned - 180, clean = WandRoom.cleanAngle(angle);
if (clean != null || !meets) return clean || 90;
return angle <= 180 ? Math.min(170, Math.max(30, angle)) : Math.min(330, Math.max(190, angle));
};
WandRoom.footprint = function (w, item) {
const p = (a, d) => [w.at[0] + w.along[0] * a + w.out[0] * d, w.at[1] + w.along[1] * a + w.out[1] * d];
return { poly: [p(item.x, 0), p(item.x + item.width, 0), p(item.x + item.width, item.depth), p(item.x, item.depth)], from: item.from, to: item.to };
};
WandRoom.overlaps = function (a, b, tol = 0.05) {
if (Math.min(a.to, b.to) - Math.max(a.from, b.from) <= tol) return false;
for (const poly of [a.poly, b.poly]) for (let i = 0; i < 4; i++) {       // separating axis: the normals of both rectangles
const p = poly[i], q = poly[(i + 1) % 4], n = [q[1] - p[1], p[0] - q[0]], len = Math.hypot(n[0], n[1]) || 1;
const on = pts => pts.map(v => (v[0] * n[0] + v[1] * n[1]) / len), A = on(a.poly), B = on(b.poly);
if (Math.min(Math.max(...A), Math.max(...B)) - Math.max(Math.min(...A), Math.min(...B)) <= tol) return false;
}
return true;
};
WandRoom.items = function (s, wallId) {
const d = WandRoom.stateOf(s, wallId), H = d.wall.height, out = [];
for (const f of d.frames || []) {
const t = f.frameTypeId && (d.frameTypes || []).find(q => q.id === f.frameTypeId);
out.push({ id: f.id, name: f.name || f.id, kind: 'picture', x: f.x, width: f.width, depth: WandKind.depth(f, d.frameTypes), depthKnown: !!(f.depthCm || (t && t.depthCm)), from: H - f.y - f.height, to: H - f.y });
}
for (const z of (window.WandZones ? WandZones.list(d) : [])) {
if (z.kind !== 'furniture') continue;
out.push({ id: z.id, name: z.label || 'Möbel', kind: 'furniture', x: z.x, width: z.width, depth: (z.furniture && z.furniture.depthCm) || WandRoom.FURNITURE_DEPTH_CM, depthKnown: !!(z.furniture && z.furniture.depthCm), from: H - z.y - z.height, to: H - z.y });
}
return out;
};
WandRoom.forget = function (s, wallId) {
const room = _wrRoom(s, wallId);
if (room && window.WandLooseForm && s === window.state && WandWalls.wallsOf(s, room.id).some(w => w.letter)) if (WandLooseForm.put(WandLoose.drop(WandLooseForm.read(room.id), wallId), wallId)) return;
if (WandRoom.row(s, wallId)) _wrSeparate(s, wallId);
};
WandRoom.CORNER_DRILL_CM = { inside: 8, outside: 10 };
WandRoom.IN_FRONT_CM = 60;                 // furniture of the neighbour nearer than this stands "in front of" this wall
WandRoom.drillLimit = function (angle) {
const L = WandRoom.CORNER_DRILL_CM, rad = d => d * Math.PI / 180;
return angle < 180 ? Math.max(3, Math.round(L.inside / Math.tan(rad(angle / 2)) * 10) / 10)
: Math.max(L.outside, Math.round(L.outside / Math.tan(rad((360 - angle) / 2)) * 10) / 10);
};
WandRoom.cornerFindings = function (s, wallId) {
s = s || window.state;
wallId = wallId == null ? WandRoom.idOf(s) : wallId;
s = WandRoom.root(s);
const out = { collisions: [], touching: [], hidden: [], inFront: [], drill: [] };
if (!WandRoom.chain(s, wallId)) return out;
const plan = WandRoom.plan(s, wallId), me = plan.find(w => w.wallId === wallId), near = WandRoom.neighbours(s, wallId);
const mine = WandRoom.items(s, wallId), tag = i => ({ id: i.id, name: i.name, kind: i.kind });
for (const side of ['left', 'right']) {
const n = near[side];
if (!n || n.wallId === wallId) continue;
const them = plan.find(w => w.wallId === n.wallId), where = { wallId: n.wallId, letter: them.letter, side };
for (const b of WandRoom.items(s, n.wallId)) {
const fb = WandRoom.footprint(them, b);
const along = fb.poly.map(p => (p[0] - me.at[0]) * me.along[0] + (p[1] - me.at[1]) * me.along[1]);
const off = fb.poly.map(p => (p[0] - me.at[0]) * me.out[0] + (p[1] - me.at[1]) * me.out[1]);
const x0 = Math.max(0, Math.min(...along)), x1 = Math.min(me.width, Math.max(...along)), dist = Math.max(0, Math.min(...off));
const front = b.kind === 'furniture' && x1 - x0 > 0.5 && Math.max(...off) > 0 && dist < WandRoom.IN_FRONT_CM;
if (front) out.inFront.push({ ...where, theirs: tag(b), x: x0, width: x1 - x0, from: b.from, to: b.to, dist });
for (const a of mine) {
if (WandRoom.overlaps(WandRoom.footprint(me, a), fb)) {
(a.kind === 'picture' && b.kind === 'picture' ? out.collisions : out.touching).push({ ...where, mine: tag(a), theirs: tag(b) });
} else if (front && a.kind === 'picture' && Math.min(a.x + a.width, x1) - Math.max(a.x, x0) > 0.5 && Math.min(a.to, b.to) - Math.max(a.from, b.from) > 0.5) {
out.hidden.push({ ...where, mine: tag(a), theirs: tag(b), dist });
}
}
}
const d = WandRoom.stateOf(s, wallId), limit = WandRoom.drillLimit(n.angle);
const holes = [...WandZones.framesForCheck(d.frames, d), ...(window.WandLedge ? WandLedge.asFrames(d) : [])];
for (const f of holes) for (const p of f.drillPoints) {
const gap = side === 'left' ? p.x : me.width - p.x;
if (gap < limit - 0.05) out.drill.push({ ...where, mine: { id: f.id, name: f.name, kind: 'picture' }, x: p.x, y: p.y, dist: Math.round(gap * 10) / 10, limit, inside: n.angle < 180, angle: n.angle });
}
}
return out;
};
WandRoom.neighbourLanes = function (s, wallId, level) {
s = s || window.state;
wallId = wallId == null ? WandRoom.idOf(s) : wallId;
s = WandRoom.root(s);
const out = [], near = WandRoom.neighbours(s, wallId);
if (!WandRoom.chain(s, wallId)) return out;
const me = WandRoom.stateOf(s, wallId).wall, seen = new Set();
for (const side of ['left', 'right']) {
const n = near[side];
if (!n || seen.has(n.wallId) || n.wallId === wallId) continue;
seen.add(n.wallId);
const d = WandRoom.stateOf(s, n.wallId), letter = WandRoom.letter(s, n.wallId);
for (const z of WandZones.list(d)) {
if (!WandZones.kindOf(z).cables || WandZones.isFlue(z) || z.cables === 'none' || !(level || z.cables === 'both')) continue;
for (const q of WandZones.places(z)) {
const h = Math.max(WandZones.CABLE_LANE_CM, z.height), mid = d.wall.height - (q.y + z.height / 2);
const r = WandZones.clipToWall({ x: 0, y: me.height - mid - h / 2, width: me.width, height: h }, me);
if (r && r.height > 0) out.push({ reason: 'cable', zoneId: z.id, dir: 'waagrecht', thing: z.label, why: `waagrecht bei „${z.label}“ an Wand ${letter}, um die Ecke`, wallId: n.wallId, ...r });
}
}
}
return out;
};
WandRoom.NEARLY_CM = 1.5;                  // closer than this and not equal: probably meant to be equal
WandRoom.cornerReport = function (s, wallId, tol = 0.05) {
s = s || window.state;
wallId = wallId == null ? WandRoom.idOf(s) : wallId;
s = WandRoom.root(s);
const near = WandRoom.neighbours(s, wallId), out = [], say = d => (d <= tol ? 'equal' : d <= WandRoom.NEARLY_CM ? 'nearly' : 'free');
const pick = (id, side) => {
const d = WandRoom.stateOf(s, id), W = d.wall.width, gap = f => (side === 'left' ? f.x : W - f.x - f.width);
const f = [...(d.frames || [])].sort((a, b) => gap(a) - gap(b))[0];
if (!f) return null;
const low = d.wall.height - f.y - f.height;
return { id: f.id, name: f.name || f.id, gap: gap(f), top: low + f.height, middle: low + f.height / 2, bottom: low };
};
for (const side of ['left', 'right']) {
const n = near[side];
if (!n || n.wallId === wallId) continue;
const mine = pick(wallId, side), theirs = pick(n.wallId, side === 'left' ? 'right' : 'left'), both = mine && theirs;
out.push({ side, wallId: n.wallId, letter: WandRoom.letter(s, n.wallId), angle: n.angle, mine, theirs, gap: both ? say(Math.abs(mine.gap - theirs.gap)) : null,
heights: both ? ['top', 'middle', 'bottom'].map(k => ({ what: k, diff: Math.abs(mine[k] - theirs[k]), state: say(Math.abs(mine[k] - theirs[k])) })) : [] });
}
return out;
};
WandRoom.band = function (s, ids, o) {
s = WandRoom.root(s || window.state);
const row = WandRoom.row(s, ids[0]), bad = t => ({ ok: false, notes: [t], walls: [] }), say = (home, trade) => (window.WandHome && WandHome.on() ? home : trade);
if (!row || ids.length < 2) return bad(say('Wähl zwei verschiedene Wände.', 'Wähle mindestens zwei verbundene Wände.'));
const at = ids.map(id => row.wallIds.indexOf(id)), round = row.closed && ids.length === row.wallIds.length;
if (at.some((p, i) => p < 0 || (i && p !== at[i - 1] + 1))) return bad('Die Wände müssen nebeneinander liegen.');
const { count, width: w, height: h, gap, clear, centre } = o;
if (![w, h, centre].every(v => v > 0) || !(gap >= 0) || !(clear >= 0) || !(Number.isInteger(count) && count > 0)) return bad(say('Eine Zahl fehlt oder passt nicht.', 'Bitte alle Masse angeben.'));
const size = ids.map(id => _wrSize(s, id)), letter = ids.map(id => WandRoom.letter(s, id)), m = ids.length;
for (let i = 0; i < m; i++) if (centre + h / 2 > size[i].height || centre - h / 2 < 0) return bad(say(`An Wand ${letter[i]} ragt das Bild oben oder unten hinaus.`, `An Wand ${letter[i]} reicht die Höhe nicht.`));
const cap = size.map(z => Math.max(0, Math.floor((z.width - 2 * clear + gap + 1e-6) / (w + gap))));
const narrow = cap.findIndex(c => !c);
if (narrow >= 0) return bad(`Wand ${letter[narrow]} ist zu schmal für ein Bild mit diesem Abstand.`);
if (count < m) return bad(`Mindestens ${m} Bilder: eines pro Wand.`);
const group = c => c * w + (c - 1) * gap, inner = i => round || (i > 0 && i < m - 1);
for (let guard = 0; guard < 200; guard++) {
if (cap.reduce((a, b) => a + b, 0) < count) return bad(`Hier haben höchstens ${cap.reduce((a, b) => a + b, 0)} Bilder Platz.`);
const n = ids.map(() => 1);
for (let k = m; k < count; k++) {                            // the next picture goes to the emptiest wall
let best = -1;
for (let i = 0; i < m; i++) if (n[i] < cap[i] && (best < 0 || n[i] / size[i].width < n[best] / size[best].width - 1e-9)) best = i;
n[best]++;
}
const mid = n.map((c, i) => (size[i].width - group(c)) / 2), dist = i => (inner(i) ? mid[i] : clear);
const left = [], right = [];
for (let i = 0; i < m; i++) {
if (inner(i)) left[i] = right[i] = mid[i];
else if (i === 0) { right[i] = dist(1); left[i] = size[i].width - group(n[i]) - right[i]; }
else { left[i] = dist(i - 1); right[i] = size[i].width - group(n[i]) - left[i]; }
}
const over = left.findIndex((v, i) => Math.min(v, right[i]) < clear - 0.005);
if (over >= 0) { cap[over] = n[over] - 1; if (!cap[over]) return bad(`Wand ${letter[over]} ist zu schmal für ein Bild mit diesem Abstand.`); continue; }
const r = v => Math.round(v * 100) / 100;
return { ok: true, notes: [], walls: ids.map((id, i) => ({ wallId: id, letter: letter[i], left: r(left[i]), right: r(right[i]),
frames: Array.from({ length: n[i] }, (_, k) => ({ x: r(left[i] + k * (w + gap)), y: r(size[i].height - centre - h / 2), width: w, height: h })) })) };
}
return bad(say('Das passt nicht. Nimm weniger Bilder oder weniger Abstand.', 'Dafür finde ich keine Verteilung.'));
};
