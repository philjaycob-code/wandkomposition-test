window.WandCentreLine = window.WandCentreLine || {};
WandCentreLine.DEFAULT_CM = 145;
WandCentreLine.MIN_CM = 50;
WandCentreLine.MAX_CM = 250;
WandCentreLine.PRESETS_CM = [140, 145, 150, 155];
WandCentreLine.clean = function (v) {
const n = typeof v === 'number' ? v : parseFloat(v);
return Number.isFinite(n) && n >= WandCentreLine.MIN_CM && n <= WandCentreLine.MAX_CM ? Math.round(n * 100) / 100 : null;
};
WandCentreLine.get = function (s) {
s = s || window.state;
const v = WandCentreLine.clean(s && s.projectSettings ? s.projectSettings.centreLineCm : null);
return v == null ? WandCentreLine.DEFAULT_CM : v;
};
WandCentreLine.yFor = function (frame, s) {
s = s || window.state;
return s.wall.height - WandCentreLine.get(s) - frame.height / 2;
};
function setCentreLine(raw, opts = {}) {
const cm = opts.cm ? WandCentreLine.clean(raw) : WandCentreLine.clean(WandUnits.parseNumberInput(raw));
if (cm == null || cm >= state.wall.height) {
showRuleToast(`${_zh('Möglich sind', 'Mittellinie zwischen')} ${WandUnits.formatLength(WandCentreLine.MIN_CM, 0)} ${_zh('bis', 'und')} ` +
`${WandUnits.formatLength(Math.min(WandCentreLine.MAX_CM, state.wall.height), 0)}${_zh('.', ' angeben.')}`);
updateCentreLineUI(true);
return false;
}
if (cm === WandCentreLine.get(state)) { updateCentreLineUI(true); return false; }
state.projectSettings = { ...(state.projectSettings || { unitSystem: 'metric' }), centreLineCm: cm };
for (const g of (state.guides || [])) {
if (g.type === 'eye-level') { g.position = state.wall.height - cm; g.name = `Augenhöhe (${WandUnits.formatLength(cm, 0)})`; }
}
const lay = d => (d && Array.isArray(d.guides) ? d.guides : []).filter(g => g && g.type === 'eye-level');
const follow = (d, H) => { for (const g of lay(d)) { g.position = H - cm; g.name = `Augenhöhe (${WandUnits.formatLength(cm, 0)})`; } };
const ideas = (d, H) => { for (const v of (d.variants || [])) if (v && v.layout) follow(v.layout, H); };
ideas(state, state.wall.height);
for (const w of (window.WandWalls ? WandWalls.list(state) : [])) if (w.data && w.id !== state.activeWallId && w.data.wall) { follow(w.data, w.data.wall.height); ideas(w.data, w.data.wall.height); }
applyAndCommit();
saveToHistory();
refreshUI();
if (typeof renderGuidesPanel === 'function') renderGuidesPanel();
updateCentreLineUI(true);
return true;
}
function placeFramesOnCentreLine(frames) {
frames = (frames || []).filter(Boolean);
if (!frames.length) { showRuleToast(_zh('Wähl zuerst ein Bild.', 'Zuerst Bilder auswählen.')); return null; }
const movable = frames.filter(f => !f.locked);
if (!movable.length) { showRuleToast(_zh('Entsperr zuerst, was gesperrt ist.', 'Alle gewählten Bilder sind gesperrt.')); return { moved: 0, onLine: 0, locked: frames.length }; }
for (const f of movable) f.y = WandCentreLine.yFor(f, state);
applyAndCommit(movable.map(f => f.id));
saveToHistory();
refreshUI();
const onLine = movable.filter(f => Math.abs(f.y - WandCentreLine.yFor(f, state)) < 0.05).length;
const h = WandUnits.formatLength(WandCentreLine.get(state), 0);
const locked = frames.length - movable.length;
const said = applyAndCommit.said, ruled = !!said && said.held;
let msg = onLine === movable.length
? _zh(onLine === 1 ? `Das Bild ist auf Augenhöhe, ${h}.` : `${onLine} Bilder auf Augenhöhe, ${h}.`, `${onLine} Bild${onLine === 1 ? '' : 'er'} mit der Mitte auf ${h} gesetzt.`)
: _zh(movable.length === 1 ? (ruled ? 'Eine Regel hält das Bild auf seiner Höhe.' : 'Auf Augenhöhe ist kein Platz für das Bild.') : `Auf Augenhöhe: ${onLine} von ${movable.length} Bildern. ${ruled ? 'Eine Regel hält den Rest.' : 'Für den Rest ist dort kein Platz.'}`, `${onLine} von ${movable.length} Bildern liegen auf ${h}. ${ruled ? 'Die übrigen werden von Regeln gehalten.' : 'Die übrigen haben dort keinen Platz.'}`);
if (locked) msg += ` ${locked} gesperrt.`;
sayAfter(msg, movable.length > 1);                     // of several it says how many are on the line, for one the rule in words
return { moved: movable.length, onLine, locked };
}
function placeSelectionOnCentreLine() {
return placeFramesOnCentreLine(typeof getSelectedFrames === 'function' ? getSelectedFrames() : []);
}
function updateCentreLineUI(force) {
const cm = WandCentreLine.get(state);
const inp = document.getElementById('centre-line-input');
if (inp && (force || document.activeElement !== inp)) WandUnits.setInputValue(inp, cm);
const box = document.getElementById('centre-line-presets');
if (box) {
const unit = WandUnits.getSystem();
if (box.dataset.unit !== unit) {
box.dataset.unit = unit;
box.innerHTML = WandCentreLine.PRESETS_CM.map(p =>
`<button type="button" class="btn btn-tiny btn-secondary centre-line-preset" data-cm="${p}" ` +
`onclick="setCentreLine(${p}, { cm: true })">${WandUnits.formatLength(p, 0)}</button>`).join('');
}
for (const b of box.children) {
const on = Number(b.dataset.cm) === cm;
b.classList.toggle('active', on);
b.setAttribute('aria-pressed', String(on));
}
}
const btn = document.getElementById('btn-centre-line-apply');
if (btn) {
const n = typeof getSelectedFrames === 'function' ? getSelectedFrames().length : 0;
btn.disabled = n === 0;
btn.textContent = _zh(n > 1 ? `${n} Bilder auf Augenhöhe` : 'Auf Augenhöhe', n > 1 ? `${n} Bilder auf Mittellinie` : 'Auswahl auf Mittellinie');
}
document.querySelectorAll('[data-eye-level-title]').forEach(b => {
b.title = `Augenhöhe (${WandUnits.formatLength(cm, 0)} ab Boden)`;
});
}
