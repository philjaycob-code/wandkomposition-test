// ============================================================
// WANDKOMPOSITION – Calibration Page
// ============================================================

window.WandExport = window.WandExport || {};

// ---------------------------------------------------------------------------
// CALIBRATION CONSTANTS
// ---------------------------------------------------------------------------

const CALIB_METRIC = {
  horzMm:  100,
  vertMm:  100,
  boxMm:    50,
  horzLabel: '100 mm',
  vertLabel: '100 mm',
  boxLabel:  '50 × 50 mm',
};

// Lazy-init to avoid dependency on WandExport.inchToMm at parse time
let _calibImperial = null;
function CALIB_IMPERIAL_GET() {
  if (!_calibImperial) {
    _calibImperial = {
      horzMm:  WandExport.inchToMm(4),
      vertMm:  WandExport.inchToMm(4),
      boxMm:   WandExport.inchToMm(2),
      horzLabel: '4 in',
      vertLabel: '4 in',
      boxLabel:  '2 × 2 in',
    };
  }
  return _calibImperial;
}

// ---------------------------------------------------------------------------
// SCALE CORRECTION
// ---------------------------------------------------------------------------

WandExport.calculateScaleCorrection = function(expectedMm, measuredHorzMm, measuredVertMm) {
  return {
    x: expectedMm / measuredHorzMm,
    y: expectedMm / measuredVertMm,
  };
};

WandExport.classifyCalibrationAccuracy = function(expectedMm, measuredMm) {
  const diff = Math.abs(measuredMm - expectedMm);
  const pct  = diff / expectedMm;
  if (pct <= 0.005) return { level: 'excellent',    label: 'Ausgezeichnet',   color: '#2a9d8f', safe: true };
  if (pct <= 0.010) return { level: 'acceptable',   label: 'Akzeptabel',      color: '#57cc99', safe: true };
  if (pct <= 0.020) return { level: 'recommended',  label: 'Korrektur empfohlen', color: '#e9c46a', safe: true };
  return                  { level: 'unsafe',        label: 'Unsicher – nicht bohren!', color: '#e63946', safe: false };
};

WandExport.detectPrinterDistortion = function(corrX, corrY) {
  const diff = Math.abs(corrX - corrY);
  return {
    isDistorted: diff > 0.005,
    differencePercent: (diff * 100).toFixed(2),
  };
};

WandExport.applyPrintCalibrationToGeometry = function(exportModel, corrX, corrY) {
  // Returns a deep-cloned model with coordinates scaled by the correction factors.
  const m = JSON.parse(JSON.stringify(exportModel));
  m.wall.widthMm  *= corrX;
  m.wall.heightMm *= corrY;
  for (const f of [...m.frames, ...(m.ledges || [])]) {
    f.xMm      *= corrX;
    f.yMm      *= corrY;
    f.widthMm  *= corrX;
    f.heightMm *= corrY;
    f.mountOffsetMm *= corrY;
    for (const dp of f.drillPoints) {
      dp.absXMm        *= corrX;
      dp.absYMm        *= corrY;
      dp.xMm           *= corrX;
      dp.yMm           *= corrY;
      dp.fromLeftWallMm  *= corrX;
      dp.fromRightWallMm *= corrX;
      dp.fromTopWallMm   *= corrY;
      dp.fromFloorMm     *= corrY;
      dp.fromFrameLeftMm  *= corrX;
      dp.fromFrameRightMm *= corrX;
      dp.fromFrameTopMm   *= corrY;
    }
  }
  return m;
};

// ---------------------------------------------------------------------------
// PDF CALIBRATION PAGE
// ---------------------------------------------------------------------------

/**
 * Adds a calibration page to an existing PDFDocument.
 * Async – loads our typefaces (export-type.js). With `sharedKit` the caller
 * finishes the kit.
 *
 * pdfDoc  – PDFDocument instance (from pdf-lib)
 * pdfLib  – the PDFLib namespace (window.PDFLib)
 * mode    – 'metric' | 'imperial'
 *
 * Returns the newly added PDFPage.
 */
WandExport.drawCalibrationPage = async function(pdfDoc, pdfLib, mode = 'metric', sharedKit = null) {
  const { mmToPt } = WandExport, calib = mode === 'imperial' ? CALIB_IMPERIAL_GET() : CALIB_METRIC;
  const kit = sharedKit || await WandExport.typeKit(pdfDoc), S = WandExport.SHEET, page = await WandExport.sheetPage(pdfDoc, kit, 'Stimmt dein *Drucker*?');
  const line = (x1, y1, x2, y2) => { const v = x1 === x2; kit.svg(page, `<path d="M${x1} ${y1}L${x2} ${y2}M${v ? x1 - 5 : x1} ${v ? y1 : y1 - 5}L${v ? x1 + 5 : x1} ${v ? y1 : y1 + 5}M${v ? x2 - 5 : x2} ${v ? y2 : y2 - 5}L${v ? x2 + 5 : x2} ${v ? y2 : y2 + 5}" fill="none" stroke="${S.ink}" stroke-width="1.2"/>`); };
  let y = 128;
  ['Mit 100 % drucken, nicht „An Seite anpassen“.', 'Beide Linien mit dem Lineal messen, von Strich zu Strich.', 'Die zwei Werte im Export-Dialog unter „Druckerkalibrierung“ eintragen.'].forEach((t, i) => {
    kit.box(page, S.m, y - 12, 17, 17, S.ink, 8.5); kit.text(page, i + 1, S.m + 8.5, y + 0.2, { size: 9.5, font: 'bold', color: '#ffffff', align: 'center' });
    kit.text(page, t, S.m + 26, y, { size: 11 }); y += 25;
  });
  const x = S.m + 20, hy = 260, vy = 310, side = mmToPt(calib.boxMm), bx = x + mmToPt(calib.horzMm) - side + 120;
  line(x, hy, x + mmToPt(calib.horzMm), hy);
  kit.text(page, `${calib.horzLabel} waagrecht`, x + mmToPt(calib.horzMm) / 2, hy - 10, { size: 11, font: 'bold', align: 'center' });
  line(x, vy, x, vy + mmToPt(calib.vertMm));
  kit.text(page, `${calib.vertLabel} senkrecht`, x + 14, vy + mmToPt(calib.vertMm) / 2, { size: 11, font: 'bold' });
  kit.box(page, bx, vy, side, side, S.yellow, 0, `stroke="${S.ink}" stroke-width="1.2"`);
  kit.text(page, calib.boxLabel, bx + side / 2, vy + side / 2 + 4, { size: 11, font: 'bold', align: 'center' });
  kit.box(page, S.m, 652, S.w - 2 * S.m, 58, S.pale, 14);
  kit.text(page, 'Die App kann kleine Abweichungen des Druckers ausgleichen.', S.m + 16, 675, { size: 10 });
  kit.text(page, 'Trotzdem vor dem Bohren immer zwei Abstände an der Wand nachmessen.', S.m + 16, 691, { size: 10 });
  if (!sharedKit) kit.finish();
  return page;
};
