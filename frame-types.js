function _ftPositive(v, max) {
const n = Number(v);
return (v != null && Number.isFinite(n) && n > 0 && n <= max) ? n : null;
}
function _ftCatalog(c) {
if (!c || typeof c !== 'object') return null;
const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
const url = str(c.url, 300);
return {
source:    str(c.source, 20) || 'ikea',
article:   str(c.article, 20),
series:    str(c.series, 40),
colour:    str(c.colour, 60),
url:       /^https:\/\/www\.ikea\.com\//.test(url) ? url : '',
retrieved: str(c.retrieved, 10),
};
}
window.WandFrameTypes = window.WandFrameTypes || {};
WandFrameTypes.SOURCE_SYSTEM  = 'system';
WandFrameTypes.SOURCE_USER    = 'user';
WandFrameTypes.SOURCE_PROJECT = 'project';
WandFrameTypes.SHAPES = ['rectangle', 'square', 'circle', 'oval'];
WandFrameTypes.SHAPE_LABELS = {
rectangle: 'Rechteck',
square:    'Quadrat',
circle:    'Kreis',
oval:      'Oval',
};
WandFrameTypes.SOURCE_LABELS = {
system:  _zh('Übliche Grössen', 'System'),
user:    _zh('Alle deine Projekte', 'Meine Library'),
project: _zh('Dieses Projekt', 'Projekt'),
};
WandFrameTypes.MOUNT_PRESETS = ['none', 'single-center', 'two-points', 'custom'];
WandFrameTypes.MOUNT_PRESET_LABELS = {
'none':           'Keine',
'single-center':  '1 Bohrpunkt mittig',
'two-points':     '2 Bohrpunkte',
'custom':         'Benutzerdefiniert',
};
const USER_LIB_LSKEY = (window.WandConstants && WandConstants.LS_KEYS && WandConstants.LS_KEYS.USER_FRAME_TYPES)
|| 'wandkomposition.userFrameTypes';
const USER_LIB_VERSION = 1;
const SYS_NOTE_OLD = 'Bitte echtes Aussenmass und Bohrpunkte am Rahmen nachmessen.';      // as it is saved in older projects
const SYS_NOTE_VERIFY = _zh('Miss Rahmen und Aufhänger zuerst selbst nach.', SYS_NOTE_OLD);
WandFrameTypes.SYSTEM_PRESETS = [
{ id: 'sys-A4', name: 'A4',          outerWidthCm: 21,  outerHeightCm: 29.7,  imageWidthCm: 21,  imageHeightCm: 29.7 },
{ id: 'sys-A3', name: 'A3',          outerWidthCm: 29.7, outerHeightCm: 42,   imageWidthCm: 29.7, imageHeightCm: 42 },
{ id: 'sys-A2', name: 'A2',          outerWidthCm: 42,  outerHeightCm: 59.4,  imageWidthCm: 42,  imageHeightCm: 59.4 },
{ id: 'sys-A1', name: 'A1',          outerWidthCm: 59.4, outerHeightCm: 84.1, imageWidthCm: 59.4, imageHeightCm: 84.1 },
{ id: 'sys-30x40', name: '30 × 40 cm', outerWidthCm: 30, outerHeightCm: 40, imageWidthCm: 30, imageHeightCm: 40 },
{ id: 'sys-40x50', name: '40 × 50 cm', outerWidthCm: 40, outerHeightCm: 50, imageWidthCm: 40, imageHeightCm: 50 },
{ id: 'sys-50x70', name: '50 × 70 cm', outerWidthCm: 50, outerHeightCm: 70, imageWidthCm: 50, imageHeightCm: 70 },
{ id: 'sys-60x80', name: '60 × 80 cm', outerWidthCm: 60, outerHeightCm: 80, imageWidthCm: 60, imageHeightCm: 80 },
{ id: 'sys-70x100', name: '70 × 100 cm', outerWidthCm: 70, outerHeightCm: 100, imageWidthCm: 70, imageHeightCm: 100 },
].map(p => ({
source: WandFrameTypes.SOURCE_SYSTEM,
shape: 'rectangle',
brand: '',
model: '',
notes: SYS_NOTE_VERIFY,
mountPreset: 'single-center',
hardware: { type: 'sawtooth', dropCm: 10, insetCm: null, measured: false, measuredUnderLoad: false },
shortSide: p.outerWidthCm,
longSide:  p.outerHeightCm,
mountOffsetPortrait:  10,
mountOffsetLandscape: 10,   // landscape drop; hanger re-attached at the top
landscapeDropCm: null,      // null = same drop as portrait
mounts: [{
id: 'm0', label: 'Halterung',
xCm: p.outerWidthCm / 2, yCm: 10,
fromLeft: p.outerWidthCm / 2, fromTop: 10,
}],
createdAt: '2024-01-01T00:00:00.000Z',
updatedAt: '2024-01-01T00:00:00.000Z',
...p,
}));
WandFrameTypes.getSystemFrameTypes = function() {
return JSON.parse(JSON.stringify(WandFrameTypes.SYSTEM_PRESETS));
};
WandFrameTypes.normalize = function(ft, defaults = {}) {
if (!ft) return null;
const now = new Date().toISOString();
const outerWidthCm  = ft.outerWidthCm  != null ? ft.outerWidthCm  : (ft.shortSide || 50);
const outerHeightCm = ft.outerHeightCm != null ? ft.outerHeightCm : (ft.longSide  || 70);
let mounts = [];
if (Array.isArray(ft.mounts) && ft.mounts.length > 0) {
mounts = ft.mounts.map((m, i) => ({
id:    m.id    || ('m' + i),
label: m.label || ('Halterung ' + (i + 1)),
xCm:   m.xCm   != null ? m.xCm   : (m.fromLeft != null ? m.fromLeft : outerWidthCm / 2),
yCm:   m.yCm   != null ? m.yCm   : (m.fromTop  != null ? m.fromTop  : 10),
fromTop:  m.fromTop  != null ? m.fromTop  : (m.yCm != null ? m.yCm : 10),
fromLeft: m.fromLeft != null ? m.fromLeft : (m.xCm != null ? m.xCm : outerWidthCm / 2),
}));
} else if (ft.mountOffsetPortrait != null) {
mounts = [{
id: 'm0', label: 'Halterung',
xCm: outerWidthCm / 2, yCm: ft.mountOffsetPortrait,
fromTop: ft.mountOffsetPortrait, fromLeft: outerWidthCm / 2,
}];
} else {
mounts = [{
id: 'm0', label: 'Halterung',
xCm: outerWidthCm / 2, yCm: 10,
fromTop: 10, fromLeft: outerWidthCm / 2,
}];
}
const hasMountsArray = Array.isArray(ft.mounts) && ft.mounts.length > 0;
let landscapeDropCm = ft.landscapeDropCm != null ? ft.landscapeDropCm : null;
if (landscapeDropCm == null && !hasMountsArray && ft.mountOffsetLandscape != null) {
landscapeDropCm = ft.mountOffsetLandscape;
}
let hardware;
if (ft.hardware && window.WandHardware) {
hardware = WandHardware.normalize(ft.hardware);
} else {
const m0 = mounts[0];
const untouchedPreset = (ft.notes === SYS_NOTE_VERIFY || ft.notes === SYS_NOTE_OLD) && mounts.length === 1 && m0 &&
Math.abs(m0.yCm - 10) < 1e-9 && Math.abs(m0.xCm - outerWidthCm / 2) < 1e-9;
hardware = { type: 'custom-points', dropCm: null, insetCm: null,
measured: !untouchedPreset, measuredUnderLoad: false };
}
const derived = window.WandHardware ? WandHardware.mountsFor(hardware, outerWidthCm, outerHeightCm) : null;
if (derived) {
mounts = derived.map((m, i) => ({
id: 'm' + i, label: derived.length > 1 ? 'Halterung ' + (i + 1) : 'Halterung',
xCm: m.x, yCm: m.y, fromTop: m.y, fromLeft: m.x,
}));
}
let mountPreset = derived ? null : (ft.mountPreset || defaults.mountPreset);
if (!mountPreset) {
if (mounts.length === 0) mountPreset = 'none';
else if (mounts.length === 1) mountPreset = 'single-center';
else if (mounts.length === 2) mountPreset = 'two-points';
else mountPreset = 'custom';
}
return {
id:           ft.id || ('ft' + Date.now() + Math.random().toString(36).slice(2, 6)),
source:       ft.source || defaults.source || WandFrameTypes.SOURCE_PROJECT,
name:         ft.name || 'Rahmentyp',
brand:        ft.brand || '',
model:        ft.model || '',
shape:        ft.shape || 'rectangle',
outerWidthCm,
outerHeightCm,
imageWidthCm:  ft.imageWidthCm  != null ? ft.imageWidthCm  : null,
imageHeightCm: ft.imageHeightCm != null ? ft.imageHeightCm : null,
mountPreset,
mounts,
hardware,
landscapeDropCm,
notes: ft.notes || '',
depthCm:   _ftPositive(ft.depthCm, 30),
profileCm: _ftPositive(ft.profileCm, 20),
colorHex:  /^#[0-9a-fA-F]{6}$/.test(ft.colorHex || '') ? ft.colorHex.toLowerCase() : null,
catalog:   _ftCatalog(ft.catalog),
weightKg:  window.WandRail ? WandRail.kg(ft.weightKg) : null,
shortSide: outerWidthCm,
longSide:  outerHeightCm,
mountOffsetPortrait:  mounts[0] ? (mounts[0].fromTop  != null ? mounts[0].fromTop  : mounts[0].yCm) : 10,
mountOffsetLandscape: landscapeDropCm != null ? landscapeDropCm
: (mounts[0] ? (mounts[0].fromTop != null ? mounts[0].fromTop : mounts[0].yCm) : 10),
createdAt: ft.createdAt || now,
updatedAt: ft.updatedAt || now,
};
};
WandFrameTypes.enforceShapeConstraints = function(ft) {
if (!ft) return ft;
if (ft.shape === 'square' || ft.shape === 'circle') {
if (ft.outerWidthCm !== ft.outerHeightCm) {
ft.outerHeightCm = ft.outerWidthCm;
ft.shortSide = ft.outerWidthCm;
ft.longSide  = ft.outerWidthCm;
}
}
return ft;
};
WandFrameTypes.validate = function(ft) {
const errors = [];
if (!ft) { errors.push('Frame type missing'); return errors; }
if (!(ft.outerWidthCm  > 0)) errors.push(_zh('Die Breite mit Rahmen fehlt.', 'Aussenbreite muss > 0 sein.'));
if (!(ft.outerHeightCm > 0)) errors.push(_zh('Die Höhe mit Rahmen fehlt.', 'Aussenhöhe muss > 0 sein.'));
if (ft.imageWidthCm  != null && ft.imageWidthCm  < 0) errors.push('Bildbreite ungültig.');
if (ft.imageHeightCm != null && ft.imageHeightCm < 0) errors.push('Bildhöhe ungültig.');
if (!WandFrameTypes.SHAPES.includes(ft.shape)) errors.push('Form ungültig.');
if (Array.isArray(ft.mounts)) {
for (const m of ft.mounts) {
if (m.xCm < -1 || m.xCm > ft.outerWidthCm + 1) errors.push(_zh('Ein Aufhänger liegt neben dem Rahmen.', `Halterung X (${m.xCm}) ausserhalb des Rahmens.`));
if (m.yCm < -1 || m.yCm > ft.outerHeightCm + 1) errors.push(_zh('Ein Aufhänger liegt über oder unter dem Rahmen.', `Halterung Y (${m.yCm}) ausserhalb des Rahmens.`));
}
}
return errors;
};
let _userLibCache = null;
function _readRawUserLib() {
try {
const raw = localStorage.getItem(USER_LIB_LSKEY);
if (!raw) return { version: USER_LIB_VERSION, types: [] };
const parsed = JSON.parse(raw);
if (!parsed || !Array.isArray(parsed.types)) return { version: USER_LIB_VERSION, types: [] };
return window.WandProjects && WandProjects.cleanFile ? WandProjects.cleanFile(parsed) : parsed;      // a type may come from an imported project
} catch (e) {
console.warn('[WandFrameTypes] User library read failed:', e);
return { version: USER_LIB_VERSION, types: [] };
}
}
function _writeRawUserLib(data) {
try {
localStorage.setItem(USER_LIB_LSKEY, JSON.stringify(data));
return true;
} catch (e) {
console.warn('[WandFrameTypes] User library write failed:', e);
return false;
}
}
WandFrameTypes.loadUserFrameTypeLibrary = function() {
const raw = _readRawUserLib();
_userLibCache = raw.types.map(t => WandFrameTypes.normalize(t, { source: WandFrameTypes.SOURCE_USER }));
for (const t of _userLibCache) t.source = WandFrameTypes.SOURCE_USER;
return _userLibCache;
};
WandFrameTypes.saveUserFrameTypeLibrary = function() {
const types = (_userLibCache || []).map(t => ({ ...t, source: WandFrameTypes.SOURCE_USER }));
return _writeRawUserLib({ version: USER_LIB_VERSION, types });
};
WandFrameTypes.getUserFrameTypes = function() {
if (_userLibCache == null) WandFrameTypes.loadUserFrameTypeLibrary();
return _userLibCache;
};
WandFrameTypes._setUserCacheForTesting = function(arr) { _userLibCache = arr; };
WandFrameTypes._clearUserCache = function() { _userLibCache = null; };
WandFrameTypes.createUserFrameType = function(ft) {
const list = WandFrameTypes.getUserFrameTypes();
const norm = WandFrameTypes.normalize({ ...ft, source: WandFrameTypes.SOURCE_USER });
norm.source = WandFrameTypes.SOURCE_USER;
while (list.some(t => t.id === norm.id)) {
norm.id = 'ft-user-' + Date.now() + Math.random().toString(36).slice(2, 6);
}
WandFrameTypes.enforceShapeConstraints(norm);
list.push(norm);
WandFrameTypes.saveUserFrameTypeLibrary();
return norm;
};
WandFrameTypes.updateUserFrameType = function(id, patch) {
const list = WandFrameTypes.getUserFrameTypes();
const idx = list.findIndex(t => t.id === id);
if (idx < 0) return null;
const merged = WandFrameTypes.normalize({ ...list[idx], ...patch, id, source: WandFrameTypes.SOURCE_USER });
merged.source = WandFrameTypes.SOURCE_USER;
merged.updatedAt = new Date().toISOString();
WandFrameTypes.enforceShapeConstraints(merged);
list[idx] = merged;
WandFrameTypes.saveUserFrameTypeLibrary();
return merged;
};
WandFrameTypes.deleteUserFrameType = function(id) {
const list = WandFrameTypes.getUserFrameTypes();
const idx = list.findIndex(t => t.id === id);
if (idx < 0) return false;
list.splice(idx, 1);
WandFrameTypes.saveUserFrameTypeLibrary();
return true;
};
WandFrameTypes.duplicateFrameTypeToUserLibrary = function(srcType) {
if (!srcType) return null;
const copy = WandFrameTypes.normalize({
...srcType,
id: undefined,
source: WandFrameTypes.SOURCE_USER,
name: srcType.name + ' (Library)',
});
return WandFrameTypes.createUserFrameType(copy);
};
WandFrameTypes.duplicateFrameTypeToProject = function(srcType, appState) {
if (!srcType || !appState) return null;
const copy = WandFrameTypes.normalize({
...srcType,
id: 'ft' + (appState.nextTypeId || 1),
source: WandFrameTypes.SOURCE_PROJECT,
name: (srcType.name || 'Rahmentyp') + (srcType.source === WandFrameTypes.SOURCE_SYSTEM ? '' : ' (Kopie)'),
});
copy.source = WandFrameTypes.SOURCE_PROJECT;
WandFrameTypes.enforceShapeConstraints(copy);
appState.nextTypeId = (appState.nextTypeId || 1) + 1;
if (!Array.isArray(appState.frameTypes)) appState.frameTypes = [];
appState.frameTypes.push(copy);
return copy;
};
WandFrameTypes.getAllFrameTypesForProject = function(appState) {
const sys  = WandFrameTypes.getSystemFrameTypes();
const usr  = WandFrameTypes.getUserFrameTypes();
const proj = (appState && Array.isArray(appState.frameTypes))
? appState.frameTypes.map(t => WandFrameTypes.normalize(t, { source: WandFrameTypes.SOURCE_PROJECT }))
: [];
for (const t of proj) t.source = WandFrameTypes.SOURCE_PROJECT;
const seen = new Set();
const out = [];
for (const t of proj) { if (!seen.has(t.id)) { seen.add(t.id); out.push(t); } }
for (const t of usr)  { if (!seen.has(t.id)) { seen.add(t.id); out.push(t); } }
for (const t of sys)  { if (!seen.has(t.id)) { seen.add(t.id); out.push(t); } }
return out;
};
WandFrameTypes.findFrameType = function(id, appState) {
if (!id) return null;
const all = WandFrameTypes.getAllFrameTypesForProject(appState);
return all.find(t => t.id === id) || null;
};
WandFrameTypes.findFrameTypesGroupedBySource = function(appState) {
const all = WandFrameTypes.getAllFrameTypesForProject(appState);
return {
system:  all.filter(t => t.source === WandFrameTypes.SOURCE_SYSTEM),
user:    all.filter(t => t.source === WandFrameTypes.SOURCE_USER),
project: all.filter(t => t.source === WandFrameTypes.SOURCE_PROJECT),
};
};
WandFrameTypes.mountsFromPreset = function(preset, outerWidthCm, outerHeightCm) {
const w = outerWidthCm, h = outerHeightCm;
const mk = (id, label, xCm, yCm) => ({ id, label, xCm, yCm, fromLeft: xCm, fromTop: yCm });
switch (preset) {
case 'none':           return [];
case 'two-points':     return [
mk('m0', 'Links',  Math.max(2, w * 0.15), 10),
mk('m1', 'Rechts', Math.min(w - 2, w * 0.85), 10),
];
case 'single-center':
default:               return [mk('m0', 'Halterung', w / 2, 10)];
}
};
WandFrameTypes.formatSourceBadge = function(source) {
return WandFrameTypes.SOURCE_LABELS[source] || source;
};
WandFrameTypes.formatShape = function(shape) {
return WandFrameTypes.SHAPE_LABELS[shape] || shape;
};
WandFrameTypes.shapeIconSvg = function(shape, size = 14) {
const s = size, p = 1;
switch (shape) {
case 'circle':
return `<svg width="${s}" height="${s}" viewBox="0 0 ${s} ${s}" style="vertical-align:middle"><circle cx="${s/2}" cy="${s/2}" r="${s/2 - p}" fill="none" stroke="#444" stroke-width="1.2"/></svg>`;
case 'oval':
return `<svg width="${s}" height="${s * 0.7}" viewBox="0 0 ${s} ${s * 0.7}" style="vertical-align:middle"><ellipse cx="${s/2}" cy="${s * 0.35}" rx="${s/2 - p}" ry="${s * 0.35 - p}" fill="none" stroke="#444" stroke-width="1.2"/></svg>`;
case 'square':
return `<svg width="${s}" height="${s}" viewBox="0 0 ${s} ${s}" style="vertical-align:middle"><rect x="${p}" y="${p}" width="${s - 2*p}" height="${s - 2*p}" fill="none" stroke="#444" stroke-width="1.2"/></svg>`;
case 'rectangle':
default:
return `<svg width="${s}" height="${s * 0.7}" viewBox="0 0 ${s} ${s * 0.7}" style="vertical-align:middle"><rect x="${p}" y="${p}" width="${s - 2*p}" height="${s * 0.7 - 2*p}" fill="none" stroke="#444" stroke-width="1.2"/></svg>`;
}
};
