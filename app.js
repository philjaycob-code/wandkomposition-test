function escHtml(s) {
if (typeof s === 'number') s = String(s);
if (typeof s !== 'string') return '';
return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
.replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function jsArg(v) { return escHtml(JSON.stringify(String(v))); }
function attrUrl(u) { return typeof u === 'string' && !u.includes('"') ? u : ''; }
(function() {
const MAX_VISIBLE_ERRORS = 3;
let errorCount = 0;
let errorBanner = null;
let errorList = null;
function ensureBanner() {
if (errorBanner) return;
errorBanner = document.createElement('div');
errorBanner.id = 'error-banner';
errorBanner.className = 'error-banner';
const header = document.createElement('div');
header.className = 'error-banner-header';
header.innerHTML = '<span class="error-banner-icon">' + WandIcons.svg('warning', 16) + '</span><span class="error-banner-title">Laufzeitfehler</span>';
const closeBtn = document.createElement('button');
closeBtn.className = 'error-banner-close';
closeBtn.textContent = '×';
closeBtn.title = 'Fehlermeldungen ausblenden';
closeBtn.onclick = () => { errorBanner.style.display = 'none'; };
header.appendChild(closeBtn);
errorList = document.createElement('div');
errorList.className = 'error-banner-list';
errorBanner.appendChild(header);
errorBanner.appendChild(errorList);
document.body.appendChild(errorBanner);
}
function addError(message, source, line) {
errorCount++;
ensureBanner();
errorBanner.style.display = '';
if (errorList.children.length >= MAX_VISIBLE_ERRORS) {
let overflow = errorBanner.querySelector('.error-banner-overflow');
if (!overflow) {
overflow = document.createElement('div');
overflow.className = 'error-banner-overflow';
errorList.appendChild(overflow);
}
const hidden = errorCount - MAX_VISIBLE_ERRORS;
overflow.textContent = `+ ${hidden} weitere Fehler (siehe Konsole)`;
return;
}
const entry = document.createElement('div');
entry.className = 'error-banner-entry';
const loc = source ? ` (${source.split('/').pop()}${line ? ':' + line : ''})` : '';
entry.textContent = message + loc;
errorList.appendChild(entry);
}
window.onerror = function(message, source, lineno) {
addError(String(message), source, lineno);
return false;
};
window.addEventListener('unhandledrejection', function(e) {
const msg = e.reason instanceof Error ? e.reason.message : String(e.reason);
addError('Promise: ' + msg);
});
})();
const CT = {
ALIGN_TOP:      { label: 'Obere Kanten ausrichten (Parallel)', axis: 'y', defaultPriority: 1, needsB: true,  needsVal: false },
ALIGN_BOTTOM:   { label: 'Untere Kanten ausrichten (Parallel)', axis: 'y', defaultPriority: 1, needsB: true,  needsVal: false },
ALIGN_LEFT:     { label: 'Linke Kanten ausrichten (Parallel)',  axis: 'x', defaultPriority: 1, needsB: true,  needsVal: false },
ALIGN_RIGHT:    { label: 'Rechte Kanten ausrichten (Parallel)', axis: 'x', defaultPriority: 1, needsB: true,  needsVal: false },
ALIGN_CENTER_V: { label: 'Vertikale Mitten ausrichten',         axis: 'y', defaultPriority: 1, needsB: true,  needsVal: false },
ALIGN_CENTER_H: { label: 'Horizontale Mitten ausrichten',       axis: 'x', defaultPriority: 2, needsB: true,  needsVal: false },
WALL_CENTER_H:        { label: 'Auf Wand horizontal zentriert',          axis: 'x', defaultPriority: 2, needsB: false, needsVal: false },
FIXED_BOTTOM_FLOOR:   { label: 'Unterkante Abstand vom Boden',           axis: 'y', defaultPriority: 2, needsB: false, needsVal: true, valLabelKey: 'distance' },
FIXED_TOP_CEILING:    { label: 'Oberkante Abstand von Decke',            axis: 'y', defaultPriority: 2, needsB: false, needsVal: true, valLabelKey: 'distance' },
OFFSET_LEFT_EDGE:     { label: 'Linke Kante B = Linke Kante A + Versatz', axis: 'x', defaultPriority: 2, needsB: true, needsVal: true, valLabelKey: 'offset' },
CENTER_ON_FRAME_H:    { label: 'B horizontal zentriert über A',           axis: 'x', defaultPriority: 2, needsB: true, needsVal: false },
GAP_H: { label: 'Horizontaler Abstand fixiert', axis: 'x', defaultPriority: 2, needsB: true, needsVal: true, valLabelKey: 'distance' },
GAP_V: { label: 'Vertikaler Abstand fixiert',   axis: 'y', defaultPriority: 2, needsB: true, needsVal: true, valLabelKey: 'distance' },
EQUAL_GAPS_H:    { label: 'Gleiche Abstände horizontal (A→B = C→D)', axis: 'x', defaultPriority: 2, needsB: true, needsCD: true, needsVal: false },
EQUAL_GAPS_V:    { label: 'Gleiche Abstände vertikal (A→B = C→D)',   axis: 'y', defaultPriority: 2, needsB: true, needsCD: true, needsVal: false },
SYMMETRIC_H:     { label: 'Symmetrisch gespiegelt',                   axis: 'x', defaultPriority: 2, needsB: true, needsVal: false },
CENTER_AT_FLOOR: { label: 'Mitte auf Höhe über Boden',                axis: 'y', defaultPriority: 2, needsB: false, needsVal: true, valLabelKey: 'distance' },
MIN_DIST_EDGE:   { label: 'Mindestabstand zum Wandrand',              axis: 'y', defaultPriority: 2, needsB: false, needsVal: true, valLabelKey: 'distance' },
};
function getCtValLabel(ctDef) {
if (!ctDef || !ctDef.valLabelKey) return '';
const unit = WandUnits.unitLabelParen();
if (ctDef.valLabelKey === 'distance') return `Abstand ${unit}`;
if (ctDef.valLabelKey === 'offset') return `Versatz ${unit}`;
return unit;
}
const FRAME_COLORS = [
'#4361ee','#e63946','#2a9d8f','#e9c46a','#f4a261',
'#9b5de5','#00b4d8','#e76f51','#57cc99','#c77dff',
];
const state = window.state = {
wall: { width: 430, height: 242, type: 'flat', staircase: { inputMode: 'points', startXcm: 0, startYcm: 201.5, endXcm: 430, endYcm: 72.5, runCm: 430, riseCm: 129, diagonalLengthCm: 449, risePercent: 30, direction: 'ascending', safetyDistanceCm: 20, showSafetyLine: true, showSafetyBand: true, snapToSafetyLine: true }, zones: [], hanging: { method: 'drill', railYCm: 3, cordMaxKg: null, railMaxKgPerM: null } },
frameTypes: [],   // Array<FrameType>
frames: [],       // Array<Frame>
constraints: [],
decisions: [],          // conflict-resolution log (conflicts.js), persisted
variants: [],          // named layout variants (variants.js), persisted
activeVariantId: null,
rooms: [],             // rooms and walls of the project (walls.js), persisted;
walls: [],             // the open wall is this state itself (its data: null)
activeWallId: null,
guides: [],
guideLocks: [],
selectedFrameId: null,
selectedFrameIds: new Set(),
marquee: null,
selectedTypeId: null,
selectedGuideId: null,
nextFrameId: 1,
nextConstraintId: 1,
nextTypeId: 1,
nextGuideId: 1,
nextGuideLockId: 1,
view: { pxPerCm: 1.5, panX: 40, panY: 40, zoom: 1.0 },
drag: null,
isPanning: false,
panStart: null,
showConstraintLines: true,
showDrillPoints: true,
showDimensions: true,
showImages: true,
snapGuides: { x: null, y: null },
violations: [],
history: [],
historyIndex: -1,
groups: [],
nextGroupId: 1,
selectedGroupId: null,
projectSettings: {
unitSystem: 'metric', // 'metric' | 'imperial'
},
imageAssets: [],
ui: {
imageStripExpanded: false,
imageStripFilter:   'all',   // 'all' | 'unused' | 'used'
selectedAssetId:    null,
},
};
function createFrameType(overrides = {}) {
const base = {
id: 'ft' + state.nextTypeId++,
source: 'project',
name: 'Neuer Typ',
shape: 'rectangle',
shortSide: 50,
longSide: 70,
outerWidthCm: 50,
outerHeightCm: 70,
imageWidthCm: null,
imageHeightCm: null,
brand: '',
model: '',
notes: '',
mountPreset: 'single-center',
mounts: null,  // null = legacy single centered mount
mountOffsetPortrait: 10,
mountOffsetLandscape: 10,
...overrides,
};
if (overrides.outerWidthCm  == null && overrides.shortSide != null) base.outerWidthCm  = overrides.shortSide;
if (overrides.outerHeightCm == null && overrides.longSide  != null) base.outerHeightCm = overrides.longSide;
if (overrides.hardware && overrides.mountOffsetLandscape === undefined) delete base.mountOffsetLandscape;
if (window.WandFrameTypes) {
return WandFrameTypes.normalize(base, { source: base.source });
}
return base;
}
function getTypeMounts(ft, orientation, width, height) {
const portrait = orientation !== 'landscape';
if (ft.hardware && ft.hardware.type === 'edge-only') return [];
if (ft.mounts && ft.mounts.length > 0) {
if (portrait) {
return ft.mounts.map(m => ({ x: m.fromLeft, y: m.fromTop }));
}
const wP = ft.shortSide, wL = ft.longSide, hL = ft.shortSide;
const top0 = ft.mounts[0].fromTop;
const drop = ft.landscapeDropCm != null ? ft.landscapeDropCm : top0;
return ft.mounts.map(m => {
let x;
if (Math.abs(m.fromLeft - wP / 2) < 0.01) x = wL / 2;
else if (m.fromLeft < wP / 2)             x = m.fromLeft;
else                                      x = wL - (wP - m.fromLeft);
const y = Math.min(hL, Math.max(0, drop + (m.fromTop - top0)));
return { x, y };
});
}
const yOff = portrait
? ft.mountOffsetPortrait
: (ft.landscapeDropCm != null ? ft.landscapeDropCm : ft.mountOffsetLandscape);
return [{ x: width / 2, y: yOff }];
}
function getFrameType(id) {
if (!id) return null;
const local = state.frameTypes.find(t => t.id === id);
if (local) return local;
if (window.WandFrameTypes) {
return WandFrameTypes.findFrameType(id, state);
}
return null;
}
function applyTypeToFrame(frame, typeId, orientation) {
if (typeId) delete frame.kind;                             // a frame type makes it a framed picture (kind.js)
const same = !!typeId && frame.frameTypeId === typeId;
frame.frameTypeId = typeId || null;
if (orientation) frame.orientation = orientation;
const ft = typeId ? getFrameType(typeId) : null;
if (!ft) return;
if (!same) delete frame.depthCm;                           // another frame has its own depth; the same one, only turned, keeps what was set for this picture
const portrait = frame.orientation !== 'landscape';
frame.width       = portrait ? ft.shortSide  : ft.longSide;
frame.height      = portrait ? ft.longSide   : ft.shortSide;
frame.shape = ft.shape || 'rectangle';
const typeMounts = getTypeMounts(ft, frame.orientation, frame.width, frame.height);
frame.mounts = typeMounts;
frame.mountOffset = typeMounts[0] ? typeMounts[0].y : ft.mountOffsetPortrait;
frame.hardware = ft.hardware ? { ...ft.hardware } : null;
if (frame.staircaseLineLocked && isStaircaseWall()) enforceStaircaseLineLock(frame);
}
function createFrame(overrides = {}) {
const id = 'f' + state.nextFrameId++;
const f = {
id,
name: 'Rahmen ' + (state.frames.length + 1),
frameTypeId: null,
orientation: 'portrait',
width: 50,
height: 70,
shape: 'rectangle',  // 'rectangle' | 'square' | 'circle' | 'oval' — copied from type on apply
mountOffset: 10,   // legacy single mount y-offset (kept for compat)
mounts: null,      // [{x: cm from left, y: cm from top}] or null = use mountOffset
x: 20 + Math.random() * 80,
y: 20 + Math.random() * 60,
color: FRAME_COLORS[state.frames.length % FRAME_COLORS.length],
locked: false,
staircaseLineLocked: false,
weightKg: null,    // own weight for the rail load check; null = use the type's / unknown
work: null,        // work data (artist, title, …) — works.js
imageDataUrl: null,
imageId: null,
imageAssetId: null,        // Reference into state.imageAssets (Bildpool)
thumbnailDataUrl: null,
...overrides,
};
if (!f.shape) f.shape = 'rectangle';
delete f._top;               // a copy is a new picture: it lies on top (drawOrder)
return f;
}
function getFrameImageUrl(f) {
if (f.imageAssetId && window.WandImagePool) {
const asset = WandImagePool.getAsset(f.imageAssetId);
if (asset && asset.imageId && window.WandLocalImages) {
const cached = WandLocalImages.getCachedObjectUrl(asset.imageId);
if (cached) return cached;
_imageComes(asset.imageId);
return null;
}
}
if (f.imageId && window.WandLocalImages) {
const cached = WandLocalImages.getCachedObjectUrl(f.imageId);
if (cached) return cached;
_imageComes(f.imageId);
return null;
}
return f.imageDataUrl || null;
}
var _imagesAsked = new Set(), _imagesDue = 0;      // var: render() may run before this line
function _imageComes(id) {
if (_imagesAsked.has(id)) return;
_imagesAsked.add(id);
WandLocalImages.getImageObjectUrl(id).then(url => {
_imagesAsked.delete(id);
if (url && !_imagesDue) _imagesDue = setTimeout(() => { _imagesDue = 0; render(); }, 16);
}, e => { _imagesAsked.delete(id); console.warn('[WandLocalImages]', e); });
}
function frameHasImage(f) {
return !!(f.imageAssetId || f.imageId || f.imageDataUrl);
}
function getFrameMounts(f) {
if (f.mounts && f.mounts.length > 0) return f.mounts;
return [{ x: f.width / 2, y: f.mountOffset }];
}
function getFrameDrillMounts(f, s) {
if (window.WandHardware && !WandHardware.hasDrillPoints(f, s)) return [];
return getFrameMounts(f);
}
function getFrameHoles(f, s = state) {
if (window.WandRail && WandRail.isRail(s)) return [];               // on cords nothing is drilled for a picture (HK-4); the screws of a ledge are its own
if (window.WandExport && WandExport.hangs && WandExport.hangs(f, s)) return [];      // its nail is in the wall, and nobody noted with which hook (HK-7)
const hook = window.WandMounting ? WandMounting.hookCm(s) : 0, mounts = getFrameDrillMounts(f, s);
return hook ? mounts.map(m => ({ ...m, y: m.y - hook })) : mounts;
}
function _markFrameMountsMeasured(f) {
f.hardware = { type: 'custom-points', dropCm: null, insetCm: null, measured: true, measuredUnderLoad: false };
}
const MAX_MOUNTS = 6;
function _resolveTypeMountsForFrame(f) {
if (!f || !f.frameTypeId) return null;
const ft = getFrameType(f.frameTypeId);
if (!ft) return null;
return getTypeMounts(ft, f.orientation, f.width, f.height);
}
function _frameMountsAreCustom(f) {
const baseline = _resolveTypeMountsForFrame(f);
if (!baseline) return true;
const cur = getFrameMounts(f);
if (baseline.length !== cur.length) return true;
const TOL = 0.01; // cm — absorbs floating-point noise
for (let i = 0; i < cur.length; i++) {
if (Math.abs(cur[i].x - baseline[i].x) > TOL) return true;
if (Math.abs(cur[i].y - baseline[i].y) > TOL) return true;
}
return false;
}
function _clampMountToFrame(f, x, y) {
const cx = Math.max(0, Math.min(x, f.width));
const cy = Math.max(0, Math.min(y, f.height));
return { x: cx, y: cy, clamped: (cx !== x || cy !== y) };
}
function renderMountEditor(f) {
const list      = document.getElementById('fe-mounts-list');
const sourceEl  = document.getElementById('fe-mounts-source');
const addBtn    = document.getElementById('fe-mounts-add');
const resetBtn  = document.getElementById('fe-mounts-reset');
const labelEl   = document.getElementById('fe-mounts-label');
if (!list) return;
const mounts = getFrameDrillMounts(f);
if (labelEl) labelEl.textContent = _zh('Aufhänger', 'Aufhängung');
if (sourceEl) {
if (!f.frameTypeId) {
sourceEl.textContent = _zh('Ohne Rahmentyp', 'Frei (kein Rahmentyp)');
sourceEl.classList.add('is-custom');
sourceEl.style.display = '';
} else if (_frameMountsAreCustom(f)) {
sourceEl.textContent = _zh('Angepasst', 'Benutzerdefiniert');
sourceEl.classList.add('is-custom');
sourceEl.style.display = '';
} else {
sourceEl.textContent = 'Vom Rahmentyp';
sourceEl.classList.remove('is-custom');
sourceEl.style.display = '';
}
if (window.WandHardware) {
const hw = f.hardware;
const st = WandHardware.frameStatus(f);
const kind = hw ? WandHardware.SHORT_LABELS[hw.type] : _zh('angenommen', 'Standardwert');
sourceEl.textContent += ` · ${kind} · ${WandHardware.STATUS_LABELS[st]}`;
sourceEl.dataset.hwStatus = st;
}
}
if (!mounts.length) {
list.innerHTML = `<div class="mount-editor-empty">${_zh('Kein Aufhänger. Der Plan zeigt kein Loch.', 'Keine Bohrpunkte. Dieses Bild wird nur über seine Rahmenkanten geplant.')}</div>`;
if (addBtn) addBtn.disabled = false;
if (resetBtn) resetBtn.disabled = !f.frameTypeId;
return;
}
const canRemove = mounts.length > 1;
list.innerHTML = mounts.map((m, i) => {
const id = 'D' + String(i + 1).padStart(2, '0');
return `
      <div class="mount-editor-block" data-mount-idx="${i}">
        <div class="mount-editor-header">
          <span class="mount-editor-id">${id}</span>
          <button type="button" class="mount-editor-remove" data-mount-action="remove" data-mount-idx="${i}"
                  title="${_zh('Aufhänger löschen', 'Bohrpunkt entfernen')}" aria-label="${_zh('Aufhänger löschen', 'Bohrpunkt entfernen')}"
                  ${canRemove ? '' : 'disabled'}>×</button>
        </div>
        <div class="mount-editor-fields">
          <label for="fe-mount-${i}-x">Von links</label>
          <input id="fe-mount-${i}-x" type="number" step="0.1" min="0"
                 data-mount-idx="${i}" data-mount-field="x"
                 inputmode="decimal" autocomplete="off">
          <label for="fe-mount-${i}-y">Von oben</label>
          <input id="fe-mount-${i}-y" type="number" step="0.1" min="0"
                 data-mount-idx="${i}" data-mount-field="y"
                 inputmode="decimal" autocomplete="off">
        </div>
      </div>`;
}).join('');
const asks = _asksForNail();
mounts.forEach((m, i) => {
for (const a of ['x', 'y']) {
const el = document.getElementById(`fe-mount-${i}-${a}`);
if (asks && !WandNail.knows(f, i, a) && (a === 'y' || mounts.length > 1 || WandNail.side(f) != null)) { WandUnits.setInputValue(el, null); el.placeholder = 'messen'; }
else WandUnits.setInputValue(el, asks && a === 'x' && mounts.length === 1 && WandNail.side(f) == null ? f.width / 2 : m[a]);
}
});
if (addBtn)   addBtn.disabled   = mounts.length >= MAX_MOUNTS;
if (resetBtn) resetBtn.disabled = !f.frameTypeId;
}
const _asksForNail = () => !!(window.WandHome && WandHome.on() && window.WandNail);
function _applyMountEdit(f, idx, field, rawCm) {
if (!f) return false;
const mountsCopy = getFrameMounts(f).map(m => ({ x: m.x, y: m.y }));
if (!mountsCopy[idx]) return false;
let val = parseFloat(rawCm);
if (!isFinite(val)) val = mountsCopy[idx][field];
const before = { x: mountsCopy[idx].x, y: mountsCopy[idx].y };
if (field === 'x') {
const c = _clampMountToFrame(f, val, before.y);
mountsCopy[idx].x = c.x; mountsCopy[idx].y = c.y;
f.mounts = mountsCopy;
return c.clamped || (Math.abs(c.x - val) > 1e-6);
} else if (field === 'y') {
const c = _clampMountToFrame(f, before.x, val);
mountsCopy[idx].x = c.x; mountsCopy[idx].y = c.y;
f.mounts = mountsCopy;
return c.clamped || (Math.abs(c.y - val) > 1e-6);
}
return false;
}
function _addMountToFrame(f) {
if (!f) return false;
const cur = getFrameDrillMounts(f);
if (cur.length >= MAX_MOUNTS) return false;
const next = {
x: f.width / 2,
y: (cur[0] && isFinite(cur[0].y)) ? cur[0].y : Math.min(10, f.height),
};
const c = _clampMountToFrame(f, next.x, next.y);
next.x = c.x; next.y = c.y;
const copy = cur.map(m => ({ x: m.x, y: m.y })), known = _asksForNail() && cur.map((m, i) => ({ x: WandNail.knows(f, i, 'x'), y: WandNail.knows(f, i, 'y') }));
copy.push(next);
f.mounts = copy;
if (known) WandNail.keep(f, known, k => (k < cur.length ? k : null)); else _markFrameMountsMeasured(f);
return true;
}
function _removeMountFromFrame(f, idx) {
if (!f) return false;
const cur = getFrameMounts(f);
if (cur.length <= 1) return false;
if (idx < 0 || idx >= cur.length) return false;
const copy = cur.map(m => ({ x: m.x, y: m.y })), known = _asksForNail() && cur.map((m, i) => ({ x: WandNail.knows(f, i, 'x'), y: WandNail.knows(f, i, 'y') }));
copy.splice(idx, 1);
f.mounts = copy;
if (known) WandNail.keep(f, known, k => (k < idx ? k : k + 1)); else _markFrameMountsMeasured(f);
return true;
}
function _resetMountsFromType(f) {
if (!f) return false;
const baseline = _resolveTypeMountsForFrame(f);
if (!baseline) return false;
f.mounts = baseline.map(m => ({ x: m.x, y: m.y }));
const ft = getFrameType(f.frameTypeId);
f.hardware = ft && ft.hardware ? { ...ft.hardware } : null;
return true;
}
(function bindMountEditor() {
const root = document.getElementById('fe-mounts-section');
if (!root || root._wandMountBound) return;
root._wandMountBound = true;
const subtleToast = (msg) => {
if (typeof showSelectionBlockedToast === 'function') {
showSelectionBlockedToast({ message: msg });
} else if (typeof window.showToast === 'function') {
window.showToast(msg);
}
};
root.addEventListener('change', (e) => {
const inp = e.target.closest('input.mount-editor-input, [data-mount-field]');
if (!inp || !inp.dataset || inp.dataset.mountField == null) return;
const f = state.selectedFrameId ? getFrame(state.selectedFrameId) : null;
if (!f) return;
const idx   = parseInt(inp.dataset.mountIdx, 10);
const field = inp.dataset.mountField;
const cm    = WandUnits.getInputValue(inp.id);
if (!Number.isFinite(cm)) { WandUnits.sayUnread(inp); refreshUI(); return; }      // no figure, or emptied: nothing was measured (MZ-1)
const clamped = _applyMountEdit(f, idx, field, cm);
if (_asksForNail() && !WandHardware.isMeasured(f)) WandNail.typed(f, idx, field); else _markFrameMountsMeasured(f);
applyAndCommit();
saveToHistory();
refreshUI();
if (clamped) subtleToast(_zh('Aufhänger bleibt im Rahmen. Prüf die Zahl.', 'Bohrpunkt wurde innerhalb des Rahmens gehalten.'));
});
root.addEventListener('click', (e) => {
const btn = e.target.closest('button[data-mount-action], #fe-mounts-add, #fe-mounts-reset');
if (!btn) return;
const f = state.selectedFrameId ? getFrame(state.selectedFrameId) : null;
if (!f) return;
if (btn.id === 'fe-mounts-add') {
if (!_addMountToFrame(f)) return;
} else if (btn.id === 'fe-mounts-reset') {
if (!_resetMountsFromType(f)) return;
} else if (btn.dataset.mountAction === 'remove') {
const idx = parseInt(btn.dataset.mountIdx, 10);
if (!_removeMountFromFrame(f, idx)) return;
} else {
return;
}
applyAndCommit();
saveToHistory();
refreshUI();
});
})();
function getFrame(id) { return state.frames.find(f => f.id === id); }
function frameEdges(f) {
const mounts = getFrameMounts(f);
const m0 = mounts[0]; // primary mount (used for legacy single-drill references)
return {
left:    f.x,
right:   f.x + f.width,
top:     f.y,
bottom:  f.y + f.height,
centerX: f.x + f.width  / 2,
centerY: f.y + f.height / 2,
drillX:  f.x + m0.x,
drillY:  f.y + m0.y,
mounts:  mounts, // all mount points [{x, y}] relative to frame
};
}
function drillFromFloor(f) { return state.wall.height - frameEdges(f).drillY; }
function drillFromRight(f)  { return state.wall.width  - frameEdges(f).drillX; }
function solve(movedFrameIds = null, passThrough = false) {
const moved = Array.isArray(movedFrameIds) ? movedFrameIds : (movedFrameIds ? [movedFrameIds] : []), last = state.ui && state.ui._lastSolvedPos, r = _solveShaped(moved, passThrough, last);
return _together(moved, passThrough, isStaircaseWall() ? _onItsLine(moved, passThrough, r, last) : r, last);
}
function _together(moved, passThrough, r, last) {
const own = _own(moved), was = _then.at;
const halt = isStaircaseWall() && (r.stop || []).length > 0 && own.some(id => getFrame(id).staircaseLineLocked);
if (own.length < 2 || !(halt || (r.edge || r.high || []).length)) return r;
const F = moved.map(getFrame), hand = F.filter(f => own.includes(f.id) && !f.locked), fixed = f => f.staircaseLineLocked && isStaircaseWall();
if (!F.every(f => was.has(f.id) && was.get(f.id).width === f.width && was.get(f.id).height === f.height)) return r;
const by = k => hand.filter(f => k === 'x' || !fixed(f)).map(f => f[k] - was.get(f.id)[k]), way = { x: by('x'), y: by('y') };
if (['x', 'y'].some(k => way[k].some(v => Math.abs(v - way[k][0]) > 0.02))) return r;      // each to a place of its own
const there = (q, f) => (q.solved ? q.pos[f.id] : f);
const line = r.line || [], stops = [...(r.edge || []), ...(r.high || [])], beyond = f => ['x', 'y'].some(k => way[k].length && (f[k] - there(r, f)[k]) * Math.sign(way[k][0]) > 0.005 && ((halt && k === 'x') || _atEdge({ ...f, ...there(r, f) }, k)));
const at = F.filter(f => (stops.includes(f.id) && !line.includes(f.id)) || ((line.length || halt) && beyond(f))).map(f => f.id);
if (!at.length) return r;
const { rules } = _rulesNow(moved), block = getDistanceClusterForFrames(at, getBindingDistanceRules(moved)), short = {}, stood = {}, least = (f, k) => (way[k].length ? (f[k] - there(r, f)[k]) * Math.sign(way[k][0]) : 0);
const on = _ksHangsOn(getBindingDistanceRules(moved), own, new Set(moved.filter(id => !own.includes(id)))), party = at.flatMap(id => { const up = []; for (let q = id; q; q = on.get(q)) up.push(q); return up; });
for (const k of ['x', 'y']) { const by = WandSolver.tied({ constraints: rules.filter(c => WandRules.axis(c, CT) === k) }, party), held = hand.filter(f => block.includes(f.id) && (by.has(f.id) || (r.high || []).length)); short[k] = Math.max(0, ...held.map(f => least(f, k))); stood[k] = held.filter(f => least(f, k) > short[k] - 0.005); }
const rest = F.filter(f => !f.locked);
if (!['x', 'y'].some(k => short[k] >= 0.005 && hand.some(f => (k === 'x' || !fixed(f)) && least(f, k) < short[k] - 0.005))) return r;
const asked = rest.map(f => [f, f.x, f.y]), ui = state.ui = state.ui || {}, after = ui._lastSolvedPos;
for (const f of rest) { for (const k of ['x', 'y']) if (way[k].length) f[k] -= Math.sign(way[k][0]) * Math.min(Math.max(0, (f[k] - was.get(f.id)[k]) * Math.sign(way[k][0])), short[k]); if (fixed(f)) enforceStaircaseLineLock(f); }
try {
ui._lastSolvedPos = last;
const n = _solveShaped(moved, passThrough, last), q = isStaircaseWall() ? _onItsLine(moved, passThrough, n, last) : n;
if (!['x', 'y'].every(k => short[k] < 0.005 || stood[k].every(f => Math.abs(there(q, f)[k] - there(r, f)[k]) < 0.05))) { ui._lastSolvedPos = after; return r; }
return { ...q, pos: { ...q.pos, ...Object.fromEntries(F.map(f => { const p = there(q, f); return [f.id, { x: p.x, y: p.y }]; })) }, solved: true, edge: line.length ? at : r.edge, high: r.high, stop: r.stop, line: r.line };
} finally { for (const [f, x, y] of asked) { f.x = x; f.y = y; } }
}
function _solveShaped(moved, passThrough, last) {
const r = _solveOnWall(moved, passThrough);
return moved.length && window.WandShape && WandShape.slope(state.wall) ? _underSlope(moved, passThrough, r, last) : r;
}
const _aboveSlope = f => (WandShape.reach(f) || { cm: -Infinity }).cm;
function _underSlope(moved, passThrough, r, last) {
const was = _then.at, own = _own(moved), F = moved.map(getFrame);
if (state.constraints.some(c => (_then.rules.get(c.id) || {}).key !== _wcRuleKey(c))) return r;      // a new figure for a rule: refused as a whole (commitInlineGapEdit)
if (!F.every(f => f && was.has(f.id) && was.get(f.id).width === f.width && was.get(f.id).height === f.height)) return r;
const there = (q, f) => (q.pos[f.id] && (q.solved || !moved.includes(f.id)) ? { ...f, x: q.pos[f.id].x, y: q.pos[f.id].y } : f);
const along = state.frames.filter(f => !own.includes(f.id) && was.has(f.id)), up = (q, f) => _aboveSlope(there(q, f)) - Math.max(0, _aboveSlope({ ...f, ...was.get(f.id) }));
const high = along.filter(f => up(r, f) > 0.05).map(f => f.id), tied = high.length && WandSolver.tied(state, high), go = high.length ? F.filter(f => tied.has(f.id)) : [];
if (!go.length) return r;
const asked = go.map(f => ({ x: f.x, y: f.y })), ui = state.ui = state.ui || {}, from = f => was.get(f.id), far = k => go.some((f, i) => Math.abs(asked[i][k] - from(f)[k]) > 0.005);
const put = part => go.forEach((f, i) => { for (const k of ['x', 'y']) f[k] = from(f)[k] + (asked[i][k] - from(f)[k]) * part[k]; });
const go_ = part => {
put(part); ui._lastSolvedPos = last;
const q = _solveOnWall(moved, passThrough), at = moved.map(id => [id, there(q, getFrame(id))]);
return { q: { ...q, pos: { ...q.pos, ...Object.fromEntries(at.map(([id, p]) => [id, { x: p.x, y: p.y }])) }, solved: true }, up: Math.max(...along.map(f => up(q, f))), last: ui._lastSolvedPos };
};
const ways = [far('x') && (t => ({ x: t, y: 1 })), far('y') && (t => ({ x: 1, y: t }))].filter(Boolean), both = t => ({ x: t, y: t });
const least = way => {                                   // the farthest it can go this way
let lo = 0, hi = 1, a = go_(way(0)), top = Math.max(...high.map(id => up(r, getFrame(id))));
if (a.up > 0.05) return null;
const start = a, short = t => Math.max(...go.map((f, i) => Math.hypot(...['x', 'y'].map(k => (asked[i][k] - from(f)[k]) * (1 - way(t)[k])))));
for (let i = 0; i < 16 && a.up < -0.01 && short(lo) - short(hi) > 0.005; i++) {      // the slope is straight: mostly there with the second try
const t = lo + (hi - lo) * Math.min(0.95, Math.max(0.05, -a.up / (top - a.up))), m = go_(way(t));
if (m.up > 0) { hi = t; top = m.up; } else { lo = t; a = m; }
}
return short(0) - short(lo) < 0.06 ? { ...start, short: short(0) } : { ...a, short: short(lo) };      // it stands there already: no hair farther, no undo step
};
const best = ways.map(least).filter(Boolean).sort((p, q) => p.short - q.short)[0] || (ways.length > 1 && least(both)) || null;
go.forEach((f, i) => Object.assign(f, asked[i]));
if (!best) { ui._lastSolvedPos = r.solved ? r.pos : last; return r; }
ui._lastSolvedPos = best.last;
return { ...best.q, edge: [...new Set([...(best.q.edge || []), ...high])], high };
}
function _offLine(f, tol = _DROP_TOL) {
if (!f.staircaseLineLocked || f.locked || !isStaircaseWall()) return false;
const line = { ...f, y: NaN };
enforceStaircaseLineLock(line);
return Math.abs(line.y - f.y) > tol;
}
const _lineFrames = () => (!isStaircaseWall() ? [] : state.frames.filter(f => { const w = f.staircaseLineLocked && !f.locked && _then.at.get(f.id); return !!w && _onStairLine({ ...f, ...w }); }));
function _toItsLine(frames) {
if (isStaircaseWall()) for (const f of frames) { const t = f.staircaseLineLocked && !f.locked && _then.at.get(f.id); if (t && ['x', 'y', 'width', 'height'].some(k => Math.abs(f[k] - t[k]) > 0.005)) { enforceStaircaseLineLock(f); if (Math.abs(f.y - t.y) < 1e-6) f.y = t.y; } }      // where it was: exactly there, so it is no undo step
}
function _byTheLine(ids, own, before) {
const is = id => { const f = getFrame(id); return !!f && !!f.staircaseLineLocked && !f.locked && _onStairLine({ ...f, ...before(id) }); };
if (!isStaircaseWall() || !ids.some(is)) return new Set();
const on = _ksHangsOn(getBindingDistanceRules(own), [...own].sort((a, b) => is(b) - is(a)), new Set(ids.filter(id => !own.includes(id))));
return new Set(ids.filter(id => { let by = id; while (by && !is(by)) by = on.get(by); return !!by; }));
}
function _withTheFixed(moved, own, before) {
const along = isStaircaseWall() ? moved.filter(id => !own.includes(id)) : [], is = id => { const f = getFrame(id); return !!f && !!f.staircaseLineLocked && !f.locked && !!before(id) && _onStairLine({ ...f, ...before(id) }); };
if (!along.length || !moved.some(is)) return;
const on = _ksHangsOn(getBindingDistanceRules(own), [...own].sort((a, b) => is(b) - is(a)), new Set(along));
for (const id of along) {
let by = on.get(id);
while (by && !is(by)) by = on.get(by);
const f = getFrame(id);
if (by && before(id) && !is(id) && Math.abs(f.y - before(id).y) > 0.005) f.y = before(id).y + getFrame(by).y - before(by).y;
}
}
function _onItsLine(moved, passThrough, r, last) {
const fixed = _lineFrames(), was = _then.at, own = _own(moved), ui = state.ui = state.ui || {};
if (!fixed.length || _then.wall !== _wallSize()) return r;
const there = (q, f, ids = moved) => (q.pos[f.id] && (q.solved || !ids.includes(f.id)) ? { ...f, x: q.pos[f.id].x, y: q.pos[f.id].y } : f), off = q => fixed.filter(f => _offLine(there(q, f), 0.005));
if (!off(r).length) return r;
const slide = q => {
const ids = [...moved], put = [], meant = _meant;
let on = q;
_meant = own.length ? own : _meant;
try {
for (let i = 0; i < 3; i++) {
const more = off(on).filter(f => !moved.includes(f.id));
if (!more.length) break;
for (const f of more) { if (!ids.includes(f.id)) { ids.push(f.id); put.push([f, f.x, f.y]); } f.x = there(on, f, moved).x; enforceStaircaseLineLock(f); }
ui._lastSolvedPos = last;
const n = _solveShaped(ids, passThrough, last), pos = { ...n.pos };
if (!n.solved) for (const [f] of put) pos[f.id] = { x: f.x, y: f.y };
on = { ...n, pos };
}
} finally { _meant = meant; for (const [f, x, y] of put) { f.x = x; f.y = y; } }
return on;
};
const free = slide(r);
if (!off(free).length) return free;
const F = moved.map(getFrame), bad = off(free), tied = window.WandSolver ? WandSolver.tied(state, bad.map(f => f.id)) : new Set(bad.map(f => f.id)), go = F.filter(f => tied.has(f.id));
const same = f => was.has(f.id) && was.get(f.id).width === f.width && was.get(f.id).height === f.height;
if (!moved.length || !F.every(f => same(f) || !tied.has(f.id)) || state.constraints.some(c => (_then.rules.get(c.id) || {}).key !== _wcRuleKey(c))) { ui._lastSolvedPos = r.solved ? r.pos : last; return r; }
const asked = go.map(f => ({ x: f.x, y: f.y })), from = f => was.get(f.id), far = k => go.some((f, i) => !(k === 'y' && fixed.includes(f)) && Math.abs(asked[i][k] - from(f)[k]) > 0.005);      // the height of a fixed one is asked by the line, not by the hand
const go_ = part => {
go.forEach((f, i) => { for (const k of ['x', 'y']) f[k] = from(f)[k] + (asked[i][k] - from(f)[k]) * part[k]; if (fixed.includes(f)) enforceStaircaseLineLock(f); });
ui._lastSolvedPos = last;
const q = slide(_solveShaped(moved, passThrough, last)), at = moved.map(id => [id, there(q, getFrame(id))]);
return { q: { ...q, pos: { ...q.pos, ...Object.fromEntries(at.map(([id, p]) => [id, { x: p.x, y: p.y }])) }, solved: true }, ok: !off(q).length, last: ui._lastSolvedPos };
};
const ways = [far('x') && (t => ({ x: t, y: 1 })), far('y') && (t => ({ x: 1, y: t }))].filter(Boolean), both = t => ({ x: t, y: t });
const least = way => {
const start = go_(way(0)), short = t => Math.max(...go.map((f, i) => Math.hypot(...['x', 'y'].map(k => (asked[i][k] - from(f)[k]) * (1 - way(t)[k])))));
if (!start.ok) return null;
let lo = 0, hi = 1, a = start;
for (let i = 0; i < 16 && short(lo) - short(hi) > 0.005; i++) { const t = (lo + hi) / 2, m = go_(way(t)); if (m.ok) { lo = t; a = m; } else hi = t; }
if (r.stop && r.stop.length && lo) {                   // the solver lets it touch a window by a hair: right beside it, where it was first stopped if that is as far
const i = go.findIndex((f, i) => Math.abs(asked[i].x - from(f).x) > 0.005), x = i < 0 ? 0 : (there(r, go[i]).x - from(go[i]).x) / (asked[i].x - from(go[i]).x);
for (const t of [x, lo - lo * 0.05 / (short(0) - short(lo))]) if (t > 0 && t < 1 && short(t) - short(lo) < 0.06) { const m = go_(way(t)); if (m.ok) { lo = t; a = m; break; } }
}
return short(0) - short(lo) < 0.06 ? { ...start, short: short(0) } : { ...a, short: short(lo) };
};
const leads = fixed.filter(f => tied.has(f.id)), along = t => {
go.forEach((f, i) => { f.x = from(f).x + (asked[i].x - from(f).x) * t; f.y = from(f).y; if (fixed.includes(f)) enforceStaircaseLineLock(f); });
const put = go.map(f => f.x), rest = leads.map(f => [f, f.x, f.y]), ids = [...leads.map(f => f.id), ...moved.filter(id => !leads.some(f => f.id === id))], meant = _meant;
ui._lastSolvedPos = last;
const first = _solveShaped(moved, passThrough, last);
let q;
_meant = leads.map(f => f.id);
try { for (const f of leads) { f.x = there(first, f).x; enforceStaircaseLineLock(f); } ui._lastSolvedPos = last; q = _solveShaped(ids, passThrough, last); q = { ...q, pos: { ...q.pos, ...Object.fromEntries(ids.map(id => { const p = there(q, getFrame(id), ids); return [id, { x: p.x, y: p.y }]; })) }, solved: true }; }
finally { _meant = meant; for (const [f, x, y] of rest) { f.x = x; f.y = y; } }
const at = go.map(f => q.pos[f.id]);
return { q, ok: !off(q).length && at.every((p, i) => Math.abs(p.x - put[i]) < 0.01), last: ui._lastSolvedPos, short: Math.max(...at.map((p, i) => Math.hypot(asked[i].x - p.x, asked[i].y - p.y))) };
};
const sideways = () => {
if (!go.length || !far('x')) return null;
let a = along(1), no = a;
if (a.ok) return { ...a, there: true };
a = along(0);
if (!a.ok || go.some(f => Math.abs(a.q.pos[f.id].y - from(f).y) > 0.06)) return null;      // its rules are not met here: it would jump
const start = a, most = Math.max(...go.map((f, i) => Math.abs(asked[i].x - from(f).x)));
let lo = 0, hi = 1;
for (let i = 0; i < 16 && (hi - lo) * most > 0.005; i++) { const t = (lo + hi) / 2, m = along(t); if (m.ok) { lo = t; a = m; } else { hi = t; no = m; } }
return { ...(lo * most < 0.06 ? start : a), no };
};
const side = sideways(), all = side && side.there && (side.short < 0.06 || !far('y')) ? [] : ways.map(least).filter(Boolean);
const best = [...all, side].filter(Boolean).sort((p, q) => p.short - q.short)[0] || (ways.length > 1 && go.length && least(both)) || null;
go.forEach((f, i) => Object.assign(f, asked[i]));
const line = bad.map(f => f.id).filter(id => !own.includes(id));
if (!best) {                                             // a rule that is not met tears it off wherever they go: nobody of them moves
const pos = { ...r.pos };
for (const f of moved.map(getFrame)) { const p = there(r, f); pos[f.id] = { x: p.x, y: p.y }; }
for (const f of state.frames) if (tied.has(f.id) && was.has(f.id)) pos[f.id] = { x: was.get(f.id).x, y: was.get(f.id).y };
ui._lastSolvedPos = last;
return { ...r, pos, solved: true, edge: line, stop: [], out: [], line };
}
ui._lastSolvedPos = best.last;
if (best === side) {
if (side.there && !far('y')) return best.q;            // it got where it was sent, its height comes from the rule
const no = (side.no && side.no.q) || best.q, edge = no.edge || [], stop = no.stop || [];
if (edge.length || stop.length) return { ...best.q, edge, stop, high: no.high };
return { ...best.q, edge: line, line };
}
return { ...best.q, edge: [...new Set([...(best.q.edge || []), ...line])], stop: best.q.stop && best.q.stop.length ? best.q.stop : r.stop, line };
}
function _solveOnWall(moved, passThrough) {
const now = _rulesNow(moved);
if (window.WandSolver && WandSolver.getSolverId(state) === 'kiwi') return solveWithKiwi(moved, passThrough, now);
return _legacyWithRules(moved, now);
}
let _then = { wall: '', zones: '', at: new Map(), rules: new Map() };
const _wallSize = () => `${state.wall.width}x${state.wall.height}`;
const _zonesNow = () => JSON.stringify((state.wall.zones || []).map(z => [z.id, z.kind, z.x, z.y, z.width, z.height, z.clearanceCm]));
const _met = (c, at, tol = 0.05) => _evaluateRule(c, at, state.wall, tol).pass;
function rememberRules() {
if (!window.WandChecks || !window.WandConflicts || (state.drag && state.drag.active)) return;
const at = new Map(state.frames.map(f => [f.id, { id: f.id, x: f.x, y: f.y, width: f.width, height: f.height }]));
_then = { wall: _wallSize(), zones: _zonesNow(), at, rules: new Map(state.constraints.map(c => [c.id, { key: _wcRuleKey(c), met: _met(c, at) }])) };
}
function _stepped() {
if (_then.wall !== _wallSize() || _then.at.size !== state.frames.length || _then.rules.size !== state.constraints.length) return true;
if (state.constraints.some(c => (_then.rules.get(c.id) || {}).key !== _wcRuleKey(c))) return true;
return state.frames.some(f => { const t = _then.at.get(f.id); return !t || ['x', 'y', 'width', 'height'].some(k => Math.abs(f[k] - t[k]) > 0.005); }) || _then.zones !== _zonesNow();
}
function _rulesNow(moved = []) {
const rules = [], hold = new Set();
for (const c of state.constraints) {
if (c.enabled === false) continue;
const t = _then.rules.get(c.id), known = !!t && t.key === _wcRuleKey(c);
if (known ? t.met : moved.length && WandRules.frameIds(c).every(id => _then.at.has(id)) && _met(c, _then.at)) hold.add(c.id);
else if (c.priority > 2) continue;                     // after the step, _fetchBack
rules.push(c);
}
return { rules, hold };
}
let _meant = null;
const _own = moved => { const own = moved.filter(id => (_meant ? _meant.includes(id) : state.selectedFrameIds.has(id))); return own.length ? own : moved; };
const _chosen = moved => { const block = _own(moved); return { block, along: moved.filter(id => !block.includes(id)) }; };
function wouldGo(ids, dx) {
const F = ids.map(getFrame), x = F.map(f => f.x), last = state.ui && state.ui._lastSolvedPos;
_meant = ids;
try { F.forEach(f => { f.x += dx; }); const { pos, solved } = solve(ids); return new Map(ids.map((id, i) => [id, solved ? pos[id].x : x[i] + dx])); }
finally { _meant = null; F.forEach((f, i) => { f.x = x[i]; }); if (state.ui) state.ui._lastSolvedPos = last; }
}
function wouldHangAt(width) {
const wall = state.wall, ui = state.ui = state.ui || {}, was = wall.width, { _lastSolvedPos: last, _ledgeMoved: onto } = ui;
const things = WandZones.list(state), all = [...state.frames, ...things], at = all.map(q => [q, q.x, q.y]), from = things.map(z => [z, z.from]), kept = things.map(z => [z, WandZones.kept(z, wall, WandMounting.fromLeft(z) ? ['top'] : undefined)]).filter(q => q[1]);
try {
wall.width = width;
for (const [z, figures] of kept) WandZones.keep(z, figures, wall);
if (window.WandLedge) WandLedge.follow(state);
for (const pos of [() => solve().pos, () => (_comeBack([]) || { pos: {} }).pos]) for (const [id, p] of Object.entries(pos())) Object.assign(getFrame(id), { x: p.x, y: p.y });
return new Map(all.map(q => [q.id, { x: q.x, y: q.y }]));
} finally {
wall.width = was; ui._lastSolvedPos = last; ui._ledgeMoved = onto;
for (const [q, x, y] of at) Object.assign(q, { x, y });
for (const [z, f] of from) if (f) z.from = f; else delete z.from;
}
}
const _legacyKeeps = now => now.rules.filter(c => now.hold.has(c.id) || (c.priority <= 2 && !_isKiwiOnlyRule(c)));
function _legacyWithRules(moved, now) {
const r = solveLegacy(moved), from = [..._then.at.values()], keeps = _legacyKeeps(now), room = window.WandSolver && WandSolver.room(state, from, _chosen(moved).along);
if (!room || !WandSolver.isKiwiAvailable()) return r;
const at = new Map(state.frames.map(f => [f.id, moved.includes(f.id) ? f : { ...f, ...r.pos[f.id] }])), out = WandSolver.leaves(room, Object.fromEntries(at));
const broken = keeps.filter(c => (moved.length ? !_met(c, at, now.hold.has(c.id) ? 0.005 : 0.05) : now.hold.has(c.id) && !_met(c, at)));
const locked = moved.length && state.frames.some(f => isFrameFast(f) && !moved.includes(f.id) && Math.hypot(at.get(f.id).x - f.x, at.get(f.id).y - f.y) > 0.005);
const grown = state.frames.filter(f => { const t = _then.at.get(f.id); return (!moved.length || moved.includes(f.id)) && !!t && (t.width !== f.width || t.height !== f.height); }).map(f => f.id), sized = grown.length > 0;
const tied = WandSolver.tied({ constraints: keeps }, moved.length ? moved : [...broken.flatMap(WandRules.frameIds), ...grown]);
const rules = keeps.filter(c => WandRules.referencesAny(c, tied));
const onto = sized && WandSolver.shovedOn(state, from, Object.fromEntries(at)).some(q => tied.has(q.id));
if (!locked && !onto && !rules.some(c => broken.includes(c)) && !((moved.length || sized) && out.some(id => !_own(moved).includes(id)))) return { ...r, out: moved.length ? [] : out };
const k = WandSolver.solveInWall({ ...state, constraints: rules }, { movedFrameIds: moved, passThrough: !sized, hold: now.hold, from, ..._chosen(moved) });
const pos = { ...r.pos };
for (const id of new Set([...tied, ...moved])) pos[id] = k.pos[id];
return { ...r, pos, violations: _legacyDeviations(pos), edge: k.edge, out: k.out, solved: true };
}
let _placed = false;      // every picture stands where it was reckoned with the windows (_asideUnderSlope): it may have grown over one, and which side of one it hung on before does not count
function solveWithKiwi(moved, passThrough, now) {
state.ui = state.ui || {};
const orderFrom = _placed ? Object.fromEntries(state.frames.map(f => [f.id, { x: f.x, y: f.y }])) : moved.length ? (state.ui._lastSolvedPos || Object.fromEntries(_then.at)) : null;
const r = WandSolver.solveInWall({ ...state, constraints: now.rules }, { movedFrameIds: moved, orderFrom, passThrough, hold: now.hold, from: [..._then.at.values()], overOwn: _placed, ..._chosen(moved) });
state.ui._lastSolvedPos = r.pos;
const violations = r.rejected.map(id => {
const c = state.constraints.find(x => x.id === id);
const label = c ? (escHtml(c.userLabel) || describeConstraint(c)) : escHtml(id);      // goes into the page as it is
return `${label}: widerspricht anderen harten Regeln`;
});
return { pos: r.pos, violations, rejected: r.rejected, edge: r.edge, out: r.out, stop: r.stop, solved: true };
}
function solveLegacy(movedFrameIds = null) {
const movedSet = new Set(
Array.isArray(movedFrameIds) ? movedFrameIds : (movedFrameIds ? [movedFrameIds] : [])
);
const wall = state.wall;
const constraints = state.constraints.filter(c => c.enabled);
const pos = {};
for (const f of state.frames) pos[f.id] = { x: f.x, y: f.y };
const anchored = {};
for (const f of state.frames) anchored[f.id] = { x: false, y: false };
for (const id of movedSet) { if (anchored[id]) { anchored[id].x = true; anchored[id].y = true; } }
const sorted = [...constraints].sort((a, b) => a.priority - b.priority);
for (const c of sorted) {
if (c.priority > 2) continue;
const fa = getFrame(c.frameA);
if (!fa) continue;
if (c.type === 'WALL_CENTER_H') {
pos[c.frameA].x = wall.width / 2 - fa.width / 2;
anchored[c.frameA].x = true;
} else if (c.type === 'FIXED_BOTTOM_FLOOR') {
pos[c.frameA].y = wall.height - c.value - fa.height;
anchored[c.frameA].y = true;
} else if (c.type === 'FIXED_TOP_CEILING') {
pos[c.frameA].y = c.value;
anchored[c.frameA].y = true;
} else if (c.type === 'CENTER_AT_FLOOR' && !c.frameB) {
pos[c.frameA].y = wall.height - c.value - fa.height / 2;
anchored[c.frameA].y = true;
}
}
const hardC = sorted.filter(c =>
c.priority <= 2 && c.frameB &&
!['WALL_CENTER_H','FIXED_BOTTOM_FLOOR','FIXED_TOP_CEILING','CENTER_AT_FLOOR'].includes(c.type)
);
for (let iter = 0; iter < 50; iter++) {
let changed = false;
for (const c of hardC) {
const fa = getFrame(c.frameA), fb = getFrame(c.frameB);
if (!fa || !fb) continue;
const axis = CT[c.type].axis;
const aX = anchored[c.frameA].x, aY = anchored[c.frameA].y;
const bX = anchored[c.frameB].x, bY = anchored[c.frameB].y;
if ((axis === 'x' && aX && !bX) || (axis === 'y' && aY && !bY)) {
const r = applyConstraintAtoB(c, pos[c.frameA], fa, pos[c.frameB], fb);
if (r !== null) {
if (axis === 'x') { pos[c.frameB].x = r; anchored[c.frameB].x = true; }
else               { pos[c.frameB].y = r; anchored[c.frameB].y = true; }
changed = true;
}
}
if ((axis === 'x' && bX && !aX) || (axis === 'y' && bY && !aY)) {
const r = applyConstraintBtoA(c, pos[c.frameB], fb, pos[c.frameA], fa);
if (r !== null) {
if (axis === 'x') { pos[c.frameA].x = r; anchored[c.frameA].x = true; }
else               { pos[c.frameA].y = r; anchored[c.frameA].y = true; }
changed = true;
}
}
}
if (!changed) break;
}
return { pos, violations: _legacyDeviations(pos) };
}
function _legacyDeviations(pos) {
const sorted = state.constraints.filter(c => c.enabled).sort((a, b) => a.priority - b.priority), violations = [];
for (const c of sorted.filter(c => (c.priority >= 2 && (c.type === 'GAP_H' || c.type === 'GAP_V')) || c.priority === 3)) {
const fa = getFrame(c.frameA), fb = c.frameB ? getFrame(c.frameB) : null;
if (!fa) continue;
let actual = null, expected = null;
if (c.type === 'GAP_H' && fb) {
actual   = (pos[c.frameB].x) - (pos[c.frameA].x + fa.width);
expected = c.value;
} else if (c.type === 'GAP_V' && fb) {
actual   = (pos[c.frameB].y) - (pos[c.frameA].y + fa.height);
expected = c.value;
}
if (expected !== null && actual !== null) {
const dev = actual - expected;
if (Math.abs(dev) > 0.05) {
const label = (!WandWords.home && escHtml(c.userLabel)) || describeConstraint(c);
violations.push(`${label}: ${dev > 0 ? '+' : ''}${WandUnits.formatLength(dev)}`);
}
}
}
return violations;
}
function applyConstraintAtoB(c, posA, fa, posB, fb) {
switch (c.type) {
case 'ALIGN_TOP':         return posA.y;
case 'ALIGN_BOTTOM':      return posA.y + fa.height - fb.height;
case 'ALIGN_LEFT':        return posA.x;
case 'ALIGN_RIGHT':       return posA.x + fa.width - fb.width;
case 'ALIGN_CENTER_V':    return posA.y + fa.height / 2 - fb.height / 2;
case 'ALIGN_CENTER_H':    return posA.x + fa.width  / 2 - fb.width  / 2;
case 'CENTER_ON_FRAME_H': return posA.x + fa.width  / 2 - fb.width  / 2;
case 'OFFSET_LEFT_EDGE':  return posA.x + c.value;
case 'GAP_H': return posA.x + fa.width  + c.value;
case 'GAP_V': return posA.y + fa.height + c.value;
default: return null;
}
}
function applyConstraintBtoA(c, posB, fb, posA, fa) {
switch (c.type) {
case 'ALIGN_TOP':         return posB.y;
case 'ALIGN_BOTTOM':      return posB.y + fb.height - fa.height;
case 'ALIGN_LEFT':        return posB.x;
case 'ALIGN_RIGHT':       return posB.x + fb.width - fa.width;
case 'ALIGN_CENTER_V':    return posB.y + fb.height / 2 - fa.height / 2;
case 'ALIGN_CENTER_H':    return posB.x + fb.width  / 2 - fa.width  / 2;
case 'CENTER_ON_FRAME_H': return posB.x + fb.width  / 2 - fa.width  / 2;
case 'OFFSET_LEFT_EDGE':  return posB.x - c.value;
case 'GAP_H': return posB.x - fa.width  - c.value;
case 'GAP_V': return posB.y - fa.height - c.value;
default: return null;
}
}
function _ruleInWords(c) {
const n = id => { const f = getFrame(id); return f ? WandChecks.called(f) : 'das Bild'; }, L = v => WandUnits.formatLength(v), a = n(c.frameA), b = c.frameB && n(c.frameB), C = c.frameC && n(c.frameC);
switch (c.type) {
case 'ALIGN_TOP':          return `${a} und ${b} bleiben oben auf gleicher Höhe`;
case 'ALIGN_BOTTOM':       return `${a} und ${b} bleiben unten auf gleicher Höhe`;
case 'ALIGN_LEFT':         return `${a} und ${b} bleiben links bündig`;
case 'ALIGN_RIGHT':        return `${a} und ${b} bleiben rechts bündig`;
case 'ALIGN_CENTER_V':     return `${a} und ${b} bleiben mit der Mitte auf gleicher Höhe`;
case 'ALIGN_CENTER_H':
case 'CENTER_ON_FRAME_H':  return `${a} und ${b} bleiben mittig untereinander`;
case 'WALL_CENTER_H':      return `${a} bleibt in der Mitte der Wand`;
case 'FIXED_BOTTOM_FLOOR': return `${a} bleibt unten ${L(c.value)} über dem Boden`;
case 'FIXED_TOP_CEILING':  return `${a} bleibt oben ${L(c.value)} unter der Decke`;
case 'OFFSET_LEFT_EDGE':   return `${a} und ${b} bleiben links um ${L(Math.abs(c.value))} versetzt`;
case 'GAP_H':
case 'GAP_V':              return c.value < 0 ? `${a} und ${b} behalten ihren Abstand` : `Zwischen ${a} und ${b} bleiben ${L(c.value)}`;
case 'EQUAL_GAPS_H':
case 'EQUAL_GAPS_V':       return `Die Abstände bei ${b} bleiben gleich`;
case 'SYMMETRIC_H':        return `${a} und ${b} bleiben gleich weit von ${C || 'der Mitte der Wand'} entfernt`;
case 'CENTER_AT_FLOOR':    return b && c.frameB !== c.frameA ? `${a} und ${b} bleiben zusammen mit der Mitte auf ${L(c.value)}` : `${a} bleibt mit der Mitte auf ${L(c.value)}`;
case 'MIN_DIST_EDGE':      return `${a} bleibt mindestens ${L(c.value)} ${{ bottom: 'vom Boden', left: 'vom linken Rand', right: 'vom rechten Rand' }[c.edge] || 'von der Decke'} entfernt`;
default:                   return _ruleLabel(c, getFrame(c.frameA), c.frameB && getFrame(c.frameB));
}
}
const _rulesInWords = rules => (rules.length > 2 ? `zum Beispiel: ${_ruleInWords(rules[0])}` : rules.map(_ruleInWords).join('. '));
const _rulesEnd = rules => (WandWords.home ? '.' : `${rules.length > 2 ? ', ' : ': '}${_rulesInWords(rules)}.`);
const _notHere = () => _zh('Geht nicht:', 'Das geht hier nicht:');
function _holdingRules(ids, asked, axes, beside = false) {
if (!window.WandSolver || !WandSolver.isKiwiAvailable()) return [];
const all = [...asked.keys()], now = _rulesNow(all), rules = WandSolver.getSolverId(state) === 'kiwi' ? now.rules : _legacyKeeps(now), from = [..._then.at.values()];
const frames = state.frames.map(f => (asked.has(f.id) ? { ...f, ...Object.fromEntries(axes.map(k => [k, asked.get(f.id)[k]])) } : f));
const miss = off => {
const { pos } = WandSolver.solveInWall({ ...state, frames, constraints: rules.filter(c => !off.includes(c)) }, { movedFrameIds: all, passThrough: !beside, hold: now.hold, from });
return Math.max(...ids.flatMap(id => axes.map(k => Math.abs(pos[id][k] - asked.get(id)[k]))));
};
const least = beside ? Math.max(0, miss(rules)) + 0.05 : 0.005, reach = off => miss(off) < least;
if (reach([])) return [];
const tied = WandSolver.tied({ constraints: rules }, ids), here = rules.filter(c => WandRules.referencesAny(c, tied) && axes.includes(WandRules.axis(c, CT)));
let off = here.filter(c => WandRules.referencesAny(c, ids));
if (!reach(off)) off = here;
if (!off.length || !reach(off)) return [];
if (off.length > 12) return off;                         // a big plan at once: not one by one
for (const c of [...off].sort((p, q) => (p.frameB ? 0 : 1) - (q.frameB ? 0 : 1))) { const rest = off.filter(q => q !== c); if (reach(rest)) off = rest; }
return off;
}
function _slopeRules(ids, high, axes) {
if (!high.length || !window.WandSolver) return [];
const all = _rulesNow(ids).rules, by = rules => {
const own = rules.filter(c => WandRules.referencesAny(c, ids));
return own.filter(c => { const tied = WandSolver.tied({ constraints: rules.filter(q => q === c || !own.includes(q)) }, ids); return high.some(id => tied.has(id)); });
}, straight = by(all.filter(c => axes.includes(WandRules.axis(c, CT))));
return straight.length ? straight : by(all);             // a distance side by side brings its partner along in height, too
}
function _bringingRules(ids, edge) {
const binding = getBindingDistanceRules(ids), block = edge.length ? getDistanceClusterForFrames(ids, binding) : [];
return binding.filter(c => WandRules.referencesAny(c, edge) && WandRules.frameIds(c).every(id => block.includes(id)));
}
function _heldText(ids, asked, { edge = [], out = [], stop = [], high = [], line = [], sized = false, axes } = {}) {
ids = _own(ids); asked = new Map(ids.map(id => [id, asked.get(id)]));
const was = id => _then.at.get(id) || { x: Infinity, y: Infinity };            // only where they were asked to go: put right by a hair beside it nobody is held
const off = axes || ['x', 'y'].filter(k => ids.some(id => Math.abs(getFrame(id)[k] - asked.get(id)[k]) > 0.005 && Math.abs(asked.get(id)[k] - was(id)[k]) > 0.005));
const back = ids.filter(id => off.some(k => Math.abs(getFrame(id)[k] - asked.get(id)[k]) > 0.005));
if (!sized && back.length) ids = back;
let rules = sized || !off.length ? [] : [...new Set([..._holdingRules(ids, asked, off), ..._bringingRules(ids, edge), ..._slopeRules(ids, [...high, ...line], off)])], n = rules.length;
let inWay = stop.length && !edge.length && off.length ? WandZones.list(state).filter(z => stop.includes(z.id)) : [];
const party = inWay.length ? [...WandSolver.tied(state, ids)].filter(getFrame) : [];
if (inWay.length && !inWay.some(z => party.some(id => _atZone(getFrame(id), z)))) {
const to = k => Math.sign(Math.round((asked.get(ids[0])[k] - getFrame(ids[0])[k]) * 10)), on = off.length > 1 ? ['x', 'y'] : off;
const met = WandZones.list(state).filter(z => WandZones.kindOf(z).blocks === 'frame' && party.some(id => { const f = getFrame(id), r = WandZones.expanded(z); return _overlapDepth(f, r) <= _DROP_TOL && on.some(k => _overlapDepth({ ...f, [k]: f[k] + to(k) }, r) > _DROP_TOL); }));
if (met.length) inWay = met;
}
const zone = inWay.find(z => party.some(id => _atZone(getFrame(id), z))) || (!n && inWay[0]);
const way = off.length > 1 ? '' : off[0] === 'x' ? 'h' : 'v', onto = f => inWay.some(z => _overlapDepth({ ...f, ...asked.get(f.id) }, WandZones.expanded(z)) > _DROP_TOL);
const self = !!zone && ids.some(id => onto(getFrame(id)) && inWay.some(z => _atZone(getFrame(id), z, way)));
if (zone && (!n || self)) {
rules = _holdingRules(ids, asked, off, true);
const bring = rules.length ? [] : _bringingRules(ids, party.filter(id => !ids.includes(id) && _atZone(getFrame(id), zone))), spared = self && n + bring.length > 0;      // a rule plays a part, but not here
if (!rules.length && !self) rules = bring;
n = rules.length;
if (!n && (spared || !ids.some(id => inWay.some(z => _atZone(getFrame(id), z))))) return { text: `${WandChecks.called(zone.label)} ist im Weg.`, rules };
}
if (!sized && !n && !zone && !edge.length && !line.length && off.length && back.length) { rules = getBindingDistanceRules([...asked.keys()]).filter(c => WandRules.referencesAny(c, ids) && !WandRules.frameIds(c).every(id => asked.has(id))); n = rules.length; }
const tied = n && WandSolver.tied(state, rules.flatMap(WandRules.frameIds)), axis = new Set(rules.map(c => WandRules.axis(c, CT)));
const by = n && !edge.length ? ids.filter(id => tied.has(id) && off.some(k => axis.has(k) && Math.abs(getFrame(id)[k] - asked.get(id)[k]) > 0.005)) : [];
if (by.length) ids = by;
const at = _edgeText(ids, edge, out, sized, ids.length === asked.size, high, line);
if (at && !n) return { text: at, rules };
if (!n) return null;
if (at && !edge.length) return { text: at, rules };
if (at) return { text: `${at} ${n === 1 ? 'Eine Regel hält sie zusammen' : `${n} Regeln halten sie zusammen`}${_rulesEnd(rules)}`, rules };
const who = ids.length > 1 && ids.length === asked.size ? 'die Bilder' : _named(ids);
const fast = n > 2 ? [] : [...new Set(rules.flatMap(WandRules.frameIds))].filter(id => !ids.includes(id) && getFrame(id) && getFrame(id).locked).map(id => WandChecks.called(getFrame(id)));
return { text: `${zone ? `${WandChecks.called(zone.label)} ist im Weg. ` : ''}${n === 1 && WandWords.home && _ruleInWords(rules[0]).length < 55 ? `${_ruleInWords(rules[0])}.` : `${n === 1 ? 'Eine Regel hält' : `${n} Regeln halten`} ${who} hier${_rulesEnd(rules)}`}${fast.length ? ` ${fast.join(' und ')} ${fast.length === 1 ? 'ist' : 'sind'} gesperrt.` : ''}`, rules };
}
function _edgeText(moved, edge = [], out = [], sized = false, all = true, high = [], line = []) {
const tied = out.filter(id => state.constraints.some(c => c.enabled !== false && WandRules.referencesAny(c, [id]))), one = moved.length === 1, lead = (one || !all) && _named(moved);
const who = ids => { const n = ids.length - 1; return `${WandChecks.called(getFrame(ids[0]))}${n ? ` und ${n} ${n === 1 ? 'weiteres Bild' : 'weitere Bilder'}` : ''}`; };
if (edge.length && sized) return `${lead ? `${lead} ${one ? 'ist' : 'sind'}` : 'Die Bilder sind'} etwas verschoben, damit ${who(edge)} an der Wand ${edge.length === 1 ? 'bleibt' : 'bleiben'}.`;
if (line.length && edge.every(id => line.includes(id))) return `${lead ? `${lead} ${one ? 'geht' : 'gehen'}` : 'Die Bilder gehen'} nicht weiter, weil ${who(line)} ${_zh(line.length === 1 ? 'den Abstand zur Treppe hält' : 'den Abstand zur Treppe halten', line.length === 1 ? 'an der Sicherheitslinie fixiert ist' : 'an der Sicherheitslinie fixiert sind')}.`;
if (high.length && edge.every(id => high.includes(id))) return `${lead ? `${lead} ${one ? 'geht' : 'gehen'}` : 'Die Bilder gehen'} nicht weiter, weil ${who(high)} die Schräge ${high.length === 1 ? 'erreicht' : 'erreichen'}.`;
if (edge.length) return `${lead ? `${lead} ${one ? 'geht' : 'gehen'}` : 'Die Bilder gehen'} nicht weiter, weil ${who(edge)} den Rand der Wand ${edge.length === 1 ? 'erreicht' : 'erreichen'}.`;
return tied.length ? `${who(tied)} ${tied.length === 1 ? 'ragt' : 'ragen'} jetzt über den Rand der Wand hinaus. Eine Regel hält ${tied.length === 1 ? 'das Bild' : 'die Bilder'} dort.` : '';
}
const _named = ids => (ids.length > 2 ? `${ids.length} Bilder` : ids.map(id => WandChecks.called(getFrame(id))).join(' und '));
function _atZone(f, z, dir = '') {
const q = WandZones.expanded(z), dx = Math.max(q.x - f.x - f.width, f.x - q.x - q.width), dy = Math.max(q.y - f.y - f.height, f.y - q.y - q.height);
return (dir !== 'v' && dy < -0.05 && Math.abs(dx) < 0.05) || (dir !== 'h' && dx < -0.05 && Math.abs(dy) < 0.05);
}
function _onStairLine(f) {
const line = { ...f, y: NaN };
if (f.staircaseLineLocked) enforceStaircaseLineLock(line);      // does nothing beside the stairs
return Math.abs(line.y - f.y) < 0.05;
}
const _staysOnLine = ids => `${_named(ids)} ${_zh(ids.length === 1 ? 'hält den Abstand zur Treppe und bleibt' : 'halten den Abstand zur Treppe und bleiben', ids.length === 1 ? 'ist an der Sicherheitslinie fixiert und bleibt' : 'sind an der Sicherheitslinie fixiert und bleiben')} dort.`;
const _notThatHigh = f => (_onStairLine(f) ? _staysOnLine([f.id]) : _inTheWay(f, 'v'));
const _notThatFar = f => _inTheWay(f, f.staircaseLineLocked && isStaircaseWall() ? '' : 'h');
function _inTheWay(f, dir = '') {
const zone = WandZones.list(state).find(z => WandZones.kindOf(z).blocks === 'frame' && _atZone(f, z, dir));
if (zone) return `${WandChecks.called(zone.label)} ist im Weg.`;
return state.constraints.some(c => c.enabled !== false && WandRules.referencesAny(c, [f.id])) ? 'Eine Regel hält das Bild an dieser Stelle.' : 'Das Bild hat dort keinen Platz.';
}
function _notThere(asked) {
const miss = (f, k) => Math.abs(f[k] - asked.get(f.id)[k]) > 0.05, F = [...asked.keys()].map(getFrame), off = F.filter(f => miss(f, 'x') || miss(f, 'y'));
if (!off.length) return '';
const why = off.map(f => _inTheWay(f, !miss(f, 'y') ? 'h' : !miss(f, 'x') ? 'v' : '')), text = why.find(t => t.endsWith(' ist im Weg.')) || why[0];      // of several that stopped together only one touches it
return `${off.length === asked.size && off.length > 1 ? 'Die Bilder kommen' : off.length > 1 ? `${_named(off.map(f => f.id))} kommen` : `${_named([off[0].id])} kommt`} nicht ganz an den neuen Platz: ${text}`;
}
const _askedNow = ids => new Map(ids.map(id => { const f = getFrame(id); return [id, { x: f.x, y: f.y }]; }));
function releaseRules(ids) {
const off = state.constraints.filter(c => ids.includes(c.id) && c.enabled !== false);
if (!off.length) return;
for (const c of off) c.enabled = false;
saveToHistory();
refreshUI();
const step = state.history[state.historyIndex];
Promise.resolve().then(() => {                           // after the button has closed its message
if (state.history[state.historyIndex] !== step) return;
WandImagePool.showUndoToast(off.length === 1 ? 'Die Regel ist gelöst.' : `${off.length} Regeln sind gelöst.`, () => { if (state.history[state.historyIndex] === step) undo(); }, 7000);
_nextStep = () => WandImagePool._toastDismiss();       // "Rückgängig" would take back that one instead
WandImagePool._toastGone = () => { _nextStep = null; };
});
}
let _nextStep = null;
let _heldShown = '';
function sayHeld({ text, rules = [] }) {
if (!rules.length || !window.WandImagePool || !WandImagePool.showUndoToast) { showRuleToast(text); return; }
if (_heldShown === text) return;
const was = rules.map(c => [c.id, _wcRuleKey(c)]);
const still = () => was.filter(([id, key]) => state.constraints.some(c => c.id === id && _wcRuleKey(c) === key)).map(([id]) => id);      // another wall or another plan may be open meanwhile
WandImagePool.showUndoToast(text, () => releaseRules(still()), 12000, rules.length === 1 ? 'Regel lösen' : 'Regeln lösen');
_heldShown = text;
WandImagePool._toastGone = () => { _heldShown = ''; };
}
const _andOver = msg => [msg, !msg.includes(applyAndCommit.over) && applyAndCommit.over].filter(Boolean).join(' ');
function sayAfter(msg, own = false) {
const said = applyAndCommit.said;
if (!said) showRuleToast(_andOver(msg));
else if (own && said.rules.length) { _heldShown = ''; sayHeld({ ...said, text: _andOver(msg) }); }
}
const _dropOpenings = () => WandZones.list(state).filter(z => z.kind !== 'furniture' && WandZones.kindOf(z).blocks === 'frame');
const _DROP_TOL = 0.05;
const _DROP_DETOUR_CM = 30;
function _nearestFree(moved, only, far = false, within = Infinity, air = null) {
const W = state.wall.width, H = state.wall.height, gap = WandHang.GAP_CM, zones = WandZones.list(state), E = 0.002;
const ids = new Set(moved.map(f => f.id)), rest = state.frames.filter(f => !ids.has(f.id)), stairs = isStaircaseWall(), slope = !!(window.WandShape && WandShape.slope(state.wall));
const blocked = zones.filter(z => WandZones.kindOf(z).blocks === 'frame' || WandZones.kindOf(z).reach).map(WandZones.expanded);
const apart = rest.map(f => ({ x: f.x - gap, y: f.y - gap, width: f.width + 2 * gap, height: f.height + 2 * gap }));
const xLo = -Math.min(...moved.map(f => Math.max(0, f.x))), xHi = Math.min(...moved.map(f => Math.max(0, W - f.width - f.x)));
const yLo = -Math.min(...moved.map(f => Math.max(0, f.y))), yHi = Math.min(...moved.map(f => Math.max(0, H - f.height - f.y)));
const heights = (dx, most) => {
let lo = Math.max(yLo, -most), hi = Math.min(yHi, most);
for (const f of slope || stairs ? moved : []) {
const x = f.x + dx;
if (slope) lo = Math.max(lo, WandShape.needY({ ...f, x }, state.wall, air) - f.y);
if (stairs) hi = Math.min(hi, WandShape.room({ ...f, x }).hi - f.y);      // over the stairs their highest place under it counts
}
return [lo, hi];
};
const place = (taken, most) => {
const xFrom = Math.max(xLo, -most), xTo = Math.min(xHi, most);
const no = new Map();
for (const f of moved) for (const t of taken) {
const r = [t.x - f.width - f.x, t.x + t.width - f.x, t.y - f.height - f.y, t.y + t.height - f.y];
if (r[0] < xTo && r[1] > xFrom && r[2] < Math.min(yHi, most) && r[3] > Math.max(yLo, -most)) no.set(r.map(v => Math.round(v * 1000)).join(), r);
}
const down = [...no.values()].sort((a, b) => a[2] - b[2]), up = [...no.values()].sort((a, b) => b[3] - a[3]);
const xs = new Map([[0, 0]]);
if (only !== 'y') {
for (const r of down) for (const x of [r[0], r[1]]) if (x >= xFrom - 1e-6 && x <= xTo + 1e-6) xs.set(Math.round(x * 1000), x);
if (slope || stairs) for (let x = Math.ceil(xFrom); x <= xTo; x++) xs.set(x * 1000, x);
if (slope && air !== null) for (const y of new Set([yHi, ...down.flatMap(r => [r[2], r[3]])])) for (const x of WandShape.between(moved[0].y + y, moved[0], air)) { const d = x - moved[0].x; if (d >= xFrom - 1e-6 && d <= xTo + 1e-6) xs.set('s' + d, d); }
}
let best = null;
for (const dx of [...xs.values()].sort((a, b) => Math.abs(a) - Math.abs(b))) {
if (best && Math.abs(dx) >= best.d) break;
const [lo, hi] = heights(dx, most);
let y0 = lo > 1e-6 ? lo : 0, y1 = hi < -1e-6 ? hi : 0;
for (const r of down) { if (r[2] + E >= y0) break; if (y0 < r[3] - E && r[0] + E < dx && dx < r[1] - E) y0 = r[3]; }
for (const r of up)   { if (r[3] - E <= y1) break; if (y1 > r[2] + E && r[0] + E < dx && dx < r[1] - E) y1 = r[2]; }
for (const dy of [y0, y1]) {
const d = Math.hypot(dx, dy);
if (dy < lo - 1e-6 || dy > hi + 1e-6 || (only === 'x' && dy) || d > most + 1e-6 || (best && d >= best.d)) continue;
best = { dx, dy, d };
}
}
return best;
};
const open = _dropOpenings(), short = place(open.map(WandZones.expanded), Infinity);
if (within < (short ? short.d : Infinity)) return null;
let most = short && !far ? short.d + _DROP_DETOUR_CM : Infinity;
if (short && !far && !moved.some(f => open.some(z => _overlapDepth(f, z) > _DROP_TOL))) {          // only in a margin
most = Math.min(most, Math.max(short.d, ...open.filter(z => moved.some(f => _overlapDepth(f, WandZones.expanded(z)) > _DROP_TOL)).map(z => z.clearanceCm || 0)));
}
const wide = place([...blocked, ...apart], most);                                         // with the usual gap
if (wide && wide.d <= 2 * gap) return wide;
const near = place([...blocked, ...rest], most);
if (wide && (!near || wide.d <= near.d + 2 * gap)) return wide;
return near || place(blocked, most) || (air !== null && place(zones.filter(z => WandZones.kindOf(z).blocks === 'frame').map(WandZones.expanded), most)) || short;
}
function drawOrder(F = state.frames) {
const home = !!(window.WandHome && WandHome.on());
const hidden = (f, i) => F.some((q, j) => j > i && q.x <= f.x && q.y <= f.y && q.x + q.width >= f.x + f.width && q.y + q.height >= f.y + f.height && q.width * q.height > f.width * f.height + 0.01);
const rank = new Map(F.map((f, i) => [f, Number.isFinite(f._top) ? f._top : home && hidden(f, i) ? 2e6 - f.width * f.height / 1e6 : 1e6]));
return [...F].sort((a, b) => rank.get(a) - rank.get(b));
}
function _stackCopies(copies) {
const now = drawOrder(), own = now.filter(f => copies.includes(f));
if (own.every((f, i) => f === copies[i])) return;
[...now.filter(f => !copies.includes(f)), ...copies].forEach((f, i) => { f._top = i; });
}
function _misplaced(f) {
return Math.max(-f.x, -f.y, f.x + f.width - state.wall.width, f.y + f.height - state.wall.height,
window.WandShape && WandShape.slope(state.wall) ? WandShape.needY(f) - f.y : 0, ..._dropOpenings().map(z => _overlapDepth(f, WandZones.expanded(z))));
}
function _mayComeBack(f, now) {
if (_misplaced(f) > Math.max(0, _misplaced(now)) + _DROP_TOL) return false;
const line = { ...f };
enforceStaircaseLineLock(line);
return Math.abs(line.y - f.y) < _DROP_TOL && !(_inHand.length && _worseThere(f, now));
}
function _worseThere(f, now) {
const over = q => (window.WandShape ? WandShape.over(q).cm : 0);
return over(f) > over(now) + _DROP_TOL || _deeperIn(f, now).length > 0 || _dropOpenings().some(z => { const r = WandZones.expanded(z); return _overlapDepth(f, r) > _overlapDepth(now, r) + _DROP_TOL; });
}
function _comeBack(hand) {
if (!window.WandSolver || !WandSolver.isKiwiAvailable()) return null;
const { hung } = WandMounting.get(state);
return WandSolver.fetchBack(state, { stays: id => hand.includes(id) || !!hung[id], fits: _mayComeBack });
}
let _inHand = [];      // a step about two pictures of which only one was moved (a typed distance): the other one stays as well, else the figure would not come
function _fetchBack(hand) {
const { pos, moves } = _comeBack(hand) || { moves: [] };
if (!moves.length) return null;
for (const [id, p] of Object.entries(pos)) Object.assign(getFrame(id), p);
(state.ui = state.ui || {})._lastSolvedPos = Object.fromEntries(state.frames.map(f => [f.id, { x: f.x, y: f.y }]));
const told = moves.filter(({ rule }) => (_then.rules.get(rule.id) || {}).key === _wcRuleKey(rule)), rules = told.map(m => m.rule), n = rules.length, ids = [...new Set(told.flatMap(m => m.ids))];
const text = n && `${n === 1 ? 'Eine Regel holt' : `${n} Regeln holen`} ${_named(ids)} zurück${_rulesEnd(rules)}`;
if (n) _saySoon(text, rules);
return { ids: Object.keys(pos), text: text || '', rules };
}
let _moment = null;
function _saySoon(text, rules = [], over = false) {
(_moment = _moment || []).push({ text, rules, over });
Promise.resolve().then(() => { _moment = null; });
}
function _unsaid(msg) {
const open = (_moment || []).filter(b => !String(msg).includes(b.text) && !(b.over && /übereinander|liegt jetzt über/.test(msg)));      // what lies on what: once, in whichever words
return open.length ? { text: open.map(b => b.text).join(' '), rules: open.flatMap(b => b.rules).filter(c => state.constraints.includes(c)) } : null;
}
function _notTwice(msg) {
const f = window.WandHome && WandHome.on() && WandCard.frame(), box = f && document.getElementById('fe-warnings');
if (!box || !msg.includes('liegen übereinander.') || msg.includes(WandChecks.MORE.over)) return msg;
_renderSingleWarnings(f);                                  // the message comes before the card is drawn anew
for (const chip of box.children) {
const r = chip.getBoundingClientRect(), on = r.height && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
if (on && chip.contains(on) && chip.textContent.endsWith('liegen übereinander.')) msg = msg.replace(chip.textContent, '').replace(/  +/g, ' ').trim();
}
return msg;
}
if (window.WandImagePool) {
WandImagePool._toastAlso = msg => { const b = _unsaid(msg); return b ? `${msg} ${b.text}` : msg; };
WandImagePool._toastLess = _notTwice;
}
function _noteFrames() {
const nail = window.WandNail && WandNail._typed, typed = nail && structuredClone(nail);      // figures of nail points not complete yet: a turned picture drops them (hardware.js)
const copy = f => ({ ...f, ...(f.look && { look: { ...f.look } }), ...(f.hardware && { hardware: structuredClone(f.hardware) }), ...(f.assumedSize && { assumedSize: { ...f.assumedSize } }) });
const was = state.frames.map(f => [f, copy(f)]), quiet = () => { for (const [f, old] of was) { for (const k of Object.keys(f)) delete f[k]; Object.assign(f, copy(old)); } if (typed) WandNail._typed = structuredClone(typed); };      // the fields in their old order, too: two steps that show the same are the same text
const back = () => {
quiet();
if (state.ui) state.ui._lastSolvedPos = null;
_moment = applyAndCommit.said = null; applyAndCommit.over = ''; applyAndCommit.out = []; applyAndCommit.line = [];
if (window.WandLedge) WandLedge.remember(state);
rememberRules(); refreshUI();
};
back.at = new Map(was.map(([f, old]) => [f.id, old]));
back.quiet = quiet;                                      // the pictures alone, nothing drawn: for a try (_putSizes)
return back;
}
function _ontoNow() {
const from = [..._then.at.values()];
return () => _liesOn(from);
}
function _broughtOn(own) {
const on = _dropOpenings().flatMap(z => state.frames.filter(f => { const p = _then.at.get(f.id); return p && _overlapDepth(f, z) > _DROP_TOL && Math.hypot(f.x - p.x, f.y - p.y) > _DROP_TOL; }).map(f => ({ id: f.id, zone: z })));
return on.some(q => !own.includes(q.id)) ? _onText(on) : '';
}
function _liesOn(from) {
return _onText(window.WandSolver ? WandSolver.shovedOn(state, from, undefined, true) : []);
}
function _onText(onto) {
const ids = [...new Set(onto.map(q => q.id))], on = [...new Set(onto.map(q => WandChecks.called(q.zone.label)))];
return ids.length ? `${_named(ids)} ${ids.length === 1 ? 'liegt' : 'liegen'} jetzt auf ${on.length > 1 ? `${on.slice(0, -1).join(', ')} und ${on.at(-1)}` : on[0]}.` : '';
}
function _nearText(close) {
const ids = [...new Set(close.map(q => q.id))], at = [...new Set(close.map(q => WandChecks.called(q.zone.label)))];
return ids.length ? `${_named(ids)} ${_zh(ids.length === 1 ? 'ist' : 'sind', ids.length === 1 ? 'hängt' : 'hängen')} jetzt zu nah an ${at.length > 1 ? `${at.slice(0, -1).join(', ')} und ${at.at(-1)}` : at[0]}.` : '';
}
const _fixedText = ids => (WandWords.home ? `${_named(ids)} ${ids.length === 1 ? 'hält' : 'halten'} den Abstand zur Treppe.` : `${_named(ids)} ${ids.length === 1 ? 'ist an der Sicherheitslinie fixiert und müsste' : 'sind an der Sicherheitslinie fixiert und müssten'} sie verlassen.`);
function _ruleTried() {
const back = _noteFrames(), list = state.constraints, was = list.map(c => ({ ...c })), next = state.nextConstraintId;
return () => {
const ids = applyAndCommit.line;
if (!ids.length) return false;
list.length = 0; list.push(...was); state.constraints = list; state.nextConstraintId = next;
back(); refreshAll();
showRuleToast(`${_notHere()} ${_fixedText(ids)} ${_zh('Lös ihn zuerst.', 'Löse zuerst die Fixierung.')}`);
return true;
};
}
function _ontoText(onto) {
const ids = [...new Set(onto.map(q => q.id))], on = [...new Set(onto.map(q => WandChecks.called(q.zone.label)))];
return `${_named(ids)} ${ids.length === 1 ? 'käme' : 'kämen'} auf ${on.length > 1 ? `${on.slice(0, -1).join(', ')} und ${on.at(-1)}` : on[0]} zu liegen.`;
}
function _refusedSize(f, back, again = false) {
if (!again) _refusedSize.aside = null;
const { out } = applyAndCommit, far = k => q => Math.abs(q[k] - back.at.get(q.id)[k]) > 0.05, shoved = state.frames.filter(q => q.locked && q !== f && back.at.has(q.id) && (far('x')(q) || far('y')(q)));
const onto = out.length || shoved.length || !window.WandSolver ? [] : WandSolver.shovedOn(state, [...back.at.values()]).filter(q => q.id !== f.id), onF = onto.map(q => getFrame(q.id));
const none = !out.length && !shoved.length && !onto.length, up = q => { const p = back.at.get(q.id); return !!p && WandShape.over(q).cm > WandShape.over({ ...q, ...p }).cm + 0.05; };
const above = !none || !window.WandShape ? [] : state.frames.filter(q => up(q) && (q !== f || (_underCeiling(back.at.get(f.id)) && _placeOn(f, true, true))));      // a rule brought it over the slope; the picture itself only where it had room under it
const line = !none || above.length ? [] : applyAndCommit.line, onL = line.map(getFrame);      // a rule took it off the line of the staircase it is fixed to
const off = none && !above.length && !line.length && _onWall(back.at.get(f.id)) && !_onWall(f) && f.width <= state.wall.width + 0.005 && f.height <= state.wall.height + 0.005;      // no rule sent it there, and it is not too large: the ledge it stands on holds it
if (above.length && !again && _asideFor(f, back)) return _refusedSize(f, back, true);
if (none && !again && window.WandShape && state.frames.some(q => { const p = back.at.get(q.id), W = p && WandShape.wallFor(p); return !!p && W !== state.wall && WandShape.over(q, W).cm > 0.05; }) && _asideUnderSlope(f, back, false, true)) return _refusedSize(f, back, true);
if (none && !above.length && !line.length && !off) return _heldAtEdge(f, back, again);
const under = off || above.includes(f), stand = under && !_placeOn(f, !off) ? _standsOn(f) : null;      // without the ledge there would be room
const free = under ? _placeOn(f, !off) || _placeOn(f, !off, true) || f : f;      // where it would have to go; a rule kept it from that
const W = state.wall, side = onL.length > 0 || Math.abs(free.x - f.x) > 0.05 || [...shoved, ...above].some(far('x')) || onF.some(far('x')) || out.some(id => { const q = getFrame(id); return q.x < -0.005 || q.x + q.width > W.width + 0.005; }), high = onL.length > 0 || Math.abs(free.y - f.y) > 0.05 || [...shoved, ...above].some(far('y')) || onF.some(far('y')) || out.some(id => { const q = getFrame(id); return q.y < -0.005 || q.y + q.height > W.height + 0.005; });
const on = c => c.enabled !== false && (WandRules.axis(c, CT) === 'x' ? side : high), tied = WandSolver.tied({ constraints: state.constraints.filter(on) }, [f.id]);
const all = stand ? [] : state.constraints.filter(c => on(c) && (c.priority <= 2 || (_then.rules.get(c.id) || {}).met || _met(c, new Map(state.frames.map(q => [q.id, q])))) && WandRules.referencesAny(c, tied)), rules = all.filter(c => WandRules.referencesAny(c, [f.id])), n = rules.length;
const way = n && out.includes(f.id) ? _windowInWay(f, back.at) : '';
back();
const fast = !out.length && !above.length ? [] : [...new Set(all.flatMap(WandRules.frameIds))].filter(id => id !== f.id && getFrame(id) && getFrame(id).locked);
sayHeld({ rules, text: `${_notHere()} ${out.length || off ? `${_named(off ? [f.id] : out)} ${off || out.length === 1 ? 'käme' : 'kämen'} über den Rand der Wand.` : above.length ? `${_named(above.map(q => q.id))} ${above.length === 1 ? 'käme' : 'kämen'} über die Schräge.` : onto.length ? _ontoText(onto) : line.length ? _fixedText(line) : `${_named(shoved.map(q => q.id))} ${shoved.length === 1 ? 'ist gesperrt und müsste' : 'sind gesperrt und müssten'} sich verschieben.`}${stand ? ` Das Bild steht auf ${WandChecks.called(stand.label)}.` : ''}${n ? ` ${n === 1 ? 'Eine Regel verlangt' : `${n} Regeln verlangen`} das${_rulesEnd(rules)}` : ''}${fast.length ? ` ${_named(fast)} ${fast.length === 1 ? 'ist' : 'sind'} gesperrt.` : ''}${way}` });
return true;
}
_refusedSize.aside = null;
function _asideUnderSlope(f, back, overOwn = false, both = false) {
const W = state.wall, was = back.at, C = q => (both ? WandShape.wallFor(was.get(q.id)) : W);
if (f.locked || !window.WandSolver || !WandSolver.isKiwiAvailable() || !state.frames.every(q => was.has(q.id))) return false;
const rules = state.constraints.filter(c => c.enabled !== false && WandRules.frameIds(c).every(id => was.has(id)) && (c.priority <= 2 || _met(c, was))), from = [...was.values()];
const { pos, out, degraded } = WandSolver.solveInWall({ ...state, frames: state.frames.map(q => (q === f ? { ...q, ...applyAndCommit.asked.get(q.id) } : { ...q, x: was.get(q.id).x, y: was.get(q.id).y })), constraints: rules }, { movedFrameIds: [f.id], hold: new Set(rules.map(c => c.id)), from, orderFrom: Object.fromEntries(was), overOwn }), no = () => !overOwn && _dropOpenings().length > 0 && _asideUnderSlope(f, back, true, both);
if (degraded || (out && out.length)) return no();
const base = new Map(state.frames.map(q => [q.id, { ...q, ...pos[q.id] }])), zones = _dropOpenings(), counts = q => _underCeiling(was.get(q.id));
const holds = at => rules.every(c => _met(c, at)), high = at => [...at.values()].filter(q => counts(q) && WandShape.over(q, C(q)).cm > 0.05);
if (!holds(base)) return no();
const tied = (k, id) => [...WandSolver.tied({ constraints: rules.filter(c => WandRules.axis(c, CT) === k) }, [id])];
const fixed = (q, k) => q.locked || (q.staircaseLineLocked && isStaircaseWall()) || (k === 'y' && !!_standsOn(q));
const may = q => {
const w = { ...q, x: was.get(q.id).x, y: was.get(q.id).y, width: was.get(q.id).width, height: was.get(q.id).height }, b = base.get(q.id), ledge = _standsOn(q);
return (_onWall(q) || !_onWall(b)) && (!ledge || (q.x + q.width / 2 >= ledge.x && q.x + q.width / 2 <= ledge.x + ledge.width)) && zones.every(z => { const r = WandZones.expanded(z); return _overlapDepth(q, r) <= Math.max(0, _overlapDepth(w, r), _overlapDepth(b, r)) + _DROP_TOL; });
};
const across = (q, p) => { const way = { x: Math.min(q.x, p.x), y: Math.min(q.y, p.y), width: q.width + Math.abs(q.x - p.x), height: q.height + Math.abs(q.y - p.y) }; return zones.some(z => _overlapDepth(way, z) > _DROP_TOL && !(_overlapDepth(q, z) > _DROP_TOL)); };
const go = (at, k) => {
const to = new Map(at), done = new Set();
for (const q0 of high(at)) {
if (done.has(q0.id)) continue;
const group = tied(k, q0.id).map(id => at.get(id)), size = k === 'x' ? 'width' : 'height';
for (const q of group) done.add(q.id);
if (group.some(q => fixed(q, k))) return null;
const tries = group.flatMap(q => [...(k === 'x' ? WandShape.between(q.y, q, 0, C(q)).map((v, i) => (i ? Math.floor(v * 100 + 1e-6) : Math.ceil(v * 100 - 1e-6)) / 100) : [Math.ceil(WandShape.needY(q, C(q), 0) * 100 - 1e-6) / 100, W.height - q.height]), ...zones.map(WandZones.expanded).flatMap(z => [z[k] - q[size], z[k] + z[size]])].map(v => v - q[k])).sort((a, b) => Math.abs(a) - Math.abs(b));
const by = tries.find(d => group.every(q => { const p = { ...q, [k]: q[k] + d }; return may(p) && !across(q, p) && (!counts(p) || !WandShape.over(p, C(p)).cm); }));
if (by === undefined) return null;
for (const q of group) to.set(q.id, { ...q, [k]: q[k] + by });
}
return to;
};
const far = at => [...at.values()].reduce((sum, q) => sum + Math.hypot(q.x - base.get(q.id).x, q.y - base.get(q.id).y), 0);
const good = at => !!at && !high(at).length && holds(at);
let best = [go(base, 'x'), go(base, 'y')].filter(good).sort((p, q) => far(p) - far(q))[0] || null;
if (!best) for (const id of new Set(high(base).map(q => q.id))) {
const group = tied('y', id);
if (group.some(i => fixed(base.get(i), 'y'))) continue;
const room = Math.min(...group.map(i => W.height - base.get(i).height - base.get(i).y));
for (let i = 1; i <= 40 && room > 0.05; i++) {
const at = new Map(base); for (const j of group) at.set(j, { ...base.get(j), y: base.get(j).y + room * i / 40 });
const to = high(at).length ? go(at, 'x') : at;
if (good(to) && [...to.values()].every(q => may(q) && !across(base.get(q.id), { ...q, x: base.get(q.id).x })) && (!best || far(to) < far(best))) best = to;
}
}
if (!best) return no();
const now = { ...f }, typed = window.WandNail && WandNail._typed ? structuredClone(WandNail._typed) : null;
back();                                                  // from the plan as it was, in one step
Object.assign(f, now); if (typed) WandNail._typed = typed;
for (const q of state.frames) { const p = best.get(q.id); q.x = p.x; q.y = p.y; }
_placed = true;
try { applyAndCommit([f.id]); } finally { _placed = false; }
_refusedSize.aside = state.frames.filter(q => { const b = base.get(q.id); return Math.hypot(q.x - b.x, q.y - b.y) > 0.05; });
return true;
}
const _asideFor = (f, back) => (state.frames.some(q => back.at.has(q.id) && WandShape.wallFor(back.at.get(q.id)) !== state.wall) && _asideUnderSlope(f, back, false, true)) || _asideUnderSlope(f, back);
function _windowInWay(f, was) {
const to = window.WandSolver && WandSolver.isKiwiAvailable() ? _placeOn(f, _underCeiling(was.get(f.id))) : null;
if (!to) return '';
const rules = state.constraints.filter(c => c.enabled !== false && WandRules.frameIds(c).every(id => was.has(id)) && _met(c, was)), from = [...was.values()];
const { pos } = WandSolver.solveKiwi({ ...state, frames: state.frames.map(q => ({ ...q, ...(q === f ? to : was.get(q.id)) })), constraints: rules }, { movedFrameIds: [f.id], passThrough: true, hold: new Set(rules.map(c => c.id)), from });
const on = Math.hypot(pos[f.id].x - to.x, pos[f.id].y - to.y) > 0.05 ? [] : WandSolver.shovedOn(state, from, pos).filter(q => q.id !== f.id);
return on.length ? ` ${WandChecks.called(on[0].zone.label)} ist im Weg.` : '';
}
function _windowsInWay(sized, was) {
if (!window.WandSolver || !WandSolver.isKiwiAvailable()) return [];
const rules = state.constraints.filter(c => c.enabled !== false && WandRules.frameIds(c).every(id => was.has(id)) && _met(c, was)), from = [...was.values()];
const { pos } = WandSolver.solveKiwi({ ...state, constraints: rules }, { movedFrameIds: sized.map(f => f.id), passThrough: true, hold: new Set(rules.map(c => c.id)), from });
return [...new Set(WandSolver.shovedOn(state, from, pos).filter(q => _overlapDepth(was.get(q.id), WandZones.expanded(q.zone)) > _DROP_TOL).map(q => q.zone))];
}
function _heldAtEdge(f, back, again = false) {
const gave = _gaveAtEdge([f], back.at, new Map(state.frames.map(q => [q.id, { ...q }])));
if (!gave.length) return false;
const atSlope = W => !gave.out.length && !!window.WandShape && !!WandShape.slope(state.wall) && WandShape.askOn(W, () => _aboveSlope(f) > -0.06), measured = !atSlope(state.wall) && atSlope(WandShape.wallFor(back.at.get(f.id)));
const who = gave.out.length ? gave.out : [f.id], where = measured || atSlope(state.wall) ? 'über die Schräge' : 'über den Rand der Wand', wide = measured ? WandShape.widthWhy({ measured: WandMounting.asMeasured(state).wall.width }) : '';
if (where === 'über die Schräge' && !again && _asideFor(f, back)) return _refusedSize(f, back, true);
const axes = gave.map(c => WandRules.axis(c, CT)), all = state.constraints.filter(c => c.enabled !== false && axes.includes(WandRules.axis(c, CT)) && WandRules.frameIds(c).every(id => back.at.has(id)) && _met(c, back.at)), tied = WandSolver.tied({ constraints: all }, [f.id]);
const own = gave.filter(c => WandRules.referencesAny(c, [f.id])), rules = own.length ? own : all.filter(c => WandRules.referencesAny(c, [f.id])), n = rules.length;
const fast = [...new Set((own.length ? own : all.filter(c => WandRules.referencesAny(c, tied))).flatMap(WandRules.frameIds))].filter(id => id !== f.id && getFrame(id).locked), way = _windowInWay(f, back.at);
back();
sayHeld({ rules, text: `${_notHere()} ${_named(who)} ${who.length === 1 ? 'käme' : 'kämen'} ${where}.${wide} ${n === 1 ? 'Eine Regel verlangt' : `${n} Regeln verlangen`} das${_rulesEnd(rules)}${fast.length ? ` ${_named(fast)} ${fast.length === 1 ? 'ist' : 'sind'} gesperrt.` : ''}${way}` });
return true;
}
function _putSizes(frames, put0, ids = some => some.map(f => f.id)) {
const put = Object.assign(some => { put0(some); _toItsLine(state.frames); }, { keeps: put0.keeps }), onLine = _lineFrames();
const back = _noteFrames(), ui = state.ui = state.ui || {}, last = ui._lastSolvedPos;
const from = state.frames.map(f => ({ id: f.id, ...back.at.get(f.id) })), was = new Map(from.map(p => [p.id, p])), whole = new Set(from.filter(_onWall).map(p => p.id));
const zones = !window.WandZones ? [] : WandZones.list(state).filter(z => WandZones.kindOf(z).blocks === 'frame' && z.kind !== 'furniture').map(z => [z, WandZones.expanded(z)]);
const harm = (some, moved = ids(some)) => {
back.quiet(); put(some);
const { pos, solved } = solve(moved), all = [];
ui._lastSolvedPos = last;
const at = Object.fromEntries(state.frames.map(f => [f.id, pos[f.id] && (solved || !moved.includes(f.id)) ? pos[f.id] : { x: f.x, y: f.y }]));
const far = f => Math.max(Math.abs(at[f.id].x - f.x), Math.abs(at[f.id].y - f.y)) > 0.05;
for (const f of state.frames) if (isFrameFast(f) && far(f)) all.push(['locked', f.id]);
for (const f of onLine) if (_offLine({ ...f, ...at[f.id] })) all.push(['line', f.id]);
if (window.WandSolver) for (const id of new Set([...WandSolver.leaves(WandSolver.room(state, from), at), ...state.frames.filter(f => whole.has(f.id) && !_onWall({ ...f, ...at[f.id] })).map(f => f.id)])) all.push(['edge', id]);      // also by its own size alone
for (const f of state.frames) {
const w = was.get(f.id), alone = _byItself(f, w, put.keeps), there = { ...f, ...at[f.id] };
if (window.WandShape && WandShape.over(there).cm && !WandShape.over({ ...f, ...w }).cm) all.push(['slope', f.id]);      // as the edge: also by its own size alone
const pushed = Math.max(Math.abs(there.x - alone.x), Math.abs(there.y - alone.y)) > 0.05;
for (const [z, r] of zones) if (_overlapDepth(w, z) <= 0.05 && ((far(f) && _overlapDepth(there, r) > Math.max(0, _overlapDepth(w, r), _overlapDepth(f, r)) + 0.05)
|| (pushed && _overlapDepth(there, z) > Math.max(0, _overlapDepth(alone, z)) + 0.05))) all.push(['zone', f.id, z]);
}
for (const c of _gaveAtEdge(some.filter(f => !f.locked), was, new Map(state.frames.map(f => [f.id, { ...f, ...at[f.id] }])))) for (const f of some) if (WandSolver.tied(state, WandRules.frameIds(c)).has(f.id)) all.push(['edge', f.id]);
if (all.some(q => q[0] === 'edge')) { const on = _windowsInWay(moved.map(getFrame), was); for (const q of all) if (q[0] === 'edge') q.also = on; }      // it is sent there because of a window: named as well
return all;
};
const now = harm(frames);
if (!now.length) return [];
const same = q => q[0] + '|' + q[1] + '|' + (q[2] ? q[2].id : ''), anyway = new Set(harm([], ids(frames)).map(same)), bad = some => harm(some).filter(q => !anyway.has(same(q)));      // a fixed rule that is not met moves it whatever the sizes are
const tied = window.WandSolver ? WandSolver.tied(state, now.map(q => q[1])) : new Set(frames.map(f => f.id)), why = [];
let kept = frames.filter(f => !tied.has(f.id));
if (bad(kept).length) kept = [];
for (const f of frames) {                                // one after the other: two may be too much where each alone has room
if (kept.includes(f)) continue;
const more = frames.filter(q => q === f || kept.includes(q)), no = bad(more);
if (no.length) why.push(...no.map(q => Object.assign(q, { of: f }))); else kept = more;
}
back.quiet(); put(kept);
return Object.assign(frames.filter(f => !kept.includes(f)), { why });
}
function _byItself(f, was, keeps = 'middle') {
if (keeps === 'place') return f;
const q = { ...f, x: keeps === 'corner' ? was.x : was.x + (was.width - f.width) / 2, y: keeps === 'corner' ? was.y : was.y + (was.height - f.height) / 2 };
_backOnWall(q, was);
return q;
}
function _whyLeft(left, main) {
const has = k => (left.why || []).filter(q => q[0] === k), on = [...new Set([...has('zone').map(q => q[2]), ...has('edge').flatMap(q => q.also || [])].map(z => WandChecks.called(z.label)))], where = on.length > 1 ? `${on.slice(0, -1).join(', ')} oder ${on.at(-1)}` : on[0];
const edge = has('edge').length > 0, high = has('slope').length > 0, line = has('line').length > 0, locked = has('locked').length > 0 || !(edge || high || line || on.length), parts = [];
if (main) return locked ? 'müsste sich ein gesperrtes Bild verschieben' : edge ? 'käme ein Bild über den Rand der Wand' : high ? 'käme ein Bild über die Schräge' : line ? _zh('verlöre ein Bild den Abstand zur Treppe', 'müsste ein fixiertes Bild die Sicherheitslinie verlassen') : `käme ein Bild auf ${where} zu liegen`;
if (locked) parts.push('sich sonst ein gesperrtes Bild verschieben müsste');
if (line) parts.push(`${parts.length ? '' : 'sonst '}${_zh('ein Bild den Abstand zur Treppe verlöre', 'ein fixiertes Bild die Sicherheitslinie verlassen müsste')}`);
const at = [edge && 'über den Rand der Wand', high && 'über die Schräge', on.length && `auf ${where}`].filter(Boolean).join(' oder ');
if (at) parts.push(`${parts.length ? '' : 'sonst '}ein Bild ${at} käme`);
return `weil ${parts.join(' oder ')}`;
}
const _allNamed = left => { const n = left.map(f => WandChecks.called(f)); return n.length > 3 ? `${n.slice(0, 2).join(', ')} und ${n.length - 2} weitere Bilder` : [n.slice(0, -1).join(', '), n.at(-1)].filter(Boolean).join(' und '); };
const _butNot = left => (left.length ? `, nur ${_allNamed(left)} nicht, ${_whyLeft(left)}` : '');
const _stayAsTheyAre = left => `${_allNamed(left)} ${left.length === 1 ? 'bleibt, wie es ist' : 'bleiben, wie sie sind'}, ${_whyLeft(left)}.`;
const _onWall = f => f.x >= -0.005 && f.y >= -0.005 && f.x + f.width <= state.wall.width + 0.005 && f.y + f.height <= state.wall.height + 0.005;
const _whole = (f, cut) => _onWall(f) && !(cut && WandShape.over(f).cm);
const _underCeiling = was => !!window.WandShape && !!WandShape.slope(state.wall) && !WandShape.over(was).cm;
const _standsOn = f => (window.WandLedge ? WandLedge.holds(f, state) : null);
function _placeOn(f, cut, off = false, ok = () => true) {
const W = state.wall, ledge = off ? null : _standsOn(f), low = W.height - f.height, x = Math.max(0, Math.min(f.x, W.width - f.width)), y = ledge ? ledge.y - f.height : Math.max(0, Math.min(f.y, low));
const stairs = !!f.staircaseLineLocked && isStaircaseWall(), can = p => {
const q = { ...f, ...p };
if (stairs) enforceStaircaseLineLock(q);
return _whole(q, cut) && ok(q) && (!ledge || (q.x + q.width / 2 >= ledge.x && q.x + q.width / 2 <= ledge.x + ledge.width)) ? { x: q.x, y: q.y } : null;
};
if (can({ x, y })) return can({ x, y });
if (!cut) return null;
if (stairs) {                                            // its height comes from the line of the stairs: along that
const s = WandShape.nearest(f, 0, { at: y, ok: can });
if (s) return can(s);
for (let d = 0.5; d < W.width; d += 0.5) for (const to of [x - d, x + d]) if (to >= 0 && to <= W.width - f.width && can({ x: to, y })) return can({ x: to, y });
return null;
}
return WandShape.nearest(f, 0, { at: ledge ? y : null, ok: can });
}
function _backOnWall(f, was) {
if (f.locked || !_onWall(was)) return false;
const ledge = _standsOn(f);
if (ledge) f.y = ledge.y - f.height;                      // it stays on it, as after every commit
const cut = _underCeiling(was), W = window.WandShape ? WandShape.wallFor(was) : state.wall, both = W !== state.wall && WandShape.askOn(W, () => (_whole(f, true) ? f : _placeOn(f, true)));
const to = both || (_whole(f, cut) ? null : _placeOn(f, cut) || (cut && _placeOn(f, false))), far = !!to && (Math.abs(f.x - to.x) > 0.05 || Math.abs(f.y - to.y) > 0.05);
if (to) Object.assign(f, { x: to.x, y: to.y });
return far;
}
function _fitOnWall(f, was) {
if (_onWall(was)) return _backOnWall(f, was);
f.x = Math.max(0, Math.min(state.wall.width - f.width, f.x)); f.y = Math.max(0, Math.min(state.wall.height - f.height, f.y));
return false;
}
function _lockedOut(f, back) {
const was = back.at.get(f.id);
if (!f.locked || !_onWall(was) || _whole(f, _underCeiling(was))) return false;
const where = _onWall(f) ? 'über die Schräge' : 'über den Rand der Wand';
back();
showRuleToast(`${_notHere()} ${WandChecks.called(f)} käme ${where}. Das Bild ist gesperrt.`);
return true;
}
function _gaveAtEdge(sized, was, at) {
if (!window.WandHome || !WandHome.on()) return Object.assign([], { out: [] });
const W = state.wall, near = (f, k) => { const q = at.get(f.id); if (q[k === 'x' ? 'width' : 'height'] > W[k === 'x' ? 'width' : 'height'] + 0.005) return false;      // larger than the wall: it keeps its place, no rule is to blame
const low = k === 'x' ? q.x : q.y, high = k === 'x' ? W.width - q.x - q.width : W.height - q.y - q.height;
return Math.min(low, high) < 0.06 || (_underCeiling(was.get(f.id)) && WandShape.askOn(WandShape.wallFor(was.get(f.id)), () => _aboveSlope(q) > -0.06 && !!_placeOn(q, true, true))); };
const lost = state.constraints.filter(c => c.enabled !== false && c.priority > 2 && WandRules.frameIds(c).every(id => was.has(id) && at.has(id)) && _met(c, was) && !_met(c, at));
const own = lost.filter(c => sized.some(f => _onWall(was.get(f.id)) && WandRules.referencesAny(c, [f.id]) && near(f, WandRules.axis(c, CT))));
if (!lost.length || own.length) return Object.assign(own, { out: [] });
const free = _withoutEdges(sized, was, at), out = free ? WandSolver.leaves(WandSolver.room({ ...state, frames: free.map(f => ({ ...f, ...at.get(f.id) })) }, [...was.values()]), Object.fromEntries(free.map(f => [f.id, f]))) : [];
if (!out.length) return Object.assign([], { out });
const there = new Map(free.map(f => [f.id, f])), big = (f, k) => at.get(f.id)[k === 'x' ? 'width' : 'height'] > W[k === 'x' ? 'width' : 'height'] + 0.005;
return Object.assign(lost.filter(c => { const k = WandRules.axis(c, CT), tied = WandSolver.tied(state, WandRules.frameIds(c)), F = sized.filter(f => tied.has(f.id)); return _met(c, there) && F.length > 0 && F.every(f => _onWall(was.get(f.id)) && !big(f, k)) && out.some(id => tied.has(id)); }), { out });
}
function _withoutEdges(sized, was, at) {
if (!window.WandSolver || !WandSolver.isKiwiAvailable()) return null;
const frames = state.frames.filter(f => was.has(f.id)).map(f => ({ ...f, ...at.get(f.id) })), from = [...was.values()], rules = state.constraints.filter(c => c.enabled !== false && WandRules.frameIds(c).every(id => was.has(id)) && _met(c, was)), s = { ...state, frames, constraints: rules };
const { pos, degraded } = WandSolver.solveKiwi(s, { movedFrameIds: sized.filter(f => !f.locked).map(f => f.id), hold: new Set(rules.map(c => c.id)), from, orderFrom: Object.fromEntries(was) });
return degraded || WandSolver.shovedOn(s, from, pos).length ? null : frames.map(f => ({ ...f, x: pos[f.id].x, y: pos[f.id].y }));
}
const _highNow = q => !!window.WandShape && !!WandShape.slope(state.wall) && WandShape.over(q, WandMounting.asMeasured(state).wall).cm > 0;
function _backText(moved) {
const still = moved.filter(_highNow), back = moved.filter(f => !still.includes(f));
return [_onWallText(back), !still.length ? '' : `${_named(still.map(q => q.id))} ${still.length === 1 ? 'ist' : 'sind'} etwas verschoben.`].filter(Boolean).join(' ');
}
const _onWallText = moved => (!moved.length ? '' : moved.length === 1 ? `${WandChecks.called(moved[0])} ist etwas verschoben, damit das Bild an der Wand bleibt.` : `${_named(moved.map(f => f.id))} sind etwas verschoben, damit sie an der Wand bleiben.`);
function _sizeText(f, moved) {
const wide = f.width > state.wall.width + 0.005, tall = f.height > state.wall.height + 0.005, who = WandChecks.called(f);
const real = window.WandShape && WandShape.slope(state.wall) ? WandMounting.asMeasured(state).wall : state.wall, high = q => real !== state.wall && WandShape.over(q, real).cm > 0, room = () => !!WandShape.askOn(WandShape.both(), () => _placeOn(f, true, true));
if (high(f) && !wide && !tall && !WandShape.over(f).cm && !room()) return `${who} hat unter der Schräge keinen Platz.${WandShape.widthWhy(WandShape.over(f, real))}`;
const went = [...new Set([...(moved ? [f] : []), ...(_refusedSize.aside || [])])];
return wide || tall ? `${who} ist ${wide && tall ? 'grösser' : wide ? 'breiter' : 'höher'} als die Wand.`
: window.WandShape && WandShape.over(f).cm && !_placeOn(f, true, true) ? `${who} hat ${_placeOn({ ...f, staircaseLineLocked: false }, true, true) ? _zh('mit dem Abstand zur Treppe ', 'an der Sicherheitslinie ') : ''}unter der Schräge keinen Platz.` : _backText(went);
}
function _saySized(f, moved, more) {
const own = [_sizeText(f, moved), more].filter(Boolean);
if (own.length) _sayWith(own.join(' '));
}
function _sayWith(msg) {
const said = applyAndCommit.said;
sayHeld({ rules: [], ...said, text: _andOver([msg, said && said.text].filter(Boolean).join(' ')) });
}
function _putType(frames, put, done) {
const back = _noteFrames(), onWall = some => {
put(some);
for (const f of some) _backOnWall(f, back.at.get(f.id));
};
onWall.keeps = 'corner';
const left = _putSizes(frames, onWall, () => []);            // nobody is held at the place: the rules spread them to both sides
applyAndCommit();
const said = applyAndCommit.said;
if (left.length) sayHeld({ rules: [], ...said, text: _andOver([left.length < frames.length && done, _stayAsTheyAre(left), said && said.text].filter(Boolean).join(' ')) });
}
function _liftMoved(moved, came) {
const rest = state.frames.filter(f => !moved.includes(f)), stayed = rest.filter(f => !came.includes(f));
const over = [...moved.map(f => [f, rest]), ...came.map(f => [f, stayed])].map(([f, all]) => [f, all.filter(q => _overlapDepth(f, q) > _DROP_TOL)]).filter(([, under]) => under.length);
if (over.length) {
const lift = f => (moved.includes(f) ? 2 : over.some(([q]) => q === f) ? 1 : 0);         // drawn last
const order = drawOrder();
[0, 1, 2].flatMap(k => order.filter(f => lift(f) === k)).forEach((f, i) => { f._top = i; });
}
return over;
}
function _overText(over, several) {
if (WandChecks.onlyWarns()) return WandChecks.few(WandChecks.overlapTexts(over.flatMap(([p, all]) => all.map(q => [p, q]))), WandChecks.MORE.over).join(' ');
const [f, under] = over[0];
return several || over.length > 1 ? 'Bilder liegen jetzt übereinander.' : under.length === 1 ? `${WandChecks.called(f)} liegt jetzt über ${WandChecks.called(under[0])}.` : `${WandChecks.called(f)} liegt jetzt über ${under.length} Bildern.`;
}
function _overSince(moved) {
const was = _then.at, lay = (a, b) => was.has(a.id) && was.has(b.id) && _overlapDepth(was.get(a.id), was.get(b.id)) > _DROP_TOL;
const own = moved.map(getFrame), came = state.frames.filter(f => { const p = was.get(f.id); return !own.includes(f) && p && Math.hypot(f.x - p.x, f.y - p.y) > _DROP_TOL; });
const grown = WandChecks.onlyWarns() && own.some(f => { const p = was.get(f.id); return p && (p.width !== f.width || p.height !== f.height); });
const hits = !grown ? [] : WandChecks.nearFurniture([...own, ...came], WandZones.list(state)).filter(h => h.behind && was.has(h.f.id) && !(_overlapDepth(was.get(h.f.id), h.z) > _DROP_TOL));
const near = WandChecks.few(WandChecks.nearTexts(hits), WandChecks.MORE.near).join(' ');
const pairs = WandChecks.overlapPairs(state.frames, [...own, ...came].map(f => f.id));
if (!pairs.some(([a, b]) => !lay(a, b))) return near;
const over = _liftMoved(own, came);                                        // the whole pile, as after a drag; and those moved together, which may now lie on each other
return [WandChecks.onlyWarns() || !over.length ? _overText(pairs.map(([a, b]) => [a, [b]]), true) : _overText(over, own.length > 1), near].filter(Boolean).join(' ');
}
function settleDrop(ids, start = []) {
const moved = ids.map(getFrame).filter(Boolean), one = moved.length === 1 && moved[0].name, said = [];
let open = '', free = true;
const was = new Map(start.map(p => [p.id, p])), at0 = id => ({ ...getFrame(id), ...was.get(id) }), worse = (f, z) => _overlapDepth(f, WandZones.expanded(z)) > Math.max(0, _overlapDepth(at0(f.id), WandZones.expanded(z))) + _DROP_TOL;      // each window by itself: off one and onto another counts
const brought = state.frames.filter(f => was.has(f.id) && !moved.includes(f) && !f.locked && Math.hypot(f.x - was.get(f.id).x, f.y - was.get(f.id).y) > _DROP_TOL && _dropOpenings().some(z => worse(f, z))), block = [...moved, ...brought];
const held = () => _dropOpenings().filter(z => block.some(f => _overlapDepth(f, WandZones.expanded(z)) > _DROP_TOL && !(brought.includes(f) && !worse(f, z)))), near = held()[0];
if (near) {
const on = held().find(z => block.some(f => _overlapDepth(f, z) > _DROP_TOL));       // only in its margin: a few cm, no words
const before = state.frames.map(f => [f, f.x, f.y, moved.includes(f) ? Infinity : Math.max(0, _misplaced(brought.includes(f) ? at0(f.id) : f)) + _DROP_TOL]);
free = false;
const lie = moved.map(f => [f, f.x, f.y]), apart = () => { const [[a, ax, ay]] = lie; return lie.some(([f, x, y]) => Math.abs(f.x - a.x - x + ax) > 0.05 || Math.abs(f.y - a.y - y + ay) > 0.05); };
for (const [only, far, any] of [...(moved.length > 1 ? [false, true] : [true]).flatMap(any => [['', false, any], ['x', false, any], ['y', false, any], ['', true, any], ['x', true, any], ['y', true, any]])]) {
const way = _nearestFree(block, only, far);
if (!way) continue;
for (const f of moved) {
f.x += way.dx; f.y += way.dy;
if (f.staircaseLineLocked && isStaircaseWall()) enforceStaircaseLineLock(f);
}
applyAndCommit(ids, true);
free = !held().length && before.every(([f, , , most]) => _misplaced(f) <= most) && (any || !apart());
if (free) break;
for (const [f, x, y] of before) { f.x = x; f.y = y; }
applyAndCommit(ids, true);
}
const far = before.some(([f, x, y]) => Math.hypot(f.x - x, f.y - y) > WandHang.GAP_CM), z = on || near;
const lies = free ? [] : block.filter(f => _overlapDepth(f, z) > _DROP_TOL).map(f => f.id), alone = one && !brought.length;
const more = free || !brought.length ? '' : _onText(held().filter(q => q !== z).flatMap(q => block.filter(f => _overlapDepth(f, q) > _DROP_TOL).map(f => ({ id: f.id, zone: q }))));
if (on || far) open = !free ? (brought.length ? `${_named(lies.length ? lies : brought.map(f => f.id))} ${(lies.length || brought.length) === 1 ? 'liegt' : 'liegen'} jetzt über „${z.label}“. ${_zh('Es war kein Platz frei.', 'Ein freier Platz war nicht zu finden.')}` : one ? `„${one}“ liegt jetzt über „${z.label}“. ${_zh('Es war kein Platz frei.', 'Ein freier Platz war nicht zu finden.')}` : `Bilder liegen jetzt über „${z.label}“. ${_zh('Es war kein Platz frei.', 'Ein freier Platz war nicht zu finden.')}`)
: alone ? `„${z.label}“ bleibt frei: „${one}“ ${_zh('ist', 'hängt')} jetzt am nächsten freien Platz.` : `„${z.label}“ bleibt frei: Die Bilder ${_zh('sind', 'hängen')} jetzt am nächsten freien Platz.`;
if (open && more) open += ` ${more}`;
}
const went = !start.length || state.frames.some(f => { const p = was.get(f.id); return !p || Math.hypot(f.x - p.x, f.y - p.y) > 0.005; });
const back = settleDrop.back = went ? _fetchBack(_own(ids)) : null;
const came = state.frames.filter(f => !moved.includes(f) && was.has(f.id) && Math.hypot(f.x - was.get(f.id).x, f.y - was.get(f.id).y) > _DROP_TOL);
const over = _liftMoved(moved, came);
if (start.length) for (const [i, f] of moved.entries()) {
const under = moved.slice(i + 1).filter(q => _overlapDepth(f, q) > _DROP_TOL && !(_overlapDepth(at0(f.id), at0(q.id)) > _DROP_TOL));
if (under.length) over.push([f, under]);
}
if (open && !(free && over.some(([f]) => moved.includes(f)))) said.push(open);              // on a picture it is no free place: then only what it lies over
if (over.length) said.push(_overText(over, moved.length > 1));
if (WandChecks.onlyWarns()) said.push(...WandChecks.few(WandChecks.nearTexts(WandChecks.nearFurniture([...moved, ...came], WandZones.list(state))), WandChecks.MORE.near));
if (back && back.text) said.push(back.text);
return said.join(' ');
}
settleDrop.back = null;
function _dragHeld(d, edge = [], high = [], line = []) {
if (!d.wish || !d.allStart) return null;
const start = new Map(d.allStart.map(p => [p.id, p])), dx = d.wish[0] - d.startFrameX, dy = d.wish[1] - d.startFrameY, way = Math.hypot(dx, dy);
const ids = [d.frameId, ...d.others.filter(o => !o.distanceCoMove).map(o => o.id)].filter(getFrame), asked = new Map(ids.map(id => { const q = { ...getFrame(id), x: start.get(id).x + dx, y: start.get(id).y + dy }; if (!q.locked) enforceStaircaseLineLock(q); return [id, { x: q.x, y: q.y }]; }));      // one fixed to the line of a staircase was sent along it
const went = Math.hypot(getFrame(d.frameId).x - d.startFrameX, getFrame(d.frameId).y - d.startFrameY) > 1, drift = k => went && Math.abs(k === 'x' ? dx : dy) <= Math.min(15, way / 4);
const axes = ['x', 'y'].filter(k => !drift(k) && ids.some(id => { const miss = Math.abs(getFrame(id)[k] - asked.get(id)[k]); return miss > Math.max(1, Math.min(10, way / 15)) && (miss > 3 || miss > way / 3); }));
const far = d.others.filter(o => { const f = o.distanceCoMove && getFrame(o.id), W = state.wall; return f && (o.startX + dx < Math.min(0, o.startX) - 0.05 || o.startX + dx > Math.max(W.width - f.width, o.startX) + 0.05 || (!(d.byLine && d.byLine.has(o.id)) && (o.startY + dy < Math.min(0, o.startY) - 0.05 || o.startY + dy > Math.max(W.height - f.height, o.startY) + 0.05))); }).map(o => o.id);
const out = window.WandSolver ? WandSolver.leaves(WandSolver.room({ ...state, frames: state.frames.map(f => ({ ...f, ...start.get(f.id) })) }), Object.fromEntries(state.frames.map(f => [f.id, f]))).filter(id => !ids.includes(id)) : [];
if (!axes.length && !out.length) return null;
const all = axes.length ? [...new Set([...edge, ...far.filter(id => axes.some(k => _atEdge(getFrame(id), k)))])] : [], held = _heldText(ids, asked, { edge: all, high, line, out, axes });
const at = all.flatMap(id => axes.filter(k => _atEdge(getFrame(id), k)).map(k => [id, k]));
return held && { ...held, after: () => (!at.length || at.some(([id, k]) => _atEdge(getFrame(id), k)) ? held
: _heldText(ids, asked, { out: out.filter(id => !_onWall(getFrame(id))), axes: axes.filter(k => !at.some(q => q[1] === k)) })) };
}
function _lowerThere(d) {
const lead = getFrame(d.frameId);
if (!lead || !window.WandShape || !WandShape.slope(state.wall)) return '';
const by = lead.y - d.startFrameY, held = d.others.map(o => ({ f: getFrame(o.id), was: o.startY })).filter(({ f, was }) => f && f.y - was - by > 1 && f.y - WandShape.needY(f) < 0.1 && WandZones.sides(f, state.wall).slope);
const low = held.filter(({ f, was }) => f.y - was > 1).map(({ f }) => f.id), less = by < -1 ? held.map(({ f }) => f.id).filter(id => !low.includes(id)) : [];
return [low.length && `${_named(low)} ${_zh(low.length === 1 ? 'ist' : 'sind', low.length === 1 ? 'hängt' : 'hängen')} jetzt tiefer, weil dort die Schräge ist.`,
less.length && `${_named(less)} ${less.length === 1 ? 'geht' : 'gehen'} nicht so weit hinauf, weil dort die Schräge ist.`].filter(Boolean).join(' ');
}
const _atEdge = (f, k) => f[k] < _DROP_TOL || f[k] + (k === 'x' ? f.width - state.wall.width : f.height - state.wall.height) > -_DROP_TOL;
function _rubberband(offset, dim = 80, k = 0.55) {
const a = Math.abs(offset);
return Math.sign(offset) * (1 - 1 / (a * k / dim + 1)) * dim;
}
function renderDragGhost() {
const d = state.drag;
if (!d || !d.active || d.requestedX == null) return '';
const f = getFrame(d.frameId);
if (!f) return '';
const dx = d.requestedX - f.x, dy = d.requestedY - f.y;
if (Math.hypot(dx, dy) < 0.5) return '';
const gx = f.x + _rubberband(dx), gy = f.y + _rubberband(dy);
const p = toSvg(gx, gy), w = scale(f.width), h = scale(f.height);
let out = `<g class="drag-ghost" pointer-events="none">` +
`<rect x="${p.x}" y="${p.y}" width="${w}" height="${h}" rx="2" fill="none" stroke="#6c757d" stroke-width="1.2" stroke-dasharray="5 4"/>`;
if (Math.hypot(dx, dy) > 3) {
const axis = Math.abs(dx) > 0.5 && Math.abs(dy) > 0.5 ? '' : (Math.abs(dx) > 0.5 ? ' horizontal' : ' vertikal');
const text = _zh('Hier hält eine Regel', `durch Regeln${axis} fixiert`);
const tw = text.length * 6.1 + 12;
const tx = p.x + w / 2, ty = p.y - 10;
out += `<rect x="${tx - tw / 2}" y="${ty - 12}" width="${tw}" height="17" rx="4" fill="rgba(20,22,28,0.9)"/>` +
`<text class="drag-ghost-note" x="${tx}" y="${ty}" text-anchor="middle" font-size="11" font-family="system-ui" fill="#fff">${text}</text>`;
}
return out + '</g>';
}
function applyAndCommit(movedFrameIds = null, passThrough = !!(state.drag && state.drag.active), say = !passThrough, meant = null) {
_meant = meant;
try { _applyAndCommit(movedFrameIds, passThrough, say); } finally { _meant = null; }
}
applyAndCommit.said = null;
applyAndCommit.over = '';
applyAndCommit.line = [];
applyAndCommit.asked = new Map();
function _applyAndCommit(movedFrameIds, passThrough, say) {
const moved = [...new Set(Array.isArray(movedFrameIds) ? movedFrameIds : (movedFrameIds ? [movedFrameIds] : []))].filter(getFrame), movedSet = new Set(moved), step = _stepped();
if (window.WandLedge) WandLedge.follow(state);          // pictures on a ledge that moved come along
const onLine = _lineFrames(), sent = moved.length ? _own(moved).map(getFrame).filter(f => { const w = onLine.includes(f) && _then.at.get(f.id); return w && w.width === f.width && w.height === f.height && Math.abs(f.y - w.y) > 0.005 && _offLine(f, 0.005); }).map(f => f.id) : [];
const beside = moved.map(getFrame).filter(f => { const w = _then.at.get(f.id); return w && !onLine.includes(f) && Math.abs(f.y - w.y) < 0.005; }).map(f => f.id);      // it hung beside its line and was only sent sideways: nobody asked for another height
_toItsLine(moved.map(getFrame));
if (!moved.some(id => _ksGrown(getFrame(id), _then.at.get(id)))) _withTheFixed(moved, _own(moved), id => _then.at.get(id));
const asked = new Map(moved.map(id => { const f = getFrame(id); return [id, { x: f.x, y: beside.includes(id) ? _then.at.get(id).y : f.y }]; }));
applyAndCommit.asked = asked;
const hand = moved.length ? _own(moved) : _then.wall !== _wallSize() ? [] : state.frames.filter(f => { const t = _then.at.get(f.id); return t && Math.hypot(f.x - t.x, f.y - t.y) > 0.005; }).map(f => f.id);
const { pos, violations, rejected, edge, out, stop, high, line, solved } = solve(moved, passThrough);
for (const f of state.frames) {
const p = pos[f.id], was = _then.at.get(f.id);
if (!p || (!solved && movedSet.has(f.id))) continue;
for (const k of ['x', 'y']) f[k] = was && Math.abs(p[k] - was[k]) < 1e-6 ? was[k] : p[k];      // held at its place: exactly there, so it is no undo step
}
_stayedAll(_own(moved), asked);
applyAndCommit.said = null; applyAndCommit.over = ''; applyAndCommit.out = out || []; applyAndCommit.line = onLine.filter(f => _offLine(f)).map(f => f.id);
if (state.drag && state.drag.active) { state.drag.edge = edge; state.drag.high = high; state.drag.line = line; }
else {
if (say) _sayStep(moved, asked, { edge, out, stop, high, line }, hand, step, sent);
rememberRules();
}
if (window.WandLedge) WandLedge.remember(state);
state.violations = violations;
state.solverRejected = rejected || [];
if (window.WandConflicts) {
const cr = WandConflicts.afterCommit(state);
if (cr.autoOpen) setTimeout(() => openConflictDialog(), 0);
}
}
function _stayedAll(own, asked) {
const at = id => _then.at.get(id), same = (f, p) => !!p && Math.hypot(f.x - p.x, f.y - p.y) < 0.005;
if (!own.length || !own.every(id => same(getFrame(id), at(id))) || !own.some(id => !same(asked.get(id), at(id)))) return;
if (_then.wall !== _wallSize() || _then.zones !== _zonesNow() || _then.at.size !== state.frames.length || _then.rules.size !== state.constraints.length) return;
if (state.constraints.some(c => (_then.rules.get(c.id) || {}).key !== _wcRuleKey(c)) || state.frames.some(f => { const p = at(f.id); return !p || p.width !== f.width || p.height !== f.height; })) return;
const F = new Map(state.frames.map(f => [f.id, f]));
if (state.constraints.some(c => c.enabled !== false && c.priority <= 2 && _met(c, F) && !_met(c, _then.at))) return;
for (const f of state.frames) { f.x = at(f.id).x; f.y = at(f.id).y; }
}
function _sayStep(moved, asked, at, hand, began, sent = []) {
const resized = id => { const t = _then.at.get(id), f = getFrame(id); return !!t && (t.width !== f.width || t.height !== f.height); };
const sized = moved.some(resized), { hold } = _rulesNow(moved), held = _heldText(moved, asked, { ...at, sized });
const step = began && _stepped(), back = step ? _fetchBack([...hand, ..._inHand]) : null, F = new Map(state.frames.map(f => [f.id, f]));
const lost = state.constraints.filter(c => c.enabled !== false && c.priority > 2 && hold.has(c.id) && !_met(c, F) && !(held && held.rules.includes(c))), n = lost.length;
const now = state.frames.map(f => `${f.id}:${f.x.toFixed(2)}/${f.y.toFixed(2)}`).join(), again = !step && moved.length && _sayStep.put && _sayStep.put.at === now ? _sayStep.put.text : '';
const put = step && !sized && window.WandSolver ? _broughtOn(moved.length ? _own(moved) : hand) : again;
if (step || put) _sayStep.put = put ? { text: put, at: now } : null;
const parts = [sent.length && { text: _staysOnLine(sent), rules: [] }, held, put && { text: put, rules: [] }, n && { text: `${n === 1 ? 'Eine Regel lässt' : `${n} Regeln lassen`} sich hier nicht ganz einhalten${_rulesEnd(lost)}`, rules: lost }, back && back.text && back].filter(Boolean);
const said = applyAndCommit.said = parts.length ? { text: parts.map(p => p.text).join(' '), rules: [...new Set(parts.flatMap(p => p.rules))], held: !!held && held.rules.length > 0, by: held, rest: parts.filter(p => p !== held) } : null;
const over = applyAndCommit.over = moved.length || step ? _overSince(moved) : '';
if (over) _saySoon(over, [], true);                                // a button that has its own message says it, too
if (said) sayHeld({ ...said, text: _andOver(said.text) }); else if (over) showRuleToast(over);
}
const MAX_HISTORY = 60;      // one history over all walls and rooms (undo-all.js)
function getSnapshot() {
const snapshotFrames = state.frames.map(f => {
if (f.imageId && 'imageDataUrl' in f) {
const { imageDataUrl, ...rest } = f;
return WandThumbs.note(rest); // heavy base64 stripped
}
return WandThumbs.note(f);
});
return JSON.stringify({
...(window.WandUndo ? WandUndo.extra() : {}),     // first: which wall this is, and the number of what the others look like (undo-all.js)
frames:      snapshotFrames,
constraints: state.constraints,
frameTypes:  state.frameTypes,
wall:        JSON.parse(JSON.stringify(WandMounting.without(state.wall))),      // what is done on the real wall is no part of undo (mounting.js)
nextConstraintId: state.nextConstraintId,
nextTypeId:       state.nextTypeId,
guides:           state.guides || [],
guideLocks:       state.guideLocks || [],
decisions:        state.decisions || [],
nextGuideId:      state.nextGuideId || 1,
nextGuideLockId:  state.nextGuideLockId || 1,
groups:           JSON.parse(JSON.stringify(state.groups || [])),
nextGroupId:      state.nextGroupId || 1,
projectSettings:  JSON.parse(JSON.stringify(state.projectSettings || { unitSystem: 'metric' })),
imageAssets:      (state.imageAssets || []).map(WandThumbs.note),
});
}
function saveToHistory() {
if (window.WandFlatForm && WandFlatForm.followed) WandFlatForm.followed();      // a door that is only reckoned from the other side of its wall goes along, in the same step
if (window.WandHardware) WandHardware.stamp(state.frames);        // the size every hanger was measured at
if (window.WandImagePool && WandImagePool.readStep) WandImagePool.readStep();      // photos on their way in are not part of this change
const snap = getSnapshot();
if (state.history[state.historyIndex] === snap) return; // nothing actually changed
_pushStep(snap);
}
function _pushStep(snap) {
if (_nextStep) _nextStep();
state.history.splice(state.historyIndex + 1);                    // drop redo future
state.history.push(snap);
if (state.history.length > MAX_HISTORY) state.history.shift();
else state.historyIndex++;
if (window.WandUndo) WandUndo.sweep();                           // and with it the walls only that way could bring back
updateUndoRedoButtons();
if (window.WandInsight) WandInsight.saved();
if (window.WandProjects && WandProjects.markProjectDirty) WandProjects.markProjectDirty();
}
function photosToHistory(photos, step) {
const h = state.history, now = state.historyIndex;
if (!h[now]) return null;
const add = s => {
const d = JSON.parse(s), has = new Set((d.imageAssets || []).map(a => a.id));
d.imageAssets = [...(d.imageAssets || []), ...photos.map(p => WandThumbs.note(JSON.parse(p))).filter(a => !has.has(a.id))];
return JSON.stringify(d);
};
const at = step ? h.lastIndexOf(step, now) : -1;
if (at < 0) { const snap = add(h[now]); if (snap !== h[now]) _pushStep(snap); return snap; }
if (_nextStep) _nextStep();
for (let i = at; i < h.length; i++) h[i] = add(h[i]);
return h[at];
}
function restoreSnapshot(snap, from = getSnapshot()) {
const d = JSON.parse(snap), wall = state.activeWallId, back = window.WandBack && WandBack.want && WandCard.frame() ? WandCard.frame().id : (WandCrop.openFor && WandCrop.openFor()) || null, kept = window.WandSchnell && WandSchnell.keep ? { ids: WandSchnell.keep(wall), one: state.selectedFrameId } : null;      // the menu of the chosen pictures, and an open page about them, stays
if (window.WandUndo && !WandUndo.open(snap, from)) { WandUndo.settle(); return; }            // the rooms and walls of the step, and its wall open. Not there: nothing is written on another one
state.frames      = WandThumbs.back(d.frames);
state.constraints = d.constraints;
state.frameTypes  = d.frameTypes;
if (!window.WandUndo || !WandUndo.knows()) { parkedIdeasToHeight(state.wall.height, d.wall.height); parkedLinesToWidth(state.wall.width, d.wall.width); }
state.wall        = { ...d.wall, mounting: state.wall.mounting || null };        // undoing a plan takes no picture off the wall
if (!state.wall.type) state.wall.type = 'flat';
if (!state.wall.staircase) state.wall.staircase = { direction: 'ascending', slopePercent: 30 };
migrateOldStaircaseData(state.wall);
if (!Array.isArray(state.wall.zones)) state.wall.zones = [];
const sc = state.wall.staircase;
if (sc.safetyDistanceCm === undefined) sc.safetyDistanceCm = 20;
if (sc.showSafetyLine === undefined) sc.showSafetyLine = true;
if (sc.showSafetyBand === undefined) sc.showSafetyBand = true;
if (sc.snapToSafetyLine === undefined && sc.snapBottomCenterToSafetyLine !== undefined) sc.snapToSafetyLine = sc.snapBottomCenterToSafetyLine;
if (sc.snapToSafetyLine === undefined) sc.snapToSafetyLine = true;
for (const f of state.frames) {
if (f.staircaseLineLocked === undefined) f.staircaseLineLocked = false;
}
state.nextFrameId      = Math.max(state.nextFrameId || 1, ...d.frames.map(f => (/^f\d+$/.test(f.id) ? Number(f.id.slice(1)) + 1 : 1)));
state.nextConstraintId = d.nextConstraintId;
state.nextTypeId       = d.nextTypeId;
state.guides           = d.guides || [];
state.guideLocks       = d.guideLocks || [];
state.decisions        = Array.isArray(d.decisions) ? d.decisions : [];
if (state.ui) state.ui._lastSolvedPos = state.ui._ledge = null;
state.nextGuideId      = d.nextGuideId || 1;
state.nextGuideLockId  = d.nextGuideLockId || 1;
state.groups           = d.groups || [];
state.nextGroupId      = d.nextGroupId || 1;
state.projectSettings  = d.projectSettings || { unitSystem: 'metric' };
state.imageAssets      = Array.isArray(d.imageAssets) ? WandThumbs.back(d.imageAssets) : [];
state.selectedFrameId  = back && state.frames.some(f => f.id === back) ? back : null;      // its back (home-back.js) or "Ausschnitt" (home-crop.js) is open: a step back or forth stays with it
state.selectedFrameIds = new Set(state.selectedFrameId ? [state.selectedFrameId] : []);
if (!state.selectedFrameId && kept && kept.ids.length && state.activeWallId === wall) {
state.selectedFrameIds = new Set(kept.ids.filter(id => state.frames.some(f => f.id === id)));
state.selectedFrameId = state.selectedFrameIds.has(kept.one) ? kept.one : [...state.selectedFrameIds][0] || null;
}
state.selectedGuideId  = null;
state.selectedGroupId  = null;
state.drag    = null;
state.marquee = null;
if (window.WandUndo) WandUndo.finish();
if (window.WandFlatForm) WandFlatForm.seen();                   // that is how the flat is from now on: nothing has to follow a step back
if (window.WandRoomUI) WandRoomUI.afterRestore();
if (window.clearSmartSpacingFull) clearSmartSpacingFull();
if (window.WandImagePool) WandImagePool.renderStrip();
const zone = state.ui && state.ui.selectedZoneId;
if (window.letGoOfZone && (state.activeWallId !== wall || (zone && !state.wall.zones.some(z => z.id === zone)))) letGoOfZone();      // of another wall, or gone with the step
}
function _tellRoom(n) {
if (window.WandRoomSheet && WandRoomSheet.undone && window.WandUndo) WandRoomSheet.undone(WandUndo.changed(state.history[state.historyIndex + n], state.history[state.historyIndex]));
}
function undo() {
if (window.WandImagePool && WandImagePool.readStep) WandImagePool.readStep();
if (state.historyIndex <= 0) return;
if (_nextStep) _nextStep();
if (window.WandInsight) WandInsight.note('undo');
const was = _framePlaces(), wall = state.activeWallId, hung = _hungWhere(), size = _wallSize();
if (window.WandFluss) WandFluss.next();
state.historyIndex--;
restoreSnapshot(state.history[state.historyIndex], state.history[state.historyIndex + 1]);
_tellRoom(1);
if (window.WandProjects) WandProjects.markProjectDirty();      // what is stored is the state before this step
refreshUI();
if (window.renderZoneInspector) renderZoneInspector();        // the figures of the chosen piece of furniture: refreshUI leaves them, somebody may be typing there
if (state.activeWallId !== wall) _arriveWith(hung, wall); else if (size !== _wallSize() && window.WandFull) WandFull.settle();      // seen whole before, it is whole again, or it runs off the screen until something else is opened
_flyBack(was);
}
function redo() {
if (window.WandImagePool && WandImagePool.readStep) WandImagePool.readStep();
if (state.historyIndex >= state.history.length - 1) return;
if (_nextStep) _nextStep();
const was = _framePlaces(), wall = state.activeWallId, hung = _hungWhere(), size = _wallSize();
if (window.WandFluss) WandFluss.next();
state.historyIndex++;
restoreSnapshot(state.history[state.historyIndex], state.history[state.historyIndex - 1]);
_tellRoom(-1);
if (window.WandProjects) WandProjects.markProjectDirty();
refreshUI();
if (window.renderZoneInspector) renderZoneInspector();
if (state.activeWallId !== wall) _arriveWith(hung, wall); else if (size !== _wallSize() && window.WandFull) WandFull.settle();
_flyBack(was);
}
const _hungWhere = () => (window.WandFull && WandFull.on() ? new Map(WandWalls.list(state).map(w => [w.id, new Set(WandRoom.stateOf(state, w.id).frames.map(f => f.id))])) : null);
function _arriveWith(hung, wall) {
if (!hung) return;
WandFull.arrive();
const here = hung.get(state.activeWallId), left = hung.get(wall), there = WandRoom.stateOf(state, wall);
if (!here || !left || !there || there.frames.filter(f => left.has(f.id)).length === left.size) return;       // nobody left the other wall
bringIntoView(state.frames.filter(f => !here.has(f.id)), true);
}
function _framePlaces() {
const at = q => [q.id, { x: q.x, y: q.y, width: q.width, height: q.height, wall: state.activeWallId }], was = new Map(state.frames.map(at));
was.things = new Map(_looseThings().map(at));               // furniture goes back as visibly as a picture (owner, 28.12.2026: job 106)
return was;
}
const _looseThings = () => (window.WandZones ? WandZones.list(state).filter(z => !WandZones.builtIn(z)) : []);
function _flyBack(was) {
if (!(window.WandHome && WandHome.on() && window.WandFeel) || !was) return;
const back = state.frames.filter(f => !was.has(f.id));
if (back.length <= _FLY_FEW && !(back.length > 1 && !was.size)) for (const f of back) { const g = _frameEl(f.id); if (g) WandFeel.pop(g); }
const things = was.things ? _looseThings().filter(z => !was.things.has(z.id)) : [];
if (things.length === 1 && ![...was.things.values()].some(p => p.wall !== state.activeWallId)) growIn(things[0].id);
_glideFrom(was);
}
const _FLY_FEW = 8, _GLIDE_MOST = 30, _GLIDE_LEAST_PX = 12;      // a step of one centimetre is not worth hiding the figures for
const _frameEl = id => svg.querySelector(`[data-frame-id="${CSS.escape(id)}"]`);
const _airOf = id => getFrame(id) || _looseThings().find(z => z.id === id), _airEl = id => (getFrame(id) ? _frameEl(id) : svg.querySelector(`[data-look="${CSS.escape(id)}"]`));
function growIn(id) {
const g = window.WandHome && WandHome.on() && window.WandFeel && WandFeel.wanted() && _airEl(id);
if (!g) return;
g.style.transformBox = 'fill-box'; g.style.transformOrigin = 'center';
WandFeel.pop(g);
}
const _air = new Map();
let _airEnd = 0;
function _airNow(id) {
const g = _air.get(id), T = WandFeel.ms('glide'), n = g ? g.way.length - 1 : 0, at = g ? (performance.now() - g.t0) / T * n : 0;
if (!g || at >= n) return null;
const i = Math.max(0, Math.floor(at)), p = {}, v = {};
for (const k of ['x', 'y', 'w', 'h']) { const d = g.way[i + 1][k] - g.way[i][k]; p[k] = g.way[i][k] + d * (at - i); v[k] = d * n / (T / 1000); }
return { p, v };
}
function _glideFrom(was) {
if (!(window.WandFeel && WandFeel.gliding()) || (state.drag && state.drag.active) || (window.Wand3D && Wand3D.active)) return;
const k = state.view.pxPerCm * state.view.zoom, go = [];
let most = 0;
for (const f of was.things ? [...state.frames, ..._looseThings()] : state.frames) {
const p = was.get(f.id) || (was.things && was.things.get(f.id));
if (!p || ('wall' in p && p.wall !== state.activeWallId)) continue;
const w = p.width || f.width, h = p.height || f.height, air = _airNow(f.id);
const o = { x: p.x + w / 2 - f.x - f.width / 2, y: p.y + h / 2 - f.y - f.height / 2, w: w / f.width - 1, h: h / f.height - 1 };
if (Math.abs(p.x - f.x) < 0.05 && Math.abs(p.y - f.y) < 0.05 && Math.abs(w - f.width) < 0.05 && Math.abs(h - f.height) < 0.05) continue;
if (air) for (const c of ['x', 'y', 'w', 'h']) o[c] += air.p[c];                                  // turned round on its way
most = Math.max(most, Math.hypot(o.x, o.y) * k, Math.abs(o.w * f.width) * k / 2, Math.abs(o.h * f.height) * k / 2);
go.push([f.id, o, air && air.v]);
}
if (!go.length || go.length > _GLIDE_MOST || (most < _GLIDE_LEAST_PX && !_air.size)) return;
for (const [id, o, v] of go) _air.set(id, { way: WandFeel.way(o, v || undefined), t0: performance.now() });
_glideOn();
}
function _glideOn() {
if (!_air.size) return;
const stop = !WandFeel.gliding() || (state.drag && state.drag.active) || state.zoneDrag || (window.Wand3D && Wand3D.active), k = state.view.pxPerCm * state.view.zoom;
for (const id of [..._air.keys()]) {
const now = !stop && _airNow(id), f = now && _airOf(id), g = f && _airEl(id);
if (!g) { _air.delete(id); continue; }
const box = g.getBBox(), mid = toSvg(f.x + f.width / 2, f.y + f.height / 2), ox = mid.x - box.x - box.width / 2, oy = mid.y - box.y - box.height / 2;
WandFeel.stop(g);
g.style.transformBox = 'fill-box'; g.style.transformOrigin = 'center';
WandFeel.glide(g, now.p, { vel: now.v, show: o => ({ transform: `translate(${o.x * k - o.w * ox}px, ${o.y * k - o.h * oy}px) scale(${1 + o.w}, ${1 + o.h})` }) });
}
svg.toggleAttribute('data-moves', _air.size > 0);
clearTimeout(_airEnd);
if (_air.size) _airEnd = setTimeout(_glideEnd, Math.max(...[..._air.values()].map(g => g.t0)) + WandFeel.ms('glide') - performance.now());
}
function _glideEnd() {
_air.clear(); svg.removeAttribute('data-moves');
for (const e of svg.querySelectorAll('.focus-figures, .wall-glow, .warn-sign')) e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: WandFeel.ms('fast'), easing: 'ease-out' });
}
function refreshAll() {
applyAndCommit();
refreshUI();
}
function refreshUI() {
WandUnits.ensureProjectSettings();
if (window.WandConflicts) WandConflicts.afterCommit(state);
if (window.WandLedge) WandLedge.remember(state);
rememberRules();
WandUnits.updateAllLabels();
render(); updateFrameTypeList(); updateFrameList(); updateFrameEditor();
updateConstraintList(); updateDrillTable(); updateViolations();
updateUndoRedoButtons(); renderSelectionActionBar(); renderSelectionAlignPanel();
if (window.renderGuidesPanel) renderGuidesPanel();
if (window.renderGuideLocksPanel) renderGuideLocksPanel();
renderGroupsPanel();
if (window.renderZonesPanel) renderZonesPanel();
if (window.renderDatumsPanel) renderDatumsPanel();
if (window.renderVariantsPanel) renderVariantsPanel();
if (window.renderWallsPanel) renderWallsPanel();
updateWallTypeUI();
updateSettingsUI();
updateUnitSystemUI();
}
function updateSettingsUI() {
if (window.updateRailUI) updateRailUI();
if (window.updateCentreLineUI) updateCentreLineUI();
if (window.updateProfileUI) updateProfileUI();
}
function updateUndoRedoButtons() {
const btnUndo = document.getElementById('btn-undo');
const btnRedo = document.getElementById('btn-redo');
if (btnUndo) btnUndo.disabled = state.historyIndex <= 0;
if (btnRedo) btnRedo.disabled = state.historyIndex >= state.history.length - 1;
}
const svg = document.getElementById('wall-svg');
function toSvg(wallX, wallY) {
const s = state.view.pxPerCm * state.view.zoom;
return { x: state.view.panX + wallX * s, y: state.view.panY + wallY * s };
}
function toWall(svgX, svgY) {
const s = state.view.pxPerCm * state.view.zoom;
return { x: (svgX - state.view.panX) / s, y: (svgY - state.view.panY) / s };
}
function scale(cm) { return cm * state.view.pxPerCm * state.view.zoom; }
const _nameCtx = document.createElement('canvas').getContext('2d');
let _nameFam = '';
const _uiFont = () => _nameFam || (_nameFam = getComputedStyle(document.body).fontFamily);
const _uiWidth = (text, size) => (WandBrand.studio() ? _nameCtx.measureText(text.replace(/\d/g, '')).width + size * (0.6 * (text.match(/\d/g) || []).length + 0.07 * (text.match(/ /g) || []).length) : _nameCtx.measureText(text).width);
function _fitName(name, width, size) {
_nameCtx.font = `700 ${size}px ${_uiFont()}`;
const fits = t => _uiWidth(t, size) <= width - 6;
if (fits(name)) return name;
let n = name.length;
while (n > 1 && !fits(name.slice(0, n).trimEnd() + '…')) n--;
return n >= 4 ? name.slice(0, n).trimEnd() + '…' : '';
}
function _fitsText(text, width, size, weight = 400) {
_nameCtx.font = `${weight} ${size}px ${_uiFont()}`;
return _uiWidth(text, size) <= width - 6;
}
function _onPictureKey(e) {
const g = e.target.closest && e.target.closest('.frame-key');
if (!g || (e.key !== 'Enter' && e.key !== ' ')) return;
e.preventDefault(); e.stopPropagation();
if (window.WandFull && WandFull.wholeGroup && getGroupForFrame(g.dataset.keyFor)) WandFull.chooseGroup(g.dataset.keyFor); else selectFrame(g.dataset.keyFor);      // "Ganze Gruppe" is pressed: as with a tap
}
svg.addEventListener('keydown', _onPictureKey);
function render() {
const had = svg.contains(document.activeElement) ? document.activeElement.dataset.keyFor : null;
_holeScan();
_renderWall();
_declutterLabels();
if (window.WandFluss) WandFluss.drawn();                      // Zuhause: the colour of the wall is on its way (home-fluss.js)
if (_air.size) _glideOn();
if (had) svg.querySelector(`:is(.frame-key, .zone-key)[data-key-for="${CSS.escape(had)}"]`)?.focus({ preventScroll: true });
}
function _declutterLabels() {
const box = el => el.getBoundingClientRect(), hits = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
const gapEls = [...svg.querySelectorAll('.gap-label-click:not(.focus-figure)')], own = [...svg.querySelectorAll('.focus-figures line, .focus-figure')], dims = [...svg.querySelectorAll('.dim-label')];
if (!gapEls.length && !dims.length && !own.length) return;
const frames = [...svg.querySelectorAll('[data-frame-id]')].map(g => ({ id: g.dataset.frameId, r: (g.querySelector('rect, ellipse') || g).getBoundingClientRect() }));
const k = (svg.getScreenCTM && svg.getScreenCTM()) ? svg.getScreenCTM().a || 1 : 1, placed = [];
for (const g of gapEls) {
let r = box(g);
if (frames.some(f => hits(r, f.r))) {
const pair = [g.dataset.gapA, g.dataset.gapB].map(id => svg.querySelector(`[data-frame-id="${CSS.escape(id)}"]`)).filter(Boolean).map(box);      // with the selection ring
const v = g.dataset.gapDir === 'v', from = r, to = (dx, dy) => { g.setAttribute('transform', `translate(${dx / k} ${dy / k})`); r = box(g); return !frames.some(f => hits(r, f.r)) && !placed.some(q => hits(r, q)); };
const free = to(v ? Math.max(...pair.map(q => q.right)) + 6 - from.left : 0, v ? 0 : Math.max(...pair.map(q => q.bottom)) + 6 - from.top);
if (!free && window.WandHome && WandHome.on()) to(v ? Math.min(...pair.map(q => q.left)) - 6 - from.right : 0, v ? 0 : Math.min(...pair.map(q => q.top)) - 6 - from.bottom);      // the plate of Zuhause is larger: the other side, too
g.classList.add('gap-label-moved');
}
if (frames.some(f => hits(r, f.r)) || placed.some(q => hits(r, q))) { g.setAttribute('visibility', 'hidden'); continue; }
placed.push(r);
}
const gaps = placed, lines = [...svg.querySelectorAll('.frame-gaps line')].map(box);
for (const d of dims) {
const own = d.closest('[data-frame-id]')?.dataset.frameId;
const blocked = () => { const r = box(d); return gaps.some(g => hits(r, g)) || lines.some(l => hits(r, l)) || frames.some(f => f.id !== own && hits(r, f.r)); };
if (!blocked()) continue;
const at = (x, y) => { d.setAttribute('x', x); d.setAttribute('y', y); if (d.dataset.altX) d.setAttribute('transform', `rotate(90,${x},${y})`); return !blocked(); };
const x0 = d.getAttribute('x'), y0 = d.getAttribute('y');
const tries = d.dataset.altX ? [[x0, d.dataset.upY], [d.dataset.altX, y0], [d.dataset.altX, d.dataset.upY]] : d.dataset.altY ? [[x0, d.dataset.altY]] : [];
if (tries.some(([x, y]) => at(x, y))) continue;
at(x0, y0);
d.setAttribute('visibility', 'hidden');
}
const shown = [...gaps, ...own.map(box), ...dims.filter(d => d.getAttribute('visibility') !== 'hidden').map(box)];
for (const t of svg.querySelectorAll('.frame-name, .frame-size')) if (shown.some(m => hits(box(t), m))) t.setAttribute('visibility', 'hidden');
}
function _redraw(html) {
const box = document.createElement('template');
box.innerHTML = `<svg>${html}</svg>`;                                       // not in the page yet: nothing is loaded for it
const photo = g => [...g.children].find(e => e.localName === 'image'), put = (e, to) => {
for (const a of [...e.attributes]) if (!to.hasAttribute(a.name)) e.removeAttribute(a.name);
for (const a of to.attributes) if (e.getAttribute(a.name) !== a.value) e.setAttribute(a.name, a.value);
};
const fill = (into, list, kept) => {
const nth = new Map([...into.childNodes].map((e, i) => [e, i])), ends = [];
for (const e of list) if (kept.has(e)) {
const n = nth.get(e); let k = ends.length;
while (k && ends[k - 1].n > n) k--;
ends[k] = { e, n, before: ends[k - 1] };
}
const stay = new Set();
for (let q = ends[ends.length - 1]; q; q = q.before) stay.add(q.e);
for (const e of [...into.childNodes]) if (!stay.has(e)) e.remove();
let at = into.firstChild;
for (const e of list) if (e === at) at = at.nextSibling; else into.insertBefore(e, at);
};
const were = new Map(), here = new Set(), now = [...box.content.firstChild.childNodes], hangs = g => (g.nodeType === 1 && g.dataset.frameId !== undefined ? photo(g) : null);
for (const g of svg.children) if (hangs(g)) were.set(g.dataset.frameId, g);
const names = new Set(now.map(g => hangs(g) && g.dataset.frameId)), free = new Map();      // another idea has the same photos in other pictures
for (const [id, g] of were) if (!names.has(id)) free.set(photo(g).getAttribute('href'), g);
now.forEach((g, i) => {
const is = hangs(g), at = is && is.getAttribute('href'), old = is && (were.get(g.dataset.frameId) || free.get(at)), e = old && photo(old);
if (!e || here.has(old)) return;
if (!were.has(g.dataset.frameId)) free.delete(at);
if (old.style.transformBox) for (const m of old.getAnimations()) m.cancel();      // on its way (WandFeel.fly): with a new drawing it is at its place, as ever
put(old, g); put(e, is);
fill(old, [...g.childNodes].map(q => (q === is ? e : q)), new Set([e]));
now[i] = old; here.add(old);
});
fill(svg, now, here);
}
function _renderWall() {
const w = state.wall;
const s = state.view.pxPerCm * state.view.zoom;
const wPx = w.width * s, hPx = w.height * s;
const origin = toSvg(0, 0);
let html = '';
html += `<defs>
    <filter id="sel-glow" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="2" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
    ${state.frames.filter(f => frameHasImage(f)).map(f => {
const fx = toSvg(f.x, f.y), fw = scale(f.width), fh = scale(f.height);
const shape = f.shape || 'rectangle';
let clipShape;
if (shape === 'circle' || shape === 'oval') {
clipShape = `<ellipse cx="${fx.x + fw/2}" cy="${fx.y + fh/2}" rx="${fw/2}" ry="${fh/2}"/>`;
} else {
clipShape = `<rect x="${fx.x}" y="${fx.y}" width="${fw}" height="${fh}"/>`;
}
return `<clipPath id="clip-${escHtml(f.id)}">${clipShape}</clipPath>`;
}).join('')}
    ${[1,2,3].map(p => {
const col = p===1?'#2196F3':p===2?'#FF9800':'#4CAF50';
return `<marker id="arr-${p}" markerWidth="6" markerHeight="6" refX="3" refY="3" orient="auto">
        <path d="M0,0 L6,3 L0,6 Z" fill="${col}" opacity="0.8"/>
      </marker>`;
}).join('')}
  </defs>`;
if (window.WandRoomUI) html += WandRoomUI.behind();
html += `<rect x="${origin.x+4}" y="${origin.y+4}" width="${wPx}" height="${hPx}" fill="rgba(0,0,0,0.12)" rx="2" class="wall-shade"/>`;
html += `<rect x="${origin.x}" y="${origin.y}" width="${wPx}" height="${hPx}" fill="${window.WandHome ? WandHome.wallFill() : '#fdfbf5'}" stroke="#444" stroke-width="2" rx="2" class="wall-board"/>`;
const blue = !!window.WandRoomPage && WandRoomPage.plan();         // "Dein Raum": squares on the wall, what hangs and stands there faint
if (blue) html += WandRoomPage.squares();
html += renderCanvasGrid();
if (window.WandShape) html += WandShape.svg();
html += renderStaircaseLine();
if (window.WandLinien) html += WandLinien.grips();                 // Zuhause: 24 px to take a line, under the furniture (home-linien.js)
if (window.renderZonesSvg) html += renderZonesSvg();
if (window.WandStuds) html += WandStuds.svg();
if (window.renderDatumsSvg) html += renderDatumsSvg();
if (window.renderRailSvg) html += renderRailSvg();
if (window.WandRoomPage) html += WandRoomPage.stairsSvg();        // "Dein Raum": the stairs can be chosen (they are drawn above)
if (window.renderGuideSvg) html += renderGuideSvg();
if (window.WandEcke) html += WandEcke.lines();                     // those of the whole room (home-ecke.js)
const calm = !!window.WandHome && WandHome.calm();
if (state.showConstraintLines && !calm) html += renderConstraintLines();
const dragIds = (state.drag && state.drag.active)
? new Set([state.drag.frameId, ...state.drag.others.map(o => o.id)]) : null;
const order = drawOrder(), drawn = dragIds ? [...order.filter(f => !dragIds.has(f.id)), ...order.filter(f => dragIds.has(f.id))] : order;
if (window.WandGlow) html += WandGlow.chosen();          // Zuhause: the soft glow around what is chosen, on the wall and under every picture
for (const f of drawn) html += renderFrame(f, blue);
if (!blue) html += noDrillFramesSvg(_drawnHoles());                // not on the blueprint: nothing is drilled there
if (window.WandWarn && !blue) html += WandWarn.signs(drawn);        // Zuhause: what is open at a picture, that it is locked, and in "Hängen" its number (home-warn.js)
if (window.WandCorners && !blue) html += WandCorners.svg();        // the chosen picture's four corners, to pull (home-corners.js)
if (window.WandStuds) html += WandStuds.nailSvg();       // what each nail goes into
html += renderDragGhost();
const focus = calm && window.WandFocus ? WandFocus.svg() : '';              // home-focus.js: the figures of the one chosen thing
if (!focus && (!calm || WandHome.shows('gaps'))) html += renderGaps(calm ? state.selectedFrameIds : null);      // Zuhause: between several chosen ones with "Abstand"
html += renderSnapGuides();
if (window.WandLinien) html += WandLinien.front();                 // Zuhause: the line that is clicked onto, the names of the lines
if (window.renderSmartSpacingSuggestions) html += renderSmartSpacingSuggestions();
html += renderMarquee();
html += renderGroupOverlays();
if (window.renderDistanceClusterOverlay) html += renderDistanceClusterOverlay();
if (window.renderZoneDimsSvg) html += renderZoneDimsSvg();
const wallTypeLabel = isStaircaseWall() ? ` · Treppe ${w.staircase?.risePercent?.toFixed(0) || w.staircase?.slopePercent || 30}%` : '';
if (document.documentElement.dataset.app !== 'home') html += `<text x="${origin.x + wPx/2}" y="${origin.y + hPx + 20}" text-anchor="middle" font-size="12" fill="#666">${WandUnits.formatLength(w.width)} × ${WandUnits.formatLength(w.height)}${wallTypeLabel}</text>`;
if (blue) html += WandRoomPage.sizes();
if (window.WandRoomPage) html += WandRoomPage.tint();            // "Dein Raum": the wall's own colour, over all of it
if (window.WandRoomPage) html += WandRoomPage.seekSvg();         // "Dein Raum": the line that looks for a stud
if (window.WandRoomUI) html += WandRoomUI.front();
if (window.WandList && WandList.on()) html += WandList.marks();
html += focus;
_redraw(html);
if (window.WandHome && WandHome.on()) svg.style.setProperty('--dm', `${(10 * s).toFixed(2)}px`);      // 10 cm: the shadow of a picture grows with it
svg.toggleAttribute('data-hand', !!(state.drag && state.drag.active));      // while a picture is pulled only that one keeps its shadow (theme-home.css)
svg.onmousedown = onSvgMouseDown;
for (const g of svg.querySelectorAll('[data-frame-id]')) g.onmousedown = _frameAnswers;
if (window.renderRulers) renderRulers();
if (window.Wand3D) Wand3D.requestSync();
if (window.WandMeasure) WandMeasure.draw();
if (state.drag && window.WandCard) WandCard.figures();
if (window.WandFull) WandFull.update();
if (window.WandRoomUI) WandRoomUI.update();
if (window.WandFocus) WandFocus.sync();
}
function noDrillFramesSvg(items) {
return WandExport.noDrillBoxes(items).map(b => [['#ffffff', 4], ['#0c0c0f', 2]].map(([c, w]) => `<rect class="no-drill-ring" x="${b[0]}" y="${b[1]}" width="${b[2] - b[0]}" height="${b[3] - b[1]}" fill="none" stroke="${c}" stroke-width="${w}" pointer-events="none"/>`).join('')).join('');
}
const _noHoles = q => (WandHardware.above(q) && WandHardware.frameStatus(q) !== 'measured') || !!(window.WandShape && window.WandExport && WandExport.hangs && window.WandMounting && WandShape.noHoles(q));
function _drawnHoles() {
if (!state.showDrillPoints || (window.WandList && WandList.on())) return [];      // the list draws its own (WandList.marks)
const arm = Math.max(3, scale(0.8)) * 1.5, at = (x, y) => { const p = toSvg(x, y); return [p.x, p.y]; };
const home = !!window.WandHome && WandHome.on() && !WandHome._figures && !WandHome.shows('back');
return [...state.frames.filter(f => !home && !(window.WandHome && WandHome.calm(f))).map(f => ({ off: WandExport.noDrill(f, state), holes: _noHoles(f) ? [] : getFrameHoles(f).map(m => at(f.x + m.x, f.y + m.y)), half: arm + 3, arm })),
...(window.WandLedge && window.screwsShown ? WandLedge.list(state).filter(screwsShown) : []).map(z => ({ off: WandExport.noDrill(z, state), holes: _noHoles(z) ? [] : WandLedge.screws(z).map(q => at(q.x, q.y)), half: 7, arm: 4 }))];
}
var _holeSeen = new Map(), _holeAt = new Map(), _holeCtx = null, _HOLE_POP_MS = 320, _HOLE_MANY = 8;      // var: render() may run before this line
function _holeScan() {
if (!(window.WandHome && WandHome.on()) || (state.drag && state.drag.active)) return;
const ctx = `${state.activeWallId}|${state.activeVariantId}`, first = _holeCtx === null || ctx !== _holeCtx;
const now = new Map(), changed = [];
const known = new Set([..._holeSeen.keys()].map(k => k.slice(0, k.lastIndexOf(':'))));
let added = 0;
for (const f of state.frames) {
if (!known.has(f.id)) added++;
getFrameHoles(f).forEach((m, i) => {
const key = `${f.id}:${i}`, at = `${Math.round((f.x + m.x) * 10)},${Math.round((f.y + m.y) * 10)}`, was = _holeSeen.get(key);
now.set(key, at);
if (was !== at && (was !== undefined || known.has(f.id))) changed.push(key);
});
}
if (added === 1) for (const f of state.frames) if (!known.has(f.id)) getFrameDrillMounts(f).forEach((m, i) => changed.push(`${f.id}:${i}`));
if (first) _holeAt.clear();                              // another wall or idea: nothing of the last one runs on
else if (added <= 1 && changed.length <= _HOLE_MANY) { const t = performance.now(); for (const k of changed) _holeAt.set(k, t); }
_holeSeen = now; _holeCtx = ctx;
}
function _holePops(f) {
if (!(window.WandHome && WandHome.on()) || (state.drag && state.drag.active)) return {};
const t0 = performance.now(), out = {};
getFrameDrillMounts(f).forEach((m, i) => { const t = _holeAt.get(`${f.id}:${i}`); if (t !== undefined && t0 - t < _HOLE_POP_MS) out[i] = t0 - t; });
return out;
}
function renderFrame(f, faint) {
const { x, y } = toSvg(f.x, f.y);
const w = scale(f.width), h = scale(f.height);
const isSel = state.selectedFrameIds.has(f.id);
const marked = isSel && !(window.WandGlow && WandGlow.on());
const asSeen = !!window.WandHome && WandHome.calm() && frameHasImage(f);
const bare = WandKind.bare(f);                              // a poster, a canvas: it ends where the picture ends
const stroke = bare && !marked ? (asSeen ? '#b9b4aa' : '#8d887e') : asSeen ? ((window.WandCard && WandCard.moulding(f)) || '#26262a') : marked ? '#4361ee' : escHtml(f.color);
const inside = asSeen && !marked && !bare;                  // Zuhause: the moulding lies inside the outer size, as wide as it is
const sw = inside ? Math.min(w / 2, h / 2, Math.max(1.5, scale(f.look && window.WandCard ? WandCard.look(f).bar : 1.4))) : !asSeen && marked ? 2.5 : bare ? (WandKind.of(f) === 'canvas' ? 1.5 : 1) : asSeen ? Math.max(1.5, scale(1.4)) : 1.5;
const fontSize = Math.min(14, Math.max(8, scale(3)));
const lifted = !!(window.WandHome && WandHome.on() && state.drag && state.drag.active && (state.drag.frameId === f.id || state.drag.others.some(o => o.id === f.id)));
const over = lifted && state.drag._over && state.drag.frameId === f.id ? state.drag._over : null;      // H9: the give at the edge
const dropOn = window.WandPoolDrag && WandPoolDrag.over === f.id;          // job 9: a picture held over it by finger
let html = `<g data-frame-id="${escHtml(f.id)}"${lifted ? ` class="is-lifted${_isHeavy(f) ? ' is-heavy' : ''}"` : dropOn ? ' class="frame-drop-hover"' : isSel && !marked ? ' class="is-chosen"' : ''} style="cursor:${f.locked ? 'default' : lifted ? 'grabbing' : 'grab'}${over ? `;--over-x:${over.x}px;--over-y:${over.y}px` : ''}">`;
const shape = f.shape || 'rectangle';
const isCirc = (shape === 'circle' || shape === 'oval');
const cx = x + w/2, cy = y + h/2, rx = w/2, ry = h/2;
const look = f.look && window.WandCard ? WandCard.look(f) : null, corner = look && look.round ? Math.min(w, h) * 0.08 : 0;
const inset = look ? scale(look.bar + look.mat) : 0;
const open = window.WandHome && WandHome.on() ? Math.max(0, corner - inset) : 0;      // very narrow all around: a square opening would stick out of the round corner
const imageUrl = getFrameImageUrl(f);
const bar = !(imageUrl && state.showImages) && window.WandHome && WandHome.on() && window.WandCard && !bare ? WandCard.moulding(f) : null, barW = Math.max(2, scale(1.4));
if (bar) html = html.replace('style="', `style="--moulding:${bar};--moulding-w:${barW};`);
else if (bare) html = html.replace('style="', `style="--moulding:#8d887e;--moulding-w:${sw};`);      // an empty poster or canvas: its thin edge
const outlineSvg = (fillAttr, opts = {}) => {
const filter = opts.filter || '';
if (inside) {
const e = sw / 2, at = `${fillAttr} stroke="${stroke}" stroke-width="${sw}"`;
return isCirc ? `<ellipse cx="${cx}" cy="${cy}" rx="${Math.max(0, rx - e)}" ry="${Math.max(0, ry - e)}" ${at}/>`
: `<rect x="${x + e}" y="${y + e}" width="${Math.max(0, w - sw)}" height="${Math.max(0, h - sw)}"${corner ? ` rx="${Math.max(0, corner - e)}"` : ''} ${at}/>`;
}
if (isCirc) {
return `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" ${fillAttr} stroke="${stroke}" stroke-width="${sw}" ${filter}/>`;
}
return `<rect x="${x}" y="${y}" width="${w}" height="${h}"${corner ? ` rx="${corner}"` : ''} ${fillAttr} stroke="${stroke}" stroke-width="${sw}"${bare && WandKind.of(f) === 'poster' && !(imageUrl && state.showImages) ? ' stroke-dasharray="5 4"' : ''} ${filter}/>`;
};
const selRing = () => {
if (!marked) return '';
const o = 4, tag = isCirc ? 'ellipse' : 'rect';
const at = isCirc ? `cx="${cx}" cy="${cy}" rx="${rx + o}" ry="${ry + o}"` : `x="${x - o}" y="${y - o}" width="${w + 2 * o}" height="${h + 2 * o}"`;
return `<${tag} class="sel-ring" ${at} fill="none" stroke="#4361ee" stroke-width="1" opacity="0.55" pointer-events="none"/>`;
};
if (imageUrl && state.showImages) {
const inner = look && !isCirc, cut = WandCrop.clean(f.crop), whole = (iw, ih) => (cut ? WandCrop.box(cut, 0, 0, iw, ih) : { width: iw, height: ih }), need = inner ? whole(w - 2 * inset, h - 2 * inset) : whole(w, h), seenUrl = window.WandWallPhoto ? WandWallPhoto.url(imageUrl, need.width, need.height, f) : imageUrl;      // Zuhause: a copy no larger than the screen needs (wall-photo.js); everything else asks for the original
if (look && !isCirc) {                                                   // the picture inside moulding and passepartout
html += outlineSvg(`fill="${look.mat ? WandCard.mat(f) : '#26262a'}"`);
html += WandCrop.svg(f, attrUrl(seenUrl), x + inset, y + inset, Math.max(1, w - 2 * inset), Math.max(1, h - 2 * inset), { id: `crop-${f.id}` });
} else html += WandCrop.svg(f, attrUrl(seenUrl), x, y, w, h, { clip: `clip-${f.id}` });
html += outlineSvg('fill="none"') + selRing();
} else {
html += outlineSvg(`fill="${hexToRgba(f.color, 0.15)}"`) + selRing();
if (f.matHex && look && look.mat && !isCirc && w - 2 * inset > 6 && h - 2 * inset > 6 && window.WandHome && WandHome.on()) {
const e = Math.min(inset, (bar ? barW : sw) / 2), r = Math.max(0, corner - e), arc = (dx, dy) => (r ? `a${r} ${r} 0 0 1 ${dx} ${dy}` : '');      // round corners stay inside the round edge
const o = inset + open, cut = (dx, dy) => (open ? `a${open} ${open} 0 0 0 ${dx} ${dy}` : '');
html += `<path class="frame-mat" d="M${x + e + r} ${y + e}h${w - 2 * (e + r)}${arc(r, r)}v${h - 2 * (e + r)}${arc(-r, r)}h${2 * (e + r) - w}${arc(-r, -r)}v${2 * (e + r) - h}${arc(r, -r)}zM${x + inset} ${y + o}v${h - 2 * o}${cut(open, open)}h${w - 2 * o}${cut(open, -open)}v${2 * o - h}${cut(-open, -open)}h${2 * o - w}${cut(-open, open)}z" fill="${WandCard.mat(f)}" pointer-events="none"/>`;
}
if (bar && [1, 3, 5].reduce((s, i) => s + parseInt(bar.slice(i, i + 2), 16), 0) >= 640) for (const d of [barW / 2, -barW / 2]) {
if (w + 2 * d <= 0 || h + 2 * d <= 0) continue;
const line = 'class="frame-edge" fill="none" stroke="#b9b4aa" stroke-width="1" pointer-events="none"';
html += isCirc ? `<ellipse cx="${cx}" cy="${cy}" rx="${rx + d}" ry="${ry + d}" ${line}/>` : `<rect x="${x - d}" y="${y - d}" width="${w + 2 * d}" height="${h + 2 * d}"${corner ? ` rx="${Math.max(0, corner + d)}"` : ''} ${line}/>`;
}
if (look && look.mat && !isCirc && w - 2 * inset > 6) html += `<rect class="frame-opening" x="${x + inset}" y="${y + inset}" width="${w - 2 * inset}" height="${h - 2 * inset}"${open ? ` rx="${open}"` : ''} fill="none" stroke="${stroke}" stroke-width="0.6" stroke-dasharray="3 2" opacity="0.6" pointer-events="none"/>`;
if (w > 20 && h > 20 && !isCirc) {
html += `<line x1="${x}" y1="${y}" x2="${x+w}" y2="${y+h}" stroke="${stroke}" stroke-width="0.5" opacity="0.35"/>`;
html += `<line x1="${x+w}" y1="${y}" x2="${x}" y2="${y+h}" stroke="${stroke}" stroke-width="0.5" opacity="0.35"/>`;
}
}
const calm = !!faint || (!!window.WandHome && WandHome.calm(f));
if (w > 25 && !(asSeen && imageUrl)) {
const hasVisibleImage = imageUrl && state.showImages;
const labelBg = hasVisibleImage ? `rgba(0,0,0,${window.WandHome && WandHome.on() ? 0.62 : 0.45})` : 'none';
const labelFg = hasVisibleImage ? 'white' : '#212529';
const subFg = hasVisibleImage ? 'white' : '#495057';
if (hasVisibleImage) {
html += `<rect x="${x}" y="${y + h/2 - fontSize - 3}" width="${w}" height="${fontSize * 2 + 6}" fill="${labelBg}"/>`;
}
const home = !!(window.WandHome && WandHome.on()), subSize = Math.max(7, fontSize - 3), dims = home ? WandChecks.size(f) : WandUnits.formatDimensions(f.width, f.height);
const name = home ? (WandChecks.autoName(f.name) ? '' : _fitName(f.name, w, fontSize)) : f.name, size = !home || (h > fontSize * 2 + 8 && _fitsText(dims, w, subSize)) ? dims : '';
if (name) html += `<text class="frame-name" x="${x+w/2}" y="${y+h/2 - (size ? 1 : -fontSize * 0.1)}" text-anchor="middle" dominant-baseline="middle"
      font-size="${fontSize}" font-weight="700" fill="${labelFg}" pointer-events="none" style="user-select:none">${escHtml(name)}</text>`;
if (h > 25 && size) {
html += `<text class="frame-size" x="${x+w/2}" y="${y+h/2 + (name ? fontSize + 1 : subSize * 0.35)}" text-anchor="middle"
        font-size="${subSize}" fill="${subFg}"${hasVisibleImage ? ' opacity="0.85"' : ''} pointer-events="none" style="user-select:none">${dims}</text>`;
}
}
const pops = _holePops(f);
const holes = !window.WandHome || !WandHome.on() || WandHome._figures || WandHome.shows('back');      // Zuhause: a chosen picture shows its hole with "Rückseite"
if (state.showDrillPoints && !calm && holes) {
const mounts = _noHoles(f) ? [] : getFrameHoles(f);
const st = window.WandHardware ? WandHardware.frameStatus(f) : 'measured';
const col = st === 'measured' ? '#e63946' : '#d97706';
const dash = st === 'measured' ? '' : ' stroke-dasharray="2 1.5"';
for (const m of mounts) {
const drill = toSvg(f.x + m.x, f.y + m.y);
const r = Math.max(3, scale(0.8));
html += `<circle class="drill-marker" data-hw-status="${st}" cx="${drill.x}" cy="${drill.y}" r="${r}" fill="none" stroke="${col}" stroke-width="1.5"${dash}/>`;
html += `<line class="drill-arm" x1="${drill.x-r*1.5}" y1="${drill.y}" x2="${drill.x+r*1.5}" y2="${drill.y}" stroke="${col}" stroke-width="1.5"/>`;
html += `<line class="drill-arm" x1="${drill.x}" y1="${drill.y-r*1.5}" x2="${drill.x}" y2="${drill.y+r*1.5}" stroke="${col}" stroke-width="1.5"/>`;
const age = pops[mounts.indexOf(m)];
if (age !== undefined) html += `<circle class="hole-pop" cx="${drill.x}" cy="${drill.y}" r="${r * 3}" fill="none" stroke="#e63946" stroke-width="2" style="animation-delay:-${Math.round(age)}ms" pointer-events="none"/>`;
}
}
const own = !!(window.WandFocus && WandHome.calm() && WandFocus.thing());      // Zuhause: the card says its size, the wall says where it is
if (state.showDimensions && !calm && !own && !(window.WandHome && WandHome.calm()) && w > 40) {
const ls = Math.max(7, scale(2.2)), gap = 8;                        // clear of the border and of the selection ring (4 px)
html += `<text class="dim-label" x="${x+w/2}" y="${y-gap}" data-alt-y="${y+h+gap+ls}" text-anchor="middle" font-size="${ls}" fill="#555" pointer-events="none">${WandUnits.screenLength(f.width)}</text>`;
if (h > 25) {
const hx = x + w + gap + ls * 0.75, ax = x - gap - ls * 0.75;          // turned: the letters stand left of the line, outside the frame
html += `<text class="dim-label" x="${hx}" y="${y+h/2}" data-alt-x="${ax}" data-up-y="${y + Math.max(h * 0.22, ls * 2)}" text-anchor="middle" dominant-baseline="middle"
        font-size="${ls}" fill="#555" pointer-events="none" transform="rotate(90,${hx},${y+h/2})">${WandUnits.screenLength(f.height)}</text>`;
}
}
if (f.locked && !(window.WandHome && WandHome.on())) html += WandIcons.at('lock', x + w - 15, y + 3, 12, '#5d606b');
if (f.staircaseLineLocked && isStaircaseWall()) {
const lockIconX = f.locked ? x + w - 18 : x + w - 4;
html += WandIcons.at('fixed', lockIconX - 11, y + 3, 12, '#b45f06');
}
if (isStaircaseWall()) {
const violation = getFrameStaircaseViolation(f), signed = !!violation && !!window.WandWarn && WandWarn.on() && WandWarn._marked().includes(f);      // Zuhause: it carries the sign of the open point already
if (violation) {
const vColor = violation.severity === 'error' ? 'rgba(239,68,68,0.6)' : 'rgba(245,158,11,0.5)';
const vStroke = violation.severity === 'error' ? '#ef4444' : '#f59e0b';
html += `<line x1="${x}" y1="${y+h}" x2="${x+w}" y2="${y+h}" stroke="${vStroke}" stroke-width="3" opacity="0.7"/>`;
const iconX = x + w/2, iconY = y + h + 10;
if (!signed) html += `<circle cx="${iconX}" cy="${iconY}" r="6" fill="${vColor}" stroke="${vStroke}" stroke-width="1"/>`;
if (!signed) html += `<text x="${iconX}" y="${iconY + 0.5}" text-anchor="middle" dominant-baseline="middle" font-size="8" fill="white" font-weight="bold" pointer-events="none">!</text>`;
}
}
if (window.WandHome && WandHome.on()) {
html += `<rect class="frame-key" data-key-for="${escHtml(f.id)}" tabindex="0" role="button" aria-pressed="${isSel}" x="${x}" y="${y}" width="${w}" height="${h}" fill="none" pointer-events="none"
      aria-label="${escHtml(`${WandChecks.title(f) === f.name ? `${f.name}, ${WandUnits.formatDimensions(f.width, f.height)}` : WandChecks.title(f)}, Mitte ${WandUnits.formatLength(state.wall.height - f.y - f.height / 2)} ab Boden`)}"/>`;
}
html += `</g>`;
return html;
}
function _renderSpecialRule(c, fa, fb, eA, eB, color, dash) {
const line = (p, q) => `<line x1="${p.x}" y1="${p.y}" x2="${q.x}" y2="${q.y}" stroke="${color}" stroke-width="1.5" stroke-dasharray="${dash}"/>`;
const label = (p, text) => `<text x="${p.x}" y="${p.y}" font-size="11" font-weight="700" fill="${color}" text-anchor="middle" dominant-baseline="middle">${text}</text>`;
const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
if (c.type === 'EQUAL_GAPS_H' || c.type === 'EQUAL_GAPS_V') {
const fc = getFrame(c.frameC), fd = getFrame(c.frameD);
if (!fb || !fc || !fd) return '';
const eC = frameEdges(fc), eD = frameEdges(fd);
const h = c.type === 'EQUAL_GAPS_H';
const seg = (e1, e2) => h ? [toSvg(e1.right, (e1.centerY + e2.centerY) / 2), toSvg(e2.left, (e1.centerY + e2.centerY) / 2)]
: [toSvg((e1.centerX + e2.centerX) / 2, e1.bottom), toSvg((e1.centerX + e2.centerX) / 2, e2.top)];
const [p1, q1] = seg(eA, eB), [p2, q2] = seg(eC, eD);
return line(p1, q1) + line(p2, q2) + label(mid(p1, q1), '=') + label(mid(p2, q2), '=');
}
if (c.type === 'SYMMETRIC_H') {
if (!fb) return '';
const fc = c.frameC ? getFrame(c.frameC) : null;
const axisX = fc ? frameEdges(fc).centerX : state.wall.width / 2;
const y = (eA.centerY + eB.centerY) / 2;
return line(toSvg(eA.centerX, eA.centerY), toSvg(eB.centerX, eB.centerY)) +
line(toSvg(axisX, y - 6), toSvg(axisX, y + 6)) + label(toSvg(axisX, y - 9), 'symmetrisch');
}
if (c.type === 'CENTER_AT_FLOOR') {
const cx = fb ? (eA.centerX + eB.centerX) / 2 : eA.centerX;
const cy = fb ? (eA.top + eB.bottom) / 2 : eA.centerY;
const p = toSvg(cx, cy);
return line(p, toSvg(cx, state.wall.height)) + label({ x: p.x + 24, y: p.y }, 'Mitte');
}
if (c.type === 'MIN_DIST_EDGE') {
const e = c.edge || 'top';
const [p, q] = e === 'top'    ? [toSvg(eA.centerX, eA.top), toSvg(eA.centerX, 0)]
: e === 'bottom' ? [toSvg(eA.centerX, eA.bottom), toSvg(eA.centerX, state.wall.height)]
: e === 'left'   ? [toSvg(eA.left, eA.centerY), toSvg(0, eA.centerY)]
:                  [toSvg(eA.right, eA.centerY), toSvg(state.wall.width, eA.centerY)];
return line(p, q) + label(mid(p, q), '≥');
}
return null;
}
function renderConstraintLines() {
const COLORS = { 1: '#2196F3', 2: '#FF9800', 3: '#4CAF50' };
const DASHES  = { 1: 'none', 2: '4,3', 3: '6,3' };
let html = '<g class="constraint-lines" opacity="0.65">';
for (const c of state.constraints) {
if (!c.enabled) continue;
const fa = getFrame(c.frameA), fb = c.frameB ? getFrame(c.frameB) : null;
if (!fa || (c.frameB && !fb)) continue;
const color = COLORS[c.priority] || '#999';
const dash  = DASHES[c.priority] || '4,3';
const def   = CT[c.type];
const eA    = frameEdges(fa);
const eB    = fb ? frameEdges(fb) : null;
let x1, y1, x2, y2;
const special = _renderSpecialRule(c, fa, fb, eA, eB, color, dash);
if (special !== null) { html += special; continue; }
if (!fb) {
const p = toSvg(eA.centerX, eA.centerY);
if (c.type === 'WALL_CENTER_H') {
const wc = toSvg(state.wall.width / 2, eA.centerY);
x1=p.x; y1=p.y; x2=wc.x; y2=wc.y;
} else if (c.type === 'FIXED_BOTTOM_FLOOR') {
const fl = toSvg(eA.centerX, state.wall.height);
x1=p.x; y1=toSvg(0, eA.bottom).y; x2=fl.x; y2=fl.y;
} else if (c.type === 'FIXED_TOP_CEILING') {
const cl = toSvg(eA.centerX, 0);
x1=p.x; y1=toSvg(0, eA.top).y; x2=cl.x; y2=cl.y;
} else continue;
} else {
let pA, pB;
if (['ALIGN_TOP','ALIGN_BOTTOM','ALIGN_CENTER_V'].includes(c.type)) {
const yA = c.type==='ALIGN_TOP' ? eA.top : c.type==='ALIGN_BOTTOM' ? eA.bottom : eA.centerY;
const yB = c.type==='ALIGN_TOP' ? eB.top : c.type==='ALIGN_BOTTOM' ? eB.bottom : eB.centerY;
pA = toSvg(eA.centerX, yA); pB = toSvg(eB.centerX, yB);
} else if (['ALIGN_LEFT','ALIGN_RIGHT','ALIGN_CENTER_H','CENTER_ON_FRAME_H'].includes(c.type)) {
const xA = c.type==='ALIGN_LEFT'?eA.left:c.type==='ALIGN_RIGHT'?eA.right:eA.centerX;
const xB = c.type==='ALIGN_LEFT'?eB.left:c.type==='ALIGN_RIGHT'?eB.right:eB.centerX;
pA = toSvg(xA, eA.centerY); pB = toSvg(xB, eB.centerY);
} else if (def.axis === 'x') {
pA = toSvg(eA.right, eA.centerY); pB = toSvg(eB.left, eB.centerY);
} else {
pA = toSvg(eA.centerX, eA.bottom); pB = toSvg(eB.centerX, eB.top);
}
x1=pA.x; y1=pA.y; x2=pB.x; y2=pB.y;
}
if (x1 !== undefined) {
html += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"
        stroke="${color}" stroke-width="1.5" stroke-dasharray="${dash}"
        marker-end="url(#arr-${c.priority})"/>`;
}
}
html += '</g>';
return html;
}
function renderGaps(only) {
const frames = state.frames;
if (frames.length < 2 || (only && !only.size)) return '';
const color = '#777';
const tickLen = 4;
const minGap = -0.01; // also show overlaps as 0
const maxGap = 120;   // don't show if frames are very far apart
const hGaps = []; // { a, b, gap, midY }
const vGaps = []; // { a, b, gap, midX }
for (let i = 0; i < frames.length; i++) {
for (let j = i + 1; j < frames.length; j++) {
const a = frames[i], b = frames[j];
const eA = frameEdges(a), eB = frameEdges(b);
const [left, right] = eA.right <= eB.left ? [eA, eB] : eB.right <= eA.left ? [eB, eA] : [null, null];
if (left && right) {
const gap = right.left - left.right;
if (gap <= maxGap) {
const overlapTop = Math.max(left.top, right.top);
const overlapBot = Math.min(left.bottom, right.bottom);
if (overlapBot > overlapTop) {
hGaps.push({ leftId: left === eA ? a.id : b.id, rightId: left === eA ? b.id : a.id,
gap, left, right, midY: (overlapTop + overlapBot) / 2 });
}
}
}
const [top, bot] = eA.bottom <= eB.top ? [eA, eB] : eB.bottom <= eA.top ? [eB, eA] : [null, null];
if (top && bot) {
const gap = bot.top - top.bottom;
if (gap <= maxGap) {
const overlapLeft  = Math.max(top.left,  bot.left);
const overlapRight = Math.min(top.right, bot.right);
if (overlapRight > overlapLeft) {
vGaps.push({ topId: top === eA ? a.id : b.id, botId: top === eA ? b.id : a.id,
gap, top, bot, midX: (overlapLeft + overlapRight) / 2 });
}
}
}
}
}
const bestH = new Map();
for (const g of hGaps) {
const key = g.leftId;
if (!bestH.has(key) || g.gap < bestH.get(key).gap) bestH.set(key, g);
}
const bestV = new Map();
for (const g of vGaps) {
const key = g.topId;
if (!bestV.has(key) || g.gap < bestV.get(key).gap) bestV.set(key, g);
}
if (only) {
for (const [k, g] of bestH) if (!only.has(g.leftId) && !only.has(g.rightId)) bestH.delete(k);
for (const [k, g] of bestV) if (!only.has(g.topId) && !only.has(g.botId)) bestV.delete(k);
}
let lines = '';
let labels = '';
const fs = Math.max(8, scale(2.0));
const plate = window.WandHome && WandHome.on() ? (x, y, dir, a, b, gap, label) => WandFocus.tag(x, y, [label], `class="gap-label-click" data-gap-dir="${dir}" data-gap-a="${escHtml(a)}" data-gap-b="${escHtml(b)}" data-gap-val="${gap.toFixed(1)}"`) : null;
for (const g of bestH.values()) {
const p1 = toSvg(g.left.right, g.midY), p2 = toSvg(g.right.left, g.midY);
const my = (p1.y + p2.y) / 2;
const label = g.gap < 0.05 ? '0' : WandUnits.screen(g.gap);
lines += `<line x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}" stroke="${color}" stroke-width="1" stroke-dasharray="3,2"/>`;
lines += `<line x1="${p1.x}" y1="${p1.y - tickLen}" x2="${p1.x}" y2="${p1.y + tickLen}" stroke="${color}" stroke-width="1"/>`;
lines += `<line x1="${p2.x}" y1="${p2.y - tickLen}" x2="${p2.x}" y2="${p2.y + tickLen}" stroke="${color}" stroke-width="1"/>`;
if (plate) { labels += plate((p1.x + p2.x) / 2, my, 'h', g.leftId, g.rightId, g.gap, label); continue; }
const mx = (p1.x + p2.x) / 2;
const rw = Math.max(fs*3.6, 38), rh = fs + 6;
labels += `<g class="gap-label-click" data-gap-dir="h" data-gap-a="${escHtml(g.leftId)}" data-gap-b="${escHtml(g.rightId)}" data-gap-val="${g.gap.toFixed(1)}" style="cursor:pointer">`;
labels += `<rect x="${mx - rw/2}" y="${my - fs - 3}" width="${rw}" height="${rh}" fill="rgba(255,255,255,0.85)" rx="3" stroke="transparent" stroke-width="1"/>`;
labels += `<text x="${mx}" y="${my - 2}" text-anchor="middle" dominant-baseline="auto" font-size="${fs}" fill="${color}" font-weight="600" pointer-events="none">${g.gap < 0.05 ? '0' : WandUnits.screenLength(g.gap)}</text>`;
labels += `</g>`;
}
for (const g of bestV.values()) {
const p1 = toSvg(g.midX, g.top.bottom), p2 = toSvg(g.midX, g.bot.top);
const mx = (p1.x + p2.x) / 2;
const label = g.gap < 0.05 ? '0' : WandUnits.screen(g.gap);
lines += `<line x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}" stroke="${color}" stroke-width="1" stroke-dasharray="3,2"/>`;
lines += `<line x1="${p1.x - tickLen}" y1="${p1.y}" x2="${p1.x + tickLen}" y2="${p1.y}" stroke="${color}" stroke-width="1"/>`;
lines += `<line x1="${p2.x - tickLen}" y1="${p2.y}" x2="${p2.x + tickLen}" y2="${p2.y}" stroke="${color}" stroke-width="1"/>`;
const my = (p1.y + p2.y) / 2;
if (plate) { labels += plate(mx, my, 'v', g.topId, g.botId, g.gap, label); continue; }
const rw = Math.max(fs*3.6, 38), rh = fs + 6;
labels += `<g class="gap-label-click" data-gap-dir="v" data-gap-a="${escHtml(g.topId)}" data-gap-b="${escHtml(g.botId)}" data-gap-val="${g.gap.toFixed(1)}" style="cursor:pointer">`;
labels += `<rect x="${mx + 3}" y="${my - rh/2}" width="${rw}" height="${rh}" fill="rgba(255,255,255,0.85)" rx="3" stroke="transparent" stroke-width="1"/>`;
labels += `<text x="${mx + 3 + rw/2}" y="${my}" text-anchor="middle" dominant-baseline="middle" font-size="${fs}" fill="${color}" font-weight="600" pointer-events="none">${g.gap < 0.05 ? '0' : WandUnits.screenLength(g.gap)}</text>`;
labels += `</g>`;
}
return `<g class="frame-gaps" font-family="system-ui" style="user-select:none"><g pointer-events="none">${lines}</g>${labels}</g>`;
}
function _frameAnswers() {}
const _HEAVY_CM2 = 3000;
function _isHeavy(f) { return !!f && f.width * f.height >= _HEAVY_CM2; }
function _rubberBand(ox, oy) {
const d = state.drag;
if (!d) return;
const k = state.view.pxPerCm * state.view.zoom, give = v => { const p = v * k; return Math.abs(p) < 0.5 ? 0 : Math.sign(p) * 24 * (1 - 1 / (1 + Math.abs(p) / 60)); };
const on = window.WandHome && WandHome.on() && !(window.WandFeel && WandFeel.reduced()) && !d.others.length;
const x = on ? give(ox) : 0, y = on ? give(oy) : 0;
d._over = x || y ? { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 } : null;
}
function _snapSignal() {
const d = state.drag || state.zoneDrag;
if (!d || !(window.WandHome && WandHome.on())) return;
const was = d._snap || { x: null, y: null }, now = state.snapGuides;
const fresh = (now.x !== null && now.x !== was.x) || (now.y !== null && now.y !== was.y);
d._snap = { x: now.x, y: now.y };
if (!fresh) return;
d._snapAt = performance.now();
if (window.WandFeel) WandFeel.tick();
clearTimeout(_snapSignal._t);
_snapSignal._t = setTimeout(() => { if (state.drag || state.zoneDrag) render(); }, _SNAP_FLASH_MS + 20);      // the flash ends even when the hand rests
}
const _SNAP_FLASH_MS = 200;
function markHalo(tag, attrs, wall) {
if (!(window.WandHome && WandHome.on())) return '';
const lum = WandHome.wallLum(wall);
if (lum >= 0.4) return '';
const one = (w, o) => `<${tag} class="mark-halo${lum < 0.22 ? '' : ' is-mid'}" ${attrs} fill="none" stroke="#fff" stroke-width="${w}" opacity="${o}" pointer-events="none"/>`;
return one(10, 0.14) + one(4, 0.5);      // owner, 25.12.: "Weicher" (before: 8 at 0.22 and 4 at 0.7)
}
function renderSnapGuides() {
let { x, y } = state.snapGuides;
if (window.WandLinien) { if (x !== null && WandLinien.lights('x', x)) x = null; if (y !== null && WandLinien.lights('y', y)) y = null; }      // a guide lights up itself
if (x === null && y === null) return '';
const o = toSvg(0, 0), end = toSvg(state.wall.width, state.wall.height);
const drag = state.drag || state.zoneDrag;
const flash = !!(drag && drag._snapAt && performance.now() - drag._snapAt < _SNAP_FLASH_MS);
let halo = '';                                                            // the light edge, before the group: its rules for `line` must not reach it
let html = `<g pointer-events="none" class="snap-guides${flash ? ' snap-flash' : ''}">`;                // the class: Zuhause gives the lines its own accent
if (x !== null) {
const px = toSvg(x, 0).x;
halo += markHalo('line', `x1="${px}" y1="${o.y}" x2="${px}" y2="${end.y}"`);
html += `<line x1="${px}" y1="${o.y}" x2="${px}" y2="${end.y}" stroke="#4361ee" stroke-width="1.5" stroke-dasharray="5,3" opacity="0.8"/>`;
}
if (y !== null) {
const py = toSvg(0, y).y;
const span = window.WandRoomUI ? WandRoomUI.spanPx() : null;      // across all joined walls
if (span) for (const u of WandRoomUI.flat()) halo += markHalo('line', `x1="${toSvg(u.x, 0).x}" y1="${py}" x2="${toSvg(u.x + u.width, 0).x}" y2="${py}"`, WandRoom.stateOf(state, u.wallId));
else halo += markHalo('line', `x1="${o.x}" y1="${py}" x2="${end.x}" y2="${py}"`);
html += `<line x1="${span ? span[0] : o.x}" y1="${py}" x2="${span ? span[1] : end.x}" y2="${py}" stroke="#4361ee" stroke-width="1.5" stroke-dasharray="5,3" opacity="0.8"/>`;
}
html += '</g>';
return halo + html;
}
function renderMarquee() {
if (!state.marquee) return '';
const { x1, y1, x2, y2 } = state.marquee;
const p1 = toSvg(Math.min(x1, x2), Math.min(y1, y2));
const p2 = toSvg(Math.max(x1, x2), Math.max(y1, y2));
return markHalo('rect', `x="${p1.x}" y="${p1.y}" width="${p2.x - p1.x}" height="${p2.y - p1.y}"`) + `<rect class="marquee" x="${p1.x}" y="${p1.y}" width="${p2.x - p1.x}" height="${p2.y - p1.y}"
    fill="rgba(67,97,238,0.07)" stroke="#4361ee" stroke-width="1.5" stroke-dasharray="5,3" pointer-events="none"/>`;
}
function computeSnap(rawX, rawY, draggingFrame) {
const THRESH = WandMagnet.tol();    // screen pixels → cm at the current zoom
const w = draggingFrame.width, h = draggingFrame.height;
const xTargets = [], yTargets = [];
for (const f of state.frames) {
if (f.id === draggingFrame.id) continue;
const e = frameEdges(f);
xTargets.push(e.left, e.centerX, e.right);
yTargets.push(e.top, e.centerY, e.bottom);
}
xTargets.push(0, state.wall.width / 2, state.wall.width);
yTargets.push(0, state.wall.height / 2, state.wall.height);
for (const z of WandMagnet.things()) {
xTargets.push(z.x, z.x + z.width / 2, z.x + z.width);
yTargets.push(z.y, z.y + z.height / 2, z.y + z.height);
}
if (window.WandRoomUI) yTargets.push(...WandRoomUI.snapHeights());
const framePtsX = [
{ val: rawX,       offset: 0    },   // left edge
{ val: rawX + w/2, offset: -w/2 },   // center
{ val: rawX + w,   offset: -w   },   // right edge
];
const framePtsY = [
{ val: rawY,       offset: 0    },
{ val: rawY + h/2, offset: -h/2 },
{ val: rawY + h,   offset: -h   },
];
let bestX = null, bestXDist = THRESH;
for (const target of xTargets) {
for (const { val, offset } of framePtsX) {
const dist = Math.abs(val - target);
if (dist < bestXDist) { bestXDist = dist; bestX = { pos: target + offset, guide: target }; }
}
}
let bestY = null, bestYDist = THRESH;
for (const target of yTargets) {
for (const { val, offset } of framePtsY) {
const dist = Math.abs(val - target);
if (dist < bestYDist) { bestYDist = dist; bestY = { pos: target + offset, guide: target }; }
}
}
return {
x: bestX ? bestX.pos : rawX,
y: bestY ? bestY.pos : rawY,
guideX: bestX ? bestX.guide : null,
guideY: bestY ? bestY.guide : null,
};
}
function getSvgPoint(e) {
const r = svg.getBoundingClientRect();
return { x: e.clientX - r.left, y: e.clientY - r.top };
}
function startCanvasPan(e) {
state.isPanning = true;
state.panStart = { x: e.clientX, y: e.clientY, panX: state.view.panX, panY: state.view.panY };
const wrapper = document.getElementById('svg-wrapper');
if (wrapper) wrapper.classList.add('is-panning');
}
function onSvgMouseDown(e) {
_groupTapId = _blockedDrag = _seamPress = null;           // every press starts clean: a release that never arrived must not count for this one
const seam = !!window.WandHome && WandHome.on() && e.target.closest('[data-room-seam]');      // a line on the wall: a tap opens the corner, a pull is one on the bare wall
if (e.target.closest('[data-room-add], [data-room-seam], [data-room-strip]') && !(seam && (e.button === 1 || isEffectivePanMode()))) {      // room-ui.js: a tap, never a drag
if (seam && e.button === 0) _seamPress = { clientX: e.clientX, clientY: e.clientY, shiftKey: e.shiftKey, altKey: e.altKey };
return;
}
if (e.target.closest('.gap-label-click')) {
if (e.button === 0 && !isEffectivePanMode() && !(window.getEditMode && getEditMode() === 'zones')) {
const under = document.elementsFromPoint(e.clientX, e.clientY)
.map(el => el.closest && el.closest('[data-frame-id]')).find(Boolean);
state.pendingLabelDrag = under
? { frameId: under.dataset.frameId, clientX: e.clientX, clientY: e.clientY } : null;
}
return;
}
const pt = getSvgPoint(e);
if (e.button === 1) {
e.preventDefault();
startCanvasPan(e);
return;
}
if (e.button === 2) return;
if (window.WandLinien) WandLinien.rest(e);                         // Zuhause: a press beside a line lets go of it
if (isEffectivePanMode()) {
startCanvasPan(e);
return;
}
if (window.WandRoomPage && WandRoomPage.on) { onZoneSvgMouseDown(e); return; }       // "Dein Raum": what is built in, no picture and no furniture
if (window.onZoneSvgMouseDown && onZoneSvgMouseDown(e)) return;
if (window.onGuideSvgMouseDown && onGuideSvgMouseDown(e)) return;
const el = e.target.closest('[data-frame-id]');
if (el) {
const fid = el.dataset.frameId;
const f = getFrame(fid);
if (!f) return;
const _grpForFid = (typeof getGroupForFrame === 'function') ? getGroupForFrame(fid) : null;
if (_grpForFid && (e.metaKey || e.ctrlKey) && !e.shiftKey) {
e.preventDefault();
selectFrameInsideGroup(fid);
return;
}
const whole = !!_grpForFid && !!window.WandFull && WandFull.wholeGroup;      // Zuhause, "Ganze Gruppe" is pressed: every press means the group, also a quick second one
if (_grpForFid && !whole && e.detail === 2 && !e.shiftKey && !e.metaKey && !e.ctrlKey) {
e.preventDefault();
selectFrameInsideGroup(fid);
return;
}
if (e.shiftKey) {
if (state.selectedGroupId) {
const group = getGroupById(state.selectedGroupId), kept = !!window.WandFull && WandFull.wholeGroup;
if (group) {
if (group.frameIds.includes(fid)) {
removeFramesFromGroup([fid], group.id);
} else {
const existingGroup = getGroupForFrame(fid);
if (existingGroup) {
showRuleToast(`„${getFrame(fid)?.name || fid}“ ${_zh('gehört schon zur Gruppe', 'ist bereits in Gruppe')} „${existingGroup.name}“.`);
} else {
addFramesToGroup([fid], group.id);
}
}
const updatedGroup = getGroupById(state.selectedGroupId);
if (updatedGroup) {
state.selectedFrameIds = new Set(updatedGroup.frameIds);
state.selectedFrameId = updatedGroup.frameIds[0] || null;
if (kept) WandFull.wholeGroup = true;      // the drawing in between saw the changed group with the old choice and ended "Ganze Gruppe"
}
updateFrameList(); updateFrameEditor(); renderSelectionActionBar(); render();
}
} else {
toggleFrameSelection(fid);
}
} else if (whole) WandFull.chooseGroup(fid);
else {
if (!state.selectedFrameIds.has(fid)) selectFrame(fid);
else { state.selectedFrameId = fid; updateFrameEditor(); }
}
if (!f.locked) {
const clickedGroup = getGroupForFrame(fid);
if (clickedGroup && !e.shiftKey) {
state.selectedGroupId = clickedGroup.id;
state.selectedFrameIds = new Set(clickedGroup.frameIds);
state.selectedFrameId = fid;
_groupTapId = !whole && window.WandHome && WandHome.on() && !(window.WandSelect && WandSelect.on) ? fid : null;
}
if (state.selectedGroupId) {
const groupMoveStatus = canMoveGroup(state.selectedGroupId);
if (!groupMoveStatus.ok) {
_blockedDrag = { x: e.clientX, y: e.clientY, say: () => showRuleToast(groupMoveStatus.message) };
} else {
const selectedOthers = [...state.selectedFrameIds]
.filter(id => id !== fid)
.map(id => { const ff = getFrame(id); return { id, startX: ff.x, startY: ff.y, distanceCoMove: false }; });
state.drag = { frameId: fid, startSvgX: pt.x, startSvgY: pt.y, startFrameX: f.x, startFrameY: f.y, others: selectedOthers };
}
} else {
const dragFrames = getSelectedFrames();
const moveStatus = canMoveSelection(dragFrames);
if (!moveStatus.ok) {
_blockedDrag = { x: e.clientX, y: e.clientY, say: () => showSelectionBlockedToast(moveStatus) };
} else {
const selectedOthers = [...state.selectedFrameIds]
.filter(id => id !== fid && !getFrame(id)?.locked)
.map(id => { const ff = getFrame(id); return { id, startX: ff.x, startY: ff.y, distanceCoMove: false }; });
const allDraggedIds = [fid, ...selectedOthers.map(o => o.id)];
const clusterExtra = computeDistanceClusterCoMovement(allDraggedIds, 0, 0);
const clusterOthers = Object.keys(clusterExtra)
.filter(cid => cid !== fid && !allDraggedIds.includes(cid))
.map(cid => { const ff = getFrame(cid); return ff ? { id: cid, startX: ff.x, startY: ff.y, distanceCoMove: true } : null; })
.filter(Boolean);
const others = [...selectedOthers, ...clusterOthers];
state.drag = { frameId: fid, startSvgX: pt.x, startSvgY: pt.y, startFrameX: f.x, startFrameY: f.y, others };
}
}
} else if (!e.shiftKey && window.WandMoments && WandMoments.tug) WandMoments.tug(fid, e);      // Zuhause: it gives way a little and goes back, only its look (home-moments.js)
} else {
const wallPt = toWall(pt.x, pt.y);
state.marquee = {
x1: wallPt.x, y1: wallPt.y, x2: wallPt.x, y2: wallPt.y,
additive: e.shiftKey,
subtractive: e.altKey,
didDrag: false,
};
const wrapper = document.getElementById('svg-wrapper');
if (wrapper) wrapper.classList.add('is-marquee');
if (!e.shiftKey && !e.altKey) {
}
}
}
const DRAG_THRESHOLD_PX = 3;
let _groupTapId = null;
let _blockedDrag = null;
let _seamPress = null;
function cancelFrameDrag() {
const d = state.drag;
if (!d) return;
if (window.WandRoomUI) WandRoomUI._drop = null;
_groupTapId = null;                                       // Esc or a second finger: that was no tap
state.drag = null;
document.getElementById('svg-wrapper')?.classList.remove('is-dragging');
if (d.active) {
for (const p of d.allStart || []) {
const f = getFrame(p.id);
if (f) { f.x = p.x; f.y = p.y; }
}
if (state.ui) state.ui._lastSolvedPos = state.ui._ledge = null;
applyAndCommit();
}
state.snapGuides = { x: null, y: null };
state._activeGuideSnap = null;
if (window.hideGuideSnapTooltip) hideGuideSnapTooltip();
if (window.clearSmartSpacingSuggestions) clearSmartSpacingSuggestions();
render(); updateFrameList(); updateFrameEditor(); updateConstraintList();
updateDrillTable(); updateViolations(); renderSelectionActionBar();
}
addEventListener('blur', e => { if (e.target === window) svg.removeAttribute('data-hand'); });
document.addEventListener('mousemove', (e) => {
if (window.onZoneMouseMove && onZoneMouseMove(e)) return;
if (window.onGuideMouseMove && onGuideMouseMove(e)) return;
if (state.isPanning && state.panStart) {
state.view.panX = state.panStart.panX + (e.clientX - state.panStart.x);
state.view.panY = state.panStart.panY + (e.clientY - state.panStart.y);
state.view.userAdjusted = true;
if (window.WandGlow) WandGlow.viewMoves();          // no blur while the view moves (home-glow.js)
render(); return;
}
const sp = _seamPress;
if (sp && Math.hypot(e.clientX - sp.clientX, e.clientY - sp.clientY) > 6) {
_seamPress = null;
onSvgMouseDown({ ...sp, target: svg, button: 0, detail: 1, metaKey: false, ctrlKey: false, preventDefault() {} });
}
if (state.marquee) {
const pt = getSvgPoint(e);
const wp = toWall(pt.x, pt.y);
state.marquee.x2 = wp.x; state.marquee.y2 = wp.y;
state.marquee.didDrag = true;
render(); return;
}
const pl = state.pendingLabelDrag;
if (pl && !state.drag && Math.hypot(e.clientX - pl.clientX, e.clientY - pl.clientY) >= DRAG_THRESHOLD_PX) {
state.pendingLabelDrag = null;
const el = svg.querySelector(`[data-frame-id="${CSS.escape(pl.frameId)}"]`);
if (el) onSvgMouseDown({ target: el, button: 0, detail: 1, clientX: pl.clientX, clientY: pl.clientY,
shiftKey: false, metaKey: false, ctrlKey: false, altKey: false, preventDefault() {} });
}
const bd = _blockedDrag;
if (bd && Math.hypot(e.clientX - bd.x, e.clientY - bd.y) >= DRAG_THRESHOLD_PX) { _blockedDrag = null; bd.say(); }
if (!state.drag) return;
if (state.drag.active && e.isTrusted && !e.buttons) {      // let go where the page did not hear it (another window, a system message): it hangs where it was last
document.dispatchEvent(new MouseEvent('mouseup', { clientX: e.clientX, clientY: e.clientY }));
return;
}
const pt = getSvgPoint(e);
if (!state.drag.active) {
if (Math.hypot(pt.x - state.drag.startSvgX, pt.y - state.drag.startSvgY) < DRAG_THRESHOLD_PX) return;
rememberRules();                                       // which rules are met: they hold during the whole drag
state.drag.active = true;
state.drag.allStart = state.frames.map(fr => ({ id: fr.id, x: fr.x, y: fr.y }));
document.getElementById('svg-wrapper')?.classList.add('is-dragging');
}
const s  = state.view.pxPerCm * state.view.zoom;
const f  = getFrame(state.drag.frameId);
if (!f) return;
const rawX = state.drag.startFrameX + (pt.x - state.drag.startSvgX) / s;
const rawY = state.drag.startFrameY + (pt.y - state.drag.startSvgY) / s;
if (window.WandRoomUI) WandRoomUI.dragAt(pt, f);                  // over a neighbour wall: letting go hangs it there
const snapOn = isSnapEnabled() && !e.altKey;
let finalX, finalY;
if (snapOn) {
const snapped = computeSnap(rawX, rawY, f);
state.snapGuides = { x: snapped.guideX, y: snapped.guideY };
finalX = snapped.x;
finalY = snapped.y;
} else {
state.snapGuides = { x: null, y: null };
state._activeGuideSnap = null;
if (window.hideGuideSnapTooltip) hideGuideSnapTooltip();
finalX = rawX;
finalY = rawY;
}
if (snapOn && window.findNearestGuideSnap) {
const guideSnap = findNearestGuideSnap(f, finalX, finalY);
if (guideSnap.snapX) {
finalX = guideSnap.snapX.newX;
state.snapGuides.x = guideSnap.snapX.guide.position;
}
if (guideSnap.snapY) {
finalY = guideSnap.snapY.newY;
state.snapGuides.y = guideSnap.snapY.guide.position;
}
state._activeGuideSnap = (guideSnap.snapX || guideSnap.snapY)
? { snapX: guideSnap.snapX, snapY: guideSnap.snapY } : null;
if (guideSnap.snapX || guideSnap.snapY) {
showGuideSnapTooltip(guideSnap, e.clientX, e.clientY);
} else {
hideGuideSnapTooltip();
}
}
if (snapOn && isStaircaseWall()) {
const centerX = finalX + f.width / 2;
if (isXWithinStaircaseSegment(centerX)) {
const lineY = getStaircaseYAtX(centerX);
const currentCenterY = finalY + f.height / 2;
const thresh = snapToleranceCm();
if (Math.abs(currentCenterY - lineY) < thresh) {
finalY = lineY - f.height / 2;
state.snapGuides.y = lineY;
}
}
}
if (snapOn && isStaircaseWall()) {
const safetySnap = findNearestStaircaseSafetySnap(f, finalX, finalY);
if (safetySnap && safetySnap.snapped) {
finalY = safetySnap.newY;
state.snapGuides.y = safetySnap.safetyY;
}
}
let smartSnapX = finalX, smartSnapY = finalY;
if (isSmartSpacingEnabled() && window.findSmartSpacingSuggestionsForBox && !e.altKey) {
ensureSmartSpacingState();
if (state.smartSpacing.active) {
const excludeIds = new Set([state.drag.frameId, ...state.drag.others.map(o => o.id)]);
let movingBox;
if (state.drag.others.length > 0) {
const dx = finalX - state.drag.startFrameX, dy = finalY - state.drag.startFrameY;
const allDragged = [f, ...state.drag.others.map(o => getFrame(o.id)).filter(Boolean)];
const proposedFrames = allDragged.map(df => ({
x: df.id === f.id ? finalX : (state.drag.others.find(o => o.id === df.id)?.startX ?? df.x) + dx,
y: df.id === f.id ? finalY : (state.drag.others.find(o => o.id === df.id)?.startY ?? df.y) + dy,
width: df.width, height: df.height, id: df.id,
}));
movingBox = getSelectionBounds(proposedFrames);
} else {
movingBox = {
id: f.id, left: finalX, top: finalY,
right: finalX + f.width, bottom: finalY + f.height,
width: f.width, height: f.height,
centerX: finalX + f.width / 2, centerY: finalY + f.height / 2,
};
}
const result = findSmartSpacingSuggestionsForBox(movingBox, excludeIds);
if (WandMagnet.on()) {
const g = state.snapGuides;
if (result.bestH && g.x !== null) {
const c = WandMagnet.choose(rawX, finalX, finalX + result.bestH.snapX - movingBox.left);
if (c === 'line') result.bestH = null; else if (c === 'gap') g.x = null;
}
if (result.bestV && g.y !== null) {
const c = WandMagnet.choose(rawY, finalY, finalY + result.bestV.snapY - movingBox.top);
if (c === 'line') result.bestV = null; else if (c === 'gap') g.y = null;
}
}
const snap = applySmartSpacingSnap(finalX, finalY, result.bestH, result.bestV, f.width, f.height);
if (result.bestH || result.bestV) {
if (state.drag.others.length > 0) {
const groupOffsetX = finalX - movingBox.left;
const groupOffsetY = finalY - movingBox.top;
smartSnapX = (snap.snappedH ? snap.x - movingBox.left + finalX : finalX);
if (snap.snappedH) smartSnapX = snap.x + groupOffsetX;
if (snap.snappedV) smartSnapY = snap.y + groupOffsetY;
} else {
smartSnapX = snap.x;
smartSnapY = snap.y;
}
state.smartSpacing.currentSuggestions = [];
if (snap.snappedH) state.smartSpacing.currentSuggestions.push(snap.snappedH);
if (snap.snappedV) state.smartSpacing.currentSuggestions.push(snap.snappedV);
state.smartSpacing.activeSnap = { snappedH: snap.snappedH, snappedV: snap.snappedV };
} else {
state.smartSpacing.currentSuggestions = [];
state.smartSpacing.activeSnap = null;
}
}
}
if (snapOn && window.WandLedge) {
const ledgeY = WandLedge.snapY(f, smartSnapX, rawY, snapToleranceCm());
if (ledgeY != null) {
smartSnapY = ledgeY;
state.snapGuides.y = ledgeY + f.height;
const sp = state.smartSpacing;
if (sp && sp.activeSnap && sp.activeSnap.snappedV) {
sp.currentSuggestions = sp.activeSnap.snappedH ? [sp.activeSnap.snappedH] : [];
sp.activeSnap = sp.activeSnap.snappedH ? { snappedH: sp.activeSnap.snappedH, snappedV: null } : null;
}
}
}
const wantX = smartSnapX, wantY = smartSnapY;
const byLine = state.drag.byLine || (state.drag.byLine = (d => { const at = new Map([[d.frameId, { x: d.startFrameX, y: d.startFrameY }], ...d.others.map(o => [o.id, { x: o.startX, y: o.startY }])]); return _byTheLine([...at.keys()], [d.frameId, ...d.others.filter(o => !o.distanceCoMove).map(o => o.id)], id => at.get(id)); })(state.drag));
const block = (x, y, all = state.drag.others) => {
for (const o of all) {
const q = getFrame(o.id), d = state.drag;
if (!q) continue;
x = Math.max(d.startFrameX + Math.min(0, -o.startX), Math.min(d.startFrameX + Math.max(0, state.wall.width  - q.width  - o.startX), x));
if (!byLine.has(o.id)) y = Math.max(d.startFrameY + Math.min(0, -o.startY), Math.min(d.startFrameY + Math.max(0, state.wall.height - q.height - o.startY), y));
}
return [x, y];
};
const onWall = (x, y) => [Math.max(0, Math.min(state.wall.width - f.width, x)), Math.max(0, Math.min(state.wall.height - f.height, y))];
state.drag.wish = onWall(...block(smartSnapX, smartSnapY, state.drag.others.filter(o => !o.distanceCoMove)));      // without those a fixed distance brings along (_dragHeld)
[smartSnapX, smartSnapY] = block(smartSnapX, smartSnapY);
[f.x, f.y] = onWall(smartSnapX, smartSnapY);
if (state.drag.others.length) WandMagnet.settle(f.x - wantX, f.y - wantY, true);      // stopped at the edge before the line it clicked onto: no line, no distance, in the Galerie too
_rubberBand(smartSnapX - f.x, smartSnapY - f.y);
const [freeX, freeY] = onWall(...block(rawX, rawY));
const aside = snapOn && WandMagnet.offMargin([f, ...state.drag.others.map(o => { const q = getFrame(o.id); return q && { id: q.id, x: o.startX + f.x - state.drag.startFrameX, y: o.startY + f.y - state.drag.startFrameY, width: q.width, height: q.height }; }).filter(Boolean)], f.x - freeX, f.y - freeY);
if (aside) {
f.x += aside.dx; f.y += aside.dy;
WandMagnet.settle(aside.offX, aside.offY);
if (aside.guideX !== null) state.snapGuides.x = aside.guideX;
if (aside.guideY !== null) state.snapGuides.y = aside.guideY;
}
if (f.staircaseLineLocked && isStaircaseWall()) {
enforceStaircaseLineLock(f);
}
const lowest = window.WandShape && WandShape.slope(state.wall) ? WandShape.both() : state.wall;
if (window.WandShape) WandShape.askOn(lowest, () => WandShape.snap(f));
const primaryDragIds = [state.drag.frameId, ...state.drag.others.filter(o => !o.distanceCoMove).map(o => o.id)];
if (primaryDragIds.length > 1 && window.WandShape && WandShape.slope(state.wall) && !isStaircaseWall()) {
const to = state.drag.others.filter(o => !o.distanceCoMove).map(o => ({ o, q: getFrame(o.id) })).filter(({ q }) => q && !q.locked).map(({ o, q }) => ({ o, q: { ...q, x: Math.max(0, Math.min(state.wall.width - q.width, o.startX + f.x - state.drag.startFrameX)), y: o.startY + f.y - state.drag.startFrameY } }));
const down = Math.max(0, ...to.map(({ q }) => WandShape.needY(q, lowest) - q.y)), room = Math.min(...[f, ...to.map(({ q }) => q)].map(q => state.wall.height - q.height - q.y));
f.y += Math.max(0, Math.min(down, room));
}
const dx = f.x - state.drag.startFrameX, dy = f.y - state.drag.startFrameY;
const coMoveMap = computeDistanceClusterCoMovement(primaryDragIds, dx, dy);
for (const other of state.drag.others) {
const of2 = getFrame(other.id);
if (!of2) continue;
if (other.distanceCoMove) {
const cm = coMoveMap[other.id];
of2.x = Math.max(0, Math.min(state.wall.width  - of2.width,  other.startX + (cm ? cm.dx : 0)));
of2.y = Math.max(0, Math.min(state.wall.height - of2.height, other.startY + (cm ? cm.dy : 0)));
} else {
of2.x = Math.max(0, Math.min(state.wall.width  - of2.width,  other.startX + dx));
of2.y = Math.max(0, Math.min(state.wall.height - of2.height, other.startY + dy));
}
if (of2.staircaseLineLocked && isStaircaseWall()) {
enforceStaircaseLineLock(of2);
}
if (window.WandShape && (other.distanceCoMove || of2.y < WandShape.needY(of2, lowest) - 0.01)) WandShape.askOn(lowest, () => WandShape.snap(of2));      // a chosen one keeps its place beside the others
}
const allMoved = [state.drag.frameId, ...state.drag.others.map(o => o.id)], hung = new Map([[state.drag.frameId, { x: state.drag.startFrameX, y: state.drag.startFrameY }], ...state.drag.others.map(o => [o.id, { x: o.startX, y: o.startY }])]);
_withTheFixed(allMoved, primaryDragIds, id => hung.get(id));
state.drag.requestedX = f.x; state.drag.requestedY = f.y;   // before the solver may pull it back
applyAndCommit(allMoved);
WandMagnet.settle(f.x - state.drag.requestedX, f.y - state.drag.requestedY);
if (snapOn) { WandMagnet.keepTrue(allMoved.map(getFrame).filter(Boolean)); _snapSignal(); }
render(); updateFrameEditor(); updateDrillTable(); updateViolations();
updateConstraintList(); renderSelectionActionBar();
});
document.addEventListener('mouseup', () => {
const groupTap = _groupTapId; _groupTapId = null;         // read once: the early returns below must not leave it for a later press
state.pendingLabelDrag = _blockedDrag = _seamPress = null;
if (window.onZoneMouseUp && onZoneMouseUp()) return;
if (window.onGuideMouseUp && onGuideMouseUp()) return;
const wrapper = document.getElementById('svg-wrapper');
if (state.drag && window.WandRoomUI && WandRoomUI.dropAcross()) return;       // the picture went to the neighbour wall
if (state.marquee) {
const { x1, y1, x2, y2, additive, subtractive, didDrag } = state.marquee;
if (!didDrag) {
if (!additive && !subtractive) selectFrame(null);
} else {
const minX = Math.min(x1,x2), maxX = Math.max(x1,x2);
const minY = Math.min(y1,y2), maxY = Math.max(y1,y2);
const hitFrames = [];
for (const f of state.frames) {
const fe = frameEdges(f);
if (fe.right > minX && fe.left < maxX && fe.bottom > minY && fe.top < maxY) {
hitFrames.push(f);
}
}
if (subtractive) {
for (const f of hitFrames) state.selectedFrameIds.delete(f.id);
if (state.selectedFrameId && !state.selectedFrameIds.has(state.selectedFrameId)) {
state.selectedFrameId = state.selectedFrameIds.size > 0
? [...state.selectedFrameIds][state.selectedFrameIds.size - 1] : null;
}
} else if (additive) {
for (const f of hitFrames) state.selectedFrameIds.add(f.id);
if (state.selectedFrameIds.size > 0)
state.selectedFrameId = [...state.selectedFrameIds][state.selectedFrameIds.size - 1];
} else {
state.selectedFrameIds.clear();
for (const f of hitFrames) state.selectedFrameIds.add(f.id);
if (state.selectedFrameIds.size > 0)
state.selectedFrameId = [...state.selectedFrameIds][state.selectedFrameIds.size - 1];
else state.selectedFrameId = null;
}
}
if (didDrag) state.selectedGroupId = (state.groups.find(g => g.frameIds.length === state.selectedFrameIds.size && g.frameIds.every(id => state.selectedFrameIds.has(id))) || {}).id || null;
state.marquee = null;
if (wrapper) wrapper.classList.remove('is-marquee');
updateFrameList(); updateFrameEditor(); renderSelectionActionBar();
renderSelectionAlignPanel(); render();
return;
}
if (state.drag && !state.drag.active) {
state.drag = null;
}
if (groupTap && !state.drag && getFrame(groupTap) && getGroupForFrame(groupTap)) selectFrameInsideGroup(groupTap);
if (wrapper) wrapper.classList.remove('is-dragging');
if (state.drag) {
const allMoved = [state.drag.frameId, ...state.drag.others.map(o => o.id)];
const over = state.drag._over, overId = state.drag.frameId;           // H9: the give at the wall's edge springs back after the drawing
if (window.WandInsight && state.drag.active) WandInsight.note('moved', state.drag.frameId);
const { edge, high, line } = state.drag;                                          // where the hand was last: at the place it was held at nobody is held any more
applyAndCommit(allMoved);
const lead = getFrame(state.drag.frameId), from = lead && [lead.x, lead.y];
const stopped = _dragHeld(state.drag, edge, high, line);
const told = settleDrop(allMoved, state.drag.allStart), held = stopped && stopped.after(), slid = !!lead && Math.hypot(lead.x - from[0], lead.y - from[1]) > 0.05, lower = _lowerThere(state.drag);
state.drag = null;
rememberRules();
state.snapGuides = { x: null, y: null };
state._activeGuideSnap = null;
if (window.hideGuideSnapTooltip) hideGuideSnapTooltip();
const hadSmartSnap = !slid && (state.smartSpacing?.activeSnap?.snappedH || state.smartSpacing?.activeSnap?.snappedV);      // slid off a window: that distance is gone
if (window.clearSmartSpacingSuggestions) clearSmartSpacingSuggestions();
saveToHistory();
render(); updateFrameList(); updateFrameEditor(); updateConstraintList();
updateDrillTable(); updateViolations(); renderSelectionActionBar();
if (over && window.WandFeel) { const g = svg.querySelector(`[data-frame-id="${CSS.escape(overId)}"]`); if (g) WandFeel.fly(g, over.x, over.y, _isHeavy(getFrame(overId))); if (window.WandGlow) WandGlow.fly(overId, over.x, over.y, _isHeavy(getFrame(overId))); }
if (slid) bringIntoView(allMoved.map(getFrame).filter(Boolean));
const rules = [...(held ? held.rules : []), ...(settleDrop.back ? settleDrop.back.rules : [])];
if (held || told || lower) sayHeld({ rules: [...new Set(rules)], text: [told, held && held.text, lower].filter(Boolean).join(' ') });
if (hadSmartSnap && window.showSmartSpacingFixAction) {
const snap = state.smartSpacing?.activeSnap;
if (snap) showSmartSpacingFixAction(snap.snappedH || snap.snappedV);
}
}
if (state.isPanning) {
state.isPanning = false;
state.panStart = null;
if (wrapper) wrapper.classList.remove('is-panning');
if (window.WandGlow) WandGlow.viewRests();
}
});
const ZOOM_MIN = 0.2, ZOOM_MAX = 10;
let _cameraAnim = null;
function cancelCameraAnimation() {
if (!_cameraAnim) return;
cancelAnimationFrame(_cameraAnim.raf);
const end = _cameraAnim.end;
_cameraAnim = null;
if (window.WandGlow) WandGlow.viewMoves(WandGlow.REST_MS);      // stopped on its way: soft again when nothing takes over
return end;
}
function _cameraAnimationEnabled() {
if (state.ui && state.ui.cameraAnimation === false) return false;   // tests, see test-hooks.js
return !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
}
function zoomAtPoint(svgX, svgY, factor) {
const wp = toWall(svgX, svgY);
state.view.zoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, state.view.zoom * factor));
const np = toSvg(wp.x, wp.y);
state.view.panX += svgX - np.x;
state.view.panY += svgY - np.y;
state.view.userAdjusted = true;
}
let _viewRenderQueued = false;
function requestViewRender() {
if (window.WandGlow) WandGlow.viewMoves(WandGlow.REST_MS);
if (_viewRenderQueued) return;
_viewRenderQueued = true;
requestAnimationFrame(() => { _viewRenderQueued = false; render(); renderFloatingControls(); });
}
function animateViewTo(target) {
cancelCameraAnimation();
const done = () => { Object.assign(state.view, target); if (window.WandGlow) WandGlow.viewRests(false); render(); renderFloatingControls(); };
if (!_cameraAnimationEnabled()) { done(); return; }
const wrapper = document.getElementById('svg-wrapper');
const W = wrapper.clientWidth, H = wrapper.clientHeight;
const from = { ...state.view };
const s0 = from.pxPerCm * from.zoom, s1 = target.pxPerCm * target.zoom;
const c0 = { x: (W / 2 - from.panX) / s0, y: (H / 2 - from.panY) / s0 };
const c1 = { x: (W / 2 - target.panX) / s1, y: (H / 2 - target.panY) / s1 };
const t0 = performance.now(), DUR = 220;
const step = (now) => {
const t = Math.min(1, (now - t0) / DUR);
if (t >= 1) { _cameraAnim = null; done(); return; }
const k = 1 - Math.pow(1 - t, 3);
const sc = s0 * Math.pow(s1 / s0, k);
state.view.zoom = sc / state.view.pxPerCm;
state.view.panX = W / 2 - (c0.x + (c1.x - c0.x) * k) * sc;
state.view.panY = H / 2 - (c0.y + (c1.y - c0.y) * k) * sc;
if (window.WandGlow) WandGlow.viewMoves();
render();
_cameraAnim.raf = requestAnimationFrame(step);
};
_cameraAnim = { end: target, raf: requestAnimationFrame(step) };
}
function bringIntoView(frames, whole = false) {
const v = state.view, full = window.WandFull && WandFull.on(), wrapper = document.getElementById('svg-wrapper'), W = wrapper.clientWidth, H = wrapper.clientHeight;
if (!frames.length || !W || v.userAdjusted === false || (window.WandFocus && WandFocus.on)) return;      // "Ganz" shows all, "Fokus" follows by itself
const k = v.pxPerCm * v.zoom, box = (window.WandRoomUI && WandRoomUI.fitBox()) || state.wall, r = full ? WandFull.room(box.height * k) : { left: 16, top: 16, right: W - 16, bottom: H - 16 };
const x = Math.min(...frames.map(f => f.x)), y = Math.min(...frames.map(f => f.y));
const w = (Math.max(...frames.map(f => f.x + f.width)) - x) * k, h = (Math.max(...frames.map(f => f.y + f.height)) - y) * k, at = toSvg(x, y);
const seen = (p, size, from, to) => Math.min(to, p + size) - Math.max(from, p) >= Math.min(size, to - from) * (whole ? 1 : 0.5) - (whole ? 0.5 : 0);
if (seen(at.x, w, r.left, r.right) && seen(at.y, h, r.top, r.bottom)) return;
const inside = (p, size, from, to) => (size <= to - from ? Math.max(from, Math.min(to - size, p)) : (from + to - size) / 2) - p;
const to = { ...v, panX: v.panX + inside(at.x, w, r.left, r.right), panY: v.panY + inside(at.y, h, r.top, r.bottom), userAdjusted: true };
if (!full) { animateViewTo(to); return; }
const held = _wfSame(WandFull._held, v);
WandFull.glideTo(to);
if (held) WandFull._held = { ...to };                              // still the finger's view (WandFull.settle)
}
function zoomByAtCenter(factor) {
const pending = cancelCameraAnimation();
if (pending) Object.assign(state.view, pending);   // a second click continues from the target
const wrapper = document.getElementById('svg-wrapper');
const cx = wrapper.clientWidth / 2, cy = wrapper.clientHeight / 2;
const before = { ...state.view };
zoomAtPoint(cx, cy, factor);
const target = { pxPerCm: state.view.pxPerCm, zoom: state.view.zoom, panX: state.view.panX, panY: state.view.panY,
userAdjusted: true };
Object.assign(state.view, before);
animateViewTo(target);
}
function computeFitView() {
const all = (window.WandRoomUI && WandRoomUI.fitBox()) || { x: 0, y: 0, width: state.wall.width, height: state.wall.height };
if (window.WandFull && WandFull.on()) return WandFull.fit(all);
const wrapper = document.getElementById('svg-wrapper');
const W = wrapper.clientWidth, H = wrapper.clientHeight;
const small = W < 480, padX = small ? 14 : 60, padY = small ? 32 : 60;
const pad = !small && window.WandHome && WandHome.on() ? (window.matchMedia && matchMedia('(pointer: coarse)').matches ? 72 : 56) : 0;
const edge = { left: padX, right: padX, top: padY, bottom: padY + pad };
const roomW = W - edge.left - edge.right, roomH = H - edge.top - edge.bottom;
const box = all;
let s = Math.min(roomW / box.width, roomH / box.height);
if (!(s > 0)) s = state.view.pxPerCm > 0 ? state.view.pxPerCm : 0.1;
return { pxPerCm: s, zoom: 1, panX: edge.left + (roomW - box.width * s) / 2 - box.x * s, panY: edge.top + (roomH - box.height * s) / 2 - box.y * s,
userAdjusted: false };
}
let _wheelKind = null, _wheelAt = 0;
function _classifyWheel(e) {
const now = performance.now();
const sameGesture = now - _wheelAt < 200;
_wheelAt = now;
if (sameGesture && _wheelKind) return _wheelKind;
const wd = e.wheelDeltaY;
const mouse = e.deltaMode === 1
|| (e.deltaX === 0 && wd !== undefined && wd !== 0 && Math.abs(wd) % 120 === 0);
_wheelKind = mouse ? 'mouse' : 'trackpad';
return _wheelKind;
}
document.getElementById('svg-wrapper').addEventListener('wheel', (e) => {
e.preventDefault();
cancelCameraAnimation();
const pt = getSvgPoint(e);
const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? svg.clientHeight : 1;
const dx = e.deltaX * unit, dy = e.deltaY * unit;
if (e.ctrlKey || e.metaKey) {
zoomAtPoint(pt.x, pt.y, Math.exp(-Math.max(-50, Math.min(50, dy)) * 0.01));
} else if (_classifyWheel(e) === 'mouse') {
if (dy !== 0) {
const base = (state.ui && state.ui.fastZoom) ? 1.25 : 1.1;
zoomAtPoint(pt.x, pt.y, dy < 0 ? base : 1 / base);
}
} else {
state.view.panX -= dx;
state.view.panY -= dy;
state.view.userAdjusted = true;
}
requestViewRender();
}, { passive: false });
document.getElementById('svg-wrapper').addEventListener('mousedown', () => { cancelCameraAnimation(); }, true);
function fitView() {
cancelCameraAnimation();
Object.assign(state.view, computeFitView());
render(); renderFloatingControls();
}
function fitViewAnimated() { animateViewTo(computeFitView()); }
let editingTypeId = null; // null = creating new
function updateFrameTypeList() {
const list = document.getElementById('frame-type-list');
if (!list) return;
if (!window.WandFrameTypes) {
if (state.frameTypes.length === 0) {
list.innerHTML = '<span class="text-muted">Keine Typen definiert</span>';
return;
}
list.innerHTML = state.frameTypes.map(t => `
      <div class="type-item ${t.id === editingTypeId ? 'selected' : ''}" onclick="openTypeEditor(${jsArg(t.id)})">
        <div class="type-item-name">${escHtml(t.name)}</div>
        <div class="type-item-dims">${WandUnits.formatDimensions(t.shortSide, t.longSide)}</div>
      </div>
    `).join('');
return;
}
const grouped = WandFrameTypes.findFrameTypesGroupedBySource(state);
const renderItem = (t) => {
const dims = WandUnits.formatDimensions(t.outerWidthCm || t.shortSide, t.outerHeightCm || t.longSide);
const icon = WandFrameTypes.shapeIconSvg(t.shape || 'rectangle', 12);
const editable = t.source !== 'system';
const onClick = editable
? `openTypeEditor(${jsArg(t.id)})`
: `openSystemTypePreview(${jsArg(t.id)})`;
return `
      <div class="type-item ${t.id === editingTypeId ? 'selected' : ''}" data-ft-id="${escHtml(t.id)}" data-ft-source="${t.source}" onclick="${onClick}">
        <div class="type-item-icon">${icon}</div>
        <div class="type-item-name">${escHtml(t.name)}</div>
        <div class="type-item-dims">${dims}</div>
        <div class="type-item-actions">
          <button class="btn btn-tiny" title="In Projekt kopieren" onclick="event.stopPropagation();copyFrameTypeToProject(${jsArg(t.id)})">⊕</button>
          ${t.source === 'project' ? `<button class="btn btn-tiny" title="${_zh('Für alle deine Projekte', 'In Meine Library speichern')}" onclick="event.stopPropagation();saveFrameTypeToUserLibrary(${jsArg(t.id)})">${WandIcons.svg('star', 14)}</button>` : ''}
        </div>
      </div>`;
};
const renderGroup = (heading, arr, badgeColor) => {
if (!arr || arr.length === 0) return '';
return `
      <div class="type-group">
        <div class="type-group-header" style="display:flex;align-items:center;gap:6px;padding:6px 0;font-size:11px;font-weight:600;color:#555;text-transform:uppercase;letter-spacing:0.04em">
          <span class="type-source-badge" style="background:${badgeColor};color:white;padding:2px 6px;border-radius:3px;font-size:11px;letter-spacing:0.02em">${heading}</span>
          <span style="color:#999">(${arr.length})</span>
        </div>
        ${arr.map(renderItem).join('')}
      </div>`;
};
let html = '';
html += renderGroup(_zh('Dieses Projekt', 'Projekt'),       grouped.project, '#4361ee');
html += renderGroup(_zh('Alle deine Projekte', 'Meine Library'), grouped.user,    '#9b5de5');
if (!(window.WandHome && WandHome.on())) html += renderGroup('System',        grouped.system,  '#6c757d');      // there "50 × 70" is the picture and stands as a tile (job 33), here it is the outside
if (!html) html = `<span class="text-muted">${_zh('Noch kein Rahmentyp.', 'Keine Rahmentypen verfügbar')}</span>`;
list.innerHTML = html;
}
function openSystemTypePreview(typeId) {
if (!window.WandFrameTypes) return;
const ft = WandFrameTypes.findFrameType(typeId, state);
if (!ft) return;
alert(`${_zh('', 'System-Rahmentyp ')}„${ft.name}“\n\n` +
`${_zh('Mit Rahmen', 'Aussenmass')}: ${WandUnits.formatDimensions(ft.outerWidthCm, ft.outerHeightCm)}\n` +
`Form: ${WandFrameTypes.formatShape(ft.shape)}\n\n` +
`${ft.notes || ''}\n\n` +
_zh('Zum Ändern tipp auf „In Projekt kopieren“.', 'Tipp: „In Projekt kopieren“, um Änderungen vorzunehmen.'));
}
window.openSystemTypePreview = openSystemTypePreview;
function copyFrameTypeToProject(typeId) {
if (!window.WandFrameTypes) return;
const ft = WandFrameTypes.findFrameType(typeId, state);
if (!ft) return;
const copy = WandFrameTypes.duplicateFrameTypeToProject(ft, state);
if (copy) {
saveToHistory();
populateTypeSelects();
updateFrameTypeList();
}
}
window.copyFrameTypeToProject = copyFrameTypeToProject;
function saveFrameTypeToUserLibrary(typeId) {
if (!window.WandFrameTypes) return;
const ft = state.frameTypes.find(t => t.id === typeId);
if (!ft) return;
WandFrameTypes.duplicateFrameTypeToUserLibrary(ft);
updateFrameTypeList();
alert(_zh(`„${ft.name}“ gibt es jetzt in allen deinen Projekten.`, `„${ft.name}“ wurde in deine Library gespeichert.\nVerfügbar in allen Projekten.`));
}
window.saveFrameTypeToUserLibrary = saveFrameTypeToUserLibrary;
function renderTypeMountInputs(mounts, shortSide, longSide) {
const container = document.getElementById('fte-mounts');
const list = (mounts && mounts.length > 0)
? mounts
: [{ fromTop: 10, fromLeft: (shortSide || 50) / 2 }];
const unit = WandUnits.isImperial() ? ` ${WandUnits.unitLabelParen()}` : '';
let html = '';
for (let i = 0; i < list.length; i++) {
html += `<div class="mount-row">
      <label>${i+1}.</label>
      <div class="mount-field">
        <span class="mount-field-label">Oben${unit}</span>
        <input type="number" data-tmount-idx="${i}" data-tmount-field="fromTop" step="0.1" min="0" max="500">
      </div>
      <div class="mount-field">
        <span class="mount-field-label">Links${unit}</span>
        <input type="number" data-tmount-idx="${i}" data-tmount-field="fromLeft" step="0.1" min="0" max="500">
      </div>
      ${list.length > 1 ? `<button class="mount-remove" onclick="removeTypeMount(${i})" title="${_zh('Löschen', 'Entfernen')}">×</button>` : '<span></span>'}
    </div>`;
}
if (list.length < MAX_MOUNTS) {
html += `<button class="mount-add-btn" onclick="addTypeMount()">${_zh('Noch ein Aufhänger', '+ Halterung hinzufügen')}</button>`;
}
container.innerHTML = html;
for (const el of container.querySelectorAll('input[data-tmount-idx]')) {
const v = list[el.dataset.tmountIdx][el.dataset.tmountField];
if (!Number.isFinite(v)) WandUnits.setInputValue(el, null); else if (WandUnits.isImperial()) WandUnits.setInputValue(el, v); else el.value = v;
}
}
const _typeCm = el => (el._wandShown && el.value === el._wandShown.text ? el._wandShown.cm : WandUnits.getInputValue(el));
function readTypeMounts() {
const inputs = document.getElementById('fte-mounts').querySelectorAll('input[data-tmount-idx]');
const mounts = [];
inputs.forEach(inp => {
const idx = parseInt(inp.dataset.tmountIdx);
const field = inp.dataset.tmountField;
if (!mounts[idx]) mounts[idx] = { fromTop: 10, fromLeft: 25 };
mounts[idx][field] = _typeCm(inp);
});
return mounts;
}
function _typeMountUnread(but) {
const bad = [...document.querySelectorAll('#fte-mounts input[data-tmount-idx]')].some(i => i.dataset.tmountIdx !== String(but) && WandUnits.unread(i));
if (bad) alert(WandUnits.unreadText());
return bad;
}
function addTypeMount() {
if (_typeMountUnread()) return;
const mounts = readTypeMounts();
if (mounts.length >= MAX_MOUNTS) return;
const short = _typeCm(document.getElementById('fte-short')) || 50;
const long  = _typeCm(document.getElementById('fte-long')) || 70;
mounts.push({ fromTop: mounts[0]?.fromTop || 10, fromLeft: short / 2 });
renderTypeMountInputs(mounts, short, long);
}
function removeTypeMount(idx) {
if (_typeMountUnread(idx)) return;
const mounts = readTypeMounts();
if (mounts.length <= 1) return;
mounts.splice(idx, 1);
const short = _typeCm(document.getElementById('fte-short')) || 50;
const long  = _typeCm(document.getElementById('fte-long')) || 70;
renderTypeMountInputs(mounts, short, long);
}
window.addTypeMount = addTypeMount;
window.removeTypeMount = removeTypeMount;
function _setEditorField(id, val) { const el = document.getElementById(id); if (el) el.value = val == null ? '' : val; }
const _TYPE_FIGURES = ['fte-short', 'fte-long', 'fte-img-w', 'fte-img-h', 'fte-hw-drop', 'fte-hw-inset', 'fte-hw-ldrop'];
function _typeEditorUnit() {
const box = document.getElementById('frame-type-editor'), was = box.dataset.unit, now = WandUnits.getSystem();
if (box.style.display !== 'block' || !was || was === now) return;
const cm = el => (el._wandShown && el.value === el._wandShown.text ? el._wandShown.cm : WandUnits.parseInput(el.value, was));
const mounts = [];
for (const el of document.querySelectorAll('#fte-mounts input[data-tmount-idx]')) (mounts[el.dataset.tmountIdx] ||= {})[el.dataset.tmountField] = cm(el);
for (const id of _TYPE_FIGURES) { const el = document.getElementById(id), v = cm(el); WandUnits.setInputValue(el, Number.isFinite(v) ? v : null); }
renderTypeMountInputs(mounts);
box.dataset.unit = now;
}
function _showTypeEditor() {
const box = document.getElementById('frame-type-editor');
box.style.display = 'block'; box.dataset.unit = WandUnits.getSystem();
if (window.WandOrt && WandOrt.typeOpen) WandOrt.typeOpen();      // Zuhause: a page of the sheet
}
function _syncHardwareEditorRows() {
const type = document.getElementById('fte-hw-type').value;
const show = (cls, on) => document.querySelectorAll('.' + cls).forEach(el => { el.style.display = on ? '' : 'none'; });
show('fte-hw-row-drop',   type === 'sawtooth' || type === 'wire' || type === 'd-ring-pair');
show('fte-hw-row-inset',  type === 'd-ring-pair');
show('fte-hw-row-ldrop',  type !== 'edge-only');
show('fte-hw-row-custom', type === 'custom-points');
show('fte-hw-row-wire',   type === 'wire');
show('fte-hw-row-measured', type !== 'edge-only');
const note = document.getElementById('fte-hw-note');
const measured = document.getElementById('fte-hw-measured').checked;
note.textContent = type === 'edge-only'
? _zh('Kein Aufhänger. Der Plan zeigt für diesen Typ kein Loch.', 'Keine Bohrpunkte: der Plan zeigt nur Rahmenkanten (Rahmenkanten-Plan).')
: measured ? '' : _zh('Nicht gemessen, nur angenommen. Miss den Aufhänger am Rahmen.', 'Nicht gemessen: Bohrpunkte werden mit ~ markiert, der Export heisst „Rahmenkanten-Plan“.');
}
function _fillHardwareEditor(ft) {
const hw = (ft && ft.hardware) || { type: 'sawtooth', dropCm: null, insetCm: null, measured: false, measuredUnderLoad: false };
_setEditorField('fte-hw-type', hw.type);
WandUnits.setInputValue('fte-hw-drop', hw.dropCm);
WandUnits.setInputValue('fte-hw-inset', hw.insetCm);
WandUnits.setInputValue('fte-hw-ldrop', ft ? ft.landscapeDropCm : null);
document.getElementById('fte-hw-measured').checked = !!hw.measured;
document.getElementById('fte-hw-load').checked = !!hw.measuredUnderLoad;
_syncHardwareEditorRows();
}
function _readHardwareEditor(outerW, outerH, mounts) {
const num = id => { const el = document.getElementById(id); return el.value.trim() === '' ? null : _typeCm(el); };
const hardware = WandHardware.normalize({
type: document.getElementById('fte-hw-type').value,
dropCm: num('fte-hw-drop'),
insetCm: num('fte-hw-inset'),
measured: document.getElementById('fte-hw-measured').checked,
measuredUnderLoad: document.getElementById('fte-hw-load').checked,
});
if (hardware.type === 'custom-points') { hardware.dropCm = null; hardware.insetCm = null; }
if (hardware.type !== 'd-ring-pair') hardware.insetCm = null;
if (hardware.type !== 'wire') hardware.measuredUnderLoad = false;
if (hardware.type === 'edge-only') { hardware.dropCm = null; hardware.measured = true; }
const errors = WandHardware.validate(hardware, outerW, outerH);
let landscapeDropCm = hardware.type === 'edge-only' ? null : num('fte-hw-ldrop');
if (landscapeDropCm != null && !(landscapeDropCm > 0 && landscapeDropCm < outerW)) {
errors.push(_zh(`Im Querformat sitzt der Aufhänger 0 bis ${WandUnits.formatLength(outerW)} unter der Oberkante.`, `Querformat-Abstand muss zwischen 0 und ${outerW.toFixed(1)} cm liegen.`));
}
if (hardware.type === 'custom-points' && mounts.some(m => !Number.isFinite(m.fromTop) || !Number.isFinite(m.fromLeft))) errors.push(_zh('Jeder Aufhänger braucht beide Masse.', 'Bei jeder Halterung braucht es beide Masse.'));
if (hardware.type === 'custom-points' && !mounts.length) errors.push(_zh('Trag einen Aufhänger ein.', 'Mindestens einen Bohrpunkt angeben.'));
if (errors.length) return { error: errors.join('\n') };
return { hardware, landscapeDropCm };
}
document.getElementById('fte-hw-type').addEventListener('change', _syncHardwareEditorRows);
document.getElementById('fte-hw-measured').addEventListener('change', _syncHardwareEditorRows);
function openTypeEditor(typeId) {
editingTypeId = typeId;
const ft = (window.WandFrameTypes && WandFrameTypes.findFrameType(typeId, state)) || getFrameType(typeId);
if (!ft) return;
if (ft.source === 'system') { editingTypeId = null; openSystemTypePreview(typeId); return; }
_setEditorField('fte-name', ft.name);
_setEditorField('fte-shape', ft.shape || 'rectangle');
WandUnits.setInputValue('fte-short', ft.outerWidthCm  != null ? ft.outerWidthCm  : ft.shortSide);
WandUnits.setInputValue('fte-long',  ft.outerHeightCm != null ? ft.outerHeightCm : ft.longSide);
WandUnits.setInputValue('fte-img-w', ft.imageWidthCm);
WandUnits.setInputValue('fte-img-h', ft.imageHeightCm);
_setEditorField('fte-notes',  ft.notes || '');
_setEditorField('fte-weight', ft.weightKg != null ? String(ft.weightKg) : '');
_setEditorField('fte-source', ft.source === 'user' ? 'user' : 'project');
const mounts = ft.mounts || [{ fromTop: ft.mountOffsetPortrait, fromLeft: (ft.outerWidthCm || ft.shortSide) / 2 }];
renderTypeMountInputs(mounts, ft.outerWidthCm || ft.shortSide, ft.outerHeightCm || ft.longSide);
_fillHardwareEditor(ft);
document.getElementById('btn-type-delete').style.display = (ft.source === 'system') ? 'none' : '';
_showTypeEditor();
updateFrameTypeList();
}
function openNewTypeEditor() {
editingTypeId = null;
_setEditorField('fte-name', '');
_setEditorField('fte-shape', 'rectangle');
for (const id of ['fte-short', 'fte-long', 'fte-img-w', 'fte-img-h']) WandUnits.setInputValue(id, null);
_setEditorField('fte-notes', '');
_setEditorField('fte-weight', '');
_setEditorField('fte-source', 'project');
renderTypeMountInputs([{ fromTop: 10, fromLeft: 25 }], 50, 70);
_fillHardwareEditor(null);
document.getElementById('btn-type-delete').style.display = 'none';
_showTypeEditor();
}
function closeTypeEditor() {
editingTypeId = null;
document.getElementById('frame-type-editor').style.display = 'none';
updateFrameTypeList();
if (window.WandOrt && WandOrt.typeDone) WandOrt.typeDone();
}
document.getElementById('btn-add-type').onclick = openNewTypeEditor;
document.getElementById('btn-type-cancel').onclick = closeTypeEditor;
document.getElementById('btn-type-save').onclick = () => {
if ([...document.querySelectorAll('#frame-type-editor input')].some(i => i.offsetParent && WandUnits.unread(i))) { alert(WandUnits.unreadText()); return; }
const name      = document.getElementById('fte-name').value.trim() || 'Typ';
const shape     = (document.getElementById('fte-shape')?.value) || 'rectangle';
const [outerW, outerH, imgW, imgH] = _TYPE_FIGURES.slice(0, 4).map(id => _typeCm(document.getElementById(id)));
const notes     = document.getElementById('fte-notes')?.value || '';
const target    = document.getElementById('fte-source')?.value || 'project';
let mounts = readTypeMounts();
if (isNaN(outerW) || isNaN(outerH) || outerW <= 0 || outerH <= 0) {
alert(_zh('Breite oder Höhe mit Rahmen fehlt.', 'Bitte gültige Aussenmasse eingeben.')); return;
}
if ((shape === 'square' || shape === 'circle') && Math.abs(outerW - outerH) > 0.01) {
WandDialogs.confirm('Quadrat und Kreis brauchen gleiche Breite und Höhe.\n\nDie Höhe wird auf die Breite gesetzt.', { ok: 'Höhe angleichen' },
() => { WandUnits.setInputValue('fte-long', outerW); document.getElementById('btn-type-save').onclick(); });
return;
}
const hw = _readHardwareEditor(outerW, outerH, mounts);
if (hw.error) { alert(hw.error); return; }
if (hw.hardware.type !== 'custom-points') mounts = mounts.map(m => ({ fromTop: m.fromTop || 0, fromLeft: m.fromLeft || 0 }));      // the free points are not in use: worked out from the hanger (frame-types.js)
const newFields = {
hardware: hw.hardware,
landscapeDropCm: hw.landscapeDropCm,
name, shape,
shortSide: outerW, longSide: outerH,
outerWidthCm: outerW, outerHeightCm: outerH,
imageWidthCm:  !isNaN(imgW) ? imgW : null,
imageHeightCm: !isNaN(imgH) ? imgH : null,
notes,
weightKg: window.WandRail ? WandRail.kg(parseKgInput(document.getElementById('fte-weight')?.value)) : null,
mounts,
mountOffsetPortrait:  mounts[0]?.fromTop  || 0,
};
let typed = [];                                          // the frames that have this type
if (editingTypeId) {
const projIdx = state.frameTypes.findIndex(t => t.id === editingTypeId);
const userMatch = window.WandFrameTypes
? WandFrameTypes.getUserFrameTypes().find(t => t.id === editingTypeId)
: null;
if (projIdx >= 0) {
const merged = WandFrameTypes
? WandFrameTypes.normalize({ ...state.frameTypes[projIdx], ...newFields }, { source: 'project' })
: { ...state.frameTypes[projIdx], ...newFields };
merged.source = 'project';
if (window.WandFrameTypes) WandFrameTypes.enforceShapeConstraints(merged);
state.frameTypes[projIdx] = merged;
if (target === 'user' && window.WandFrameTypes) {
const moved = WandFrameTypes.duplicateFrameTypeToUserLibrary(merged);
for (const f of WandWalls.allFrames(state)) {
if (f.frameTypeId === editingTypeId) f.frameTypeId = moved.id;
}
state.frameTypes.splice(projIdx, 1);
}
typed = WandWalls.allFrames(state).filter(f => f.frameTypeId === editingTypeId || (target === 'user' && f.frameTypeId === merged.id));
} else if (userMatch && window.WandFrameTypes) {
WandFrameTypes.updateUserFrameType(editingTypeId, newFields);
typed = WandWalls.allFrames(state).filter(f => f.frameTypeId === editingTypeId);
}
} else {
if (target === 'user' && window.WandFrameTypes) {
WandFrameTypes.createUserFrameType(newFields);
} else {
const ft = createFrameType({ ...newFields, source: 'project' });
state.frameTypes.push(ft);
}
}
const size = some => { for (const f of some) applyTypeToFrame(f, f.frameTypeId, f.orientation); };
size(typed.filter(f => !state.frames.includes(f)));
_putType(typed.filter(f => state.frames.includes(f)), size, 'Der Rahmentyp ist geändert.');
saveToHistory();
render();
closeTypeEditor();
populateTypeSelects();
updateDrillTable();
};
document.getElementById('btn-type-delete').onclick = () => {
if (!editingTypeId) return;
WandDialogs.confirm('Rahmentyp löschen?\n\n' + _zh('Bilder mit diesem Rahmentyp behalten ihre Grösse.', 'Zugeordnete Rahmen behalten ihre aktuellen Masse.'), { ok: 'Rahmentyp löschen', danger: true }, _deleteEditingType);
};
function _deleteEditingType() {
const inProject = state.frameTypes.some(t => t.id === editingTypeId);
if (inProject) {
for (const f of WandWalls.allFrames(state)) {
if (f.frameTypeId === editingTypeId) f.frameTypeId = null;
}
state.frameTypes = state.frameTypes.filter(t => t.id !== editingTypeId);
saveToHistory();
} else if (window.WandFrameTypes) {
WandFrameTypes.deleteUserFrameType(editingTypeId);
}
closeTypeEditor();
populateTypeSelects();
updateFrameTypeList();
}
function populateTypeSelects() {
const sel = document.getElementById('fe-type');
if (!sel) return;
let opts = '<option value="">' + _zh('Ohne Rahmentyp', '– Kein Typ –') + '</option>';
if (window.WandFrameTypes) {
const grouped = WandFrameTypes.findFrameTypesGroupedBySource(state);
const optFor = (t) => `<option value="${escHtml(t.id)}">${escHtml(t.name)} (${WandUnits.formatDimensions(t.outerWidthCm || t.shortSide, t.outerHeightCm || t.longSide)})</option>`;
if (grouped.project.length) opts += `<optgroup label="${_zh('Dieses Projekt', 'Projekt')}">${grouped.project.map(optFor).join('')}</optgroup>`;
if (grouped.user.length)    opts += `<optgroup label="${_zh('Alle deine Projekte', 'Meine Library')}">${grouped.user.map(optFor).join('')}</optgroup>`;
if (grouped.system.length)  opts += `<optgroup label="${_zh('Übliche Grössen', 'System')}">${grouped.system.map(optFor).join('')}</optgroup>`;
} else {
opts += state.frameTypes.map(t => `<option value="${escHtml(t.id)}">${escHtml(t.name)} (${WandUnits.formatDimensions(t.shortSide, t.longSide)})</option>`).join('');
}
sel.innerHTML = opts;
const f = state.selectedFrameId ? getFrame(state.selectedFrameId) : null;
if (f) sel.value = f.frameTypeId || '';
}
function selectFrame(id) {
if (id && window.getEditMode && getEditMode() === 'zones') setEditMode('frames');
state.selectedGroupId = null;
state.selectedFrameId = id;
state.selectedFrameIds = id ? new Set([id]) : new Set();
updateFrameList();
updateFrameEditor();
renderSelectionActionBar();
render();
}
function selectFrameInsideGroup(frameId) {
state.selectedGroupId = null;
state.selectedFrameId = frameId || null;
state.selectedFrameIds = frameId ? new Set([frameId]) : new Set();
state.selectedGuideId = null;
updateFrameList();
updateFrameEditor();
renderSelectionActionBar();
if (typeof renderSelectionAlignPanel === 'function') renderSelectionAlignPanel();
render();
}
window.selectFrameInsideGroup = selectFrameInsideGroup;
function isDeepSelectedGroupChild() {
if (state.selectedFrameIds.size !== 1) return false;
if (state.selectedGroupId) return false;
if (!state.selectedFrameId) return false;
if (typeof getGroupForFrame !== 'function') return false;
return !!getGroupForFrame(state.selectedFrameId);
}
window.isDeepSelectedGroupChild = isDeepSelectedGroupChild;
function getDeepSelectedGroupChildContext() {
if (!isDeepSelectedGroupChild()) return null;
const f = getFrame(state.selectedFrameId);
const g = getGroupForFrame(state.selectedFrameId);
return (f && g) ? { frame: f, group: g } : null;
}
window.getDeepSelectedGroupChildContext = getDeepSelectedGroupChildContext;
function getDeleteConfirmMessageForSelection(defaultMessage) {
const ctx = getDeepSelectedGroupChildContext();
if (!ctx) return defaultMessage;
const groupName = ctx.group.name || 'Gruppe';
return _zh(`Dieses Bild gehört zur Gruppe „${groupName}“. Trotzdem löschen?`, `Dieser Rahmen ist Teil von „${groupName}“. Rahmen trotzdem löschen? Die Gruppe bleibt bestehen.`);
}
window.getDeleteConfirmMessageForSelection = getDeleteConfirmMessageForSelection;
function toggleFrameSelection(id) {
state.selectedGroupId = null;
if (state.selectedFrameIds.has(id)) {
state.selectedFrameIds.delete(id);
const remaining = [...state.selectedFrameIds];
state.selectedFrameId = remaining.length > 0 ? remaining[remaining.length - 1] : null;
} else {
state.selectedFrameIds.add(id);
state.selectedFrameId = id;
}
updateFrameList();
updateFrameEditor();
renderSelectionActionBar();
render();
}
function updateFrameList() {
const list = document.getElementById('frame-list');
list.innerHTML = state.frames.map(f => {
const ft = f.frameTypeId ? getFrameType(f.frameTypeId) : null;
const orientSymbol = WandIcons.svg(f.orientation === 'landscape' ? 'landscape' : 'portrait', 12);
return `
      <div class="frame-item ${state.selectedFrameIds.has(f.id) ? 'selected' : ''}" onclick="selectFrame(${jsArg(f.id)})">
        <div class="frame-color-dot" style="background:${escHtml(f.color)}"></div>
        <span class="frame-item-name">${escHtml(f.name)}</span>
        <div class="frame-item-meta">
          <span>${WandUnits.formatDimensions(f.width, f.height)}</span>
          <span class="orient-badge">${orientSymbol} ${ft ? escHtml(ft.name) : ''}</span>
        </div>
      </div>`;
}).join('');
const emptyHint = document.getElementById('frame-list-empty');
if (emptyHint) emptyHint.style.display = state.frames.length === 0 ? '' : 'none';
const editHint = document.getElementById('frame-edit-hint');
if (editHint) editHint.style.display = (state.selectedFrameId || state.selectedFrameIds.size > 1) ? 'none' : '';
}
function updateFrameEditor() {
if (window.WandHome) WandHome.update();   // which card the left column shows
const editor = document.getElementById('frame-editor');
const multiInfo = document.getElementById('fe-multi-info');
const editHint = document.getElementById('frame-edit-hint');
const multiContent = document.getElementById('fe-multi-content');
const singleContent = document.getElementById('fe-single-content');
if (state.selectedFrameIds.size > 1) {
editor.style.display = 'block';
if (multiInfo)    multiInfo.style.display    = 'none';   // legacy hint, replaced
if (singleContent) singleContent.style.display = 'none';
if (multiContent)  multiContent.style.display  = '';
if (editHint) editHint.style.display = 'none';
if (typeof renderMultiInspector === 'function') renderMultiInspector();
return;
}
if (multiInfo)    multiInfo.style.display    = 'none';
if (multiContent) multiContent.style.display = 'none';
if (singleContent) singleContent.style.display = '';
const f = state.selectedFrameId ? getFrame(state.selectedFrameId) : null;
if (!f) {
editor.style.display = 'none';
if (editHint) editHint.style.display = '';
return;
}
editor.style.display = 'block';
if (editHint) editHint.style.display = 'none';
document.getElementById('fe-name').value   = f.name;
_showFigure('fe-width', f);
_showFigure('fe-height', f);
if (typeof renderMountEditor === 'function') renderMountEditor(f);
const titleEl = document.getElementById('fe-title');
if (titleEl) {
const cleanName = (f.name || '').trim();
titleEl.textContent = cleanName || _zh('Bild', 'Rahmen');
}
const summaryEl = document.getElementById('fe-summary');
if (summaryEl) {
const orient   = f.orientation === 'landscape' ? 'Quer' : 'Hoch';
const ftSum    = f.frameTypeId ? getFrameType(f.frameTypeId) : null;
const typeName = ftSum ? ftSum.name : _zh('Ohne Rahmentyp', 'Kein Typ');
summaryEl.textContent =
`${WandUnits.formatLength(f.width)} × ${WandUnits.formatLength(f.height)} · ${orient} · ${typeName}`;
}
if (typeof _renderInspectorPillsSingle === 'function') _renderInspectorPillsSingle(f);
if (typeof _renderSingleWarnings        === 'function') _renderSingleWarnings(f);
if (typeof _renderRelationshipChips     === 'function') _renderRelationshipChips(f);
if (typeof _renderDistanceRulesSingle   === 'function') _renderDistanceRulesSingle(f);
const _dupBtn = document.getElementById('btn-duplicate-frame');
if (_dupBtn) {
const _grp = (typeof getGroupForFrame === 'function') ? getGroupForFrame(f.id) : null;
_dupBtn.style.display = _grp ? 'none' : '';
}
_showFigure('fe-x', f);
_showFigure('fe-y', f);
document.getElementById('fe-locked').checked = f.locked;
if (typeof updateFrameWeightField === 'function') updateFrameWeightField(f);
if (typeof updateWorkFields === 'function') updateWorkFields(f);
populateTypeSelects();
document.getElementById('fe-type').value = f.frameTypeId || '';
document.getElementById('fe-orient-portrait').classList.toggle('active', f.orientation !== 'landscape');
document.getElementById('fe-orient-landscape').classList.toggle('active', f.orientation === 'landscape');
const wrap        = document.getElementById('fe-image-preview-wrap');
const label       = document.getElementById('fe-image-upload-label');
const actions     = document.getElementById('fe-image-actions');
const emptyHint   = document.getElementById('fe-image-empty-hint');
const previewUrl  = getFrameImageUrl(f) || f.thumbnailDataUrl;
const setVis      = (el, on) => { if (el) el.style.display = on ? '' : 'none'; };
if (previewUrl) {
document.getElementById('fe-image-preview').src = previewUrl;
setVis(wrap, true);
setVis(actions, true);
setVis(emptyHint, false);
setVis(label, false);
} else if (frameHasImage(f)) {
setVis(wrap, false);
setVis(actions, true);     // Replace/Remove still apply — the binding is real.
setVis(emptyHint, false);
setVis(label, false);
} else {
setVis(wrap, false);
setVis(actions, false);
setVis(emptyHint, true);
setVis(label, true);
}
const nails = getFrameHoles(f), mounts = nails.length ? nails : getFrameMounts(f), hook = nails.length ? WandMounting.hookCm(state) : 0;
const unknown = window.WandNail ? WandNail.unknown(f) : null, high = WandShape.noHoles(f);
const guess = !!unknown && !_asksForNail() && WandNail.kind(f) !== 'rail' && ['unmeasured', 'invalid'].includes(WandHardware.frameStatus(f));
const L = cm => (guess ? '~' : '') + WandUnits.formatLength(cm), n = mounts.length, real = WandMounting.asMeasured(state).wall;
const drillHtml = mounts.map((m, i) => {
const x = f.x + m.x, y = f.y + m.y, cut = window.WandShape ? WandShape.ceilingY(real, x) : 0, name = _zh(n > 1 ? `Loch ${i + 1}` : 'Loch', n > 1 ? `Nagel ${i + 1}` : 'Nagel');
return `<p class="nail-line"><b>${name}:</b> ${L(x)} von links, ${L(state.wall.height - y)} ab Boden</p>
      <p class="nail-more">${L(real.width - x)} von rechts${WandShape.ceilingUnsure(real, x) ? '' : cut > 0.05 ? `, ${L(y - cut)} von der Schräge` : `, ${L(y)} von der Decke`}</p>`;
}).join('') + (hook ? `<p class="nail-more">Bilderhaken ${WandUnits.formatLength(hook)} eingerechnet.</p>` : '') + (WandMounting.widthSaid() ? `<p class="nail-more">${escHtml(WandMounting.widthSaid())}</p>` : '');
document.getElementById('fe-drill-info').innerHTML = (WandExport.hangs(f, state) ? '<p class="nail-line">Hängt schon, kein Loch nötig.</p>' : high && !(unknown && _asksForNail()) ? `<p class="nail-line">${escHtml(high)}</p>` : guess ? `<p class="nail-line">Aufhänger noch nicht gemessen, nur angenommen (~):</p>${drillHtml}` : unknown ? `<p class="nail-line">${unknown}</p>` : drillHtml)
+ (WandExport.noDrill(f, state) ? `<p class="nail-line"><b>${WandExport.noDrillText({ noDrill: true })}</b></p>` : '') + (WandExport.hungElsewhere(f, state) ? `<p class="nail-line"><b>${WandExport.ELSEWHERE}.</b></p>` : '');
}
const _FIGURES = { 'fe-width': 'width', 'fe-height': 'height', 'fe-x': 'x', 'fe-y': 'y' };
function _showFigure(id, f) {
const el = document.getElementById(id), typing = el === document.activeElement && el._wandFor === f.id && el._wandShown && el.value !== el._wandShown.text;
if (typing) return;
WandUnits.setInputValue(el, f[_FIGURES[id]]);
el._wandFor = f.id;
}
function _onFigure(e) {
const el = e.target, key = _FIGURES[el.id], f = getFrame(el._wandFor);
if (!f) return;
WandUnits.sayUnread(el);
const v = WandUnits.getInputValueOr(el, f[key]), ok = Number.isFinite(v) && (v > 0 || key === 'x' || key === 'y');
el._wandShown = null;                                  // written back below, also after Enter with the field still open
if (!ok || v === f[key]) { updateFrameEditor(); return; }
const back = key === 'width' || key === 'height' ? _noteFrames() : null;
f[key] = v;
if (back && _lockedOut(f, back)) return;
const moved = !!back && _backOnWall(f, back.at.get(f.id));
const onto = _ontoNow();
_afterFrameEdit(f, !!back);
if (back && _refusedSize(f, back)) return;
if (back) _saySized(f, moved);
saveToHistory();
const why = back ? '' : Math.abs(f[key] - v) > 0.05 ? (key === 'x' ? _notThatFar(f) : _notThatHigh(f)) : onto();
if (why) sayAfter(why);
}
function bindFrameEditorInputs() {
for (const id of Object.keys(_FIGURES)) document.getElementById(id).addEventListener('change', _onFigure);
['fe-name','fe-locked'].forEach(id => {
document.getElementById(id).addEventListener('input', onFrameEditorChange);
document.getElementById(id).addEventListener('change', saveToHistory); // fires on blur/enter
});
document.getElementById('fe-type').addEventListener('change', () => {
const f = state.selectedFrameId ? getFrame(state.selectedFrameId) : null;
if (!f) return;
const back = _noteFrames();
applyTypeToFrame(f, document.getElementById('fe-type').value || null, f.orientation);
if (_lockedOut(f, back)) return;
const moved = _backOnWall(f, back.at.get(f.id));       // as for several (_putType, FR-4)
applyAndCommit();                                      // nobody is held at the place: the picture itself may give way, too
if (_refusedSize(f, back)) return;                     // as a turned picture (setOrientation)
_saySized(f, moved);
saveToHistory();
refreshAll();
});
document.getElementById('fe-orient-portrait').addEventListener('click', () => setOrientation('portrait'));
document.getElementById('fe-orient-landscape').addEventListener('click', () => setOrientation('landscape'));
const fileInput = document.getElementById('fe-image-file');
document.getElementById('fe-image-upload-label').addEventListener('click', () => { if (WandPlan.allow('images')) fileInput.click(); });
const readIn = async (e) => {
const f = state.selectedFrameId ? getFrame(state.selectedFrameId) : null;
if (!f || !e.target.files[0] || !WandPlan.allow('images')) return;
const file = e.target.files[0], plan = WandProjects._opened;
const moved = () => { if (WandProjects._opened === plan) return false; showFailure(_zh('Projekt gewechselt. Das Bild wurde nicht eingesetzt.', 'Das Bild wurde nicht eingesetzt, weil inzwischen ein anderes Projekt geöffnet wurde.')); return true; };
e.target.value = ''; // reset so same file can be re-uploaded
const store = !!window.WandLocalImages && await WandLocalImages.initImageStore().then(() => true, () => false);
if (moved()) return;
if (window.WandImagePool && store) {
try {
const asset = await WandImagePool.addImageFromFile(file, {
onError: (m) => showFailure(m),
onWarn:  (m) => console.warn('[Upload]', m),
});
if (moved()) return;
if (asset) {
WandImagePool.applyAssetToFrame(asset.id, f.id, { commitHistory: false });
saveToHistory();
render(); updateFrameEditor();
if (window.WandImagePool) WandImagePool.renderStrip();
}
return;
} catch (err) {
console.warn('[Upload] image pool path failed, falling back:', err);
}
}
if (window.WandLocalImages) {
try {
const projectId = (state.project && state.project.currentProjectId) || '_unsaved';
const meta = await WandLocalImages.saveImageFile(projectId, file);
await WandLocalImages.getImageObjectUrl(meta.id);
const blob = await WandLocalImages.getImageBlob(meta.id);
const thumb = blob ? await WandLocalImages.generateThumbnailFromBlob(blob) : null;
f.imageAssetId     = null;
f.imageId          = meta.id;
f.thumbnailDataUrl = thumb;
f.imageDataUrl     = null;
delete f.crop;                             // another photo: seen as it comes
saveToHistory();
render(); updateFrameEditor();
return;
} catch (err) {
console.warn('[Upload] IndexedDB save failed, falling back to base64:', err);
}
}
const reader = new FileReader();
reader.onload = (ev) => {
f.imageDataUrl     = ev.target.result;
f.imageAssetId     = null;                 // the picture before: it would be asked for first (getFrameImageUrl)
f.imageId          = null;
f.thumbnailDataUrl = null;
delete f.crop;
saveToHistory();
render(); updateFrameEditor();
};
reader.readAsDataURL(file);
};
fileInput.addEventListener('change', e => { WandAutosave.hold(1); readIn(e).finally(() => WandAutosave.hold(-1)); });
function _removeImageFromCurrentFrame() {
const f = state.selectedFrameId ? getFrame(state.selectedFrameId) : null;
if (!f) return;
const removedImageId = f.imageId, inPool = !!(window.WandImagePool && (WandImagePool.getAsset(f.imageAssetId) || WandImagePool.getAssetByImageId(f.imageId)));
f.imageDataUrl     = null;
f.imageId          = null;
f.imageAssetId     = null;
f.thumbnailDataUrl = null;
delete f.crop;
if (removedImageId && window.WandLocalImages) {
const stillUsed = state.frames.some(fr =>
fr.imageId === removedImageId ||
(fr.imageAssetId && window.WandImagePool &&
WandImagePool.getAsset(fr.imageAssetId)?.imageId === removedImageId));
if (!stillUsed) WandLocalImages.revokeImageObjectUrl(removedImageId);
}
saveToHistory();
render(); updateFrameEditor();
if (window.WandImagePool) {
WandImagePool.renderStrip();
if (window.WandHome && WandHome.on()) WandImagePool.showUndoToast(inPool ? 'Der Rahmen ist leer. Das Bild bleibt in deinen Bildern.' : 'Der Rahmen ist leer.', () => undo(), 7000);
else WandImagePool._toast && WandImagePool._toast('Bild aus Rahmen entfernt.');
}
}
document.getElementById('fe-image-clear').addEventListener('click', _removeImageFromCurrentFrame);
const removeBtn = document.getElementById('fe-image-remove');
if (removeBtn) removeBtn.addEventListener('click', _removeImageFromCurrentFrame);
const replaceBtn = document.getElementById('fe-image-replace');
if (replaceBtn) replaceBtn.addEventListener('click', () => {
document.getElementById('fe-image-upload-label')?.click();
});
}
function setOrientation(orient) {
const f = state.selectedFrameId ? getFrame(state.selectedFrameId) : null;
if (!f || f.orientation === orient) return;
const back = _noteFrames();
let again = false;
if (f.frameTypeId) {
const own = _frameMountsAreCustom(f) && { mounts: f.mounts, mountOffset: f.mountOffset, hardware: f.hardware }, w0 = f.width;
applyTypeToFrame(f, f.frameTypeId, orient);
if (own) { Object.assign(f, own); again = WandHardware.turned(f, w0); }
} else {
f.orientation = orient;
[f.width, f.height] = [f.height, f.width];
again = WandHardware.turned(f, f.height);      // job 21: the hanger was measured from another edge
}
if (_lockedOut(f, back)) return;
const moved = _backOnWall(f, back.at.get(f.id));
if (f.staircaseLineLocked && isStaircaseWall()) enforceStaircaseLineLock(f);
applyAndCommit([f.id]);
if (_refusedSize(f, back)) return;
_saySized(f, moved, again && WandHardware.TURNED);
saveToHistory();
refreshAll();
_flyBack(back.at);
}
function onFrameEditorChange() {
const f = state.selectedFrameId ? getFrame(state.selectedFrameId) : null;
if (!f) return;
f.name        = document.getElementById('fe-name').value;
f.locked      = document.getElementById('fe-locked').checked;
_afterFrameEdit(f);
}
function _afterFrameEdit(f, over = true) {
if (f.staircaseLineLocked && !f.locked) enforceStaircaseLineLock(f);
applyAndCommit([f.id], over, true); render(); updateFrameList(); updateFrameEditor();      // its rules hold it, and that is said
updateConstraintList(); updateDrillTable(); updateViolations(); renderSelectionActionBar();
}
document.getElementById('btn-add-frame').onclick = () => {
if (!WandPlan.allowFrames(1)) return;
const f = createFrame({ x: 20, y: 20 });
state.frames.push(f);
selectFrame(f.id);
saveToHistory();
refreshAll();
};
function deleteSelectedFrames(confirmMessage) {
const ids = new Set(state.selectedFrameIds);
if (ids.size === 0 && state.selectedFrameId) ids.add(state.selectedFrameId);
if (ids.size === 0) return;
const defaultLabel = ids.size === 1 ? 'Bild löschen?' : `${ids.size} Bilder löschen?`;
const label = (typeof confirmMessage === 'string' && confirmMessage)        // the button passes its click event
|| (typeof getDeleteConfirmMessageForSelection === 'function'
? getDeleteConfirmMessageForSelection(defaultLabel)
: defaultLabel);
const home = !!(window.WandHome && WandHome.on()), gone = ids.size === 1 ? (getFrame([...ids][0]) || {}).name : null;
if (home) _deleteFrames(ids, home, gone);
else WandDialogs.confirm(label, { ok: ids.size === 1 ? 'Bild löschen' : `${ids.size} Bilder löschen`, danger: true }, () => _deleteFrames(ids, home, gone));
}
function _deleteFrames(ids, home, gone) {
if (state.drag) cancelFrameDrag();                                    // Delete pressed while it is pulled: the pull is over, no picture may stay in the hand
const affectedRules = state.constraints.filter(c =>
isDistanceRule(c) && (ids.has(c.frameA) || ids.has(c.frameB))
);
state.frames = state.frames.filter(f => !ids.has(f.id));
state.constraints = state.constraints.filter(c => !WandRules.referencesAny(c, ids));
if (state.guideLocks) state.guideLocks = state.guideLocks.filter(l => !ids.has(l.frameId));
cleanupInvalidGroups();
if (state.selectedGroupId && !getGroupById(state.selectedGroupId)) state.selectedGroupId = null;
state.selectedFrameId = null; state.selectedFrameIds = new Set();
applyAndCommit();
saveToHistory();
render(); updateFrameList(); updateFrameEditor(); updateConstraintList();
updateDrillTable(); updateViolations(); renderSelectionActionBar();
if (home) {
WandImagePool.showUndoToast(gone ? `„${gone}“ ist gelöscht.` : ids.size === 1 ? 'Das Bild ist gelöscht.' : `${ids.size} Bilder sind gelöscht.`, () => undo(), 7000);
} else if (affectedRules.length > 0) {
showRuleToast('Betroffene Abstand-Regeln wurden entfernt.');
}
}
document.getElementById('btn-delete-frame').onclick = deleteSelectedFrames;
const _btnDup = document.getElementById('btn-duplicate-frame');
if (_btnDup) _btnDup.onclick = () => {
if (typeof duplicateSelectedFrames === 'function') duplicateSelectedFrames();
};
function _selectedFramesArray() {
const ids = state.selectedFrameIds || new Set();
const out = [];
for (const id of ids) {
const f = getFrame(id);
if (f) out.push(f);
}
return out;
}
function _selectionBoundsCm(frames) {
if (!frames.length) return null;
let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
for (const f of frames) {
if (f.x < minX) minX = f.x;
if (f.y < minY) minY = f.y;
if (f.x + f.width  > maxX) maxX = f.x + f.width;
if (f.y + f.height > maxY) maxY = f.y + f.height;
}
return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}
function _multiSharedValue(frames, key) {
if (!frames.length) return null;
const v = frames[0][key];
for (let i = 1; i < frames.length; i++) {
if (frames[i][key] !== v) return null;
}
return v;
}
function _multiSharedNumber(frames, key, tol) {
if (!frames.length) return null;
const epsilon = (typeof tol === 'number' && tol > 0) ? tol : 0.01;
const v0 = frames[0][key];
if (typeof v0 !== 'number' || !isFinite(v0)) return null;
for (let i = 1; i < frames.length; i++) {
const v = frames[i][key];
if (typeof v !== 'number' || !isFinite(v)) return null;
if (Math.abs(v - v0) > epsilon) return null;
}
return v0;
}
function _wandPill(text, variant) {
const cls = 'inspector-pill' + (variant ? ' ' + variant : '');
return `<span class="${cls}">${escHtml(text)}</span>`;
}
function _renderInspectorPillsSingle(f) {
const pillsEl = document.getElementById('fe-pills');
if (!pillsEl) return;
const pills = [];
pills.push(frameHasImage(f) ? _wandPill('Bild vorhanden', 'pill-info')
: _wandPill('Kein Bild'));
if (f.locked) pills.push(_wandPill('Gesperrt', 'pill-locked'));
if (typeof getGroupForFrame === 'function') {
const g = getGroupForFrame(f.id);
if (g) pills.push(_wandPill('In Gruppe', 'pill-info'));
}
if (typeof getDistanceRulesForFrame === 'function') {
const rules = getDistanceRulesForFrame(f.id);
if (rules && rules.length > 0) pills.push(_wandPill(_zh('Fester Abstand', 'Abstand fixiert'), 'pill-info'));
}
let hasWarn = false;
if (f.x < 0 || f.y < 0 ||
f.x + f.width  > state.wall.width ||
f.y + f.height > state.wall.height) hasWarn = true;
if (typeof isStaircaseWall === 'function' && isStaircaseWall() &&
typeof getFrameStaircaseViolation === 'function' &&
getFrameStaircaseViolation(f)) hasWarn = true;
if (hasWarn) pills.push(_wandPill('Warnung', 'pill-warn'));
pillsEl.innerHTML = pills.join('');
pillsEl.style.display = pills.length ? '' : 'none';
}
function _renderInspectorPillsMulti(frames) {
const pillsEl = document.getElementById('fe-pills');
if (!pillsEl) return;
const n = frames.length;
const withImg  = frames.filter(f => frameHasImage(f)).length;
const lockedN  = frames.filter(f => f.locked).length;
const lockText = lockedN === 0 ? 'Keine'
: lockedN === n ? 'Alle'
: `${lockedN} von ${n}`;
const sharedType = _multiSharedValue(frames, 'frameTypeId');
let groupText = null;
if (typeof getGroupForFrame === 'function') {
const groupIds = frames.map(f => (getGroupForFrame(f.id) || {}).id || null);
const allSame = groupIds[0] != null && groupIds.every(id => id === groupIds[0]);
const someGroup = groupIds.some(id => id != null);
if (allSame && groupIds[0]) {
const g = (typeof getGroupById === 'function') ? getGroupById(groupIds[0]) : null;
groupText = g ? g.name : 'Gruppe';
} else if (someGroup) {
groupText = 'Gemischt';
}
}
const pills = [
...(WandWords.home ? [] : [_wandPill(`${n} Rahmen`, 'pill-info')]),      // Zuhause: the title says it
_wandPill(_zh(`Mit Bild: ${withImg} · Leer: ${n - withImg}`, `${withImg} mit Bild · ${n - withImg} leer`)),
_wandPill(`Gesperrt: ${lockText}`, lockedN > 0 ? 'pill-locked' : ''),
];
if (sharedType === null) pills.push(_wandPill(_zh('Kein Typ für alle', 'Typ: Gemischt')));
if (groupText)           pills.push(_wandPill('Gruppe: ' + groupText, 'pill-info'));
pillsEl.innerHTML = pills.join('');
pillsEl.style.display = '';
}
function _renderRelationshipChips(f) {
const el = document.getElementById('fe-relationships');
if (!el) return;
const chips = [];
if (typeof getGroupForFrame === 'function') {
const g = getGroupForFrame(f.id);
if (g) {
const safeName = escHtml(g.name || 'Gruppe');
const action = (typeof selectGroup === 'function')
? `<button type="button" class="inspector-chip-action" data-relation="select-group" data-group-id="${escHtml(g.id)}" title="${_zh('Alle Bilder dieser Gruppe auswählen', 'Alle Rahmen dieser Gruppe auswählen')}">Gruppe auswählen</button>`
: '';
chips.push(`<div class="inspector-chip inspector-chip-info"><span>Teil von ${safeName}</span>${action}</div>`);
chips.push(`<div class="inspector-chip-hint">${_zh('Gewählt ist nur dieses Bild.', 'Änderungen betreffen nur diesen Rahmen.')}</div>`);
}
}
if (typeof getDistanceClusterForFrame === 'function' && frameHasDistanceRule(f.id)) {
const cluster = getDistanceClusterForFrame(f.id);
if (cluster.length >= 2) {
const canGroup = typeof getGroupForFrame === 'function' && cluster.every(id => !getGroupForFrame(id));
chips.push(`<div class="inspector-chip inspector-chip-cluster"><span>${_zh('Fester Abstand', 'Abstands-Verbund')} · ${cluster.length} Bilder</span>` +
`<button type="button" class="inspector-chip-action" data-relation="select-cluster" title="Alle verbundenen Bilder auswählen">Alle auswählen</button>` +
(canGroup ? `<button type="button" class="inspector-chip-action" data-relation="cluster-to-group" title="${_zh('Diese Bilder zu einer Gruppe machen', 'Den Verbund als benannte Gruppe speichern')}">${_zh('Gruppe erstellen', 'Als Gruppe speichern')}</button>` : '') +
`</div>`);
chips.push(`<div class="inspector-chip-hint">${_zh('Diese Bilder halten ihren Abstand.', 'Bewegt sich als ein Block mit den verbundenen Bildern.')}</div>`);
}
}
if (f.imageAssetId) {
chips.push(`<div class="inspector-chip"><span>${WandWords.say('Bild aus Bildpool')}</span></div>`);
}
if (f.locked) {
chips.push(`<div class="inspector-chip inspector-chip-locked"><span>Gesperrt</span></div>`);
}
el.innerHTML = chips.join('');
el.style.display = chips.length ? '' : 'none';
}
function _onlyMeasured(f, own) {
const real = WandMounting.asMeasured(state), out = { warnings: [], zones: [] };
if (real.wall === state.wall) return out;
const zones = WandZones.list(real), tol = WandChecks.getToleranceCm(state), soft = WandChecks.onlyWarns(), of = h => zones.find(z => z.id === h.zoneId), only = h => h.measured && !h.also, say = (severity, text) => out.warnings.push({ severity, text, width: true });
const { frameHits, drillHits } = WandZones.findIssues({ zones, frames: [own], wall: real.wall }, tol), hangs = q => !!(window.WandExport && WandExport.hangs && WandExport.hangs(q, state)), up = WandChecks.hungOver([f], zones, hangs, tol), past = WandChecks.outside([f], real.wall, ['slope'], tol).filter(only);      // above the slope: the card has that with its button
if (past.length) say(hangs(f) ? 'warning' : 'error', hangs(f) ? WandChecks.hungOutsideText(past.map(h => ({ ...h, unknown: WandMounting.placeUnknown(f) }))) : WandChecks.outsideText(past));
for (const text of WandChecks.hungOverTexts(up.filter(u => u.measured), () => 'Das Bild')) say('warning', text);
if (soft) for (const n of WandChecks.nearFurniture([f], zones, tol)) if (n.measured && !WandChecks.nearFurniture([f], [WandZones.inPlan(n.z)], tol).length) say('warning', `${n.maybe ? 'Vielleicht zu' : 'Zu'} nah an „${n.z.label}“.${WandShape.widthWhy(n)}`);
for (const h of frameHits.filter(only)) if (!up.some(u => u.z.id === h.zoneId) && (!soft || of(h).kind !== 'furniture')) say('error', `${WandZones.kindOf(of(h)).reach ? `Das Bild verdeckt ${h.maybe ? 'vielleicht ' : ''}„${of(h).label}“.` : `${h.maybe ? 'Vielleicht zu' : 'Zu'} nah an „${of(h).label}“.`}${WandShape.widthWhy(h)}`);
for (const h of WandChecks.nearRim([f], zones, hangs, () => 'Das Bild', tol)) if (!WandZones.across(f, WandZones.inPlan(h.z), tol)) out.warnings.push({ severity: 'warning', text: h.text });      // across it in the plan: said below. No way to the width: the height is to be measured
for (const h of drillHits.filter(only)) say('error', `${_zh('Das Loch', 'Das Bohrloch')} liegt ${WandZones.holeAt(h.at, of(h).label)}.${WandShape.widthWhy(h)}`);
out.zones = [...drillHits, ...frameHits].filter(only).map(h => h.zoneId);
return out;
}
function _renderSingleWarnings(f) {
const el = document.getElementById('fe-warnings');
if (!el) return;
const warnings = [];
const w = state.wall;
if (f.x < 0 || f.y < 0 || f.x + f.width > w.width || f.y + f.height > w.height) {
warnings.push({
severity: 'error',
text: _zh('Das Bild ragt über den Rand der Wand.', 'Rahmen liegt teilweise ausserhalb der Wand.'),
});
}
if (WandChecks.onlyWarns()) for (const text of WandChecks.overlapTexts(WandChecks.overlapPairs(state.frames, [f.id]))) warnings.push({ severity: 'warning', text });
if (typeof isStaircaseWall === 'function' && isStaircaseWall() &&
typeof getFrameStaircaseViolation === 'function' && !(window.WandHome && WandHome.on())) {      // Zuhause: the card says it with its reason (home-card.js)
const v = getFrameStaircaseViolation(f);
if (v) warnings.push({
severity: v.severity === 'error' ? 'error' : 'warning',
text: v.severity === 'error'
? 'Rahmen ragt in die Treppenzone.'
: 'Rahmen liegt zu nah an der Treppenlinie.',
});
}
if (window.WandShape && !(window.WandHome && WandHome.on()) && WandShape.over(f).cm) warnings.push({ severity: 'error', text: 'Rahmen ragt über die Schräge.' });
const blockedAt = new Set(), cableAt = new Set(), [own] = window.WandZones ? WandZones.framesForCheck([{ ...f, name: 'diesem Bild' }]) : [];
if (own) { const byWidth = _onlyMeasured(f, own); warnings.push(...byWidth.warnings); for (const id of byWidth.zones) blockedAt.add(id); }
if (own && WandZones.list(state).length) {
const { frameHits, drillHits, cableHits } = WandZones.findIssues({ zones: WandZones.list(state), frames: [own], wall: state.wall }, WandChecks.getToleranceCm(state));
const label = h => WandZones.list(state).find(z => z.id === h.zoneId).label;
const covers = h => WandZones.kindOf(WandZones.list(state).find(z => z.id === h.zoneId)).reach;
const soft = WandChecks.onlyWarns(), near = soft ? WandChecks.nearFurniture([f], WandZones.list(state), WandChecks.getToleranceCm(state)) : [];
const up = WandChecks.hungOver([f], WandZones.list(state), q => !!(window.WandExport && WandExport.hangs && WandExport.hangs(q, state)), WandChecks.getToleranceCm(state));
for (const text of WandChecks.hungOverTexts(up, () => 'Das Bild')) warnings.push({ severity: 'warning', text });
for (const n of near) warnings.push({ severity: 'warning', text: `Zu nah an „${n.z.label}“.` });
for (const h of frameHits) if (!up.some(u => u.z.id === h.zoneId) && (!soft || WandZones.list(state).find(z => z.id === h.zoneId).kind !== 'furniture')) warnings.push({ severity: 'error', text: covers(h) ? `Das Bild verdeckt „${label(h)}“.` : `Zu nah an „${label(h)}“.` });
for (const h of drillHits) warnings.push({ severity: 'error', text: `${_zh('Das Loch', 'Das Bohrloch')} liegt ${WandZones.holeAt(h.at, label(h))}.` });
for (const h of cableHits) warnings.push({ severity: 'warning', text: _zh(`Am Loch kann die Leitung zu „${label(h)}“ liegen. Prüf vorher mit einem Ortungsgerät.`, `Am Bohrloch könnte die Leitung zu „${label(h)}“ liegen. Vor dem Bohren mit einem Ortungsgerät prüfen.`) });
for (const h of [...drillHits, ...frameHits]) blockedAt.add(h.zoneId);
for (const h of cableHits) cableAt.add(h.zoneId);
}
if (window.WandSafety) {
for (const s of WandSafety.check(state, [f], false).findings) {
if (s.slope) continue;                               // the picture itself is said to stick out
if (s.flue) { warnings.push({ severity: 'warning', width: !!s.measured && !s.also, text: WandSafety.said([s])[0] }); continue; }      // the flue above a fireplace: its own words, no detector
if (s.zoneId && !s.wallId && (cableAt.has(s.zoneId) || (s.level === 'danger' && blockedAt.has(s.zoneId)))) continue;
warnings.push({ severity: 'warning', width: !!s.measured && !s.also, text: `${WandSafety.said([s])[0]} Vor dem Bohren mit einem Ortungsgerät prüfen.` });
}
}
const toWidth = window.WandHome && WandHome.on() && WandMounting.otherWidth(state) != null && warnings.some(q => q.width);      // the way to the width (home-card.js)
const html = warnings.filter((w, i) => warnings.findIndex(q => q.text === w.text) === i).map(w => {      // two things of one name: one sentence
const cls = 'inspector-warning-chip' + (w.severity === 'error' ? ' warn-error' : '');
return `<div class="${cls}">${escHtml(w.text)}</div>`;
}).join('') + (toWidth ? '<button type="button" class="btn btn-secondary fe-to-width" data-ask-width>Breite wählen</button>' : '');
if (el._html !== html) el.innerHTML = el._html = html;                      // read aloud in Zuhause: only when it says something else
el.style.display = warnings.length ? '' : 'none';
}
function _renderMultiGroupStatus(frames) {
const el = document.getElementById('fe-m-group-status');
if (!el) return;
if (typeof getGroupForFrame !== 'function') { el.style.display = 'none'; return; }
const groupIds = frames.map(f => (getGroupForFrame(f.id) || {}).id || null);
const allSame = groupIds.length >= 2 && groupIds[0] != null
&& groupIds.every(id => id === groupIds[0]);
const someGroup = groupIds.some(id => id != null);
if (allSame) {
const g = (typeof getGroupById === 'function') ? getGroupById(groupIds[0]) : null;
el.innerHTML = `<span>${WandWords.home ? (g ? `Schon in der Gruppe „${escHtml(g.name)}“.` : 'Schon in einer Gruppe.') : `Auswahl ist bereits ${escHtml(g ? g.name : 'Gruppe')}`}</span>`;
el.style.display = '';
return;
}
if (someGroup) {
el.innerHTML = `<span>Mehrere Gruppen</span>`;
el.style.display = '';
return;
}
el.style.display = 'none';
}
(function bindMixedValueHint() {
const root = document.getElementById('fe-multi-content');
if (!root || root._wandMixedHintBound) return;
root._wandMixedHintBound = true;
const hint = document.getElementById('fe-m-mixed-hint');
const showHint = (yes) => { if (hint) hint.style.display = yes ? '' : 'none'; };
const handler = (e) => {
const t = e.target;
if (!t || (t.id !== 'fe-m-width' && t.id !== 'fe-m-height')) return;
if (e.type === 'focus') {
const isMixed = (t.value === '' && t.placeholder === 'Gemischt');
showHint(isMixed);
} else if (e.type === 'blur') {
showHint(false);
}
};
root.addEventListener('focus', handler, true);
root.addEventListener('blur',  handler, true);
})();
(function bindRelationshipChips() {
const root = document.getElementById('fe-relationships');
if (!root || root._wandBound) return;
root._wandBound = true;
root.addEventListener('click', (e) => {
const btn = e.target.closest('.inspector-chip-action');
if (!btn) return;
const action = btn.dataset.relation;
if (action === 'select-group') {
const gid = btn.dataset.groupId;
if (gid && typeof selectGroup === 'function') selectGroup(gid);
} else if (action === 'select-cluster') {
if (typeof selectEntireDistanceCluster === 'function') selectEntireDistanceCluster();
} else if (action === 'cluster-to-group') {
if (typeof saveDistanceClusterAsGroup === 'function') saveDistanceClusterAsGroup();
} else if (action === 'release-distance') {
const cid = btn.dataset.constraintId;
if (cid && typeof deleteConstraint === 'function') deleteConstraint(cid);
}
});
})();
function _wandDistanceDirectionLabel(rule) {
if (!rule) return '';
if (rule.type === 'GAP_H') return _zh('Waagrecht', 'Horizontal');
if (rule.type === 'GAP_V') return _zh('Senkrecht', 'Vertikal');
return '';
}
function _wandDistanceValueLabel(rule) {
if (!rule || rule.value == null) return '';
if (window.WandUnits && typeof WandUnits.formatLength === 'function') {
return WandUnits.formatLength(rule.value);
}
return `${rule.value} cm`;
}
function _renderDistanceRulesSingle(f) {
const sec  = document.getElementById('fe-distance-rules-section');
const list = document.getElementById('fe-distance-rules-list');
if (!sec || !list) return;
if (!f || typeof getDistanceRulesForFrame !== 'function') {
sec.style.display = 'none'; list.innerHTML = ''; return;
}
const rules = getDistanceRulesForFrame(f.id) || [];
if (rules.length === 0) {
sec.style.display = 'none'; list.innerHTML = ''; return;
}
sec.style.display = '';
list.innerHTML = rules.map(rule => {
const otherId = (rule.frameA === f.id) ? rule.frameB : rule.frameA;
const other   = otherId ? getFrame(otherId) : null;
const otherName = other ? escHtml(other.name || _zh('Bild', 'Rahmen')) : _zh('Anderes Bild', 'Anderer Rahmen');
const dir = _wandDistanceDirectionLabel(rule);
const val = _wandDistanceValueLabel(rule);
return `
      <div class="distance-rule-row">
        <div class="distance-rule-row-body">
          <div class="distance-rule-row-title">Zu ${otherName}</div>
          <div class="distance-rule-row-meta">${dir}${val ? ' · ' + val : ''}</div>
        </div>
        <button type="button" class="btn btn-tiny btn-secondary inspector-tiny-btn distance-rule-row-action"
                data-distance-action="release"
                data-constraint-id="${escHtml(rule.id)}"
                title="${_zh('Die Bilder bleiben, wo sie sind.', 'Diesen Abstand lösen. Die Rahmen bleiben an Ort und Stelle.')}">Abstand lösen</button>
      </div>`;
}).join('');
}
function _renderDistanceRulesMulti(frames) {
const sec     = document.getElementById('fe-m-distance-rules-section');
const list    = document.getElementById('fe-m-distance-rules-list');
const warnEl  = document.getElementById('fe-m-distance-rules-warning');
const clusBtn = document.getElementById('fe-m-distance-rules-cluster-btn');
if (!sec || !list) return;
if (!frames || frames.length < 2 || typeof getDistanceRules !== 'function') {
sec.style.display = 'none'; list.innerHTML = '';
if (warnEl)  { warnEl.style.display  = 'none'; warnEl.textContent = ''; }
if (clusBtn) clusBtn.style.display = 'none';
return;
}
const selIds = new Set(frames.map(f => f.id));
const all = getDistanceRules() || [];
const involved = all.filter(c => selIds.has(c.frameA) || selIds.has(c.frameB));
if (involved.length === 0) {
sec.style.display = 'none'; list.innerHTML = '';
if (warnEl)  { warnEl.style.display  = 'none'; warnEl.textContent = ''; }
if (clusBtn) clusBtn.style.display = 'none';
return;
}
const internal = [];
const boundary = [];
for (const c of involved) {
if (selIds.has(c.frameA) && selIds.has(c.frameB)) internal.push(c);
else boundary.push(c);
}
sec.style.display = '';
const rowFor = (rule, opts = {}) => {
const a = getFrame(rule.frameA);
const b = rule.frameB ? getFrame(rule.frameB) : null;
const aName = a ? escHtml(a.name || _zh('Bild', 'Rahmen')) : '?';
const bName = b ? escHtml(b.name || _zh('Bild', 'Rahmen')) : '?';
const dir = _wandDistanceDirectionLabel(rule);
const val = _wandDistanceValueLabel(rule);
const tag = opts.boundary ? '<span class="distance-rule-row-tag" title="Abstand zu einem Bild ausserhalb der Auswahl">nach aussen</span>' : '';
return `
      <div class="distance-rule-row${opts.boundary ? ' distance-rule-row-boundary' : ''}">
        <div class="distance-rule-row-body">
          <div class="distance-rule-row-title">${aName} ${WandIcons.svg('fixed', 13)} ${bName}${tag}</div>
          <div class="distance-rule-row-meta">${dir}${val ? ' · ' + val : ''}</div>
        </div>
        <button type="button" class="btn btn-tiny btn-secondary inspector-tiny-btn distance-rule-row-action"
                data-distance-action="release"
                data-constraint-id="${escHtml(rule.id)}"
                title="${_zh('Die Bilder bleiben, wo sie sind.', 'Diesen Abstand lösen. Die Rahmen bleiben an Ort und Stelle.')}">Abstand lösen</button>
      </div>`;
};
let html = '';
if (internal.length) html += internal.map(r => rowFor(r)).join('');
if (boundary.length) html += boundary.map(r => rowFor(r, { boundary: true })).join('');
list.innerHTML = html;
if (warnEl) {
if (boundary.length) {
warnEl.textContent = _zh('Die Auswahl hält Abstand zu nicht Gewähltem.', 'Die Auswahl ist mit Rahmen ausserhalb der Auswahl verbunden.');
warnEl.style.display = '';
} else {
warnEl.textContent = ''; warnEl.style.display = 'none';
}
}
if (clusBtn) {
const helperExists = (typeof selectEntireDistanceCluster === 'function');
clusBtn.style.display = (boundary.length && helperExists) ? '' : 'none';
}
}
(function bindDistanceRulesSections() {
const handle = (root) => {
if (!root || root._wandDistanceBound) return;
root._wandDistanceBound = true;
root.addEventListener('click', (e) => {
const btn = e.target.closest('[data-distance-action="release"]');
if (!btn) return;
const cid = btn.dataset.constraintId;
if (cid && typeof deleteConstraint === 'function') deleteConstraint(cid);
});
};
handle(document.getElementById('fe-distance-rules-section'));
handle(document.getElementById('fe-m-distance-rules-section'));
const clusBtn = document.getElementById('fe-m-distance-rules-cluster-btn');
if (clusBtn && !clusBtn._wandDistanceBound) {
clusBtn._wandDistanceBound = true;
clusBtn.addEventListener('click', () => {
if (typeof selectEntireDistanceCluster === 'function') selectEntireDistanceCluster();
});
}
})();
const _LSK_INSPECTOR_COLLAPSED =
(window.WandConstants && WandConstants.LS_KEYS && WandConstants.LS_KEYS.UI_INSPECTOR_COLLAPSED) ||
'wandkomposition.ui.inspectorCollapsed';
function _loadInspectorCollapsedSet() {
try {
const raw = localStorage.getItem(_LSK_INSPECTOR_COLLAPSED);
if (!raw) return new Set();
const arr = JSON.parse(raw);
return new Set(Array.isArray(arr) ? arr : []);
} catch (e) { return new Set(); }
}
function _saveInspectorCollapsedSet(set) {
try {
localStorage.setItem(_LSK_INSPECTOR_COLLAPSED, JSON.stringify([...set]));
} catch (e) { /* storage full / disabled — drop silently */ }
}
function _applyInspectorCollapsedState() {
const lsRaw = localStorage.getItem(_LSK_INSPECTOR_COLLAPSED);
const firstLoad = (lsRaw === null);
const collapsed = _loadInspectorCollapsedSet();
document.querySelectorAll('#frame-editor .inspector-section[data-section-key]').forEach(sec => {
const key = sec.dataset.sectionKey;
let isCollapsed = collapsed.has(key);
if (!isCollapsed && firstLoad && sec.dataset.defaultCollapsed === 'true') {
isCollapsed = true;
}
sec.classList.toggle('collapsed', isCollapsed);
const btn = sec.querySelector(':scope > .inspector-section-heading > .inspector-section-toggle');
if (btn) btn.setAttribute('aria-expanded', isCollapsed ? 'false' : 'true');
});
}
(function bindInspectorSectionToggles() {
const root = document.getElementById('frame-editor');
if (!root || root._wandToggleBound) return;
root._wandToggleBound = true;
root.addEventListener('click', (e) => {
const btn = e.target.closest('.inspector-section-toggle');
if (!btn) return;
const sec = btn.closest('.inspector-section[data-section-key]');
if (!sec) return;
const key = sec.dataset.sectionKey;
const collapsed = _loadInspectorCollapsedSet();
const willCollapse = !sec.classList.contains('collapsed');
sec.classList.toggle('collapsed', willCollapse);
btn.setAttribute('aria-expanded', willCollapse ? 'false' : 'true');
if (willCollapse) collapsed.add(key); else collapsed.delete(key);
_saveInspectorCollapsedSet(collapsed);
});
_applyInspectorCollapsedState();
})();
const _IS_MAC_LIKE = /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent || '');
const _MOD_LABEL   = _IS_MAC_LIKE ? '⌘' : 'Ctrl';
function _setTitleWithShortcut(elId, baseTitle, chord) {
const el = document.getElementById(elId);
if (!el) return;
el.title = chord ? `${baseTitle} (${chord})` : baseTitle;
}
(function applyInspectorTooltips() {
_setTitleWithShortcut('btn-duplicate-frame', _zh('Kopie', 'Rahmen duplizieren'), _MOD_LABEL + 'D');
_setTitleWithShortcut('btn-delete-frame',    _zh('Löschen', 'Rahmen löschen. Bilder im Bildpool bleiben erhalten.'),
_IS_MAC_LIKE ? '⌫' : 'Entf');
_setTitleWithShortcut('fe-m-group',          'Gruppe aus Auswahl erstellen', _MOD_LABEL + 'G');
_setTitleWithShortcut('fe-m-duplicate',      _zh('Kopie', 'Rahmen duplizieren'), _MOD_LABEL + 'D');
_setTitleWithShortcut('fe-m-delete',         _zh('Löschen', 'Rahmen löschen. Bilder im Bildpool bleiben erhalten.'),
_IS_MAC_LIKE ? '⌫' : 'Entf');
_setTitleWithShortcut('fe-image-replace',
_zh('Bild tauschen', 'Anderes Bild aus dem Bildpool wählen oder neues hochladen'), null);
_setTitleWithShortcut('fe-image-remove',
_zh('Bild herausnehmen', 'Bild aus diesem Rahmen entfernen. Es bleibt im Bildpool erhalten.'), null);
})();
(function bindInspectorEmptyState() {
const addBtn = document.getElementById('fe-empty-add-frame');
if (addBtn) addBtn.addEventListener('click', () => {
const real = document.getElementById('btn-add-frame');
if (real) real.click();
});
const poolBtn = document.getElementById('fe-empty-open-image-pool');
if (poolBtn) poolBtn.addEventListener('click', () => {
if (window.WandImagePool && typeof WandImagePool.toggleStrip === 'function') {
WandImagePool.toggleStrip(true);
}
});
})();
function renderMultiInspector() {
const frames = _selectedFramesArray();
if (frames.length < 2) return;
const titleEl = document.getElementById('fe-title');
if (titleEl) titleEl.textContent = window.WandFull && WandFull.on() ? WandFull.manyTitle(frames.length) : `${frames.length} ${_zh('Bilder', 'Rahmen')} ausgewählt`;
const summaryEl = document.getElementById('fe-summary');
const bbox = _selectionBoundsCm(frames);
if (summaryEl && bbox) {
summaryEl.textContent =
`Auswahl: ${WandUnits.formatLength(bbox.width)} × ${WandUnits.formatLength(bbox.height)}`;
}
if (typeof _renderInspectorPillsMulti === 'function') _renderInspectorPillsMulti(frames);
const anyLocked = frames.some(f => f.locked);
const alignStatus = (typeof canAlignSelection === 'function')
? canAlignSelection(frames) : { ok: true };
const distStatus  = (typeof canDistributeSelection === 'function')
? canDistributeSelection(frames) : { ok: true };
const moveStatus  = (typeof canMoveSelection === 'function')
? canMoveSelection(frames) : { ok: true };
const showLocked   = anyLocked;
const showCluster  = !anyLocked && (
(alignStatus.reason === 'distanceRulesBlockAlignment') ||
(distStatus.reason  === 'distanceRulesBlockAlignment') ||
(moveStatus.reason  === 'lockedClusterFrames')
);
const lockedEl  = document.getElementById('fe-m-warn-locked');
const clusterEl = document.getElementById('fe-m-warn-cluster');
if (lockedEl)  lockedEl.style.display  = showLocked  ? 'block' : 'none';
if (clusterEl) clusterEl.style.display = showCluster ? 'block' : 'none';
const alignBlocked = !alignStatus.ok || anyLocked;
document.querySelectorAll('#fe-multi-content [data-align]').forEach(btn => {
btn.disabled = alignBlocked;
btn.title    = alignBlocked
? (anyLocked ? _zh('Zuerst entsperren.', 'Gesperrte Rahmen blockieren Ausrichtung')
: _zh('Lös erst jeden festen Abstand.', 'Fixierte Abstände blockieren Ausrichtung'))
: btn.dataset.alignTooltip || btn.title;
if (!btn.dataset.alignTooltip) btn.dataset.alignTooltip = btn.title;
});
const distEnabled = frames.length >= 3 && distStatus.ok && !anyLocked;
document.querySelectorAll('#fe-multi-content [data-distribute]').forEach(btn => {
btn.disabled = !distEnabled;
btn.title    = (frames.length < 3)
? _zh('Ab 3 Bildern.', 'Verteilen benötigt 3 oder mehr Rahmen')
: (anyLocked ? _zh('Zuerst entsperren.', 'Gesperrte Rahmen blockieren Verteilung')
: (!distStatus.ok ? _zh('Lös erst jeden festen Abstand.', 'Fixierte Abstände blockieren Verteilung')
: btn.dataset.distTooltip || btn.title));
if (!btn.dataset.distTooltip) btn.dataset.distTooltip = btn.title;
});
const distHint = document.getElementById('fe-m-distribute-hint');
if (distHint) distHint.style.display = (frames.length < 3) ? '' : 'none';
const SIZE_TOLERANCE_CM = 0.01;
const sharedW = _multiSharedNumber(frames, 'width',  SIZE_TOLERANCE_CM);
const sharedH = _multiSharedNumber(frames, 'height', SIZE_TOLERANCE_CM);
const inpW = document.getElementById('fe-m-width');
const inpH = document.getElementById('fe-m-height');
const sizeDisabled = anyLocked;
if (inpW) {
inpW.disabled = sizeDisabled;
if (sharedW != null) WandUnits.setInputValue('fe-m-width', sharedW);
else { WandUnits.setInputValue(inpW, null); inpW.placeholder = 'Gemischt'; }
}
if (inpH) {
inpH.disabled = sizeDisabled;
if (sharedH != null) WandUnits.setInputValue('fe-m-height', sharedH);
else { WandUnits.setInputValue(inpH, null); inpH.placeholder = 'Gemischt'; }
}
const inpX = document.getElementById('fe-m-x');
const inpY = document.getElementById('fe-m-y');
const posDisabled = anyLocked || !moveStatus.ok;
if (inpX) { inpX.disabled = posDisabled; if (bbox) WandUnits.setInputValue('fe-m-x', bbox.x); }
if (inpY) { inpY.disabled = posDisabled; if (bbox) WandUnits.setInputValue('fe-m-y', bbox.y); }
const sel = document.getElementById('fe-m-type');
if (sel) {
sel.disabled = anyLocked;
let opts = '<option value="">' + _zh('Ohne Rahmentyp', '– Kein Typ –') + '</option>';
if (window.WandFrameTypes) {
const grouped = WandFrameTypes.findFrameTypesGroupedBySource(state);
const optFor = (t) => `<option value="${escHtml(t.id)}">${escHtml(t.name)} (${WandUnits.formatDimensions(t.outerWidthCm || t.shortSide, t.outerHeightCm || t.longSide)})</option>`;
if (grouped.project.length) opts += `<optgroup label="${_zh('Dieses Projekt', 'Projekt')}">${grouped.project.map(optFor).join('')}</optgroup>`;
if (grouped.user.length)    opts += `<optgroup label="${_zh('Alle deine Projekte', 'Meine Library')}">${grouped.user.map(optFor).join('')}</optgroup>`;
if (grouped.system.length)  opts += `<optgroup label="${_zh('Übliche Grössen', 'System')}">${grouped.system.map(optFor).join('')}</optgroup>`;
}
const sharedType = _multiSharedValue(frames, 'frameTypeId');
if (sharedType === null) opts = '<option value="" disabled selected>Gemischt</option>' + opts;
sel.innerHTML = opts;
if (sharedType !== null) sel.value = sharedType || '';
}
const withImage  = frames.filter(f => frameHasImage(f)).length;
const withoutImg = frames.length - withImage;
const lockedN    = frames.filter(f => f.locked).length;
const lockState  = lockedN === 0 ? 'Keine'
: lockedN === frames.length ? 'Alle'
: `${lockedN} von ${frames.length}`;
const statusEl = document.getElementById('fe-m-status');
if (statusEl) {
statusEl.innerHTML =
`<span class="fe-multi-status-row">${_zh(`Mit Bild: ${withImage} · Leer: ${withoutImg}`, `Bilder: ${withImage} mit Bild · ${withoutImg} leer`)}</span>` +
`<span class="fe-multi-status-row">Gesperrt: ${lockState}</span>`;
}
const groupBtn = document.getElementById('fe-m-group');
if (groupBtn) {
const groupOf = (fid) => {
const groups = state.groups || [];
for (const g of groups) {
if (Array.isArray(g.frameIds) && g.frameIds.indexOf(fid) >= 0) return g.id;
}
return null;
};
const groupIds = frames.map(f => groupOf(f.id));
const sameGroup = groupIds.length >= 2
&& groupIds[0] != null
&& groupIds.every(id => id === groupIds[0]);
groupBtn.disabled = sameGroup;
groupBtn.title    = sameGroup
? _zh('Schon in derselben Gruppe.', 'Diese Rahmen sind bereits in derselben Gruppe.')
: 'Gruppe aus Auswahl erstellen';
}
if (typeof _renderMultiGroupStatus === 'function') _renderMultiGroupStatus(frames);
if (typeof _renderDistanceRulesMulti === 'function') _renderDistanceRulesMulti(frames);
}
(function bindMultiInspector() {
const root = document.getElementById('fe-multi-content');
if (!root || root._wandBound) return;
root._wandBound = true;
root.addEventListener('click', (e) => {
const alignBtn = e.target.closest('[data-align]');
if (alignBtn && !alignBtn.disabled) {
if (typeof alignSelectedFramesOnce === 'function') alignSelectedFramesOnce(alignBtn.dataset.align);
return;
}
const distBtn = e.target.closest('[data-distribute]');
if (distBtn && !distBtn.disabled) {
if (typeof distributeSelectedFramesOnce === 'function') distributeSelectedFramesOnce(distBtn.dataset.distribute);
return;
}
});
const onSize = (key, inputId) => {
const inp = document.getElementById(inputId);
if (!inp) return;
inp.addEventListener('change', () => {
const frames = _selectedFramesArray();
if (frames.length < 2) return;
const cm = WandUnits.getInputValue(inputId);
if (!isFinite(cm) || cm <= 0) { WandUnits.sayUnread(inp); renderMultiInspector(); return; }
if (frames.some(f => f.locked)) {
if (typeof showSelectionBlockedToast === 'function') {
showSelectionBlockedToast({ message: _zh('Entsperr zuerst, was gesperrt ist.', 'Gesperrte Rahmen blockieren Grössenänderung.') });
}
renderMultiInspector(); return;
}
for (const f of frames) f[key] = cm;
applyAndCommit();
saveToHistory();
refreshUI();
});
};
onSize('width',  'fe-m-width');
onSize('height', 'fe-m-height');
const onPos = (axis, inputId) => {
const inp = document.getElementById(inputId);
if (!inp) return;
inp.addEventListener('change', () => {
const frames = _selectedFramesArray();
if (frames.length < 2) return;
const newVal = WandUnits.getInputValue(inputId);
if (!isFinite(newVal)) { WandUnits.sayUnread(inp); renderMultiInspector(); return; }
const status = (typeof canMoveSelection === 'function') ? canMoveSelection(frames) : { ok: true };
if (!status.ok) {
if (typeof showSelectionBlockedToast === 'function') showSelectionBlockedToast(status);
renderMultiInspector(); return;
}
const bbox = _selectionBoundsCm(frames);
if (!bbox) return;
const delta = newVal - bbox[axis];
if (Math.abs(delta) < 1e-6) return;
for (const f of frames) f[axis] += delta;
const asked = _askedNow(frames.map(f => f.id)), onto = _ontoNow();
applyAndCommit([...asked.keys()], false, true);        // they stop at a window, a door or a sofa, as a single one does (GR-1, DR-3); its rules hold it, and that is said
saveToHistory();
refreshUI();
const why = _notThere(asked) || onto();
if (why) sayAfter(why);
});
};
onPos('x', 'fe-m-x');
onPos('y', 'fe-m-y');
const sel = document.getElementById('fe-m-type');
if (sel) sel.addEventListener('change', () => {
const frames = _selectedFramesArray();
if (frames.length < 2) return;
const typeId = sel.value;
if (!typeId) return;
if (frames.some(f => f.locked)) {
if (typeof showSelectionBlockedToast === 'function') {
showSelectionBlockedToast({ message: _zh('Entsperr zuerst, was gesperrt ist.', 'Gesperrte Rahmen blockieren Rahmentyp-Wechsel.') });
}
renderMultiInspector(); return;
}
WandDialogs.confirm(_zh(`Rahmentyp bei ${frames.length} Bildern ändern?\n\nGrösse und Aufhänger wechseln mit.`, `Rahmentyp auf ${frames.length} Rahmen anwenden?\n\nMasse und Aufhängung werden übernommen.`), { ok: _zh('Ändern', 'Rahmentyp anwenden') }, () => {
_putType(frames, some => { for (const f of some) applyTypeToFrame(f, typeId, f.orientation); }, 'Der Rahmentyp ist übernommen.');
saveToHistory();
refreshUI();
}, () => renderMultiInspector());
});
const clusterBtn = document.getElementById('fe-m-warn-cluster-btn');
if (clusterBtn) clusterBtn.addEventListener('click', () => {
if (typeof selectEntireDistanceCluster === 'function') selectEntireDistanceCluster();
});
const groupBtn = document.getElementById('fe-m-group');
if (groupBtn) groupBtn.addEventListener('click', () => {
if (typeof createGroupFromSelection === 'function') createGroupFromSelection();
});
const dupBtn = document.getElementById('fe-m-duplicate');
if (dupBtn) dupBtn.addEventListener('click', () => {
if (typeof duplicateSelectedFrames === 'function') duplicateSelectedFrames();
});
const delBtn = document.getElementById('fe-m-delete');
if (delBtn) delBtn.addEventListener('click', () => {
if (typeof deleteSelectedFrames === 'function') deleteSelectedFrames();
});
})();
const WALL_SIZE_CM = { width: [50, 2000], height: [50, 1000] };
function wallSizeProblem(width, height) {
const bad = [['width', width, 'Breite'], ['height', height, 'Höhe']].find(([k, v]) => !(v >= WALL_SIZE_CM[k][0] && v <= WALL_SIZE_CM[k][1]) && v !== state.wall[k]);
if (!bad) return null;
const [lo, hi] = WALL_SIZE_CM[bad[0]].map(v => WandUnits.formatLength(v, 0));
return { field: bad[0], text: _zh(bad[0] === 'width' ? `Die Wand ist ${lo} bis ${hi} breit.` : `Die Wand ist ${lo} bis ${hi} hoch.`, `Die ${bad[2]} der Wand muss zwischen ${lo} und ${hi} liegen.`) };
}
function layoutToHeight(o, from, to) {
const dy = to - from;
if (!dy || !o) return;
const middle = new Set((o.guides || []).filter(g => g.type === 'wall-center' && g.orientation === 'horizontal').map(g => g.id));
const onMiddle = new Set((o.guideLocks || []).filter(l => l.enabled && middle.has(l.guideId)).map(l => l.frameId));
for (const f of o.frames || []) f.y += onMiddle.has(f.id) ? dy / 2 : dy;
const top = g => g.type === 'safe-zone' && (/\boben\b/.test(g.name || '') || (!/\bunten\b/.test(g.name || '') && g.position < from / 2));
for (const g of o.guides || []) if (g.orientation === 'horizontal' && !top(g)) g.position += middle.has(g.id) ? dy / 2 : dy;
}
function parkedIdeasToHeight(from, to) {
for (const v of state.variants || []) if (v.layout) layoutToHeight(v.layout, from, to);
}
function parkedLinesToWidth(from, to) {
for (const v of state.variants || []) if (v.layout) guidesToWidth(v.layout, from, to);
}
function wallThingsToHeight(from, to) {
const wall = state.wall, dy = to - from, sc = wall.staircase;
for (const z of wall.zones || []) z.y += dy;
if (sc) for (const k of ['startYcm', 'endYcm']) if (Number.isFinite(sc[k])) sc[k] += dy;
wall.datums = (wall.datums || []).map(d => (d.orientation === 'horizontal' ? { ...d, positionCm: d.positionCm + dy } : d)).filter(d => d.positionCm >= 0);
}
function tooHighText() {
const names = state.frames.filter(f => f.y < -0.05 || (window.WandShape && WandShape.over(f).cm)).map(f => WandChecks.called(f));
if (!names.length) return '';
if (names.length === 1) return `${names[0]} ist zu hoch platziert und ragt über die Decke. Schieb das Bild tiefer.`;
const shown = names.slice(0, 3), rest = names.length - shown.length;
return rest ? `${shown.join(', ')} und ${rest} weitere sind zu hoch platziert und ragen über die Decke. Schieb sie tiefer.`
: `${shown.slice(0, -1).join(', ')} und ${shown[shown.length - 1]} sind zu hoch platziert und ragen über die Decke. Schieb sie tiefer.`;
}
function setWallSize(width, height, sure = width !== state.wall.width, step = false) {
const bad = wallSizeProblem(width, height);
if (bad) { showRuleToast(bad.text); return false; }
const same = width === state.wall.width && height === state.wall.height;
if (!same && !WandPlan.allowWallSize(width, height)) return false;
const newWidth = width !== state.wall.width, fromLeft = newWidth ? WandZones.list(state).filter(z => WandMounting.fromLeft(z)) : [];
const told = sure && !step && WandMounting.widthTold(width);                   // the answer to another width that was measured in "Aufhängen"
if (same && !told && (!sure || state.wall.widthConfirmed === width)) return true;      // `told`: a new answer is a step of its own, also when that width had been confirmed before
for (const z of fromLeft) if (z.from && z.from.right !== undefined) { const { right, ...rest } = z.from; if (Object.keys(rest).length) z.from = rest; else delete z.from; }      // measured from the left at the wall: that figure from the right was of a wall that is not so wide (KW-4)
const was = state.wall.height, before = state.wall.width, kept = same ? [] : WandZones.list(state).map(z => [z, WandZones.kept(z, state.wall)]).filter(q => q[1]).map(([z, k]) => [z, k, WandZones.unmet(z, k, state.wall), WandZones.sides(z, state.wall).top]), went = [], atEdge = [], inWay = [], inSlope = [];
const places = new Map(WandZones.list(state).map(z => [z.id, { x: z.x, y: z.y, width: z.width, height: z.height }]));
const apart = window.WandRoom ? WandRoom.closingGap(state, state.activeWallId) : 0;
if (sure) state.wall.widthConfirmed = width;
state.wall.width = width; state.wall.height = height;
if (newWidth) { guidesToWidth(state, before, width); parkedLinesToWidth(before, width); }
if (was !== height) {
layoutToHeight(state, was, height); wallThingsToHeight(was, height); parkedIdeasToHeight(was, height);
if (state.ui) state.ui._lastSolvedPos = state.ui._ledge = null;        // both remember heights of the old wall
}
for (const [z, figures, stuck, up] of kept) {                                       // measured from the right or the ceiling: that figure stays (zones.js)
const old = { x: z.x, y: z.y }, how = WandZones.keep(z, figures, state.wall, stuck);
if (!how) continue;
(how === 'edge' ? atEdge : went).push(z); inWay.push([z, old]);
const now = WandZones.sides(z, state.wall);
if (now.slope && now.top < -0.05 && now.top < up - 0.05) inSlope.push(z);
}
if (width < before && window.WandReady) WandReady.narrowed();
if (!same) fitView();
applyAndCommit();
saveToHistory();
refreshAll();
const card = document.getElementById('home-ready'), seen = !!window.WandReady && WandReady.seen();      // in "Dein Raum" the card is there but not seen
const high = was !== height && !(seen && card && card.dataset.ask === 'outside') && tooHighText();      // that card names the same pictures and leads there (MZ-2)
const side = !same && width < before && WandChecks.onlyWarns() && window.WandReady && !WandReady.seen() ? WandReady.outsideText(high ? ['top', 'slope'] : []) : '';
const home = !!window.WandHome && WandHome.on(), moved = inWay.map(q => q[0]);
const first = [home ? WandRoomPage.allInTheWay(inWay) : '', home ? WandZones.meetingText(WandZones.meeting(moved, WandZones.list(state), places)) : '', inSlope.length ? `${WandZones.names(inSlope)} ${inSlope.length === 1 ? 'ragt' : 'ragen'} jetzt in die Schräge.` : ''].filter(Boolean).join(' ');
const gap = window.WandRoomUI ? WandRoomUI.gapNews(apart) : '';      // a closed room whose walls do not meet any more (NR-5)
const along = WandZones.keptText(went, atEdge, !!(first || high || side || gap)), text = [first, along, high, side, gap].filter(Boolean).join(' ');
setWallSize.said = [first, along, gap].filter(Boolean).join(' ');      // all but the pictures: "Aufhängen" says it on its own screen and calls the pictures as it does there
if (text) showRuleToast(text, went.length || atEdge.length ? Math.min(12000, 300 * text.split(' ').length) : 0);      // several things at once: time to read them
return true;
}
['wall-width','wall-height'].forEach(id => {
document.getElementById(id).addEventListener('input', e => { if (e.inputType) e.target.dataset.typed = '1'; else delete e.target.dataset.typed; });
document.getElementById(id).addEventListener('blur', e => { delete e.target.dataset.typed; });      // after `change`
document.getElementById(id).addEventListener('change', () => {
const at = (el, now) => { const t = document.getElementById(el); return t.value.trim() === '' ? NaN : WandUnits.getInputValueOr(t, now); };
const w = at('wall-width', state.wall.width), field = document.getElementById('wall-width'), typed = field.dataset.typed; delete field.dataset.typed;
setWallSize(w, at('wall-height', state.wall.height), w !== state.wall.width, !typed);
updateWallDimInputs();                               // what counts stands in the field, also after a refusal
});
});
function getSelectedFrames() {
return state.frames.filter(f => state.selectedFrameIds.has(f.id));
}
function detectGapDirection(fA, fB) {
const eA = frameEdges(fA), eB = frameEdges(fB);
const hGap = Math.abs(eB.left - eA.right);
const vGap = Math.abs(eB.top - eA.bottom);
const hOverlap = !(eA.right <= eB.left || eB.right <= eA.left);
const vOverlap = !(eA.bottom <= eB.top || eB.bottom <= eA.top);
if (vOverlap && !hOverlap) return 'h';
if (hOverlap && !vOverlap) return 'v';
return hGap < vGap ? 'h' : 'v';
}
function getCurrentGapValue(fA, fB, direction) {
const eA = frameEdges(fA), eB = frameEdges(fB);
if (direction === 'h') {
return fA.x < fB.x ? eB.left - eA.right : eA.left - eB.right;
}
return fA.y < fB.y ? eB.top - eA.bottom : eA.top - eB.bottom;
}
function alignSelectedFramesOnce(type) {
const frames = getSelectedFrames();
if (frames.length < 2) return;
const status = canAlignSelection(frames);
if (!status.ok) { showSelectionBlockedToast(status); closeFloatingMenus(); return; }
const anchor = [...frames].sort((a, b) => (a.y + a.x) - (b.y + b.x))[0];
const ae = frameEdges(anchor);
const movedIds = [];                                      // the anchor among them: a rule must not carry it off, or the others line up with a place it has left (RG-5)
let skippedLocked = 0;
const was = _framePlaces();
for (const f of frames) {
if (f.id === anchor.id) continue;
if (f.locked) { skippedLocked++; continue; }
switch (type) {
case 'ALIGN_TOP':      f.y = ae.top; break;
case 'ALIGN_BOTTOM':   f.y = ae.bottom - f.height; break;
case 'ALIGN_LEFT':     f.x = ae.left; break;
case 'ALIGN_RIGHT':    f.x = ae.right - f.width; break;
case 'ALIGN_CENTER_H': f.x = ae.centerX - f.width / 2; break;
case 'ALIGN_CENTER_V': f.y = ae.centerY - f.height / 2; break;
}
movedIds.push(f.id);
}
if (movedIds.length === 0) {
showRuleToast(_zh('Entsperr zuerst, was gesperrt ist.', 'Gesperrte Bilder übersprungen.'));
return;
}
movedIds.unshift(anchor.id);
const asked = _askedNow(movedIds);
applyAndCommit(movedIds);
saveToHistory();
refreshUI();
_flyBack(was);
closeFloatingMenus();
const labels = {
ALIGN_TOP: 'Oberkanten', ALIGN_BOTTOM: 'Unterkanten',
ALIGN_LEFT: 'Linke Kanten', ALIGN_RIGHT: 'Rechte Kanten',
ALIGN_CENTER_H: _zh('Mitte, untereinander', 'Horizontale Mitten'), ALIGN_CENTER_V: _zh('Mitte, in einer Reihe', 'Vertikale Mitten'),
};
let msg = _notThere(asked) || `${labels[type] || type} ausgerichtet.`;
if (skippedLocked) msg += ` (${skippedLocked} gesperrt)`;
sayAfter(msg);
}
function centerFrameOnWallOnce(frameId) {
const f = getFrame(frameId);
if (!f) return;
if (f.locked) { showRuleToast(_zh('Das Bild ist gesperrt. Entsperr es.', 'Bild ist gesperrt.')); return; }
const was = _framePlaces();
f.x = (state.wall.width - f.width) / 2;
applyAndCommit([f.id]);
saveToHistory();
refreshUI();
_flyBack(was);
sayAfter([Math.abs(f.x + f.width / 2 - state.wall.width / 2) < 0.05 ? _zh(`${WandChecks.called(f)} ist in der Mitte der Wand.`, `${WandChecks.title(f)} horizontal auf Wandmitte.`) : _notThatFar(f), WandChecks.saidAt(state, [f.id])].filter(Boolean).join(' '));
}
function centerFrameOnWallVerticalOnce(frameId) {
const f = getFrame(frameId);
if (!f) return;
if (f.locked) { showRuleToast(_zh('Das Bild ist gesperrt. Entsperr es.', 'Bild ist gesperrt.')); return; }
const was = _framePlaces();
f.y = (state.wall.height - f.height) / 2;
if (f.staircaseLineLocked && isStaircaseWall()) enforceStaircaseLineLock(f);
applyAndCommit([f.id]);
saveToHistory();
refreshUI();
_flyBack(was);
sayAfter([Math.abs(f.y + f.height / 2 - state.wall.height / 2) < 0.05 ? _zh(`${WandChecks.called(f)} ist auf halber Höhe der Wand.`, `${WandChecks.title(f)} vertikal auf Wandmitte.`) : _notThatHigh(f), WandChecks.saidAt(state, [f.id])].filter(Boolean).join(' '));
}
function createAlignmentRuleFromSelection(type, frames) {
if (frames.length < 2) return;
const tried = _ruleTried();
for (let i = 1; i < frames.length; i++) {
const fA = frames[i - 1], fB = frames[i];
const label = describeLayoutRule(type, fA, fB);
state.constraints.push({
id: 'c' + state.nextConstraintId++,
type, priority: 1,
frameA: fA.id, frameB: fB.id,
value: 0, userLabel: label, enabled: true,
});
}
applyAndCommit();
if (tried()) return;
saveToHistory();
refreshAll();
showRuleToast(`${describeLayoutAction(type)} – ${frames.length} Bilder`);
}
function createGapRuleFromSelection(frames) {
const status = canCreateDistanceRule(frames);
if (!status.ok) {
showSelectionBlockedToast(status);
return;
}
const fA = frames[0], fB = frames[1];
const dir = detectGapDirection(fA, fB);
const sorted = dir === 'h'
? (fA.x <= fB.x ? [fA, fB] : [fB, fA])
: (fA.y <= fB.y ? [fA, fB] : [fB, fA]);
const cType = dir === 'h' ? 'GAP_H' : 'GAP_V';
const gap = getCurrentGapValue(sorted[0], sorted[1], dir);
const dirLabel = dir === 'h' ? 'horizontal' : 'vertikal';
const label = `${sorted[0].name} → ${sorted[1].name} · ${WandUnits.formatLength(gap)} ${dirLabel}`;
const now = { type: cType, priority: 2, frameA: sorted[0].id, frameB: sorted[1].id, value: parseFloat(gap.toFixed(1)), userLabel: label, enabled: true };
const off = findExistingDistanceRuleBetween(fA.id, fB.id, dir, false);          // released before ("Regel lösen"): the same one is on again, with the distance of now
const tried = _ruleTried();
if (off) Object.assign(off, now);
else state.constraints.push({ id: 'c' + state.nextConstraintId++, ...now });
applyAndCommit();
if (tried()) return;
saveToHistory();
refreshAll();
showRuleToast(_zh('Dieser Abstand bleibt gleich.', 'Abstand als Layout-Regel gespeichert.'));
}
function createSingleFrameRule(type, frame, value) {
let label = '';
let priority = 2;
if (type === 'WALL_CENTER_H') {
label = `${frame.name} auf Wand zentriert`;
} else if (type === 'FIXED_BOTTOM_FLOOR') {
label = `${frame.name} UK ${WandUnits.formatLength(value, 0)} v. Boden`;
} else if (type === 'FIXED_TOP_CEILING') {
label = `${frame.name} OK ${WandUnits.formatLength(value, 0)} v. Decke`;
}
const tried = _ruleTried();
state.constraints.push({
id: 'c' + state.nextConstraintId++,
type, priority,
frameA: frame.id, frameB: null,
value: value || 0, userLabel: label, enabled: true,
});
applyAndCommit();
if (tried()) return;
saveToHistory();
refreshAll();
showRuleToast(`Regel erstellt: ${label}`);
}
function _isKiwiOnlyRule(rule) {
return WandRules.KIWI_ONLY.has(rule.type) || (rule.type === 'CENTER_AT_FLOOR' && !!rule.frameB);
}
function _pushRules(rules, message) {
const tried = _ruleTried();
for (const r of rules) {
state.constraints.push({ id: 'c' + state.nextConstraintId++, priority: 2, enabled: true,
value: 0, frameB: null, ...r });
}
applyAndCommit();
if (tried()) return;
saveToHistory();
refreshAll();
const legacyHint = window.WandSolver && WandSolver.getSolverId(state) !== 'kiwi' && rules.some(_isKiwiOnlyRule);
const msg = legacyHint
? _zh(`${message} Sie gilt nur mit dem Löser „${document.querySelector('#solver-select option[value="kiwi"]').textContent}“.`, `${message} Sie wird nur mit dem Cassowary-Löser angewendet (Projekt → Einstellungen → Regel-Löser).`)
: message;
if (window.WandProjects && WandProjects._showToast) WandProjects._showToast(msg);
}
function createEqualGapsRules(frames, dir) {
if (frames.length < 3) return;
const h = dir === 'h';
const sorted = [...frames].sort((a, b) => h ? a.x - b.x : a.y - b.y);
const rules = [];
for (let i = 1; i < sorted.length - 1; i++) {
const [p, q, r] = [sorted[i - 1], sorted[i], sorted[i + 1]];
rules.push({ type: h ? 'EQUAL_GAPS_H' : 'EQUAL_GAPS_V', frameA: p.id, frameB: q.id, frameC: q.id, frameD: r.id,
userLabel: `${p.name} → ${q.name} = ${q.name} → ${r.name} (${h ? 'horizontal' : 'vertikal'})` });
}
_pushRules(rules, _zh('Regel für gleiche Abstände.', `Gleiche Abstände: ${rules.length} Regel${rules.length > 1 ? 'n' : ''} gespeichert.`));
}
function createSymmetryRule(frames) {
const sorted = [...frames].sort((a, b) => a.x - b.x);
if (sorted.length === 2) {
const [a, b] = sorted;
_pushRules([{ type: 'SYMMETRIC_H', frameA: a.id, frameB: b.id, userLabel: `${a.name} ↔ ${b.name} symmetrisch zur Wandmitte` }],
_zh('Regel: beide Bilder gleich weit von der Mitte der Wand.', 'Symmetrie zur Wandmitte gespeichert.'));
} else if (sorted.length === 3) {
const [a, m, b] = sorted;
_pushRules([{ type: 'SYMMETRIC_H', frameA: a.id, frameB: b.id, frameC: m.id, userLabel: `${a.name} ↔ ${b.name} symmetrisch um ${m.name}` }],
_zh(`Regel: die äusseren Bilder gleich weit von „${m.name}“.`, `Symmetrie um ${m.name} gespeichert.`));
}
}
function createCenterAtRule(frames, heightCm = WandCentreLine.get(state)) {
if (!frames.length) return;
const h = WandUnits.formatLength(heightCm, 0);
if (frames.length === 1) {
const f = frames[0];
_pushRules([{ type: 'CENTER_AT_FLOOR', frameA: f.id, value: heightCm, userLabel: `${f.name} Mitte auf ${h}` }],
_zh(`${WandChecks.called(f)} bleibt mit der Mitte auf ${h}.`, `Mitte von ${WandChecks.title(f)} auf ${h} gespeichert.`));
return;
}
const top = frames.reduce((p, q) => q.y < p.y ? q : p);
const bottom = frames.reduce((p, q) => (q.y + q.height) > (p.y + p.height) ? q : p);
_pushRules([{ type: 'CENTER_AT_FLOOR', frameA: top.id, frameB: bottom.id, value: heightCm,
userLabel: `Mitte ${top.name} … ${bottom.name} auf ${h}` }],
_zh(`Regel: Mitte dieser Bilder auf ${h}.`, `Mitte der Auswahl auf ${h} gespeichert.`));
}
function createMinEdgeRule(frames, edge = 'top') {
if (!frames.length) return;
const W = state.wall.width, H = state.wall.height;
const dist = f => edge === 'top' ? f.y : edge === 'bottom' ? H - (f.y + f.height)
: edge === 'left' ? f.x : W - (f.x + f.width);
const f = frames.reduce((p, q) => dist(q) < dist(p) ? q : p);
const value = Math.max(0, Math.floor(dist(f) * 10) / 10);
_pushRules([{ type: 'MIN_DIST_EDGE', frameA: f.id, edge, value,
userLabel: `${f.name} ≥ ${WandUnits.formatLength(value)} zur ${WandRules.EDGE_LABEL[edge]}` }],
_zh({ top: `Regel: mindestens ${WandUnits.formatLength(value)} bis zur Decke.`, bottom: `Regel: mindestens ${WandUnits.formatLength(value)} bis zum Boden.`, left: `Regel: mindestens ${WandUnits.formatLength(value)} bis zum linken Rand.`, right: `Regel: mindestens ${WandUnits.formatLength(value)} bis zum rechten Rand.` }[edge], `Mindestabstand ${WandUnits.formatLength(value)} zur ${WandRules.EDGE_LABEL[edge]} gespeichert.`));
}
function centerSelectionOnWall(frames) {
if (!frames.length) return;
const status = canCenterSelectionOnWall(frames);
if (!status.ok) { showSelectionBlockedToast(status); return; }
const movable = frames.filter(f => !f.locked);
if (movable.length === 0) { showRuleToast(_zh('Entsperr zuerst, was gesperrt ist.', 'Alle Bilder gesperrt.')); return; }
const minX = Math.min(...frames.map(f => f.x));
const maxX = Math.max(...frames.map(f => f.x + f.width));
const groupW = maxX - minX;
const offset = (state.wall.width - groupW) / 2 - minX;
const was = _framePlaces(), movedIds = movable.map(f => { f.x += offset; return f.id; }), asked = _askedNow(movedIds);
applyAndCommit(movedIds);
saveToHistory();
refreshUI();
_flyBack(was);
sayAfter(_notThere(asked) || _zh(movable.length === 1 ? '1 Bild zur Mitte der Wand gerückt.' : `${movable.length} Bilder zur Mitte der Wand gerückt.`, `${movable.length} Bilder auf Wand zentriert.`));
}
function centerSelectedGroupOnWallOnce() {
if (state.selectedGroupId) {
const gStatus = canMoveGroup(state.selectedGroupId);
if (!gStatus.ok) { showRuleToast(gStatus.message); closeFloatingMenus(); return; }
}
centerSelectionOnWall(getSelectedFrames());
closeFloatingMenus();
}
function distributeSelectedFramesOnce(direction) {
const frames = getSelectedFrames();
const status = canDistributeSelection(frames);
if (!status.ok) { showSelectionBlockedToast(status); closeFloatingMenus(); return; }
applyDistributeAction(frames, direction);
closeFloatingMenus();
}
function applyDistributeAction(frames, direction) {
if (frames.length < 3) return;
const sorted = [...frames];
if (direction === 'h') {
sorted.sort((a, b) => a.x - b.x);
const first = sorted[0], last = sorted[sorted.length - 1];
const totalFrameW = sorted.reduce((s, f) => s + f.width, 0);
const totalSpan = (last.x + last.width) - first.x;
const gap = (totalSpan - totalFrameW) / (sorted.length - 1);
let cx = first.x + first.width;
for (let i = 1; i < sorted.length - 1; i++) {
sorted[i].x = cx + gap;
cx = sorted[i].x + sorted[i].width;
}
} else {
sorted.sort((a, b) => a.y - b.y);
const first = sorted[0], last = sorted[sorted.length - 1];
const totalFrameH = sorted.reduce((s, f) => s + f.height, 0);
const totalSpan = (last.y + last.height) - first.y;
const gap = (totalSpan - totalFrameH) / (sorted.length - 1);
let cy = first.y + first.height;
for (let i = 1; i < sorted.length - 1; i++) {
sorted[i].y = cy + gap;
cy = sorted[i].y + sorted[i].height;
}
}
const movedIds = [sorted[0], sorted.at(-1), ...sorted.slice(1, -1)].map(f => f.id), asked = _askedNow(movedIds);
applyAndCommit(movedIds);
saveToHistory();
refreshUI();
sayAfter(_notThere(asked) || `${frames.length} Bilder gleichmässig verteilt.`);
}
function describeLayoutRule(type, fA, fB) {
const names = [fA, fB].filter(Boolean).map(f => f.name).join(' & ');
const labels = {
ALIGN_TOP: 'Oberkante ausrichten',
ALIGN_BOTTOM: 'Unterkante ausrichten',
ALIGN_LEFT: 'Linke Kante ausrichten',
ALIGN_RIGHT: 'Rechte Kante ausrichten',
ALIGN_CENTER_V: 'Vertikale Mitte ausrichten',
ALIGN_CENTER_H: 'Horizontale Mitte ausrichten',
};
return `${labels[type] || type}: ${names}`;
}
function describeLayoutAction(type) {
const labels = {
ALIGN_TOP: 'Oberkanten ausgerichtet',
ALIGN_BOTTOM: 'Unterkanten ausgerichtet',
ALIGN_LEFT: 'Linke Kanten ausgerichtet',
ALIGN_RIGHT: 'Rechte Kanten ausgerichtet',
ALIGN_CENTER_V: 'Vertikale Mitten ausgerichtet',
ALIGN_CENTER_H: 'Horizontale Mitten ausgerichtet',
};
return labels[type] || type;
}
function showRuleToast(msg, ms = 0) {
const back = _unsaid(msg);
if (back && back.rules.length) { sayHeld({ text: `${msg} ${back.text}`, rules: back.rules }); return; }
if (window.showAppToast) { showAppToast(msg, ms); return; }
const el = document.getElementById('layout-rule-toast');
if (!el) return;
el.textContent = msg;
el.style.display = 'block';
el.style.opacity = '1';
clearTimeout(el._timer);
el._timer = setTimeout(() => {
el.style.opacity = '0';
setTimeout(() => { el.style.display = 'none'; el.style.opacity = '1'; }, 300);
}, 3000);
}
function zoomIn()  { zoomByAtCenter(1.2); }
function zoomOut() { zoomByAtCenter(1 / 1.2); }
function setZoomTo100() {
state.view.zoom = 1.5 / state.view.pxPerCm;   // pxPerCm was set by fitView; 1.5 is the base scale
state.view.userAdjusted = true;
render(); renderFloatingControls();
}
function resetView() {
fitView();
}
function centerSelectionInView() {
const frames = getSelectedFrames();
if (!frames.length) { fitView(); return; }
state.view.userAdjusted = true;
const wrapper = document.getElementById('svg-wrapper');
if (!wrapper) return;
const W = wrapper.clientWidth, H = wrapper.clientHeight;
const minX = Math.min(...frames.map(f => f.x));
const maxX = Math.max(...frames.map(f => f.x + f.width));
const minY = Math.min(...frames.map(f => f.y));
const maxY = Math.max(...frames.map(f => f.y + f.height));
const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
const s = state.view.pxPerCm * state.view.zoom;
state.view.panX = W / 2 - cx * s;
state.view.panY = H / 2 - cy * s;
render(); renderFloatingControls();
}
function centerSelection() { centerSelectionInView(); }
function getZoomPercent() {
return Math.round(state.view.zoom * state.view.pxPerCm / 1.5 * 100);
}
function renderSelectionAlignPanel() {
const section = document.getElementById('section-selection-actions');
if (!section) return;
const frames = getSelectedFrames();
const n = frames.length;
if (n === 0) {
section.style.display = 'none';
return;
}
section.style.display = '';
let html = '';
if (n === 1) {
const f = frames[0];
const disabled = f.locked ? ' disabled' : '';
html += '<div class="align-section-label">Ausrichten</div>';
html += '<div class="align-single-actions">';
html += `<button class="align-single-btn"${disabled} onclick="centerFrameOnWallOnce(${jsArg(f.id)})" title="Horizontal auf Wandmitte">${_alignIcons.centerH}<span>Horizontal auf Wandmitte</span></button>`;
html += `<button class="align-single-btn"${disabled} onclick="centerFrameOnWallVerticalOnce(${jsArg(f.id)})" title="Vertikal auf Wandmitte">${_alignIcons.centerV}<span>Vertikal auf Wandmitte</span></button>`;
const szGuides = (state.guides || []).filter(g => g.type === 'safe-zone');
if (szGuides.length > 0) {
html += `<button class="align-single-btn"${disabled} onclick="alignFrameToSafeZone(${jsArg(f.id)}, 'left')" title="An Randabstand links">${WandIcons.svg('align-left', 16)} An Randabstand links</button>`;
html += `<button class="align-single-btn"${disabled} onclick="alignFrameToSafeZone(${jsArg(f.id)}, 'right')" title="An Randabstand rechts">${WandIcons.svg('align-right', 16)} An Randabstand rechts</button>`;
html += `<button class="align-single-btn"${disabled} onclick="alignFrameToSafeZone(${jsArg(f.id)}, 'top')" title="An Randabstand oben">${WandIcons.svg('align-top', 16)} An Randabstand oben</button>`;
html += `<button class="align-single-btn"${disabled} onclick="alignFrameToSafeZone(${jsArg(f.id)}, 'bottom')" title="An Randabstand unten">${WandIcons.svg('align-bottom', 16)} An Randabstand unten</button>`;
}
html += '</div>';
}
if (n >= 2) {
const alignStatus = canAlignSelection(frames);
const alignDisabled = !alignStatus.ok && alignStatus.reason === 'distanceRulesBlockAlignment';
const alignAttr = alignDisabled ? ' disabled style="opacity:0.35;cursor:not-allowed"' : '';
const alignTitle = alignDisabled ? 'Fixierte Abstände blockieren Ausrichtung' : '';
html += '<div class="align-section-label">Ausrichten</div>';
html += '<div class="align-btn-row">';
html += `<button class="align-btn"${alignAttr} onclick="alignSelectedFramesOnce('ALIGN_LEFT')" title="${alignTitle || 'Linke Kanten ausrichten'}">${_alignIcons.alignLeft}</button>`;
html += `<button class="align-btn"${alignAttr} onclick="alignSelectedFramesOnce('ALIGN_CENTER_H')" title="${alignTitle || 'Horizontal mittig ausrichten'}">${_alignIcons.alignCenterX}</button>`;
html += `<button class="align-btn"${alignAttr} onclick="alignSelectedFramesOnce('ALIGN_RIGHT')" title="${alignTitle || 'Rechte Kanten ausrichten'}">${_alignIcons.alignRight}</button>`;
html += '<span style="width:6px"></span>';
html += `<button class="align-btn"${alignAttr} onclick="alignSelectedFramesOnce('ALIGN_TOP')" title="${alignTitle || 'Oberkanten ausrichten'}">${_alignIcons.alignTop}</button>`;
html += `<button class="align-btn"${alignAttr} onclick="alignSelectedFramesOnce('ALIGN_CENTER_V')" title="${alignTitle || 'Vertikal mittig ausrichten'}">${_alignIcons.alignCenterY}</button>`;
html += `<button class="align-btn"${alignAttr} onclick="alignSelectedFramesOnce('ALIGN_BOTTOM')" title="${alignTitle || 'Unterkanten ausrichten'}">${_alignIcons.alignBottom}</button>`;
html += '</div>';
}
if (n >= 3) {
const distribStatus = canDistributeSelection(frames);
const distribDisabled = !distribStatus.ok && distribStatus.reason === 'distanceRulesBlockAlignment';
const distribAttr = distribDisabled ? ' disabled style="opacity:0.35;cursor:not-allowed"' : '';
html += '<div class="align-section-label">Verteilen</div>';
html += '<div class="align-btn-row">';
html += `<button class="align-btn align-btn-wide"${distribAttr} onclick="distributeSelectedFramesOnce('h')" title="Horizontal verteilen">${_alignIcons.distribH} H</button>`;
html += `<button class="align-btn align-btn-wide"${distribAttr} onclick="distributeSelectedFramesOnce('v')" title="Vertikal verteilen">${_alignIcons.distribV} V</button>`;
html += '</div>';
}
if (n >= 2) {
html += '<div class="align-section-label">Abstand</div>';
html += '<div class="align-btn-row">';
if (n === 2) {
const gapStatus = canCreateDistanceRule(frames);
if (gapStatus.ok) {
html += `<button class="align-btn align-btn-gap" onclick="createGapRuleFromSelection(getSelectedFrames())" title="${WandWords.say('Aktuellen Abstand als Layout-Regel speichern')}">${_alignIcons.gap} Abstand fixieren</button>`;
} else if (gapStatus.reason === 'duplicateDistanceRule') {
html += `<button class="align-btn align-btn-gap" disabled style="opacity:0.35;cursor:not-allowed" title="Zwischen diesen Bildern ist bereits ein Abstand fixiert">${_alignIcons.gap} Abstand bereits fixiert</button>`;
} else {
html += `<button class="align-btn align-btn-gap" disabled style="opacity:0.35;cursor:not-allowed" title="${escHtml(gapStatus.message)}">${_alignIcons.gap} Abstand fixieren</button>`;
}
} else {
html += `<button class="align-btn align-btn-gap" disabled title="Nur für genau 2 Bilder. Für 3+ Bilder: Gruppe erstellen." style="opacity:0.35;cursor:not-allowed">${_alignIcons.gap} Abstand fixieren</button>`;
}
html += '</div>';
}
if (n >= 1) {
const selIds = new Set(frames.map(f => f.id));
const rulesInvolved = getDistanceRulesForFrames([...selIds]);
if (rulesInvolved.length > 0) {
const fullCluster = getDistanceClusterForFrames([...selIds]);
const missing = fullCluster.filter(fid => !selIds.has(fid));
const isGroupActive = !!state.selectedGroupId;
const canGroup = !isGroupActive && typeof getGroupForFrame === 'function'
&& fullCluster.every(fid => !getGroupForFrame(fid));
if (missing.length > 0 || canGroup) {
const missingNames = missing.map(fid => { const f = getFrame(fid); return f ? escHtml(f.name) : '?'; }).join(', ');
const text = isGroupActive
? `Abstand verbunden mit: ${missingNames} (blockieren Gruppenbewegung — löse die Regel oder füge sie zur Gruppe hinzu)`
: missing.length
? `Abstands-Verbund mit ${missingNames} — bewegt sich als ein Block mit.`
: `Abstands-Verbund: ${fullCluster.length} Bilder bewegen sich als ein Block.`;
html += '<div class="align-cluster-warning">';
html += `<div class="align-cluster-warning-text">${text}</div>`;
if (missing.length) html += `<button class="align-cluster-warning-btn" onclick="selectEntireDistanceCluster()">Alle verbundenen Bilder auswählen</button>`;
if (canGroup) html += `<button class="align-cluster-warning-btn" onclick="saveDistanceClusterAsGroup()" title="${_zh('Diese Bilder zu einer Gruppe machen', 'Den Verbund als benannte Gruppe speichern')}">${_zh('Gruppe erstellen', 'Als Gruppe speichern')}</button>`;
html += '</div>';
}
}
}
if (isStaircaseWall() && n >= 1) {
const sc = getStaircaseSettings();
html += '<div class="align-section-label">Treppenabstand</div>';
if (n === 1) {
const f = frames[0];
const d = getFrameStaircaseDistances(f);
if (d) {
if (d.outsideSegment) {
html += '<div class="staircase-info-grid">';
html += '<span class="staircase-info-label">Status:</span><span class="staircase-info-val" style="color:#888">Ausserhalb der Treppenlinie</span>';
html += '</div>';
} else {
const statusClass = d.isSafe ? 'staircase-status-ok' : 'staircase-status-warn';
const statusText = d.isSafe ? 'OK' : 'Zu nah';
const cornerLabel = d.criticalCornerSide === 'right' ? 'Rechts' : 'Links';
html += '<div class="staircase-info-grid">';
html += `<span class="staircase-info-label">Kritische Ecke (${cornerLabel}):</span><span class="staircase-info-val">${d.criticalCornerDistanceCm === Infinity ? '–' : WandUnits.formatLength(d.criticalCornerDistanceCm)}</span>`;
html += `<span class="staircase-info-label">Kleinster Eckenabstand:</span><span class="staircase-info-val">${d.minBottomCornerDistanceCm === Infinity ? '–' : WandUnits.formatLength(d.minBottomCornerDistanceCm)}</span>`;
html += `<span class="staircase-info-label">Mindestabstand:</span><span class="staircase-info-val">${WandUnits.formatLength(d.requiredSafetyDistanceCm)}</span>`;
html += `<span class="staircase-info-label">Status:</span><span class="staircase-info-val ${statusClass}">${statusText}</span>`;
if (f.staircaseLineLocked) {
html += `<span class="staircase-info-label">Fixierung:</span><span class="staircase-info-val" style="color:#d97706;font-weight:600">Aktiv</span>`;
}
html += '</div>';
}
}
if (!f.locked) {
const lockBtnLabel = f.staircaseLineLocked ? 'Fixierung lösen' : 'An Sicherheitslinie fixieren';
html += `<button class="align-single-btn" onclick="toggleFrameStaircaseLock(${jsArg(f.id)})" title="Fixiert die kritische untere Ecke dauerhaft an der Sicherheitslinie. Das Bild bewegt sich nur noch horizontal.">${WandIcons.svg('fixed', 16)} ${lockBtnLabel}</button>`;
}
} else {
const status = getSelectedFramesStaircaseStatus(frames);
if (status.unsafeCount > 0) {
html += `<div class="staircase-status-warn" style="font-size:11px;margin-bottom:4px">${_zh(`Zu nah an der Treppe: ${status.unsafeCount} von ${n} Bildern.`, `${status.unsafeCount} von ${n} Bildern zu nah an der Treppenlinie.`)}</div>`;
} else {
html += `<div class="staircase-status-ok" style="font-size:11px;margin-bottom:4px">${_zh('Alle sind weit genug von der Treppe weg.', `Alle ${n} Bilder im sicheren Bereich.`)}</div>`;
}
}
const hasMovable = frames.some(f => !f.locked);
const btnDisabled = hasMovable ? '' : ' disabled style="opacity:0.35;cursor:not-allowed"';
html += `<button class="align-single-btn"${btnDisabled} onclick="alignSelectedFramesToStaircaseSafetyLine()" title="Richtet die kritische untere Ecke am Sicherheitsabstand zur Treppenlinie aus.">${WandIcons.svg('align-bottom', 16)} An Sicherheitslinie ausrichten</button>`;
}
section.innerHTML = html;
}
function alignFrameToSafeZone(frameId, edge) {
const f = getFrame(frameId);
if (!f) return;
if (f.locked) { showRuleToast(_zh('Das Bild ist gesperrt. Entsperr es.', 'Bild ist gesperrt.')); return; }
const szGuides = (state.guides || []).filter(g => g.type === 'safe-zone');
let guide = null;
if (edge === 'left') {
guide = szGuides.filter(g => g.orientation === 'vertical').sort((a, b) => a.position - b.position)[0];
if (guide) f.x = guide.position;
} else if (edge === 'right') {
guide = szGuides.filter(g => g.orientation === 'vertical').sort((a, b) => b.position - a.position)[0];
if (guide) f.x = guide.position - f.width;
} else if (edge === 'top') {
guide = szGuides.filter(g => g.orientation === 'horizontal').sort((a, b) => a.position - b.position)[0];
if (guide) f.y = guide.position;
} else if (edge === 'bottom') {
guide = szGuides.filter(g => g.orientation === 'horizontal').sort((a, b) => b.position - a.position)[0];
if (guide) f.y = guide.position - f.height;
}
if (!guide) { showRuleToast('Keine passende Randabstand-Hilfslinie.'); return; }
applyAndCommit([f.id]);
saveToHistory();
refreshUI();
const edgeLabels = { left: 'links', right: 'rechts', top: 'oben', bottom: 'unten' };
sayAfter(`${WandChecks.title(f)} an Randabstand ${edgeLabels[edge]} ausgerichtet.`);
}
function renderFloatingViewControls() {
const el = document.getElementById('fc-view-zone');
if (!el) return;
const pct = getZoomPercent();
const hasSel = getSelectedFrames().length > 0;
let html = '';
html += `<button class="fc-zoom-trigger" onclick="openZoomMenu(this)" title="Zoom-Optionen">${pct}% ${WandIcons.svg('down', 9, 'fc-caret')}</button>`;
html += `<button class="fc-btn fc-btn-icon" onclick="zoomOut()" title="${_zh('Kleiner', 'Rauszoomen')} (${_modKey}−)">${WandIcons.svg('zoom-out')}</button>`;
html += `<button class="fc-btn fc-btn-icon" onclick="zoomIn()" title="${_zh('Grösser', 'Reinzoomen')} (${_modKey}+)">${WandIcons.svg('zoom-in')}</button>`;
html += '<span class="fc-sep"></span>';
html += `<button class="fc-btn" onclick="fitViewAnimated()" title="${_zh('Ganze Wand zeigen', 'Wand einpassen')} (${_modKey}1)">${_zh('Ganz', 'Fit')}</button>`;
if (hasSel && !(window.WandFocus && WandFocus.thing())) {      // one thing: "Fokus" beside 3D does it (home-focus.js)
html += `<button class="fc-btn" onclick="centerSelectionInView()" title="Die Auswahl heranholen (${_modKey}2)">Heranholen</button>`;      // owner: «Auswahl» wird «Heranholen»: not to be taken for "Auswählen"
}
el.innerHTML = html;
}
function renderFloatingSelectionActions() {
const selZone = document.getElementById('fc-sel-zone');
const selDiv = document.getElementById('fc-sel-divider');
if (!selZone || !selDiv) return;
const frames = getSelectedFrames();
const n = frames.length;
if (n === 0) {
selZone.style.display = 'none';
selDiv.style.display = 'none';
return;
}
selZone.style.display = 'flex';
selDiv.style.display = '';
let html = '';
html += `<span class="fc-sel-label">${n} ${n === 1 ? 'Bild' : 'Bilder'}</span>`;
if (n === 1) {
const f = frames[0];
html += `<button class="fc-btn" onclick="centerFrameOnWallOnce(${jsArg(f.id)})" title="${_zh('In die Mitte der Wand', 'Bild auf Wandmitte verschieben')}">${_zh('Mitte der Wand', 'Auf Wandmitte')}</button>`;
}
if (n >= 2) {
const activeGroup = state.selectedGroupId ? getGroupById(state.selectedGroupId) : null;
if (activeGroup) {
const ungroupedInSel = frames.filter(f => !activeGroup.frameIds.includes(f.id) && !getGroupForFrame(f.id));
if (ungroupedInSel.length > 0) {
html += `<button class="fc-btn" onclick="addUngroupedSelectionToActiveGroup()" title="${ungroupedInSel.length} Bilder zu ${escHtml(activeGroup.name)} hinzufügen">+ Zur Gruppe</button>`;
}
}
if (n === 2) {
html += `<button class="fc-btn fc-btn-gap" onclick="createGapRuleFromSelection(getSelectedFrames())" title="${_zh('Der Abstand bleibt beim Verschieben.', 'Aktuellen Abstand als Layout-Regel speichern')}">${_zh('Abstand halten', 'Abstand fixieren')}</button>`;
}
}
if (n >= 2) {
html += `<button class="fc-btn" onclick="centerSelectedGroupOnWallOnce()" title="${_zh('In die Mitte der Wand', 'Auswahl auf Wand zentrieren')}">${_zh('Mitte der Wand', 'Zentrieren')}</button>`;
}
selZone.innerHTML = html;
}
function describeConstraintHumanReadable(c) {
const fa = getFrame(c.frameA), fb = c.frameB ? getFrame(c.frameB) : null;
const faName = fa ? escHtml(fa.name) : '?';
const fbName = fb ? escHtml(fb.name) : '';
if (c.type === 'GAP_H') {
return {
title: 'Abstand fixiert',
frames: fbName ? `${faName} → ${fbName}` : faName,
detail: ` · ${c.value} cm horizontal`,
};
}
if (c.type === 'GAP_V') {
return {
title: 'Abstand fixiert',
frames: fbName ? `${faName} → ${fbName}` : faName,
detail: ` · ${c.value} cm vertikal`,
};
}
if (c.type === 'WALL_CENTER_H') {
return { title: 'Auf Wand zentriert', frames: faName, detail: '' };
}
if (c.type === 'FIXED_BOTTOM_FLOOR') {
return { title: 'Abstand vom Boden', frames: faName, detail: ` · ${c.value} cm` };
}
if (c.type === 'FIXED_TOP_CEILING') {
return { title: 'Abstand von Decke', frames: faName, detail: ` · ${c.value} cm` };
}
const legacyLabels = {
ALIGN_TOP: 'Ausrichtung: Oberkanten',
ALIGN_BOTTOM: 'Ausrichtung: Unterkanten',
ALIGN_LEFT: 'Ausrichtung: Linke Kanten',
ALIGN_RIGHT: 'Ausrichtung: Rechte Kanten',
ALIGN_CENTER_V: 'Ausrichtung: Vertikale Mitte',
ALIGN_CENTER_H: 'Ausrichtung: Horizontale Mitte',
OFFSET_LEFT_EDGE: 'Kantenversatz',
CENTER_ON_FRAME_H: 'Zentriert über',
};
const title = legacyLabels[c.type] || 'Erweiterte Regel';
let frames = faName;
if (fbName) frames += ` ↔ ${fbName}`;
let detail = '';
if (CT[c.type]?.needsVal && c.value !== 0) detail = ` · ${c.value} cm`;
return { title, frames, detail };
}
function buildConstraintTypeOptions() {}
function updateConstraintForm() {}
function populateFrameSelects() {}
function describeConstraint(c, esc = escHtml) {
const def = CT[c.type]; if (!def) return esc(c.type);
if (WandWords.home) return esc(_ruleInWords(c));
const fa = getFrame(c.frameA), fb = c.frameB ? getFrame(c.frameB) : null;
let desc = `${def.label.split('(')[0].trim()}`;
if (fa) desc += `: ${esc(fa.name)}`;
if (fb) desc += ` → ${esc(fb.name)}`;
if (def.needsVal) desc += ` (${c.value} cm)`;
return desc;
}
function updateConstraintList() {
const list = document.getElementById('constraint-list');
if (!state.constraints.length) { list.innerHTML = `<span class="text-muted">${WandWords.say('Keine Layout-Regeln vorhanden')}</span>`; return; }
list.innerHTML = state.constraints.map(c => {
const hr = describeConstraintHumanReadable(c);
return `
      <div class="constraint-item p${c.priority}">
        <div class="constraint-item-body">
          <div class="constraint-item-type">${hr.title}</div>
          <div class="constraint-item-desc">${hr.frames}${hr.detail}</div>
        </div>
        <label class="constraint-toggle"><input type="checkbox" ${c.enabled ? 'checked' : ''} onchange="toggleConstraint(${jsArg(c.id)}, this.checked)"></label>
        <button class="constraint-delete" onclick="deleteConstraint(${jsArg(c.id)})">×</button>
      </div>`;
}).join('');
}
function toggleConstraint(id, enabled) {
const tried = _ruleTried();
const c = state.constraints.find(c => c.id === id); if (c) c.enabled = enabled;
applyAndCommit();
if (tried()) return;
saveToHistory();
refreshAll();
if (c && enabled && c.priority > 2 && !_met(c, new Map(state.frames.map(f => [f.id, f])))) showRuleToast(_zh('Diese Regel lässt sich hier nicht einhalten.', `Diese Regel lässt sich hier nicht einhalten: ${_ruleInWords(c)}.`));
}
function deleteConstraint(id) {
state.constraints = state.constraints.filter(c => c.id !== id);
applyAndCommit();
saveToHistory();
refreshAll();
}
function updateDrillTable() {
const container = document.getElementById('drill-table-container');
const title = document.querySelector('#section-drill-points .section-title');
const rail = window.WandRail && WandRail.isRail(state);
if (title) title.textContent = rail ? _zh('Seile', 'Seile (Galerieschiene)') : _zh('Löcher', 'Bohrpunkte');
const none_ = `<span class="text-muted">${_zh('Keine Bilder', 'Keine Rahmen')}</span>`, screws = rail && !!window.WandLedge && WandLedge.list(state).some(z => WandLedge.screws(z).length);
if (!state.frames.length && !screws) { container.innerHTML = none_; return; }
const cords = !rail ? '' : state.frames.length ? renderRailCordTable() : none_;
if (rail && !screws) { container.innerHTML = cords; return; }
const datums = window.WandDatums ? WandDatums.list(state) : [];
const off = q => (WandExport.noDrill(q, state) ? `<br><b class="off-note">${WandExport.noDrillText({ noDrill: true })}</b>` : '') + (WandExport.hungElsewhere(q, state) ? `<br><b class="off-note">${WandExport.ELSEWHERE}</b>` : '');
const wide = WandMounting.asMeasured(state).wall.width;             // as somebody measured it, where the plan has another width
const none = (name, why) => `<tr class="drill-none"><td>${name}</td><td colspan="${4 + datums.length}">${escHtml(why)}</td></tr>`;
const rows = (rail ? [] : state.frames).flatMap(f => {
const ft = f.frameTypeId ? getFrameType(f.frameTypeId) : null;
const mounts = getFrameHoles(f);
const st = window.WandHardware ? WandHardware.frameStatus(f) : 'measured';
const mark = st === 'measured' ? '' : ` <span class="drill-est" title="${_zh('Aufhänger', 'Aufhängung')} ${WandHardware.STATUS_LABELS[st]}">${_zh('angenommen', '~')}</span>`;
const high = WandShape.noHoles(f), who = label => `<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${f.color};margin-right:4px"></span>${label}${ft ? ` <span style="color:#999">(${escHtml(ft.name)})</span>` : ''}${off(f)}`;
if (WandExport.hangs(f, state)) return [none(who(escHtml(f.name)), 'Hängt schon, kein Loch nötig')];
if (high) return [none(who(escHtml(f.name)), high)];
return mounts.map((m, i) => {
const absX = f.x + m.x, absY = f.y + m.y;
const label = (mounts.length > 1 ? `${escHtml(f.name)} #${i+1}` : escHtml(f.name)) + mark;
return `<tr>
        <td>${who(label)}</td>
        <td class="val">${WandUnits.formatValue(absX)}</td>
        <td class="val">${WandUnits.formatValue(wide - absX)}</td>
        <td class="val">${WandUnits.formatValue(absY)}</td>
        <td class="val">${WandUnits.formatValue(state.wall.height - absY)}</td>${datums.map(d =>
`<td class="val drill-datum">${WandDatums.formatSigned(WandUnits.formatValue(WandDatums.measure(d.orientation, d.positionCm, absX, absY)))}</td>`).join('')}
      </tr>`;
});
}).join('') + (window.WandLedge ? WandLedge.list(state) : []).flatMap(z => (WandExport.hangs(z, state) ? [none(escHtml(z.label), 'Hängt schon, kein Loch nötig')] : WandShape.noHoles(z) ? [none(`${escHtml(z.label)}${off(z)}`, WandShape.noHoles(z))] : WandLedge.screws(z).map((p, i) => `<tr class="drill-ledge">
        <td>${escHtml(z.label)} #${i + 1}${off(z)}</td><td class="val">${WandUnits.formatValue(p.x)}</td><td class="val">${WandUnits.formatValue(wide - p.x)}</td>
        <td class="val">${WandUnits.formatValue(p.y)}</td><td class="val">${WandUnits.formatValue(state.wall.height - p.y)}</td>${datums.map(d =>
`<td class="val drill-datum">${WandDatums.formatSigned(WandUnits.formatValue(WandDatums.measure(d.orientation, d.positionCm, p.x, p.y)))}</td>`).join('')}</tr>`))).join('');
container.innerHTML = `${cords ? `${cords}<div class="section-title" style="margin-top:12px">${_zh('Löcher', 'Bohrpunkte')}</div>` : ''}
    <table class="drill-table">
      <thead><tr><th>${rail ? _zh('Bilderleiste', 'Leiste') : 'Bild'}</th>${_zh('<th>Links</th><th>Rechts</th><th>Decke</th><th>Boden</th>', '<th>X li.</th><th>X re.</th><th>Y Dck</th><th>Y Bod</th>')}${datums.map(d =>
`<th class="drill-datum" title="${escHtml(WandDatums.columnLabel(d))}: + ${d.orientation === 'vertical' ? 'rechts, − links' : 'darüber, − darunter'}">${escHtml(d.label)}</th>`).join('')}</tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <div style="font-size:11px;color:#5f6670;margin-top:4px;">${WandUnits.unitLabel()}${_zh(` · Wand ${WandUnits.formatValue(wide)} breit, ${WandUnits.formatValue(state.wall.height)} hoch`, ` · Σ X=${WandUnits.formatValue(wide)} · Σ Y=${WandUnits.formatValue(state.wall.height)}`)}${rows.includes('drill-est') ? _zh('', ' · ~ = Aufhängung nicht gemessen / geschätzt') : ''}${WandMounting.hookCm(state) ? ` · Bilderhaken ${WandUnits.formatLength(WandMounting.hookCm(state))} eingerechnet` : ''}</div>${WandMounting.widthSaid() ? `<div style="font-size:11px;color:#5f6670;margin-top:4px;"><b>${escHtml(WandMounting.widthSaid())}</b></div>` : ''}`;
}
function renderRailCordTable() {
const cords = WandRail.cords(state);
const rows = cords.flatMap((c, ci) => c.hooks.map((h, hi) => `<tr>
      <td class="val">${hi === 0 ? 'S' + (ci + 1) : ''}</td>
      <td>${escHtml(h.frameName)}${h.point ? ' #' + h.point : ''}${h.measured ? '' : ` <span class="drill-est" title="${_zh('Aufhänger nicht gemessen', 'Aufhängung nicht gemessen')}">${_zh('angenommen', '~')}</span>`}</td>
      <td class="val">${hi === 0 ? WandUnits.formatValue(c.xCm) : ''}</td>
      <td class="val">${WandUnits.formatValue(h.fromRailCm)}</td>
    </tr>`)).join('');
const shared = cords.filter(c => c.hooks.length > 1).length;
const load = WandRail.load(state);
const kg = n => WandUnits.num(n, 1, true);
const loadLine = (load.totalKg > 0 || load.cordMaxKg != null || load.railMaxKgPerM != null)
? `<div class="rail-load-line${load.overloads.length ? ' is-over' : ''}" id="rail-load-line">Gewicht ${kg(load.totalKg)} kg` +
(load.cordMaxKg != null ? ` · schwerstes Seil ${kg(Math.max(0, ...cords.map(c => c.loadKg)))} von ${kg(load.cordMaxKg)} kg` : '') +
(load.railMaxKgPerM != null ? ` · Schiene ${kg(load.railKgPerM)} von ${kg(load.railMaxKgPerM)} kg/m` : '') +
(load.unknownFrames.length ? ` · ${load.unknownFrames.length} Bild${load.unknownFrames.length === 1 ? '' : 'er'} ohne Gewicht` : '') +
(load.overloads.length ? ' · überlastet' : '') + '</div>'
: '';
return loadLine + `<table class="drill-table rail-table">
      <thead><tr><th title="Seil">Seil</th><th>Bild</th><th title="Gleiter in der Schiene, ab linker Wandkante">${_zh('Links', 'X li.')}</th><th title="Haken, gemessen ab der Schiene nach unten">Haken</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <div style="font-size:11px;color:#5f6670;margin-top:4px;">${WandUnits.unitLabel()} · ${cords.length} Seil${cords.length === 1 ? '' : 'e'}${shared ? ` · ${shared} mit mehreren Bildern` : ''} · Haken = ab Schiene (${WandRail.slope(state) ? `${WandUnits.formatValue(WandRail.slope(state).floorCm)} über dem Boden` : `${WandUnits.formatValue(WandRail.get(state).railYCm)} unter der Decke`})${rows.includes('drill-est') ? _zh('', ' · ~ = Aufhängung nicht gemessen') : ''}</div>`;
}
function updateViolations() {
const container = document.getElementById('violations-list');
let allWarnings = [];
if (state.violations && state.violations.length > 0) {
allWarnings.push(...state.violations.map(v => `<div class="violation-item">${WandIcons.svg('warning', 14)} ${v}</div>`));
}
if (isStaircaseWall()) {
const status = getSelectedFramesStaircaseStatus(state.frames);
for (const v of status.violations) {
const icon = WandIcons.svg('warning', 14);
allWarnings.push(`<div class="violation-item staircase-violation">${icon} ${escHtml(v.message)}</div>`);
}
}
if (window.WandChecks) {
const checks = WandChecks.evaluate(state).implicit, cables = checks.find(c => c.check === 'cable-lanes'), flues = checks.find(c => c.check === 'flue-lanes');
for (const f of WandZones.once(cables ? cables.failures : [])) {
allWarnings.push(`<div class="violation-item cable-warning">${WandIcons.svg('warning', 14)} ${escHtml(f.message)} Vor dem Bohren mit einem Ortungsgerät prüfen.</div>`);
}
for (const f of WandZones.once(flues ? flues.failures : [])) allWarnings.push(`<div class="violation-item flue-warning">${WandIcons.svg('warning', 14)} ${escHtml(f.message)}</div>`);
}
container.innerHTML = allWarnings.length
? allWarnings.join('')
: '<span class="text-muted">Keine Warnungen</span>';
updateLayoutChecks();
}
function _fmtSigned(cm) {
const s = WandUnits.formatLength(cm);
return cm > 0 ? '+' + s : s;
}
function _fmtToleranceMm(cm) {
return WandUnits.num(cm * 10);
}
function updateLayoutChecks() {
const list = document.getElementById('layout-check-list');
const summary = document.getElementById('layout-check-summary');
if (!list || !summary || !window.WandChecks) return;
const r = WandChecks.evaluate(state);
const onlyFailed = !!document.getElementById('layout-check-only-failed')?.checked;
const tolInput = document.getElementById('tolerance-input');
if (tolInput && document.activeElement !== tolInput) {
tolInput.value = String(Math.round(r.toleranceCm * 100) / 10);
}
const solverSel = document.getElementById('solver-select');
if (solverSel && window.WandSolver) solverSel.value = WandSolver.getSolverId(state);
const rejected = new Set(state.solverRejected || []);
const s = r.summary;
const implicitFailed = s.implicit - s.implicitPassed;
const softFailed = r.rules.filter(x => x.soft && !x.pass).length;
const onlySoft = !s.allPass && implicitFailed === 0 && softFailed === s.rules - s.rulesPassed;
summary.className = 'lc-summary ' + (s.allPass && !r.warnings ? 'lc-summary-ok' : onlySoft || s.allPass ? 'lc-summary-soft' : 'lc-summary-fail');
summary.textContent = state.frames.length === 0
? _zh('Keine Bilder', 'Keine Rahmen')
: _zh(s.rules ? `${s.rulesPassed} von ${s.rules} ${s.rules === 1 ? 'Regel' : 'Regeln'} erfüllt` : 'Keine Regel', `${s.rulesPassed} / ${s.rules} Regeln erfüllt`) +
(softFailed ? _zh(softFailed === 1 ? ' · 1 Regel hat nachgegeben' : ` · ${softFailed} Regeln haben nachgegeben`, ` · ${softFailed} weiche Regel${softFailed > 1 ? 'n' : ''} nicht ganz erfüllt`) : '') +
(implicitFailed ? _zh(implicitFailed === 1 ? ' · 1 Sache passt nicht' : ` · ${implicitFailed} Sachen passen nicht`, ` · ${implicitFailed} Grundprüfung${implicitFailed > 1 ? 'en' : ''} nicht erfüllt`) : '') +
(r.warnings ? ` · ${r.warnings} Hinweis${r.warnings > 1 ? 'e' : ''}` : '') +
` · ${_zh('Abweichung bis', 'Toleranz')} ${_fmtToleranceMm(r.toleranceCm)} mm`;
const conflictEl = document.getElementById('layout-check-conflict');
const conflictIds = window.WandConflicts ? WandConflicts.current(state) : [];
if (conflictEl) {
conflictEl.style.display = conflictIds.length ? '' : 'none';
conflictEl.innerHTML = conflictIds.length
? `<span>${WandIcons.svg('warning', 14)} ${_zh(`${conflictIds.length} Regeln gehen nicht zusammen.`, `${conflictIds.length} harte Regeln widersprechen sich.`)}</span>
         <button type="button" class="btn btn-small btn-secondary" id="btn-resolve-conflict">${_zh('Klären', 'Konflikt lösen…')}</button>`
: '';
}
renderDecisionLog();
const ICON = { pass: WandIcons.svg('check', 13), fail: WandIcons.svg('close', 12), invalid: WandIcons.svg('warning', 14), warn: WandIcons.svg('warning', 14), soft: '≈' };
const row = (status, frameIds, title, detail) => {
const ids = escHtml((frameIds || []).join(','));
return `<li class="lc-item lc-${status}">
      <button type="button" class="lc-row" data-frame-ids="${ids}" title="${_zh('Zeigen', 'Rahmen auswählen')}">
        <span class="lc-icon" aria-label="${{ pass: 'erfüllt', fail: 'nicht erfüllt', soft: _zh('hat nachgegeben', 'weich, nicht ganz erfüllt'), warn: 'Hinweis' }[status] || 'ungültig'}">${ICON[status]}</span>
        <span class="lc-text"><span class="lc-title">${escHtml(title)}</span>${detail ? `<span class="lc-detail">${detail}</span>` : ''}</span>
      </button></li>`;
};
const ruleRows = r.rules.map(x => {
if (x.status === 'invalid') return { status: x.status, html: row('invalid', x.frameIds, x.label, escHtml(x.message)) };
const softFail = x.soft && !x.pass;
const detail = `${escHtml(x.quantity)}: Soll ${WandUnits.formatLength(x.target)} · Ist ${WandUnits.formatLength(x.actual)}` +
(x.pass ? '' : ` · Δ ${_fmtSigned(x.residual)}`) +
(softFail ? _zh(' · hat nachgegeben', ' · weiche Regel, nicht ganz erfüllt') : '') +
(rejected.has(x.constraintId) ? _zh(' · geht nicht mit einer anderen Regel zusammen', ' · widerspricht anderen harten Regeln') : '');
return { status: x.status, html: row(softFail ? 'soft' : x.status, x.frameIds, x.label, detail) };
});
const implicitRows = r.implicit.map(x => {
const detail = WandZones.once(x.failures).map(f => escHtml(f.message)).join('<br>');
const ids = [...new Set(x.failures.flatMap(f => f.frameIds))];
return { status: x.status, html: row(x.status, ids, x.label, detail) };
});
const all = [...ruleRows, ...implicitRows];
const ordered = [...all.filter(x => x.status !== 'pass'), ...all.filter(x => x.status === 'pass')]
.filter(x => !onlyFailed || x.status !== 'pass');
list.innerHTML = ordered.length
? ordered.map(x => x.html).join('')
: `<li class="text-muted">${onlyFailed ? _zh('Hier passt alles.', 'Keine Abweichungen') : _zh('Noch nichts zu prüfen.', 'Keine Prüfungen')}</li>`;
}
function renderDecisionLog() {
const box = document.getElementById('decision-log');
const list = document.getElementById('decision-log-list');
const sum = document.getElementById('decision-log-summary');
if (!box || !list || !sum) return;
const ds = Array.isArray(state.decisions) ? state.decisions : [];
box.style.display = ds.length ? '' : 'none';
sum.textContent = `Entscheidungen (${ds.length})`;
list.innerHTML = ds.slice().reverse().map(d => {
const when = new Date(d.at).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' });
const rules = (d.conflict || []).map(c => escHtml(c.label)).join(' · ');
const cons = (d.consequences || []).map(t => escHtml(t)).join('; ');
return `<li><span class="lc-title">${escHtml(d.chosen)}</span>
      <span class="lc-detail">${when} · ${_zh('Zur Wahl', 'Konflikt')}: ${rules}${cons ? ` · Folge: ${cons}` : ''}</span></li>`;
}).join('');
}
function _conflictPreviewSvg(base, pos) {
const W = state.wall.width, H = state.wall.height;
const vw = 240, vh = Math.max(60, Math.round(vw * H / W));
const k = vw / W;
let out = `<svg class="conflict-preview" viewBox="0 0 ${vw} ${vh}" width="${vw}" height="${vh}" aria-hidden="true">`;
out += `<rect x="0" y="0" width="${vw}" height="${vh}" fill="#fff" stroke="#cfd6df"/>`;
for (const f of state.frames) {
const a = base[f.id]; if (!a) continue;
out += `<rect x="${(a.x * k).toFixed(1)}" y="${(a.y * k).toFixed(1)}" width="${(f.width * k).toFixed(1)}" height="${(f.height * k).toFixed(1)}" fill="#eef0f4" stroke="#9aa3af" stroke-width="0.8"/>`;
}
for (const f of state.frames) {
const a = base[f.id], b = pos[f.id]; if (!a || !b) continue;
if (Math.abs(a.x - b.x) < 0.05 && Math.abs(a.y - b.y) < 0.05) continue;
out += `<rect x="${(b.x * k).toFixed(1)}" y="${(b.y * k).toFixed(1)}" width="${(f.width * k).toFixed(1)}" height="${(f.height * k).toFixed(1)}" class="conflict-moved" fill="rgba(67,97,238,0.12)" stroke="#4361ee" stroke-width="1.2" stroke-dasharray="3 2"/>`;
}
return out + '</svg>';
}
function openConflictDialog() {
if (!window.WandConflicts) return;
const ids = WandConflicts.current(state);
const ov = document.getElementById('conflict-overlay');
if (!ids.length || !ov) return;
if (window.WandHangMode && WandHangMode.on()) { WandHangMode.conflict = true; return; }      // everything behind that mode is at rest: it says so and brings the dialog when it is left (hang-mode.js)
const newestId = state.ui._conflict ? state.ui._conflict.newestId : null;
const { base, options } = WandConflicts.buildOptions(state, ids, newestId);
state.ui._conflictOptions = { ids, options };
if (window.WandRulePage && WandRulePage.open(ids, options, newestId)) return;      // Zuhause: a page of the sheet, the wall shows what a choice does
const label = id => { const c = state.constraints.find(x => x.id === id); return c ? (escHtml(c.userLabel) || describeConstraint(c)) : escHtml(id); };      // goes into the page as it is
document.getElementById('conflict-intro').textContent =
_zh(`Diese ${ids.length} Regeln gehen nicht zusammen:`, `Diese ${ids.length} harten Regeln können nicht gleichzeitig gelten:`);
document.getElementById('conflict-rules').innerHTML = ids.map(id =>
`<li${id === newestId ? ' class="conflict-new"' : ''}>${label(id)}${id === newestId ? ' <span class="conflict-badge">neu</span>' : ''}</li>`).join('');
document.getElementById('conflict-options').innerHTML = options.map((o, i) => `
    <div class="conflict-option">
      ${_conflictPreviewSvg(base, o.pos)}
      <div class="conflict-option-body">
        <div class="conflict-option-title">${escHtml(o.title)}</div>
        <ul class="conflict-consequences">${o.consequences.map(k => `<li>${escHtml(k.text)}</li>`).join('') || '<li>Keine Verschiebung.</li>'}</ul>
        <button type="button" class="btn btn-small btn-primary" data-conflict-option="${i}">Übernehmen</button>
      </div>
    </div>`).join('');
ov.style.display = 'flex';
ov.querySelector('.conflict-dialog').scrollTop = 0;
ov.querySelector('[data-conflict-option]')?.focus({ preventScroll: true });
}
function closeConflictDialog() {
const ov = document.getElementById('conflict-overlay');
if (ov) ov.style.display = 'none';
if (state.ui) state.ui._conflictOptions = null;
if (window.WandRulePage) WandRulePage.close();
}
function chooseConflictOption(index) {
const pending = state.ui && state.ui._conflictOptions;
const option = pending && pending.options[index];
if (!option) return;
WandConflicts.applyOption(state, pending.ids, option);
closeConflictDialog();
applyAndCommit();
saveToHistory();
refreshAll();
if (window.WandProjects && WandProjects._showToast) WandProjects._showToast(_zh('Deine Wahl gilt.', 'Entscheidung übernommen und protokolliert.'));
if (WandConflicts.current(state).length) setTimeout(() => openConflictDialog(), 0);
}
(function initLayoutChecksUI() {
const list = document.getElementById('layout-check-list');
if (list) list.addEventListener('click', (e) => {
const btn = e.target.closest('.lc-row');
if (!btn) return;
const ids = (btn.dataset.frameIds || '').split(',').filter(id => getFrame(id));
if (!ids.length) return;
state.selectedGroupId = null;
state.selectedFrameId = ids[0];
state.selectedFrameIds = new Set(ids);
updateFrameList(); updateFrameEditor(); renderSelectionActionBar(); render();
});
document.getElementById('layout-check-only-failed')?.addEventListener('change', updateLayoutChecks);
document.getElementById('layout-check-conflict')?.addEventListener('click', (e) => {
if (e.target.closest('#btn-resolve-conflict')) openConflictDialog();
});
document.getElementById('btn-conflict-later')?.addEventListener('click', closeConflictDialog);
document.getElementById('conflict-options')?.addEventListener('click', (e) => {
const btn = e.target.closest('[data-conflict-option]');
if (btn) chooseConflictOption(parseInt(btn.dataset.conflictOption, 10));
});
document.addEventListener('keydown', (e) => {
const ov = document.getElementById('conflict-overlay');
if (e.key === 'Escape' && ov && ov.style.display !== 'none') closeConflictDialog();
});
document.getElementById('solver-select')?.addEventListener('change', (e) => {
const id = e.target.value === 'kiwi' ? 'kiwi' : 'legacy';
state.projectSettings = { ...(state.projectSettings || { unitSystem: 'metric' }), solver: id };
refreshAll();
saveToHistory();
});
const tol = document.getElementById('tolerance-input');
if (tol) tol.addEventListener('change', () => {
const mm = parseFloat(String(tol.value).replace(',', '.'));
const cm = mm / 10;
if (!Number.isFinite(cm) || cm < WandChecks.MIN_TOLERANCE_CM || cm > WandChecks.MAX_TOLERANCE_CM) {
if (window.WandProjects && WandProjects._showToast) WandProjects._showToast(_zh('Möglich sind 0.1 bis 50 mm.', 'Toleranz zwischen 0,1 und 50 mm angeben.'));
tol.value = String(Math.round(WandChecks.getToleranceCm(state) * 100) / 10);   // restore stored value
return;
}
state.projectSettings = { ...(state.projectSettings || { unitSystem: 'metric' }), toleranceCm: cm };
saveToHistory();
updateLayoutChecks();
});
})();
const _inlineOverlay = document.getElementById('inline-edit-overlay');
const _inlineInput   = document.getElementById('inline-edit-input');
let   _inlineCtx     = null; // { dir, frameAId, frameBId, oldVal }
function openInlineGapEdit(gapGroup, svgRect) {
const dir   = gapGroup.dataset.gapDir;
const idA   = gapGroup.dataset.gapA;
const idB   = gapGroup.dataset.gapB;
const val   = parseFloat(gapGroup.dataset.gapVal);
_inlineCtx = { dir, frameAId: idA, frameBId: idB, oldVal: val };
const wrapperRect = document.getElementById('svg-wrapper').getBoundingClientRect();
const labelRect   = gapGroup.getBoundingClientRect();
const cx = labelRect.left + labelRect.width / 2 - wrapperRect.left;
const cy = labelRect.top  + labelRect.height / 2 - wrapperRect.top;
_inlineOverlay.style.left    = cx + 'px';
_inlineOverlay.style.top     = cy + 'px';
_inlineOverlay.style.display = 'flex';
if (WandUnits.tape()) WandUnits.setInputValue(_inlineInput, val);      // feet and inches, typed as well as shown
else { _inlineInput.value = WandUnits.formatValue(val); _inlineInput._wandShown = null; }
_inlineInput.focus();
_inlineInput.select();
}
function closeInlineEdit() {
_inlineOverlay.style.display = 'none';
_inlineCtx = null;
}
function _underSlopeTo(f, axis, by) {
if (!window.WandShape || !WandShape.slope(state.wall)) return null;
const at = t => ({ ...f, [axis]: f[axis] + by * t }), up = t => _aboveSlope(at(t)), out = WandShape.over(f).cm;
let lo = 0, hi = 1, now = Math.max(0, up(0)), from = out;
if (out) { const low = _lowest(up, 0, 1); if (up(low) <= 1e-6) { lo = low; now = from = 0; } }
if (!(WandShape.over(at(1)).cm > from + 0.05)) return null;
for (let i = 0; i < 40; i++) { const t = (lo + hi) / 2; if (up(t) > now) hi = t; else lo = t; }
return by * lo;
}
function _lowest(up, lo, hi) {
if (up(lo) <= up(lo + (hi - lo) * 1e-6)) return lo;
if (up(hi) <= up(hi - (hi - lo) * 1e-6)) return hi;
for (let i = 0; i < 80; i++) { const a = lo + (hi - lo) / 3, b = hi - (hi - lo) / 3; if (up(a) > up(b)) lo = a; else hi = b; }
return (lo + hi) / 2;
}
function _fitsAt(f, axis, to, lo, hi) {
const at = t => ({ ...f, [axis]: f[axis] + t }), fits = t => !WandShape.over(at(t)).cm && (at(t).y < 0 || _aboveSlope(at(t)) <= 1e-6);
if (lo > hi) return null;
let yes = _lowest(t => _aboveSlope(at(t)), lo, hi), no = Math.max(lo, Math.min(hi, to));
if (!fits(yes)) return null;
if (fits(no)) return no;
for (let i = 0; i < 50; i++) { const m = (yes + no) / 2; if (fits(m)) yes = m; else no = m; }
return yes;
}
function _tieBetween(from, to, rules) {
const by = new Map([[from, []]]);
for (const id of by.keys()) {                                      // grows while it is walked
if (id === to) return by.get(id);
for (const c of rules) if (WandRules.referencesAny(c, [id])) for (const q of WandRules.frameIds(c)) if (!by.has(q)) by.set(q, [...by.get(id), c]);
}
return [];
}
const _RIGID = ['GAP_H', 'GAP_V', 'ALIGN_LEFT', 'ALIGN_RIGHT', 'ALIGN_CENTER_H', 'CENTER_ON_FRAME_H', 'OFFSET_LEFT_EDGE', 'ALIGN_TOP', 'ALIGN_BOTTOM', 'ALIGN_CENTER_V'], _PINS = ['WALL_CENTER_H', 'FIXED_BOTTOM_FLOOR', 'FIXED_TOP_CEILING', 'CENTER_AT_FLOOR'];
function _deeperIn(f, was, tol = _DROP_TOL) {
const p = { ...f, x: was.x, y: was.y };
return WandZones.list(state).filter(z => {
if (WandZones.kindOf(z).blocks !== 'frame' || (window.WandLedge && WandLedge.is(z))) return false;
const r = WandZones.expanded(z);
return _overlapDepth(p, r) > _DROP_TOL && [r, z].some(b => _overlapDepth(f, b) > _overlapDepth(p, b) + tol);
});
}
function _movedBy(f, axis, by) {
const q = { ...f, [axis]: f[axis] + by };
if (axis === 'x' && Math.abs(by) > 0.005 && !f.locked) enforceStaircaseLineLock(q);      // does nothing beside the stairs
return q;
}
function _clearTo(f, axis, by, through = false) {
const size = axis === 'x' ? 'width' : 'height', at = t => _movedBy(f, axis, t), mid = z => z[axis] + z[size] / 2 - f[axis] - f[size] / 2;
const slant = axis === 'x' && f.staircaseLineLocked && isStaircaseWall(), n = Math.ceil(Math.abs(by));      // along the line of a staircase it may come clear of the thing above or below it: looked at cm by cm
let end = null;
for (const z of WandZones.list(state)) {
const deep = (t, tol) => _deeperIn(at(t), f, tol).includes(z), most = through ? Math.sign(by) * Math.max(0, Math.min(Math.abs(by), mid(z) * Math.sign(by))) : by;      // deepest where it is level with the middle of the thing
let lo = 0, hi = most;
if (slant) {
let i = through ? 1 : n;
if (through) while (i <= n && !deep(by * i / n)) i++; else if (deep(by)) while (i > 1 && deep(by * (i - 1) / n)) i--; else continue;
if (i > n) continue;
[lo, hi] = [by * (i - 1) / n, by * i / n];
} else if (!deep(most)) continue;
for (let i = 0; i < 40; i++) { const t = (lo + hi) / 2; if (deep(t, 1e-6)) hi = t; else lo = t; }
if (!end || Math.abs(lo) < Math.abs(end.by)) end = { by: lo, zone: z };
}
return end;
}
function _roomFor(f, other, axis, way, cm, rules, giveWay = false) {
const rigid = rules.filter(c => _RIGID.includes(c.type)), side = axis === 'x' ? 'width' : 'height', { hung } = WandMounting.get(state);
const ids = [...WandSolver.tied({ constraints: rigid }, [f.id])].filter(getFrame);      // never the other one: commitInlineGapEdit has named those rules already
const links = id => { const own = rigid.filter(c => WandRules.referencesAny(c, [f.id])); return id === f.id ? [] : own.filter(c => WandSolver.tied({ constraints: rigid.filter(q => q === c || !own.includes(q)) }, [f.id]).has(id)); };
const stops = ids.map(getFrame).map(q => {
const at = (cm, why, more = [], out = false) => ({ q, cm, why, more, out });
if (isFrameFast(q)) return at(0, 'locked');
if (axis === 'y' && q.staircaseLineLocked && isStaircaseWall() && _onStairLine(q)) return at(0, 'line');
if (giveWay && hung[q.id]) return at(0, 'hung');
if (giveWay && axis === 'y' && _standsOn(q)) return at(0, 'ledge');
const pin = rules.find(c => _PINS.includes(c.type) && c.frameA === q.id && (!c.frameB || c.frameB === q.id) && _met(c, _then.at));
const near = q === f && (other[axis] - q[axis]) * way > 0, edge = near ? cm : Math.min(cm, Math.max(0, way < 0 ? q[axis] : state.wall[side] - q[axis] - q[side]));
const min = rules.filter(c => c.type === 'MIN_DIST_EDGE' && c.frameA === q.id && (way < 0) === !['right', 'bottom'].includes(c.edge) && _met(c, _then.at)).sort((a, b) => b.value - a.value)[0], left = min ? Math.max(0, (way < 0 ? q[axis] : state.wall[side] - q[axis] - q[side]) - min.value) : Infinity;
const last = _underSlopeTo(q, axis, way * Math.min(edge, left));
if (pin && !(giveWay && last !== null && Math.abs(last) < 0.05)) return at(0, 'rule', q === f ? [pin] : []);      // where the slope keeps it anyway, releasing the rule would not help
return last !== null ? at(Math.abs(last), 'slope', [], WandShape.over({ ...q, [axis]: q[axis] + last }).cm > 0) : left < edge ? at(left, 'rule', q === f ? [min] : []) : at(edge, 'edge');
});
const end = () => Math.min(...stops.map(p => p.cm));
for (let i = 0, on = true; on && i < 2 * stops.length + 9; i++) { on = false; for (const p of stops) { const z = _clearTo(p.q, axis, way * end()); if (z) { Object.assign(p, { cm: Math.abs(z.by), why: 'zone', zone: z.zone, more: [], out: false }); on = true; } } }
const least = end(), last = stops.filter(p => p.cm < least + 0.05), self = last.filter(p => p.q === f);      // stopped by itself: no rule to another one keeps it from there
return { cm: least, by: least < cm - 1e-9 ? (self.length ? self : last).map(p => ({ f: p.q, why: p.why, zone: p.zone, out: p.out, rules: [...links(p.q.id), ...p.more] })) : [] };
}
function _roomOnStairs(go, f, other, axis, way, existing) {
const line = _lineFrames().map(q => q.id), tied = axis === 'x' && go.cm > 0.05 && line.length ? WandSolver.tied(state, [f.id]) : new Set();
if (!line.some(id => tied.has(id)) || f.locked) return go;
const at = [f.x, f.y], last = state.ui && state.ui._lastSolvedPos, on = existing && existing.enabled, now = f.x - other.x;
try {
_meant = [f.id]; if (existing) existing.enabled = false; f.x += way * go.cm;
const q = solve([f.id]), x = p => (q.pos[p.id] && (q.solved || p !== f) ? q.pos[p.id].x : p.x), cm = Math.max(0, (x(f) - x(other) - now) * way);
if (cm > go.cm - 0.05 || ((q.stop || []).length && !(q.line || []).length)) return go;
[f.x, f.y] = at;
return { cm, by: [{ f, why: 'rule', rules: _slopeRules([f.id], line.filter(id => id !== f.id && tied.has(id)), ['x']) }] };
} finally { _meant = null; [f.x, f.y] = at; if (existing) existing.enabled = on; if (state.ui) state.ui._lastSolvedPos = last; }
}
function _noRoom(sides) {
const by = sides.flatMap(([own, go]) => go.by.map(b => ({ ...b, own }))), C = q => WandChecks.called(q), slope = by.find(b => b.why === 'slope' && !b.out), edge = by.some(b => b.why === 'edge'), worse = by.find(b => b.out), out = slope || edge || worse;
const more = [], uniq = list => [...new Set(list)], put = (list, head) => { const n = list.length; if (n) more.push(`${n === 1 ? 'Eine Regel hält' : `${n} Regeln halten`} ${head}${_rulesEnd(list)}`); };
for (const [own] of sides) {
const mine = by.filter(b => b.own === own && b.rules.length), far = mine.filter(b => b.why === 'slope' || b.why === 'edge');
if (far.length && far.length === mine.length) put(uniq(far.flatMap(b => b.rules)), `${C(own)} und ${C(far[0].f)} zusammen`); else put(uniq(mine.flatMap(b => b.rules)), `${C(own)} hier`);
}
for (const [why, one, many] of [['line', _zh('hält den Abstand zur Treppe und bleibt', 'ist an der Sicherheitslinie fixiert und bleibt'), _zh('halten den Abstand zur Treppe und bleiben', 'sind an der Sicherheitslinie fixiert und bleiben')], ['hung', 'hängt schon und bleibt', 'hängen schon und bleiben'], ['ledge', _zh('steht auf der Bilderleiste und bleibt', 'steht auf der Leiste und bleibt'), _zh('stehen auf der Bilderleiste und bleiben', 'stehen auf der Leiste und bleiben')]]) { const ids = uniq(by.filter(b => b.why === why).map(b => b.f.id)); if (ids.length) more.push(`${_named(ids)} ${ids.length === 1 ? one : many} dort.`); }
const fast = uniq(by.filter(b => b.why === 'locked' && (!out || b.rules.length)).map(b => b.f.id));
if (fast.length) more.push(`${_named(fast)} ${fast.length === 1 ? 'ist' : 'sind'} gesperrt.`);
return { rules: uniq(by.flatMap(b => b.rules)), text: `${slope ? `, sonst ragt ${WandChecks.called(slope.f)} über die Schräge` : edge ? _zh(', sonst ragt ein Bild über den Rand der Wand', ', sonst hängt ein Bild nicht mehr ganz an der Wand') : worse ? `, sonst ragt ${WandChecks.called(worse.f)} noch weiter über die Schräge` : ''}.${more.map(q => ` ${q}`).join('')}` };
}
function _gapPlan(M, N, sg, axis, by, oldVal, room) {
const s = Math.sign(by), need = Math.abs(by), sticks = t => !!window.WandShape && WandShape.over({ ...M, [axis]: M[axis] + t * sg }).cm > 0, FAR = state.wall.width + state.wall.height;
const goM = room(M, N, s * sg, need, false), direct = goM.cm >= need - 1e-9;
if (sticks(0) && sticks(s * goM.cm)) {
const less = room(M, N, -sg, FAR, false), more = room(M, N, sg, FAR, false), t = _fitsAt(M, axis, by * sg, ...(sg > 0 ? [-Math.min(less.cm, Math.max(0, oldVal)), more.cm] : [-more.cm, Math.min(less.cm, Math.max(0, oldVal))]));
if (t !== null && !_deeperIn(_movedBy(M, axis, t), M).length) {
const m = t * sg, p = Math.sign(by - m) || s, rest = Math.abs(by - m), all = room(N, M, -p * sg, rest, true), over = room(N, M, -p * sg, rest + 0.5, true), goN = over.cm < rest ? all : over, end = m + p * goN.cm, short = goN.cm < rest - 1e-9;
if (!direct || Math.abs(by - end) <= 0.2) return { m, n: p * Math.min(rest, goN.cm), end: short ? end : by, sides: [[M, { cm: 0, by: [{ f: M, why: 'slope', rules: [] }] }], [N, goN]] };
} else if (t === null && !direct && ![...less.by, ...more.by].some(b => b.f !== M || !['edge', 'slope'].includes(b.why)) && !WandMounting.get(state).hung[M.id]) return { high: true };
}
const goN = direct ? { cm: 0, by: [] } : room(N, M, -s * sg, need - goM.cm, true), all = goM.cm + goN.cm;
return { m: s * goM.cm, n: s * goN.cm, end: all < need - 1e-9 ? s * all : by, sides: [[M, goM], [N, goN]] };
}
const _bends = c => ['EQUAL_GAPS_H', 'EQUAL_GAPS_V', 'SYMMETRIC_H'].includes(c.type) || (c.type === 'CENTER_AT_FLOOR' && !!c.frameB && c.frameB !== c.frameA);
function _gapTogether(fA, fB, axis, by, oldVal, rules) {
const all = rules.filter(c => _met(c, _then.at)), ids = [...WandSolver.tied({ constraints: all }, [fA.id, fB.id])].filter(getFrame);
if (!all.some(c => _bends(c) && WandRules.referencesAny(c, ids))) return null;
const mine = all.filter(c => WandRules.referencesAny(c, ids)), F = ids.map(getFrame), size = axis === 'x' ? 'width' : 'height', { hung } = WandMounting.get(state), type = axis === 'x' ? 'GAP_H' : 'GAP_V', lead = isFrameFast(fB) ? fA : fB;
const stands = new Map(F.map(q => [q.id, isFrameFast(q) ? 'locked' : axis === 'y' && q.staircaseLineLocked && isStaircaseWall() && _onStairLine(q) ? 'line' : q !== lead && hung[q.id] ? 'hung' : q !== lead && axis === 'y' && _standsOn(q) ? 'ledge' : '']));
const inZone = new Map(), rooms = clear => Object.fromEntries(F.map(q => {
const at = q[axis], to = way => {
const edge = Math.max(0, way < 0 ? at : state.wall[size] - at - q[size]), last = _underSlopeTo(q, axis, way * edge), by = last !== null ? last : way * edge, z = clear ? _clearTo(q, axis, by, true) : null;
if (z) inZone.set(q.id + way, z.zone);
return at + (z ? z.by : by);
}, own = stands.get(q.id) ? [at, at] : [to(-1), to(1)], free = [-Infinity, Infinity];
return [q.id, axis === 'x' ? { x: own, y: free } : { x: free, y: own }];
}));
let room = rooms(false);
const G = Object.fromEntries(F.map(q => [q.id, { x: [-1e5, 1e5], y: [-1e5, 1e5] }]));
const put = (v, kept = mine, box = room) => {
if (!WandSolver.isKiwiAvailable()) return null;
const gap = { id: '~gap', type, frameA: fA.id, frameB: fB.id, value: oldVal + v, priority: 1, enabled: true }, list = [gap, ...kept], r0 = Object.fromEntries(F.map(q => [q.id, { x: box[q.id].x.map((n, i) => (Number.isFinite(n) ? n : G[q.id].x[i])), y: box[q.id].y.map((n, i) => (Number.isFinite(n) ? n : G[q.id].y[i])) }]));
let r;
try { r = _ksSolve({ ...state, frames: F.map(q => ({ ...q, locked: false })), constraints: list }, { may: new Set(ids), hold: new Set(kept.map(c => c.id)), room: r0 }, false); } catch (e) { return null; }
const at = new Map(F.map(q => [q.id, { ...q, [axis]: r.pos[q.id][axis] }])), inside = F.every(q => at.get(q.id)[axis] > r0[q.id][axis][0] - 0.005 && at.get(q.id)[axis] < r0[q.id][axis][1] + 0.005);
return inside && list.every(c => _evaluateRule(c, at, state.wall, 0.005).pass) ? new Map(ids.map(id => [id, at.get(id)[axis]])) : null;
};
let there = put(by);
if (there && F.some(q => _deeperIn(_movedBy(q, axis, there.get(q.id) - q[axis]), q).length)) there = null;
if (!there) { room = rooms(true); there = put(by); }
if (there) return { to: there, end: by, rules: [], stops: [] };
let lo = 0, hi = by, to = new Map(F.map(q => [q.id, q[axis]]));
for (let i = 0; i < 30; i++) { const v = (lo + hi) / 2, p = put(v); if (p) { lo = v; to = p; } else hi = v; }
const beyond = lo + Math.sign(by) * Math.min(0.3, Math.abs(by - lo)), open = q => put(beyond, mine, { ...room, [q.id]: G[q.id] });
const at = q => room[q.id][axis].some(v => Math.abs(v - to.get(q.id)) < 0.02), tight = F.filter(at), alone = tight.filter(open);
let less = mine;
if (!put(beyond, [])) less = []; else for (const c of [...mine].sort((a, b) => _bends(b) - _bends(a))) { const rest = less.filter(q => q !== c); if (!put(beyond, rest)) less = rest; }
const inWay = q => [-1, 1].filter((w, i) => Math.abs(room[q.id][axis][i] - to.get(q.id)) < 0.02).map(w => inZone.get(q.id + w)).find(Boolean);
const why = q => stands.get(q.id) || (inWay(q) ? 'zone' : WandShape.slope(state.wall) && room[q.id][axis].some((v, i) => Math.abs(v - to.get(q.id)) < 0.02 && Math.abs(v - (i ? state.wall[size] - q[size] : 0)) > 0.02) ? 'slope' : 'edge');
return { to, end: lo, rules: less, stops: (alone.length ? alone : tight).map(q => ({ f: q, why: why(q), zone: inWay(q), out: !stands.get(q.id) && WandShape.over({ ...q, [axis]: to.get(q.id) }).cm > 0, rules: [] })) };
}
function _leftPlace(was) {
const { hung } = WandMounting.get(state), gone = f => { const p = was.get(f.id); return p && Math.hypot(f.x - p.x, f.y - p.y) > 0.05; }, F = state.frames.filter(gone), up = F.filter(f => hung[f.id]).map(f => f.id);
const off = !window.WandLedge ? [] : F.filter(f => WandLedge.under({ ...f, ...was.get(f.id) }) && !WandLedge.under(f)).map(f => f.id);
const rail = window.WandRail && WandRail.isRail(state) ? WandRail.get(state).railYCm : -Infinity, high = F.filter(f => f.y < rail - 0.05 && was.get(f.id).y >= rail - 0.05).map(f => f.id);
return [up.length && `${_named(up)} ${up.length === 1 ? 'hängt schon und ist' : 'hängen schon und sind'} im Plan jetzt an einer anderen Stelle.`,
off.length && `${_named(off)} ${off.length === 1 ? 'steht' : 'stehen'} nicht mehr auf der ${_zh('Bilderleiste', 'Leiste')}.`,
high.length && `${_named(high)} ${high.length === 1 ? 'reicht' : 'reichen'} jetzt über die Schiene.`].filter(Boolean).join(' ');
}
function commitInlineGapEdit(leaving) {
if (!_inlineCtx) return;
let newVal = _inlineInput._wandShown && _inlineInput.value === _inlineInput._wandShown.text ? _inlineCtx.oldVal : WandUnits.parseNumberInput(_inlineInput.value);
if (isNaN(newVal) || newVal < 0) { WandUnits.sayUnread(_inlineInput); closeInlineEdit(); return; }
const { dir, frameAId, frameBId, oldVal: shown } = _inlineCtx;
if (Math.abs(newVal - shown) < 0.01) { closeInlineEdit(); return; }      // the figure on the label is rounded: it only tells whether another one was typed
const fA = getFrame(frameAId);
const fB = getFrame(frameBId);
if (!fA || !fB) { closeInlineEdit(); return; }
const fastA = isFrameFast(fA), fastB = isFrameFast(fB);
if (fastA && fastB) {
closeInlineEdit();
showRuleToast(`„${fA.name}“ und „${fB.name}“ sind gesperrt. ${_zh('Entsperr eines davon.', 'Entsperre eines davon, dann lässt sich der Abstand ändern.')}`);
return;
}
const axis = dir === 'h' ? 'x' : 'y', side = dir === 'h' ? 'width' : 'height', apartNow = () => Math.round((fB[axis] - fA[axis] - fA[side]) * 1e6) / 1e6 + 0, oldVal = apartNow();      // reckoned from where they hang: a centred A4 has half millimetres
const gapType = dir === 'h' ? 'GAP_H' : 'GAP_V', existing = state.constraints.find(c => c.type === gapType && ((c.frameA === frameAId && c.frameB === frameBId) || (c.frameA === frameBId && c.frameB === frameAId)));
const fixedBy = id => _rulesNow([id]).rules.filter(c => c !== existing && WandRules.axis(c, CT) === axis);
const kept = c => WandSolver.getSolverId(state) === 'kiwi' || !_isKiwiOnlyRule(c) || _met(c, _then.at);      // the older reckoning knows those only while they are met
const chain = _tieBetween(fA.id, fB.id, fixedBy(fA.id).filter(c => _RIGID.includes(c.type)));
const holds = rules => { const n = rules.length; closeInlineEdit(); sayHeld({ rules, text: `${n === 1 ? 'Eine Regel hält' : `${n} Regeln halten`} diesen Abstand${_rulesEnd(rules)} Abstand: ${WandUnits.formatLength(oldVal)}` }); };
if (chain.length) { holds(chain); return; }
const no = (text, rules = []) => {
sayHeld({ rules, text });
if (leaving || rules.length) closeInlineEdit();        // beside "Regel lösen" no field: leaving it would say the same again
else { _inlineInput.select(); _inlineInput.dispatchEvent(new Event('change', { bubbles: true })); }      // home-ui.js marks it as a fresh figure: the next click must not take the mark away
};
const M = fastB ? fA : fB, N = fastB ? fB : fA, sg = fastB ? -1 : 1, by = newVal - oldVal, between = `Zwischen „${fA.name}“ und „${fB.name}“`;
const room = (f, other, way, cm, giveWay) => _roomOnStairs(_roomFor(f, other, axis, way, cm, fixedBy(f.id).filter(kept), giveWay), f, other, axis, way, existing);
const bent = _gapTogether(fA, fB, axis, by, oldVal, _rulesNow([fA.id, fB.id]).rules.filter(c => c !== existing && kept(c) && WandRules.axis(c, CT) === axis)), go = bent || _gapPlan(M, N, sg, axis, by, oldVal, room);
let refuse = null;
const wish = newVal;                                      // as it was typed
const block = (bent ? bent.stops : (go.sides || []).flatMap(([, g]) => g.by)).filter(b => b.why === 'zone').map(b => b.zone)[0] || null;      // one of them sticks into the free space of it already
if (go.high) return no(`„${M.name}“ ragt schon über die Schräge. Schieb es zuerst darunter.`);
if (Math.abs(by - go.end) > 1e-9) {
const fits = Math.max(0, oldVal + go.end), most = `${between} ${by > go.end ? `passen höchstens ${WandUnits.formatLength(fits)}` : `müssen mindestens ${WandUnits.formatLength(fits)} bleiben`}`;
if (Math.abs(by - go.end) > 0.2) {
const n = bent ? bent.rules.length : 0, { text, rules } = _noRoom(bent ? [[fB, { by: bent.stops }]] : [...go.sides].sort((p, q) => (q[0] === fB) - (p[0] === fB)));
refuse = () => (block ? no(`${WandChecks.called(block.label)} ist im Weg. ${Math.abs(fits - oldVal) < 0.05 ? `Abstand: ${WandUnits.formatLength(oldVal)}` : `Möglich sind ${WandUnits.formatLength(fits)}.`}`)
: !bent ? no(`${most}${text}`, rules) : n && !bent.stops.length ? holds(bent.rules)
: no(`${most}${text}${n ? ` ${n === 1 ? 'Eine Regel hält' : `${n} Regeln halten`} die Bilder zusammen${_rulesEnd(bent.rules)}` : ''}`, bent.rules));
if (!WandZones.list(state).length || Math.abs(fits - oldVal) < 0.05) return refuse();
}
newVal = fits;                                         // the figure named above is rounded: typed as it stands there it is taken
if (Math.abs(newVal - oldVal) < 0.01 && !(go.m && go.n)) { closeInlineEdit(); return; }
}
const back = _noteFrames(), ruled = existing && existing.value;
let sent, movedId, aim;
const step = (to, value) => {
for (const [id, v] of to) getFrame(id)[axis] = v;
if (existing) existing.value = existing.frameA === frameAId ? value : -(value + fA[side] + fB[side]);
const ids = [...to.keys()];
aim = to;
movedId = ids.includes(M.id) || !ids.length ? M.id : N.id;
sent = _askedNow([frameBId, frameAId]);
_inHand = [frameAId, frameBId];
try { applyAndCommit(ids.length > 1 ? ids : movedId, undefined, undefined, ids.length > 1 ? ids : null); } finally { _inHand = []; }
};
const both = (m, n) => new Map([[M, m * sg], [N, -n * sg]].filter(([, v]) => Math.abs(v) > 1e-9).map(([f, v]) => [f.id, back.at.get(f.id)[axis] + v])), undone = () => { if (existing) existing.value = ruled; back(); };
step(bent ? new Map([...bent.to].filter(([id, v]) => Math.abs(v - getFrame(id)[axis]) > 0.005)) : both(go.m, go.n), newVal);
const wrong = () => {
const from = [...back.at.values()], shoved = state.frames.filter(f => { const p = back.at.get(f.id); return isFrameFast(f) && p && Math.hypot(f.x - p.x, f.y - p.y) > 0.05; }), out = shoved.length ? [] : applyAndCommit.out;
const above = shoved.length || out.length || !window.WandShape ? [] : state.frames.filter(f => { const p = back.at.get(f.id); return p && WandShape.over(f).cm > WandShape.over({ ...f, ...p }).cm + 0.05; }).map(f => f.id);
const onto = existing && !shoved.length && !out.length && !above.length && WandSolver.getSolverId(state) === 'kiwi' ? WandSolver.shovedOn(state, from, undefined, true) : [];
const deep = state.frames.flatMap(f => { const p = back.at.get(f.id); return p ? _deeperIn(f, p) : []; });
const line = onto.length || shoved.length || out.length || above.length ? [] : applyAndCommit.line;
return onto.length || shoved.length || out.length || above.length || line.length || deep.length ? { onto, shoved, out, above, line, deep } : null;
};
const firm = !bent && (WandMounting.get(state).hung[N.id] || (axis === 'y' && _standsOn(N))), there = v => Math.abs(apartNow() - v) <= 0.1 && !(firm && Math.abs(N[axis] - back.at.get(N.id)[axis]) > 0.05), bad = wrong();
if (bad || !there(newVal)) {
const said = applyAndCommit.said, asked = [fB, fA].filter(f => Math.abs(f[axis] - sent.get(f.id)[axis]) > 0.05), zones = WandZones.list(state).filter(z => WandZones.kindOf(z).blocks === 'frame');
const why = asked.map(f => _inTheWay(f, dir)).find(t => t.endsWith(' ist im Weg.')), lies = zones.find(z => [...aim].some(([id, v]) => { const f = { ...getFrame(id), ...back.at.get(id) }, r = WandZones.expanded(z); return _overlapDepth(_movedBy(f, axis, v - f[axis]), r) > _overlapDepth(f, r) + _DROP_TOL; }));
const sentBy = [...(said && said.held ? said.by.rules : []), ...(go.sides || []).flatMap(([, g]) => g.by.flatMap(b => b.rules))];      // the one that sent the other of the two there
undone();
let can = null, near = block || (bad && bad.deep[0]) || null, got = false;              // `got`: the step stands
for (const goal of bent || !zones.length ? [] : refuse ? [wish, newVal] : [newVal]) {
if (got) break;
const on = existing && existing.enabled, tried = (m, n) => { const v = oldVal + m + n; step(both(m, n), v); return !wrong() && there(v) ? v : null; };
if (existing) existing.enabled = false;              // else it would push the other one where this one is stopped
const went = (m, n) => { step(both(m, n), goal); const r = [(M[axis] - back.at.get(M.id)[axis]) * sg, (back.at.get(N.id)[axis] - N[axis]) * sg]; near = near || zones.find(z => [...WandSolver.tied(state, [fA.id, fB.id])].some(id => getFrame(id) && _atZone(getFrame(id), z, dir))); undone(); return r; };
let [m] = went(go.m, go.n), n, more = null;
const rest = goal - oldVal - m;
[m, n] = went(m, room(N, M, -Math.sign(rest) * sg, Math.abs(rest), true).cm * Math.sign(rest));
if (existing) { existing.enabled = on; rememberRules(); }      // as before the try: else the next drawing takes it for a step, and a soft rule brings somebody back in a step that was refused
if (Math.abs(m + n) > 0.05) { more = tried(m, n); got = more !== null && there(goal); if (!got) undone(); }
if (more !== null && (more < 0 || !(why || lies || near))) more = null;      // a figure to type, and one that a thing on the wall has left
if (more !== null && (can === null || (more - can) * by > 0)) can = more;
if (got && refuse && goal === wish) { refuse = null; newVal = wish; }
}
if (refuse && got) { undone(); refreshAll(); return refuse(); }
if (!got) {
closeInlineEdit(); refreshAll();
const { onto, shoved, out, above, line } = bad || {}, stop = lies || near, zone = why || (stop && `${WandChecks.called(stop.label)} ist im Weg.`);
if (bad && (!zone || onto.length || shoved.length || line.length)) {
const far = [...shoved.map(f => f.id), ...out, ...above, ...line], tie = c => c.enabled !== false && c !== existing && WandRules.axis(c, CT) === axis && WandRules.referencesAny(c, far) && (c.priority <= 2 || _met(c, back.at));
const rules = [...new Set([existing, ...(far.length ? state.constraints.filter(tie) : sentBy.filter(c => c !== existing))].filter(Boolean))], n = rules.length;
sayHeld({ rules, text: `${_notHere()} ${out.length ? `${_named(out)} ${out.length === 1 ? 'käme' : 'kämen'} über den Rand der Wand.` : above.length ? `${_named(above)} ${above.length === 1 ? 'käme' : 'kämen'} über die Schräge.` : onto.length ? _ontoText(onto) : line.length ? _fixedText(line) : `${_named(shoved.map(f => f.id))} ${shoved.length === 1 ? 'ist gesperrt und müsste' : 'sind gesperrt und müssten'} sich verschieben.`}${n ? ` ${n === 1 ? 'Eine Regel hält' : `${n} Regeln halten`} die Bilder zusammen${_rulesEnd(rules)}` : ''}` });
return;
}
const held = !bad && said && said.held && !(bent && lies) ? said.by : null;      // not who was fetched back: that is undone; nor what a window that stopped one of them did to the others by the rule
sayHeld({ rules: held ? held.rules : [], text: `${held ? held.text : zone || _inTheWay(getFrame(movedId), dir)} ${can === null ? `Abstand: ${WandUnits.formatLength(oldVal)}` : `Möglich sind ${WandUnits.formatLength(can)}.`}` });
return;
}
}
if (refuse) { undone(); refreshAll(); return refuse(); }
const { said, over } = applyAndCommit;                 // refreshAll reckons once more, then there is nothing to say
saveToHistory();
closeInlineEdit();
refreshAll();
const p = back.at.get(N.id), gone = N[axis] - p[axis], aside = Math.abs(gone) > 0.05 && `${WandChecks.called(N)} ist dafür nach ${dir === 'h' ? (gone < 0 ? 'links' : 'rechts') : gone < 0 ? 'oben' : 'unten'} gerückt.`;
const under = go.m * by < 0 && !WandShape.over(M).cm && `${WandChecks.called(M)} ${_zh('ist', 'hängt')} jetzt unter der Schräge.`;      // it went the other way than for the distance
const now = _touchingPairs().find(p => p.ids.includes(movedId) && !(p.ids.includes(frameAId) && p.ids.includes(frameBId)));
const gap = `Abstand: ${WandUnits.formatLength(apartNow())}`;
const text = !now ? (over ? `${gap}. ${over}` : gap)
: now.d < -0.05 ? `${gap}. Jetzt liegen „${now.a}“ und „${now.b}“ übereinander.`
: over ? `${gap}. ${over}` : `${gap}. Jetzt ist zwischen „${now.a}“ und „${now.b}“ kein Platz mehr.`;
const lie = WandSolver.shovedOn(state, [...back.at.values()], undefined, true), deep = lie.filter(q => _overlapDepth(getFrame(q.id), q.zone) > _DROP_TOL), close = lie.filter(q => !deep.some(o => o.id === q.id));
const onto = [/jetzt auf „/.test(text) ? '' : _onText(deep), _nearText(close)].filter(Boolean).join(' ');      // the older reckoning stops at no window, and a soft rule may bring one back over a sofa
const rest = said ? said.rest : [], more = [aside, under, onto, _leftPlace(back.at), ...rest.map(q => q.text)].filter(Boolean);
if (more.length) sayHeld({ rules: [...new Set(rest.flatMap(q => q.rules))], text: `${text}${text.endsWith('.') ? '' : '.'} ${more.join(' ')}` }); else showRuleToast(text);
}
function _touchingPairs() {
const out = [], F = state.frames;
for (let i = 0; i < F.length; i++) for (let j = i + 1; j < F.length; j++) {
const p = F[i], q = F[j], d = Math.max(q.x - p.x - p.width, p.x - q.x - q.width, q.y - p.y - p.height, p.y - q.y - q.height);
if (d < 1) out.push({ ids: [p.id, q.id], a: p.name, b: q.name, d });
}
return out;
}
_inlineInput.addEventListener('keydown', (e) => {
if (e.key === 'Enter') { e.preventDefault(); commitInlineGapEdit(); }
if (e.key === 'Escape') { e.preventDefault(); closeInlineEdit(); }
e.stopPropagation(); // prevent canvas shortcuts
});
_inlineInput.addEventListener('blur', () => {
setTimeout(() => { if (_inlineCtx) commitInlineGapEdit(true); }, 100);
});
document.getElementById('wall-svg').addEventListener('click', (e) => {
const gapGroup = e.target.closest('.gap-label-click');
if (gapGroup) {
e.stopPropagation();
openInlineGapEdit(gapGroup, e.target);
}
});
document.getElementById('wall-svg').addEventListener('dblclick', (e) => {
const frameG = e.target.closest('[data-frame-id]');
if (!frameG) return;
const fid = frameG.dataset.frameId;
const f = getFrame(fid);
if (!f) return;
const grp = (typeof getGroupForFrame === 'function') ? getGroupForFrame(fid) : null;
if (grp) return;
selectFrame(fid);
const feX = document.getElementById('fe-x');
if (feX) { feX.focus(); feX.select(); }
});
function handleUnitSystemChange(newSystem) {
if (newSystem !== 'metric' && newSystem !== 'imperial') return;
WandUnits.setSystem(newSystem);
updateWallDimInputs();
saveToHistory();
refreshUI();
}
function updateWallDimInputs() {
const d = v => WandUnits.isImperial() ? 2 : Math.abs(v - Math.round(v)) < 1e-6 ? 0 : undefined;
WandUnits.setInputValue('wall-width', state.wall.width, d(state.wall.width));
WandUnits.setInputValue('wall-height', state.wall.height, d(state.wall.height));
}
function updateUnitSystemUI() {
const sel = document.getElementById('unit-system-select');
if (sel) sel.value = WandUnits.getSystem();
updateWallDimInputs();
_typeEditorUnit();
updateCentreLineUI(true);
}
window.handleUnitSystemChange = handleUnitSystemChange;
window.updateUnitSystemUI = updateUnitSystemUI;
document.getElementById('toggle-constraints').onchange = (e) => { state.showConstraintLines = e.target.checked; render(); };
document.getElementById('toggle-drills').onchange      = (e) => { state.showDrillPoints = e.target.checked; render(); };
document.getElementById('toggle-dims').onchange        = (e) => { state.showDimensions = e.target.checked; render(); };
document.getElementById('toggle-images').onchange      = (e) => { state.showImages = e.target.checked; render(); };
document.getElementById('btn-clear').onclick = () => {
if (window.WandHome && WandHome.on()) { if (!state.frames.length && !state.guides.length) return; _clearAll(); WandImagePool.showUndoToast('Diese Wand ist ohne Bilder.', () => undo(), 7000); return; }
WandDialogs.confirm('Alle Bilder, Regeln und Hilfslinien dieser Wand löschen?\n\nMit „Rückgängig“ kommen sie zurück.', { ok: 'Alles löschen', danger: true }, _clearAll);
};
function _clearAll() {
state.frames = []; state.constraints = [];
state.guides = []; state.guideLocks = []; state.selectedGuideId = null;
state.nextGuideId = 1; state.nextGuideLockId = 1;
state.groups = []; state.nextGroupId = 1; state.selectedGroupId = null;
state.selectedFrameId = null; state.selectedFrameIds = new Set(); state.nextConstraintId = 1; state.violations = [];      // nextFrameId and nextTypeId go on: see restoreSnapshot; a type id handed out twice would be adopted by pictures on other walls
saveToHistory();
closeTypeEditor(); render(); updateFrameList(); updateFrameEditor(); updateConstraintList(); updateFrameTypeList(); updateDrillTable(); updateViolations();
if (window.renderGuidesPanel) renderGuidesPanel();
if (window.renderGuideLocksPanel) renderGuideLocksPanel();
}
function _setPrintTitle(t) { const el = document.getElementById('print-title'); if (el) el.textContent = t; }
document.getElementById('btn-print-close').onclick = () => { document.getElementById('print-overlay').style.display = 'none'; };
document.getElementById('btn-load-example').onclick = loadExample;
function populateExampleBilderwand(goOn = false) {
state.frames = []; state.constraints = []; state.frameTypes = [];
state.selectedFrameId = null; state.selectedFrameIds = new Set();
if (!goOn) state.nextFrameId = state.nextConstraintId = state.nextTypeId = 1;
state.wall = { width: 430, height: 242, type: 'flat', staircase: { inputMode: 'points', startXcm: 0, startYcm: 201.5, endXcm: 430, endYcm: 72.5, runCm: 430, riseCm: 129, diagonalLengthCm: 449, risePercent: 30, direction: 'ascending', safetyDistanceCm: 20, showSafetyLine: true, showSafetyBand: true, snapToSafetyLine: true },
zones: [{ id: 'z1', kind: 'furniture', label: 'Stuhllehnen', x: 0, y: 242 - 80, width: 430, height: 80, clearanceCm: 10, furniture: null }], hanging: { method: 'drill', railYCm: 3, cordMaxKg: null, railMaxKgPerM: null } };
const types = [
{ name:'Typ A', shortSide:52,   longSide:72,   mountOffsetPortrait:11.3, mountOffsetLandscape:11.0 },
{ name:'Typ B', shortSide:52,   longSide:52,   mountOffsetPortrait:7.2,  mountOffsetLandscape:7.2  },
{ name:'Typ C', shortSide:32,   longSide:42,   mountOffsetPortrait:7.3,  mountOffsetLandscape:7.3  },
{ name:'Typ D', shortSide:14.8, longSide:19.7, mountOffsetPortrait:3.2,  mountOffsetLandscape:3.2  },
{ name:'Typ E', shortSide:33.2, longSide:43.2, mountOffsetPortrait:7.2,  mountOffsetLandscape:7.2  },
];
for (const td of types) state.frameTypes.push(createFrameType({ ...td,
hardware: { type: 'sawtooth', dropCm: td.mountOffsetPortrait, insetCm: null, measured: true, measuredUnderLoad: false } }));
const [ftA, ftB, ftC, ftD, ftE] = state.frameTypes;
const fd = [
{ name:'Bild 1', typeId:ftA.id, orient:'portrait',  x:189,   y:80    },
{ name:'Bild 2', typeId:ftA.id, orient:'landscape', x:97,    y:80    },
{ name:'Bild 3', typeId:ftA.id, orient:'portrait',  x:261,   y:71.2  },
{ name:'Bild 4', typeId:ftB.id, orient:'portrait',  x:180,   y:18    },
{ name:'Bild 5', typeId:ftC.id, orient:'portrait',  x:114.6, y:28    },
{ name:'Bild 6', typeId:ftE.id, orient:'landscape', x:265.4, y:28    },
{ name:'Bild 7', typeId:ftD.id, orient:'portrait',  x:323,   y:56.2  },
{ name:'Bild 8', typeId:ftD.id, orient:'portrait',  x:89.8,  y:39.15 },
];
for (const [i, d] of fd.entries()) {
const f = createFrame({ name: d.name, color: FRAME_COLORS[i], orientation: d.orient, x: d.x, y: d.y });
applyTypeToFrame(f, d.typeId, d.orient);
state.frames.push(f);
}
const fid = name => state.frames.find(f => f.name === name).id;
state.constraints.push({ id:'c'+state.nextConstraintId++, type:'ALIGN_TOP',      priority:1, frameA:fid('Bild 1'), frameB:fid('Bild 2'), value:0,  userLabel:'B1 ↑ = B2 ↑', enabled:true });
state.constraints.push({ id:'c'+state.nextConstraintId++, type:'ALIGN_BOTTOM',   priority:1, frameA:fid('Bild 4'), frameB:fid('Bild 5'), value:0,  userLabel:'B4 ↓ = B5 ↓', enabled:true });
state.constraints.push({ id:'c'+state.nextConstraintId++, type:'ALIGN_TOP',      priority:1, frameA:fid('Bild 5'), frameB:fid('Bild 6'), value:0,  userLabel:'B5 ↑ = B6 ↑', enabled:true });
state.constraints.push({ id:'c'+state.nextConstraintId++, type:'ALIGN_CENTER_V', priority:1, frameA:fid('Bild 5'), frameB:fid('Bild 8'), value:0,  userLabel:'B8 Mitte = B5 Mitte', enabled:true });
state.constraints.push({ id:'c'+state.nextConstraintId++, type:'WALL_CENTER_H',      priority:2, frameA:fid('Bild 1'), frameB:null,          value:0,  userLabel:'B1 zentriert', enabled:true });
state.constraints.push({ id:'c'+state.nextConstraintId++, type:'FIXED_BOTTOM_FLOOR', priority:2, frameA:fid('Bild 1'), frameB:null,          value:90, userLabel:'B1 UK 90 cm v. Boden', enabled:true });
state.constraints.push({ id:'c'+state.nextConstraintId++, type:'OFFSET_LEFT_EDGE',   priority:2, frameA:fid('Bild 1'), frameB:fid('Bild 4'), value:-9, userLabel:'B4 li = B1 li −9 cm', enabled:true });
state.constraints.push({ id:'c'+state.nextConstraintId++, type:'CENTER_ON_FRAME_H',  priority:2, frameA:fid('Bild 3'), frameB:fid('Bild 6'), value:0,  userLabel:'B6 über B3 zentriert', enabled:true });
state.constraints.push({ id:'c'+state.nextConstraintId++, type:'GAP_H', priority:2, frameA:fid('Bild 2'), frameB:fid('Bild 1'), value:20, userLabel:'B2→B1: 20 cm', enabled:true });
state.constraints.push({ id:'c'+state.nextConstraintId++, type:'GAP_H', priority:2, frameA:fid('Bild 1'), frameB:fid('Bild 3'), value:20, userLabel:'B1→B3: 20 cm', enabled:true });
state.constraints.push({ id:'c'+state.nextConstraintId++, type:'GAP_H', priority:2, frameA:fid('Bild 3'), frameB:fid('Bild 7'), value:10, userLabel:'B3→B7: 10 cm', enabled:true });
state.constraints.push({ id:'c'+state.nextConstraintId++, type:'GAP_H', priority:2, frameA:fid('Bild 8'), frameB:fid('Bild 5'), value:10, userLabel:'B8→B5: 10 cm', enabled:true });
state.constraints.push({ id:'c'+state.nextConstraintId++, type:'GAP_V', priority:2, frameA:fid('Bild 4'), frameB:fid('Bild 1'), value:10, userLabel:'B4↓→B1↑: 10 cm', enabled:true });
state.constraints.push({ id:'c'+state.nextConstraintId++, type:'GAP_V', priority:2, frameA:fid('Bild 6'), frameB:fid('Bild 3'), value:10, userLabel:'B6↓→B3↑: 10 cm', enabled:true });
state.constraints.push({ id:'c'+state.nextConstraintId++, type:'GAP_V', priority:2, frameA:fid('Bild 6'), frameB:fid('Bild 7'), value:-5, userLabel:'B7 5 cm über B6↓', enabled:true });
}
function _wallUntouched() {
const w = state.wall;
return !state.frames.length && !WandZones.list(state).length && !(state.guides || []).length && !(w.datums || []).length
&& w.width === 430 && w.height === 242 && !w.widthConfirmed && w.type !== 'staircase' && !w.slope && !w.color && !w.studs && (w.hanging || {}).method !== 'rail';
}
function loadExample() {
if (window.WandWalls && WandWalls.list(state).length > 1) {
if (window.WandProjects && WandProjects._showToast) WandProjects._showToast(_zh('Das Beispiel geht nur in einem Projekt mit einer Wand.', 'Das Beispiel ersetzt Rahmentypen und Bilder. In einem Projekt mit mehreren Wänden lässt es sich nicht laden. Lege dafür ein neues Projekt an.'));
return;
}
if ((state.variants || []).length > 1) {
WandProjects._showToast(_zh('Das Beispiel geht nur in einem Projekt mit einer Idee.', 'Das Beispiel würde die Wand für alle Varianten ersetzen. Lege dafür ein neues Projekt an.'));
return;
}
if (window.WandHome && WandHome.on() && !_wallUntouched()) {
WandDialogs.confirm('Es ersetzt alles an dieser Wand: Bilder, Möbel, Masse und was eingebaut ist.\n\n„Rückgängig“ holt es zurück, aber nur gleich danach.',
{ title: 'Beispiel laden?', ok: 'Beispiel laden', danger: true, calm: true },
() => { _loadExample(); WandImagePool.showUndoToast('Das Beispiel ist jetzt an der Wand.', () => undo(), 7000); });
return;
}
if (state.frames.length > 0) {
if (window.WandProjects && WandProjects.hasUnsavedChanges()) WandProjects.confirmDiscardChanges('Laden', r => { if (r !== 'cancel') _loadExample(); });
else WandDialogs.confirm('Den jetzigen Inhalt durch das Beispiel ersetzen?', { ok: 'Beispiel laden' }, _loadExample);
return;
}
_loadExample();
}
function _loadExample() {
saveToHistory();
const { mounting } = state.wall;
populateExampleBilderwand(true);
state.wall.mounting = mounting || null;                    // the notes from "Aufhängen" are no part of a step: undo could not bring them back
state.groups = []; state.selectedGroupId = null;
updateWallDimInputs();                                     // 430 stood there as inches in a project in inches
updateWallTypeUI();
closeTypeEditor();
applyAndCommit();
fitView();
render();
updateFrameTypeList();
updateFrameList();
updateFrameEditor();
updateConstraintList();
updateDrillTable();
updateViolations();
updateSettingsUI();
populateTypeSelects();
saveToHistory();
}
function hexToRgba(hex, alpha) {
const r = parseInt(hex.slice(1,3),16), g = parseInt(hex.slice(3,5),16), b = parseInt(hex.slice(5,7),16);
return `rgba(${r},${g},${b},${alpha})`;
}
let _clipboard = null; // { frames: [...], constraints: [...], order: [ids, the lowest first] }
function copySelectedFrames() {
const selIds = new Set(state.selectedFrameIds);
if (selIds.size === 0 && state.selectedFrameId) selIds.add(state.selectedFrameId);
if (selIds.size === 0) return;
const frames = state.frames
.filter(f => selIds.has(f.id))
.map(f => JSON.parse(JSON.stringify(f)));
const constraints = state.constraints
.filter(c => WandRules.frameIds(c).every(id => selIds.has(id)))
.map(c => JSON.parse(JSON.stringify(c)));
_clipboard = { frames, constraints, order: drawOrder().filter(f => selIds.has(f.id)).map(f => f.id) };      // order: what lies on top
showRuleToast(`${frames.length} ${frames.length === 1 ? 'Bild' : 'Bilder'} kopiert${_zh('.', constraints.length > 0 ? ` (+ ${constraints.length} Regeln)` : '')}`);
}
function pasteFrames() {
if (!_clipboard || _clipboard.frames.length === 0) return;
if (!WandPlan.allowFrames(_clipboard.frames.length)) return;
const OFFSET = 3; // cm offset so pasted frames don't sit exactly on top
const oldToNewId = new Map();
const newFrames = [];
for (const src of _clipboard.frames) {
const nf = createFrame({
name:        src.name + ' (Kopie)',
frameTypeId: src.frameTypeId,
orientation: src.orientation,
width:       src.width,
height:      src.height,
mountOffset: src.mountOffset,
mounts:      src.mounts ? JSON.parse(JSON.stringify(src.mounts)) : null,
hardware:    _asksForNail() ? WandHardware.copied(src.hardware) : src.hardware ? { ...src.hardware } : null,
...(src.look ? { look: { ...src.look } } : {}),
...(src.kind ? { kind: src.kind } : {}),
...(src.depthCm ? { depthCm: src.depthCm } : {}),
shape:       src.shape,
...(src.assumedSize ? { assumedSize: { ...src.assumedSize } } : {}),
weightKg:    src.weightKg != null ? src.weightKg : null,
work:        src.work ? { ...src.work } : null,
...(src.mouldingHex ? { mouldingHex: src.mouldingHex } : {}),
...(src.matHex ? { matHex: src.matHex } : {}),
...(src.crop ? { crop: { ...src.crop } } : {}),
x:           src.x + OFFSET,
y:           src.y + OFFSET,
color:       src.color,
locked:      false,
imageDataUrl:     src.imageDataUrl,
imageId:          src.imageId,          // shared reference — same IndexedDB blob
thumbnailDataUrl: src.thumbnailDataUrl,
});
oldToNewId.set(src.id, nf.id);
newFrames.push(nf);
state.frames.push(nf);
}
for (const src of _clipboard.constraints) {
const mapped = {};
let complete = true;
for (const k of WandRules.FRAME_KEYS) {
if (!src[k]) continue;
const nid = oldToNewId.get(src[k]);
if (!nid) { complete = false; break; }
mapped[k] = nid;
}
if (!complete || !mapped.frameA) continue;
state.constraints.push({
id: 'c' + state.nextConstraintId++,
type:     src.type,
frameA:   mapped.frameA,
frameB:   mapped.frameB || null,
...(mapped.frameC ? { frameC: mapped.frameC } : {}),
...(mapped.frameD ? { frameD: mapped.frameD } : {}),
...(src.edge ? { edge: src.edge } : {}),
value:    src.value,
priority: src.priority,
enabled:  src.enabled,
});
}
state.selectedFrameIds = new Set(newFrames.map(f => f.id));
state.selectedFrameId  = newFrames.length === 1 ? newFrames[0].id : null;
applyAndCommit();
_stackCopies(_clipboard.order.map(id => newFrames.find(f => f.id === oldToNewId.get(id))));
saveToHistory();
render(); updateFrameList(); updateFrameEditor(); updateConstraintList();
updateDrillTable(); updateViolations(); renderSelectionActionBar();
const cCount = _clipboard.constraints.length;
showRuleToast(`${newFrames.length} ${newFrames.length === 1 ? 'Bild' : 'Bilder'} eingefügt${_zh('.', cCount > 0 ? ` (+ ${cCount} Regeln)` : '')}`);
}
function init() {
if (window.WandImagePool) WandImagePool.init();
if (window.WandLocalImages) {
WandLocalImages.initImageStore()
.then(() => {
console.log('[Init] IndexedDB image store ready');
const ids = new Set();
for (const f of (state.frames || []))      if (f.imageId) ids.add(f.imageId);
for (const a of (state.imageAssets || [])) if (a.imageId) ids.add(a.imageId);
const fakeFrames = Array.from(ids).map(id => ({ imageId: id }));
return WandLocalImages.preloadProjectImages(fakeFrames);
})
.then(async count => {
if (window.WandImagePool) {
const created = await WandImagePool.migrateLegacyFrameImages();
if (created > 0) console.log(`[Init] Migrated ${created} legacy frame images into Bildpool.`);
}
if (count > 0 || (state.imageAssets && state.imageAssets.length)) {
render();
if (window.WandImagePool) WandImagePool.renderStrip();
}
})
.catch(err => {
console.warn('[Init] IndexedDB not available, using legacy base64:', err.message);
});
}
loadCanvasHelperPreferences();
ensureCanvasHelperState();
if (window.ensureSmartSpacingState) {
ensureSmartSpacingState();
if (state.smartSpacing) state.smartSpacing.active = state.ui.smartSpacingEnabled;
}
const ssCb = document.getElementById('toggle-smart-spacing');
if (ssCb) ssCb.checked = state.ui.smartSpacingEnabled;
bindFrameEditorInputs();
fitView();
render();
if (window.WandImagePool) WandImagePool.attachCanvasDropTarget(document.getElementById('wall-svg'));
updateFrameTypeList();
updateFrameList();
updateFrameEditor();
updateConstraintList();
updateDrillTable();
updateViolations();
updateWallTypeUI();
updateSettingsUI();
window.addEventListener('resize', fitView);
if (WandBrand.studio()) document.fonts.addEventListener('loadingdone', () => { if (!(state.drag && state.drag.active)) render(); });
document.getElementById('btn-undo').onclick = undo;
document.getElementById('btn-redo').onclick = redo;
document.addEventListener('keydown', (e) => {
const isInput = _isTyping(e);
if (e.key === 'Escape') {
if (isContextMenuOpen()) { closeContextMenu(); return; }
if (_activeMenu) { closeFloatingMenus(); return; }
closeNudgeModal();
if (isInput) return;
if (state.marquee) {
state.marquee = null;
const w = document.getElementById('svg-wrapper');
if (w) w.classList.remove('is-marquee');
render(); return;
}
if (state.drag) { cancelFrameDrag(); return; }
if (typeof isDeepSelectedGroupChild === 'function' && isDeepSelectedGroupChild()) {
const grp = getGroupForFrame(state.selectedFrameId);
if (grp && typeof selectGroup === 'function') {
selectGroup(grp.id);
return;
}
}
if (window.WandLinien) WandLinien.rest();
if (state.selectedFrameIds.size > 0) { selectFrame(null); }
return;
}
if (isInput) return;
if (window.WandDialogs && WandDialogs.overWall()) {
const cmd = e.ctrlKey || e.metaKey;
if (cmd && /^[gdle]$/i.test(e.key)) e.preventDefault();      // still no bookmark, search or address bar of the browser; copying words is left to it
if (/^(Delete|Backspace|Arrow(Up|Down|Left|Right))$/.test(e.key) || (cmd && /^[gcvxadle]$/i.test(e.key))) return;      // nor does the plan open behind it
}
if (window.WandRoomPage && WandRoomPage.on && /^(Delete|Backspace|Arrow(Up|Down|Left|Right))$/.test(e.key)) return;
if (e.key === 'Delete' || e.key === 'Backspace') {
if (state.selectedGuideId) {
e.preventDefault();
deleteGuide(state.selectedGuideId);
return;
}
if (state.selectedFrameIds.size > 0 || state.selectedFrameId) {
e.preventDefault();
deleteSelectedFrames();
}
return;
}
if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)) {
const frames = getSelectedFrames();
if (frames.length === 0) return;
e.preventDefault();
const nudgeStatus = canNudgeSelection(frames);
if (!nudgeStatus.ok) { showSelectionBlockedToast(nudgeStatus); return; }
if (state.selectedGroupId) {
const gStatus = canMoveGroup(state.selectedGroupId);
if (!gStatus.ok) { showRuleToast(gStatus.message); return; }
}
ensureNudgeState();
const fine = e.altKey;
const amount = fine ? nudgeFineCm() : (e.shiftKey ? state.ui.nudge.largeCm : state.ui.nudge.smallCm);
const dx = e.key === 'ArrowRight' ? amount : e.key === 'ArrowLeft' ? -amount : 0;
const dy = e.key === 'ArrowDown' ? amount : e.key === 'ArrowUp' ? -amount : 0;
const movedIds = [];
for (const f of frames) {
if (f.locked) continue;
f.x += dx;
f.y += dy;
movedIds.push(f.id);
}
const coMove = computeDistanceClusterCoMovement(movedIds, dx, dy);
for (const [cid, delta] of Object.entries(coMove)) {
const cf = getFrame(cid);
if (!cf || cf.locked) continue;
cf.x += delta.dx;
cf.y += delta.dy;
if (!movedIds.includes(cid)) movedIds.push(cid);
}
if (fine) {
for (const id of movedIds) {
const mf = getFrame(id);
mf.x = Math.round(mf.x * 1e4) / 1e4;
mf.y = Math.round(mf.y * 1e4) / 1e4;
}
}
if (movedIds.length) {
applyAndCommit(movedIds);
saveToHistory();
refreshUI();
if (_heldShown && !applyAndCommit.said) WandImagePool._toastDismiss();      // it moves again: no rule holds it any more
}
return;
}
if (e.key === 'v' && !e.ctrlKey && !e.metaKey) { setCanvasTool('select'); return; }
if (e.key === 'h' && !e.ctrlKey && !e.metaKey) { setCanvasTool('pan'); return; }
handleSpacePanKeyDown(e);
const ctrl = e.ctrlKey || e.metaKey;
if (!ctrl) return;
if ((e.key === 'g') && !e.shiftKey) {
e.preventDefault();
createGroupFromSelection();
return;
}
if ((e.key === 'g' || e.key === 'G') && e.shiftKey) {
e.preventDefault();
ungroupSelected();
return;
}
const key = e.key.toLowerCase();                          // with Shift or Caps Lock many browsers say "Z"
if (key === 'z' && !e.shiftKey) { e.preventDefault(); undo(); return; }
if (key === 'y' || (key === 'z' && e.shiftKey)) { e.preventDefault(); redo(); return; }
if (e.key === 'c') { e.preventDefault(); copySelectedFrames(); return; }
if (e.key === 'v') { e.preventDefault(); pasteFrames(); return; }
if (e.key === 'x') { e.preventDefault(); copySelectedFrames(); deleteSelectedFrames(); return; }
if (e.key === 'a') {
e.preventDefault();
state.selectedFrameIds = new Set(state.frames.map(f => f.id));
if (state.frames.length > 0) state.selectedFrameId = state.frames[state.frames.length - 1].id;
updateFrameList(); updateFrameEditor(); renderSelectionActionBar();
renderSelectionAlignPanel(); render();
return;
}
if (e.key === 'd') { e.preventDefault(); duplicateSelectedFrames(); return; }
if (e.key === 'l') { e.preventDefault(); toggleSelectedFramesLocked(); return; }
if (e.key === 'e') {
e.preventDefault();
if (window.WandExport && WandExport.openExportModal) WandExport.openExportModal();
return;
}
if (e.key === '=' || e.key === '+') { e.preventDefault(); zoomIn(); return; }
if (e.key === '-') { e.preventDefault(); zoomOut(); return; }
if (e.key === '0') { e.preventDefault(); setZoomTo100(); return; }
if (e.key === '1') { e.preventDefault(); fitViewAnimated(); return; }
if (e.key === '2') { e.preventDefault(); centerSelectionInView(); return; }
});
document.addEventListener('keyup', handleSpacePanKeyUp);
saveToHistory();
if (window.initGuides) initGuides();
if (window.initSmartSpacing) initSmartSpacing();
if (window.WandProjects && WandProjects.initProjectSystem) {
WandProjects.initProjectSystem();
}
initPanelSystem();
initLeftSidebarTabs();
loadNudgeState();
loadFastZoomState();
loadCanvasToolPreference();
updateCanvasToolUI();
renderCanvasToolToggle();
initNudgeModal();
document.querySelectorAll('[data-shortcut-title]').forEach(el => {
el.title = el.dataset.shortcutTitle.replace(/%/g, _modKey);
});
}
window.selectFrame          = selectFrame;
window.toggleFrameSelection = toggleFrameSelection;
window.toggleConstraint  = toggleConstraint;
window.deleteConstraint  = deleteConstraint;
window.openTypeEditor    = openTypeEditor;
window.getSelectedFrames = getSelectedFrames;
window.getFrame          = getFrame;
window.alignSelectedFramesOnce          = alignSelectedFramesOnce;
window.centerFrameOnWallOnce            = centerFrameOnWallOnce;
window.centerFrameOnWallVerticalOnce    = centerFrameOnWallVerticalOnce;
window.alignFrameToSafeZone             = alignFrameToSafeZone;
window.renderSelectionAlignPanel        = renderSelectionAlignPanel;
window.distributeSelectedFramesOnce     = distributeSelectedFramesOnce;
window.centerSelectedGroupOnWallOnce    = centerSelectedGroupOnWallOnce;
window.createAlignmentRuleFromSelection = createAlignmentRuleFromSelection;
window.createGapRuleFromSelection       = createGapRuleFromSelection;
window.createSingleFrameRule            = createSingleFrameRule;
window.centerSelectionOnWall            = centerSelectionOnWall;
window.applyDistributeAction            = applyDistributeAction;
window.zoomIn              = zoomIn;
window.zoomOut             = zoomOut;
window.setZoomTo100        = setZoomTo100;
window.resetView           = resetView;
window.centerSelection     = centerSelection;
window.centerSelectionInView = centerSelectionInView;
window.saveToHistory       = saveToHistory;
window.refreshAll          = refreshAll;
window.fitView             = fitView;
window.fitViewAnimated     = fitViewAnimated;
window.populateTypeSelects = populateTypeSelects;
init();
document.addEventListener('DOMContentLoaded', () => render(), { once: true });
