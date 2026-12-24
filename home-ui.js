window.WandHome = window.WandHome || {};
WandHome.on = () => document.documentElement.dataset.app === 'home';
WandHome._settings = false;   // the user opened "Alle Einstellungen"
WandHome._wall = false;       // the size of the wall is being changed
WandHome.view = function () {
const zone = window.getEditMode && getEditMode() === 'zones';
if (window.WandSelect && WandSelect.on) return WandSelect._view || 'start';
if (zone || (state.selectedFrameIds && state.selectedFrameIds.size) || state.selectedFrameId) return 'picture';
return WandHome._settings ? 'settings' : 'start';
};
WandHome.wallFill = function (d) {
const c = WandHome.on() && (d || state).wall && (d || state).wall.color;
return /^#[0-9a-fA-F]{6}$/.test(c || '') ? c : '#fdfbf5';
};
WandHome._figures = false;
WandHome.calm = function (f) {
if (!WandHome.on() || (WandHome._figures && !(window.WandList && WandList.on()))) return false;
return !(f && state.selectedFrameIds.has(f.id));
};
WandHome.roomSvg = function (map) {
const order = ['niche', 'outlet', 'switch', 'window', 'door', 'furniture'];          // a niche is part of the wall: behind everything
return WandZones.list(state).filter(z => order.includes(z.kind)).sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))
.map(z => (z.kind === 'niche' ? WandShape.nicheSvg(...map(z)) : WandFurniture.frontSvg(z, ...map(z)))).join('');
};
WandHome.question = function () {
const ART = { sofa: 'das Sofa', sideboard: 'das Sideboard', kommode: 'die Kommode', esstisch: 'den Esstisch',
schreibtisch: 'den Schreibtisch', bett: 'das Bett', 'tv-bank': 'die TV-Bank', sessel: 'den Sessel', wandregal: 'das Wandregal', bilderleiste: 'die Bilderleiste' };
if (WandZones.list(state).some(x => x.kind === 'furniture' && x.furniture && x.furniture.model === 'tv')) return ['neben', 'den Fernseher'];
const z = WandZones.list(state).filter(x => x.kind === 'furniture' && x.furniture && ART[x.furniture.model])
.sort((a, b) => b.width - a.width)[0];
return z ? [z.furniture.model === 'bilderleiste' ? 'auf' : 'über', ART[z.furniture.model]] : ['an', 'die Wand'];
};
WandHome.fieldError = function (input, text, box) {
const home = input.closest(box), old = home.parentElement.querySelector('.field-error');
if (text || (old && old.dataset.for === input.id)) old?.remove();
for (const i of home.querySelectorAll('[aria-invalid]')) if (text || i === input) { i.removeAttribute('aria-invalid'); i.removeAttribute('aria-describedby'); }
if (!text) return;
const p = document.createElement('p');
p.className = 'field-error'; p.id = 'field-error'; p.dataset.for = input.id; p.setAttribute('role', 'alert'); p.textContent = text;
home.after(p);
input.setAttribute('aria-invalid', 'true'); input.setAttribute('aria-describedby', 'field-error');
input.addEventListener('input', () => WandHome.fieldError(input, null, box), { once: true });
};
function _whWall() {
const v = cm => String(Number(WandUnits.formatValue(cm, WandUnits.isImperial() ? 2 : 1))), unit = WandUnits.unitLabel(), w = state.wall;
if (!WandHome._wall) return `<div class="home-wall"><span>Deine Wand <span>${v(w.width)} × ${v(w.height)} ${unit}</span>${window.WandStuds ? WandStuds.wallWord() : ''}</span><button type="button" class="home-link" data-home="wall" aria-label="Grösse deiner Wand ändern">Ändern</button></div>`;
const field = (id, label, cm) => `<label>${label} (${unit})<input type="number" step="0.1" id="${id}" value="${v(cm)}"></label>`;
return `<form class="home-wall is-open" id="home-wall-form" novalidate>${field('home-wall-width', 'Breite', w.width)}${field('home-wall-height', 'Höhe', w.height)}${window.WandStuds ? WandStuds.formHtml() : ''}<button type="submit" class="btn btn-primary">Übernehmen</button></form>`;
}
function _whSizes() {
const n = WandHang.open().length;
if (!n) return '';
const long = Math.max(...WandHang.open().map(f => Math.max(f.width, f.height)));
return `<form class="home-sizes" id="home-sizes" novalidate><h3>${n === 1 ? 'Wie gross ist dein Bild?' : `Wie gross sind deine ${n} Bilder?`}</h3>
      <p id="home-sizes-how">Angenommen sind ${WandUnits.formatLength(long, 0)} für die längere Seite, mit Rahmen. ${n === 1 ? 'Miss nach, bevor du bohrst.' : 'Sind sie verschieden gross, tippe sie einzeln an.'}</p>
      <div class="home-sizes-row"><label class="nail-field"><input type="number" step="0.1" id="home-size-all" aria-label="Längere Seite" aria-describedby="home-sizes-how" value="${WandUnits.formatValue(long, 0)}"><span>${WandUnits.fieldUnit()}</span></label><button type="submit" class="btn btn-primary">${n === 1 ? 'Übernehmen' : 'Für alle'}</button></div></form>`;
}
function _whStart() {
if (WandHome.small()) return `${_whWall()}
    ${window.WandStuds && !WandHome._wall ? WandStuds.cardsHtml() : ''}
    ${WandTour.running() ? '' : `<button type="button" class="home-try" data-home="tour">Kurz ausprobieren<span>${state.frames.length ? 'Drei Handgriffe an deiner Wand' : 'Drei Handgriffe, mit drei Bildern zum Üben'}</span></button>`}
    ${_whMenuRows()}
    <div class="home-links"><button type="button" class="home-link" data-home="settings">Alle Einstellungen</button></div>`;
const [word, what] = WandHome.question();
const free = window.WandPlan && WandPlan.isFree();
return `<h2 class="home-question">Was kommt <i>${word}</i> ${what}?</h2>
    ${_whWall()}
    ${_whSizes()}
    ${window.WandStuds && !WandHome._wall ? WandStuds.cardsHtml() : ''}
    ${free ? `<button type="button" class="home-card is-red" data-home="motifs"><b>Motive</b><span>${WandMotifs.list().length} Werke <br>aus Museen</span>`
: '<button type="button" class="home-card is-red" id="btn-home-upload" data-home="upload"><b>Deine Fotos</b><span>Auswählen, <br>sofort <br>an der Wand</span>'}
      <span class="home-pics" aria-hidden="true">${['redon-strauss', 'hokusai-welle', 'vangogh-iris'].map(id => `<img src="motifs/thumb/${id}.jpg" alt="">`).join('')}</span></button>
    <div class="home-pair">
      <button type="button" class="home-card is-blue" data-home="templates"><b>Vorlagen</b><span>3 bis ${free ? 9 : 15} Bilder</span>
        <svg viewBox="0 0 110 92" aria-hidden="true"><path d="M4 20h26v36H4zM38 4h34v52H38zM80 20h26v36H80zM14 64h40v26H14zM62 64h40v26H62z"/></svg></button>
      <button type="button" class="home-card is-yellow" data-home="furniture"><b>Möbel</b><span>Echte Masse</span>
        <svg viewBox="0 0 220 80" aria-hidden="true"><path d="M23 0h174a9 9 0 0 1 9 9v13h6a8 8 0 0 1 8 8v30a8 8 0 0 1-8 8h-6v12h-5V70H19v10h-5V68H8a8 8 0 0 1-8-8V30a8 8 0 0 1 8-8h6V9a9 9 0 0 1 9-9z"/></svg></button>
    </div>
    ${free ? `<div class="home-own"><b>Deine Fotos</b><p>Auswählen, sofort an der Wand.</p>
      <button type="button" class="btn btn-secondary" id="btn-home-upload" data-home="upload">Bilder wählen</button></div>`
: `<div class="home-own"><b>Werke aus Museen</b><p>Monet, Hokusai, van Gogh</p>
      <button type="button" class="btn btn-secondary" data-home="motifs">Ansehen</button></div>`}
    ${window.WandInsight ? WandInsight.card() : ''}
    ${WandTour.running() ? '' : `<button type="button" class="home-try" data-home="tour">Kurz ausprobieren<span>${state.frames.length ? 'Drei Handgriffe an deiner Wand' : 'Drei Handgriffe, mit drei Bildern zum Üben'}</span></button>`}
    <div class="home-links"><button type="button" class="home-link" data-home="settings">Alle Einstellungen</button></div>`;
}
function _whAsk() {
const open = WandHome.small() ? `${_whSizes()}${window.WandInsight ? WandInsight.card() : ''}` : '';
return open && `<h2 class="visually-hidden">Offene Fragen</h2>${open}`;
}
WandHome._sheet = null;       // 'frames' | 'pictures' | 'menu' while a sheet is open
WandHome._big = false;        // the sheet pulled up
WandHome.phone = () => matchMedia('(max-width: 760px)').matches;          // upright
WandHome.small = () => matchMedia('(max-width: 760px), (max-height: 500px) and (orientation: landscape) and (pointer: coarse)').matches;
WandHome.SIZES = [[13, 18], [21, 30], [30, 40], [40, 50], [50, 70], [70, 100], [21, 29.7, 'A4']];
WandHome.addFrame = function (w, h) {
if (!WandPlan.allowFrames(1)) return null;
const at = WandHang.spot(w, h);
if (!at) { WandImagePool._toast('An der Wand ist kein Platz mehr für diesen Rahmen.'); return null; }
if (window.setEditMode && getEditMode() === 'zones') setEditMode('frames');
const f = createFrame({ name: `Rahmen ${state.frames.length + 1}`, x: at.x, y: at.y, width: w, height: h,
orientation: w > h ? 'landscape' : 'portrait', shape: w === h ? 'square' : 'rectangle', mountOffset: Math.min(10, Math.round(h / 4)) });
state.frames.push(f);
applyAndCommit([f.id]);
saveToHistory();
refreshUI();
WandImagePool.showUndoToast(`Rahmen ${WandUnits.formatDimensions(w, h)} ist an der Wand.`, () => undo(), 6000);
return f;
};
WandHome._emptyChosen = function () {
const ids = state.selectedFrameIds && state.selectedFrameIds.size ? [...state.selectedFrameIds] : state.selectedFrameId ? [state.selectedFrameId] : [];
const f = ids.length === 1 ? state.frames.find(fr => fr.id === ids[0]) : null;
return f && !frameHasImage(f) ? f : null;
};
WandHome.fillTarget = function () {
if (!WandHome.on()) return null;
const f = WandHome._emptyChosen() || (WandHome._sheet === 'pictures' && WandHome._fillFor ? state.frames.find(fr => fr.id === WandHome._fillFor) : null);
return f && !frameHasImage(f) ? f : null;
};
WandHome.fill = function (assetId) {
const f = WandHome.fillTarget();
const card = document.querySelector(`.image-asset-card[data-asset-id="${CSS.escape(assetId)}"] .image-asset-thumb`) || document.querySelector(`.image-asset-card[data-asset-id="${CSS.escape(assetId)}"]`);
const from = card && card.checkVisibility() ? card.getBoundingClientRect() : null, img = card && card.querySelector('img');
if (!f || !WandImagePool.applyAssetToFrame(assetId, f.id)) return false;
WandHome._fillFor = null;
WandImagePool.clearSelection();
if (WandHome._sheet === 'pictures') WandHome.tool(null);
selectFrame(f.id);
refreshUI();
WandHome._flyIn(from, img ? img.currentSrc || img.src : null, f.id);
WandImagePool.showUndoToast(`Das Bild ist jetzt in „${f.name}“.`, () => undo(), 6000);
return true;
};
WandHome._flyIn = function (from, src, frameId) {
document.getElementById('home-fly')?.remove();
const g = document.querySelector(`#wall-svg [data-frame-id="${CSS.escape(frameId)}"]`);
if (!from || !g || !window.WandFeel || WandFeel.reduced()) return null;
const to = g.getBoundingClientRect();
const el = document.createElement(src ? 'img' : 'div');
el.id = 'home-fly'; el.className = 'home-fly'; el.setAttribute('aria-hidden', 'true');
if (src) { el.src = src; el.alt = ''; }
Object.assign(el.style, { left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px`, height: `${to.height}px` });
document.body.append(el);
const sx = from.width / Math.max(1, to.width), sy = from.height / Math.max(1, to.height);
const a = el.animate([{ transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${sx}, ${sy})`, opacity: 1 }, { transform: 'none', opacity: 0.2 }],
{ duration: 300, easing: getComputedStyle(document.documentElement).getPropertyValue('--feel-spring').trim() || 'cubic-bezier(.2, 1.2, .3, 1)' });
const stop = () => { el.remove(); for (const t of ['pointerdown', 'keydown', 'wheel']) removeEventListener(t, stop, true); };
for (const t of ['pointerdown', 'keydown', 'wheel']) addEventListener(t, stop, true);
a.addEventListener('finish', stop); a.addEventListener('cancel', stop);
return el;
};
WandHome._fillNote = function () {
const sheet = WandHome._sheet === 'pictures' && document.getElementById('hs-pool'), pool = document.getElementById('image-strip');
const before = sheet || (pool && pool.closest('#home-pool-panel') ? pool : null);
let note = document.getElementById('hs-fill');
const f = WandHome.on() ? WandHome.fillTarget() : null;
if (!f || !before) { note?.remove(); return; }
if (!note) { note = document.createElement('p'); note.id = 'hs-fill'; note.className = 'pool-fill'; }
if (note.nextElementSibling !== before) before.before(note);
const text = `Bild antippen, es kommt in „${f.name}“.`;
if (note.textContent !== text) note.textContent = text;
};
function _whSheet(kind) {
if (kind === 'frames') {
const own = WandHome._ownSize;
return `<p class="hs-label" id="hs-sizes-label">Grösse antippen, der Rahmen kommt an die Wand</p>
      <div class="hs-sizes" role="group" aria-labelledby="hs-sizes-label">${WandHome.SIZES.map(([w, h, name]) =>
`<button type="button" class="hs-size" data-home="size:${w}x${h}" aria-label="${escHtml(`${name ? name + ', ' : ''}${WandUnits.formatDimensions(w, h)}`)}">${name || `${w}×${h}`}</button>`).join('')}
        <button type="button" class="hs-size" data-home="own-size" aria-expanded="${own ? 'true' : 'false'}">Eigene</button></div>
      ${own ? `<form class="hs-own" id="hs-own" novalidate><label>Breite (${WandUnits.fieldUnit()})<input type="number" step="0.1" inputmode="decimal" id="hs-own-w" placeholder="z. B. 45"></label>
        <label>Höhe (${WandUnits.fieldUnit()})<input type="number" step="0.1" inputmode="decimal" id="hs-own-h" placeholder="z. B. 60"></label><button type="submit" class="btn btn-primary">Platzieren</button></form>` : ''}
      <p class="hs-note">Mehrere Grössen nacheinander tippen, alle kommen an die Wand. Bilder kommen später hinein.</p>`;
}
if (kind === 'pictures') {
const free = window.WandPlan && WandPlan.isFree();
return `<div class="hs-acts"><button type="button" class="btn btn-secondary" data-home="motifs">Werke aus Museen</button>
      <button type="button" class="btn btn-primary" id="btn-home-upload" data-home="upload">${free ? 'Eigene Fotos' : '+ Fotos'}</button></div><div class="hs-pool" id="hs-pool"></div>`;
}
return `<div class="hs-menu" id="hs-menu"></div>`;
}
const _WH_TITLE = { frames: 'Rahmen', pictures: 'Deine Bilder', menu: 'Mehr' };
WandHome.tool = function (kind) {
if (kind === 'templates') { WandHome.tool(null); WandTemplatesUI.open(); return; }
if (kind === 'furniture') { WandHome.tool(null); WandFurnitureUI.open(); return; }
const sheet = document.getElementById('home-sheet');
if (!sheet) return;
const empty = WandHome._emptyChosen();
if (kind !== 'pictures') WandHome._fillFor = null;
else if (empty) WandHome._fillFor = empty.id;
if (kind && (state.selectedFrameIds.size || state.selectedFrameId)) selectFrame(null);
if (kind && WandHome._settings) WandHome._settings = false;
const pool = document.getElementById('image-strip'), start = document.getElementById('home-start');
if (WandHome._sheet === 'pictures' && kind !== 'pictures') document.getElementById('home-pool-panel').append(pool);
if (WandHome._sheet === 'menu' && kind !== 'menu') { document.querySelector('.app-body').insertBefore(start, document.querySelector('.panel-left')); start.removeAttribute('role'); }
const was = WandHome._sheet;
WandHome._sheet = kind || null;
WandHome._ownSize = false;
if (!kind) WandHome._big = false;
if (kind && kind !== was) {
sheet.querySelector('.home-sheet-title').textContent = _WH_TITLE[kind];
const body = sheet.querySelector('.home-sheet-body');
body.innerHTML = _whSheet(kind); body.scrollTop = 0;
if (kind === 'pictures') { document.getElementById('hs-pool').append(pool); if (!state.ui.imageStripExpanded) WandImagePool.toggleStrip(true); }
WandHome._fillNote();
if (kind === 'menu') { document.getElementById('hs-menu').append(start); start.setAttribute('role', 'region'); }      // a complementary landmark may not stand inside the sheet
}
WandHome.update();
if (kind && kind !== was && window.WandFeel) WandFeel.rise(sheet);
if (kind) sheet.querySelector('.home-sheet-done').focus({ preventScroll: true });
else if (was) document.querySelector(was === 'menu' ? '#btn-header-more' : `[data-home="tool:${was}"]`)?.focus({ preventScroll: true });
};
WandHome.ideaName = function (v, i) {
const plain = n => !n || /^(Deine Wand|Variante \d+|Idee \d+|Aktuelles Layout)$/.test(n);
return `Idee ${String.fromCharCode(65 + i)}${plain(v && v.name) ? '' : ` · ${v.name}`}`;
};
function _whIdeaPick() {
const list = WandVariants.list(state), now = state.activeVariantId;
const items = list.length ? list : [{ id: '', name: 'Deine Wand' }];
return items.map((v, i) => `<option value="${escHtml(v.id)}"${!v.id || v.id === now ? ' selected' : ''}>${escHtml(WandHome.ideaName(v, i))}</option>`).join('')
+ '<option value="+new">Neue Idee</option>' + (list.length > 1 ? '<option value="+compare">Ideen vergleichen</option>' : '');
}
function _whMenuRows() {
const row = (act, title, sub, extra = '') => `<button type="button" class="home-row" data-home="${act}"${extra}><b>${title}</b>${sub ? `<span>${sub}</span>` : ''}</button>`;
const redo = document.getElementById('btn-redo');
return `<div class="home-rows">
    ${row('hang', 'Jetzt aufhängen', 'Schritt für Schritt an der Wand', ' data-insight="hang-entry"')}
    ${row('click:btn-project-manager', 'Projekte', 'Öffnen, neu anlegen')}
    ${row('click:btn-project-save', 'Speichern', '')}
    ${row('click:btn-redo', 'Wiederholen', '', redo && redo.disabled ? ' disabled' : '')}
    ${row('figures', WandHome._figures ? 'Masse ausblenden' : 'Masse anzeigen', 'Abstände und Bohrpunkte auf der Wand')}
    ${row('click:btn-load-example', 'Beispiel laden', '')}
    ${row('click:btn-clear', 'Alles löschen', 'Bilder, Regeln und Hilfslinien', ' data-danger')}</div>`;
}
function _whIdeas() {
const list = WandVariants.list(state);
const items = list.length ? list : [{ id: '', name: 'Deine Wand', layout: null }];
const photos = items.map((v, i) => {
const open = !v.id || v.id === state.activeVariantId;
return `<button type="button" class="home-idea" data-variant-id="${escHtml(v.id)}"${open ? ' aria-current="true"' : ''} aria-label="${escHtml(`Idee ${String.fromCharCode(65 + i)}, ${v.name}${open ? ', ist offen' : ', öffnen'}`)}">
      ${variantLookSvg(WandVariants.layoutOf(state, v), `idea-${i}`)}<span><b>${String.fromCharCode(65 + i)}</b> ${escHtml(v.name)}</span></button>`;
}).join('');
return `<div class="home-photos">${photos}<button type="button" class="home-idea is-new" id="btn-home-idea" data-home="idea">${WandIcons.svg('idea', 22)}Neue Idee</button></div>
    ${list.length > 1 ? `<button type="button" class="btn btn-small btn-secondary" data-home="compare">${WandIcons.svg('compare', 16)} Vergleichen</button>` : ''}`;
}
WandHome.poolHeader = function () {
const n = state.ui.selectedAssetIds ? state.ui.selectedAssetIds.size : 0, min = state.ui.imageStripRatingMin || 0;
if (![0, 4, 5].includes(min)) state.ui.imageStripRatingMin = 0;                       // "ab 3, 2, 1" are no chips: back to all
const now = state.ui.imageStripFilter === 'unused' ? 'unused' : String(min >= 5 ? 5 : min >= 4 ? 4 : 0), all = (state.imageAssets || []).length;
const stars = n => `<span class="pool-stars" aria-hidden="true">${WandIcons.svg('star', 12).repeat(n)}</span>`;      // drawn stars, no symbol characters
const chip = (v, text, name) => `<button type="button" class="pool-chip" data-pool-filter="${v}" aria-pressed="${v === now}"${name ? ` aria-label="${name}"` : ''}>${text}</button>`;
return `<button id="image-strip-upload-btn" class="home-idea is-new" type="button" title="Fotos von deinem Gerät">+ Fotos</button>
    <span class="image-strip-spacer"></span>
    ${n ? '<button id="image-strip-delete-btn" class="btn btn-small btn-danger" type="button"></button>' : ''}
    ${all ? `<div class="pool-chips" role="group" aria-label="Bilder filtern">${chip('0', `Alle ${all}`)}${chip('5', stars(5), '5 Sterne')}${chip('4', stars(4) + '<span aria-hidden="true">+</span>', 'ab 4 Sternen')}${chip('unused', 'Noch nicht platziert')}</div>` : ''}`;
};
WandHome.fitArea = function () {
const root = document.documentElement, area = document.querySelector('.canvas-area'), wrap = document.getElementById('svg-wrapper');
if (document.body.dataset.full) return;                      // on the whole screen the area is the screen: keep the value for after
if (!WandHome.phone() || !area || !wrap || !wrap.clientWidth) { root.style.removeProperty('--home-wall-area'); return; }
const box = (window.WandRoomUI && WandRoomUI.fitBox()) || { width: state.wall.width, height: state.wall.height };
const chrome = area.getBoundingClientRect().height - wrap.clientHeight;          // toolbar, rulers
const px = `${Math.ceil(chrome + 32 + (wrap.clientWidth - 28) * box.height / box.width + 64)}px`;     // computeFitView's edges; below: the size and "Gross"
if (root.style.getPropertyValue('--home-wall-area') !== px) root.style.setProperty('--home-wall-area', px);
};
WandHome.update = function () {
WandHome.fitArea();
WandHome._fillNote();
if (window.WandReady) WandReady.check();                     // H7: every picture measured, once per plan
if (!WandHome.on() || !document.getElementById('home-start')) return;
document.body.dataset.homeView = WandHome.view();
document.body.dataset.homeFigures = WandHome._figures ? 'on' : 'off';
document.body.dataset.homePool = state.ui && state.ui.imageStripExpanded ? 'open' : 'closed';
document.body.dataset.homeSheet = WandHome._sheet || 'none';
document.body.dataset.homeSheetSize = WandHome._big ? 'large' : 'medium';
const pick = document.getElementById('home-idea-pick');
if (pick) {
const opts = _whIdeaPick();
if (pick._html !== opts) pick.innerHTML = pick._html = opts;
const v = WandVariants.list(state).find(x => x.id === state.activeVariantId);
pick.title = v ? v.name : 'Deine Wand';
}
const grab = document.querySelector('.home-sheet-grab');
if (grab) grab.setAttribute('aria-label', WandHome._big ? 'Blatt kleiner' : 'Blatt grösser');
if (WandHome._sheet === 'frames') {
const own = document.querySelector('[data-home="own-size"]');
if (own && own.getAttribute('aria-expanded') !== String(!!WandHome._ownSize)) document.querySelector('#home-sheet .home-sheet-body').innerHTML = _whSheet('frames');
}
const pool = document.body.dataset.homePool === 'open', n = (state.imageAssets || []).length;
for (const [id, on] of [['home-tab-ideas', !pool], ['home-tab-pool', pool]]) {
const t = document.getElementById(id);
t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1;
}
document.getElementById('home-tab-pool').textContent = n ? `Deine Bilder (${n})` : 'Deine Bilder';
for (const [id, html] of [['home-start', _whStart()], ['home-ideas-panel', _whIdeas()], ['home-ask', _whAsk()]]) {
const el = document.getElementById(id);
if (!el || el._html === html) continue;          // keep focus and scroll when nothing changed
const focus = el.contains(document.activeElement) && document.activeElement.dataset.home;
el.innerHTML = el._html = html;
if (focus) el.querySelector(`[data-home="${focus}"]`)?.focus({ preventScroll: true });
}
const fig = document.getElementById('btn-home-figures');
if (fig) fig.textContent = WandHome._figures ? 'Masse ausblenden' : 'Masse anzeigen';
if (window.WandCard) WandCard.update();
if (window.WandList && document.getElementById('home-list')) WandList.update();
WandTour.check();
};
WandHome.act = function (what) {
if (what.startsWith('tool:')) WandHome.tool(WandHome._sheet === what.slice(5) ? null : what.slice(5));
else if (what === 'sheet-close') WandHome.tool(null);
else if (what === 'sheet-size') { WandHome._big = !WandHome._big; WandHome.update(); }
else if (what.startsWith('size:')) { const [w, h] = what.slice(5).split('x').map(Number); WandHome.addFrame(w, h); }
else if (what === 'own-size') { WandHome._ownSize = !WandHome._ownSize; WandHome.update(); document.getElementById('hs-own-w')?.focus(); }
else if (what.startsWith('click:')) { const id = what.slice(6); if (WandHome._sheet === 'menu' && id !== 'btn-redo') WandHome.tool(null); document.getElementById(id)?.click(); }
else if (what === 'motifs') WandMotifs.open();
else if (what === 'templates') WandTemplatesUI.open();
else if (what === 'furniture') WandFurnitureUI.open();
else if (what === 'upload') WandImagePool.openFilePicker();
else if (what === 'compare') { openVariantCompare(); setVariantCompareView('side'); }
else if (what === 'idea') createVariant();
else if (what === 'tour') WandTour.start();
else if (what === 'hang') { if (WandHome._sheet) WandHome.tool(null); WandHangMode.enter(null); }
else if (what === 'wall') { WandHome._wall = true; WandHome.update(); document.getElementById('home-wall-width').select(); }
else if (what === 'figures') {
if (WandHome._sheet === 'menu') WandHome.tool(null);
WandHome._figures = !WandHome._figures;
if (window.WandList && WandList.on() && (state.selectedFrameIds.size || state.selectedFrameId)) selectFrame(null);      // the list first, then a picture
WandHome.update(); render();
}
else if (what === 'pool' && WandHome.small()) WandHome.tool('pictures');           // the pool is the "Bilder" sheet
else if (what === 'pool' || what === 'ideas') { WandImagePool.toggleStrip(what === 'pool'); WandHome.update(); }
else if (what === 'settings' || what === 'start') {
if (WandHome._sheet) WandHome.tool(null);
WandHome._settings = what === 'settings';
if (window.setEditMode && getEditMode() === 'zones') setEditMode('frames');
if (state.selectedFrameIds.size || state.selectedFrameId) selectFrame(null);
WandHome.update();
document.querySelector(what === 'settings' ? '#btn-home-back' : '[data-home="settings"]')?.focus({ preventScroll: true });
}
};
(function initHome() {
if (!WandHome.on()) return;
document.getElementById('edit-mode-toggle')?.remove();      // no "Bilder / Möbel": a tap on the thing is enough (zones-ui.js)
const body = document.querySelector('.app-body');
const left = document.querySelector('.panel-left'), right = document.querySelector('.panel-right');
const start = document.createElement('aside');
start.id = 'home-start'; start.className = 'home-start'; start.setAttribute('aria-label', 'Loslegen');
body.insertBefore(start, left);
const ideas = document.createElement('section');
ideas.id = 'home-ideas'; ideas.className = 'home-ideas'; ideas.setAttribute('aria-label', 'Deine Ideen und Bilder');
ideas.innerHTML = `<div class="home-tabs" role="tablist" aria-label="Unter der Wand">
      <button type="button" role="tab" id="home-tab-ideas" data-home="ideas" aria-controls="home-ideas-panel">Deine Ideen</button>
      <button type="button" role="tab" id="home-tab-pool" data-home="pool" aria-controls="home-pool-panel">Deine Bilder</button></div>
    <div class="home-ideas-panel" id="home-ideas-panel" role="tabpanel" aria-labelledby="home-tab-ideas"></div>
    <div class="home-pool-panel" id="home-pool-panel" role="tabpanel" aria-labelledby="home-tab-pool"></div>`;
body.after(ideas);
const pool = document.getElementById('image-strip');
document.getElementById('home-pool-panel').append(pool);
pool.setAttribute('role', 'none'); pool.removeAttribute('aria-label');      // the panel around it has the name
ideas.querySelector('.home-tabs').addEventListener('keydown', e => {
if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
e.preventDefault(); e.stopPropagation();
const to = e.target.id === 'home-tab-ideas' ? 'pool' : 'ideas';
WandHome.act(to); document.getElementById(`home-tab-${to}`).focus();
});
const back = label => {
const b = document.createElement('button');
b.type = 'button'; b.className = 'home-link home-back'; b.dataset.home = 'start'; b.textContent = label;
return b;
};
const toCards = back('Zurück zu den Karten'); toCards.id = 'btn-home-back';
left.prepend(toCards);
right.prepend(back('Fertig'));
document.querySelector('.canvas-toolbar').hidden = true;
const more = document.getElementById('header-secondary'), fig = document.createElement('button');
fig.type = 'button'; fig.id = 'btn-home-figures'; fig.className = 'btn btn-secondary'; fig.dataset.home = 'figures';
fig.title = 'Masse, Bohrpunkte und Regeln auch ohne Auswahl zeigen'; fig.textContent = 'Masse anzeigen';
more.prepend(fig, document.getElementById('view-menu'));
const view = document.createElement('div'), space = document.createElement('button');
view.id = 'wall-view'; view.className = 'wall-view';
space.type = 'button'; space.id = 'btn-wall-3d'; space.className = 'btn btn-secondary'; space.textContent = '3D';
space.addEventListener('click', () => Wand3D.setViewMode(Wand3D.active ? '2d' : '3d'));
view.append(space);
document.getElementById('svg-wrapper').append(view);
const closeWall = () => { WandHome._wall = false; WandHome.update(); document.querySelector('[data-home="wall"]')?.focus({ preventScroll: true }); };
const onStartSubmit = e => {
e.preventDefault();
if (e.target.id === 'home-sizes') {
const i = document.getElementById('home-size-all'), cm = WandUnits.getInputValue(i), no = WandHang.sizeAll(cm);
if (no) { WandHome.fieldError(i, no, '.home-sizes-row'); i.select(); }
return;
}
const at = (id, now) => { const t = document.getElementById(id); return t.value === t.defaultValue ? now : WandUnits.getInputValue(t); };      // untouched: the exact size stays
const w = at('home-wall-width', state.wall.width), h = at('home-wall-height', state.wall.height), bad = wallSizeProblem(w, h);
if (bad) { const i = document.getElementById(`home-wall-${bad.field}`); WandHome.fieldError(i, bad.text, '.home-wall'); i.select(); } else if (setWallSize(w, h)) closeWall();
};
start.addEventListener('submit', onStartSubmit);
start.addEventListener('keydown', e => { if (e.key === 'Escape' && WandHome._wall) { e.stopPropagation(); closeWall(); } });
const onward = e => {
const t = document.getElementById('wand-toast-pool');
if (t && t.classList.contains('show') && !t.contains(e.target) && e.key !== 'Tab' && e.key !== 'Shift') WandImagePool._toastDismiss();
};
document.addEventListener('pointerdown', onward, true);
document.addEventListener('keydown', onward, true);
document.addEventListener('click', e => {
const b = e.target.closest('[data-home]');
if (b) { WandHome.act(b.dataset.home); return; }
const idea = e.target.closest('.home-idea[data-variant-id]');
if (idea && idea.dataset.variantId && idea.dataset.variantId !== state.activeVariantId) switchVariant(idea.dataset.variantId);
});
const dock = document.createElement('nav');
dock.id = 'home-dock'; dock.className = 'home-dock'; dock.setAttribute('aria-label', 'Hinzufügen');
const free = window.WandPlan && WandPlan.isFree();
dock.innerHTML = '<div class="home-tools">' + [['frames', 'is-ink', 'frame-add', 'Rahmen', 'Leere Rahmen, später füllen'], ['pictures', 'is-red', 'pictures', 'Bilder', free ? 'Werke aus Museen' : 'Deine Fotos und Werke aus Museen'],
['templates', 'is-blue', 'template', 'Vorlagen', `3 bis ${free ? 9 : 15} Bilder`], ['furniture', 'is-yellow', 'furniture', 'Möbel', 'Echte Masse']]
.map(([k, c, i, t, sub]) => `<button type="button" class="home-tool ${c}" data-home="tool:${k}">${WandIcons.svg(i, 26)}<span>${t}</span><small>${sub}</small></button>`).join('') + '</div>'
+ '<p class="home-dock-hint">Fang an mit dem, was du schon hast.</p>';
const sheet = document.createElement('section');
sheet.id = 'home-sheet'; sheet.className = 'home-sheet'; sheet.setAttribute('aria-labelledby', 'home-sheet-title');
sheet.innerHTML = `<button type="button" class="home-sheet-grab" data-home="sheet-size"></button>
    <div class="home-sheet-head"><h2 class="home-sheet-title" id="home-sheet-title"></h2><button type="button" class="home-link home-sheet-done" data-home="sheet-close">Fertig</button></div>
    <div class="home-sheet-body"></div>`;
const ask = document.createElement('section');
ask.id = 'home-ask'; ask.className = 'home-ask'; ask.setAttribute('aria-label', 'Offene Fragen');
body.append(ask, sheet, dock);
ask.addEventListener('submit', onStartSubmit);
const pick = document.createElement('select');
pick.id = 'home-idea-pick'; pick.className = 'home-idea-pick'; pick.setAttribute('aria-label', 'Idee');
document.querySelector('.app-header h1').after(pick);
const hang = document.createElement('button'), hang2 = document.createElement('button');
hang.id = 'btn-hang-mode'; hang2.id = 'btn-hang-menu';
for (const b of [hang, hang2]) { b.type = 'button'; b.className = 'btn btn-secondary'; b.textContent = 'Jetzt aufhängen'; }
document.getElementById('btn-export-open').before(hang);
document.getElementById('header-secondary').prepend(hang2);
pick.addEventListener('change', () => {
const v = pick.value;
if (v === '+new') createVariant();
else if (v === '+compare') { openVariantCompare(); setVariantCompareView('side'); }
else if (v && v !== state.activeVariantId) switchVariant(v);
pick._html = null; WandHome.update();
});
sheet.addEventListener('submit', e => {
if (e.target.id !== 'hs-own') return;
e.preventDefault();
const wI = document.getElementById('hs-own-w'), hI = document.getElementById('hs-own-h');
const w = WandUnits.getInputValue(wI), h = WandUnits.getInputValue(hI);
for (const [i, v] of [[wI, w], [hI, h]]) if (!(v >= 5 && v <= 300)) { WandHome.fieldError(i, `Zwischen ${WandUnits.formatLength(5, 0)} und ${WandUnits.formatLength(300, 0)}.`, 'label'); i.select(); return; }
if (WandHome.addFrame(w, h)) { WandHome._ownSize = false; WandHome.update(); }
});
sheet.addEventListener('keydown', e => { if (e.key === 'Escape' && WandHome._sheet) { e.stopPropagation(); WandHome.tool(null); } });
let pull = null;
sheet.addEventListener('pointerdown', e => {
if (!e.target.closest('.home-sheet-grab, .home-sheet-head') || e.target.closest('.home-sheet-done')) return;
pull = { y: e.clientY, t: performance.now(), dy: 0, moved: false, id: e.pointerId };
});
addEventListener('pointermove', e => {
if (!pull || e.pointerId !== pull.id) return;
const raw = e.clientY - pull.y;
if (Math.abs(raw) > 6) pull.moved = true;
if (!pull.moved) return;
pull.dy = raw > 0 ? raw : Math.max(-14, raw * 0.2);             // up: a rubber band, at most 14 px
pull.v = raw / Math.max(1, performance.now() - pull.t);
sheet.style.transform = `translateY(${pull.dy}px)`;
});
const letGo = e => {
if (!pull || (e && e.pointerId !== pull.id)) return;
const p = pull; pull = null;
sheet.style.transform = '';
if (!p.moved) return;
sheet._swiped = true; setTimeout(() => { sheet._swiped = false; }, 0);    // the click after it is not a tap on the grabber
if (p.dy > 80 || (p.dy > 24 && p.v > 0.5)) {
const gone = WandHome._sheet, close = () => { if (WandHome._sheet === gone) WandHome.tool(null); };      // another sheet opened meanwhile stays (job 26)
if (window.WandFeel) WandFeel.sink(sheet, p.dy, close); else close();
}
else if (window.WandFeel) WandFeel.settle(sheet, p.dy);
};
addEventListener('pointerup', letGo); addEventListener('pointercancel', letGo);
sheet.addEventListener('click', e => { if (sheet._swiped) { e.stopPropagation(); e.preventDefault(); } }, true);
document.getElementById('btn-header-more')?.addEventListener('click', e => {
if (!WandHome.small()) return;
e.preventDefault(); e.stopImmediatePropagation();
WandHome.tool(WandHome._sheet === 'menu' ? null : 'menu');
}, true);
matchMedia('(max-width: 760px), (max-height: 500px) and (orientation: landscape) and (pointer: coarse)').addEventListener('change', e => { if (!e.matches && WandHome._sheet) WandHome.tool(null); WandHome.update(); });
addEventListener('resize', () => requestAnimationFrame(() => WandHome.fitArea()));
WandImagePool.renderStrip();                           // drawn before this file was there: now with its own header
WandHome.update();
})();
