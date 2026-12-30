window.WandExport = window.WandExport || {};
WandExport.INSTALL_ORDERS = ['center-out', 'left-to-right'];
WandExport.INSTALL_ORDER_LABELS = {
'center-out':    'von der Mitte nach aussen',
'left-to-right': 'von links nach rechts',
};
const _IO_TIE_MM = 50;
WandExport.installOrder = function (frames, mode = 'center-out') {
const list = [...(frames || [])];
if (!list.length) return list;
if (mode === 'left-to-right' || WandExport.fillIn()) {
return list.sort((a, b) => (a.no - b.no) || (a.xMm - b.xMm) || (a.yMm - b.yMm));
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
function _ioPointLabel(dp, frame, count, idx) {
if (count === 1) return Math.abs(dp.xMm - frame.widthMm / 2) < 0.5 ? 'Mitte' : WandExport.say('Loch', 'Punkt');
if (count === 2) return idx === 0 ? 'links' : 'rechts';
return WandExport.say(`Loch ${idx + 1}`, `Punkt ${idx + 1}`);
}
function _ioHardwareLabel(f) {
const t = f.hardware && f.hardware.type;
if (f.hardware && f.hardware.status === 'glued') return 'geklebt';
if (!t) return WandExport.say('unbekannt', 'Standardwert');
return window.WandHardware ? WandHardware.SHORT_LABELS[t] : t;
}
function _ioStatusLabel(f) {
const st = (f.hardware && f.hardware.status) || 'measured';
return window.WandHardware ? WandHardware.STATUS_LABELS[st] : st;
}
WandExport.buildDrillRows = function (model, opts = {}) {
if (!model || !Array.isArray(model.frames)) return [];
const wallW = model.wall.widthMm, wallH = model.wall.heightMm;
const datums = Array.isArray(model.datums) ? model.datums : [];
const fromDatums = (xMm, yMm) => datums.length
? { datumsMm: datums.map(d => WandDatums.measure(d.orientation, d.positionMm, xMm, yMm)) } : {};
const wall = { width: wallW / 10, height: wallH / 10 };
const zones = (Array.isArray(model.zones) ? model.zones : []).map(z => ({ id: z.id, kind: z.kind, label: z.label, clearanceCm: (z.clearanceMm || 0) / 10, cables: z.cables, furniture: z.furniture, niche: z.niche,
x: z.xMm / 10, y: z.yMm / 10, width: z.widthMm / 10, height: z.heightMm / 10, ...(z.orYMm === undefined ? {} : { orY: z.orYMm / 10 }) }));
const flue = (xMm, yMm) => { const z = window.WandZones && WandZones.nearFlue(zones, wall, xMm / 10, yMm / 10, WandZones.HOLE_TOL_CM); return z ? { flue: z.label } : {}; };
const no = (xMm, yMm, own, pic, guess) => {
const p = { x: xMm / 10, y: yMm / 10 }, size = pic && { width: pic.widthMm / 10, height: pic.heightMm / 10 }, box = pic ? { x: pic.xMm / 10, y: pic.yMm / 10, ...(own ? { width: 0, height: 0, ledge: size } : size), guess } : { ...p, width: 0, height: 0 };
const hits = window.WandZones ? WandZones.findIssues({ zones, frames: [{ id: own, name: '', ...box, drillPoints: [p] }], holes: true }).drillHits : [];
return hits.length ? { no: hits.map(h => WandZones.holeAt(h.at, zones.find(z => z.id === h.zoneId).label)) } : {};
};
const cable = (xMm, yMm, own, pic, guess) => ({ ...no(xMm, yMm, own, pic, guess), ...wire(xMm, yMm), ...flue(xMm, yMm) });
const r0 = model.room, lanes = opts.country && window.WandSafety ? [...WandSafety.lanes(zones, wall, opts.country, r0 ? { left: !!r0.left, right: !!r0.right } : undefined), ...(r0 ? WandExport.safetyLanes(model, opts.country).filter(l => l.wallId) : [])].filter(l => l.reason !== 'flue') : [];
const wire = (xMm, yMm) => {
if (!window.WandZones) return {};
const x = xMm / 10, y = yMm / 10, tol = WandZones.HOLE_TOL_CM, own = zones.filter(z => WandZones.nearCable([z], wall, x, y, tol)), said = new Set(own.map(z => z.id));
const inside = lanes.filter(l => x > l.x + tol && x < l.x + l.width - tol && y > l.y + tol && y < l.y + l.height - tol), once = k => !said.has(k) && said.add(k);
const more = inside.filter(l => l.reason === 'cable' && once(l.wallId ? `${l.wallId} ${l.zoneId}` : l.zoneId)), all = own.length || more.length ? [...own.map(z => z.label), ...more.map(l => l.why)] : inside.slice(0, 1).map(l => l.why);
const cables = [...new Set(all)];
return cables.length ? { cable: cables.join(', '), cables } : {};
};
const rows = [];
if (opts.ledges) for (const l of model.ledges || []) l.drillPoints.forEach((dp, k) => rows.push({
step: 'L', frameId: l.id, frameName: l.label, point: `Schraube ${k + 1}`, edgeOnly: false, ledge: true, hole: k, ...(l.noDrill ? { noDrill: true } : {}), ...(l.elsewhere ? { elsewhere: true } : {}), hardware: WandExport.say('Bilderleiste', 'Leiste'), status: 'eingetragen', statusId: 'measured',
fromLeftMm: dp.fromLeftWallMm, fromRightMm: dp.fromRightWallMm, fromTopMm: dp.fromTopWallMm, fromFloorMm: dp.fromFloorMm,
...fromDatums(dp.fromLeftWallMm, dp.fromTopWallMm), ...cable(dp.fromLeftWallMm, dp.fromTopWallMm, l.id, l) }));
WandExport.installOrder(model.frames, opts.order).forEach((f, i) => {
const base = { step: f.no || i + 1, frameId: f.id, frameName: f.name,
hardware: _ioHardwareLabel(f), status: _ioStatusLabel(f),
statusId: (f.hardware && f.hardware.status) || 'measured', ...(f.noDrill ? { noDrill: true } : {}), ...(f.elsewhere ? { elsewhere: true } : {}) };
const dps = [...(f.drillPoints || [])].sort((a, b) => a.absXMm - b.absXMm);
if (f.hangs) { rows.push({ ...base, hangs: true, hardware: '', status: 'hängt schon, kein Loch nötig', point: '', edgeOnly: true, fromLeftMm: null, fromRightMm: null, fromTopMm: null, fromFloorMm: null, ...(datums.length ? { datumsMm: datums.map(() => null) } : {}) }); return; }
if (WandExport.fillIn() && WandExport.nailGap(f)) { rows.push({ ...base, ..._ioGap(f, dps, wallW, wallH, (x, y) => cable(x, y, undefined, f, true), model.hookMm || 0), ...(datums.length ? { datumsMm: datums.map(() => null) } : {}) }); return; }
if (!dps.length && f.standsOn) {
const y = f.yMm + f.heightMm;
rows.push({ ...base, point: 'Ecke unten links', edgeOnly: true,
fromLeftMm: f.xMm, fromRightMm: wallW - f.xMm, fromTopMm: y, fromFloorMm: wallH - y, ...fromDatums(f.xMm, y) });
return;
}
if (!dps.length && (f.shape === 'circle' || f.shape === 'oval') && WandExport.slopeAt(model, f.xMm) - f.yMm > 0.5) {
const x = f.xMm + f.widthMm / 2;
rows.push({ ...base, point: 'Oberkante in der Mitte', edgeOnly: true, fromLeftMm: x, fromRightMm: wallW - x, fromTopMm: f.yMm, fromFloorMm: wallH - f.yMm, ...fromDatums(x, f.yMm) });
return;
}
if (base.statusId === 'glued') {
for (const [point, x] of [['Ecke oben links', f.xMm], ['Ecke oben rechts', f.xMm + f.widthMm]]) rows.push({ ...base, point, edgeOnly: true, fromLeftMm: x, fromRightMm: wallW - x, fromTopMm: f.yMm, fromFloorMm: wallH - f.yMm, ...fromDatums(x, f.yMm) });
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
...fromDatums(dp.fromLeftWallMm, dp.fromTopWallMm), ...cable(dp.fromLeftWallMm, dp.fromTopWallMm, undefined, f, !!WandExport.nailGap(f)), ...(WandExport.fillIn() ? { dropMm: WandExport.hangerMm(dp) } : {}) });
});
});
for (const r of rows) {
const cut = r.fromLeftMm == null ? 0 : WandExport.slopeAt(model, r.fromLeftMm);
if (r.fromLeftMm != null && !WandExport.slopeSure(model, r.fromLeftMm)) { r.noUp = true; continue; }
if (cut && r.fromTopMm != null) r.fromCeilingMm = r.fromTopMm - cut;
if (cut && r.edgeTopMm != null) r.edgeCeilingMm = r.edgeTopMm - cut;
}
return rows;
};
WandExport.slopeAt = function (model, xMm) {
const cm = window.WandShape ? WandShape.ceilingY(WandExport.sourceOf(model).wall, xMm / 10) : 0;
return cm > 0.05 ? cm * 10 : 0;
};
WandExport.slopeSure = (model, xMm) => !window.WandShape || !WandShape.ceilingUnsure(WandExport.sourceOf(model).wall, xMm / 10);
WandExport.upSum = (r, model) => { const mm = WandExport.upTo(r).edgeMm, less = !!(model && model.hookMm) && mm < 0; return { mm: less ? -mm : mm, less }; };
WandExport.upTo = r => (r.noUp ? { word: 'Schräge', mm: null, edgeMm: null } : r.fromCeilingMm != null || r.edgeCeilingMm != null ? { word: 'Schräge', mm: r.fromCeilingMm ?? null, edgeMm: r.edgeCeilingMm ?? null } : { word: 'Decke', mm: r.fromTopMm, edgeMm: r.edgeTopMm });
const _ioUp = (r, units) => (r.noUp ? '' : `, ${WandExport.upTo(r).word} ${_ioLen(WandExport.upTo(r).mm, units)}`);
WandExport.anySlope = rows => rows.some(r => WandExport.upTo(r).word !== 'Decke');
function _ioGap(f, dps, wallW, wallH, cable, hook = 0) {
const gap = WandExport.nailGap(f), rail = f.hardware && f.hardware.type === 'poster-rail', sum = gap === 'hanger' && !rail && dps.length === 1 && Math.abs(dps[0].xMm - f.widthMm / 2) < 0.5, x = f.xMm + f.widthMm / 2, wire = f.hardware && f.hardware.type === 'wire';
return { gap, point: sum ? 'Mitte' : '', edgeOnly: false, fromLeftMm: sum ? x : null, fromRightMm: sum ? wallW - x : null, fromTopMm: null, fromFloorMm: null,
edgeFloorMm: sum ? wallH - f.yMm + hook : null, edgeTopMm: sum ? f.yMm - hook : null, ...(sum ? _ioAssumed(cable(x, dps[0].absYMm), wire) : {}),
gapText: gap === 'size' ? WandExport.say('Die Grösse ist nur angenommen. Bestätige sie zuerst in der App.', 'Grösse ist nur angenommen. Zuerst in der App bestätigen, dann neu drucken.')
: rail ? WandExport.say('Miss die Schnur zuerst in der App.', 'Die Schnur zuerst in der App messen, dann neu drucken.') : !sum ? WandExport.say('Miss den Aufhänger zuerst in der App.', 'Die Aufhänger zuerst in der App messen, dann neu drucken.') : wire ? 'Draht messen und hier abziehen' : 'Aufhänger messen und hier abziehen' };
}
const _ioAssumed = (marks, wire) => (marks.no ? { ...marks, no: marks.no.map(t => t.replace(/^vielleicht /, '')), noFirst: wire ? 'Zuerst den Draht messen.' : 'Zuerst den Aufhänger messen.' } : marks);
WandExport.noText = (r, t, stop) => (r.noFirst ? `${WandExport.say(`Das Loch kann ${t} liegen.`, `Das Loch könnte ${t} liegen.`)} ${r.noFirst}` : `Das Loch liegt ${t}.${stop ? ' Dort nicht bohren.' : ''}`);
WandExport.risky = r => !!(r.no || r.cable || r.flue);
WandExport.riskLabel = r => (r.no ? r.noFirst || 'Hier darf kein Loch sein' : r.cable && r.flue ? 'Leitung und Kaminzug möglich: zuerst klären' : r.cable ? 'Leitung möglich: zuerst prüfen' : r.flue ? 'Kaminzug möglich: zuerst klären' : '');
WandExport.risks = function (rows) {
const out = new Map();
for (const r of rows) if (WandExport.risky(r)) { const k = r.ledge ? `${r.frameId}:${r.hole}` : r.frameId, was = out.get(k) || {}, cables = [...new Set([...(was.cables || []), ...(r.cables || [])])]; out.set(k, { frameId: r.frameId, ...(r.no || was.no ? { no: [...new Set([...(was.no || []), ...(r.no || [])])] } : {}), ...(r.noFirst ? { noFirst: r.noFirst } : {}), ...(cables.length ? { cable: cables.join(', '), cables } : {}), flue: r.flue || was.flue }); }
return out;
};
WandExport.riskNotes = function (rows) {
const cables = [...new Set(rows.flatMap(r => r.cables || []))], flues = [...new Set(rows.filter(r => r.flue).map(r => r.flue))];
const said = r => (r.no || []).map(t => WandExport.noText(r, t, true));
const stops = [...new Set(rows.flatMap(said))].map(t => `! bei ${[...new Set(rows.filter(r => said(r).includes(t)).map(r => r.frameName))].join(', ')}: ${t}`);
const moved = WandExport.elsewhereText([...new Set(rows.filter(r => r.elsewhere).map(r => r.frameName))]);
return [...(moved ? [moved] : []), ...stops, ...(cables.length ? [WandExport.say(`! = Hier kann eine Leitung liegen (${cables.join(', ')}): vor dem Loch mit einem Ortungsgerät prüfen.`, `! = Hier könnte eine Leitung liegen (${cables.join(', ')}): vor dem Bohren mit dem Ortungsgerät prüfen.`)] : []),
...flues.map(l => `! bei ${[...new Set(rows.filter(r => r.flue === l).map(r => r.frameName))].join(', ')}: ${WandZones.flueText(l)}`)];
};
WandExport.linesTitle = lines => WandExport.say(lines.length === 1 ? 'Ab der Bezugslinie' : 'Ab den Bezugslinien', 'Ab den Bezugslinien');
WandExport.drawSum = function (kit, page, x, y, mm, units, { size = 12, color = WandExport.SHEET.ink, sign = '−', line = size * 2.9, max = Infinity, gapFirst = false } = {}) {
const bold = { size, font: 'bold' }, all = kit.width(`${_ioLen(mm, units)} ${sign}`, bold) + kit.width('=', bold) + size * 1.05 + line * 2;
if (all > max) { size *= max / all; line *= max / all; }
const o = { size, color, font: 'bold' }, rule = at => kit.box(page, at, y + 2.5, line, Math.max(0.7, size / 18), color);
let at = x;
if (gapFirst) { rule(at); at += line + size * 0.35; at += kit.text(page, `${sign} ${_ioLen(mm, units)}`, at, y, o) + size * 0.35; }
else { at += kit.text(page, `${_ioLen(mm, units)} ${sign}`, x, y, o) + size * 0.35; rule(at); at += line + size * 0.35; }
at += kit.text(page, '=', at, y, o) + size * 0.35;
rule(at);
return at + line - x;
};
function _ioLen(mm, units) {
if (mm == null) return '';                                           // unknown is never 0.0
return units === 'imperial' ? WandUnits.feetInches(mm / 10).replace(/′/g, "'").replace(/″/g, '"').replace(/−/g, '-') : (mm / 10).toFixed(1);
}
function _ioWith(mm, units) { return mm == null ? '' : units === 'imperial' ? _ioLen(mm, units) : `${_ioLen(mm, units)} cm`; }
function _ioNum(mm, units) { return mm == null ? '' : units === 'imperial' ? (mm / 25.4).toFixed(2) : (mm / 10).toFixed(1); }
WandExport.drillTableCsv = function (model, opts = {}) {
const units = opts.units === 'imperial' ? 'imperial' : 'metric';
const u = units === 'imperial' ? 'in' : 'cm';                         // a table file: plain numbers, the unit in the head
const num = mm => _ioNum(mm, units).replace('.', ',');
const rows = WandExport.buildDrillRows(model, { ...opts, ledges: true }), wide = WandExport.widthText(model, units), hook = r => (r.ledge || (r.edgeOnly && !r.gap) || r.hangs ? '' : WandExport.hookText(model, units).replace(/\.$/, '')), warn = rows.some(r => WandExport.risky(r) || r.noDrill || r.elsewhere || hook(r) || wide), sloped = WandExport.anySlope(rows);
const head = [WandExport.say('Nr.', 'Schritt'), 'Bild', WandExport.say('Loch', 'Punkt'), `${WandExport.sides(model).leftHead}${u ? ` (${u})` : ''}`, `${WandExport.sides(model).rightHead}${u ? ` (${u})` : ''}`, `ab Decke${sloped ? ' oder Schräge' : ''}${u ? ` (${u})` : ''}`,
`ab Boden${u ? ` (${u})` : ''}`, WandExport.say('Aufhänger', 'Aufhängung'), 'Status'];
const datums = Array.isArray(model.datums) ? model.datums : [];
for (const d of datums) head.push(WandDatums.columnLabel(d, u));
if (warn) head.push('Hinweis');
const lines = [head.map(WandWorks.csvCell).join(';')];
for (const r of rows) {
lines.push([r.step, r.frameName, r.point, num(r.fromLeftMm), num(r.fromRightMm), num(WandExport.upTo(r).mm),
num(r.fromFloorMm), r.hardware, r.gap ? `${r.gapText}${r.edgeFloorMm == null ? '' : `: Oberkante${model.hookMm ? ' plus Bilderhaken' : ''} ${num(r.edgeFloorMm)} ab Boden`}` : r.status, ...(r.datumsMm || []).map(num),
...(warn ? [[WandExport.noDrillText(r), r.elsewhere ? 'hängt schon, im Plan an einer anderen Stelle' : '', ...(r.no || []).map(t => (r.noFirst ? `Loch vielleicht ${t}` : `Loch ${t}`)), r.cable ? `Leitung möglich (${r.cable})` : '', r.flue ? `Kaminzug möglich (${r.flue}), vor dem Bohren klären` : '', hook(r), wide].filter(Boolean).join(', ')] : [])].map(WandWorks.csvCell).join(';'));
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
WandExport.madeText = model => (window.WandStuds ? WandStuds.sheetText(WandExport.sourceOf(model)) : '');
WandExport.appendInstallSheetPages = async function (pdfDoc, model, opts = {}) {
const rows = WandExport.buildDrillRows(model, { ...opts, ledges: true });
if (!rows.length) return 0;
const kit = opts.kit || await WandExport.typeKit(pdfDoc), S = WandExport.SHEET, cw = S.w - 2 * S.m, end = S.h - 44, home = WandExport.fillIn(), title = home ? 'Masse und *Löcher*' : 'Masse und *Bohrpunkte*';
const units = opts.units === 'imperial' ? 'imperial' : 'metric', u = units === 'imperial' ? '' : 'cm';
const { mmToPt } = WandExport, plan = model.plan || { kind: 'drill', title: 'Bohrplan' };
let pages = 0, page, y;
const newPage = async first => {
page = await WandExport.sheetPage(pdfDoc, kit, first ? title : `${title}, weiter`); pages++;
y = 116;
};
await newPage(true);
const sub = [model.variant ? model.variant.name : '', home ? '' : plan.title, home ? 'Nummern wie in der App' : 'Reihenfolge ' + (WandExport.INSTALL_ORDER_LABELS[opts.order] || WandExport.INSTALL_ORDER_LABELS['center-out']), `Masse in ${u || 'Fuss und Zoll'} ${WandExport.say('ab Rand der Wand', 'ab Wandkante')}, ${WandExport.anySlope(rows) ? 'Decke, Schräge' : 'Decke'} und Boden`].filter(Boolean).join('  ·  ');
const small = u ? 9 : Math.max(7.5, Math.min(9, 9 * cw / kit.width(sub, { size: 9 })));      // "Fuss und Zoll" is longer than a unit: under a slope the line is set a little smaller before it is cut
kit.text(page, kit.fit(sub, cw, { size: small }), S.m, y, { size: small, color: home || plan.kind === 'drill' ? S.quiet : S.alarm });
y += 14;
kit.box(page, S.m, y, cw, 250, S.pale, 16);
const studs = home && WandExport.studsOf(model).length > 0;
const ph = WandExport.drawWallPlan(kit, page, model, S.m + 26, y + 26, cw - 46, 206, { rows, units, studs, lanes: rows.some(r => r.cable || r.flue) && window.WandSafety && opts.country
? WandExport.safetyLanes(model, opts.country).filter(l => rows.some(r => l.reason === 'flue' ? r.flue && l.why.endsWith(` über „${r.flue}“`) : (r.cables || []).some(c => c === l.why || l.why.includes(` bei „${c}“`)))) : [] });
kit.text(page, `${_ioLen(model.wall.widthMm, units)} × ${_ioWith(model.wall.heightMm, units)}`, S.m + cw / 2, y + 18, { size: 8.5, font: 'bold', align: 'center' });
y += Math.max(250, ph) + 20;
const rowH = 17;                                                       // also of the table of datum lines below
if (home) {
const at = units === 'imperial' ? { name: 26, left: 118, floor: 208, note: 322, sum: 110 } : { name: 26, left: 136, floor: 206, note: 322, sum: 115 };      // sum: how long one with two gaps may be, it ends before the yellow field
const head = () => {
for (const [x, t] of [[0, 'Nr.'], [at.name, 'Bild'], [at.left, `${WandExport.sides(model).leftHead}${u ? ` (${u})` : ''}`], [at.floor, `ab Boden${u ? ` (${u})` : ''}`], ...(studs ? [[at.note, 'Befestigung']] : [])]) kit.text(page, t, S.m + x, y, { size: 8.5, color: S.quiet });
y += 6; kit.box(page, S.m, y, cw, 1.1, S.ink);
};
head();
for (const r of rows) {
const fix = WandExport.rowFixing(r, model), fixLines = fix ? kit.wrap(fix.text, S.w - 2 * S.m - at.note - 12, { size: 8 }).slice(0, 2) : [], H0 = fix ? 46 + fixLines.length * 10 : 34, H = H0 + (r.noDrill ? 15 : 0);
if (y + H > end) { await newPage(false); y += 6; head(); }
const b = y + 21, more = rows.filter(q => q.frameId === r.frameId).length > 1, big = { size: 17, track: -0.03, font: 'bold' };
kit.box(page, S.m, y + 8.5, 17, 17, S.ink, 8.5); kit.text(page, r.step, S.m + 8.5, y + 20.6, { size: 9.5, font: 'bold', color: '#ffffff', align: 'center' });
const yellow = r.gap === 'size' || (r.gap && r.edgeFloorMm == null) ? at.left - 6 : r.gap ? at.note : null;
if (yellow != null) kit.box(page, S.m + yellow, y + 1, cw - yellow, H - 1, S.yellow, 0, 'opacity="0.34"');
const nameW = at.left - at.name - (WandExport.risky(r) ? 24 : 10), w = kit.text(page, kit.fit(r.frameName, nameW, { size: 9.5 }), S.m + at.name, more ? b - 5 : b, { size: 9.5 });
if (more) kit.text(page, kit.fit(r.point, nameW, { size: 8 }), S.m + at.name, b + 7, { size: 8, color: S.quiet });
if (WandExport.risky(r)) { kit.box(page, S.m + at.name + w + 5, y + 11, 11, 11, S.alarm, 5.5); kit.text(page, '!', S.m + at.name + w + 10.5, y + 19.7, { size: 8.5, font: 'bold', color: '#ffffff', align: 'center' }); }
if (r.fromLeftMm != null) { const t = _ioLen(r.fromLeftMm, units); kit.text(page, t, S.m + at.left, b + 2, { ...big, size: Math.min(17, 17 * (at.floor - at.left - 9) / kit.width(t, big)) }); }      // never up to the next figure
if (r.fromFloorMm != null) kit.text(page, _ioLen(r.fromFloorMm, units), S.m + at.floor, b + 2, big);
else if (r.edgeFloorMm != null) WandExport.drawSum(kit, page, S.m + at.floor, b, r.edgeFloorMm, units, { size: 10.5, max: at.sum });
const nx = S.m + (yellow ?? at.note) + 8, nw = S.w - S.m - nx - 4;
const note = r.hangs ? 'Hängt schon, kein Loch nötig' : r.gap ? r.gapText : r.ledge ? 'Schraube der Bilderleiste' : r.edgeOnly ? (r.statusId === 'standing' ? 'Steht auf der Bilderleiste: Ecke unten links' : `Ohne Aufhänger: ${r.point}`) : r.dropMm < 0 ? `Schnur ${_ioLen(-r.dropMm, units).replace(/\.0$/, '')}${u && ` ${u}`} über der Oberkante` : `Aufhänger ${_ioLen(r.dropMm, units).replace(/\.0$/, '')}${u && ` ${u}`} unter der Oberkante`;
const whole = (t, ty, size, color) => kit.text(page, t, nx, ty, { size: Math.min(size, size * nw / kit.width(t, { size })), color });
if (fix) {
let fy = y + 13;
kit.text(page, kit.fit(fix.title, nw, { size: 9, font: 'bold' }), nx, fy, { size: 9, font: 'bold', color: fix.title === 'Nur Gipskarton' || /nur berechnet|Knapp/.test(fix.title) ? '#8a5a00' : S.ink });
for (const l of fixLines) { fy += 10; kit.text(page, l, nx, fy, { size: 8, color: S.quiet }); }
whole(note, fy + 12, 8, S.quiet);
whole(`Kontrolle: ${WandExport.sides(model).right} ${_ioLen(r.fromRightMm, units)}${_ioUp(r, units)}`, fy + 22, 8, S.quiet);
} else {
whole(note, r.gap || r.hangs ? b : b - 5, 9, r.hangs ? S.quiet : S.ink);
if (!r.gap && !r.hangs) whole(`Kontrolle: ${WandExport.sides(model).right} ${_ioLen(r.fromRightMm, units)}${_ioUp(r, units)}`, b + 7, 8, S.quiet);
}
if (r.noDrill) WandExport.drawNoDrill(kit, page, nx, y + H0 - 2);      // below its measures: a line of its own
y += H; kit.box(page, S.m, y, cw, 0.5, S.line);
}
} else {
const sloped = WandExport.anySlope(rows);                               // the longer word needs a little of the room before it
const cols = [[0, 'Nr'], [24, 'Bild'], [150, WandExport.say('Loch', 'Punkt')], [sloped ? 246 : 252, 'links', 1], [sloped ? 291 : 302, 'rechts', 1], [352, sloped ? 'Decke/Schräge' : 'Decke', 1], [402, 'Boden', 1], [416, 'Aufhängung']];
const tableHeader = () => {
for (const [x, h, right] of cols) kit.text(page, h, S.m + x, y, { size: 8, color: S.quiet, align: right ? 'right' : 'left' });
y += 6; kit.box(page, S.m, y, cw, 0.9, S.ink);
};
tableHeader();
for (const r of rows) {
const h = rowH + (r.noDrill ? 14 : 0);
if (y + h > end) { await newPage(false); y += 6; tableHeader(); }
const b = y + 11.8, est = r.statusId !== 'measured' && !r.edgeOnly, o = { size: 9.5 };
kit.text(page, r.step, S.m, b, { ...o, font: 'bold' });
kit.text(page, kit.fit(r.frameName, 120, { size: 9.5, font: 'bold' }), S.m + 24, b, { ...o, font: 'bold' });
const w = kit.text(page, r.point + (est ? ' ~' : ''), S.m + 150, b, o);
if (WandExport.risky(r)) { kit.box(page, S.m + 155 + w, y + 3, 11, 11, S.alarm, 5.5); kit.text(page, '!', S.m + 160.5 + w, y + 11.7, { size: 8.5, font: 'bold', color: '#ffffff', align: 'center' }); }
if (r.hangs) { kit.text(page, 'Hängt schon, kein Loch nötig', S.m + 150, b, { ...o, color: S.quiet }); y += rowH; kit.box(page, S.m, y, cw, 0.5, S.line); continue; }
[r.fromLeftMm, r.fromRightMm, WandExport.upTo(r).mm, r.fromFloorMm].forEach((v, i) => kit.text(page, _ioLen(v, units), S.m + cols[3 + i][0], b, { ...o, align: 'right' }));
kit.text(page, kit.fit(r.statusId === 'measured' ? r.hardware : r.status, cw - 416, { size: 8 }), S.m + 416, b, { size: 8, color: r.statusId === 'measured' || r.statusId === 'standing' ? S.quiet : '#8a5a00' });
if (r.noDrill) WandExport.drawNoDrill(kit, page, S.m + 150, y + 16.5);
y += h; kit.box(page, S.m, y, cw, 0.5, S.line);
}
}
const notes = window.WandLedge ? WandLedge.notes(model, mm => `${_ioWith(mm, units)}`).map(t => [t, S.ink, 'bold']) : [];
const stop = WandExport.noDrillNote(WandExport.noDrillNames(model), WandExport.allFramed(model, Math.min((cw - 46) / model.wall.widthMm, 206 / model.wall.heightMm))); if (stop) notes.push([stop, S.ink, 'bold']);
const hook = WandExport.hookText(model, units); if (hook) notes.push([hook, S.ink, 'bold']);
const over = WandExport.overlapNote(model); if (over) notes.push([over, S.ink, 'bold']);
const cords = WandExport.railText(model); if (cords) notes.push([cords, S.ink, 'text']);
if (model.hung) notes.push([WandExport.hungText(model) + (model.frames.some(f => f.hangs) ? WandExport.say(' Was schon hängt, ist im Plan grau.', ' Bilder, die schon hängen, sind im Plan grau.') : ''), S.ink, 'text']);
if (studs) notes.push([WandBrand.studio() ? 'Grüne Streifen sind die Ständer hinter der Platte. Durchgezogen: an der Wand gefunden. Gestrichelt: nur berechnet, dort nicht ohne Nachsuchen bohren.' : 'Blaue Streifen sind die Ständer hinter der Platte. Durchgezogen: an der Wand gefunden. Gestrichelt: nur berechnet, dort nicht ohne Nachsuchen bohren.', S.ink, 'text']);
for (const t of WandExport.riskNotes(rows)) notes.push([t, S.alarm, 'bold']);
const sums = rows.filter(r => r.gap && r.edgeFloorMm != null), wires = sums.filter(r => /^Draht/.test(r.gapText)), plain = sums.filter(r => !wires.includes(r)), list = q => q.map(r => r.frameName).join(', ');
if (plain.length) notes.push([`${list(plain)}: Miss am Rahmen von der Oberkante bis zum Aufhänger. Schreib die Zahl hin und zieh sie ab, das Ergebnis ist die Höhe ${WandExport.say('des Lochs', 'des Nagels')}.${WandExport.hookInSum(model, units)}`, S.ink, 'text']);
if (wires.length) notes.push([`${list(wires)}: Zieh den Draht nach oben, so wie er hängt, und miss von der Oberkante bis zum Draht. Schreib die Zahl hin und zieh sie ab.${WandExport.hookInSum(model, units)}`, S.ink, 'text']);
if (!home && rows.some(r => r.statusId !== 'measured' && !r.edgeOnly)) notes.push(['~ = Aufhängung nicht gemessen oder geschätzt: vor dem Bohren am Rahmen nachmessen.', '#8a5a00', 'text']);
const assumed = model.frames.filter(f => f.sizeAssumed);
if (!home && assumed.length) notes.push([`Grösse nur angenommen, nicht bestätigt: ${assumed.map(f => f.name).join(', ')}. Vor dem Bohren mit Rahmen nachmessen.`, '#8a5a00', 'bold']);
y += 4;
for (const [t, color, font] of notes) for (const line of kit.wrap(t, cw, { size: 8.5, font })) { if (y + 12 > end) await newPage(false); y += 12; kit.text(page, line, S.m, y, { size: 8.5, color, font }); }
const datums = Array.isArray(model.datums) && !opts.datumsDone ? model.datums : [];
if (datums.length) {
if (y + 80 > end) await newPage(false);
y += 28;
kit.text(page, WandExport.linesTitle(datums), S.m, y, { size: 15, track: -0.035 }); kit.text(page, '+ über oder rechts der Linie, - darunter oder links', S.m + 150, y, { size: 8.5, color: S.quiet });
y += 18;
const step = Math.min(110, (cw - 230) / datums.length), right = i => S.m + 230 + step * (i + 1);
const dHeader = () => {
kit.text(page, WandExport.say('Nr.', 'Nr'), S.m, y, { size: 8, color: S.quiet }); kit.text(page, 'Bild', S.m + 24, y, { size: 8, color: S.quiet }); kit.text(page, WandExport.say('Loch', 'Punkt'), S.m + 150, y, { size: 8, color: S.quiet });
datums.forEach((d, i) => kit.text(page, kit.fit(WandDatums.columnLabel(d, u), step - 6, { size: 8 }), right(i), y, { size: 8, color: S.quiet, align: 'right' }));
y += 6; kit.box(page, S.m, y, cw, 0.9, S.ink);
};
dHeader();
for (const r of rows) {
const h = rowH + (r.noDrill ? 14 : 0);
if (y + h > end) { await newPage(false); y += 6; dHeader(); }
const b = y + 11.8, signed = mm => { const t = _ioLen(mm, units); return mm > 0.05 ? '+' + t : t; };
kit.text(page, r.step, S.m, b, { size: 9.5, font: 'bold' }); kit.text(page, kit.fit(r.frameName, 120, { size: 9.5, font: 'bold' }), S.m + 24, b, { size: 9.5, font: 'bold' }); kit.text(page, r.hangs ? 'Hängt schon, kein Loch nötig' : r.point, S.m + 150, b, { size: 9.5, ...(r.hangs ? { color: S.quiet } : {}) });
(r.datumsMm || []).forEach((v, i) => kit.text(page, signed(v), right(i), b, { size: 9.5, align: 'right' }));
if (r.noDrill) WandExport.drawNoDrill(kit, page, S.m + 150, y + 16.5);
y += h; kit.box(page, S.m, y, cw, 0.5, S.line);
}
}
if (home) {                                                            // nothing on these pages is 1:1, so no bars to check
const text = kit.wrap([...(studs ? ['Leitungen laufen oft neben den Ständern.'] : []), ...WandExport.DRILL_DISCLAIMER.slice(0, 2), WandExport.madeText(model), ...WandExport.DRILL_DISCLAIMER.slice(2, -1)].filter(Boolean).join(' '), cw - 32, { size: 9 }), h = text.length * 12 + 20;
if (y + 18 + h > end) await newPage(false); else y += 18;
kit.box(page, S.m, y, cw, h, S.ink, 12);
text.forEach((l, i) => kit.text(page, l, S.m + 16, y + 18 + i * 12, { size: 9, color: '#ffffff' }));
if (!opts.kit) kit.finish();
return pages;
}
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
