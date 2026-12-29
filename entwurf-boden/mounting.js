// ============================================================
// WANDKOMPOSITION — What is marked, checked and hangs (mode "Aufhängen", job 22)
// ============================================================
// The mode lets people mark every hole with tape, check the crosses, then
// drill and hang. What they have done is a fact about the real wall, so it is
// kept on the wall (wall.mounting), not on the picture: ideas copy the
// pictures, the wall exists once. And it notes figures, not a yes: the plan is
// compared with them. A cross that no longer fits is open again, and fits
// again when the change is taken back. Nothing has to be reset anywhere.
//
// The planner's undo never touches it (owner): app.js and room-ui.js leave it
// out of the snapshots and keep the present one on a restore. Because a
// snapshot does not change, saveToHistory() sees nothing either: every change
// here says itself that the project is unsaved.
//
//   wall.mounting = null | {
//     fastener: null | { kind: 'nail'|'screw'|'hook', hookCm },
//     marks:  { [id]: { at, holes: [{ left, floor }], hookCm, crossChecked, checked } },
//     putOff: { [id]: { at, holes } },          "Hier nicht bohren"
//     hung:   { [id]: { at, left, top } },
//     answers: null | 'none' | 'other' | { zoneId, measured: { left, right } },
//     width?:  cm                               how wide the wall was measured; it counts while the plan has another width (otherWidth)
//     widthAt?: text                            when that was, the name of this one measure: wall.widthAnswer names it once somebody confirmed or typed
//                                               the plan's width after it (setWallSize). That answer is about the plan, so it belongs to the wall and to the undo steps
//   }
//
// id: a picture or a picture ledge. cm from the left and above the floor.
// holes: where the NAIL goes in, for a picture with a hook that much above the
// hanger; ledge screws as they are. top: height of the upper edge above the
// floor; left and top are both null for what had no cross.
// plan: where the plan had it then, only noted beside left: null: what had no
// cross is told by it that the plan has moved it since (HM-3), but nothing is
// measured from it. elsewhere: true with it: somebody said that it hangs
// somewhere else. Without plan (saved before 2026-12-28) nobody knows which.
// crossChecked: null | 'ok' | { right, ceiling } as measured (one may be null).
// ============================================================

window.WandMounting = window.WandMounting || {};

WandMounting.TOL_CM = 0.05;
WandMounting.MAX_HOLES = 50;                       // a ledge may have as many screws (furniture.js)
WandMounting.MAX_HOOK_CM = 20;
WandMounting.FASTENERS = { nail: 'Nagel', screw: 'Schraube', hook: 'Bilderhaken' };

const _wmNum = (v, lo = -5000, hi = 10000) => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : null);
const _wmNear = (a, b) => Math.abs(a - b) <= WandMounting.TOL_CM + 1e-9;
const _wmSame = (a, b) => a.length === b.length && a.every((p, i) => _wmNear(p.left, b[i].left) && _wmNear(p.floor, b[i].floor));
const _wmAt = v => (typeof v === 'string' && Number.isFinite(Date.parse(v)) ? v : null);
const _wmObj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const _wmEmpty = () => ({ fastener: null, marks: {}, putOff: {}, hung: {}, answers: null });

// ---- Saved data --------------------------------------------

function _wmFastener(v) {
  if (!v || !Object.hasOwn(WandMounting.FASTENERS, v.kind)) return null;
  if (v.kind !== 'hook') return { kind: v.kind, hookCm: 0 };
  const hookCm = _wmNum(v.hookCm, 0, WandMounting.MAX_HOOK_CM);
  return hookCm == null ? null : { kind: 'hook', hookCm };          // a hook of unknown length would move every hole: ask again
}

function _wmHoles(v) {
  if (!Array.isArray(v) || !v.length || v.length > WandMounting.MAX_HOLES) return null;
  const out = v.map(p => ({ left: _wmNum(p && p.left), floor: _wmNum(p && p.floor) }));
  return out.some(p => p.left == null || p.floor == null) ? null : out;
}

function _wmCross(v) {
  if (v === 'ok') return 'ok';
  const right = _wmNum(_wmObj(v).right), ceiling = _wmNum(_wmObj(v).ceiling);
  return right == null && ceiling == null ? null : { right, ceiling };
}

/**
 * The saved field, cleaned (every load, open and closed walls). d: the state being loaded; what belongs to no picture
 * of any idea of this wall and to no ledge goes (a deleted picture keeps its entry only while the project is open).
 */
WandMounting.sanitize = function (v, d) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const zones = Array.isArray(d.wall && d.wall.zones) ? d.wall.zones : [], known = new Set();
  for (const list of [d.frames, ...(Array.isArray(d.variants) ? d.variants : []).map(q => q && q.layout && q.layout.frames)]) for (const f of Array.isArray(list) ? list : []) if (f && f.id != null) known.add(String(f.id));
  for (const z of zones) if (WandLedge.is(z)) known.add(z.id);
  const each = (map, fn) => Object.fromEntries(Object.entries(_wmObj(map)).filter(([id, e]) => known.has(id) && e && typeof e === 'object').map(([id, e]) => [id, fn(e)]).filter(([, e]) => e));
  const out = _wmEmpty();
  out.fastener = _wmFastener(v.fastener);
  out.marks = each(v.marks, e => { const holes = _wmHoles(e.holes); return holes && { at: _wmAt(e.at), holes, hookCm: _wmNum(e.hookCm, 0, WandMounting.MAX_HOOK_CM) || 0, crossChecked: _wmCross(e.crossChecked), checked: e.checked === true }; });
  out.putOff = each(v.putOff, e => { const holes = _wmHoles(e.holes); return holes && { at: _wmAt(e.at), holes }; });
  for (const id of Object.keys(out.putOff)) delete out.marks[id];
  // Half a place is none: it could become the edge everything is measured from.
  out.hung = each(v.hung, e => { const left = _wmNum(e.left), top = _wmNum(e.top), both = left != null && top != null, p = _wmObj(e.plan), from = { left: _wmNum(p.left), top: _wmNum(p.top) }, plan = !both && from.left != null && from.top != null;
    return { at: _wmAt(e.at), left: both ? left : null, top: both ? top : null, ...(plan ? { plan: from, ...(e.elsewhere === true ? { elsewhere: true } : {}) } : {}) }; });
  const a = v.answers, m = _wmObj(_wmObj(a).measured), left = _wmNum(m.left), right = _wmNum(m.right);
  out.answers = a === 'none' || a === 'other' ? a : left != null && right != null && zones.some(z => z.id === a.zoneId) ? { zoneId: a.zoneId, measured: { left, right } } : null;
  const width = _wmNum(v.width, 1, 5000);
  if (width != null) { out.width = width; if (_wmAt(v.widthAt)) out.widthAt = v.widthAt; }
  const nos = Object.entries(_wmObj(v.numbers)).filter(([id, n]) => known.has(id) && Number.isInteger(n) && n > 0 && n < 10000);
  if (nos.length) out.numbers = Object.fromEntries(nos);
  const last = Math.max(0, ...[v.lastNumber, ...Object.values(_wmObj(v.numbers))].filter(n => Number.isInteger(n) && n > 0 && n < 10000));      // also of pictures that are gone
  if (last) out.lastNumber = last;
  return _wmIsEmpty(out) ? null : out;
};

function _wmIsEmpty(m) { return !m.fastener && !m.answers && !m.numbers && !m.lastNumber && m.width == null && ![m.marks, m.putOff, m.hung].some(q => Object.keys(q).length); }

/** What is noted on a wall; never null, not to be changed. */
WandMounting.get = s => ({ ..._wmEmpty(), ...((s && s.wall && s.wall.mounting) || {}) });

/**
 * How much higher than its hanger a picture's nail goes in on this wall (cm): the picture hook somebody has measured, else 0. Every cross,
 * every height and every check is that of the nail: getFrameDrillPointsMm for the sheets, getFrameHoles for the app, WandHoles.of for "Aufhängen".
 */
WandMounting.hookCm = s => (window.WandRail && WandRail.isRail(s) ? 0 : (WandMounting.get(s).fastener || {}).hookCm || 0);

/**
 * The number of every picture of a wall, Map of id to number: on the wall while hanging, in the warnings and on every sheet the same one
 * (job 49). From the left, until the plan is closed for the first time ("Aufhängen" or a sheet): from then on a picture keeps its number,
 * also when it is moved, and a new one gets the next after the highest ever given here (`lastNumber`): a
 * picture that was deleted or is on another wall for a while keeps its number. A printed "3" would else be another picture on the wall.
 */
WandMounting.numbers = function (s = state) {
  const frames = s.allFrames || s.frames, fixed = WandMounting.get(s).numbers || {};
  let top = Math.max(WandMounting.get(s).lastNumber || 0, ...Object.values(fixed));
  return new Map([...frames].sort((a, b) => (a.x - b.x) || (a.y - b.y)).map(f => [f.id, fixed[f.id] || ++top]).sort((a, b) => a[1] - b[1]));
};
/** The plan is closed: the numbers stand. all: every wall, not only the open one. */
WandMounting.fixNumbers = function (all) {
  let any = false;
  for (const d of [state, ...(all && Array.isArray(state.walls) ? state.walls : []).filter(w => w.id !== state.activeWallId).map(w => w.data)]) if (d && d.wall && Array.isArray(d.frames)) {
    const was = WandMounting.get(d).numbers || {}, now = WandMounting.numbers({ wall: d.wall, frames: d.frames });
    if ([...now.keys()].some(id => !was[id])) { d.wall.mounting = { ...WandMounting.get(d), numbers: { ...was, ...Object.fromEntries(now) }, lastNumber: Math.max(WandMounting.get(d).lastNumber || 0, ...Object.values(was), ...now.values()) }; any = true; }
  }
  if (any && window.WandProjects && WandProjects.markProjectDirty) WandProjects.markProjectDirty();
};

/** Wall data for an undo snapshot: a copy without what is done on the real wall. */
WandMounting.without = function (wall) { const { mounting, ...rest } = wall; return rest; };

/**
 * A copy of a project hangs nowhere yet and has no crosses. The fastener stays: it says how the pictures hang, and without the length of
 * the hook every hole of the copy would be that much lower (HK-3). "Hier nicht bohren" stays: the pipe is still in the wall.
 * So does the width that was measured: it is the same wall. d: a project's state or the live one.
 */
WandMounting.clear = function (d) {
  for (const w of [d.wall, ...(Array.isArray(d.walls) ? d.walls : []).map(q => q && q.data && q.data.wall)]) if (w) {
    const m = w.mounting || {}, width = WandMounting.otherWidth({ wall: w });
    const kept = { ..._wmEmpty(), fastener: m.fastener || null, putOff: _wmObj(m.putOff), ...(width != null ? { width, ...(m.widthAt ? { widthAt: m.widthAt } : {}) } : {}) };
    w.mounting = _wmIsEmpty(kept) ? null : kept;
    delete w.widthAnswer;
  }
};

/** Every change of the open wall's notes goes through here: new objects, so nothing that still holds the old ones changes. No undo step. */
function _wmChange(fn) {
  const m = WandMounting.get(state), next = { ...m, marks: { ...m.marks }, putOff: { ...m.putOff }, hung: { ...m.hung } };
  fn(next);
  state.wall.mounting = _wmIsEmpty(next) ? null : next;
  if (window.WandProjects && WandProjects.markProjectDirty) WandProjects.markProjectDirty();
  return true;
}
const _wmNow = () => new Date().toISOString();
/** The name of the measure that is noted; one from before they had names has its own. */
const _wmMeasure = m => m.widthAt || 'first';

// ---- The plan beside it ------------------------------------

/**
 * cm: the wall's width as somebody measured it when that is another one than the plan's, else null.
 * As long as it stands, no hole past that end counts as one in the wall, and nobody has confirmed the plan's width (WandReady.widthSure).
 * A measure is never thrown away: it rests while the plan has that width, or the one somebody confirmed after it (wall.widthAnswer names this measure).
 * Both are the plan's, so an undo of either brings it back (KW-3), also when that width had been confirmed before anybody measured. A newer measure has another name: no old answer counts for it.
 */
WandMounting.otherWidth = function (s = state) {
  const m = WandMounting.get(s), w = m.width, same = (a, b) => a != null && Math.abs(a - b) < 0.01;
  return w == null || same(w, s.wall.width) || (s.wall.widthAnswer === _wmMeasure(m) && same(s.wall.widthConfirmed, s.wall.width)) ? null : w;
};
/**
 * The wall as it is, for everything that says where to drill: the same project with every wall as wide as it was measured. The one place where
 * the measured width takes the plan's (KW-1): the export model, WandHoles and WandSafety start here, so no sheet and no list can forget it. Pictures,
 * ledges and furniture stay where the plan has them from the left; what somebody measured from the right wall (an outlet, a door) keeps that figure, exactly as after "Übernehmen": its cable
 * is where the outlet is. So does what was measured up to a slope; but nobody measured that slope again, so the height it has under the slope of the plan is kept beside it
 * (`orY`, WandZones.places): no hole is let go at either of them (SW-3). A sloped ceiling: WandShape.runs. `s` itself, untouched, as long as no wall was measured otherwise.
 * A thing that is elsewhere than in the plan says so (`moved`: its place there, and the width that moved it, WandZones.inPlan): every sentence about it can name the reason (RS-1).
 * planned: the state it came from; wall.plannedWidth: the plan's width of a wall that has another one here.
 */
WandMounting.asMeasured = function (s) {
  const other = w => (w ? WandMounting.otherWidth({ wall: w }) : null), root = window.WandRoom ? WandRoom.root(s) : s, walls = Array.isArray(root.walls) ? root.walls : [];
  if (other(s.wall) == null && other(root.wall) == null && !walls.some(w => w && w.data && other(w.data.wall) != null)) return s;
  const real = w => {
    if (other(w) == null) return w;
    const wide = { ...w, width: other(w) };
    const zones = (Array.isArray(w.zones) ? w.zones : []).map(z => {
      if (!z.from || _wmLedge(z)) return z;
      const figures = WandZones.kept(z, w, WandMounting.fromLeft(z, { wall: w }) ? ['top'] : ['right', 'top']), there = { ...z };
      if (!figures) return z;
      WandZones.keep(there, figures, wide);
      if (figures.top !== undefined && w.slope) {
        const planned = { ...there, x: Math.max(0, Math.min(there.x, w.width - z.width)) };
        WandZones.keep(planned, { top: figures.top }, w);
        if (Math.abs(planned.y - there.y) > WandMounting.TOL_CM) there.orY = planned.y;
      }
      if (Math.abs(there.x - z.x) > 0.005 || Math.abs(there.y - z.y) > 0.005) there.moved = { x: z.x, y: z.y, to: wide.width };
      return there;
    });
    return { ...wide, plannedWidth: w.width, ...(w.zones ? { zones } : {}) };
  };
  const copy = (q, base, more) => Object.assign(Object.create(base), q, { wall: real(q.wall), planned: q }, more);
  const r = copy(root, Object.getPrototypeOf(root), { walls: walls.map(w => (w && w.data && other(w.data.wall) != null ? { ...w, data: { ...w.data, wall: real(w.data.wall) } } : w)) });
  return s === root ? r : copy(s, r);
};
/** The one sentence about it, for every sheet and list with a figure from the right. Both widths as they are written there. */
WandMounting.widthText = (measured, planned) => `Die Wand ist mit ${measured} gemessen, im Plan stehen ${planned}. Von rechts zählt die gemessene Breite.`;
/** The same for the open wall on the screen, or ''. */
WandMounting.widthSaid = () => (WandMounting.otherWidth(state) == null ? '' : WandMounting.widthText(WandUnits.formatLength(WandMounting.otherWidth(state)), WandUnits.formatLength(state.wall.width)));

/** cm: somebody measured the wall. */
WandMounting.setWidth = cm => _wmChange(m => {
  let at = _wmNow();
  if (m.widthAt && at <= m.widthAt) at = new Date(Date.parse(m.widthAt) + 1).toISOString();      // each its own name, also twice in a moment
  m.width = cm; m.widthAt = at;
});
/** The plan's width was confirmed or typed after the wall was measured (setWallSize, which makes the undo step). true: that is new. */
WandMounting.widthTold = function (cm) {
  const m = WandMounting.get(state), name = _wmMeasure(m);
  if (m.width == null || Math.abs(m.width - cm) < 0.01 || state.wall.widthAnswer === name) return false;
  state.wall.widthAnswer = name;
  return true;
};
/** Did somebody measure this furniture from the left wall, there where the plan has it ("Stimmt")? Then it stays there when the wall gets another width, whatever its figure from the right says (KW-4). */
WandMounting.fromLeft = function (z, s = state) {
  const a = WandMounting.get(s).answers;
  return !!a && a.zoneId === z.id && Math.abs(a.measured.left - z.x) <= 0.7 && Math.abs(a.measured.right - z.x - z.width) <= 0.7;      // as near as a typed figure counts as the same (WandGuide.tol)
};

const _wmLedge = item => !!(window.WandLedge && WandLedge.is(item));

/** The holes of an item as hang-holes.js has them, with what speaks against each; null while something is open or without holes. */
function _wmPlanned(item, s) {
  const ledge = _wmLedge(item), fastener = WandMounting.get(s).fastener;
  if (!ledge && !fastener) return null;                             // the hook's length is part of the place
  const h = ledge ? WandHoles.ofLedge(item, s) : WandHoles.of(item, s, fastener.hookCm);
  return h.holes.length ? h.holes : null;
}
/** Where the nails of a picture or the screws of a ledge go, hole 1 first; null while something is open or without holes. */
WandMounting.planned = function (item, s = state) {
  const h = _wmPlanned(item, s);
  return h && h.map(q => ({ left: q.left, floor: q.floor }));
};

const _wmPlace = (item, s) => ({ left: item.x, top: s.wall.height - item.y });
const _wmThere = (at, item, s) => { const p = _wmPlace(item, s); return _wmNear(at.left, p.left) && _wmNear(at.top, p.top); };

/**
 * How far an item is: { state: 'open'|'marked'|'checked'|'hung'|'putOff', changed }.
 * changed: false | 'plan' (the plan is another one since) | 'fastener' (another hook since). An open item that is
 * `changed` still has its old tape on the wall. So is a cross above a sloped ceiling, also when the slope was entered after it: the hole
 * did not move, but there is no wall (FR-1). It counts again when the slope is gone or lower.
 * And so is one past the end of the wall, also when only the tape says so and the plan is wider (otherWidth).
 */
WandMounting.status = function (item, s = state) {
  const m = WandMounting.get(s), hung = m.hung[item.id], put = m.putOff[item.id], mark = m.marks[item.id];
  if (hung) { const at = hung.left != null ? hung : hung.elsewhere ? null : hung.plan; return { state: 'hung', changed: at && !_wmThere(at, item, s) ? 'plan' : false }; }
  if (!put && !mark) return { state: 'open', changed: false };
  // The project opens and draws at the end of app.js, before hang-holes.js is there (HK-2): until then what was noted stands. app.js draws once more when all is loaded.
  if (!window.WandHoles) return { state: put ? 'putOff' : mark.checked ? 'checked' : 'marked', changed: false };
  const now = _wmPlanned(item, s);
  if (put) return now && !_wmSame(now, put.holes) ? { state: 'open', changed: false } : { state: 'putOff', changed: false };      // its hole moved: it can be marked again
  if (now && WandHoles.noWall(now.flatMap(q => q.findings))) return { state: 'open', changed: 'plan' };
  if (now && _wmSame(now, mark.holes)) return { state: mark.checked ? 'checked' : 'marked', changed: false };
  const hook = _wmLedge(item) || !m.fastener ? 0 : m.fastener.hookCm - mark.hookCm;
  return { state: 'open', changed: hook && now && _wmSame(now, mark.holes.map(p => ({ left: p.left, floor: p.floor + hook }))) ? 'fastener' : 'plan' };
};

const _wmItems = s => [...(window.WandLedge ? WandLedge.list(s) : []), ...s.frames];
const _wmOldest = list => list.map((e, i) => [e, i]).sort(([a, i], [b, j]) => String(a.at || '').localeCompare(String(b.at || '')) || i - j).map(([e]) => e)[0] || null;

/**
 * What all other heights and distances are measured from: { id, kind: 'hung'|'cross' } or null.
 * The item hung first that hangs where the plan says; else the oldest cross that still fits and whose item does not hang.
 */
WandMounting.reference = function (s = state) {
  const m = WandMounting.get(s), has = map => _wmItems(s).filter(i => map[i.id]).sort((a, b) => Object.keys(map).indexOf(a.id) - Object.keys(map).indexOf(b.id));
  const hung = _wmOldest(has(m.hung).filter(i => m.hung[i.id].left != null && !WandMounting.status(i, s).changed).map(i => ({ id: i.id, at: m.hung[i.id].at })));
  if (hung) return { id: hung.id, kind: 'hung' };
  const cross = _wmOldest(has(m.marks).filter(i => ['marked', 'checked'].includes(WandMounting.status(i, s).state)).map(i => ({ id: i.id, at: m.marks[i.id].at })));
  return cross && { id: cross.id, kind: 'cross' };
};

// ---- What somebody did at the wall (open wall, no undo step) ----

/**
 * Nail, screw or picture hook. false: a hook needs its length. "Hier nicht bohren" is about the place on the wall and not about
 * the hook: what was put off goes along with its nail (screws of a ledge do not depend on it), so the note stays on every sheet.
 */
WandMounting.setFastener = function (kind, hookCm) {
  const f = _wmFastener({ kind, hookCm });
  return !!f && _wmChange(m => {
    const up = m.fastener ? f.hookCm - m.fastener.hookCm : 0, things = new Set(((state.wall && state.wall.zones) || []).map(z => z.id));
    if (up) for (const [id, e] of Object.entries(m.putOff)) if (!things.has(id)) m.putOff[id] = { ...e, holes: e.holes.map(p => ({ left: p.left, floor: p.floor + up })) };
    m.fastener = f;
  });
};

/** Rule 1: 'none' | 'other' | { zoneId, measured: { left, right } } | null. */
WandMounting.answer = a => _wmChange(m => { m.answers = a; });

/** "Angezeichnet": the crosses are where the plan says now. false while a hole is not certain. */
WandMounting.mark = function (item) {
  const holes = WandMounting.planned(item);
  if (!holes || holes.length > WandMounting.MAX_HOLES) return false;
  return _wmChange(m => {
    delete m.marks[item.id]; delete m.putOff[item.id];               // a new cross is the youngest
    m.marks[item.id] = { at: _wmNow(), holes, hookCm: _wmLedge(item) ? 0 : m.fastener.hookCm, crossChecked: null, checked: false };
  });
};

/** The tape is off again: back to open. */
WandMounting.unmark = id => !!WandMounting.get(state).marks[id] && _wmChange(m => { delete m.marks[id]; });

/** Rule 4 passed: 'ok', or the figures measured when the cross is right and the room is not as planned. null: ask again. */
WandMounting.crossCheck = (id, result) => !!WandMounting.get(state).marks[id] && _wmChange(m => { m.marks[id] = { ...m.marks[id], crossChecked: _wmCross(result) }; });

/** Rule 5: these crosses are right (on) or have to be checked again. */
WandMounting.check = (ids, on = true) => _wmChange(m => { for (const id of ids) if (m.marks[id]) m.marks[id] = { ...m.marks[id], checked: on }; });

/** "Kreuz versetzt": it stays the reference and is asked again; all others lose their check. */
WandMounting.moved = id => !!WandMounting.get(state).marks[id] && _wmChange(m => {
  for (const k of Object.keys(m.marks)) m.marks[k] = { ...m.marks[k], checked: false, ...(k === id ? { crossChecked: null } : {}) };
});

/** "Hier nicht bohren": the cross goes, the item waits until its hole moves in the plan. */
WandMounting.putOff = function (item) {
  const holes = WandMounting.planned(item);
  return !!holes && _wmChange(m => { delete m.marks[item.id]; m.putOff[item.id] = { at: _wmNow(), holes }; });
};
WandMounting.takeBack = id => !!WandMounting.get(state).putOff[id] && _wmChange(m => { delete m.putOff[id]; });

/** "Hängt". asPlanned: it had a cross, or somebody confirmed it hangs exactly where the plan says; only then others are measured from it.
 *  'edge': put up by its edge, without a cross: the plan's place is noted, but it is no reference. false: it hangs somewhere else. */
WandMounting.hang = (item, asPlanned) => _wmChange(m => {
  delete m.hung[item.id]; delete m.putOff[item.id];
  m.hung[item.id] = { at: _wmNow(), ...(asPlanned === 'edge' || !asPlanned ? { left: null, top: null, plan: _wmPlace(item, state), ...(asPlanned ? {} : { elsewhere: true }) } : _wmPlace(item, state)) };
});
/** Back to what it was before: its cross, if it had one, is still noted. */
WandMounting.unhang = id => !!WandMounting.get(state).hung[id] && _wmChange(m => { delete m.hung[id]; });
/**
 * A picture that hangs already goes to another wall in the plan (HM-4): there its hole is a new one, and every place that gives it says so ("Hängt schon, im Plan aber an einer
 * anderen Stelle"). For that its note goes along, with a place that no picture can have. The first wall keeps its own note: back there, the picture hangs again.
 * Asked with the first wall open; what it gives is called with the new wall open and the number the picture has there.
 */
WandMounting.OFF_WALL = -5000;
WandMounting.across = function (id) {
  const h = WandMounting.get(state).hung[id], off = WandMounting.OFF_WALL;
  if (!h) return () => {};
  if (h.plan && h.plan.left === off) _wmChange(m => { delete m.hung[id]; });
  return to => { if (!WandMounting.get(state).hung[to]) _wmChange(m => { m.hung[to] = { at: h.at, left: null, top: null, plan: { left: off, top: off } }; }); };
};
/** It hangs, but not where the plan says: never the reference again. */
WandMounting.hangsElsewhere = id => !!WandMounting.get(state).hung[id] && _wmChange(m => { const { at, left, top, plan = left == null ? null : { left, top } } = m.hung[id]; m.hung[id] = { at, left: null, top: null, ...(plan ? { plan, elsewhere: true } : {}) }; });

/** true: somebody said so of the place the plan has now; nobody knows where it hangs, and what the plan shows says nothing about the wall. 'maybe': nobody knows whether
 *  it was said (saved before that was noted, or the plan has moved it since). false: it hangs by the plan, also what was put up by its edge (HM-2), or not at all. */
WandMounting.placeUnknown = function ({ id }, s = state) {      // by its id: who asks may have it in millimetres, or only its name in the guide
  const h = WandMounting.get(s).hung[id], item = h && h.elsewhere && _wmItems(s).find(i => i.id === id);
  return !h || h.left != null || (h.plan && !h.elsewhere) ? false : item && _wmThere(h.plan, item, s) ? true : 'maybe';
};

// ---- On this device: spirit level or laser ------------------

WandMounting.KEY = 'wandkomposition.leveling';
WandMounting.leveling = function () { try { const v = localStorage.getItem(WandMounting.KEY); return v === 'level' || v === 'laser' ? v : null; } catch { return null; } };
WandMounting.setLeveling = function (v) { try { localStorage.setItem(WandMounting.KEY, v); } catch { /* private mode: asked again next time */ } };
