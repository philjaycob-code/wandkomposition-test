window.WandExport = window.WandExport || {};
const EDGE_TOO_CLOSE_MM      = 20;  // drill < 20 mm from a WALL edge is risky
const TILE_EDGE_TOO_CLOSE_MM = 15;  // drill < 15 mm from an A4-TILE edge is risky
const A4_TILE_INFO_AT   = 12;   // >12 tiled pages — info
const A4_TILE_WARN_AT   = 24;   // >24 tiled pages — warning
const COMP_VERY_SMALL_MM = 50;  // composition <50×50 mm — likely a unit mistake
WandExport.runPreflight = function (model, options) {
options = options || {};
const issues = [];
if (!model || !model.frames || (model.frames.length === 0 && !(model.ledges || []).length)) {      // a ledge alone: on a wall with a gallery rail
issues.push({
severity: 'critical',
type: 'no-frames',
message: 'Keine Rahmen vorhanden. Bitte mindestens einen Rahmen anlegen.',
});
return _finalize(issues);
}
const len = cm => (window.WandUnits && WandUnits.isImperial() ? WandUnits.screenLength(cm) : `${cm.toFixed(1)} cm`);
const wall = model.wall || {};
const wallW = wall.widthMm;
const wallH = wall.heightMm;
const beyond = right => (short(right) ? { measured: wallW / 10 } : {});
const short = right => (wall.plannedMm > wallW && right > wallW && right <= wall.plannedMm + 0.5 ? `, sie ist mit ${len(wallW / 10)} gemessen` : '');
if (!Number.isFinite(wallW) || wallW <= 0 ||
!Number.isFinite(wallH) || wallH <= 0) {
issues.push({
severity: 'critical',
type: 'wall-invalid',
message: `Wandgrösse ungültig (${wallW} × ${wallH} mm).`,
});
return _finalize(issues);
}
if (model.room && model.checks) for (const c of model.checks.implicit) {
if (c.check === 'corner-pictures' || c.check === 'corner-furniture') for (const f of c.failures) issues.push({ severity: c.check === 'corner-pictures' ? 'warning' : 'info', type: c.check, message: f.message });
}
for (const f of model.frames) {
const fEndX = f.xMm + f.widthMm;
const fEndY = f.yMm + f.heightMm;
const fullyOutside =
fEndX <= 0 || f.xMm >= wallW ||
fEndY <= 0 || f.yMm >= wallH;
const partlyOutside =
f.xMm < 0 || f.yMm < 0 || fEndX > wallW || fEndY > wallH;
if (fullyOutside) {
issues.push({
severity: 'critical',
type: 'frame-outside-wall',
...beyond(fEndX),
message: `"${f.name}" liegt komplett ausserhalb der Wand${short(fEndX)}.`,
frameId: f.id,
frameName: f.name,
actionLabel: 'Rahmen verschieben',
});
} else if (partlyOutside) {
issues.push({
severity: 'warning',
type: 'frame-partly-outside-wall',
...beyond(fEndX),
message: `"${f.name}" ragt über den Wandrand hinaus${short(fEndX) && `. Die Wand ist mit ${len(wallW / 10)} gemessen`}.`,
frameId: f.id,
frameName: f.name,
actionLabel: 'Rahmen anpassen',
});
}
const onRail = !!(window.WandRail && WandRail.isRail(WandExport.sourceOf(model)));
for (const dp of WandExport.shownHoles(f)) {                        // Zuhause: an assumed hole is no finding
const x = dp.absXMm;
const y = dp.absYMm;
const hanger = y + (model.hookMm || 0);                            // the point is the nail; with a picture hook the picture hangs lower
const outside = onRail || !window.WandShape ? x < 0 || x > wallW || y < 0 || y > wallH : !WandShape.onWall(x / 10, y / 10, { width: wallW / 10, height: wallH / 10 });
if (outside) {
issues.push({
severity: 'critical',
type: 'drill-point-outside-wall', ...beyond(x),
message: Math.abs(y) <= 0.5 && hanger > 0.5 && model.hookMm && x >= 0 && x <= wallW ? `"${f.name}": Mit dem Bilderhaken liegt das Loch genau auf der Kante zur Decke. Häng das Bild tiefer.`
: y < 0 && hanger >= 0 && model.hookMm && x >= 0 && x <= wallW ? `"${f.name}": Mit dem Bilderhaken kommt der Nagel ${len(-y / 10)} über die Decke hinaus. Häng das Bild tiefer.`
: `"${f.name}": ${onRail ? 'Der Haken' : 'Bohrpunkt'} liegt ausserhalb der Wand ` +
`(${len(x / 10)} / ${len(y / 10)})${short(x)}.`,
frameId: f.id,
frameName: f.name,
actionLabel: 'Aufhängung prüfen',
});
continue; // an out-of-wall point is critical regardless of edge proximity
}
const fromEdgeMm = Math.min(x, wallW - x, y, wallH - y);
if (fromEdgeMm < EDGE_TOO_CLOSE_MM) {
const why = wall.plannedMm && fromEdgeMm === wallW - x ? { measured: wallW / 10, ...(Math.min(x, wall.plannedMm - x, y, wallH - y) < EDGE_TOO_CLOSE_MM ? { also: true } : {}) } : null;
issues.push({
severity: 'warning',
type: 'drill-point-near-wall-edge',
message: `"${f.name}": ${onRail ? 'Der Haken liegt' : 'Bohrpunkt'} nur ${fromEdgeMm.toFixed(0)} mm vom Wandrand. ` +
`Empfohlen: mindestens ${EDGE_TOO_CLOSE_MM} mm Abstand.${WandShape.widthWhy(why)}`, ...why,
frameId: f.id,
frameName: f.name,
});
}
}
}
for (const l of model.ledges || []) {
const d = l.drillPoints.find(p => !WandShape.onWall(p.absXMm / 10, p.absYMm / 10, { width: wallW / 10, height: wallH / 10 }));
if (d) issues.push({ severity: 'critical', type: 'drill-point-outside-wall', ledge: true, ...beyond(d.absXMm), frameId: l.id, frameName: l.label, actionLabel: 'Leiste verschieben',
message: `„${l.label}“: Ein Loch liegt ausserhalb der Wand (${len(d.absXMm / 10)} / ${len(d.absYMm / 10)})${short(d.absXMm)}.` });
}
const OVERLAP_TOL_MM = 0.5;
const wide = wall.plannedMm && window.WandZones ? WandChecks.outsideText(WandChecks.outside(WandZones.list(WandExport.sourceOf(model)).filter(z => z.kind !== 'no-drill' && !(window.WandLedge && WandLedge.is(z))), { width: wallW / 10, height: wallH / 10 })) : '';
if (wide) issues.push({ severity: 'warning', type: 'things-outside-measured', measured: wallW / 10, message: `Die Wand ist mit ${len(wallW / 10)} gemessen. ${wide} Miss nach, wo das wirklich ist.` });
if (window.WandShape) {
const w = { slope: ((WandExport.sourceOf(model) || {}).wall || {}).slope, width: wallW / 10, height: wallH / 10, ...(wall.plannedMm ? { plannedWidth: wall.plannedMm / 10 } : {}) }, box = q => ({ name: q.name, shape: q.shape, x: q.xMm / 10, y: q.yMm / 10, width: q.widthMm / 10, height: q.heightMm / 10 });
for (const [q, ledge] of [...(model.ledges || []).map(l => [{ ...l, name: l.label }, true]), ...model.frames.map(f => [f, false])]) {      // the ledge first: what stands on it comes along (SG-3)
const m = WandShape.misfit(box(q), w, WandExport.shownHoles(q).map(d => ({ x: d.absXMm / 10, y: d.absYMm / 10 })));
if (!m) continue;
const byWidth = m.measured ? { measured: m.measured } : {};
const said = q.hangs && WandChecks.hungSlopeText(q, m, WandExport.sourceOf(model));
if (said) issues.push({ severity: 'warning', type: 'frame-hung-over-slope', ...byWidth, message: said, frameId: q.id, frameName: q.name });
else if (!q.hangs) issues.push({ severity: 'critical', type: 'frame-above-slope', ...byWidth, message: WandShape.misfitText(m, ledge ? `„${q.name}“` : WandChecks.called(q.name), ledge), frameId: q.id, frameName: q.name, ...(ledge ? { ledge } : {}), actionLabel: 'Rahmen verschieben' });
}
}
const went = WandExport.elsewhereText([...model.frames, ...(model.ledges || [])].filter(q => q.elsewhere).map(q => q.name || q.label));
if (went) issues.push({ severity: 'warning', type: 'hung-elsewhere', message: went });
const fr = model.frames, soft = WandChecks.onlyWarns();
const inCm = f => ({ id: f.id, name: f.name, x: f.xMm / 10, y: f.yMm / 10, width: f.widthMm / 10, height: f.heightMm / 10 });
if (soft) {
const hangs = new Set(fr.filter(f => f.hangs).map(f => f.id));
const src = WandExport.sourceOf(model), where = `${(window.WandRoom && WandRoom.idOf(src)) || ''}|${src.activeVariantId || ''}`;
for (const p of WandChecks.overlapPiles(WandChecks.overlapPairs(fr.map(inCm)))) issues.push({ severity: 'warning', type: 'frames-overlap', message: WandChecks.overlapTexts(p.pairs)[0],
pairs: p.pairs.filter(q => !q.every(i => hangs.has(i.id))).map(([a, b]) => `${where}|${[a.id, b.id].sort().join('|')}`), actionLabel: 'Rahmen verschieben' });
}
for (let i = 0; i < (soft ? 0 : fr.length); i++) {
for (let j = i + 1; j < fr.length; j++) {
const a = fr[i], b = fr[j];
const ox = Math.min(a.xMm + a.widthMm, b.xMm + b.widthMm) - Math.max(a.xMm, b.xMm);
const oy = Math.min(a.yMm + a.heightMm, b.yMm + b.heightMm) - Math.max(a.yMm, b.yMm);
const depth = Math.min(ox, oy);
if (ox > 0 && oy > 0 && depth > OVERLAP_TOL_MM) {
issues.push({
severity: 'critical',
type: 'frames-overlap',
message: `"${a.name}" und "${b.name}" überlappen um ${len(depth / 10)}.`,
frameId: a.id,
frameName: a.name,
actionLabel: 'Rahmen verschieben',
});
}
}
}
if (window.WandZones && Array.isArray(model.zones) && model.zones.length) {
const cm = mm => mm / 10;
const zones = model.zones.map(z => ({ id: z.id, kind: z.kind, label: z.label,
x: cm(z.xMm), y: cm(z.yMm), width: cm(z.widthMm), height: cm(z.heightMm), clearanceCm: cm(z.clearanceMm), cables: z.cables, furniture: z.furniture, niche: z.niche, ...(z.orYMm === undefined ? {} : { orY: cm(z.orYMm) }), ...(z.moved ? { moved: { x: cm(z.moved.xMm), y: cm(z.moved.yMm), to: cm(z.moved.toMm) } } : {}) }));
const byWidth = h => (h && h.measured ? { measured: h.measured, ...(h.also ? { also: true } : {}) } : {}), anyWidth = hits => byWidth(hits.find(h => h.measured && !h.also) || hits.find(h => h.measured));      // the way to the width (home-export.js, home-ready.js): only where the other width helps, so not with `also`
const rail = !!(window.WandRail && WandRail.isRail(WandExport.sourceOf(model)));      // then the pictures hang on cords: no holes of theirs
const frames = model.frames.map(f => ({ id: f.id, name: `"${f.name}"`,
x: cm(f.xMm), y: cm(f.yMm), width: cm(f.widthMm), height: cm(f.heightMm), guess: !!WandExport.nailGap(f),
drillPoints: rail ? [] : WandExport.shownHoles(f).map(dp => ({ x: cm(dp.absXMm), y: cm(dp.absYMm) })) }));
const byId = new Map(model.frames.map(f => [f.id, f]));
for (const l of model.ledges || []) if (l.drillPoints.length) {
frames.push({ id: l.id, name: `"${l.label}"`, x: cm(l.xMm), y: cm(l.yMm), width: 0, height: 0, ledge: { width: cm(l.widthMm), height: cm(l.heightMm) }, drillPoints: l.drillPoints.map(dp => ({ x: cm(dp.absXMm), y: cm(dp.absYMm) })) });
byId.set(l.id, { id: l.id, name: l.label });
}
const wall = { width: cm(model.wall.widthMm), height: cm(model.wall.heightMm) };
const { frameHits, drillHits, cableHits, rimHits } = WandZones.findIssues({ zones, frames, wall, len }, OVERLAP_TOL_MM / 10);
const near = soft ? WandChecks.nearFurniture(model.frames.map(inCm), zones) : [];
for (const message of WandChecks.nearTexts(near)) issues.push({ severity: 'warning', type: 'frame-near-furniture', ...anyWidth(near), message, actionLabel: 'Rahmen verschieben' });
const up = WandChecks.hungOver(model.frames.map(inCm), zones, f => !!byId.get(f.id).hangs, OVERLAP_TOL_MM / 10);
for (const h of WandZones.once(soft ? frameHits.filter(q => zones.find(z => z.id === q.zoneId).kind !== 'furniture' && !up.some(u => u.z.id === q.zoneId && u.f.id === q.frameIds[0])) : frameHits)) {
const f = byId.get(h.frameIds[0]);
issues.push({ severity: 'critical', type: 'frame-overlaps-zone', message: h.message, ...byWidth(h),
frameId: f.id, frameName: f.name, actionLabel: 'Rahmen verschieben' });
}
for (const h of WandZones.once(rimHits)) if (!byId.get(h.frameIds[0]).hangs || (!soft && !h.own)) issues.push({ severity: 'warning', type: 'frame-near-rim', message: h.message, frameId: h.frameIds[0], frameName: byId.get(h.frameIds[0]).name });
for (const message of WandChecks.hungOverTexts(up)) issues.push({ severity: 'warning', type: 'frame-hung-over-zone', ...anyWidth(up), message, actionLabel: 'Rahmen verschieben' });
for (const h of WandZones.once(drillHits)) {
const f = byId.get(h.frameIds[0]);
issues.push({ severity: 'critical', type: 'drill-point-in-no-drill-zone', message: h.message, ...byWidth(h),
frameId: f.id, frameName: f.name, actionLabel: 'Rahmen verschieben' });
}
for (const h of WandZones.once(cableHits)) {
const f = byId.get(h.frameIds[0]);
issues.push({ severity: 'warning', type: 'drill-point-near-cable', ...byWidth(h), message: `${h.message} Vor dem Bohren mit einem Ortungsgerät prüfen.`,
frameId: f.id, frameName: f.name, actionLabel: 'Rahmen verschieben' });
}
for (const h of WandZones.once(WandZones.flueHits({ zones, frames, wall }))) {
const f = byId.get(h.frameIds[0]);
issues.push({ severity: 'warning', type: 'drill-point-near-flue', ...byWidth(h), message: h.message, frameId: f.id, frameName: f.name, actionLabel: 'Rahmen verschieben' });
}
}
const assumed = model.frames.filter(f => f.sizeAssumed);
if (assumed.length) {
issues.push({ severity: 'warning', type: 'size-assumed',
message: `Grösse nur angenommen bei ${assumed.map(f => `"${f.name}" (${WandUnits.formatValue(f.widthMm / 10, 0)} × ${WandUnits.formatValue(f.heightMm / 10, 0)} ${WandUnits.unitLabel()})`).join(', ')}. Miss die Bilder mit Rahmen, bevor du bohrst: Stimmt die Grösse nicht, stimmen auch die Löcher nicht.` });
}
const stop = WandExport.noDrillNames(model);
if (stop.length) issues.push({ severity: 'info', type: 'no-drill-said', message: WandExport.noDrillNote(stop) });
const byStatus = st => model.frames.filter(f => f.hardware && f.hardware.status === st);
const names = list => list.map(f => `"${f.name}"`).join(', ');
for (const f of byStatus('invalid')) {
issues.push({ severity: WandExport.fillIn() ? 'warning' : 'critical', type: 'hardware-invalid', frameId: f.id, frameName: f.name,
message: `"${f.name}": Aufhängung ungültig — Bohrpunkt liegt nicht innerhalb des Rahmens.`,
actionLabel: 'Rahmentyp prüfen' });
}
const unmeasured = byStatus('unmeasured');
if (unmeasured.length) {
issues.push({ severity: 'warning', type: 'hardware-not-measured',
message: `Rahmenkanten-Plan: Aufhängung nicht gemessen bei ${names(unmeasured)}. ` +
'Bohrpunkte beruhen auf Standardwerten (~). Abstand von der Oberkante zum Aufhänger am echten Rahmen messen.' });
}
const estimated = byStatus('estimated');
if (estimated.length) {
issues.push({ severity: 'info', type: 'hardware-estimated',
message: `Draht nicht unter Last gemessen bei ${names(estimated)} — Bohrpunkte sind geschätzt (~).` });
}
const edgeOnly = byStatus('edge-only');
if (edgeOnly.length) {
issues.push({ severity: 'info', type: 'hardware-edge-only',
message: `Ohne Aufhängung: ${names(edgeOnly)} — nur Rahmenkanten, keine Bohrpunkte.` });
}
const standing = byStatus('standing');
if (standing.length) {
issues.push({ severity: 'info', type: 'hardware-standing',
message: `Auf der Leiste: ${names(standing)} — kein eigenes Bohrloch. Die Leiste selbst nach ihrer Anleitung montieren.` });
}
const _sharedPb = _getSharedPrintBounds(model);
const compForSanity = _sharedPb
? _sharedPb.composition
: (typeof WandExport.getCompositionBounds === 'function'
? WandExport.getCompositionBounds(model.frames)
: null);
if (compForSanity &&
(compForSanity.widthMm < COMP_VERY_SMALL_MM ||
compForSanity.heightMm < COMP_VERY_SMALL_MM)) {
issues.push({
severity: 'warning',
type: 'composition-very-small',
message: `Komposition ist sehr klein (${compForSanity.widthMm.toFixed(0)} × ${compForSanity.heightMm.toFixed(0)} mm). ` +
`Sind die Rahmenmasse korrekt in cm eingegeben?`,
});
}
const workflow = options.workflow || null;
if (workflow === 'tiled') {
if (options.tiledEstimate) {
const portrait  = options.tiledEstimate.portrait;
const landscape = options.tiledEstimate.landscape;
const pick = (portrait && landscape && landscape.total < portrait.total) ? landscape : portrait;
const total = pick && Number.isFinite(pick.total) ? pick.total : null;
if (total != null) {
if (total > A4_TILE_WARN_AT) {
issues.push({
severity: 'warning',
type: 'tiled-too-many-pages',
message: `A4-Schablone würde ${total} Seiten benötigen — sehr viele. ` +
`"Bohrkarten" oder Druckerei-Format empfohlen.`,
});
} else if (total > A4_TILE_INFO_AT) {
issues.push({
severity: 'info',
type: 'tiled-many-pages',
message: `A4-Schablone würde ${total} Seiten benötigen. ` +
`Das Zusammenkleben dauert etwas.`,
});
}
}
}
_collectTileEdgeIssues(model, issues);
}
if (workflow === 'printshop' && _sharedPb) {
const fmtId = options.formatId || 'auto', roll = options.customRollWidthMm;
if (fmtId === 'ROLL_CUSTOM' && !WandExport.isValidCustomRollWidthMm(roll)) {
issues.push({
severity: 'critical',
type: 'invalid-custom-roll-width',
message: `Ungültige Rollenbreite. Bitte Wert zwischen ${WandExport.ROLL_CUSTOM_MIN_MM} und ${WandExport.ROLL_CUSTOM_MAX_MM} mm eingeben.`,
});
return _finalize(issues);
}
const paper = WandExport.printShopPlan(model, fmtId, roll);      // the same answer the pages are made from
if (!paper.fits) issues.push({ severity: 'critical', type: 'printshop-format-too-small', message: WandExport.tooSmallText(paper) });
else if (paper.layout) issues.push({ severity: 'info', type: 'printshop-multi-strip', message: `Die Schablone wird in ${paper.layout.stripCount} Bahnen aufgeteilt. Alle Bahnen bleiben 1:1. Nicht skalieren.` });
if (paper.hMm > WandExport.PAGE_MAX_MM) issues.push({ severity: 'warning', type: 'printshop-page-long', message: `Eine Seite wird ${(paper.hMm / 1000).toFixed(1).replace('.', ',')} m lang. Über 5 m zeigen manche Programme nicht alles. Frag die Druckerei, bevor sie druckt.` });
}
const calib = WandExport._calibration;
if (calib && calib.accuracy && ['tiled', 'strip'].includes(options.workflow)) {      // only what is printed at home in full size is made with it (NA-5)
const accH = calib.accuracy.accH;
const accV = calib.accuracy.accV;
if ((accH && accH.safe === false) || (accV && accV.safe === false)) {
issues.push({
severity: 'warning',
type: 'calibration-unsafe',
message: 'Kalibrierung als "Unsicher" eingestuft, sie wird nicht verwendet. Druckeinstellungen prüfen ' +
'oder neu kalibrieren, bevor gebohrt wird.',
});
}
}
return _finalize(issues);
};
WandExport.wallCheck = function (s) {
const quiet = { onWarn() {}, onError() {} }, model = WandExport.createExportModelFromState(s, quiet);
const r = WandExport._preflightOf(model, 'plan', 'auto', NaN);
return { hasCritical: r.hasCritical, issues: r.issues, critical: r.issues.filter(i => i.severity === 'critical') };
};
function _collectTileEdgeIssues(model, issues) {
const W = WandExport;
if (typeof W.calculatePrintBounds  !== 'function' ||
typeof W.generateTileGrid       !== 'function' ||
typeof W.getA4Size              !== 'function' ||
typeof W.getSafePrintableBounds !== 'function') {
return;
}
let grid;
let bounds;
try {
const pb = W.calculatePrintBounds(WandExport.printBoxes(model), {
paddingMm: W.TILED_PADDING_MM,
wallMm: null,
});
if (!pb) return;
bounds = pb.print;
const allDrillPoints = WandExport.printItems(model).flatMap(f => WandExport.knownHoles(f).map(dp => ({
dp, frame: f,
})));
if (allDrillPoints.length === 0) return;
grid = W.generateTileGrid(
bounds,
allDrillPoints.map(x => x.dp),
{ orientation: 'auto' }
);
} catch (_) {
return;   // never let preflight throw on a helper failure
}
if (!grid || !grid.tiles || grid.tiles.length === 0) return;
const seenKeys = new Set();
for (const f of WandExport.printItems(model)) {
const drillPoints = WandExport.knownHoles(f);
for (let i = 0; i < drillPoints.length; i++) {
const dp = drillPoints[i];
let bestDist = Infinity;
let bestTile = null;
for (const t of grid.tiles) {
if (dp.absXMm < t.worldMinX || dp.absXMm > t.worldMaxX) continue;
if (dp.absYMm < t.worldMinY || dp.absYMm > t.worldMaxY) continue;
const d = Math.min(
dp.absXMm - t.safePrintMinX,
t.safePrintMaxX - dp.absXMm,
dp.absYMm - t.safePrintMinY,
t.safePrintMaxY - dp.absYMm,
);
if (d < bestDist) { bestDist = d; bestTile = t; }
}
if (bestTile && bestDist < TILE_EDGE_TOO_CLOSE_MM) {
const key = `${f.id}:${i}`;
if (seenKeys.has(key)) continue;
seenKeys.add(key);
const distRounded = Math.max(0, Math.round(bestDist));
issues.push({
severity: 'warning',
type: 'tiled-drill-point-near-tile-edge',
message: `"${f.name}": Bohrpunkt nur ${distRounded} mm von einer A4-Kachelkante ` +
`(Seite ${bestTile.label}). Beim Zusammenkleben besonders sorgfältig ` +
`ausrichten — oder grösseres Papierformat / Rollenplot wählen.`,
frameId: f.id,
frameName: f.name,
drillPointIndex: i,
pageLabel: bestTile.label,
tileRow: bestTile.row,
tileCol: bestTile.col,
distanceMm: distRounded,
});
}
}
}
}
function _getSharedPrintBounds(model) {
if (!model || !Array.isArray(model.frames) || !WandExport.printItems(model).length) return null;
if (typeof WandExport.calculatePrintBounds !== 'function') return null;
const pad = typeof WandExport.PREFLIGHT_PADDING_MM === 'number'
? WandExport.PREFLIGHT_PADDING_MM
: 50;
try {
return WandExport.calculatePrintBounds(WandExport.printBoxes(model), {
paddingMm: pad,
wallMm: model.wall || null,
});
} catch (_) {
return null;
}
}
function _finalize(issues) {
const hasCritical = issues.some(i => i.severity === 'critical');
const hasWarning  = issues.some(i => i.severity === 'warning');
const hasInfo     = issues.some(i => i.severity === 'info');
const counts = {
critical: issues.filter(i => i.severity === 'critical').length,
warning:  issues.filter(i => i.severity === 'warning').length,
info:     issues.filter(i => i.severity === 'info').length,
};
const parts = [];
if (counts.critical) parts.push(`${counts.critical} kritisch`);
if (counts.warning)  parts.push(`${counts.warning} Warnung${counts.warning === 1 ? '' : 'en'}`);
if (counts.info)     parts.push(`${counts.info} Hinweis${counts.info === 1 ? '' : 'e'}`);
const summary = parts.length ? parts.join(' · ') : 'Keine Probleme';
return { issues, hasCritical, hasWarning, hasInfo, summary };
}
