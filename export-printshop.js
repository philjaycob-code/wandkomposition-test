// ============================================================
// WANDKOMPOSITION - Print Shop 1:1 PDF (CAD Blueprint Style)
// ============================================================
// Output is black-and-white only. Page size matches the
// composition + 50 mm padding so the print stays 1:1 actual size.
// ============================================================

window.WandExport = window.WandExport || {};

// ---------------------------------------------------------------------------
// FORMAT DATABASE  (all in mm, portrait orientation)
// ---------------------------------------------------------------------------

// Fixed-format DIN sheets first, then roll plotters in ascending width,
// then the open-ended 'custom' sentinel. Order matters:
// `recommendPrintShopFormat` returns the FIRST entry whose page can hold
// the composition (composition + padding). Putting rolls after A0 means
// A0 wins when it fits — rolls only when A0 does not.
//
// `dynamic: true` means the height is bounded by the composition, not by
// the format entry. `hMm` is the upper-bound length used during the
// "does it fit?" check (effectively "anything that fits the roll width
// works"). The actual PDF page height is recomputed from composition
// bounds when the renderer sees `dynamic`, so we never emit a 30 m PDF
// page for a 1 m composition.
const PRINT_FORMATS = [
  { id: 'A3',        wMm: 297,  hMm: 420  },
  { id: 'A2',        wMm: 420,  hMm: 594  },
  { id: 'A1',        wMm: 594,  hMm: 841  },
  { id: 'A0',        wMm: 841,  hMm: 1189 },
  { id: 'ROLL_914',  wMm: 914,  hMm: 30000, dynamic: true },  // 36"  plotter roll (HP/Epson)
  { id: 'ROLL_1067', wMm: 1067, hMm: 30000, dynamic: true },  // 42"  plotter roll (HP/Epson)
  // User-supplied roll width. `wMm` is null in the table — callers MUST
  // pass `customRollWidthMm` through `getPrintShopPageSize` / the
  // renderer options so the actual width is resolved at runtime.
  // Marked `custom: true` so `recommendPrintShopFormat` skips it (custom
  // is user-selected, never auto-recommended) AND `dynamic: true` so
  // the renderer treats the height as composition-bound, exactly like
  // the named rolls.
  { id: 'ROLL_CUSTOM', wMm: null, hMm: 30000, dynamic: true, custom: true },
  { id: 'custom',      wMm: null, hMm: null },
];

// Valid range for a user-supplied roll width. Below 300 mm is narrower
// than A2; above 3000 mm is wider than any plotter on the market. Used
// by preflight and by the renderer's input check.
const ROLL_CUSTOM_MIN_MM = 300;
const ROLL_CUSTOM_MAX_MM = 3000;

WandExport.ROLL_CUSTOM_MIN_MM = ROLL_CUSTOM_MIN_MM;
WandExport.ROLL_CUSTOM_MAX_MM = ROLL_CUSTOM_MAX_MM;

/** Centralised validation so modal / preflight / renderer all agree. */
WandExport.isValidCustomRollWidthMm = function(v) {
  const n = Number(v);
  return Number.isFinite(n) &&
         n >= ROLL_CUSTOM_MIN_MM &&
         n <= ROLL_CUSTOM_MAX_MM;
};

// Lookup helper for callers that need the raw entry (e.g. the renderer
// checking `dynamic` to recompute page height from composition bounds,
// or preflight checking the `dynamic` flag).
WandExport._getPrintShopFormatEntry = function(formatId) {
  return PRINT_FORMATS.find(f => f.id === formatId) || null;
};

WandExport.recommendPrintShopFormat = function(widthMm, heightMm, paddingMm = 50) {
  const needW = widthMm  + paddingMm * 2;
  const needH = heightMm + paddingMm * 2;
  for (const fmt of PRINT_FORMATS) {
    if (fmt.id === 'custom') break;
    if (fmt.custom)         continue;     // ROLL_CUSTOM: user-selected only
    if (fmt.wMm >= needW && fmt.hMm >= needH) return { ...fmt, landscape: false };
    if (fmt.hMm >= needW && fmt.wMm >= needH) return { ...fmt, landscape: true };
  }
  return { id: 'custom', wMm: needW, hMm: needH, landscape: false };
};

/**
 * Resolve the page size for a given format id.
 *
 * For ROLL_CUSTOM, `options.customRollWidthMm` MUST be a valid number
 * (see `isValidCustomRollWidthMm`); otherwise this returns null so
 * callers know to fall back / emit a critical preflight issue.
 *
 * For static formats (A3..A0) the third argument is ignored — kept
 * optional so existing two-arg call sites continue to work unchanged.
 */
WandExport.getPrintShopPageSize = function(formatId, landscape = false, options = {}) {
  const fmt = PRINT_FORMATS.find(f => f.id === formatId) || PRINT_FORMATS[PRINT_FORMATS.length - 1];
  if (fmt.id === 'ROLL_CUSTOM') {
    if (!WandExport.isValidCustomRollWidthMm(options.customRollWidthMm)) return null;
    const w = Number(options.customRollWidthMm);
    return landscape
      ? { wMm: fmt.hMm, hMm: w }       // landscape: long roll edge horizontal
      : { wMm: w, hMm: fmt.hMm };
  }
  if (fmt.wMm == null || fmt.hMm == null) return null;
  return landscape
    ? { wMm: fmt.hMm, hMm: fmt.wMm }
    : { wMm: fmt.wMm, hMm: fmt.hMm };
};

// Note: WandExport.calculateTemplateBounds was removed in the
// "Retire legacy template bounds usage" commit. All callers now use
// `WandExport.calculatePrintBounds(frames, {paddingMm, wallMm}).print`
// from export-bounds.js. The shared helper accepts the same frames
// array, accepts an explicit padding (named per workflow:
// PRINTSHOP_PADDING_MM=50, TILED_PADDING_MM=40, PREFLIGHT_PADDING_MM=50),
// and additionally supports an optional wall-clamp that prevents the
// print rectangle extending into negative wall coordinates.

// ---------------------------------------------------------------------------
// BLUEPRINT HELPERS — formatting, IDs, geometry
// ---------------------------------------------------------------------------

// WinAnsi-safe codepoint matcher. Helvetica (and the other StandardFonts used
// by this export) embeds WinAnsiEncoding; any codepoint outside this set will
// make pdf-lib's drawText throw and abort the export. This regex matches:
//   - printable ASCII (0x20–0x7E)
//   - Latin-1 supplement (0xA0–0xFF)
//   - the 27 high-codepoint glyphs WinAnsi maps in 0x80–0x9F
const _BP_WINANSI_OK = /[ -~ -ÿŒœŠšŽžŸƒˆ˜–—‘’‚“”„†‡•…‰‹›€™]/;

function _bpWinAnsiSafe(s) {
  // Iterate codepoint-by-codepoint so surrogate pairs (emoji, CJK) are
  // collapsed into a single replacement instead of producing two '?' chars.
  let out = '';
  for (const ch of s) {
    out += _BP_WINANSI_OK.test(ch) ? ch : '?';
  }
  return out;
}

/** Sanitize free-text for PDF rendering: strip control chars, single line,
 *  drop non-WinAnsi codepoints, length-limit. */
WandExport.safeBlueprintText = function(value, maxLength = 80) {
  if (value == null) return '';
  let s = String(value).replace(/[\r\n\t\v\f]+/g, ' ').replace(/\s+/g, ' ').trim();
  // Strip non-printable control chars
  s = s.replace(/[\x00-\x1F\x7F]/g, '');
  // Drop any codepoint Helvetica/WinAnsi cannot encode (emoji, CJK, math, etc.)
  s = _bpWinAnsiSafe(s);
  if (s.length > maxLength) s = s.slice(0, maxLength - 1) + '…';
  return s;
};

/** Format a length in cm as "X.X cm / Y.YY in" — always both units. */
WandExport.formatBlueprintLength = function(cm, opts = {}) {
  const cmDec = opts.cmDecimals != null ? opts.cmDecimals : 1;
  const inDec = opts.inDecimals != null ? opts.inDecimals : 2;
  const inches = cm / 2.54;
  return `${cm.toFixed(cmDec)} cm / ${inches.toFixed(inDec)} in`;
};

/** Format from mm. */
WandExport.formatBlueprintLengthMm = function(mm, opts = {}) {
  return WandExport.formatBlueprintLength(mm / 10, opts);
};

/** Format pair "W × H — both units". */
WandExport.formatBlueprintPair = function(wCm, hCm, opts = {}) {
  const cmDec = opts.cmDecimals != null ? opts.cmDecimals : 1;
  const inDec = opts.inDecimals != null ? opts.inDecimals : 2;
  return `${wCm.toFixed(cmDec)} × ${hCm.toFixed(cmDec)} cm / ${(wCm/2.54).toFixed(inDec)} × ${(hCm/2.54).toFixed(inDec)} in`;
};

/**
 * Sort frames top-to-bottom, then left-to-right, and assign F01… IDs.
 * Returns { ordered: Frame[], idByFrameId: { [origId]: 'F01' } }.
 */
WandExport.assignBlueprintFrameIds = function(frames) {
  const ordered = [...frames].sort((a, b) => {
    // Group into rough rows: if y-deltas are within 50 mm treat them as same row.
    const dy = a.yMm - b.yMm;
    if (Math.abs(dy) > 50) return dy;
    return a.xMm - b.xMm;
  });
  const idByFrameId = {};
  ordered.forEach((f, i) => {
    idByFrameId[f.id] = 'F' + String(i + 1).padStart(2, '0');
  });
  return { ordered, idByFrameId };
};

/**
 * Walk frames in blueprint order, sort each frame's drill points left-to-right then
 * top-to-bottom, and assign D01… IDs.
 * Returns { idByDrillId: { [drillId]: 'D01' }, list: [{ frameBpId, drillBpId, dp, frame }] }.
 */
WandExport.assignBlueprintDrillIds = function(orderedFrames, frameIdMap) {
  const idByDrillId = {};
  const list = [];
  let counter = 1;
  for (const frame of orderedFrames) {
    const dps = [...(frame.drillPoints || [])].sort((a, b) => {
      if (Math.abs(a.absYMm - b.absYMm) > 5) return a.absYMm - b.absYMm;
      return a.absXMm - b.absXMm;
    });
    for (const dp of dps) {
      const bpId = 'D' + String(counter++).padStart(2, '0');
      idByDrillId[dp.id] = bpId;
      list.push({
        frameBpId: frameIdMap[frame.id],
        drillBpId: bpId,
        dp,
        frame,
      });
    }
  }
  return { idByDrillId, list };
};

/** Composition bounding box (no padding). */
WandExport.getCompositionBounds = function(frames) {
  if (!frames || frames.length === 0) return null;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const f of frames) {
    minX = Math.min(minX, f.xMm);
    minY = Math.min(minY, f.yMm);
    maxX = Math.max(maxX, f.xMm + f.widthMm);
    maxY = Math.max(maxY, f.yMm + f.heightMm);
  }
  return { minX, minY, maxX, maxY, widthMm: maxX - minX, heightMm: maxY - minY };
};

/** Wall margins for composition bounds. All in mm. */
WandExport.getWallMarginsForBounds = function(bounds, wall) {
  if (!bounds || !wall) return null;
  return {
    leftMm:   bounds.minX,
    rightMm:  wall.widthMm  - bounds.maxX,
    topMm:    bounds.minY,
    bottomMm: wall.heightMm - bounds.maxY,
  };
};

/**
 * Find one nearest-right horizontal neighbor per frame (avoid duplicates by id pair).
 * Vertical overlap ratio must exceed 0.2 for the gap to count.
 * Returns array of { aId, bId, gapMm, yMidMm }.
 */
WandExport.findHorizontalNeighborGaps = function(frames) {
  const out = [];
  const seen = new Set();
  for (const a of frames) {
    let best = null;
    for (const b of frames) {
      if (a.id === b.id) continue;
      const gap = b.xMm - (a.xMm + a.widthMm);
      if (gap < 0.1) continue; // b must be strictly right of a
      // Vertical overlap
      const ovTop = Math.max(a.yMm, b.yMm);
      const ovBot = Math.min(a.yMm + a.heightMm, b.yMm + b.heightMm);
      const ov    = ovBot - ovTop;
      if (ov <= 0) continue;
      const minH = Math.min(a.heightMm, b.heightMm);
      if (ov / minH < 0.2) continue;
      if (!best || gap < best.gap) {
        best = { b, gap, yMidMm: (ovTop + ovBot) / 2 };
      }
    }
    if (best) {
      const key = a.id + '>' + best.b.id;
      if (!seen.has(key)) {
        seen.add(key);
        out.push({ aId: a.id, bId: best.b.id, gapMm: best.gap, yMidMm: best.yMidMm,
                   xStartMm: a.xMm + a.widthMm, xEndMm: best.b.xMm });
      }
    }
  }
  return out;
};

/**
 * Find one nearest-below vertical neighbor per frame.
 * Horizontal overlap ratio must exceed 0.2.
 * Returns array of { aId, bId, gapMm, xMidMm, yStartMm, yEndMm }.
 */
WandExport.findVerticalNeighborGaps = function(frames) {
  const out = [];
  const seen = new Set();
  for (const a of frames) {
    let best = null;
    for (const b of frames) {
      if (a.id === b.id) continue;
      const gap = b.yMm - (a.yMm + a.heightMm);
      if (gap < 0.1) continue;
      const ovL = Math.max(a.xMm, b.xMm);
      const ovR = Math.min(a.xMm + a.widthMm, b.xMm + b.widthMm);
      const ov  = ovR - ovL;
      if (ov <= 0) continue;
      const minW = Math.min(a.widthMm, b.widthMm);
      if (ov / minW < 0.2) continue;
      if (!best || gap < best.gap) {
        best = { b, gap, xMidMm: (ovL + ovR) / 2 };
      }
    }
    if (best) {
      const key = a.id + 'v' + best.b.id;
      if (!seen.has(key)) {
        seen.add(key);
        out.push({ aId: a.id, bId: best.b.id, gapMm: best.gap, xMidMm: best.xMidMm,
                   yStartMm: a.yMm + a.heightMm, yEndMm: best.b.yMm });
      }
    }
  }
  return out;
};

WandExport.findBlueprintGapDimensions = function(frames) {
  return {
    horizontal: WandExport.findHorizontalNeighborGaps(frames),
    vertical:   WandExport.findVerticalNeighborGaps(frames),
  };
};

// ---------------------------------------------------------------------------
// PRINT SHOP ORDER MESSAGE  (kept identical to previous implementation)
// ---------------------------------------------------------------------------

WandExport.createPrintShopOrderMessage = function(widthMm, heightMm, lang = 'de') {
  const wIn = WandExport.mmToInch(widthMm).toFixed(1);
  const hIn = WandExport.mmToInch(heightMm).toFixed(1);

  if (lang === 'en') {
    return `Hi

I need this PDF printed as a 1:1 wall mounting template.

Please print it at actual size / 100%.
Please do not scale, shrink, enlarge, or fit it to a page format.

The final printed size should be:
${widthMm.toFixed(0)} × ${heightMm.toFixed(0)} mm
${wIn} × ${hIn} in

After printing, please check that the control lines measure correctly:
100 mm = 100 mm
500 mm = 500 mm

A simple black and white print on matte 80-120 gsm paper is enough.
No photo paper needed.
No bleed required.

Thank you.`;
  }

  return `Hallo

Ich möchte dieses PDF als 1:1-Bohrschablone für eine Bilderwand drucken lassen.

Bitte in Originalgrösse / 100 % drucken.
Bitte nicht skalieren, nicht verkleinern, nicht vergrössern und nicht an ein Papierformat anpassen.

Das finale Druckformat soll sein:
${widthMm.toFixed(0)} × ${heightMm.toFixed(0)} mm
${wIn} × ${hIn} Zoll

Nach dem Druck bitte kurz prüfen, ob die Kontrolllinien exakt stimmen:
100 mm = 100 mm
500 mm = 500 mm

Ein einfacher Schwarz-Weiss-Druck auf mattem Papier mit ca. 80-120 g/m² reicht vollkommen aus.
Kein Fotopapier nötig.
Kein Beschnitt nötig.

Vielen Dank.`;
};

// ---------------------------------------------------------------------------
// INSTRUCTION PAGE (A4) — kept compatible with prior export
// ---------------------------------------------------------------------------

WandExport.renderPrintShopInstructionPage = async function(pdfDoc, widthMm, heightMm, options = {}) {
  // Optional placement guidance: when `options.placement` is provided
  // (top-left of the print bounds in wall coordinates, cm), the
  // instruction page adds a bilingual "Platzierung an der Wand"
  // section. The cropped 1:1 template is only useful if the user knows
  // exactly where to apply it on the wall.
  const { rgb, StandardFonts } = PDFLib;
  const { mmToPt } = WandExport;
  const font  = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontB = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const A4W = mmToPt(210);
  const A4H = mmToPt(297);
  const page = pdfDoc.addPage([A4W, A4H]);
  const MAR  = mmToPt(20);
  const wIn  = WandExport.mmToInch(widthMm).toFixed(1);
  const hIn  = WandExport.mmToInch(heightMm).toFixed(1);
  const black = rgb(0,0,0);
  const grey  = rgb(0.45, 0.45, 0.45);
  const dark  = rgb(0.15, 0.15, 0.15);

  let y = A4H - MAR;
  const line = (text, size = 10, col = black, fnt = font, indent = 0) => {
    page.drawText(text, { x: MAR + indent, y, size, font: fnt, color: col });
    y -= size * 1.6;
  };
  const gap = (mm = 5) => { y -= mmToPt(mm); };

  line('DRUCKEREI-ANWEISUNGEN  /  PRINT SHOP INSTRUCTIONS', 13, black, fontB);
  gap(2);
  line('Dieses PDF ist eine 1:1 Wandmontage-Schablone (CAD Blueprint).', 10, grey);
  line('This PDF is a 1:1 wall mounting blueprint.', 9, grey);
  gap(5);

  line('Druckanforderungen / Print Requirements:', 10, black, fontB);
  line('- Bei 100 % / tatsächlicher Grösse drucken — PRINT AT 100% / ACTUAL SIZE', 10, black, font, 4);
  line('- Nicht skalieren — DO NOT SCALE', 10, black, font, 4);
  line('- Nicht "An Seite anpassen" — DO NOT FIT TO PAGE', 10, black, font, 4);
  gap(5);

  // Placement guidance — only printed when calculatePrintBounds gives
  // us a placement origin (always true for printshop / tiled / cards;
  // bohrtabelle skips the instruction page entirely).
  if (options.placement) {
    const p = options.placement;
    const xCm = p.originXcm;
    const yCm = p.originYcm;
    const wCm = p.widthCm;
    const hCm = p.heightCm;
    line('Platzierung der Schablone an der Wand / Template placement on the wall:', 10, black, fontB);
    line(`- Linke obere Ecke: ${xCm.toFixed(1)} cm von links · ${yCm.toFixed(1)} cm von oben`, 10, black, font, 4);
    line(`  Top-left corner: ${xCm.toFixed(1)} cm from wall left · ${yCm.toFixed(1)} cm from wall top`, 9, grey, font, 4);
    line(`- Schablonenbereich: ${wCm.toFixed(1)} × ${hCm.toFixed(1)} cm (1:1)`, 10, black, font, 4);
    line('- Vor dem Bohren mit Klebeband locker fixieren; beide Kontrolllinien (100 mm) nachmessen.', 10, black, font, 4);
    line('  Tape loosely before drilling; verify both 100 mm control lines.', 9, grey, font, 4);
    if (options.strategyLabel) {
      line(`- Empfohlene Druckstrategie: ${options.strategyLabel}`, 10, black, font, 4);
    }
    gap(5);
  }

  // Multi-strip assembly guidance — only when the export actually splits
  // into vertical strips (options.stripLayout supplied by the renderer).
  if (options.stripLayout && options.stripLayout.stripCount > 1) {
    const sl = options.stripLayout;
    line('Mehrfach-Bahnen / Multi-strip assembly:', 10, black, fontB);
    line(`- Diese Schablone wird in ${sl.stripCount} Bahnen gedruckt (Rollenplot ${sl.rollWidthMm} mm).`, 10, black, font, 4);
    line(`  This template prints as ${sl.stripCount} strips (${sl.rollWidthMm} mm roll).`, 9, grey, font, 4);
    line('- Bahn 1 links beginnen, dann Bahn 2, 3 … von links nach rechts anlegen.', 10, black, font, 4);
    line(`- Überlappungszonen (${sl.overlapMm} mm) Kante an Kante ausrichten — gleiche Buchstaben (A-A, B-B …) treffen sich.`, 10, black, font, 4);
    line('  Align the overlap zones edge to edge; matching letters meet.', 9, grey, font, 4);
    line('- Jede Bahn bleibt 1:1. Alle Seiten bei 100 % drucken. Nicht an Seite anpassen.', 10, black, font, 4);
    gap(5);
  }

  line('Finales Druckformat / Final Printed Size:', 10, black, fontB);
  line(`${widthMm.toFixed(0)} × ${heightMm.toFixed(0)} mm   ·   ${wIn} × ${hIn} in`, 12, black, fontB, 4);
  gap(5);

  line('Massstab / Scale:', 10, black, fontB);
  line('1:1  ·  100 %  ·  Actual Size', 11, black, fontB, 4);
  gap(5);

  line('Papier / Paper:', 10, black, fontB);
  line('80-120 g/m² Matt, Schwarz-Weiss-Druck. Matte paper, B/W print is sufficient.', 9, grey, font, 4);
  gap(5);

  line('Kontrolllinien nach dem Druck messen / Verify control lines after printing:', 10, dark, fontB);
  line('100 mm Linie = 100.0 mm  (3.94 in)', 10, black, font, 4);
  line('Falls Abweichung > 1 mm: Schablone nicht zum Bohren verwenden.', 9, grey, font, 4);
  line('If deviation > 1 mm: do not use template for drilling.', 9, grey, font, 4);
  gap(8);

  // German order message in box
  const boxX = MAR;
  const boxW = A4W - 2 * MAR;
  const msgLines = WandExport.createPrintShopOrderMessage(widthMm, heightMm, 'de').split('\n');
  const lineH = mmToPt(4.5);
  const boxH  = (msgLines.length + 2) * lineH + mmToPt(6);
  const boxY  = y - boxH;

  page.drawRectangle({ x: boxX, y: boxY, width: boxW, height: boxH,
    color: rgb(0.97, 0.97, 0.97), borderColor: rgb(0.4, 0.4, 0.4), borderWidth: 0.6 });
  page.drawText('Nachricht an die Druckerei (kopieren & senden):', {
    x: boxX + 6, y: boxY + boxH - lineH, size: 8, font: fontB, color: dark });
  let my = boxY + boxH - lineH * 2.2;
  for (const ml of msgLines) {
    if (my < boxY + 4) break;
    page.drawText(ml, { x: boxX + 6, y: my, size: 7.5, font, color: black });
    my -= lineH;
  }
  y = boxY - mmToPt(5);

  page.drawText('Wandkomposition  |  Druckerei-Anweisungen', {
    x: MAR, y: mmToPt(12), size: 7, font, color: rgb(0.55, 0.55, 0.55),
  });
};

// ===========================================================================
// CAD BLUEPRINT DRAWING PRIMITIVES
// ===========================================================================
//
// All primitives are pure helpers that take a pdf-lib `page`, a transform
// `{ toX, toY }` mapping wall mm → page pt, and grayscale parameters.
// No color is used anywhere in this section.
// ---------------------------------------------------------------------------

const BP_GREY = {
  black:    [0, 0, 0],
  ink:      [0.05, 0.05, 0.05],
  dim:      [0.30, 0.30, 0.30],
  mid:      [0.55, 0.55, 0.55],
  light:    [0.78, 0.78, 0.78],
  veryLight:[0.90, 0.90, 0.90],
  white:    [1, 1, 1],
};

function _bpRgb(rgbFn, name) { const [r, g, b] = BP_GREY[name]; return rgbFn(r, g, b); }

/** Draw subtle 10/50 cm grid clipped to the visible page (cm coords mapped via transform). */
WandExport.drawBlueprintGrid = function(page, wall, transform, pageWidthPt, pageHeightPt) {
  const { rgb } = PDFLib;
  const { toX, toY } = transform;
  const grey10 = _bpRgb(rgb, 'veryLight');
  const grey50 = _bpRgb(rgb, 'light');

  // Grid spans 0..wall.widthMm horizontally, 0..wall.heightMm vertically (wall coords).
  // We clamp to [0, wall.widthMm] etc., then convert to page coords.
  const wW = wall.widthMm;
  const wH = wall.heightMm;

  // Vertical lines every 10 mm of cm? No — grid is in cm: 10 cm = 100 mm, 50 cm = 500 mm.
  for (let x = 0; x <= wW + 0.5; x += 100) {
    const isMajor = (Math.round(x) % 500) === 0;
    const px = toX(x);
    if (px < -1 || px > pageWidthPt + 1) continue;
    page.drawLine({
      start: { x: px, y: toY(Math.min(wH, Math.max(0, 0))) },
      end:   { x: px, y: toY(wH) },
      thickness: isMajor ? 0.32 : 0.15,
      color: isMajor ? grey50 : grey10,
    });
  }
  for (let y = 0; y <= wH + 0.5; y += 100) {
    const isMajor = (Math.round(y) % 500) === 0;
    const py = toY(y);
    if (py < -1 || py > pageHeightPt + 1) continue;
    page.drawLine({
      start: { x: toX(0),  y: py },
      end:   { x: toX(wW), y: py },
      thickness: isMajor ? 0.32 : 0.15,
      color: isMajor ? grey50 : grey10,
    });
  }
};

/** Draw the wall outline as the strongest line (only the segments that fall on-page). */
WandExport.drawBlueprintWallOutline = function(page, wall, transform) {
  const { rgb } = PDFLib;
  const { toX, toY } = transform;
  const black = _bpRgb(rgb, 'black');
  const w = 1.1;
  // top
  page.drawLine({ start: { x: toX(0), y: toY(0) }, end: { x: toX(wall.widthMm), y: toY(0) }, thickness: w, color: black });
  // bottom
  page.drawLine({ start: { x: toX(0), y: toY(wall.heightMm) }, end: { x: toX(wall.widthMm), y: toY(wall.heightMm) }, thickness: w, color: black });
  // left
  page.drawLine({ start: { x: toX(0), y: toY(0) }, end: { x: toX(0), y: toY(wall.heightMm) }, thickness: w, color: black });
  // right
  page.drawLine({ start: { x: toX(wall.widthMm), y: toY(0) }, end: { x: toX(wall.widthMm), y: toY(wall.heightMm) }, thickness: w, color: black });
};

/** Draw keep-clear zones (zones.js): light grey fill for frame zones,
 *  45° hatching for no-drill / outlet zones, dashed clearance outline and
 *  the zone name. Greyscale like the rest of the blueprint. */
WandExport.drawBlueprintZones = function(page, zones, transform, fonts, wall) {
  if (!Array.isArray(zones) || !zones.length) return;
  const { rgb } = PDFLib;
  const { mmToPt } = WandExport;
  const { toX, toY } = transform;
  const mid = _bpRgb(rgb, 'mid'), dim = _bpRgb(rgb, 'dim'), veryLight = _bpRgb(rgb, 'veryLight');
  // Where cables may run: dashed lanes under everything else.
  if (wall && window.WandZones) for (const z of zones) {
    const cm = { kind: z.kind, cables: z.cables, x: z.xMm / 10, y: z.yMm / 10, width: z.widthMm / 10, height: z.heightMm / 10 };
    for (const l of WandZones.cableLanes(cm, { width: wall.widthMm / 10, height: wall.heightMm / 10 })) {
      page.drawRectangle({ x: toX(l.x * 10), y: toY((l.y + l.height) * 10), width: mmToPt(l.width * 10), height: mmToPt(l.height * 10),
        borderColor: mid, borderWidth: 0.4, borderDashArray: [1, 3] });
      page.drawText(WandExport.safeBlueprintText('mögliche Leitung', 40), l.dir === 'senkrecht'
        ? { x: toX(l.x * 10) + 3, y: toY(l.y * 10) - 8, size: 6, font: fonts.regular || fonts.bold, color: mid }
        : { x: toX(l.x * 10) + 3, y: toY((l.y + l.height) * 10) + 3, size: 6, font: fonts.regular || fonts.bold, color: mid });
    }
  }
  for (const z of zones) {
    const x = toX(z.xMm), yTop = toY(z.yMm), yBot = toY(z.yMm + z.heightMm);
    const w = mmToPt(z.widthMm), h = yTop - yBot;
    if (z.clearanceMm > 0 && wall) {
      // Clearance outline, clipped to the wall.
      const c = z.clearanceMm;
      const x0 = Math.max(0, z.xMm - c), y0 = Math.max(0, z.yMm - c);
      const x1 = Math.min(wall.widthMm, z.xMm + z.widthMm + c), y1 = Math.min(wall.heightMm, z.yMm + z.heightMm + c);
      if (x1 > x0 && y1 > y0) page.drawRectangle({ x: toX(x0), y: toY(y1), width: mmToPt(x1 - x0), height: mmToPt(y1 - y0),
        borderColor: mid, borderWidth: 0.4, borderDashArray: [3, 2] });
    }
    if (z.blocks === 'drill') {
      page.drawRectangle({ x, y: yBot, width: w, height: h, borderColor: dim, borderWidth: 0.6 });
      // Hatch: lines y = x - k within the rectangle, every 10 mm.
      const step = mmToPt(10);
      for (let k = -h; k < w; k += step) {
        const x1 = x + Math.max(0, k), y1 = yBot + Math.max(0, -k);
        const len = Math.min(w - Math.max(0, k), h - Math.max(0, -k));
        if (len <= 0) continue;
        page.drawLine({ start: { x: x1, y: y1 }, end: { x: x1 + len, y: y1 + len }, thickness: 0.35, color: mid });
      }
    } else {
      page.drawRectangle({ x, y: yBot, width: w, height: h, color: veryLight, borderColor: mid, borderWidth: 0.6 });
    }
    const label = WandExport.safeBlueprintText(z.label, 40);
    if (label) page.drawText(label, { x: x + 3, y: yTop - 9, size: 7, font: fonts.bold, color: dim });
  }
};

/** Draw frame outlines (medium black, no fill) and frame ID labels.
 *  Honours frame.shape: rectangle/square → rect, circle/oval → ellipse.
 *  Bounding box (xMm,yMm,widthMm,heightMm) is preserved either way so
 *  dimension lines, drill points, and exports stay correct. */
WandExport.drawBlueprintFrames = function(page, frames, frameIdMap, transform, fonts) {
  const { rgb } = PDFLib;
  const { mmToPt } = WandExport;
  const { toX, toY } = transform;
  const ink = _bpRgb(rgb, 'ink');
  const dim = _bpRgb(rgb, 'dim');
  const white = _bpRgb(rgb, 'white');

  for (const f of frames) {
    const fx = toX(f.xMm);
    const fyTop = toY(f.yMm);              // top in PDF coords
    const fyBot = toY(f.yMm + f.heightMm); // bottom in PDF coords
    const fw = mmToPt(f.widthMm);
    const fh = fyTop - fyBot;
    const id = frameIdMap[f.id];
    const shape = f.shape || 'rectangle';

    // Outline (no fill). Ellipse for circle/oval; rectangle otherwise.
    if (shape === 'circle' || shape === 'oval') {
      page.drawEllipse({
        x: fx + fw / 2, y: fyBot + fh / 2,
        xScale: fw / 2, yScale: fh / 2,
        borderColor: ink, borderWidth: 0.85,
      });
    } else {
      page.drawRectangle({
        x: fx, y: fyBot, width: fw, height: fh,
        borderColor: ink, borderWidth: 0.85,
      });
    }

    // ID label inside top-left, with thin white background for readability over grid
    const labelText = id;
    const labelSize = 9;
    const padPt = 1.6;
    const labelW = labelText.length * labelSize * 0.58 + padPt * 2;
    const labelH = labelSize + padPt * 1.4;
    const lx = fx + 2;
    const ly = fyTop - labelH - 1.5;
    page.drawRectangle({ x: lx, y: ly, width: labelW, height: labelH,
      color: white, borderColor: dim, borderWidth: 0.25 });
    page.drawText(labelText, { x: lx + padPt, y: ly + padPt + 0.5, size: labelSize, font: fonts.bold, color: ink });

    // Optional size sublabel inside top-left, just under the ID, if frame is wide enough.
    if (f.widthMm >= 240 && f.heightMm >= 120) {
      const subTxt = `${(f.widthMm/10).toFixed(1)} × ${(f.heightMm/10).toFixed(1)} cm  ·  ${(f.widthMm/25.4).toFixed(2)} × ${(f.heightMm/25.4).toFixed(2)} in`;
      page.drawText(subTxt, { x: fx + 2, y: ly - 9, size: 6, font: fonts.regular, color: dim });
    }

    // Frame name (sanitized) in top-right corner if there is room.
    const nm = WandExport.safeBlueprintText(f.name, 24);
    if (nm && f.widthMm >= 200) {
      const nameSize = 6.5;
      const nameW = nm.length * nameSize * 0.55;
      page.drawText(nm, { x: fx + fw - nameW - 3, y: fyTop - nameSize - 2, size: nameSize, font: fonts.regular, color: dim });
    }
  }
};

/** Draw drill points: small circle + crosshair + ID label. */
WandExport.drawBlueprintDrillPoints = function(page, drillList, transform, fonts) {
  const { rgb } = PDFLib;
  const { mmToPt } = WandExport;
  const { toX, toY } = transform;
  const ink = _bpRgb(rgb, 'ink');
  const dim = _bpRgb(rgb, 'dim');
  const white = _bpRgb(rgb, 'white');

  const r   = mmToPt(2.2);
  const arm = mmToPt(4.2);

  for (const item of drillList) {
    const { dp, drillBpId, frameBpId, frame } = item;
    const dx = toX(dp.absXMm);
    const dy = toY(dp.absYMm);

    // Circle
    page.drawCircle({ x: dx, y: dy, size: r, borderColor: ink, borderWidth: 0.7, color: white });
    // Crosshair (gap in centre so circle stays clean)
    page.drawLine({ start: { x: dx - arm, y: dy }, end: { x: dx - r * 0.4, y: dy }, thickness: 0.7, color: ink });
    page.drawLine({ start: { x: dx + r * 0.4, y: dy }, end: { x: dx + arm, y: dy }, thickness: 0.7, color: ink });
    page.drawLine({ start: { x: dx, y: dy - arm }, end: { x: dx, y: dy - r * 0.4 }, thickness: 0.7, color: ink });
    page.drawLine({ start: { x: dx, y: dy + r * 0.4 }, end: { x: dx, y: dy + arm }, thickness: 0.7, color: ink });

    // ID label, place upper-right of marker; if outside frame, shift inward.
    const labelSize = 7;
    const label = drillBpId;
    const labelW = label.length * labelSize * 0.58 + 3;
    const labelH = labelSize + 2;
    let lx = dx + arm + 1;
    let ly = dy + 1;
    // Keep inside frame if possible
    const frameRight = toX(frame.xMm + frame.widthMm);
    if (lx + labelW > frameRight - 2) lx = dx - arm - labelW - 1;
    page.drawRectangle({ x: lx, y: ly, width: labelW, height: labelH, color: white, borderColor: dim, borderWidth: 0.2 });
    page.drawText(label, { x: lx + 1.5, y: ly + 1.5, size: labelSize, font: fonts.bold, color: ink });
  }
};

/**
 * Draw a horizontal CAD dimension line with end ticks and centred label.
 * Coords are in PAGE pt.
 */
WandExport.drawBlueprintHDimensionLine = function(page, x1Pt, x2Pt, yPt, label, fonts) {
  const { rgb } = PDFLib;
  const ink = _bpRgb(rgb, 'ink');
  const dim = _bpRgb(rgb, 'dim');
  const white = _bpRgb(rgb, 'white');
  const tick = 3;
  const t = 0.45;
  page.drawLine({ start: { x: x1Pt, y: yPt }, end: { x: x2Pt, y: yPt }, thickness: t, color: ink });
  page.drawLine({ start: { x: x1Pt, y: yPt - tick }, end: { x: x1Pt, y: yPt + tick }, thickness: t, color: ink });
  page.drawLine({ start: { x: x2Pt, y: yPt - tick }, end: { x: x2Pt, y: yPt + tick }, thickness: t, color: ink });
  // Label on top of line, centred, with white blur background
  const size = 6.5;
  const labelW = label.length * size * 0.55 + 4;
  const cx = (x1Pt + x2Pt) / 2;
  const lx = cx - labelW / 2;
  const ly = yPt + 1.5;
  if (x2Pt - x1Pt > labelW + 4) {
    page.drawRectangle({ x: lx, y: ly, width: labelW, height: size + 2, color: white });
    page.drawText(label, { x: lx + 2, y: ly + 1.5, size, font: fonts.regular, color: ink });
  } else {
    // line too short: place label above end of segment
    page.drawRectangle({ x: x2Pt + 2, y: ly, width: labelW, height: size + 2, color: white });
    page.drawText(label, { x: x2Pt + 4, y: ly + 1.5, size, font: fonts.regular, color: dim });
  }
};

/** Vertical dimension line (arrows top/bottom, label rotated to right of line). */
WandExport.drawBlueprintVDimensionLine = function(page, xPt, y1Pt, y2Pt, label, fonts) {
  const { rgb, degrees } = PDFLib;
  const ink = _bpRgb(rgb, 'ink');
  const dim = _bpRgb(rgb, 'dim');
  const white = _bpRgb(rgb, 'white');
  const tick = 3;
  const t = 0.45;
  page.drawLine({ start: { x: xPt, y: y1Pt }, end: { x: xPt, y: y2Pt }, thickness: t, color: ink });
  page.drawLine({ start: { x: xPt - tick, y: y1Pt }, end: { x: xPt + tick, y: y1Pt }, thickness: t, color: ink });
  page.drawLine({ start: { x: xPt - tick, y: y2Pt }, end: { x: xPt + tick, y: y2Pt }, thickness: t, color: ink });

  const size = 6.5;
  const labelW = label.length * size * 0.55 + 4;
  const lineLen = Math.abs(y1Pt - y2Pt);
  const cy = (y1Pt + y2Pt) / 2;
  if (lineLen > labelW + 4) {
    // Rotate text 90deg, draw with small white background.
    const lx = xPt + 2;
    const ly = cy - labelW / 2;
    page.drawRectangle({ x: lx, y: ly, width: size + 2, height: labelW, color: white });
    page.drawText(label, { x: lx + size + 0.5, y: ly + 2, size, font: fonts.regular, color: ink, rotate: degrees(90) });
  } else {
    // Label outside the segment, beside the lower tick
    const ly = Math.max(y1Pt, y2Pt) + 2;
    page.drawRectangle({ x: xPt + 4, y: ly, width: labelW, height: size + 2, color: white });
    page.drawText(label, { x: xPt + 6, y: ly + 1.5, size, font: fonts.regular, color: dim });
  }
};

/** Draw all neighbor-gap dimension lines for the composition. */
WandExport.drawBlueprintGapDimensionLines = function(page, gaps, transform, fonts) {
  const { toX, toY } = transform;
  for (const g of gaps.horizontal) {
    if (g.gapMm < 1) continue; // < 0.1 cm: skip
    WandExport.drawBlueprintHDimensionLine(
      page,
      toX(g.xStartMm), toX(g.xEndMm), toY(g.yMidMm),
      WandExport.formatBlueprintLengthMm(g.gapMm),
      fonts,
    );
  }
  for (const g of gaps.vertical) {
    if (g.gapMm < 1) continue;
    WandExport.drawBlueprintVDimensionLine(
      page,
      toX(g.xMidMm), toY(g.yStartMm), toY(g.yEndMm),
      WandExport.formatBlueprintLengthMm(g.gapMm),
      fonts,
    );
  }
};

/**
 * Draw bounding-box wall margin dimensions.
 * Lines run from the composition edge outward toward the wall edge if visible
 * on the page; otherwise toward the page edge with a label.
 */
WandExport.drawBlueprintWallMarginDimensions = function(page, bounds, wall, margins, transform, pageWPt, pageHPt, fonts) {
  const { toX, toY } = transform;
  const { rgb } = PDFLib;
  const ink = _bpRgb(rgb, 'ink');
  const dim = _bpRgb(rgb, 'dim');
  const white = _bpRgb(rgb, 'white');
  const fmt = WandExport.formatBlueprintLengthMm;

  // Helper: place horizontal margin dim from x_start..x_end at given page-y
  const hDim = (x1, x2, y, label) => WandExport.drawBlueprintHDimensionLine(page, x1, x2, y, label, fonts);
  const vDim = (x, y1, y2, label) => WandExport.drawBlueprintVDimensionLine(page, x, y1, y2, label, fonts);

  // LEFT margin: from wall x=0 (or page edge) to bounds.minX, drawn above the composition.
  {
    const xStart = Math.max(toX(0), 4);             // wall edge or page edge
    const xEnd   = toX(bounds.minX);
    const y      = toY(bounds.minY) + 22;            // 22pt above composition top
    if (xEnd - xStart > 6) {
      hDim(xStart, xEnd, y, `Links ${fmt(margins.leftMm)}`);
    }
  }
  // RIGHT margin
  {
    const xStart = toX(bounds.maxX);
    const xEnd   = Math.min(toX(wall.widthMm), pageWPt - 4);
    const y      = toY(bounds.minY) + 22;
    if (xEnd - xStart > 6) {
      hDim(xStart, xEnd, y, `Rechts ${fmt(margins.rightMm)}`);
    }
  }
  // TOP (Oben) margin: vertical line above composition
  {
    const x   = toX(bounds.minX) - 22;
    const y1  = Math.min(toY(0), pageHPt - 4);       // ceiling
    const y2  = toY(bounds.minY);
    if (y1 - y2 > 6) {
      vDim(x, y1, y2, `Oben ${fmt(margins.topMm)}`);
    }
  }
  // FLOOR (Boden) margin: vertical line below composition
  {
    const x   = toX(bounds.minX) - 22;
    const y1  = toY(bounds.maxY);
    const y2  = Math.max(toY(wall.heightMm), 4);
    if (y1 - y2 > 6) {
      vDim(x, y1, y2, `Boden ${fmt(margins.bottomMm)}`);
    }
  }

  // Composition bounding box dashed rectangle (very subtle, for orientation)
  const cx = toX(bounds.minX);
  const cy = toY(bounds.maxY);
  const cw = toX(bounds.maxX) - cx;
  const ch = toY(bounds.minY) - cy;
  const t  = 0.25;
  const dash = (x1, y1, x2, y2) => {
    const len = Math.hypot(x2 - x1, y2 - y1);
    const segs = Math.max(2, Math.floor(len / 4));
    for (let i = 0; i < segs; i += 2) {
      const a = i / segs, b = Math.min(1, (i + 1) / segs);
      page.drawLine({
        start: { x: x1 + (x2 - x1) * a, y: y1 + (y2 - y1) * a },
        end:   { x: x1 + (x2 - x1) * b, y: y1 + (y2 - y1) * b },
        thickness: t, color: dim,
      });
    }
  };
  dash(cx, cy, cx + cw, cy);
  dash(cx, cy + ch, cx + cw, cy + ch);
  dash(cx, cy, cx, cy + ch);
  dash(cx + cw, cy, cx + cw, cy + ch);
};

/** Draw a 100 mm physical control line + label. Position is in PAGE pt. */
WandExport.drawBlueprintControlLine = function(page, xPt, yPt, fonts) {
  const { rgb } = PDFLib;
  const { mmToPt } = WandExport;
  const ink = _bpRgb(rgb, 'ink');
  const dim = _bpRgb(rgb, 'dim');
  const len = mmToPt(100);
  page.drawLine({ start: { x: xPt, y: yPt }, end: { x: xPt + len, y: yPt }, thickness: 0.9, color: ink });
  page.drawLine({ start: { x: xPt, y: yPt - 3 }, end: { x: xPt, y: yPt + 3 }, thickness: 0.9, color: ink });
  page.drawLine({ start: { x: xPt + len, y: yPt - 3 }, end: { x: xPt + len, y: yPt + 3 }, thickness: 0.9, color: ink });
  page.drawText('100 mm  /  3.94 in   Kontrolllinie', {
    x: xPt, y: yPt + 5, size: 6.5, font: fonts.regular, color: dim,
  });
  page.drawText('Nach dem Druck nachmessen.', {
    x: xPt, y: yPt - 10, size: 6, font: fonts.regular, color: dim,
  });
};

/**
 * CAD title block — bottom-right of page.
 * info: { projectName, wallWMm, wallHMm, frameCount, selectedOnly, dateStr,
 *         pageWMm, pageHMm, totalFrames, hasStaircase }
 */
WandExport.drawBlueprintTitleBlock = function(page, info, fonts, pageWPt, pageHPt) {
  const { rgb } = PDFLib;
  const { mmToPt } = WandExport;
  const ink = _bpRgb(rgb, 'ink');
  const dim = _bpRgb(rgb, 'dim');
  const mid = _bpRgb(rgb, 'mid');
  const white = _bpRgb(rgb, 'white');
  const veryLight = _bpRgb(rgb, 'veryLight');

  const padding = mmToPt(3);
  const blockW  = mmToPt(85);
  const blockH  = mmToPt(info.hardwareSummary ? 51 : 46);
  const x0 = pageWPt - blockW - mmToPt(4);
  const y0 = mmToPt(4);

  // Outer border + white background so title block stays legible over grid
  page.drawRectangle({ x: x0, y: y0, width: blockW, height: blockH,
    color: white, borderColor: ink, borderWidth: 0.8 });

  // Header bar
  const hdrH = mmToPt(7);
  page.drawRectangle({ x: x0, y: y0 + blockH - hdrH, width: blockW, height: hdrH,
    color: veryLight, borderColor: ink, borderWidth: 0.4 });
  // "Bohrplan" only when every frame has valid hanging hardware (hardware.js).
  page.drawText(`WANDKOMPOSITION  ·  ${info.planTitle || 'Bohrplan'}`, {
    x: x0 + padding, y: y0 + blockH - hdrH + padding, size: 8.5, font: fonts.bold, color: ink });

  // Body lines (label : value)
  const lines = [
    ['Projekt / Project',   info.projectName],
    ['Wand / Wall',         WandExport.formatBlueprintPair(info.wallWMm / 10, info.wallHMm / 10)],
    ['Massstab / Scale',    '1:1  ·  Actual Size  ·  100 %'],
    ['Einheiten / Units',   'cm / in'],
    ['Bilder / Frames',     info.selectedOnly
      ? `${info.frameCount} ausgewählt / selected (von ${info.totalFrames})`
      : `${info.frameCount}`],
    ['Datum / Date',        info.dateStr],
  ];
  if (info.hardwareSummary) lines.push(['Aufhängung', info.hardwareSummary]);

  let ly = y0 + blockH - hdrH - mmToPt(5.2);
  const lineH = mmToPt(4.7);
  const labelX = x0 + padding;
  const valX   = x0 + mmToPt(28);
  for (const [k, v] of lines) {
    page.drawText(k, { x: labelX, y: ly, size: 6.8, font: fonts.regular, color: mid });
    page.drawText(WandExport.safeBlueprintText(v, 70), { x: valX, y: ly, size: 7.2, font: fonts.bold, color: ink });
    ly -= lineH;
  }

  // Print warning bar
  const warnH = mmToPt(7);
  const warnY = y0;
  page.drawRectangle({ x: x0, y: warnY, width: blockW, height: warnH,
    color: ink });
  page.drawText('PRINT AT 100% / DO NOT SCALE / DO NOT FIT TO PAGE', {
    x: x0 + padding, y: warnY + padding, size: 7.2, font: fonts.bold, color: white });

  // Optional staircase note
  if (info.hasStaircase) {
    page.drawText('Hinweis: Treppen-Wand. Treppenlinie nicht im Blueprint dargestellt.', {
      x: x0, y: y0 + blockH + 2, size: 5.8, font: fonts.regular, color: mid });
  }
};

/** Compact legend: square / drill / dim / grid. */
WandExport.drawBlueprintLegend = function(page, xPt, yPt, fonts) {
  const { rgb } = PDFLib;
  const { mmToPt } = WandExport;
  const ink = _bpRgb(rgb, 'ink');
  const mid = _bpRgb(rgb, 'mid');
  const white = _bpRgb(rgb, 'white');
  const veryLight = _bpRgb(rgb, 'veryLight');

  const blockW = mmToPt(70);
  const blockH = mmToPt(15);
  page.drawRectangle({ x: xPt, y: yPt, width: blockW, height: blockH,
    color: white, borderColor: mid, borderWidth: 0.4 });

  const padX = mmToPt(2);
  let ix = xPt + padX;
  const iy = yPt + mmToPt(8.5);
  const labelY = yPt + mmToPt(2);

  // Frame rect symbol
  page.drawRectangle({ x: ix, y: iy, width: 14, height: 8, borderColor: ink, borderWidth: 0.85 });
  page.drawText('Rahmen', { x: ix, y: labelY, size: 5.8, font: fonts.regular, color: ink });
  ix += 36;

  // Drill point symbol
  const dx = ix + 7, dy = iy + 4;
  page.drawCircle({ x: dx, y: dy, size: 3.2, borderColor: ink, borderWidth: 0.7, color: white });
  page.drawLine({ start: { x: dx - 5, y: dy }, end: { x: dx - 1.5, y: dy }, thickness: 0.7, color: ink });
  page.drawLine({ start: { x: dx + 1.5, y: dy }, end: { x: dx + 5, y: dy }, thickness: 0.7, color: ink });
  page.drawLine({ start: { x: dx, y: dy - 5 }, end: { x: dx, y: dy - 1.5 }, thickness: 0.7, color: ink });
  page.drawLine({ start: { x: dx, y: dy + 1.5 }, end: { x: dx, y: dy + 5 }, thickness: 0.7, color: ink });
  page.drawText('Bohrpunkt', { x: ix, y: labelY, size: 5.8, font: fonts.regular, color: ink });
  ix += 42;

  // Dimension symbol
  page.drawLine({ start: { x: ix, y: iy + 4 }, end: { x: ix + 14, y: iy + 4 }, thickness: 0.45, color: ink });
  page.drawLine({ start: { x: ix, y: iy + 1 }, end: { x: ix, y: iy + 7 }, thickness: 0.45, color: ink });
  page.drawLine({ start: { x: ix + 14, y: iy + 1 }, end: { x: ix + 14, y: iy + 7 }, thickness: 0.45, color: ink });
  page.drawText('Abstand', { x: ix, y: labelY, size: 5.8, font: fonts.regular, color: ink });
  ix += 38;

  // Grid sample
  page.drawRectangle({ x: ix, y: iy - 2, width: 14, height: 12, borderColor: mid, borderWidth: 0.25, color: white });
  for (let g = 0; g < 14; g += 4) {
    page.drawLine({ start: { x: ix + g, y: iy - 2 }, end: { x: ix + g, y: iy + 10 }, thickness: 0.12, color: veryLight });
    page.drawLine({ start: { x: ix, y: iy - 2 + g }, end: { x: ix + 14, y: iy - 2 + g }, thickness: 0.12, color: veryLight });
  }
  page.drawText('Raster 10 / 50 cm', { x: ix - 4, y: labelY, size: 5.8, font: fonts.regular, color: ink });
};

/** Drill-point coordinate table appended to page bottom. Returns total height drawn. */
WandExport.drawBlueprintDrillTable = function(page, drillList, fonts, xPt, yPt, maxWPt) {
  const { rgb } = PDFLib;
  const { mmToPt } = WandExport;
  const ink = _bpRgb(rgb, 'ink');
  const mid = _bpRgb(rgb, 'mid');
  const veryLight = _bpRgb(rgb, 'veryLight');
  const white = _bpRgb(rgb, 'white');

  if (!drillList.length) return 0;

  const cols = [
    { key: 'drillBpId', label: 'ID',     w: 28 },
    { key: 'frameBpId', label: 'Frame',  w: 32 },
    { key: 'fromLeft',  label: 'Links / Left',   w: 78 },
    { key: 'fromFloor', label: 'Boden / Floor',  w: 78 },
  ];
  const totalW = cols.reduce((s, c) => s + c.w, 0);
  const rowH = 11;
  const headerH = 12;
  const maxRows = Math.max(0, Math.floor((mmToPt(40)) / rowH)); // limit table height
  const rowsToDraw = Math.min(drillList.length, maxRows);

  // White background
  page.drawRectangle({ x: xPt, y: yPt, width: totalW, height: headerH + rowsToDraw * rowH + 2,
    color: white, borderColor: mid, borderWidth: 0.4 });
  // Header bg
  page.drawRectangle({ x: xPt, y: yPt + rowsToDraw * rowH, width: totalW, height: headerH,
    color: veryLight });

  let cx = xPt;
  for (const c of cols) {
    page.drawText(c.label, { x: cx + 2, y: yPt + rowsToDraw * rowH + 3, size: 6.5, font: fonts.bold, color: ink });
    cx += c.w;
  }
  // Rows
  for (let i = 0; i < rowsToDraw; i++) {
    const row = drillList[i];
    const rowY = yPt + (rowsToDraw - 1 - i) * rowH;
    let cx2 = xPt;
    const cells = {
      // "~": hanging hardware not measured / estimated (hardware.js)
      drillBpId: row.drillBpId + (row.dp.hardwareStatus && row.dp.hardwareStatus !== 'measured' ? ' ~' : ''),
      frameBpId: row.frameBpId,
      fromLeft:  WandExport.formatBlueprintLengthMm(row.dp.fromLeftWallMm),
      fromFloor: WandExport.formatBlueprintLengthMm(row.dp.fromFloorMm),
    };
    for (const c of cols) {
      page.drawText(String(cells[c.key]), { x: cx2 + 2, y: rowY + 2, size: 6, font: fonts.regular, color: ink });
      cx2 += c.w;
    }
    if (i < rowsToDraw - 1) {
      page.drawLine({ start: { x: xPt, y: rowY }, end: { x: xPt + totalW, y: rowY }, thickness: 0.15, color: veryLight });
    }
  }
  // Truncation note
  if (drillList.length > rowsToDraw) {
    page.drawText(`(+${drillList.length - rowsToDraw} weitere Bohrpunkte — siehe Bohrkarten-Export)`, {
      x: xPt, y: yPt - 8, size: 5.5, font: fonts.regular, color: mid });
  }
  if (drillList.some(r => r.dp.hardwareStatus && r.dp.hardwareStatus !== 'measured')) {
    page.drawText('~ = Aufhängung nicht gemessen / geschätzt: vor dem Bohren am Rahmen nachmessen', {
      x: xPt, y: yPt - (drillList.length > rowsToDraw ? 15 : 8), size: 5.5, font: fonts.regular, color: mid });
  }
  return headerH + rowsToDraw * rowH + 2;
};

// ===========================================================================
// MAIN BLUEPRINT RENDERER
// ===========================================================================

WandExport.renderPrintShopPdf = async function(exportModel, options = {}) {
  await WandExport.ensurePdfLib();
  const { PDFDocument, rgb, StandardFonts } = PDFLib;
  const { mmToPt, recommendPrintShopFormat,
          getPrintShopPageSize, renderPrintShopInstructionPage,
          assignBlueprintFrameIds, assignBlueprintDrillIds,
          getCompositionBounds, getWallMarginsForBounds,
          findBlueprintGapDimensions } = WandExport;

  const {
    paddingMm = 50,
    formatId  = 'auto',
    includeInstructionPage = true,
    corrX = 1,
    corrY = 1,
    customRollWidthMm,
  } = options;

  // Fail fast on ROLL_CUSTOM + missing/invalid width — better an explicit
  // error here than a silent fallback to A0 in the size lookup below.
  if (formatId === 'ROLL_CUSTOM' && !WandExport.isValidCustomRollWidthMm(customRollWidthMm)) {
    throw new Error(`Ungültige Rollenbreite. Bitte Wert zwischen ${WandExport.ROLL_CUSTOM_MIN_MM} und ${WandExport.ROLL_CUSTOM_MAX_MM} mm eingeben.`);
  }

  // Apply printer-distortion calibration (deep-clone) so geometry stays cm-accurate.
  const { applyPrintCalibrationToGeometry } = WandExport;
  const model = (corrX !== 1 || corrY !== 1)
    ? applyPrintCalibrationToGeometry(exportModel, corrX, corrY)
    : exportModel;

  if (!model.frames || model.frames.length === 0) {
    throw new Error('Keine Bilder zu exportieren.');
  }

  // Use the shared bounds helper so renderer + modal preview always
  // produce identical print geometry. Wall-clamp when the wall is known
  // so a composition near a wall corner doesn't extend the page into
  // negative wall coordinates. Script order guarantees
  // calculatePrintBounds is loaded; the legacy fallback was retired in
  // the "Retire legacy template bounds usage" commit.
  const _sharedPb = WandExport.calculatePrintBounds(model.frames, {
    paddingMm,
    wallMm: model.wall ? { widthMm: model.wall.widthMm, heightMm: model.wall.heightMm } : null,
  });
  if (!_sharedPb) {
    throw new Error('Keine Bilder zu exportieren.');
  }
  const bounds = {
    minX:     _sharedPb.print.minX,
    minY:     _sharedPb.print.minY,
    maxX:     _sharedPb.print.maxX,
    maxY:     _sharedPb.print.maxY,
    widthMm:  _sharedPb.print.widthMm,
    heightMm: _sharedPb.print.heightMm,
  };
  const rec     = recommendPrintShopFormat(bounds.widthMm, bounds.heightMm, 0);
  // Pass the custom roll width through so ROLL_CUSTOM resolves to the
  // user's number; other format ids ignore the option harmlessly.
  const chosen  = formatId === 'auto'
    ? rec
    : (getPrintShopPageSize(formatId, false, { customRollWidthMm }) || rec);
  // Tag the chosen page-size record with the format id so the dynamic-
  // height substitution below can look up the original entry's flags
  // (the spread in `recommendPrintShopFormat` already carries `.id`).
  if (formatId !== 'auto' && !chosen.id) chosen.id = formatId;

  // Dynamic formats (roll plotters) have a 30 m sentinel `hMm` purely so
  // the recommender's fit-check says yes for any realistic composition.
  // The actual PDF page should be sized to the composition, not the
  // sentinel — otherwise we'd emit a 30 m page that some viewers
  // downscale or refuse. Look up the entry by id and substitute
  // `bounds.heightMm` when `dynamic` is set.
  const chosenEntry = WandExport._getPrintShopFormatEntry &&
                      WandExport._getPrintShopFormatEntry(chosen.id);
  const isDynamic   = !!(chosenEntry && chosenEntry.dynamic);
  const effectiveHMm = isDynamic ? bounds.heightMm : chosen.hMm;

  const pgW = mmToPt(chosen.wMm);
  const pgH = mmToPt(effectiveHMm);

  const pdfDoc = await PDFDocument.create();
  const font   = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontB  = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fonts  = { regular: font, bold: fontB };

  // 1) Instruction page (optional, A4) — augmented with placement guidance
  // computed from the same shared bounds we used to size the page.
  if (includeInstructionPage) {
    const placement = _sharedPb ? _sharedPb.placement : null;
    let strategyLabel = null;
    if (_sharedPb && typeof WandExport.planPrintStrategies === 'function') {
      try {
        const plan = WandExport.planPrintStrategies(_sharedPb.print, {
          customRollWidthMm: options.customRollWidthMm,
          workflow: 'printshop',
        });
        if (plan && plan.recommended) strategyLabel = plan.recommended.label;
      } catch (_) { /* swallow — strategy label is informational */ }
    }
    // When THIS export will actually split into strips (selected roll
    // too narrow), hand the concrete layout to the instruction page so
    // it can print the assembly steps. Mirrors the multi-strip
    // detection below. Computed here (not reusing the detection vars
    // which are declared later) to keep the instruction block above the
    // template branch.
    let stripLayout = null;
    const _rollW = chosen.wMm;
    if (isDynamic && Number.isFinite(_rollW) && _rollW < bounds.widthMm &&
        typeof WandExport.buildVerticalStripLayout === 'function') {
      const _ov = (typeof WandExport.STRIP_OVERLAP_MM === 'number') ? WandExport.STRIP_OVERLAP_MM : 5;
      const _l = WandExport.buildVerticalStripLayout(_sharedPb.print, _rollW, _ov);
      if (_l && _l.stripCount > 1) stripLayout = _l;
    }
    await renderPrintShopInstructionPage(pdfDoc, bounds.widthMm, bounds.heightMm,
      { ...options, placement, strategyLabel, stripLayout });
  }

  // 1a) Check report (Prüfbericht), A4 — before the template pages so it
  // also precedes the multi-strip branch, which returns early.
  if (options.includeCheckReport && typeof WandExport.appendCheckReportPages === 'function') {
    await WandExport.appendCheckReportPages(pdfDoc, exportModel,
      { units: options.units, selectedOnly: options.selectedOnly });
  }
  // 1a') Montageblatt (export-install.js): ordered drill table, control
  // bars, drilling disclaimer.
  if (options.includeInstallSheet && typeof WandExport.appendInstallSheetPages === 'function') {
    await WandExport.appendInstallSheetPages(pdfDoc, exportModel,
      { units: options.units, order: options.installOrder, country: options.country });
  }

  // 1b) MULTI-STRIP BRANCH (V2)
  // A dynamic roll format whose width cannot cover the print bounds in
  // one piece becomes a multi-PAGE 1:1 strip template — never a
  // scaled-down single page. Triggered only for explicitly-chosen roll
  // formats (auto-selected rolls always fit, so they never land here).
  // Fixed sheets (A0 etc.) keep the single-page path below.
  const rollWidthMm = chosen.wMm;
  const needsMultiStrip = isDynamic &&
    Number.isFinite(rollWidthMm) && rollWidthMm < bounds.widthMm &&
    typeof WandExport.buildVerticalStripLayout === 'function';

  if (needsMultiStrip) {
    const overlapMm = (typeof WandExport.STRIP_OVERLAP_MM === 'number')
      ? WandExport.STRIP_OVERLAP_MM : 5;
    const layout = WandExport.buildVerticalStripLayout(_sharedPb.print, rollWidthMm, overlapMm);
    if (layout && layout.stripCount > 1) {
      const { ordered: orderedFrames, idByFrameId } = assignBlueprintFrameIds(model.frames);
      const { list: drillList } = assignBlueprintDrillIds(orderedFrames, idByFrameId);
      const gaps = findBlueprintGapDimensions(model.frames);
      const black = rgb(0, 0, 0);
      const grey  = rgb(0.45, 0.45, 0.45);
      const seam  = rgb(0.83, 0.07, 0.13);

      for (const strip of layout.strips) {
        const sPgW = mmToPt(strip.widthMm);
        const sPgH = mmToPt(strip.heightMm);
        const sPage = pdfDoc.addPage([sPgW, sPgH]);

        // Strip-local 1:1 transform: world mm → page pt, origin shifted
        // to this strip's top-left. Pure translation, no scale. Geometry
        // outside [strip.minX, strip.maxX] lands off-page and is clipped
        // by the PDF page bounds — frames crossing a seam therefore
        // appear cut on both adjacent strips.
        const sOffX = strip.minX;
        const sOffY = strip.minY;
        const sTransform = {
          toX: (xMm) => mmToPt(xMm - sOffX),
          toY: (yMm) => sPgH - mmToPt(yMm - sOffY),
        };

        WandExport.drawBlueprintGrid(sPage, model.wall, sTransform, sPgW, sPgH);
        WandExport.drawBlueprintWallOutline(sPage, model.wall, sTransform);
        WandExport.drawBlueprintZones(sPage, model.zones, sTransform, fonts, model.wall);
        WandExport.drawBlueprintFrames(sPage, orderedFrames, idByFrameId, sTransform, fonts);
        WandExport.drawBlueprintDrillPoints(sPage, drillList, sTransform, fonts);
        WandExport.drawBlueprintGapDimensionLines(sPage, gaps, sTransform, fonts);

        // Overlap seam markers. The seam between strip k and k+1 carries
        // a shared letter (A, B, C…) printed on both adjacent strips so
        // the installer knows which edges to align.
        const dash = { dashArray: [4, 3] };
        if (strip.overlapLeftMm > 0) {
          const x = mmToPt(strip.overlapLeftMm);
          const letter = String.fromCharCode(64 + strip.index - 1);  // prev seam
          sPage.drawLine({ start: { x, y: 0 }, end: { x, y: sPgH }, thickness: 0.6, color: seam, ...dash });
          sPage.drawText(`Überlappung ${letter}-${letter} mit Bahn ${strip.index - 1}`,
            { x: x + 3, y: sPgH / 2, size: 7, font: fontB, color: seam });
        }
        if (strip.overlapRightMm > 0) {
          const x = sPgW - mmToPt(strip.overlapRightMm);
          const letter = String.fromCharCode(64 + strip.index);      // next seam
          sPage.drawLine({ start: { x, y: 0 }, end: { x, y: sPgH }, thickness: 0.6, color: seam, ...dash });
          sPage.drawText(`Überlappung ${letter}-${letter} mit Bahn ${strip.index + 1}`,
            { x: x - mmToPt(2) - 90, y: sPgH / 2, size: 7, font: fontB, color: seam });
        }

        // Strip header (top padding strip — no geometry lives there).
        const startXcm = (strip.minX / 10).toFixed(1);
        const startYcm = (strip.minY / 10).toFixed(1);
        const wholeWcm = (_sharedPb.print.widthMm  / 10).toFixed(1);
        const wholeHcm = (_sharedPb.print.heightMm / 10).toFixed(1);
        sPage.drawText(`Bahn ${strip.index} von ${strip.count}`,
          { x: mmToPt(8), y: sPgH - mmToPt(8), size: 11, font: fontB, color: black });
        sPage.drawText(`Start dieser Bahn: ${startXcm} cm von links · ${startYcm} cm von oben  ·  Gesamt-Schablone: ${wholeWcm} × ${wholeHcm} cm`,
          { x: mmToPt(8), y: sPgH - mmToPt(13), size: 7.5, font, color: grey });

        // 100 mm control line (1:1 proof) + footer warning.
        WandExport.drawBlueprintControlLine(sPage, mmToPt(8), mmToPt(14), fonts);
        sPage.drawText(`Bahn ${strip.index}/${strip.count}  —  PRINT AT 100% / ACTUAL SIZE  —  NICHT SKALIEREN`,
          { x: mmToPt(8), y: sPgH - mmToPt(6), size: 7, font: fontB, color: black });
      }

      return await pdfDoc.save();
    }
    // layout null / single strip → fall through to single-page path.
  }

  // 2) Blueprint template page — exact physical size
  const page  = pdfDoc.addPage([pgW, pgH]);

  // Page coordinate transform (wall mm → page pt). bounds.minX / minY may be negative
  // when composition starts close to wall edge. Mapping ensures 1:1 scaling.
  const offsetXMm = bounds.minX;
  const offsetYMm = bounds.minY;
  const toX = (xMm) => mmToPt(xMm - offsetXMm);
  const toY = (yMm) => pgH - mmToPt(yMm - offsetYMm);
  const transform = { toX, toY };

  // 2a) Subtle CAD grid (10 cm / 50 cm)
  WandExport.drawBlueprintGrid(page, model.wall, transform, pgW, pgH);

  // 2b) Wall outline (strongest line) — only on-page segments are visible.
  WandExport.drawBlueprintWallOutline(page, model.wall, transform);
  WandExport.drawBlueprintZones(page, model.zones, transform, fonts, model.wall);

  // 2c) Composition margin dimensions (bounding box → wall edges)
  const compBounds = getCompositionBounds(model.frames);
  const margins    = getWallMarginsForBounds(compBounds, model.wall);
  WandExport.drawBlueprintWallMarginDimensions(page, compBounds, model.wall, margins, transform, pgW, pgH, fonts);

  // 2d) Frame outlines + IDs
  const { ordered: orderedFrames, idByFrameId } = assignBlueprintFrameIds(model.frames);
  WandExport.drawBlueprintFrames(page, orderedFrames, idByFrameId, transform, fonts);

  // 2e) Drill points
  const { list: drillList } = assignBlueprintDrillIds(orderedFrames, idByFrameId);
  WandExport.drawBlueprintDrillPoints(page, drillList, transform, fonts);

  // 2f) Gap dimensions for nearest neighbours
  const gaps = findBlueprintGapDimensions(model.frames);
  WandExport.drawBlueprintGapDimensionLines(page, gaps, transform, fonts);

  // 2g) Title block (bottom-right) + control line (bottom-left) + legend
  const projectName = ((window.state && state.project && state.project.currentProjectName) || 'Wandkomposition')
    + (model.variant ? ` · ${model.variant.name}` : '');
  const totalFrames = (window.state && state.frames) ? state.frames.length : model.frames.length;
  const hasStaircase = !!(window.state && state.wall && state.wall.type === 'staircase');
  WandExport.drawBlueprintTitleBlock(page, {
    projectName: WandExport.safeBlueprintText(projectName, 60),
    wallWMm: model.wall.widthMm,
    wallHMm: model.wall.heightMm,
    frameCount: model.frames.length,
    totalFrames,
    selectedOnly: model.frames.length !== totalFrames,
    dateStr: new Date().toISOString().slice(0, 10),
    hasStaircase,
    planTitle: model.plan ? model.plan.title : 'Bohrplan',
    // Compact for the 85 mm title block: "6 / 8 gemessen · 2 prüfen".
    hardwareSummary: (model.plan && model.plan.counts) ? (() => {
      const c = model.plan.counts, total = model.frames.length;
      return `${c.measured} / ${total} gemessen` + (c.measured < total ? ` · ${total - c.measured} prüfen` : '');
    })() : '',
  }, fonts, pgW, pgH);

  // Control line: bottom-left of page, inside padding strip.
  WandExport.drawBlueprintControlLine(page, mmToPt(8), mmToPt(14), fonts);

  // Legend: just above control line, only if there is room
  if (mmToPt(40) < pgH * 0.5) {
    WandExport.drawBlueprintLegend(page, mmToPt(8), mmToPt(28), fonts);
  }

  // Drill-point table to the right of the control line, only if room.
  // Place it between control line area and title block.
  const tblX = mmToPt(8);
  const tblY = mmToPt(46);
  const tblMaxW = pgW - mmToPt(95) - tblX;
  if (tblMaxW > 180) {
    WandExport.drawBlueprintDrillTable(page, drillList, fonts, tblX, tblY, tblMaxW);
  }

  // Footer: print warning across full bottom edge so it shows on every print
  page.drawText('PRINT AT 100% / ACTUAL SIZE  —  BEI 100 % / TATSÄCHLICHER GRÖSSE DRUCKEN  —  DO NOT SCALE / NICHT SKALIEREN', {
    x: mmToPt(8), y: pgH - mmToPt(6), size: 7, font: fontB, color: rgb(0, 0, 0),
  });

  return await pdfDoc.save();
};
