window.WandRoom = window.WandRoom || {};
WandRoom.MAX_WALLS = 8;
WandRoom.PICTURE_DEPTH_CM = 2;          // when the frame type does not say (same as 3D)
WandRoom.FURNITURE_DEPTH_CM = 45;
WandRoom.cleanAngle = function (v) {
const n = typeof v === 'number' ? v : parseFloat(v);
return Number.isFinite(n) && ((n >= 30 && n <= 170) || (n >= 190 && n <= 330)) ? Math.round(n * 10) / 10 : null;
};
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
const wallIds = [], corners = [], src = Array.isArray(raw.corners) ? raw.corners : [];
raw.wallIds.forEach((id, i) => {
id = String(id);
if (!ids.includes(id) || wallIds.includes(id) || wallIds.length >= WandRoom.MAX_WALLS) return;
if (wallIds.length) corners.push(WandRoom.cleanAngle(src[i - 1]) || 90);     // the corner on this wall's left
wallIds.push(id);
});
if (wallIds.length < 2) return null;
const closed = raw.closed === true && wallIds.length >= 3;
const lines = (Array.isArray(raw.lines) ? raw.lines : []).filter(l => l && Number.isFinite(l.fromFloorCm) && l.fromFloorCm > 0 && l.fromFloorCm < 1000)
.slice(0, 12).map((l, i) => ({ id: String(l.id || `l${i + 1}`), fromFloorCm: Math.round(l.fromFloorCm * 100) / 100, label: String(l.label || '').slice(0, 40) }));
return { wallIds, corners, closed, closing: closed ? WandRoom.cleanAngle(raw.closing) || 90 : 90, lines };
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
WandRoom.letter = function (s, wallId) {
const row = WandRoom.row(s, wallId);
return row ? String.fromCharCode(65 + row.wallIds.indexOf(wallId)) : '';
};
WandRoom.neighbours = function (s, wallId) {
const row = WandRoom.row(s, wallId), out = { left: null, right: null };
if (!row) return out;
const ids = row.wallIds, i = ids.indexOf(wallId), n = ids.length;
if (i > 0) out.left = { wallId: ids[i - 1], angle: row.corners[i - 1] };
else if (row.closed) out.left = { wallId: ids[n - 1], angle: row.closing };
if (i < n - 1) out.right = { wallId: ids[i + 1], angle: row.corners[i] };
else if (row.closed) out.right = { wallId: ids[0], angle: row.closing };
return out;
};
WandRoom.join = function (s, wallId, side, otherId, angle) {
s = s || window.state;
const room = _wrRoom(s, wallId), a = WandRoom.cleanAngle(angle);
if (!room || room !== _wrRoom(s, otherId) || wallId === otherId || a == null) return false;
if (!WandRoom.joinable(s, wallId) || !WandRoom.joinable(s, otherId)) return false;
const row = room.row && room.row.wallIds.includes(wallId) ? room.row : { wallIds: [wallId], corners: [], closed: false, closing: 90, lines: [] };
const ids = row.wallIds, end = side === 'left' ? 0 : ids.length - 1;
if (row.closed || ids[end] !== wallId) return false;
if (ids.includes(otherId)) {                                  // the far end: the room closes
if (ids.length < 3 || ids[side === 'left' ? ids.length - 1 : 0] !== otherId) return false;
row.closed = true; row.closing = a;
} else {
if (ids.length >= WandRoom.MAX_WALLS || (room.row && room.row !== row && room.row.wallIds.includes(otherId))) return false;
if (room.row && room.row.wallIds.includes(otherId)) return false;
if (side === 'left') { ids.unshift(otherId); row.corners.unshift(a); } else { ids.push(otherId); row.corners.push(a); }
}
room.row = row;
return true;
};
WandRoom.separate = function (s, wallId) {
s = s || window.state;
const room = _wrRoom(s, wallId), row = WandRoom.row(s, wallId);
if (!row) return false;
let ids = row.wallIds.slice(), corners = row.corners.slice();
if (row.closed) {                                             // start the row right of the wall that leaves
const i = ids.indexOf(wallId), all = [...corners, row.closing];
ids = [...ids.slice(i + 1), ...ids.slice(0, i)];
corners = [...all.slice(i + 1), ...all.slice(0, i)].slice(0, ids.length - 1);
} else {
const i = ids.indexOf(wallId), left = i >= ids.length - 1 - i;      // keep the longer side
corners = left ? corners.slice(0, Math.max(0, i - 1)) : corners.slice(i + 1);
ids = left ? ids.slice(0, i) : ids.slice(i + 1);
}
room.row = ids.length >= 2 ? { ...row, wallIds: ids, corners, closed: false, closing: 90 } : null;
return true;
};
WandRoom.unclose = function (s, wallId) {
const row = WandRoom.row(s, wallId);
if (!row || !row.closed) return false;
row.closed = false; row.closing = 90;
return true;
};
WandRoom.setAngle = function (s, wallId, side, angle) {
const row = WandRoom.row(s, wallId), a = WandRoom.cleanAngle(angle);
if (!row || a == null) return false;
const i = row.wallIds.indexOf(wallId), k = side === 'left' ? i - 1 : i;
if (k >= 0 && k < row.corners.length) row.corners[k] = a;
else if (row.closed) row.closing = a;
else return false;
return true;
};
function _wrSize(s, id) { const w = WandWalls.dataOf(s, WandWalls.list(s).find(q => q.id === id)).wall; return { width: w.width, height: w.height }; }
WandRoom.unfold = function (s, wallId) {
s = s || window.state;
wallId = wallId == null ? s.activeWallId : wallId;
const row = WandRoom.row(s, wallId), ids = row ? row.wallIds : [wallId];
const sizes = ids.map(id => (id == null ? { width: s.wall.width, height: s.wall.height } : _wrSize(s, id))), top = Math.max(...sizes.map(z => z.height));
let x = 0;
return ids.map((id, i) => {
const o = { wallId: id, letter: row ? String.fromCharCode(65 + i) : '', x, y: top - sizes[i].height, width: sizes[i].width, height: sizes[i].height,
corner: row ? (i < ids.length - 1 ? row.corners[i] : row.closed ? row.closing : null) : null };       // the corner on its right
x += sizes[i].width;
return o;
});
};
WandRoom.plan = function (s, wallId) {
const flat = WandRoom.unfold(s, wallId);
let at = [0, 0], dir = 0;                                     // dir: radians, clockwise from +x
return flat.map(w => {
const along = [Math.cos(dir), -Math.sin(dir)], out = [along[1], -along[0]];
const end = [at[0] + along[0] * w.width, at[1] + along[1] * w.width];
const o = { wallId: w.wallId, letter: w.letter, width: w.width, height: w.height, at, along, out, end, corner: w.corner };
at = end;
if (w.corner != null) dir += (180 - w.corner) * Math.PI / 180;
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
WandRoom.forget = function (s, wallId) { if (WandRoom.row(s, wallId)) WandRoom.separate(s, wallId); };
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
if (!WandRoom.row(s, wallId)) return out;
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
if (!WandRoom.row(s, wallId)) return out;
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
if (r && r.height > 0) out.push({ reason: 'cable', zoneId: z.id, dir: 'waagrecht', why: `waagrecht bei „${z.label}“ an Wand ${letter}, um die Ecke`, wallId: n.wallId, ...r });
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
const row = WandRoom.row(s, ids[0]), bad = t => ({ ok: false, notes: [t], walls: [] });
if (!row || ids.length < 2) return bad('Wähle mindestens zwei verbundene Wände.');
const at = ids.map(id => row.wallIds.indexOf(id)), round = row.closed && ids.length === row.wallIds.length;
if (at.some((p, i) => p < 0 || (i && p !== at[i - 1] + 1))) return bad('Die Wände müssen nebeneinander liegen.');
const { count, width: w, height: h, gap, clear, centre } = o;
if (![w, h, centre].every(v => v > 0) || !(gap >= 0) || !(clear >= 0) || !(Number.isInteger(count) && count > 0)) return bad('Bitte alle Masse angeben.');
const size = ids.map(id => _wrSize(s, id)), letter = ids.map(id => WandRoom.letter(s, id)), m = ids.length;
for (let i = 0; i < m; i++) if (centre + h / 2 > size[i].height || centre - h / 2 < 0) return bad(`An Wand ${letter[i]} reicht die Höhe nicht.`);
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
return bad('Dafür finde ich keine Verteilung.');
};
