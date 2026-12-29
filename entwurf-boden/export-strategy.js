// ============================================================
// WANDKOMPOSITION — Print strategy planner V1
// ============================================================
// Given print bounds and the available paper/roll widths, return a
// ranked list of strategies that produce the 1:1 template without
// scaling. Used by:
//   • the modal Schablonen-Vorschau to draw the chosen page outline
//   • the renderer's recommendPrintShopFormat (now a thin wrapper)
//   • future preflight enhancements
//
// V1 scope:
//   • Plan: which roll / sheet / multi-strip strategy fits the print
//     bounds. Compute strip count, seam count, page width/height,
//     waste estimate, and a recommendation reason.
//   • Recommend: prefer continuous coverage over seams; prefer cheaper
//     rolls over wider ones; prefer fewer seams over slightly less
//     paper; prefer common plotter widths over custom.
//   • Do NOT generate segmented PDFs. The renderer still emits ONE
//     PDF page per format chosen by the user; multi-strip output is a
//     V2 deliverable. V1 surfaces the plan in the preview + preflight
//     so the user can decide whether to print a single roll or order
//     from a shop.
//
// Hard rule: no strategy ever scales. Every list ends with the plan with
// all measures on A4 (`plan-fallback`): it shows every hole of every wall
// and needs no print shop, but it is not in real size.
// ============================================================

window.WandExport = window.WandExport || {};

// Universally-supported plotter widths, sorted ascending so the
// recommender's first-fit walk naturally lands on the cheapest roll.
// Sourced from the V1 research workflow (HP DesignJet, Canon
// imagePROGRAF, Epson SureColor, German Druckereien). Custom widths
// remain first-class via WandExport.ROLL_CUSTOM_MIN/MAX_MM.
WandExport.COMMON_PLOTTER_WIDTHS_MM = Object.freeze([
  610,    // 24"  — DesignJet T210/T630 entry, most-common archive width
  914,    // 36"  — universal A0-Übergrösse, every vendor supports it
  1067,   // 42"  — typical DACH printshop, HP DesignJet T1700 / Z9+
  1118,   // 44"  — DesignJet T2600, Canon iPF PRO-4100, broadest "standard"
]);

// Standard German/Swiss printshop seam overlap.
WandExport.STRIP_OVERLAP_MM = 5;

// No strip is narrower: sign, 10 cm bar with its label and the lines beside
// it need about 14 cm (drawTemplateFoot).
WandExport.STRIP_MIN_MM = 150;

// From the middle of a cross to where a seam may be: its arm and a millimetre.
const CROSS_CLEAR_MM = 9;

// PDF page-size sanity ceiling. Beyond this many viewers fail; surface
// as a planner warning (preflight has its own ceiling logic; this is
// just a planner-internal advisory).
const PAGE_SIZE_CEILING_MM = 5080;   // PDF spec safe limit (200 inches).

// Static sheet sizes (mm, portrait). Mirrors the table in
// export-printshop.js but kept independent so the planner can refer
// to it without importing renderer constants.
const SHEET_FORMATS = [
  { id: 'A3', wMm:  297, hMm:  420 },
  { id: 'A2', wMm:  420, hMm:  594 },
  { id: 'A1', wMm:  594, hMm:  841 },
  { id: 'A0', wMm:  841, hMm: 1189 },
];

/**
 * Build a concrete vertical multi-strip layout for the given print
 * bounds and roll width. This is the single source of truth for where
 * each strip starts/ends — the strategy planner attaches it to the
 * `multi-strip-vertical` strategy, and the printshop renderer consumes
 * it directly to emit one PDF page per strip.
 *
 * Vertical strips split the composition along the X axis: each strip is
 * the FULL print height and a partial width ≤ rollWidthMm. Strips are
 * assembled left-to-right with a shared `overlapMm` seam.
 *
 * Geometry (all mm, in wall coordinates):
 *   advance     = rollWidthMm - overlapMm   (net new width per strip)
 *   stripCount  = ceil((W - overlapMm) / advance), the fewest that do
 *   strip i     ends at the full width of the roll, or earlier:
 *                 - so that no later strip is narrower than STRIP_MIN_MM (DK-2),
 *                 - so that the seam does not go through a cross (`holesX`),
 *                   where the strips that follow can take up the difference
 *   strip i + 1 starts overlapMm before strip i ends
 *   last strip  ends exactly at print.maxX (may be narrower than rollWidth)
 *   first strip has no LEFT overlap; last strip has no RIGHT overlap;
 *   middle strips have both.
 *
 * Returns null for invalid input (non-positive roll width, overlap ≥
 * roll width, or degenerate bounds) so callers can fall back safely.
 *
 * @param {object} printBounds — `print` slice of calculatePrintBounds (mm)
 * @param {number} rollWidthMm
 * @param {number} overlapMm
 * @param {number[]} [holesX]  where the holes are (mm from the left of the wall)
 * @returns {null | { type, rollWidthMm, overlapMm, stripCount, strips: object[] }}
 */
WandExport.buildVerticalStripLayout = function (printBounds, rollWidthMm, overlapMm, holesX = []) {
  if (!printBounds ||
      !Number.isFinite(printBounds.widthMm)  || printBounds.widthMm  <= 0 ||
      !Number.isFinite(printBounds.heightMm) || printBounds.heightMm <= 0) {
    return null;
  }
  if (!Number.isFinite(rollWidthMm) || rollWidthMm <= 0) return null;
  if (!Number.isFinite(overlapMm) || overlapMm < 0 || overlapMm >= rollWidthMm) return null;

  const W    = printBounds.widthMm;
  const H    = printBounds.heightMm;
  const minX = printBounds.minX;
  const minY = printBounds.minY;
  const maxX = printBounds.maxX;
  const maxY = printBounds.maxY;

  const advance = rollWidthMm - overlapMm;
  // One strip if it already fits; otherwise the overlapping-strip count.
  const stripCount = (W <= rollWidthMm)
    ? 1
    : Math.max(1, Math.ceil((W - overlapMm) / advance));

  const least = Math.min(WandExport.STRIP_MIN_MM, (W + (stripCount - 1) * overlapMm) / stripCount);
  // A strip that ends between these two places has only part of the cross at x, and so has the next one.
  const before = x => x - (CROSS_CLEAR_MM - overlapMm), behind = x => x + CROSS_CLEAR_MM, cut = end => holesX.find(x => end > before(x) && end < behind(x));

  const strips = [];
  let stripMinX = minX;
  for (let i = 0; i < stripCount; i++) {
    const isLast = i === stripCount - 1, after = stripCount - 1 - i;
    let stripMaxX = maxX;
    if (!isLast) {
      const far = Math.min(stripMinX + rollWidthMm, maxX - after * (least - overlapMm)), near = Math.max(stripMinX + least, maxX - after * advance);
      stripMaxX = far;
      for (let x = cut(stripMaxX); x !== undefined && stripMaxX >= near; x = cut(stripMaxX)) stripMaxX = before(x);
      if (stripMaxX < near) stripMaxX = far;                // no way around it: the middle of the cross is whole on at least one of the two strips
    }
    strips.push({
      index:          i + 1,
      count:          stripCount,
      minX:           stripMinX,
      maxX:           stripMaxX,
      widthMm:        stripMaxX - stripMinX,
      minY,
      maxY,
      heightMm:       H,
      overlapLeftMm:  i === 0 ? 0 : overlapMm,
      overlapRightMm: isLast  ? 0 : overlapMm,
    });
    stripMinX = stripMaxX - overlapMm;
  }

  return { type: 'multi-strip-vertical', rollWidthMm, overlapMm, stripCount, strips };
};

/**
 * Plan print strategies for the given print bounds.
 *
 * @param {object} bounds                — `print` slice of calculatePrintBounds
 * @param {object} [options]
 * @param {number[]} [options.availableWidthsMm]   — defaults to COMMON_PLOTTER_WIDTHS_MM
 * @param {number}   [options.customRollWidthMm]   — user-supplied; prepended if valid
 * @param {string}   [options.workflow]            — 'printshop' | 'cards' | ...
 * @returns {{ recommended: object|null, strategies: object[] }}
 */
WandExport.planPrintStrategies = function (bounds, options) {
  options = options || {};
  if (!bounds || !Number.isFinite(bounds.widthMm) || !Number.isFinite(bounds.heightMm)) {
    return { recommended: null, strategies: [] };
  }

  const W = bounds.widthMm;
  const H = bounds.heightMm;
  const overlap = WandExport.STRIP_OVERLAP_MM;

  // Build the candidate roll-width list. Custom comes first when valid
  // (the user explicitly typed it), then the preset list ascending.
  const presetWidths = options.availableWidthsMm || WandExport.COMMON_PLOTTER_WIDTHS_MM;
  const candidateWidths = [];
  const seenWidths = new Set();
  const customRoll = options.customRollWidthMm;
  if (typeof customRoll === 'number' &&
      typeof WandExport.isValidCustomRollWidthMm === 'function' &&
      WandExport.isValidCustomRollWidthMm(customRoll)) {
    candidateWidths.push(customRoll);
    seenWidths.add(customRoll);
  }
  for (const w of presetWidths) {
    if (!seenWidths.has(w)) {
      candidateWidths.push(w);
      seenWidths.add(w);
    }
  }

  const strategies = [];

  // --- Roll-based strategies --------------------------------------------
  // For each roll width: single strip (vertical), single strip rotated
  // (horizontal), and the multi-strip fallback if neither fits.
  for (const rollW of candidateWidths) {
    const fitsVert  = W <= rollW;          // composition fits roll width as-is
    const fitsRot   = H <= rollW;          // composition rotated 90° fits

    if (fitsVert) {
      strategies.push({
        id: `single-roll-${rollW}`,
        kind: 'single-roll',
        label: `Rollenplot ${rollW} mm, 1 Bahn`,
        rollWidthMm:  rollW,
        pageWidthMm:  rollW,
        pageHeightMm: H,
        landscape:    false,
        stripCount:   1,
        seamCount:    0,
        overlapMm:    0,
        wasteMm2:     (rollW - W) * H,
        warnings:     _warningsForRoll(rollW, H),
        reason: 'Eine durchgehende Bahn ohne Naht.',
      });
    }
    if (fitsRot && !fitsVert) {
      // Only offer rotated when the upright orientation doesn't already fit.
      // (Mathematically a rotated single strip is just a different way to
      // describe the same paper; we surface it only when it helps.)
      strategies.push({
        id: `single-roll-${rollW}-rotated`,
        kind: 'single-roll-rotated',
        label: `Rollenplot ${rollW} mm, 1 Bahn quer`,
        rollWidthMm:  rollW,
        pageWidthMm:  W,
        pageHeightMm: rollW,
        landscape:    true,
        stripCount:   1,
        seamCount:    0,
        overlapMm:    0,
        wasteMm2:     W * (rollW - H),
        warnings:     _warningsForRoll(rollW, W),
        reason: 'Eine durchgehende Bahn quer auf der Rolle.',
      });
    }
    if (!fitsVert) {
      // Multi-strip vertical: offered whenever the upright width doesn't
      // fit — even if a rotated single strip would. The printshop
      // renderer never rotates (V2), so this is the option it actually
      // produces for a too-narrow roll; the preview must be able to find
      // it. Ranking below still prefers rotated as the advisory pick.
      // Concrete strip layout via the shared
      // builder so the planner, the preview, and the PDF renderer all
      // describe the same strips. `layout.strips` carries per-strip
      // minX/maxX/width/overlap; the renderer emits one page per strip.
      const layout = WandExport.buildVerticalStripLayout(bounds, rollW, overlap);
      if (layout) {
        const stripCount = layout.stripCount;
        strategies.push({
          id: `multi-strip-vertical-${rollW}`,
          kind: 'multi-strip-vertical',
          label: `Rollenplot ${rollW} mm, ${stripCount} Bahnen senkrecht`,
          rollWidthMm:  rollW,
          pageWidthMm:  rollW,
          pageHeightMm: H,
          landscape:    false,
          stripCount,
          seamCount:    stripCount - 1,
          overlapMm:    overlap,
          wasteMm2:     (rollW * stripCount - W) * H,
          warnings:     [`Manuelles Zusammensetzen entlang ${stripCount - 1} Naht/Nähten.`],
          reason: 'Komposition breiter als die Rollenbreite — Bahnen senkrecht zusammenfügen.',
          stripLayout:  layout,
          strips:       layout.strips,
        });
      }
    }
  }

  // --- Sheet (A-format) strategies -------------------------------------
  for (const sheet of SHEET_FORMATS) {
    const fitsP = sheet.wMm >= W && sheet.hMm >= H;
    const fitsL = sheet.hMm >= W && sheet.wMm >= H;
    if (!fitsP && !fitsL) continue;
    const landscape = !fitsP && fitsL;
    strategies.push({
      id: `sheet-${sheet.id}${landscape ? '-landscape' : ''}`,
      kind: 'sheet',
      label: `${sheet.id}${landscape ? ' Querformat' : ''}, 1 Blatt`,
      pageWidthMm:  landscape ? sheet.hMm : sheet.wMm,
      pageHeightMm: landscape ? sheet.wMm : sheet.hMm,
      landscape,
      stripCount: 1,
      seamCount:  0,
      overlapMm:  0,
      wasteMm2:   (landscape ? sheet.hMm * sheet.wMm : sheet.wMm * sheet.hMm) - W * H,
      warnings:   [],
      reason:     `Komposition passt auf ein einzelnes ${sheet.id}-Blatt.`,
    });
  }

  // --- Without a print shop ---------------------------------------------
  // Always there. When nothing else fits, this is the recommendation.
  strategies.push({
    id: 'plan-a4',
    kind: 'plan-fallback',
    label: 'Montageplan auf A4',
    pageWidthMm:  210,
    pageHeightMm: 297,
    landscape:    false,
    stripCount:   1,
    seamCount:    0,
    overlapMm:    0,
    wasteMm2:     0,
    warnings:     [],
    reason:       'Geht bei jeder Wand und ohne Druckerei: jedes Loch mit seinen Massen, nicht in Originalgrösse.',
  });

  // Rank: roll strategies first (1 strip > rotated 1 strip > N strips),
  // then sheet strategies (A0 > A1 > A2 > A3), then the plan on A4.
  // Within ties, prefer narrower roll (cheaper, less waste).
  const ranked = [...strategies].sort(_rankCompare);
  return { recommended: ranked[0] || null, strategies: ranked };
};

function _warningsForRoll(rollWidthMm, pageHeightMm) {
  const warnings = [];
  if (pageHeightMm > PAGE_SIZE_CEILING_MM) {
    warnings.push(`PDF-Seitenlänge ${pageHeightMm.toFixed(0)} mm überschreitet ${PAGE_SIZE_CEILING_MM} mm — viele Viewer/RIPs zeigen nur bis 5 m an. Aufteilen erwägen.`);
  }
  return warnings;
}

function _rankCompare(a, b) {
  // Lower kindOrder is better. V1 only plans VERTICAL multi-strip
  // output (splitting by width). Horizontal multi-strip (splitting by
  // height) is intentionally deferred to V2.
  const KIND_ORDER = {
    'single-roll':            0,
    'single-roll-rotated':    1,
    'multi-strip-vertical':   2,
    'sheet':                  3,
    'plan-fallback':          4,
  };
  const ka = KIND_ORDER[a.kind] ?? 99;
  const kb = KIND_ORDER[b.kind] ?? 99;
  if (ka !== kb) return ka - kb;
  // Within same kind: prefer fewer strips, then narrower page (cheaper),
  // then lower waste.
  if (a.stripCount !== b.stripCount) return a.stripCount - b.stripCount;
  if (a.pageWidthMm !== b.pageWidthMm) return a.pageWidthMm - b.pageWidthMm;
  return (a.wasteMm2 || 0) - (b.wasteMm2 || 0);
}
