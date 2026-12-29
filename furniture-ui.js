window.WandFurnitureUI = window.WandFurnitureUI || {};
WandFurnitureUI.items = function () {
return (window.WandIkeaFurniture && Array.isArray(WandIkeaFurniture.items)) ? WandIkeaFurniture.items : [];
};
WandFurnitureUI._category = null;
const _fuHome = () => document.documentElement.dataset.app === 'home';      // not WandHome.on(): it is asked while this file loads, before home-ui.js
const _fuOffers = id => !_fuHome() || (id !== 'treppe' && !WandZones.BUILT_IN_MODELS.includes(id));
const _fuCategory = () => (WandFurnitureUI._category && _fuOffers(WandFurnitureUI._category) ? WandFurnitureUI._category : _fuHome() ? 'sofa' : WandFurniture.MODEL_IDS[0]);
WandFurnitureUI._colour = {};      // chosen colour of the bare form, per category
WandFurnitureUI.colourButtons = function (model, current) {
const list = WandFurniture.coloursFor(model);
if (!list.length) return '';
return `<div class="furniture-colours" role="group" aria-label="Farbe">${list.map(c =>
`<button type="button" class="furniture-colour" data-colour="${c.hex}" style="--c:${c.hex}" aria-pressed="${c.hex === current}" aria-label="${escHtml(c.label)}" title="${escHtml(c.label)}"></button>`).join('')}</div>`;
};
function _fuDrawing(model, w, h, params, hex, max) {
const W = 104, H = 68, k = Math.min((W - 4) / max.w, (H - 6) / max.h), hangs = WandFurniture.MODELS[model].hang;
const z = { kind: 'furniture', width: w, height: h, furniture: WandFurniture.sanitize({ model, params, colorHex: hex }) };
return `<svg class="furniture-pic" viewBox="0 0 ${W} ${H}" aria-hidden="true">${WandFurniture.frontSvg(z, (W - w * k) / 2, hangs ? (H - h * k) / 2 : H - 3 - h * k, w * k, h * k)}</svg>`;
}
function _fuNum(v) { return Number.isInteger(v) ? String(v) : String(v).replace('.', ','); }
WandFurnitureUI.add = function (itemId, model, inch, colorHex, design) {
const it = itemId ? WandFurnitureUI.items().find(x => x.id === itemId) : null;
if (itemId && !it) return null;
const spec = it
? { model: it.model, label: `${it.series} ${WandFurniture.MODELS[it.model].label}`.trim(),
widthCm: it.width, heightCm: it.height, depthCm: it.depth, colorHex: it.colourHex, params: it.params,
catalog: { source: 'ikea', article: it.article, series: it.series, name: it.name, url: it.url,
retrieved: it.retrieved || WandIkeaFurniture.retrieved } }
: (model === 'tv' && WandFurniture.TV_INCHES.includes(inch)) ? { model, label: `Fernseher ${inch} Zoll`, ...WandFurniture.tvSize(inch) }
: { model, colorHex, ...(design ? { params: { design } } : {}) };
const z = WandFurniture.createZone(spec, state.wall);
if (!z) return null;
if (!itemId && z.furniture.params.design === 'versetzt') setZoneBoards(z, 3);      // one board cannot be staggered
if (!Array.isArray(state.wall.zones)) state.wall.zones = [];
state.wall.zones.push(z);
state.ui = state.ui || {};
state.ui.selectedZoneId = z.id;
if (window.WandHome && WandHome.on() && window.Wand3D && Wand3D.wanted()) Wand3D.setViewMode('2d');
if (!(window.Wand3D && Wand3D.active)) setEditMode('zones');
_commitZones();
return z;
};
WandFurnitureUI._render = function () {
const kind = document.getElementById('furniture-kind'), list = document.getElementById('furniture-list');
if (!kind || !list) return;
const cat = _fuCategory();
kind.innerHTML = WandFurniture.MODEL_IDS.filter(_fuOffers).map(id => `<option value="${id}">${escHtml(WandFurniture.MODELS[id].label)}</option>`).join('')
+ (window.WandStairs && _fuOffers('treppe') ? '<option value="treppe">Treppe</option>' : '');
kind.value = cat;
if (cat === 'treppe') {                                                  // stairs-ui.js: four figures and the handrail
_fuNote('treppe');
list.innerHTML = `<li class="ikea-item furniture-item furniture-stairs"><div><b>Treppe</b><span>${WandStairs.on() ? 'An dieser Wand steht eine Treppe.' : 'Steht vor der Wand, wie ein Möbel. Geht an jeder Wand.'}</span></div>
      <button type="button" class="btn btn-primary" id="btn-stairs-add">${WandStairs.on() ? 'Treppe bearbeiten' : 'Treppe hinzufügen'}</button></li>`;
return;
}
const def = WandFurniture.MODELS[cat];
_fuNote(cat);
const items = WandFurnitureUI.items().filter(x => x.model === cat).slice(0, 4);
const own = WandFurnitureUI._colour[cat] || def.color;
const sizes = cat === 'tv' ? WandFurniture.TV_INCHES.map(i => WandFurniture.tvSize(i)).map(s => ({ w: s.widthCm, h: s.heightCm })) : items.map(it => ({ w: it.width, h: it.height }));
const max = { w: Math.max(def.w, ...sizes.map(s => s.w)), h: Math.max(def.h, ...sizes.map(s => s.h)) };
const pic = (w, h, params, hex) => _fuDrawing(cat, w, h, params, hex, max);
const card = (title, sub, meta, drawing, attrs, link) => `<li class="ikea-item furniture-item" ${attrs}>
      ${drawing}
      <div class="ikea-body">
        <div class="ikea-name">${title}</div>
        ${sub ? `<div class="ikea-meta">${sub}</div>` : ''}
        <div class="ikea-meta ikea-art">${meta}${link}</div>
      </div>
      <button type="button" class="btn btn-small btn-secondary" data-action="add">Auf die Wand</button>
    </li>`;
const screens = cat !== 'tv' ? '' : WandFurniture.TV_INCHES.map(i => {
const s = WandFurniture.tvSize(i);
return card(`${i} Zoll <span class="ikea-colour">Bildformat 16:9</span>`, `Bilddiagonale ${Math.round(i * 2.54)} cm, mit schmalem Rand. Dein Gerät kann etwa 1 cm abweichen.`,
`Breite ${_fuNum(s.widthCm)} · Tiefe ${_fuNum(def.d)} · Höhe ${_fuNum(s.heightCm)} cm`, pic(s.widthCm, s.heightCm, null, def.color), `data-model="tv" data-inch="${i}"`, '');
}).join('');
const own3 = (WandFurniture.DESIGNS[cat] || [[null, screens ? 'Eigene Grösse' : '']]).map(([id, name]) => card(
escHtml(name || def.label), '',
`${_fuNum(def.w)} × ${_fuNum(def.h)} cm, ${_fuNum(def.d)} cm tief`, pic(def.w, def.h, { design: id, ...(cat === 'wandregal' && id === 'versetzt' ? { boards: 3 } : {}) }, own),
`data-model="${cat}"${id ? ` data-design="${id}"` : ''}`, '')).join('');
document.getElementById('furniture-palette').innerHTML = WandFurnitureUI.colourButtons(cat, own);
list.innerHTML = screens + own3
+ (!items.length ? '' : `<li class="furniture-more"><details${WandFurnitureUI._ikea ? ' open' : ''}><summary>Masse von IKEA-Möbeln übernehmen</summary><ul class="ikea-list">${items.map(it => card(
`${escHtml(it.series)} <span class="ikea-colour">${escHtml(it.colour || '')}</span>`,
`${escHtml(it.name)}`,
`Breite ${_fuNum(it.width)} · Tiefe ${_fuNum(it.depth)} · Höhe ${_fuNum(it.height)} cm · ${it.note ? escHtml(it.note) + ' · ' : ''}Art.-Nr. ${escHtml(it.article)} · `,
pic(it.width, it.height, it.params, it.colourHex || def.color), `data-item-id="${escHtml(it.id)}"`,
`<a href="${escHtml(it.url)}" target="_blank" rel="noopener noreferrer">IKEA-Produktseite ${WandIcons.svg('external', 12)}</a>`)).join('')}</ul>
      <p class="ikea-note">Masse von den IKEA-Produktseiten, Stand ${escHtml((WandIkeaFurniture.retrieved || '').split('-').reverse().join('.'))}. Diese App steht in keiner Verbindung zu IKEA.</p></details></li>`);
};
WandFurnitureUI.open = function () {
const ov = document.getElementById('furniture-overlay');
if (!ov) return;
WandFurnitureUI._render();
ov.style.display = 'flex';
};
const _FU_NOTES = {
lavabo: 'Über und unter einem Lavabo können Wasserleitungen liegen. Die App markiert dort einen Streifen als Hinweis, nicht als gemessenen Wert. ',
heizkoerper: 'Neben und unter einem Heizkörper können Heizungsleitungen liegen. Die App markiert dort einen Streifen als Hinweis, nicht als gemessenen Wert. ',
wandlampe: 'Zu einer Wandlampe führt ein Kabel. Die App markiert den Streifen wie bei einer Steckdose. ',
spiegel: 'Ein Spiegel hält Bilder fern wie ein Möbel. Seine eigenen Bohrlöcher plant die App nicht. ',
garderobe: 'Eine Garderobe hält Bilder fern wie ein Möbel. Ihre eigenen Bohrlöcher plant die App nicht. ',
pflanze: 'Eine Pflanze steht vor der Wand und hält keine Bilder fern. ',
treppe: 'Vier Angaben reichen: Richtung, Beginn, Länge und Höhe. Stufenhöhe und -tiefe rechnet die App. ',
stehlampe: 'Eine Stehlampe steht vor der Wand und hält keine Bilder fern. ',
};
function _fuNote(cat) {
document.getElementById('furniture-note').textContent =
`${_FU_NOTES[cat] || ''}${cat === 'tv' ? 'Masse aus der Bilddiagonale berechnet, die Mitte hängt auf 105 cm (Augenhöhe im Sitzen). ' : cat === 'bilderleiste' ? 'Bilder stehen auf der Oberkante, ein Rand davor zählt nicht mit. Zieh ein Bild an die Leiste, es rastet ein und braucht kein eigenes Bohrloch. ' : ''}Breite, Höhe, Tiefe und Farbe stellst du danach frei ein. Gezeigt wird ein Stellvertreter, kein bestimmtes Produkt.`;
}
WandFurnitureUI.close = function () {
const ov = document.getElementById('furniture-overlay');
if (ov) ov.style.display = 'none';
};
(function initFurnitureUI() {
const btn = document.getElementById('btn-furniture-library');
if (!btn) return;
btn.addEventListener('click', () => WandFurnitureUI.open());
document.getElementById('btn-furniture-close').addEventListener('click', () => WandFurnitureUI.close());
if (_fuHome()) {                                                          // what is built in is not furniture: the way to where it is
const p = document.createElement('p');
p.className = 'furniture-room';
p.innerHTML = '<span>Fenster, Türen und Heizkörper findest du unter „Messen“.</span><button type="button" class="btn btn-secondary" id="btn-furniture-room">Messen öffnen</button>';
document.querySelector('#furniture-overlay .dialog-filters').before(p);
p.lastElementChild.addEventListener('click', () => { WandFurnitureUI.close(); WandRoomPage.enter('ein'); });
}
document.getElementById('furniture-kind').addEventListener('change', e => { WandFurnitureUI._category = e.target.value; WandFurnitureUI._render(); });
document.getElementById('furniture-list').addEventListener('click', e => { if (e.target.closest('#btn-stairs-add')) { WandFurnitureUI.close(); WandStairs.add(); } });
document.getElementById('furniture-list').addEventListener('toggle', e => { WandFurnitureUI._ikea = e.target.open; }, true);
document.getElementById('furniture-palette').addEventListener('click', e => {
const c = e.target.closest('[data-colour]');
if (!c) return;
WandFurnitureUI._colour[_fuCategory()] = c.dataset.colour;
WandFurnitureUI._render();
document.querySelector(`#furniture-palette [data-colour="${c.dataset.colour}"]`)?.focus();
});
document.getElementById('furniture-list').addEventListener('click', e => {
const li = e.target.closest('.furniture-item');
if (!li || !e.target.closest('[data-action="add"]')) return;
const z = WandFurnitureUI.add(li.dataset.itemId || null, li.dataset.model || null, Number(li.dataset.inch) || null,
WandFurnitureUI._colour[li.dataset.model], li.dataset.design);
if (!z) return;
WandFurnitureUI.close();
showRuleToast(`„${z.label}“ ${WandFurniture.MODELS[z.furniture.model].hang ? 'hängt' : 'steht'} an der Wand. Grösse, Platz und Farbe sind ${window.WandHome && WandHome.on() ? 'in der Karte' : 'links'} anpassbar.`);
});
})();
