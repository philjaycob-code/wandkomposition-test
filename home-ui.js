window.WandHome = window.WandHome || {};
WandHome.on = () => document.documentElement.dataset.app === 'home';
WandHome._settings = false;   // the user opened "Alle Einstellungen"
WandHome._wall = false;       // the size of the wall is being changed
WandHome.view = function () {
const zone = window.getEditMode && getEditMode() === 'zones';
if (zone || (state.selectedFrameIds && state.selectedFrameIds.size) || state.selectedFrameId) return 'picture';
return WandHome._settings ? 'settings' : 'start';
};
WandHome.wallFill = function () {
const c = WandHome.on() && state.projectSettings && state.projectSettings.wallColor;
return /^#[0-9a-fA-F]{6}$/.test(c || '') ? c : '#fdfbf5';
};
WandHome._figures = false;
WandHome.calm = function (f) {
if (!WandHome.on() || (WandHome._figures && !(window.WandList && WandList.on())) || (window.getEditMode && getEditMode() === 'zones')) return false;
return !(f && state.selectedFrameIds.has(f.id));
};
WandHome.roomSvg = function (map) {
const order = ['outlet', 'switch', 'window', 'door', 'furniture'];
return WandZones.list(state).filter(z => order.includes(z.kind)).sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))
.map(z => WandFurniture.frontSvg(z, ...map(z))).join('');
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
      <div class="home-sizes-row"><label class="nail-field"><input type="number" step="0.1" id="home-size-all" aria-label="Längere Seite" aria-describedby="home-sizes-how" value="${WandUnits.formatValue(long, 0)}"><span>${WandUnits.unitLabel()}</span></label><button type="submit" class="btn btn-primary">${n === 1 ? 'Übernehmen' : 'Für alle'}</button></div></form>`;
}
function _whStart() {
const [word, what] = WandHome.question();
const free = window.WandPlan && WandPlan.isFree();
return `<h2 class="home-question">Was kommt <i>${word}</i> ${what}?</h2>
    ${_whWall()}
    ${_whSizes()}
    ${window.WandStuds && !WandHome._wall ? WandStuds.cardsHtml() : ''}
    ${free ? `<button type="button" class="home-card is-red" data-home="motifs"><b>Motive</b><span>${WandMotifs.list().length} Werke <br>aus Museen</span>`
: '<button type="button" class="home-card is-red" id="btn-home-upload" data-home="upload"><b>Deine Fotos</b><span>Auswählen, <br>hängt sofort</span>'}
      <span class="home-pics" aria-hidden="true">${['redon-strauss', 'hokusai-welle', 'vangogh-iris'].map(id => `<img src="motifs/thumb/${id}.jpg" alt="">`).join('')}</span></button>
    <div class="home-pair">
      <button type="button" class="home-card is-blue" data-home="templates"><b>Vorlagen</b><span>3 bis ${free ? 9 : 15} Bilder</span>
        <svg viewBox="0 0 110 92" aria-hidden="true"><path d="M4 20h26v36H4zM38 4h34v52H38zM80 20h26v36H80zM14 64h40v26H14zM62 64h40v26H62z"/></svg></button>
      <button type="button" class="home-card is-yellow" data-home="furniture"><b>Möbel</b><span>Echte Masse</span>
        <svg viewBox="0 0 220 80" aria-hidden="true"><path d="M23 0h174a9 9 0 0 1 9 9v13h6a8 8 0 0 1 8 8v30a8 8 0 0 1-8 8h-6v12h-5V70H19v10h-5V68H8a8 8 0 0 1-8-8V30a8 8 0 0 1 8-8h6V9a9 9 0 0 1 9-9z"/></svg></button>
    </div>
    ${free ? `<div class="home-own"><b>Deine Fotos</b><p>Auswählen, hängt sofort.</p>
      <button type="button" class="btn btn-secondary" id="btn-home-upload" data-home="upload">Bilder wählen</button></div>`
: `<div class="home-own"><b>Werke aus Museen</b><p>Monet, Hokusai, van Gogh</p>
      <button type="button" class="btn btn-secondary" data-home="motifs">Ansehen</button></div>`}
    ${window.WandInsight ? WandInsight.card() : ''}
    ${WandTour.running() ? '' : `<button type="button" class="home-try" data-home="tour">Kurz ausprobieren<span>${state.frames.length ? 'Drei Handgriffe an deiner Wand' : 'Drei Handgriffe, mit drei Bildern zum Üben'}</span></button>`}
    <div class="home-links"><button type="button" class="home-link" data-home="settings">Alle Einstellungen</button></div>`;
}
function _whIdeas() {
const list = WandVariants.list(state);
const items = list.length ? list : [{ id: '', name: 'Deine Wand', layout: null }];
const photos = items.map((v, i) => {
const open = !v.id || v.id === state.activeVariantId;
return `<button type="button" class="home-idea" data-variant-id="${escHtml(v.id)}"${open ? ' aria-current="true"' : ''} aria-label="${escHtml(`Idee ${String.fromCharCode(65 + i)}, ${v.name}${open ? ', hängt gerade' : ', öffnen'}`)}">
      ${variantLookSvg(WandVariants.layoutOf(state, v), `idea-${i}`)}<span><b>${String.fromCharCode(65 + i)}</b> ${escHtml(v.name)}</span></button>`;
}).join('');
return `<div class="home-photos">${photos}<button type="button" class="home-idea is-new" id="btn-home-idea" data-home="idea">${WandIcons.svg('idea', 22)}Neue Idee</button></div>
    ${list.length > 1 ? `<button type="button" class="btn btn-small btn-secondary" data-home="compare">${WandIcons.svg('compare', 16)} Vergleichen</button>` : ''}`;
}
WandHome.poolHeader = function () {
const n = state.ui.selectedAssetIds ? state.ui.selectedAssetIds.size : 0, min = state.ui.imageStripRatingMin || 0;
const now = state.ui.imageStripFilter === 'unused' ? 'unused' : String(min);
const opt = (v, t) => `<option value="${v}"${v === now ? ' selected' : ''}>${t}</option>`;
return `<button id="image-strip-upload-btn" class="home-idea is-new" type="button" title="Fotos von deinem Gerät">+ Fotos</button>
    <span class="image-strip-spacer"></span>
    ${n ? '<button id="image-strip-delete-btn" class="btn btn-small btn-danger" type="button"></button>' : ''}
    <select id="home-pool-filter" aria-label="Bilder filtern">${opt('0', 'Alle Sterne')}${[5, 4, 3, 2, 1].map(v => opt(String(v), v === 5 ? '5 Sterne' : `Ab ${v} ${v === 1 ? 'Stern' : 'Sternen'}`)).join('')}${opt('unused', 'Hängt noch nicht')}</select>`;
};
WandHome.update = function () {
if (!WandHome.on() || !document.getElementById('home-start')) return;
document.body.dataset.homeView = WandHome.view();
document.body.dataset.homeFigures = WandHome._figures ? 'on' : 'off';
document.body.dataset.homePool = state.ui && state.ui.imageStripExpanded ? 'open' : 'closed';
const pool = document.body.dataset.homePool === 'open', n = (state.imageAssets || []).length;
for (const [id, on] of [['home-tab-ideas', !pool], ['home-tab-pool', pool]]) {
const t = document.getElementById(id);
t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1;
}
document.getElementById('home-tab-pool').textContent = n ? `Deine Bilder (${n})` : 'Deine Bilder';
for (const [id, html] of [['home-start', _whStart()], ['home-ideas-panel', _whIdeas()]]) {
const el = document.getElementById(id);
if (el._html === html) continue;          // keep focus and scroll when nothing changed
const focus = el.contains(document.activeElement) && document.activeElement.dataset.home;
el.innerHTML = el._html = html;
if (focus) el.querySelector(`[data-home="${focus}"]`)?.focus({ preventScroll: true });
}
const color = document.getElementById('home-wall-color');
if (color) color.value = window.Wand3D ? Wand3D.wallColor() : '#f5f3ee';
document.getElementById('btn-home-figures')?.setAttribute('aria-pressed', String(WandHome._figures));
if (window.WandCard) WandCard.update();
if (window.WandList && document.getElementById('home-list')) WandList.update();
WandTour.check();
};
WandHome.act = function (what) {
if (what === 'motifs') WandMotifs.open();
else if (what === 'templates') WandTemplatesUI.open();
else if (what === 'furniture') WandFurnitureUI.open();
else if (what === 'upload') WandImagePool.openFilePicker();
else if (what === 'compare') { openVariantCompare(); setVariantCompareView('side'); }
else if (what === 'idea') createVariant();
else if (what === 'tour') WandTour.start();
else if (what === 'wall') { WandHome._wall = true; WandHome.update(); document.getElementById('home-wall-width').select(); }
else if (what === 'figures') {
WandHome._figures = !WandHome._figures;
if (window.WandList && WandList.on() && (state.selectedFrameIds.size || state.selectedFrameId)) selectFrame(null);      // the list first, then a picture
WandHome.update(); render();
}
else if (what === 'pool' || what === 'ideas') { WandImagePool.toggleStrip(what === 'pool'); WandHome.update(); }
else if (what === 'settings' || what === 'start') {
WandHome._settings = what === 'settings';
if (window.setEditMode && getEditMode() === 'zones') setEditMode('frames');
if (state.selectedFrameIds.size || state.selectedFrameId) selectFrame(null);
WandHome.update();
document.querySelector(what === 'settings' ? '#btn-home-back' : '[data-home="settings"]')?.focus({ preventScroll: true });
}
};
(function initHome() {
if (!WandHome.on()) return;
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
const color = document.createElement('label');
color.className = 'home-wall-color';
color.innerHTML = WandIcons.svg('roller', 17) + ' Wandfarbe <input type="color" id="home-wall-color">';
const fig = document.createElement('button');
fig.type = 'button'; fig.id = 'btn-home-figures'; fig.className = 'edit-mode-btn home-figures'; fig.dataset.home = 'figures';
fig.title = 'Masse, Bohrpunkte und Regeln auch ohne Auswahl zeigen'; fig.setAttribute('aria-label', 'Masse'); fig.innerHTML = WandIcons.svg('ruler', 17) + ' Masse';
document.querySelector('.canvas-toolbar').append(color, fig);
color.querySelector('input').addEventListener('change', e => { Wand3D.setWallColor(e.target.value); refreshUI(); });
const closeWall = () => { WandHome._wall = false; WandHome.update(); document.querySelector('[data-home="wall"]')?.focus({ preventScroll: true }); };
start.addEventListener('submit', e => {
e.preventDefault();
if (e.target.id === 'home-sizes') {
const i = document.getElementById('home-size-all'), cm = WandUnits.getInputValue(i), no = WandHang.sizeAll(cm);
if (no) { WandHome.fieldError(i, no, '.home-sizes-row'); i.select(); }
return;
}
const at = (id, now) => { const t = document.getElementById(id); return t.value === t.defaultValue ? now : WandUnits.getInputValue(t); };      // untouched: the exact size stays
const w = at('home-wall-width', state.wall.width), h = at('home-wall-height', state.wall.height), bad = wallSizeProblem(w, h);
if (bad) { const i = document.getElementById(`home-wall-${bad.field}`); WandHome.fieldError(i, bad.text, '.home-wall'); i.select(); } else if (setWallSize(w, h)) closeWall();
});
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
WandImagePool.renderStrip();                           // drawn before this file was there: now with its own header
WandHome.update();
})();
