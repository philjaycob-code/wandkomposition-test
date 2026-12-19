// ============================================================
// WANDKOMPOSITION — Furniture library dialog
// ============================================================
// Model in furniture.js, IKEA data in ikea-furniture.js (at most four
// designs per category, read from IKEA's product pages). Picking one puts
// a furniture ZONE on the wall with the product's real width and height,
// standing on the floor; depth, colour and form go into zone.furniture for
// the 3D view. Every size stays editable afterwards (Sperrzonen panel, or
// drag in Sperrzonen mode) — the library is a starting point, not a lock.
// Each category also offers "Eigene Masse": the bare form with defaults.
// ============================================================

window.WandFurnitureUI = window.WandFurnitureUI || {};

WandFurnitureUI.items = function () {
  return (window.WandIkeaFurniture && Array.isArray(WandIkeaFurniture.items)) ? WandIkeaFurniture.items : [];
};

WandFurnitureUI._category = null;

function _fuNum(v) { return Number.isInteger(v) ? String(v) : String(v).replace('.', ','); }

/** Put a library item (or a bare model) on the wall as a furniture zone. */
WandFurnitureUI.add = function (itemId, model) {
  const it = itemId ? WandFurnitureUI.items().find(x => x.id === itemId) : null;
  if (itemId && !it) return null;
  const spec = it
    ? { model: it.model, label: `${it.series} ${WandFurniture.MODELS[it.model].label}`.trim(),
        widthCm: it.width, heightCm: it.height, depthCm: it.depth, colorHex: it.colourHex, params: it.params,
        catalog: { source: 'ikea', article: it.article, series: it.series, name: it.name, url: it.url,
                   retrieved: WandIkeaFurniture.retrieved } }
    : { model };
  const z = WandFurniture.createZone(spec, state.wall);
  if (!z) return null;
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
  const items = WandFurnitureUI.items().filter(x => x.model === cat).slice(0, 4);
  const card = (title, sub, meta, swatch, attrs, link) => `<li class="ikea-item furniture-item" ${attrs}>
      <span class="ikea-swatch" style="background:${escHtml(swatch)}" aria-hidden="true"></span>
      <div class="ikea-body">
        <div class="ikea-name">${title}</div>
        <div class="ikea-meta">${sub}</div>
        <div class="ikea-meta ikea-art">${meta}${link}</div>
      </div>
      <button type="button" class="btn btn-small btn-primary" data-action="add">Auf die Wand</button>
    </li>`;
  list.innerHTML = items.map(it => card(
      `${escHtml(it.series)} <span class="ikea-colour">${escHtml(it.colour || '')}</span>`,
      `${escHtml(it.name)}`,
      `Breite ${_fuNum(it.width)} · Tiefe ${_fuNum(it.depth)} · Höhe ${_fuNum(it.height)} cm · ${it.note ? escHtml(it.note) + ' · ' : ''}Art.-Nr. ${escHtml(it.article)} · `,
      it.colourHex || def.color, `data-item-id="${escHtml(it.id)}"`,
      `<a href="${escHtml(it.url)}" target="_blank" rel="noopener noreferrer">IKEA-Produktseite ${WandIcons.svg('external', 12)}</a>`)).join('')
    + card(`${escHtml(def.label)} <span class="ikea-colour">Eigene Masse</span>`,
      'Ohne Vorlage: Form mit Standardmassen, alles frei anpassbar.',
      `Breite ${_fuNum(def.w)} · Tiefe ${_fuNum(def.d)} · Höhe ${_fuNum(def.h)} cm`, def.color, `data-model="${cat}"`, '');
};

WandFurnitureUI.open = function () {
  const ov = document.getElementById('furniture-overlay');
  if (!ov) return;
  const date = (window.WandIkeaFurniture && WandIkeaFurniture.retrieved || '').split('-').reverse().join('.');
  document.getElementById('furniture-note').textContent =
    `Masse von den IKEA-Produktseiten${date ? `, Stand ${date}` : ''}. Die 3D-Form ist ein einfacher Stellvertreter aus Grundkörpern, kein Abbild des Produkts. ` +
    `Nach dem Hinzufügen lassen sich Breite, Höhe, Tiefe und Form links unter „Sperrzonen“ ändern. Diese App steht in keiner Verbindung zu IKEA.`;
  WandFurnitureUI._render();
  ov.style.display = 'flex';
};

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
  document.getElementById('furniture-list').addEventListener('click', e => {
    const li = e.target.closest('.furniture-item');
    if (!li || !e.target.closest('[data-action="add"]')) return;
    const z = WandFurnitureUI.add(li.dataset.itemId || null, li.dataset.model || null);
    if (!z) return;
    WandFurnitureUI.close();
    showRuleToast(`„${z.label}“ steht an der Wand. Breite, Höhe, Tiefe und Form sind links unter „Sperrzonen“ anpassbar.`);
  });
})();
