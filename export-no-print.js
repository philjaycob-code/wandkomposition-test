window.WandExport = window.WandExport || {};
function _esc(s) { const d = document.createElement('div'); d.textContent = s; return d.innerHTML; }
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
WandExport.generateMountingOrder = function(frames, _compositionCenterMm, order) {
if (WandExport.installOrder) return WandExport.installOrder(frames, order);
return [...frames];
};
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
return controls.sort((a, b) => a.distanceMm - b.distanceMm).slice(0, 12);
};
const _npKnown = model => model.frames.filter(f => !WandExport.openFrames(model).includes(f));      // distances only between holes that are known
const _npPoint = r => r.point + (!r.gap && r.statusId !== 'measured' && !r.edgeOnly ? ' ~' : '');
function _npCells(r, len, model) {
const line = '<span class="fill"></span>';
if (r.hangs) return '<td colspan="4">Hängt schon, kein Loch nötig</td>';
if (r.gap && r.edgeFloorMm == null) return `<td colspan="4" class="open">${_esc(r.gapText)}</td>`;
const up = r.gap ? WandExport.upSum(r, model) : null;
return `<td>${len(r.fromLeftMm)}</td><td${r.gap ? ' class="open"' : ''}>${r.gap ? `${len(r.edgeFloorMm)} − ${line} = ${line}` : len(r.fromFloorMm)}</td><td>${len(r.fromRightMm)}</td><td>${r.noUp ? '' : r.gap ? `${up.less ? `${line} − ${len(up.mm)}` : `${len(up.mm)} + ${line}`} = ${line}` : len(WandExport.upTo(r).mm)}</td>`;
}
const _npLines = model => (window.WandDatums && Array.isArray(model.datums) ? model.datums : []);
const _npLineHead = (d, u) => d.label + (u ? ` (${u})` : '');
const _NP_SIGNS = '+ über oder rechts der Linie, - darunter oder links';
const _npSigned = (mm, units) => { const t = _ioLen(mm, units); return mm == null ? '' : mm > 0.05 ? `+${t}` : Math.abs(mm) <= 0.05 ? t.replace(/^-/, '') : t; };
const _npNoLine = r => (r.hangs ? 'Hängt schon, kein Loch nötig' : r.gap && r.edgeFloorMm == null ? r.gapText : r.gap ? (/^Draht/.test(r.gapText) ? 'Zuerst den Draht messen' : 'Zuerst den Aufhänger messen') : '');
const _npLineStep = (model, len) => `Bezugslinien nachmessen: ${_npLines(model).map(d => `${d.label} ${d.orientation === 'vertical' ? `${len(d.positionMm)} ${WandExport.sides(model).leftEdge}` : `${len(model.wall.heightMm - d.positionMm)} ab Boden`}`).join(', ')}. Nur wenn das stimmt, gelten die Masse ab diesen Linien.`;
function _npSteps(model, units, plan = false) {      // plan: the sheet has one and every such hole is framed in it
const u = units === 'imperial' ? '' : 'cm', len = mm => `${_ioWith(mm, units)}`;
const wallX = WandExport.calculateWallCenterline(model.wall.widthMm), compX = WandExport.sourceOf(model)?.allFrames ? null : WandExport.calculateCompositionCenterline(model.frames), off = Math.abs(wallX - compX), one = WandExport.fillIn() && model.frames.length === 1;
return { wallX, compX, steps: [
`Wandmitte anzeichnen: ${len(wallX)} ${WandExport.sides(model).leftEdge}.`,
...(compX == null ? [] : [WandExport.openFrames(model).some(f => f.sizeAssumed) ? one ? 'Die Mitte des Bildes steht fest, sobald seine Grösse in der App bestätigt ist.' : 'Die Mitte der Bilder steht fest, sobald alle Grössen in der App bestätigt sind.' : off > 5 ? `${one ? 'Mitte des Bildes' : 'Mitte der Bilder'} anzeichnen: ${len(compX)} ${WandExport.sides(model).leftEdge}. Das sind ${len(off)} ${compX > wallX ? 'rechts' : 'links'} der Wandmitte.` : one ? 'Die Mitte des Bildes ist auch die Wandmitte.' : 'Die Mitte der Bilder ist auch die Wandmitte.']),      // with a gallery rail only a part of the pictures is here
...(_npLines(model).length ? [_npLineStep(model, len)] : []),
...(window.WandLedge ? WandLedge.notes(model, len) : []),
...[WandExport.noDrillNote(WandExport.noDrillNames(model), plan), WandExport.hookText(model, units), WandExport.railText(model), WandExport.overlapNote(model)].filter(Boolean),
...(WandExport.openFrames(model).some(f => WandExport.nailGap(f) === 'hanger') ? [`Wo in der Tabelle eine Lücke ist: am Rahmen von der Oberkante bis zum Aufhänger messen, die Zahl eintragen und abziehen. Das Ergebnis ist die Höhe ${WandExport.say('des Lochs', 'des Nagels')}.${WandExport.hookInSum(model, units)}`] : []),
WandExport.say('Jedes Loch nach der Tabelle messen und als Kreuz auf Malerklebeband anzeichnen. Noch nicht bohren.', 'Jedes Loch nach der Tabelle messen und mit Malerklebeband markieren. Noch nicht bohren.'),
WandExport.say('Bei mehreren Kreuzen: Abstände nachmessen, waagrecht mit der Wasserwaage.', 'Mindestens zwei Kontrollmasse zwischen den Löchern nachmessen, waagrecht mit der Wasserwaage.'),
WandExport.say('Jede Stelle mit einem Ortungsgerät prüfen. Erst dann bohren.', 'Wand mit dem Ortungsgerät prüfen. Erst dann bohren.')] };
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
${model.frames.some(f => f.sizeAssumed) ? `<div class="note"><b>Grösse nur angenommen:</b> ${_esc(model.frames.filter(f => f.sizeAssumed).map(f => f.name).join(', '))}. ${WandExport.fillIn() && model.frames.filter(f => f.sizeAssumed).length === 1 ? 'Miss dieses Bild mit Rahmen, bevor du bohrst.' : 'Miss diese Bilder mit Rahmen, bevor du bohrst.'}</div>` : ''}
${model.wall.plannedMm ? `<div class="note"><b>${_esc(WandExport.widthText(model, units))}</b></div>` : ''}${open ? `<div class="note"><b>${_esc(model.plan.title)}.</b> Aufhängung: ${_esc(model.plan.summary)}. Löcher mit ~ beruhen auf Standard- oder Schätzwerten, vor dem Bohren am Rahmen nachmessen.</div>` : ''}
<ol>${steps.map(t => `<li>${_esc(t)}</li>`).join('')}</ol>
<h3>Loch für Loch</h3>
<table><thead><tr><th>${WandExport.say('Nr.', 'Nr')}</th><th>Bild</th><th>${WandExport.say('Loch', 'Punkt')}</th><th>Ab links${u ? ` (${u})` : ''}</th><th>Ab Boden${u ? ` (${u})` : ''}</th><th>Ab rechts${u ? ` (${u})` : ''}</th><th>Ab Decke${WandExport.anySlope(rows) ? ' oder Schräge' : ''}${u ? ` (${u})` : ''}</th></tr></thead><tbody>
${rows.map(r => `<tr><td><b>${r.step}</b></td><td><b>${_esc(r.frameName)}</b></td><td>${_esc(_npPoint(r))}${WandExport.risky(r) ? ' <span class="alarm">!</span>' : ''}${r.noDrill ? `<br><b class="stop">${_esc(WandExport.noDrillText(r))}</b>` : ''}</td>${_npCells(r, len, model)}</tr>`).join('\n')}
</tbody></table>
${WandExport.riskNotes(rows).map(t => `<p class="alarm">${_esc(t)}</p>`).join('')}
${_npLines(model).length && rows.length ? `<h3>${WandExport.linesTitle(_npLines(model))}</h3>
<p>${_NP_SIGNS}</p>
<table class="lines"><thead><tr><th>${WandExport.say('Nr.', 'Nr')}</th><th>Bild</th><th>${WandExport.say('Loch', 'Punkt')}</th>${_npLines(model).map(d => `<th>${_esc(_npLineHead(d, u))}</th>`).join('')}</tr></thead><tbody>
${rows.map(r => `<tr><td><b>${r.step}</b></td><td><b>${_esc(r.frameName)}</b></td><td>${_esc(_npPoint(r))}${r.noDrill ? `<br><b class="stop">${_esc(WandExport.noDrillText(r))}</b>` : ''}</td>${_npNoLine(r) ? `<td colspan="${_npLines(model).length}"${r.hangs ? '' : ' class="open"'}>${_esc(_npNoLine(r))}</td>` : r.datumsMm.map(v => `<td>${_npSigned(v, units)}</td>`).join('')}</tr>`).join('\n')}
</tbody></table>` : ''}
${controls.length ? `<h3>${WandExport.say('Abstände zum Nachmessen', 'Kontrollmasse zwischen den Löchern')}</h3>
<table><thead><tr><th>Von</th><th>Nach</th><th>Waagrecht${u ? ` (${u})` : ''}</th><th>Senkrecht${u ? ` (${u})` : ''}</th><th>Direkt${u ? ` (${u})` : ''}</th></tr></thead><tbody>
${controls.map(c => `<tr><td>${_esc(c.fromFrame)}</td><td>${_esc(c.toFrame)}</td><td>${len(c.horzMm)}</td><td>${len(c.vertMm)}</td><td>${len(c.distanceMm)}</td></tr>`).join('\n')}
</tbody></table>` : ''}
<h3>Vor dem Bohren</h3>
<p>${[...WandExport.DRILL_DISCLAIMER.slice(0, 2), WandExport.madeText(model), ...WandExport.DRILL_DISCLAIMER.slice(2)].filter(Boolean).map(_esc).join(' ')}</p>
</div>`;
};
WandExport.renderNoPrintGuidePdf = async function (model, options = {}) {
await WandExport.ensurePdfLib();
const units = options.units ? (options.units === 'imperial' ? 'imperial' : 'metric') : (window.WandUnits && WandUnits.isImperial() ? 'imperial' : 'metric'), u = units === 'imperial' ? '' : 'cm';
const doc = await PDFLib.PDFDocument.create(), kit = await WandExport.typeKit(doc), S = WandExport.SHEET, cw = S.w - 2 * S.m, at = { page: null, y: 0 };
doc.setTitle('Messanleitung'); doc.setCreator(WandBrand.name); doc.setLanguage('de');
const rows = WandExport.buildDrillRows(model, { order: options.installOrder, country: options.country, ledges: true }), { steps, wallX, compX } = _npSteps(model, units, WandExport.allFramed(model, Math.min((cw - 46) / model.wall.widthMm, 214 / model.wall.heightMm))), len = k => r => _ioLen(r[k], units);
let page = await WandExport.sheetPage(doc, kit, WandExport.say('Mess*anleitung*', 'Messen *ohne* Drucker')), y = 122, x = S.m;
for (const t of ['Massband', 'Bleistift', 'Wasserwaage oder Laser', 'Malerklebeband']) { const w = kit.width(t, { size: 10 }) + 22; kit.box(page, x, y - 14, w, 22, S.pale, 11); kit.text(page, t, x + 11, y + 0.5, { size: 10 }); x += w + 7; }
y += 24;
kit.box(page, S.m, y, cw, 276, S.pale, 16);
const pw = cw - 46, maxH = 214, k = Math.min(pw / model.wall.widthMm, maxH / model.wall.heightMm), px = S.m + 23 + (pw - model.wall.widthMm * k) / 2, known = compX != null && !WandExport.openFrames(model).some(f => f.sizeAssumed), apart = known && Math.abs(wallX - compX) > 5, one = WandExport.fillIn() && model.frames.length === 1;
WandExport.drawWallPlan(kit, page, model, S.m + 23, y + 34, pw, maxH, { rows, units, guides: apart ? [{ mm: wallX, color: S.ink, dash: WandBrand.studio() ? '1.5 3' : null }, { mm: compX, color: S.blue }] : [{ mm: wallX, color: S.blue }] });
const mid = (mm, label, color, side) => { const lx = px + mm * k; kit.text(page, label, lx + (side < 0 ? -5 : side > 0 ? 5 : 0), y + 22, { size: 8.5, font: 'bold', color, align: side < 0 ? 'right' : side > 0 ? 'left' : 'center' }); };
if (apart) { const s = compX > wallX ? -1 : 1; mid(wallX, 'Wandmitte', S.ink, s); mid(compX, one ? 'Mitte des Bildes' : 'Mitte der Bilder', S.blue, -s); } else mid(wallX, known ? one ? 'Mitte von Wand und Bild' : 'Mitte von Wand und Bildern' : 'Wandmitte', S.blue, 0);
y = WandExport.sheetSteps(kit, page, y + 306, steps) + 4;
if (!WandExport.fillIn() && model.plan && model.plan.kind !== 'drill') {
const lines = kit.wrap(`${model.plan.title}, Aufhängung: ${model.plan.summary}. Löcher mit ~ beruhen auf Standard- oder Schätzwerten, vor dem Bohren am Rahmen nachmessen.`, cw - 32, { size: 10 });
kit.box(page, S.m, y - 6, cw, lines.length * 13.5 + 18, S.yellow, 12); lines.forEach((l, i) => kit.text(page, l, S.m + 16, y + 12 + i * 13.5, { size: 10 }));
}
const more = async () => { at.page = await WandExport.sheetPage(doc, kit, at.page ? 'Loch für *Loch*, weiter' : 'Loch für *Loch*'); at.y = 124; };
await more();
const wide = WandExport.fillIn() && units === 'imperial' ? { left: 300, right: 452, sum: 306, box: 94, max: 88 } : { left: 310, right: 450, sum: 317, box: 84, max: 80 };      // feet and inches: the sum with its two gaps needs more room before the next number
if (rows.length) await WandExport.sheetTable(kit, at, more, [
{ x: 0, label: WandExport.say('Nr.', 'Nr'), bold: true, get: r => r.step }, { x: 24, label: 'Bild', w: 130, bold: true, get: r => r.frameName },
{ x: 162, label: WandExport.say('Loch', 'Punkt'), w: 80, get: r => ({ text: _npPoint(r) + (WandExport.risky(r) ? ' !' : ''), color: WandExport.risky(r) ? S.alarm : S.ink, font: WandExport.risky(r) ? 'bold' : 'text' }) },
{ x: wide.left, label: `${WandExport.say(WandExport.sides(model).leftHead, WandExport.sides(model).left)}${u ? ` (${u})` : ''}`, right: true, bold: true, get: len('fromLeftMm') }, { x: 388, label: `${WandExport.say('ab Boden', 'vom Boden')}${u ? ` (${u})` : ''}`, right: true, bold: true, get: len('fromFloorMm') },
{ x: wide.right, label: WandExport.say(WandExport.sides(model).rightHead, WandExport.sides(model).right), right: true, get: r => ({ text: len('fromRightMm')(r), color: S.quiet }) }, { x: cw, label: WandExport.anySlope(rows) ? 'Decke/Schräge' : WandExport.say('ab Decke', 'von der Decke'), right: true, get: r => ({ text: _ioLen(WandExport.upTo(r).mm, units), color: S.quiet }) },
], rows, { size: 10, rowH: 19, tall: r => (r.noDrill ? 13 : 0), over: (r, p, y) => {                    // gaps instead of figures nobody measured
if (r.noDrill) WandExport.drawNoDrill(kit, p, S.m + 162, y + 18);
if (r.hangs) kit.text(p, 'Hängt schon, kein Loch nötig', S.m + 162, y + 12.5, { size: 9, color: S.quiet });
if (!r.gap) return;
if (r.edgeFloorMm == null) { kit.box(p, S.m + 156, y + 1, cw - 156, 17, S.yellow, 0, 'opacity="0.34"'); kit.text(p, kit.fit(r.gapText, cw - 170, { size: 9 }), S.m + 162, y + 12.5, { size: 9 }); return; }
kit.box(p, S.m + wide.sum - 3, y + 1, wide.box, 17, '#ffffff'); kit.box(p, S.m + wide.sum - 3, y + 1, wide.box, 17, S.yellow, 0, 'opacity="0.34"'); WandExport.drawSum(kit, p, S.m + wide.sum, y + 12.5, r.edgeFloorMm, units, { size: 8.5, line: 18, max: wide.max });
} });
for (const l of WandExport.riskNotes(rows).flatMap(t => kit.wrap(t, cw, { size: 9, font: 'bold' }))) { at.y += 13; kit.text(at.page, l, S.m, at.y, { size: 9, font: 'bold', color: S.alarm }); }
const lines = _npLines(model);
if (lines.length && rows.length) {
if (at.y + 110 > S.h - 44) await more(); else at.y += 36;
kit.text(at.page, WandExport.linesTitle(lines), S.m, at.y, { size: 15, track: -0.035 }); kit.text(at.page, _NP_SIGNS, S.m + 150, at.y, { size: 8.5, color: S.quiet }); at.y += 22;
const step = Math.min(120, (cw - 246) / lines.length), cut = lines.some(d => kit.width(_npLineHead(d, u), { size: 8 }) > step - 6);
if (cut) { for (const l of kit.wrap(`${lines.map((d, i) => `Linie ${i + 1}: ${d.label}`).join(', ')}.`, cw, { size: 9 })) { kit.text(at.page, l, S.m, at.y, { size: 9 }); at.y += 12; } at.y += 6; }
await WandExport.sheetTable(kit, at, more, [
{ x: 0, label: WandExport.say('Nr.', 'Nr'), bold: true, get: r => r.step }, { x: 24, label: 'Bild', w: 130, bold: true, get: r => r.frameName }, { x: 162, label: WandExport.say('Loch', 'Punkt'), w: 80, get: r => (r.hangs ? '' : _npPoint(r)) },
...lines.map((d, i) => ({ x: 246 + step * (i + 1), label: cut ? `Linie ${i + 1}${u ? ` (${u})` : ''}` : _npLineHead(d, u), right: true, bold: true, get: r => (_npNoLine(r) ? '' : _npSigned(r.datumsMm[i], units)) })),
], rows, { size: 10, rowH: 19, tall: r => (r.noDrill ? 13 : 0), over: (r, p, y) => {
if (r.noDrill) WandExport.drawNoDrill(kit, p, S.m + 162, y + 18);
const t = _npNoLine(r), tx = S.m + (r.hangs ? 162 : 252);
if (!t) return;
if (!r.hangs) kit.box(p, tx - 6, y + 1, cw - 246, 17, S.yellow, 0, 'opacity="0.34"');
kit.text(p, kit.fit(t, S.m + cw - tx - 6, { size: 9 }), tx, y + 12.5, { size: 9, ...(r.hangs ? { color: S.quiet } : {}) });
} });
}
const controls = WandExport.generateControlMeasurements(_npKnown(model));
if (controls.length) {
if (at.y + 110 > S.h - 44) await more(); else at.y += 36;
kit.text(at.page, WandExport.say('Abstände zum Nachmessen', 'Kontrollmasse zwischen den Löchern'), S.m, at.y, { size: 15, track: -0.035 }); at.y += 22;
await WandExport.sheetTable(kit, at, more, [
{ x: 0, label: 'Von', w: 130, bold: true, get: c => c.fromFrame }, { x: 140, label: 'Nach', w: 130, bold: true, get: c => c.toFrame },
{ x: 350, label: `waagrecht${u ? ` (${u})` : ''}`, right: true, get: c => _ioLen(c.horzMm, units) }, { x: 430, label: `senkrecht${u ? ` (${u})` : ''}`, right: true, get: c => _ioLen(c.vertMm, units) }, { x: cw, label: `direkt${u ? ` (${u})` : ''}`, right: true, get: c => _ioLen(c.distanceMm, units) },
], controls);
}
if (options.includeCheckReport) await WandExport.appendCheckReportPages(doc, model, { units, selectedOnly: options.selectedOnly, kit });
if (options.includeInstallSheet) await WandExport.appendInstallSheetPages(doc, model, { units, order: options.installOrder, country: options.country, kit, datumsDone: lines.length > 0 });      // their table stands above already
WandExport.sheetFooters(kit, doc.getPages(), model, units);
kit.finish();
return doc.save();
};
