window.WandHardware = window.WandHardware || {};
WandHardware.TYPES = ['sawtooth', 'wire', 'd-ring-pair', 'edge-only', 'custom-points'];
WandHardware.LABELS = {
'sawtooth':      'Zackenaufhänger',
'wire':          'Draht / Schnur',
'd-ring-pair':   'D-Ringe (Paar)',
'edge-only':     'Ohne Aufhängung (nur Rahmenkante)',
'custom-points': 'Freie Bohrpunkte',
};
WandHardware.SHORT_LABELS = {
'sawtooth': 'Zacken', 'wire': 'Draht', 'd-ring-pair': 'D-Ringe',
'edge-only': 'Rahmenkante', 'custom-points': 'Freie Punkte',
};
WandHardware.STATUS_LABELS = {
measured:   'gemessen',
estimated:  'geschätzt',
unmeasured: 'nicht gemessen',
'edge-only': 'nur Rahmenkante',
standing:   'steht auf der Leiste',
invalid:    'ungültig',
};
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
};
};
WandHardware.validate = function (hw, w, h) {
const errors = [];
if (!hw || hw.type === 'edge-only' || hw.type === 'custom-points') return errors;
if (!(hw.dropCm > 0 && hw.dropCm < h)) errors.push(`Abstand von oben muss zwischen 0 und ${Number(h).toFixed(1)} cm liegen.`);
if (hw.type === 'd-ring-pair' && !(hw.insetCm > 0 && hw.insetCm < w / 2)) {
errors.push(`Abstand vom Rand muss zwischen 0 und ${(w / 2).toFixed(1)} cm liegen.`);
}
return errors;
};
WandHardware.mountsFor = function (hw, w, h) {
if (!hw || hw.type === 'custom-points') return null;
if (hw.type === 'edge-only') return [];
const drop = hw.dropCm;
if (hw.type === 'd-ring-pair') return [{ x: hw.insetCm, y: drop }, { x: w - hw.insetCm, y: drop }];
return [{ x: w / 2, y: drop }];
};
WandHardware.frameStatus = function (f, s) {          // s: the wall's state, when it is not the open one
if (f && window.WandLedge && WandLedge.under(f, s)) return 'standing';
const hw = f && f.hardware;
if (!hw) return 'unmeasured';
if (hw.type === 'edge-only') return 'edge-only';
const mounts = (f.mounts && f.mounts.length) ? f.mounts : [{ x: f.width / 2, y: f.mountOffset }];
const ok = hw.type === 'custom-points'
? mounts.every(m => m.x >= 0 && m.x <= f.width && m.y >= 0 && m.y <= f.height)
: mounts.every(m => m.x > 0 && m.x < f.width && m.y > 0 && m.y < f.height);
if (!ok) return 'invalid';
if (!hw.measured) return 'unmeasured';
if (hw.type === 'wire' && !hw.measuredUnderLoad) return 'estimated';
return 'measured';
};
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
if (st !== 'measured' && st !== 'standing') problems.push({ frameId: f.id, name: f.name || f.id, status: st });
}
const total = (frames || []).length;
const valid = counts.measured + counts.estimated + (counts.standing || 0);
return { kind: total > 0 && valid === total ? 'drill' : 'frame-edge', counts, total, problems };
};
WandHardware.planTitle = function (kind) {
return kind === 'drill' ? 'Bohrplan' : 'Rahmenkanten-Plan';
};
WandHardware.summaryText = function (summary) {
const parts = [];
for (const k of ['measured', 'estimated', 'unmeasured', 'edge-only', 'standing', 'invalid']) {
if (summary.counts[k]) parts.push(`${summary.counts[k]} ${WandHardware.STATUS_LABELS[k]}`);
}
return parts.join(' · ') || 'keine Bilder';
};
