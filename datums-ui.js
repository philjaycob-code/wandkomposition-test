function datumWords(d) {
const len = window.WandLinien && WandLinien.on() ? WandUnits.screenLength : WandUnits.formatLength;
return d.orientation === 'vertical' ? `${d.label} · ${len(d.positionCm)} ab links` : `${d.label} · ${len(state.wall.height - d.positionCm)} über Boden`;
}
const datumWide = text => (window.WandLinien && WandLinien.on() ? Math.ceil(_wfoWide(text, 11) * 1.06) + 8 : text.length * 6.1 + 10);
function renderDatumsSvg(only = false) {
const datums = WandDatums.list(state);
if (!datums.length) return '';
const W = state.wall.width, H = state.wall.height;
const quiet = !only && window.WandLinien && WandLinien.on() && !(window.WandHangMode && WandHangMode.on());      // planning in Zuhause: names only while "Linien" is open, drawn by home-linien.js
let out = '<g class="wall-datums" pointer-events="none" font-family="system-ui" font-size="11">';
for (const d of datums) {
const c = WandDatums.kindOf(d).color;
const vert = d.orientation === 'vertical';
const a = vert ? toSvg(d.positionCm, 0) : toSvg(0, d.positionCm);
const b = vert ? toSvg(d.positionCm, H) : toSvg(W, d.positionCm);
if (!only) out += `<line class="wall-datum" data-datum-id="${escHtml(d.id)}" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" ` +
`stroke="${c}" stroke-width="1.4" stroke-dasharray="10 4 2 4"/>`;
if (quiet) continue;
const text = datumWords(d);
const tw = datumWide(text);
const tx = vert ? a.x + 4 : a.x + 6, ty = vert ? a.y + 14 : a.y - 5;
out += `<rect x="${tx - 3}" y="${ty - 11}" width="${tw}" height="15" rx="3" fill="#fff" opacity="0.85"/>` +
`<text x="${tx}" y="${ty}" fill="${c}" font-weight="600">${escHtml(text)}</text>`;
}
return out + '</g>';
}
function _datumKindOptions(selected) {
return WandDatums.KIND_IDS.map(id =>
`<option value="${id}"${id === selected ? ' selected' : ''}>${escHtml(WandDatums.KINDS[id].label)}</option>`).join('');
}
function renderDatumsPanel() {
const list = document.getElementById('datum-list');
if (!list) return;
const datums = WandDatums.list(state);
const add = document.getElementById('btn-add-datum');
if (add) add.disabled = datums.length >= WandDatums.MAX;
if (!datums.length) {
list.innerHTML = `<li class="datum-empty">${_zh('Noch keine Linie. Trag eine Laserlinie oder Möbelkante ein, dann stehen die Masse auch ab dieser Linie.', 'Keine Bezugslinien. Eine Laserlinie oder Möbeloberkante hier eintragen — dann stehen die Bohrmasse zusätzlich ab dieser Linie in Bohrtabelle, CSV und Montageblatt.')}</li>`;
return;
}
if (list.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return;
const unit = WandUnits.unitLabelParen();
list.innerHTML = datums.map(d => {
const vert = d.orientation === 'vertical';
const shown = vert ? d.positionCm : state.wall.height - d.positionCm;
return `<li class="datum-item" data-datum-id="${escHtml(d.id)}">
      <span class="datum-swatch" style="background:${WandDatums.kindOf(d).color}" aria-hidden="true"></span>
      <input class="datum-label-input" data-f="label" value="${escHtml(d.label)}" aria-label="Name der Bezugslinie" maxlength="40">
      <label class="datum-pos"><span>${vert ? 'Ab links' : _zh('Ab Boden', 'Über Boden')} <span class="zone-unit">${unit}</span></span>
        <input ${WandUnits.figureAttrs(shown, WandUnits.inputStep())} data-f="position"></label>
      <button class="zone-del" data-action="delete" aria-label="Bezugslinie „${escHtml(d.label)}“ löschen" title="Löschen">×</button>
    </li>`;
}).join('');
}
function _commitDatums() {
saveToHistory();
refreshUI();
}
function addDatum(kind) {
if (!Array.isArray(state.wall.datums)) state.wall.datums = [];
if (state.wall.datums.length >= WandDatums.MAX) {
showRuleToast(`Höchstens ${WandDatums.MAX} Bezugslinien pro Wand.`);
return null;
}
const d = WandDatums.create(kind, state);
state.wall.datums.push(d);
_commitDatums();
return d;
}
function deleteDatum(id) {
state.wall.datums = WandDatums.list(state).filter(d => d.id !== id);
_commitDatums();
}
function updateDatumField(id, field, raw) {
const d = WandDatums.list(state).find(x => x.id === id);
if (!d) return false;
if (field === 'label') {
d.label = String(raw).trim().slice(0, 40) || WandDatums.kindOf(d).label;
return true;
}
if (field !== 'position') return false;
const v = WandUnits.parseInput(String(raw));                     // also 4′ 9 3/8″
if (!Number.isFinite(v)) return false;
const vert = d.orientation === 'vertical';
const pos = vert ? v : state.wall.height - v;
const max = vert ? state.wall.width : state.wall.height;
if (pos < 0 || pos > max) return false;
d.positionCm = pos;
return true;
}
function initDatumsUI() {
const sel = document.getElementById('datum-kind-select');
const btn = document.getElementById('btn-add-datum');
const list = document.getElementById('datum-list');
if (!sel || !btn || !list) return;
sel.innerHTML = _datumKindOptions('laser');
btn.addEventListener('click', () => addDatum(sel.value));
list.addEventListener('click', e => {
const li = e.target.closest('.datum-item');
if (li && e.target.closest('[data-action="delete"]')) deleteDatum(li.dataset.datumId);
});
list.addEventListener('change', e => {
const li = e.target.closest('.datum-item');
const field = e.target.dataset.f;
if (!li || !field) return;
const ok = updateDatumField(li.dataset.datumId, field, e.target.value);
e.target.blur();   // let the panel rebuild with the stored value
if (ok) _commitDatums();
else { renderDatumsPanel(); showRuleToast('Die Bezugslinie muss innerhalb der Wand liegen.'); }
});
renderDatumsPanel();
}
initDatumsUI();
