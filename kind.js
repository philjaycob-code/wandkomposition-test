window.WandKind = window.WandKind || {};
WandKind.ALL = ['frame', 'poster', 'canvas'];
WandKind.WORD = { frame: 'Rahmen', poster: 'Poster', canvas: 'Leinwand' };
WandKind.DEPTH_CM = { poster: 0.3, canvas: 2 };
WandKind.depth = function (f, types) {
const kind = WandKind.of(f), t = f.frameTypeId ? (types || []).find(q => q.id === f.frameTypeId) || (typeof getFrameType === 'function' ? getFrameType(f.frameTypeId) : null) : null;
return kind === 'poster' ? WandKind.DEPTH_CM.poster : f.depthCm || WandKind.DEPTH_CM[kind] || (t && t.depthCm) || 2;
};
WandKind.SIZES = {
poster: [[21, 29.7, 'A4'], [29.7, 42, 'A3'], [30, 40], [40, 50], [50, 70], [61, 91.5], [70, 100]],
canvas: [[20, 30], [30, 30], [30, 40], [40, 60], [50, 70], [60, 80], [80, 120]],
};
WandKind.of = f => (f && (f.kind === 'poster' || f.kind === 'canvas') ? f.kind : 'frame');
WandKind.bare = f => WandKind.of(f) !== 'frame';
WandKind.glued = f => WandKind.of(f) === 'poster' && !!f.hardware && f.hardware.type === 'edge-only';
WandKind.dress = function (f, kind) {
if (kind === 'frame') delete f.kind; else f.kind = kind;
f.frameTypeId = null; f.mounts = null; delete f.depthCm;
f.mountOffset = Math.min(10, Math.round(f.height / 4));
f.hardware = kind === 'poster' ? { type: 'edge-only', dropCm: null, insetCm: null, measured: false, measuredUnderLoad: false } : null;
if (kind !== 'frame') {
delete f.look; delete f.matHex; delete f.mouldingHex;
f.shape = Math.abs(f.width - f.height) < 0.01 ? 'square' : 'rectangle';
}
return f;
};
WandKind.fix = function (f, rail) {
if (!f || f.locked || WandKind.of(f) !== 'poster' || rail === WandHardware.above(f)) return false;
if (WandKind._done(f)) return false;
f.mounts = null; f.mountOffset = rail ? -10 : Math.min(10, Math.round(f.height / 4));
f.hardware = { type: rail ? 'poster-rail' : 'edge-only', dropCm: null, insetCm: null, measured: false, measuredUnderLoad: false };
saveToHistory(); refreshUI();
return true;
};
WandKind._done = function (f) {
if (!WandExport.hangs(f, state) && !(window.WandMounting && WandMounting.get(state).marks[f.id])) return false;
showRuleToast(`${WandChecks.called(f)} ist schon angezeichnet oder hängt. Nimm es zuerst unter „Hängen“ zurück.`);
return true;
};
WandKind.sanitize = function (f) {
if (WandKind.of(f) === 'poster' || !(Number(f.depthCm) > 0 && Number(f.depthCm) <= 20)) delete f.depthCm; else f.depthCm = Number(f.depthCm);
if (!WandKind.bare(f)) { delete f.kind; return; }
delete f.look; delete f.matHex; delete f.mouldingHex; f.frameTypeId = null;
if (f.kind === 'poster' && !(f.hardware && ['edge-only', 'poster-rail'].includes(f.hardware.type))) WandKind.dress(f, 'poster');
if (f.kind === 'canvas' && WandHardware.above(f)) f.hardware = null;
};
WandKind.change = function (f, kind) {
if (!f || f.locked || !WandKind.ALL.includes(kind) || WandKind.of(f) === kind) return false;
if (WandKind._done(f)) return false;
const back = _noteFrames(), p = WandCard.picture(f), size = p.width >= 1 && p.height >= 1 ? p : { width: f.width, height: f.height }, open = !!window.WandHang && WandHang.assumed(f), cx = f.x + f.width / 2, cy = f.y + f.height / 2;
WandKind.dress(f, kind);
const edge = 2 * WandCard.look(f).bar;
f.width = Math.round((size.width + edge) * 100) / 100; f.height = Math.round((size.height + edge) * 100) / 100;
f.mountOffset = Math.min(10, Math.round(f.height / 4));
if (open) f.assumedSize = { width: f.width, height: f.height }; else delete f.assumedSize;
f.x = cx - f.width / 2; f.y = cy - f.height / 2;
_fitOnWall(f, back.at.get(f.id));
if (f.staircaseLineLocked && isStaircaseWall()) enforceStaircaseLineLock(f);
applyAndCommit([f.id]);
if (_refusedSize(f, back)) return false;
saveToHistory(); refreshUI(); _flyBack(back.at);
const dim = WandUnits.formatDimensions(size.width, size.height), hang = { standing: '', rail: '', none: ' Es wird geklebt, ohne Loch.' }[WandNail.kind(f)] ?? ' Miss den Aufhänger neu.';      // on a ledge or a cord nothing is glued or measured
WandImagePool.showUndoToast({ poster: `Jetzt ein Poster, ${dim}.`, canvas: `Jetzt eine Leinwand, ${dim}.`, frame: `Jetzt im Rahmen, das Bild misst ${dim}.` }[kind] + hang, () => undo(), 6000);
return true;
};
