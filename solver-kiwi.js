window.WandSolver = window.WandSolver || {};
WandSolver.SOLVERS = ['legacy', 'kiwi'];
WandSolver.getSolverId = function (s) {
let id = s && s.projectSettings && s.projectSettings.solver;
if (!id) id = _ksForcedTestSolver() || 'kiwi';
return id !== 'legacy' && WandSolver.isKiwiAvailable() ? 'kiwi' : 'legacy';
};
function _ksForcedTestSolver() {
try {
if (!/[?&]test=1\b/.test(location.search)) return null;
return localStorage.getItem('wandkomposition.test.forceSolver');
} catch (_) { return null; }
}
WandSolver.isKiwiAvailable = function () {
return !!(window.kiwi && window.kiwi.Solver);
};
function _ksRuleExpr(c, v, f, wall) {
const K = window.kiwi;
const A = v[c.frameA], a = f[c.frameA];
const B = c.frameB ? v[c.frameB] : null, b = c.frameB ? f[c.frameB] : null;
const C = c.frameC ? v[c.frameC] : null, cc = c.frameC ? f[c.frameC] : null;
const D = c.frameD ? v[c.frameD] : null, dd = c.frameD ? f[c.frameD] : null;
if (!A) return null;
if (c.frameC && !C) return null;   // referenced frame missing
const E = (...terms) => new K.Expression(...terms);
const needsB = () => !B;
switch (c.type) {
case 'ALIGN_TOP':          return needsB() ? null : [E(B.y, [-1, A.y]), 0];
case 'ALIGN_BOTTOM':       return needsB() ? null : [E(B.y, [-1, A.y], b.height - a.height), 0];
case 'ALIGN_LEFT':         return needsB() ? null : [E(B.x, [-1, A.x]), 0];
case 'ALIGN_RIGHT':        return needsB() ? null : [E(B.x, [-1, A.x], b.width - a.width), 0];
case 'ALIGN_CENTER_V':     return needsB() ? null : [E(B.y, [-1, A.y], b.height / 2 - a.height / 2), 0];
case 'ALIGN_CENTER_H':
case 'CENTER_ON_FRAME_H':  return needsB() ? null : [E(B.x, [-1, A.x], b.width / 2 - a.width / 2), 0];
case 'WALL_CENTER_H':      return [E(A.x, a.width / 2 - wall.width / 2), 0];
case 'FIXED_BOTTOM_FLOOR': return Number.isFinite(c.value) ? [E([-1, A.y], wall.height - a.height), c.value] : null;
case 'FIXED_TOP_CEILING':  return Number.isFinite(c.value) ? [E(A.y), c.value] : null;
case 'OFFSET_LEFT_EDGE':   return needsB() || !Number.isFinite(c.value) ? null : [E(B.x, [-1, A.x]), c.value];
case 'GAP_H':              return needsB() || !Number.isFinite(c.value) ? null : [E(B.x, [-1, A.x], -a.width), c.value];
case 'GAP_V':              return needsB() || !Number.isFinite(c.value) ? null : [E(B.y, [-1, A.y], -a.height), c.value];
case 'EQUAL_GAPS_H':       return needsB() || !C || !D ? null : [E(B.x, [-1, A.x], -a.width, [-1, D.x], C.x, cc.width), 0];
case 'EQUAL_GAPS_V':       return needsB() || !C || !D ? null : [E(B.y, [-1, A.y], -a.height, [-1, D.y], C.y, cc.height), 0];
case 'SYMMETRIC_H':
if (needsB()) return null;
return C ? [E(A.x, B.x, a.width / 2 + b.width / 2, [-2, C.x], -cc.width), 0]
: [E(A.x, B.x, a.width / 2 + b.width / 2 - wall.width), 0];
case 'CENTER_AT_FLOOR':
if (!Number.isFinite(c.value)) return null;
return B ? [E([-0.5, A.y], [-0.5, B.y], wall.height - b.height / 2), c.value]
: [E([-1, A.y], wall.height - a.height / 2), c.value];
case 'MIN_DIST_EDGE': {
if (!Number.isFinite(c.value)) return null;
const Ge = K.Operator.Ge;
if (c.edge === 'bottom') return [E([-1, A.y], wall.height - a.height), c.value, Ge];
if (c.edge === 'left')   return [E(A.x), c.value, Ge];
if (c.edge === 'right')  return [E([-1, A.x], wall.width - a.width), c.value, Ge];
return [E(A.y), c.value, Ge];   // top (ceiling)
}
default: return null;
}
}
function _ksStrength(c) {
const S = window.kiwi.Strength;
return c.priority <= 2 ? S.required : S.medium;
}
function _ksTied(rules, ids) {
const out = new Set(ids);
for (let size = -1; size !== out.size;) {
size = out.size;
for (const c of rules) {
const f = [c.frameA, c.frameB, c.frameC, c.frameD].filter(Boolean);
if (f.some(id => out.has(id))) f.forEach(id => out.add(id));
}
}
return out;
}
WandSolver.movers = function (s, rules, moved = []) {
const at = new Map(s.frames.map(f => [f.id, f]));
const open = rules.filter(c => (c.priority <= 2 || !moved.length) && _evaluateRule(c, at, s.wall, 0.05).status === 'fail');
return _ksTied(rules, [...moved, ...open.flatMap(WandRules.frameIds)]);
};
WandSolver.solveKiwi = function (s, opts = {}) {
try {
return _ksSolve(s, opts, true);
} catch (e) {
try {
return { ..._ksSolve(s, opts, false), degraded: true };
} catch (e2) {
console.warn('[WandSolver] kiwi failed, positions unchanged:', e2 && e2.message);
const pos = {};
for (const fr of s.frames) pos[fr.id] = { x: fr.x, y: fr.y };
return { pos, rejected: [], unsupported: [], degraded: true };
}
}
};
function _ksSolve(s, opts, withOrder) {
const K = window.kiwi, S = K.Strength, Op = K.Operator;
const solver = new K.Solver();
const v = {}, f = {};
for (const fr of s.frames) {
v[fr.id] = { x: new K.Variable(), y: new K.Variable() };
f[fr.id] = fr;
}
const moved = new Set(opts.movedFrameIds || []);
const rules = (opts.constraints || s.constraints || []).filter(c => c && c.enabled !== false);
const may = opts.may || WandSolver.movers(s, rules, [...moved]), free = opts.passThrough && moved.size ? _ksTied(rules, moved) : new Set(), along = new Set(opts.along || []);
const ORDER = K.Strength.create(100, 0, 0), STAYS = K.Strength.create(1000, 0, 0), COMES = K.Strength.create(0, 500, 0), LINK = K.Strength.create(50, 0, 0), WAY = K.Strength.create(98, 0, 0);
const hand = id => (along.has(id) ? COMES : S.strong * (1 - Math.min(400, own.indexOf(id)) / 1000)), own = [...moved].filter(id => !along.has(id));
const was = new Map((opts.from || []).map(p => [p.id, p])), grown = id => { const p = was.get(id); return moved.has(id) && !!p && !!f[id] && p.width !== undefined && (p.width !== f[id].width || p.height !== f[id].height); };
const stay = fr => (!may.has(fr.id) || (fr.locked && !grown(fr.id)) ? STAYS : fr.locked ? K.Strength.create(600, 0, 0) : S.weak);
for (const fr of s.frames) {
if (moved.has(fr.id) && !fr.locked) {
solver.addEditVariable(v[fr.id].x, hand(fr.id));
solver.addEditVariable(v[fr.id].y, hand(fr.id));
solver.suggestValue(v[fr.id].x, fr.x);
solver.suggestValue(v[fr.id].y, fr.y);
} else {
solver.addConstraint(new K.Constraint(new K.Expression(v[fr.id].x), Op.Eq, fr.x, stay(fr)));
solver.addConstraint(new K.Constraint(new K.Expression(v[fr.id].y), Op.Eq, fr.y, stay(fr)));
}
}
const rejected = [], unsupported = [], held = [];
const sized = [...moved].some(grown);
const fast = sized || !moved.size ? _ksTied(rules, s.frames.filter(fr => fr.locked && !grown(fr.id)).map(fr => fr.id)) : new Set();
const add = (r, strength) => {
try {
solver.addConstraint(new K.Constraint(r[0], r[2] || Op.Eq, r[1], strength));
return true;
} catch (e) {
if (!String(e && e.message).includes('unsatisfiable')) throw e;
return false;          // contradicting required rule; solver stays valid
}
};
for (const c of rules) {
const r = _ksRuleExpr(c, v, f, s.wall);
if (!r) { unsupported.push(c.id); continue; }
if (c.priority > 2 && opts.hold && opts.hold.has(c.id)) { held.push([r, WandRules.frameIds(c).some(id => fast.has(id))]); continue; }
if (!add(r, _ksStrength(c))) rejected.push(c.id);
}
for (const [r, locked] of held) if (locked || !add(r, S.required)) add(r, locked ? K.Strength.create(300, 0, 0) : S.medium);
for (const [id, by] of _ksHangsOn(s.constraints || [], own, along)) if (f[id] && f[by] && !f[id].locked && !f[by].locked) for (const k of ['x', 'y']) {
solver.addConstraint(new K.Constraint(new K.Expression(v[id][k], [-1, v[by][k]]), Op.Eq, f[id][k] - f[by][k], LINK));
}
if (opts.pair) solver.addConstraint(new K.Constraint(new K.Expression(v[opts.pair[0]].y, [-1, v[opts.pair[1]].y]), Op.Eq, f[opts.pair[0]].y - f[opts.pair[1]].y, LINK));
const several = own.filter(id => f[id] && !f[id].locked && was.has(id));
if (several.length > 1 && !sized) {
for (const id of several) for (const k of ['x', 'y']) {
solver.addConstraint(new K.Constraint(new K.Expression(v[id][k]), Op.Ge, Math.min(was.get(id)[k], f[id][k]), WAY));
solver.addConstraint(new K.Constraint(new K.Expression(v[id][k]), Op.Le, Math.max(was.get(id)[k], f[id][k]), WAY));
}
}
if (opts.room) for (const id of Object.keys(v)) for (const axis of ['x', 'y']) {
const [from, to] = opts.room[id][axis], WALL = K.Strength.create(99, 0, 0);
solver.addConstraint(new K.Constraint(new K.Expression(v[id][axis]), Op.Ge, from, WALL));
solver.addConstraint(new K.Constraint(new K.Expression(v[id][axis]), Op.Le, to, WALL));
}
if (withOrder) {
const at = id => (opts.orderFrom && opts.orderFrom[id]) || f[id];
const fr = s.frames, put = q => may.has(q.id) && !q.locked;
if (!moved.size) for (let i = 0; i < fr.length; i++) {
for (let j = i + 1; j < fr.length; j++) {
if (!put(fr[i]) && !put(fr[j])) continue;
const p = fr[i], q = fr[j], pp = at(p.id), qq = at(q.id);
const ovX = Math.min(pp.x + p.width, qq.x + q.width) - Math.max(pp.x, qq.x);
const ovY = Math.min(pp.y + p.height, qq.y + q.height) - Math.max(pp.y, qq.y);
let pair = null;
if (ovY > 0 && ovX <= 0) pair = pp.x < qq.x ? ['x', p, q] : ['x', q, p];
else if (ovX > 0 && ovY <= 0) pair = pp.y < qq.y ? ['y', p, q] : ['y', q, p];
if (!pair) continue;
const [ax, lo, hi] = pair;
const size = ax === 'x' ? lo.width : lo.height;
solver.addConstraint(new K.Constraint(
new K.Expression(put(hi) ? v[hi.id][ax] : hi[ax], put(lo) ? [-1, v[lo.id][ax]] : -lo[ax], -size), Op.Ge, 0, ORDER));
}
}
const zones = window.WandZones ? WandZones.list(s).filter(z => WandZones.kindOf(z).blocks === 'frame') : [];
for (const z of zones) {
const r = WandZones.expanded(z);
const ledge = window.WandLedge && WandLedge.is(z);
for (const p of fr) {
if (free.has(p.id) || !may.has(p.id)) continue;
const pp = moved.has(p.id) && (ledge || (!opts.ownSide && !_overlapDepth(p, r))) ? p : at(p.id);
const ovX = Math.min(pp.x + p.width, r.x + r.width) - Math.max(pp.x, r.x);
const ovY = Math.min(pp.y + p.height, r.y + r.height) - Math.max(pp.y, r.y);
let e = null;                                      // by a hair over the edge is still beside it: the next arrow key must not go in
if (ovY > 0 && ovX <= 1e-6) e = pp.x < r.x ? new K.Expression([-1, v[p.id].x], r.x - p.width)
: new K.Expression(v[p.id].x, -(r.x + r.width));
else if (ovX > 0 && ovY <= 1e-6) e = pp.y < r.y ? new K.Expression([-1, v[p.id].y], r.y - p.height)
: new K.Expression(v[p.id].y, -(r.y + r.height));
if (e) solver.addConstraint(new K.Constraint(e, Op.Ge, 0, ORDER));
}
}
}
solver.updateVariables();
const pos = {};
for (const id of Object.keys(v)) pos[id] = { x: v[id].x.value(), y: v[id].y.value() };
return { pos, rejected, unsupported, degraded: false };
}
WandSolver.room = (s, from, along = []) => {
const was = new Map((from || []).map(p => [p.id, p]));
return Object.fromEntries(s.frames.map(f => {
const w = was.get(f.id), p = w && (w.width === undefined || (w.width === f.width && w.height === f.height)) ? w : f;      // another size: its old corner says nothing
const q = along.includes(f.id) ? p : f;
return [f.id, { x: [Math.min(0, q.x, p.x), Math.max(s.wall.width - f.width, q.x, p.x)], y: [Math.min(0, q.y, p.y), Math.max(s.wall.height - f.height, q.y, p.y)] }];
}));
};
WandSolver.leaves = (room, pos) => Object.keys(room).filter(id => pos[id] && ['x', 'y'].some(k => pos[id][k] < room[id][k][0] - 0.005 || pos[id][k] > room[id][k][1] + 0.005));
function _ksHangsOn(constraints, own, along) {
const on = new Map(), gaps = along.size ? constraints.filter(c => c && c.enabled !== false && (c.type === 'GAP_H' || c.type === 'GAP_V')) : [], reached = [...own];
for (const id of reached) for (const c of gaps) {
const other = c.frameA === id ? c.frameB : c.frameB === id ? c.frameA : null;
if (other && along.has(other) && !on.has(other)) { on.set(other, id); reached.push(other); }
}
return on;
}
WandSolver.solveInWall = function (s, opts = {}) {
let r = _ksInWall(s, opts);
const own = opts.passThrough || !opts.from ? [] : (opts.movedFrameIds || []).filter(id => !(opts.along || []).includes(id));
if (own.length < 2 || r.degraded) return r;
const was = new Map(opts.from.map(p => [p.id, p])), mine = s.frames.filter(f => own.includes(f.id) && !f.locked), ask = {};
for (const k of ['x', 'y']) {
const way = mine.map(f => (was.has(f.id) ? f[k] - was.get(f.id)[k] : NaN));
if (!way.length || !way.every(w => Math.abs(w - way[0]) < 0.02)) return r;       // each to a place of its own (lined up, spread out): each stops for itself
ask[k] = way[0];
}
for (let i = 0, by = { x: 0, y: 0 }, q = s; i < 9; i++) {
const open = _ksInWall(q, { ...opts, passThrough: true }), short = {};
for (const k of ['x', 'y']) short[k] = Math.max(0, ...mine.map(f => (open.pos[f.id][k] - r.pos[f.id][k]) * Math.sign(ask[k])));
if (short.x < 0.005 && short.y < 0.005) break;
for (const k of ['x', 'y']) by[k] = i > 6 && short[k] > 0.005 ? Math.abs(ask[k]) : Math.min(Math.abs(ask[k]), by[k] + short[k]);
q = { ...s, frames: s.frames.map(f => (opts.movedFrameIds.includes(f.id) && !f.locked ? { ...f, x: f.x - Math.sign(ask.x) * by.x, y: f.y - Math.sign(ask.y) * by.y } : f)) };
r = _ksInWall(q, opts);
}
return r;
};
function _ksLessHeld(s, opts, out) {
const rules = (opts.constraints || s.constraints || []).filter(c => c && c.enabled !== false), tied = _ksTied(rules, out);
const soft = rules.filter(c => c.priority > 2 && opts.hold.has(c.id) && WandRules.referencesAny(c, tied)).sort((a, b) => WandRules.referencesAny(b, out) - WandRules.referencesAny(a, out)).map(c => c.id);
if (soft.length > 12) return [null];                     // a big plan at once: not one by one
const but = off => new Set([...opts.hold].filter(id => !off.includes(id)));
return [...soft.map(id => but([id])), ...soft.map((id, i) => but(soft.slice(0, i + 1))).slice(1), null];
}
function _ksInWall(s, opts) {
const free = WandSolver.solveKiwi(s, opts), room = WandSolver.room(s, opts.from, opts.along), first = free.degraded ? [] : WandSolver.leaves(room, free.pos);
if (!first.length) return { ...free, edge: [], out: [] };
const moved = opts.movedFrameIds || [], own = moved.filter(id => !(opts.along || []).includes(id)), again = (hold, more) => WandSolver.solveKiwi(s, { ...opts, room, hold, ...more });
let r = again(opts.hold), out = r.degraded ? first : WandSolver.leaves(room, r.pos);
if (out.length && opts.hold && opts.hold.size) {          // another size: rather a soft rule not quite met than a picture outside the wall
for (const hold of _ksLessHeld(s, opts, out)) {
const soft = again(hold), left = soft.degraded ? first : WandSolver.leaves(room, soft.pos);
if (left.length < out.length) { r = soft; out = left; }
if (!out.length) break;
}
}
if (out.length && opts.from && !opts.passThrough) {      // the far side of a window would bring a partner out of the wall: then it stays on its own side
const near = again(opts.hold, { ownSide: true, orderFrom: Object.fromEntries(opts.from.map(p => [p.id, p])) }), left = near.degraded ? first : WandSolver.leaves(room, near.pos);
if (left.length < out.length) { r = near; out = left; }
}
if (out.length >= first.length) return { ...free, edge: [], out: first };
for (const p of Object.values(r.pos)) { p.x = Math.round(p.x * 1e6) / 1e6; p.y = Math.round(p.y * 1e6) / 1e6; }      // held at the same place twice: no new undo step
const held = moved.some(id => Math.hypot(r.pos[id].x - free.pos[id].x, r.pos[id].y - free.pos[id].y) > 0.005);
return { ...r, edge: held ? first.filter(id => !own.includes(id) && !out.includes(id)) : [], out };
};
WandSolver.fetchBack = function (s, { stays = () => false, fits = () => true } = {}) {
const at = new Map(s.frames.map(f => [f.id, { ...f }])), rules = (s.constraints || []).filter(c => c && c.enabled !== false), pos = {}, moves = [];
const met = (c, where = at) => _evaluateRule(c, where, s.wall, 0.05).pass, fixed = id => !!at.get(id).locked || stays(id);
let open = rules.filter(c => c.priority > 2 && WandRules.frameIds(c).every(id => at.has(id)));
for (let again = true; again;) {
again = false;
for (const c of open = open.filter(c => !met(c))) {
if (met(c)) continue;                                // the one before brought it as well
const kept = rules.filter(q => q !== c && met(q)), own = [...new Set([c.frameB, c.frameA, c.frameC, c.frameD].filter(Boolean))].filter(id => !fixed(id));
const both = c.type === 'CENTER_AT_FLOOR' && own.length > 1 ? [own] : [];        // the middle of the two: they go together
const sets = [...both, ...own.map(id => [id]), ...own.map(id => [..._ksTied(kept, [id])].filter(q => !fixed(q))).filter(l => l.length > 1)];
const there = sets.reduce((r, ids) => r || _ksBring(s, at, ids, c, kept, met, fits), null);
if (!there) continue;
const ids = [...there.keys()];
for (const id of ids) { const { x, y } = there.get(id); Object.assign(at.get(id), { x, y }); pos[id] = { x, y }; }
moves.push({ rule: c, ids });
again = true;
}
}
return { pos, moves };
};
function _ksBring(s, at, ids, rule, kept, met, fits) {
const may = new Set(ids), rules = [...kept.filter(c => WandRules.referencesAny(c, may)), rule];
const frames = [...new Set(rules.flatMap(WandRules.frameIds))].filter(id => at.has(id)).map(id => at.get(id)), small = { ...s, frames, constraints: rules };
const pair = rule.type === 'CENTER_AT_FLOOR' && ids.length === 2 && ids.includes(rule.frameA) && ids.includes(rule.frameB);
let r;
try { r = _ksSolve(small, { may, hold: new Set(rules.map(c => c.id)), room: WandSolver.room(small), pair: pair && ids }, false); } catch (e) { return null; }
if (r.rejected.length || r.unsupported.includes(rule.id)) return null;
const there = new Map(ids.map(id => [id, { ...at.get(id), x: Math.round(r.pos[id].x * 1e6) / 1e6, y: Math.round(r.pos[id].y * 1e6) / 1e6 }]).filter(([id, f]) => Math.hypot(f.x - at.get(id).x, f.y - at.get(id).y) > 0.005));
const where = new Map([...at, ...there]);
if (!there.size || !rules.every(c => met(c, where))) return null;
const edges = WandSolver.room({ ...s, frames: [...there.keys()].map(id => at.get(id)) });
return !WandSolver.leaves(edges, Object.fromEntries(there)).length && [...there].every(([id, f]) => fits(f, at.get(id))) ? there : null;
}
WandSolver.tied = (s, ids) => _ksTied((s.constraints || []).filter(c => c && c.enabled !== false), ids);
WandSolver.findMinimalConflict = function (s) {
const hard = (s.constraints || []).filter(c => c && c.enabled !== false && c.priority <= 2);
const infeasible = set => WandSolver.solveKiwi(s, { constraints: set }).rejected.length > 0;
if (!infeasible(hard)) return [];
let set = hard.slice();
for (const c of hard) {
const without = set.filter(x => x !== c);
if (infeasible(without)) set = without;   // still infeasible → c not needed
}
return set.map(c => c.id);
};
