// ============================================================
// WANDKOMPOSITION — Hanging hardware ("Aufhängung")
// ============================================================
// Where the nail goes depends on the hardware on the back of the frame,
// not on the frame itself (spec §6). A frame type carries
//
//   hardware: { type, dropCm, insetCm, measured, measuredUnderLoad }
//
//   sawtooth      one nail, centred, `dropCm` below the top edge
//   wire          one nail, centred, `dropCm` = wire apex under tension;
//                 "geschätzt" unless measuredUnderLoad
//   d-ring-pair   two nails, `insetCm` from each side edge, `dropCm` down
//   edge-only     no nail point — only frame edges can be planned
//   poster-rail   one nail, centred, `dropCm` ABOVE the top edge (the cord of a poster rail, kind.js)
//   custom-points free points (the type's `mounts` list) — what every
//                 type was before Phase 6
//
// `measured`: the user confirmed the values on the real frame. Spec §11:
// packaging / default values are never assumed — a plan built on them is
// a "Rahmenkanten-Plan", not a "Bohrplan".
//
// Drill points are derived here (portrait, cm from the frame's top-left);
// getTypeMounts in app.js re-attaches them for landscape. Frames get a
// copy of the type's hardware (applyTypeToFrame), so status is a pure
// function of the frame.
// ============================================================

window.WandHardware = window.WandHardware || {};

WandHardware.TYPES = ['sawtooth', 'wire', 'd-ring-pair', 'edge-only', 'poster-rail', 'custom-points'];

WandHardware.LABELS = {
  'sawtooth':      'Zackenaufhänger',
  'wire':          'Draht / Schnur',
  'd-ring-pair':   'D-Ringe (Paar)',
  'edge-only':     'Ohne Aufhängung (nur Rahmenkante)',
  'poster-rail':   'Posterleiste mit Schnur',
  'custom-points': 'Freie Bohrpunkte',
};

WandHardware.SHORT_LABELS = {
  'sawtooth': 'Zacken', 'wire': 'Draht', 'd-ring-pair': 'D-Ringe',
  'edge-only': 'Rahmenkante', 'poster-rail': 'Posterleiste', 'custom-points': 'Freie Punkte',
};

// Frame status, worst last. Only 'measured' and 'estimated' count as
// "valid hardware" for a Bohrplan.
WandHardware.STATUS_LABELS = {
  measured:   'gemessen',
  estimated:  'geschätzt',
  unmeasured: 'nicht gemessen',
  'edge-only': 'nur Rahmenkante',
  glued:      'geklebt',                     // a poster (kind.js): nothing is missing there
  standing:   'steht auf der Leiste',
  invalid:    'ungültig',
  hung:       'hängt schon',                 // only in the plan's model (export-model.js), never of a frame
};

function _hwNum(v) { const n = Number(v); return Number.isFinite(n) ? n : null; }

/** Clean hardware object (unknown type → custom-points). */
WandHardware.normalize = function (hw) {
  const h = hw && typeof hw === 'object' ? hw : {};
  const type = WandHardware.TYPES.includes(h.type) ? h.type : 'custom-points';
  return {
    type,
    dropCm:  _hwNum(h.dropCm),
    insetCm: _hwNum(h.insetCm),
    measured: h.measured === true,
    measuredUnderLoad: h.measuredUnderLoad === true,
    ...(h.measured === true && _hwAt(h.at) ? { at: _hwAt(h.at) } : {}),
  };
};

// ---- Measured, but at which frame? --------------------------
// hardware.at: the outer size the hanger was measured at, { w, h }, or 'copy' (taken over from another picture).
// "Measured" only holds for that size: a new passepartout, moulding or height moves the top edge the figure was
// taken from. Back to the old size it holds again. Whoever measures writes a new hardware object without `at`;
// the next save adds it (WandHardware.stamp).
function _hwAt(at) {
  if (at === 'copy') return at;
  return at && at.w > 0 && at.w <= 500 && at.h > 0 && at.h <= 500 ? { w: Number(at.w), h: Number(at.h) } : null;
}
/** Measured, and at the size the frame has now. */
WandHardware.isMeasured = function (f) {
  const hw = f && f.hardware;
  if (!hw || !hw.measured) return false;
  return !hw.at || (hw.at !== 'copy' && Math.abs(hw.at.w - f.width) < 0.05 && Math.abs(hw.at.h - f.height) < 0.05);
};
/**
 * How far (cm) the hangers move, counted from the front, when the picture got another width since they were measured and the figure from the
 * back still holds: it counts from the left as seen from behind, the front's right edge. 0: same width, a copy, or not Zuhause (measured from the front).
 */
WandHardware.shift = f => (window.WandHome && WandHome.on() && f.hardware && f.hardware.measured && f.hardware.at && f.hardware.at.w ? f.width - f.hardware.at.w : 0);
/** A poster rail: its nail is above the picture, `mountOffset` is negative. How long its cord may be (cm). */
WandHardware.above = f => !!(f && f.hardware && f.hardware.type === 'poster-rail');
WandHardware.CORD_CM = 100;
/** Other pictures the point (cm on the wall) lies behind. */
WandHardware.covers = (f, x, y, all) => all.filter(q => q.id !== f.id && x > q.x && x < q.x + q.width && y > q.y && y < q.y + q.height);

/**
 * No hanger sits exactly on an edge: a figure there was cut to the frame's size (typed too large, or an earlier
 * loading). Only outside Zuhause a free point may lie on the upper edge: a frame hung by its edge.
 */
WandHardware.inside = (f, m, field, type) => (field === 'x' ? m.x > 0 && m.x < f.width
  : WandHardware.above(f) ? m.y < 0 && m.y > -WandHardware.CORD_CM
  : m.y < f.height && (m.y > 0 || (m.y === 0 && type === 'custom-points' && !(window.WandHome && WandHome.on()))));
/** Notes the size beside every hanger measured since the last save (saveToHistory, loading). */
WandHardware.stamp = function (frames) {
  for (const f of frames) if (f.hardware && f.hardware.measured && !f.hardware.at && f.hardware.type !== 'edge-only') f.hardware = { ...f.hardware, at: { w: f.width, h: f.height } };
};
/** The hardware of a copied picture: number and kind stay, the figures are only a suggestion until somebody confirms them. */
WandHardware.copied = hw => (hw && hw.measured && hw.type !== 'edge-only' ? { ...hw, at: 'copy' } : hw ? { ...hw } : null);

/**
 * Validation per spec §6: 0 < drop < h, D-rings 0 < inset < w/2.
 * w/h = outer size in the orientation the drop is measured in.
 * @returns {string[]} German error messages ([] = valid)
 */
WandHardware.validate = function (hw, w, h) {
  const errors = [];
  if (!hw || hw.type === 'edge-only' || hw.type === 'custom-points') return errors;
  if (hw.type === 'poster-rail') return hw.dropCm > 0 && hw.dropCm < WandHardware.CORD_CM ? errors : ['Die Schnur misst zwischen 0 und 100 cm.'];
  if (!(hw.dropCm > 0 && hw.dropCm < h)) errors.push(`Abstand von oben muss zwischen 0 und ${Number(h).toFixed(1)} cm liegen.`);
  if (hw.type === 'd-ring-pair' && !(hw.insetCm > 0 && hw.insetCm < w / 2)) {
    errors.push(`Abstand vom Rand muss zwischen 0 und ${(w / 2).toFixed(1)} cm liegen.`);
  }
  return errors;
};

/**
 * Drill points for hardware on a w×h frame: [{x, y}] cm from top-left.
 * null for custom-points (the caller keeps its own list), [] for edge-only.
 */
WandHardware.mountsFor = function (hw, w, h) {
  if (!hw || hw.type === 'custom-points') return null;
  if (hw.type === 'edge-only') return [];
  const drop = hw.type === 'poster-rail' ? -hw.dropCm : hw.dropCm;
  if (hw.type === 'd-ring-pair') return [{ x: hw.insetCm, y: drop }, { x: w - hw.insetCm, y: drop }];
  return [{ x: w / 2, y: drop }];
};

/**
 * Status of one frame from its copied hardware and current size.
 *   'measured' | 'estimated' | 'unmeasured' | 'edge-only' | 'invalid'
 *   or 'standing': it stands on a picture ledge (ledge.js), the hanger does not matter
 */
WandHardware.frameStatus = function (f, s) {          // s: the wall's state, when it is not the open one
  if (f && window.WandLedge && WandLedge.under(f, s)) return 'standing';
  const hw = f && f.hardware;
  if (!hw) return 'unmeasured';
  if (hw.type === 'edge-only') return window.WandKind && WandKind.glued(f) ? 'glued' : 'edge-only';
  // Same fallback as getFrameMounts (app.js): no list → one centred point.
  const mounts = (f.mounts && f.mounts.length) ? f.mounts : [{ x: f.width / 2, y: f.mountOffset }];
  if (!mounts.every(m => WandHardware.inside(f, m, 'x') && WandHardware.inside(f, m, 'y', hw.type))) return 'invalid';
  // The question after a new width names the old figure: where that would be off the picture there is nothing to confirm, only to measure.
  const by = WandHardware.shift(f);
  if (by && f.mounts && f.mounts.length && !(f.mounts.length === 1 && WandNail.side(f) == null) && !mounts.every(m => WandHardware.inside(f, { x: m.x + by }, 'x'))) return 'invalid';
  if (!WandHardware.isMeasured(f)) return 'unmeasured';
  if (hw.type === 'wire' && !hw.measuredUnderLoad) return 'estimated';
  return 'measured';
};

/**
 * A picture was turned (its width and height have already changed places): another edge is on top, so nothing
 * measured from the old top edge holds. The hangers keep their number and kind and go to a likely place;
 * they count as not measured until somebody measures again. Turning back asks again too, undo brings the
 * figures back. Every place that turns a picture without a frame type calls this (a type has its own rule
 * for landscape: getTypeMounts).
 * @param {number} w0 the width before
 * @returns {boolean} true when a measured figure was given up
 */
WandHardware.turned = function (f, w0) {
  const was = !!(f.hardware && f.hardware.measured && f.hardware.at !== 'copy' && f.hardware.type !== 'edge-only');
  const y = v => WandHardware.above(f) ? v : (v > 0 && v < f.height ? v : Math.min(10, Math.round(f.height / 4)));
  if (f.mounts && f.mounts.length) f.mounts = f.mounts.map(m => ({ x: m.x / w0 * f.width, y: y(m.y) }));
  f.mountOffset = y(f.mountOffset);
  if (f.hardware && f.hardware.type !== 'edge-only') f.hardware = { type: f.hardware.type, dropCm: null, insetCm: null, measured: false, measuredUnderLoad: false };
  if (window.WandNail && WandNail._typed) delete WandNail._typed[f.id];      // figures typed so far (home-nail.js)
  // A size nobody confirmed stays unconfirmed (home-hang.js)
  if (f.assumedSize) f.assumedSize = { width: f.assumedSize.height, height: f.assumedSize.width };
  return was;
};
WandHardware.TURNED = 'Nach dem Drehen ist eine andere Kante oben. Miss den Aufhänger neu.';

WandHardware.isValidStatus = function (status) {
  return status === 'measured' || status === 'estimated';
};

/** True when the frame has nail points to drill (not edge-only, not standing on a ledge). */
WandHardware.hasDrillPoints = function (f, s) {
  return !(f && ((f.hardware && f.hardware.type === 'edge-only') || (window.WandLedge && WandLedge.under(f, s))));
};

/**
 * Plan kind for a set of frames: 'drill' (Bohrplan) when every frame has
 * valid hardware, else 'frame-edge' (Rahmenkanten-Plan). Plus counts.
 */
WandHardware.planSummary = function (frames, s) {
  const counts = { measured: 0, estimated: 0, unmeasured: 0, 'edge-only': 0, invalid: 0 };
  const problems = [];
  for (const f of frames || []) {
    const st = WandHardware.frameStatus(f, s);
    counts[st] = (counts[st] || 0) + 1;
    if (st !== 'measured' && st !== 'standing' && st !== 'glued') problems.push({ frameId: f.id, name: f.name || f.id, status: st });
  }
  const total = (frames || []).length;
  const valid = counts.measured + counts.estimated + (counts.standing || 0) + (counts.glued || 0);
  return { kind: total > 0 && valid === total ? 'drill' : 'frame-edge', counts, total, problems };
};

WandHardware.planTitle = function (kind) {
  return kind === 'drill' ? 'Bohrplan' : 'Rahmenkanten-Plan';
};

/** One-line summary, e.g. "8 gemessen" or "6 gemessen · 2 nicht gemessen". */
WandHardware.summaryText = function (summary) {
  const parts = [];
  for (const k of ['measured', 'estimated', 'unmeasured', 'edge-only', 'glued', 'standing', 'invalid']) {
    if (summary.counts[k]) parts.push(`${summary.counts[k]} ${WandHardware.STATUS_LABELS[k]}`);
  }
  return parts.join(' · ') || 'keine Bilder';
};
