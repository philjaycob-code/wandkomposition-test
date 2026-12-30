const _LSK_CT = (window.WandConstants && WandConstants.LS_KEYS) || {};
const _NUDGE_LS_KEY    = _LSK_CT.UI_NUDGE     || 'wandkomposition.ui.nudge';
const _FASTZOOM_LS_KEY = _LSK_CT.UI_FAST_ZOOM || 'wandkomposition.ui.fastZoom';
function ensureNudgeState() {
if (!state.ui) state.ui = {};
if (!state.ui.nudge) state.ui.nudge = { smallCm: 1, largeCm: 10 };
}
function nudgeFineCm() {
return (window.WandUnits && WandUnits.isImperial()) ? 0.0254 : 0.01;
}
window.nudgeFineCm = nudgeFineCm;
function loadNudgeState() {
ensureNudgeState();
try {
const raw = localStorage.getItem(_NUDGE_LS_KEY);
if (raw) {
const s = JSON.parse(raw);
if (s.smallCm > 0) state.ui.nudge.smallCm = s.smallCm;
if (s.largeCm > 0) state.ui.nudge.largeCm = s.largeCm;
}
} catch(e) { /* ignore */ }
}
function saveNudgeState() {
ensureNudgeState();
try { localStorage.setItem(_NUDGE_LS_KEY, JSON.stringify(state.ui.nudge)); } catch(e) { /* ignore */ }
}
function ensureFastZoomState() {
if (!state.ui) state.ui = {};
if (state.ui.fastZoom === undefined) state.ui.fastZoom = false;
}
function loadFastZoomState() {
ensureFastZoomState();
try {
const raw = localStorage.getItem(_FASTZOOM_LS_KEY);
if (raw !== null) state.ui.fastZoom = JSON.parse(raw);
} catch(e) { /* ignore */ }
}
function saveFastZoomState() {
ensureFastZoomState();
try { localStorage.setItem(_FASTZOOM_LS_KEY, JSON.stringify(state.ui.fastZoom)); } catch(e) { /* ignore */ }
}
function toggleFastZoom() {
ensureFastZoomState();
state.ui.fastZoom = !state.ui.fastZoom;
saveFastZoomState();
}
const _TOOL_LS_KEY = _LSK_CT.UI_CANVAS_TOOL || 'wandkomposition.ui.canvasTool';
function ensureCanvasToolState() {
if (!state.ui) state.ui = {};
if (!state.ui.canvasTool) state.ui.canvasTool = 'select';
if (state.ui.spacePanActive === undefined) state.ui.spacePanActive = false;
}
function loadCanvasToolPreference() {
ensureCanvasToolState();
try {
const raw = localStorage.getItem(_TOOL_LS_KEY);
if (raw === 'select' || raw === 'pan') state.ui.canvasTool = raw;
} catch(e) { /* ignore */ }
}
function saveCanvasToolPreference() {
ensureCanvasToolState();
try { localStorage.setItem(_TOOL_LS_KEY, state.ui.canvasTool); } catch(e) { /* ignore */ }
}
function setCanvasTool(tool) {
ensureCanvasToolState();
if (tool !== 'select' && tool !== 'pan') return;
state.ui.canvasTool = tool;
saveCanvasToolPreference();
updateCanvasToolUI();
}
function toggleCanvasTool() {
ensureCanvasToolState();
setCanvasTool(state.ui.canvasTool === 'select' ? 'pan' : 'select');
}
function isEffectivePanMode() {
ensureCanvasToolState();
return state.ui.canvasTool === 'pan' || state.ui.spacePanActive;
}
function updateCanvasToolUI() {
ensureCanvasToolState();
const wrapper = document.getElementById('svg-wrapper');
if (wrapper) {
wrapper.classList.toggle('tool-select', state.ui.canvasTool === 'select' && !state.ui.spacePanActive);
wrapper.classList.toggle('tool-pan', state.ui.canvasTool === 'pan' && !state.ui.spacePanActive);
wrapper.classList.toggle('space-pan', state.ui.spacePanActive);
}
const btnSelect = document.getElementById('tool-select');
const btnPan = document.getElementById('tool-pan');
if (btnSelect) btnSelect.classList.toggle('active', state.ui.canvasTool === 'select');
if (btnPan) btnPan.classList.toggle('active', state.ui.canvasTool === 'pan');
}
const _toolIcons = {
pointer: WandIcons.svg('cursor', 18),
hand: WandIcons.svg('move', 18),
};
function renderCanvasToolToggle() {
const el = document.getElementById('fc-tool-zone');
if (!el) return;
ensureCanvasToolState();
const selActive = state.ui.canvasTool === 'select' ? ' active' : '';
const panActive = state.ui.canvasTool === 'pan' ? ' active' : '';
el.innerHTML =
`<div class="fc-tool-toggle">` +
`<button id="tool-select" class="fc-tool-btn${selActive}" onclick="setCanvasTool('select')" title="Auswählen (V)">${_toolIcons.pointer}</button>` +
`<button id="tool-pan" class="fc-tool-btn${panActive}" onclick="setCanvasTool('pan')" title="${_zh('Ansicht verschieben', 'Canvas bewegen')} (H)">${_toolIcons.hand}</button>` +
`</div>`;
}
const _SPACE_OWN_CONTROL = 'button, a[href], summary, [role="button"], [role="tab"], [role="option"], [role="checkbox"], [role="switch"], [role="radio"], [role="menuitem"]';
let _spaceByPointer = false;
document.addEventListener('pointerdown', () => { _spaceByPointer = true; }, true);
document.addEventListener('keydown', e => { if (e.key === 'Tab') _spaceByPointer = false; }, true);
function handleSpacePanKeyDown(e) {
if (e.key !== ' ') return;
if (e.repeat) { if (typeof state !== 'undefined' && state.ui && state.ui.spacePanActive) e.preventDefault(); return; }      // held: a repeat must not press the button in focus on release
if (window.WandKeyboard && typeof WandKeyboard.eventIsFromEditableTarget === 'function') {
if (WandKeyboard.eventIsFromEditableTarget(e)) return;
} else {
const tag = e.target && e.target.tagName;
if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target && e.target.isContentEditable)) return;
}
const ctl = e.target && e.target.closest && !e.target.closest('#wall-svg') && e.target.closest(_SPACE_OWN_CONTROL);
if (ctl && (!_spaceByPointer || ctl.closest('[aria-modal], dialog'))) return;
e.preventDefault();
ensureCanvasToolState();
if (!state.ui.spacePanActive) {
state.ui.spacePanActive = true;
updateCanvasToolUI();
}
}
function handleSpacePanKeyUp(e) {
if (e.key !== ' ') return;
ensureCanvasToolState();
if (state.ui.spacePanActive) {
state.ui.spacePanActive = false;
updateCanvasToolUI();
}
}
const _HELPER_LS_PREFIX = 'wandkomposition.ui.';
const _HELPER_K_GRID    = _LSK_CT.UI_SHOW_GRID     || 'wandkomposition.ui.showGrid';
const _HELPER_K_SNAP    = _LSK_CT.UI_SNAP_ENABLED  || 'wandkomposition.ui.snapEnabled';
const _HELPER_K_SPACING = _LSK_CT.UI_SMART_SPACING || 'wandkomposition.ui.smartSpacingEnabled';
const _helperIcons = {
grid:   WandIcons.svg('grid', 18),
snap:   WandIcons.svg('snap', 18),
spacing:WandIcons.svg('spacing', 18),
};
function ensureCanvasHelperState() {
if (!state.ui) state.ui = {};
if (state.ui.showGrid === undefined)            state.ui.showGrid = false;
if (state.ui.snapEnabled === undefined)          state.ui.snapEnabled = true;
if (state.ui.smartSpacingEnabled === undefined)   state.ui.smartSpacingEnabled = true;
}
function loadCanvasHelperPreferences() {
ensureCanvasHelperState();
try {
const g = localStorage.getItem(_HELPER_K_GRID);
if (g !== null) state.ui.showGrid = g === 'true';
const s = localStorage.getItem(_HELPER_K_SNAP);
if (s !== null) state.ui.snapEnabled = s === 'true';
const ss = localStorage.getItem(_HELPER_K_SPACING);
if (ss !== null) state.ui.smartSpacingEnabled = ss === 'true';
} catch(e) { /* localStorage unavailable */ }
}
function saveCanvasHelperPreferences() {
ensureCanvasHelperState();
try {
localStorage.setItem(_HELPER_K_GRID,    String(state.ui.showGrid));
localStorage.setItem(_HELPER_K_SNAP,    String(state.ui.snapEnabled));
localStorage.setItem(_HELPER_K_SPACING, String(state.ui.smartSpacingEnabled));
} catch(e) { /* ignore */ }
}
function toggleCanvasGrid() {
ensureCanvasHelperState();
state.ui.showGrid = !state.ui.showGrid;
saveCanvasHelperPreferences();
render();
updateCanvasHelperButtons();
}
function toggleSnapEnabled() {
ensureCanvasHelperState();
state.ui.snapEnabled = !state.ui.snapEnabled;
if (!state.ui.snapEnabled) {
state.snapGuides = { x: null, y: null };
state._activeGuideSnap = null;
if (window.hideGuideSnapTooltip) hideGuideSnapTooltip();
if (state.smartSpacing) {
state.smartSpacing.currentSuggestions = [];
state.smartSpacing.activeSnap = null;
}
if (window.clearSmartSpacingFull) clearSmartSpacingFull();
}
saveCanvasHelperPreferences();
render();
updateCanvasHelperButtons();
}
function toggleSmartSpacingEnabled() {
ensureCanvasHelperState();
if (!state.ui.snapEnabled) return;
state.ui.smartSpacingEnabled = !state.ui.smartSpacingEnabled;
if (window.ensureSmartSpacingState) ensureSmartSpacingState();
if (state.smartSpacing) {
state.smartSpacing.active = state.ui.smartSpacingEnabled;
}
if (!state.ui.smartSpacingEnabled) {
if (state.smartSpacing) {
state.smartSpacing.currentSuggestions = [];
state.smartSpacing.activeSnap = null;
}
if (window.clearSmartSpacingFull) clearSmartSpacingFull();
}
saveCanvasHelperPreferences();
render();
updateCanvasHelperButtons();
const cb = document.getElementById('toggle-smart-spacing');
if (cb) cb.checked = state.ui.smartSpacingEnabled;
}
const SNAP_CATCH_PX = 8;
function snapToleranceCm() {
const s = state.view.pxPerCm * state.view.zoom;
return s > 0 ? SNAP_CATCH_PX / s : 1;
}
window.snapToleranceCm = snapToleranceCm;
function isSnapEnabled() {
ensureCanvasHelperState();
return state.ui.snapEnabled;
}
function isSmartSpacingEnabled() {
ensureCanvasHelperState();
return state.ui.snapEnabled && state.ui.smartSpacingEnabled;
}
function renderCanvasGrid() {
ensureCanvasHelperState();
if (!state.ui.showGrid) return '';
const w = state.wall;
const origin = toSvg(0, 0);
let html = '<g pointer-events="none" class="canvas-grid">';
const s = state.view.pxPerCm * state.view.zoom;
const pxPer10cm = 10 * s;
const minorStep = pxPer10cm < 4 ? 50 : 10; // skip 10cm grid when too dense
const majorStep = 50;
if (minorStep < majorStep) {
html += '<g class="canvas-grid-lines-minor">';
for (let x = minorStep; x < w.width; x += minorStep) {
if (x % majorStep === 0) continue; // skip major positions
const p = toSvg(x, 0), q = toSvg(x, w.height);
html += `<line x1="${p.x}" y1="${p.y}" x2="${q.x}" y2="${q.y}" stroke="rgba(0,0,0,0.04)" stroke-width="0.5" shape-rendering="crispEdges"/>`;
}
for (let y = minorStep; y < w.height; y += minorStep) {
if (y % majorStep === 0) continue;
const p = toSvg(0, y), q = toSvg(w.width, y);
html += `<line x1="${p.x}" y1="${p.y}" x2="${q.x}" y2="${q.y}" stroke="rgba(0,0,0,0.04)" stroke-width="0.5" shape-rendering="crispEdges"/>`;
}
html += '</g>';
}
html += '<g class="canvas-grid-lines-major">';
for (let x = majorStep; x < w.width; x += majorStep) {
const p = toSvg(x, 0), q = toSvg(x, w.height);
html += `<line x1="${p.x}" y1="${p.y}" x2="${q.x}" y2="${q.y}" stroke="rgba(0,0,0,0.08)" stroke-width="0.8" shape-rendering="crispEdges"/>`;
}
for (let y = majorStep; y < w.height; y += majorStep) {
const p = toSvg(0, y), q = toSvg(w.width, y);
html += `<line x1="${p.x}" y1="${p.y}" x2="${q.x}" y2="${q.y}" stroke="rgba(0,0,0,0.08)" stroke-width="0.8" shape-rendering="crispEdges"/>`;
}
html += '</g>';
html += '</g>';
return html;
}
function updateCanvasHelperButtons() {
const el = document.getElementById('fc-helper-zone');
if (!el) return;
ensureCanvasHelperState();
const gridActive   = state.ui.showGrid ? ' active' : '';
const snapActive   = state.ui.snapEnabled ? ' active' : '';
const ssEnabled    = state.ui.snapEnabled && state.ui.smartSpacingEnabled;
const ssActive     = ssEnabled ? ' active' : '';
const ssDisabled   = !state.ui.snapEnabled ? ' disabled' : '';
const ssTitle      = state.ui.snapEnabled
? _zh('Gleiche Abstände zeigen', 'Smart-Abstände')
: _zh('Geht nur mit „Einrasten“.', 'Aktiviere Einrasten, um Smart-Abstände zu nutzen');
el.innerHTML =
`<button class="fc-helper-btn${gridActive}" onclick="toggleCanvasGrid()" title="${_zh('Raster zeigen', 'Raster anzeigen')}">${_helperIcons.grid}</button>` +
`<button class="fc-helper-btn${snapActive}" onclick="toggleSnapEnabled()" title="${_zh('Einrasten', 'Einrasten und Smart Guides')}">${_helperIcons.snap}</button>` +
`<button class="fc-helper-btn${ssActive}${ssDisabled}" onclick="toggleSmartSpacingEnabled()" title="${ssTitle}">${_helperIcons.spacing}</button>`;
}
window.toggleCanvasGrid         = toggleCanvasGrid;
window.toggleSnapEnabled        = toggleSnapEnabled;
window.toggleSmartSpacingEnabled = toggleSmartSpacingEnabled;
window.isSnapEnabled            = isSnapEnabled;
window.isSmartSpacingEnabled    = isSmartSpacingEnabled;
function openNudgeModal() {
ensureNudgeState();
const overlay = document.getElementById('nudge-modal-overlay');
if (!overlay) return;
WandUnits.setInputValue('nudge-small', state.ui.nudge.smallCm);
WandUnits.setInputValue('nudge-large', state.ui.nudge.largeCm);
const fine = document.getElementById('nudge-fine-value');
if (fine) fine.textContent = WandUnits.isImperial() ? '0.01 in' : '0.1 mm';
overlay.style.display = 'flex';
}
function closeNudgeModal() {
const overlay = document.getElementById('nudge-modal-overlay');
if (overlay) overlay.style.display = 'none';
}
function saveNudgeFromModal() {
ensureNudgeState();
if (['nudge-small', 'nudge-large'].some(id => WandUnits.sayUnread(document.getElementById(id)))) return;      // the window stays open
const s = WandUnits.getInputValue('nudge-small') || 1;
const l = WandUnits.getInputValue('nudge-large') || 10;
state.ui.nudge.smallCm = Math.max(0.1, s);
state.ui.nudge.largeCm = Math.max(0.1, l);
saveNudgeState();
closeNudgeModal();
}
function initNudgeModal() {
const overlay = document.getElementById('nudge-modal-overlay');
if (!overlay) return;
document.getElementById('btn-nudge-save').onclick = saveNudgeFromModal;
document.getElementById('btn-nudge-cancel').onclick = closeNudgeModal;
overlay.addEventListener('click', (e) => {
if (e.target === overlay) closeNudgeModal();
});
}
window.ensureNudgeState              = ensureNudgeState;
window.loadNudgeState                = loadNudgeState;
window.saveNudgeState                = saveNudgeState;
window.ensureFastZoomState           = ensureFastZoomState;
window.toggleFastZoom                = toggleFastZoom;
window.ensureCanvasToolState         = ensureCanvasToolState;
window.setCanvasTool                 = setCanvasTool;
window.toggleCanvasTool              = toggleCanvasTool;
window.isEffectivePanMode            = isEffectivePanMode;
window.updateCanvasToolUI            = updateCanvasToolUI;
window.renderCanvasToolToggle        = renderCanvasToolToggle;
window.handleSpacePanKeyDown         = handleSpacePanKeyDown;
window.handleSpacePanKeyUp           = handleSpacePanKeyUp;
window.ensureCanvasHelperState       = ensureCanvasHelperState;
window.loadCanvasHelperPreferences   = loadCanvasHelperPreferences;
window.saveCanvasHelperPreferences   = saveCanvasHelperPreferences;
window.toggleCanvasGrid              = toggleCanvasGrid;
window.toggleSnapEnabled             = toggleSnapEnabled;
window.toggleSmartSpacingEnabled     = toggleSmartSpacingEnabled;
window.isSnapEnabled                 = isSnapEnabled;
window.isSmartSpacingEnabled         = isSmartSpacingEnabled;
window.renderCanvasGrid              = renderCanvasGrid;
window.updateCanvasHelperButtons     = updateCanvasHelperButtons;
window.openNudgeModal                = openNudgeModal;
window.closeNudgeModal               = closeNudgeModal;
window.initNudgeModal                = initNudgeModal;
