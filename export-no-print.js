// ============================================================
// WANDKOMPOSITION - No Print Guide (PDF + HTML)
// ============================================================

window.WandExport = window.WandExport || {};

function _esc(s) { const d = document.createElement('div'); d.textContent = s; return d.innerHTML; }

// ---------------------------------------------------------------------------
// GUIDE LOGIC
// ---------------------------------------------------------------------------

WandExport.calculateWallCenterline = function(wallWidthMm) {
  return wallWidthMm / 2;
};

WandExport.calculateCompositionCenterline = function(frames) {
  if (!frames.length) return null;
  const minX = Math.min(...frames.map(f => f.xMm));
  const maxX = Math.max(...frames.map(f => f.xMm + f.widthMm));
  return (minX + maxX) / 2;
};

WandExport.calculateFrameCenters = function(frames) {
  return frames.map(f => ({
    id:      f.id,
    name:    f.name,
    centerXMm: f.xMm + f.widthMm / 2,
    centerYMm: f.yMm + f.heightMm / 2,
  }));
};

WandExport.calculateDrillPointCoordinates = function(frames) {
  return frames.flatMap(f =>
    f.drillPoints.map(dp => ({
      frameId:         f.id,
      frameName:       f.name,
      drillId:         dp.id,
      label:           dp.label + (dp.hardwareStatus && dp.hardwareStatus !== 'measured' ? ' ~' : ''),
      absXMm:          dp.absXMm,
      absYMm:          dp.absYMm,
      fromLeftWallMm:  dp.fromLeftWallMm,
      fromFloorMm:     dp.fromFloorMm,
      fromRightWallMm: dp.fromRightWallMm,
      fromTopWallMm:   dp.fromTopWallMm,
      fromFrameTopMm:  dp.fromFrameTopMm,
    }))
  );
};

/**
 * Generate a mounting order.
 * Returns frames sorted: centre-most first, then outward.
 */
WandExport.generateMountingOrder = function(frames, _compositionCenterMm, order) {
  // Same order as the Montageblatt / CSV (export-install.js): 2D distance
  // to the composition centre, near-ties → larger frame first.
  if (WandExport.installOrder) return WandExport.installOrder(frames, order);
  return [...frames];
};

/**
 * Generate control measurements (distances between drill points).
 * Returns an array of { fromFrame, toFrame, distanceMm, fromX, fromY, toX, toY }.
 */
WandExport.generateControlMeasurements = function(frames) {
  const points = WandExport.calculateDrillPointCoordinates(frames);
  const controls = [];
  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) {
      const a = points[i], b = points[j];
      const dx = b.absXMm - a.absXMm;
      const dy = b.absYMm - a.absYMm;
      controls.push({
        fromFrame: a.frameName,
        toFrame:   b.frameName,
        distanceMm: Math.sqrt(dx * dx + dy * dy),
        horzMm: Math.abs(dx),
        vertMm: Math.abs(dy),
      });
    }
  }
  // Sort by shortest distance first (most useful controls)
  return controls.sort((a, b) => a.distanceMm - b.distanceMm).slice(0, 12);
};

// ---------------------------------------------------------------------------
// HTML GUIDE (for existing print overlay)
// ---------------------------------------------------------------------------

WandExport.renderNoPrintGuideHtml = function(exportModel, options = {}) {
  const { wall, frames } = exportModel;
  const { mmToInch, formatMeasurement, calculateWallCenterline, calculateCompositionCenterline,
          generateMountingOrder, calculateDrillPointCoordinates, generateControlMeasurements } = WandExport;

  const wallCX  = calculateWallCenterline(wall.widthMm);
  const compCX  = calculateCompositionCenterline(frames);
  const order   = generateMountingOrder(frames, compCX, options.installOrder);
  const coords  = calculateDrillPointCoordinates(frames);
  const ctrls   = generateControlMeasurements(frames);

  const isImp = window.WandUnits ? WandUnits.isImperial() : false;
  const fmt = (mm) => isImp ? `${(mm / 25.4).toFixed(2)}"` : `${mm.toFixed(0)} mm`;
  const fmtCm = (mm) => isImp ? `${(mm / 25.4).toFixed(2)}"` : `${(mm / 10).toFixed(1)} cm`;

  let html = `
<style>
.nopg-h1{font-size:18px;font-weight:700;margin:0 0 6px}
.nopg-h2{font-size:14px;font-weight:700;margin:18px 0 6px;color:#1a1a2e}
.nopg-step{border-left:3px solid #4361ee;padding:8px 10px;margin:6px 0;background:#f8f9fa;font-size:13px}
.nopg-step b{color:#1a1a2e}
.nopg-table{width:100%;border-collapse:collapse;font-size:12px;margin:8px 0}
.nopg-table th{background:#1a1a2e;color:white;padding:5px 8px;text-align:left}
.nopg-table td{padding:5px 8px;border-bottom:1px solid #dee2e6}
.nopg-table tr:nth-child(even) td{background:#f8f9fa}
.nopg-warn{background:#fff3cd;border-left:3px solid #ffc107;padding:8px 10px;font-size:12px;margin:8px 0;color:#856404}
.nopg-safety{background:#f0f4ff;border:1px solid #c7d0f8;padding:10px;font-size:12px;margin-top:12px}
</style>
<div class="nopg-h1">Messanleitung ohne Drucker - Wandkomposition</div>
${exportModel.plan && exportModel.plan.kind !== 'drill' ? `<div class="nopg-warn"><b>${exportModel.plan.title}:</b> Aufhängung ${exportModel.plan.summary}. Bohrpunkte mit ~ beruhen auf Standard- oder Schätzwerten – vor dem Bohren am Rahmen nachmessen.</div>` : ''}
<p style="font-size:12px;color:#666">Benötigte Werkzeuge: Massband/Zollstock, Bleistift, Wasserwaage/Laser, Malerklebeband</p>

<div class="nopg-h2">Schritt 1: Referenzlinien markieren</div>
<div class="nopg-step">
  <b>Wandmitte:</b> Markiere die Wandmitte bei <b>${fmtCm(wallCX)} (= ${fmt(wallCX)})</b> ab der linken Wandkante.
</div>
<div class="nopg-step">
  <b>Kompositionsmitte:</b> Markiere die Mitte der Bildkomposition bei <b>${fmtCm(compCX)} (= ${fmt(compCX)})</b> ab der linken Wandkante.
  ${Math.abs(wallCX - compCX) > 5 ? `<br><i>(Versatz zur Wandmitte: ${fmtCm(Math.abs(wallCX - compCX))})</i>` : ''}
</div>

<div class="nopg-h2">Schritt 2: Bilder in dieser Reihenfolge montieren</div>`;

  order.forEach((frame, i) => {
    html += `<div class="nopg-step"><b>Schritt ${i + 2}: ${_esc(frame.name)}</b>`;
    for (const dp of frame.drillPoints) {
      const dpLabel = frame.drillPoints.length > 1 ? `<br><i>${dp.label}:</i> ` : '<br>';
      html += `${dpLabel}Bohrpunkt: <b>${fmtCm(dp.fromLeftWallMm)}</b> ab links | <b>${fmtCm(dp.fromFloorMm)}</b> ab Boden<br>
  In mm: ${fmt(dp.fromLeftWallMm)} ab links | ${fmt(dp.fromFloorMm)} ab Boden | ${fmt(dp.fromTopWallMm)} ab Oberkante Wand<br>
  Halterungsoffset (ab Rahmenoberkante): ${fmt(dp.fromFrameTopMm)}`;
    }
    html += `</div>`;
  });

  html += `<div class="nopg-h2">Bohrpunkt-Tabelle (alle Masse)</div>
<table class="nopg-table">
  <thead><tr>
    <th>Bild</th><th>Ab links (mm)</th><th>Ab Boden (mm)</th><th>Ab links (${isImp ? 'in' : 'cm'})</th><th>Ab Boden (${isImp ? 'in' : 'cm'})</th>
  </tr></thead>
  <tbody>`;
  // Imperial: the second pair of columns is inches (was always cm).
  const sec = mm => isImp ? (mm / 25.4).toFixed(2) : (mm / 10).toFixed(1);
  for (const dp of coords) {
    html += `<tr>
      <td><b>${_esc(dp.frameName)}</b></td>
      <td>${dp.fromLeftWallMm.toFixed(0)}</td>
      <td>${dp.fromFloorMm.toFixed(0)}</td>
      <td>${sec(dp.fromLeftWallMm)}</td>
      <td>${sec(dp.fromFloorMm)}</td>
    </tr>`;
  }
  html += `</tbody></table>

<div class="nopg-h2">Kontrollmasse (vor dem Bohren prüfen)</div>
<table class="nopg-table">
  <thead><tr><th>Von</th><th>Nach</th><th>Horizontal (mm)</th><th>Vertikal (mm)</th><th>Diagonal (mm)</th></tr></thead>
  <tbody>`;
  for (const c of ctrls) {
    html += `<tr>
      <td>${c.fromFrame}</td><td>${c.toFrame}</td>
      <td>${c.horzMm.toFixed(0)}</td><td>${c.vertMm.toFixed(0)}</td><td>${c.distanceMm.toFixed(0)}</td>
    </tr>`;
  }
  html += `</tbody></table>

<div class="nopg-h2">Abschlusscheckliste</div>
<div class="nopg-step">[ ] Wandmitte und Kompositionsmitte eingezeichnet</div>
<div class="nopg-step">[ ] Alle Bohrpunkte mit Malerklebeband markiert (noch nicht gebohrt)</div>
<div class="nopg-step">[ ] Mindestens 2 Kontrollmasse an der Wand geprüft</div>
<div class="nopg-step">[ ] Wasserwaage oder Laser für alle horizontalen Referenzlinien eingesetzt</div>
<div class="nopg-step">[ ] Erst dann bohren</div>

<div class="nopg-safety">
  <b>Sicherheitshinweis:</b> Vor dem Bohren immer Kontrollmasse prüfen.
  Die Software reduziert Messfehler, ersetzt aber keine manuelle Kontrolle an der Wand.
  Leitungen und Rohre in der Wand prüfen!
</div>`;

  return html;
};

// ---------------------------------------------------------------------------
// PDF GUIDE
// ---------------------------------------------------------------------------

WandExport.renderNoPrintGuidePdf = async function(exportModel, options = {}) {
  await WandExport.ensurePdfLib();
  const { PDFDocument, rgb, StandardFonts } = PDFLib;
  const { mmToPt, calculateWallCenterline, calculateCompositionCenterline,
          generateMountingOrder, calculateDrillPointCoordinates, generateControlMeasurements } = WandExport;

  const { wall, frames } = exportModel;
  const pdfDoc = await PDFDocument.create();
  const font   = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontB  = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const A4W = mmToPt(210), A4H = mmToPt(297);
  const MAR = mmToPt(20);
  const black = rgb(0,0,0), grey = rgb(0.45,0.45,0.45), blue = rgb(0.26,0.38,0.93), red = rgb(0.83,0.07,0.13);

  const wallCX = calculateWallCenterline(wall.widthMm);
  const compCX = calculateCompositionCenterline(frames);
  const order  = generateMountingOrder(frames, compCX, options.installOrder);
  const coords = calculateDrillPointCoordinates(frames);
  const ctrls  = generateControlMeasurements(frames);

  const isImpPdf = options.units ? options.units === 'imperial' : (window.WandUnits ? WandUnits.isImperial() : false);
  const fmtCm  = (mm) => isImpPdf ? `${(mm / 25.4).toFixed(2)}"` : `${(mm / 10).toFixed(1)} cm`;
  const fmt    = (mm) => isImpPdf ? `${(mm / 25.4).toFixed(2)}"` : `${mm.toFixed(0)} mm`;

  const newPage = () => {
    const p = pdfDoc.addPage([A4W, A4H]);
    let cy = A4H - MAR;
    const line = (t, sz = 10, col = black, fn = font, ind = 0) => {
      if (cy < MAR + 20) return;
      p.drawText(t, { x: MAR + ind, y: cy, size: sz, font: fn, color: col });
      cy -= sz * 1.7;
    };
    const gap  = (mm = 4) => { cy -= mmToPt(mm); };
    const hr   = () => {
      cy -= mmToPt(2);
      p.drawLine({ start:{x:MAR,y:cy}, end:{x:A4W-MAR,y:cy}, thickness:0.5, color:rgb(0.8,0.8,0.8) });
      cy -= mmToPt(2);
    };
    return { p, line, gap, hr, getY: () => cy };
  };

  // ---- Page 1: Overview ----
  let pg = newPage();
  pg.line('Messanleitung ohne Drucker', 16, black, fontB);
  pg.line('Wandkomposition', 10, grey);
  // Honest output (hardware.js): not every frame has measured hardware.
  if (exportModel.plan && exportModel.plan.kind !== 'drill') {
    pg.gap(2);
    pg.line(`${exportModel.plan.title}: Aufhängung ${exportModel.plan.summary}.`, 9, red, fontB);
    pg.line('Bohrpunkte mit ~ beruhen auf Standard- oder Schätzwerten - vor dem Bohren am Rahmen nachmessen.', 8, red);
  }
  pg.gap(6);
  pg.hr();
  pg.line('Benötigte Werkzeuge:', 10, black, fontB);
  pg.line('Massband oder Zollstock', 9, grey, font, 6);
  pg.line('Bleistift', 9, grey, font, 6);
  pg.line('Wasserwaage oder Laser', 9, grey, font, 6);
  pg.line('Malerklebeband', 9, grey, font, 6);
  pg.gap(6);
  pg.hr();
  pg.line('Schritt 1: Wandmitte markieren', 11, black, fontB);
  pg.line(`Markiere bei ${fmtCm(wallCX)} = ${fmt(wallCX)} ab der linken Wandkante.`, 9, black, font, 6);
  pg.gap(4);
  pg.line('Schritt 2: Kompositionsmitte markieren', 11, black, fontB);
  pg.line(`Markiere bei ${fmtCm(compCX)} = ${fmt(compCX)} ab der linken Wandkante.`, 9, black, font, 6);
  if (Math.abs(wallCX - compCX) > 5) {
    pg.line(`(Versatz zur Wandmitte: ${fmtCm(Math.abs(wallCX - compCX))})`, 9, grey, font, 6);
  }
  pg.gap(4);
  pg.line('Schritt 3: Montagereihenfolge', 11, black, fontB);
  pg.line('Bilder von der Mitte nach aussen montieren (zuerst zentralste Bilder):', 9, grey, font, 6);
  pg.gap(2);
  order.forEach((frame, i) => {
    pg.line(`${i + 1}. ${frame.name}`, 10, black, fontB, 6);
    for (const dp of frame.drillPoints) {
      const dpLabel = frame.drillPoints.length > 1 ? `   ${dp.label}: ` : '   ';
      pg.line(`${dpLabel}Links: ${fmtCm(dp.fromLeftWallMm)} = ${fmt(dp.fromLeftWallMm)}  |  Boden: ${fmtCm(dp.fromFloorMm)} = ${fmt(dp.fromFloorMm)}`, 8, grey, font, 6);
    }
  });
  pg.gap(6);
  pg.hr();
  pg.line('Sicherheitshinweis', 9, red, fontB);
  pg.line('Vor dem Bohren immer Kontrollmasse prüfen. Leitungen in der Wand vorher prüfen!', 8, grey, font, 4);

  // ---- Page 2: Drill table ----
  let pg2 = newPage();
  pg2.line('Bohrpunkt-Tabelle', 14, black, fontB);
  pg2.gap(4);

  // Table header
  const tblX = MAR, tblW = A4W - 2 * MAR;
  const colWs = [mmToPt(40), mmToPt(30), mmToPt(30), mmToPt(30), mmToPt(30), mmToPt(20)];
  const u2 = isImpPdf ? 'in' : 'cm';
  const sec2 = mm => isImpPdf ? (mm / 25.4).toFixed(2) : (mm / 10).toFixed(1);
  const headers = ['Bild', `Links (${u2})`, 'Links (mm)', `Boden (${u2})`, 'Boden (mm)', 'Halterung (mm)'];
  const rowH2 = mmToPt(7);
  let ty = pg2.getY() - rowH2;

  // Header row
  pg2.p.drawRectangle({ x: tblX, y: ty, width: tblW, height: rowH2, color: rgb(0.10, 0.10, 0.18) });
  let cx2 = tblX + 3;
  headers.forEach((h, i) => {
    pg2.p.drawText(h, { x: cx2, y: ty + 2, size: 7.5, font: fontB, color: rgb(1,1,1) });
    cx2 += colWs[i];
  });
  ty -= rowH2;

  coords.forEach((dp, i) => {
    const bg = i % 2 === 0 ? rgb(0.97,0.97,0.97) : rgb(1,1,1);
    pg2.p.drawRectangle({ x: tblX, y: ty, width: tblW, height: rowH2, color: bg });
    const vals = [
      dp.frameName,
      sec2(dp.fromLeftWallMm),
      dp.fromLeftWallMm.toFixed(0),
      sec2(dp.fromFloorMm),
      dp.fromFloorMm.toFixed(0),
      dp.fromFrameTopMm.toFixed(0),
    ];
    let cvx = tblX + 3;
    vals.forEach((v, vi) => {
      pg2.p.drawText(v, { x: cvx, y: ty + 2, size: 7.5, font: vi === 0 ? fontB : font, color: black });
      cvx += colWs[vi];
    });
    ty -= rowH2;
  });

  // Control measurements
  ty -= mmToPt(8);
  pg2.p.drawText('Kontrollmasse (vor dem Bohren prüfen)', { x: tblX, y: ty, size: 11, font: fontB, color: black });
  ty -= mmToPt(8);
  const ctrlHeaders = ['Von', 'Nach', 'Horizontal (mm)', 'Vertikal (mm)', 'Diagonal (mm)'];
  const ctrlW = [mmToPt(35), mmToPt(35), mmToPt(32), mmToPt(32), mmToPt(32)];
  const ctrlRowH = mmToPt(6.5);

  pg2.p.drawRectangle({ x: tblX, y: ty - ctrlRowH, width: tblW, height: ctrlRowH, color: rgb(0.10,0.10,0.18) });
  let chx = tblX + 3;
  ctrlHeaders.forEach((h, i) => {
    pg2.p.drawText(h, { x: chx, y: ty - ctrlRowH + 2, size: 7.5, font: fontB, color: rgb(1,1,1) });
    chx += ctrlW[i];
  });
  ty -= ctrlRowH;

  ctrls.forEach((c, i) => {
    if (ty < MAR + 20) return;
    const bg = i % 2 === 0 ? rgb(0.97,0.97,0.97) : rgb(1,1,1);
    pg2.p.drawRectangle({ x: tblX, y: ty - ctrlRowH, width: tblW, height: ctrlRowH, color: bg });
    const vals = [c.fromFrame, c.toFrame, c.horzMm.toFixed(0), c.vertMm.toFixed(0), c.distanceMm.toFixed(0)];
    let cvx2 = tblX + 3;
    vals.forEach((v, vi) => {
      pg2.p.drawText(v, { x: cvx2, y: ty - ctrlRowH + 2, size: 7.5, font, color: black });
      cvx2 += ctrlW[vi];
    });
    ty -= ctrlRowH;
  });

  // Footer on both pages
  for (const p of [pg.p, pg2.p]) {
    p.drawText(`Wandkomposition  |  Messanleitung  |  ${new Date().toLocaleDateString('de-DE')}`, {
      x: MAR, y: mmToPt(10), size: 7, font, color: rgb(0.7,0.7,0.7) });
  }

  if (options.includeCheckReport && typeof WandExport.appendCheckReportPages === 'function') {
    await WandExport.appendCheckReportPages(pdfDoc, exportModel,
      { units: options.units, selectedOnly: options.selectedOnly });
  }
  if (options.includeInstallSheet && typeof WandExport.appendInstallSheetPages === 'function') {
    await WandExport.appendInstallSheetPages(pdfDoc, exportModel,
      { units: options.units, order: options.installOrder, country: options.country });
  }

  return await pdfDoc.save();
};
