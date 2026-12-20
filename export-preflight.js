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
//   • Calibration accuracy classification stays in
//     export-calibration.js. We only READ
//     `WandExport._calibration` to surface the result here.
//
// Load order (index.html): AFTER export-model.js, export-tiled.js,
// export-printshop.js, export-calibration.js (we read their
// helpers via `WandExport.*`). BEFORE export-modal.js (the modal
// dispatches into runPreflight on workflow change / open / before
// export).
// ============================================================
//
// Public API:
//   WandExport.runPreflight(model, options) → result
//
// model:    output of `createExportModelFromState`, or null
// options:
//   workflow:   'cards' | 'tiled' | 'printshop' | 'noprint' | 'noprintpdf'
//   formatId:   for workshop printshop: 'auto' | 'A3'..'A0' | 'custom'
//   tiledEstimate:  optional { portrait:{total}, landscape:{total} }
//                   pre-computed page counts from estimateA4PageCount
//
// result:
//   { issues: Issue[], hasCritical: boolean, hasWarning: boolean,
//     hasInfo: boolean, summary: string }
// ============================================================

window.WandExport = window.WandExport || {};

// Thresholds (mm). Tuned for residential drilling — change with care.
const EDGE_TOO_CLOSE_MM      = 20;  // drill < 20 mm from a WALL edge is risky
const TILE_EDGE_TOO_CLOSE_MM = 15;  // drill < 15 mm from an A4-TILE edge is risky
                                    // (the PDF-time hint in generateTileGrid
                                    //  uses 30 mm — looser, informational only.
                                    //  Preflight is stricter and pre-export.)
const A4_TILE_INFO_AT   = 12;   // >12 tiled pages — info
const A4_TILE_WARN_AT   = 24;   // >24 tiled pages — warning
const COMP_VERY_SMALL_MM = 50;  // composition <50×50 mm — likely a unit mistake

/**
 * @param {object|null} model      output of createExportModelFromState
 * @param {object} [options]
 * @param {string} [options.workflow]
 * @param {string} [options.formatId]
 * @param {object} [options.tiledEstimate]
 * @returns {{issues: object[], hasCritical: boolean, hasWarning: boolean, hasInfo: boolean, summary: string}}
 */
WandExport.runPreflight = function (model, options) {
  options = options || {};
  const issues = [];

  // -----------------------------------------------------------------
  // 1. Model existence / basic shape
  // -----------------------------------------------------------------
  if (!model || !model.frames || model.frames.length === 0) {
    issues.push({
      severity: 'critical',
      type: 'no-frames',
      message: 'Keine Rahmen vorhanden. Bitte mindestens einen Rahmen anlegen.',
    });
    return _finalize(issues);
  }

  const wall = model.wall || {};
  const wallW = wall.widthMm;
  const wallH = wall.heightMm;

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
        message: `"${f.name}" liegt komplett ausserhalb der Wand.`,
        frameId: f.id,
        frameName: f.name,
        actionLabel: 'Rahmen verschieben',
      });
    } else if (partlyOutside) {
      issues.push({
        severity: 'warning',
        type: 'frame-partly-outside-wall',
        message: `"${f.name}" ragt über den Wandrand hinaus.`,
        frameId: f.id,
        frameName: f.name,
        actionLabel: 'Rahmen anpassen',
      });
    }

    // Each drill point: outside wall? near edge?
    for (const dp of (f.drillPoints || [])) {
      const x = dp.absXMm;
      const y = dp.absYMm;
      const outside = x < 0 || x > wallW || y < 0 || y > wallH;
      if (outside) {
        issues.push({
          severity: 'critical',
          type: 'drill-point-outside-wall',
          message: `"${f.name}": Bohrpunkt liegt ausserhalb der Wand ` +
                   `(${(x / 10).toFixed(1)} cm / ${(y / 10).toFixed(1)} cm).`,
          frameId: f.id,
          frameName: f.name,
          actionLabel: 'Aufhängung prüfen',
        });
        continue; // an out-of-wall point is critical regardless of edge proximity
      }
      const fromEdgeMm = Math.min(x, wallW - x, y, wallH - y);
      if (fromEdgeMm < EDGE_TOO_CLOSE_MM) {
        issues.push({
          severity: 'warning',
          type: 'drill-point-near-wall-edge',
          message: `"${f.name}": Bohrpunkt nur ${fromEdgeMm.toFixed(0)} mm vom Wandrand. ` +
                   `Empfohlen: mindestens ${EDGE_TOO_CLOSE_MM} mm Abstand.`,
          frameId: f.id,
          frameName: f.name,
        });
      }
    }
  }

  // -----------------------------------------------------------------
  // 3b. Frames must not overlap (physically impossible to hang).
  //     Critical: the drill plan would be wrong. Touching edges are fine;
  //     overlap depth must exceed 0.5 mm (WandChecks default tolerance).
  // -----------------------------------------------------------------
  const OVERLAP_TOL_MM = 0.5;
  const fr = model.frames;
  for (let i = 0; i < fr.length; i++) {
    for (let j = i + 1; j < fr.length; j++) {
      const a = fr[i], b = fr[j];
      const ox = Math.min(a.xMm + a.widthMm, b.xMm + b.widthMm) - Math.max(a.xMm, b.xMm);
      const oy = Math.min(a.yMm + a.heightMm, b.yMm + b.heightMm) - Math.max(a.yMm, b.yMm);
      const depth = Math.min(ox, oy);
      if (ox > 0 && oy > 0 && depth > OVERLAP_TOL_MM) {
        issues.push({
          severity: 'critical',
          type: 'frames-overlap',
          message: `"${a.name}" und "${b.name}" überlappen um ${(depth / 10).toFixed(1)} cm.`,
          frameId: a.id,
          frameName: a.name,
          actionLabel: 'Rahmen verschieben',
        });
      }
    }
  }

  // -----------------------------------------------------------------
  // 3c. Keep-clear zones (zones.js): no frame in a furniture / window /
  //     door zone (+ clearance), no drill point in an outlet / no-drill
  //     zone (+ clearance). Critical: hanging it as planned hits the
  //     sofa, the window frame or a cable. Same 0.5 mm tolerance.
  // -----------------------------------------------------------------
  if (window.WandZones && Array.isArray(model.zones) && model.zones.length) {
    const cm = mm => mm / 10;
    const zones = model.zones.map(z => ({ id: z.id, kind: z.kind, label: z.label,
      x: cm(z.xMm), y: cm(z.yMm), width: cm(z.widthMm), height: cm(z.heightMm), clearanceCm: cm(z.clearanceMm), cables: z.cables }));
    const frames = model.frames.map(f => ({ id: f.id, name: `"${f.name}"`,
      x: cm(f.xMm), y: cm(f.yMm), width: cm(f.widthMm), height: cm(f.heightMm),
      drillPoints: (f.drillPoints || []).map(dp => ({ x: cm(dp.absXMm), y: cm(dp.absYMm) })) }));
    const byId = new Map(model.frames.map(f => [f.id, f]));
    // Entered screw holes of the picture ledges count like any hole (ledge.js).
    for (const l of model.ledges || []) if (l.drillPoints.length) {
      frames.push({ id: l.id, name: `"${l.label}"`, x: cm(l.xMm), y: cm(l.yMm), width: 0, height: 0, drillPoints: l.drillPoints.map(dp => ({ x: cm(dp.absXMm), y: cm(dp.absYMm) })) });
      byId.set(l.id, { id: l.id, name: l.label });
    }
    const wall = { width: cm(model.wall.widthMm), height: cm(model.wall.heightMm) };
    const { frameHits, drillHits, cableHits } = WandZones.findIssues({ zones, frames, wall }, OVERLAP_TOL_MM / 10);
    for (const h of frameHits) {
      const f = byId.get(h.frameIds[0]);
      issues.push({ severity: 'critical', type: 'frame-overlaps-zone', message: h.message,
                    frameId: f.id, frameName: f.name, actionLabel: 'Rahmen verschieben' });
    }
    for (const h of drillHits) {
      const f = byId.get(h.frameIds[0]);
      issues.push({ severity: 'critical', type: 'drill-point-in-no-drill-zone', message: h.message,
                    frameId: f.id, frameName: f.name, actionLabel: 'Rahmen verschieben' });
    }
    // A cable may run there: a warning, the user can check with a detector.
    for (const h of cableHits) {
      const f = byId.get(h.frameIds[0]);
      issues.push({ severity: 'warning', type: 'drill-point-near-cable', message: `${h.message} Vor dem Bohren mit einem Ortungsgerät prüfen.`,
                    frameId: f.id, frameName: f.name, actionLabel: 'Rahmen verschieben' });
    }
  }

  // -----------------------------------------------------------------
  // 3d. Hanging hardware (hardware.js). Honest output, spec §6:
  //     - invalid values (drop / inset outside the frame) → critical
  //     - not measured → warning: the PDF is a "Rahmenkanten-Plan"
  //     - wire not measured under load → info: drill points "geschätzt"
  //     - no hardware → info: frame edges only, no drill point
  // -----------------------------------------------------------------
  const byStatus = st => model.frames.filter(f => f.hardware && f.hardware.status === st);
  const names = list => list.map(f => `"${f.name}"`).join(', ');
  for (const f of byStatus('invalid')) {
    issues.push({ severity: 'critical', type: 'hardware-invalid', frameId: f.id, frameName: f.name,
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

  if (workflow === 'tiled') {
    if (options.tiledEstimate) {
      // The pre-computed estimate from the modal — prefer the smaller of the
      // two orientations (auto-pick mimics generateTileGrid's 'auto' logic).
      const portrait  = options.tiledEstimate.portrait;
      const landscape = options.tiledEstimate.landscape;
      const pick = (portrait && landscape && landscape.total < portrait.total) ? landscape : portrait;
      const total = pick && Number.isFinite(pick.total) ? pick.total : null;
      if (total != null) {
        if (total > A4_TILE_WARN_AT) {
          issues.push({
            severity: 'warning',
            type: 'tiled-too-many-pages',
            message: `A4-Schablone würde ${total} Seiten benötigen — sehr viele. ` +
                     `"Bohrkarten" oder Druckerei-Format empfohlen.`,
          });
        } else if (total > A4_TILE_INFO_AT) {
          issues.push({
            severity: 'info',
            type: 'tiled-many-pages',
            message: `A4-Schablone würde ${total} Seiten benötigen. ` +
                     `Das Zusammenkleben dauert etwas.`,
          });
        }
      }
    }

    // Drill-point-near-tile-edge check. Runs the same pure tile-grid
    // generator the PDF exporter uses (export-tiled.js), then walks the
    // result to compute the smallest distance from each drill point to
    // its containing tile's edge. Threshold is stricter than the
    // PDF-time hint (15 vs 30 mm) — preflight only flags genuinely
    // risky drilling cases.
    //
    // Edge model: we measure against the SAFE PRINT bounds of each
    // tile, not against `worldMaxX/Y`. `worldMaxX/Y` includes the 12 mm
    // overlap with the next tile — a drill point 10 mm before
    // `worldMaxX` lands inside the SAFE area of the next tile but is
    // really close to the seam users tape across. Measuring against
    // the safe-area edge (`safePrintMinX/Y` + page-size minus margin)
    // matches the real installation risk: that's where the cut/tape
    // line falls. Dedupe by (frameId, drillPointIndex) so a point that
    // appears in two overlapping tiles produces only one warning.
    _collectTileEdgeIssues(model, issues);
  }

  if (workflow === 'printshop') {
    // Print bounds via the shared helper so renderer + modal preview +
    // strategy planner + preflight all agree on the same numbers. The
    // previous inline `PAD = 50` lived here for V0; it's now
    // `WandExport.PREFLIGHT_PADDING_MM` and the bounds object carries
    // its own widthMm/heightMm so the fit-check needs no manual math.
    if (_sharedPb && typeof WandExport.getPrintShopPageSize === 'function') {
      const cb = _sharedPb.composition;
      {
        const needW = _sharedPb.print.widthMm;
        const needH = _sharedPb.print.heightMm;
        const fmtId = options.formatId || 'auto';

        // ROLL_CUSTOM gets a dedicated critical check up front: if the
        // user-supplied width is missing/NaN/out-of-range, fall through
        // here BEFORE the format-too-small fit check so we surface the
        // root cause rather than a misleading "doesn't fit" message.
        if (fmtId === 'ROLL_CUSTOM') {
          const w = options.customRollWidthMm;
          const min = WandExport.ROLL_CUSTOM_MIN_MM || 300;
          const max = WandExport.ROLL_CUSTOM_MAX_MM || 3000;
          if (typeof WandExport.isValidCustomRollWidthMm === 'function' &&
              !WandExport.isValidCustomRollWidthMm(w)) {
            issues.push({
              severity: 'critical',
              type: 'invalid-custom-roll-width',
              message: `Ungültige Rollenbreite. Bitte Wert zwischen ${min} und ${max} mm eingeben.`,
            });
            // Skip the fit-check below — the width is meaningless.
            return _finalize(issues);
          }
        }

        // 'auto' uses recommendPrintShopFormat which already picks a valid
        // size; 'custom' is the open-ended sentinel; only check when the
        // user has chosen a sized format.
        if (fmtId !== 'auto' && fmtId !== 'custom') {
          // Pass the custom roll width into the size lookup so ROLL_CUSTOM
          // resolves to a real number. Other ids ignore the extra option.
          const opts = { customRollWidthMm: options.customRollWidthMm };
          const entry  = WandExport._getPrintShopFormatEntry &&
                         WandExport._getPrintShopFormatEntry(fmtId);
          const isRoll = !!(entry && entry.dynamic);

          if (isRoll) {
            // Roll formats have unlimited length; only the WIDTH
            // constrains. If the composition is wider than the roll, V2
            // multi-strip output handles it — that's NOT a failure.
            // Emit an informational issue instead of the old blocking-
            // looking format-too-small warning. (The width is already
            // validated for ROLL_CUSTOM by the critical check above.)
            const sizeP = WandExport.getPrintShopPageSize(fmtId, false, opts);
            const rollW = sizeP ? sizeP.wMm : null;
            if (rollW != null && needW > rollW) {
              const overlapMm = (typeof WandExport.STRIP_OVERLAP_MM === 'number')
                ? WandExport.STRIP_OVERLAP_MM : 5;
              const layout = (typeof WandExport.buildVerticalStripLayout === 'function')
                ? WandExport.buildVerticalStripLayout(_sharedPb.print, rollW, overlapMm)
                : null;
              if (layout && layout.stripCount > 1) {
                // severity = info, deliberately: the multi-strip flow is
                // fully supported and every strip stays strict 1:1, so
                // this is a plan, not a problem. Info keeps the Export
                // button enabled (info/warning are both non-blocking;
                // info signals "all good, here's what will happen").
                issues.push({
                  severity: 'info',
                  type: 'printshop-multi-strip',
                  message: `Die Schablone wird in ${layout.stripCount} Bahnen aufgeteilt. ` +
                           `Alle Bahnen bleiben 1:1. Nicht skalieren.`,
                });
              }
            }
            // Roll wide enough to cover the composition in one piece →
            // no issue (it just works).
          } else {
            // Fixed sheet (A3/A2/A1/A0): unchanged too-small behaviour.
            // Sheets are NOT tiled into strips in V2, so a composition
            // that exceeds the sheet in both orientations is still a
            // real "pick a bigger format" situation.
            const portraitSize  = WandExport.getPrintShopPageSize(fmtId, false, opts);
            const landscapeSize = WandExport.getPrintShopPageSize(fmtId, true,  opts);
            const fitsP = portraitSize  && portraitSize.wMm  >= needW && portraitSize.hMm  >= needH;
            const fitsL = landscapeSize && landscapeSize.wMm >= needW && landscapeSize.hMm >= needH;
            if (!fitsP && !fitsL) {
              issues.push({
                severity: 'warning',
                type: 'printshop-format-too-small',
                message: `Komposition (${needW.toFixed(0)} × ${needH.toFixed(0)} mm inkl. Rand) ` +
                         `passt nicht auf ${fmtId}. Grösseres Format wählen oder "Auto".`,
              });
            }
          }
        }
      }
    }
  }

  // -----------------------------------------------------------------
  // 6. Calibration state (read-only)
  // -----------------------------------------------------------------
  const calib = WandExport._calibration;
  if (calib && calib.done && calib.accuracy) {
    const accH = calib.accuracy.accH;
    const accV = calib.accuracy.accV;
    if ((accH && accH.safe === false) || (accV && accV.safe === false)) {
      issues.push({
        severity: 'warning',
        type: 'calibration-unsafe',
        message: 'Kalibrierung als "Unsicher" eingestuft. Druckeinstellungen prüfen ' +
                 'oder neu kalibrieren, bevor gebohrt wird.',
      });
    }
  }

  return _finalize(issues);
};

// Walk the tile grid the A4 exporter would build and emit one warning per
// drill point whose distance to its tile's safe-area edge is below the
// preflight threshold. Pure read of the model. Silent no-op if any of
// the export-tiled helpers aren't loaded yet.
function _collectTileEdgeIssues(model, issues) {
  const W = WandExport;
  if (typeof W.calculatePrintBounds  !== 'function' ||
      typeof W.generateTileGrid       !== 'function' ||
      typeof W.getA4Size              !== 'function' ||
      typeof W.getSafePrintableBounds !== 'function') {
    return;
  }

  let grid;
  let bounds;
  try {
    // Same padding the A4 exporter uses: WandExport.TILED_PADDING_MM
    // (40 mm). Unwrap the `print` slice for generateTileGrid's
    // legacy bounds shape.
    //
    // Pass `wallMm: null` to preserve the legacy tile-edge geometry:
    // the OLD inline `calculateTemplateBounds(frames, 40)` call did
    // not pass a wall, so wall-clamping never applied to the
    // tile-edge math. Apply-clamp here would shift tile-0 origins by
    // up to 40 mm in corner cases and silently change which drill
    // points trigger the 15 mm tile-edge warning. Tile-edge is
    // about how a drill point relates to its TILE — not to the
    // wall — so the unclamped bounds are the correct input.
    const pb = W.calculatePrintBounds(WandExport.printItems(model), {
      paddingMm: W.TILED_PADDING_MM,
      wallMm: null,
    });
    if (!pb) return;
    bounds = pb.print;
    const allDrillPoints = WandExport.printItems(model).flatMap(f => (f.drillPoints || []).map(dp => ({
      dp, frame: f,
    })));
    if (allDrillPoints.length === 0) return;
    grid = W.generateTileGrid(
      bounds,
      allDrillPoints.map(x => x.dp),
      { orientation: 'auto' }
    );
  } catch (_) {
    return;   // never let preflight throw on a helper failure
  }
  if (!grid || !grid.tiles || grid.tiles.length === 0) return;

  // Margins of a tile's safe-print area: the printable rectangle on the
  // physical A4 sheet. `generateTileGrid` exposes these as
  // safePrintMinX/Y..safePrintMaxX/Y in WORLD-mm.
  const seenKeys = new Set();
  for (const f of WandExport.printItems(model)) {
    const drillPoints = f.drillPoints || [];
    for (let i = 0; i < drillPoints.length; i++) {
      const dp = drillPoints[i];
      let bestDist = Infinity;
      let bestTile = null;
      for (const t of grid.tiles) {
        // Only consider tiles that actually contain this drill point.
        if (dp.absXMm < t.worldMinX || dp.absXMm > t.worldMaxX) continue;
        if (dp.absYMm < t.worldMinY || dp.absYMm > t.worldMaxY) continue;
        // Distance to the SAFE-area edges of this tile (where the cut /
        // tape / seam falls in practice).
        const d = Math.min(
          dp.absXMm - t.safePrintMinX,
          t.safePrintMaxX - dp.absXMm,
          dp.absYMm - t.safePrintMinY,
          t.safePrintMaxY - dp.absYMm,
        );
        if (d < bestDist) { bestDist = d; bestTile = t; }
      }
      if (bestTile && bestDist < TILE_EDGE_TOO_CLOSE_MM) {
        const key = `${f.id}:${i}`;
        if (seenKeys.has(key)) continue;
        seenKeys.add(key);
        const distRounded = Math.max(0, Math.round(bestDist));
        issues.push({
          severity: 'warning',
          type: 'tiled-drill-point-near-tile-edge',
          message: `"${f.name}": Bohrpunkt nur ${distRounded} mm von einer A4-Kachelkante ` +
                   `(Seite ${bestTile.label}). Beim Zusammenkleben besonders sorgfältig ` +
                   `ausrichten — oder grösseres Papierformat / Rollenplot wählen.`,
          frameId: f.id,
          frameName: f.name,
          drillPointIndex: i,
          pageLabel: bestTile.label,
          tileRow: bestTile.row,
          tileCol: bestTile.col,
          distanceMm: distRounded,
        });
      }
    }
  }
}

// Shared print-bounds entry point for preflight. Wraps the central
// `calculatePrintBounds` helper with the preflight padding constant so
// both `composition-very-small` and `printshop-format-too-small`
// measure the same geometry as the renderer + modal preview. Returns
// `null` when the helper isn't loaded or the model has no frames —
// callers fall back to their own legacy code path.
function _getSharedPrintBounds(model) {
  if (!model || !Array.isArray(model.frames) || model.frames.length === 0) return null;
  if (typeof WandExport.calculatePrintBounds !== 'function') return null;
  const pad = typeof WandExport.PREFLIGHT_PADDING_MM === 'number'
    ? WandExport.PREFLIGHT_PADDING_MM
    : 50;
  try {
    return WandExport.calculatePrintBounds(WandExport.printItems(model), {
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
