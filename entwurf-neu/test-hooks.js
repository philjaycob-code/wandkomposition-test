(function () {
const params = new URLSearchParams(window.location.search);
if (params.get('test') !== '1') return;   // <-- production no-op gate
const TINY_PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
const SEED_ASSETS = [
{ id: 'asset-land-5',    fileName: 'asset-land-5.png',    w: 800, h: 600, rating: 5 },
{ id: 'asset-land-4',    fileName: 'asset-land-4.png',    w: 800, h: 600, rating: 4 },
{ id: 'asset-port-3',    fileName: 'asset-port-3.png',    w: 600, h: 800, rating: 3 },
{ id: 'asset-port-1',    fileName: 'asset-port-1.png',    w: 600, h: 800, rating: 1 },
{ id: 'asset-square-0',  fileName: 'asset-square-0.png',  w: 600, h: 600, rating: 0 },
{ id: 'asset-square-0b', fileName: 'asset-square-0b.png', w: 600, h: 600, rating: 0 },
];
const SEED_FRAMES = 3;
const SEED_USAGE = [
{ assetId: 'asset-land-5', frameIndex: 0 },
{ assetId: 'asset-land-5', frameIndex: 1 },
{ assetId: 'asset-port-3', frameIndex: 2 },
];
function ensureNamespace() {
if (!window.state) throw new Error('WandTest: state not initialized yet');
if (!window.WandImagePool) throw new Error('WandTest: WandImagePool not loaded');
WandImagePool.ensureState();
}
function makeAsset(spec) {
const now = new Date('2025-01-01T00:00:00Z').toISOString();
return {
id:               spec.id,
imageId:          'img-' + spec.id,
fileName:         spec.fileName,
displayName:      spec.fileName.replace(/\.[^.]+$/, ''),
mimeType:         'image/png',
sizeBytes:        100,
widthPx:          spec.w,
heightPx:         spec.h,
aspectRatio:      spec.w / spec.h,
thumbnailDataUrl: TINY_PNG,
rating:           spec.rating,
createdAt:        now,
updatedAt:        now,
};
}
function clearHistoryQuiet() {
if (window.state) {
state.history = [];
state.historyIndex = -1;
}
}
const WandTest = {
resetProject() {
ensureNamespace();
state.frames = [];
state.imageAssets = [];
state.selectedFrameId = null;
state.selectedFrameIds = new Set();
state.nextFrameId = 1;
state.violations = [];
WandImagePool.clearSelection?.();
WandImagePool._ensureSelectionState?.();
state.ui.imageStripFilter = 'all';
state.ui.imageStripRatingMin = 0;
state.ui.imageStripExpanded = true;   // smoke runs against expanded strip
clearHistoryQuiet();
if (typeof render === 'function') render();
WandImagePool.renderStrip?.();
},
seedBildpoolSmoke() {
this.resetProject();
state.imageAssets = SEED_ASSETS.map(makeAsset);
for (let i = 0; i < SEED_FRAMES; i++) {
const f = createFrame({ x: 20 + i * 80, y: 20,
hardware: { type: 'sawtooth', dropCm: 10, insetCm: null, measured: true, measuredUnderLoad: false } });
state.frames.push(f);
}
for (const u of SEED_USAGE) {
const frame = state.frames[u.frameIndex];
if (!frame) continue;
WandImagePool.applyAssetToFrame(u.assetId, frame.id);
}
clearHistoryQuiet();
if (typeof saveToHistory === 'function') saveToHistory();
if (typeof render === 'function') render();
WandImagePool.renderStrip?.();
},
seedExportSmoke() {
ensureNamespace();
state.wall = { ...(state.wall || {}), width: 200, height: 150 };
state.frames = [];
state.selectedFrameId = null;
state.selectedFrameIds = new Set();
state.nextFrameId = 1;
state.violations = [];
const mkFrame = (x, y, w, h, mounts, name) => ({
id:           'f' + state.nextFrameId++,
name:         name,
x, y, width: w, height: h,
color:        '#4361ee',
orientation:  w >= h ? 'landscape' : 'portrait',
shape:        'rectangle',
frameTypeId:  null,
mountOffset:  5,
mounts:       mounts,
hardware:     { type: 'custom-points', dropCm: null, insetCm: null, measured: true, measuredUnderLoad: false },
});
state.frames.push(
mkFrame(20,  30, 30, 40, [{ x: 15, y: 5 }],                 'Rahmen 1'),
mkFrame(70,  30, 40, 30, [{ x: 8, y: 5 }, { x: 32, y: 5 }], 'Rahmen 2'),
mkFrame(130, 30, 25, 25, [{ x: 12.5, y: 4 }],               'Rahmen 3'),
);
clearHistoryQuiet();
if (typeof saveToHistory === 'function') saveToHistory();
if (typeof render === 'function') render();
},
seedExportSmokeTileEdgeWarning() {
ensureNamespace();
state.wall = { ...(state.wall || {}), width: 200, height: 150 };
state.frames = [{
id:          'f-edge',
name:        'Edge Frame',
x:           0,
y:           5,
width:       30,
height:      15,
color:       '#4361ee',
orientation: 'landscape',
shape:       'rectangle',
frameTypeId: null,
mountOffset: 5,
mounts:      [{ x: 13.8, y: 5 }],
hardware:    { type: 'custom-points', dropCm: null, insetCm: null, measured: true, measuredUnderLoad: false },
}];
state.selectedFrameId = null;
state.selectedFrameIds = new Set();
state.nextFrameId = 2;
state.violations = [];
clearHistoryQuiet();
if (typeof saveToHistory === 'function') saveToHistory();
if (typeof render === 'function') render();
},
buildExportModel() {
ensureNamespace();
const warnings = [];
const model = WandExport.createExportModelFromState(state, {
selectedOnly: false,
onWarn: (m) => warnings.push(m),
onError: () => {},
});
return { model, warnings };
},
getSummary() {
ensureNamespace();
return {
assetCount: state.imageAssets.length,
frameCount: state.frames.length,
ratings: state.imageAssets.map(a => a.rating),
assetIds: state.imageAssets.map(a => a.id),
frameIds: state.frames.map(f => f.id),
usage: state.imageAssets.map(a => ({
id: a.id,
count: WandImagePool.getImageAssetUsage(a.id).count,
status: WandImagePool.getImageAssetStatus(a.id),
})),
};
},
getVisibleAssetIds() {
return Array.from(document.querySelectorAll('.image-asset-card[data-asset-id]'))
.filter(c => c.offsetParent !== null && c.getBoundingClientRect().width > 0)
.map(c => c.dataset.assetId);
},
getAssetRatings() {
ensureNamespace();
const out = {};
for (const a of state.imageAssets) out[a.id] = a.rating;
return out;
},
getSelectedAssetIds() {
ensureNamespace();
return [...(state.ui.selectedAssetIds || new Set())];
},
getFilterState() {
ensureNamespace();
return {
filterId: state.ui.imageStripFilter,
ratingMin: state.ui.imageStripRatingMin,
};
},
selectAssets(ids) {
ensureNamespace();
WandImagePool.setSelectedAssets(ids || []);
WandImagePool.renderStrip();
},
focusAsset(id) {
const card = document.querySelector(`.image-asset-card[data-asset-id="${id}"]`);
card?.focus({ preventScroll: true });
return !!card;
},
clickHeaderStar(n) {
const btn = document.querySelector(`[data-testid="bildpool-star-${n}"]`);
if (!btn) throw new Error(`WandTest: bildpool-star-${n} not found`);
btn.click();
},
openFilterDropdown() {
const btn = document.querySelector('[data-testid="bildpool-filter-button"]');
if (!btn) throw new Error('WandTest: bildpool-filter-button not found');
btn.click();
},
selectFilter(id) {
ensureNamespace();
state.ui.imageStripFilter = id;
WandImagePool.renderStrip();
},
};
window.WandTest = WandTest;
if (window.state) {
window.state.ui = window.state.ui || {};
window.state.ui.cameraAnimation = false;
}
console.log('[WandTest] hooks loaded');
})();
