window.WandExport = window.WandExport || {};
WandExport.say = (home, trade) => (document.documentElement.dataset.app === 'home' ? home : trade);
WandExport._hexToRgb01 = function(hex) {
const c = (hex || '#4361ee').replace('#', '');
return [
parseInt(c.slice(0, 2), 16) / 255,
parseInt(c.slice(2, 4), 16) / 255,
parseInt(c.slice(4, 6), 16) / 255,
];
};
window._hexToRgb01 = WandExport._hexToRgb01;
WandExport.PDF_LIB_SRC = 'pdf-lib.min.js';
WandExport._pdfLibPromise = null;
WandExport.ensurePdfLib = function() {
if (window.PDFLib) return Promise.resolve(window.PDFLib);
if (WandExport._pdfLibPromise) return WandExport._pdfLibPromise;
WandExport._pdfLibPromise = new Promise((resolve, reject) => {
const script = document.createElement('script');
script.src = WandExport.PDF_LIB_SRC;
script.async = true;
script.onload = () => {
if (window.PDFLib) resolve(window.PDFLib);
else fail();
};
script.onerror = fail;
function fail() {
script.remove();
WandExport._pdfLibPromise = null;
reject(new Error('Das PDF lässt sich gerade nicht erstellen. Prüf die Verbindung und versuch es nochmals.'));
}
document.head.appendChild(script);
});
return WandExport._pdfLibPromise;
};
(function prefetchPdfLibWhenIdle() {
const start = () => { WandExport.ensurePdfLib().catch(() => {}); };
const idle = () => {
if (window.requestIdleCallback) requestIdleCallback(start, { timeout: 5000 });
else setTimeout(start, 2000);
};
if (document.readyState === 'complete') idle();
else window.addEventListener('load', idle, { once: true });
})();
WandExport.LATER = [
'export-bounds.js', 'export-strategy.js', 'export-smart-cards.js', 'export-printshop.js',
'export-check-report.js', 'export-type.js', 'export-install.js', 'export-plan.js', 'export-no-print.js',
'export-print-preview.js', 'export-preflight.js', 'export-room.js', 'export-modal.js', 'home-export.js',
];
WandExport._laterPromise = null;
WandExport._laterRan = new Set();       // scripts that ran: a second try adds only the others (their consts are declared once)
WandExport.ready = false;
WandExport.load = function () {
if (WandExport.ready) return Promise.resolve();
if (WandExport._laterPromise) return WandExport._laterPromise;
WandExport._laterPromise = new Promise((resolve, reject) => {
const todo = WandExport.LATER.filter(f => !WandExport._laterRan.has(f));
let left = todo.length, failed = false;
const settle = () => {
if (--left > 0) return;
if (failed) { WandExport._laterPromise = null; reject(new Error('Der Plan liess sich nicht laden.')); return; }
WandExport.ready = true;
if (WandExport.initExportModal) WandExport.initExportModal();
resolve();
};
for (const src of todo) {
const s = document.createElement('script');
s.src = src; s.async = false;                           // run in the listed order
s.onload = () => { WandExport._laterRan.add(src); settle(); };
s.onerror = () => { failed = true; s.remove(); settle(); };
document.head.appendChild(s);
}
});
return WandExport._laterPromise;
};
WandExport.LATER_FAILED = 'Der Plan lässt sich gerade nicht öffnen. Prüf die Verbindung und versuch es nochmals.';
WandExport.openExportModal = function (...args) {
return WandExport.load().then(() => {
WandImagePool.failDone(WandExport.LATER_FAILED);
const t = document.getElementById('wand-toast-pool');
if (t && t.textContent === WandExport.LATER_FAILED && window.WandImagePool && WandImagePool._toastDismiss) WandImagePool._toastDismiss();
return WandExport.openExportModal(...args);
}, () => {
if (window.showFailure) showFailure(WandExport.LATER_FAILED);
});
};
document.addEventListener('click', e => {
if (!WandExport.ready && e.target.closest && e.target.closest('#btn-export-open')) WandExport.openExportModal();
});
(function loadLater() {
const q = new URLSearchParams(location.search), now = q.has('test') && !q.has('lazy');
const start = () => { WandExport.load().catch(() => {}); };
if (now) {                                                  // tests: after the page's own scripts, before the load event
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true }); else start();
return;
}
const idle = () => { if (window.requestIdleCallback) requestIdleCallback(start, { timeout: 5000 }); else setTimeout(start, 2000); };
if (document.readyState === 'complete') idle(); else window.addEventListener('load', idle, { once: true });
})();
WandExport.cmToMm   = (cm)  => cm  * 10;
WandExport.mmToCm   = (mm)  => mm  / 10;
WandExport.mmToInch = (mm)  => mm  / 25.4;
WandExport.mmToPt   = (mm)  => mm  * 72 / 25.4;
WandExport.ptToMm   = (pt)  => pt  * 25.4 / 72;
WandExport.formatMeasurement = function(mm, mode = 'auto', precision = 'mm') {
if (mode === 'auto' && window.WandUnits) mode = WandUnits.getSystem();
if (mode === 'imperial') {
const inches = WandExport.mmToInch(mm);
return `${inches.toFixed(2)}"`;
}
if (precision === 'cm') {
return `${(mm / 10).toFixed(1)} cm`;
}
return `${mm.toFixed(1)} mm`;
};
WandExport.printItems = function (model) {
return [...model.frames, ...(model.ledges || []).filter(l => l.drillPoints.length).map(l => {
const top = Math.min(l.yMm, ...l.drillPoints.map(d => d.absYMm)), low = Math.max(l.yMm + l.heightMm, ...l.drillPoints.map(d => d.absYMm));
return { ...l, name: l.label, yMm: top, heightMm: low - top };
})];
};
WandExport.printBoxes = model => WandExport.printItems(model).map(f => {
const ys = WandExport.knownHoles(f).map(d => d.absYMm), top = Math.min(f.yMm, ...ys), low = Math.max(f.yMm + f.heightMm, ...ys);
return top < f.yMm || low > f.yMm + f.heightMm ? { ...f, yMm: top, heightMm: low - top } : f;
});
WandExport.hangs = function (item, s) {
if (!window.WandMounting || !WandMounting.get(s).hung[item.id]) return false;
if (window.WandRail && WandRail.isRail(s) && !(window.WandLedge && WandLedge.is(item))) return false;
return !WandMounting.status(item, s).changed;
};
WandExport.toGlue = s => (window.WandKind ? s.frames.filter(f => WandKind.glued(f) && !WandExport.hangs(f, s) && !(window.WandLedge && WandLedge.under(f, s))) : []);
WandExport.screwWall = function (s) {
if (!window.WandRail || !WandRail.isRail(s)) return null;
const d = WandRail.toScrew(s);
return d && (WandLedge.list(s).some(z => !WandExport.hangs(z, s) && (WandLedge.screws(z).length || WandLedge.standing(z, s.frames).length)) || WandExport.toGlue(s).length) ? d : null;
};
WandExport.isRailFlow = workflow => ['rail', 'railcsv'].includes(workflow);
WandExport.sheetWall = (s, workflow) => (WandExport.isRailFlow(workflow) ? s : WandExport.screwWall(s) || s);
WandExport.toDrill = s => ({ frames: s.frames.filter(f => !WandExport.hangs(f, s) && WandExport.holeKnown(f, s)), unknown: s.frames.filter(f => !WandExport.holeKnown(f, s)).map(f => f.name),
ledges: (window.WandLedge ? WandLedge.list(s) : []).filter(z => !WandExport.hangs(z, s)).map(z => z.id) });
WandExport.railText = model => {
const s = WandExport.sourceOf(model), n = s && s.allFrames ? s.allFrames.length - s.frames.length : 0;
return n < 1 ? '' : WandExport.say(n === 1 ? 'Das Bild an der Schiene braucht kein Loch und ist hier nicht gezeichnet.' : 'Bilder an der Schiene brauchen kein Loch und sind hier nicht gezeichnet.', 'Bilder an der Galerieschiene brauchen kein Loch und sind hier nicht gezeichnet.');
};
WandExport.hungElsewhere = (item, s) => !!window.WandMounting && !!WandMounting.get(s).hung[item.id] && !(window.WandRail && WandRail.isRail(s) && !(window.WandLedge && WandLedge.is(item))) && WandMounting.status(item, s).changed === 'plan';
WandExport.ELSEWHERE = 'Hängt schon, im Plan aber an einer anderen Stelle';
WandExport.elsewhereText = names => (names.length ? `${WandExport.ELSEWHERE}: ${names.join(', ')}. Hier steht der neue Platz.` : '');
WandExport.hungText = model => (model.hung ? `${WandExport.say('Hängt schon, darum ohne Loch', 'Hängt schon, darum ohne Bohrloch')}: ${model.hung.join(', ')}.` : '');
WandExport.hookLen = (model, units) => (model && model.hookMm ? (units === 'imperial' ? _ioLen(model.hookMm, units) : `${WandUnits.num(model.hookMm / 10, 2)} cm`) : '');
WandExport.hookText = (model, units) => (model && model.hookMm ? `Bilderhaken ${WandExport.hookLen(model, units)} eingerechnet.` : '');
WandExport.hookInSum = (model, units) => (model && model.hookMm ? ` Der Bilderhaken (${WandExport.hookLen(model, units)}) ist in der vorgegebenen Zahl schon drin.` : '');
WandExport.overlapNote = function (model, id = null) {
const said = WandChecks.overlapTexts(WandChecks.overlapPairs(model.frames.map(f => ({ id: f.id, name: f.name, x: f.xMm / 10, y: f.yMm / 10, width: f.widthMm / 10, height: f.heightMm / 10, widthMm: f.widthMm })), id && [id]));
return said.length ? `${said.join(' ')} So sind sie im Plan.` : '';
};
WandExport.noDrill = function (item, s) {
if (!window.WandMounting || !WandMounting.get(s).putOff[item.id]) return false;
if (!(window.WandLedge && WandLedge.is(item)) && ((window.WandRail && WandRail.isRail(s)) || !WandHardware.hasDrillPoints(item, s))) return false;      // no hole of its own
return WandMounting.status(item, s).state === 'putOff';
};
WandExport.noDrillText = q => (!q || !q.noDrill ? '' : q.nr ? `Nr. ${q.nr}: Hier nicht bohren` : 'Hier nicht bohren');
WandExport.noDrillNames = model => [...(model.ledges || []).filter(l => l.noDrill && l.drillPoints.length).map(l => l.label), ...model.frames.filter(f => f.noDrill).map(f => f.name)];
const _emReach = (holes, others) => { const xs = holes.map(p => p[0]), ys = holes.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); return Math.min(...others.map(([x, y]) => Math.max(x0 - x, x - x1, y0 - y, y - y1))); };
WandExport.noDrillFrames = function (model, k) {
const at = hs => hs.map(d => [d.absXMm * k, d.absYMm * k]), items = [...model.frames.map(f => ({ q: f, holes: at(WandExport.shownHoles(f)), base: 6 })), ...(model.ledges || []).map(l => ({ q: l, holes: at(l.drillPoints || []), base: 5 }))].filter(i => i.holes.length), out = new Map();
const others = items.filter(i => !i.q.noDrill).flatMap(i => i.holes);
for (const { q, holes, base } of items) if (q.noDrill) {
const half = Math.min(base, _emReach(holes, others) - 3);      // 3: the other one's circle
if (half >= base - 2) out.set(q.id, half);
}
return out;
};
WandExport.joinBoxes = function (boxes, fine, clear = 3) {
const all = boxes.map(b => [...b]), free = b => !fine.some(([x, y]) => x > b[0] - clear && x < b[2] + clear && y > b[1] - clear && y < b[3] + clear);
for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
const a = all[i], b = all[j], u = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
if (a[0] < b[2] + 1 && b[0] < a[2] + 1 && a[1] < b[3] + 1 && b[1] < a[3] + 1 && free(u)) { all[i] = u; all.splice(j, 1); i = -1; break; }
}
return all;
};
WandExport.noDrillBoxes = function (items) {
const with_ = items.filter(i => i.holes.length), fine = with_.filter(i => !i.off), out = [];
for (const i of with_) if (i.off) {
const half = Math.min(i.half, ...fine.map(q => _emReach(i.holes, q.holes) - q.arm - 1));
if (half < i.half * 0.7) continue;
const xs = i.holes.map(p => p[0]), ys = i.holes.map(p => p[1]); out.push([Math.min(...xs) - half, Math.min(...ys) - half, Math.max(...xs) + half, Math.max(...ys) + half]);
}
return WandExport.joinBoxes(out, fine.flatMap(q => q.holes), Math.max(0, ...fine.map(q => q.arm)));
};
WandExport.allFramed = (model, k) => WandExport.noDrillFrames(model, k).size === WandExport.noDrillNames(model).length;
WandExport.noDrillNote = (names, ring = false) => (!names.length ? '' : `${WandExport.noDrillText({ noDrill: true })}: ${names.join(', ')}. So hast du es beim Aufhängen festgelegt.${ring ? WandExport.say(' Im Plan ist das schwarz umrandet.', ' Ihre Kreuze sind im Plan schwarz umrandet.') : ''}`);
WandExport.nailGap = f => (f.hangs ? null : f.sizeAssumed ? 'size' : (f.drillPoints || []).some(d => d.hardwareStatus && d.hardwareStatus !== 'measured') ? 'hanger' : null);
WandExport.noCrossText = function (f) {
if (f.hangs) return WandExport.say('Hängt schon, darum kein rotes Kreuz.', 'Hängt schon, darum kein Bohrkreuz.');
const gap = WandExport.nailGap(f);
if (!gap) return '';
if (gap === 'size') return WandExport.say('Grösse nur angenommen, darum kein rotes Kreuz.', 'Grösse nur angenommen, darum kein Bohrkreuz.');
if (f.hardware && f.hardware.type === 'poster-rail') return WandExport.say('Schnur nicht gemessen, darum kein rotes Kreuz.', 'Schnur nicht gemessen, darum kein Bohrkreuz.');
return f.hardware && f.hardware.status === 'estimated' ? WandExport.say('Draht nicht gespannt gemessen, darum kein rotes Kreuz.', 'Draht nicht unter Last gemessen, darum kein Bohrkreuz.') : WandExport.say('Aufhänger nicht gemessen, darum kein rotes Kreuz.', 'Aufhänger nicht gemessen, darum kein Bohrkreuz.');
};
WandExport.knownHoles = f => (WandExport.nailGap(f) ? [] : f.drillPoints || []);
WandExport.fillIn = () => document.documentElement.dataset.app === 'home';
WandExport.autoName = name => WandChecks.autoName(name);
WandExport.shownHoles = f => (WandExport.fillIn() ? WandExport.knownHoles(f) : f.drillPoints || []);
WandExport.openFrames = model => (WandExport.fillIn() ? model.frames.filter(WandExport.nailGap) : []);
WandExport.holeKnown = (f, s) => !WandExport.fillIn() || WandExport.hangs(f, s) || !WandZones.guessed(f, s);
WandExport.unknownText = names => (!names.length ? '' : `Noch nicht geprüft: ${names.join(', ')}. Dort steht noch nicht fest, ${WandExport.say('wo das Loch hinkommt', 'wo der Nagel hinkommt')}.`);
WandExport.getFrameDrillPointsMm = function(frame, wallWidthCm, wallHeightCm, s) {
const { cmToMm } = WandExport;
if (window.WandHardware && !WandHardware.hasDrillPoints(frame, s)) return [];
const status = window.WandHardware ? WandHardware.frameStatus(frame, s) : 'measured';
const mounts = (frame.mounts && frame.mounts.length > 0)
? frame.mounts
: [{ x: frame.width / 2, y: frame.mountOffset }];
const hook = window.WandMounting ? WandMounting.hookCm(s || window.state) : 0;
return mounts.map((m, i) => {
const absXMm = cmToMm(frame.x + m.x);
const absYMm = cmToMm(frame.y + m.y - hook);
return {
id:     `${frame.id}_dp${i}`,
label:  mounts.length > 1 ? `Bohrpunkt ${i+1}` : 'Bohrpunkt',
xMm:    cmToMm(m.x),
yMm:    cmToMm(m.y - hook),
absXMm,
absYMm,
fromFloorMm:      cmToMm(wallHeightCm) - absYMm,
fromRightWallMm:  cmToMm(wallWidthCm)  - absXMm,
fromLeftWallMm:   absXMm,
fromTopWallMm:    absYMm,
fromFrameLeftMm:  cmToMm(m.x),
fromFrameTopMm:   cmToMm(m.y - hook),
fromFrameRightMm: cmToMm(frame.width - m.x),
...(hook ? { hangerMm: cmToMm(m.y) } : {}),
hardwareStatus:   status,
};
});
};
WandExport.hangerMm = d => d.hangerMm ?? d.fromFrameTopMm;
WandExport.createExportModelFromState = function(appState, options = {}) {
if (window.WandMounting) appState = WandMounting.asMeasured(appState);
const { cmToMm } = WandExport;
const { selectedOnly = false, onWarn = console.warn, onError = console.error } = options;
if (!appState.frames || (appState.frames.length === 0 && !appState.allFrames)) {
onError(WandExport.say('Kein Bild an der Wand. Platzier zuerst eins.', 'Keine Bilder vorhanden. Bitte zuerst Bilder hinzufügen.'));
return null;
}
let framesToExport = appState.frames;
if (selectedOnly) {
const ids = appState.selectedFrameIds;
if (ids && ids.size > 0) {
framesToExport = appState.frames.filter(f => ids.has(f.id));
} else {
onWarn(WandExport.say('Kein Bild ist gewählt, darum sind alle dabei.', 'Keine Bilder ausgewählt – alle Bilder werden exportiert.'));
}
}
const wallW = appState.wall.width;
const wallH = appState.wall.height, planned = appState.wall.plannedWidth ?? wallW;
const room = WandExport.roomOf(appState);
const no = WandExport.fillIn() ? WandMounting.numbers(appState) : null;
const label = f => (no && (WandExport.autoName(f.name) || !WandExport.writable(f.name)) ? `Bild ${no.get(f.id)}` : f.name);
const frames = framesToExport.map(f => {
const ft = appState.frameTypes ? appState.frameTypes.find(t => t.id === f.frameTypeId) : null;
if (f.x < 0 || f.y < 0 || f.x + f.width > wallW || f.y + f.height > wallH) {
onWarn(WandExport.say(`${WandChecks.called(f.name)} ragt über den Rand der Wand.`, `"${f.name}" liegt teilweise ausserhalb der Wand.`));
}
const mounts = (window.WandHardware && !WandHardware.hasDrillPoints(f, appState)) ? []
: (f.mounts && f.mounts.length > 0) ? f.mounts : [{ x: f.width / 2, y: f.mountOffset }];
for (const m of window.WandHardware && WandHardware.above(f) ? [] : mounts) {
if (m.x < 0 || m.x > f.width || m.y < 0 || m.y > f.height) {
onWarn(WandExport.say(`${WandChecks.called(f.name)}: Der Aufhänger liegt ausserhalb des Bildes.`, `"${f.name}": Halterung liegt ausserhalb des Rahmens.`));
break;
}
}
const hangs = WandExport.hangs(f, appState), drillPoints = hangs ? [] : WandExport.getFrameDrillPointsMm(f, wallW, wallH, appState);
const shape = f.shape || (ft && ft.shape) || 'rectangle';
return {
id:            f.id,
name:          label(f), ...(no ? { no: no.get(f.id) } : {}),
widthMm:       cmToMm(f.width),
heightMm:      cmToMm(f.height),
xMm:           cmToMm(f.x),
yMm:           cmToMm(f.y),
color:         f.color || '#4361ee',
orientation:   f.orientation,
shape,
frameTypeName: ft ? ft.name : null,
mountOffsetMm: cmToMm(f.mountOffset),
...(hangs ? { hangs } : WandExport.hungElsewhere(f, appState) ? { elsewhere: true } : {}), ...(!hangs && WandExport.noDrill(f, appState) ? { noDrill: true } : {}),
sizeAssumed: !hangs && !!(window.WandHang && WandHang.assumed(f)),      // nobody confirmed the size (home-hang.js)
...(window.WandKind && WandKind.glued(f) ? { glued: true } : {}),
standsOn: (l => l ? l.id : null)(window.WandLedge ? WandLedge.under(f, appState) : null),
hardware: {
type:   f.hardware ? f.hardware.type : null,
status: hangs ? 'hung' : window.WandHardware ? WandHardware.frameStatus(f, appState) : 'measured',
},
drillPoints,
};
});
const hungLedges = (window.WandLedge ? WandLedge.list(appState) : []).filter(z => WandExport.hangs(z, appState)), hung = [...hungLedges.map(z => z.label), ...frames.filter(f => f.hangs).map(f => f.name)];
const hookMm = window.WandMounting && frames.some(f => f.drillPoints.length) ? cmToMm(WandMounting.hookCm(appState)) : 0;
const model = {
...(hookMm ? { hookMm } : {}),
wall: {
widthMm:  cmToMm(wallW),
heightMm: cmToMm(wallH),
...(planned !== wallW ? { plannedMm: cmToMm(planned) } : {}),      // the plan's width, where the wall was measured otherwise (widthText)
},
zones: (window.WandZones ? WandZones.list(appState) : []).map(z => ({
id: z.id, kind: z.kind, label: z.label,
blocks: WandZones.kindOf(z).blocks,
xMm: cmToMm(z.x), yMm: cmToMm(z.y), widthMm: cmToMm(z.width), heightMm: cmToMm(z.height), ...(z.orY === undefined ? {} : { orYMm: cmToMm(z.orY) }), ...(z.moved ? { moved: { xMm: cmToMm(z.moved.x), yMm: cmToMm(z.moved.y), toMm: cmToMm(z.moved.to) } } : {}),      // orY: another height it may have (WandZones.places); moved: where the plan has it (WandZones.inPlan)
clearanceMm: cmToMm(z.clearanceCm || 0),
...(WandZones.kindOf(z).cables ? { cables: WandZones.cablesOf(z) } : {}),
...(z.furniture ? { furniture: z.furniture } : {}),
...(z.niche ? { niche: z.niche } : {}),
})),
datums: (window.WandDatums ? WandDatums.list(appState) : []).map(d => ({
id: d.id, kind: d.kind, label: d.label, orientation: d.orientation, positionMm: cmToMm(d.positionCm),
})),
frames,
ledges: (window.WandLedge ? WandLedge.list(appState) : []).filter(z => !hungLedges.includes(z) && (frames.some(f => f.standsOn === z.id) || (!selectedOnly && WandLedge.screws(z).length))).map(z => ({
...(WandExport.hungElsewhere(z, appState) ? { elsewhere: true } : {}),
id: z.id, label: z.label, ...(WandExport.noDrill(z, appState) ? { noDrill: true } : {}), xMm: cmToMm(z.x), yMm: cmToMm(z.y), widthMm: cmToMm(z.width), heightMm: cmToMm(z.height),
drillPoints: WandLedge.screws(z).map(p => { const x = cmToMm(p.x), y = cmToMm(p.y);
return { xMm: x - cmToMm(z.x), yMm: y - cmToMm(z.y), fromFrameLeftMm: x - cmToMm(z.x), fromFrameTopMm: y - cmToMm(z.y), fromFrameRightMm: cmToMm(z.x + z.width) - x, absXMm: x, absYMm: y, fromLeftWallMm: x, fromRightWallMm: cmToMm(wallW) - x, fromTopWallMm: y, fromFloorMm: cmToMm(wallH) - y }; }) })),
plan: (() => {
if (!window.WandHardware) return { kind: 'drill', title: 'Bohrplan', summary: '' };
const s = WandHardware.planSummary(framesToExport.filter(f => !WandExport.hangs(f, appState)), appState), up = frames.filter(f => f.hangs).length;
if (up) { if (!s.total) s.kind = 'drill'; s.counts.hung = up; }
return { kind: s.kind, title: WandHardware.planTitle(s.kind), summary: !up ? WandHardware.summaryText(s) : [s.total ? WandHardware.summaryText(s) : '', up === 1 ? '1 hängt schon' : `${up} hängen schon`].filter(Boolean).join(' · '),
counts: s.counts, problems: s.problems };
})(),
checks: WandExport.buildChecksForExport(appState),
decisions: JSON.parse(JSON.stringify(Array.isArray(appState.decisions) ? appState.decisions : [])),
variant: (() => {
const v = window.WandVariants ? WandVariants.active(appState) : null;
return v ? { id: v.id, name: v.name } : null;
})(),
generatedAt: new Date().toISOString(),
...(room ? { room } : {}),
...(hung.length ? { hung } : {}),
};
if (!model.frames.length && !model.ledges.length && !hungLedges.length) { onError(WandExport.say('Kein Bild an der Wand. Platzier zuerst eins.', 'Keine Bilder vorhanden. Bitte zuerst Bilder hinzufügen.')); return null; }
Object.defineProperty(model, 'source', { value: appState });
return model;
};
WandExport.widthText = (model, units) => (model.wall.plannedMm ? WandMounting.widthText(_ioWith(model.wall.widthMm, units), _ioWith(model.wall.plannedMm, units)) : '');
WandExport.roomOf = function (s) {
const id = window.WandRoom ? WandRoom.idOf(s) : null, root = id ? WandRoom.root(s) : null;
if (!id || !(WandRoom.chain(root, id) || WandRoom.letter(root, id))) return null;
const n = WandRoom.neighbours(root, id), w = WandWalls.list(root).find(q => q.id === id), side = q => q ? { letter: WandRoom.letter(root, q.wallId), angle: q.angle } : null;
return { letter: WandRoom.letter(root, id), name: w.name, left: side(n.left), right: side(n.right) };
};
WandExport.sides = function (model) {
const r = model && model.room, L = r && r.left, R = r && r.right, corner = q => `Ecke ${q.letter}`;
return {
left: L ? `ab ${corner(L)}` : 'von links', right: R ? `ab ${corner(R)}` : 'von rechts',
leftHead: L ? `ab ${corner(L)}` : 'ab links', rightHead: R ? `ab ${corner(R)}` : 'ab rechts',
leftWall: L ? `zur ${corner(L)}` : 'zur Wand links', rightWall: R ? `zur ${corner(R)}` : 'zur Wand rechts',
leftEdge: L ? `von der Ecke zu Wand ${L.letter}` : WandExport.say('vom linken Rand der Wand', 'von der linken Wandkante'), rightEdge: R ? `von der Ecke zu Wand ${R.letter}` : WandExport.say('vom rechten Rand der Wand', 'von der rechten Wandkante'),
foot: !r ? '' : [`Wand ${r.letter}${/^Wand \d+$/.test(r.name) ? '' : ` (${r.name})`}`, ...[[L, 'links'], [R, 'rechts']].filter(q => q[0]).map(([q, w]) => `${w} Ecke zu ${q.letter}${q.angle === 90 ? '' : `, ${String(q.angle)}°`}`)].join('  ·  '),
};
};
WandExport.safetyLanes = function (model, country) {
const src = WandExport.sourceOf(model), wall = { width: model.wall.widthMm / 10, height: model.wall.heightMm / 10 }, r = model.room;
const lanes = WandSafety.lanes(WandZones.list(src), wall, country, r ? { left: !!r.left, right: !!r.right } : undefined);
return r ? [...lanes, ...WandRoom.neighbourLanes(src, WandRoom.idOf(src), !!WandSafety.COUNTRIES[country].level)] : lanes;
};
WandExport.sourceOf = model => (model && model.source) || window.state;
WandExport.buildChecksForExport = function(appState) {
if (!window.WandChecks) return null;
const { cmToMm } = WandExport;
const mm = v => (v == null ? null : cmToMm(v));
const e = WandChecks.evaluate(appState), own = Object.hasOwn(appState, 'planned') && WandChecks.evaluate(appState.planned);
if (own) { e.rules = own.rules; Object.assign(e.summary, { rules: own.summary.rules, rulesPassed: own.summary.rulesPassed, allPass: own.summary.rulesPassed === own.summary.rules && e.summary.implicitPassed === e.summary.implicit }); }
return {
toleranceMm: cmToMm(e.toleranceCm),
summary: e.summary,
rules: e.rules.map(r => ({
constraintId: r.constraintId, label: r.label, quantity: r.quantity,
priority: r.priority, soft: !!r.soft, status: r.status, pass: r.pass,
targetMm: mm(r.target), actualMm: mm(r.actual), residualMm: mm(r.residual),
message: r.message || null,
})),
implicit: e.implicit.map(c => ({
check: c.check, label: c.label, status: c.status, pass: c.pass,
failures: WandZones.once(c.failures).map(f => ({ message: f.message, residualMm: mm(f.residual), ...(f.frameIds && f.frameIds.length ? { frameIds: f.frameIds } : {}) })),
})),
...(c => (c.length ? { corners: c } : {}))(window.WandRoom && WandRoom.idOf(appState) ? WandRoom.cornerReport(appState, null, e.toleranceCm) : []),
};
};
