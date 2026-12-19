// ============================================================
// WANDKOMPOSITION - Smart Drill Cards PDF
// ============================================================
// Fully working: one A4 page per frame with crosshair,
// measurement table, and calibration line.
// ============================================================

window.WandExport = window.WandExport || {};

// ---------------------------------------------------------------------------
// HELPERS
// ---------------------------------------------------------------------------

WandExport._drawCrosshair = function(page, pdfLib, cx, cy, radius, lineLen, color) {
  const { rgb } = pdfLib;
  const col = rgb(...color);
  // Circle
  page.drawCircle({ x: cx, y: cy, size: radius, borderColor: col, borderWidth: 1.5, color: rgb(1,1,1) });
  // Arms
  page.drawLine({ start: { x: cx - lineLen, y: cy }, end: { x: cx - radius - 2, y: cy }, thickness: 1.5, color: col });
  page.drawLine({ start: { x: cx + radius + 2, y: cy }, end: { x: cx + lineLen, y: cy }, thickness: 1.5, color: col });
  page.drawLine({ start: { x: cx, y: cy - lineLen }, end: { x: cx, y: cy - radius - 2 }, thickness: 1.5, color: col });
  page.drawLine({ start: { x: cx, y: cy + radius + 2 }, end: { x: cx, y: cy + lineLen }, thickness: 1.5, color: col });
};

WandExport._drawDimLine = function(page, pdfLib, font, x1, y1, x2, y2, label, fontSize, color) {
  const { rgb } = pdfLib;
  const col = rgb(...color);
  page.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness: 0.7, color: col });
  const isHorz = Math.abs(y2 - y1) < Math.abs(x2 - x1);
  if (isHorz) {
    page.drawLine({ start: { x: x1, y: y1 - 4 }, end: { x: x1, y: y1 + 4 }, thickness: 0.7, color: col });
    page.drawLine({ start: { x: x2, y: y2 - 4 }, end: { x: x2, y: y2 + 4 }, thickness: 0.7, color: col });
  } else {
    page.drawLine({ start: { x: x1 - 4, y: y1 }, end: { x: x1 + 4, y: y1 }, thickness: 0.7, color: col });
    page.drawLine({ start: { x: x2 - 4, y: y2 }, end: { x: x2 + 4, y: y2 }, thickness: 0.7, color: col });
  }
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  page.drawText(label, {
    x: isHorz ? mx - label.length * fontSize * 0.3 : mx + 5,
    y: isHorz ? my + 5 : my - fontSize * 0.4,
    size: fontSize, font, color: col,
  });
};

// ---------------------------------------------------------------------------
// MAIN EXPORT
// ---------------------------------------------------------------------------

/**
 * Generates Smart Drill Cards PDF.
 * Returns a Uint8Array (the PDF bytes).
 *
 * exportModel   - from WandExport.createExportModelFromState()
 * options:
 *   includeCalibration: boolean (default true)
 *   units: 'metric' | 'imperial' (default 'metric')
 *   corrX / corrY: calibration scale factors (default 1)
 */
WandExport.renderSmartDrillCardsPdf = async function(exportModel, options = {}) {
  await WandExport.ensurePdfLib();
  const { PDFDocument, rgb, StandardFonts } = PDFLib;

  const {
    includeCalibration = true,
    units = 'metric',
    corrX = 1,
    corrY = 1,
  } = options;

  const { mmToPt, formatMeasurement, drawCalibrationPage, applyPrintCalibrationToGeometry } = WandExport;

  // Apply calibration correction if provided
  const model = (corrX !== 1 || corrY !== 1)
    ? applyPrintCalibrationToGeometry(exportModel, corrX, corrY)
    : exportModel;

  const pdfDoc = await PDFDocument.create();
  const font   = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontB  = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  // A4 portrait in PDF points
  const A4W = mmToPt(210);
  const A4H = mmToPt(297);
  const MAR = mmToPt(15);   // safe margin

  const black  = rgb(0, 0, 0);
  const darkGy = rgb(0.3, 0.3, 0.3);
  const midGy  = rgb(0.55, 0.55, 0.55);
  const lightGy= rgb(0.85, 0.85, 0.85);
  const red    = rgb(0.83, 0.07, 0.13);
  const blue   = rgb(0.26, 0.38, 0.93);
  const white  = rgb(1, 1, 1);

  const fmt = (mm) => formatMeasurement(mm, units, 'mm');
  const fmtCm = (mm) => formatMeasurement(mm, units, 'cm');

  // ---- Calibration page first ----
  if (includeCalibration) {
    await WandExport.drawCalibrationPage(pdfDoc, PDFLib, units);
  }

  // ---- One card per frame per drill point ----
  for (const frame of model.frames) {
   for (const dp of frame.drillPoints) {
    const page = pdfDoc.addPage([A4W, A4H]);
    const dpLabel = frame.drillPoints.length > 1 ? ` – ${dp.label}` : '';

    // ================================================================
    // HEADER BAND
    // ================================================================
    const headerH = mmToPt(22);
    page.drawRectangle({ x: 0, y: A4H - headerH, width: A4W, height: headerH, color: rgb(0.10, 0.10, 0.18) });

    page.drawText('Bohrkarte', {
      x: MAR, y: A4H - headerH + mmToPt(11),
      size: 10, font, color: rgb(0.7, 0.7, 0.8),
    });
    page.drawText(frame.name + dpLabel, {
      x: MAR, y: A4H - headerH + mmToPt(4),
      size: 14, font: fontB, color: white,
    });

    // Frame dims top-right
    const dimLabel = `${fmtCm(frame.widthMm)} × ${fmtCm(frame.heightMm)}` +
                     (frame.frameTypeName ? `  |  ${frame.frameTypeName}` : '') +
                     (frame.orientation ? `  |  ${frame.orientation === 'portrait' ? 'Hochformat' : 'Querformat'}` : '');
    const dimLabelW = font.widthOfTextAtSize(dimLabel, 9);
    page.drawText(dimLabel, {
      x: A4W - MAR - dimLabelW, y: A4H - headerH + mmToPt(7),
      size: 9, font, color: rgb(0.8, 0.8, 0.85),
    });

    // ================================================================
    // FRAME REFERENCE DRAWING
    // ================================================================
    // Draw area: horizontally centred, below header, above measurement table
    const drawAreaTop    = A4H - headerH - MAR;
    const drawAreaBottom = mmToPt(95);   // leaves room for table + calibration line
    const drawAreaH      = drawAreaTop - drawAreaBottom;
    const drawAreaW      = A4W - 2 * MAR;
    const drawAreaX      = MAR;
    const drawAreaY      = drawAreaBottom;

    // Scale the frame to fit within the draw area, max 70% of space
    const scaleX = (drawAreaW * 0.70) / frame.widthMm;
    const scaleY = (drawAreaH * 0.70) / frame.heightMm;
    const sc     = Math.min(scaleX, scaleY, mmToPt(1) * 1.5); // also cap at 1.5× real size

    const fW = frame.widthMm  * sc;
    const fH = frame.heightMm * sc;
    const fX = drawAreaX + (drawAreaW - fW) / 2;
    const fY = drawAreaY + (drawAreaH - fH) / 2;

    // Frame shadow
    page.drawRectangle({ x: fX + 3, y: fY - 3, width: fW, height: fH, color: rgb(0.82, 0.82, 0.82) });
    // Frame fill
    const [fr, fg, fb2] = _hexToRgb01(frame.color);
    page.drawRectangle({ x: fX, y: fY, width: fW, height: fH,
      color: rgb(fr * 0.25 + 0.75, fg * 0.25 + 0.75, fb2 * 0.25 + 0.75),
      borderColor: rgb(fr, fg, fb2), borderWidth: 1.5 });

    // Drill point in drawing coordinates
    const dpDrawX = fX + dp.xMm * sc;
    const dpDrawY = fY + fH - dp.yMm * sc;   // PDF y-axis: up; yMm from top --> fY+fH - offset

    // Crosshair (red, prominent)
    WandExport._drawCrosshair(page, PDFLib, dpDrawX, dpDrawY, mmToPt(3), mmToPt(8), [0.83, 0.07, 0.13]);

    // Drill point label
    page.drawText(`> ${dp.label}`, {
      x: dpDrawX + mmToPt(5), y: dpDrawY - 5,
      size: 8, font: fontB, color: red,
    });

    // ---- Dimension annotations on the drawing ----
    const dimGap = mmToPt(6);
    const dimFontSz = 7.5;
    const dimCol = [0.3, 0.3, 0.3];

    // Top of frame to drill point (vertical)
    if (dp.fromFrameTopMm > 2) {
      WandExport._drawDimLine(page, PDFLib, font,
        fX - mmToPt(12), fY + fH,
        fX - mmToPt(12), dpDrawY,
        fmt(dp.fromFrameTopMm), dimFontSz, dimCol
      );
    }

    // Frame width (horizontal, below frame)
    WandExport._drawDimLine(page, PDFLib, font,
      fX, fY - mmToPt(10),
      fX + fW, fY - mmToPt(10),
      fmtCm(frame.widthMm), dimFontSz, dimCol
    );

    // Frame height (vertical, right of frame)
    WandExport._drawDimLine(page, PDFLib, font,
      fX + fW + mmToPt(10), fY,
      fX + fW + mmToPt(10), fY + fH,
      fmtCm(frame.heightMm), dimFontSz, dimCol
    );

    // ================================================================
    // MEASUREMENT TABLE
    // ================================================================
    const tblX  = MAR;
    const tblW  = A4W - 2 * MAR;
    const tblY0 = mmToPt(88);
    const rowH  = mmToPt(8);
    const col1W = mmToPt(85);
    const col2W = mmToPt(55);
    const col3W = tblW - col1W - col2W;

    // Table header
    page.drawRectangle({ x: tblX, y: tblY0 - rowH, width: tblW, height: rowH, color: rgb(0.10, 0.10, 0.18) });
    page.drawText('Messung', { x: tblX + 4, y: tblY0 - rowH + 3, size: 8, font: fontB, color: white });
    page.drawText('Wert', { x: tblX + col1W + 4, y: tblY0 - rowH + 3, size: 8, font: fontB, color: white });
    page.drawText('Hinweis', { x: tblX + col1W + col2W + 4, y: tblY0 - rowH + 3, size: 8, font: fontB, color: white });

    const rows = [
      ['Bohrpunkt ab linker Wandkante',  fmt(dp.fromLeftWallMm),  'Von Wandkante messen'],
      ['Bohrpunkt ab rechter Wandkante', fmt(dp.fromRightWallMm), 'Gegenkontrolle'],
      ['Bohrpunkt ab Boden',             fmt(dp.fromFloorMm),     'Vom Fertigboden messen'],
      ['Bohrpunkt ab Wandoberkante',     fmt(dp.fromTopWallMm),   ''],
      ['Bohrpunkt ab Rahmenoberkante',   fmt(dp.fromFrameTopMm),  'Halterungsoffset'],
      ['Bohrpunkt ab Rahmenlinke',       fmt(dp.fromFrameLeftMm), 'Rahmenmitte'],
      ['Rahmenbreite',                   fmtCm(frame.widthMm),    ''],
      ['Rahmenhöhe',                     fmtCm(frame.heightMm),   ''],
    ];

    let ry = tblY0 - rowH;
    for (let i = 0; i < rows.length; i++) {
      const [label, val, hint] = rows[i];
      ry -= rowH;
      const bg = i % 2 === 0 ? rgb(0.97, 0.97, 0.97) : white;
      page.drawRectangle({ x: tblX, y: ry, width: tblW, height: rowH, color: bg });
      page.drawText(label, { x: tblX + 4, y: ry + 3,           size: 8, font, color: black });
      page.drawText(val,   { x: tblX + col1W + 4, y: ry + 3,   size: 8, font: fontB, color: black });
      page.drawText(hint,  { x: tblX + col1W + col2W + 4, y: ry + 3, size: 7.5, font, color: midGy });
    }

    // Table border
    page.drawRectangle({ x: tblX, y: ry, width: tblW, height: tblY0 - ry,
      borderColor: lightGy, borderWidth: 0.5 });

    // ================================================================
    // CALIBRATION LINE
    // ================================================================
    const calLineY = MAR + mmToPt(8);
    const calX0    = MAR + mmToPt(10);
    const calX1    = calX0 + mmToPt(100);

    page.drawLine({ start: { x: calX0, y: calLineY }, end: { x: calX1, y: calLineY }, thickness: 1.2, color: darkGy });
    page.drawLine({ start: { x: calX0, y: calLineY - 4 }, end: { x: calX0, y: calLineY + 4 }, thickness: 1.2, color: darkGy });
    page.drawLine({ start: { x: calX1, y: calLineY - 4 }, end: { x: calX1, y: calLineY + 4 }, thickness: 1.2, color: darkGy });
    page.drawText('<-- Kontrolllinie: genau 100 mm -->', { x: calX0 + mmToPt(14), y: calLineY + 6, size: 8, font, color: darkGy });
    page.drawText('Messen nach dem Druck - muss exakt 100 mm sein', { x: calX0, y: calLineY - 14, size: 7.5, font, color: midGy });

    // ================================================================
    // MOUNTING INSTRUCTIONS (right side of calibration area)
    // ================================================================
    const instrX = calX1 + mmToPt(10);
    const instrW = A4W - instrX - MAR;
    const instrLines = [
      '[OK] Bei 100 % / Originalgrösse drucken',
      '[OK] Nicht "An Seite anpassen"',
      '[OK] Kontrolllinie nach Druck messen',
      '[OK] Bohrpunkt mit Wasserwaage prüfen',
    ];
    let instrY = calLineY + mmToPt(6);
    for (const l of instrLines) {
      page.drawText(l, { x: instrX, y: instrY, size: 7.5, font, color: darkGy });
      instrY -= 11;
    }

    // ================================================================
    // PAGE FOOTER
    // ================================================================
    page.drawText(`Wandkomposition  |  ${frame.name}${dpLabel}  |  Seite wird nur zur Montage verwendet`, {
      x: MAR, y: MAR, size: 7, font, color: lightGy,
    });
    const dateStr = new Date().toLocaleDateString('de-DE');
    page.drawText(dateStr, {
      x: A4W - MAR - font.widthOfTextAtSize(dateStr, 7), y: MAR, size: 7, font, color: lightGy,
    });
   } // end drillPoints loop
  } // end frames loop

  return await pdfDoc.save();
};
