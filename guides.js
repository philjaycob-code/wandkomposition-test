const GUIDE_SNAP_TOLERANCE_CM = 1.0;
const GUIDE_COLORS = {
custom:              '#4361ee',
'wall-center':       '#9b5de5',
'eye-level':         '#e63946',
'composition-center':'#2a9d8f',
'safe-zone':         '#e9c46a',
};
function ensureGuideState() {
if (!state.guides) state.guides = [];
if (!state.guideLocks) state.guideLocks = [];
if (!state.nextGuideId) state.nextGuideId = 1;
if (!state.nextGuideLockId) state.nextGuideLockId = 1;
if (state.selectedGuideId === undefined) state.selectedGuideId = null;
if (state.showGuides === undefined) state.showGuides = true;
if (state._activeGuideSnap === undefined) state._activeGuideSnap = null;
if (state._guideDrag === undefined) state._guideDrag = null;
}
function createGuide(overrides = {}) {
ensureGuideState();
const id = 'g' + state.nextGuideId++;
return {
id,
name: '',
orientation: 'horizontal', // 'horizontal' | 'vertical'
position: 0,               // cm: y from top (horizontal) or x from left (vertical)
visible: true,
locked: false,
type: 'custom',            // 'custom' | 'wall-center' | 'eye-level' | 'composition-center'
color: GUIDE_COLORS.custom,
...overrides,
};
}
function addGuide(orientation, positionCm, options = {}) {
ensureGuideState();
const name = options.name || (orientation === 'horizontal'
? `${_zh('Waagrecht,', 'H-Linie')} ${WandUnits.formatLength(positionCm, 0)}`
: `${_zh('Senkrecht,', 'V-Linie')} ${WandUnits.formatLength(positionCm, 0)}`);
const guide = createGuide({
orientation,
position: positionCm,
name,
type: options.type || 'custom',
color: options.color || GUIDE_COLORS[options.type || 'custom'] || GUIDE_COLORS.custom,
...options,
});
state.guides.push(guide);
saveToHistory();
renderGuidesPanel();
render();
showRuleToast(`Hilfslinie: ${guide.name}`);
return guide;
}
function addWallCenterGuide(axis) {
ensureGuideState();
if (axis === 'vertical' || axis === 'v') {
const pos = state.wall.width / 2;
const existing = state.guides.find(g => g.type === 'wall-center' && g.orientation === 'vertical');
if (existing) { showRuleToast(_zh('Die Linie gibt es schon.', 'Vertikale Wandmitte existiert bereits')); return existing; }
return addGuide('vertical', pos, {
name: _zh('Mitte der Wand, senkrecht', 'Wandmitte vertikal'),
type: 'wall-center',
});
} else {
const pos = state.wall.height / 2;
const existing = state.guides.find(g => g.type === 'wall-center' && g.orientation === 'horizontal');
if (existing) { showRuleToast(_zh('Die Linie gibt es schon.', 'Horizontale Wandmitte existiert bereits')); return existing; }
return addGuide('horizontal', pos, {
name: _zh('Mitte der Wand, waagrecht', 'Wandmitte horizontal'),
type: 'wall-center',
});
}
}
const _alongOf = g => (g.orientation === 'vertical' ? 'width' : 'height');
const _farRim = (g, size) => (/\b(rechts|unten)\b/.test(g.name || '') ? true : /\b(links|oben)\b/.test(g.name || '') ? false : g.position > size / 2);
function guidesToWidth(o, from, to) {
if (!o || from === to) return;
for (const g of o.guides || []) {
if (g.orientation !== 'vertical') continue;
if (g.type === 'wall-center') g.position = to / 2;
else if (g.type === 'safe-zone' && _farRim(g, from)) g.position += to - from;
}
}
const _rimSaid = g => { const m = /(\d+(?:[.,]\d+)?)\s*(cm|mm|in|"|″)/.exec(g.name || ''); return m ? Number(m[1].replace(',', '.')) * ({ cm: 1, mm: 0.1 }[m[2]] || 2.54) : null; };
function mendWallGuides(guides, wall) {
for (const g of guides || []) {
const size = wall[_alongOf(g)];
if (!(size > 0)) continue;
if (g.type === 'wall-center') { if (Math.abs(g.position - size / 2) > 0.001) g.position = size / 2; continue; }
if (g.type !== 'safe-zone') continue;
const far = _farRim(g, size), dist = far ? size - g.position : g.position, said = _rimSaid(g);
if (said !== null && Math.abs(dist - said) <= 0.5) continue;
const twin = guides.find(q => q !== g && q.type === 'safe-zone' && q.orientation === g.orientation && _farRim(q, size) !== far), across = twin ? (far ? twin.position : size - twin.position) : null;
const sure = said !== null && across !== null && Math.abs(across - said) <= 0.5 ? across : dist < 0 ? (said !== null ? said : across) : null;
if (sure !== null && sure >= 0 && sure < size) g.position = far ? size - sure : sure;
}
}
function guideWasMoved(g) {
if (!g) return;
const size = state.wall[_alongOf(g)];
if (g.type === 'wall-center' && Math.abs(g.position - size / 2) > 0.05) {
g.type = 'custom'; g.color = GUIDE_COLORS.custom;
g.name = g.orientation === 'vertical' ? _zh('Senkrechte Linie', `V-Linie ${WandUnits.formatLength(g.position, 0)}`) : _zh('Waagrechte Linie', `H-Linie ${WandUnits.formatLength(g.position, 0)}`);
} else if (g.type === 'eye-level' && window.WandLinien && WandLinien.on() && Math.abs(state.wall.height - g.position - WandCentreLine.get(state)) > 0.05) {      // the page keeps saying the project's height: this is a line of one's own now
g.type = 'custom'; g.color = GUIDE_COLORS.custom; g.name = 'Waagrechte Linie';
} else if (g.type === 'safe-zone' && /\d/.test(g.name || '')) g.name = g.name.replace(/\d.*$/, WandUnits.formatLength(_farRim(g, size) ? size - g.position : g.position));
}
function addEyeLevelGuide(eyeLevelFromFloorCm = WandCentreLine.get(state)) {
ensureGuideState();
const existing = state.guides.find(g => g.type === 'eye-level');
if (existing) { showRuleToast(_zh('Die Linie gibt es schon.', 'Augenhöhe existiert bereits')); return existing; }
const yFromTop = state.wall.height - eyeLevelFromFloorCm;
return addGuide('horizontal', yFromTop, {
name: `Augenhöhe (${WandUnits.formatLength(eyeLevelFromFloorCm, 0)})`,
type: 'eye-level',
});
}
function addCompositionCenterGuide(axis) {
ensureGuideState();
const frames = state.frames;
if (frames.length === 0) { showRuleToast(_zh('Hier ist noch kein Bild.', 'Keine Bilder vorhanden')); return null; }
const bounds = getCompositionBoundsCm(frames);
if (axis === 'vertical' || axis === 'v') {
const pos = (bounds.left + bounds.right) / 2;
return addGuide('vertical', pos, {
name: _zh('Mitte der Bilder, senkrecht', 'Kompositionsmitte V'),
type: 'composition-center',
});
} else {
const pos = (bounds.top + bounds.bottom) / 2;
return addGuide('horizontal', pos, {
name: _zh('Mitte der Bilder, waagrecht', 'Kompositionsmitte H'),
type: 'composition-center',
});
}
}
function deleteGuide(guideId) {
ensureGuideState();
state.guides = state.guides.filter(g => g.id !== guideId);
state.guideLocks = state.guideLocks.filter(l => l.guideId !== guideId);
if (state.selectedGuideId === guideId) state.selectedGuideId = null;
saveToHistory();
renderGuidesPanel();
renderGuideLocksPanel();
render();
}
function updateGuidePosition(guideId, positionCm) {
const g = state.guides.find(g => g.id === guideId);
if (!g) return;
g.position = clampGuidePositionToWall(g.orientation, positionCm);
applyGuideLocksForGuide(guideId);
render();
renderGuidesPanel();
}
function renameGuide(guideId, name) {
const g = state.guides.find(g => g.id === guideId);
if (g) g.name = name;
renderGuidesPanel();
}
function toggleGuideVisibility(guideId) {
const g = state.guides.find(g => g.id === guideId);
if (g) g.visible = !g.visible;
render();
renderGuidesPanel();
}
function toggleGuideLocked(guideId) {
const g = state.guides.find(g => g.id === guideId);
if (g) g.locked = !g.locked;
renderGuidesPanel();
}
function createGuideLock(frameId, guideId, snapPoint) {
ensureGuideState();
const existing = state.guideLocks.find(l =>
l.frameId === frameId && l.guideId === guideId && l.snapPoint === snapPoint
);
if (existing) return existing;
const lock = {
id: 'gl' + state.nextGuideLockId++,
frameId,
guideId,
snapPoint,
enabled: true,
};
state.guideLocks.push(lock);
applyGuideLockToFrame(lock);
saveToHistory();
renderGuideLocksPanel();
render();
updateFrameEditor();
updateDrillTable();
return lock;
}
function deleteGuideLock(lockId) {
state.guideLocks = state.guideLocks.filter(l => l.id !== lockId);
saveToHistory();
renderGuideLocksPanel();
render();
}
function toggleGuideLockEnabled(lockId) {
const l = state.guideLocks.find(l => l.id === lockId);
if (!l) return;
l.enabled = !l.enabled;
if (l.enabled) applyGuideLockToFrame(l);
saveToHistory();
renderGuideLocksPanel();
render();
updateFrameEditor();
updateDrillTable();
}
function getFrameGuideLocks(frameId) {
return state.guideLocks.filter(l => l.frameId === frameId);
}
function getGuideLocksForGuide(guideId) {
return state.guideLocks.filter(l => l.guideId === guideId);
}
function applyGuideLockToFrame(lock) {
if (!lock.enabled) return;
const guide = state.guides.find(g => g.id === lock.guideId);
const frame = getFrame(lock.frameId);
if (!guide || !frame) return;
const pos = guide.position;
const mounts = getFrameMounts(frame);
const m0 = mounts[0];
if (guide.orientation === 'vertical') {
switch (lock.snapPoint) {
case 'left':       frame.x = pos; break;
case 'right':      frame.x = pos - frame.width; break;
case 'centerX':    frame.x = pos - frame.width / 2; break;
case 'drillPointX': frame.x = pos - m0.x; break;
}
} else {
switch (lock.snapPoint) {
case 'top':        frame.y = pos; break;
case 'bottom':     frame.y = pos - frame.height; break;
case 'centerY':    frame.y = pos - frame.height / 2; break;
case 'drillPointY': frame.y = pos - m0.y; break;
}
}
}
function applyAllGuideLocks() {
ensureGuideState();
for (const lock of state.guideLocks) {
if (lock.enabled) applyGuideLockToFrame(lock);
}
}
function applyGuideLocksForGuide(guideId) {
const locks = getGuideLocksForGuide(guideId);
for (const lock of locks) {
if (lock.enabled) applyGuideLockToFrame(lock);
}
}
function getFrameGuideSnapPoints(frame) {
const mounts = getFrameMounts(frame);
const m0 = mounts[0];
return {
left:        frame.x,
right:       frame.x + frame.width,
top:         frame.y,
bottom:      frame.y + frame.height,
centerX:     frame.x + frame.width / 2,
centerY:     frame.y + frame.height / 2,
drillPointX: frame.x + m0.x,
drillPointY: frame.y + m0.y,
};
}
const SNAP_POINT_LABELS = {
left:        'Linke Kante',
right:       'Rechte Kante',
top:         'Oberkante',
bottom:      'Unterkante',
centerX:     'Mitte',
centerY:     'Mitte',
drillPointX: _zh('Loch', 'Bohrpunkt'),
drillPointY: _zh('Loch', 'Bohrpunkt'),
};
function findNearestGuideSnap(frame, proposedX, proposedY) {
ensureGuideState();
const tolerance = window.snapToleranceCm ? snapToleranceCm() : GUIDE_SNAP_TOLERANCE_CM;
const visibleGuides = state.guides.filter(g => g.visible);
const mounts = getFrameMounts(frame);
const m0 = mounts[0];
const xPoints = [
{ key: 'left',        val: proposedX },
{ key: 'right',       val: proposedX + frame.width },
{ key: 'centerX',     val: proposedX + frame.width / 2 },
{ key: 'drillPointX', val: proposedX + m0.x },
];
const yPoints = [
{ key: 'top',         val: proposedY },
{ key: 'bottom',      val: proposedY + frame.height },
{ key: 'centerY',     val: proposedY + frame.height / 2 },
{ key: 'drillPointY', val: proposedY + m0.y },
];
let bestSnapX = null;
let bestSnapY = null;
for (const guide of visibleGuides) {
if (guide.orientation === 'vertical') {
for (const pt of xPoints) {
const dist = Math.abs(pt.val - guide.position);
if (dist < tolerance && (!bestSnapX || dist < bestSnapX.distance)) {
let newX = proposedX;
switch (pt.key) {
case 'left':        newX = guide.position; break;
case 'right':       newX = guide.position - frame.width; break;
case 'centerX':     newX = guide.position - frame.width / 2; break;
case 'drillPointX': newX = guide.position - m0.x; break;
}
bestSnapX = { guide, snapPoint: pt.key, distance: dist, newX };
}
}
} else {
for (const pt of yPoints) {
const dist = Math.abs(pt.val - guide.position);
if (dist < tolerance && (!bestSnapY || dist < bestSnapY.distance)) {
let newY = proposedY;
switch (pt.key) {
case 'top':         newY = guide.position; break;
case 'bottom':      newY = guide.position - frame.height; break;
case 'centerY':     newY = guide.position - frame.height / 2; break;
case 'drillPointY': newY = guide.position - m0.y; break;
}
bestSnapY = { guide, snapPoint: pt.key, distance: dist, newY };
}
}
}
}
return {
x: bestSnapX ? bestSnapX.newX : proposedX,
y: bestSnapY ? bestSnapY.newY : proposedY,
snapX: bestSnapX,
snapY: bestSnapY,
};
}
function renderGuideSvg() {
ensureGuideState();
if (window.WandLinien && WandLinien.on()) return WandLinien.svg();        // Zuhause and Gratis: home-linien.js
if (!state.showGuides) return '';
const visibleGuides = state.guides.filter(g => g.visible);
if (visibleGuides.length === 0) return '';
const origin = toSvg(0, 0);
const end = toSvg(state.wall.width, state.wall.height);
let html = '<g class="guide-lines-layer">';
for (const g of visibleGuides) {
const isSelected = state.selectedGuideId === g.id;
const color = escHtml(g.color || GUIDE_COLORS[g.type] || GUIDE_COLORS.custom);
const sw = isSelected ? 2 : 1;
const dash = g.locked ? '8,3' : '5,5';
const opacity = isSelected ? 1 : 0.7;
const hitW = 10; // wider invisible hit area for clicking
if (g.orientation === 'horizontal') {
const py = toSvg(0, g.position).y;
html += `<line data-guide-id="${escHtml(g.id)}" x1="${origin.x}" y1="${py}" x2="${end.x}" y2="${py}"
        stroke="transparent" stroke-width="${hitW}" style="cursor:${g.locked ? 'default' : 'ns-resize'};pointer-events:stroke"/>`;
html += `<line x1="${origin.x}" y1="${py}" x2="${end.x}" y2="${py}"
        stroke="${color}" stroke-width="${sw}" stroke-dasharray="${dash}" opacity="${opacity}" pointer-events="none"/>`;
html += renderGuideSvgLabel(g, origin.x - 2, py, 'end');
} else {
const px = toSvg(g.position, 0).x;
html += `<line data-guide-id="${escHtml(g.id)}" x1="${px}" y1="${origin.y}" x2="${px}" y2="${end.y}"
        stroke="transparent" stroke-width="${hitW}" style="cursor:${g.locked ? 'default' : 'ew-resize'};pointer-events:stroke"/>`;
html += `<line x1="${px}" y1="${origin.y}" x2="${px}" y2="${end.y}"
        stroke="${color}" stroke-width="${sw}" stroke-dasharray="${dash}" opacity="${opacity}" pointer-events="none"/>`;
html += renderGuideSvgLabel(g, px, origin.y - 2, 'middle');
}
if (g.locked) {
if (g.orientation === 'horizontal') {
const py = toSvg(0, g.position).y;
html += WandIcons.at('lock', end.x + 3, py - 6, 12, color);
} else {
const px = toSvg(g.position, 0).x;
html += WandIcons.at('lock', px - 6, end.y + 4, 12, color);
}
}
}
if (state._activeGuideSnap) {
html += renderGuideSnapHighlight(state._activeGuideSnap);
}
html += '</g>';
return html;
}
function renderGuideSvgLabel(guide, x, y, anchor) {
const isSelected = state.selectedGuideId === guide.id;
const isDragging = state._guideDrag && state._guideDrag.guideId === guide.id;
const color = escHtml(guide.color || GUIDE_COLORS.custom);
const fs = Math.max(8, Math.min(11, scale(2.5)));
const opacity = (isSelected || isDragging) ? 0.95 : 0.8;
const name = guide.name || '';
const distances = formatGuidePositionCompact(guide);
const distLabel = (isSelected || isDragging) ? formatGuidePositionDetailed(guide) : distances;
const charW = fs * 0.55;
const nameW = name.length * charW;
const distW = distLabel.length * charW;
const textW = Math.max(nameW, distW);
const padH = 4;
const padV = 3;
const lineH = fs + 2;
const hasName = name.length > 0;
const boxH = hasName ? lineH * 2 + padV * 2 : lineH + padV * 2;
const boxW = textW + padH * 2;
let bx = x;
if (anchor === 'end') bx = x - boxW;
else if (anchor === 'middle') bx = x - boxW / 2;
const by = y - boxH - 2;
let html = '';
html += `<rect x="${bx}" y="${by}" width="${boxW}" height="${boxH}" rx="3" ry="3"
    fill="white" fill-opacity="${opacity}" stroke="${color}" stroke-width="0.8" pointer-events="none"/>`;
const tx = bx + padH;
if (hasName) {
html += `<text x="${tx}" y="${by + padV + fs * 0.85}" font-size="${fs}" fill="${color}"
      font-weight="700" opacity="1" pointer-events="none" font-family="system-ui">${escHtml(name)}</text>`;
html += `<text x="${tx}" y="${by + padV + lineH + fs * 0.85}" font-size="${fs * 0.9}" fill="#555"
      font-weight="500" opacity="0.9" pointer-events="none" font-family="system-ui">${distLabel}</text>`;
} else {
html += `<text x="${tx}" y="${by + padV + fs * 0.85}" font-size="${fs}" fill="#444"
      font-weight="600" opacity="0.9" pointer-events="none" font-family="system-ui">${distLabel}</text>`;
}
return html;
}
function renderGuideSnapHighlight(snapInfo) {
let html = '';
const { snapX, snapY } = snapInfo;
if (snapX) {
const g = snapX.guide;
const px = toSvg(g.position, 0).x;
const origin = toSvg(0, 0);
const end = toSvg(0, state.wall.height);
html += `<line x1="${px}" y1="${origin.y}" x2="${px}" y2="${end.y}"
      stroke="${escHtml(g.color || GUIDE_COLORS.custom)}" stroke-width="2.5" stroke-dasharray="none" opacity="0.9" pointer-events="none"/>`;
}
if (snapY) {
const g = snapY.guide;
const py = toSvg(0, g.position).y;
const origin = toSvg(0, 0);
const end = toSvg(state.wall.width, 0);
html += `<line x1="${origin.x}" y1="${py}" x2="${end.x}" y2="${py}"
      stroke="${escHtml(g.color || GUIDE_COLORS.custom)}" stroke-width="2.5" stroke-dasharray="none" opacity="0.9" pointer-events="none"/>`;
}
if (snapX || snapY) {
const parts = [];
if (snapX) parts.push(`${SNAP_POINT_LABELS[snapX.snapPoint]}${_zh(':', ' →')} ${snapX.guide.name || formatGuidePosition(snapX.guide)}`);
if (snapY) parts.push(`${SNAP_POINT_LABELS[snapY.snapPoint]}${_zh(':', ' →')} ${snapY.guide.name || formatGuidePosition(snapY.guide)}`);
}
return html;
}
const _rulerFont = () => (window.WandBrand && WandBrand.studio() ? _uiFont() : 'system-ui');
const _markInk = g => (window.WandLinien && WandLinien.on() ? WandLinien.ink() : g.color || GUIDE_COLORS.custom);
function renderRulers() {
const topRuler = document.getElementById('ruler-top');
const leftRuler = document.getElementById('ruler-left');
if (!topRuler || !leftRuler) return;
const s = state.view.pxPerCm * state.view.zoom;
const w = state.wall.width;
const h = state.wall.height;
let majorStep, mediumStep, minorStep;
if (s >= 4)       { majorStep = 50; mediumStep = 10; minorStep = 5; }
else if (s >= 1.5) { majorStep = 50; mediumStep = 10; minorStep = null; }
else               { majorStep = 100; mediumStep = 50; minorStep = null; }
const topCanvas = topRuler.querySelector('canvas');
if (topCanvas) {
const rect = topRuler.getBoundingClientRect();
const dpr = window.devicePixelRatio || 1;
topCanvas.width = rect.width * dpr;
topCanvas.height = rect.height * dpr;
topCanvas.style.width = rect.width + 'px';
topCanvas.style.height = rect.height + 'px';
const ctx = topCanvas.getContext('2d');
ctx.scale(dpr, dpr);
ctx.clearRect(0, 0, rect.width, rect.height);
const rulerH = rect.height;
ctx.fillStyle = '#f8f9fa';
ctx.fillRect(0, 0, rect.width, rulerH);
ctx.strokeStyle = '#ddd';
ctx.lineWidth = 1;
ctx.beginPath();
ctx.moveTo(0, rulerH - 0.5);
ctx.lineTo(rect.width, rulerH - 0.5);
ctx.stroke();
for (let x = 0; x <= w; x += (minorStep || mediumStep)) {
const px = state.view.panX + x * s;
if (px < -10 || px > rect.width + 10) continue;
const isMajor = (x % majorStep === 0);
const isMedium = !isMajor && (x % mediumStep === 0);
const tickH = isMajor ? rulerH * 0.6 : isMedium ? rulerH * 0.35 : rulerH * 0.2;
ctx.strokeStyle = isMajor ? '#666' : '#999';
ctx.lineWidth = isMajor ? 1 : 0.5;
ctx.beginPath();
ctx.moveTo(px + 0.5, rulerH);
ctx.lineTo(px + 0.5, rulerH - tickH);
ctx.stroke();
if (isMajor && s > 0.5) {
ctx.fillStyle = '#555';
ctx.font = `${Math.max(8, Math.min(11, s * 3))}px ${_rulerFont()}`;
ctx.textAlign = 'center';
ctx.fillText(String(x), px, rulerH - tickH - 2);
}
}
for (const g of (state.guides || []).filter(g => g.visible && g.orientation === 'vertical')) {
const px = state.view.panX + g.position * s;
if (px < 0 || px > rect.width) continue;
ctx.fillStyle = _markInk(g);
ctx.beginPath();
ctx.moveTo(px - 4, rulerH);
ctx.lineTo(px + 4, rulerH);
ctx.lineTo(px, rulerH - 6);
ctx.closePath();
ctx.fill();
}
}
const leftCanvas = leftRuler.querySelector('canvas');
if (leftCanvas) {
const rect = leftRuler.getBoundingClientRect();
const dpr = window.devicePixelRatio || 1;
leftCanvas.width = rect.width * dpr;
leftCanvas.height = rect.height * dpr;
leftCanvas.style.width = rect.width + 'px';
leftCanvas.style.height = rect.height + 'px';
const ctx = leftCanvas.getContext('2d');
ctx.scale(dpr, dpr);
ctx.clearRect(0, 0, rect.width, rect.height);
const rulerW = rect.width;
ctx.fillStyle = '#f8f9fa';
ctx.fillRect(0, 0, rulerW, rect.height);
ctx.strokeStyle = '#ddd';
ctx.lineWidth = 1;
ctx.beginPath();
ctx.moveTo(rulerW - 0.5, 0);
ctx.lineTo(rulerW - 0.5, rect.height);
ctx.stroke();
for (let y = 0; y <= h; y += (minorStep || mediumStep)) {
const py = state.view.panY + y * s;
if (py < -10 || py > rect.height + 10) continue;
const isMajor = (y % majorStep === 0);
const isMedium = !isMajor && (y % mediumStep === 0);
const tickW = isMajor ? rulerW * 0.6 : isMedium ? rulerW * 0.35 : rulerW * 0.2;
ctx.strokeStyle = isMajor ? '#666' : '#999';
ctx.lineWidth = isMajor ? 1 : 0.5;
ctx.beginPath();
ctx.moveTo(rulerW, py + 0.5);
ctx.lineTo(rulerW - tickW, py + 0.5);
ctx.stroke();
if (isMajor && s > 0.5) {
ctx.fillStyle = '#555';
ctx.font = `${Math.max(8, Math.min(11, s * 3))}px ${_rulerFont()}`;
ctx.save();
ctx.translate(rulerW - tickW - 2, py);
ctx.rotate(-Math.PI / 2);
ctx.textAlign = 'center';
ctx.fillText(String(y), 0, 0);
ctx.restore();
}
}
for (const g of (state.guides || []).filter(g => g.visible && g.orientation === 'horizontal')) {
const py = state.view.panY + g.position * s;
if (py < 0 || py > rect.height) continue;
ctx.fillStyle = _markInk(g);
ctx.beginPath();
ctx.moveTo(rulerW, py - 4);
ctx.lineTo(rulerW, py + 4);
ctx.lineTo(rulerW - 6, py);
ctx.closePath();
ctx.fill();
}
}
}
function onGuideSvgMouseDown(e) {
const guideEl = e.target.closest('[data-guide-id]');
if (!guideEl) return false;
const near = window.WandLinien && WandLinien.on() ? WandLinien.near(e) : null;      // several within a finger's width: the nearest
const guideId = near ? near.id : guideEl.dataset.guideId;
const guide = state.guides.find(g => g.id === guideId);
if (!guide) return false;
e.stopPropagation();
state.selectedGuideId = guideId;
renderGuidesPanel();
render();
if (guide.locked) return true; // Selected but can't drag
const pt = getSvgPoint(e);
state._guideDrag = {
guideId,
startSvgX: pt.x,
startSvgY: pt.y,
startPosition: guide.position,
};
document.body.style.cursor = guide.orientation === 'horizontal' ? 'ns-resize' : 'ew-resize';
return true;
}
function onGuideMouseMove(e) {
if (!state._guideDrag) return false;
const pt = getSvgPoint(e);
const s = state.view.pxPerCm * state.view.zoom;
const guide = state.guides.find(g => g.id === state._guideDrag.guideId);
if (!guide) { state._guideDrag = null; return false; }
if (guide.orientation === 'horizontal') {
const dy = (pt.y - state._guideDrag.startSvgY) / s;
guide.position = clampGuidePositionToWall('horizontal', state._guideDrag.startPosition + dy);
} else {
const dx = (pt.x - state._guideDrag.startSvgX) / s;
guide.position = clampGuidePositionToWall('vertical', state._guideDrag.startPosition + dx);
}
applyGuideLocksForGuide(guide.id);
render();
renderRulers();
renderGuidesPanel();
return true;
}
function onGuideMouseUp() {
if (!state._guideDrag) return false;
const moved = state.guides.find(g => g.id === state._guideDrag.guideId);
if (moved && moved.position !== state._guideDrag.startPosition) guideWasMoved(moved);
state._guideDrag = null;
document.body.style.cursor = '';
saveToHistory();
updateFrameEditor();
updateDrillTable();
if (window.WandLinien && WandLinien.on()) refreshUI();             // the names come back, the list of the page has the new figure
return true;
}
function initRulerDrag() {
const topRuler = document.getElementById('ruler-top');
const leftRuler = document.getElementById('ruler-left');
if (!topRuler || !leftRuler) return;
let rulerDrag = null;
topRuler.addEventListener('mousedown', (e) => {
e.preventDefault();
const s = state.view.pxPerCm * state.view.zoom;
const wallX = (e.clientX - topRuler.getBoundingClientRect().left - state.view.panX) / s;
const guide = createGuide({
orientation: 'horizontal',
position: 0,
name: '',
visible: true,
});
state.guides.push(guide);
rulerDrag = { guideId: guide.id, orientation: 'horizontal' };
if (window.WandLinien) WandLinien.fromRuler(guide.id);
document.body.style.cursor = 'ns-resize';
});
leftRuler.addEventListener('mousedown', (e) => {
e.preventDefault();
const s = state.view.pxPerCm * state.view.zoom;
const guide = createGuide({
orientation: 'vertical',
position: 0,
name: '',
visible: true,
});
state.guides.push(guide);
rulerDrag = { guideId: guide.id, orientation: 'vertical' };
if (window.WandLinien) WandLinien.fromRuler(guide.id);
document.body.style.cursor = 'ew-resize';
});
document.addEventListener('mousemove', (e) => {
if (!rulerDrag) return;
const svgWrapper = document.getElementById('svg-wrapper');
const rect = svgWrapper.getBoundingClientRect();
const s = state.view.pxPerCm * state.view.zoom;
const guide = state.guides.find(g => g.id === rulerDrag.guideId);
if (!guide) { rulerDrag = null; return; }
if (rulerDrag.orientation === 'horizontal') {
const localY = e.clientY - rect.top;
guide.position = clampGuidePositionToWall('horizontal', (localY - state.view.panY) / s);
} else {
const localX = e.clientX - rect.left;
guide.position = clampGuidePositionToWall('vertical', (localX - state.view.panX) / s);
}
render();
renderRulers();
renderGuidesPanel();
});
document.addEventListener('mouseup', () => {
if (!rulerDrag) return;
const guide = state.guides.find(g => g.id === rulerDrag.guideId);
if (guide) {
if (guide.position <= 0 || (guide.orientation === 'horizontal' && guide.position >= state.wall.height) ||
(guide.orientation === 'vertical' && guide.position >= state.wall.width)) {
state.guides = state.guides.filter(g => g.id !== guide.id);
} else {
if (!guide.name) {
guide.name = guide.orientation === 'horizontal'
? `H ${WandUnits.formatLength(guide.position, 0)}`
: `V ${WandUnits.formatLength(guide.position, 0)}`;
}
state.selectedGuideId = guide.id;
saveToHistory();
}
}
rulerDrag = null;
if (window.WandLinien) WandLinien.fromRuler(null);
document.body.style.cursor = '';
render();
renderRulers();
renderGuidesPanel();
});
}
function renderGuidesPanel() {
ensureGuideState();
const container = document.getElementById('guides-list');
if (!container) return;
if (state.guides.length === 0) {
container.innerHTML = `<span class="text-muted">${_zh('Noch keine Hilfslinie.', 'Keine Hilfslinien')}</span>`;
return;
}
container.innerHTML = state.guides.map(g => {
const isSelected = state.selectedGuideId === g.id;
const color = escHtml(g.color || GUIDE_COLORS.custom);
const dist = getGuideDistances(g);
let distHtml;
if (g.orientation === 'vertical') {
distHtml = `<span class="guide-dist-label">Links:</span> ${WandUnits.formatLength(dist.fromLeftCm)} &nbsp;·&nbsp; <span class="guide-dist-label">Rechts:</span> ${WandUnits.formatLength(dist.fromRightCm)}`;
} else if (g.type === 'eye-level') {
distHtml = `<span class="guide-dist-label">Boden:</span> ${WandUnits.formatLength(dist.fromBottomCm)} &nbsp;·&nbsp; <span class="guide-dist-label">Oben:</span> ${WandUnits.formatLength(dist.fromTopCm)}`;
} else {
distHtml = `<span class="guide-dist-label">Oben:</span> ${WandUnits.formatLength(dist.fromTopCm)} &nbsp;·&nbsp; <span class="guide-dist-label">Boden:</span> ${WandUnits.formatLength(dist.fromBottomCm)}`;
}
return `
      <div class="guide-item ${isSelected ? 'selected' : ''}" onclick="selectGuide(${jsArg(g.id)})">
        <div class="guide-color-bar" style="background:${color}"></div>
        <div class="guide-item-body">
          <div class="guide-item-name">${escHtml(g.name) || (g.orientation === 'horizontal' ? _zh('Waagrecht', 'H-Linie') : _zh('Senkrecht', 'V-Linie'))}</div>
          <div class="guide-item-pos">${distHtml}</div>
        </div>
        <label class="guide-toggle" title="${_zh('Zeigen', 'Sichtbarkeit')}">
          <input type="checkbox" ${g.visible ? 'checked' : ''} onchange="event.stopPropagation(); toggleGuideVisibility(${jsArg(g.id)})">
        </label>
        <button class="constraint-delete" onclick="event.stopPropagation(); deleteGuide(${jsArg(g.id)})" title="Löschen">×</button>
      </div>`;
}).join('');
}
function renderGuideLocksPanel() {
ensureGuideState();
const container = document.getElementById('guide-locks-list');
if (!container) return;
if (state.guideLocks.length === 0) {
container.innerHTML = `<span class="text-muted">${_zh('Kein Bild hält an einer Linie.', 'Keine Fixierungen')}</span>`;
return;
}
container.innerHTML = state.guideLocks.map(l => {
const frame = getFrame(l.frameId);
const guide = state.guides.find(g => g.id === l.guideId);
if (!frame || !guide) return '';
const snapLabel = SNAP_POINT_LABELS[l.snapPoint] || l.snapPoint;
return `
      <div class="guide-lock-item">
        <div class="guide-lock-body">
          <span class="guide-lock-frame">${escHtml(frame.name)}</span>
          <span class="guide-lock-arrow">${_zh('·', '→')}</span>
          <span class="guide-lock-snap">${escHtml(snapLabel)}</span>
          <span class="guide-lock-arrow">${_zh('·', '→')}</span>
          <span class="guide-lock-guide">${escHtml(guide.name) || formatGuidePosition(guide)}</span>
        </div>
        <label class="guide-toggle" title="Aktiv">
          <input type="checkbox" ${l.enabled ? 'checked' : ''} onchange="toggleGuideLockEnabled(${jsArg(l.id)})">
        </label>
        <button class="constraint-delete" onclick="deleteGuideLock(${jsArg(l.id)})" title="Löschen">×</button>
      </div>`;
}).join('');
}
function selectGuide(guideId) {
state.selectedGuideId = state.selectedGuideId === guideId ? null : guideId;
renderGuidesPanel();
render();
}
function showGuideSnapTooltip(snapInfo, clientX, clientY) {
let tooltip = document.getElementById('guide-snap-tooltip');
if (!tooltip) {
tooltip = document.createElement('div');
tooltip.id = 'guide-snap-tooltip';
tooltip.className = 'guide-snap-tooltip';
document.body.appendChild(tooltip);
}
const parts = [], home = window.WandLinien && WandLinien.on();
if (home) for (const s of [snapInfo.snapX, snapInfo.snapY]) if (s) parts.push(WandLinien.said(s));
if (!home && snapInfo.snapX) {
parts.push(`${SNAP_POINT_LABELS[snapInfo.snapX.snapPoint]}${_zh(':', ' →')} ${snapInfo.snapX.guide.name || formatGuidePosition(snapInfo.snapX.guide)}`);
}
if (!home && snapInfo.snapY) {
parts.push(`${SNAP_POINT_LABELS[snapInfo.snapY.snapPoint]}${_zh(':', ' →')} ${snapInfo.snapY.guide.name || formatGuidePosition(snapInfo.snapY.guide)}`);
}
if (parts.length === 0) {
tooltip.style.display = 'none';
return;
}
tooltip.textContent = (home ? [...new Set(parts)] : parts).join(' · ');
tooltip.style.display = 'block';
if (home && parts.length > 1 && tooltip.offsetHeight > 34) tooltip.textContent = [...new Set(parts)].join('\n');      // a narrow phone: one under the other
tooltip.style.left = (home ? Math.max(8, Math.min(innerWidth - tooltip.offsetWidth - 8, clientX + 16)) : clientX + 16) + 'px';
tooltip.style.top = (clientY - 30) + 'px';
}
function hideGuideSnapTooltip() {
const tooltip = document.getElementById('guide-snap-tooltip');
if (tooltip) tooltip.style.display = 'none';
}
function findFrameGuideAlignments(frame) {
ensureGuideState();
const tolerance = 0.5; // tighter than snap tolerance for detecting alignment
const snap = getFrameGuideSnapPoints(frame);
const results = [];
for (const g of state.guides.filter(g => g.visible)) {
if (g.orientation === 'vertical') {
for (const [key, val] of Object.entries(snap)) {
if (!['left', 'right', 'centerX', 'drillPointX'].includes(key)) continue;
if (Math.abs(val - g.position) < tolerance) {
results.push({ guide: g, snapPoint: key, axis: 'x' });
}
}
} else {
for (const [key, val] of Object.entries(snap)) {
if (!['top', 'bottom', 'centerY', 'drillPointY'].includes(key)) continue;
if (Math.abs(val - g.position) < tolerance) {
results.push({ guide: g, snapPoint: key, axis: 'y' });
}
}
}
}
return results;
}
function lockSelectedFramesToGuides() {
const frames = getSelectedFrames();
let lockCount = 0;
for (const f of frames) {
const alignments = findFrameGuideAlignments(f);
const snapPriority = { centerX: 0, centerY: 0, left: 1, right: 1, top: 1, bottom: 1, drillPointX: 2, drillPointY: 2 };
const bestPerGuide = new Map();
for (const a of alignments) {
const key = a.guide.id + '_' + a.axis;
const existing = bestPerGuide.get(key);
if (!existing || snapPriority[a.snapPoint] < snapPriority[existing.snapPoint]) {
bestPerGuide.set(key, a);
}
}
for (const a of bestPerGuide.values()) {
const exists = state.guideLocks.find(l =>
l.frameId === f.id && l.guideId === a.guide.id && l.snapPoint === a.snapPoint
);
if (!exists) {
createGuideLock(f.id, a.guide.id, a.snapPoint);
lockCount++;
}
}
}
if (lockCount === 0) {
showRuleToast(_zh('Kein Bild liegt an einer Hilfslinie.', 'Keine Bilder an Hilfslinien ausgerichtet'));
} else {
showRuleToast(_zh('Bleibt jetzt an der Hilfslinie.', `${lockCount} Fixierung${lockCount > 1 ? 'en' : ''} erstellt`));
}
}
function getCompositionBoundsCm(frames) {
if (!frames.length) return { left: 0, right: 0, top: 0, bottom: 0 };
return {
left:   Math.min(...frames.map(f => f.x)),
right:  Math.max(...frames.map(f => f.x + f.width)),
top:    Math.min(...frames.map(f => f.y)),
bottom: Math.max(...frames.map(f => f.y + f.height)),
};
}
function getCompositionCenter(frames) {
const b = getCompositionBoundsCm(frames);
return { x: (b.left + b.right) / 2, y: (b.top + b.bottom) / 2 };
}
function clampGuidePositionToWall(orientation, position) {
if (orientation === 'horizontal') {
return Math.max(0, Math.min(state.wall.height, position));
}
return Math.max(0, Math.min(state.wall.width, position));
}
function formatCm(value) {
return WandUnits.formatLength(value);
}
function getGuideDistances(guide) {
if (guide.orientation === 'vertical') {
const fromLeft  = Math.max(0, guide.position);
const fromRight = Math.max(0, state.wall.width - guide.position);
return { fromLeftCm: fromLeft, fromRightCm: fromRight };
} else {
const fromTop    = Math.max(0, guide.position);
const fromBottom = Math.max(0, state.wall.height - guide.position);
return { fromTopCm: fromTop, fromBottomCm: fromBottom };
}
}
function formatGuidePositionDetailed(guide) {
if (guide.orientation === 'vertical') {
const d = getGuideDistances(guide);
return `Links ${WandUnits.formatLength(d.fromLeftCm)} · Rechts ${WandUnits.formatLength(d.fromRightCm)}`;
} else {
const d = getGuideDistances(guide);
if (guide.type === 'eye-level') {
return `Boden ${WandUnits.formatLength(d.fromBottomCm)} · Oben ${WandUnits.formatLength(d.fromTopCm)}`;
}
return `Oben ${WandUnits.formatLength(d.fromTopCm)} · Boden ${WandUnits.formatLength(d.fromBottomCm)}`;
}
}
function formatGuidePositionCompact(guide) {
const u = WandUnits.unitLabel();
if (guide.orientation === 'vertical') {
const d = getGuideDistances(guide);
return `L ${WandUnits.formatValue(d.fromLeftCm)} · R ${WandUnits.formatValue(d.fromRightCm)} ${u}`;
} else {
const d = getGuideDistances(guide);
if (guide.type === 'eye-level') {
return `B ${WandUnits.formatValue(d.fromBottomCm)} · O ${WandUnits.formatValue(d.fromTopCm)} ${u}`;
}
return `O ${WandUnits.formatValue(d.fromTopCm)} · B ${WandUnits.formatValue(d.fromBottomCm)} ${u}`;
}
}
function formatGuidePosition(guide) {
return formatGuidePositionDetailed(guide);
}
function describeGuide(guide) {
return guide.name || formatGuidePositionCompact(guide);
}
function describeGuideLock(lock) {
const f = getFrame(lock.frameId);
const g = state.guides.find(g => g.id === lock.guideId);
if (!f || !g) return '?';
return `${f.name}${_zh(',', '')} ${SNAP_POINT_LABELS[lock.snapPoint]}${_zh(':', ' →')} ${g.name || formatGuidePosition(g)}`;
}
const _origGetSnapshot = window.getSnapshot || (() => '{}');
const _origRestoreSnapshot = window.restoreSnapshot || (() => {});
function initGuides() {
ensureGuideState();
initRulerDrag();
renderGuidesPanel();
renderGuideLocksPanel();
renderRulers();
const btn = (id, fn) => {
const el = document.getElementById(id);
if (el) el.addEventListener('click', fn);
};
btn('btn-add-h-guide', () => {
const pos = state.wall.height / 2;
addGuide('horizontal', pos, { name: '' });
});
btn('btn-add-v-guide', () => {
const pos = state.wall.width / 2;
addGuide('vertical', pos, { name: '' });
});
btn('btn-wall-center-v', () => addWallCenterGuide('v'));
btn('btn-wall-center-h', () => addWallCenterGuide('h'));
btn('btn-eye-level', () => addEyeLevelGuide());
btn('btn-comp-center-v', () => addCompositionCenterGuide('v'));
btn('btn-comp-center-h', () => addCompositionCenterGuide('h'));
const toggleGuides = document.getElementById('toggle-guides');
if (toggleGuides) {
toggleGuides.addEventListener('change', (e) => {
state.showGuides = e.target.checked;
render();
});
}
console.log('[Guides] initialized');
}
window.addGuide              = addGuide;
window.addWallCenterGuide    = addWallCenterGuide;
window.addEyeLevelGuide      = addEyeLevelGuide;
window.addCompositionCenterGuide = addCompositionCenterGuide;
window.deleteGuide           = deleteGuide;
window.updateGuidePosition   = updateGuidePosition;
window.guidesToWidth = guidesToWidth;
window.mendWallGuides = mendWallGuides;
window.renameGuide           = renameGuide;
window.toggleGuideVisibility = toggleGuideVisibility;
window.toggleGuideLocked     = toggleGuideLocked;
window.selectGuide           = selectGuide;
window.createGuideLock       = createGuideLock;
window.deleteGuideLock       = deleteGuideLock;
window.toggleGuideLockEnabled = toggleGuideLockEnabled;
window.lockSelectedFramesToGuides = lockSelectedFramesToGuides;
window.findFrameGuideAlignments = findFrameGuideAlignments;
window.renderGuideSvg        = renderGuideSvg;
window.renderRulers          = renderRulers;
window.renderGuidesPanel     = renderGuidesPanel;
window.renderGuideLocksPanel = renderGuideLocksPanel;
window.findNearestGuideSnap  = findNearestGuideSnap;
window.applyAllGuideLocks    = applyAllGuideLocks;
window.onGuideSvgMouseDown   = onGuideSvgMouseDown;
window.onGuideMouseMove      = onGuideMouseMove;
window.onGuideMouseUp        = onGuideMouseUp;
window.showGuideSnapTooltip  = showGuideSnapTooltip;
window.hideGuideSnapTooltip  = hideGuideSnapTooltip;
window.getFrameGuideSnapPoints = getFrameGuideSnapPoints;
window.SNAP_POINT_LABELS     = SNAP_POINT_LABELS;
window.initGuides              = initGuides;
window.ensureGuideState        = ensureGuideState;
window.getGuideDistances       = getGuideDistances;
window.formatGuidePositionDetailed = formatGuidePositionDetailed;
window.formatGuidePositionCompact  = formatGuidePositionCompact;
