// ============================================================
// WANDKOMPOSITION — Shared print bounds calculation
// ============================================================
// Single source of truth for "where on the wall does the printed
// template actually live?" — used identically by:
//   • renderPrintShopPdf  (export-printshop.js)
//   • runPreflight        (export-preflight.js)
//   • the modal Schablonen-Vorschau (export-modal.js + export-print-preview.js)
//
// Why a separate module: until r5 the bounds math was duplicated
// inside three call sites with three different padding constants
// (40 mm tiled, 50 mm printshop, 50 mm preflight). The values are
// intentionally different — A4 tile margin vs print-shop bleed have
// different reasons to exist — but the underlying GEOMETRY is the
// same. Centralising the formula here lets each workflow pass its own
// padding while sharing the rest.
//
// Vocabulary (all geometry in mm, originating from the export model):
//
//   • Composition bounds — the tight rectangle around every frame.
//     Used to measure margin to wall edges.
//   • Print bounds       — composition bounds + workflow-specific
//     padding. This is the actual physical area printed at 1:1.
//   • Placement origin   — the top-left corner of the print bounds
//     in wall coordinates. The end user MUST know this number to
//     position the cropped template correctly.
//
// Hard rule: this module never scales. Every coordinate is preserved.
// If a chosen page format can't hold the print bounds, that is a
// preflight issue, not a bounds problem.
// ============================================================

window.WandExport = window.WandExport || {};

// Named padding constants. Used in place of the magic numbers that
// were sprinkled across the codebase before this module. If you ever
// need to tune one of these, update it here and re-run smoke + visual
// — every workflow picks up the change atomically.
WandExport.PRINTSHOP_PADDING_MM = 50;   // Print-shop bleed convention.
WandExport.TILED_PADDING_MM     = 40;   // Tile-safe-area padding.
WandExport.PREFLIGHT_PADDING_MM = 50;   // Matches printshop on purpose.

/**
 * Tight composition bounds in mm. Smallest rectangle that contains every
 * frame's outer rectangle. Returns null on empty input.
 *
 * Pure: reads frames[]; does not mutate; no DOM; no PDF.
 *
 * @param {Array<{xMm, yMm, widthMm, heightMm}>} frames
 * @returns {null | {minX, minY, maxX, maxY, widthMm, heightMm}}
 */
WandExport.getCompositionBoundsMm = function (frames) {
  if (!frames || frames.length === 0) return null;
  let minX =  Infinity, minY =  Infinity;
  let maxX = -Infinity, maxY = -Infinity;
  for (const f of frames) {
    if (f.xMm < minX) minX = f.xMm;
    if (f.yMm < minY) minY = f.yMm;
    const fx = f.xMm + f.widthMm;
    const fy = f.yMm + f.heightMm;
    if (fx > maxX) maxX = fx;
    if (fy > maxY) maxY = fy;
  }
  return { minX, minY, maxX, maxY, widthMm: maxX - minX, heightMm: maxY - minY };
};

/**
 * Print bounds: composition + workflow padding. The renderer sizes the PDF
 * page to this rectangle (for dynamic formats) and translates every frame
 * by the resulting origin so the bottom-left of the page maps to
 * (bounds.minX, bounds.minY).
 *
 * Optional `wall` clamping keeps the print bounds inside the physical wall.
 * Useful when the composition is so close to a wall edge that the 50 mm
 * padding would push the print rectangle past the wall — the print is
 * still 1:1, but with reduced padding on that side rather than asking the
 * user to drill past the corner.
 *
 * @param {Array} frames                — export-model frames (mm)
 * @param {object} options
 * @param {number} options.paddingMm    — REQUIRED; pass a named constant
 * @param {object} [options.wallMm]     — { widthMm, heightMm } to clamp
 * @returns {null | { composition, print, placement }}
 */
WandExport.calculatePrintBounds = function (frames, options) {
  if (!options || typeof options.paddingMm !== 'number') {
    // Fail fast — callers must be explicit about which padding to use.
    // The previous default-of-50 silently masked the 40 vs 50 drift.
    throw new Error('calculatePrintBounds: options.paddingMm is required (use PRINTSHOP_PADDING_MM / TILED_PADDING_MM / PREFLIGHT_PADDING_MM).');
  }
  const composition = WandExport.getCompositionBoundsMm(frames);
  if (!composition) return null;

  const pad = options.paddingMm;
  let printMinX = composition.minX - pad;
  let printMinY = composition.minY - pad;
  let printMaxX = composition.maxX + pad;
  let printMaxY = composition.maxY + pad;

  // Optional wall clamp. Never shrinks below the composition itself —
  // the geometry must always survive.
  if (options.wallMm && options.wallMm.widthMm > 0 && options.wallMm.heightMm > 0) {
    if (printMinX < 0)                       printMinX = 0;
    if (printMinY < 0)                       printMinY = 0;
    if (printMaxX > options.wallMm.widthMm)  printMaxX = options.wallMm.widthMm;
    if (printMaxY > options.wallMm.heightMm) printMaxY = options.wallMm.heightMm;
    if (printMinX > composition.minX)        printMinX = composition.minX;
    if (printMinY > composition.minY)        printMinY = composition.minY;
    if (printMaxX < composition.maxX)        printMaxX = composition.maxX;
    if (printMaxY < composition.maxY)        printMaxY = composition.maxY;
  }

  const print = {
    minX:     printMinX,
    minY:     printMinY,
    maxX:     printMaxX,
    maxY:     printMaxY,
    widthMm:  printMaxX - printMinX,
    heightMm: printMaxY - printMinY,
    paddingMm: pad,
  };

  // Placement = top-left of the print rectangle, in wall coordinates.
  // Returned in both mm and cm because the instruction page reads cm
  // and the preflight banner reads mm.
  const placement = {
    originXmm: print.minX,
    originYmm: print.minY,
    originXcm: print.minX / 10,
    originYcm: print.minY / 10,
    widthCm:   print.widthMm  / 10,
    heightCm:  print.heightMm / 10,
  };

  return { composition, print, placement };
};

// ---------------------------------------------------------------------
// Backward-compat note
// ---------------------------------------------------------------------
// The legacy `WandExport.calculateTemplateBounds(frames, paddingMm=50)`
// symbol was retired in the "Retire legacy template bounds usage"
// commit. Every former caller now calls `calculatePrintBounds` directly
// and unwraps the `print` slice locally where the legacy
// `{minX, minY, maxX, maxY, widthMm, heightMm}` shape is still needed.
//
// The exploratory `calculateTemplateBoundsViaShared` shim was also
// removed — it was never wired into production. If a future export
// surface (a new strategy or a multi-strip PDF generator) wants the
// legacy shape, it should call calculatePrintBounds + unwrap inline:
//
//   const pb = WandExport.calculatePrintBounds(frames, { paddingMm, wallMm });
//   const bounds = pb && pb.print;
// ---------------------------------------------------------------------
