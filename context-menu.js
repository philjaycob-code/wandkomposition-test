var _modKey = navigator.platform.includes('Mac') ? '⌘' : 'Ctrl+';
var _isMac = navigator.platform.includes('Mac');
var _alignIcons = {
alignLeft:    WandIcons.svg('align-left'),
alignCenterX: WandIcons.svg('align-center'),
alignRight:   WandIcons.svg('align-right'),
alignTop:     WandIcons.svg('align-top'),
alignCenterY: WandIcons.svg('align-middle'),
alignBottom:  WandIcons.svg('align-bottom'),
distribH:     WandIcons.svg('distribute-h'),
distribV:     WandIcons.svg('distribute-v'),
centerH:      WandIcons.svg('align-center'),
centerV:      WandIcons.svg('align-middle'),
gap:          WandIcons.svg('fixed'),
};
function _isTyping(e) {
if (!e) return false;
if (window.WandKeyboard && typeof WandKeyboard.eventIsFromEditableTarget === 'function') {
return WandKeyboard.eventIsFromEditableTarget(e);
}
const t = e.target;
if (!t) return false;
if (t.isContentEditable === true) return true;
const tag = t.tagName;
return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}
let _activeMenu = null;
function closeFloatingMenus() {
if (_activeMenu) {
_activeMenu.remove();
_activeMenu = null;
}
}
function openFloatingMenu(anchorEl, items, opts = {}) {
closeFloatingMenus();
const portal = document.createElement('div');
portal.className = 'fm-portal';
const backdrop = document.createElement('div');
backdrop.className = 'fm-backdrop';
backdrop.onclick = () => closeFloatingMenus();
portal.appendChild(backdrop);
const menu = document.createElement('div');
menu.className = 'fm-menu';
if (opts.minWidth) menu.style.minWidth = opts.minWidth + 'px';
for (const item of items) {
if (item === 'divider') {
const div = document.createElement('div');
div.className = 'fm-divider';
menu.appendChild(div);
continue;
}
const btn = document.createElement('button');
btn.className = 'fm-item' + (item.disabled ? ' fm-disabled' : '');
const labelSpan = document.createElement('span');
labelSpan.className = 'fm-item-label';
labelSpan.textContent = item.label;
btn.appendChild(labelSpan);
if (item.shortcut) {
const sc = document.createElement('span');
sc.className = 'fm-shortcut';
sc.textContent = item.shortcut;
btn.appendChild(sc);
}
if (item.toggle !== undefined) {
const tog = document.createElement('span');
tog.className = 'fm-toggle' + (item.toggled ? ' fm-toggle-on' : '');
btn.appendChild(tog);
}
if (item.action && !item.disabled) {
btn.onclick = () => {
if (item.toggle !== undefined) {
item.action();
const togEl = btn.querySelector('.fm-toggle');
if (togEl) togEl.classList.toggle('fm-toggle-on');
return;
}
closeFloatingMenus();
item.action();
};
}
menu.appendChild(btn);
}
portal.appendChild(menu);
const escHandler = (e) => {
if (e.key === 'Escape') { closeFloatingMenus(); e.stopPropagation(); }
};
document.addEventListener('keydown', escHandler, true);
const origRemove = portal.remove.bind(portal);
portal.remove = () => {
document.removeEventListener('keydown', escHandler, true);
origRemove();
if (_activeMenu === portal) _activeMenu = null;
};
document.body.appendChild(portal);
_activeMenu = portal;
positionFloatingMenu(menu, anchorEl, opts);
const resizeHandler = () => {
if (_activeMenu === portal) positionFloatingMenu(menu, anchorEl, opts);
};
window.addEventListener('resize', resizeHandler);
const origRemove2 = portal.remove;
portal.remove = () => {
window.removeEventListener('resize', resizeHandler);
origRemove2();
};
}
function positionFloatingMenu(menuEl, anchorEl, opts = {}) {
const pad = opts.viewportPaddingPx || 12;
const gap = opts.offsetPx || 6;
const align = opts.align || 'center';
const anchor = anchorEl.getBoundingClientRect();
const vw = window.innerWidth;
const vh = window.innerHeight;
menuEl.style.visibility = 'hidden';
menuEl.style.position = 'fixed';
menuEl.style.left = '0';
menuEl.style.top = '0';
const mw = menuEl.offsetWidth;
const mh = menuEl.offsetHeight;
menuEl.style.visibility = '';
let top;
const spaceAbove = anchor.top - gap;
const spaceBelow = vh - anchor.bottom - gap;
if (spaceAbove >= mh + pad) {
top = anchor.top - gap - mh;
} else if (spaceBelow >= mh + pad) {
top = anchor.bottom + gap;
} else {
top = Math.max(pad, Math.min(vh - mh - pad, anchor.top - gap - mh));
}
let left;
if (align === 'left') {
left = anchor.left;
} else if (align === 'right') {
left = anchor.right - mw;
} else {
left = anchor.left + anchor.width / 2 - mw / 2;
}
left = Math.max(pad, Math.min(vw - mw - pad, left));
top = Math.max(pad, Math.min(vh - mh - pad, top));
menuEl.style.position = 'fixed';
menuEl.style.left = left + 'px';
menuEl.style.top = top + 'px';
}
function openZoomMenu(triggerEl) {
const hasSel = getSelectedFrames().length > 0;
openFloatingMenu(triggerEl, [
{ label: _zh('Grösser', 'Reinzoomen'), shortcut: _modKey + '+', action: () => zoomIn() },
{ label: _zh('Kleiner', 'Rauszoomen'), shortcut: _modKey + '−', action: () => zoomOut() },
'divider',
{ label: 'Zoom 100%', shortcut: _modKey + '0', action: () => setZoomTo100() },
{ label: _zh('Ganze Wand zeigen', 'Wand einpassen'), shortcut: _modKey + '1', action: () => fitView() },
{ label: 'Auswahl heranholen', shortcut: _modKey + '2', action: () => centerSelectionInView(), disabled: !hasSel },
'divider',
{ label: 'Schnellzoom', toggle: true, toggled: !!(state.ui && state.ui.fastZoom), action: () => toggleFastZoom() },
'divider',
{ label: 'Schrittweite…', action: () => openNudgeModal() },
], { minWidth: 240 });
}
function openAlignMenu(triggerEl) {
openFloatingMenu(triggerEl, [
{ label: 'Oberkante', action: () => alignSelectedFramesOnce('ALIGN_TOP') },
{ label: 'Unterkante', action: () => alignSelectedFramesOnce('ALIGN_BOTTOM') },
{ label: 'Linke Kante', action: () => alignSelectedFramesOnce('ALIGN_LEFT') },
{ label: 'Rechte Kante', action: () => alignSelectedFramesOnce('ALIGN_RIGHT') },
{ label: _zh('Mitte, untereinander', 'Horizontal mittig'), action: () => alignSelectedFramesOnce('ALIGN_CENTER_H') },
{ label: _zh('Mitte, in einer Reihe', 'Vertikal mittig'), action: () => alignSelectedFramesOnce('ALIGN_CENTER_V') },
]);
}
function openDistributeMenu(triggerEl) {
openFloatingMenu(triggerEl, [
{ label: _zh('Waagrecht verteilen', 'Horizontal verteilen'), action: () => distributeSelectedFramesOnce('h') },
{ label: _zh('Senkrecht verteilen', 'Vertikal verteilen'), action: () => distributeSelectedFramesOnce('v') },
]);
}
function renderFloatingControls() {
renderCanvasToolToggle();
updateCanvasHelperButtons();
renderFloatingViewControls();
renderFloatingSelectionActions();
}
function renderSelectionActionBar() {
renderFloatingControls();
}
let _contextMenuEl = null;
function isContextMenuOpen() { return !!_contextMenuEl; }
function closeContextMenu() {
if (_contextMenuEl) {
_contextMenuEl.remove();
_contextMenuEl = null;
}
}
function positionMenuWithinViewport(menuEl, clientX, clientY, pad) {
pad = pad || 12;
document.body.appendChild(menuEl);
menuEl.style.left = '-9999px';
menuEl.style.top = '-9999px';
const rect = menuEl.getBoundingClientRect();
const vw = window.innerWidth, vh = window.innerHeight;
let x = clientX, y = clientY;
if (x + rect.width + pad > vw) x = vw - rect.width - pad;
if (y + rect.height + pad > vh) y = vh - rect.height - pad;
if (x < pad) x = pad;
if (y < pad) y = pad;
menuEl.style.left = x + 'px';
menuEl.style.top = y + 'px';
}
function _renderCtxItem(item, menu) {
const btn = document.createElement('button');
btn.className = 'ctx-item';
if (item.disabled) btn.classList.add('disabled');
if (item.danger) btn.classList.add('danger');
const lbl = document.createElement('span');
lbl.textContent = item.label;
btn.appendChild(lbl);
if (item.shortcut) {
const sc = document.createElement('span');
sc.className = 'ctx-shortcut';
sc.textContent = item.shortcut;
btn.appendChild(sc);
}
if (item.action && !item.disabled) {
btn.onclick = () => {
closeContextMenu();
item.action();
};
}
menu.appendChild(btn);
}
function openContextMenu(clientX, clientY, items, header) {
closeContextMenu();
closeFloatingMenus();
const menu = document.createElement('div');
menu.className = 'ctx-menu';
if (header) {
const hdr = document.createElement('div');
hdr.className = 'ctx-header';
hdr.innerHTML = `<div class="ctx-header-title">${escHtml(header.title)}</div>`;
if (header.meta) hdr.innerHTML += `<div class="ctx-header-meta">${escHtml(header.meta)}</div>`;
menu.appendChild(hdr);
}
for (const item of items) {
if (item === 'divider') {
const d = document.createElement('div');
d.className = 'ctx-divider';
menu.appendChild(d);
continue;
}
if (item.section) {
const s = document.createElement('div');
s.className = 'ctx-section-label';
s.textContent = item.section;
menu.appendChild(s);
continue;
}
if (item.iconGrid) {
const grid = document.createElement('div');
grid.className = 'ctx-icon-grid';
for (const ic of item.iconGrid) {
const b = document.createElement('button');
b.className = 'ctx-icon-btn';
if (ic.disabled) b.classList.add('disabled');
b.innerHTML = ic.icon;
b.title = ic.tooltip;
b.setAttribute('aria-label', ic.tooltip);
if (ic.action && !ic.disabled) {
b.onclick = () => { closeContextMenu(); ic.action(); };
}
grid.appendChild(b);
}
menu.appendChild(grid);
continue;
}
if (item.pillRow) {
const row = document.createElement('div');
row.className = 'ctx-pill-row';
for (const p of item.pillRow) {
const b = document.createElement('button');
b.className = 'ctx-pill-btn';
if (p.disabled) b.classList.add('disabled');
if (p.icon) b.innerHTML = `<span class="ctx-pill-icon">${p.icon}</span>`;
const lbl = document.createElement('span');
lbl.textContent = p.label;
b.appendChild(lbl);
if (p.shortcut) {
const sc = document.createElement('span');
sc.className = 'ctx-shortcut';
sc.textContent = p.shortcut;
b.appendChild(sc);
}
if (p.tooltip) b.title = p.tooltip;
if (p.action && !p.disabled) {
b.onclick = () => { closeContextMenu(); p.action(); };
}
row.appendChild(b);
}
menu.appendChild(row);
continue;
}
_renderCtxItem(item, menu);
}
const escHandler = (e) => {
if (e.key === 'Escape') { closeContextMenu(); e.stopPropagation(); }
};
document.addEventListener('keydown', escHandler, true);
const outsideHandler = (e) => {
if (!menu.contains(e.target)) {
closeContextMenu();
}
};
setTimeout(() => document.addEventListener('pointerdown', outsideHandler, true), 0);
const origRemove = menu.remove.bind(menu);
menu.remove = () => {
document.removeEventListener('keydown', escHandler, true);
document.removeEventListener('pointerdown', outsideHandler, true);
origRemove();
};
_contextMenuEl = menu;
positionMenuWithinViewport(menu, clientX, clientY);
}
function getSelectionBoundsCm(frames) {
if (!frames.length) return null;
const minX = Math.min(...frames.map(f => f.x));
const minY = Math.min(...frames.map(f => f.y));
const maxX = Math.max(...frames.map(f => f.x + f.width));
const maxY = Math.max(...frames.map(f => f.y + f.height));
return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}
function duplicateSelectedFrames() {
if (!(window.WandHome && WandHome.on()) && typeof isDeepSelectedGroupChild === 'function' && isDeepSelectedGroupChild()) {
if (typeof showRuleToast === 'function') {
showRuleToast(_zh('Geht in der Gruppe noch nicht. Dupliziere die ganze Gruppe.', 'Duplizieren innerhalb einer Gruppe kommt später.'));
}
return;
}
copySelectedFrames();
pasteFrames();
}
function toggleSelectedFramesLocked() {
const frames = getSelectedFrames();
if (!frames.length) return;
const allLocked = frames.every(f => f.locked);
const snap = window.WandMoments && WandMoments.locks ? WandMoments.locks(frames) : () => {};      // Zuhause: the lock snaps (home-moments.js)
for (const f of frames) f.locked = !allLocked;
saveToHistory();
refreshUI();
snap();
showRuleToast(allLocked ? 'Entsperrt' : 'Gesperrt');
}
function copyDrillDataForSelection() {
const frames = getSelectedFrames();
if (!frames.length || !WandPlan.allow('export')) return;
let text = '';
for (const f of frames) {
const holes = getFrameHoles(f), mounts = holes.length || WandWords.home ? holes : getFrameMounts(f);      // where to drill: a picture hook is counted in
const e = frameEdges(f);
text += `${_zh(WandChecks.title(f), f.name)} (${WandUnits.formatDimensions(f.width, f.height)})\n`;
if (WandExport.noDrill(f, state)) text += `  ${WandExport.noDrillText({ noDrill: true })}\n`;
const unknown = WandNail.unknown(f), high = unknown && _asksForNail() && WandHardware.frameStatus(f) !== 'invalid' && !WandShape.over(f).cm ? '' : WandShape.noHoles(f);
if (WandExport.hangs(f, state)) {
text += '  Hängt schon, kein Loch nötig\n';
} else if (high) {
text += `  ${high}\n`;
} else if (unknown) {
text += `  ${unknown === 'Noch nicht gemessen.' ? 'Aufhänger noch nicht gemessen.' : unknown}\n`;
} else if (mounts.length > 0) {
mounts.forEach((m, i) => {
const fromLeft = WandUnits.formatLength(e.left + m.x);
const fromBottom = WandUnits.formatLength(state.wall.height - (e.top + m.y));
text += `  ${_zh(mounts.length > 1 ? `Loch ${i + 1}` : 'Loch', `P${i + 1}`)}: ${fromLeft} ab links, ${fromBottom} ab Boden\n`;
});
} else if (!WandWords.home) {
text += `  Bohrpunkt: ${WandUnits.formatLength(e.drillX)} ab links, ${WandUnits.formatLength(drillFromFloor(f))} ab Boden\n`;
}
if (!high && WandExport.hungElsewhere(f, state)) text += `  ${WandExport.ELSEWHERE}.\n`;
if (holes.length && !high && !unknown && !WandExport.hangs(f, state) && WandMounting.hookCm(state) && WandHardware.hasDrillPoints(f, state)) text += `  Bilderhaken ${WandUnits.formatLength(WandMounting.hookCm(state))} eingerechnet.\n`;
text += '\n';
}
if (navigator.clipboard && navigator.clipboard.writeText) {
navigator.clipboard.writeText(text.trim())
.then(() => showRuleToast(_zh('Masse kopiert.', 'Bohrdaten kopiert.')))
.catch(() => showFailure(_zh('Kopieren hat nicht geklappt.', 'Kopieren fehlgeschlagen.')));
} else {
showFailure(_zh('Kopieren geht in diesem Browser nicht.', 'Zwischenablage nicht verfügbar.'));
}
}
function addFrameAtCanvasPosition(xCm, yCm) {
if (!WandPlan.allowFrames(1)) return;
const f = createFrame({ x: Math.max(0, xCm - 25), y: Math.max(0, yCm - 35) });
state.frames.push(f);
selectFrame(f.id);
saveToHistory();
refreshAll();
}
function buildSingleFrameMenu(f) {
const locked = f.locked;
const header = {
title: _zh(WandChecks.title(f), f.name),
meta: WandUnits.formatDimensions(f.width, f.height) + (locked ? ' · Gesperrt' : ''),
};
const items = [
{ label: 'Details öffnen', action: () => {
expandPanelAndScrollToSection('left', 'frame-editor');
}},
{ label: _zh('Bild tauschen', 'Bild ersetzen'), action: () => {
expandPanelAndScrollToSection('left', 'frame-editor');
setTimeout(() => document.getElementById('fe-image-upload-label')?.click(), 300);
}},
{ label: 'Duplizieren', shortcut: _modKey + 'D', action: duplicateSelectedFrames },
{ label: locked ? 'Entsperren' : 'Sperren', shortcut: _modKey + 'L', action: toggleSelectedFramesLocked },
'divider',
{ label: _zh('In die Mitte der Wand', 'Auf Wandmitte (H)'), action: () => centerFrameOnWallOnce(f.id) },
{ label: _zh('Auf halbe Höhe der Wand', 'Auf Wandmitte (V)'), action: () => centerFrameOnWallVerticalOnce(f.id) },
{ label: `${_zh('Auf Augenhöhe setzen', 'Auf Mittellinie setzen')} (${WandUnits.formatLength(WandCentreLine.get(state), 0)})`, action: () => placeFramesOnCentreLine([f]) },
...(WandLedge.list(state).length ? [{ label: _zh('Auf die Bilderleiste', 'Auf die Bilderleiste stellen'), action: () => placeFramesOnLedge([f]) }] : []),
{ label: `${_zh('Auf Augenhöhe halten', 'Mitte auf Augenhöhe halten')} (${WandUnits.formatLength(WandCentreLine.get(state), 0)})`, action: () => createCenterAtRule([f]) },
{ label: 'Deckenabstand halten', action: () => createMinEdgeRule([f], 'top') },
{ label: _zh('Heranholen', 'In Ansicht zentrieren'), shortcut: _modKey + '2', action: centerSelectionInView },
];
if (isStaircaseWall()) {
items.push({ label: _zh('An der Treppe ausrichten', 'An Treppenlinie ausrichten'), action: () => {
alignFrameToStaircase(f.id);
applyAndCommit([f.id], true, true);                  // a rule may hold it; others stay
saveToHistory();
refreshUI();
}});
items.push({ label: _zh('Auf Mindestabstand zur Treppe', 'An Sicherheitslinie ausrichten'), action: () => {
if (f.locked) { showRuleToast(_zh('Das Bild ist gesperrt. Entsperr es.', 'Bild ist gesperrt.')); return; }
moveFrameToStaircaseSafetyLine(f);
const onto = _ontoNow();
applyAndCommit([f.id], true, true);
saveToHistory();
refreshUI();
sayAfter([_zh('Mindestabstand zur Treppe, soweit es geht.', 'Bild an Sicherheitslinie ausgerichtet.'), onto()].filter(Boolean).join(' '));
}});
items.push({ label: f.staircaseLineLocked ? _zh('Abstand zur Treppe lösen', 'Fixierung an Sicherheitslinie lösen') : _zh('Abstand zur Treppe halten', 'An Sicherheitslinie fixieren'),
action: () => toggleFrameStaircaseLock(f.id),
disabled: f.locked,
});
}
items.push('divider');
items.push({ label: _zh('Masse kopieren', 'Bohrdaten kopieren'), action: copyDrillDataForSelection });
const frameGroup = getGroupForFrame(f.id);
if (frameGroup) {
items.push('divider');
items.push({ label: `Gruppe „${frameGroup.name}“ auswählen`, action: () => selectGroup(frameGroup.id) });
items.push({ label: _zh('Aus der Gruppe nehmen', 'Aus Gruppe entfernen'), action: () => removeFramesFromGroup([f.id], frameGroup.id) });
items.push({ label: 'Gruppe auflösen', action: () => ungroupById(frameGroup.id) });
}
items.push('divider');
items.push({ label: 'Löschen', shortcut: _isMac ? '⌫' : 'Del', danger: true, action: deleteSelectedFrames });
return { header, items };
}
function buildMultiFrameMenu(frames) {
const n = frames.length;
const bounds = getSelectionBoundsCm(frames);
const header = {
title: `${n} Bilder ausgewählt`,
meta: bounds ? `${WandUnits.formatDimensions(bounds.width, bounds.height)} Auswahl` : '',
};
const items = [];
const alignStatus = canAlignSelection(frames);
const alignBlocked = !alignStatus.ok && alignStatus.reason === 'distanceRulesBlockAlignment';
items.push({ section: 'Ausrichten' });
items.push({ iconGrid: [
{ icon: _alignIcons.alignLeft,    tooltip: alignBlocked ? _zh('Lös erst jeden festen Abstand.', 'Fixierte Abstände blockieren Ausrichtung') : 'Linke Kanten ausrichten',      disabled: alignBlocked, action: () => alignSelectedFramesOnce('ALIGN_LEFT') },
{ icon: _alignIcons.alignCenterX, tooltip: alignBlocked ? _zh('Lös erst jeden festen Abstand.', 'Fixierte Abstände blockieren Ausrichtung') : _zh('Mitte, untereinander', 'Horizontal mittig ausrichten'), disabled: alignBlocked, action: () => alignSelectedFramesOnce('ALIGN_CENTER_H') },
{ icon: _alignIcons.alignRight,   tooltip: alignBlocked ? _zh('Lös erst jeden festen Abstand.', 'Fixierte Abstände blockieren Ausrichtung') : 'Rechte Kanten ausrichten',     disabled: alignBlocked, action: () => alignSelectedFramesOnce('ALIGN_RIGHT') },
{ icon: _alignIcons.alignTop,     tooltip: alignBlocked ? _zh('Lös erst jeden festen Abstand.', 'Fixierte Abstände blockieren Ausrichtung') : 'Oberkanten ausrichten',        disabled: alignBlocked, action: () => alignSelectedFramesOnce('ALIGN_TOP') },
{ icon: _alignIcons.alignCenterY, tooltip: alignBlocked ? _zh('Lös erst jeden festen Abstand.', 'Fixierte Abstände blockieren Ausrichtung') : _zh('Mitte, in einer Reihe', 'Vertikal mittig ausrichten'),   disabled: alignBlocked, action: () => alignSelectedFramesOnce('ALIGN_CENTER_V') },
{ icon: _alignIcons.alignBottom,  tooltip: alignBlocked ? _zh('Lös erst jeden festen Abstand.', 'Fixierte Abstände blockieren Ausrichtung') : 'Unterkanten ausrichten',       disabled: alignBlocked, action: () => alignSelectedFramesOnce('ALIGN_BOTTOM') },
]});
if (n >= 3) {
items.push({ section: 'Verteilen' });
items.push({ pillRow: [
{ icon: _alignIcons.distribH, label: _zh('Waagrecht', 'Horizontal'), tooltip: alignBlocked ? _zh('Lös erst jeden festen Abstand.', 'Fixierte Abstände blockieren Verteilung') : _zh('Waagrecht verteilen', 'Horizontal verteilen'), disabled: alignBlocked, action: () => distributeSelectedFramesOnce('h') },
{ icon: _alignIcons.distribV, label: _zh('Senkrecht', 'Vertikal'),   tooltip: alignBlocked ? _zh('Lös erst jeden festen Abstand.', 'Fixierte Abstände blockieren Verteilung') : _zh('Senkrecht verteilen', 'Vertikal verteilen'), disabled: alignBlocked, action: () => distributeSelectedFramesOnce('v') },
]});
}
items.push({ section: _zh('Abstand', 'Layout') });
if (n === 2) {
const gapStatus = canCreateDistanceRule(frames);
if (gapStatus.ok) {
items.push({ pillRow: [
{ icon: _alignIcons.gap, label: _zh('Abstand halten', 'Abstand fixieren'), tooltip: _zh('Der Abstand bleibt beim Verschieben.', 'Aktuellen Abstand als Layout-Regel speichern'), action: () => createGapRuleFromSelection(getSelectedFrames()) },
]});
} else if (gapStatus.reason === 'duplicateDistanceRule') {
items.push({ pillRow: [
{ icon: _alignIcons.gap, label: _zh('Halten schon Abstand', 'Abstand bereits fixiert'), tooltip: _zh('Diese Bilder halten schon Abstand.', 'Zwischen diesen Bildern ist bereits ein Abstand fixiert'), disabled: true },
]});
} else {
items.push({ pillRow: [
{ icon: _alignIcons.gap, label: _zh('Abstand halten', 'Abstand fixieren'), tooltip: gapStatus.message, disabled: true },
]});
}
} else {
items.push({ pillRow: [
{ icon: _alignIcons.gap, label: _zh('Abstand halten', 'Abstand fixieren'), tooltip: _zh('Nur mit zwei Bildern. Bei mehr hilft eine Gruppe.', 'Nur für genau 2 Bilder. Für 3+ Bilder: Gruppe erstellen.'), disabled: true },
]});
}
items.push({ section: 'Regeln' });
if (n >= 3) {
items.push({ pillRow: [
{ label: _zh('Waagrecht gleich', 'Gleiche Abstände H'), tooltip: _zh('Die Abstände nebeneinander bleiben gleich.', 'Abstände zwischen den Bildern (links → rechts) dauerhaft gleich halten'), action: () => createEqualGapsRules(getSelectedFrames(), 'h') },
{ label: _zh('Senkrecht gleich', 'Gleiche Abstände V'), tooltip: _zh('Die Abstände übereinander bleiben gleich.', 'Abstände zwischen den Bildern (oben → unten) dauerhaft gleich halten'), action: () => createEqualGapsRules(getSelectedFrames(), 'v') },
]});
}
if (n === 2 || n === 3) {
items.push({ pillRow: [
{ label: n === 2 ? _zh('Gleich weit von der Mitte', 'Symmetrisch zur Wandmitte') : _zh('Gleich weit vom Mittelbild', 'Äussere symmetrisch um Mitte'),
tooltip: n === 2 ? _zh('Beide bleiben gleich weit von der Mitte der Wand.', 'Beide Bilder spiegelbildlich zur Wandmitte halten') : _zh('Die äusseren bleiben gleich weit vom mittleren Bild.', 'Linkes und rechtes Bild spiegelbildlich um das mittlere halten'),
action: () => createSymmetryRule(getSelectedFrames()) },
]});
}
items.push({ pillRow: [
{ label: _zh('Auf Augenhöhe', 'Je auf Mittellinie'), tooltip: _zh(`Setzt die Bildmitten auf ${WandUnits.formatLength(WandCentreLine.get(state), 0)}, ohne Regel.`, `Jedes gewählte Bild einzeln mit seiner Mitte auf ${WandUnits.formatLength(WandCentreLine.get(state), 0)} setzen (ohne Regel)`), action: () => placeFramesOnCentreLine(getSelectedFrames()) },
...(WandLedge.list(state).length ? [{ label: _zh('Auf die Bilderleiste', 'Auf die Bilderleiste stellen'), action: () => placeFramesOnLedge(getSelectedFrames()) }] : []),
{ label: _zh('Augenhöhe halten', 'Mitte auf Augenhöhe'), tooltip: _zh(`Die Mitte dieser Bilder bleibt ${WandUnits.formatLength(WandCentreLine.get(state), 0)} ab Boden.`, `Mitte der Auswahl ${WandUnits.formatLength(WandCentreLine.get(state), 0)} über dem Boden halten`), action: () => createCenterAtRule(getSelectedFrames()) },
{ label: 'Deckenabstand halten', tooltip: _zh('Das oberste Bild kommt der Decke nicht näher.', 'Aktuellen Abstand zur Decke als Mindestabstand speichern'), action: () => createMinEdgeRule(getSelectedFrames(), 'top') },
]});
items.push({ pillRow: [
{ label: state.selectedGroupId ? _zh('Mitte der Wand', 'Gruppe zentrieren') : _zh('Mitte der Wand', 'Auswahl zentrieren'), action: centerSelectedGroupOnWallOnce },
{ label: _zh('Heranholen', 'Ansicht zentrieren'), shortcut: _modKey + '2', action: centerSelectionInView },
]});
if (isStaircaseWall()) {
items.push({ pillRow: [
{ label: _zh('An der Treppe ausrichten', 'An Treppenlinie ausrichten'), action: alignSelectedToStaircase },
{ label: _zh('Auf Mindestabstand zur Treppe', 'An Sicherheitslinie ausrichten'), action: alignSelectedFramesToStaircaseSafetyLine },
]});
const allLocked = frames.filter(f => !f.locked).every(f => f.staircaseLineLocked);
const lockLabel = allLocked ? _zh('Abstand zur Treppe lösen', 'Fixierung an Sicherheitslinie lösen') : _zh('Abstand zur Treppe halten', 'An Sicherheitslinie fixieren');
items.push({ label: lockLabel, action: () => {
const movable = frames.filter(f => !f.locked);
if (movable.length === 0) { showRuleToast(_zh('Entsperr zuerst, was gesperrt ist.', 'Keine bewegbaren Bilder.')); return; }
if (!allLocked) { fixToStaircaseSafetyLine(movable); return; }
for (const f of movable) f.staircaseLineLocked = false;
applyAndCommit([], true, true);
saveToHistory();
refreshUI();
sayAfter(_zh('Abstand zur Treppe gelöst.', 'Fixierung gelöst.'));
}});
}
items.push('divider');
items.push({ pillRow: [
{ label: 'Duplizieren', shortcut: _modKey + 'D', action: duplicateSelectedFrames },
{ label: frames.every(f => f.locked) ? 'Entsperren' : 'Sperren', shortcut: _modKey + 'L', action: toggleSelectedFramesLocked },
]});
items.push({ label: _zh('Masse kopieren', 'Bohrdaten kopieren'), action: copyDrillDataForSelection });
const matchingGroup = getGroupMatchingSelection();
const anyInGroup = frames.some(f => getGroupForFrame(f.id));
if (matchingGroup) {
items.push({ label: 'Gruppe auflösen', shortcut: _modKey + '⇧G', action: () => ungroupById(matchingGroup.id) });
items.push({ label: 'Gruppe duplizieren', action: () => duplicateGroup(matchingGroup.id) });
} else if (n >= 2) {
const activeGroup = state.selectedGroupId ? getGroupById(state.selectedGroupId) : null;
const ungroupedFrames = frames.filter(f => !getGroupForFrame(f.id));
const groupedFrames = frames.filter(f => getGroupForFrame(f.id));
const groupsInSelection = new Map(); // groupId → group
for (const f of frames) {
const fg = getGroupForFrame(f.id);
if (fg && !groupsInSelection.has(fg.id)) groupsInSelection.set(fg.id, fg);
}
const distinctGroups = [...groupsInSelection.values()];
if (distinctGroups.length >= 2) {
const groupNames = distinctGroups.map(g => escHtml(g.name)).join(' + ');
const ungroupedIds = ungroupedFrames.map(f => f.id);
items.push({ label: `Gruppen zusammenführen (${groupNames})`, action: () => {
mergeGroups(distinctGroups.map(g => g.id), ungroupedIds.length > 0 ? ungroupedIds : null);
}});
}
if (activeGroup && ungroupedFrames.length > 0) {
items.push({ label: `${ungroupedFrames.length === 1 ? ungroupedFrames[0].name : ungroupedFrames.length + ' Bilder'} zu „${activeGroup.name}“ hinzufügen`, action: () => {
addFramesToGroup(ungroupedFrames.map(f => f.id), activeGroup.id);
const updated = getGroupById(activeGroup.id);
if (updated) {
state.selectedFrameIds = new Set(updated.frameIds);
state.selectedFrameId = updated.frameIds[0] || null;
}
refreshUI();
}});
}
if (!anyInGroup) {
items.push({ label: 'Gruppe erstellen', shortcut: _modKey + 'G', action: createGroupFromSelection });
if (state.groups.length > 0) {
for (const g of state.groups) {
items.push({ label: `Zu „${escHtml(g.name)}“ hinzufügen`, action: () => addFramesToGroup(frames.map(f => f.id), g.id) });
}
}
} else if (distinctGroups.length < 2 && ungroupedFrames.length > 0 && groupedFrames.length > 0) {
items.push({ label: 'Neue Gruppe aus Auswahl', shortcut: _modKey + 'G', action: () => {
for (const f of groupedFrames) {
const oldGroup = getGroupForFrame(f.id);
if (oldGroup) removeFramesFromGroup([f.id], oldGroup.id);
}
createGroupFromSelection();
}});
}
}
items.push('divider');
items.push({ label: `${n} Bilder löschen`, shortcut: _isMac ? '⌫' : 'Del', danger: true, action: deleteSelectedFrames });
return { header, items };
}
function buildCanvasMenu(wallX, wallY) {
const insideWall = wallX >= 0 && wallX <= state.wall.width && wallY >= 0 && wallY <= state.wall.height;
const clampedX = Math.max(0, Math.min(state.wall.width, wallX));
const clampedY = Math.max(0, Math.min(state.wall.height, wallY));
const items = [];
if (insideWall) {
items.push({ label: _zh('Leeren Rahmen hinzufügen', 'Rahmen hinzufügen'), action: () => addFrameAtCanvasPosition(clampedX, clampedY) });
items.push('divider');
if (window.addGuide) {
items.push({ label: `${_zh('Senkrechte', 'Vertikale')} Hilfslinie bei ${WandUnits.formatLength(clampedX, 0)}`, action: () => {
addGuide('vertical', clampedX); if (window.renderGuidesPanel) renderGuidesPanel(); saveToHistory();
}});
items.push({ label: `${_zh('Waagrechte', 'Horizontale')} Hilfslinie bei ${WandUnits.formatLength(clampedY, 0)}`, action: () => {
addGuide('horizontal', clampedY); if (window.renderGuidesPanel) renderGuidesPanel(); saveToHistory();
}});
items.push('divider');
}
}
items.push({ label: _zh('Ganze Wand zeigen', 'Wand einpassen'), shortcut: _modKey + '1', action: fitView });
items.push({ label: 'Ansicht zurücksetzen', action: resetView });
if (state.selectedFrameIds.size > 0) {
items.push({ label: 'Auswahl aufheben', action: () => selectFrame(null) });
}
items.push('divider');
items.push({ label: 'Export / Drucken', shortcut: _modKey + 'E', action: () => {
if (window.WandExport && WandExport.openExportModal) WandExport.openExportModal();
}});
return { header: null, items };
}
function handleCanvasContextMenu(e) {
e.preventDefault();
if (state.drag && state.drag.active) cancelFrameDrag(); else state.drag = null;      // pulled already: back to where it hung, or it would stay lifted and without an undo step
if (state.marquee) { state.marquee = null; const w = document.getElementById('svg-wrapper'); if (w) w.classList.remove('is-marquee'); render(); }
if (state.isPanning) { state.isPanning = false; state.panStart = null; const w = document.getElementById('svg-wrapper'); if (w) w.classList.remove('is-panning'); if (window.WandGlow) WandGlow.viewRests(); }
const pt = getSvgPoint(e);
const wallPt = toWall(pt.x, pt.y);
const frameEl = e.target.closest('[data-frame-id]');
if (frameEl) {
const fid = frameEl.dataset.frameId;
const f = getFrame(fid);
if (!f) return;
if (state.selectedFrameIds.has(fid)) {
state.selectedFrameId = fid;
} else {
selectFrame(fid);
}
const frames = getSelectedFrames();
if (frames.length === 1) {
const { header, items } = buildSingleFrameMenu(frames[0]);
openContextMenu(e.clientX, e.clientY, items, header);
} else {
const { header, items } = buildMultiFrameMenu(frames);
openContextMenu(e.clientX, e.clientY, items, header);
}
} else {
const { items } = buildCanvasMenu(wallPt.x, wallPt.y);
openContextMenu(e.clientX, e.clientY, items, null);
}
}
document.getElementById('wall-svg').addEventListener('contextmenu', handleCanvasContextMenu);
window._modKey                  = _modKey;
window._isMac                   = _isMac;
window._isTyping                = _isTyping;
window.closeFloatingMenus       = closeFloatingMenus;
window.openFloatingMenu         = openFloatingMenu;
window.openZoomMenu             = openZoomMenu;
window.openAlignMenu            = openAlignMenu;
window.openDistributeMenu       = openDistributeMenu;
window.renderFloatingControls   = renderFloatingControls;
window.renderSelectionActionBar = renderSelectionActionBar;
window.isContextMenuOpen        = isContextMenuOpen;
window.closeContextMenu         = closeContextMenu;
window.openContextMenu          = openContextMenu;
window.duplicateSelectedFrames  = duplicateSelectedFrames;
window.toggleSelectedFramesLocked = toggleSelectedFramesLocked;
window.copyDrillDataForSelection = copyDrillDataForSelection;
window.addFrameAtCanvasPosition = addFrameAtCanvasPosition;
window.handleCanvasContextMenu  = handleCanvasContextMenu;
