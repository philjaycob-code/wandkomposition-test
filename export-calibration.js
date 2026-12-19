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
  for (const f of m.frames) {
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
 * Async – embeds fonts internally.
 *
 * pdfDoc  – PDFDocument instance (from pdf-lib)
 * pdfLib  – the PDFLib namespace (window.PDFLib)
 * mode    – 'metric' | 'imperial'
 *
 * Returns the newly added PDFPage.
 */
WandExport.drawCalibrationPage = async function(pdfDoc, pdfLib, mode = 'metric') {
  const { StandardFonts, rgb } = pdfLib;
  const { mmToPt } = WandExport;
  const calib = mode === 'imperial' ? CALIB_IMPERIAL_GET() : CALIB_METRIC;

  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const A4W  = mmToPt(210);
  const A4H  = mmToPt(297);
  const page = pdfDoc.addPage([A4W, A4H]);

  const marginPt = mmToPt(15);
  const black = rgb(0, 0, 0);
  const grey  = rgb(0.5, 0.5, 0.5);

  const txt = (text, x, y, size, color) =>
    page.drawText(text, { x, y, size, font, color });

  // ---- Title ----
  const titleY = A4H - marginPt - 20;
  txt('Kalibrierungsseite – bitte vor dem ersten Druck messen', marginPt, titleY, 11, black);

  // ---- Instructions ----
  const instrLines = [
    '1. Dieses Blatt bei 100 % / tatsächlicher Grösse drucken.',
    '2. Nicht "An Seite anpassen" oder skalieren.',
    '3. Die Linien mit einem Lineal messen.',
    '4. Im Kalibrierungsdialog die gemessenen Werte eingeben.',
  ];
  let iy = titleY - 18;
  for (const l of instrLines) {
    txt(l, marginPt, iy, 9, grey);
    iy -= 14;
  }

  // ---- Horizontal line ----
  const hLineY  = A4H / 2 + mmToPt(20);
  const hLineX0 = marginPt + mmToPt(10);
  const hLineX1 = hLineX0 + mmToPt(calib.horzMm);

  page.drawLine({ start: { x: hLineX0, y: hLineY }, end: { x: hLineX1, y: hLineY }, thickness: 1.5, color: black });
  page.drawLine({ start: { x: hLineX0, y: hLineY - 5 }, end: { x: hLineX0, y: hLineY + 5 }, thickness: 1.5, color: black });
  page.drawLine({ start: { x: hLineX1, y: hLineY - 5 }, end: { x: hLineX1, y: hLineY + 5 }, thickness: 1.5, color: black });
  txt(`<-- ${calib.horzLabel} -->`, hLineX0 + mmToPt(calib.horzMm) / 2 - 22, hLineY + 7, 8, black);
  txt('Horizontal messen', hLineX1 + 6, hLineY - 3, 8, grey);

  // ---- Vertical line ----
  const vLineX  = marginPt + mmToPt(10);
  const vLineY0 = A4H / 2 - mmToPt(20);
  const vLineY1 = vLineY0 - mmToPt(calib.vertMm);

  page.drawLine({ start: { x: vLineX, y: vLineY0 }, end: { x: vLineX, y: vLineY1 }, thickness: 1.5, color: black });
  page.drawLine({ start: { x: vLineX - 5, y: vLineY0 }, end: { x: vLineX + 5, y: vLineY0 }, thickness: 1.5, color: black });
  page.drawLine({ start: { x: vLineX - 5, y: vLineY1 }, end: { x: vLineX + 5, y: vLineY1 }, thickness: 1.5, color: black });
  txt(calib.vertLabel, vLineX + 8, (vLineY0 + vLineY1) / 2 - 4, 8, black);
  txt('Vertikal messen', vLineX + 8, vLineY1 - 14, 8, grey);

  // ---- Square ----
  const sqX  = hLineX0 + mmToPt(calib.horzMm) + mmToPt(20);
  const sqY  = A4H / 2 - mmToPt(calib.boxMm) / 2;
  const sqSz = mmToPt(calib.boxMm);

  page.drawRectangle({ x: sqX, y: sqY, width: sqSz, height: sqSz,
    borderColor: black, borderWidth: 1.5, color: rgb(1, 1, 1) });
  txt(calib.boxLabel, sqX, sqY - 14, 8, black);

  // ---- Safety note ----
  const noteY = marginPt + 30;
  txt('Software kann Druckerabweichungen erkennen und teilweise korrigieren.', marginPt, noteY + 14, 8, grey);
  txt('Vor dem Bohren bitte immer die Kontrolllinien messen und mindestens zwei reale Abstände prüfen.', marginPt, noteY, 8, grey);

  return page;
};
