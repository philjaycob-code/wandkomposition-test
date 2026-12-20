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
// TVs have no products, only the usual screen sizes; they and wall shelves
// hang at a usual height instead of standing on the floor.
// ============================================================

window.WandFurnitureUI = window.WandFurnitureUI || {};

WandFurnitureUI.items = function () {
  return (window.WandIkeaFurniture && Array.isArray(WandIkeaFurniture.items)) ? WandIkeaFurniture.items : [];
};

WandFurnitureUI._category = null;
WandFurnitureUI._colour = {};      // chosen colour of the bare form, per category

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
  if (!(window.Wand3D && Wand3D.active)) setEditMode('zones');
  _commitZones();
  return z;
};

WandFurnitureUI._render = function () {
  const tabs = document.getElementById('furniture-tabs'), list = document.getElementById('furniture-list');
  if (!tabs || !list) return;
  const cat = WandFurnitureUI._category || WandFurniture.MODEL_IDS[0];
  tabs.innerHTML = WandFurniture.MODEL_IDS.map(id =>
    `<button type="button" role="tab" class="furniture-tab" data-model="${id}" aria-selected="${id === cat}">${escHtml(WandFurniture.MODELS[id].label)}</button>`).join('');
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
        <div class="ikea-meta">${sub}</div>
        <div class="ikea-meta ikea-art">${meta}${link}</div>
      </div>
      <button type="button" class="btn btn-small btn-primary" data-action="add">Auf die Wand</button>
    </li>`;
  const screens = cat !== 'tv' ? '' : WandFurniture.TV_INCHES.map(i => {
    const s = WandFurniture.tvSize(i);
    return card(`${i} Zoll <span class="ikea-colour">Bildformat 16:9</span>`, `Bilddiagonale ${Math.round(i * 2.54)} cm, mit schmalem Rand. Dein Gerät kann etwa 1 cm abweichen.`,
      `Breite ${_fuNum(s.widthCm)} · Tiefe ${_fuNum(def.d)} · Höhe ${_fuNum(s.heightCm)} cm`, pic(s.widthCm, s.heightCm, null, def.color), `data-model="tv" data-inch="${i}"`, '');
  }).join('');
  // One card per model (style). Every size is a start, not a choice to make here.
  const free = 'Breite, Höhe und Tiefe stellst du danach frei ein.';
  const own3 = (WandFurniture.DESIGNS[cat] || [[null, screens ? 'Eigene Grösse' : '']]).map(([id, name]) => card(
      `${escHtml(def.label)} <span class="ikea-colour">${escHtml(name)}</span>`, free,
      `Startet mit ${_fuNum(def.w)} × ${_fuNum(def.h)} cm, ${_fuNum(def.d)} cm tief`, pic(def.w, def.h, { design: id, ...(cat === 'wandregal' && id === 'versetzt' ? { boards: 3 } : {}) }, own),
      `data-model="${cat}"${id ? ` data-design="${id}"` : ''}`, '')).join('');
  const colours = WandFurnitureUI.colourButtons(cat, own);
  list.innerHTML = (colours ? `<li class="furniture-palette">${colours}</li>` : '') + screens + own3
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

function _fuNote(cat) {
  document.getElementById('furniture-note').textContent =
    `${cat === 'tv' ? 'Masse aus der Bilddiagonale berechnet, die Mitte hängt auf 105 cm (Augenhöhe im Sitzen). ' : cat === 'bilderleiste' ? 'Bilder stehen auf der Oberkante, ein Rand davor zählt nicht mit. Zieh ein Bild an die Leiste, es rastet ein und braucht kein eigenes Bohrloch. ' : ''}Plan und 3D zeigen einen einfachen Stellvertreter, kein bestimmtes Produkt. Grösse, Platz, Farbe und Ausführung änderst du jederzeit am Möbel selbst.`;
}

WandFurnitureUI.close = function () {
  const ov = document.getElementById('furniture-overlay');
  if (ov) ov.style.display = 'none';
};

(function initFurnitureUI() {
  const btn = document.getElementById('btn-furniture-library');
  if (!btn) return;
  btn.addEventListener('click', WandFurnitureUI.open);
  document.getElementById('btn-furniture-close').addEventListener('click', WandFurnitureUI.close);
  document.getElementById('furniture-tabs').addEventListener('click', e => {
    const t = e.target.closest('[data-model]');
    if (!t) return;
    WandFurnitureUI._category = t.dataset.model;
    WandFurnitureUI._render();
    document.querySelector(`#furniture-tabs [data-model="${t.dataset.model}"]`)?.focus();
  });
  document.getElementById('furniture-list').addEventListener('toggle', e => { WandFurnitureUI._ikea = e.target.open; }, true);
  document.getElementById('furniture-list').addEventListener('click', e => {
    const li = e.target.closest('.furniture-item'), c = e.target.closest('[data-colour]');
    if (c) {
      WandFurnitureUI._colour[WandFurnitureUI._category || WandFurniture.MODEL_IDS[0]] = c.dataset.colour;
      WandFurnitureUI._render();
      document.querySelector(`#furniture-list [data-colour="${c.dataset.colour}"]`)?.focus();
      return;
    }
    if (!li || !e.target.closest('[data-action="add"]')) return;
    const z = WandFurnitureUI.add(li.dataset.itemId || null, li.dataset.model || null, Number(li.dataset.inch) || null,
      WandFurnitureUI._colour[li.dataset.model], li.dataset.design);
    if (!z) return;
    WandFurnitureUI.close();
    showRuleToast(`„${z.label}“ ${WandFurniture.MODELS[z.furniture.model].hang ? 'hängt' : 'steht'} an der Wand. Grösse, Platz und Farbe sind links anpassbar.`);
  });
})();
