// ============================================================
// WANDKOMPOSITION — Cassowary layout solver (kiwi.js)
// ============================================================
// The default layout solver since Phase 2.5 (docs/WALL_COMPOSER_PLAN.md).
// A project without `projectSettings.solver` uses kiwi; the legacy
// propagation solver in app.js (`solveLegacy()`) stays selectable as a
// fallback (`projectSettings.solver = 'legacy'`) and is used when kiwi
// failed to load.
//
// Model (all cm, wall origin top-left, y down):
//   • one variable pair (x, y) per frame = its top-left corner
//   • every enabled rule is ONE linear equation  actual == target,
//     using the same quantities as WandChecks.RULE_MEASURES
//   • strengths:  P1/P2 → required
//                 dragged frames → strong edit variables (a suggestion)
//                 P3 → medium; one that is met already (`hold`) → as a hard rule
//                 every frame that may move → weak "stay where you are", a
//                 locked one → stronger than the drag; all others stay
//   • WHO MAY MOVE in a step is decided in one place (`WandSolver.movers`): the
//     moved frames, and those a rule brings along. All others stay where they
//     are, whatever is placed on them, in every way of moving (owner,
//     26.12.2026: "Andere Bilder bleiben überall stehen"); the app says what
//     lies on what (WandChecks.overlapPairs).
//     so every rule that is met stays met whatever the hand does (owner,
//     26.12.2026), and frames without rules (or along a free degree of
//     freedom) keep their position. Of several moved together only the one a
//     rule holds stays behind ("Die anderen gehen weiter"), none goes against
//     the hand. A window or a sofa in the way of one stops them all.
//   • a soft rule that is switched on but not met is no part of a step. After
//     it `fetchBack` brings a picture back to it ("Bild zurückholen"), all the
//     way or not at all.
//   • frames keep clear of frame-blocking zones (+ clearance) — stronger
//     than a drag, weaker than hard rules (a rule that forces a frame into
//     a zone wins and the check report flags it). A moved frame may be asked
//     to go past a zone, only not onto it. Pictures that rules tie together
//     take the same side (`_ksBeside`): where all of them fit, the place that
//     is asked for; else each stays on the side where it hung; else the step
//     is refused and nobody moves. So no step that places a picture puts one
//     that was free on a zone, as long as its fixed rules are met. It still can
//     when a fixed rule is newly switched on, when `fetchBack` brings one back,
//     and when another size pushes one onto furniture. Not while a picture is
//     dragged by hand (`passThrough`): it goes everywhere, and app.js
//     settleDrop() looks after the place where it is let go.
//   • where no hand moves anything, a frame that a soft rule pulls stops at
//     the frames in its way; it never pushes one of them.
//   • when that brings a frame farther out of the wall than it is, it is
//     solved once more with the edges of the wall (`solveInWall`): stronger
//     than a drag, weaker than the rules and the zones. A plan
//     in which nobody leaves the wall is never solved a second time.
//
// A required rule that contradicts the rules added before it is
// rejected by kiwi ("unsatisfiable constraint"); it is returned in
// `rejected` and left out of the solution. `findMinimalConflict` runs a
// deletion filter to name the smallest set of hard rules that cannot
// hold together — only called when something was rejected.
// ============================================================

window.WandSolver = window.WandSolver || {};

WandSolver.SOLVERS = ['legacy', 'kiwi'];

WandSolver.getSolverId = function (s) {
  let id = s && s.projectSettings && s.projectSettings.solver;
  if (!id) id = _ksForcedTestSolver() || 'kiwi';
  return id !== 'legacy' && WandSolver.isKiwiAvailable() ? 'kiwi' : 'legacy';
};

// Test harness only (?test=1): `WAND_SOLVER=legacy make smoke` preloads this
// localStorage key so the whole suite runs with legacy as the DEFAULT solver.
// An explicit projectSettings.solver always wins. See docs/TESTING.md.
function _ksForcedTestSolver() {
  try {
    if (!/[?&]test=1\b/.test(location.search)) return null;
    return localStorage.getItem('wandkomposition.test.forceSolver');
  } catch (_) { return null; }
}

WandSolver.isKiwiAvailable = function () {
  return !!(window.kiwi && window.kiwi.Solver);
};

// Linear form of one rule: [expression, target, operator?] meaning
// expression == target (or >= for "at least" rules).
// Returns null for rule types this solver does not model.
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
    // gap(A→B) − gap(C→D) = 0
    case 'EQUAL_GAPS_H':       return needsB() || !C || !D ? null : [E(B.x, [-1, A.x], -a.width, [-1, D.x], C.x, cc.width), 0];
    case 'EQUAL_GAPS_V':       return needsB() || !C || !D ? null : [E(B.y, [-1, A.y], -a.height, [-1, D.y], C.y, cc.height), 0];
    // centreA + centreB = 2 · axis   (axis = wall centre, or centre of C)
    case 'SYMMETRIC_H':
      if (needsB()) return null;
      return C ? [E(A.x, B.x, a.width / 2 + b.width / 2, [-2, C.x], -cc.width), 0]
               : [E(A.x, B.x, a.width / 2 + b.width / 2 - wall.width), 0];
    // height of the centre above the floor (frame A, or span top A … bottom B)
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

/** Has this frame another size than it had (`p`, where it hung before)? */
const _ksGrown = (f, p) => !!f && !!p && p.width !== undefined && (p.width !== f.width || p.height !== f.height);
/** The zones no picture hangs on (zones.js): windows, doors, furniture. */
const _ksZones = s => (window.WandZones ? WandZones.list(s).filter(z => WandZones.kindOf(z).blocks === 'frame') : []);
const _KS_ON = 0.05;
/** The margin of a window or a door for a picture that hangs nearer to it already (GR-1): only as wide as that, so another size of its partner brings it no nearer. Whoever lies on the thing itself: as it is. */
const _ksAsNear = (z, r, p, f) => {
  const by = Math.max(z.x - p.x - f.width, p.x - z.x - z.width, z.y - p.y - f.height, p.y - z.y - z.height);
  return by < -1e-6 || _overlapDepth({ ...f, x: p.x, y: p.y }, r) <= _KS_ON ? r : { x: z.x - Math.max(0, by), y: z.y - Math.max(0, by), width: z.width + 2 * Math.max(0, by), height: z.height + 2 * Math.max(0, by) };
};

function _ksStrength(c) {
  const S = window.kiwi.Strength;
  return c.priority <= 2 ? S.required : S.medium;
}

/** The given frames and every frame a rule ties to them, also through others. */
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

/**
 * Who may move in a step (ids): what the hand moves, the frames a rule ties to it, and those of a rule that is not met.
 * A soft rule that is not met counts here only when it is asked about without a hand on a picture (the app leaves it to `fetchBack`).
 * Everybody else stays, whoever comes to lie on them.
 */
WandSolver.movers = function (s, rules, moved = []) {
  const at = new Map(s.frames.map(f => [f.id, f]));
  const open = rules.filter(c => (c.priority <= 2 || !moved.length) && _evaluateRule(c, at, s.wall, 0.05).status === 'fail');
  return _ksTied(rules, [...moved, ...open.flatMap(WandRules.frameIds)]);
};

/**
 * Build and solve.
 * @param {object} s            state-like {wall, frames, constraints}
 * @param {object} [opts]
 * @param {string[]} [opts.movedFrameIds]  frames the user is dragging; their
 *        current x/y become strong suggestions instead of weak stays
 * @param {object[]} [opts.constraints]   override the rule list (conflict search)
 * @param {Object<string,{x,y}>} [opts.orderFrom]  positions that tell on which
 *        side of a zone a frame is (the last solved layout — the moved frame's
 *        x/y already are where it is asked to go)
 * @param {boolean} [opts.passThrough]  a drag by hand: the moved frames and
 *        those a rule ties to them pass over zones as well
 * @param {boolean} [opts.overFurniture]  furniture is in nobody's way: another size has no room beside it (_ksInWall)
 * @param {boolean} [opts.overOwn]  what got another size may lie on a window itself: beside it there is no room for all its rules tie to it (_ksInWall)
 * @param {Set<string>} [opts.may]  who may move, when it is not to be found out (fetchBack)
 * @param {Set<string>} [opts.hold]  ids of the rules that are met now: the soft ones among them count like hard ones
 * @param {Object<string,{x:number[],y:number[]}>} [opts.room]  how far each
 *        frame may go, [from, to] of its corner (see solveInWall)
 * @param {boolean} [opts.ownSide]  the moved frames stay on the side of a window or door they hung on, also when their place is clear of it
 * @param {function(object, object):?{x,y}} [opts.side]  (frame, zone) → the place that tells on which side of the zone the frame has to stay; null: on any (_ksBeside)
 * @param {Object<string,{x,y}>} [opts.toward]  with `side`: where each frame would go with no zone in the way
 * @param {string} [opts.corner]  with `side`: a frame that hung off a corner of a zone stays beside it ('x') or above / below it ('y'); else what costs less way
 * @param {boolean} [opts.asHung]  what comes along keeps the distance it hung at, not the one between the places asked for (there the edge of the wall may have held one back)
 * @param {string[]} [opts.along]  moved frames that only come along at a fixed distance: they go as far as the one they hang on, both ways
 * @param {{id, x, y, width, height}[]} [opts.from]  where the frames hung before the move: of several that were moved none goes farther
 *        than it was asked to, and none against the hand (mirrored to each other, a common middle height: then both stay)
 * @returns {{pos, rejected:string[], unsupported:string[], degraded:boolean}}
 *   degraded: the zones and the order had to be dropped (kiwi
 *   numerical failure) or, if even that failed, positions were left as is.
 *   The solver never throws into the app.
 */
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

  // 1. Anchor every variable first (weak stays / strong drag edits), so no
  //    later constraint is ever added over an unbounded variable.
  const moved = new Set(opts.movedFrameIds || []);
  const rules = (opts.constraints || s.constraints || []).filter(c => c && c.enabled !== false);
  const was = new Map((opts.from || []).map(p => [p.id, p])), grown = id => moved.has(id) && _ksGrown(f[id], was.get(id)), sized = [...moved].some(grown);
  const may = opts.may || WandSolver.movers(s, rules, [...moved]), free = opts.passThrough && moved.size ? _ksTied(rules, moved) : new Set(), along = new Set(opts.along || []);
  const ORDER = K.Strength.create(100, 0, 0), STAYS = K.Strength.create(1000, 0, 0), COMES = K.Strength.create(0, 500 / Math.max(1, along.size), 0), LINK = K.Strength.create(50, 0, 0), WAY = K.Strength.create(98, 0, 0);
  // COMES is shared among those that come along: kiwi adds up, and three of them outvoted the one in the hand (RG-1: a column of four stood still).
  // Where only one of several can go all the way, it is the first one: always the same during a drag.
  const hand = id => (along.has(id) ? COMES : S.strong * (1 - Math.min(400, own.indexOf(id)) / 1000)), own = [...moved].filter(id => !along.has(id));
  // Stronger than everything but a hard rule, also than a window that is in the way of the other one: a locked picture is not
  // brought along by a rule, what is moved stops there (only a hard rule that is not met yet and leaves no other way moves it).
  // Of two locked ones the one that got another size makes up for it itself; a soft rule does not move it.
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

  // 2. Rules. Only "unsatisfiable constraint" means a contradiction; any
  //    other kiwi error is a numerical failure → let the caller retry.
  const rejected = [], unsupported = [], held = [];
  // Who hangs on a locked picture by a rule, also through others: there a soft rule gives way (another size, another wall).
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
  // After the hard ones: another size or a new hard rule may leave no room for it, then it is soft again.
  // Where a locked one hangs on it: that one stays, the rule gives way when the picture itself cannot make up for it.
  for (const [r, locked] of held) if (locked || !add(r, S.required)) add(r, locked ? K.Strength.create(300, 0, 0) : S.medium);

  // What comes along misses its place by as much as the one it hangs on.
  const hung = id => { const p = opts.asHung && was.get(id); return p && !_ksGrown(f[id], p) ? p : f[id]; };
  for (const [id, by] of _ksHangsOn(s.constraints || [], own, along)) if (f[id] && f[by] && !f[id].locked && !f[by].locked) for (const k of ['x', 'y']) {
    solver.addConstraint(new K.Constraint(new K.Expression(v[id][k], [-1, v[by][k]]), Op.Eq, hung(id)[k] - hung(by)[k], LINK));
  }
  if (opts.pair) solver.addConstraint(new K.Constraint(new K.Expression(v[opts.pair[0]].y, [-1, v[opts.pair[1]].y]), Op.Eq, f[opts.pair[0]].y - f[opts.pair[1]].y, LINK));
  // Several in the hand: each one somewhere between where it hung and where it was asked to go. Not when they got another size.
  const several = own.filter(id => f[id] && !f[id].locked && was.has(id));
  if (several.length > 1 && !sized) {
    for (const id of several) for (const k of ['x', 'y']) {
      solver.addConstraint(new K.Constraint(new K.Expression(v[id][k]), Op.Ge, Math.min(was.get(id)[k], f[id][k]), WAY));
      solver.addConstraint(new K.Constraint(new K.Expression(v[id][k]), Op.Le, Math.max(was.get(id)[k], f[id][k]), WAY));
    }
  }

  // The edges of the wall, only when somebody would leave it (solveInWall).
  if (opts.room) for (const id of Object.keys(v)) for (const axis of ['x', 'y']) {
    const [from, to] = opts.room[id][axis], WALL = K.Strength.create(99, 0, 0);
    solver.addConstraint(new K.Constraint(new K.Expression(v[id][axis]), Op.Ge, from, WALL));
    solver.addConstraint(new K.Constraint(new K.Expression(v[id][axis]), Op.Le, to, WALL));
  }

  // 3. No hand moves anything: what a soft rule pulls stops at the frame in
  //    its way (neighbouring frames keep their order: A left of B stays left
  //    of B, …; neighbours = projections overlap on the other axis). Weaker
  //    than hard rules: with those a frame may come to lie on another. Whoever
  //    may not move, or is locked, counts with its place: it cannot be pushed.
  //    Frames that already overlap get no order (the check report flags them).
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
        // hi.ax − lo.ax − size ≥ 0
        solver.addConstraint(new K.Constraint(
          new K.Expression(put(hi) ? v[hi.id][ax] : hi[ax], put(lo) ? [-1, v[lo.id][ax]] : -lo[ax], -size), Op.Ge, 0, ORDER));
      }
    }
    // Keep-clear zones that block frames (zones.js) act like frames that
    // never move: a frame beside / above a zone (+ clearance) stays there.
    for (const z of _ksZones(s).filter(z => !opts.overFurniture || z.kind !== 'furniture')) {
      const zone = WandZones.expanded(z);
      const ledge = window.WandLedge && WandLedge.is(z);
      for (const p of fr) {
        if (free.has(p.id) || !may.has(p.id) || (opts.overOwn && grown(p.id))) continue;
        const r = sized && !grown(p.id) && z.kind !== 'furniture' ? _ksAsNear(z, zone, at(p.id), p) : zone;
        // A moved picture may pass: a ledge, people lift it onto the board from below (ledge.js), and a zone when the place it is asked to go to is clear of it.
        const pp = opts.side ? opts.side(p, z) : moved.has(p.id) && (ledge || (!opts.ownSide && !_overlapDepth(p, r))) ? p : at(p.id);
        if (!pp) continue;
        let ovX = Math.min(pp.x + p.width, r.x + r.width) - Math.max(pp.x, r.x), ovY = Math.min(pp.y + p.height, r.y + r.height) - Math.max(pp.y, r.y);
        if (opts.side && pp !== opts.toward[p.id] && ovX <= 0 && ovY <= 0) {      // it hung off a corner, both sides hold: the one that costs less way, or the one to try (`corner`)
            const to = opts.toward[p.id], dx = pp.x < r.x ? to.x + p.width - r.x : r.x + r.width - to.x, dy = pp.y < r.y ? to.y + p.height - r.y : r.y + r.height - to.y;
            if (opts.corner ? opts.corner === 'x' : dx <= dy) ovY = 1; else ovX = 1;
        }
        // Another size that has no room on the wall beside the window: it has grown onto it. Pushed off, it would leave the wall.
        const wide = grown(p.id) && ((k, size) => (pp[k] < r[k] ? r[k] - p[size] < Math.min(0, p[k]) - 0.005 : r[k] + r[size] > Math.max(s.wall[size] - p[size], p[k]) + 0.005));
        let e = null;                                      // by a hair over the edge is still beside it: the next arrow key must not go in
        if (ovY > 0 && ovX <= 1e-6) e = pp.x < r.x ? new K.Expression([-1, v[p.id].x], r.x - p.width)
                                              : new K.Expression(v[p.id].x, -(r.x + r.width));
        else if (ovX > 0 && ovY <= 1e-6) e = pp.y < r.y ? new K.Expression([-1, v[p.id].y], r.y - p.height)
                                                   : new K.Expression(v[p.id].y, -(r.y + r.height));
        if (e && !(wide && wide(...(ovY > 0 && ovX <= 1e-6 ? ['x', 'width'] : ['y', 'height'])))) solver.addConstraint(new K.Constraint(e, Op.Ge, 0, ORDER));
      }
    }
  }

  solver.updateVariables();
  const pos = {};
  for (const id of Object.keys(v)) pos[id] = { x: v[id].x.value(), y: v[id].y.value() };
  return { pos, rejected, unsupported, degraded: false };
}

/**
 * solveKiwi, and pictures tied by rules choose their side of a window together: no picture that hung free ends on it. First where
 * the rules would bring them with no window in the way: clear of all of them, that is the place. Else those tied to one that would
 * lie on it stay on the side where they hung (they go up to it, as a single one does), first at that window alone, then at all.
 * When that does not help either, nobody moves. A picture that lay on a window before may go on, and a ledge stops nobody.
 * @returns {object} as solveKiwi, and `stop`: the zones that were in the way (ids); `stuck`: the step was refused
 */
function _ksBeside(s, opts) {
  const moved = opts.movedFrameIds || [], was = new Map((opts.from || []).map(p => [p.id, p])), at = new Map(s.frames.map(f => [f.id, f]));
  const all = moved.length && !opts.passThrough ? _ksZones(s) : [], zones = all.filter(z => !(window.WandLedge && WandLedge.is(z)));
  if (!all.length || !moved.some(id => was.has(id)) || moved.some(id => _ksGrown(at.get(id), was.get(id)))) return WandSolver.solveKiwi(s, opts);
  const from = f => was.get(f.id) || (opts.orderFrom && opts.orderFrom[f.id]) || f, box = (f, p) => ({ x: p.x, y: p.y, width: f.width, height: f.height });
  const on = pos => zones.flatMap(z => { const r = WandZones.expanded(z); return s.frames.filter(f => pos[f.id] && _overlapDepth(box(f, pos[f.id]), r) > _KS_ON && _overlapDepth(box(f, from(f)), r) <= _KS_ON).map(f => [f.id, z.id]); });
  const open = WandSolver.solveKiwi(s, { ...opts, side: () => null, toward: {} }), hit = open.degraded ? [] : on(open.pos);
  if (!hit.length && !opts.ownSide) return open;
  const rules = (opts.constraints || s.constraints || []).filter(c => c && c.enabled !== false), stop = [...new Set(hit.map(([, z]) => z))];
  const near = new Map(stop.map(z => [z, _ksTied(rules, hit.filter(h => h[1] === z).map(([id]) => id))])), ledge = z => !zones.includes(z);
  // No way out either: a picture the hand sent somewhere goes the other way.
  const hand = moved.filter(id => at.has(id) && !at.get(id).locked && !(opts.along || []).includes(id));
  const against = pos => hand.some(id => ['x', 'y'].some(k => { const f = at.get(id), ask = f[k] - from(f)[k]; return Math.abs(ask) > 0.005 && (pos[id][k] - from(f)[k]) * Math.sign(ask) < -_KS_ON; }));
  const good = q => !q.degraded && !on(q.pos).length && !against(q.pos);
  const off = zones.some(z => { const r = WandZones.expanded(z); return s.frames.some(f => { const p = from(f); return (p.x + f.width <= r.x || p.x >= r.x + r.width) && (p.y + f.height <= r.y || p.y >= r.y + r.height); }); });
  let r = open;
  for (const asHung of (opts.along || []).length ? [false, true] : [false]) for (const own of opts.ownSide ? [true] : [false, true]) for (const corner of off ? [undefined, 'x', 'y'] : [undefined]) {
    r = WandSolver.solveKiwi(s, { ...opts, asHung, corner, toward: open.pos, side: (f, z) => (ledge(z) ? null : own || (near.has(z.id) && near.get(z.id).has(f.id)) ? from(f) : open.pos[f.id]) });
    if (good(r)) return { ...r, stop };
  }
  // A new distance between two at a window: all of them on one side of it, the nearest one where they fit; only along the way that was
  // asked for, and only the picture in the hand passes the window, nobody is carried across for it.
  if (stop.length === 1 && !opts.ownSide) {
    const FAR = 1e6, way = pos => s.frames.reduce((sum, f) => sum + Math.hypot(pos[f.id].x - from(f).x, pos[f.id].y - from(f).y), 0), room = WandSolver.room(s, opts.from, opts.along);
    const zone = WandZones.expanded(zones.find(z => z.id === stop[0])), end = (k, d) => (k === 'x' ? d.width : d.height);
    const across = pos => s.frames.some(f => !hand.includes(f.id) && ['x', 'y'].some(k => { const o = k === 'x' ? 'y' : 'x', p = from(f), q = pos[f.id], lo = zone[k] + _KS_ON, hi = zone[k] + end(k, zone) - _KS_ON;
      return Math.max(p[o], q[o], zone[o]) < Math.min(p[o] + end(o, f), q[o] + end(o, f), zone[o] + end(o, zone)) && ((p[k] + end(k, f) <= lo && q[k] >= hi) || (p[k] >= hi && q[k] + end(k, f) <= lo)); }));
    const sides = ['x', 'y'].filter(k => moved.some(id => at.has(id) && Math.abs(at.get(id)[k] - from(at.get(id))[k]) > 0.005)).flatMap(k => [{ [k]: -FAR }, { [k]: FAR }]);
    const fit = sides.map(to => WandSolver.solveKiwi(s, { ...opts, toward: open.pos, side: (f, z) => (ledge(z) ? null : near.has(z.id) && near.get(z.id).has(f.id) ? { ...box(z, WandZones.expanded(z)), ...to } : from(f)) }))
      .filter(q => good(q) && !across(q.pos) && !WandSolver.leaves(room, q.pos).length).sort((p, q) => way(p.pos) - way(q.pos));
    if (fit.length) return { ...fit[0], stop };
  }
  // Refused, when they can stay: not where a fixed rule is waiting that does not hold there either.
  const there = new Map(s.frames.map(f => [f.id, { ...f, ...box(f, from(f)) }]));
  if (rules.some(c => c.priority <= 2 && _evaluateRule(c, there, s.wall, 0.05).status === 'fail')) return { ...r, stop };
  return { ...r, pos: Object.fromEntries(s.frames.map(f => [f.id, { x: from(f).x, y: from(f).y }])), degraded: false, stop, stuck: true };
}

/**
 * How far every frame may go, [from, to] of its corner: to the edges of the wall; one that sticks out already, no farther.
 * @param {{id, x, y}[]} [from]  where they hung before the move: what stuck out then may go back there
 * @param {string[]} [along]  moved only because others were: the place they are asked to go to gives them no right to leave the wall
 */
WandSolver.room = (s, from, along = []) => {
  const was = new Map((from || []).map(p => [p.id, p]));
  return Object.fromEntries(s.frames.map(f => {
    const w = was.get(f.id), p = w && (w.width === undefined || (w.width === f.width && w.height === f.height)) ? w : f;      // another size: its old corner says nothing
    const q = along.includes(f.id) ? p : f;
    return [f.id, { x: [Math.min(0, q.x, p.x), Math.max(s.wall.width - f.width, q.x, p.x)], y: [Math.min(0, q.y, p.y), Math.max(s.wall.height - f.height, q.y, p.y)] }];
  }));
};
/** Who stands outside that room (by more than half the smallest step, 0.01 cm: else the finest arrow key creeps over the edge). */
WandSolver.leaves = (room, pos) => Object.keys(room).filter(id => pos[id] && ['x', 'y'].some(k => pos[id][k] < room[id][k][0] - 0.005 || pos[id][k] > room[id][k][1] + 0.005));

/**
 * Whom another size of a picture or a new distance brings onto a window or a door by a rule: free before, on it now. Who hung in its margin already (GR-1): on the
 * thing itself now, and not before.
 * @param {boolean} [furniture]  also onto furniture; with another size that stops nobody, as after a drag
 */
WandSolver.shovedOn = function (s, from, pos = Object.fromEntries(s.frames.map(f => [f.id, f])), furniture = false) {
  const was = new Map(from.map(p => [p.id, p])), zones = _ksZones(s).filter(z => furniture ? !(window.WandLedge && WandLedge.is(z)) : z.kind !== 'furniture').map(z => [z, WandZones.expanded(z)]);
  return zones.flatMap(([z, r]) => s.frames.filter(f => {
    const p = was.get(f.id), q = pos[f.id];
    if (!p || !q || _ksGrown(f, p)) return false;
    const [then, now] = [p, q].map(w => ({ ...f, x: w.x, y: w.y })), t = _overlapDepth(then, r) <= _KS_ON ? r : z;
    return _overlapDepth(then, t) <= _KS_ON && _overlapDepth(now, t) > _KS_ON;
  }).map(f => ({ id: f.id, zone: z })));
};

/** For each frame that comes along at a fixed distance the one it hangs on, from the frames in the hand outwards. */
function _ksHangsOn(constraints, own, along) {
  const on = new Map(), gaps = along.size ? constraints.filter(c => c && c.enabled !== false && (c.type === 'GAP_H' || c.type === 'GAP_V')) : [], reached = [...own];
  for (const id of reached) for (const c of gaps) {
    const other = c.frameA === id ? c.frameB : c.frameB === id ? c.frameA : null;
    if (other && along.has(other) && !on.has(other)) { on.set(other, id); reached.push(other); }
  }
  return on;
}

/**
 * Like solveKiwi, but no rule brings a frame out of the wall when that can be helped: the moved frames are held back where the
 * other one reaches the edge. Every rule stays in the reckoning, so one that cannot be met takes nothing from the others, and the
 * next step finds nothing to move. Of several moved together only those stay behind that a rule holds; the others go all the way.
 * @returns {object} as solveKiwi, and `edge`: who reached the edge and holds the moved frames back; `out`: who leaves the wall all the same
 */
WandSolver.solveInWall = function (s, opts = {}) {
  let r = _ksInWall(s, opts);
  const own = opts.passThrough || !opts.from ? [] : (opts.movedFrameIds || []).filter(id => !(opts.along || []).includes(id));
  if (own.length < 2 || r.degraded) return r;
  // Several moved the same way and a window, a door or a sofa stops one of them: all stop, by as much. It is no rule that holds
  // one of them, and going on they would end on each other. They keep their distances; what a rule holds stays behind as always.
  const was = new Map(opts.from.map(p => [p.id, p])), mine = s.frames.filter(f => own.includes(f.id) && !f.locked), ask = {};
  for (const k of ['x', 'y']) {
    const way = mine.map(f => (was.has(f.id) ? f[k] - was.get(f.id)[k] : NaN));
    if (!way.length || !way.every(w => Math.abs(w - way[0]) < 0.02)) return r;       // each to a place of its own (lined up, spread out): each stops for itself
    ask[k] = way[0];
  }
  const { stop } = r;
  for (let i = 0, by = { x: 0, y: 0 }, q = s; i < 9; i++) {
    const open = _ksInWall(q, { ...opts, passThrough: true }), short = {};
    for (const k of ['x', 'y']) short[k] = Math.max(0, ...mine.map(f => (open.pos[f.id][k] - r.pos[f.id][k]) * Math.sign(ask[k])));
    if (short.x < 0.005 && short.y < 0.005) break;
    for (const k of ['x', 'y']) by[k] = i > 6 && short[k] > 0.005 ? Math.abs(ask[k]) : Math.min(Math.abs(ask[k]), by[k] + short[k]);
    q = { ...s, frames: s.frames.map(f => (opts.movedFrameIds.includes(f.id) && !f.locked ? { ...f, x: f.x - Math.sign(ask.x) * by.x, y: f.y - Math.sign(ask.y) * by.y } : f)) };
    r = _ksInWall(q, opts);
  }
  return stop ? { ...r, stop } : r;
};

/** What may be held less when a picture would leave the wall: one soft rule alone, the nearest to it first, then one after the other, then none. */
function _ksLessHeld(s, opts, out) {
  const rules = (opts.constraints || s.constraints || []).filter(c => c && c.enabled !== false), tied = _ksTied(rules, out);
  const soft = rules.filter(c => c.priority > 2 && opts.hold.has(c.id) && WandRules.referencesAny(c, tied)).sort((a, b) => WandRules.referencesAny(b, out) - WandRules.referencesAny(a, out)).map(c => c.id);
  if (soft.length > 12) return [null];                     // a big plan at once: not one by one
  const but = off => new Set([...opts.hold].filter(id => !off.includes(id)));
  return [...soft.map(id => but([id])), ...soft.map((id, i) => but(soft.slice(0, i + 1))).slice(1), null];
}

/** Is this rule met with the pictures at these places? */
const _ksHolds = (s, opts, id, pos) => { const c = (opts.constraints || s.constraints || []).find(q => q && q.id === id); return !c || _evaluateRule(c, new Map(s.frames.map(f => [f.id, { ...f, ...pos[f.id] }])), s.wall, 0.05).pass; };

function _ksInWall(s, opts) {
  const free = _ksBeside(s, opts), room = WandSolver.room(s, opts.from, opts.along), was = new Map((opts.from || []).map(p => [p.id, p]));
  const sized = s.frames.some(f => (!(opts.movedFrameIds || []).length || opts.movedFrameIds.includes(f.id)) && _ksGrown(f, was.get(f.id)));      // a frame type holds nobody at the place: nobody is moved, but some have another size
  // Who hangs where nobody may: outside the wall; with another size also who a rule brought onto a window.
  const bad = r => WandSolver.leaves(room, r.pos), shoved = r => (sized ? WandSolver.shovedOn(s, opts.from, r.pos).length : 0), first = free.degraded ? [] : bad(free), onto = free.degraded ? 0 : shoved(free);
  if (!first.length && !onto) return { ...free, edge: [], out: [] };
  const moved = opts.movedFrameIds || [], own = moved.filter(id => !(opts.along || []).includes(id)), again = (hold, more) => _ksBeside(s, { ...opts, passThrough: opts.passThrough && !onto, room, hold, ...more });      // another size is no drag: a window counts then, under both solvers
  let r = again(opts.hold), out = r.degraded ? first : bad(r), on = r.degraded ? onto : shoved(r);
  // Another size, and beside the furniture there is no room for all: furniture only warns, so they hang over it. It holds nobody back, no
  // rule gives way for it, and nobody is sent over the edge of the wall by it.
  if (sized && (out.length || on) && !opts.overFurniture && _ksZones(s).some(z => z.kind === 'furniture')) return _ksInWall(s, { ...opts, overFurniture: true });
  if (sized && (out.length || on) && !opts.overOwn) {       // the same as where it has no room itself (`wide` in _ksSolve): it grows onto the window beside it, its partners stay on the wall and off it (GR-3)
    const over = _ksInWall(s, { ...opts, overOwn: true });
    if (!over.degraded && !over.out.length && !shoved(over) && [...opts.hold || []].every(id => _ksHolds(s, opts, id, over.pos))) return over;
  }
  if ((out.length || on) && opts.hold && opts.hold.size) {  // another size: rather a soft rule not quite met than a picture outside the wall or on a window
    for (const hold of _ksLessHeld(s, opts, out.length ? out : WandSolver.shovedOn(s, opts.from, r.pos).map(q => q.id))) {
      const soft = again(hold), left = soft.degraded ? first : bad(soft), still = soft.degraded ? onto : shoved(soft);
      if (left.length < out.length || (left.length === out.length && still < on)) { r = soft; out = left; on = still; }
      if (!out.length && !on) break;
    }
  }
  if (out.length && opts.from && !opts.passThrough) {      // the far side of a window would bring a partner out of the wall: then it stays on its own side
    const near = again(opts.hold, { ownSide: true, orderFrom: Object.fromEntries(opts.from.map(p => [p.id, p])) }), left = near.degraded ? first : bad(near);
    if (left.length < out.length) { r = near; out = left; }
  }
  if (first.length ? out.length >= first.length : on >= onto) return { ...free, edge: [], out: first };
  for (const p of Object.values(r.pos)) { p.x = Math.round(p.x * 1e6) / 1e6; p.y = Math.round(p.y * 1e6) / 1e6; }      // held at the same place twice: no new undo step
  const held = moved.some(id => Math.hypot(r.pos[id].x - free.pos[id].x, r.pos[id].y - free.pos[id].y) > 0.005);
  const edgeAt = id => ['x', 'y'].some(k => r.pos[id][k] < room[id][k][0] + _KS_ON || r.pos[id][k] > room[id][k][1] - _KS_ON);      // a window may have stopped them before
  return { ...r, edge: held ? first.filter(id => !own.includes(id) && !out.includes(id) && edgeAt(id)) : [], out };
}

/**
 * "Bild zurückholen" (owner, 26.12.2026): what brings the soft rules that are switched on but not met back to being met. One after
 * the other, as they stand in the list, until nothing more can be done. For each the smallest move that does it: one picture alone,
 * the second of the pair before the first (it was lined up with that one); else with those its met rules tie to it. It is done all
 * the way or not at all, breaks no rule that is met and brings nobody out of the wall. It may come to lie on another picture, as
 * with everything that moves.
 * Changes nothing in `s`.
 * @param {function(string):boolean} [opts.stays]  who does not move besides the locked ones: what is in the hand
 * @param {function(object, object):boolean} [opts.fits]  may this frame hang there? (there, as it hangs now)
 * @returns {{ pos: Object<string,{x,y}>, moves: {rule:object, ids:string[]}[] }}  `pos`: only of those that moved
 */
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

/** Where these frames hang when `rule` is met by them alone, with every rule of `kept`; null when that cannot be. Only those that move. */
function _ksBring(s, at, ids, rule, kept, met, fits) {
  const may = new Set(ids), rules = [...kept.filter(c => WandRules.referencesAny(c, may)), rule];
  const frames = [...new Set(rules.flatMap(WandRules.frameIds))].filter(id => at.has(id)).map(id => at.get(id)), small = { ...s, frames, constraints: rules };
  // The two of a common middle go the same way.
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

/** The given frames and all a rule ties to them, also through others. */
WandSolver.tied = (s, ids) => _ksTied((s.constraints || []).filter(c => c && c.enabled !== false), ids);

/**
 * Deletion filter: smallest set of enabled HARD rules (P1/P2) that cannot
 * hold together. [] when the hard rules are consistent. Cost: one full
 * solve per hard rule — call only after solveKiwi reported `rejected`.
 */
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
