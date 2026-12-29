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
// GUIDE ON SCREEN (existing print overlay)
// ---------------------------------------------------------------------------

/** The steps both versions share. */
const _npKnown = model => model.frames.filter(f => !WandExport.openFrames(model).includes(f));      // distances only between holes that are known
/** Table cell "Punkt": a gap says itself what it needs; elsewhere "~" marks a standard value. */
const _npPoint = r => r.point + (!r.gap && r.statusId !== 'measured' && !r.edgeOnly ? ' ~' : '');
/** The cells behind "Punkt" on the screen: four figures, a sum to fill in, or one sentence. */
function _npCells(r, len, model) {
  const line = '<span class="fill"></span>';
  if (r.hangs) return '<td colspan="4">Hängt schon, kein Loch nötig</td>';
  if (r.gap && r.edgeFloorMm == null) return `<td colspan="4" class="open">${_esc(r.gapText)}</td>`;
  const up = r.gap ? WandExport.upSum(r, model) : null;
  return `<td>${len(r.fromLeftMm)}</td><td${r.gap ? ' class="open"' : ''}>${r.gap ? `${len(r.edgeFloorMm)} − ${line} = ${line}` : len(r.fromFloorMm)}</td><td>${len(r.fromRightMm)}</td><td>${r.noUp ? '' : r.gap ? `${up.less ? `${line} − ${len(up.mm)}` : `${len(up.mm)} + ${line}`} = ${line}` : len(WandExport.upTo(r).mm)}</td>`;
}

function _npSteps(model, units, plan = false) {      // plan: the sheet has one and every such hole is framed in it
  const u = units === 'imperial' ? '' : 'cm', len = mm => `${_ioWith(mm, units)}`;
  const wallX = WandExport.calculateWallCenterline(model.wall.widthMm), compX = WandExport.sourceOf(model)?.allFrames ? null : WandExport.calculateCompositionCenterline(model.frames), off = Math.abs(wallX - compX);
  return { wallX, compX, steps: [
    `Wandmitte anzeichnen: ${len(wallX)} ${WandExport.sides(model).leftEdge}.`,
    ...(compX == null ? [] : [WandExport.openFrames(model).some(f => f.sizeAssumed) ? 'Die Mitte der Bilder steht fest, sobald alle Grössen in der App bestätigt sind.' : off > 5 ? `Mitte der Bilder anzeichnen: ${len(compX)} ${WandExport.sides(model).leftEdge}. Das sind ${len(off)} ${compX > wallX ? 'rechts' : 'links'} der Wandmitte.` : 'Die Mitte der Bilder ist auch die Wandmitte.']),      // with a gallery rail only a part of the pictures is here
    ...(window.WandLedge ? WandLedge.notes(model, len) : []),
    ...[WandExport.noDrillNote(WandExport.noDrillNames(model), plan), WandExport.hookText(model, units), WandExport.railText(model), WandExport.overlapNote(model)].filter(Boolean),
    ...(WandExport.openFrames(model).some(f => WandExport.nailGap(f) === 'hanger') ? [`Wo in der Tabelle eine Lücke ist: am Rahmen von der Oberkante bis zum Aufhänger messen, die Zahl eintragen und abziehen. Das Ergebnis ist die Höhe des Nagels.${WandExport.hookInSum(model, units)}`] : []),
    'Jedes Loch nach der Tabelle messen und mit Malerklebeband markieren. Noch nicht bohren.',
    'Mindestens zwei Kontrollmasse zwischen den Löchern nachmessen, waagrecht mit der Wasserwaage.',
    'Wand mit dem Ortungsgerät prüfen. Erst dann bohren.'] };
}

WandExport.renderNoPrintGuideHtml = function (model, options = {}) {
  const units = window.WandUnits && WandUnits.isImperial() ? 'imperial' : 'metric', u = units === 'imperial' ? '' : 'cm', len = mm => _ioLen(mm, units);
  const rows = WandExport.buildDrillRows(model, { order: options.installOrder, country: options.country, ledges: true }), { steps } = _npSteps(model, units), controls = WandExport.generateControlMeasurements(_npKnown(model));
  const open = !WandExport.fillIn() && model.plan && model.plan.kind !== 'drill';
  return `<style>
.nopg{font-size:14px;line-height:1.45;color:#0c0c0f;max-width:760px}
.nopg h2{font-size:30px;font-weight:500;letter-spacing:-.045em;line-height:1.1;margin:0 0 14px}
.nopg h2 i{font-family:var(--font-accent,'Bodoni Moda',Georgia,serif);font-weight:500;letter-spacing:-.01em}
.nopg h3{font-size:18px;font-weight:500;letter-spacing:-.03em;margin:26px 0 8px}
.nopg ol{list-style:none;counter-reset:n;margin:16px 0;padding:0}
.nopg ol li{counter-increment:n;position:relative;padding:3px 0 9px 36px}
.nopg ol li::before{content:counter(n);position:absolute;left:0;top:2px;width:24px;height:24px;border-radius:50%;background:#0c0c0f;color:#fff;font-size:13px;font-weight:600;display:grid;place-items:center;print-color-adjust:exact;-webkit-print-color-adjust:exact}
.nopg table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}
.nopg th{font-size:12px;font-weight:500;color:#5b5d68;text-align:left;padding:6px 8px 6px 0;border-bottom:1.5px solid #0c0c0f}
.nopg td{padding:7px 8px 7px 0;border-bottom:1px solid #d9dbe2}
.nopg .note{background:#fff0c9;border-radius:12px;padding:11px 15px;margin:10px 0;print-color-adjust:exact;-webkit-print-color-adjust:exact}
.nopg .open{background:#fff0c9;print-color-adjust:exact;-webkit-print-color-adjust:exact}
.nopg .fill{display:inline-block;width:44px;border-bottom:1px solid #0c0c0f}
.nopg .alarm{color:#c22a12;font-weight:600}
.nopg .stop{display:inline-block;margin-top:3px;padding:2px 7px;border-radius:5px;background:#0c0c0f;color:#fff;font-size:12px;white-space:nowrap;print-color-adjust:exact;-webkit-print-color-adjust:exact}
</style>
<div class="nopg">
<h2>Messen <i>ohne</i> Drucker</h2>
<p>Du brauchst Massband, Bleistift, Wasserwaage oder Laser und Malerklebeband.</p>
${model.frames.some(f => f.sizeAssumed) ? `<div class="note"><b>Grösse nur angenommen:</b> ${_esc(model.frames.filter(f => f.sizeAssumed).map(f => f.name).join(', '))}. Miss diese Bilder mit Rahmen, bevor du bohrst.</div>` : ''}
${model.wall.plannedMm ? `<div class="note"><b>${_esc(WandExport.widthText(model, units))}</b></div>` : ''}${open ? `<div class="note"><b>${_esc(model.plan.title)}.</b> Aufhängung: ${_esc(model.plan.summary)}. Löcher mit ~ beruhen auf Standard- oder Schätzwerten, vor dem Bohren am Rahmen nachmessen.</div>` : ''}
<ol>${steps.map(t => `<li>${_esc(t)}</li>`).join('')}</ol>
<h3>Loch für Loch</h3>
<table><thead><tr><th>Nr</th><th>Bild</th><th>Punkt</th><th>Ab links${u ? ` (${u})` : ''}</th><th>Ab Boden${u ? ` (${u})` : ''}</th><th>Ab rechts${u ? ` (${u})` : ''}</th><th>Ab Decke${WandExport.anySlope(rows) ? ' oder Schräge' : ''}${u ? ` (${u})` : ''}</th></tr></thead><tbody>
${rows.map(r => `<tr><td><b>${r.step}</b></td><td><b>${_esc(r.frameName)}</b></td><td>${_esc(_npPoint(r))}${WandExport.risky(r) ? ' <span class="alarm">!</span>' : ''}${r.noDrill ? `<br><b class="stop">${_esc(WandExport.noDrillText(r))}</b>` : ''}</td>${_npCells(r, len, model)}</tr>`).join('\n')}
</tbody></table>
${WandExport.riskNotes(rows).map(t => `<p class="alarm">${_esc(t)}</p>`).join('')}
${controls.length ? `<h3>Kontrollmasse zwischen den Löchern</h3>
<table><thead><tr><th>Von</th><th>Nach</th><th>Waagrecht${u ? ` (${u})` : ''}</th><th>Senkrecht${u ? ` (${u})` : ''}</th><th>Direkt${u ? ` (${u})` : ''}</th></tr></thead><tbody>
${controls.map(c => `<tr><td>${_esc(c.fromFrame)}</td><td>${_esc(c.toFrame)}</td><td>${len(c.horzMm)}</td><td>${len(c.vertMm)}</td><td>${len(c.distanceMm)}</td></tr>`).join('\n')}
</tbody></table>` : ''}
<h3>Vor dem Bohren</h3>
<p>${WandExport.DRILL_DISCLAIMER.map(_esc).join(' ')}</p>
</div>`;
};

// ---------------------------------------------------------------------------
// GUIDE AS PDF (our look: export-type.js, export-plan.js)
// ---------------------------------------------------------------------------

WandExport.renderNoPrintGuidePdf = async function (model, options = {}) {
  await WandExport.ensurePdfLib();
  const units = options.units ? (options.units === 'imperial' ? 'imperial' : 'metric') : (window.WandUnits && WandUnits.isImperial() ? 'imperial' : 'metric'), u = units === 'imperial' ? '' : 'cm';
  const doc = await PDFLib.PDFDocument.create(), kit = await WandExport.typeKit(doc), S = WandExport.SHEET, cw = S.w - 2 * S.m, at = { page: null, y: 0 };
  doc.setTitle('Messanleitung'); doc.setCreator(WandBrand.name); doc.setLanguage('de');
  const rows = WandExport.buildDrillRows(model, { order: options.installOrder, country: options.country, ledges: true }), { steps, wallX, compX } = _npSteps(model, units, WandExport.allFramed(model, Math.min((cw - 46) / model.wall.widthMm, 214 / model.wall.heightMm))), len = k => r => _ioLen(r[k], units);

  // --- What to do, and where the two middle lines stand ---
  let page = await WandExport.sheetPage(doc, kit, 'Messen *ohne* Drucker'), y = 122, x = S.m;
  for (const t of ['Massband', 'Bleistift', 'Wasserwaage oder Laser', 'Malerklebeband']) { const w = kit.width(t, { size: 10 }) + 22; kit.box(page, x, y - 14, w, 22, S.pale, 11); kit.text(page, t, x + 11, y + 0.5, { size: 10 }); x += w + 7; }
  y += 24;
  kit.box(page, S.m, y, cw, 276, S.pale, 16);
  const pw = cw - 46, maxH = 214, k = Math.min(pw / model.wall.widthMm, maxH / model.wall.heightMm), px = S.m + 23 + (pw - model.wall.widthMm * k) / 2, known = compX != null && !WandExport.openFrames(model).some(f => f.sizeAssumed), apart = known && Math.abs(wallX - compX) > 5;
  WandExport.drawWallPlan(kit, page, model, S.m + 23, y + 34, pw, maxH, { rows, units, guides: apart ? [{ mm: wallX, color: S.ink, dash: WandBrand.studio() ? '1.5 3' : null }, { mm: compX, color: S.blue }] : [{ mm: wallX, color: S.blue }] });
  // (Fir green and black are close: in our own planner the middle of the wall is dotted, too.)
  const mid = (mm, label, color, side) => { const lx = px + mm * k; kit.text(page, label, lx + (side < 0 ? -5 : side > 0 ? 5 : 0), y + 22, { size: 8.5, font: 'bold', color, align: side < 0 ? 'right' : side > 0 ? 'left' : 'center' }); };
  if (apart) { const s = compX > wallX ? -1 : 1; mid(wallX, 'Wandmitte', S.ink, s); mid(compX, 'Mitte der Bilder', S.blue, -s); } else mid(wallX, known ? 'Mitte von Wand und Bildern' : 'Wandmitte', S.blue, 0);
  y = WandExport.sheetSteps(kit, page, y + 306, steps) + 4;
  if (!WandExport.fillIn() && model.plan && model.plan.kind !== 'drill') {
    const lines = kit.wrap(`${model.plan.title}, Aufhängung: ${model.plan.summary}. Löcher mit ~ beruhen auf Standard- oder Schätzwerten, vor dem Bohren am Rahmen nachmessen.`, cw - 32, { size: 10 });
    kit.box(page, S.m, y - 6, cw, lines.length * 13.5 + 18, S.yellow, 12); lines.forEach((l, i) => kit.text(page, l, S.m + 16, y + 12 + i * 13.5, { size: 10 }));
  }

  // --- The holes, then the distances between them ---
  const more = async () => { at.page = await WandExport.sheetPage(doc, kit, at.page ? 'Loch für *Loch*, weiter' : 'Loch für *Loch*'); at.y = 124; };
  await more();
  const wide = WandExport.fillIn() && units === 'imperial' ? { left: 300, right: 452, sum: 306, box: 94, max: 88 } : { left: 310, right: 450, sum: 317, box: 84, max: 80 };      // feet and inches: the sum with its two gaps needs more room before the next number
  if (rows.length) await WandExport.sheetTable(kit, at, more, [
    { x: 0, label: 'Nr', bold: true, get: r => r.step }, { x: 24, label: 'Bild', w: 130, bold: true, get: r => r.frameName },
    { x: 162, label: 'Punkt', w: 80, get: r => ({ text: _npPoint(r) + (WandExport.risky(r) ? ' !' : ''), color: WandExport.risky(r) ? S.alarm : S.ink, font: WandExport.risky(r) ? 'bold' : 'text' }) },
    { x: wide.left, label: `${WandExport.sides(model).left}${u ? ` (${u})` : ''}`, right: true, bold: true, get: len('fromLeftMm') }, { x: 388, label: `vom Boden${u ? ` (${u})` : ''}`, right: true, bold: true, get: len('fromFloorMm') },
    { x: wide.right, label: WandExport.sides(model).right, right: true, get: r => ({ text: len('fromRightMm')(r), color: S.quiet }) }, { x: cw, label: WandExport.anySlope(rows) ? 'Decke/Schräge' : 'von der Decke', right: true, get: r => ({ text: _ioLen(WandExport.upTo(r).mm, units), color: S.quiet }) },
  ], rows, { size: 10, rowH: 19, tall: r => (r.noDrill ? 13 : 0), over: (r, p, y) => {                    // gaps instead of figures nobody measured
    if (r.noDrill) WandExport.drawNoDrill(kit, p, S.m + 162, y + 18);
    if (r.hangs) kit.text(p, 'Hängt schon, kein Loch nötig', S.m + 162, y + 12.5, { size: 9, color: S.quiet });
    if (!r.gap) return;
    if (r.edgeFloorMm == null) { kit.box(p, S.m + 156, y + 1, cw - 156, 17, S.yellow, 0, 'opacity="0.34"'); kit.text(p, kit.fit(r.gapText, cw - 170, { size: 9 }), S.m + 162, y + 12.5, { size: 9 }); return; }
    kit.box(p, S.m + wide.sum - 3, y + 1, wide.box, 17, '#ffffff'); kit.box(p, S.m + wide.sum - 3, y + 1, wide.box, 17, S.yellow, 0, 'opacity="0.34"'); WandExport.drawSum(kit, p, S.m + wide.sum, y + 12.5, r.edgeFloorMm, units, { size: 8.5, line: 18, max: wide.max });
  } });
  for (const l of WandExport.riskNotes(rows).flatMap(t => kit.wrap(t, cw, { size: 9, font: 'bold' }))) { at.y += 13; kit.text(at.page, l, S.m, at.y, { size: 9, font: 'bold', color: S.alarm }); }
  const controls = WandExport.generateControlMeasurements(_npKnown(model));
  if (controls.length) {
    if (at.y + 110 > S.h - 44) await more(); else at.y += 36;
    kit.text(at.page, 'Kontrollmasse zwischen den Löchern', S.m, at.y, { size: 15, track: -0.035 }); at.y += 22;
    await WandExport.sheetTable(kit, at, more, [
      { x: 0, label: 'Von', w: 130, bold: true, get: c => c.fromFrame }, { x: 140, label: 'Nach', w: 130, bold: true, get: c => c.toFrame },
      { x: 350, label: `waagrecht${u ? ` (${u})` : ''}`, right: true, get: c => _ioLen(c.horzMm, units) }, { x: 430, label: `senkrecht${u ? ` (${u})` : ''}`, right: true, get: c => _ioLen(c.vertMm, units) }, { x: cw, label: `direkt${u ? ` (${u})` : ''}`, right: true, get: c => _ioLen(c.distanceMm, units) },
    ], controls);
  }
  if (options.includeCheckReport) await WandExport.appendCheckReportPages(doc, model, { units, selectedOnly: options.selectedOnly, kit });
  if (options.includeInstallSheet) await WandExport.appendInstallSheetPages(doc, model, { units, order: options.installOrder, country: options.country, kit });
  WandExport.sheetFooters(kit, doc.getPages(), model, units);
  kit.finish();
  return doc.save();
};
