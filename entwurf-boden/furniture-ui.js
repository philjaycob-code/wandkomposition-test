// ============================================================
// WANDKOMPOSITION — Furniture library dialog
// ============================================================
// Model in furniture.js, IKEA data in ikea-furniture.js (at most four
// designs per category, read from IKEA's product pages). Picking one puts
// a furniture ZONE on the wall with the product's real width and height,
// standing on the floor; depth, colour and form go into zone.furniture for
// the 3D view. Every size stays editable afterwards (Sperrzonen panel, or
// drag in Sperrzonen mode) — the library is a starting point, not a lock.
// First come the app's own models (furniture.js DESIGNS), all adjustable; the
// IKEA sizes are folded away below them.
// Zuhause and Gratis: first the kinds with their drawing, a tap puts the usual one on the wall (KINDS); the models with their colours,
// the screens and the IKEA sizes are parts of the same page, each behind a row (WandFurnitureUI.show).
// TVs have no products, only the usual screen sizes; they and wall shelves
// hang at a usual height instead of standing on the floor.
// ============================================================

window.WandFurnitureUI = window.WandFurnitureUI || {};

WandFurnitureUI.items = function () {
  return (window.WandIkeaFurniture && Array.isArray(WandIkeaFurniture.items)) ? WandIkeaFurniture.items : [];
};

WandFurnitureUI._category = null;
const _fuHome = () => document.documentElement.dataset.app === 'home';      // not WandHome.on(): it is asked while this file loads, before home-ui.js
/** In Zuhause the stairs, a basin, a radiator and a fireplace are part of the room: they are put in there (room-page.js). */
const _fuOffers = id => !_fuHome() || (id !== 'treppe' && !WandZones.BUILT_IN_MODELS.includes(id));
/** What the dialog opens with: the last choice, in Zuhause first the sofa its card shows. */
const _fuCategory = () => (WandFurnitureUI._category && _fuOffers(WandFurnitureUI._category) ? WandFurnitureUI._category : _fuHome() ? 'sofa' : WandFurniture.MODEL_IDS[0]);
WandFurnitureUI._colour = {};      // chosen colour of the bare form, per category

/** The kinds in Zuhause, three in a row; the picture ledge has a row of its own below them. */
WandFurnitureUI.KINDS = ['sofa', 'sideboard', 'kommode', 'esstisch', 'schreibtisch', 'beistelltisch', 'stuhl', 'sessel', 'regal', 'tv-bank', 'tv', 'wandregal', 'bett', 'spiegel', 'pflanze', 'stehlampe', 'wandlampe', 'garderobe'];
WandFurnitureUI._view = 'arten';   // Zuhause: 'arten' | 'modelle' | 'ikea'
/** Opened anew the page begins with the kinds (home-seiten.js calls it). */
WandFurnitureUI.fresh = () => { WandFurnitureUI._view = 'arten'; };
const _fuProducts = id => WandFurnitureUI.items().some(x => x.model === id);
/** Zuhause: another part of the open page, `kind` = what it begins with. */
WandFurnitureUI.show = function (view, kind) {
  const was = WandFurnitureUI._view;
  if (kind) WandFurnitureUI._category = kind;
  if (view === 'ikea' && !_fuProducts(_fuCategory())) WandFurnitureUI._category = 'sofa';
  WandFurnitureUI._view = view;
  WandFurnitureUI._render();
  if (view === 'arten') { WandSeiten.part('furniture-overlay'); document.querySelector(`#furniture-kinds [data-furniture-view="${was}"]`)?.focus(); }
  else WandSeiten.part('furniture-overlay', view === 'ikea' ? 'IKEA-Möbel' : 'Modelle', () => WandFurnitureUI.show('arten'));
};
function _fuKinds() {
  const box = document.getElementById('furniture-kinds'), all = WandFurniture.MODEL_IDS.filter(id => _fuOffers(id) && id !== 'bilderleiste'), ids = [...WandFurnitureUI.KINDS.filter(id => all.includes(id)), ...all.filter(id => !WandFurnitureUI.KINDS.includes(id))];
  const row = (attrs, text, more = '') => `<button type="button" class="hf-row" ${attrs}><span>${text}</span>${more}</button>`;
  const html = `<div class="fu-kinds" role="group" aria-label="Möbel">${ids.map(id => { const m = WandFurniture.MODELS[id]; return `<button type="button" class="fu-kind" data-kind-add="${id}">${_fuDrawing(id, m.w, m.h, null, WandFurnitureUI._colour[id] || m.color, m)}<span>${escHtml(m.label)}</span></button>`; }).join('')}</div>
    <div class="pl-rows">${row('data-furniture-view="modelle"', 'Modelle und Farben')}${row('data-furniture-view="modelle" data-kind="tv"', 'Fernseher nach Zoll')}${row('data-furniture-view="ikea"', 'IKEA-Möbel')}${row('data-kind-add="bilderleiste"', 'Bilderleiste')}${row('id="btn-furniture-room"', 'Fenster und Türen', '<small>Messen</small>')}</div>`;
  if (box._html !== html) box.innerHTML = box._html = html;
}

/** Round colour buttons; `current` is the hex in use. */
WandFurnitureUI.colourButtons = function (model, current) {
  const list = WandFurniture.coloursFor(model);
  if (!list.length) return '';
  return `<div class="furniture-colours" role="group" aria-label="Farbe">${list.map(c =>
    `<button type="button" class="furniture-colour" data-colour="${c.hex}" style="--c:${c.hex}" aria-pressed="${c.hex === current}" aria-label="${escHtml(c.label)}" title="${escHtml(c.label)}"></button>`).join('')}</div>`;
};

/** Front view for a card. `max` = largest piece of the category, so the sizes compare. */
function _fuDrawing(model, w, h, params, hex, max) {
  const W = 104, H = 68, k = Math.min((W - 4) / max.w, (H - 6) / max.h), hangs = WandFurniture.MODELS[model].hang;
  const z = { kind: 'furniture', width: w, height: h, furniture: WandFurniture.sanitize({ model, params, colorHex: hex }) };
  return `<svg class="furniture-pic" viewBox="0 0 ${W} ${H}" aria-hidden="true">${WandFurniture.frontSvg(z, (W - w * k) / 2, hangs ? (H - h * k) / 2 : H - 3 - h * k, w * k, h * k)}</svg>`;
}

function _fuNum(v) { return Number.isInteger(v) ? String(v) : String(v).replace('.', ','); }

/** Put a library item (or a bare model; a TV by its screen size) on the wall as a furniture zone. */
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
  // 3D is only for looking (job 95): in Zuhause and Gratis a new piece leads back to the flat wall, where it can be moved.
  if (window.WandHome && WandHome.on() && window.Wand3D && Wand3D.wanted()) Wand3D.setViewMode('2d');
  if (!(window.Wand3D && Wand3D.active)) setEditMode('zones');
  _commitZones();
  return z;
};

WandFurnitureUI._render = function () {
  const kind = document.getElementById('furniture-kind'), list = document.getElementById('furniture-list');
  if (!kind || !list) return;
  const view = _fuHome() ? WandFurnitureUI._view : null, cat = _fuCategory();
  if (view) {
    document.getElementById('furniture-overlay').dataset.view = view;
    _fuKinds();
    if (view === 'arten') { list.innerHTML = ''; return; }
  }
  kind.innerHTML = WandFurniture.MODEL_IDS.filter(id => _fuOffers(id) && (view !== 'ikea' || _fuProducts(id))).map(id => `<option value="${id}">${escHtml(WandFurniture.MODELS[id].label)}</option>`).join('')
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
  // One card per model (style). Every size is a start, not a choice to make here.
  const own3 = (WandFurniture.DESIGNS[cat] || [[null, screens ? 'Eigene Grösse' : '']]).map(([id, name]) => card(
      escHtml(name || def.label), '',
      `${_fuNum(def.w)} × ${_fuNum(def.h)} cm, ${_fuNum(def.d)} cm tief`, pic(def.w, def.h, { design: id, ...(cat === 'wandregal' && id === 'versetzt' ? { boards: 3 } : {}) }, own),
      `data-model="${cat}"${id ? ` data-design="${id}"` : ''}`, '')).join('');
  document.getElementById('furniture-palette').innerHTML = WandFurnitureUI.colourButtons(cat, own);
  const products = () => items.map(it => card(
      `${escHtml(it.series)} <span class="ikea-colour">${escHtml(it.colour || '')}</span>`,
      `${escHtml(it.name)}`,
      `Breite ${_fuNum(it.width)} · Tiefe ${_fuNum(it.depth)} · Höhe ${_fuNum(it.height)} cm · ${it.note ? escHtml(it.note) + ' · ' : ''}Art.-Nr. ${escHtml(it.article)} · `,
      pic(it.width, it.height, it.params, it.colourHex || def.color), `data-item-id="${escHtml(it.id)}"`,
      `<a href="${escHtml(it.url)}" target="_blank" rel="noopener noreferrer">IKEA-Produktseite ${WandIcons.svg('external', 12)}</a>`)).join('');
  const source = () => `<p class="ikea-note">Masse von den IKEA-Produktseiten, Stand ${escHtml((WandIkeaFurniture.retrieved || '').split('-').reverse().join('.'))}. Diese App steht in keiner Verbindung zu IKEA.</p>`;
  if (view) { list.innerHTML = view === 'ikea' ? `${products()}<li class="furniture-more">${source()}</li>` : screens + own3; return; }
  list.innerHTML = screens + own3
    + (!items.length ? '' : `<li class="furniture-more"><details${WandFurnitureUI._ikea ? ' open' : ''}><summary>Masse von IKEA-Möbeln übernehmen</summary><ul class="ikea-list">${products()}</ul>
      ${source()}</details></li>`);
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
  /** It is on the wall: the page closes and says so. */
  const placed = z => {
    const at = `„${z.label}“ ${WandFurniture.MODELS[z.furniture.model].hang ? 'hängt' : 'steht'} an der Wand.`;
    WandFurnitureUI.close();
    if (_fuHome()) WandImagePool.showUndoToast(at, () => undo(), 6000); else showRuleToast(`${at} Grösse, Platz und Farbe sind links anpassbar.`);
  };
  if (_fuHome()) {
    const box = document.createElement('div');
    box.id = 'furniture-kinds';
    document.querySelector('#furniture-overlay .dialog-filters').before(box);
    box.addEventListener('click', e => {
      const add = e.target.closest('[data-kind-add]'), part = e.target.closest('[data-furniture-view]');
      if (add) { const z = WandFurnitureUI.add(null, add.dataset.kindAdd, null, WandFurnitureUI._colour[add.dataset.kindAdd]); if (z) placed(z); }
      else if (part) WandFurnitureUI.show(part.dataset.furnitureView, part.dataset.kind);
      else if (e.target.closest('#btn-furniture-room')) { WandFurnitureUI.close(); WandRoomPage.enter('ein'); }      // what is built in is not furniture: the way to where it is
    });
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
    if (z) placed(z);
  });
})();
