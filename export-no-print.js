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
function _npSteps(model, units) {
  const u = units === 'imperial' ? 'in' : 'cm', len = mm => `${_ioLen(mm, units)} ${u}`;
  const wallX = WandExport.calculateWallCenterline(model.wall.widthMm), compX = WandExport.calculateCompositionCenterline(model.frames), off = Math.abs(wallX - compX);
  return { wallX, compX, steps: [
    `Wandmitte anzeichnen: ${len(wallX)} ${WandExport.sides(model).leftEdge}.`,
    off > 5 ? `Mitte der Bilder anzeichnen: ${len(compX)} ${WandExport.sides(model).leftEdge}. Das sind ${len(off)} ${compX > wallX ? 'rechts' : 'links'} der Wandmitte.` : 'Die Mitte der Bilder ist auch die Wandmitte.',
    ...(window.WandLedge ? WandLedge.notes(model, len) : []),
    'Jedes Loch nach der Tabelle messen und mit Malerklebeband markieren. Noch nicht bohren.',
    'Mindestens zwei Kontrollmasse zwischen den Löchern nachmessen, waagrecht mit der Wasserwaage.',
    'Wand mit dem Ortungsgerät prüfen. Erst dann bohren.'] };
}

WandExport.renderNoPrintGuideHtml = function (model, options = {}) {
  const units = window.WandUnits && WandUnits.isImperial() ? 'imperial' : 'metric', u = units === 'imperial' ? 'in' : 'cm', len = mm => _ioLen(mm, units);
  const rows = WandExport.buildDrillRows(model, { order: options.installOrder, country: options.country, ledges: true }), { steps } = _npSteps(model, units), controls = WandExport.generateControlMeasurements(model.frames);
  const open = model.plan && model.plan.kind !== 'drill', risky = [...new Set(rows.filter(r => r.cable).map(r => r.cable))];
  return `<style>
.nopg{font-size:14px;line-height:1.45;color:#0c0c0f;max-width:760px}
.nopg h2{font-size:30px;font-weight:500;letter-spacing:-.045em;line-height:1.1;margin:0 0 14px}
.nopg h2 i{font-family:'Bodoni Moda',Georgia,serif;font-weight:500;letter-spacing:-.01em}
.nopg h3{font-size:18px;font-weight:500;letter-spacing:-.03em;margin:26px 0 8px}
.nopg ol{list-style:none;counter-reset:n;margin:16px 0;padding:0}
.nopg ol li{counter-increment:n;position:relative;padding:3px 0 9px 36px}
.nopg ol li::before{content:counter(n);position:absolute;left:0;top:2px;width:24px;height:24px;border-radius:50%;background:#0c0c0f;color:#fff;font-size:13px;font-weight:600;display:grid;place-items:center;print-color-adjust:exact;-webkit-print-color-adjust:exact}
.nopg table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}
.nopg th{font-size:12px;font-weight:500;color:#5b5d68;text-align:left;padding:6px 8px 6px 0;border-bottom:1.5px solid #0c0c0f}
.nopg td{padding:7px 8px 7px 0;border-bottom:1px solid #d9dbe2}
.nopg .note{background:#fff0c9;border-radius:12px;padding:11px 15px;margin:10px 0;print-color-adjust:exact;-webkit-print-color-adjust:exact}
.nopg .alarm{color:#c22a12;font-weight:600}
</style>
<div class="nopg">
<h2>Messen <i>ohne</i> Drucker</h2>
<p>Du brauchst Massband, Bleistift, Wasserwaage oder Laser und Malerklebeband.</p>
${open ? `<div class="note"><b>${_esc(model.plan.title)}.</b> Aufhängung: ${_esc(model.plan.summary)}. Löcher mit ~ beruhen auf Standard- oder Schätzwerten, vor dem Bohren am Rahmen nachmessen.</div>` : ''}
<ol>${steps.map(t => `<li>${_esc(t)}</li>`).join('')}</ol>
<h3>Loch für Loch</h3>
<table><thead><tr><th>Nr</th><th>Bild</th><th>Punkt</th><th>Ab links (${u})</th><th>Ab Boden (${u})</th><th>Ab rechts (${u})</th><th>Ab Decke (${u})</th></tr></thead><tbody>
${rows.map(r => `<tr><td><b>${r.step}</b></td><td><b>${_esc(r.frameName)}</b></td><td>${_esc(r.point)}${r.statusId !== 'measured' && !r.edgeOnly ? ' ~' : ''}${r.cable ? ' <span class="alarm">!</span>' : ''}</td><td>${len(r.fromLeftMm)}</td><td>${len(r.fromFloorMm)}</td><td>${len(r.fromRightMm)}</td><td>${len(r.fromTopMm)}</td></tr>`).join('\n')}
</tbody></table>
${risky.length ? `<p class="alarm">! = Hier könnte eine Leitung liegen (${_esc(risky.join(', '))}): vor dem Bohren mit dem Ortungsgerät prüfen.</p>` : ''}
${controls.length ? `<h3>Kontrollmasse zwischen den Löchern</h3>
<table><thead><tr><th>Von</th><th>Nach</th><th>Waagrecht (${u})</th><th>Senkrecht (${u})</th><th>Direkt (${u})</th></tr></thead><tbody>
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
  const units = options.units ? (options.units === 'imperial' ? 'imperial' : 'metric') : (window.WandUnits && WandUnits.isImperial() ? 'imperial' : 'metric'), u = units === 'imperial' ? 'in' : 'cm';
  const doc = await PDFLib.PDFDocument.create(), kit = await WandExport.typeKit(doc), S = WandExport.SHEET, cw = S.w - 2 * S.m, at = { page: null, y: 0 };
  doc.setTitle('Messanleitung'); doc.setCreator(WandBrand.name); doc.setLanguage('de');
  const rows = WandExport.buildDrillRows(model, { order: options.installOrder, country: options.country, ledges: true }), { steps, wallX, compX } = _npSteps(model, units), len = k => r => _ioLen(r[k], units);

  // --- What to do, and where the two middle lines stand ---
  let page = await WandExport.sheetPage(doc, kit, 'Messen *ohne* Drucker'), y = 122, x = S.m;
  for (const t of ['Massband', 'Bleistift', 'Wasserwaage oder Laser', 'Malerklebeband']) { const w = kit.width(t, { size: 10 }) + 22; kit.box(page, x, y - 14, w, 22, S.pale, 11); kit.text(page, t, x + 11, y + 0.5, { size: 10 }); x += w + 7; }
  y += 24;
  kit.box(page, S.m, y, cw, 276, S.pale, 16);
  const pw = cw - 46, maxH = 214, k = Math.min(pw / model.wall.widthMm, maxH / model.wall.heightMm), px = S.m + 23 + (pw - model.wall.widthMm * k) / 2, apart = Math.abs(wallX - compX) > 5;
  WandExport.drawWallPlan(kit, page, model, S.m + 23, y + 34, pw, maxH, { rows, units, guides: apart ? [{ mm: wallX, color: S.ink }, { mm: compX, color: S.blue }] : [{ mm: wallX, color: S.blue }] });
  const mid = (mm, label, color, side) => { const lx = px + mm * k; kit.text(page, label, lx + (side < 0 ? -5 : side > 0 ? 5 : 0), y + 22, { size: 8.5, font: 'bold', color, align: side < 0 ? 'right' : side > 0 ? 'left' : 'center' }); };
  if (apart) { const s = compX > wallX ? -1 : 1; mid(wallX, 'Wandmitte', S.ink, s); mid(compX, 'Mitte der Bilder', S.blue, -s); } else mid(wallX, 'Mitte von Wand und Bildern', S.blue, 0);
  y = WandExport.sheetSteps(kit, page, y + 306, steps) + 4;
  if (model.plan && model.plan.kind !== 'drill') {
    const lines = kit.wrap(`${model.plan.title}, Aufhängung: ${model.plan.summary}. Löcher mit ~ beruhen auf Standard- oder Schätzwerten, vor dem Bohren am Rahmen nachmessen.`, cw - 32, { size: 10 });
    kit.box(page, S.m, y - 6, cw, lines.length * 13.5 + 18, S.yellow, 12); lines.forEach((l, i) => kit.text(page, l, S.m + 16, y + 12 + i * 13.5, { size: 10 }));
  }

  // --- The holes, then the distances between them ---
  const more = async () => { at.page = await WandExport.sheetPage(doc, kit, at.page ? 'Loch für *Loch*, weiter' : 'Loch für *Loch*'); at.y = 124; };
  await more();
  if (rows.length) await WandExport.sheetTable(kit, at, more, [
    { x: 0, label: 'Nr', bold: true, get: r => r.step }, { x: 24, label: 'Bild', w: 130, bold: true, get: r => r.frameName },
    { x: 162, label: 'Punkt', w: 80, get: r => ({ text: r.point + (r.statusId !== 'measured' && !r.edgeOnly ? ' ~' : '') + (r.cable ? ' !' : ''), color: r.cable ? S.alarm : S.ink, font: r.cable ? 'bold' : 'text' }) },
    { x: 310, label: `${WandExport.sides(model).left} (${u})`, right: true, bold: true, get: len('fromLeftMm') }, { x: 388, label: `vom Boden (${u})`, right: true, bold: true, get: len('fromFloorMm') },
    { x: 450, label: WandExport.sides(model).right, right: true, get: r => ({ text: len('fromRightMm')(r), color: S.quiet }) }, { x: cw, label: 'von der Decke', right: true, get: r => ({ text: len('fromTopMm')(r), color: S.quiet }) },
  ], rows, { size: 10, rowH: 19 });
  const risky = [...new Set(rows.filter(r => r.cable).map(r => r.cable))];
  if (risky.length) for (const l of kit.wrap(`! = Hier könnte eine Leitung liegen (${risky.join(', ')}): vor dem Bohren mit dem Ortungsgerät prüfen.`, cw, { size: 9, font: 'bold' })) { at.y += 13; kit.text(at.page, l, S.m, at.y, { size: 9, font: 'bold', color: S.alarm }); }
  const controls = WandExport.generateControlMeasurements(model.frames);
  if (controls.length) {
    if (at.y + 110 > S.h - 44) await more(); else at.y += 36;
    kit.text(at.page, 'Kontrollmasse zwischen den Löchern', S.m, at.y, { size: 15, track: -0.035 }); at.y += 22;
    await WandExport.sheetTable(kit, at, more, [
      { x: 0, label: 'Von', w: 130, bold: true, get: c => c.fromFrame }, { x: 140, label: 'Nach', w: 130, bold: true, get: c => c.toFrame },
      { x: 350, label: `waagrecht (${u})`, right: true, get: c => _ioLen(c.horzMm, units) }, { x: 430, label: `senkrecht (${u})`, right: true, get: c => _ioLen(c.vertMm, units) }, { x: cw, label: `direkt (${u})`, right: true, get: c => _ioLen(c.distanceMm, units) },
    ], controls);
  }
  if (options.includeCheckReport) await WandExport.appendCheckReportPages(doc, model, { units, selectedOnly: options.selectedOnly, kit });
  if (options.includeInstallSheet) await WandExport.appendInstallSheetPages(doc, model, { units, order: options.installOrder, country: options.country, kit });
  WandExport.sheetFooters(kit, doc.getPages(), model);
  kit.finish();
  return doc.save();
};
