window.WandBezug = window.WandBezug || {};
(function () {
const WORDS = { laser: 'Laserlinie', furniture: 'Möbelkante', horizontal: 'Waagrechte', vertical: 'Senkrechte' }, ALWAYS = ['laser', 'furniture'];
const lines = () => WandDatums.list(state), shown = d => (d.orientation === 'vertical' ? d.positionCm : state.wall.height - d.positionCm);
WandBezug.lines = lines;
WandBezug.said = () => lines().map(d => d.label).join(', ') || 'Keine';
WandBezug.html = function (group, pick) {
const all = lines(), kinds = WandDatums.KIND_IDS.filter(k => ALWAYS.includes(k) || all.some(d => d.kind === k)), tiles = kinds.map(k => pick(`datum-${k}`, WORDS[k], all.some(d => d.kind === k))), rows = [];
while (tiles.length) rows.push(tiles.splice(0, 2));
return `<div class="dg">${group('Messen ab', 'linie', rows)}</div>${all.map(d => `<div class="hc-line"><label for="bz-${escHtml(d.id)}">${escHtml(d.label)} ${d.orientation === 'vertical' ? 'von links' : 'vom Boden'}</label><span class="hc-value"><input id="bz-${escHtml(d.id)}" data-datum="${escHtml(d.id)}" ${WandUnits.figureAttrs(shown(d))}>${WandUnits.isImperial() ? '' : `<span>${WandUnits.unitLabel()}</span>`}</span></div>`).join('')}`;
};
WandBezug.tap = function (key) {
const kind = String(key).startsWith('datum-') && key.slice(6);
if (!kind || !WandDatums.KINDS[kind]) return false;
if (lines().some(d => d.kind === kind)) { state.wall.datums = lines().filter(d => d.kind !== kind); saveToHistory(); refreshUI(); return true; }
const d = addDatum(kind);                                      // one step to undo (datums-ui.js)
const field = d && document.querySelector(`#hc-lines [data-datum="${CSS.escape(d.id)}"]`);
if (field) { field.focus(); field.select(); field.scrollIntoView({ block: 'nearest' }); }
return true;
};
WandBezug.change = function (el) {
const d = el.dataset.datum && lines().find(q => q.id === el.dataset.datum);
if (!d) return false;
if (!WandUnits.sayUnread(el)) {
if (updateDatumField(d.id, 'position', el.value)) { saveToHistory(); refreshUI(); } else showRuleToast('Die Linie muss auf der Wand liegen.');
}
WandUnits.setInputValue(el, shown(d));
return true;
};
})();
