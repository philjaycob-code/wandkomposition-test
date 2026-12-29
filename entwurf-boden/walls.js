// ============================================================
// WANDKOMPOSITION — Rooms and walls ("Räume und Wände")
// ============================================================
// One project, several rooms, several walls per room. Same idea as the
// variants (variants.js), one level up:
//
//   state.rooms         [{ id, name }]
//   state.walls         [{ id, name, roomId, createdAt, updatedAt, data }]
//   state.activeWallId  id of the wall that is open | null
//
// A wall owns everything that is drawn and measured on it:
//
//   wall (size, type, zones, datums, hanging), frames, constraints,
//   decisions, groups, guides, guideLocks, variants, activeVariantId
//
// Shared by all walls of a project: frame types, the image pool, project
// settings and the id counters.
//
// The open wall IS the live state (state.wall, state.frames …); its `data`
// is null. Closed walls keep a deep copy. Switching swaps the two, so all
// other code keeps working on "the wall" without knowing about rooms.
//
// A project without walls has `walls: []`, `rooms: []` — exactly the old
// shape. The first "+ Wand" / "+ Raum" turns the wall on screen into
// "Wand 1" in "Raum 1". Every room has at least one wall; the last wall of
// a project cannot be deleted.
//
// Undo history belongs to the open wall: switching starts a fresh history.
// Creating, renaming and deleting rooms and walls is not an undo step;
// deleting asks first.
// ============================================================

window.WandWalls = window.WandWalls || {};

WandWalls.MAX_WALLS = 20;
WandWalls.MAX_ROOMS = 10;
// Walls of a room that meet at corners: room.row, see room.js (schema 16).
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

/** Wall data of any wall (read only): the live state for the open one. */
WandWalls.dataOf = function (s, w) {
  return w.data || s;
};

/** Deep copy of the open wall (heavy base64 dropped when IndexedDB has the image). */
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

/** An empty wall with the size of the one on screen. */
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

/**
 * Run one closed wall through the project sanitiser (same cleaning as the
 * open wall). Counters of `d` are raised past the wall's ids.
 */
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
  const used = new Set(list.map(x => x.id));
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
  const room = { id: _wwNextId(s.rooms, 'r'), name: _wwUniqueName(s.rooms.map(r => r.name), _wwName(name), 'Raum'), row: null };   // row: room.js
  s.rooms.push(room);
  return room;
}

function _wwNewWall(s, roomId, name) {
  const now = _wwNow();
  const names = WandWalls.wallsOf(s, roomId).map(w => w.name);
  const wall = { id: _wwNextId(s.walls, 'w'), name: _wwUniqueName(names, _wwName(name), 'Wand'),
                 roomId, createdAt: now, updatedAt: now, data: null };
  s.walls.push(wall);
  return wall;
}

/** Turn the single wall of an old-shape project into "Wand 1" in "Raum 1". */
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

/**
 * Add an empty wall and open it.
 * @param {object} [opts] roomId (default: room of the open wall), name
 * @returns {object|null} the new wall, null when the limit is reached
 */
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

/**
 * Add a room with one empty wall and open that wall.
 * @returns {{room: object, wall: object}|null} null when a limit is reached
 */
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

/** Open another wall. @returns {boolean} */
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

/**
 * Delete a wall. The open one hands over to a neighbour first (same room
 * if possible). The last wall of a project stays. A room that loses its
 * last wall goes with it.
 */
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
  s.walls = list.filter(x => x !== w);
  s.rooms = s.rooms.filter(r => s.walls.some(x => x.roomId === r.id));
  return true;
};

/** Delete a room with all its walls. The last room of a project stays. */
WandWalls.removeRoom = function (s, id) {
  s = s || window.state;
  const rooms = WandWalls.rooms(s);
  if (rooms.length < 2 || !rooms.some(r => r.id === id)) return false;
  const open = WandWalls.active(s);
  if (open && open.roomId === id) WandWalls.switchTo(s, s.walls.find(w => w.roomId !== id).id);
  s.walls = s.walls.filter(w => w.roomId !== id);
  s.rooms = rooms.filter(r => r.id !== id);
  return true;
};

/**
 * Frames of the whole project: every variant of every wall, the live ones
 * first. For changes to SHARED things (frame types, the image pool) that
 * must reach frames that are not on screen right now.
 */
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

/** Every IndexedDB image any frame of the project refers to. */
WandWalls.allImageIds = function (s) {
  return [...new Set(WandWalls.allFrames(s).map(f => f && f.imageId).filter(Boolean))];
};

/** Walls as saved: the open one without data (it is the state itself). */
WandWalls.forSave = function (s) {
  s = s || window.state;
  return _wwClone(WandWalls.list(s).map(w => w.id === s.activeWallId ? { ...w, data: null } : w));
};

/** Short facts about one wall, for lists: size (cm), pictures, variants. */
WandWalls.summary = function (s, w) {
  const d = WandWalls.dataOf(s, w);
  return {
    width: d.wall.width, height: d.wall.height,
    frames: (d.frames || []).length,
    variants: (d.variants || []).length,
  };
};

/**
 * Clean stored rooms and walls (load / import). Closed walls run through
 * the same sanitiser as the open one; counters are raised past their ids.
 * Warnings are prefixed with the wall's name.
 */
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
    // The limit is for creating (createRoom). A file with more keeps them, up to a far ceiling that bounds a broken file, and says so when it cuts.
    if (rooms.length >= WandWalls.MAX_ROOMS * 10) { if (!cutRooms++) warnings.push(`Zu viele Räume in der Datei — nur die ersten ${WandWalls.MAX_ROOMS * 10} wurden übernommen.`); continue; }
    rooms.push({ id, name: _wwUniqueName(rooms.map(x => x.name), _wwName(r.name), 'Raum'), row: r.row });
  }

  // A lost active id: the wall without stored data is the open one.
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
    // As for rooms: never cut silently at the limit for creating (create). Before, wall 21 and its pictures were gone without a word.
    if (walls.length >= WandWalls.MAX_WALLS * 10) { if (!cutWalls++) warnings.push(`Zu viele Wände in der Datei — nur die ersten ${WandWalls.MAX_WALLS * 10} wurden übernommen.`); continue; }
    let roomId = w.roomId == null ? '' : String(w.roomId);
    if (!rooms.some(r => r.id === roomId)) {
      if (!rooms.length) rooms.push({ id: 'r1', name: 'Raum 1', row: null });
      roomId = rooms[0].id;
    }
    const names = walls.filter(x => x.roomId === roomId).map(x => x.name);
    const name = _wwUniqueName(names, _wwName(w.name), 'Wand');
    let data = null;
    if (w.id !== d.activeWallId) {
      // A closed wall without stored data has nothing to show. Drop it, say so.
      if (!w.data || typeof w.data !== 'object' || !w.data.wall || typeof w.data.wall !== 'object') {
        warnings.push(`${name}: keine gespeicherten Daten — Wand entfernt.`);
        continue;
      }
      data = w.data;
      const own = [];
      _wwClean(d, data, own, sanitize);
      for (const msg of own) warnings.push(`${name}: ${msg}`);
    }
    walls.push({ id: w.id, name, roomId, createdAt: w.createdAt || null, updatedAt: w.updatedAt || null, data });
  }

  // Exactly one open wall (data null), or none at all.
  if (walls.length && !walls.some(w => w.id === d.activeWallId)) {
    warnings.push('Geöffnete Wand nicht gefunden — die Wand auf dem Bildschirm als eigene Wand übernommen.');
    if (walls.length >= WandWalls.MAX_WALLS * 10) walls.pop();
    const cur = { id: _wwNextId(walls, 'w'), name: 'Aktuelle Wand', roomId: rooms[0].id, createdAt: null, updatedAt: null, data: null };
    walls.push(cur);
    d.activeWallId = cur.id;
  }
  if (!walls.length) d.activeWallId = null;
  d.walls = walls;
  d.rooms = walls.length ? rooms.filter(r => walls.some(w => w.roomId === r.id)) : [];
  // Rows (room.js): only walls that still exist and are in this room (a stair no longer keeps a wall out).
  for (const r of d.rooms) {
    const ok = walls.filter(w => w.roomId === r.id).map(w => w.id);
    r.row = window.WandRoom ? WandRoom.sanitizeRow(r.row, ok) : null;
  }
};
