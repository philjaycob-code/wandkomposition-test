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

WandHardware.TYPES = ['sawtooth', 'wire', 'd-ring-pair', 'edge-only', 'custom-points'];

WandHardware.LABELS = {
  'sawtooth':      'Zackenaufhänger',
  'wire':          'Draht / Schnur',
  'd-ring-pair':   'D-Ringe (Paar)',
  'edge-only':     'Ohne Aufhängung (nur Rahmenkante)',
  'custom-points': 'Freie Bohrpunkte',
};

WandHardware.SHORT_LABELS = {
  'sawtooth': 'Zacken', 'wire': 'Draht', 'd-ring-pair': 'D-Ringe',
  'edge-only': 'Rahmenkante', 'custom-points': 'Freie Punkte',
};

// Frame status, worst last. Only 'measured' and 'estimated' count as
// "valid hardware" for a Bohrplan.
WandHardware.STATUS_LABELS = {
  measured:   'gemessen',
  estimated:  'geschätzt',
  unmeasured: 'nicht gemessen',
  'edge-only': 'nur Rahmenkante',
  standing:   'steht auf der Leiste',
  invalid:    'ungültig',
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
  };
};

/**
 * Validation per spec §6: 0 < drop < h, D-rings 0 < inset < w/2.
 * w/h = outer size in the orientation the drop is measured in.
 * @returns {string[]} German error messages ([] = valid)
 */
WandHardware.validate = function (hw, w, h) {
  const errors = [];
  if (!hw || hw.type === 'edge-only' || hw.type === 'custom-points') return errors;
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
  const drop = hw.dropCm;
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
  if (hw.type === 'edge-only') return 'edge-only';
  // Same fallback as getFrameMounts (app.js): no list → one centred point.
  const mounts = (f.mounts && f.mounts.length) ? f.mounts : [{ x: f.width / 2, y: f.mountOffset }];
  const ok = hw.type === 'custom-points'
    ? mounts.every(m => m.x >= 0 && m.x <= f.width && m.y >= 0 && m.y <= f.height)
    : mounts.every(m => m.x > 0 && m.x < f.width && m.y > 0 && m.y < f.height);
  if (!ok) return 'invalid';
  if (!hw.measured) return 'unmeasured';
  if (hw.type === 'wire' && !hw.measuredUnderLoad) return 'estimated';
  return 'measured';
};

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
    if (st !== 'measured' && st !== 'standing') problems.push({ frameId: f.id, name: f.name || f.id, status: st });
  }
  const total = (frames || []).length;
  const valid = counts.measured + counts.estimated + (counts.standing || 0);
  return { kind: total > 0 && valid === total ? 'drill' : 'frame-edge', counts, total, problems };
};

WandHardware.planTitle = function (kind) {
  return kind === 'drill' ? 'Bohrplan' : 'Rahmenkanten-Plan';
};

/** One-line summary, e.g. "8 gemessen" or "6 gemessen · 2 nicht gemessen". */
WandHardware.summaryText = function (summary) {
  const parts = [];
  for (const k of ['measured', 'estimated', 'unmeasured', 'edge-only', 'standing', 'invalid']) {
    if (summary.counts[k]) parts.push(`${summary.counts[k]} ${WandHardware.STATUS_LABELS[k]}`);
  }
  return parts.join(' · ') || 'keine Bilder';
};
