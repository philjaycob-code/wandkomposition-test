const _LEFT_TAB_LS_KEY = 'wandkomposition.ui.leftTab';
let _activeLeftTab = 'project';
function loadLeftTabState() {
try {
const saved = localStorage.getItem(_LEFT_TAB_LS_KEY);
if (saved && ['project', 'frames', 'assets'].includes(saved)) {
_activeLeftTab = saved;
}
} catch(e) { /* ignore */ }
}
function saveLeftTabState() {
try {
localStorage.setItem(_LEFT_TAB_LS_KEY, _activeLeftTab);
} catch(e) { /* ignore */ }
}
function setLeftSidebarTab(tabName) {
if (!['project', 'frames', 'assets'].includes(tabName)) return;
_activeLeftTab = tabName;
saveLeftTabState();
document.querySelectorAll('#lt-tabs .lt-tab').forEach(btn => {
btn.classList.toggle('lt-tab-active', btn.dataset.leftTab === tabName);
});
document.querySelectorAll('.lt-panel').forEach(panel => {
const panelTab = panel.id.replace('lt-panel-', '');
panel.classList.toggle('lt-panel-active', panelTab === tabName);
});
const searchWrap = document.getElementById('lt-search-wrap');
if (searchWrap) {
searchWrap.style.display = (tabName === 'frames' || tabName === 'assets') ? '' : 'none';
}
const searchInput = document.getElementById('lt-search-input');
if (searchInput) {
searchInput.value = '';
applyLeftSidebarSearch('');
}
}
function applyLeftSidebarSearch(query) {
const q = query.trim().toLowerCase();
if (_activeLeftTab === 'frames') {
const list = document.getElementById('frame-list');
if (list) {
const items = list.querySelectorAll('.frame-item');
items.forEach(item => {
const name = item.querySelector('.frame-item-name');
const text = name ? name.textContent.toLowerCase() : '';
item.style.display = (!q || text.includes(q)) ? '' : 'none';
});
}
} else if (_activeLeftTab === 'assets') {
const list = document.getElementById('frame-type-list');
if (list) {
const items = list.querySelectorAll('.type-item');
items.forEach(item => {
const text = item.textContent.toLowerCase();
item.style.display = (!q || text.includes(q)) ? '' : 'none';
});
}
}
}
function createSafeZoneGuides() {
if (['sz-left', 'sz-right', 'sz-top', 'sz-bottom'].some(id => WandUnits.sayUnread(document.getElementById(id)))) return;
const left   = WandUnits.getInputValue('sz-left')   || 0;
const right  = WandUnits.getInputValue('sz-right')  || 0;
const top    = WandUnits.getInputValue('sz-top')    || 0;
const bottom = WandUnits.getInputValue('sz-bottom') || 0;
if (typeof addGuide !== 'function') {
showRuleToast(_zh('Hilfslinien gehen gerade nicht.', 'Hilfsliniensystem nicht verfügbar'));
return;
}
let added = 0;
if (left > 0)   { addGuide('vertical',   left, { name: `Rand links ${WandUnits.formatLength(left)}`, type: 'safe-zone' });     added++; }
if (right > 0)  { addGuide('vertical',   state.wall.width - right, { name: `Rand rechts ${WandUnits.formatLength(right)}`, type: 'safe-zone' });  added++; }
if (top > 0)    { addGuide('horizontal', top, { name: `Rand oben ${WandUnits.formatLength(top)}`, type: 'safe-zone' });       added++; }
if (bottom > 0) { addGuide('horizontal', state.wall.height - bottom, { name: `Rand unten ${WandUnits.formatLength(bottom)}`, type: 'safe-zone' }); added++; }
if (added > 0) {
showRuleToast(_zh('Die Linien am Rand sind da.', `${added} Randabstand-Hilfslinie${added > 1 ? 'n' : ''} erstellt`));
}
}
function createReferenceGuide(type) {
if (typeof addGuide !== 'function') {
showRuleToast(_zh('Hilfslinien gehen gerade nicht.', 'Hilfsliniensystem nicht verfügbar'));
return;
}
switch (type) {
case 'center-v':
addGuide('vertical', state.wall.width / 2, { name: _zh('Mitte der Wand, senkrecht', 'Mitte V'), type: 'wall-center' });
break;
case 'center-h':
addGuide('horizontal', state.wall.height / 2, { name: _zh('Mitte der Wand, waagrecht', 'Mitte H'), type: 'wall-center' });
break;
case 'eye-level':
addGuide('horizontal', state.wall.height - WandCentreLine.get(state), { name: `Augenhöhe ${WandUnits.formatLength(WandCentreLine.get(state), 0)}` });
break;
default:
return;
}
}
function initLeftSidebarTabs() {
loadLeftTabState();
document.querySelectorAll('#lt-tabs .lt-tab').forEach(btn => {
btn.addEventListener('click', () => setLeftSidebarTab(btn.dataset.leftTab));
});
setLeftSidebarTab(_activeLeftTab);
const searchInput = document.getElementById('lt-search-input');
if (searchInput) {
searchInput.addEventListener('input', () => applyLeftSidebarSearch(searchInput.value));
}
const btnSafeZones = document.getElementById('btn-create-safe-zones');
if (btnSafeZones) {
btnSafeZones.addEventListener('click', createSafeZoneGuides);
}
const btnRefCenterV  = document.getElementById('btn-ref-center-v');
const btnRefCenterH  = document.getElementById('btn-ref-center-h');
const btnRefEyeLevel = document.getElementById('btn-ref-eye-level');
if (btnRefCenterV)  btnRefCenterV.addEventListener('click',  () => createReferenceGuide('center-v'));
if (btnRefCenterH)  btnRefCenterH.addEventListener('click',  () => createReferenceGuide('center-h'));
if (btnRefEyeLevel) btnRefEyeLevel.addEventListener('click', () => createReferenceGuide('eye-level'));
}
const _PANEL_LS_KEY = 'wandkomposition.ui.panels';
function ensurePanelState() {
if (!state.ui) state.ui = {};
if (!state.ui.panels) {
state.ui.panels = { left: 'expanded', right: 'expanded', focusMode: false, prevLeft: 'expanded', prevRight: 'expanded' };
}
}
function loadPanelState() {
ensurePanelState();
try {
const raw = localStorage.getItem(_PANEL_LS_KEY);
if (raw) {
const saved = JSON.parse(raw);
state.ui.panels = { ...state.ui.panels, ...saved };
}
} catch(e) { /* ignore */ }
}
function savePanelState() {
ensurePanelState();
try {
localStorage.setItem(_PANEL_LS_KEY, JSON.stringify(state.ui.panels));
} catch(e) { /* ignore */ }
}
function setPanelState(side, panelState) {
ensurePanelState();
state.ui.panels[side] = panelState;
applyPanelLayout();
savePanelState();
scheduleCanvasRelayout();
}
function togglePanel(side) {
ensurePanelState();
const current = state.ui.panels[side];
setPanelState(side, current === 'expanded' ? 'collapsed' : 'expanded');
if (state.ui.panels.focusMode) {
state.ui.panels.focusMode = false;
savePanelState();
}
}
function toggleFocusMode() {
ensurePanelState();
const p = state.ui.panels;
if (!p.focusMode) {
p.prevLeft = p.left;
p.prevRight = p.right;
p.left = 'collapsed';
p.right = 'collapsed';
p.focusMode = true;
} else {
p.left = p.prevLeft || 'expanded';
p.right = p.prevRight || 'expanded';
p.focusMode = false;
}
applyPanelLayout();
savePanelState();
scheduleCanvasRelayout();
}
function applyPanelLayout() {
ensurePanelState();
const leftPanel = document.querySelector('.panel-left');
const rightPanel = document.querySelector('.panel-right');
const p = state.ui.panels;
if (leftPanel) {
leftPanel.classList.toggle('is-collapsed', p.left === 'collapsed');
const btn = document.getElementById('btn-toggle-left');
if (btn) {
btn.textContent = p.left === 'collapsed' ? '' : '‹';
btn.title = p.left === 'collapsed' ? 'Linke Leiste öffnen' : 'Linke Leiste einklappen';
}
}
if (rightPanel) {
rightPanel.classList.toggle('is-collapsed', p.right === 'collapsed');
const btn = document.getElementById('btn-toggle-right');
if (btn) {
btn.textContent = p.right === 'collapsed' ? '' : '›';
btn.title = p.right === 'collapsed' ? 'Rechte Leiste öffnen' : 'Rechte Leiste einklappen';
}
}
const focusBtn = document.getElementById('btn-focus-mode');
if (focusBtn) {
focusBtn.classList.toggle('active', p.focusMode);
}
}
function expandPanelAndScrollToSection(side, sectionId) {
ensurePanelState();
if (state.ui.panels[side] === 'collapsed') {
setPanelState(side, 'expanded');
}
if (side === 'left') {
const sectionToTab = {
'section-project-info': 'project', 'section-wall': 'project', 'section-safe-zones': 'project', 'section-references': 'project',
'section-frames': 'frames', 'frame-editor': 'frames',
'section-types': 'assets',
};
const tab = sectionToTab[sectionId];
if (tab) setLeftSidebarTab(tab);
}
setTimeout(() => {
const el = document.getElementById(sectionId);
if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}, 200);
}
function scheduleCanvasRelayout() {
clearTimeout(state.ui._relayoutTimer);
state.ui._relayoutTimer = setTimeout(() => {
render();
if (window.renderRulers) renderRulers();
}, 180);
}
function initPanelSystem() {
loadPanelState();
applyPanelLayout();
const btnLeft = document.getElementById('btn-toggle-left');
if (btnLeft) btnLeft.addEventListener('click', () => togglePanel('left'));
const btnRight = document.getElementById('btn-toggle-right');
if (btnRight) btnRight.addEventListener('click', () => togglePanel('right'));
const btnLeftInline = document.getElementById('btn-toggle-left-inline');
if (btnLeftInline) btnLeftInline.addEventListener('click', () => togglePanel('left'));
const btnRightInline = document.getElementById('btn-toggle-right-inline');
if (btnRightInline) btnRightInline.addEventListener('click', () => togglePanel('right'));
const btnFocus = document.getElementById('btn-focus-mode');
if (btnFocus) btnFocus.addEventListener('click', toggleFocusMode);
document.querySelectorAll('.panel-rail .rail-btn').forEach(btn => {
btn.addEventListener('click', () => {
const panel = btn.closest('[data-panel-side]');
const side = panel?.dataset.panelSide;
const leftTab = btn.dataset.leftTab;
if (side === 'left' && leftTab) {
setPanelState('left', 'expanded');
setLeftSidebarTab(leftTab);
return;
}
const sectionId = btn.dataset.section;
if (side && sectionId) expandPanelAndScrollToSection(side, sectionId);
});
});
document.addEventListener('keydown', (e) => {
if (_isTyping(e)) return;
if ((e.ctrlKey || e.metaKey) && e.key === '\\') {
e.preventDefault();
toggleFocusMode();
}
});
const canvasArea = document.getElementById('canvas-area');
if (canvasArea && window.ResizeObserver) {
const ro = new ResizeObserver(() => {
const wrap = document.getElementById('svg-wrapper');
if (state.view && state.view.userAdjusted === false && wrap && wrap.clientWidth > 0 && wrap.clientHeight > 0
&& typeof fitView === 'function') {
fitView();
} else {
render();
}
if (window.renderRulers) renderRulers();
});
ro.observe(canvasArea);
const wrapEl = document.getElementById('svg-wrapper');
if (wrapEl) ro.observe(wrapEl);
}
if (window.innerWidth < 1100) {
state.ui.panels.left = 'collapsed';
state.ui.panels.right = 'collapsed';
applyPanelLayout();
}
}
window.togglePanel = togglePanel;
window.toggleFocusMode = toggleFocusMode;
window.expandPanelAndScrollToSection = expandPanelAndScrollToSection;
window.setLeftSidebarTab = setLeftSidebarTab;
window.createSafeZoneGuides = createSafeZoneGuides;
window.createReferenceGuide = createReferenceGuide;
window.loadLeftTabState                = loadLeftTabState;
window.saveLeftTabState                = saveLeftTabState;
window.setLeftSidebarTab               = setLeftSidebarTab;
window.applyLeftSidebarSearch          = applyLeftSidebarSearch;
window.createSafeZoneGuides            = createSafeZoneGuides;
window.createReferenceGuide            = createReferenceGuide;
window.initLeftSidebarTabs             = initLeftSidebarTabs;
window.ensurePanelState                = ensurePanelState;
window.loadPanelState                  = loadPanelState;
window.savePanelState                  = savePanelState;
window.setPanelState                   = setPanelState;
window.togglePanel                     = togglePanel;
window.toggleFocusMode                 = toggleFocusMode;
window.applyPanelLayout                = applyPanelLayout;
window.expandPanelAndScrollToSection   = expandPanelAndScrollToSection;
window.scheduleCanvasRelayout          = scheduleCanvasRelayout;
window.initPanelSystem                 = initPanelSystem;
window.WandPopover = window.WandPopover || {};
WandPopover._open = null;   // { btn, panel }
WandPopover.close = function (refocus) {
const o = WandPopover._open;
if (!o) return;
WandPopover._open = null;
o.panel.classList.remove('open');
o.btn.setAttribute('aria-expanded', 'false');
if (refocus) o.btn.focus({ preventScroll: true });
};
WandPopover.open = function (btn, panel) {
WandPopover.close();
panel.classList.add('open');
btn.setAttribute('aria-expanded', 'true');
const b = btn.getBoundingClientRect();
const w = panel.offsetWidth;
const left = Math.max(8, Math.min(window.innerWidth - w - 8, b.right - w));
panel.style.top = `${Math.round(b.bottom + 6)}px`;
panel.style.left = `${Math.round(left)}px`;
WandPopover._open = { btn, panel };
};
WandPopover.bind = function (btnId, panelId, opts = {}) {
const btn = document.getElementById(btnId), panel = document.getElementById(panelId);
if (!btn || !panel) return;
btn.addEventListener('click', () => {
if (WandPopover._open && WandPopover._open.btn === btn) WandPopover.close();
else WandPopover.open(btn, panel);
});
if (opts.closeOnItem) {
panel.addEventListener('click', e => { if (e.target.closest('button')) WandPopover.close(); });
}
};
(function initPopovers() {
WandPopover.bind('btn-header-more', 'header-secondary', { closeOnItem: true });
WandPopover.bind('btn-view-menu', 'view-menu');
document.addEventListener('mousedown', e => {
const o = WandPopover._open;
if (o && !o.panel.contains(e.target) && !o.btn.contains(e.target)) WandPopover.close();
}, true);
document.addEventListener('keydown', e => {
if (e.key === 'Escape' && WandPopover._open) {
e.preventDefault(); e.stopImmediatePropagation();
WandPopover.close(true);
}
}, true);
window.addEventListener('resize', () => WandPopover.close());
})();
