// ============================================================
// WANDKOMPOSITION - A4 Tiled Wall Template
// ============================================================

window.WandExport = window.WandExport || {};

// ---------------------------------------------------------------------------
// TILE GRID GENERATOR
// ---------------------------------------------------------------------------

const A4_PORTRAIT  = { wMm: 210, hMm: 297 };
const A4_LANDSCAPE = { wMm: 297, hMm: 210 };
const SAFE_MAR_MM  = 15;
const OVERLAP_MM   = 12;

WandExport.getA4Size = function(orientation = 'portrait') {
  return orientation === 'landscape' ? { ...A4_LANDSCAPE } : { ...A4_PORTRAIT };
};

WandExport.getSafePrintableBounds = function(pageSizeMm, marginMm = SAFE_MAR_MM) {
  return {
    wMm: pageSizeMm.wMm - 2 * marginMm,
    hMm: pageSizeMm.hMm - 2 * marginMm,
  };
};

WandExport.generatePageLabel = function(row, col) {
  const rowLetter = String.fromCharCode(65 + row); // A, B, C…
  return `${rowLetter}${col + 1}`;
};

/**
 * Generate a grid of tile descriptors covering the template bounds.
 *
 * templateBoundsMm - { minX, minY, widthMm, heightMm }
 * options:
 *   orientation: 'portrait' | 'landscape' | 'auto'
 *   marginMm:    safe margin (default 15)
 *   overlapMm:   tile overlap (default 12)
 *
 * Returns: { tiles: Tile[], cols, rows, totalPages, orientation, warnings: string[] }
 * Each Tile: { row, col, label, worldMinX, worldMinY, worldMaxX, worldMaxY,
 *              safePrintMinX, safePrintMinY, safePrintMaxX, safePrintMaxY,
 *              overlapMinX, overlapMinY, overlapMaxX, overlapMaxY,
 *              hasDrillPointNearEdge, warnings }
 */
WandExport.generateTileGrid = function(templateBoundsMm, allDrillPointsMm, options = {}) {
  let { orientation = 'auto', marginMm = SAFE_MAR_MM, overlapMm = OVERLAP_MM } = options;

  const W = templateBoundsMm.widthMm;
  const H = templateBoundsMm.heightMm;

  // Auto: choose orientation that minimises page count
  if (orientation === 'auto') {
    const calcPages = (o) => {
      const sz = WandExport.getA4Size(o);
      const safe = WandExport.getSafePrintableBounds(sz, marginMm);
      const tileW = safe.wMm - overlapMm;
      const tileH = safe.hMm - overlapMm;
      const cols  = Math.ceil(W / tileW);
      const rows  = Math.ceil(H / tileH);
      return cols * rows;
    };
    orientation = calcPages('portrait') <= calcPages('landscape') ? 'portrait' : 'landscape';
  }

  const pgSz  = WandExport.getA4Size(orientation);
  const safe  = WandExport.getSafePrintableBounds(pgSz, marginMm);
  const tileW = safe.wMm - overlapMm;
  const tileH = safe.hMm - overlapMm;

  const cols  = Math.ceil(W / tileW);
  const rows  = Math.ceil(H / tileH);
  const total = cols * rows;

  const warnings = [];
  if (total > 24) warnings.push(`(!) ${total} Seiten - sehr viele. Bohrkarten empfohlen.`);
  else if (total > 12) warnings.push(`(i) ${total} Seiten - das Zusammenkleben dauert etwas.`);

  const tiles = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const worldMinX = templateBoundsMm.minX + c * tileW;
      const worldMinY = templateBoundsMm.minY + r * tileH;
      const worldMaxX = Math.min(worldMinX + tileW + overlapMm, templateBoundsMm.minX + W);
      const worldMaxY = Math.min(worldMinY + tileH + overlapMm, templateBoundsMm.minY + H);

      // Safe printable area (inside margins)
      const safePrintMinX = worldMinX;
      const safePrintMinY = worldMinY;
      const safePrintMaxX = worldMinX + safe.wMm;
      const safePrintMaxY = worldMinY + safe.hMm;

      // Overlap zone (the extra strip)
      const overlapMinX = worldMinX + tileW;
      const overlapMinY = worldMinY + tileH;

      // Check if any drill point falls within 30 mm of a tile edge
      const tileWarnings = [];
      const NEAR_MM = 30;
      let hasDrillPointNearEdge = false;
      for (const dp of allDrillPointsMm) {
        const inTile = dp.absXMm >= worldMinX && dp.absXMm <= worldMaxX &&
                       dp.absYMm >= worldMinY && dp.absYMm <= worldMaxY;
        if (!inTile) continue;
        const nearLeft  = dp.absXMm - worldMinX < NEAR_MM;
        const nearRight = worldMaxX - dp.absXMm < NEAR_MM;
        const nearTop   = dp.absYMm - worldMinY < NEAR_MM;
        const nearBot   = worldMaxY - dp.absYMm < NEAR_MM;
        if (nearLeft || nearRight || nearTop || nearBot) {
          hasDrillPointNearEdge = true;
          tileWarnings.push(`Bohrpunkt nahe am Seitenrand - auf Seite ${WandExport.generatePageLabel(r, c)} prüfen.`);
        }
      }

      tiles.push({
        row: r, col: c,
        label: WandExport.generatePageLabel(r, c),
        worldMinX, worldMinY, worldMaxX, worldMaxY,
        safePrintMinX, safePrintMinY, safePrintMaxX, safePrintMaxY,
        overlapMinX, overlapMinY,
        hasDrillPointNearEdge,
        warnings: tileWarnings,
      });
      if (tileWarnings.length) warnings.push(...tileWarnings);
    }
  }

  return { tiles, cols, rows, totalPages: total, orientation, pageSize: pgSz, safe, warnings };
};

WandExport.estimateA4PageCount = function(templateBoundsMm, options = {}) {
  const { marginMm = SAFE_MAR_MM, overlapMm = OVERLAP_MM } = options;
  const results = {};
  for (const orient of ['portrait', 'landscape']) {
    const sz   = WandExport.getA4Size(orient);
    const safe = WandExport.getSafePrintableBounds(sz, marginMm);
    const cols = Math.ceil(templateBoundsMm.widthMm  / (safe.wMm - overlapMm));
    const rows = Math.ceil(templateBoundsMm.heightMm / (safe.hMm - overlapMm));
    results[orient] = { cols, rows, total: cols * rows };
  }
  return results;
};

// ---------------------------------------------------------------------------
// PDF RENDERING
// ---------------------------------------------------------------------------

WandExport.renderA4TiledWallTemplatePdf = async function(exportModel, options = {}) {
  await WandExport.ensurePdfLib();
  const { PDFDocument, rgb, StandardFonts } = PDFLib;
  const { mmToPt, generateTileGrid, getA4Size, mmToInch,
          applyPrintCalibrationToGeometry } = WandExport;

  const {
    paddingMm  = 40,
    orientation = 'auto',
    marginMm   = SAFE_MAR_MM,
    overlapMm  = OVERLAP_MM,
    corrX = 1, corrY = 1,
    includeCalibration = true,
    units = 'metric',
  } = options;

  const model = (corrX !== 1 || corrY !== 1)
    ? applyPrintCalibrationToGeometry(exportModel, corrX, corrY)
    : exportModel;

  // Collect all drill points
  const allDrillPoints = model.frames.flatMap(f => f.drillPoints);

  // Bounds — use the shared helper so the tiled exporter measures the
  // same geometry as the printshop renderer, the modal preview, the
  // strategy planner, and preflight. The helper returns
  // `{composition, print, placement}`; generateTileGrid expects the
  // legacy `{minX, minY, maxX, maxY, widthMm, heightMm}` shape, so we
  // unwrap the `print` slice. Pass model.wall so the same wall-clamp
  // the other workflows have applies here too. The legacy
  // calculateTemplateBounds fallback was retired in the "Retire legacy
  // template bounds usage" commit — script order in index.html
  // guarantees calculatePrintBounds is loaded before this renderer.
  const pb = WandExport.calculatePrintBounds(model.frames, {
    paddingMm,
    wallMm: model.wall || null,
  });
  if (!pb) {
    // No frames to export. Match the printshop renderer's German error.
    throw new Error('Keine Bilder zu exportieren.');
  }
  const bounds = {
    minX:     pb.print.minX,
    minY:     pb.print.minY,
    maxX:     pb.print.maxX,
    maxY:     pb.print.maxY,
    widthMm:  pb.print.widthMm,
    heightMm: pb.print.heightMm,
  };
  const grid   = generateTileGrid(bounds, allDrillPoints, { orientation, marginMm, overlapMm });

  const pdfDoc = await PDFDocument.create();
  const font   = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontB  = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const black = rgb(0,0,0);
  const grey  = rgb(0.5,0.5,0.5);
  const blue  = rgb(0.26, 0.38, 0.93);
  const red   = rgb(0.83, 0.07, 0.13);
  const regCl = rgb(0, 0.6, 0.4); // registration mark colour

  // Calibration page
  if (includeCalibration) {
    await WandExport.drawCalibrationPage(pdfDoc, PDFLib, units);
  }

  // Instruction page
  {
    const A4W = mmToPt(210), A4H = mmToPt(297);
    const ip  = pdfDoc.addPage([A4W, A4H]);
    const MAR = mmToPt(20);
    let y = A4H - MAR;
    const ln = (t, sz = 10, col = black, fn = font, ind = 0) => {
      ip.drawText(t, { x: MAR + ind, y, size: sz, font: fn, color: col });
      y -= sz * 1.7;
    };
    ln(`A4-Schablone - ${grid.totalPages} Seiten`, 14, black, fontB);
    y -= mmToPt(3);
    const _wallLabel = units === 'imperial' ? `${(bounds.widthMm/25.4).toFixed(1)} × ${(bounds.heightMm/25.4).toFixed(1)} in` : `${(bounds.widthMm / 10).toFixed(0)} × ${(bounds.heightMm / 10).toFixed(0)} cm`;
    ln(`Wandgrösse: ${_wallLabel}`, 10, grey);
    ln(`Format: A4 ${grid.orientation === 'portrait' ? 'Hochformat' : 'Querformat'}`, 10, grey);
    ln(`Raster: ${grid.cols} Spalten × ${grid.rows} Reihen`, 10, grey);
    y -= mmToPt(5);
    ln('Anleitung:', 10, black, fontB);
    const steps = [
      '1. Alle Seiten bei 100 % / Originalgrösse drucken. NICHT skalieren.',
      '2. Seiten anhand der gedruckten Passermarken ausrichten - nicht anhand der Papierkante.',
      '3. Überlappungsbereiche verwenden und Seiten zusammenkleben.',
      '4. Schablone an der Wand befestigen und Bohrpunkte markieren.',
      '5. Wasserwaage verwenden. Mindestens zwei Abstände manuell prüfen.',
      '6. Erst nach der Kontrolle bohren.',
    ];
    for (const s of steps) {
      ln(s, 9, black, font, 4);
      y -= mmToPt(1);
    }
    if (grid.warnings.length) {
      y -= mmToPt(4);
      ln('Hinweise:', 10, red, fontB);
      for (const w of grid.warnings) { ln(w, 9, red, font, 4); }
    }
    // Safety note
    y = MAR + mmToPt(12);
    ip.drawText('Vor dem Bohren immer Kontrollmasse prüfen. Die Software reduziert Messfehler, ersetzt aber keine manuelle Kontrolle.', {
      x: MAR, y, size: 8, font, color: grey });
  }

  // One page per tile
  for (const tile of grid.tiles) {
    const pgSz = grid.pageSize;
    const pgW  = mmToPt(pgSz.wMm);
    const pgH  = mmToPt(pgSz.hMm);
    const page = pdfDoc.addPage([pgW, pgH]);

    // Coordinate helpers: world-mm --> page-pt
    // World origin is tile.worldMinX, tile.worldMinY
    // PDF origin: bottom-left of page. We use marginMm as offset.
    const OX = mmToPt(marginMm) - mmToPt(tile.worldMinX - bounds.minX);
    const OY = pgH - mmToPt(marginMm) + mmToPt(tile.worldMinY - bounds.minY);

    const toX = (worldXMm) => OX + mmToPt(worldXMm - bounds.minX);
    const toY = (worldYMm) => OY - mmToPt(worldYMm - bounds.minY);

    // ---- Frame outlines ----
    for (const frame of model.frames) {
      const fx = toX(frame.xMm);
      const fy = toY(frame.yMm + frame.heightMm);
      const fw = mmToPt(frame.widthMm);
      const fh = mmToPt(frame.heightMm);

      // Only draw if frame overlaps this tile
      const fMaxX = frame.xMm + frame.widthMm;
      const fMaxY = frame.yMm + frame.heightMm;
      if (fMaxX < tile.worldMinX || frame.xMm > tile.worldMaxX) continue;
      if (fMaxY < tile.worldMinY || frame.yMm > tile.worldMaxY) continue;

      const [fr, fg, fb2] = _hexToRgb01(frame.color);
      page.drawRectangle({
        x: fx, y: fy, width: fw, height: fh,
        borderColor: rgb(fr, fg, fb2), borderWidth: 1,
        color: rgb(fr * 0.08 + 0.92, fg * 0.08 + 0.92, fb2 * 0.08 + 0.92),
      });
      page.drawText(frame.name, { x: fx + 3, y: fy + fh - 10, size: 8, font: fontB, color: rgb(fr, fg, fb2) });

      // Drill crosshair
      for (const dp of frame.drillPoints) {
        if (dp.absXMm < tile.worldMinX || dp.absXMm > tile.worldMaxX) continue;
        if (dp.absYMm < tile.worldMinY || dp.absYMm > tile.worldMaxY) continue;
        const dx = toX(dp.absXMm);
        const dy = toY(dp.absYMm);
        const arm = mmToPt(6);
        const r   = mmToPt(2.5);
        page.drawCircle({ x: dx, y: dy, size: r, borderColor: red, borderWidth: 1.5, color: rgb(1,1,1) });
        page.drawLine({ start:{x:dx-arm,y:dy}, end:{x:dx-r-1,y:dy}, thickness:1.5, color:red });
        page.drawLine({ start:{x:dx+r+1,y:dy}, end:{x:dx+arm,y:dy}, thickness:1.5, color:red });
        page.drawLine({ start:{x:dx,y:dy-arm}, end:{x:dx,y:dy-r-1}, thickness:1.5, color:red });
        page.drawLine({ start:{x:dx,y:dy+r+1}, end:{x:dx,y:dy+arm}, thickness:1.5, color:red });
        const _dpLabel = units === 'imperial' ? `${(dp.fromLeftWallMm/25.4).toFixed(2)}" / ${(dp.fromFloorMm/25.4).toFixed(2)}"` : `${dp.fromLeftWallMm.toFixed(0)} / ${dp.fromFloorMm.toFixed(0)} mm`;
        page.drawText(_dpLabel, {
          x: dx + mmToPt(4), y: dy - 8, size: 6, font, color: red });
      }
    }

    // ---- Registration marks (at page corners, inside safe area) ----
    const regOff = mmToPt(marginMm - 3);
    for (const [rx, ry] of [[regOff, regOff], [pgW - regOff, regOff],
                             [regOff, pgH - regOff], [pgW - regOff, pgH - regOff]]) {
      const arm = mmToPt(5);
      page.drawLine({ start:{x:rx-arm,y:ry}, end:{x:rx+arm,y:ry}, thickness:0.5, color:regCl });
      page.drawLine({ start:{x:rx,y:ry-arm}, end:{x:rx,y:ry+arm}, thickness:0.5, color:regCl });
      page.drawCircle({ x:rx, y:ry, size:mmToPt(2), borderColor:regCl, borderWidth:0.5, color:rgb(1,1,1) });
    }

    // ---- Overlap indicator lines ----
    if (tile.col < grid.cols - 1) {
      const overlapX = toX(tile.worldMinX + (tile.worldMaxX - tile.worldMinX - overlapMm));
      if (overlapX > 0 && overlapX < pgW) {
        page.drawLine({ start:{x:overlapX,y:0}, end:{x:overlapX,y:pgH},
          thickness:0.4, color:rgb(0.7,0.7,0.7) });
        page.drawText('Überlappung', { x:overlapX+2, y:mmToPt(marginMm+2), size:6, font, color:grey });
      }
    }
    if (tile.row < grid.rows - 1) {
      const overlapY = toY(tile.worldMinY + (tile.worldMaxY - tile.worldMinY - overlapMm));
      if (overlapY > 0 && overlapY < pgH) {
        page.drawLine({ start:{x:0,y:overlapY}, end:{x:pgW,y:overlapY},
          thickness:0.4, color:rgb(0.7,0.7,0.7) });
        page.drawText('Überlappung', { x:mmToPt(marginMm+2), y:overlapY+2, size:6, font, color:grey });
      }
    }

    // ---- Safe area border ----
    page.drawRectangle({
      x: mmToPt(marginMm), y: mmToPt(marginMm),
      width: pgW - 2 * mmToPt(marginMm), height: pgH - 2 * mmToPt(marginMm),
      borderColor: rgb(0.85,0.85,0.85), borderWidth:0.4,
    });

    // ---- Tile label ----
    page.drawText(`Seite ${tile.label}  (${tile.col + 1}/${grid.cols} | ${tile.row + 1}/${grid.rows})`, {
      x: mmToPt(marginMm), y: pgH - mmToPt(marginMm) + 4, size: 8, font: fontB, color: grey });
    page.drawText('Wandkomposition  |  Massstab 1:1 - Nicht skalieren!', {
      x: mmToPt(marginMm), y: mmToPt(marginMm) - 10, size: 7, font, color: grey });
    if (tile.hasDrillPointNearEdge) {
      page.drawText('(!) Bohrpunkt nahe am Rand - auf Nachbarseite prüfen', {
        x: pgW / 2 - mmToPt(40), y: mmToPt(marginMm) - 10, size: 7, font: fontB, color: red });
    }
  }

  return await pdfDoc.save();
};
