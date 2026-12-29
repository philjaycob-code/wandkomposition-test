// ============================================================
// WANDKOMPOSITION — Mark, check, drill: what comes next (mode "Aufhängen", job 22)
// ============================================================
// The order of work at the wall and its five rules, without a screen:
//
//   start   what the pictures hang with; is the furniture where the plan has it (rule 1); how wide the wall is (job 36 e)
//   mark    each hole as a cross on tape. Before its figures: size and hanger known (rule 2), an outlet
//           or "Nicht bohren" confirmed (rule 3), pictures on top of each other named before the first of them. Every cross is measured from both ends of the wall.
//           The first one is checked up to the ceiling, too, and to the right end while nobody measured the wall's width (rule 4),
//           and carries the height of all others.
//   check   every cross measured from the first one (rule 5)
//   drill   and hang
//
// screen() says what is to be shown now, worked out anew from the plan and from
// what is noted on the wall (mounting.js); the actions change one of the two.
// Only what lasts for this visit is kept here: what was answered "Später", the
// chosen item, the rows marked in the check. hang-mode.js draws it.
//
// The first cross carries the height with a spirit level or with a line laser: the laser only changes how a
// height is told (from its line), never the figures. Slopes, stairs and niches: see "How a tape can be held".
// A picture ledge with entered screws gets crosses like a picture, first in the order (stage 5); without them it is
// put up by its own instructions. What stands on it is offered once it hangs.
// ============================================================

window.WandGuide = window.WandGuide || {};

const _wgM = window.WandMounting;
WandGuide.CENTRE_CM = 1;                                   // the furniture's middle counts as the pictures' middle up to here
WandGuide.tol = () => (WandUnits.isImperial() ? 0.635 : 0.5);      // typed figures: 1/4 inch, 0.5 cm
WandGuide._back = null;                                    // the wall whose plan is being changed because of rule 1

const _wgFresh = () => ({ sel: null, view: null, sub: null, sure: null, line: null, lineAsked: false, leveling: null, again: new Set(), over: new Set(), later: { fastener: false, width: false, leveling: false, place: false, items: new Set(), cross: new Set(), check: new Set() }, bad: new Map(), put: [], returned: false });
let G = _wgFresh();
WandGuide.session = () => G;
/** The one way to another step: with every entry into the check the laser line is asked about again. */
function _wgView(view) { if (view === 'check' && G.view !== 'check') G.lineAsked = false; G.view = view; }

/** A new visit: everything answered "Später" is asked again. */
WandGuide.start = function () {
  G = _wgFresh();
  G.returned = WandGuide._back != null && WandGuide._back === (state.activeWallId || '');
  WandGuide._back = null;
};

/** Why the mode does not open on this wall, or null. */
WandGuide.blocked = function (s = state) {
  if (!s.frames.length && !WandLedge.list(s).length) return 'An dieser Wand ist noch kein Bild geplant.';
  if (!WandRail.toScrew(s)) return 'Die Bilder dieser Wand hängen an der Galerieschiene. Dafür braucht es keine einzelnen Löcher. Die Schiene änderst du unter „Messen“.';
  if (s.wall.type === 'staircase' && WandShape.slope(s.wall)) return 'An einer Treppe mit Dachschräge geht die Anleitung noch nicht. Nimm dafür die Masse aus dem Plan.';      // neither the floor nor the wall's end can be reached
  return null;
};

// ---- How a tape can be held --------------------------------
// left, height: a point on the wall, cm from its left end and above its lowest edge.

/** A slope between the point and the 'left' or 'right' end of the wall, at the point's height: no tape gets there. */
WandGuide.slopeInWay = (height, side) => WandShape.ceilingY(state.wall, side === 'left' ? 0 : state.wall.width) > state.wall.height - height + 0.05;
/** Above the steps (or behind them) the floor of the plan is not below the point: { x } of the foot of the stairs, else null. */
WandGuide.foot = function (left) {
  if (state.wall.type !== 'staircase') return null;
  const s = WandStairs.shape(state.wall);
  if (!s) return { x: left };
  const [x1, y1, x2, y2] = s.line, [low, high] = y1 >= y2 ? [x1, x2] : [x2, x1], up = Math.sign(high - low) || 1;
  return (left - low) * up > 0 || Math.max(y1, y2) < state.wall.height - 0.5 ? { x: Math.max(0, Math.min(state.wall.width, low - up * 12)) } : null;
};
/** The niche a point lies in, or null: there the wall is further back. */
WandGuide.niche = (left, height) => WandShape.niches(state.wall).find(z => left > z.x && left < z.x + z.width && state.wall.height - height > z.y && state.wall.height - height < z.y + z.height) || null;

// ---- The items ---------------------------------------------

/** The wall as this mode sees it: with a gallery rail only the ledges and what stands on them (WandRail.toScrew), the other pictures need no hole. */
WandGuide.wall = () => WandRail.toScrew(state) || state;

/** pics: what gets crosses, ledges with entered screws first, then pictures; ledges: those without; plain: pictures without a hole.
 *  no: the number on the wall, as in "Masse". alone: the only ledge, it needs no number. */
WandGuide.items = function () {
  const wall = WandGuide.wall();
  const hook = (_wgM.get(state).fastener || {}).hookCm || 0;
  const no = WandMounting.numbers(), pics = WandList.order().map(f => ({ id: f.id, f, no: no.get(f.id), name: `Bild ${no.get(f.id)}` })).filter(p => wall.frames.includes(p.f)).map(p => ({ ...p, holes: WandHoles.of(p.f, wall, hook, WandGuide.width()) }));
  const ledges = WandLedge.list(state).sort((a, b) => a.y - b.y || a.x - b.x).map((z, i, all) => ({ id: z.id, z, alone: all.length === 1, name: all.length === 1 ? 'Leiste' : `Leiste ${i + 1}`, holes: WandHoles.ofLedge(z, state, WandGuide.width()) }));
  return { pics: [...ledges, ...pics].filter(_wgCross), plain: pics.filter(p => p.holes.none), ledges: ledges.filter(p => !_wgCross(p)), all: [...ledges, ...pics] };
};
const _wgItem = id => WandGuide.items().all.find(p => p.id === id) || null;
const _wgOf = p => p.f || p.z;
const _wgCross = p => (p.z ? p.holes.holes.length > 0 : !p.holes.none);
/** 'open' | 'marked' | 'checked' | 'hung' | 'putOff'; what has no cross is only open or hung. */
WandGuide.stateOf = p => (_wgCross(p) ? _wgM.status(_wgOf(p)).state : _wgM.get(state).hung[p.id] ? 'hung' : 'open');

const _wgOpen = p => WandGuide.stateOf(p) === 'open' && !G.later.items.has(p.id);
const _wgReady = p => { const q = WandGuide.stateOf(p); return q === 'checked' || (q === 'marked' && G.later.check.has(p.id)); };
const _wgUnchecked = p => WandGuide.stateOf(p) === 'marked' && !G.later.check.has(p.id);

/** The first that fits, going on from the chosen one in the order of the wall. */
function _wgAfter(list, fits) {
  const i = list.findIndex(p => p.id === G.sel);
  return [...list.slice(i + 1), ...list.slice(0, i + 1)].find(fits) || null;
}
/** A picture can stand on a ledge only when that hangs. */
const _wgStands = p => { const z = p.holes.none === 'standing' && WandLedge.under(p.f, state); return !z || !!_wgM.get(state).hung[z.id]; };
const _wgToHang = it => _wgAfter(it.ledges, _wgOpen) || _wgAfter(it.pics, _wgReady) || _wgAfter(it.plain, p => _wgOpen(p) && _wgStands(p));

/** Where "Weiter" leads: the next open picture, the check, the drill, the end. */
function _wgGo() {
  const it = WandGuide.items(), open = _wgAfter(it.pics, _wgOpen);
  G.sub = null; G.sure = null;
  if (open) { _wgView('mark'); G.sel = open.id; return; }
  if (it.pics.some(_wgUnchecked)) { _wgView('check'); G.sel = null; return; }
  const next = _wgToHang(it);
  _wgView(next ? 'drill' : 'end'); G.sel = next ? next.id : null;
}

/** What everything is measured from: { item, kind, left, height (above the floor) } or null. */
WandGuide.reference = function () {
  const r = _wgM.reference(), item = r && _wgItem(r.id), m = _wgM.get(state);
  if (!item) return null;
  if (r.kind === 'hung') return { item, kind: 'hung', left: m.hung[r.id].left, height: m.hung[r.id].top };
  const h = m.marks[r.id].holes[0];
  return { item, kind: 'cross', left: h.left, height: h.floor };
};

// ---- Spirit level or laser ----------------------------------

/** 'level' | 'laser' | null: the answer of this visit, else the one kept on the device. */
WandGuide.leveling = () => G.leveling || _wgM.leveling() || null;
const _wgLaser = () => WandGuide.leveling() === 'laser';
/** Does the laser line stand at what everything is measured from now? Set at another cross, or that cross elsewhere: no. */
function _wgLineFits() {
  const r = WandGuide.reference(), l = G.line, near = (a, b) => Math.abs(a - b) < 0.05;
  return !!(r && l) && l.id === r.item.id && l.kind === r.kind && near(l.left, r.left) && near(l.height, r.height);
}

// ---- How wide the wall is (job 36 e) ------------------------
// Every cross gets a figure from both ends, so somebody has to have measured the wall once. Who confirmed the width before is not
// asked. A different one is offered to the plan; "So lassen" leaves the plan alone, and the figures from the right are told from the
// wall as it was measured: two figures that do not meet would send somebody to a wrong hole. That measure is a fact about the wall, so it
// is kept with the crosses (mounting.js) from the moment it is typed: also when somebody leaves before the answer, for the next visit and through
// an undo. The question comes again then, with both widths.

/** cm: as measured, where the plan was left with another width, else as in the plan. */
WandGuide.width = () => _wgM.otherWidth() ?? state.wall.width;
const _wgWide = () => WandReady.widthSure(state) || _wgM.otherWidth() != null;
const _wgWidthDue = it => !WandReady.widthSure(state) && !G.later.width && it.pics.some(_wgOpen);
/** The offer to take the measured width over. */
function _wgDiff(cm, more) { return { kind: 'widthDiff', measured: cm, by: cm - state.wall.width, ...more, ..._wgWould(cm) }; }
/** What another width does to the plan, before it does. moved: whom a rule moves, ledges measured from the right and what stands on them (on); things: furniture and the like
 *  measured from there; rule: 'fixed' | 'soft' | null, what moves the others; out: who would not be whole on the wall; besides: furniture and pictures of other ideas that would not, as a sentence. */
function _wgWould(width) {
  const at = wouldHangAt(width), all = WandGuide.items().all, goes = q => Math.abs(at.get(q.id).x - q.x) > 0.05, moved = all.filter(p => goes(_wgOf(p)));
  const on = moved.filter(p => { const z = p.f && WandLedge.under(p.f, state); return !!z && goes(z); }), ids = moved.filter(p => p.f && !on.includes(p)).map(p => p.id);
  const rules = state.constraints.filter(c => c.enabled !== false && WandRules.referencesAny(c, new Set(ids))), rule = !ids.length || !rules.length ? null : rules.some(c => c.priority <= 2) ? 'fixed' : 'soft';
  return { moved, on, rule, things: WandZones.list(state).filter(z => !WandLedge.is(z) && goes(z)), out: _wgOut(all, p => ({ ..._wgOf(p), ...at.get(p.id) }), width), besides: WandReady.besidesAt(width, z => ({ ...z, ...at.get(z.id) })) };
}
/** Items not whole on a wall that wide: as WandChecks.outside, each with its item. Those that hang already last. */
function _wgOut(all, put, width) {
  const hits = all.flatMap(p => WandChecks.outside([put(p)], { ...state.wall, width }, ['slope']).map(h => ({ ...h, p, up: WandGuide.stateOf(p) === 'hung', unknown: _wgM.placeUnknown(p) })));
  return [...hits.filter(h => !h.up), ...hits.filter(h => h.up)];
}
WandGuide.widthOk = () => { setWallSize(state.wall.width, state.wall.height, true); G.sub = null; };
WandGuide.widthLater = () => { G.later.width = true; G.sub = null; };
WandGuide.widthForm = () => { const { item, meet } = G.sub || {}; G.sub = { kind: 'widthForm', ...(meet ? { item, meet } : {}) }; };
/** "Sie treffen sich nicht": the figures from both ends at one cross. */
WandGuide.meetNot = id => { G.sub = { kind: 'widthForm', item: _wgItem(id), meet: true }; };
WandGuide.widthMeasured = function (cm) {
  const by = cm - state.wall.width, { item, meet } = G.sub || {};
  if (Math.abs(by) <= WandGuide.tol() + 1e-6) { if (_wgM.get(state).width != null) _wgM.setWidth(state.wall.width); WandGuide.widthOk();      // measured again: the older measure is over, also for an undo
    if (meet) G.sub = { kind: 'widthSame', item, by }; return; }
  _wgM.setWidth(cm);
  G.sub = _wgDiff(cm, meet ? { item, meet } : {});
};
/** "So lassen" */
WandGuide.widthKeep = () => { G.later.width = true; G.sub = null; };
/** "Übernehmen": one undo step in the plan. The crosses stay, they are measured from the left. What it did to the rest is said next. */
WandGuide.widthTake = function () {
  const { measured } = G.sub, was = new Map(WandGuide.items().all.map(p => [p.id, _wgOf(p).x])), r = _wgM.reference(), k = r && r.kind === 'cross' && _wgM.get(state).marks[r.id].crossChecked;
  if (!setWallSize(measured, state.wall.height, true)) { WandGuide.widthKeep(); return; }
  G.later.width = false; G.sub = null;
  if (k && k !== 'ok' && k.right != null) {      // that difference is in the plan now; another height stays noted
    const up = (WandGuide.crossFigures() || {}).ceiling;
    _wgM.crossCheck(r.id, k.ceiling == null || up == null || Math.abs(k.ceiling - up) <= WandGuide.tol() + 1e-6 ? 'ok' : { right: null, ceiling: k.ceiling });
  }
  const all = WandGuide.items().all, moved = all.filter(p => Math.abs(_wgOf(p).x - was.get(p.id)) > 0.05), out = _wgOut(all, _wgOf, measured);
  const says = [setWallSize.said, (applyAndCommit.said || {}).text, WandReady.besidesAt(measured)].filter(Boolean), rules = WandConflicts.current(state).length > 0;
  if (moved.length || out.length || says.length || rules) G.sub = { kind: 'widthDone', moved, out, says, rules, item: (out[0] || {}).p || moved[0] || null };
};

// ---- Rule 1: is the furniture where the plan has it ---------

const _WG_NOT = ['pflanze', 'stehlampe', 'wandlampe', 'tv', 'bilderleiste'];
/** { mid, z, d }: the middle of all pictures, the widest furniture below them, and how far its middle is to the right of it. */
WandGuide.place = function () {
  if (!WandGuide.wall().frames.length) return { mid: null, z: null, d: null };         // only a ledge: nothing to centre
  const F = state.frames, L = Math.min(...F.map(f => f.x)), R = Math.max(...F.map(f => f.x + f.width));
  const y = (Math.min(...F.map(f => f.y)) + Math.max(...F.map(f => f.y + f.height))) / 2, mid = (L + R) / 2;
  const z = WandZones.list(state).filter(q => q.kind === 'furniture' && !_WG_NOT.includes(q.furniture && q.furniture.model) && q.x < R && q.x + q.width > L && q.y > y).sort((a, b) => b.width - a.width)[0] || null;
  return { mid, z, d: z ? z.x + z.width / 2 - mid : null };
};
/** How far the furniture really stands to the right of the plan; null: not measured or as planned. */
function _wgShift() {
  const a = _wgM.get(state).answers, z = a && a.zoneId && WandZones.list(state).find(q => q.id === a.zoneId);
  if (!z) return null;
  const d = (a.measured.left + a.measured.right) / 2 - (z.x + z.width / 2);
  return Math.abs(d) <= WandGuide.tol() + 1e-6 ? null : { z, d };
}
function _wgPlace() {
  if (G.later.place || !WandGuide.wall().frames.length) return null;
  const { z, d } = WandGuide.place(), a = _wgM.get(state).answers;
  if (z && Math.abs(d) > WandGuide.CENTRE_CM) return G.returned ? { kind: 'off', z, d: -d } : null;
  if (z) return a && a.zoneId === z.id ? null : { kind: 'place', z };
  return a === 'none' || a === 'other' || state.wall.type === 'staircase' ? null : { kind: 'nothing' };      // below them are the stairs
}

/** What was skipped or differs: { id, ... }; the screen says it and leads back to the question. */
WandGuide.notes = function () {
  const out = [], m = _wgM.get(state), shift = _wgShift(), r = WandGuide.reference(), p = WandGuide.place();
  if (G.later.place && _wgWithoutLater()) out.push({ id: 'place', what: 'later', z: p.z });
  if (shift) out.push({ id: 'place', what: 'shift', ...shift });
  if (_wgM.otherWidth() != null) out.push({ id: 'width', what: 'width', by: _wgM.otherWidth() - state.wall.width });
  else if (G.later.width && !_wgWide()) out.push({ id: 'width', what: 'later' });
  if (m.answers === 'other' && !p.z) out.push({ id: 'place', what: 'missing' });
  const k = r && r.kind === 'cross' && m.marks[r.item.id].crossChecked;
  if (r && r.kind === 'cross' && !k && G.later.cross.has(r.item.id)) out.push({ id: 'cross', what: 'later', item: r.item });
  const plan = k && k !== 'ok' && WandGuide.crossFigures(true), off = (a, b) => a != null && b != null && Math.abs(a - b) > WandGuide.tol();
  if (plan && !(_wgWide() && !off(k.ceiling, plan.ceiling))) out.push({ id: 'cross', what: 'room', item: r.item, ...k, plan });      // the width has its own note, or is in the plan now
  return out;
};
function _wgWithoutLater() { G.later.place = false; const q = _wgPlace(); G.later.place = true; return q; }
WandGuide.reopen = function (id) {
  G.sub = null;
  const shift = id === 'place' && _wgShift();
  if (shift) G.sub = { kind: 'shift', ...shift };                 // what was measured stays until it is measured again (KW-4)
  else if (id === 'place') { G.later.place = false; _wgM.answer(null); }
  else if (id === 'width') { G.later.width = false; G.sub = _wgM.otherWidth() == null ? { kind: 'width' } : _wgDiff(_wgM.otherWidth(), { again: true }); }
  else { const r = WandGuide.reference(); if (r) { G.later.cross.delete(r.item.id); _wgM.crossCheck(r.item.id, null); _wgView('mark'); } }
};

// ---- Rule 4: the first cross from the other side ------------

/** From the first cross to the right end of the wall and to the ceiling; null where a slope is in the way or, on stairs, no height of the ceiling is known.
 *  right: only while nobody measured the wall's width, else the cross itself was measured from there.
 *  plan: what the plan has, also where the measured width leaves it open how far up the slope is there; for what is compared with the plan. */
WandGuide.crossFigures = function (plan = false) {
  const r = WandGuide.reference();
  return r && { right: _wgWide() || WandGuide.slopeInWay(r.height, 'right') ? null : state.wall.width - r.left, ceiling: state.wall.type === 'staircase' || (!plan && WandShape.ceilingUnsure(_wgM.asMeasured(state).wall, r.left)) ? null : state.wall.height - r.height - WandShape.ceilingY(state.wall, r.left) };
};
/** Not in a niche: its own sides are in the way. */
const _wgCrossDue = () => { const r = WandGuide.reference(), f = WandGuide.crossFigures(); return !!r && (f.right != null || f.ceiling != null) && r.kind === 'cross' && !WandGuide.niche(r.left, r.height) && !_wgM.get(state).marks[r.item.id].crossChecked && !G.later.cross.has(r.item.id); };

// ---- Pictures on top of each other --------------------------
// The plan may have it so. It is said once in a visit, before the first of them; "Trotzdem aufhängen" goes on.

const _wgPair = (a, b) => [a.id, b.id].sort().join('|');
/** The pictures that lie on this one or under it in the plan and were not confirmed in this visit. */
const _wgOver = (p, all) => (p.f ? all.filter(q => q.f && q.id !== p.id && !G.over.has(_wgPair(p, q)) && _overlapDepth(p.f, q.f) > WandChecks.DEFAULT_TOLERANCE_CM) : []);
/** Confirmed: every two of the named ones that lie on each other, not only those with this picture. The sentence spoke of the whole pile. */
WandGuide.overOk = function (id) { const { all } = WandGuide.items(), p = all.find(q => q.id === id), named = [p, ..._wgOver(p, all)]; for (const q of named) for (const r of _wgOver(q, named)) G.over.add(_wgPair(q, r)); };
/** Furniture nearer to this picture than its distance: only said. */
const _wgNear = p => (p.f ? WandChecks.nearFurniture([p.f], WandZones.list(_wgM.asMeasured(state))) : []);

// ---- What is to be shown -----------------------------------

/** The step of the three at the top: 0 mark, 1 check, 2 drill. */
WandGuide.step = () => (G.view === 'check' ? 1 : G.view === 'drill' || G.view === 'end' ? 2 : 0);

/** Which of the three parts can be opened now: marking while a cross is missing, the check with crosses that were not checked, the drill with one that was. None while a question is open. */
WandGuide.tabs = function () {
  const it = WandGuide.items(), s = WandGuide.screen();
  if (G.sub || ['fastener', 'leveling', 'place', 'width'].includes(s.kind)) return [false, false, false];
  return [it.pics.some(_wgOpen), it.pics.some(_wgUnchecked), !!_wgToHang(it)];
};
WandGuide.toTab = function (i) {
  if (!WandGuide.tabs()[i]) return;
  if (i === 0) WandGuide.markOn(); else if (i === 1) WandGuide.checkNow(); else { G.bad.clear(); WandGuide.hangOn(); }
};

WandGuide.screen = function () {
  const it = WandGuide.items(), m = _wgM.get(state), hung = it.all.filter(p => WandGuide.stateOf(p) === 'hung').length;
  const todo = it.pics.some(p => WandGuide.stateOf(p) !== 'hung');
  if (G.sub) return { ...G.sub, hung };
  if (it.pics.some(p => p.f && WandGuide.stateOf(p) !== 'hung') && !m.fastener && !G.later.fastener) return { kind: 'fastener', later: !!_wgPlace() };
  if (!WandGuide.leveling() && !G.later.leveling && it.pics.filter(p => WandGuide.stateOf(p) === 'open').length > 1) return { kind: 'leveling', hung };
  const place = todo || it.plain.some(_wgOpen) || it.ledges.some(_wgOpen) ? _wgPlace() : null;
  if (place) return { ...place, hung };
  if (_wgWidthDue(it)) { if (_wgM.otherWidth() == null) return { kind: 'width', hung }; G.sub = _wgDiff(_wgM.otherWidth(), { again: true }); return { ...G.sub, hung }; }
  if (!G.view) _wgGo();
  let item = G.sel && _wgItem(G.sel);
  if (G.view === 'mark' && (!item || !_wgCross(item))) { _wgGo(); item = G.sel && _wgItem(G.sel); }
  if (G.view === 'mark') {
    const st = _wgM.status(_wgOf(item));
    if (st.state === 'hung' || st.state === 'putOff') return { kind: st.state, item, changed: st.changed };
    if (_wgCrossDue()) return { kind: 'cross', item: WandGuide.reference().item, ...WandGuide.crossFigures() };
    if (st.state !== 'open') { _wgGo(); return WandGuide.screen(); }
    const h = item.holes, over = _wgOver(item, it.all);
    if (over.length) return { kind: 'over', item, others: over, already: true, later: true };
    if (h.open === 'size') return { kind: 'size', item };
    if (h.open) return { kind: 'hanger', item, how: h.open, points: getFrameDrillMounts(item.f).length, ask: ['again', 'copy'].includes(h.open) && G.measure !== item.id, side: WandNail.side(item.f) != null && G.middle !== item.id };
    if (item.f && !m.fastener) return { kind: 'fastener', later: false };      // a ledge has its own screws
    const danger = h.holes.flatMap(q => q.findings).filter(q => q.level === 'danger' || q.reason === 'outside');      // a picture that sticks out over the end is asked about once, too
    if (danger.length && (G.sure !== item.id || WandHoles.noWall(danger))) return { kind: 'danger', item, findings: danger };
    const ref = WandGuide.reference(), line = _wgLaser() && _wgLineFits();
    if (ref && _wgLaser() && !line) return { kind: 'line', item: ref.item, ref };
    return { kind: 'figures', item, near: _wgNear(item), holes: h.holes, ref, line, changed: st.changed || (G.again.has(item.id) ? 'again' : false), warnings: h.holes.flatMap(q => q.findings),      // the danger that was answered with "Masse zeigen" stays on the screen, too
      plumb: it.pics.find(p => p !== item && ['marked', 'checked'].includes(WandGuide.stateOf(p)) && Math.abs(m.marks[p.id].holes[0].left - h.holes[0].left) < 0.05) || null };
  }
  if (G.view === 'check') {
    if (!it.pics.some(_wgUnchecked)) { _wgGo(); return WandGuide.screen(); }
    if (_wgCrossDue()) return { kind: 'cross', item: WandGuide.reference().item, ...WandGuide.crossFigures() };
    if (_wgLaser() && _wgLineFits() && !G.lineAsked) return { kind: 'lineStill', ref: WandGuide.reference() };
    return { kind: 'check', ref: WandGuide.reference(), rows: _wgRows(it), bad: G.bad, more: it.pics.some(_wgOpen) };
  }
  if (G.view === 'drill') {
    if (!item || !(_wgCross(item) ? _wgReady(item) : _wgOpen(item))) { WandGuide.hangOn(); return WandGuide.screen(); }
    const high = !_wgCross(item) && (WandHoles.slope(_wgOf(item), state) || (o => (o && (G.sure !== item.id || WandHoles.noWall([o])) ? o : null))(WandHoles.outside(_wgOf(item), state, WandGuide.width())));      // without a cross as well: a ledge put up by its own instructions, a picture that only its edge counts for
    if (high) return { kind: 'danger', item, findings: [high] };
    if (item.z && !_wgCross(item)) return { kind: 'ledge', item, ref: WandGuide.reference() };
    const over = _wgOver(item, it.all);
    if (over.length) return { kind: 'over', item, others: over, later: _wgOpen(item) };      // with a checked cross there is nothing left to put off
    return item.holes.none ? { kind: 'plain', item, near: _wgNear(item), how: item.holes.none, ref: WandGuide.reference(), on: it.all.find(p => p.z && p.z === WandLedge.under(item.f, state)) || null } : { kind: 'drill', item, holes: item.holes.holes, unchecked: WandGuide.stateOf(item) === 'marked' };
  }
  const off = it.pics.filter(p => WandGuide.stateOf(p) === 'putOff'), open = it.all.filter(p => !['hung', 'putOff'].includes(WandGuide.stateOf(p)));
  const moved = it.all.filter(p => WandGuide.stateOf(p) === 'hung' && _wgM.status(_wgOf(p)).changed);      // it hangs, but the plan has it elsewhere since
  return { kind: 'end', open, off, moved, hung, crosses: moved.every(_wgCross) };      // crosses: something to mark again for each of them
};

/** The crosses to check: the reference first when it is one, then the others. */
function _wgRows(it) {
  const r = WandGuide.reference(), m = _wgM.get(state), first = r && r.kind === 'cross' ? [r.item] : [];
  return [...first, ...it.pics.filter(p => _wgUnchecked(p) && !(first[0] && first[0].id === p.id))]
    .map(p => ({ item: p, holes: m.marks[p.id].holes, ref: first[0] ? first[0].id === p.id : false }));
}

// ---- Actions -----------------------------------------------

WandGuide.fastener = (kind, hookCm) => { G.sub = null; return _wgM.setFastener(kind, hookCm); };
WandGuide.fastenerAgain = () => { G.sub = { kind: 'fastener', again: true }; };
WandGuide.askHook = () => { G.sub = { kind: 'hook' }; };
WandGuide.fastenerLater = () => { G.later.fastener = true; };
WandGuide.cancel = () => { G.sub = null; };

/** Kept on the device; where that is not possible it holds for this visit. No cross reopens. */
WandGuide.setLeveling = function (kind) { _wgM.setLeveling(kind); G.leveling = kind; G.sub = null; if (kind === 'level') G.line = null; };
WandGuide.levelingAgain = () => { G.sub = { kind: 'leveling', again: true }; };
WandGuide.levelingLater = () => { G.later.leveling = true; };
/** "Linie steht" */
WandGuide.lineSet = function () { const r = WandGuide.reference(); G.line = { id: r.item.id, kind: r.kind, left: r.left, height: r.height }; G.sub = null; if (G.view === 'check') G.lineAsked = true; };
/** The spirit level after all, for this visit only. */
WandGuide.lineByLevel = () => { G.leveling = 'level'; G.line = null; G.sub = null; };
WandGuide.lineOk = () => { G.lineAsked = true; if (G.sub && G.sub.kind === 'lineStill') G.sub = null; };
WandGuide.lineAgain = () => { const r = WandGuide.reference(); G.sub = { kind: 'line', item: r.item, ref: r }; };

WandGuide.placeOk = () => { const { z } = WandGuide.place(); _wgM.answer({ zoneId: z.id, measured: { left: z.x, right: z.x + z.width } }); G.returned = false; };
WandGuide.placeLater = () => { G.later.place = true; G.returned = false; };
WandGuide.placeNothing = () => _wgM.answer('none');
WandGuide.placeOther = () => { _wgM.answer('other'); G.sub = { kind: 'missing' }; };
WandGuide.placeForm = () => { G.sub = { kind: 'placeForm', z: (G.sub && G.sub.z) || WandGuide.place().z }; };
WandGuide.placeMeasured = function (left, right) {
  _wgM.answer({ zoneId: G.sub.z.id, measured: { left, right } });
  const shift = _wgShift();
  G.sub = shift ? { kind: 'shift', ...shift } : null;
};
WandGuide.goOn = () => { G.sub = null; G.returned = false; };
/** Leaving for the planner because of rule 1: on return the pictures are compared with the furniture. */
WandGuide.leaveForPlace = () => { WandGuide._back = state.activeWallId || ''; };

WandGuide.sizeOk = f => WandHang.confirm([f]);
/** Hangers measured at the picture: [{ x, y }] cm from its left and upper edge; one in the middle has no x. One undo step. */
WandGuide.hangers = function (f, pts) {
  if (WandHardware.above(f)) return WandNail.measure(f, pts[0].y);
  if (!pts.every(p => p.y > 0 && p.y < f.height && (p.x == null || (p.x > 0 && p.x < f.width)))) return false;
  if (pts.length === 1) return WandNail.measure(f, pts[0].y, pts[0].x);
  f.mounts = pts.map(p => ({ x: p.x, y: p.y }));
  f.hardware = { type: 'custom-points', dropCm: null, insetCm: null, measured: true, measuredUnderLoad: false };
  saveToHistory(); refreshUI();
  return true;
};
WandGuide.hangerStill = f => WandNail.still(f);
WandGuide.hangerNew = id => { G.measure = id; };
WandGuide.hangerMiddle = id => { G.middle = id; };
WandGuide.showAnyway = id => { G.sure = id; };
WandGuide.later = function (id) { G.later.items.add(id); _wgGo(); };

/** "Angezeichnet": the cross is there; the first one stays on the screen for rule 4. */
WandGuide.marked = function (id) {
  const p = _wgItem(id);
  if (!p || !_wgM.mark(_wgOf(p))) return false;
  if (G.line && G.line.id === id) G.line = null;                       // the same figures, but a new cross on the wall
  G.again.delete(id); G.later.check.delete(id); G.sel = id;
  if (!_wgCrossDue()) _wgGo();
  return true;
};
WandGuide.remark = function (id) { if (!_wgM.takeBack(id)) _wgM.unmark(id); G.again.add(id); G.later.items.delete(id); G.later.check.delete(id); _wgView('mark'); G.sel = id; G.sure = null; };

WandGuide.crossOk = () => { if (WandGuide.crossFigures().right != null) WandGuide.widthOk();      // left and right together are the wall
  _wgM.crossCheck(WandGuide.reference().item.id, 'ok'); _wgAfterCross(); };
WandGuide.crossLater = () => { G.later.cross.add(WandGuide.reference().item.id); _wgAfterCross(); };
WandGuide.crossForm = () => { G.sub = { kind: 'crossForm', item: WandGuide.reference().item, ...WandGuide.crossFigures() }; };
WandGuide.crossMeasured = function (right, ceiling) {
  const p = WandGuide.crossFigures(), t = WandGuide.tol() + 1e-6, r = WandGuide.reference();
  const diffs = [['right', right, p.right], ['ceiling', ceiling, p.ceiling]].filter(([, a, b]) => a != null && b != null && Math.abs(a - b) > t).map(([k, a, b]) => [k, a - b]);
  if (!diffs.length) { WandGuide.crossOk(); return; }
  G.sub = { kind: 'crossDiff', item: r.item, left: r.left, floor: r.height, diffs, at: 0, measured: { right, ceiling } };
};
/** "Kreuz sitzt richtig": the room differs from the plan; asked for each of the two figures. */
WandGuide.crossRight = function () {
  if (G.sub.at + 1 < G.sub.diffs.length) { G.sub = { ...G.sub, at: G.sub.at + 1 }; return; }
  const { item, left, measured, diffs } = G.sub, wide = diffs.some(q => q[0] === 'right') && left + measured.right;
  if (!wide && measured.right != null) WandGuide.widthOk();
  _wgM.crossCheck(item.id, measured); _wgAfterCross();
  if (wide && !wallSizeProblem(wide, state.wall.height)) WandGuide.widthMeasured(wide);      // the cross is right, so the wall is that wide: shall the plan have it?
};
/** "Kreuz versetzt": it is asked again, the others have to be checked again. */
WandGuide.crossMoved = function () { const id = WandGuide.reference().item.id; G.line = null; _wgM.moved(id); G.later.cross.delete(id); G.later.check.clear(); G.bad.clear(); G.sub = null; if (G.view !== 'check') { _wgView('mark'); G.sel = id; } };
/** On: back to the open picture it came in front of, else the next one. */
function _wgAfterCross() { G.sub = null; const p = G.view === 'mark' && G.sel && _wgItem(G.sel); if (G.view !== 'check' && !(p && _wgOpen(p))) _wgGo(); }

/** A row of the check: 'wrong' | 'stop' ("Hier nicht bohren") | null. */
WandGuide.row = (id, what) => { if (what) G.bad.set(id, what); else G.bad.delete(id); };
WandGuide.checkNow = () => { _wgView('check'); G.sel = null; G.sub = null; };
WandGuide.checkLater = function () { for (const p of WandGuide.items().pics) if (WandGuide.stateOf(p) === 'marked') G.later.check.add(p.id); G.bad.clear(); WandGuide.hangOn(); };
WandGuide.markOn = () => { G.sub = null; G.bad.clear(); const p = _wgAfter(WandGuide.items().pics, _wgOpen); if (p) { _wgView('mark'); G.sel = p.id; G.sure = null; } else _wgGo(); };

WandGuide.checked = function () {
  const r = WandGuide.reference(), rows = _wgRows(WandGuide.items()), ids = what => rows.filter(q => G.bad.get(q.item.id) === what).map(q => q.item.id);
  const stop = ids('stop'), wrong = ids('wrong'), others = rows.filter(q => !q.ref), half = others.length > 0 && wrong.filter(id => id !== r.item.id).length >= others.length / 2;
  const refStays = r.kind === 'cross' && !stop.includes(r.item.id), passed = r.kind === 'cross' && !!_wgM.get(state).marks[r.item.id].crossChecked;
  G.put = stop.map(id => _wgItem(id).name);
  for (const id of stop) { _wgM.putOff(_wgOf(_wgItem(id))); G.bad.delete(id); }
  const rest = { wrong, ok: rows.map(q => q.item.id).filter(id => !wrong.includes(id) && !stop.includes(id)) };
  if (refStays && (wrong.includes(r.item.id) || (half && !passed))) { G.sub = { kind: 'again', item: r.item, left: r.left, floor: r.height, rest }; return; }
  if (r.kind === 'hung' && half) { G.sub = { kind: 'hungRight', item: r.item, rest }; return; }
  _wgSettle(rest);
};
/** The wrong ones are open again, the rest is checked. */
function _wgSettle({ wrong, ok }) {
  G.sub = null; G.bad.clear();
  _wgM.check(ok);
  for (const id of wrong) { _wgM.unmark(id); G.again.add(id); }
  if (!wrong.length) { WandGuide.hangOn(); return; }
  _wgView('mark'); G.sel = wrong[0]; G.sure = null;
  if (_wgLaser() && _wgLineFits()) G.sub = { kind: 'lineStill', ref: WandGuide.reference() };      // a line that moved would put the new cross just as wrong
}
/** The reference was measured again and is right: that is rule 4, too. */
WandGuide.againOk = function () { const { item, rest } = G.sub; _wgM.crossCheck(item.id, 'ok'); _wgSettle({ wrong: rest.wrong.filter(id => id !== item.id), ok: [...new Set([...rest.ok, item.id])] }); };
/** Hole 1 is right, another hole of the reference was wrong and is marked anew: that item is checked once more, before anything is drilled. */
WandGuide.againOther = function () {
  const { item, rest } = G.sub;
  _wgM.crossCheck(item.id, 'ok');
  _wgSettle({ wrong: rest.wrong.filter(id => id !== item.id), ok: rest.ok.filter(id => id !== item.id) });
  _wgM.check([item.id], false);
  if (G.view === 'drill' || G.view === 'end') { _wgView('check'); G.sel = null; }
};
WandGuide.hungYes = () => _wgSettle(G.sub.rest);
WandGuide.hungNo = function () { _wgM.hangsElsewhere(G.sub.item.id); _wgM.check(Object.keys(_wgM.get(state).marks), false); G.sub = null; G.bad.clear(); G.later.check.clear(); _wgView('check'); G.sel = null; };

/** To the next thing that can be hung; without one, back to what is open. */
WandGuide.hangOn = function () { const p = _wgToHang(WandGuide.items()); G.sub = null; if (p) { _wgView('drill'); G.sel = p.id; } else _wgGo(); };
/** "Hängt": it had a cross, so others are measured from it; what had none was put up by its edge, where the plan has it. */
WandGuide.hung = function (id) { const p = _wgItem(id); _wgM.hang(_wgOf(p), _wgCross(p) || 'edge'); WandGuide.hangOn(); };
WandGuide.askAlready = id => { G.sub = { kind: 'already', item: _wgItem(id) }; };
/** "Hängt schon": exactly as planned, or somewhere else. */
WandGuide.already = function (asPlanned) { const { item } = G.sub; G.sub = null; _wgM.unmark(item.id); _wgM.hang(_wgOf(item), asPlanned); _wgGo(); };
WandGuide.unhang = function (id) { _wgM.unhang(id); WandGuide.pick(id); };
WandGuide.next = () => _wgGo();
/** From the end: everything answered "Später" is taken back. */
WandGuide.all = function () { G.later.items.clear(); G.later.check.clear(); _wgGo(); };

/** A tap on the wall opens the step the item is at. */
WandGuide.pick = function (id) {
  const p = _wgItem(id);
  if (!p || G.sub) return false;
  const st = WandGuide.stateOf(p), cross = _wgCross(p);
  if (!cross && st === 'hung') { G.sub = { kind: 'hung', item: p, changed: _wgM.status(_wgOf(p)).changed }; return true; }
  G.later.items.delete(id); G.sure = null;
  _wgView(!cross || _wgReady(p) ? 'drill' : st === 'marked' ? 'check' : 'mark');
  G.sel = G.view === 'check' ? null : id;
  return true;
};
