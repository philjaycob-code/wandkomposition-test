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
const free = opts.passThrough ? _ksTied(rules, moved) : new Set();
const ORDER = K.Strength.create(100, 0, 0);
const stay = opts.passThrough ? fr => (free.has(fr.id) ? S.weak : ORDER) : () => S.weak;
for (const fr of s.frames) {
if (moved.has(fr.id)) {
solver.addEditVariable(v[fr.id].x, S.strong);
solver.addEditVariable(v[fr.id].y, S.strong);
solver.suggestValue(v[fr.id].x, fr.x);
solver.suggestValue(v[fr.id].y, fr.y);
} else {
solver.addConstraint(new K.Constraint(new K.Expression(v[fr.id].x), Op.Eq, fr.x, stay(fr)));
solver.addConstraint(new K.Constraint(new K.Expression(v[fr.id].y), Op.Eq, fr.y, stay(fr)));
}
}
const rejected = [], unsupported = [];
for (const c of rules) {
const r = _ksRuleExpr(c, v, f, s.wall);
if (!r) { unsupported.push(c.id); continue; }
try {
solver.addConstraint(new K.Constraint(r[0], r[2] || Op.Eq, r[1], _ksStrength(c)));
} catch (e) {
if (!String(e && e.message).includes('unsatisfiable')) throw e;
rejected.push(c.id);   // contradicting required rule; solver stays valid
}
}
if (withOrder) {
const at = id => (opts.orderFrom && opts.orderFrom[id]) || f[id];
const fr = s.frames;
for (let i = 0; i < fr.length; i++) {
for (let j = i + 1; j < fr.length; j++) {
if (free.has(fr[i].id) || free.has(fr[j].id)) continue;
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
new K.Expression(v[hi.id][ax], [-1, v[lo.id][ax]], -size), Op.Ge, 0, ORDER));
}
}
const zones = window.WandZones ? WandZones.list(s).filter(z => WandZones.kindOf(z).blocks === 'frame') : [];
for (const z of zones) {
const r = WandZones.expanded(z);
const ledge = window.WandLedge && WandLedge.is(z);
for (const p of fr) {
if (free.has(p.id)) continue;
const pp = ledge && moved.has(p.id) ? p : at(p.id);
const ovX = Math.min(pp.x + p.width, r.x + r.width) - Math.max(pp.x, r.x);
const ovY = Math.min(pp.y + p.height, r.y + r.height) - Math.max(pp.y, r.y);
let e = null;
if (ovY > 0 && ovX <= 0) e = pp.x < r.x ? new K.Expression([-1, v[p.id].x], r.x - p.width)
: new K.Expression(v[p.id].x, -(r.x + r.width));
else if (ovX > 0 && ovY <= 0) e = pp.y < r.y ? new K.Expression([-1, v[p.id].y], r.y - p.height)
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
