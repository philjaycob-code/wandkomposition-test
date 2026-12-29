// ============================================================
// WANDKOMPOSITION – Export Preflight
// ============================================================
// Pure, side-effect-free checks that run BEFORE any export
// workflow generates a PDF. Replaces the loose `onWarn` strings
// that `createExportModelFromState` used to emit as a `|`-joined
// banner with a structured issue list:
//
//   { severity, type, message, frameId?, frameName?, actionLabel? }
//
//   severity:
//     'critical'  — must be fixed; export should be blocked
//     'warning'   — quality concern; export proceeds, banner shown
//     'info'      — neutral note; banner shown
//
// Why a separate module:
//   • `createExportModelFromState` already mutates nothing and is
//     consumed by every export workflow. We keep it untouched and
//     run preflight ABOVE it, on the produced model.
//   • Geometry checks live in mm because the model is already in mm.
//   • The modal can render a real list (icons, severities, focus
//     actions) instead of a single concatenated string.
//   • Future export workflows (roll plotter, custom paper) get the
//     same check set for free.
//
// Module boundary:
//   • This file produces issues — it does NOT render them. The
//     modal (export-modal.js) owns rendering + the disabled-button
//     state for blocking. Keeping it pure means tests can call
//     `runPreflight()` from Playwright without a DOM at all.
//
// Load order (WandExport.LATER): AFTER export-model.js and
// export-printshop.js (we read their helpers via `WandExport.*`).
// BEFORE export-modal.js (the modal dispatches into runPreflight on workflow change / open / before
// export).
// ============================================================
//
// Public API:
//   WandExport.runPreflight(model, options) → result
//
// model:    output of `createExportModelFromState`, or null
// options:
//   workflow:   'plan' | 'cards' | 'printshop' | 'noprint' | 'noprintpdf'
//   formatId:   for workshop printshop: 'auto' | 'A3'..'A0' | 'custom'
//
// result:
//   { issues: Issue[], hasCritical: boolean, hasWarning: boolean,
//     hasInfo: boolean, summary: string }
// ============================================================

window.WandExport = window.WandExport || {};

// Thresholds (mm). Tuned for residential drilling — change with care.
const EDGE_TOO_CLOSE_MM      = 20;  // drill < 20 mm from a WALL edge is risky
const COMP_VERY_SMALL_MM = 50;  // composition <50×50 mm — likely a unit mistake

/**
 * @param {object|null} model      output of createExportModelFromState
 * @param {object} [options]
 * @param {string} [options.workflow]
 * @param {string} [options.formatId]
 * @returns {{issues: object[], hasCritical: boolean, hasWarning: boolean, hasInfo: boolean, summary: string}}
 */
WandExport.runPreflight = function (model, options) {
  options = options || {};
  const issues = [];

  // -----------------------------------------------------------------
  // 1. Model existence / basic shape
  // -----------------------------------------------------------------
  if (!model || !model.frames || (model.frames.length === 0 && !(model.ledges || []).length)) {      // a ledge alone: on a wall with a gallery rail
    issues.push({
      severity: 'critical',
      type: 'no-frames',
      message: 'Keine Rahmen vorhanden. Bitte mindestens einen Rahmen anlegen.',
    });
    return _finalize(issues);
  }

  // Lengths in the sentences: as on the rest of the screen, in inches where the project is (the mode "Aufhängen" says them, too).
  const len = cm => (window.WandUnits && WandUnits.isImperial() ? WandUnits.screenLength(cm) : `${cm.toFixed(1)} cm`);
  const wall = model.wall || {};
  const wallW = wall.widthMm;
  const wallH = wall.heightMm;
  // The wall was measured narrower than planned: in the plan this place still looks fine, so the sentence says why it is not.
  const beyond = right => (short(right) ? { measured: wallW / 10 } : {});
  const short = right => (wall.plannedMm > wallW && right > wallW && right <= wall.plannedMm + 0.5 ? `, sie ist mit ${len(wallW / 10)} gemessen` : '');

  // -----------------------------------------------------------------
  // 2. Wall sanity
  // -----------------------------------------------------------------
  if (!Number.isFinite(wallW) || wallW <= 0 ||
      !Number.isFinite(wallH) || wallH <= 0) {
    issues.push({
      severity: 'critical',
      type: 'wall-invalid',
      message: `Wandgrösse ungültig (${wallW} × ${wallH} mm).`,
    });
    // Without a valid wall we can't run geometry checks below;
    // return early with anything else we've found.
    return _finalize(issues);
  }

  // Walls joined at corners (room.js): two pictures that meet, furniture in the way. Never blocks.
  if (model.room && model.checks) for (const c of model.checks.implicit) {
    if (c.check === 'corner-pictures' || c.check === 'corner-furniture') for (const f of c.failures) issues.push({ severity: c.check === 'corner-pictures' ? 'warning' : 'info', type: c.check, message: f.message });
  }

  // -----------------------------------------------------------------
  // 3. Per-frame checks
  // -----------------------------------------------------------------
  for (const f of model.frames) {
    const fEndX = f.xMm + f.widthMm;
    const fEndY = f.yMm + f.heightMm;
    const fullyOutside =
      fEndX <= 0 || f.xMm >= wallW ||
      fEndY <= 0 || f.yMm >= wallH;
    const partlyOutside =
      f.xMm < 0 || f.yMm < 0 || fEndX > wallW || fEndY > wallH;

    if (fullyOutside) {
      issues.push({
        severity: 'critical',
        type: 'frame-outside-wall',
        ...beyond(fEndX),
        message: `"${f.name}" liegt komplett ausserhalb der Wand${short(fEndX)}.`,
        frameId: f.id,
        frameName: f.name,
        actionLabel: 'Rahmen verschieben',
      });
    } else if (partlyOutside) {
      issues.push({
        severity: 'warning',
        type: 'frame-partly-outside-wall',
        ...beyond(fEndX),
        message: `"${f.name}" ragt über den Wandrand hinaus${short(fEndX) && `. Die Wand ist mit ${len(wallW / 10)} gemessen`}.`,
        frameId: f.id,
        frameName: f.name,
        actionLabel: 'Rahmen anpassen',
      });
    }

    // Each drill point: outside wall? near edge? With a gallery rail it is the hook on the cord, and nothing is drilled.
    const onRail = !!(window.WandRail && WandRail.isRail(WandExport.sourceOf(model)));
    for (const dp of WandExport.shownHoles(f)) {                        // Zuhause: an assumed hole is no finding
      const x = dp.absXMm;
      const y = dp.absYMm;
      const hanger = y + (model.hookMm || 0);                            // the point is the nail; with a picture hook the picture hangs lower
      const outside = onRail || !window.WandShape ? x < 0 || x > wallW || y < 0 || y > wallH : !WandShape.onWall(x / 10, y / 10, { width: wallW / 10, height: wallH / 10 });
      if (outside) {
        issues.push({
          severity: 'critical',
          type: 'drill-point-outside-wall', ...beyond(x),
          // The place of the hanger lies in the wall when only the hook's nail does not: then that is the reason to say.
          message: Math.abs(y) <= 0.5 && hanger > 0.5 && model.hookMm && x >= 0 && x <= wallW ? `"${f.name}": Mit dem Bilderhaken liegt das Loch genau auf der Kante zur Decke. Häng das Bild tiefer.`
            : y < 0 && hanger >= 0 && model.hookMm && x >= 0 && x <= wallW ? `"${f.name}": Mit dem Bilderhaken kommt der Nagel ${len(-y / 10)} über die Decke hinaus. Häng das Bild tiefer.`
            : `"${f.name}": ${onRail ? 'Der Haken' : 'Bohrpunkt'} liegt ausserhalb der Wand ` +
                   `(${len(x / 10)} / ${len(y / 10)})${short(x)}.`,
          frameId: f.id,
          frameName: f.name,
          actionLabel: 'Aufhängung prüfen',
        });
        continue; // an out-of-wall point is critical regardless of edge proximity
      }
      const fromEdgeMm = Math.min(x, wallW - x, y, wallH - y);
      if (fromEdgeMm < EDGE_TOO_CLOSE_MM) {
        const why = wall.plannedMm && fromEdgeMm === wallW - x ? { measured: wallW / 10, ...(Math.min(x, wall.plannedMm - x, y, wallH - y) < EDGE_TOO_CLOSE_MM ? { also: true } : {}) } : null;
        issues.push({
          severity: 'warning',
          type: 'drill-point-near-wall-edge',
          message: `"${f.name}": ${onRail ? 'Der Haken liegt' : 'Bohrpunkt'} nur ${fromEdgeMm.toFixed(0)} mm vom Wandrand. ` +
                   `Empfohlen: mindestens ${EDGE_TOO_CLOSE_MM} mm Abstand.${WandShape.widthWhy(why)}`, ...why,
          frameId: f.id,
          frameName: f.name,
        });
      }
    }
  }

  // The screws of a ledge are holes, too: past the end of the wall and on its very edge there is nothing to drill in (WandShape.onWall, as in "Aufhängen").
  for (const l of model.ledges || []) {
    const d = l.drillPoints.find(p => !WandShape.onWall(p.absXMm / 10, p.absYMm / 10, { width: wallW / 10, height: wallH / 10 }));
    if (d) issues.push({ severity: 'critical', type: 'drill-point-outside-wall', ledge: true, ...beyond(d.absXMm), frameId: l.id, frameName: l.label, actionLabel: 'Leiste verschieben',
      message: `„${l.label}“: Ein Loch liegt ausserhalb der Wand (${len(d.absXMm / 10)} / ${len(d.absYMm / 10)})${short(d.absXMm)}.` });
  }

  // -----------------------------------------------------------------
  // 3b. Frames must not overlap (physically impossible to hang).
  //     Critical: the drill plan would be wrong. Touching edges are fine;
  //     overlap depth must exceed 0.5 mm (WandChecks default tolerance).
  //     Zuhause and Gratis: the user may want it so. A warning that names
  //     the pictures; home-export.js asks once before printing.
  // -----------------------------------------------------------------
  const OVERLAP_TOL_MM = 0.5;

  // What is built in or stands there and has no place on the wall as it was measured: one of the figures is wrong, and with it where a cable is.
  const wide = wall.plannedMm && window.WandZones ? WandChecks.outsideText(WandChecks.outside(WandZones.list(WandExport.sourceOf(model)).filter(z => z.kind !== 'no-drill' && !(window.WandLedge && WandLedge.is(z))), { width: wallW / 10, height: wallH / 10 })) : '';
  if (wide) issues.push({ severity: 'warning', type: 'things-outside-measured', measured: wallW / 10, message: `Die Wand ist mit ${len(wallW / 10)} gemessen. ${wide} Miss nach, wo das wirklich ist.` });

  // -----------------------------------------------------------------
  // 3a. A sloped ceiling (wall-shape.js). `wall` is the full rectangle,
  //     so nothing above notices a picture up there: its hole lies in the
  //     roof or in the air, or the picture does not fit where it lies.
  //     Critical, for every format and the mode "Aufhängen" (wallCheck).
  //     With a gallery rail as well: the picture hangs just there. One
  //     that hangs already is only said, as everywhere.
  // -----------------------------------------------------------------
  if (window.WandShape) {
    const w = { slope: ((WandExport.sourceOf(model) || {}).wall || {}).slope, width: wallW / 10, height: wallH / 10, ...(wall.plannedMm ? { plannedWidth: wall.plannedMm / 10 } : {}) }, box = q => ({ name: q.name, shape: q.shape, x: q.xMm / 10, y: q.yMm / 10, width: q.widthMm / 10, height: q.heightMm / 10 });
    for (const [q, ledge] of [...(model.ledges || []).map(l => [{ ...l, name: l.label }, true]), ...model.frames.map(f => [f, false])]) {      // the ledge first: what stands on it comes along (SG-3)
      const m = WandShape.misfit(box(q), w, WandExport.shownHoles(q).map(d => ({ x: d.absXMm / 10, y: d.absYMm / 10 })));
      if (!m) continue;
      const byWidth = m.measured ? { measured: m.measured } : {};
      const said = q.hangs && WandChecks.hungSlopeText(q, m, WandExport.sourceOf(model));
      if (said) issues.push({ severity: 'warning', type: 'frame-hung-over-slope', ...byWidth, message: said, frameId: q.id, frameName: q.name });
      else if (!q.hangs) issues.push({ severity: 'critical', type: 'frame-above-slope', ...byWidth, message: WandShape.misfitText(m, ledge ? `„${q.name}“` : WandChecks.called(q.name), ledge), frameId: q.id, frameName: q.name, ...(ledge ? { ledge } : {}), actionLabel: 'Rahmen verschieben' });
    }
  }

  // 3b. What was hung and lies elsewhere in the plan since gets a new hole on every sheet (WandExport.hangs): only said.
  const went = WandExport.elsewhereText([...model.frames, ...(model.ledges || [])].filter(q => q.elsewhere).map(q => q.name || q.label));
  if (went) issues.push({ severity: 'warning', type: 'hung-elsewhere', message: went, ids: [...model.frames, ...(model.ledges || [])].filter(q => q.elsewhere).map(q => q.id) });

  const fr = model.frames, soft = WandChecks.onlyWarns();
  const inCm = f => ({ id: f.id, name: f.name, x: f.xMm / 10, y: f.yMm / 10, width: f.widthMm / 10, height: f.heightMm / 10, widthMm: f.widthMm });      // widthMm: it has its number already (WandChecks.title)
  if (soft) {
    // `pairs`: which two pictures of which wall and idea. A confirmation goes by them, not by the sentence: on paper the pictures
    // count from the left, so another pile can read exactly the same. Two that hang already are said, but not in `pairs`: nothing to decide.
    const hangs = new Set(fr.filter(f => f.hangs).map(f => f.id));
    const src = WandExport.sourceOf(model), where = `${(window.WandRoom && WandRoom.idOf(src)) || ''}|${src.activeVariantId || ''}`;
    for (const p of WandChecks.overlapPiles(WandChecks.overlapPairs(fr.map(inCm)))) {
      const issue = { severity: 'warning', type: 'frames-overlap', message: WandChecks.overlapTexts(p.pairs)[0], ids: [...p.frames].map(f => f.id),
      pairs: p.pairs.filter(q => !q.every(i => hangs.has(i.id))).map(([a, b]) => `${where}|${[a.id, b.id].sort().join('|')}`), actionLabel: 'Rahmen verschieben' };
      if (window.WandWarn && WandWarn.accepted(src, issue)) issue.pairs = [];      // "So lassen": nothing left to decide
      issues.push(issue);
    }
  }
  for (let i = 0; i < (soft ? 0 : fr.length); i++) {
    for (let j = i + 1; j < fr.length; j++) {
      const a = fr[i], b = fr[j];
      const ox = Math.min(a.xMm + a.widthMm, b.xMm + b.widthMm) - Math.max(a.xMm, b.xMm);
      const oy = Math.min(a.yMm + a.heightMm, b.yMm + b.heightMm) - Math.max(a.yMm, b.yMm);
      const depth = Math.min(ox, oy);
      if (ox > 0 && oy > 0 && depth > OVERLAP_TOL_MM) {
        issues.push({
          severity: 'critical',
          type: 'frames-overlap',
          message: `"${a.name}" und "${b.name}" überlappen um ${len(depth / 10)}.`,
          frameId: a.id,
          frameName: a.name,
          actionLabel: 'Rahmen verschieben',
        });
      }
    }
  }

  // The nail of a poster rail behind the picture over it (hardware.js).
  for (const f of model.frames) if (f.hardware && f.hardware.type === 'poster-rail' && !WandExport.nailGap(f)) for (const d of f.drillPoints) for (const q of model.frames) if (q.id !== f.id && d.absXMm > q.xMm && d.absXMm < q.xMm + q.widthMm && d.absYMm > q.yMm && d.absYMm < q.yMm + q.heightMm)
    issues.push({ severity: 'warning', type: 'drill-behind-picture', message: `Das Loch von „${f.name}“ liegt hinter „${q.name}“.`, ids: [f.id, q.id], frameId: f.id, frameName: f.name, actionLabel: 'Rahmen verschieben' });

  // -----------------------------------------------------------------
  // 3c. Keep-clear zones (zones.js): no frame in a furniture / window /
  //     door zone (+ clearance), no drill point in an outlet / no-drill
  //     zone (+ clearance). Critical: hanging it as planned hits the
  //     sofa, the window frame or a cable. Same 0.5 mm tolerance.
  //     Zuhause and Gratis: near to furniture is only a warning; windows,
  //     doors, switches and every hole (also one inside a lamp, a
  //     radiator, a mirror: `body`) stay critical, but not under a
  //     picture that hangs already (WandChecks.hungOver): a warning.
  // -----------------------------------------------------------------
  if (window.WandZones && Array.isArray(model.zones) && model.zones.length) {
    const cm = mm => mm / 10;
    const zones = model.zones.map(z => ({ id: z.id, kind: z.kind, label: z.label,
      x: cm(z.xMm), y: cm(z.yMm), width: cm(z.widthMm), height: cm(z.heightMm), clearanceCm: cm(z.clearanceMm), cables: z.cables, furniture: z.furniture, niche: z.niche, ...(z.orYMm === undefined ? {} : { orY: cm(z.orYMm) }), ...(z.moved ? { moved: { x: cm(z.moved.xMm), y: cm(z.moved.yMm), to: cm(z.moved.toMm) } } : {}) }));
    const byWidth = h => (h && h.measured ? { measured: h.measured, ...(h.also ? { also: true } : {}) } : {}), anyWidth = hits => byWidth(hits.find(h => h.measured && !h.also) || hits.find(h => h.measured));      // the way to the width (home-export.js, home-ready.js): only where the other width helps, so not with `also`
    const rail = !!(window.WandRail && WandRail.isRail(WandExport.sourceOf(model)));      // then the pictures hang on cords: no holes of theirs
    const frames = model.frames.map(f => ({ id: f.id, name: `"${f.name}"`,
      x: cm(f.xMm), y: cm(f.yMm), width: cm(f.widthMm), height: cm(f.heightMm), guess: !!WandExport.nailGap(f),
      drillPoints: rail ? [] : WandExport.shownHoles(f).map(dp => ({ x: cm(dp.absXMm), y: cm(dp.absYMm) })) }));
    const byId = new Map(model.frames.map(f => [f.id, f]));
    // Entered screw holes of the picture ledges count like any hole (ledge.js).
    for (const l of model.ledges || []) if (l.drillPoints.length) {
      frames.push({ id: l.id, name: `"${l.label}"`, x: cm(l.xMm), y: cm(l.yMm), width: 0, height: 0, ledge: { width: cm(l.widthMm), height: cm(l.heightMm) }, drillPoints: l.drillPoints.map(dp => ({ x: cm(dp.absXMm), y: cm(dp.absYMm) })) });
      byId.set(l.id, { id: l.id, name: l.label });
    }
    const wall = { width: cm(model.wall.widthMm), height: cm(model.wall.heightMm) };
    const { frameHits, drillHits, cableHits, rimHits } = WandZones.findIssues({ zones, frames, wall, len }, OVERLAP_TOL_MM / 10);
    const near = soft ? WandChecks.nearFurniture(model.frames.map(inCm), zones) : [];
    // Which pictures a sentence is about: those of its thing and kind (home-warn.js puts the sign on them).
    const about = (hits, kind, texts, message) => [...new Set([...new Set(hits.map(h => h.z))].flatMap(z => [...new Set(hits.filter(h => h.z === z).map(kind))].map(k => hits.filter(h => h.z === z && kind(h) === k))).filter(g => texts(g)[0] === message).flat().map(h => h.f.id))];
    for (const message of WandChecks.nearTexts(near)) issues.push({ severity: 'warning', type: 'frame-near-furniture', ids: about(near, h => !!h.behind, WandChecks.nearTexts, message), ...anyWidth(near), message, actionLabel: 'Rahmen verschieben' });
    // What hangs already lies there for sure, and nothing is drilled for it: said by name, and the others can go on.
    const up = WandChecks.hungOver(model.frames.map(inCm), zones, f => !!byId.get(f.id).hangs, OVERLAP_TOL_MM / 10);
    for (const h of WandZones.once(soft ? frameHits.filter(q => zones.find(z => z.id === q.zoneId).kind !== 'furniture' && !up.some(u => u.z.id === q.zoneId && u.f.id === q.frameIds[0])) : frameHits)) {
      const f = byId.get(h.frameIds[0]);
      issues.push({ severity: 'critical', type: 'frame-overlaps-zone', message: h.message, ...byWidth(h),
                    frameId: f.id, frameName: f.name, actionLabel: 'Rahmen verschieben' });
    }
    for (const h of WandZones.once(rimHits)) if (!byId.get(h.frameIds[0]).hangs || (!soft && !h.own)) issues.push({ severity: 'warning', type: 'frame-near-rim', message: h.message, frameId: h.frameIds[0], frameName: byId.get(h.frameIds[0]).name });
    for (const message of WandChecks.hungOverTexts(up)) issues.push({ severity: 'warning', type: 'frame-hung-over-zone', ids: about(up, h => h.by, WandChecks.hungOverTexts, message), ...anyWidth(up), message, actionLabel: 'Rahmen verschieben' });
    // The exact place of the holes and of the thing (cm): somebody's "Trotzdem bohren" (home-warn.js) counts for this and nothing else.
    // Two outlets of one name make one sentence (WandZones.once): every one the sentence stands for belongs to it.
    const spot = (h, hits) => { const t = v => v.toFixed(1), f = frames.find(q => q.id === h.frameIds[0]), same = new Set(hits.filter(q => q.frameIds[0] === h.frameIds[0] && q.message === h.message).map(q => q.zoneId));
      return [...f.drillPoints.map(p => `${t(p.x)},${t(p.y)}`), ...zones.filter(z => same.has(z.id)).map(z => `${z.id}:${[z.x, z.y, z.width, z.height, z.clearanceCm].map(t)}`)].join(';'); };
    for (const h of WandZones.once(drillHits)) {
      const f = byId.get(h.frameIds[0]), issue = { severity: 'critical', type: 'drill-point-in-no-drill-zone', message: h.message, ...byWidth(h), at: spot(h, drillHits),
                    frameId: f.id, frameName: f.name, actionLabel: 'Rahmen verschieben' };
      if (soft && window.WandWarn && WandWarn.accepted(WandExport.sourceOf(model), issue)) issue.severity = 'warning';
      issues.push(issue);
    }
    // A cable may run there: a warning, the user can check with a detector.
    for (const h of WandZones.once(cableHits)) {
      const f = byId.get(h.frameIds[0]);
      issues.push({ severity: 'warning', type: 'drill-point-near-cable', ...byWidth(h), at: spot(h, cableHits), message: `${h.message} Vor dem Bohren mit einem Ortungsgerät prüfen.`,
                    frameId: f.id, frameName: f.name, actionLabel: 'Rahmen verschieben' });
    }
    // The flue above a fireplace: a warning, too, in its own words.
    const flues = WandZones.flueHits({ zones, frames, wall });
    for (const h of WandZones.once(flues)) {
      const f = byId.get(h.frameIds[0]);
      issues.push({ severity: 'warning', type: 'drill-point-near-flue', ...byWidth(h), at: spot(h, flues), message: h.message, frameId: f.id, frameName: f.name, actionLabel: 'Rahmen verschieben' });
    }
  }

  // -----------------------------------------------------------------
  // 3d. Hanging hardware (hardware.js). Honest output, spec §6:
  //     - invalid values (drop / inset outside the frame) → critical
  //     - not measured → warning: the PDF is a "Rahmenkanten-Plan"
  //     - wire not measured under load → info: drill points "geschätzt"
  //     - no hardware → info: frame edges only, no drill point
  // -----------------------------------------------------------------
  const assumed = model.frames.filter(f => f.sizeAssumed);
  if (assumed.length) {
    issues.push({ severity: 'warning', type: 'size-assumed',
      message: `Grösse nur angenommen bei ${assumed.map(f => `"${f.name}" (${WandUnits.formatValue(f.widthMm / 10, 0)} × ${WandUnits.formatValue(f.heightMm / 10, 0)} ${WandUnits.unitLabel()})`).join(', ')}. Miss die Bilder mit Rahmen, bevor du bohrst: Stimmt die Grösse nicht, stimmen auch die Löcher nicht.` });
  }
  // "Hier nicht bohren" (mode "Aufhängen"): nothing is wrong with the plan, but nobody may miss it.
  const stop = WandExport.noDrillNames(model);
  if (stop.length) issues.push({ severity: 'info', type: 'no-drill-said', message: WandExport.noDrillNote(stop) });
  const byStatus = st => model.frames.filter(f => f.hardware && f.hardware.status === st);
  const names = list => list.map(f => `"${f.name}"`).join(', ');
  for (const f of byStatus('invalid')) {
    issues.push({ severity: WandExport.fillIn() ? 'warning' : 'critical', type: 'hardware-invalid', frameId: f.id, frameName: f.name,
      message: `"${f.name}": Aufhängung ungültig — Bohrpunkt liegt nicht innerhalb des Rahmens.`,
      actionLabel: 'Rahmentyp prüfen' });
  }
  const unmeasured = byStatus('unmeasured');
  if (unmeasured.length) {
    issues.push({ severity: 'warning', type: 'hardware-not-measured',
      message: `Rahmenkanten-Plan: Aufhängung nicht gemessen bei ${names(unmeasured)}. ` +
               'Bohrpunkte beruhen auf Standardwerten (~). Abstand von der Oberkante zum Aufhänger am echten Rahmen messen.' });
  }
  const estimated = byStatus('estimated');
  if (estimated.length) {
    issues.push({ severity: 'info', type: 'hardware-estimated',
      message: `Draht nicht unter Last gemessen bei ${names(estimated)} — Bohrpunkte sind geschätzt (~).` });
  }
  const edgeOnly = byStatus('edge-only');
  if (edgeOnly.length) {
    issues.push({ severity: 'info', type: 'hardware-edge-only',
      message: `Ohne Aufhängung: ${names(edgeOnly)} — nur Rahmenkanten, keine Bohrpunkte.` });
  }

  const standing = byStatus('standing');
  if (standing.length) {
    issues.push({ severity: 'info', type: 'hardware-standing',
      message: `Auf der Leiste: ${names(standing)} — kein eigenes Bohrloch. Die Leiste selbst nach ihrer Anleitung montieren.` });
  }

  // -----------------------------------------------------------------
  // 4. Composition extent sanity (catches stale cm/mm confusion)
  //    Severity is `warning` (was `info` until r2): the message
  //    explicitly suggests a unit-input mistake and a 50 mm composition
  //    is almost never intentional in this app's domain (residential
  //    wall arrangements). Promoting to warning makes it stand out
  //    in the structured banner without blocking export.
  //
  //    Reads the tight `composition` slice of the shared helper output
  //    so preflight, renderer, modal preview, and strategy planner all
  //    measure the same geometry. Falls back to the legacy getter when
  //    the shared module isn't loaded (defensive — script order
  //    guarantees it normally is).
  // -----------------------------------------------------------------
  const _sharedPb = _getSharedPrintBounds(model);
  const compForSanity = _sharedPb
    ? _sharedPb.composition
    : (typeof WandExport.getCompositionBounds === 'function'
        ? WandExport.getCompositionBounds(model.frames)
        : null);
  if (compForSanity &&
      (compForSanity.widthMm < COMP_VERY_SMALL_MM ||
       compForSanity.heightMm < COMP_VERY_SMALL_MM)) {
    issues.push({
      severity: 'warning',
      type: 'composition-very-small',
      message: `Komposition ist sehr klein (${compForSanity.widthMm.toFixed(0)} × ${compForSanity.heightMm.toFixed(0)} mm). ` +
               `Sind die Rahmenmasse korrekt in cm eingegeben?`,
    });
  }

  // -----------------------------------------------------------------
  // 5. Workflow-specific checks
  // -----------------------------------------------------------------
  const workflow = options.workflow || null;

  if (workflow === 'printshop' && _sharedPb) {
    const fmtId = options.formatId || 'auto', roll = options.customRollWidthMm;
    // An invalid width comes first: whether the template fits cannot be said then.
    if (fmtId === 'ROLL_CUSTOM' && !WandExport.isValidCustomRollWidthMm(roll)) {
      issues.push({
        severity: 'critical',
        type: 'invalid-custom-roll-width',
        message: `Ungültige Rollenbreite. Bitte Wert zwischen ${WandExport.ROLL_CUSTOM_MIN_MM} und ${WandExport.ROLL_CUSTOM_MAX_MM} mm eingeben.`,
      });
      return _finalize(issues);
    }
    const paper = WandExport.printShopPlan(model, fmtId, roll);      // the same answer the pages are made from
    // Critical: the export would give no file (renderPrintShopPdf).
    if (!paper.fits) issues.push({ severity: 'critical', type: 'printshop-format-too-small', message: WandExport.tooSmallText(paper) });
    // Info: every strip is 1:1, that is a plan and not a problem.
    else if (paper.layout) issues.push({ severity: 'info', type: 'printshop-multi-strip', message: `Die Schablone wird in ${paper.layout.stripCount} Bahnen aufgeteilt. Alle Bahnen bleiben 1:1. Nicht skalieren.` });
    if (paper.hMm > WandExport.PAGE_MAX_MM) issues.push({ severity: 'warning', type: 'printshop-page-long', message: `Eine Seite wird ${(paper.hMm / 1000).toFixed(1).replace('.', ',')} m lang. Über 5 m zeigen manche Programme nicht alles. Frag die Druckerei, bevor sie druckt.` });
  }

  return _finalize(issues);
};

/**
 * May this wall be drilled as it is planned? The answer of "Plan drucken", asked by the card "Bereit zum Aufhängen"
 * (home-ready.js) and by the mode "Aufhängen" (hang-mode.js), so none of them says ready where the plan says no.
 * What is critical is decided in runPreflight above and nowhere else.
 * @param {object} s  a wall's state (the open one or a parked one)
 * @returns {{hasCritical: boolean, critical: object[], issues: object[]}}  issues: with what is only said
 */
WandExport.wallCheck = function (s) {
  const quiet = { onWarn() {}, onError() {} }, model = WandExport.createExportModelFromState(s, quiet);
  const r = WandExport._preflightOf(model, 'plan', 'auto', NaN);
  return { hasCritical: r.hasCritical, issues: r.issues, critical: r.issues.filter(i => i.severity === 'critical') };
};

// Shared print-bounds entry point for preflight. Wraps the central
// `calculatePrintBounds` helper with the preflight padding constant so
// both `composition-very-small` and `printshop-format-too-small`
// measure the same geometry as the renderer + modal preview. Returns
// `null` when the helper isn't loaded or the model has no frames —
// callers fall back to their own legacy code path.
function _getSharedPrintBounds(model) {
  if (!model || !Array.isArray(model.frames) || !WandExport.printItems(model).length) return null;
  if (typeof WandExport.calculatePrintBounds !== 'function') return null;
  const pad = typeof WandExport.PREFLIGHT_PADDING_MM === 'number'
    ? WandExport.PREFLIGHT_PADDING_MM
    : 50;
  try {
    return WandExport.calculatePrintBounds(WandExport.printBoxes(model), {
      paddingMm: pad,
      wallMm: model.wall || null,
    });
  } catch (_) {
    return null;
  }
}

function _finalize(issues) {
  const hasCritical = issues.some(i => i.severity === 'critical');
  const hasWarning  = issues.some(i => i.severity === 'warning');
  const hasInfo     = issues.some(i => i.severity === 'info');
  const counts = {
    critical: issues.filter(i => i.severity === 'critical').length,
    warning:  issues.filter(i => i.severity === 'warning').length,
    info:     issues.filter(i => i.severity === 'info').length,
  };
  const parts = [];
  if (counts.critical) parts.push(`${counts.critical} kritisch`);
  if (counts.warning)  parts.push(`${counts.warning} Warnung${counts.warning === 1 ? '' : 'en'}`);
  if (counts.info)     parts.push(`${counts.info} Hinweis${counts.info === 1 ? '' : 'e'}`);
  const summary = parts.length ? parts.join(' · ') : 'Keine Probleme';
  return { issues, hasCritical, hasWarning, hasInfo, summary };
}
