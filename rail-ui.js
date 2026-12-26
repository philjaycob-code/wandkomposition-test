function renderRailSvg() {
if (!window.WandRail || !WandRail.isRail(state)) return '';
const { railYCm } = WandRail.get(state);
const W = state.wall.width;
const a = toSvg(0, railYCm), b = toSvg(W, railYCm);
let out = '<g class="wall-rail" pointer-events="none">';
out += `<line class="rail-line" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#55585d" stroke-width="4" stroke-linecap="round"/>`;
for (const c of WandRail.cords(state)) {
const top = toSvg(c.xCm, railYCm), end = toSvg(c.xCm, railYCm + c.lengthCm);
out += `<line class="rail-cord" x1="${top.x}" y1="${top.y}" x2="${end.x}" y2="${end.y}" stroke="#6b6f76" stroke-width="1.2"/>`;
out += `<rect x="${top.x - 3}" y="${top.y - 3}" width="6" height="5" rx="1" fill="#3a3d42"/>`;   // slider
for (const h of c.hooks) {
const p = toSvg(h.x, h.y);
out += `<path class="rail-hook" d="M${p.x} ${p.y - 6} v4 a2.5 2.5 0 1 0 2.5 2.5" fill="none" stroke="#3a3d42" stroke-width="1.4"/>`;
}
}
return out + '</g>' + (window.WandRoomPage && WandRoomPage.on ? WandRoomPage.railSvg() : '');
}
function updateRailUI() {
if (!window.WandRail) return;
const h = WandRail.get(state);
document.querySelectorAll('#hanging-toggle .seg-btn').forEach(b => b.classList.toggle('active', b.dataset.value === h.method));
const opts = document.getElementById('rail-options');
if (opts) opts.style.display = h.method === 'rail' ? '' : 'none';
const inp = document.getElementById('rail-y');
if (inp && document.activeElement !== inp) WandUnits.setInputValue(inp, h.railYCm);
for (const [id, key] of [['rail-cord-max', 'cordMaxKg'], ['rail-max-per-m', 'railMaxKgPerM']]) {
const el = document.getElementById(id);
if (el && document.activeElement !== el) el.value = h[key] != null ? String(h[key]).replace('.', ',') : '';
}
}
function parseKgInput(raw) {
const t = String(raw == null ? '' : raw).trim().replace(',', '.');
if (t === '') return null;
const n = Number(t);
return Number.isFinite(n) ? n : NaN;
}
function setRailLimit(key, raw) {
if (key !== 'cordMaxKg' && key !== 'railMaxKgPerM') return false;
const h = WandRail.get(state), n = parseKgInput(raw);
const v = n === null ? null : WandRail.kg(n);
if (n !== null && v === null) { updateRailUI(); _railRefill(key, h[key]); return false; }   // rejected: show stored value
if (v === h[key]) { _railRefill(key, v); return false; }
state.wall.hanging = { ...WandRail.kept(state.wall.hanging), [key]: v };
applyAndCommit();
saveToHistory();
refreshUI();
_railRefill(key, v);
return true;
}
function _railRefill(key, v) {
const el = document.getElementById(key === 'cordMaxKg' ? 'rail-cord-max' : 'rail-max-per-m');
if (el) el.value = v != null ? String(v).replace('.', ',') : '';
}
function updateFrameWeightField(f) {
const el = document.getElementById('fe-weight');
if (!el) return;
el.value = f.weightKg != null ? String(f.weightKg).replace('.', ',') : '';
const viaType = f.weightKg == null ? WandRail.frameWeightKg(f, state) : null;
el.placeholder = viaType != null ? String(viaType).replace('.', ',') + ' (vom Rahmentyp)' : 'unbekannt';
}
function setFrameWeight(raw) {
const f = state.selectedFrameId ? getFrame(state.selectedFrameId) : null;
if (!f) return false;
const n = parseKgInput(raw);
const v = n === null ? null : WandRail.kg(n);
const el = document.getElementById('fe-weight');
if ((n !== null && v === null) || v === (f.weightKg == null ? null : f.weightKg)) {
if (el) el.value = f.weightKg != null ? String(f.weightKg).replace('.', ',') : '';
return false;
}
f.weightKg = v;
applyAndCommit();
saveToHistory();
refreshUI();
return true;
}
function setHangingMethod(method) {
if (!WandRail.METHODS[method]) return;
const h = WandRail.get(state);
if (h.method === method) return;
state.wall.hanging = { ...WandRail.kept(state.wall.hanging), method };
applyAndCommit();
saveToHistory();
refreshUI();
if (method === 'rail') {
const row = window.WandHome && WandHome.on() && !document.getElementById('btn-export-open').checkVisibility();
showRuleToast(row
? 'Galerieschiene: Statt Bohrpunkten zeigt die App jetzt Seile. „Exportieren“ bietet das Schienen-Montageblatt an.'
: 'Galerieschiene: Statt Bohrpunkten zeigt die App jetzt Seile. „Export / Drucken“ bietet das Schienen-Montageblatt an.');
}
}
function setRailY(raw) {
const el = document.getElementById('rail-y');
if (el && el._wandShown && String(raw) === el._wandShown.text) return false;
const v = WandUnits.parseNumberInput(raw);            // display unit → cm
if (!Number.isFinite(v) || v < 0 || v > state.wall.height - 10) {
WandUnits.sayUnread(el);
WandUnits.setInputValue(document.getElementById('rail-y'), WandRail.get(state).railYCm);
return false;
}
state.wall.hanging = { ...WandRail.get(state), railYCm: v };
applyAndCommit();
saveToHistory();
refreshUI();
return true;
}
