// ============================================================
// WANDKOMPOSITION — Install outputs: order, drill rows, CSV, Montageblatt
// ============================================================
// Spec §8.1: one row per drill point, measured from all four references
// (left, right, ceiling, floor), ordered by install sequence:
//   'center-out'    (default) frames by 2D distance of their centre to the
//                   composition centre; near-ties → larger frame first
//   'left-to-right' by the frame's left edge, then top edge
// Frames without hanging hardware (hardware.js 'edge-only') get one row
// for their top-left corner instead of a drill point; pictures standing on a
// ledge (ledge.js) one for their lower left corner.
//
// Everything here reads the export model (mm). CSV uses ";" and a
// decimal comma (opens directly in German Excel / Numbers) with a BOM.
// appendInstallSheetPages draws the A4 page "Masse und Bohrpunkte" in our
// look (export-type.js, export-plan.js): plan with furniture, the ordered
// table, 10 cm and 4 in control bars, 100 % note, drilling disclaimer.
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
 *   fromLeftMm, fromRightMm, fromTopMm, fromFloorMm, hardware, status, statusId, cable?}>}
 *   cable: label of the outlet or switch whose cable may run behind the hole
 */
WandExport.buildDrillRows = function (model, opts = {}) {
  if (!model || !Array.isArray(model.frames)) return [];
  const wallW = model.wall.widthMm, wallH = model.wall.heightMm;
  // Datums (datums.js): a signed distance per datum, only when there are any
  // — rows of a project without datums look exactly as before.
  const datums = Array.isArray(model.datums) ? model.datums : [];
  const fromDatums = (xMm, yMm) => datums.length
    ? { datumsMm: datums.map(d => WandDatums.measure(d.orientation, d.positionMm, xMm, yMm)) } : {};
  const wall = { width: wallW / 10, height: wallH / 10 };
  const zones = (Array.isArray(model.zones) ? model.zones : []).map(z => ({ kind: z.kind, label: z.label, cables: z.cables,
    x: z.xMm / 10, y: z.yMm / 10, width: z.widthMm / 10, height: z.heightMm / 10 }));
  const cable = (xMm, yMm) => {
    const c = window.WandZones ? WandZones.nearCable(zones, wall, xMm / 10, yMm / 10, 0.05) : null;
    if (c) return { cable: c.zone.label };
    // With a country also its usual zones beside doors, corners … (drill-safety.js)
    const r = model.room, x = xMm / 10, y = yMm / 10;                    // joined at corners: real corners only, and cables coming round them
    const l = opts.country && window.WandSafety ? WandSafety.near(zones, wall, opts.country, x, y, 0.05, r ? { left: !!r.left, right: !!r.right } : undefined)
      || (r ? WandExport.safetyLanes(model, opts.country).find(q => q.wallId && x > q.x && x < q.x + q.width && y > q.y + 0.05 && y < q.y + q.height - 0.05) : null) : null;
    return l ? { cable: l.why } : {};
  };
  const rows = [];
  // The screws of a picture ledge come first (ledge.js); only for the tables that ask for them.
  if (opts.ledges) for (const l of model.ledges || []) l.drillPoints.forEach((dp, k) => rows.push({
    step: 'L', frameId: l.id, frameName: l.label, point: `Schraube ${k + 1}`, edgeOnly: false, ledge: true, hole: k, hardware: 'Leiste', status: 'eingetragen', statusId: 'measured',
    fromLeftMm: dp.fromLeftWallMm, fromRightMm: dp.fromRightWallMm, fromTopMm: dp.fromTopWallMm, fromFloorMm: dp.fromFloorMm,
    ...fromDatums(dp.fromLeftWallMm, dp.fromTopWallMm), ...cable(dp.fromLeftWallMm, dp.fromTopWallMm) }));
  WandExport.installOrder(model.frames, opts.order).forEach((f, i) => {
    const base = { step: i + 1, frameId: f.id, frameName: f.name,
                   hardware: _ioHardwareLabel(f), status: _ioStatusLabel(f),
                   statusId: (f.hardware && f.hardware.status) || 'measured' };
    const dps = [...(f.drillPoints || [])].sort((a, b) => a.absXMm - b.absXMm);
    if (!dps.length && f.standsOn) {
      const y = f.yMm + f.heightMm;
      rows.push({ ...base, point: 'Ecke unten links', edgeOnly: true,
                  fromLeftMm: f.xMm, fromRightMm: wallW - f.xMm, fromTopMm: y, fromFloorMm: wallH - y, ...fromDatums(f.xMm, y) });
      return;
    }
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
                  ...fromDatums(dp.fromLeftWallMm, dp.fromTopWallMm), ...cable(dp.fromLeftWallMm, dp.fromTopWallMm) });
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
  const head = ['Schritt', 'Bild', 'Punkt', `${WandExport.sides(model).leftHead} (${u})`, `${WandExport.sides(model).rightHead} (${u})`, `ab Decke (${u})`,
                `ab Boden (${u})`, 'Aufhängung', 'Status'];
  // Datum columns go at the END, so the positions of the existing columns
  // never change. Signed: + above / right of the line, - below / left.
  const datums = Array.isArray(model.datums) ? model.datums : [];
  for (const d of datums) head.push(WandDatums.columnLabel(d, u));
  const rows = WandExport.buildDrillRows(model, { ...opts, ledges: true }), warn = rows.some(r => r.cable);
  if (warn) head.push('Hinweis');
  const lines = [head.map(_ioCsvCell).join(';')];
  for (const r of rows) {
    lines.push([r.step, r.frameName, r.point, num(r.fromLeftMm), num(r.fromRightMm), num(r.fromTopMm),
                num(r.fromFloorMm), r.hardware, r.status, ...(r.datumsMm || []).map(num),
                ...(warn ? [r.cable ? `Leitung möglich (${r.cable})` : ''] : [])].map(_ioCsvCell).join(';'));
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
 * Append "Masse und Bohrpunkte" (A4) to an existing PDFDocument.
 * @param {object} opts  { units: 'metric'|'imperial', order, country?, kit? (shared type kit: the caller finishes it) }
 * @returns {Promise<number>} pages added
 */
WandExport.appendInstallSheetPages = async function (pdfDoc, model, opts = {}) {
  const rows = WandExport.buildDrillRows(model, { ...opts, ledges: true });
  if (!rows.length) return 0;
  const kit = opts.kit || await WandExport.typeKit(pdfDoc), S = WandExport.SHEET, cw = S.w - 2 * S.m, end = S.h - 44;
  const units = opts.units === 'imperial' ? 'imperial' : 'metric', u = units === 'imperial' ? 'in' : 'cm';
  const { mmToPt } = WandExport, plan = model.plan || { kind: 'drill', title: 'Bohrplan' };
  let pages = 0, page, y;
  const newPage = async first => {
    page = await WandExport.sheetPage(pdfDoc, kit, first ? 'Masse und *Bohrpunkte*' : 'Masse und *Bohrpunkte*, weiter'); pages++;
    y = 116;
  };
  await newPage(true);
  const sub = [model.variant ? model.variant.name : '', plan.title, 'Reihenfolge ' + (WandExport.INSTALL_ORDER_LABELS[opts.order] || WandExport.INSTALL_ORDER_LABELS['center-out']), `Masse in ${u} ab Wandkante, Decke und Boden`].filter(Boolean).join('  ·  ');
  kit.text(page, kit.fit(sub, cw, { size: 9 }), S.m, y, { size: 9, color: plan.kind === 'drill' ? S.quiet : S.alarm });
  y += 14;

  // --- Plan with furniture, numbers as in the table ---
  kit.box(page, S.m, y, cw, 250, S.pale, 16);
  const ph = WandExport.drawWallPlan(kit, page, model, S.m + 26, y + 26, cw - 46, 206, { rows, units, lanes: rows.some(r => r.cable) && window.WandSafety && opts.country
    ? WandExport.safetyLanes(model, opts.country).filter(l => rows.some(r => r.cable === l.why || l.why.includes(` bei „${r.cable}“`))) : [] });
  kit.text(page, `${_ioLen(model.wall.widthMm, units)} × ${_ioLen(model.wall.heightMm, units)} ${u}`, S.m + cw / 2, y + 18, { size: 8.5, font: 'bold', align: 'center' });
  y += Math.max(250, ph) + 20;

  // --- Ordered drill table ---
  const cols = [[0, 'Nr'], [24, 'Bild'], [150, 'Punkt'], [252, 'links', 1], [302, 'rechts', 1], [352, 'Decke', 1], [402, 'Boden', 1], [416, 'Aufhängung']], rowH = 17;
  const tableHeader = () => {
    for (const [x, h, right] of cols) kit.text(page, h, S.m + x, y, { size: 8, color: S.quiet, align: right ? 'right' : 'left' });
    y += 6; kit.box(page, S.m, y, cw, 0.9, S.ink);
  };
  tableHeader();
  for (const r of rows) {
    if (y + rowH > end) { await newPage(false); y += 6; tableHeader(); }
    const b = y + 11.8, est = r.statusId !== 'measured' && !r.edgeOnly, o = { size: 9.5 };
    kit.text(page, r.step, S.m, b, { ...o, font: 'bold' });
    kit.text(page, kit.fit(r.frameName, 120, { size: 9.5, font: 'bold' }), S.m + 24, b, { ...o, font: 'bold' });
    const w = kit.text(page, r.point + (est ? ' ~' : ''), S.m + 150, b, o);
    if (r.cable) { kit.box(page, S.m + 155 + w, y + 3, 11, 11, S.alarm, 5.5); kit.text(page, '!', S.m + 160.5 + w, y + 11.7, { size: 8.5, font: 'bold', color: '#ffffff', align: 'center' }); }
    [r.fromLeftMm, r.fromRightMm, r.fromTopMm, r.fromFloorMm].forEach((v, i) => kit.text(page, _ioLen(v, units), S.m + cols[3 + i][0], b, { ...o, align: 'right' }));
    kit.text(page, kit.fit(r.statusId === 'measured' ? r.hardware : r.status, cw - 416, { size: 8 }), S.m + 416, b, { size: 8, color: r.statusId === 'measured' || r.statusId === 'standing' ? S.quiet : '#8a5a00' });
    y += rowH; kit.box(page, S.m, y, cw, 0.5, S.line);
  }
  const notes = window.WandLedge ? WandLedge.notes(model, mm => `${_ioLen(mm, units)} ${u}`).map(t => [t, S.ink, 'bold']) : [], cables = [...new Set(rows.filter(r => r.cable).map(r => r.cable))];
  if (cables.length) notes.push([`! = Hier könnte eine Leitung liegen (${cables.join(', ')}): vor dem Bohren mit dem Ortungsgerät prüfen.`, S.alarm, 'bold']);
  if (rows.some(r => r.statusId !== 'measured' && !r.edgeOnly)) notes.push(['~ = Aufhängung nicht gemessen oder geschätzt: vor dem Bohren am Rahmen nachmessen.', '#8a5a00', 'text']);
  y += 4;
  for (const [t, color, font] of notes) for (const line of kit.wrap(t, cw, { size: 8.5, font })) { if (y + 12 > end) await newPage(false); y += 12; kit.text(page, line, S.m, y, { size: 8.5, color, font }); }

  // --- Measurements from the datum lines (only when the wall has any) ---
  const datums = Array.isArray(model.datums) ? model.datums : [];
  if (datums.length) {
    if (y + 80 > end) await newPage(false);
    y += 28;
    kit.text(page, 'Ab den Bezugslinien', S.m, y, { size: 15, track: -0.035 }); kit.text(page, '+ über oder rechts der Linie, - darunter oder links', S.m + 150, y, { size: 8.5, color: S.quiet });
    y += 18;
    const step = Math.min(110, (cw - 230) / datums.length), right = i => S.m + 230 + step * (i + 1);
    const dHeader = () => {
      kit.text(page, 'Nr', S.m, y, { size: 8, color: S.quiet }); kit.text(page, 'Bild', S.m + 24, y, { size: 8, color: S.quiet }); kit.text(page, 'Punkt', S.m + 150, y, { size: 8, color: S.quiet });
      datums.forEach((d, i) => kit.text(page, kit.fit(WandDatums.columnLabel(d, u), step - 6, { size: 8 }), right(i), y, { size: 8, color: S.quiet, align: 'right' }));
      y += 6; kit.box(page, S.m, y, cw, 0.9, S.ink);
    };
    dHeader();
    for (const r of rows) {
      if (y + rowH > end) { await newPage(false); y += 6; dHeader(); }
      const b = y + 11.8, signed = mm => { const t = _ioLen(mm, units); return Number(t) > 0 ? '+' + t : t; };
      kit.text(page, r.step, S.m, b, { size: 9.5, font: 'bold' }); kit.text(page, kit.fit(r.frameName, 120, { size: 9.5, font: 'bold' }), S.m + 24, b, { size: 9.5, font: 'bold' }); kit.text(page, r.point, S.m + 150, b, { size: 9.5 });
      (r.datumsMm || []).forEach((v, i) => kit.text(page, signed(v), right(i), b, { size: 9.5, align: 'right' }));
      y += rowH; kit.box(page, S.m, y, cw, 0.5, S.line);
    }
  }

  // --- 100 % note, control bars of exact length, drilling disclaimer ---
  const lines = WandExport.DRILL_DISCLAIMER, blockH = 74 + 24 + lines.length * 11.5;
  if (y + 18 + blockH > end) await newPage(false); else y += 22;
  kit.text(page, 'Mit 100 % drucken, nicht „An Seite anpassen“. Dann beide Balken nachmessen.', S.m, y, { size: 9.5, font: 'bold' });
  const bar = (label, lengthMm, segments, at) => {
    const seg = mmToPt(lengthMm) / segments;
    for (let i = 0; i < segments; i++) kit.box(page, S.m + i * seg, at, seg, 7, i % 2 ? '#ffffff' : S.ink);
    kit.box(page, S.m, at, mmToPt(lengthMm), 7, 'none', 0, `stroke="${S.ink}" stroke-width="0.5"`);
    kit.text(page, label, S.m + mmToPt(lengthMm) + 10, at + 6.5, { size: 8.5, color: S.quiet });
  };
  bar('10 cm, je 1 cm', 100, 10, y + 10);
  bar('4 Zoll, je 1 Zoll', 101.6, 4, y + 27);
  y += 46;
  kit.box(page, S.m, y, cw, 22 + lines.length * 11.5, S.pale, 12);
  lines.forEach((t, i) => kit.text(page, kit.fit(t, cw - 28, { size: 8.5 }), S.m + 14, y + 18 + i * 11.5, { size: 8.5 }));
  if (!opts.kit) kit.finish();
  return pages;
};
