// ============================================================
// WANDKOMPOSITION — Print shop file: the whole template 1:1 on one sheet
// ============================================================
// Readable in black and white, in our look. Page size matches the
// composition + 50 mm padding so the print stays 1:1 actual size.
//
// The correction of the user's own printer (corrX, corrY) is NOT applied:
// the plotter of a print shop is another machine. Title and scale bar stand
// in the 50 mm margin, never over the pictures.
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

After printing, please check that the scale bar at the bottom left is exactly 10 cm long.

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

Nach dem Druck bitte kurz prüfen, ob der Kontrollbalken unten links genau 10 cm lang ist.

Ein einfacher Schwarz-Weiss-Druck auf mattem Papier mit ca. 80-120 g/m² reicht vollkommen aus.
Kein Fotopapier nötig.
Kein Beschnitt nötig.

Vielen Dank.`;
};

// ---------------------------------------------------------------------------
// PAGE FOR THE PRINT SHOP (A4)
// ---------------------------------------------------------------------------

/**
 * What the print shop must know (German and English), where the template
 * goes on the wall, and a message to send along.
 * options: placement, strategyLabel, stripLayout, model (for the plan), kit (shared: the caller finishes it)
 */
WandExport.renderPrintShopInstructionPage = async function (pdfDoc, widthMm, heightMm, options = {}) {
  const kit = options.kit || await WandExport.typeKit(pdfDoc), S = WandExport.SHEET, cw = S.w - 2 * S.m, page = await WandExport.sheetPage(pdfDoc, kit, 'Für die *Druckerei*');
  const strips = options.stripLayout && options.stripLayout.stripCount > 1 ? options.stripLayout : null;
  let y = 116;
  kit.box(page, S.m, y, cw, 78, S.yellow, 16);
  kit.text(page, `${widthMm.toFixed(0)} × ${heightMm.toFixed(0)} mm`, S.m + 18, y + 41, { size: 32, track: -0.05 });
  kit.text(page, `Endformat, Originalgrösse  ·  final size, 1:1  ·  ${WandExport.mmToInch(widthMm).toFixed(1)} × ${WandExport.mmToInch(heightMm).toFixed(1)} in`, S.m + 18, y + 62, { size: 10 });
  y = WandExport.sheetSteps(kit, page, y + 106, [
    ['Mit 100 % drucken. Nicht skalieren, nicht an ein Format anpassen.', 'Print at 100 %. Do not scale, do not fit to page.'],
    ['Mattes Papier, 80 bis 120 g/m². Schwarz-Weiss reicht, kein Beschnitt.', 'Matte paper, 80 to 120 gsm. Black and white is fine, no bleed.'],
    ['Nach dem Druck den Balken unten links messen: genau 10 cm. Sonst nicht verwenden.', 'After printing, measure the bar at the bottom left: exactly 10 cm.'],
    ...(strips ? [[`Die Schablone hat ${strips.stripCount} Bahnen für eine Rolle von ${Math.round(strips.rollWidthMm)} mm. Jede Bahn ist eine Seite.`, `${strips.stripCount} strips for a roll of ${Math.round(strips.rollWidthMm)} mm, one page each.`]] : []),
  ]) + 8;
  if (options.placement) {
    const p = options.placement, inch = options.units === 'imperial', num = cm => (inch ? `${(cm / 2.54).toFixed(2)} in` : `${cm.toFixed(1)} cm`);
    kit.text(page, 'So kommt sie an die Wand', S.m, y, { size: 15, track: -0.035 }); y += 12;
    let tx = S.m, h = 0;
    if (options.model) {
      const m = options.model, w = 210, k = Math.min(w / m.wall.widthMm, 128 / m.wall.heightMm), ox = S.m + (w - m.wall.widthMm * k) / 2;
      h = WandExport.drawWallPlan(kit, page, m, S.m, y, w, 128, { focus: '-' });
      kit.box(page, ox + p.originXcm * 10 * k, y + p.originYcm * 10 * k, p.widthCm * 10 * k, p.heightCm * 10 * k, 'none', 0, `stroke="${S.blue}" stroke-width="1.2" stroke-dasharray="4 2"`);
      tx += w + 18;
    }
    let ty = y + 10;
    for (const t of [`Linke obere Ecke der Schablone: ${num(p.originXcm)} ${WandExport.sides(options.model).left}, ${num(p.originYcm)} von der Decke.`, 'Mit Klebeband locker befestigen, mit der Wasserwaage ausrichten. Zwei Masse nachprüfen.',
      strips ? 'Mit Bahn 1 links beginnen. Die nächste so auflegen, dass die blauen Kreuze genau übereinander liegen.' : '', options.strategyLabel && !strips ? `Empfohlenes Format: ${options.strategyLabel}.` : ''].filter(Boolean)) {
      for (const l of kit.wrap(t, S.w - S.m - tx, { size: 10 })) { kit.text(page, l, tx, ty, { size: 10 }); ty += 13; } ty += 5;
    }
    y = Math.max(y + h, ty) + 24;
  }
  const lines = WandExport.createPrintShopOrderMessage(widthMm, heightMm, 'de').split('\n').flatMap(l => (l ? kit.wrap(l, cw - 32, { size: 8.6 }) : [''])).filter((l, i, all) => l || all[i - 1]);
  const lead = Math.min(11, (S.h - 44 - y - 40) / lines.length);
  kit.box(page, S.m, y - 6, cw, lines.length * lead + 36, S.pale, 14);
  kit.text(page, 'Nachricht zum Kopieren', S.m + 16, y + 12, { size: 10, font: 'bold' });
  lines.forEach((l, i) => { if (l) kit.text(page, l, S.m + 16, y + 27 + i * lead, { size: Math.min(8.6, lead * 0.85) }); });
  if (!options.kit) kit.finish();
};

// ---------------------------------------------------------------------------
// THE TEMPLATE, 1:1
// ---------------------------------------------------------------------------

/**
 * Draw the part of the wall that begins at minX / minY (mm) on a page in real
 * size: grid, zones, frames, gaps, distances to the walls, holes.
 */
WandExport.drawTemplateSheet = function (kit, page, model, rows, minX, minY, units) {
  const { mmToPt } = WandExport, S = WandExport.SHEET, W = page.getWidth(), H = page.getHeight(), u = units === 'imperial' ? 'in' : 'cm', len = mm => `${_ioLen(mm, units)} ${u}`;
  const X = mm => mmToPt(mm - minX), Y = mm => mmToPt(mm - minY), wall = model.wall, live = WandZones.list(WandExport.sourceOf(model));
  const line = (x1, y1, x2, y2, color, width, dash = '') => kit.svg(page, `<path d="M${x1} ${y1}L${x2} ${y2}" fill="none" stroke="${color}" stroke-width="${width}" ${dash ? `stroke-dasharray="${dash}"` : ''}/>`);
  // Grid: 10 cm fine, 50 cm stronger, only on the wall.
  const x0 = Math.max(0, X(0)), x1 = Math.min(W, X(wall.widthMm)), y0 = Math.max(0, Y(0)), y1 = Math.min(H, Y(wall.heightMm));
  for (let mm = 0; mm <= wall.widthMm; mm += 100) if (X(mm) >= 0 && X(mm) <= W) line(X(mm), y0, X(mm), y1, mm % 500 ? '#e6e7ec' : '#c3c5ce', mm % 500 ? 0.4 : 0.7);
  for (let mm = 0; mm <= wall.heightMm; mm += 100) if (Y(mm) >= 0 && Y(mm) <= H) line(x0, Y(mm), x1, Y(mm), mm % 500 ? '#e6e7ec' : '#c3c5ce', mm % 500 ? 0.4 : 0.7);
  kit.box(page, X(0), Y(0), mmToPt(wall.widthMm), mmToPt(wall.heightMm), 'none', 0, `stroke="${S.ink}" stroke-width="1.4"`);
  // Cable lanes, then furniture, windows … as outlines.
  for (const z of live) for (const l of WandZones.cableLanes(z, { width: wall.widthMm / 10, height: wall.heightMm / 10 })) {
    kit.box(page, X(l.x * 10), Y(l.y * 10), mmToPt(l.width * 10), mmToPt(l.height * 10), 'none', 0, `stroke="#8a5a00" stroke-width="0.8" stroke-dasharray="2 5"`);
    kit.text(page, 'mögliche Leitung', Math.max(6, X(l.x * 10)) + 5, Math.max(6, Y(l.y * 10)) + 14, { size: 10, color: '#8a5a00' });
  }
  for (const z of model.zones || []) {
    kit.box(page, X(z.xMm), Y(z.yMm), mmToPt(z.widthMm), mmToPt(z.heightMm), '#ffffff', 0, `stroke="${S.quiet}" stroke-width="0.9" stroke-dasharray="7 4"`);
    const from = Math.max(0, X(z.xMm)) + 8, room = Math.min(W, X(z.xMm + z.widthMm)) - from - 6;
    // Not where a picture would cover part of it.
    const free = !model.frames.some(f => X(f.xMm) < from + room && X(f.xMm + f.widthMm) > from && f.yMm < z.yMm + 12 && f.yMm + f.heightMm > z.yMm);
    if (room > 50 && free) kit.text(page, kit.fit(`${z.label}, ${_ioLen(z.widthMm, units)} × ${len(z.heightMm)}`, room, { size: 12 }), from, Math.max(6, Y(z.yMm)) + 18, { size: 12, color: S.quiet });
  }
  const step = new Map(), risky = new Map(); for (const r of rows) { if (!step.has(r.frameId)) step.set(r.frameId, r.step); if (r.cable) risky.set(r.ledge ? `${r.frameId}:${r.hole}` : r.frameId, r.cable); }
  for (const f of model.frames) {
    const round = f.shape === 'circle' || f.shape === 'oval', a = [X(f.xMm), Y(f.yMm), mmToPt(f.widthMm), mmToPt(f.heightMm)], at = `fill="#ffffff" stroke="${S.ink}" stroke-width="1.4"`;
    kit.svg(page, round ? `<ellipse cx="${a[0] + a[2] / 2}" cy="${a[1] + a[3] / 2}" rx="${a[2] / 2}" ry="${a[3] / 2}" ${at}/>` : `<rect x="${a[0]}" y="${a[1]}" width="${a[2]}" height="${a[3]}" ${at}/>`);
    // Below the middle, where no hole is; smaller on small frames.
    // In the middle of what this page shows of it.
    const from = Math.max(0, a[0]), seen = Math.min(W, a[0] + a[2]) - from, size = Math.min(26, a[2] * 0.14, a[3] * 0.14, seen * 0.14), ty = a[1] + a[3] * 0.62;
    if (seen < 60) continue;
    kit.text(page, kit.fit(f.name, seen - 16, { size, font: 'bold', track: -0.03 }), from + seen / 2, ty, { size, font: 'bold', track: -0.03, align: 'center' });
    kit.text(page, kit.fit(`${step.has(f.id) ? `Nr. ${step.get(f.id)}, ` : ''}${_ioLen(f.widthMm, units)} × ${len(f.heightMm)}`, seen - 10, { size: size * 0.6 }), from + seen / 2, ty + size, { size: size * 0.6, color: S.quiet, align: 'center' });
  }
  // Gaps between neighbours.
  const gaps = WandExport.findBlueprintGapDimensions(model.frames);
  const dim = (xa, ya, xb, yb) => { const v = xa === xb; line(xa, ya, xb, yb, S.blue, 0.8); for (const [x, y] of [[xa, ya], [xb, yb]]) v ? line(x - 4, y, x + 4, y, S.blue, 0.8) : line(x, y - 4, x, y + 4, S.blue, 0.8); };
  const tag = (t, x, y) => { const w = kit.width(t, { size: 9.5, font: 'bold' }) + 8; kit.box(page, x - w / 2, y - 10, w, 14, '#ffffff', 3); kit.text(page, t, x, y, { size: 9.5, font: 'bold', color: S.blue, align: 'center' }); };
  for (const g of gaps.horizontal) if (g.gapMm >= 1) { dim(X(g.xStartMm), Y(g.yMidMm), X(g.xEndMm), Y(g.yMidMm)); tag(len(g.gapMm), (X(g.xStartMm) + X(g.xEndMm)) / 2, Y(g.yMidMm) - 9); }
  for (const g of gaps.vertical) if (g.gapMm >= 1) { dim(X(g.xMidMm), Y(g.yStartMm), X(g.xMidMm), Y(g.yEndMm)); tag(len(g.gapMm), X(g.xMidMm) + kit.width(len(g.gapMm), { size: 9.5, font: 'bold' }) / 2 + 12, (Y(g.yStartMm) + Y(g.yEndMm)) / 2 + 4); }
  // How far the group is from the walls: in the margin around it.
  const b = WandExport.getCompositionBounds(WandExport.printItems(model)), far = WandExport.getWallMarginsForBounds(b, wall), top = Y(b.minY) - 20, left = X(b.minX) - 20, o = { size: 11, font: 'bold' };
  const la = Math.max(4, X(0)), ra = Math.min(W - 4, X(wall.widthMm)), ta = Math.max(4, Y(0)), ba = Math.min(H - 4, Y(wall.heightMm));
  if (X(b.minX) - la > 12 && top > 14) { dim(la, top, X(b.minX), top); kit.text(page, len(far.leftMm), la, top - 21, o); kit.text(page, WandExport.sides(model).leftWall, la, top - 8, { size: 10 }); }
  if (ra - X(b.maxX) > 12 && X(b.maxX) < W && top > 14) { dim(X(b.maxX), top, ra, top); kit.text(page, len(far.rightMm), ra, top - 21, { ...o, align: 'right' }); kit.text(page, WandExport.sides(model).rightWall, ra, top - 8, { size: 10, align: 'right' }); }
  if (left > 40) {
    if (Y(b.minY) - ta > 12) { dim(left, ta, left, Y(b.minY)); kit.text(page, len(far.topMm), left - 8, Math.max(ta + 34, top + 14), { ...o, align: 'right' }); kit.text(page, 'zur Decke', left - 8, Math.max(ta + 34, top + 14) + 13, { size: 10, align: 'right' }); }
    if (ba - Y(b.maxY) > 12) { dim(left, Y(b.maxY), left, ba); kit.text(page, len(far.bottomMm), left - 8, Y(b.maxY) + 14, { ...o, align: 'right' }); kit.text(page, 'zum Boden', left - 8, Y(b.maxY) + 27, { size: 10, align: 'right' }); }
  }
  for (const f of WandExport.printItems(model)) for (const [i, d] of (f.drillPoints || []).entries()) {
    const x = X(d.absXMm), y = Y(d.absYMm); if (x < -30 || x > W + 30) continue;
    WandExport.drawTarget(kit, page, x, y, mmToPt(3), mmToPt(8));
    const t = `${_ioLen(d.fromLeftWallMm, units)} ${WandExport.sides(model).left}`, t2 = `${len(d.fromFloorMm)} vom Boden`, right = x + 28 + kit.width(t2, { size: 9 }) > Math.min(W - 6, X(f.xMm + f.widthMm)), tx = right ? x - 28 : x + 28, al = right ? 'right' : 'left';
    kit.text(page, t, tx, y + 14, { size: 9, color: S.alarm, align: al }); kit.text(page, t2, tx, y + 25, { size: 9, color: S.alarm, align: al });
    if (risky.has(f.id) || risky.has(`${f.id}:${i}`)) kit.text(page, 'Leitung möglich: zuerst prüfen', x, y + 42, { size: 9, font: 'bold', color: S.alarm, align: 'center' });
  }
  return { top: Y(b.minY), bottom: Y(b.maxY) };
};

/** Name, scale and the 10 cm bar in the empty margin below the pictures (above them when there is more room). */
WandExport.drawTemplateFoot = async function (kit, page, model, area, title, info, units) {
  const S = WandExport.SHEET, W = page.getWidth(), H = page.getHeight(), need = 104, y = H - area.bottom >= need || H - area.bottom >= area.top ? H - need : 4, x = 24;
  kit.box(page, 12, y, Math.min(W - 24, 560), need - 8, '#ffffff', 10);
  await kit.picture(page, WandBrand.mark, x, y + 10, 26, 26);
  kit.text(page, title, x + 35, y + 30, { size: 19, font: 'bold', track: -0.045 });
  if (model.room) kit.text(page, `Wand ${model.room.letter}`, Math.min(W - 24, 560), y + 30, { size: 19, font: 'bold', track: -0.045, align: 'right' });     // which wall of the room: large, a strip is narrow
  kit.text(page, kit.fit(info, Math.min(W - 60, 536), { size: 10 }), x, y + 54, { size: 10, color: S.quiet });
  WandExport.drawPrintBar(kit, page, x, y + 70, 'metric');
  kit.text(page, 'Mit 100 % drucken, nicht skalieren  ·  Print at actual size', x, y + 90, { size: 9 });
};

// ===========================================================================
// MAIN RENDERER
// ===========================================================================

WandExport.renderPrintShopPdf = async function(exportModel, options = {}) {
  await WandExport.ensurePdfLib();
  const { PDFDocument } = PDFLib;
  const { mmToPt, recommendPrintShopFormat, getPrintShopPageSize, renderPrintShopInstructionPage } = WandExport;

  const {
    paddingMm = 50,
    formatId  = 'auto',
    includeInstructionPage = true,
    customRollWidthMm,
  } = options;

  // Fail fast on ROLL_CUSTOM + missing/invalid width — better an explicit
  // error here than a silent fallback to A0 in the size lookup below.
  if (formatId === 'ROLL_CUSTOM' && !WandExport.isValidCustomRollWidthMm(customRollWidthMm)) {
    throw new Error(`Ungültige Rollenbreite. Bitte Wert zwischen ${WandExport.ROLL_CUSTOM_MIN_MM} und ${WandExport.ROLL_CUSTOM_MAX_MM} mm eingeben.`);
  }

  const model = exportModel;      // see the head of this file: no printer correction here

  if (!model.frames || model.frames.length === 0) {
    throw new Error('Keine Bilder zu exportieren.');
  }

  // Use the shared bounds helper so renderer + modal preview always
  // produce identical print geometry. Wall-clamp when the wall is known
  // so a composition near a wall corner doesn't extend the page into
  // negative wall coordinates. Script order guarantees
  // calculatePrintBounds is loaded; the legacy fallback was retired in
  // the "Retire legacy template bounds usage" commit.
  const _sharedPb = WandExport.calculatePrintBounds(WandExport.printItems(model), {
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
  const kit = await WandExport.typeKit(pdfDoc), units = options.units === 'imperial' ? 'imperial' : 'metric';
  pdfDoc.setTitle('Druckerei-Schablone'); pdfDoc.setCreator(WandBrand.name); pdfDoc.setLanguage('de');
  const rows = WandExport.buildDrillRows(model, { order: options.installOrder, country: options.country, ledges: true });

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
      { units, placement, strategyLabel, stripLayout, model, kit });
  }

  // 1a) Check report (Prüfbericht), A4 — before the template pages so it
  // also precedes the multi-strip branch, which returns early.
  if (options.includeCheckReport && typeof WandExport.appendCheckReportPages === 'function') {
    await WandExport.appendCheckReportPages(pdfDoc, exportModel,
      { units, selectedOnly: options.selectedOnly, kit });
  }
  // 1a') Montageblatt (export-install.js): ordered drill table, control
  // bars, drilling disclaimer.
  if (options.includeInstallSheet && typeof WandExport.appendInstallSheetPages === 'function') {
    await WandExport.appendInstallSheetPages(pdfDoc, exportModel,
      { units, order: options.installOrder, country: options.country, kit });
  }
  WandExport.sheetFooters(kit, pdfDoc.getPages(), model);

  const s = WandExport.sourceOf(model) || {}, plan = model.plan || {}, open = plan.counts ? model.frames.length - plan.counts.measured - (plan.counts.standing || 0) : 0, short = open > 0 ? `${open} Aufhängungen nicht gemessen` : '';      // a picture on a ledge needs none
  const name = s.project && s.project.currentProjectName, stairs = s.wall && s.wall.type === 'staircase' ? 'Treppenlinie nicht eingezeichnet' : '';
  const info = [name && name !== 'Unbenanntes Projekt' ? name : '', model.variant ? model.variant.name : '', new Date().toLocaleDateString('de-CH'), short, stairs].filter(Boolean).join('  ·  ');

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
      for (const strip of layout.strips) {
        const page = pdfDoc.addPage([mmToPt(strip.widthMm), mmToPt(strip.heightMm)]), W = page.getWidth(), H = page.getHeight(), S = WandExport.SHEET;
        const area = WandExport.drawTemplateSheet(kit, page, model, rows, strip.minX, strip.minY, units);
        // The seam: a line where the neighbour begins, and crosses that both strips print at the same place.
        for (const x of [strip.overlapLeftMm ? strip.overlapLeftMm : 0, strip.overlapRightMm ? strip.widthMm - strip.overlapRightMm : 0].filter(Boolean)) kit.svg(page, `<path d="M${mmToPt(x)} 0L${mmToPt(x)} ${H}" fill="none" stroke="${S.blue}" stroke-width="0.7" stroke-dasharray="6 4"/>`);
        for (const x of WandExport.stripMarks(strip)) for (const t of [0.12, 0.5, 0.8]) kit.svg(page, `<circle cx="${mmToPt(x - strip.minX)}" cy="${H * t}" r="${mmToPt(1.2)}" fill="none" stroke="${S.blue}" stroke-width="0.7"/><path d="M${mmToPt(x - strip.minX - 2.3)} ${H * t}L${mmToPt(x - strip.minX + 2.3)} ${H * t}M${mmToPt(x - strip.minX)} ${H * t - mmToPt(6)}L${mmToPt(x - strip.minX)} ${H * t + mmToPt(6)}" fill="none" stroke="${S.blue}" stroke-width="0.7"/>`);
        await WandExport.drawTemplateFoot(kit, page, model, area, `Bahn ${strip.index} von ${strip.count}`, `Beginnt ${_ioLen(strip.minX, units)} ${units === 'imperial' ? 'in' : 'cm'} ${WandExport.sides(model).left}  ·  ${info}`, units);
      }
      kit.finish();
      return await pdfDoc.save();
    }
    // layout null / single strip → fall through to single-page path.
  }

  // 2) The template on one sheet, in real size
  const page = pdfDoc.addPage([pgW, pgH]);
  const area = WandExport.drawTemplateSheet(kit, page, model, rows, bounds.minX, bounds.minY, units);
  await WandExport.drawTemplateFoot(kit, page, model, area, WandBrand.name, `${plan.title || 'Bohrplan'} 1:1  ·  ${info}`, units);
  kit.finish();
  return await pdfDoc.save();
};

/** Where (mm on the wall) a strip carries alignment crosses: the middle of each overlap. */
WandExport.stripMarks = strip => [strip.overlapLeftMm ? strip.minX + strip.overlapLeftMm / 2 : null, strip.overlapRightMm ? strip.maxX - strip.overlapRightMm / 2 : null].filter(x => x != null);
