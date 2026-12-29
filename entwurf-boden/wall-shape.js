// ============================================================
// WANDKOMPOSITION — the shape of a wall: a sloped ceiling (W1)
// ============================================================
// Research plan W (21.12.2026, wireframes entwurf-wandform): a wall is
// straight or has a sloped ceiling. Saved are the side where it is low,
// where the slope begins (cm from the high side), the height at the low end;
// a gable mirrors it. The angle is computed. In Zuhause all of it is set in
// "Dein Raum", tab "Decke" (room-page.js); the sheet below is for the full
// app and never opens there. The wall gets its real outline in the plan, in 3D and on the
// printed plan. Pictures keep a gap under the slope (8 cm unless changed)
// and slide along it when dragged; one that sticks out turns red with
// "Unter die Schräge schieben". Saved as wall.slope (schema 19), null =
// straight. Coordinates: cm, origin top left of the wall, y down.
// ============================================================

window.WandShape = window.WandShape || {};

WandShape.GAP_CM = 8;               // the gap a picture keeps under the slope
WandShape.SNAP_CM = 6;              // nearer than gap + this, a dragged picture snaps to the gap
WandShape.MIN_LOW_CM = 40;          // the low end of a slope at least this high

/** Sanitise a saved slope (project-storage.js). Null = a straight wall. Its figures stay as they were measured, also on a wall that is too small just now (DR-2); `slope` below cuts them for the drawing. */
WandShape.sanitize = function (s, wall) {
  if (!s || typeof s !== 'object') return null;
  const n = (v, lo, hi, d) => (Number.isFinite(Number(v)) ? Math.max(lo, Math.min(hi, Number(v))) : d);
  const W = wall && wall.width || 400, H = wall && wall.height || 250;
  return { side: s.side === 'left' ? 'left' : 'right', startCm: n(s.startCm, 0, 10000, Math.round(W / 2)),
    lowCm: n(s.lowCm, WandShape.MIN_LOW_CM, 10000, Math.round(H / 2)), gable: !!s.gable, gapCm: n(s.gapCm, 0, 40, WandShape.GAP_CM) };
};

/** The slope of a wall as it is drawn and checked: where it runs, how far it drops. Null without one. */
WandShape.slope = function (wall) {
  const s = wall && wall.slope;
  if (!s) return null;
  const W = wall.width, H = wall.height, low = Math.max(WandShape.MIN_LOW_CM, Math.min(H - 1, s.lowCm)), drop = H - low;
  const run = Math.max(1, Math.min(s.gable ? W / 2 : W, W - Math.max(0, Math.min(W - 10, s.startCm))));
  return { side: s.side === 'left' ? 'left' : 'right', gable: !!s.gable, run, drop, low, gap: Number.isFinite(s.gapCm) ? s.gapCm : WandShape.GAP_CM,
    angle: Math.atan2(drop, run) * 180 / Math.PI };
};

/**
 * Where the slopes of a wall run (cm from the left): `left` from 0 to there, `right` over that length up to `end`; 0: none on that side.
 * A wall that was measured otherwise than planned (`plannedWidth`, WandMounting.asMeasured) has two ceilings: nobody measured the slope again. Of the two the
 * lower one counts on each side, so nothing is let go that sticks out in one of them: on the left that of the wider wall, on the right that of the narrower one.
 */
function _wsRuns(wall, s) {
  const left = s.side === 'left' || s.gable, right = s.side === 'right' || s.gable, W = wall.width, P = wall.plannedWidth ?? W;
  if (P === W) return { left: left ? s.run : 0, right: right ? s.run : 0, end: W };
  const run = width => WandShape.slope({ ...wall, width, plannedWidth: undefined }).run;
  return { left: left ? run(Math.max(W, P)) : 0, right: right ? run(Math.min(W, P)) : 0, end: Math.min(W, P) };
}

WandShape.runs = wall => { const s = WandShape.slope(wall); return s && _wsRuns(wall, s); };

/** How far below the wall's top the ceiling is at x (cm, y down): 0 where it is flat. */
WandShape.ceilingY = function (wall, x) {
  const s = WandShape.slope(wall);
  if (!s) return 0;
  const r = _wsRuns(wall, s);
  let y = 0;
  if (r.right && x > r.end - r.right) y = Math.max(y, Math.min(1, (x - (r.end - r.right)) / r.right) * s.drop);
  if (r.left && x < r.left) y = Math.max(y, Math.min(1, (r.left - x) / r.left) * s.drop);
  return y;
};
/** Is it not known how far down the ceiling is at x, because the plan and the measured width put it at two places? Then no figure is told from there. */
WandShape.ceilingUnsure = (wall, x) => wall.plannedWidth != null && wall.plannedWidth !== wall.width && !!wall.slope
  && Math.abs(WandShape.ceilingY({ ...wall, plannedWidth: undefined }, x) - WandShape.ceilingY({ ...wall, width: wall.plannedWidth, plannedWidth: undefined }, x)) > 0.05;

/** The wall's outline (cm, y down), clockwise from the top left. A straight wall: its rectangle. */
WandShape.outline = function (wall) {
  const W = wall.width, H = wall.height, s = WandShape.slope(wall);
  if (!s) return [[0, 0], [W, 0], [W, H], [0, H]];
  const r = _wsRuns(wall, s), from = r.end - r.right, end = [[r.end, s.drop], ...(r.end < W ? [[W, s.drop]] : [])];
  if (r.left && r.right && r.left > from + 1e-9) {                      // the lower halves of two gables: they meet below the top
    const x = (1 + from / r.right) / (1 / r.right + 1 / r.left);
    return [[0, s.drop], [x, (1 - x / r.left) * s.drop], ...end, [W, H], [0, H]];
  }
  return [...(r.left ? [[0, s.drop], [r.left, 0]] : [[0, 0]]), ...(r.right ? [[from, 0], ...end] : [[W, 0]]), [W, H], [0, H]];
};

const _wsRound = f => f.shape === 'circle' || f.shape === 'oval';
/** The sides that fall: `dir` -1 to the left, 1 to the right, `m` how steep, `from` where it begins, `end` where the wall ends for it (_wsRuns). */
const _wsFalls = (wall, s) => { const r = _wsRuns(wall, s); return [[r.left, -1], [r.right, 1]].filter(([run]) => run).map(([run, dir]) => ({ dir, m: s.drop / run, from: dir < 0 ? run : r.end - run, end: r.end })); };
/** Where on its width the outline of a frame comes nearest to such a side (cm from its left). An ellipse where it runs as steep as the line does; everything else at its upper corner. */
const _wsTouch = (f, dir, m) => { const rx = f.width / 2, ry = (f.height || 0) / 2; return _wsRound(f) && rx && ry ? rx + dir * m * rx * rx / Math.hypot(m * rx, ry) : dir < 0 ? 0 : f.width; };

/**
 * The one question every way asks about the slope (ES-4). How far the outline of a picture reaches above the line of the slope (cm; below 0: how
 * far it may still go up), at most over its sides, and where it does. The outline is the frame as it hangs: a circle or an oval has no corner at the top. Rounded
 * corners count as square ones: how round they are nobody measured. The line runs on past where the slope begins. `inside`: only what lies
 * under or above the slope itself; beside it the ceiling is flat, and what is above that is over the edge of the wall. Null: nothing of it there.
 * @returns {{ cm, x, y } | null}  x, y: the place on the outline
 */
WandShape.reach = function (f, wall = state.wall, inside = false) {
  const s = WandShape.slope(wall);
  if (!s) return null;
  const W = wall.width, rx = f.width / 2, ry = (f.height || 0) / 2, cx = f.x + rx, round = _wsRound(f);
  let best = null;
  for (const { dir, m, from, end } of _wsFalls(wall, s)) {
    const short = dir > 0 && end < W, line = x => dir * ((short ? Math.min(x, end) : x) - from) * m;      // past the end of the narrower wall it stays as low as there
    const lo = Math.max(f.x, 0, inside && dir > 0 ? from : 0), hi = Math.min(f.x + f.width, W, inside && dir < 0 ? from : W);
    if (lo > hi) continue;
    let x = Math.max(lo, Math.min(hi, f.x + _wsTouch(f, dir, m)));
    if (short && round && x > end) x = Math.max(lo, Math.min(x, Math.max(end, cx)));      // there its top meets the low ceiling first
    const y = f.y + (round && rx ? ry - ry * Math.sqrt(Math.max(0, 1 - ((x - cx) / rx) ** 2)) : 0), cm = line(x) - y;
    if (!best || cm > best.cm) best = { cm, x, y };
  }
  return best;
};
/** Is a point above the slope: not only above the flat ceiling beside it? */
const _wsAbove = (wall, x, y) => { const c = WandShape.ceilingY(wall, x); return c > 0.05 && c - y > 0.05; };

/** How far a picture or a ledge sticks out above the slope (cm, 0 = inside) and where: a top corner, of a round one the side of its edge. `measured`: how wide the wall was measured, when only that is the reason (SW-2). */
WandShape.over = function (f, wall = state.wall) {
  const r = WandShape.reach(f, wall, true);
  let on = !!r && r.cm > 0.05;
  if (on && r.y < 0) {                                     // it reaches over the top of the wall: over the slope as well only when it still lies on it below that edge
    const rx = f.width / 2, ry = f.height / 2, half = f.y + f.height <= 0 ? null : f.shape === 'circle' || f.shape === 'oval' ? rx * Math.sqrt(1 - ((f.y + ry) / ry) ** 2) : rx;
    on = half !== null && Math.max(WandShape.ceilingY(wall, f.x + rx - half), WandShape.ceilingY(wall, f.x + rx + half)) > 0.05;
  }
  return on ? { cm: r.cm, corner: r.x > f.x + f.width / 2 ? 'oben rechts' : 'oben links', ..._wsWide(wall, w => !WandShape.over(f, w).cm) } : { cm: 0, corner: null };
};
/** Is it only the measured width that is in the way: on the wall of the plan it is all right (`fits`)? { measured: cm } or {}. */
const _wsWide = (wall, fits) => (wall.plannedWidth != null && wall.plannedWidth !== wall.width && fits({ ...wall, width: wall.plannedWidth, plannedWidth: undefined }) ? { measured: wall.width } : {});
/** The sentence about it, with a space before it, or ''. In the plan all is well there, so without it nobody could see why it is locked. `also`: it is so in the plan, too, only the figure is another one. */
WandShape.widthWhy = m => (m && m.measured ? ` ${m.also ? '' : 'Grund ist die Breite: '}Die Wand ist mit ${WandUnits.screenLength(m.measured)} gemessen.` : '');
/** The same as the sentence of the card. */
WandShape.overText = (f, o) => `${f.shape === 'circle' || f.shape === 'oval' ? 'Der Rand' : 'Die Ecke'} ${o.corner} ragt ${WandUnits.screenLength(Math.ceil(o.cm - 1e-6))} hinaus.${WandShape.widthWhy(o)}`;

/**
 * May this hang where it is planned, a picture or a picture ledge? Asked by everything that leads to a hole: the plan's check (export-preflight.js),
 * "Aufhängen" (hang-holes.js, hang-guide.js), the list of a phone (home-list.js). Null, or { cm } it sticks out above the slope, or { hole: true }: only a hole of it does (the nail of a picture hook).
 * @param {{x, y}[]} [holes]  cm from the left end and from the top of the wall
 */
WandShape.misfit = function (box, wall, holes = []) {
  if (!WandShape.slope(wall)) return null;
  const { cm, measured } = WandShape.over(box, wall), up = w => holes.some(h => _wsAbove(w, h.x, h.y));
  return cm ? { cm, ...(measured ? { measured } : {}) } : up(wall) ? { hole: true, ..._wsWide(wall, w => !up(w)) } : null;
};
/** The same as whole sentences. `who`: the picture or ledge as it is called there; `ledge`: which of the two. */
WandShape.misfitText = (m, who, ledge = false) => (m.hole ? `Ein Loch für ${who} liegt über der Schräge. Dort ist keine Wand.${WandShape.widthWhy(m)} Verschieb ${ledge ? 'die Leiste' : 'das Bild'}.`
  : `${who} ragt ${WandUnits.screenLength(Math.ceil(m.cm - 1e-6))} über die Schräge hinaus.${WandShape.widthWhy(m)} Schieb ${ledge ? 'sie' : 'es'} unter die Schräge.`);
/** Is there wall around a hole (cm)? On the very edge there is none. One limit for the app, "Aufhängen" and the check before the sheets (HK-6). */
WandShape.onWall = (x, y, wall) => x > 0.05 && x < wall.width - 0.05 && y > 0.05 && y < wall.height - 0.05;
/**
 * For everything that gives the figures or the crosses of holes on the open wall: the sentence that stands there instead, '' when they may stand. What hangs
 * already keeps them. `holes`: [{x, y}] in cm on the wall, where the hangers are; with a picture hook the hole itself is higher. Also past the ends, the ceiling and the floor there is no hole.
 */
WandShape.insteadOfHoles = function (item, holes) {
  if (WandExport.hangs(item, state)) return '';
  const ledge = !!window.WandLedge && WandLedge.is(item), up = ledge ? 0 : WandMounting.hookCm(state), who = () => (ledge ? `„${item.label}“` : WandChecks.called(item)), W = WandMounting.asMeasured(state).wall;
  const at = holes.map(h => ({ x: h.x, y: h.y - up })), m = WandShape.misfit(item, W, at);
  return m ? WandShape.misfitText(m, who(), ledge)
    : at.some((h, i) => !WandShape.onWall(h.x, h.y, W) || holes[i].y > W.height + 0.005) ? `Ein Loch für ${who()} liegt ausserhalb der Wand${W.width < state.wall.width && at.some(h => !WandShape.onWall(h.x, h.y, W) && WandShape.onWall(h.x, h.y, state.wall)) ? `, sie ist nur ${WandUnits.formatLength(W.width)} breit` : ''}. Verschieb ${ledge ? 'die Leiste' : 'das Bild'}.` : '';
};
/** The same for a picture or a ledge by its own holes; '' for one that has none. */
WandShape.noHoles = function (item) {
  const holes = window.WandLedge && WandLedge.is(item) ? WandLedge.screws(item) : getFrameDrillMounts(item).map(m => ({ x: item.x + m.x, y: item.y + m.y }));
  return holes.length ? WandShape.insteadOfHoles(item, holes) : '';
};

/** From where to where the left side of this frame may stand when its top is at y so that its outline is on the wall and `gap` cm under the slope (cm; [lo, hi], lo > hi: nowhere). */
WandShape.between = function (y, f, gap = 0, wall = state.wall) {
  const s = WandShape.slope(wall), W = wall.width, rx = f.width / 2, ry = (f.height || 0) / 2;
  let lo = 0, hi = W - f.width;
  for (const { dir, m, from, end } of s ? _wsFalls(wall, s) : []) {
    if (dir > 0 && end < W && y - gap >= s.drop) continue;                 // past the end of the narrower wall the ceiling stays as low as there
    const at = _wsTouch(f, dir, m), top = _wsRound(f) && rx ? ry - ry * Math.sqrt(Math.max(0, 1 - ((at - rx) / rx) ** 2)) : 0, x = from + dir * (y + top - gap) / m - at;
    if (dir < 0) lo = Math.max(lo, x); else hi = Math.min(hi, x);
  }
  return [lo, hi];
};

/**
 * The nearest place for this frame on the wall and `gap` cm under its slope: as far down or as far to the side as it must, whichever is shorter; where neither is
 * enough both together, the shortest way. The one reckoning for another size (_placeOn in app.js) and for the button (WandShape.tuck).
 * @param {number|null} [at]  its top stays at this height (on a ledge): only to the side
 * @param {(p: {x, y}) => boolean} [ok]  what else a place has to be
 * @returns {{x, y} | null}  null: there is none
 */
WandShape.nearest = function (f, gap = 0, { at = null, ok = () => true, wall = state.wall } = {}) {
  const low = wall.height - f.height, x = Math.max(0, Math.min(f.x, wall.width - f.width)), y = at === null ? Math.max(0, Math.min(f.y, low)) : at;
  if (low < -0.005 || f.width > wall.width + 0.005) return null;
  const up = v => Math.ceil(v * 100 - 1e-6) / 100, far = p => (p ? Math.hypot(p.x - x, p.y - y) : Infinity);
  const side = v => { const [lo, hi] = WandShape.between(v, f, gap, wall); return lo > hi ? null : { x: x < lo ? Math.min(hi, up(lo)) : x > hi ? Math.max(lo, -up(-hi)) : x, y: v }; };
  const can = p => (p && p.y <= low + 1e-6 && ok(p) ? p : null), need = Math.max(y, WandShape.reach({ ...f, x, y }, wall) ? y + WandShape.reach({ ...f, x, y }, wall).cm + gap : 0);
  if (need <= y + 1e-6 && can({ x, y })) return { x, y };
  const one = [at === null && { x, y: need <= low + 1e-6 ? Math.min(low, up(need)) : Infinity }, side(y)].filter(Boolean).sort((p, q) => far(p) - far(q)).map(can).find(Boolean);
  if (one || at !== null) return one || null;
  // The room under the slope narrows evenly towards the top: the way gets shorter down to one height, then longer again.
  let lo = y, hi = low;
  for (let i = 0; i < 60; i++) { const a = lo + (hi - lo) / 3, b = hi - (hi - lo) / 3, wa = far(side(a)); if (wa === Infinity || wa > far(side(b))) lo = a; else hi = b; }
  return can(side(Math.min(low, up(hi)))) || can(side(low));
};

/**
 * The open wall for a button that puts something under the slope. Where it was measured otherwise than planned: with both ceilings (_wsRuns) and only as wide as
 * the narrower of the two, so what fits here fits in the plan and on the real wall.
 */
function _wsBoth() {
  const w = state.wall, real = WandMounting.asMeasured(state).wall;
  return real.plannedWidth == null ? w : { ...w, width: Math.min(real.width, w.width), plannedWidth: Math.max(real.width, w.width) };
}
/** Look for a place on that wall: everything that is asked in between takes it for the open one. */
const _wsOnBoth = look => WandShape.askOn(_wsBoth(), look);

WandShape.both = _wsBoth;
/**
 * The wall whose ceiling counts for another size of a picture that hung at `was` (S2-3): the one with both ceilings where it hung under both of them, else the open one. A wall
 * that was not measured otherwise, or has no slope, is always the open one.
 */
WandShape.wallFor = function (was) {
  if (!was || !WandShape.slope(state.wall)) return state.wall;
  const w = _wsBoth();
  return w !== state.wall && was.x + was.width <= w.width + 0.005 && !WandShape.over(was, w).cm ? w : state.wall;
};
/** Asks `look` as if that wall were the open one. */
WandShape.askOn = function (wall, look) {
  const open = state.wall;
  state.wall = wall;
  try { return look(); } finally { state.wall = open; }
};

/** Where the frame's top must be to keep the gap under the slope (cm, y down). Beside the slope the gap runs out; under the flat ceiling it is 0, as on a straight wall. `gap`: another one than that of the wall. */
WandShape.needY = (f, wall = state.wall, gap = null) => {
  const r = WandShape.reach(f, wall);
  return r ? Math.max(0, f.y + r.cm + (gap === null ? WandShape.slope(wall).gap : gap)) : 0;
};

/** Move a frame down under the slope, with the gap; it stays on the wall. Returns how far it moved. */
WandShape.under = function (f, wall = state.wall) {
  const y0 = f.y, need = Math.ceil(WandShape.needY(f, wall) * 10) / 10;
  if (f.y < need) f.y = Math.min(wall.height - f.height, need);
  return f.y - y0;
};

/** Who hangs already and stands elsewhere in the plan since `note` was taken: a rule or a ledge took it along. As a sentence or ''. Asked after the commit; that its hole is a new one now is said wherever a hole is given (hungElsewhere). */
function _wsHungGone() {
  const was = state.frames.filter(f => WandExport.hangs(f, state)).map(f => [f, f.x, f.y]);
  return () => { const n = was.filter(([f, x, y]) => state.frames.includes(f) && Math.hypot(f.x - x, f.y - y) > 0.05).map(([f]) => WandChecks.called(f)); return !n.length ? '' : n.length === 1 ? `${n[0]} hängt schon und ist im Plan mitgegangen.` : `${n.slice(0, -1).join(', ')} und ${n.at(-1)} hängen schon und sind im Plan mitgegangen.`; };
}

/**
 * Who comes along by the rules that are met when this picture goes somewhere, and how (S2-1): on each axis 1 as far as it goes, -1 as far the other way. `fixed`: an axis
 * on which it cannot go at all, because a locked one, one that hangs already or the wall itself holds that end. A rule of three or more (equal gaps) leaves more than one answer: how far
 * those go is asked of the solver (_wsShares), as a part of the way of the picture; `turns`: who goes how far, for each way it may go (dirX, dirY: 1, -1 or 0 for both). `loose`: where the solver
 * gives no answer; they count only when a place is tried (_wsArrives). `down`: 1 when it only goes down (a ledge); where the solver does not let it, it is held.
 * `goes`: who goes the same way in any case (the pictures on a ledge that is moved).
 */
function _wsBlock(f, goes = [], down = 0) {
  const { rules, hold } = _rulesNow([f.id]), met = rules.filter(c => hold.has(c.id)), way = { x: new Map([[f.id, 1]]), y: new Map([[f.id, 1]]) }, fixed = { x: false, y: false }, loose = new Set(), many = { x: false, y: false };
  for (const k of ['x', 'y']) for (const [id, by] of way[k]) {
    const q = getFrame(id);
    if (q !== f && !goes.includes(q) && (q.locked || WandExport.hangs(q, state))) fixed[k] = true;
    for (const c of met) {
      if (WandRules.axis(c, CT) !== k || c.type === 'MIN_DIST_EDGE' || !WandRules.referencesAny(c, [id])) continue;
      const others = [...new Set(WandRules.frameIds(c))].filter(o => o !== id);
      if (!others.length || ['WALL_CENTER_H', 'FIXED_BOTTOM_FLOOR', 'FIXED_TOP_CEILING'].includes(c.type)) { fixed[k] = true; continue; }
      if (others.length > 1) { many[k] = true; others.forEach(o => loose.add(o)); continue; }
      const to = c.type === 'SYMMETRIC_H' || c.type === 'CENTER_AT_FLOOR' ? -by : by;
      if (!way[k].has(others[0])) way[k].set(others[0], to); else if (way[k].get(others[0]) !== to) fixed[k] = true;
    }
  }
  /** What comes of it one way (1), the other way (-1), or both ways alike (0): who goes how far. A way on which it cannot go is none. */
  const plain = k => (fixed[k] ? [] : [{ dir: 0, by: way[k] }]), ways = { x: plain('x'), y: plain('y') };
  const straight = { x: way.x, y: way.y }, any = new Set(loose);
  let uneven = false;
  if (loose.size) {
    const stays = q => q !== f && !goes.includes(q) && (q.locked || WandExport.hangs(q, state)), open = { x: false, y: false };
    for (const k of ['x', 'y']) {
      if (!many[k] || fixed[k] || (down && k === 'x')) continue;
      const all = _wsShares(f, goes, k, met, down);
      if (!all.length && !down) { open[k] = true; continue; }
      uneven = uneven || !!all.uneven;
      for (const { by } of all) for (const id of by.keys()) if (!straight[k].has(id)) any.add(id);
      ways[k] = all.filter(({ by }) => !state.frames.some(q => stays(q) && by.has(q.id)));
      if (!ways[k].length) fixed[k] = true;
      way[k] = new Map([[f.id, 1], ...all.flatMap(({ by }) => [...by])]);
    }
    if (!open.x && !open.y) loose.clear(); else for (const id of [...way.x.keys(), ...way.y.keys()]) loose.delete(id);
  }
  const moving = (x, y) => [...new Set([...x.keys(), ...y.keys()])].map(id => ({ q: getFrame(id), ax: x.get(id) || 0, ay: y.get(id) || 0 })), none = [{ dir: 0, by: new Map([[f.id, 1]]) }];
  const turns = (ways.x.length ? ways.x : none).flatMap(x => (ways.y.length ? ways.y : none).map(y => ({ moving: moving(x.by, y.by), dirX: x.dir, dirY: y.dir })));
  if (uneven) { for (const id of [...straight.x.keys(), ...straight.y.keys()]) any.delete(id); turns.push({ moving: moving(straight.x, straight.y), dirX: 0, dirY: 0, loose: any }); }      // somebody is stopped on the way and another one goes on for it: also what the solver alone finds
  return { f, met, fixed, loose, uneven, turns, moving: moving(way.x, way.y) };
}
/**
 * How far everyone goes on this axis for every cm that the picture goes, as the solver brings them: tried a little both ways, or one way only (`only`). Where it stands between two others, one of
 * them goes when it is moved up and the other one when it is moved down. @returns {{dir, by}[]}  by: id -> part of the way, only who goes; []: it does not get there.
 * `uneven` on it: farther on the parts are others, because somebody is stopped by a window or an edge
 */
function _wsShares(f, goes, k, met, only = 0) {
  const ui = state.ui = state.ui || {}, last = ui._lastSolvedPos, go = [...new Set([f, ...goes])], from = go.map(q => q[k]), was = new Map(state.frames.map(q => [q.id, q[k]])), ways = [];
  const ask = (dir, cm) => {
    try {
      go.forEach((q, i) => { q[k] = from[i] + dir * cm; });
      const { pos, solved } = solve(go.map(q => q.id)), at = new Map(state.frames.map(q => [q.id, pos[q.id] && (solved || !go.includes(q)) ? { ...q, ...pos[q.id] } : { ...q }]));
      if (go.every((q, i) => Math.abs(at.get(q.id)[k] - from[i] - dir * cm) < 0.02) && met.every(c => _met(c, at, 0.06))) return new Map([...was].map(([id, v]) => [id, Math.round((at.get(id)[k] - v) / dir / cm * 12) / 12]).filter(e => e[1]));
    } finally { go.forEach((q, i) => { q[k] = from[i]; }); ui._lastSolvedPos = last; }
    return null;
  }, same = (a, b) => a.size === b.size && [...a].every(([id, v]) => b.get(id) === v);
  let uneven = false;
  for (const dir of only ? [only] : [1, -1]) {
    const by = ask(dir, 6) || ask(dir, 1);
    if (by) ways.push({ dir: only ? 0 : dir, by });
    if (!only) uneven = [20, 50, 90].map(cm => ask(dir, cm)).some(far => far && (!by || !same(by, far))) || uneven;
  }
  const [a, b] = ways;
  return Object.assign(!b ? ways.map(w => ({ ...w, dir: 0 })) : same(a.by, b.by) ? [{ ...a, dir: 0 }] : ways, { uneven });
}
/** What a picture must not lie on, with its margin: windows, doors, furniture; not the ledge it stands on. `reach`: switches and sockets, too. */
const _wsSolid = (q, own, reach = false) => WandZones.list(state).filter(z => z !== own && (WandZones.kindOf(z).blocks === 'frame' || (reach && WandZones.kindOf(z).reach))).map(WandZones.expanded);

/**
 * The places for all of them together, the nearest first: everyone counts where it would hang then, against windows, doors, furniture, the slope, the edges, the others and each other.
 * Nobody but the picture itself has to be under the slope, but nobody comes farther above it, or deeper onto something, than now. Asked on the wall with both ceilings (_wsOnBoth).
 * @param {number} air  the gap under the slope   @param {number} [apart]  between pictures   @param {boolean} [pics]  false: other pictures do not count
 * @param {{x, width, top}} [on]  along this ledge only   @param [leave]  this ledge: who stands on it may go off it (SA-1)   @returns {{ all: {dx, dy, d}[], fits: (dx, dy) => boolean }}
 */
function _wsPlaces(block, opts) {
  const parts = block.turns.map(turn => _wsPlacesOne({ ...block, ...turn }, opts));
  return { all: parts.flatMap(p => p.all).sort((p, q) => p.d - q.d), fits: (dx, dy) => parts.some(p => p.fits(dx, dy)) };
}
/** The same for one of the ways it may go. */
function _wsPlacesOne({ f, moving, fixed, loose, dirX, dirY }, { air, apart = 0, pics = true, reach = false, on = null, ledge = null, leave = null }) {
  const W = state.wall, E = 0.002, no = [], ids = new Set(moving.map(m => m.q.id)), still = state.frames.filter(q => !ids.has(q.id) && !loose.has(q.id)), x = [-Infinity, Infinity], y = [-Infinity, Infinity];
  /** For which way t does p + c * t, `len` long, lie deeper than d on q? Never where it cannot, because one of them is no wider than that. */
  const span = (p, len, q, wide, c, d) => { if (d >= Math.min(len, wide) - E) return null; const a = q - len - p + d, b = q + wide - p - d; return !c ? (a < -E && b > E ? [-Infinity, Infinity] : null) : c > 0 ? [a / c, b / c] : [b / c, a / c]; };
  const bar = (a, b, ax, ay, gap = 0) => { const r = { x: b.x - gap, y: b.y - gap, width: b.width + 2 * gap, height: b.height + 2 * gap }, d = _overlapDepth(a, r), h = span(a.x, a.width, r.x, r.width, ax, d), v = span(a.y, a.height, r.y, r.height, ay, d); if (h && v) no.push([...h, ...v]); };
  const limit = (range, c, lo, hi) => { if (c) { range[0] = Math.max(range[0], (c > 0 ? lo : hi) / c); range[1] = Math.min(range[1], (c > 0 ? hi : lo) / c); } };
  const falls = moving.map(({ q, ax, ay }, i) => {
    const at = _standsOn(q), own = at && at === leave ? null : at, me = q === f, r = WandShape.reach(q, W);
    for (const z of _wsSolid(q, me ? (on ? ledge : null) : own, me && reach)) bar(q, z, ax, ay);
    if (pics) for (const gap of apart ? [apart, 0] : [0]) { for (const p of still) bar(q, p, ax, ay, gap); for (const m of moving.slice(i + 1)) bar(q, m.q, ax - m.ax, ay - m.ay, gap); }      // who lies on it now does not come deeper either
    const least = (edge, v) => Math.max(v, ...state.constraints.filter(c => c.enabled !== false && c.type === 'MIN_DIST_EDGE' && c.frameA === q.id && (c.edge || 'top') === edge).map(c => c.value)), low = (at, v) => (me ? v : Math.min(at, v)) - at, high = (at, v) => (me ? v : Math.max(at, v)) - at;
    limit(x, ax, low(q.x, least('left', 0)), high(q.x, W.width - least('right', 0) - q.width)); limit(y, ay, low(q.y, least('top', 0)), high(q.y, W.height - least('bottom', 0) - q.height));
    if (!me && own) { limit(y, ay, 0, 0); limit(x, ax, own.x - q.x - q.width / 2, own.x + own.width - q.x - q.width / 2); }      // it stays on its ledge
    return { q, ax, ay, may: me ? -air : Math.max(r ? r.cm : -Infinity, -air) };
  });
  if (on) { limit(x, 1, on.x - f.x - f.width / 2, on.x + on.width - f.x - f.width / 2); limit(y, 1, on.top - f.y, on.top - f.y); }
  if (dirX) limit(x, dirX, 0, Infinity);
  if (dirY) limit(y, dirY, 0, Infinity);
  if (fixed.x) limit(x, 1, 0, 0);
  if (fixed.y) limit(y, 1, 0, 0);
  /** From where to where they may go in height at this dx; null: not at all. */
  const heights = dx => {
    let [lo, hi] = y;
    for (const { q, ax, ay, may } of falls) {
      const r = WandShape.reach({ ...q, x: q.x + ax * dx }, W), over = r ? r.cm - may : -Infinity;
      if (ay > 0) lo = Math.max(lo, over / ay); else if (ay < 0) hi = Math.min(hi, over / ay); else if (over > 1e-6) return null;
    }
    return lo > hi + 1e-6 ? null : [lo, hi];
  };
  const inside = (r, dx) => r[0] + E < dx && dx < r[1] - E, fits = (dx, dy) => { const h = dx >= x[0] - 1e-6 && dx <= x[1] + 1e-6 && heights(dx); return !!h && dy >= h[0] - 1e-6 && dy <= h[1] + 1e-6 && !no.some(r => inside(r, dx) && r[2] + E < dy && dy < r[3] - E); };
  const down = [...no].sort((a, b) => a[2] - b[2]), up = [...no].sort((a, b) => b[3] - a[3]), xs = new Map(), add = v => { if (v >= x[0] - 1e-6 && v <= x[1] + 1e-6) xs.set(Math.round(v * 1000), v); };
  // The nearest place touches something, or lies where the slope meets an edge; along the slant every cm counts as well.
  for (const v of [0, ...x, ...no.flatMap(r => [r[0], r[1]])]) add(v);
  if (x[1] > x[0]) {
    for (let v = Math.ceil(x[0]); v <= x[1]; v++) add(v);
    const levels = new Set([0, ...y, ...no.flatMap(r => [r[2], r[3]])].filter(Number.isFinite));
    for (const { q, ax, ay, may } of falls) if (ax && Number.isFinite(may)) for (const v of ay ? levels : [0]) for (const at of WandShape.between(q.y + ay * v, q, -may, W)) add((at - q.x) / ax);
  }
  const all = [];
  for (const dx of xs.values()) {
    const h = heights(dx);
    if (!h) continue;
    let a = Math.min(Math.max(0, h[0]), Math.max(h[0], h[1])), b = Math.max(Math.min(0, h[1]), Math.min(h[0], h[1]));
    for (const r of down) { if (r[2] + E >= a) break; if (a < r[3] - E && inside(r, dx)) a = r[3]; }
    for (const r of up) { if (r[3] - E <= b) break; if (b > r[2] + E && inside(r, dx)) b = r[2]; }
    for (const dy of a === b ? [a] : [a, b]) if (dy >= h[0] - 1e-6 && dy <= h[1] + 1e-6) all.push({ dx, dy, d: Math.hypot(dx, dy) });
  }
  return { all, fits };
}

/** Would all of them hang there after the step, as the solver of this plan brings them (S2-1)? The picture at its place, every rule still met, no locked one and none that hangs already moved, nobody farther above the slope, on a window, off its ledge or (`pics`) on a picture than now. */
function _wsArrives(f, to, met, pics, leave = null) {
  const ui = state.ui = state.ui || {}, last = ui._lastSolvedPos, x = f.x, y = f.y, W = _wsBoth(), tol = 0.06;
  let at;
  Object.assign(f, to);
  try { const { pos, solved } = solve([f.id]); at = new Map(state.frames.map(q => [q.id, pos[q.id] && (solved || q !== f) ? { ...q, x: pos[q.id].x, y: pos[q.id].y } : { ...q }])); } finally { f.x = x; f.y = y; ui._lastSolvedPos = last; }
  const there = at.get(f.id), gone = state.frames.filter(q => Math.hypot(at.get(q.id).x - q.x, at.get(q.id).y - q.y) > tol), deeper = (q, now, r, r0 = r) => _overlapDepth(now, r) > _overlapDepth(q, r0) + tol;
  if (Math.hypot(there.x - to.x, there.y - to.y) > tol || !met.every(c => _met(c, at, tol))) return false;
  return gone.every(q => {
    const now = at.get(q.id), on = _standsOn(q), own = on && on === leave ? null : on;
    if (q !== f && (q.locked || WandExport.hangs(q, state) || (own && (Math.abs(now.y - q.y) > tol || now.x + q.width / 2 < own.x || now.x + q.width / 2 > own.x + own.width)))) return false;
    return WandShape.over(now, W).cm <= WandShape.over(q, W).cm + tol && !_wsSolid(q, own).some(r => deeper(q, now, r)) && (!pics || state.frames.every(p => p === q || !deeper(q, now, at.get(p.id), p)));
  });
}

/** The place for the button when rules tie this picture: straight down if all who come along have room there, else the nearest for all of them, as for a single one. Null: none. `ledge`: the one it stands on. */
function _wsTogether(f, block, ledge) {
  block.unsure = block.loose.size > 0 || block.uneven;                      // the place of these is not reckoned, only tried
  const gap = WandShape.slope(state.wall).gap, usual = WandHang.GAP_CM, way = to => Math.hypot(to.x - f.x, to.y - f.y);
  let leave = null;                                                        // its ledge, once it has no room on it: whom a rule ties to it goes off it, too (SA-1)
  const place = opts => _wsOnBoth(() => _wsPlaces(block, { ledge, leave, ...opts }));
  /** The first of these that the solver brings about; what lies beside one that it does not is not tried again. Each way of looking has its own tries: `block.unsure` when one ended early. */
  const first = (all, pics = true) => {
    const tried = [];
    for (const { dx, dy } of all) {
      if (tried.length >= 400) { block.unsure = true; return null; }
      if (tried.some(t => Math.hypot(t.dx - dx, t.dy - dy) < 1)) continue;
      const to = { x: f.x + dx, y: f.y + dy };
      if (_wsArrives(f, to, block.met, pics, leave)) return to;
      tried.push({ dx, dy });
    }
    return null;
  };
  const down = pics => { const x = Math.max(0, Math.min(f.x, _wsBoth().width - f.width)), dx = x - f.x, dy = Math.ceil(WandShape.needY({ ...f, x }, _wsBoth()) * 10) / 10 - f.y; return place({ air: gap, pics }).fits(dx, dy) ? first([{ dx, dy }], pics) : null; };
  const near = (air, reach, pics = true) => {              // with the usual gap to other pictures, unless that is clearly farther (_nearestFree)
    const wide = pics ? place({ air, reach, apart: usual }).all : [], all = place({ air, reach, pics }).all;
    return (wide.length && (wide[0].d <= 2 * usual || !all.length || wide[0].d <= all[0].d + 2 * usual) && first(wide)) || first(all, pics);
  };
  if (ledge) {
    const on = { x: ledge.x, width: ledge.width, top: ledge.y - f.height };
    for (const [air, apart] of [[gap, WandLedge.GAP_CM], [0, WandLedge.GAP_CM], [gap, 0], [0, 0]]) { const to = first(place({ air, apart, on }).all); if (to) return to; }
    leave = ledge;
  }
  /** With the usual gap to the slope, unless that is clearly farther than without: the same measure as between pictures (GSA-1). */
  const under = () => { const wide = near(gap, true), close = !wide || way(wide) > 2 * usual ? near(0, true) : null; return wide && close && way(wide) > way(close) + 2 * usual ? close : wide || close; };
  return down(true) || under() || near(0, false) || down(false) || near(gap, false, false) || near(0, false, false);
}
/** Why it cannot go there: a rule holds it, or together with those it brings along it has no room. Where not every place was looked at (`unsure`) only that none was found. With the way out. */
function _wsHeld(f, { met, fixed, moving, unsure }, instead = '') {
  const who = WandChecks.called(f), own = met.filter(c => WandRules.referencesAny(c, [f.id])), y = own.filter(c => WandRules.axis(c, CT) === 'y'), rules = fixed.y && y.length ? y : own, n = rules.length, others = moving.filter(m => m.q !== f && (!fixed.y || m.ay)).map(m => m.q), held = fixed.x || fixed.y || !others.length;
  const list = (F, one, many) => (!F.length ? '' : ` ${_named(F.map(q => q.id))} ${F.length === 1 ? one : many}.`), words = `${n > 2 ? ', ' : ': '}${_rulesInWords(rules)}.`;
  sayHeld({ rules, text: instead ? `${instead} ${n === 1 ? 'Eine Regel verlangt' : `${n} Regeln verlangen`} das${words}` : unsure && !fixed.y ? `Unter der Schräge fand sich für ${who} kein Platz, an dem ${n === 1 ? 'diese Regel bleibt' : `diese ${n} Regeln bleiben`}${words}` : held ? `${n === 1 ? 'Eine Regel hält' : `${n} Regeln halten`} ${who} hier${words}${list(others.filter(q => q.locked), 'ist gesperrt', 'sind gesperrt')}${list(others.filter(q => !q.locked && WandExport.hangs(q, state)), 'hängt schon', 'hängen schon')}`
    : `${who} hat zusammen mit ${others.length === 1 ? WandChecks.called(others[0]) : `${others.length} anderen Bildern`} unter der Schräge keinen freien Platz. ${n === 1 ? 'Eine Regel hält sie zusammen' : `${n} Regeln halten sie zusammen`}${words}` });
}

/**
 * "Unter die Schräge schieben" on the card of a picture: one undo step, and what is not simply straight down is said (SG-1 to SG-3). A locked one stays, and one that hangs already (GSW-1). One on a
 * picture ledge goes along it to a free place, and only when there is none it leaves the ledge. Straight down, where it fits and nothing is there; else to the
 * nearest free place, with the gaps where there is room for them, else without. Whom a rule brings along counts at its new place (_wsTogether, S2-1); where it holds the picture nobody moves.
 */
WandShape.tuck = function (f) {
  const who = WandChecks.called(f), x = f.x, y = f.y, W = _wsBoth(), tol = 0.05, above = q => WandShape.over(q, WandMounting.asMeasured(state).wall).cm;
  if (f.locked) { showRuleToast(`${who} ist gesperrt. Entsperre das Bild zuerst.`); return; }
  if (WandExport.hangs(f, state)) { showRuleToast(`${who} hängt schon. Das Bild bleibt, wo es ist.`); return; }
  const ledge = _standsOn(f), stairs = !!f.staircaseLineLocked && isStaircaseWall();
  if (ledge && above(ledge) && !WandExport.hangs(ledge, state)) { showRuleToast(`„${ledge.label}“ ragt selbst über die Schräge. Schieb zuerst die Leiste darunter, das Bild kommt mit.`); return; }
  // Not onto a window, a door, furniture or another picture, nor deeper onto one than now.
  const zones = WandZones.list(state).filter(z => z !== ledge && WandZones.kindOf(z).blocks === 'frame').map(WandZones.expanded), rest = state.frames.filter(q => q !== f);
  const free = (p, all) => all.every(r => _overlapDepth({ ...f, ...p }, r) <= Math.max(0, _overlapDepth(f, r)) + tol), clear = p => free(p, zones) && (!ledge || free(p, [WandZones.expanded(ledge)]));
  const look = () => {
    let to = null;
    if (ledge) {
      const beside = WandLedge.standing(ledge, rest), top = ledge.y - f.height, on = p => p.x + f.width / 2 >= ledge.x && p.x + f.width / 2 <= ledge.x + ledge.width && free(p, zones) && free(p, rest) && !beside.some(q => _overlapDepth({ ...f, ...p }, q) > tol);
      // The nearest place touches something: the end of the room under the slope, a window or, with the gap of the ledge or without, another picture.
      const tries = (gap, air) => [x, ...[...zones.map(r => [r, 0]), ...rest.map(q => [q, air])].flatMap(([r, a]) => [r.x - a - f.width, r.x + r.width + a])].map(x => WandShape.nearest({ ...f, x }, gap, { at: top })).filter(p => p && on(p)).sort((p, q) => Math.abs(p.x - x) - Math.abs(q.x - x))[0];
      const gap = WandShape.slope(W).gap;
      to = tries(gap, WandLedge.GAP_CM) || tries(0, WandLedge.GAP_CM) || tries(gap, 0) || tries(0, 0) || null;
    } else if (stairs) to = _placeOn(f, true, false, clear);               // only along its line
    if (!to && !stairs) {
      const inX = Math.max(0, Math.min(x, W.width - f.width)), near = gap => { const p = _nearestFree([{ ...f, x: inX }], '', true, Infinity, gap); return p && { x: inX + p.dx, y: y + p.dy }; };      // from inside the narrower of the two walls
      const ways = [{ x: inX, y: Math.ceil(WandShape.needY(f) * 10) / 10 }, near(null), near(0), WandShape.nearest(f, 0, { ok: clear })].filter(p => p && _whole({ ...f, ...p }, true) && clear(p));
      to = ways.find(p => free(p, rest)) || ways[0] || null;                // where every place lies on another picture, straight down
    }
    return to;
  };
  let to = _wsOnBoth(look);
  if (!to) { showRuleToast(`${who} hat ${stairs ? 'an der Sicherheitslinie ' : ''}unter der Schräge keinen ${WandShape.nearest(f, 0, { wall: W }) ? 'freien ' : ''}Platz.`); return; }
  const block = _wsBlock(f);
  if (block.met.some(c => WandRules.referencesAny(c, [f.id]))) {
    if (!stairs) to = _wsTogether(f, block, ledge);                      // where only its height is held, sideways (SA-2, SB-2)
    else if (block.fixed.y) to = null;
    else { const { fits } = _wsOnBoth(() => _wsPlaces(block, { air: 0, pics: false })); to = _wsOnBoth(() => _placeOn(f, true, false, p => clear(p) && fits(p.x - x, p.y - y))); if (to && !_wsArrives(f, to, block.met, false)) to = null; }
    if (!to) { _wsHeld(f, block); return; }
  }
  const gone = _wsHungGone(), mates = ledge ? WandLedge.standing(ledge, rest) : [];
  Object.assign(f, to);
  applyAndCommit([f.id]); saveToHistory(); refreshUI();
  const there = !above(f), dx = f.x - x, aside = `weiter ${dx < 0 ? 'links' : 'rechts'}`, said = [], stands = !!ledge && WandLedge.under(f, state) === ledge, off = mates.filter(q => WandLedge.under(q, state) !== ledge).map(q => q.id);
  if (stands) { if (there && Math.abs(dx) > tol) said.push(`${who} steht jetzt ${aside} auf „${ledge.label}“.`); }
  else if (ledge && Math.hypot(dx, f.y - y) > tol) said.push(`Auf „${ledge.label}“ hat ${who} unter der Schräge keinen freien Platz. ${off.length ? `${_named([f.id, ...off])} stehen` : 'Das Bild steht'} nicht mehr darauf.`);
  else if (there && Math.abs(dx) > tol) said.push(`${who} hängt jetzt ${aside}, dort ist unter der Schräge Platz.`);
  if (!there && !applyAndCommit.said) said.push(_inTheWay(f, stands ? 'h' : ''));      // on a ledge it went sideways: what it stands on is not in its way
  said.push(gone());
  if (said.some(Boolean)) _sayWith(said.filter(Boolean).join(' '));
};
/**
 * The same for a picture ledge: down until it and the pictures on it are under the slope. Where that is too far, or would bring the ledge, a screw of it or a picture
 * on it onto something, the ledge alone. The caller commits (zones-ui.js) and says who still sticks out.
 * One that hangs already stays (GSW-1); a picture that hangs on a ledge which goes comes along, and that is said. Whom a rule ties to these pictures in height goes as far as they do and
 * counts at its new place (S2-1); where a locked one, one that hangs, the wall or another ledge holds that end, or it would leave the wall, nobody moves, and that is said.
 * @returns {() => string} asked after the commit: what the ledge and its pictures lie on now and did not before, as a sentence or ''
 */
WandShape.tuckLedge = function (z) {
  if (WandExport.hangs(z, state)) return () => '';
  const gone = _wsHungGone();
  const both = _wsBoth(), by = q => WandShape.needY(q, both) - q.y, y = z.y, on = WandLedge.standing(z, state.frames).filter(f => !f.locked), own = by(z), all = Math.max(own, ...on.map(by)), room = state.wall.height - z.height - y;
  const tol = 0.05, zones = WandZones.list(state).filter(q => q !== z), solid = zones.filter(q => WandZones.kindOf(q).blocks === 'frame'), rest = state.frames.filter(f => !on.includes(f));
  const blocks = on.map(f => _wsBlock(f, on, 1)), along = new Map(blocks.flatMap(b => b.moving.filter(m => m.ay && !on.includes(m.q)).map(m => [m.q, m.ay]))), came = [...along].map(([q, by]) => ({ q, by, y: q.y, up: Math.max(0, WandShape.over(q, both).cm) }));
  const held = blocks.find(b => b.met.some(c => WandRules.axis(c, CT) === 'y') && (b.fixed.y || b.moving.some(m => m.ay && (on.includes(m.q) ? m.ay !== 1 : along.get(m.q) !== m.ay || _standsOn(m.q)))));
  /** What the ledge (its body and its screws) and its pictures lie on now. */
  const under = () => {
    const pins = WandLedge.asFrames(state, q => q === z), holes = WandZones.findIssues({ zones, frames: pins }).drillHits.map(h => h.zoneId), pin = (p, q) => p.x > q.x && p.x < q.x + q.width && p.y > q.y && p.y < q.y + q.height;
    const over = (w, r) => _overlapDepth(w, r) > tol, list = (key, w, all, is) => all.filter(is).map(q => ({ key, w, q }));
    return [...list('body', z, [...solid, ...rest], q => over(z, q)), ...list('hole', z, zones, q => holes.includes(q.id) || (solid.includes(q) && q.kind !== 'furniture' && pins.some(f => f.drillPoints.some(p => pin(p, q))))),
      ...on.flatMap(f => [...list('margin', f, solid, q => over(f, WandZones.expanded(q))), ...list('on', f, solid, q => over(f, q))])];
  };
  const was = under(), since = () => under().filter(n => !was.some(o => o.key === n.key && o.w === n.w && o.q === n.q));
  const down = cm => { z.y = y + cm; for (const f of on) f.y = z.y - f.height; for (const { q, by, y } of came) q.y = y + by * cm; }, back = on.map(f => f.y);
  /** What would happen to one that a rule takes along: over the edge, over the slope, onto a window. '' when nothing does. */
  const harm = ({ q, y, up }) => {
    const lies = solid.find(z => { const r = WandZones.expanded(z); return _overlapDepth(q, r) > _overlapDepth({ ...q, y }, r) + tol; });
    return q.y < Math.min(0, y) - tol || q.y + q.height > Math.max(state.wall.height, y + q.height) + tol ? 'über den Rand der Wand' : WandShape.over(q, both).cm > up + tol ? 'über die Schräge' : lies ? `auf ${WandChecks.called(lies.label)} zu liegen` : '';
  }, harmed = () => came.map(m => [m.q, harm(m)]).find(h => h[1]);
  const up = v => Math.max(0, Math.ceil(v * 10) / 10), least = Math.min(up(own), Math.max(0, room));
  down(up(all));
  let out = harmed();
  const no = all > room || since().length > 0 || !!out;
  if (no && least) { down(least); out = harmed(); }
  if (held || out) {
    z.y = y; on.forEach((f, i) => { f.y = back[i]; }); for (const m of came) m.q.y = m.y;
    const by = held || blocks.find(b => b.moving.some(m => m.q === out[0]));
    return () => { _wsHeld(by.f, { ...by, fixed: { x: false, y: true } }, held ? '' : `„${z.label}“ hat mit den Bildern darauf unter der Schräge keinen Platz: ${WandChecks.called(out[0])} käme ${out[1]}.`); return ''; };
  }
  if (no && !least) { z.y = y; on.forEach((f, i) => { f.y = back[i]; }); for (const m of came) m.q.y = m.y; }
  return () => {
    const now = since(), who = [...new Set(now.map(({ w }) => (w === z ? `„${z.label}“` : WandChecks.called(w))))], what = [...new Set(now.map(({ q }) => WandChecks.called(q.label || q)))];
    const list = a => (a.length > 1 ? `${a.slice(0, -1).join(', ')} und ${a.at(-1)}` : a[0]);
    return [now.length ? `${list(who)} ${who.length === 1 ? 'liegt' : 'liegen'} jetzt auf ${list(what)}.` : '', gone()].filter(Boolean).join(' ');
  };
};

/** While dragging: a picture near the slope snaps to the gap and slides along it; it cannot be pulled above it. Under the flat part nothing snaps. */
WandShape.snap = function (f, wall = state.wall) {
  if (!WandShape.slope(wall)) return;
  const need = WandShape.needY(f, wall);
  if (need <= 0) return;                                   // the flat ceiling holds it, not the slope: that is the edge of the wall, as on a straight one
  if (f.y < need + WandShape.SNAP_CM) f.y = Math.min(wall.height - f.height, need);
};

/** The plan's drawing (app.js): the part cut off by the slope, light, with the old outline dashed. */
WandShape.svg = function () {
  const wall = state.wall, s = WandShape.slope(wall);
  if (!s || typeof toSvg !== 'function') return '';
  const W = wall.width, pts = WandShape.outline(wall), top = pts.filter(([, y]) => y < wall.height);
  const cut = [[0, 0], ...top, [W, 0]].map(([x, y]) => { const p = toSvg(x, y); return `${p.x},${p.y}`; }).join(' ');
  const edge = top.map(([x, y]) => { const p = toSvg(x, y); return `${p.x},${p.y}`; }).join(' ');
  return `<g class="wall-slope" pointer-events="none"><polygon class="wall-slope-cut" points="${cut}" fill="#eceef4" stroke="#9aa0b4" stroke-width="1" stroke-dasharray="5 4"/>` +
    `<polyline class="wall-slope-edge" points="${edge}" fill="none" stroke="#444" stroke-width="2"/></g>`;
};

/** What the ceiling is like: 'flat', 'left' or 'right' (the side where it is low), 'gable'. */
WandShape.kind = function (wall) {
  const s = WandShape.slope(wall);
  return !s ? 'flat' : s.gable ? 'gable' : s.side;
};

// ------------------------------------------------------------------
// The sheet: straight or sloped, the three figures, the angle
// ------------------------------------------------------------------

/** A niche as seen from the room (W2), drawn into x, y, w, h (any unit): the recess, its top and left side in shade. */
WandShape.nicheSvg = function (x, y, w, h) {
  const d = Math.max(2, Math.min(10, w * 0.1, h * 0.1));
  return `<rect class="niche-look" x="${x}" y="${y}" width="${w}" height="${h}" fill="#ebe7de" stroke="#9b968b" stroke-width="1"/>` +
    `<path d="M${x} ${y}H${x + w}L${x + w - d} ${y + d}H${x + d}V${y + h - d}L${x} ${y + h}Z" fill="#d8d2c5"/>`;
};

/** The niches of a wall (zones.js kind 'niche'). */
WandShape.niches = wall => (wall && Array.isArray(wall.zones) ? wall.zones.filter(z => z.kind === 'niche') : []);

/** The niche a frame hangs in: whole inside one that takes pictures (W2), else null. */
WandShape.nicheOf = (f, wall = state.wall) => WandShape.niches(wall).find(z => z.niche && z.niche.pictures &&
  f.x >= z.x - 0.05 && f.y >= z.y - 0.05 && f.x + f.width <= z.x + z.width + 0.05 && f.y + f.height <= z.y + z.height + 0.05) || null;

/** A new niche on the open wall, selected for its card (zones-ui.js); one undo step. */
WandShape.addNiche = () => addZone('niche');

/** "Gerade" in "Dein Raum": only the slope goes. A niche is a thing of its own there and stays. One undo step, with a way back. */
WandShape.flat = function () {
  if (!state.wall.slope) return false;
  WandShape.set(null);
  if (window.WandImagePool) WandImagePool.showUndoToast('Die Decke ist wieder gerade.', () => undo(), 7000);
  return true;
};

/** "Gerade" in the full app: no slope and no niche; one undo step, with a way back. */
WandShape.straight = function () {
  const n = WandShape.niches(state.wall).length, had = !!state.wall.slope;
  if (!n && !had) return;
  WandZones.underNewCeiling(state.wall, () => { state.wall.slope = null; });
  state.wall.zones = (state.wall.zones || []).filter(z => z.kind !== 'niche');
  saveToHistory();
  refreshUI();
  if (window.WandImagePool) WandImagePool.showUndoToast(n ? (had ? 'Die Wand ist wieder gerade, ohne Nische.' : 'Die Nische ist weg.') : 'Die Wand ist wieder gerade.', () => undo(), 7000);
};

/** Set the slope of the open wall (null = straight); one undo step. A new figure has to fit the wall; one that nobody changed stays as it was measured. */
WandShape.set = function (s) {
  const wall = state.wall, was = wall.slope || {}, to = s ? WandShape.sanitize(s, wall) : null;
  if (to && to.startCm !== was.startCm) to.startCm = Math.min(to.startCm, Math.max(0, wall.width - 10));
  if (to && to.lowCm !== was.lowCm) to.lowCm = Math.min(to.lowCm, Math.max(WandShape.MIN_LOW_CM, wall.height - 1));
  WandZones.underNewCeiling(wall, () => { wall.slope = to; });          // what was measured up to the old one is no longer (zones.js)
  saveToHistory();
  refreshUI();
};

WandShape._render = function () {
  const s = state.wall.slope, u = WandUnits.fieldUnit(), body = document.getElementById('shape-body');
  const field = (id, label, cm) => `<label class="stairs-field"><span>${label}</span><span class="stairs-value"><input ${WandUnits.figureAttrs(cm)} id="${id}"><span>${u}</span></span></label>`;
  const k = WandShape.slope(state.wall);
  body.innerHTML = !s ? '' : `
    <p class="stairs-q" id="shape-side-label">Auf welcher Seite fällt die Decke ab?</p>
    <div class="stairs-seg" role="group" aria-labelledby="shape-side-label">${[['left', 'Links'], ['right', 'Rechts']].map(([v, t]) => `<button type="button" data-shape-side="${v}" aria-pressed="${s.side === v}">${t}</button>`).join('')}</div>
    <div class="stairs-grid">${field('shape-start', 'Schräge beginnt nach', s.startCm)}${field('shape-low', 'Höhe am tiefen Ende', s.lowCm)}</div>
    <p class="stairs-calc" id="shape-angle">Neigung ${Math.round(k.angle)}°<small>gerechnet aus deinen Angaben</small></p>
    <div class="stairs-toggles"><label class="stairs-toggle"><input type="checkbox" id="shape-gable"${s.gable ? ' checked' : ''}> Beide Seiten schräg (Giebel)</label></div>
    <div class="stairs-grid">${field('shape-gap', 'Abstand der Bilder zur Schräge', s.gapCm)}</div>
    <p class="stairs-tips">Beide Masse an der Wand messen, nicht schätzen. Die Schräge beginnt dort, wo die Decke abfällt, gemessen von der hohen Seite.</p>
    <button type="button" class="home-link stairs-remove" id="btn-shape-straight">Wieder gerade</button>`;
};

WandShape._read = function (changed) {
  const s = state.wall.slope, v = (id, now) => { const cm = WandUnits.getInputValueOr(document.getElementById(id), now); return Number.isFinite(cm) ? cm : now; };
  if (WandUnits.sayUnread(document.getElementById(changed))) { WandShape._render(); document.getElementById(changed)?.focus(); return; }      // what counts stands there again
  WandShape.set({ ...s, startCm: v('shape-start', s.startCm), lowCm: v('shape-low', s.lowCm), gapCm: v('shape-gap', s.gapCm), gable: document.getElementById('shape-gable').checked });
  WandShape._render();
  document.getElementById(changed)?.focus();
};

/** Open the sheet (Zuhause: the tab "Decke" of "Dein Raum", and nothing changes yet); a straight wall gets a slope to start from: falling to the right over its right half, down to 60 %. */
WandShape.open = function () {
  if (window.WandRoomPage && window.WandHome && WandHome.on()) { WandRoomPage.enter('decke'); return; }
  if (!state.wall.slope) WandShape.set({ side: 'right', startCm: Math.round(state.wall.width / 2), lowCm: Math.round(state.wall.height * 0.6), gable: false, gapCm: WandShape.GAP_CM });
  WandShape._render();
  document.getElementById('shape-overlay').style.display = 'flex';
  document.querySelector('#shape-body [aria-pressed="true"]')?.focus();
};
WandShape.close = function () { const ov = document.getElementById('shape-overlay'); if (ov) ov.style.display = 'none'; };

(function initShape() {
  const ov = document.createElement('div');
  ov.id = 'shape-overlay'; ov.className = 'print-overlay'; ov.style.display = 'none';
  ov.innerHTML = `<div class="print-content stairs-dialog" role="dialog" aria-labelledby="shape-title"><div class="print-header"><h1 id="shape-title">Dachschräge</h1><button type="button" id="btn-shape-close" class="btn btn-secondary btn-close" aria-label="Fertig" title="Fertig">${WandIcons.svg('close', 18)}</button></div><div id="shape-body"></div></div>`;
  document.body.append(ov);
  document.getElementById('btn-shape-close').addEventListener('click', WandShape.close);
  ov.addEventListener('click', e => {
    if (e.target === ov) return WandShape.close();
    const side = e.target.closest('[data-shape-side]');
    if (side) { WandShape.set({ ...state.wall.slope, side: side.dataset.shapeSide }); WandShape._render(); return document.querySelector(`[data-shape-side="${side.dataset.shapeSide}"]`).focus(); }
    if (e.target.closest('#btn-shape-straight')) { WandShape.set(null); WandShape.close(); }
  });
  ov.addEventListener('change', e => { if (e.target.id && e.target.id.startsWith('shape-')) WandShape._read(e.target.id); });
})();
