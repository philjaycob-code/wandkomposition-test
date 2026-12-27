window.WandExport = window.WandExport || {};
WandExport.PRINTSHOP_PADDING_MM = 50;   // Print-shop bleed convention.
WandExport.TILED_PADDING_MM     = 40;   // Tile-safe-area padding.
WandExport.PREFLIGHT_PADDING_MM = 50;   // Matches printshop on purpose.
WandExport.getCompositionBoundsMm = function (frames) {
if (!frames || frames.length === 0) return null;
let minX =  Infinity, minY =  Infinity;
let maxX = -Infinity, maxY = -Infinity;
for (const f of frames) {
if (f.xMm < minX) minX = f.xMm;
if (f.yMm < minY) minY = f.yMm;
const fx = f.xMm + f.widthMm;
const fy = f.yMm + f.heightMm;
if (fx > maxX) maxX = fx;
if (fy > maxY) maxY = fy;
}
return { minX, minY, maxX, maxY, widthMm: maxX - minX, heightMm: maxY - minY };
};
WandExport.calculatePrintBounds = function (frames, options) {
if (!options || typeof options.paddingMm !== 'number') {
throw new Error('calculatePrintBounds: options.paddingMm is required (use PRINTSHOP_PADDING_MM / TILED_PADDING_MM / PREFLIGHT_PADDING_MM).');
}
const composition = WandExport.getCompositionBoundsMm(frames);
if (!composition) return null;
const pad = options.paddingMm;
let printMinX = composition.minX - pad;
let printMinY = composition.minY - pad;
let printMaxX = composition.maxX + pad;
let printMaxY = composition.maxY + pad;
if (options.wallMm && options.wallMm.widthMm > 0 && options.wallMm.heightMm > 0) {
if (printMinX < 0)                       printMinX = 0;
if (printMinY < 0)                       printMinY = 0;
if (printMaxX > options.wallMm.widthMm)  printMaxX = options.wallMm.widthMm;
if (printMaxY > options.wallMm.heightMm) printMaxY = options.wallMm.heightMm;
if (printMinX > composition.minX)        printMinX = composition.minX;
if (printMinY > composition.minY)        printMinY = composition.minY;
if (printMaxX < composition.maxX)        printMaxX = composition.maxX;
if (printMaxY < composition.maxY)        printMaxY = composition.maxY;
}
const print = {
minX:     printMinX,
minY:     printMinY,
maxX:     printMaxX,
maxY:     printMaxY,
widthMm:  printMaxX - printMinX,
heightMm: printMaxY - printMinY,
paddingMm: pad,
};
const placement = {
originXmm: print.minX,
originYmm: print.minY,
originXcm: print.minX / 10,
originYcm: print.minY / 10,
widthCm:   print.widthMm  / 10,
heightCm:  print.heightMm / 10,
};
return { composition, print, placement };
};
