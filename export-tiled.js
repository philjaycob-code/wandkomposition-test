window.WandExport = window.WandExport || {};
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
WandExport.generateTileGrid = function(templateBoundsMm, allDrillPointsMm, options = {}) {
let { orientation = 'auto', marginMm = SAFE_MAR_MM, overlapMm = OVERLAP_MM } = options;
const W = templateBoundsMm.widthMm;
const H = templateBoundsMm.heightMm;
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
const safePrintMinX = worldMinX;
const safePrintMinY = worldMinY;
const safePrintMaxX = worldMinX + safe.wMm;
const safePrintMaxY = worldMinY + safe.hMm;
const overlapMinX = worldMinX + tileW;
const overlapMinY = worldMinY + tileH;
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
WandExport.tileMarks = function (grid, bounds, overlapMm = OVERLAP_MM) {
const stepX = grid.safe.wMm - overlapMm, stepY = grid.safe.hMm - overlapMm, marks = [];
const add = (x, y) => { if (x < bounds.minX + bounds.widthMm && y < bounds.minY + bounds.heightMm) marks.push({ x, y }); };
for (let c = 1; c < grid.cols; c++) for (let r = 0; r < grid.rows; r++) for (const t of [0.2, 0.8]) add(bounds.minX + c * stepX + overlapMm / 2, bounds.minY + (r + t) * stepY);
for (let r = 1; r < grid.rows; r++) for (let c = 0; c < grid.cols; c++) for (const t of [0.2, 0.8]) add(bounds.minX + (c + t) * stepX, bounds.minY + r * stepY + overlapMm / 2);
return marks;
};
WandExport.renderA4TiledWallTemplatePdf = async function (exportModel, options = {}) {
await WandExport.ensurePdfLib();
const { mmToPt } = WandExport;
const { paddingMm = 40, orientation = 'auto', marginMm = SAFE_MAR_MM, overlapMm = OVERLAP_MM, corrX = 1, corrY = 1, includeCalibration = true } = options;
const units = options.units === 'imperial' ? 'imperial' : 'metric', u = units === 'imperial' ? '' : 'cm';
const lay = way => {
const corr = WandExport.pageCorrection(corrX, corrY, way === 'landscape'), model = (corrX !== 1 || corrY !== 1) ? WandExport.applyPrintCalibrationToGeometry(exportModel, corr.x, corr.y) : exportModel;
const pb = WandExport.calculatePrintBounds(WandExport.printBoxes(model), { paddingMm, wallMm: model.wall || null });
if (!pb) throw new Error('Keine Bilder zu exportieren.');
const bounds = { minX: pb.print.minX, minY: pb.print.minY, maxX: pb.print.maxX, maxY: pb.print.maxY, widthMm: pb.print.widthMm, heightMm: pb.print.heightMm };
return { corr, model, bounds, grid: WandExport.generateTileGrid(bounds, WandExport.printItems(model).flatMap(WandExport.knownHoles), { orientation: way, marginMm, overlapMm }) };
};
const ways = (orientation === 'auto' ? ['portrait', 'landscape'] : [orientation]).map(lay), { corr, model, bounds, grid } = ways.length > 1 && ways[1].grid.totalPages < ways[0].grid.totalPages ? ways[1] : ways[0], marks = WandExport.tileMarks(grid, bounds, overlapMm);
const doc = await PDFLib.PDFDocument.create(), kit = await WandExport.typeKit(doc), S = WandExport.SHEET, cw = S.w - 2 * S.m;
doc.setTitle('Schablone'); doc.setCreator(WandBrand.name); doc.setLanguage('de');
if (includeCalibration) await WandExport.drawCalibrationPage(doc, PDFLib, units, kit);
const rows = WandExport.buildDrillRows(exportModel, { order: options.installOrder, country: options.country, ledges: true }), step = new Map(), risky = WandExport.risks(rows);
for (const r of rows) { if (!step.has(r.frameId)) step.set(r.frameId, r.step); }
const own = new Map(WandExport.printItems(exportModel).map(f => [f.id, f])), boards = (model.ledges || []).filter(l => l.drillPoints.length);
{
const page = await WandExport.sheetPage(doc, kit, 'Deine *Schablone*');
kit.text(page, `${grid.totalPages} ${grid.totalPages === 1 ? 'Blatt' : 'Blätter'} A4 ${grid.orientation === 'portrait' ? 'hoch' : 'quer'}  ·  ${grid.cols} nebeneinander, ${grid.rows} übereinander  ·  zusammen ${_ioLen(bounds.widthMm / corr.x, units)} × ${_ioWith(bounds.heightMm / corr.y, units)}`, S.m, 116, { size: 10, color: S.quiet });
const boxY = 132, boxH = 292, k = Math.min((cw - 40) / bounds.widthMm, (boxH - 40) / bounds.heightMm), ox = S.m + (cw - bounds.widthMm * k) / 2, oy = boxY + (boxH - bounds.heightMm * k) / 2;
const px = mm => ox + (mm - bounds.minX) * k, py = mm => oy + (mm - bounds.minY) * k, sx = grid.safe.wMm - overlapMm, sy = grid.safe.hMm - overlapMm;
kit.box(page, S.m, boxY, cw, boxH, S.pale, 16);
kit.box(page, ox, oy, bounds.widthMm * k, bounds.heightMm * k, '#ffffff');
for (const f of model.frames) {
const round = f.shape === 'circle' || f.shape === 'oval', a = [px(f.xMm), py(f.yMm), f.widthMm * k, f.heightMm * k];
kit.svg(page, round ? `<ellipse cx="${a[0] + a[2] / 2}" cy="${a[1] + a[3] / 2}" rx="${a[2] / 2}" ry="${a[3] / 2}" fill="#ffffff" stroke="${S.ink}" stroke-width="0.9"/>` : `<rect x="${a[0]}" y="${a[1]}" width="${a[2]}" height="${a[3]}" fill="#ffffff" stroke="${S.ink}" stroke-width="0.9"/>`);
}
for (const l of boards) kit.box(page, px(l.xMm), py(l.yMm), l.widthMm * k, l.heightMm * k, '#ffffff', 0, `stroke="${S.ink}" stroke-width="0.9"`);
for (const t of grid.tiles) {
const x = px(t.worldMinX), y = py(t.worldMinY), w = Math.min(sx * k, ox + bounds.widthMm * k - x), h = Math.min(sy * k, oy + bounds.heightMm * k - y);
kit.box(page, x, y, w, h, 'none', 0, `stroke="${S.blue}" stroke-width="0.8" stroke-dasharray="3 2"`);
const tag = Math.min(15, w * 0.6, h * 0.6);
kit.box(page, x + 3, y + 3, tag * 1.5, tag, S.blue, tag / 3); kit.text(page, t.label, x + 3 + tag * 0.75, y + 3 + tag * 0.74, { size: tag * 0.66, font: 'bold', color: '#ffffff', align: 'center' });
}
for (const f of WandExport.printItems(model)) for (const d of WandExport.knownHoles(f)) WandExport.drawTarget(kit, page, px(d.absXMm), py(d.absYMm), 2.2, 4);      // above the sheet numbers
const halt = WandExport.printItems(model).filter(f => f.noDrill && WandExport.knownHoles(f).length), framed = WandExport.noDrillFrames(model, k), stop = WandExport.noDrillNote(WandExport.noDrillNames(exportModel), halt.length > 0 && halt.every(f => framed.has(f.id)));
const at = f => WandExport.knownHoles(f).map(d => [px(d.absXMm), py(d.absYMm)]);
WandExport.drawNoDrillBoxes(kit, page, halt.filter(f => framed.has(f.id)).map(f => WandExport.ringBox(at(f), Math.min(5.5, framed.get(f.id)))), WandExport.printItems(model).filter(f => !f.noDrill).flatMap(at));
const open = model.frames.filter(WandExport.nailGap), crosses = WandExport.printItems(model).some(f => WandExport.knownHoles(f).length);
let y = boxY + boxH + 32;
['Alle Blätter mit 100 % drucken, nicht „An Seite anpassen“. Den Balken unten nachmessen.',
'Reihe für Reihe auslegen, wie oben gezeigt: A1, A2, A3, darunter B1, B2, B3.',
WandBrand.studio() ? 'Das nächste Blatt so auflegen, dass die grünen Kreuze genau übereinander liegen. Dann festkleben.' : 'Das nächste Blatt so auflegen, dass die blauen Kreuze genau übereinander liegen. Dann festkleben.',
'Schablone mit der Wasserwaage ausrichten und an die Wand kleben. Zwei Masse nachprüfen.',
crosses ? `Wand mit dem Ortungsgerät prüfen. Dann durch die roten Kreuze bohren${halt.length ? `, ausser dort, wo „${WandExport.noDrillText({ noDrill: true })}“ steht` : ''}.` : open.length || !model.hung ? 'Diese Schablone zeigt nur, wo die Bilder hängen. Sie hat noch kein Bohrkreuz.' : 'Diese Schablone zeigt nur, wo die Bilder hängen. Zu bohren ist nichts mehr.'].forEach((t, i) => {
kit.box(page, S.m, y - 12, 17, 17, S.ink, 8.5); kit.text(page, i + 1, S.m + 8.5, y + 0.2, { size: 9.5, font: 'bold', color: '#ffffff', align: 'center' });
for (const l of kit.wrap(t, cw - 28, { size: 10.5 })) { kit.text(page, l, S.m + 26, y, { size: 10.5 }); y += 14; }
y += 9;
});
const notes = [...new Set([WandExport.elsewhereText(WandExport.printItems(model).filter(f => f.elsewhere).map(f => f.name)), WandExport.hookText(model, units), stop, WandExport.railText(exportModel), WandExport.overlapNote(exportModel)].filter(Boolean).concat(open.length ? [`Ohne Bohrkreuz: ${open.map(f => f.name).join(', ')}. Zuerst in der App die Grösse bestätigen und den Aufhänger messen, dann neu drucken.`] : [], model.hung ? [WandExport.hungText(model).replace('Bohrloch', 'Bohrkreuz')] : []).concat([...risky.values()].flatMap(r => WandExport.riskTexts(r).map(t => `${own.get(r.frameId).name}: ${t}`)).concat(grid.totalPages > 12 ? [`${grid.totalPages} Blätter: Das Zusammenkleben dauert. Schneller geht es mit den Bohrkarten.`] : [])))].slice(0, 6);
if (notes.length) {
const lines = notes.flatMap(t => kit.wrap(t, cw - 32, { size: 9.5 }));
kit.box(page, S.m, y - 4, cw, lines.length * 13 + 18, S.yellow, 12); lines.forEach((l, i) => kit.text(page, l, S.m + 16, y + 14 + i * 13, { size: 9.5 })); y += lines.length * 13 + 30;
}
WandExport.drawPrintBar(kit, page, S.m, Math.min(y + 4, S.h - 60), units);
}
WandExport.sheetFooters(kit, doc.getPages(), exportModel, units);
for (const t of grid.tiles) {
const W = mmToPt(grid.pageSize.wMm), H = mmToPt(grid.pageSize.hMm), M = mmToPt(marginMm), page = doc.addPage([W, H]);
const X = mm => M + mmToPt(mm - t.worldMinX), Y = mm => M + mmToPt(mm - t.worldMinY);
const busy = marks.map(m => [X(m.x - 4), Y(m.y - 4), X(m.x + 4), Y(m.y + 4)]), holes = [];                    // busy: what the figures and the note "Hier nicht bohren" keep clear of
const taken = WandExport.printItems(model).flatMap(f => WandExport.knownHoles(f)).map(d => [X(d.absXMm - 8), Y(d.absYMm - 8), X(d.absXMm + 8), Y(d.absYMm + 8)]);      // what the names keep clear of
const only = taken.length;                                 // before it the crosses, after it the names
const meets = (x, y, w, h) => x < t.safePrintMaxX && x + w > t.worldMinX && y < t.safePrintMaxY && y + h > t.worldMinY;
for (const f of model.frames) {
if (!meets(f.xMm, f.yMm, f.widthMm, f.heightMm)) continue;
const round = f.shape === 'circle' || f.shape === 'oval', a = [X(f.xMm), Y(f.yMm), mmToPt(f.widthMm), mmToPt(f.heightMm)], edge = `fill="none" stroke="${S.ink}" stroke-width="1.2"${f.sizeAssumed ? ' stroke-dasharray="9 5"' : ''}`;
kit.svg(page, round ? `<ellipse cx="${a[0] + a[2] / 2}" cy="${a[1] + a[3] / 2}" rx="${a[2] / 2}" ry="${a[3] / 2}" ${edge}/>` : `<rect x="${a[0]}" y="${a[1]}" width="${a[2]}" height="${a[3]}" ${edge}/>`);
const nx = Math.max(a[0], M) + 8, room = Math.min(a[0] + a[2], W - M) - nx - 30, end = Math.min(a[1] + a[3], H - M);
let ny = Math.max(a[1], M) + 22; const first = ny, free = (all = taken) => !all.some(b => b[0] < nx + Math.min(room, kit.width(f.name, { size: 12, font: 'bold' })) + 24 && b[2] > nx && b[1] < ny + 6 && b[3] > ny - 14);
while (ny < end - 6 && !free()) ny += 6;                               // pictures on each other: below the name or the cross that is there
if (!free()) ny = first;
if (room > 30 && ny < end && (free(taken.slice(only)) || !WandExport.knownHoles(f).length)) {
kit.box(page, nx, ny - 13, 18, 18, S.ink, 9); kit.text(page, step.get(f.id) || '', nx + 9, ny, { size: 10, font: 'bold', color: '#ffffff', align: 'center' });
kit.text(page, kit.fit(f.name, room, { size: 12, font: 'bold' }), nx + 24, ny, { size: 12, font: 'bold', track: -0.02 });
const why = WandExport.noCrossText(f), said = [nx, ny - 13, nx + Math.min(room, kit.width(f.name, { size: 12, font: 'bold' })) + 24, ny + (why ? 45 : 5)]; busy.push(said); taken.push(said);
if (why) kit.wrap(why, room + 22, { size: 9.5, font: 'bold' }).forEach((l, i) => kit.text(page, l, nx, ny + 19 + i * 12, { size: 9.5, font: 'bold', color: S.alarm }));
}
}
for (const l of boards) if (meets(l.xMm, l.yMm, l.widthMm, l.heightMm)) {
const a = [X(l.xMm), Y(l.yMm), mmToPt(l.widthMm), mmToPt(l.heightMm)], nx = Math.max(a[0], M) + 8, ny = Math.max(a[1], M) + 16, name = kit.fit(l.label, Math.min(a[0] + a[2], W - M) - nx - 6, { size: 10, font: 'bold' });
kit.box(page, ...a, 'none', 0, `stroke="${S.ink}" stroke-width="1.2"`);
if (Math.min(a[0] + a[2], W - M) - nx > 60 && ny < a[1] + a[3]) { kit.text(page, name, nx, ny, { size: 10, font: 'bold' }); busy.push(WandExport.textBox(kit, name, nx, ny, { size: 10, font: 'bold' })); }
}
for (const m of marks) if (meets(m.x - 4, m.y - 4, 8, 8)) kit.svg(page, `<circle cx="${X(m.x)}" cy="${Y(m.y)}" r="${mmToPt(2)}" fill="none" stroke="${S.blue}" stroke-width="0.7"/><path d="M${X(m.x) - mmToPt(4)} ${Y(m.y)}L${X(m.x) + mmToPt(4)} ${Y(m.y)}M${X(m.x)} ${Y(m.y) - mmToPt(4)}L${X(m.x)} ${Y(m.y) + mmToPt(4)}" fill="none" stroke="${S.blue}" stroke-width="0.7"/>`);
const dash = `fill="none" stroke="${S.blue}" stroke-width="0.6" stroke-dasharray="4 3"`, nextX = X(t.overlapMinX), nextY = Y(t.overlapMinY);
if (t.col < grid.cols - 1) kit.svg(page, `<path d="M${nextX} ${M}L${nextX} ${H - M}" ${dash}/>`);
if (t.row < grid.rows - 1) kit.svg(page, `<path d="M${M} ${nextY}L${W - M} ${nextY}" ${dash}/>`);
for (const f of WandExport.printItems(model)) WandExport.knownHoles(f).forEach((d, i) => {
if (!meets(d.absXMm - 8, d.absYMm - 8, 16, 16)) return;
const x = X(d.absXMm), y = Y(d.absYMm), real = own.get(f.id).drillPoints[i];
const two = [`${_ioLen(real.fromLeftWallMm, units)} ${WandExport.sides(exportModel).left}`, `${_ioWith(real.fromFloorMm, units)} vom Boden`], label = two.join(', '), left = x + 26 + kit.width(label, { size: 8 }) > W - M;
const risk = risky.get(f.id) || risky.get(`${f.id}:${i}`);
const measures = lines => WandExport.holeLabel(kit, page, [...(step.has(f.id) && WandExport.inPile(model, f) ? [{ t: `Nr. ${step.get(f.id)}`, size: 8, font: 'bold', color: S.alarm }] : []), ...lines.map(t => ({ t, size: 8, color: S.alarm })), ...WandExport.elsewhereLines(f, { size: 8, color: S.alarm }), ...(risk ? [{ t: WandExport.riskLabel(risk), size: 8, font: 'bold', color: S.alarm }] : [])], 10, [left ? x - 26 : x + 26, y + 15, left ? 'right' : 'left'], true);
holes.push({ x, y, side: left ? -1 : 1, no: step.get(f.id), pile: WandExport.inPile(model, f), noDrill: f.noDrill, ledge: boards.some(l => l.id === f.id), labels: [Object.assign(measures([label]), { narrow: measures(two) })] });
});
WandExport.drawHoles(kit, page, holes, busy, [M + 2, M + 2, W - M - 2, H - M - 2]);
for (const b of [[0, 0, W, M], [0, H - M, W, M], [0, 0, M, H], [W - M, 0, M, H]]) kit.box(page, ...b, '#ffffff');
kit.box(page, M, M, W - 2 * M, H - 2 * M, 'none', 0, `stroke="${S.line}" stroke-width="0.5"`);
kit.box(page, M, M - 25, 34, 19, S.blue, 6); kit.text(page, t.label, M + 17, M - 11.5, { size: 11.5, font: 'bold', color: '#ffffff', align: 'center' });
const beside = [t.col ? `links: ${WandExport.generatePageLabel(t.row, t.col - 1)}` : '', t.col < grid.cols - 1 ? `rechts: ${WandExport.generatePageLabel(t.row, t.col + 1)}` : '', t.row ? `oben: ${WandExport.generatePageLabel(t.row - 1, t.col)}` : '', t.row < grid.rows - 1 ? `unten: ${WandExport.generatePageLabel(t.row + 1, t.col)}` : ''].filter(Boolean).join('  ·  ');
kit.text(page, beside, M + 44, M - 11.5, { size: 9, color: S.quiet });
const scale = 'Massstab 1:1, nicht skalieren', high = holes.some(h => !h.ledge) ? WandExport.hookText(model, units).replace(/\.$/, '') : '';
kit.text(page, scale, W - M, M - 11.5, { size: 9, color: S.quiet, align: 'right' });
if (high) {                                                           // beside the scale, never in its place; four neighbours leave little room
const end = W - M - kit.width(scale, { size: 9 }) - 12, o = { size: 9, font: 'bold' }, room = end - (M + 44 + kit.width(beside, { size: 9 }) + 12);
kit.text(page, high, end, M - 11.5, { ...o, size: Math.min(9, 9 * room / kit.width(high, o)), align: 'right' });
}
if (exportModel.room) kit.text(page, WandExport.sides(exportModel).foot, W - M, H - M + 15, { size: 9, font: 'bold', align: 'right' });
if (t.hasDrillPointNearEdge) kit.text(page, 'Ein Bohrloch liegt nah am Blattrand: auch auf dem Nachbarblatt prüfen.', M, H - M + 15, { size: 9, font: 'bold', color: S.alarm });
else kit.text(page, WandBrand.studio() ? 'Grüne Kreuze übereinander legen, dann kleben.' : 'Blaue Kreuze übereinander legen, dann kleben.', M, H - M + 15, { size: 9, color: S.quiet });
}
kit.finish();
return doc.save();
};
