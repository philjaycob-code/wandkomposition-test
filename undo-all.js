window.WandUndo = window.WandUndo || {};
(function () {
const U = window.WandUndo, J = JSON.stringify, ROOM = ['row', 'loose', 'place', 'floor'];
const key = w => `${w.id}|${w.createdAt}`, walls = () => WandWalls.list(state), rooms = () => WandWalls.rooms(state);
const texts = new Map(), numbers = new Map(), tables = new Map();      // number → text, text → number, number → table as read
const gone = new Map(), goneRooms = new Map();                         // key → wall, id → room
let last = 0, busy = 0;
const _put = text => { let n = numbers.get(text); if (!n) { n = ++last; numbers.set(text, n); texts.set(n, text); } return n; };
const _light = f => { if (!f || !f.imageId || !('imageDataUrl' in f)) return f; const { imageDataUrl, ...rest } = f; return rest; };
const _layout = d => { const out = {}; for (const k of WandWalls.LAYOUT_KEYS) out[k] = k === 'frames' ? (d[k] || []).map(f => WandThumbs.note(_light(f))) : d[k] || []; return J(out); };
const _ideas = d => (d.variants || []).filter(v => v.layout && v.id !== d.activeVariantId).map(v => [v.id, _put(_layout(v.layout))]);
U.extra = function () {
if (!state.activeWallId || !WandWalls.active(state)) return {};
const table = {
rooms: rooms().map(r => { const o = { id: r.id }; for (const k of ROOM) o[k] = r[k]; return o; }),
walls: walls().map(w => {
const open = w.id === state.activeWallId, d = open ? state : w.data;
return { k: key(w), id: w.id, in: w.roomId, place: w.place, letter: w.letter, idea: d.activeVariantId || null, w: open ? null : _put(J(WandMounting.without(d.wall))), l: open ? null : _put(_layout(d)), o: _ideas(d) };
}),
};
const row = WandRoom.row(state, state.activeWallId);
return { all: _put(J(table)), wallId: state.activeWallId, ...(row ? { room: { row } } : {}) };      // `room`: this wall stands in a row (variants-ui.js)
};
const _allOf = step => { const m = /^\{"all":(\d+)/.exec(step || ''); return m ? Number(m[1]) : null; };
const _table = n => { if (n == null || !texts.has(n)) return null; if (!tables.has(n)) tables.set(n, JSON.parse(texts.get(n))); return tables.get(n); };
function _read(d, e) {
const ideas = { [e.idea || '']: e.l == null ? _layout(d) : texts.get(e.l) };
for (const [id, n] of e.o) ideas[id] = texts.get(n);
return { wall: e.w == null ? J(d.wall) : texts.get(e.w), ideas };
}
const _same = (d, e, d2, e2) => {
if (e.w != null && e.w === e2.w && e.l === e2.l && J(e.o) === J(e2.o)) return true;
const a = _read(d, e), b = _read(d2, e2);
return a.wall === b.wall && Object.keys(b.ideas).every(k => !(k in a.ideas) || a.ideas[k] === b.ideas[k]);
};
function _diff(a, A, b, B) {
const was = new Map(A.walls.map(e => [e.k, e])), then = new Map(A.rooms.map(r => [r.id, r])), now = new Set(B.walls.map(e => e.k)), W = [], R = new Set();
for (const r of B.rooms) if (!then.has(r.id) || J(then.get(r.id)) !== J(r)) R.add(r.id);
for (const e of B.walls) {
const x = was.get(e.k);
if (!x || !_same(a, x, b, e)) W.push(e.id);
if (!x || x.in !== e.in || J([x.place, x.letter]) !== J([e.place, e.letter])) R.add(e.in);
}
for (const x of A.walls) if (!now.has(x.k) && B.rooms.some(r => r.id === x.in)) R.add(x.in);
return { walls: W, rooms: [...R] };
}
U.changed = function (from, to) {
const A = _table(_allOf(from)), B = _table(_allOf(to));
return A && B ? _diff(JSON.parse(from), A, JSON.parse(to), B) : { walls: [], rooms: [] };
};
U.at = function (step) {
const n = _allOf(step), B = _table(n); if (!B) return null;
const b = JSON.parse(step), layout = n => { const l = JSON.parse(texts.get(n)); WandThumbs.back(l.frames); return l; };
WandThumbs.back(b.frames); WandThumbs.back(b.imageAssets);
return { ...b, activeWallId: b.wallId, rooms: JSON.parse(J(B.rooms)), walls: B.walls.map(e => ({ id: e.id, roomId: e.in, place: e.place, letter: e.letter, data: e.w == null ? null : { wall: JSON.parse(texts.get(e.w)), ...layout(e.l) } })) };
};
function _open(id) {
if (id === state.activeWallId) return true;
const flat = window.WandFull && WandFull.on() ? WandRoomUI.flat() : null, u = flat && flat.find(q => q.wallId === id), k = state.view.pxPerCm * state.view.zoom;
if (!WandWalls.switchTo(state, id)) return false;
if (u) for (const v of [state.view, WandFull._held]) if (v) { v.panX += u.x * k; v.panY += u.y * k; }
return true;
}
const _sort = (list, order, name) => { const at = new Map(order.map((q, i) => [q, i])); return list.map((x, i) => [at.has(name(x)) ? at.get(name(x)) : order.length + i, x]).sort((p, q) => p[0] - q[0]).map(p => p[1]); };
let _go = null;      // between the two halves: the step that is put back, and the one it is left from
U.open = function (to, from) {
const b = JSON.parse(to), B = _table(b.all), a = JSON.parse(from), A = _table(a.all), start = state.activeWallId, row = start && WandRoom.chain(state, start);
_go = { b, B, a, A, start, near: new Set(row ? row.wallIds : [start]) };
if (!B) return !b.wallId || !state.activeWallId || _open(b.wallId);
const kept = A ? A.walls.filter(e => !B.walls.some(q => q.k === e.k)).map(e => e.k) : [];
for (const r of B.rooms) if (!rooms().some(q => q.id === r.id) && goneRooms.has(r.id)) state.rooms.push(goneRooms.get(r.id));
for (const e of B.walls) if (!walls().some(w => key(w) === e.k) && gone.has(e.k)) state.walls.push(gone.get(e.k));
for (const w of walls()) gone.delete(key(w));
for (const r of rooms()) goneRooms.delete(r.id);
if (!_open(b.wallId)) return false;
const idea = (B.walls.find(e => e.id === b.wallId) || {}).idea;                   // a step belongs to one idea: never write it over another
if (idea && idea !== state.activeVariantId && !WandVariants.switchTo(state, idea)) return false;
for (const w of walls().filter(q => kept.includes(key(q)))) { gone.set(key(w), w); state.walls = walls().filter(q => q !== w); }      // a wall neither step knows stays
for (const r of rooms().filter(q => A && A.rooms.some(x => x.id === q.id) && !B.rooms.some(x => x.id === q.id) && !walls().some(w => w.roomId === q.id))) { goneRooms.set(r.id, r); state.rooms = rooms().filter(q => q !== r); }
state.walls = _sort(state.walls, B.walls.map(e => e.k), key);
state.rooms = _sort(state.rooms, B.rooms.map(r => r.id), r => r.id);
return true;
};
U.knows = () => !!(_go && _go.B);
U.finish = function () {
const { b, B, a, A, start, near } = _go; _go = null;
const layout = text => { const l = JSON.parse(text); WandThumbs.back(l.frames); return l; };
if (B) {
const was = new Map(A ? A.walls.map(e => [e.k, e]) : []), then = new Map(A ? A.rooms.map(r => [r.id, r]) : []), differ = (x, y, k) => !x || J(x[k]) !== J(y[k]), set = (o, k, v) => { if (v === undefined) delete o[k]; else o[k] = JSON.parse(J(v)); };
for (const e of B.walls) {
const w = walls().find(q => key(q) === e.k), x = was.get(e.k); if (!w) continue;
if (!x || x.in !== e.in) w.roomId = e.in;
for (const k of ['place', 'letter']) if (differ(x, e, k)) set(w, k, e[k]);
const open = w.id === state.activeWallId, d = open ? state : w.data, now = _read(b, e), old = x && _read(a, x);
if (!open && (!old || old.wall !== now.wall)) d.wall = { ...JSON.parse(now.wall), mounting: d.wall.mounting || null };
for (const [id, text] of Object.entries(now.ideas)) {
if (old && old.ideas[id] === text) continue;
if ((d.activeVariantId || '') === id) { if (!open) Object.assign(d, layout(text)); continue; }
const v = (d.variants || []).find(q => q.id === id && q.layout);      // an idea deleted since stays deleted
if (v) v.layout = layout(text);
}
}
for (const r of B.rooms) {
const room = rooms().find(q => q.id === r.id), x = then.get(r.id); if (!room) continue;
for (const k of ROOM) if (differ(x, r, k)) set(room, k, k === 'row' ? WandRoom.sanitizeRow(r.row, WandWalls.wallsOf(state, r.id).map(w => w.id)) : r[k]);
}
const d = A && _diff(a, A, b, B), hit = d && (id => { const w = walls().find(q => q.id === id); return !!w && (d.walls.includes(id) || d.rooms.includes(w.roomId)); });
const to = d && (d.walls.length || d.rooms.length) ? [b.wallId, start, ...d.walls, ...walls().filter(w => d.rooms.includes(w.roomId)).map(w => w.id)].find(hit) : null;
if (to && to !== state.activeWallId && _open(to)) { state.selectedFrameId = null; state.selectedFrameIds = new Set(); if (state.ui) state.ui._lastSolvedPos = state.ui._ledge = null; }
if (state.activeWallId !== start && !near.has(state.activeWallId)) {      // another room, or a wall on its own: whole on screen
cancelCameraAnimation(); Object.assign(state.view, computeFitView());
if (window.WandLocalImages) WandLocalImages.preloadProjectImages(state.frames).then(n => { if (n > 0) render(); }).catch(err => console.warn('[Undo] Image preload failed:', err));
}
}
U.settle();
};
U.settle = () => { const i = state.historyIndex; if (i >= 0 && i < state.history.length) state.history[i] = getSnapshot(); };
U.keep = function (fn, how) {
if (window.WandImagePool && WandImagePool.readStep) WandImagePool.readStep();      // photos on their way in: their step belongs to the history that stays
if (window.WandFlatForm && (state.history || []).length) WandFlatForm.followed();      // before fn: it starts a history of its own, and what was before would be forgotten
const h = state.history, i = state.historyIndex;
busy++;
try { fn(); } finally { busy--; state.history = h; state.historyIndex = i; }
if (how === 'replace' && i >= 0) { U.settle(); U.sweep(); updateUndoRedoButtons(); } else saveToHistory();
};
U.tookAway = function (list, roomList) {
for (const w of list) gone.set(key(w), w);
for (const r of roomList) goneRooms.set(r.id, r);
};
WandWalls.taken = () => [...[...gone.values()].map(w => w.id), ...goneRooms.keys()];
U.sweep = function () {
if (busy) return;                                                          // the history is only set aside for a moment
const live = new Set(), K = new Set(), R = new Set();
for (const s of state.history || []) {
const n = _allOf(s), t = n != null && !live.has(n) && _table(n);
if (!t) continue;
live.add(n);
for (const r of t.rooms) R.add(r.id);
for (const e of t.walls) { K.add(e.k); for (const q of [e.w, e.l, ...e.o.map(o => o[1])]) if (q != null) live.add(q); }
}
for (const [n, text] of texts) if (!live.has(n)) { texts.delete(n); numbers.delete(text); tables.delete(n); }
for (const k of [...gone.keys()]) if (!K.has(k) || walls().some(w => key(w) === k)) gone.delete(k);
for (const id of [...goneRooms.keys()]) if (!R.has(id) || rooms().some(r => r.id === id)) goneRooms.delete(id);
};
U.forget = function () { if (busy) return; gone.clear(); goneRooms.clear(); U.sweep(); };
U.texts = () => [...texts.values(), ...[...gone.values()].map(w => J(w.data))];
U.map = function (text, inWalls) {
for (const [n, was] of [...texts]) { const now = text(was); if (now !== was) { texts.set(n, now); numbers.delete(was); numbers.set(now, n); tables.delete(n); } }
inWalls([...gone.values()]);
};
U.gone = gone;
})();
