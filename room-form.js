window.WandForm = window.WandForm || {};
(function () {
const HERE = '*';                          // the wall of a project that has no list of walls yet
const wallOf = id => WandWalls.list(state).find(w => w.id === id), view = id => (id === HERE ? state : WandRoom.stateOf(state, id));
const name = f => WandChecks.called(f).replace(/^„(.*)“$/, '$1');
const same = (a, b) => Math.abs(a - b) < 0.005;
function _ideas(d) {
const list = Array.isArray(d.variants) ? d.variants : [], say = v => `Idee ${String.fromCharCode(65 + list.indexOf(v))}`;
return [{ v: null, name: '', frames: d.frames || [], constraints: d.constraints || [] }, ...list.filter(v => v && v.layout).map(v => ({ v, name: say(v), frames: v.layout.frames || [], constraints: v.layout.constraints || [] }))];
}
function _nailed(d) {
const m = WandMounting.get(d), off = h => h && h.plan && h.plan.left === WandMounting.OFF_WALL;
return new Set([...Object.keys(m.marks), ...Object.keys(m.putOff), ...Object.keys(m.hung).filter(id => !off(m.hung[id]))]);
}
const _widthRule = c => c.enabled !== false && (c.type === 'WALL_CENTER_H' || (c.type === 'MIN_DIST_EDGE' && c.edge === 'right'));
function _least(d) {
const W = d.wall.width; let min = 0, by = null;
const need = (cm, what) => { if (cm > min + 0.005) { min = cm; by = what; } };
for (const i of _ideas(d)) {
const pic = f => ({ kind: 'picture', name: name(f), id: f.id, idea: i.name || null }), moves = new Set();
for (const c of i.constraints.filter(_widthRule)) {
const ids = WandRules.frameIds(c), tied = WandSolver.tied({ constraints: i.constraints }, ids), F = i.frames.filter(f => tied.has(f.id));
if (!F.length) continue;
const l = Math.min(...F.map(f => f.x)), r = Math.max(...F.map(f => f.x + f.width)), out = F.reduce((a, f) => (Math.max(W / 2 - f.x, f.x + f.width - W / 2) > Math.max(W / 2 - a.x, a.x + a.width - W / 2) ? f : a));
need(c.type === 'WALL_CENTER_H' ? 2 * Math.max(W / 2 - l, r - W / 2) : W - l, pic(out));
F.forEach(f => moves.add(f.id));
}
for (const f of i.frames) if (!moves.has(f.id)) need(f.x + f.width, pic(f));
}
for (const z of WandZones.list(d)) if (z.kind !== 'no-drill') need(z.x + z.width, { kind: z.kind === 'furniture' ? 'furniture' : z.kind, name: z.label || '', id: z.id, idea: null });
if (d.wall.type === 'staircase' && d.wall.staircase) need(Math.max(d.wall.staircase.startXcm || 0, d.wall.staircase.endXcm || 0), { kind: 'stairs', name: 'Treppe', id: null, idea: null });
return { min: Math.min(W, Math.round(min * 100) / 100), by };
}
function _wall(id) {
const d = view(id), W = d.wall.width, other = WandMounting.otherWidth(d), nailed = _nailed(d), { min, by } = _least(d);
const right = WandZones.list(d).find(z => z.kind !== 'no-drill' && WandZones.kept(z, d.wall, ['right']) && !WandMounting.fromLeft(z, d));
const hold = nailed.size ? 'holes' : other != null ? 'measured' : right ? 'thing' : null;
const used = _ideas(d).some(i => i.frames.length) || WandZones.list(d).length > 0 || nailed.size > 0 || other != null || d.wall.type === 'staircase' || !!d.wall.slope || (d.wall.datums || []).length > 0 || !!(d.wall.studs && (d.wall.studs.found || []).length);
const own = id === HERE ? null : wallOf(id).letter;
return { id, len: W, sure: WandReady.widthSure(d), hold, min, by, used, ...(own ? { letter: own } : {}), ...(hold === 'thing' ? { holdBy: { kind: right.kind, name: right.label || '', id: right.id, idea: null } } : {}), ...(other != null ? { holdCm: other } : {}) };
}
WandForm.wall = _wall;
const _key = (row, walls) => JSON.stringify([row && [row.wallIds, row.corners, row.closed, row.closing, row.first, row.angleSure], walls.map(w => [w.id, w.len, w.sure, w.hold, w.used])]);
WandForm.read = function (wallId = state.activeWallId, pose) {
const row = wallId == null ? null : WandRoom.row(state, wallId), ids = row ? row.wallIds : [wallId == null ? HERE : wallId], walls = ids.map(_wall);
const turns = ids.map((id, i) => ({ deg: !row ? 90 : i < row.corners.length ? row.corners[i] : row.closing, sure: !!(row && row.angleSure[i]) }));
return WandGeo.shape({ walls, turns, closed: !!(row && row.closed), first: row ? row.wallIds.indexOf(row.first) : 0, pose, key: _key(row, walls), ...(walls.some(w => w.letter) ? { taken: _beside(walls).map(w => w.letter).filter(Boolean) } : {}) });
};
const _beside = walls => { const me = wallOf(walls[0].id); return me ? WandWalls.wallsOf(state, me.roomId).filter(w => w.letter && !walls.some(q => q.id === w.id)) : []; };
function _settle(was, stay) {
const wall = state.wall, now = wall.width, F = state.frames, ui = state.ui = state.ui || {}, moved = [], rested = [];
if (!F.length) return { moved, rested };
const rules = state.constraints.filter(c => c.enabled !== false), at = () => new Map(F.map(f => [f.id, f])), from = new Map(F.map(f => [f.id, f.x]));
const still = stay.size ? WandSolver.tied(state, [...stay].filter(id => from.has(id))) : new Set(), locked = F.filter(f => still.has(f.id) && !f.locked);
const fresh = () => { ui._lastSolvedPos = null; ui._ledge = null; ui._ledgeMoved = null; };
const run = () => { ui._lastSolvedPos = null; return solve().pos; };
fresh(); wall.width = was;
const met = rules.filter(c => _met(c, at()));
rememberRules();
for (const f of locked) f.locked = true;
try {
const before = run();
wall.width = now;
const put = pos => { for (const f of F) { const p = pos[f.id]; if (p && !f.locked && !still.has(f.id) && !same(p.x, f.x)) f.x = p.x; } };
const after = run();
put(Object.fromEntries(Object.entries(after).filter(([id, p]) => !before[id] || !same(p.x, before[id].x))));
if (met.some(c => !_met(c, at()) && !WandRules.referencesAny(c, still))) put((_comeBack([]) || { pos: {} }).pos);
} finally { wall.width = now; for (const f of locked) f.locked = false; fresh(); }
if (still.size) for (const c of met) if (WandRules.referencesAny(c, still) && !_met(c, at())) { c.enabled = false; rested.push({ id: c.id, text: typeof describeConstraint === 'function' ? describeConstraint(c) : c.type }); }
for (const f of F) if (!same(f.x, from.get(f.id))) moved.push({ id: f.id, name: name(f), from: from.get(f.id), to: f.x });
return { moved, rested };
}
function _setWidth(width, news) {
const wall = state.wall, was = wall.width, id = state.activeWallId, stay = _nailed(state), kept = [];
if (same(was, width)) return;
for (const z of WandZones.list(state)) if (z.from && z.from.right !== undefined && WandMounting.fromLeft(z)) { const { right, ...rest } = z.from; if (Object.keys(rest).length) z.from = rest; else delete z.from; }
for (const z of WandZones.list(state)) { const k = WandZones.kept(z, wall); if (k && !stay.has(z.id)) kept.push([z, k, z.x]); }
const before = new Set(_out(was).map(o => `${o.idea}|${o.id}`));
wall.width = width;
for (const [z, k, x] of kept) { WandZones.keep(z, k, wall); if (!same(z.x, x)) news.things.push({ wallId: id, id: z.id, name: z.label || '', from: x, to: z.x }); }
const add = (r, idea) => { news.moved.push(...r.moved.map(m => ({ wallId: id, idea, ...m }))); news.rested.push(...r.rested.map(m => ({ wallId: id, idea, ...m }))); };
add(_settle(was, stay), '');
const live = Object.fromEntries(WandVariants.LAYOUT_KEYS.map(k => [k, state[k]]));
try {
for (const i of _ideas(state).slice(1)) {
for (const k of WandVariants.LAYOUT_KEYS) state[k] = i.v.layout[k] = Array.isArray(i.v.layout[k]) ? i.v.layout[k] : [];
add(_settle(was, stay), i.name);
}
} finally { Object.assign(state, live); }
for (const o of _out(width)) news.out.push({ wallId: id, ...o, fresh: !before.has(`${o.idea}|${o.id}`) });
}
function _out(width) {
const w = { ...state.wall, width }, over = q => Math.max(q.x + q.width - width, -q.x), up = f => (window.WandShape && WandShape.slope(w) ? Number(WandShape.over(f, w).cm) || 0 : 0);
return [..._ideas(state).flatMap(i => i.frames.map(f => ({ id: f.id, name: name(f), kind: 'picture', idea: i.name, cm: Math.max(over(f), up(f)) }))),
...WandZones.list(state).filter(z => z.kind !== 'no-drill').map(z => ({ id: z.id, name: z.label || '', kind: z.kind, idea: '', cm: over(z) }))].filter(o => o.cm > 0.05);
}
const KEEP = () => ['wall', 'rooms', 'walls', 'activeWallId', 'variants', 'activeVariantId', ...WandVariants.LAYOUT_KEYS, ...Object.keys(state).filter(k => /^next[A-Z]\w*Id$/.test(k))];
const _refuse = (held, more) => ({ ok: false, held: [held], text: WandForm.say(held), ...more });
WandForm.say = (h, typed) => (!h ? '' : h.why === 'stale' ? 'Der Raum hat sich inzwischen geändert.' : h.why === 'walls' ? `Ein Projekt hat höchstens ${WandWalls.MAX_WALLS} Wände.` : h.why === 'row' ? 'Diese Wand gehört nicht zur Reihe dieses Raums.' : WandGeo.say(h, typed));
WandForm.apply = function (r, o = {}) {
const s = r.shape || r, said = r.said, known = s.walls.find(w => w.id != null && wallOf(w.id)), now = WandForm.read(known ? known.id : state.activeWallId);
if (r.ok === false) return { ok: false, held: r.held || [], text: WandForm.say((r.held || [])[0], said != null) };
if (s.key !== now.key) return _refuse({ why: 'stale' });
const was = new Map(now.walls.map(w => [w.id, w])), kept = new Set(s.walls.map(w => w.id)), gone = now.walls.filter(w => !kept.has(w.id)), fresh = s.walls.filter(w => w.id == null);
if (fresh.length && now.walls[0].id !== HERE && s.walls.length + _beside(now.walls).length > WandGeo.MAX_WALLS) return _refuse({ why: 'full' });
if (s.walls.some(w => !(w.len >= 1 && w.len <= WandGeo.MAX_CM + 0.005)) || s.walls.length > WandGeo.MAX_WALLS) return _refuse({ why: 'rigid' });
for (const w of s.walls) {
const b = was.get(w.id), i = s.walls.indexOf(w), typed = i === said; if (!b || same(b.len, w.len)) continue;
const h = { wall: w.id, index: i, letter: WandGeo.letter(s, i), cm: b.holdCm || b.len, by: b.holdBy || b.by };
if (typed) continue;
if (b.hold) return _refuse({ ...h, why: b.hold === 'thing' ? 'thing' : b.hold });
if (b.sure) return _refuse({ ...h, why: 'measured' });
if (w.len < b.len && b.min > WandGeo.MIN_CM && w.len < b.min - 0.005) return _refuse({ ...h, why: 'thing' });
if (w.len < WandGeo.MIN_CM - 0.005 && w.len < b.len) return _refuse({ ...h, why: 'short', follows: true });
}
for (const w of gone) if (w.used || fixedWall(w)) return _refuse({ why: w.used ? 'used' : 'keeps', wall: w.id, index: null, letter: WandRoom.letter(state, w.id) || 'A', cm: w.len });
const room0 = _room(), home = now.walls[0].id === HERE || !!WandRoom.row(state, now.walls[0].id);
if (!home && s.walls.length > 1 && ((room0 && room0.row) || WandLooseForm.kind(now.walls[0].id) !== 'row')) return _refuse({ why: 'row' });      // the others keep their row
if (Math.max(1, WandWalls.list(state).length) - gone.length + fresh.length > WandWalls.MAX_WALLS) return _refuse({ why: 'walls' });
const wallChanges = s.walls.filter(w => { const b = was.get(w.id); return b && (!same(b.len, w.len) || (b.sure !== !!w.sure && (s.walls.indexOf(w) === said || !w.sure)) || (s.walls.indexOf(w) === said && w.sure && !b.sure)); });
const news = { ok: true, held: r.held || [], step: false, walls: [], added: [], removed: gone.map(w => w.id), moved: [], out: [], things: [], rested: [], gap: WandGeo.gap(s), gave: r.gave || 0 };
const dock = o.from && now.walls[0].id !== HERE ? WandForm.read(now.walls[0].id, o.from) : null;      // as it lay before
const single = s.walls.length === 1;
if (!(single && !wallChanges.length && !gone.length)) WandRoomUI._ensure();      // a project without walls gets its first room and wall
if (s.walls.length > 1 || gone.length || fresh.length || wallChanges.length) {
const open = state.activeWallId, drag = state.drag, sel = state.selectedFrameIds, violations = state.violations, back = JSON.stringify(Object.fromEntries(KEEP().map(k => [k, state[k]])));
const ids = s.walls.map(w => (w.id === HERE ? open : w.id)), A = ids[s.first], openWidth = state.wall.width;
news.walls = wallChanges.map(w => ids[s.walls.indexOf(w)]);
const undo = held => { Object.assign(state, JSON.parse(back)); _clean(drag, sel, violations); return _refuse(held); };
state.drag = null; state.selectedFrameIds = new Set();
if (o.from) WandFlatForm.pin();
try {
if (gone.some(w => w.id === open)) WandWalls.switchTo(state, A);
const at = state.activeWallId, look = { height: view(A).wall.height, color: view(A).wall.color || null };
for (const [i, w] of s.walls.entries()) {
if (ids[i] != null) continue;
const made = WandWalls.create(state, { roomId: wallOf(A).roomId });
if (!made) return undo({ why: 'walls' });
Object.assign(state.wall, look, { width: w.len }); delete state.wall.widthConfirmed;
ids[i] = made.id; news.added.push(made.id);
}
for (const w of wallChanges) {
const id = ids[s.walls.indexOf(w)], typed = s.walls.indexOf(w) === said;
if (state.activeWallId !== id) WandWalls.switchTo(state, id);
const first = news.out.length;
_setWidth(w.len, news);
if (!typed) {                                                            // a drag or a wall that only follows pushes nothing out of the wall
const o1 = news.out.slice(first).find(q => q.fresh);
if (o1) return undo({ why: 'thing', wall: id, index: s.walls.indexOf(w), letter: WandGeo.letter(s, s.walls.indexOf(w)), cm: was.get(w.id).len, by: { kind: o1.kind, name: o1.name, id: o1.id, idea: o1.idea || null } });
}
if (w.sure) { state.wall.widthConfirmed = state.wall.width; if (typed) WandMounting.widthTold(state.wall.width); }
else delete state.wall.widthConfirmed;
}
if (state.activeWallId !== at) WandWalls.switchTo(state, at);
for (const w of gone) WandWalls.remove(state, w.id);
_row(s, ids, A);
} catch (e) { undo({ why: 'rigid' }); throw e; }
_clean(drag, sel, violations);
if (state.activeWallId === open && !same(state.wall.width, openWidth)) {
if (state.wall.width < openWidth && said != null && window.WandReady) WandReady.narrowed();
if (window.WandConflicts) WandConflicts.afterCommit(state);
if (state.view && state.view.userAdjusted === false && !o.quiet) Object.assign(state.view, computeFitView());
}
}
if (o.from && WandWalls.active(state)) WandLooseForm.carry(WandWalls.rooms(state).find(q => q.id === wallOf(s.walls.find(w => w.id != null && w.id !== HERE)?.id ?? state.activeWallId).roomId), o.from, s.pose);
if (dock) _along(dock, s);
const step = state.history[state.historyIndex];
if (o.step !== false) saveToHistory();
news.step = state.history[state.historyIndex] !== step;
news.text = WandForm.news(news);
if (news.step && !o.quiet) refreshUI();
return news;
};
function _along(before, s) {
const me = wallOf(before.walls[0].id), room = me && WandWalls.rooms(state).find(q => q.id === me.roomId), at = room && room.place;
if (!at || !at.toWallId) return;
const start = q => { const i = q.walls.findIndex(w => w.id === at.wallId); return i < 0 ? null : WandGeo.points(q)[i]; }, a = start(before), b = start(s);
if (!a || !b || Math.abs(Math.sin((a.turn - b.turn) * Math.PI / 180)) > 0.01) return;
const t = a.turn * Math.PI / 180, by = Math.round(((b.x1 - a.x1) * Math.cos(t) + (b.y1 - a.y1) * Math.sin(t)) * 100) / 100; if (Math.abs(by) < 0.005) return;
const f = WandFlatForm.read(); if (WandFlat.pairs(f, room.id).some(p => !p.offered && p.measuredA && p.measuredB)) return;
const to = Math.min(f.walls[at.toWallId].len - WandFlat.COMMON_CM, Math.max(WandFlat.COMMON_CM - f.walls[at.wallId].len, (at.offset || 0) + by));
room.place = { ...at, offset: Math.round(to * 100) / 100 };
}
const fixedWall = w => w.sure || !!w.hold;
const _room = () => { const me = WandWalls.active(state); return me && WandWalls.rooms(state).find(q => q.id === me.roomId); };
function _row(s, ids, A) {
const room = WandWalls.rooms(state).find(q => q.id === wallOf(A).roomId), n = ids.length, old = room.row && room.row.wallIds.some(id => ids.includes(id)) ? room.row : null;
if (n < 2) { if (old) room.row = null; return; }
room.row = WandRoom.sanitizeRow({ wallIds: ids, corners: s.turns.slice(0, n - 1).map(t => t.deg), closed: s.closed, closing: s.closed ? s.turns[n - 1].deg : 90, lines: old ? old.lines : [], first: A, angleSure: s.turns.map((t, i) => !!t.sure && (s.closed || i < n - 1)) }, WandWalls.wallsOf(state, room.id).map(w => w.id));
for (const id of ids) wallOf(id).place = null;
const all = WandWalls.wallsOf(state, room.id);
if (all.some(w => w.letter)) WandLoose.cleanRoom(room, all, w => WandWalls.dataOf(state, w).wall.width, true);      // a wall that went may have left parts that are in this row now
}
function _clean(drag, sel, violations) {
state.drag = drag; state.violations = violations;
state.selectedFrameIds = new Set([...(sel || [])].filter(id => state.frames.some(f => f.id === id)));
if (state.selectedFrameId && !state.selectedFrameIds.has(state.selectedFrameId)) state.selectedFrameId = [...state.selectedFrameIds][0] || null;
if (state.ui) state.ui._lastSolvedPos = state.ui._ledge = null;
rememberRules();
if (window.WandLedge) WandLedge.remember(state);
}
WandForm.news = function (n) {
const out = n.out.filter(o => o.kind === 'picture' && o.fresh), things = n.out.filter(o => o.kind !== 'picture' && o.fresh), cm = v => WandUnits.formatLength(v, v % 1 > 0.05 && v % 1 < 0.95 ? 1 : 0), m = new Set(n.moved.map(q => `${q.wallId}|${q.id}`)).size;
if (out.length === 1) return `${out[0].idea ? `In ${out[0].idea} ragt ${out[0].name}` : `${out[0].name} ragt`} ${cm(out[0].cm)} hinaus.`;
if (out.length) return `${out.length} Bilder ragen hinaus.`;
if (things.length) return things.length === 1 ? `„${things[0].name}“ ragt ${cm(things[0].cm)} hinaus.` : `${things.length} Dinge ragen hinaus.`;
if (n.rested.length) return n.rested.length === 1 ? 'Hier ist schon gebohrt. Eine Regel ist jetzt aus.' : `Hier ist schon gebohrt. ${n.rested.length} Regeln sind jetzt aus.`;
if (m) return m === 1 ? 'Ein Bild rückt mit der Mitte.' : `${m} Bilder rücken mit der Mitte.`;
return n.gave ? `${cm(Math.round(n.gave) || n.gave)} Unterschied. Die Ecken geben nach.` : '';
};
WandForm.setFloor = function (floor, o = {}) {
WandRoomUI._ensure();
const room = _room(); if (!room) return null;
room.floor = WandFloor.clean(floor);
saveToHistory();
if (!o.quiet) refreshUI();
return room.floor;
};
WandForm.floor = (wallId = state.activeWallId) => { const w = wallOf(wallId), room = w && WandWalls.rooms(state).find(q => q.id === w.roomId); return (room && room.floor) || null; };
})();
