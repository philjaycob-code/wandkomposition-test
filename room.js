// ============================================================
// WANDKOMPOSITION — The walls of a room, side by side (docs/ROOM_PLAN.md)
// ============================================================
// A room can hold a ROW: walls that meet at corners, from left to right as
// one stands in the room (seen from above: clockwise).
//
//   room.row = { wallIds: ['w2','w1'], corners: [90], closed: false, closing: 90, lines: [] }
//
//   corners[i]   angle IN THE ROOM between wallIds[i] and wallIds[i + 1], in
//                degrees: below 180 an inside corner, above an outside one
//   closed       the last wall meets the first again (angle: `closing`)
//
// A wall stays a wall: every picture hangs on one wall, in that wall's own
// centimetres. This file only answers what walls are to each other:
//
//   stateOf(s, wallId)      any wall, also a parked one, as checks and exports take it
//   row / letter / neighbours / unfold   order, names, the walls laid flat
//   plan(s, wallId)         the walls on the floor (cm), from widths and angles
//   footprint / overlaps    what a picture or a piece of furniture takes up on
//                           the floor, and whether two of them meet
//   join / separate / setAngle           the only functions that write
//
// Pure: no DOM. Schema 16 (project-storage.js). Not part of undo yet.
// ============================================================

window.WandRoom = window.WandRoom || {};

WandRoom.MAX_WALLS = 8;
WandRoom.PICTURE_DEPTH_CM = 2;          // when the frame type does not say (same as 3D)
WandRoom.FURNITURE_DEPTH_CM = 45;

/** A corner's angle in degrees, or null: 30…170 inside, 190…330 outside. */
WandRoom.cleanAngle = function (v) {
  const n = typeof v === 'number' ? v : parseFloat(v);
  return Number.isFinite(n) && ((n >= 30 && n <= 170) || (n >= 190 && n <= 330)) ? Math.round(n * 10) / 10 : null;
};

/** Nobody has a protractor: mark `arm` cm from the corner on both walls, measure from mark to mark. */
WandRoom.angleFromChord = function (cm, arm = 100) {
  const c = Number(cm);
  return c > 0 && c <= 2 * arm ? WandRoom.cleanAngle(2 * Math.asin(c / (2 * arm)) * 180 / Math.PI) : null;
};
/** The other way round; outside corners are measured on the room side they open to (360 − angle). */
WandRoom.chordFromAngle = (deg, arm = 100) => 2 * arm * Math.sin((deg > 180 ? 360 - deg : deg) * Math.PI / 360);

WandRoom.stateOf = function (s, wallId) {
  s = s || window.state;
  const w = WandWalls.list(s).find(q => q.id === wallId);
  if (!w || !w.data || w.id === s.activeWallId) return s;
  const d = w.data, view = Object.create(s);
  view.wall = d.wall;
  for (const k of WandWalls.LAYOUT_KEYS) view[k] = Array.isArray(d[k]) ? d[k] : [];
  view.variants = Array.isArray(d.variants) ? d.variants : [];
  view.activeVariantId = view.variants.length ? d.activeVariantId : null;
  view.selectedFrameIds = new Set();
  view.selectedFrameId = null;
  return view;
};

/** Staircase walls keep their own code and are not joined. */
WandRoom.joinable = function (s, wallId) {
  const w = WandWalls.list(s).find(q => q.id === wallId);
  return !!w && WandWalls.dataOf(s, w).wall.type !== 'staircase';
};

/**
 * Clean a stored row. `ids`: the walls of this room that may be in a row.
 * Fewer than two walls left: null.
 */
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

/** The row a wall is in, or null. */
WandRoom.row = function (s, wallId) {
  s = s || window.state;
  const room = _wrRoom(s, wallId == null ? s.activeWallId : wallId);
  return room && room.row && room.row.wallIds.includes(wallId == null ? s.activeWallId : wallId) ? room.row : null;
};

/** 'A', 'B' … by place in the row; '' for a wall on its own. */
WandRoom.letter = function (s, wallId) {
  const row = WandRoom.row(s, wallId);
  return row ? String.fromCharCode(65 + row.wallIds.indexOf(wallId)) : '';
};

/** { left, right }: each null or { wallId, angle } — the wall behind that corner. */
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

/**
 * Put `otherId` next to `wallId`. Both must be in the same room; `wallId` is
 * the end of its row on that side (or alone), `otherId` is alone — or the far
 * end of the same row, which closes the room.
 * @param {'left'|'right'} side
 * @returns {boolean}
 */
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

/**
 * Take a wall out of its row. Its pictures stay on it. A wall from the middle
 * leaves the longer part joined; a closed room opens at that place.
 */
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

/** Change the corner on one side of a wall. */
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

/**
 * The walls of the row laid flat, left to right, floors on one line (cm).
 * `x`: where the wall starts; `y`: its top, measured from the top of the highest wall.
 * A wall on its own: just itself.
 */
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

/**
 * The walls on the floor. Seen from above, x to the right, y up; the first
 * wall runs along x, the room lies below it (so the row turns clockwise).
 * Per wall: `at` its left end, `along` the direction to its right end,
 * `out` the direction into the room (unit vectors), `end` its right end.
 */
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

/** How far a closed room misses closing (cm); 0 for an open row. */
WandRoom.closingGap = function (s, wallId) {
  const row = WandRoom.row(s, wallId), p = row && row.closed ? WandRoom.plan(s, wallId) : null;
  return p ? Math.hypot(p[p.length - 1].end[0], p[p.length - 1].end[1]) : 0;
};

/**
 * What a thing on a wall takes up: a rectangle on the floor and a span above it.
 * @param {object} w    one entry of plan()
 * @param {object} item { x, width, depth, from, to } — along the wall, out of it, above the floor (cm)
 */
WandRoom.footprint = function (w, item) {
  const p = (a, d) => [w.at[0] + w.along[0] * a + w.out[0] * d, w.at[1] + w.along[1] * a + w.out[1] * d];
  return { poly: [p(item.x, 0), p(item.x + item.width, 0), p(item.x + item.width, item.depth), p(item.x, item.depth)], from: item.from, to: item.to };
};

/** Do two footprints share floor and height by more than `tol` cm? Touching is not overlapping. */
WandRoom.overlaps = function (a, b, tol = 0.05) {
  if (Math.min(a.to, b.to) - Math.max(a.from, b.from) <= tol) return false;
  for (const poly of [a.poly, b.poly]) for (let i = 0; i < 4; i++) {       // separating axis: the normals of both rectangles
    const p = poly[i], q = poly[(i + 1) % 4], n = [q[1] - p[1], p[0] - q[0]], len = Math.hypot(n[0], n[1]) || 1;
    const on = pts => pts.map(v => (v[0] * n[0] + v[1] * n[1]) / len), A = on(a.poly), B = on(b.poly);
    if (Math.min(Math.max(...A), Math.max(...B)) - Math.max(Math.min(...A), Math.min(...B)) <= tol) return false;
  }
  return true;
};

/**
 * Everything on a wall that takes up room: pictures (kind 'picture') and
 * furniture (kind 'furniture'), each { id, name, kind, x, width, depth, from, to }.
 */
WandRoom.items = function (s, wallId) {
  const d = WandRoom.stateOf(s, wallId), H = d.wall.height, out = [];
  for (const f of d.frames || []) {
    const t = f.frameTypeId && (d.frameTypes || []).find(q => q.id === f.frameTypeId);
    out.push({ id: f.id, name: f.name || f.id, kind: 'picture', x: f.x, width: f.width, depth: (t && t.depthCm) || WandRoom.PICTURE_DEPTH_CM, depthKnown: !!(t && t.depthCm), from: H - f.y - f.height, to: H - f.y });
  }
  for (const z of (window.WandZones ? WandZones.list(d) : [])) {
    if (z.kind !== 'furniture') continue;
    out.push({ id: z.id, name: z.label || 'Möbel', kind: 'furniture', x: z.x, width: z.width, depth: (z.furniture && z.furniture.depthCm) || WandRoom.FURNITURE_DEPTH_CM, depthKnown: !!(z.furniture && z.furniture.depthCm), from: H - z.y - z.height, to: H - z.y });
  }
  return out;
};

/** A wall is going: its row must not keep it. Called by WandWalls.remove / removeRoom. */
WandRoom.forget = function (s, wallId) { if (WandRoom.row(s, wallId)) WandRoom.separate(s, wallId); };
