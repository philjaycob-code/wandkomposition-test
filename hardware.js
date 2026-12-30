window.WandHardware = window.WandHardware || {};
WandHardware.TYPES = ['sawtooth', 'wire', 'd-ring-pair', 'edge-only', 'poster-rail', 'custom-points'];
WandHardware.LABELS = {
'sawtooth':      'Zackenaufhänger',
'wire':          'Draht / Schnur',
'd-ring-pair':   'D-Ringe (Paar)',
'edge-only':     'Ohne Aufhängung (nur Rahmenkante)',
'poster-rail':   'Posterleiste mit Schnur',
'custom-points': 'Freie Bohrpunkte',
};
WandHardware.SHORT_LABELS = {
'sawtooth': 'Zacken', 'wire': 'Draht', 'd-ring-pair': 'D-Ringe',
'edge-only': 'Rahmenkante', 'poster-rail': 'Posterleiste', 'custom-points': 'Freie Punkte',
};
WandHardware.STATUS_LABELS = {
measured:   'gemessen',
estimated:  'geschätzt',
unmeasured: 'nicht gemessen',
'edge-only': 'nur Rahmenkante',
glued:      'geklebt',                     // a poster (kind.js): nothing is missing there
standing:   'steht auf der Leiste',
invalid:    'ungültig',
hung:       'hängt schon',                 // only in the plan's model (export-model.js), never of a frame
};
if (document.documentElement.dataset.app === 'home') {
Object.assign(WandHardware.LABELS, { 'edge-only': 'Kein Aufhänger', 'custom-points': 'Eigene Stellen' });
Object.assign(WandHardware.SHORT_LABELS, { 'edge-only': 'Kein Aufhänger', 'custom-points': 'Eigene Stellen' });
Object.assign(WandHardware.STATUS_LABELS, { estimated: 'angenommen', 'edge-only': 'nur Bildkante', standing: 'steht auf der Bilderleiste', invalid: 'ausserhalb des Bildes' });
}
function _hwNum(v) { const n = Number(v); return Number.isFinite(n) ? n : null; }
WandHardware.normalize = function (hw) {
const h = hw && typeof hw === 'object' ? hw : {};
const type = WandHardware.TYPES.includes(h.type) ? h.type : 'custom-points';
return {
type,
dropCm:  _hwNum(h.dropCm),
insetCm: _hwNum(h.insetCm),
measured: h.measured === true,
measuredUnderLoad: h.measuredUnderLoad === true,
...(h.measured === true && _hwAt(h.at) ? { at: _hwAt(h.at) } : {}),
};
};
function _hwAt(at) {
if (at === 'copy') return at;
return at && at.w > 0 && at.w <= 500 && at.h > 0 && at.h <= 500 ? { w: Number(at.w), h: Number(at.h) } : null;
}
WandHardware.isMeasured = function (f) {
const hw = f && f.hardware;
if (!hw || !hw.measured) return false;
return !hw.at || (hw.at !== 'copy' && Math.abs(hw.at.w - f.width) < 0.05 && Math.abs(hw.at.h - f.height) < 0.05);
};
WandHardware.shift = f => (window.WandHome && WandHome.on() && f.hardware && f.hardware.measured && f.hardware.at && f.hardware.at.w ? f.width - f.hardware.at.w : 0);
WandHardware.above = f => !!(f && f.hardware && f.hardware.type === 'poster-rail');
WandHardware.CORD_CM = 100;
WandHardware.covers = (f, x, y, all) => all.filter(q => q.id !== f.id && x > q.x && x < q.x + q.width && y > q.y && y < q.y + q.height);
WandHardware.inside = (f, m, field, type) => (field === 'x' ? m.x > 0 && m.x < f.width
: WandHardware.above(f) ? m.y < 0 && m.y > -WandHardware.CORD_CM
: m.y < f.height && (m.y > 0 || (m.y === 0 && type === 'custom-points' && !(window.WandHome && WandHome.on()))));
WandHardware.stamp = function (frames) {
for (const f of frames) if (f.hardware && f.hardware.measured && !f.hardware.at && f.hardware.type !== 'edge-only') f.hardware = { ...f.hardware, at: { w: f.width, h: f.height } };
};
WandHardware.copied = hw => (hw && hw.measured && hw.type !== 'edge-only' ? { ...hw, at: 'copy' } : hw ? { ...hw } : null);
WandHardware.validate = function (hw, w, h) {
const errors = [];
if (!hw || hw.type === 'edge-only' || hw.type === 'custom-points') return errors;
if (hw.type === 'poster-rail') return hw.dropCm > 0 && hw.dropCm < WandHardware.CORD_CM ? errors : ['Die Schnur misst zwischen 0 und 100 cm.'];
if (!(hw.dropCm > 0 && hw.dropCm < h)) errors.push(`Abstand von oben muss zwischen 0 und ${Number(h).toFixed(1)} cm liegen.`);
if (hw.type === 'd-ring-pair' && !(hw.insetCm > 0 && hw.insetCm < w / 2)) {
errors.push(`Abstand vom Rand muss zwischen 0 und ${(w / 2).toFixed(1)} cm liegen.`);
}
return errors;
};
WandHardware.mountsFor = function (hw, w, h) {
if (!hw || hw.type === 'custom-points') return null;
if (hw.type === 'edge-only') return [];
const drop = hw.type === 'poster-rail' ? -hw.dropCm : hw.dropCm;
if (hw.type === 'd-ring-pair') return [{ x: hw.insetCm, y: drop }, { x: w - hw.insetCm, y: drop }];
return [{ x: w / 2, y: drop }];
};
WandHardware.frameStatus = function (f, s) {          // s: the wall's state, when it is not the open one
if (f && window.WandLedge && WandLedge.under(f, s)) return 'standing';
const hw = f && f.hardware;
if (!hw) return 'unmeasured';
if (hw.type === 'edge-only') return window.WandKind && WandKind.glued(f) ? 'glued' : 'edge-only';
const mounts = (f.mounts && f.mounts.length) ? f.mounts : [{ x: f.width / 2, y: f.mountOffset }];
if (!mounts.every(m => WandHardware.inside(f, m, 'x') && WandHardware.inside(f, m, 'y', hw.type))) return 'invalid';
const by = WandHardware.shift(f);
if (by && f.mounts && f.mounts.length && !(f.mounts.length === 1 && WandNail.side(f) == null) && !mounts.every(m => WandHardware.inside(f, { x: m.x + by }, 'x'))) return 'invalid';
if (!WandHardware.isMeasured(f)) return 'unmeasured';
if (hw.type === 'wire' && !hw.measuredUnderLoad) return 'estimated';
return 'measured';
};
WandHardware.turned = function (f, w0) {
const was = !!(f.hardware && f.hardware.measured && f.hardware.at !== 'copy' && f.hardware.type !== 'edge-only');
const y = v => WandHardware.above(f) ? v : (v > 0 && v < f.height ? v : Math.min(10, Math.round(f.height / 4)));
if (f.mounts && f.mounts.length) f.mounts = f.mounts.map(m => ({ x: m.x / w0 * f.width, y: y(m.y) }));
f.mountOffset = y(f.mountOffset);
if (f.hardware && f.hardware.type !== 'edge-only') f.hardware = { type: f.hardware.type, dropCm: null, insetCm: null, measured: false, measuredUnderLoad: false };
if (window.WandNail && WandNail._typed) delete WandNail._typed[f.id];      // figures typed so far (home-nail.js)
if (f.assumedSize) f.assumedSize = { width: f.assumedSize.height, height: f.assumedSize.width };
return was;
};
WandHardware.TURNED = 'Nach dem Drehen ist eine andere Kante oben. Miss den Aufhänger neu.';
WandHardware.isValidStatus = function (status) {
return status === 'measured' || status === 'estimated';
};
WandHardware.hasDrillPoints = function (f, s) {
return !(f && ((f.hardware && f.hardware.type === 'edge-only') || (window.WandLedge && WandLedge.under(f, s))));
};
WandHardware.planSummary = function (frames, s) {
const counts = { measured: 0, estimated: 0, unmeasured: 0, 'edge-only': 0, invalid: 0 };
const problems = [];
for (const f of frames || []) {
const st = WandHardware.frameStatus(f, s);
counts[st] = (counts[st] || 0) + 1;
if (st !== 'measured' && st !== 'standing' && st !== 'glued') problems.push({ frameId: f.id, name: f.name || f.id, status: st });
}
const total = (frames || []).length;
const valid = counts.measured + counts.estimated + (counts.standing || 0) + (counts.glued || 0);
return { kind: total > 0 && valid === total ? 'drill' : 'frame-edge', counts, total, problems };
};
WandHardware.planTitle = function (kind) {
if (document.documentElement.dataset.app === 'home') return 'Plan';
return kind === 'drill' ? 'Bohrplan' : 'Rahmenkanten-Plan';
};
WandHardware.summaryText = function (summary) {
const parts = [];
for (const k of ['measured', 'estimated', 'unmeasured', 'edge-only', 'glued', 'standing', 'invalid']) {
if (summary.counts[k]) parts.push(`${summary.counts[k]} ${WandHardware.STATUS_LABELS[k]}`);
}
return parts.join(' · ') || 'keine Bilder';
};
