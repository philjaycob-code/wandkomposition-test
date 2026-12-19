// ============================================================
// WANDKOMPOSITION — Install outputs: order, drill rows, CSV, Montageblatt
// ============================================================
// Spec §8.1: one row per drill point, measured from all four references
// (left, right, ceiling, floor), ordered by install sequence:
//   'center-out'    (default) frames by 2D distance of their centre to the
//                   composition centre; near-ties → larger frame first
//   'left-to-right' by the frame's left edge, then top edge
// Frames without hanging hardware (hardware.js 'edge-only') get one row
// for their top-left corner instead of a drill point.
//
// Everything here reads the export model (mm). CSV uses ";" and a
// decimal comma (opens directly in German Excel / Numbers) with a BOM.
// appendInstallSheetPages draws the A4 "Montageblatt": 10 cm and 4 in
// control bars, 100 % print note, the ordered table and the drilling
// disclaimer (cables, pipes, anchor rating).
// ============================================================

window.WandExport = window.WandExport || {};

WandExport.INSTALL_ORDERS = ['center-out', 'left-to-right'];
WandExport.INSTALL_ORDER_LABELS = {
  'center-out':    'von der Mitte nach aussen',
  'left-to-right': 'von links nach rechts',
};

// Frames within this distance (mm) of each other count as equally
// central; the larger one is hung first.
const _IO_TIE_MM = 50;

/** Frames of the export model in install order. Does not mutate. */
WandExport.installOrder = function (frames, mode = 'center-out') {
  const list = [...(frames || [])];
  if (!list.length) return list;
  if (mode === 'left-to-right') {
    return list.sort((a, b) => (a.xMm - b.xMm) || (a.yMm - b.yMm));
  }
  const minX = Math.min(...list.map(f => f.xMm)), maxX = Math.max(...list.map(f => f.xMm + f.widthMm));
  const minY = Math.min(...list.map(f => f.yMm)), maxY = Math.max(...list.map(f => f.yMm + f.heightMm));
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
  const dist = f => Math.hypot(f.xMm + f.widthMm / 2 - cx, f.yMm + f.heightMm / 2 - cy);
  const area = f => f.widthMm * f.heightMm;
  return list.sort((a, b) => {
    const d = dist(a) - dist(b);
    if (Math.abs(d) > _IO_TIE_MM) return d;
    return (area(b) - area(a)) || d;
  });
};

// idx = position after sorting the frame's points left → right.
function _ioPointLabel(dp, frame, count, idx) {
  if (count === 1) return Math.abs(dp.xMm - frame.widthMm / 2) < 0.5 ? 'Mitte' : 'Punkt';
  if (count === 2) return idx === 0 ? 'links' : 'rechts';
  return `Punkt ${idx + 1}`;
}

function _ioHardwareLabel(f) {
  const t = f.hardware && f.hardware.type;
  if (!t) return 'Standardwert';
  return window.WandHardware ? WandHardware.SHORT_LABELS[t] : t;
}

function _ioStatusLabel(f) {
  const st = (f.hardware && f.hardware.status) || 'measured';
  return window.WandHardware ? WandHardware.STATUS_LABELS[st] : st;
}

/**
 * Rows for the drill table in install order.
 * @returns {Array<{step, frameId, frameName, point, edgeOnly,
 *   fromLeftMm, fromRightMm, fromTopMm, fromFloorMm, hardware, status, statusId}>}
 */
WandExport.buildDrillRows = function (model, opts = {}) {
  if (!model || !Array.isArray(model.frames)) return [];
  const wallW = model.wall.widthMm, wallH = model.wall.heightMm;
  // Datums (datums.js): a signed distance per datum, only when there are any
  // — rows of a project without datums look exactly as before.
  const datums = Array.isArray(model.datums) ? model.datums : [];
  const fromDatums = (xMm, yMm) => datums.length
    ? { datumsMm: datums.map(d => WandDatums.measure(d.orientation, d.positionMm, xMm, yMm)) } : {};
  const rows = [];
  WandExport.installOrder(model.frames, opts.order).forEach((f, i) => {
    const base = { step: i + 1, frameId: f.id, frameName: f.name,
                   hardware: _ioHardwareLabel(f), status: _ioStatusLabel(f),
                   statusId: (f.hardware && f.hardware.status) || 'measured' };
    const dps = [...(f.drillPoints || [])].sort((a, b) => a.absXMm - b.absXMm);
    if (!dps.length) {
      rows.push({ ...base, point: 'Ecke oben links', edgeOnly: true,
                  fromLeftMm: f.xMm, fromRightMm: wallW - f.xMm, fromTopMm: f.yMm, fromFloorMm: wallH - f.yMm,
                  ...fromDatums(f.xMm, f.yMm) });
      return;
    }
    dps.forEach((dp, k) => {
      rows.push({ ...base, point: _ioPointLabel(dp, f, dps.length, k), edgeOnly: false,
                  fromLeftMm: dp.fromLeftWallMm, fromRightMm: dp.fromRightWallMm,
                  fromTopMm: dp.fromTopWallMm, fromFloorMm: dp.fromFloorMm,
                  ...fromDatums(dp.fromLeftWallMm, dp.fromTopWallMm) });
    });
  });
  return rows;
};

function _ioLen(mm, units) {
  return units === 'imperial' ? (mm / 25.4).toFixed(2) : (mm / 10).toFixed(1);
}

function _ioCsvCell(v) {
  const s = String(v == null ? '' : v);
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Drill table as CSV text (";" separated, decimal comma, BOM). */
WandExport.drillTableCsv = function (model, opts = {}) {
  const units = opts.units === 'imperial' ? 'imperial' : 'metric';
  const u = units === 'imperial' ? 'in' : 'cm';
  const num = mm => _ioLen(mm, units).replace('.', ',');
  const head = ['Schritt', 'Bild', 'Punkt', `ab links (${u})`, `ab rechts (${u})`, `ab Decke (${u})`,
                `ab Boden (${u})`, 'Aufhängung', 'Status'];
  // Datum columns go at the END, so the positions of the existing columns
  // never change. Signed: + above / right of the line, - below / left.
  const datums = Array.isArray(model.datums) ? model.datums : [];
  for (const d of datums) head.push(WandDatums.columnLabel(d, u));
  const lines = [head.map(_ioCsvCell).join(';')];
  for (const r of WandExport.buildDrillRows(model, opts)) {
    lines.push([r.step, r.frameName, r.point, num(r.fromLeftMm), num(r.fromRightMm), num(r.fromTopMm),
                num(r.fromFloorMm), r.hardware, r.status, ...(r.datumsMm || []).map(num)].map(_ioCsvCell).join(';'));
  }
  return '﻿' + lines.join('\r\n') + '\r\n';
};

WandExport.DRILL_DISCLAIMER = [
  'Vor dem Bohren: Wand mit einem Ortungsgerät auf Strom-, Wasser- und Heizungsleitungen prüfen.',
  'Leitungen verlaufen meist senkrecht und waagrecht über und neben Steckdosen und Schaltern.',
  'Dübel und Schraube passend zur Wand (Beton, Ziegel, Gipskarton) und zum Gewicht des Bildes wählen;',
  'die angegebene Tragkraft beachten. Jedes Mass vor dem Bohren an der Wand nachmessen.',
  'Alle Angaben ohne Gewähr.',
];

/**
 * Append the A4 Montageblatt to an existing PDFDocument.
 * @param {object} opts  { units: 'metric'|'imperial', order: 'center-out'|'left-to-right' }
 * @returns {Promise<number>} pages added
 */
WandExport.appendInstallSheetPages = async function (pdfDoc, model, opts = {}) {
  const rows = WandExport.buildDrillRows(model, opts);
  if (!rows.length) return 0;
  const { rgb, StandardFonts } = PDFLib;
  const { mmToPt } = WandExport;
  const units = opts.units === 'imperial' ? 'imperial' : 'metric';
  const u = units === 'imperial' ? 'in' : 'cm';
  const T = (s, n) => (WandExport.checkReportText ? WandExport.checkReportText(s, n) : String(s));
  const font  = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontB = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const black = rgb(0, 0, 0), grey = rgb(0.4, 0.4, 0.4), light = rgb(0.95, 0.95, 0.95);
  const amber = rgb(0.6, 0.35, 0), red = rgb(0.71, 0.14, 0.09);

  const A4W = mmToPt(210), A4H = mmToPt(297), MAR = mmToPt(18);
  const rowH = mmToPt(6);
  // Nr | Bild | Punkt | links | rechts | Decke | Boden | Aufhängung | Status
  const colW = [8, 30, 24, 17, 17, 17, 17, 20, 24].map(mmToPt);
  const heads = ['Nr', 'Bild', 'Punkt', `links (${u})`, `rechts (${u})`, `Decke (${u})`, `Boden (${u})`, 'Aufhängung', 'Status'];
  const plan = model.plan || { kind: 'drill', title: 'Bohrplan' };
  const orderLabel = WandExport.INSTALL_ORDER_LABELS[opts.order] || WandExport.INSTALL_ORDER_LABELS['center-out'];
  const disclaimerH = mmToPt(8 + WandExport.DRILL_DISCLAIMER.length * 4.2);

  let pages = 0, page, y;
  const tableHeader = () => {
    page.drawRectangle({ x: MAR, y: y - rowH, width: colW.reduce((a, b) => a + b, 0), height: rowH, color: rgb(0.1, 0.1, 0.18) });
    let x = MAR + 2;
    heads.forEach((h, i) => { page.drawText(T(h, 20), { x, y: y - rowH + 5, size: 7, font: fontB, color: rgb(1, 1, 1) }); x += colW[i]; });
    y -= rowH;
  };
  const newPage = (continued) => {
    page = pdfDoc.addPage([A4W, A4H]); pages++;
    y = A4H - MAR;
    page.drawText(continued ? 'Montageblatt (Fortsetzung)' : 'Montageblatt', { x: MAR, y: y - 14, size: 16, font: fontB, color: black });
    y -= mmToPt(9);
    page.drawText(T(`${plan.title} · Reihenfolge ${orderLabel} · Masse ab Wandkante, Decke und Boden`, 110),
      { x: MAR, y, size: 9, font, color: plan.kind === 'drill' ? grey : red });
    y -= mmToPt(6);
    page.drawText(T(`Wandkomposition  |  ${model.variant ? model.variant.name + '  |  ' : ''}Montageblatt  |  ${new Date().toLocaleDateString('de-DE')}`, 120),
      { x: MAR, y: mmToPt(10), size: 7, font, color: rgb(0.7, 0.7, 0.7) });
  };

  newPage(false);

  // --- 100 % note + control bars (10 cm and 4 in, exact length) ---
  page.drawRectangle({ x: MAR, y: y - mmToPt(9), width: A4W - 2 * MAR, height: mmToPt(9), color: light });
  page.drawText('Mit 100 % / tatsächlicher Grösse drucken - nicht "An Seite anpassen". Danach beide Balken nachmessen.',
    { x: MAR + 4, y: y - mmToPt(6), size: 8.5, font: fontB, color: black });
  y -= mmToPt(15);
  const bar = (label, lengthMm, segments, x0) => {
    const seg = mmToPt(lengthMm) / segments, h = mmToPt(4);
    for (let i = 0; i < segments; i++) {
      page.drawRectangle({ x: x0 + i * seg, y: y - h, width: seg, height: h,
        color: i % 2 ? rgb(1, 1, 1) : black, borderColor: black, borderWidth: 0.5 });
    }
    page.drawText(label, { x: x0, y: y - h - mmToPt(4), size: 8, font: fontB, color: black });
  };
  // One under the other: 100 + 101.6 mm do not fit side by side on A4.
  bar('10 cm (je 1 cm)', 100, 10, MAR);
  y -= mmToPt(12);
  bar('4 in (je 1 in)', 101.6, 4, MAR);
  y -= mmToPt(14);

  // --- Ordered drill table ---
  tableHeader();
  rows.forEach((r, i) => {
    if (y - rowH < MAR + mmToPt(12)) { newPage(true); tableHeader(); }
    if (i % 2 === 0) page.drawRectangle({ x: MAR, y: y - rowH, width: colW.reduce((a, b) => a + b, 0), height: rowH, color: light });
    const est = r.statusId !== 'measured' && !r.edgeOnly ? ' ~' : '';
    const cells = [String(r.step), T(r.frameName, 22), T(r.point, 22) + est,
                   _ioLen(r.fromLeftMm, units), _ioLen(r.fromRightMm, units), _ioLen(r.fromTopMm, units), _ioLen(r.fromFloorMm, units),
                   T(r.hardware, 18), T(r.status, 18)];
    let x = MAR + 2;
    cells.forEach((c, ci) => {
      const color = ci === 8 && r.statusId !== 'measured' ? amber : black;
      page.drawText(c, { x, y: y - rowH + 5, size: 7.5, font: ci === 1 ? fontB : font, color });
      x += colW[ci];
    });
    y -= rowH;
  });
  if (rows.some(r => r.statusId !== 'measured' && !r.edgeOnly)) {
    y -= mmToPt(4);
    page.drawText('~ = Aufhängung nicht gemessen oder geschätzt: vor dem Bohren am Rahmen nachmessen.',
      { x: MAR, y, size: 7.5, font, color: amber });
  }

  // --- Measurements from the datum lines (only when the wall has any) ---
  const datums = Array.isArray(model.datums) ? model.datums : [];
  if (datums.length) {
    const dColW = [8, 30, 24, ...datums.map(() => Math.min(40, 112 / datums.length))].map(mmToPt);
    const dHeads = ['Nr', 'Bild', 'Punkt', ...datums.map(d => WandDatums.columnLabel(d, u))];
    const dWidth = dColW.reduce((a, b) => a + b, 0);
    const dHeader = () => {
      page.drawRectangle({ x: MAR, y: y - rowH, width: dWidth, height: rowH, color: rgb(0.1, 0.1, 0.18) });
      let x = MAR + 2;
      dHeads.forEach((h, i) => { page.drawText(T(h, 26), { x, y: y - rowH + 5, size: 7, font: fontB, color: rgb(1, 1, 1) }); x += dColW[i]; });
      y -= rowH;
    };
    y -= mmToPt(8);
    if (y - rowH * 3 < MAR + mmToPt(12)) newPage(true);
    page.drawText('Masse ab Bezugslinien  (+ über bzw. rechts der Linie, - darunter bzw. links)',
      { x: MAR, y, size: 9, font: fontB, color: black });
    y -= mmToPt(3);
    dHeader();
    rows.forEach((r, i) => {
      if (y - rowH < MAR + mmToPt(12)) { newPage(true); dHeader(); }
      if (i % 2 === 0) page.drawRectangle({ x: MAR, y: y - rowH, width: dWidth, height: rowH, color: light });
      const signed = mm => { const t = _ioLen(mm, units); return Number(t) > 0 ? '+' + t : t; };
      const cells = [String(r.step), T(r.frameName, 22), T(r.point, 22), ...(r.datumsMm || []).map(signed)];
      let x = MAR + 2;
      cells.forEach((c, ci) => { page.drawText(c, { x, y: y - rowH + 5, size: 7.5, font: ci === 1 ? fontB : font, color: black }); x += dColW[ci]; });
      y -= rowH;
    });
  }

  // --- Drilling disclaimer (on the last page, new page if no room) ---
  y -= mmToPt(8);
  if (y - disclaimerH < MAR + mmToPt(8)) newPage(true);
  page.drawRectangle({ x: MAR, y: y - disclaimerH, width: A4W - 2 * MAR, height: disclaimerH,
    borderColor: red, borderWidth: 0.8 });
  let dy = y - mmToPt(5);
  page.drawText('Sicherheitshinweis zum Bohren', { x: MAR + 4, y: dy, size: 9, font: fontB, color: red });
  for (const line of WandExport.DRILL_DISCLAIMER) {
    dy -= mmToPt(4.2);
    page.drawText(T(line, 130), { x: MAR + 4, y: dy, size: 7.8, font, color: black });
  }
  return pages;
};
