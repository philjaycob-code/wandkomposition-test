// ============================================================
// WANDKOMPOSITION — Layout checks ("Prüfbericht")
// ============================================================
// Measures every enabled layout rule against the current frame positions
// and reports target, actual, residual and pass/fail within the project
// tolerance — plus implicit checks that hold for every wall: frames
// inside the wall, no frame overlaps, keep-clear zones (zones.js),
// staircase safety distance.
//
// Pure read: never moves frames, never touches the DOM. One source for
// the UI (Projekt → Layout-Prüfung), the export model / PDFs and tests.
//
// All lengths in cm (internal unit). `target` / `actual` follow the
// same formulas the solver uses to APPLY a rule (applyConstraintAtoB in
// app.js), so a rule the solver satisfied always measures residual 0.
//
// Axis convention: wall origin top-left, y grows downward.
// ============================================================

window.WandChecks = window.WandChecks || {};

WandChecks.DEFAULT_TOLERANCE_CM = 0.05;   // 0.5 mm (spec §3.1)
WandChecks.MIN_TOLERANCE_CM = 0.01;       // 0.1 mm
WandChecks.MAX_TOLERANCE_CM = 5;          // 5 cm

WandChecks.getToleranceCm = function (s) {
  const t = s && s.projectSettings ? Number(s.projectSettings.toleranceCm) : NaN;
  if (Number.isFinite(t) && t >= WandChecks.MIN_TOLERANCE_CM && t <= WandChecks.MAX_TOLERANCE_CM) return t;
  return WandChecks.DEFAULT_TOLERANCE_CM;
};

// What each rule type measures: { quantity, target(c), actual(a, b, wall) }.
// `quantity` is the German noun shown in the report.
const _RULE_MEASURES = {
  ALIGN_TOP:          { quantity: 'Versatz Oberkanten',   target: () => 0,       actual: (a, b) => b.y - a.y },
  ALIGN_BOTTOM:       { quantity: 'Versatz Unterkanten',  target: () => 0,       actual: (a, b) => (b.y + b.height) - (a.y + a.height) },
  ALIGN_LEFT:         { quantity: 'Versatz linke Kanten', target: () => 0,       actual: (a, b) => b.x - a.x },
  ALIGN_RIGHT:        { quantity: 'Versatz rechte Kanten', target: () => 0,      actual: (a, b) => (b.x + b.width) - (a.x + a.width) },
  ALIGN_CENTER_V:     { quantity: 'Versatz Mitten vertikal', target: () => 0,  actual: (a, b) => (b.y + b.height / 2) - (a.y + a.height / 2) },
  ALIGN_CENTER_H:     { quantity: 'Versatz Mitten horizontal', target: () => 0, actual: (a, b) => (b.x + b.width / 2) - (a.x + a.width / 2) },
  CENTER_ON_FRAME_H:  { quantity: 'Versatz Mitten horizontal', target: () => 0, actual: (a, b) => (b.x + b.width / 2) - (a.x + a.width / 2) },
  WALL_CENTER_H:      { quantity: 'Abstand zur Wandmitte', target: () => 0,      actual: (a, _b, w) => (a.x + a.width / 2) - w.width / 2 },
  FIXED_BOTTOM_FLOOR: { quantity: 'Unterkante über Boden', target: c => c.value, actual: (a, _b, w) => w.height - (a.y + a.height) },
  FIXED_TOP_CEILING:  { quantity: 'Oberkante unter Decke', target: c => c.value, actual: (a) => a.y },
  OFFSET_LEFT_EDGE:   { quantity: 'Versatz linke Kanten', target: c => c.value,  actual: (a, b) => b.x - a.x },
  GAP_H:              { quantity: 'Horizontaler Abstand', target: c => c.value,  actual: (a, b) => b.x - (a.x + a.width) },
  GAP_V:              { quantity: 'Vertikaler Abstand',   target: c => c.value,  actual: (a, b) => b.y - (a.y + a.height) },
  // Phase 4 — signature target(c, a, b, wall, C, D), actual(a, b, wall, C, D, c)
  EQUAL_GAPS_H:       { quantity: 'Abstand A→B (Soll = C→D)',
                        target: (c, a, b, w, C, D) => D.x - (C.x + C.width),
                        actual: (a, b) => b.x - (a.x + a.width) },
  EQUAL_GAPS_V:       { quantity: 'Abstand A→B (Soll = C→D)',
                        target: (c, a, b, w, C, D) => D.y - (C.y + C.height),
                        actual: (a, b) => b.y - (a.y + a.height) },
  SYMMETRIC_H:        { quantity: 'Versatz zur Spiegelachse', target: () => 0,
                        actual: (a, b, w, C) => ((a.x + a.width / 2) + (b.x + b.width / 2)) / 2 -
                                                (C ? C.x + C.width / 2 : w.width / 2) },
  CENTER_AT_FLOOR:    { quantity: 'Mitte über Boden', target: c => c.value,
                        actual: (a, b, w) => w.height - (b ? (a.y + b.y + b.height) / 2 : a.y + a.height / 2) },
  MIN_DIST_EDGE:      { quantity: 'Abstand zum Rand (mindestens)', target: c => c.value, atLeast: true,
                        actual: (a, b, w, C, D, c) => c.edge === 'bottom' ? w.height - (a.y + a.height)
                          : c.edge === 'left' ? a.x : c.edge === 'right' ? w.width - (a.x + a.width) : a.y },
};
WandChecks.RULE_MEASURES = _RULE_MEASURES;

function _frameName(f) { return f ? (f.name || f.id) : '?'; }

function _ruleLabel(c, fa, fb) {
  if (c.userLabel) return c.userLabel;
  const def = (typeof CT !== 'undefined' && CT[c.type]) ? CT[c.type] : null;
  const base = def ? def.label.split('(')[0].trim() : c.type;
  return fb ? `${base}: ${_frameName(fa)} → ${_frameName(fb)}` : `${base}: ${_frameName(fa)}`;
}

function _evaluateRule(c, frames, wall, tol) {
  const fa = frames.get(c.frameA) || null;
  const fb = c.frameB ? (frames.get(c.frameB) || null) : null;
  const fc = c.frameC ? (frames.get(c.frameC) || null) : null;
  const fd = c.frameD ? (frames.get(c.frameD) || null) : null;
  const measure = _RULE_MEASURES[c.type];
  const def = (typeof CT !== 'undefined' && CT[c.type]) ? CT[c.type] : null;
  const needsB = def ? def.needsB : !!c.frameB;
  const needsCD = !!(def && def.needsCD);
  const base = {
    kind: 'rule',
    constraintId: c.id,
    type: c.type,
    priority: c.priority,
    soft: c.priority >= 3,          // P3: satisfied "as well as possible"
    label: _ruleLabel(c, fa, fb),
    quantity: measure ? measure.quantity : null,
    frameIds: (window.WandRules ? WandRules.frameIds(c) : [c.frameA, c.frameB].filter(Boolean)),
  };
  if (!measure) {
    return { ...base, status: 'invalid', pass: false, target: null, actual: null, residual: null,
             message: 'Regeltyp wird nicht geprüft.' };
  }
  if (!fa || (needsB && !fb) || (needsCD && (!fc || !fd)) || (c.frameC && !fc)) {
    return { ...base, status: 'invalid', pass: false, target: null, actual: null, residual: null,
             message: 'Rahmen der Regel fehlt.' };
  }
  const target = measure.target(c, fa, fb, wall, fc, fd);
  const actual = measure.actual(fa, fb, wall, fc, fd, c);
  if (!Number.isFinite(target) || !Number.isFinite(actual)) {
    return { ...base, status: 'invalid', pass: false, target: null, actual: null, residual: null,
             message: 'Regel hat keinen gültigen Wert.' };
  }
  // "At least" rules (MIN_DIST_EDGE) only fail when the distance is too small.
  const residual = measure.atLeast ? Math.min(0, actual - target) : actual - target;
  const pass = Math.abs(residual) <= tol + 1e-9;
  return { ...base, status: pass ? 'pass' : 'fail', pass, target, actual, residual };
}

// Overlap depth of two rectangles (0 when they only touch or are apart).
function _overlapDepth(a, b) {
  const ox = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const oy = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return (ox > 0 && oy > 0) ? Math.min(ox, oy) : 0;
}

function _implicitChecks(s, tol) {
  const wall = s.wall;
  const frames = s.frames || [];
  const out = [];

  // 1. Every frame fully inside the wall.
  const outside = [];
  for (const f of frames) {
    const over = Math.max(0, -f.x, -f.y, (f.x + f.width) - wall.width, (f.y + f.height) - wall.height);
    if (over > tol) outside.push({ frameIds: [f.id], residual: over,
      message: `${_frameName(f)} ragt ${over.toFixed(1)} cm über die Wand.` });
  }
  out.push({ kind: 'implicit', check: 'inside-wall', label: 'Alle Rahmen innerhalb der Wand',
             pass: outside.length === 0, status: outside.length ? 'fail' : 'pass', failures: outside });

  // 2. No two frames overlap (an overlap is never reported as a gap).
  const overlaps = [];
  for (let i = 0; i < frames.length; i++) {
    for (let j = i + 1; j < frames.length; j++) {
      const d = _overlapDepth(frames[i], frames[j]);
      if (d > tol) overlaps.push({ frameIds: [frames[i].id, frames[j].id], residual: d,
        message: `${_frameName(frames[i])} und ${_frameName(frames[j])} überlappen um ${d.toFixed(1)} cm.` });
    }
  }
  out.push({ kind: 'implicit', check: 'no-overlap', label: 'Keine Überlappungen',
             pass: overlaps.length === 0, status: overlaps.length ? 'fail' : 'pass', failures: overlaps });

  // 3. Keep-clear zones (only when the wall has zones; zones.js).
  if (window.WandZones && WandZones.list(s).length) {
    const zones = WandZones.list(s);
    const { frameHits, drillHits, cableHits } = WandZones.findIssues(
      { zones, frames: [...WandZones.framesForCheck(frames, s), ...(window.WandLedge ? WandLedge.asFrames(s) : [])], wall }, tol);      // with the screws of the ledges
    if (zones.some(z => WandZones.kindOf(z).blocks === 'frame' || WandZones.kindOf(z).reach)) {
      out.push({ kind: 'implicit', check: 'zones-frames', label: 'Rahmen frei von Sperrzonen',
                 pass: frameHits.length === 0, status: frameHits.length ? 'fail' : 'pass', failures: frameHits });
    }
    // With a gallery rail nothing is drilled per picture.
    if (zones.some(z => WandZones.kindOf(z).blocks === 'drill') && !(window.WandRail && WandRail.isRail(s))) {
      out.push({ kind: 'implicit', check: 'zones-drill', label: 'Bohrpunkte ausserhalb der Bohrverbotszonen',
                 pass: drillHits.length === 0, status: drillHits.length ? 'fail' : 'pass', failures: drillHits });
      // Only a warning: it does not fail the layout (nobody knows where the cable is).
      if (zones.some(z => WandZones.cableLanes(z, wall).length)) {
        out.push({ kind: 'implicit', check: 'cable-lanes', label: 'Bohrpunkte abseits möglicher Leitungen',
                   pass: true, status: cableHits.length ? 'warn' : 'pass', failures: cableHits });
      }
    }
  }

  // 3a. Picture ledges: a hint when a standing picture reaches over the end (ledge.js).
  if (window.WandLedge && frames.some(f => WandLedge.under(f, s))) {
    const over = WandLedge.findIssues(s, tol);
    out.push({ kind: 'implicit', check: 'ledge-end', label: 'Bilder stehen ganz auf der Leiste',
               pass: true, status: over.length ? 'warn' : 'pass', failures: over });
  }

  // 3b. Gallery rail (only in rail mode; rail.js).
  if (window.WandRail && WandRail.isRail(s)) {
    const { aboveRail, crossings } = WandRail.findIssues(s, tol);
    out.push({ kind: 'implicit', check: 'rail-below', label: 'Alle Rahmen unter der Schiene',
               pass: aboveRail.length === 0, status: aboveRail.length ? 'fail' : 'pass', failures: aboveRail });
    out.push({ kind: 'implicit', check: 'rail-cords', label: 'Kein Seil läuft hinter einem fremden Bild',
               pass: crossings.length === 0, status: crossings.length ? 'fail' : 'pass', failures: crossings });
    // Load: only when the user entered a limit — the app assumes none.
    const load = WandRail.load(s);
    if (load.cordMaxKg != null || load.railMaxKgPerM != null) {
      out.push({ kind: 'implicit', check: 'rail-load', label: 'Seile und Schiene tragen das Gewicht',
                 pass: load.overloads.length === 0, status: load.overloads.length ? 'fail' : 'pass', failures: load.overloads });
    }
  }

  // 3c. Walls joined at corners (room.js): what meets or hides in a corner. Only for a wall in a row.
  const wallId = window.WandRoom ? WandRoom.idOf(s) : null;
  if (wallId && WandRoom.row(WandRoom.root(s), wallId)) {
    const c = WandRoom.cornerFindings(s, wallId), q = n => `„${n}“`;
    const hit = c.collisions.map(x => ({ frameIds: [x.mine.id], wallId: x.wallId,
      message: `${q(x.mine.name)} und ${q(x.theirs.name)} an Wand ${x.letter} stossen in der Ecke zusammen. Beide können so nicht hängen.` }));
    out.push({ kind: 'implicit', check: 'corner-pictures', label: 'Über Eck: Bilder stossen nicht zusammen',
               pass: hit.length === 0, status: hit.length ? 'fail' : 'pass', failures: hit });
    const soft = [
      ...c.touching.map(x => ({ frameIds: x.mine.kind === 'picture' ? [x.mine.id] : [], wallId: x.wallId,
        message: x.mine.kind === 'picture' ? `${q(x.mine.name)} stösst an ${q(x.theirs.name)} von Wand ${x.letter}.`
          : x.theirs.kind === 'picture' ? `${q(x.mine.name)} steht im Weg von ${q(x.theirs.name)} an Wand ${x.letter}.`
          : `${q(x.mine.name)} und ${q(x.theirs.name)} von Wand ${x.letter} brauchen in der Ecke denselben Platz.` })),
      ...c.hidden.map(x => ({ frameIds: [x.mine.id], wallId: x.wallId,
        message: `${q(x.mine.name)} hängt hinter ${q(x.theirs.name)} von Wand ${x.letter} (steht ${Math.round(x.dist)} cm davor).` })),
    ];
    // Hints only: furniture can be moved, and a picture may hang behind a sofa on purpose.
    out.push({ kind: 'implicit', check: 'corner-furniture', label: 'Über Eck: Möbel und Bilder kommen sich nicht in den Weg',
               pass: true, status: soft.length ? 'warn' : 'pass', failures: soft });
  }

  // 4. Staircase safety distance (only on staircase walls).
  // The staircase code works on the open wall only; parked staircase walls are not joined into rows (room.js).
  if (s === window.state && typeof isStaircaseWall === 'function' && isStaircaseWall() &&
      typeof getFrameStaircaseViolation === 'function') {
    const stair = [];
    for (const f of frames) {
      const v = getFrameStaircaseViolation(f);
      if (v) stair.push({ frameIds: [f.id], severity: v.severity, message: v.message,
        residual: v.requiredSafetyDistanceCm - v.minBottomCornerDistanceCm });
    }
    out.push({ kind: 'implicit', check: 'staircase', label: 'Sicherheitsabstand zur Treppe',
               pass: stair.length === 0, status: stair.length ? 'fail' : 'pass', failures: stair });
  }
  return out;
}

/**
 * Evaluate all enabled rules + implicit checks.
 * @param {object} [s=window.state]
 * @returns {{toleranceCm:number, rules:object[], implicit:object[],
 *            summary:{rules:number, rulesPassed:number, implicit:number,
 *                     implicitPassed:number, allPass:boolean}}}
 */
WandChecks.evaluate = function (s) {
  s = s || window.state;
  const tol = WandChecks.getToleranceCm(s);
  const frames = new Map((s.frames || []).map(f => [f.id, f]));
  const rules = (s.constraints || []).filter(c => c && c.enabled !== false)
    .map(c => _evaluateRule(c, frames, s.wall, tol));
  const implicit = _implicitChecks(s, tol);
  const rulesPassed = rules.filter(r => r.pass).length;
  const implicitPassed = implicit.filter(r => r.pass).length;
  return {
    toleranceCm: tol,
    rules,
    implicit,
    warnings: implicit.filter(r => r.status === 'warn').reduce((n, r) => n + r.failures.length, 0),
    summary: {
      rules: rules.length, rulesPassed,
      implicit: implicit.length, implicitPassed,
      allPass: rulesPassed === rules.length && implicitPassed === implicit.length,
    },
  };
};
