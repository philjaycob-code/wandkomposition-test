window.WandExport = window.WandExport || {};
WandExport.COMMON_PLOTTER_WIDTHS_MM = Object.freeze([
610,    // 24"  — DesignJet T210/T630 entry, most-common archive width
914,    // 36"  — universal A0-Übergrösse, every vendor supports it
1067,   // 42"  — typical DACH printshop, HP DesignJet T1700 / Z9+
1118,   // 44"  — DesignJet T2600, Canon iPF PRO-4100, broadest "standard"
]);
WandExport.STRIP_OVERLAP_MM = 5;
WandExport.STRIP_MIN_MM = 150;
const CROSS_CLEAR_MM = 9;
const PAGE_SIZE_CEILING_MM = 5080;   // PDF spec safe limit (200 inches).
const SHEET_FORMATS = [
{ id: 'A3', wMm:  297, hMm:  420 },
{ id: 'A2', wMm:  420, hMm:  594 },
{ id: 'A1', wMm:  594, hMm:  841 },
{ id: 'A0', wMm:  841, hMm: 1189 },
];
WandExport.buildVerticalStripLayout = function (printBounds, rollWidthMm, overlapMm, holesX = []) {
if (!printBounds ||
!Number.isFinite(printBounds.widthMm)  || printBounds.widthMm  <= 0 ||
!Number.isFinite(printBounds.heightMm) || printBounds.heightMm <= 0) {
return null;
}
if (!Number.isFinite(rollWidthMm) || rollWidthMm <= 0) return null;
if (!Number.isFinite(overlapMm) || overlapMm < 0 || overlapMm >= rollWidthMm) return null;
const W    = printBounds.widthMm;
const H    = printBounds.heightMm;
const minX = printBounds.minX;
const minY = printBounds.minY;
const maxX = printBounds.maxX;
const maxY = printBounds.maxY;
const advance = rollWidthMm - overlapMm;
const stripCount = (W <= rollWidthMm)
? 1
: Math.max(1, Math.ceil((W - overlapMm) / advance));
const least = Math.min(WandExport.STRIP_MIN_MM, (W + (stripCount - 1) * overlapMm) / stripCount);
const before = x => x - (CROSS_CLEAR_MM - overlapMm), behind = x => x + CROSS_CLEAR_MM, cut = end => holesX.find(x => end > before(x) && end < behind(x));
const strips = [];
let stripMinX = minX;
for (let i = 0; i < stripCount; i++) {
const isLast = i === stripCount - 1, after = stripCount - 1 - i;
let stripMaxX = maxX;
if (!isLast) {
const far = Math.min(stripMinX + rollWidthMm, maxX - after * (least - overlapMm)), near = Math.max(stripMinX + least, maxX - after * advance);
stripMaxX = far;
for (let x = cut(stripMaxX); x !== undefined && stripMaxX >= near; x = cut(stripMaxX)) stripMaxX = before(x);
if (stripMaxX < near) stripMaxX = far;                // no way around it: the middle of the cross is whole on at least one of the two strips
}
strips.push({
index:          i + 1,
count:          stripCount,
minX:           stripMinX,
maxX:           stripMaxX,
widthMm:        stripMaxX - stripMinX,
minY,
maxY,
heightMm:       H,
overlapLeftMm:  i === 0 ? 0 : overlapMm,
overlapRightMm: isLast  ? 0 : overlapMm,
});
stripMinX = stripMaxX - overlapMm;
}
return { type: 'multi-strip-vertical', rollWidthMm, overlapMm, stripCount, strips };
};
WandExport.planPrintStrategies = function (bounds, options) {
options = options || {};
if (!bounds || !Number.isFinite(bounds.widthMm) || !Number.isFinite(bounds.heightMm)) {
return { recommended: null, strategies: [] };
}
const W = bounds.widthMm;
const H = bounds.heightMm;
const overlap = WandExport.STRIP_OVERLAP_MM;
const presetWidths = options.availableWidthsMm || WandExport.COMMON_PLOTTER_WIDTHS_MM;
const candidateWidths = [];
const seenWidths = new Set();
const customRoll = options.customRollWidthMm;
if (typeof customRoll === 'number' &&
typeof WandExport.isValidCustomRollWidthMm === 'function' &&
WandExport.isValidCustomRollWidthMm(customRoll)) {
candidateWidths.push(customRoll);
seenWidths.add(customRoll);
}
for (const w of presetWidths) {
if (!seenWidths.has(w)) {
candidateWidths.push(w);
seenWidths.add(w);
}
}
const strategies = [];
for (const rollW of candidateWidths) {
const fitsVert  = W <= rollW;          // composition fits roll width as-is
const fitsRot   = H <= rollW;          // composition rotated 90° fits
if (fitsVert) {
strategies.push({
id: `single-roll-${rollW}`,
kind: 'single-roll',
label: `Rollenplot ${rollW} mm, 1 Bahn`,
rollWidthMm:  rollW,
pageWidthMm:  rollW,
pageHeightMm: H,
landscape:    false,
stripCount:   1,
seamCount:    0,
overlapMm:    0,
wasteMm2:     (rollW - W) * H,
warnings:     _warningsForRoll(rollW, H),
reason: 'Eine durchgehende Bahn ohne Naht.',
});
}
if (fitsRot && !fitsVert) {
strategies.push({
id: `single-roll-${rollW}-rotated`,
kind: 'single-roll-rotated',
label: `Rollenplot ${rollW} mm, 1 Bahn quer`,
rollWidthMm:  rollW,
pageWidthMm:  W,
pageHeightMm: rollW,
landscape:    true,
stripCount:   1,
seamCount:    0,
overlapMm:    0,
wasteMm2:     W * (rollW - H),
warnings:     _warningsForRoll(rollW, W),
reason: 'Eine durchgehende Bahn quer auf der Rolle.',
});
}
if (!fitsVert) {
const layout = WandExport.buildVerticalStripLayout(bounds, rollW, overlap);
if (layout) {
const stripCount = layout.stripCount;
strategies.push({
id: `multi-strip-vertical-${rollW}`,
kind: 'multi-strip-vertical',
label: `Rollenplot ${rollW} mm, ${stripCount} Bahnen senkrecht`,
rollWidthMm:  rollW,
pageWidthMm:  rollW,
pageHeightMm: H,
landscape:    false,
stripCount,
seamCount:    stripCount - 1,
overlapMm:    overlap,
wasteMm2:     (rollW * stripCount - W) * H,
warnings:     [`Manuelles Zusammensetzen entlang ${stripCount - 1} Naht/Nähten.`],
reason: 'Komposition breiter als die Rollenbreite — Bahnen senkrecht zusammenfügen.',
stripLayout:  layout,
strips:       layout.strips,
});
}
}
}
for (const sheet of SHEET_FORMATS) {
const fitsP = sheet.wMm >= W && sheet.hMm >= H;
const fitsL = sheet.hMm >= W && sheet.wMm >= H;
if (!fitsP && !fitsL) continue;
const landscape = !fitsP && fitsL;
strategies.push({
id: `sheet-${sheet.id}${landscape ? '-landscape' : ''}`,
kind: 'sheet',
label: `${sheet.id}${landscape ? ' Querformat' : ''}, 1 Blatt`,
pageWidthMm:  landscape ? sheet.hMm : sheet.wMm,
pageHeightMm: landscape ? sheet.wMm : sheet.hMm,
landscape,
stripCount: 1,
seamCount:  0,
overlapMm:  0,
wasteMm2:   (landscape ? sheet.hMm * sheet.wMm : sheet.wMm * sheet.hMm) - W * H,
warnings:   [],
reason:     `Komposition passt auf ein einzelnes ${sheet.id}-Blatt.`,
});
}
strategies.push({
id: 'tiled-a4',
kind: 'tiled-fallback',
label: 'A4-Schablone zum Zusammenkleben',
pageWidthMm:  210,
pageHeightMm: 297,
landscape:    false,
stripCount:   _estimateTileCount(W, H),
seamCount:    Math.max(0, _estimateTileCount(W, H) - 1),
overlapMm:    12,
wasteMm2:     0,    // tiled output has no paper waste — every tile is used
warnings:     [],
reason:       'Funktioniert immer — viele kleine A4-Seiten zusammenkleben.',
});
const ranked = [...strategies].sort(_rankCompare);
return { recommended: ranked[0] || null, strategies: ranked };
};
function _warningsForRoll(rollWidthMm, pageHeightMm) {
const warnings = [];
if (pageHeightMm > PAGE_SIZE_CEILING_MM) {
warnings.push(`PDF-Seitenlänge ${pageHeightMm.toFixed(0)} mm überschreitet ${PAGE_SIZE_CEILING_MM} mm — viele Viewer/RIPs zeigen nur bis 5 m an. Aufteilen erwägen.`);
}
return warnings;
}
function _estimateTileCount(widthMm, heightMm) {
const SAFE_W = 210 - 30; // 180
const SAFE_H = 297 - 30; // 267
const STEP_W = SAFE_W - 12;
const STEP_H = SAFE_H - 12;
const cols = Math.max(1, Math.ceil(widthMm  / STEP_W));
const rows = Math.max(1, Math.ceil(heightMm / STEP_H));
return cols * rows;
}
function _rankCompare(a, b) {
const KIND_ORDER = {
'single-roll':            0,
'single-roll-rotated':    1,
'multi-strip-vertical':   2,
'sheet':                  3,
'tiled-fallback':         4,
};
const ka = KIND_ORDER[a.kind] ?? 99;
const kb = KIND_ORDER[b.kind] ?? 99;
if (ka !== kb) return ka - kb;
if (a.stripCount !== b.stripCount) return a.stripCount - b.stripCount;
if (a.pageWidthMm !== b.pageWidthMm) return a.pageWidthMm - b.pageWidthMm;
return (a.wasteMm2 || 0) - (b.wasteMm2 || 0);
}
