// ============================================================
// WANDKOMPOSITION — One hole at a time (mode "Aufhängen", job 22)
// ============================================================
// Everything the screen at the wall says about a hole comes from here: where
// it is, from which edge that is measured, what speaks against it, what holds
// there. The figures are those of the printed plan (plus what a picture
// hook adds, when the caller knows it). Two rules:
//
//   - no figure for a hole that is not certain. `open` names what is missing
//     (hanger not measured, size only assumed); then there are no holes at
//     all, and nothing was checked either.
//   - warnings belong to the hole, not to the picture: a danger at the second
//     hole is said at the second hole.
//
// Works from the state it is given, changes nothing, no DOM.
// ============================================================

window.WandHoles = window.WandHoles || {};

const _WH_OPEN = ['ask', 'wire', 'two', 'outside', 'again', 'copy'];      // WandNail.kind: something has to be measured first

/** What all holes of a wall share. s: the wall's state; nothing here reads the open project. */
const _whGround = (s, width) => ({ s, width, g: WandSafety.ground(s), sides: WandExport.sides({ room: WandExport.roomOf(s) }), studs: window.WandStuds && WandStuds.on() ? WandStuds.list(s) : [] });

/** x, y: where it goes into the wall, cm from the left and from the top. */
function _whHole({ s, width, g, sides, studs }, x, y, owner, extra) {
  const H = s.wall.height, stairs = s.wall.type === 'staircase', at = studs.length ? WandStuds.at(x, studs) : null;
  return {
    left: x, right: width - x, floor: H - y,
    top: stairs || WandShape.slope(s.wall) ? null : y,    // the plan's ceiling is the top of the full wall: under a slope that is not where the tape ends
    stairs,                                               // "vom Boden" is then the lowest edge of the wall, not the step below
    leftEdge: sides.leftEdge, rightEdge: sides.rightEdge,
    findings: WandSafety.atHole(g, x, y, owner),          // each with its reason and the id of the outlet or area; [] is not "safe": see NOTHING_KNOWN
    stud: at && { level: at.level, d: at.d, c: at.stud ? at.stud.c : null, found: !!(at.stud && at.stud.found) },
    fixing: at && WandStuds.fixing(at, WandStuds.of(s)),
    ...extra,
  };
}

/**
 * The holes of a picture, from the left.
 * @param {object} s the state of its wall (the open one, a parked one from WandRoom.stateOf, or a loaded project's)
 * @returns {{ open: null|'size'|'ask'|'wire'|'two'|'outside', none: null|'rail'|'standing'|'none', holes: object[] }}
 * @param {number} [hookCm] how much lower than its nail a picture hook holds: the hole is that much above the hanger, and is
 *   checked there. 0 = as in the printed plan.
 * @param {number} [width] how wide the wall is; without it as it was measured, else as in the plan (WandMounting.asMeasured)
 *   open: not known yet, no hole is shown. none: this picture has no hole of its own.
 */
WandHoles.of = function (f, s, hookCm = 0, width) {
  s = WandMounting.asMeasured(s); width ??= s.wall.width;
  const kind = WandNail.kind(f, s), out = { open: null, none: null, holes: [] };
  if (['rail', 'standing', 'none'].includes(kind)) return { ...out, none: kind };
  if (WandNail.later(f, s)) return { ...out, open: 'size' };
  if (_WH_OPEN.includes(kind)) return { ...out, open: kind };
  const ground = _whGround(s, width), points = WandNail.points(f, s).sort((a, b) => a.left - b.left || b.floor - a.floor);      // hole 1: the left one, the upper of two above each other
  out.holes = points.map((p, i) => _whHole(ground, p.left, s.wall.height - p.floor - hookCm, f.id, { no: i + 1, count: points.length, drop: p.drop }));
  // A nail above the picture can come to lie behind the one over it: that one has to be hung afterwards.
  if (WandHardware.above(f)) for (const h of out.holes) for (const q of WandHardware.covers(f, h.left, s.wall.height - h.floor, s.frames)) h.findings.push({ level: 'warn', reason: 'behind', zoneId: null, text: 'Das Loch liegt hinter einem anderen Bild.' });
  return WandHoles._onWall(out, f, s, width);
};

/**
 * What sticks out above a sloped ceiling cannot hang there, although its hole may lie in the wall: a danger at every hole, so each step
 * that leads to one says it and shows no figure (hang-guide.js). Where the hole itself is up there `atHole` has said so.
 */
WandHoles.slope = function (item, s) {
  s = WandMounting.asMeasured(s);
  const m = window.WandShape ? WandShape.misfit(item, s.wall) : null, ledge = !!(window.WandLedge && WandLedge.is(item));
  return m ? { level: 'danger', reason: 'slope', zoneId: null, text: WandShape.misfitText(m, ledge ? 'Die Leiste' : 'Das Bild', ledge) } : null;
};
/**
 * What is not whole between the wall's ends, floor and ceiling (job 36 e: a narrower wall can leave it there). whole: nothing of it is on the wall.
 * Only a warning: at an open end it may be meant so. A hole out there is a danger, see `_onWall`.
 */
WandHoles.outside = function (item, s, width = WandMounting.asMeasured(s).wall.width) {
  const [h] = WandChecks.outside([item], { ...s.wall, width }, ['slope']), who = window.WandLedge && WandLedge.is(item) ? 'Die Leiste' : 'Das Bild';
  return h ? { level: h.whole ? 'danger' : 'warn', reason: h.whole ? 'off-wall' : 'outside', zoneId: null, ...(h.measured ? { measured: h.measured, ...(h.also ? { also: true } : {}) } : {}), text: WandChecks.outsideText([{ ...h, measured: undefined }], cm => WandUnits.screenLength(cm).replace('.', ','), () => who) } : null;
};
WandHoles._onWall = function (out, item, s, width) {
  const q = out.holes.length && WandHoles.slope(item, s), o = out.holes.length && WandHoles.outside(item, s, width);
  const off = (h, w) => !WandShape.onWall(h.left, s.wall.height - h.floor, { width: w, height: s.wall.height }), plan = s.wall.plannedWidth;
  for (const h of out.holes) {
    if (q) h.findings.unshift(q);
    if (o) h.findings.unshift(o);
    if (off(h, width)) h.findings.unshift({ level: 'danger', reason: 'off-wall', zoneId: null, ...(plan != null && plan !== width && !off(h, plan) ? { measured: width } : {}), text: 'Das Loch liegt ausserhalb der Wand.' });
  }
  return out;
};

/** The screw holes of a picture ledge, from the left. open: 'screws' until they are entered at the ledge. */
WandHoles.ofLedge = function (z, s, width) {
  s = WandMounting.asMeasured(s); width ??= s.wall.width;
  const ground = _whGround(s, width), points = WandLedge.screws(z);
  return WandHoles._onWall({ open: points.length ? null : 'screws', none: null, holes: points.map((p, i) => _whHole(ground, p.x, p.y, z.id, { no: i + 1, count: points.length, drop: p.y - z.y })) }, z, s, width);
};

/** Above the slope and past the end there is no wall: no figure at all, whatever the person says. */
WandHoles.noWall = findings => findings.some(h => h.reason === 'slope' || h.reason === 'off-wall');
/** At an outlet or in "Nicht bohren": the figures stay away until the person says so (owner). */
WandHoles.blocked = hole => hole.findings.some(h => h.level === 'danger');

WandHoles.NOTHING_KNOWN = 'Keine bekannte Leitungszone. Mit dem Ortungsgerät prüfen.';      // never "safe"
WandHoles.NOT_CHECKED = 'Noch nicht geprüft.';
