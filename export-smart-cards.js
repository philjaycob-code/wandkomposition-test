window.WandExport = window.WandExport || {};
WandExport.renderSmartDrillCardsPdf = async function (model, options = {}) {
await WandExport.ensurePdfLib();
const doc = await PDFLib.PDFDocument.create(), kit = await WandExport.typeKit(doc), S = WandExport.SHEET, cw = S.w - 2 * S.m;
const units = options.units === 'imperial' ? 'imperial' : 'metric', u = units === 'imperial' ? '' : 'cm', len = mm => `${_ioWith(mm, units)}`;
doc.setTitle('Bohrkarten'); doc.setCreator(WandBrand.name); doc.setLanguage('de');
const rows = WandExport.buildDrillRows(model, { order: options.installOrder, country: options.country, ledges: true }).filter(r => !r.edgeOnly), byId = new Map([...model.frames, ...(model.ledges || []).map(l => ({ ...l, name: l.label }))].map(f => [f.id, f])), seen = {};
if (!rows.length && model.hung) throw new Error(`${WandExport.say('Kein eingetragenes Loch ist offen, darum keine Karte.', 'Für keine Karte ist noch ein Loch offen.')} ${WandExport.hungText(model)}`);
if (!rows.length) throw new Error(WandExport.say((model.ledges || []).length ? 'Hier gibt es kein Loch, darum auch keine Karte. Trag bei der Bilderleiste die Löcher ein oder beim Bild den Aufhänger.' : 'Hier gibt es kein Loch, darum auch keine Karte. Trag beim Bild den Aufhänger ein.', `Kein Bild hat ein Bohrloch. Bitte die Aufhängung prüfen${(model.ledges || []).length ? ' oder bei der Bilderleiste die Schrauben eintragen' : ''}.`));
for (const [n, r] of rows.entries()) {
const f = byId.get(r.frameId), points = [...f.drillPoints].sort((a, b) => a.absXMm - b.absXMm), d = r.gap ? null : points[seen[f.id] = (seen[f.id] ?? -1) + 1];
const page = await WandExport.sheetPage(doc, kit, null);
WandExport.sheetTitle(kit, page, kit.fit(f.name.replace(/\*/g, ''), cw - 130, { size: 30, track: -0.05 }) + (points.length > 1 && !r.gap ? ` *${r.point}*` : ''), 96, 30);
kit.text(page, kit.fit([model.room ? `Wand ${model.room.letter}` : '', WandExport.fillIn() ? (r.ledge ? 'Bilderleiste' : /^Bild \d+$/.test(f.name) ? '' : `Bild ${r.step}`) : `Bohrloch ${n + 1} von ${rows.length}`, r.gap === 'size' ? '' : `${_ioLen(f.widthMm, units)} × ${_ioWith(f.heightMm, units)}`, f.frameTypeName].filter(Boolean).join('  ·  '), cw, { size: 10 }), S.m, 115, { size: 10, color: S.quiet });
const top = 136, boxW = 306, boxH = r.noDrill ? 262 : 300, over = r.ledge || !d ? 0 : Math.max(0, ...points.map(p => -p.yMm)),      // over: how far a nail with a picture hook lies above the picture
k = Math.min((boxW - 84) / f.widthMm, (boxH - 84) / (f.heightMm + over)), w = f.widthMm * k, h = f.heightMm * k;
kit.box(page, S.m, top, boxW, boxH, S.pale, 16);
const x = S.m + (boxW - w) / 2 + 8, y = top + (boxH - h + over * k) / 2 - 6, dx = d ? x + d.xMm * k : 0, dy = d ? y + d.yMm * k : 0;
const zone = r.ledge ? WandLedge.list(WandExport.sourceOf(model)).find(z => z.id === f.id) : null;
if (zone) kit.svg(page, WandFurniture.frontSvg(zone, x, y, w, h)); else await WandExport.drawFramed(kit, page, f, x, y, k, WandExport.sourceOf(model));
const under = r.ledge ? Math.max(13, dy + 24 - y - h) : 13;             // a ledge is flat: below the cross
if (d) for (const p of points) if (p !== d) WandExport.drawTarget(kit, page, x + p.xMm * k, y + p.yMm * k, 4, 8, '#8d8f99');
if (d) WandExport.drawTarget(kit, page, dx, dy, 7, 14);
const tick = (x1, y1, x2, y2) => { const v = x1 === x2; kit.svg(page, `<path d="M${x1} ${y1}L${x2} ${y2}M${v ? x1 - 3 : x1} ${v ? y1 : y1 - 3}L${v ? x1 + 3 : x1} ${v ? y1 : y1 + 3}M${v ? x2 - 3 : x2} ${v ? y2 : y2 - 3}L${v ? x2 + 3 : x2} ${v ? y2 : y2 + 3}" fill="none" stroke="${S.ink}" stroke-width="0.7"/>`); };
if (d) tick(x, y + h + under, dx, y + h + under); if (d) kit.text(page, len(d.fromFrameLeftMm), (x + dx) / 2, y + h + under + 13, { size: 8.5, align: 'center' });
if (d && Math.abs(dy - y) > 1 && (dy > y || !r.ledge)) { tick(x - 13, Math.min(y, dy), x - 13, Math.max(y, dy)); kit.text(page, len(Math.abs(d.fromFrameTopMm)), x - 19, (y + dy) / 2 + 3, { size: 8.5, align: 'right' }); }
if (r.noDrill) { kit.box(page, S.m, top + boxH + 8, boxW, 30, S.ink, 10); kit.text(page, WandExport.noDrillText(r), S.m + boxW / 2, top + boxH + 28, { size: 15, font: 'bold', color: '#ffffff', align: 'center' }); }      // below the picture, as large as the measures are
const mx = S.m + boxW + 18, mw = cw - boxW - 18, mh = WandExport.drawWallPlan(kit, page, model, mx, top + 2, mw, 150, { focus: f.id, units });
let ty = top + mh + 22;
const went = r.elsewhere ? [[`${WandExport.ELSEWHERE}. Hier steht der neue Platz.`, 'bold']] : [];      // with a hole not measured yet, too: it is a second one all the same (GH-1)
for (const [t, font] of r.gap ? [[WandExport.say('Hier kommt das Bild hin', 'Hier hängt es'), 'bold'], [r.gap === 'size' ? 'Miss das Bild mit Rahmen und bestätige die Grösse in der App.' : f.hardware && f.hardware.type === 'poster-rail' ? WandExport.say('Die Schnur ist nicht gemessen. Miss sie in der App und mach die Karte neu.', 'Die Schnur ist nicht gemessen. Miss sie in der App, dann steht hier der Nagel.') : r.edgeFloorMm == null ? WandExport.say('Der Aufhänger ist nicht gemessen. Miss ihn in der App und mach die Karte neu.', 'Dieses Bild hat mehrere Aufhänger. Miss sie in der App, dann stehen hier die Nägel.') : `Der Aufhänger ist nicht gemessen. Unten steht, wie du die Höhe ${WandExport.say('des Lochs', 'des Nagels')} ausrechnest.${WandExport.hookInSum(model, units)}`, 'text'], ...went] : [[r.ledge ? WandExport.say('Hier kommt die Bilderleiste hin', 'Hier kommt die Leiste hin') : WandExport.say('Hier kommt das Bild hin', 'Hier hängt es'), 'bold'], [`Das Loch liegt ${len(Math.abs(d.fromFrameTopMm))} ${d.fromFrameTopMm < -0.05 && !r.ledge ? 'über' : 'unter'} der Oberkante und ${len(d.fromFrameLeftMm)} rechts ${r.ledge ? WandExport.say('vom linken Ende der Bilderleiste', 'vom linken Ende der Leiste') : WandKind.bare((WandExport.sourceOf(model).frames || []).find(q => q.id === f.id)) ? 'der linken Kante des Bildes' : 'der linken Kante des Rahmens'}.`, 'text'],
...went,
[r.ledge ? WandExport.say('Nach deinen Angaben. Vor dem Bohren an der Bilderleiste nachmessen.', 'Nach deinen Angaben. Vor dem Bohren an der Leiste nachmessen.') : r.statusId === 'measured' ? WandExport.say(`Aufhänger: ${r.hardware}, gemessen.`, `Aufhängung: ${r.hardware}, gemessen.`) : WandExport.say('Aufhänger nicht gemessen: zuerst am Rahmen nachmessen.', 'Aufhängung nicht gemessen: zuerst am Rahmen nachmessen.'), 'text'],
...(!r.ledge && model.hookMm ? [[WandExport.hookText(model, units), 'bold']] : []), ...(f.sizeAssumed ? [['Grösse nicht gemessen, nur angenommen: zuerst das Bild mit Rahmen nachmessen.', 'text']] : []), ...[WandExport.overlapNote(model, f.id)].filter(Boolean).map(t => [t, 'text']), ...[WandExport.railText(model)].filter(Boolean).map(t => [t, 'text'])]) {
for (const line of kit.wrap(t, mw, { size: 9.5, font })) { kit.text(page, line, mx, ty, { size: 9.5, font, color: /nicht gemessen/.test(t) ? '#8a5a00' : S.ink }); ty += 12.5; }
ty += 4;
}
const half = (cw - 12) / 2, my = 452;
if (r.gap && r.edgeFloorMm == null) {                                // nothing certain to say: no figure at all
const lines = kit.wrap(r.gapText, cw - 36, { size: 20, track: -0.035 });
kit.box(page, S.m, my, cw, lines.length * 25 + 34, S.yellow, 16);
lines.forEach((l, i) => kit.text(page, l, S.m + 18, my + 36 + i * 25, { size: 20, track: -0.035 }));
continue;
}
[[WandExport.sides(model).leftEdge, r.fromLeftMm], ['vom Boden', r.fromFloorMm]].forEach(([t, v], i) => {
const bx = S.m + i * (half + 12);
kit.box(page, bx, my, half, 92, i ? S.blue : S.yellow, 16);
if (v == null) WandExport.drawSum(kit, page, bx + 18, my + 48, r.edgeFloorMm, units, { size: 21, color: '#ffffff', line: 52, max: half - 36 });
else kit.text(page, len(v), bx + 18, my + 51, { size: 38, track: -0.05, color: i ? '#ffffff' : S.ink });
kit.text(page, v == null ? 'vom Boden: Aufhänger abziehen' : t, bx + 18, my + 75, { size: 11.5, color: i ? '#ffffff' : S.ink });
});
[[`Kontrolle: ${WandExport.sides(model).rightEdge}`, r.fromRightMm], [`Kontrolle: von der ${WandExport.upTo(r).word}`, WandExport.upTo(r).mm]].slice(0, r.noUp ? 1 : 2).forEach(([t, v], i) => {
const bx = S.m + i * (half + 12);
kit.box(page, bx, my + 102, half, 48, S.pale, 14);
if (v == null) { const up = WandExport.upSum(r, model); WandExport.drawSum(kit, page, bx + 18, my + 123, up.mm, units, { size: 13, ...(up.less ? { gapFirst: true } : { sign: '+' }) }); } else kit.text(page, len(v), bx + 18, my + 123, { size: 15, track: -0.03 });
kit.text(page, t, bx + 18, my + 138, { size: 9, color: S.quiet });
});
let by = my + 172;
if (WandExport.risky(r)) {                                            // one box for both: a card has room for one
const lines = [...(r.no || []).map(t => WandExport.noText(r, t, true)), ...(r.cable ? [WandExport.say(`Hier kann eine Leitung liegen (${r.cable}). Vor dem Loch mit einem Ortungsgerät prüfen.`, `Hier könnte eine Leitung liegen (${r.cable}). Vor dem Bohren mit dem Ortungsgerät prüfen.`)] : []), ...(r.flue ? [WandZones.flueText(r.flue)] : [])].flatMap(t => kit.wrap(t, cw - 32, { size: 10.5, font: 'bold' }));
kit.box(page, S.m, by - 4, cw, lines.length * 14 + 18, S.red, 12);
lines.forEach((l, i) => kit.text(page, l, S.m + 16, by + 14 + i * 14, { size: 10.5, font: 'bold' }));
by += lines.length * 14 + 28;
}
kit.text(page, 'So geht es', S.m, by + 8, { size: 13, track: -0.03 }); by += 26;
for (const t of [...(r.gap ? [/^Draht/.test(r.gapText) ? 'Draht nach oben ziehen, von der Oberkante bis zum Draht messen und die Zahl oben eintragen.' : 'Am Rahmen von der Oberkante bis zum Aufhänger messen und die Zahl oben eintragen.'] : []), WandExport.say('Beide grossen Masse an der Wand anzeichnen. Wo sie sich kreuzen, kommt das Loch hin.', 'Beide grossen Masse an der Wand anzeichnen, wo sie sich kreuzen ist das Loch.'), WandExport.fillIn() && r.noUp ? 'Mit dem Kontrollmass nachmessen.' : 'Mit den zwei Kontrollmassen nachmessen.', r.noDrill ? `${WandExport.noDrillText(r)}. Verschieb ${r.ledge ? WandExport.say('die Bilderleiste', 'die Leiste') : 'das Bild'} zuerst in der App${WandExport.say(' und mach die Karte neu', ', dann neu drucken')}.` : WandExport.say('Die Stelle mit einem Ortungsgerät prüfen, dann bohren.', 'Wand mit dem Ortungsgerät prüfen, dann bohren.')]) {
kit.box(page, S.m, by - 8.5, 10, 10, '#ffffff', 2.5, `stroke="${S.ink}" stroke-width="0.9"`); kit.text(page, t, S.m + 18, by, { size: 10 }); by += 17;
}
if (!n && model.hung) kit.text(page, kit.fit(WandExport.hungText(model).replace(/ohne (Bohrl|L)och:/, 'ohne Karte:'), cw, { size: 9 }), S.m, 129, { size: 9, color: S.quiet });
}
WandExport.sheetFooters(kit, doc.getPages(), model, units);
kit.finish();
return doc.save();
};
