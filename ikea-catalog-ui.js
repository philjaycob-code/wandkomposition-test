window.WandIkea = window.WandIkea || {};
WandIkea.list = function () {
return (window.WandIkeaCatalog && Array.isArray(WandIkeaCatalog.frames)) ? WandIkeaCatalog.frames : [];
};
WandIkea.find = function (id) {
return WandIkea.list().find(e => e.id === id) || null;
};
function _ikeaSize(a) { return `${_ikeaNum(a[0])} × ${_ikeaNum(a[1])}`; }
function _ikeaNum(v) { return String(v); }
WandIkea.label = function (e) {
return `${e.series} ${_ikeaNum(e.nominal[0])}×${_ikeaNum(e.nominal[1])} ${e.colour || ''}`.trim();
};
WandIkea.estimateProfileCm = function (e) {
const half = Math.min(e.outer[0] - e.picture[0], e.outer[1] - e.picture[1]) / 2;
return Math.round(Math.min(5, Math.max(0.8, half + 0.5)) * 10) / 10;
};
WandIkea.toFrameTypeFields = function (e, opts = {}) {
const useMat = opts.withMat !== false && Array.isArray(e.pictureWithMat);
const pic = useMat ? e.pictureWithMat : e.picture;
return {
name: WandIkea.label(e),
brand: 'IKEA',
model: e.series,
shape: 'rectangle',
outerWidthCm: e.outer[0],
outerHeightCm: e.outer[1],
imageWidthCm: pic[0],
imageHeightCm: pic[1],
hardware: { type: 'sawtooth', dropCm: Math.min(10, Math.round(e.outer[1] / 3 * 10) / 10), insetCm: null,
measured: false, measuredUnderLoad: false },
depthCm: e.depth,
profileCm: WandIkea.estimateProfileCm(e),
colorHex: e.colourHex || null,
catalog: { source: 'ikea', article: e.article, series: e.series, colour: e.colour || '',
url: e.url, retrieved: WandIkeaCatalog.retrieved },
notes: `IKEA ${e.series}, Art.-Nr. ${e.article}. Masse laut IKEA-Produktseite (${WandIkeaCatalog.retrieved}).` +
WandWords.or(' Miss den Aufhänger am Rahmen.', ' Aufhängung nicht von IKEA angegeben: am Rahmen nachmessen.') + (e.note ? ` ${e.note}` : ''),
source: 'project',
};
};
WandIkea.typeInProject = function (e) {
return (state.frameTypes || []).find(t => t && t.catalog && t.catalog.source === 'ikea' && t.catalog.article === e.article) || null;
};
WandIkea.addToProject = function (id, opts = {}) {
const e = WandIkea.find(id);
if (!e) return null;
const existing = WandIkea.typeInProject(e);
if (existing) return { type: existing, added: false };
const type = createFrameType(WandIkea.toFrameTypeFields(e, opts));
state.frameTypes.push(type);
saveToHistory();
if (window.WandProjects) WandProjects.markProjectDirty();
if (typeof updateFrameTypeList === 'function') updateFrameTypeList();
if (typeof populateTypeSelects === 'function') populateTypeSelects();
return { type, added: true };
};
WandIkea.search = function (query, series) {
const words = String(query || '').toLowerCase().replace(/[×*]/g, 'x').replace(/(\d),(?=\d)/g, '$1.').split(/\s+/).filter(Boolean);
return WandIkea.list().filter(e => {
if (series && e.series !== series) return false;
if (!words.length) return true;
const hay = [e.series, e.colour, e.article, e.article.replace(/\./g, ''),
`${e.nominal[0]}x${e.nominal[1]}`, `${e.outer[0]}x${e.outer[1]}`].join(' ').toLowerCase()
.replace(/ö/g, 'o').replace(/ä/g, 'a').replace(/å/g, 'a').replace(/ü/g, 'u').replace(/ß/g, 'ss');
return words.every(w => hay.includes(w.replace(/ö/g, 'o').replace(/ä/g, 'a').replace(/å/g, 'a').replace(/ü/g, 'u').replace(/ß/g, 'ss')));
});
};
WandIkea._renderList = function () {
const list = document.getElementById('ikea-list');
if (!list) return;
const q = document.getElementById('ikea-search').value;
const series = document.getElementById('ikea-series').value;
const withMat = document.getElementById('ikea-with-mat').checked;
const hits = WandIkea.search(q, series);
document.getElementById('ikea-count').textContent = `${hits.length} von ${WandIkea.list().length} Rahmen`;
clearTimeout(WandIkea._missed);
if (!hits.length && q.trim() && window.WandEvents) WandIkea._missed = setTimeout(() => WandEvents.track('search.empty', { catalog: 'ikea', term: q }), 1200);
const unit = 'cm';
list.innerHTML = hits.slice(0, 200).map(e => {
const inProject = !!WandIkea.typeInProject(e);
const mat = e.pictureWithMat
? (withMat ? `Bild mit Passepartout ${_ikeaSize(e.pictureWithMat)}` : `Bild ohne Passepartout ${_ikeaSize(e.picture)}`)
: `Bild ${_ikeaSize(e.picture)} · kein Passepartout`;
return `<li class="ikea-item" data-ikea-id="${escHtml(e.id)}">
      <span class="ikea-swatch" style="background:${escHtml(e.colourHex || '#cccccc')}" aria-hidden="true"></span>
      <div class="ikea-body">
        <div class="ikea-name">${escHtml(e.series)} <span class="ikea-nominal">${escHtml(_ikeaSize(e.nominal))} ${unit}</span> <span class="ikea-colour">${escHtml((e.colour || '').replace(/ß/g, 'ss'))}</span></div>
        <div class="ikea-meta">${WandWords.or('Mit Rahmen', 'Aussen')} ${escHtml(_ikeaSize(e.outer))} · Tiefe ${escHtml(_ikeaNum(e.depth))} · ${escHtml(mat)}</div>
        <div class="ikea-meta ikea-art">Art.-Nr. ${escHtml(e.article)} · <a href="${escHtml(e.url)}" target="_blank" rel="noopener noreferrer">IKEA-Produktseite ${WandIcons.svg('external', 12)}</a>${e.note ? ` · <span class="ikea-warn">${escHtml(e.note)}</span>` : ''}</div>
      </div>
      <button type="button" class="btn btn-small btn-secondary" data-action="add"${inProject ? ' disabled' : ''}
        aria-label="${escHtml(WandIkea.label(e).replace(/ß/g, 'ss'))} ${inProject ? 'ist schon im Projekt' : 'als Rahmentyp hinzufügen'}">${inProject ? 'Im Projekt' : 'Hinzufügen'}</button>
    </li>`;
}).join('') || '<li class="ikea-empty">Kein Rahmen passt zur Suche.</li>';
};
WandIkea.openDialog = function () {
const ov = document.getElementById('ikea-catalog-overlay');
if (!ov) return;
const sel = document.getElementById('ikea-series');
if (!sel.options.length) {
const series = [...new Set(WandIkea.list().map(e => e.series))].sort((a, b) => a.localeCompare(b, 'de'));
sel.innerHTML = '<option value="">Alle Serien</option>' +
series.map(s => `<option value="${escHtml(s)}">${escHtml(s)} (${WandIkea.list().filter(e => e.series === s).length})</option>`).join('');
}
document.getElementById('ikea-note').textContent =
`Masse von den IKEA-Produktseiten (ikea.com/ch/de), Stand ${WandIkeaCatalog.retrieved.split('-').reverse().join('.')}. ${WandWords.or('Prüf vor dem Kauf, ob sie noch stimmen. ', 'Sortiment und Masse können sich ändern, vor dem Kauf die Produktseite prüfen. ')}` +
WandWords.or('Wo der Aufhänger sitzt, gibt IKEA nicht an. Miss ihn am Rahmen. ', 'Die Position der Aufhängung gibt IKEA nicht an: Der Rahmentyp startet mit „nicht gemessen“, bitte am Rahmen nachmessen. ') +
`Diese App steht in keiner Verbindung zu IKEA.`;
WandIkea._renderList();
ov.style.display = 'flex';
document.getElementById('ikea-search').focus({ preventScroll: true });
};
WandIkea.closeDialog = function () {
const ov = document.getElementById('ikea-catalog-overlay');
if (ov) ov.style.display = 'none';
};
(function initIkeaCatalogUI() {
const btn = document.getElementById('btn-ikea-catalog');
if (!btn) return;
btn.addEventListener('click', () => WandIkea.openDialog());
document.getElementById('btn-ikea-close').addEventListener('click', () => WandIkea.closeDialog());
for (const id of ['ikea-search', 'ikea-series', 'ikea-with-mat']) {
document.getElementById(id).addEventListener(id === 'ikea-search' ? 'input' : 'change', WandIkea._renderList);
}
document.getElementById('ikea-list').addEventListener('click', e => {
const b = e.target.closest('[data-action="add"]');
const li = e.target.closest('.ikea-item');
if (!b || !li) return;
const res = WandIkea.addToProject(li.dataset.ikeaId, { withMat: document.getElementById('ikea-with-mat').checked });
if (res && res.added) showRuleToast(window.WandHome && WandHome.on() ? `„${res.type.name}“ steht unter „Rahmen“. Miss am Rahmen, wo der Aufhänger sitzt.` : `„${res.type.name}“ als Rahmentyp hinzugefügt. Aufhängung: nicht gemessen.`);
WandIkea._renderList();
if (window.WandOrt && WandOrt.typeDone) WandOrt.typeDone();      // the open sheet "Rahmen" behind it shows the new frame at once; a size half typed there stays
});
})();
