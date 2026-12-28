window.WandHome = window.WandHome || {};
WandHome.on = () => document.documentElement.dataset.app === 'home';
WandHome._settings = null;    // a part of the panel on the left, alone: 'types' (own frames) or 'insight' (what is counted). "Alle Einstellungen" is gone (job 35)
WandHome._wall = false;       // the size of the wall is being changed
WandHome.view = function () {
if (window.WandRoomPage && WandRoomPage.on) return 'start';      // what is chosen in "Dein Raum" has its figures in that sheet
const zone = window.getEditMode && getEditMode() === 'zones';
if (window.WandSelect && WandSelect.on) return WandSelect._view || 'start';
if (zone || (state.selectedFrameIds && state.selectedFrameIds.size) || state.selectedFrameId) return 'picture';
return WandHome._settings ? 'settings' : 'start';
};
WandHome.wallFill = function (d) {
const c = WandHome.on() && (d || state).wall && (d || state).wall.color;
return /^#[0-9a-fA-F]{6}$/.test(c || '') ? c : '#fdfbf5';
};
WandHome.WALL_DARK = 0.18;
WandHome.wallLum = function (d) {
const hex = WandHome.wallFill(d), c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
WandHome._figures = false;
WandHome.calm = function (f) {
if (!WandHome.on() || (WandHome._figures && !(window.WandList && WandList.on()) && !(window.WandRoomPage && WandRoomPage.on))) return false;      // "Dein Raum" never shows the figures of the pictures
return !(f && state.selectedFrameIds.has(f.id));
};
WandHome.roomSvg = function (map) {
const order = ['niche', 'outlet', 'switch', 'window', 'door', 'furniture'];          // a niche is part of the wall: behind everything
return WandZones.list(state).filter(z => order.includes(z.kind)).sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))
.map(z => (z.kind === 'niche' ? WandShape.nicheSvg(...map(z)) : WandFurniture.frontSvg(z, ...map(z)))).join('');
};
WandHome.fieldError = function (input, text, box) {
const home = input.closest(box), old = home.parentElement.querySelector('.field-error');
const mine = !!old && (old._for === input || (!!input.id && old.dataset.for === input.id));      // a field without an id, too: only its own message goes with it
if (text || mine) old?.remove();
for (const i of home.querySelectorAll('[aria-invalid]')) if (text || i === input) { i.removeAttribute('aria-invalid'); i.removeAttribute('aria-describedby'); delete i._why; }
if (!text) {
const left = mine && [...home.parentElement.querySelectorAll('[aria-invalid]')].find(i => i._why && i.closest(box));
if (left) WandHome.fieldError(left, left._why, box);
return;
}
const p = document.createElement('p');
p.className = 'field-error'; p.id = 'field-error'; p.dataset.for = input.id; p._for = input; p.setAttribute('role', 'alert'); p.textContent = text;
input._why = text;
home.after(p);
input.setAttribute('aria-invalid', 'true'); input.setAttribute('aria-describedby', 'field-error');
input.addEventListener('input', () => WandHome.fieldError(input, null, box), { once: true });
};
const _whCm = cm => String(Number(WandUnits.formatValue(cm, WandUnits.isImperial() ? 2 : 1)));
function _whForm() {
const w = state.wall, field = (id, label, cm) => `<label>${label} (${WandUnits.fieldUnit()})<input ${WandUnits.figureAttrs(cm)} id="${id}"></label>`;
return `<form class="home-wall is-open" id="home-wall-form" novalidate>${field('home-wall-width', 'Breite', w.width)}${field('home-wall-height', 'Höhe', w.height)}${window.WandStuds ? WandStuds.formHtml() : ''}<button type="submit" class="btn btn-primary">Übernehmen</button></form>`;
}
function _whWall() {
const v = _whCm, unit = WandUnits.unitLabel(), w = state.wall;
return WandHome._wall ? _whForm()
: `<div class="home-wall"><span>Deine Wand <span>${v(w.width)} × ${v(w.height)} ${unit}</span>${window.WandStuds ? WandStuds.wallWord() : ''}</span><button type="button" class="home-link" data-home="wall" aria-label="Grösse deiner Wand ändern">Ändern</button></div>`;
}
function _whSizes() {
const n = WandHang.open().length;
if (!n) return '';
const long = Math.max(...WandHang.open().map(f => Math.max(f.width, f.height)));
return `<form class="home-sizes" id="home-sizes" novalidate><h3>${n === 1 ? 'Wie gross ist dein Bild?' : `Wie gross sind deine ${n} Bilder?`}</h3>
      <p id="home-sizes-how">Angenommen sind ${WandUnits.formatLength(long, 0)} für die längere Seite, mit Rahmen. ${n === 1 ? 'Miss nach, bevor du bohrst.' : 'Sind sie verschieden gross, tippe sie einzeln an.'}</p>
      <div class="home-sizes-row"><label class="nail-field"><input ${WandUnits.tape() ? WandUnits.figureAttrs(long) : `type="number" step="0.1" value="${WandUnits.formatValue(long, 0)}"`} id="home-size-all" aria-label="Längere Seite" aria-describedby="home-sizes-how"><span>${WandUnits.fieldUnit()}</span></label><button type="submit" class="btn btn-primary">${n === 1 ? 'Übernehmen' : 'Für alle'}</button></div></form>`;
}
function _whTone() {
if (!window.WandTone || !WandTone.on()) return '';
const now = WandTone.get();
return `<div class="home-tone" role="group" aria-labelledby="home-tone-label"><span id="home-tone-label">Hell oder dunkel</span><div class="studs-seg">
      <button type="button" class="studs-opt" data-home="tone-light" aria-pressed="${now === 'light'}">Hell</button>
      <button type="button" class="studs-opt" data-home="tone-dark" aria-pressed="${now === 'dark'}">Dunkel</button>
      <button type="button" class="studs-opt" data-home="tone-device" aria-pressed="${now === 'device'}">Wie das Gerät</button></div></div>`;
}
WandHome.toneMark = () => {
if (!window.WandTone) return;
const now = 'tone-' + WandTone.get(), el = document.getElementById('home-start');
for (const b of document.querySelectorAll('.home-tone [data-home]')) b.setAttribute('aria-pressed', String(b.dataset.home === now));
if (el && el._html != null) el._html = _whStart();          // the remembered text matches the page again
};
const _whSavedText = () => WandProjects.savedText() || (WandAutosave.on() ? 'Dein Plan wird von selbst gespeichert.' : '');
const _whSaved = t => `<p class="home-saved" id="home-saved">${escHtml(t)}</p>`;
WandHome.savedMark = () => {
const p = document.getElementById('home-saved'), el = document.getElementById('home-start'), old = p && p.textContent, now = _whSavedText();
if (!p || old === now) return;
p.textContent = now;
if (el && el._html != null) el._html = el._html.replace(_whSaved(old), _whSaved(now));      // the remembered text matches the page again
};
function _whStart() {
return `${_whWall()}
    ${window.WandStuds && !WandHome._wall ? WandStuds.cardsHtml() : ''}
    ${WandTour.running() ? '' : `<button type="button" class="home-try" data-home="tour" aria-description="${state.frames.length ? 'Drei Handgriffe an deiner Wand' : 'Drei Handgriffe, mit drei Bildern zum Üben'}">Ausprobieren</button>`}
    ${_whSaved(_whSavedText())}
    ${_whMenuRows()}
    ${_whTone()}
    ${WandPlan.isFree() ? `<p class="home-local">${WandIcons.svg('lock', 14)} Alle Daten bleiben auf deinem Gerät. Nichts wird hochgeladen.</p>` : ''}
    <p class="home-brand"><i aria-hidden="true"></i>${escHtml(WandBrand.name)}</p>`;
}
function _whAsk() {
const open = `${_whSizes()}${window.WandInsight ? WandInsight.card() : ''}`.trim();
return open && `<h2 class="visually-hidden">Offene Fragen</h2>${open}`;
}
WandHome._sheet = null;       // 'frames' | 'pictures' | 'menu' while a sheet is open
WandHome._big = false;        // the sheet pulled up
WandHome.phone = () => matchMedia('(max-width: 760px)').matches;          // upright
WandHome.small = () => WandHome.on();
WandHome.SIZES = [[13, 18], [21, 30], [30, 40], [40, 50], [50, 70], [70, 100], [21, 29.7, 'A4']];
WandHome.addFrame = function (w, h, type, kind = 'frame') {
const pw = w, ph = h, edge = type || kind !== 'frame' ? 0 : 2 * WandCard.look({}).bar;                // a size means the picture, the moulding goes around it (job 33); a kind of frame says its outside itself
w += edge; h += edge;
if (!WandPlan.allowFrames(1)) return null;
const at = WandHang.spot(w, h);
if (!at) { WandImagePool._toast('An der Wand ist kein Platz mehr für diese Grösse.'); return null; }
if (window.setEditMode && getEditMode() === 'zones') setEditMode('frames');
const f = createFrame({ name: `${WandKind.WORD[kind]} ${state.frames.length + 1}`, x: at.x, y: at.y, width: w, height: h,
orientation: w > h ? 'landscape' : 'portrait', shape: w === h ? 'square' : 'rectangle', mountOffset: Math.min(10, Math.round(h / 4)) });
state.frames.push(f);
if (type) applyTypeToFrame(f, type.id, f.orientation);
if (kind !== 'frame') WandKind.dress(f, kind);
applyAndCommit([f.id]);
saveToHistory();
refreshUI();
WandImagePool.showUndoToast(kind !== 'frame' ? `${WandKind.WORD[kind]} ${WandUnits.formatDimensions(w, h)} ist an der Wand.` : type ? `Rahmen ${WandUnits.formatDimensions(w, h)} ist an der Wand.` : `Rahmen für ${WandUnits.formatDimensions(pw, ph)} ist an der Wand. Aussen misst er ${WandUnits.formatDimensions(w, h)}.`, () => undo(), 6000);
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
WandImagePool.showUndoToast(`Das Bild ist jetzt in ${WandChecks.called(f)}.`, () => undo(), 6000);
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
const text = `Bild antippen, es kommt in ${WandChecks.called(f)}.`;
if (note.textContent !== text) note.textContent = text;
};
const _whTypes = () => { const g = WandFrameTypes.findFrameTypesGroupedBySource(state); return [...(g.project || []), ...(g.user || [])]; };
const _whSeg = (act, now, list, label) => `<div class="hs-seg" role="group" aria-label="${label}">${list.map(([id, t]) => `<button type="button" data-home="${act}:${id}" aria-pressed="${id === now}">${t}</button>`).join('')}</div>`;
const _whOwn = what => `<form class="hs-own" id="hs-own" novalidate><label>${what}breite (${WandUnits.fieldUnit()})<input ${WandUnits.figureAttrs(null)} id="hs-own-w" placeholder="z. B. ${WandUnits.tape() ? '1′ 6″' : '45'}"></label>
        <label>${what}höhe (${WandUnits.fieldUnit()})<input ${WandUnits.figureAttrs(null)} id="hs-own-h" placeholder="z. B. ${WandUnits.tape() ? '2′' : '60'}"></label><button type="submit" class="btn btn-primary">Platzieren</button></form>`;
WandHome._bare = 'poster';          // what the sheet "Poster" makes: 'poster' | 'canvas'
WandHome._as = 'frame';             // what a new picture of the pool comes in, when no empty one waits
function _whSheet(kind) {
if (kind === 'poster') {
const k = WandHome._bare, own = WandHome._ownSize, sizes = WandUnits.isImperial() ? WandCard.FORMATS_INCH.map(([a, b]) => [a * 2.54, b * 2.54, `${a}×${b}`]) : WandKind.SIZES[k];
return `${_whSeg('bare', k, [['poster', 'Poster'], ['canvas', 'Leinwand']], 'Art')}
      <div class="hs-sizes" role="group" aria-label="Grösse">${sizes.map(([w, h, name]) => `<button type="button" class="hs-size" data-home="size:${w}x${h}" aria-label="${escHtml(`${WandKind.WORD[k]} ${WandUnits.formatDimensions(w, h)}`)}">${name || `${w}×${h}`}</button>`).join('')}
        <button type="button" class="hs-size" data-home="own-size" aria-expanded="${own ? 'true' : 'false'}">Eigene</button></div>
      ${own ? _whOwn(k === 'poster' ? 'Poster' : 'Bild') : ''}
      <p class="hs-note">${k === 'poster' ? 'Ein Poster wird geklebt und braucht kein Loch. Das Bild kommt später hinein.' : 'Eine Leinwand hat keinen Rahmen und braucht einen Aufhänger. Das Bild kommt später hinein.'}</p>`;
}
if (kind === 'frames') {
const own = WandHome._ownSize;
return `<p class="hs-label" id="hs-sizes-label">Bildgrösse antippen, der Rahmen kommt an die Wand</p>
      <div class="hs-sizes" role="group" aria-labelledby="hs-sizes-label">${WandHome.SIZES.map(([w, h, name]) =>
`<button type="button" class="hs-size" data-home="size:${w}x${h}" aria-label="${escHtml(`${name ? name + ', ' : ''}${WandUnits.formatDimensions(w, h)}`)}">${name || `${w}×${h}`}</button>`).join('')}
        <button type="button" class="hs-size" data-home="own-size" aria-expanded="${own ? 'true' : 'false'}">Eigene</button></div>
      ${own ? _whOwn('Bild') : ''}
      <p class="hs-note">Mehrere Grössen nacheinander tippen, alle kommen an die Wand. Bilder kommen später hinein.</p>
      ${_whTypes().length ? `<div class="hs-types" role="group" aria-label="Eigene Rahmen">${_whTypes().map(t => `<button type="button" class="hs-size" data-home="type:${escHtml(t.id)}" title="${escHtml(t.name)}" aria-label="${escHtml(`${t.name}, ${WandUnits.formatDimensions(t.outerWidthCm || t.shortSide, t.outerHeightCm || t.longSide)}`)}"><span>${escHtml(t.name)}</span></button>`).join('')}</div>` : ''}
      <div class="hs-kinds"><button type="button" class="btn btn-secondary" data-home="click:btn-ikea-catalog">IKEA-Rahmen</button><button type="button" class="btn btn-secondary" data-home="part:types">Eigene Rahmen</button></div>`;
}
if (kind === 'pictures') {
const free = window.WandPlan && WandPlan.isFree();
return `<div class="hs-acts"><button type="button" class="btn btn-secondary" data-home="motifs">Werke aus Museen</button>
      <button type="button" class="btn btn-primary" id="btn-home-upload" data-home="upload">${free ? 'Eigene Fotos' : '+ Fotos'}</button></div>${_whSeg('as', WandHome._as, [['frame', 'Im Rahmen'], ['poster', 'Als Poster'], ['canvas', 'Auf Leinwand']], 'So kommen neue Bilder an die Wand')}<div class="hs-pool" id="hs-pool"></div>`;
}
if (kind === 'ideas') return WandIdeas.html();
return `<div class="hs-menu" id="hs-menu"></div>`;
}
const _WH_TITLE = { frames: 'Rahmen', poster: 'Poster', pictures: 'Deine Bilder', menu: 'Mehr', ideas: 'Ideen' };
WandHome.tool = function (kind, quiet) {
if (kind === 'templates') { WandIdeas.show('vorlagen'); return; }
if (kind === 'furniture') { WandHome.tool(null); WandFurnitureUI.open(); return; }
const sheet = document.getElementById('home-sheet');
if (!sheet) return;
if (kind && !quiet && window.WandRoomPage && WandRoomPage.on && !WandRoomPage.leave()) return;      // "Mehr" from inside "Dein Raum": everything in it is about the wall with its pictures
const empty = WandHome._emptyChosen();
if (kind !== 'pictures') WandHome._fillFor = null;
else if (empty) WandHome._fillFor = empty.id;
if (kind && window.setEditMode && getEditMode() === 'zones') setEditMode('frames');
if (window.WandArrange && (kind !== 'ideas' || WandHome._sheet !== 'ideas')) WandArrange._only = kind === 'ideas' && state.selectedFrameIds.size > 1 ? [...state.selectedFrameIds] : null;
if (kind && (state.selectedFrameIds.size || state.selectedFrameId)) selectFrame(null);
if (!kind && WandHome._sheet) WandFull.leave(sheet, WandFull._vel);
if (kind && WandHome._settings) WandHome._settings = null;
const pool = document.getElementById('image-strip'), start = document.getElementById('home-start');
if (WandHome._sheet === 'pictures' && kind !== 'pictures') document.getElementById('home-pool-panel').append(pool);
if (WandHome._sheet === 'menu' && kind !== 'menu') { document.querySelector('.app-body').insertBefore(start, document.querySelector('.panel-left')); start.removeAttribute('role'); document.getElementById('header-secondary').append(document.getElementById('view-menu')); }
const was = WandHome._sheet;
WandHome._sheet = kind || null;
WandHome._atRest = !!(kind && quiet);                 // the computer's column showing the pictures by itself
WandHome._ownSize = false;
if (!kind || kind === 'ideas') WandHome._big = false;      // "Ideen" has one height
if (kind && kind !== was) {
sheet.querySelector('.home-sheet-title').textContent = _WH_TITLE[kind];
sheet.dataset.kind = kind;                           // on the sheet itself: its picture that glides away keeps the form
WandIdeas.head(kind === 'ideas');
const body = sheet.querySelector('.home-sheet-body');
body.innerHTML = _whSheet(kind); body.scrollTop = 0;
if (kind === 'pictures') { document.getElementById('hs-pool').append(pool); if (!state.ui.imageStripExpanded) WandImagePool.toggleStrip(true); }
WandHome._fillNote();
if (kind === 'menu') { document.getElementById('hs-menu').append(start, document.getElementById('view-menu')); start.setAttribute('role', 'region'); }      // a complementary landmark may not stand inside the sheet
}
WandHome.update();
if (kind && !was) WandFull.enter(sheet);
if (quiet) return;
if (kind) (sheet.querySelector('.home-sheet-done').checkVisibility() ? sheet.querySelector('.home-sheet-done') : sheet.querySelector('.home-sheet-body button'))?.focus({ preventScroll: true });
else if (was) document.querySelector(was === 'menu' ? '#btn-header-more' : `[data-home="tool:${was}"]`)?.focus({ preventScroll: true });
};
WandHome.ideaName = function (v, i) {
const own = WandHome.ideaOwn(v);
return `Idee ${String.fromCharCode(65 + i)}${own ? ` · ${own}` : ''}`;
};
WandHome.ideaOwn = v => (!v || !v.name || /^(Deine Wand|Variante \d+|Idee \d+|Aktuelles Layout)$/.test(v.name) ? '' : v.name);
function _whIdeaPick() {
const list = WandVariants.list(state), now = state.activeVariantId;
const items = list.length ? list : [{ id: '', name: 'Deine Wand' }];
return items.map((v, i) => `<option value="${escHtml(v.id)}"${!v.id || v.id === now ? ' selected' : ''}>${escHtml(WandHome.ideaName(v, i))}</option>`).join('')
+ '<option value="+new">Neue Idee</option>' + (list.length > 1 ? '<option value="+compare">Ideen vergleichen</option>' : '');
}
function _whWallName(w) {
const alone = WandWalls.wallsOf(state, w.roomId).length === 1, letter = WandRoom.letter(state, w.id) || (alone ? 'A' : ''), plain = !w.name || /^(Wand( \d+)?|Aktuelle Wand)$/.test(w.name);
const name = !letter ? w.name || 'Wand A' : plain ? `Wand ${letter}` : `Wand ${letter} · ${w.name}`, open = WandWalls.active(state);
const room = open && open.roomId !== w.roomId && WandWalls.rooms(state).find(r => r.id === w.roomId);
return room ? `${room.name} · ${name}` : name;
}
WandHome.wallName = _whWallName;                                              // "Wände" in "Dein Raum" (room-ui.js) says the same
WandHome.walls = function () {
const list = WandWalls.list(state), rooms = WandWalls.rooms(state), open = WandWalls.active(state), home = open && rooms.find(r => r.id === open.roomId);
const row = r => ((r && r.row) || {}).wallIds || [], out = [];
for (const r of [home, ...rooms.filter(r => r !== home)].filter(Boolean)) {
const ids = row(r), at = w => (ids.includes(w.id) ? ids.indexOf(w.id) : ids.length);
for (const wall of list.filter(w => w.roomId === r.id).sort((a, b) => at(a) - at(b))) out.push({ wall, part: r !== home ? r.id : ids.includes(wall.id) ? 'row' : 'loose', room: r.name });
}
return out;
};
function _whWallPick() {
const walls = WandHome.walls().map(q => q.wall);
return (walls.length ? walls.map(w => `<option value="${escHtml(w.id)}"${w.id === state.activeWallId ? ' selected' : ''}>${escHtml(_whWallName(w))}</option>`).join('') : '<option value="" selected>Wand A</option>')
+ (window.WandRoomUI && WandRoomUI.canAdd() ? '<option value="+new">Neue Wand</option>' : '');
}
function _whMenuRows() {
const row = (act, title, more, extra = '') => `<button type="button" class="home-row" data-home="${act}"${more ? ` aria-description="${more}"` : ''}${extra}><b>${title}</b></button>`;
const redo = document.getElementById('btn-redo'), room = window.WandRoom && window.WandRoomUI && WandRoom.row(state, state.activeWallId) && !(window.Wand3D && Wand3D.active);
return `<div class="home-rows">
    ${row('click:btn-project-manager', 'Projekte', 'Öffnen, neu anlegen')}
    ${row('click:btn-export-open', 'Exportieren', 'Masse, Bohrplan, Einkaufsliste')}
    <button type="button" class="home-row" id="btn-home-select" data-home="select" aria-description="Mehrere Bilder ausrichten, verteilen, gleich gross machen"${state.frames.length ? '' : ' disabled'}><b>Auswählen</b></button>
    ${row('click:btn-redo', 'Wiederholen', '', redo && redo.disabled ? ' disabled' : '')}
    ${row('figures', WandHome._figures ? 'Masse ausblenden' : 'Masse', 'Abstände und Bohrpunkte auf der Wand')}
    ${room ? row('click:btn-room-view', WandRoomUI.whole() ? 'Diese Wand' : 'Ganzer Raum', WandRoomUI.whole() ? 'Nur die offene Wand zeigen' : 'Alle Wände nebeneinander zeigen') : ''}
    ${row('click:btn-load-example', 'Beispiel laden', '')}
    ${window.WandInsight ? row('part:insight', 'Nutzung messen', 'Ansehen, ein- oder ausschalten') : ''}
    ${row('click:btn-clear', 'Alles löschen', 'Bilder, Regeln und Hilfslinien', ' data-danger')}</div>`;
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
WandHome.stepMark = function () {
const now = window.WandHangMode && WandHangMode.on() ? 'hang' : window.WandRoomPage && WandRoomPage.on ? 'room' : 'design';
for (const b of document.querySelectorAll('#home-steps button')) {
const on = b.dataset.home === `step:${now}`;
if (b.hasAttribute('aria-current') !== on) { if (on) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); }
}
WandHome.stepLine();
};
WandHome.stepLine = function () {
const nav = document.getElementById('home-steps'), b = nav && nav.querySelector('[aria-current]');
if (!b || !b.offsetWidth) return;                                          // the header is not shown: fitSteps comes again
const air = parseFloat(getComputedStyle(b).paddingLeft), first = !nav.style.getPropertyValue('--line-w');
nav.style.setProperty('--line-x', `${(b.offsetLeft + air).toFixed(1)}px`);
nav.style.setProperty('--line-w', `${(b.offsetWidth - 2 * air).toFixed(1)}px`);
if (first) requestAnimationFrame(() => requestAnimationFrame(() => nav.classList.add('is-set')));      // at the start it is there, it does not fly in
};
WandHome.step = function (to) {
if (window.WandHangMode && WandHangMode.on()) { if (to === 'hang') return; WandHangMode.close(); }      // the way back (job 94); what was done there is saved with every step
if (to === 'room' && WandRoomPage.on) return;                              // it is open: also the second half of a double tap
if (to !== 'room' && WandRoomPage.on && !WandRoomPage.leave()) return;     // a typed size that can not be: "Grösse" says why
document.getElementById(`btn-step-${to}`).focus({ preventScroll: true });  // where the focus comes back to; a finger on an iPhone sets none
if (to === 'room') WandRoomPage.enter(WandRoomPage.first());
else if (to === 'hang') {
if (WandHome._sheet && !WandFull.wide()) WandHome.tool(null, true);      // the column of a computer stays as it is
if (WandPlan.canHang() && WandSelect.on) WandSelect.stop();
WandHangMode.enter(document.getElementById('btn-step-hang'));
} else {                                                      // the wall with pictures and furniture, nothing over it, nothing chosen
if (WandSelect.on) WandSelect.stop();
if (window.Wand3D && Wand3D.wanted()) Wand3D.setViewMode('2d');          // in 3D nothing can be placed or moved; on its way it does not come
WandHome.act('start');
if (window.WandList && WandList.on()) WandHome.act('figures');           // the list of figures of a phone lies over the wall as well
document.getElementById('btn-step-design').focus({ preventScroll: true });      // closing a sheet may have moved it
}
};
WandHome.STEP_AIR = 4;
WandHome.fitSteps = function () {
const nav = document.getElementById('home-steps');
if (!nav) return;
WandHome.fitSign();
const width = e => e.getBoundingClientRect().width, words = [...nav.children], need = () => words.reduce((n, b) => n + width(b), 0), over = () => need() > width(nav) + 0.5;
nav.style.removeProperty('--step-x'); nav.style.removeProperty('--step-k');
if (!over()) return WandHome.stepLine();                                   // also while the header is not shown
for (let air = parseFloat(getComputedStyle(words[0]).paddingLeft), i = 0; i < 8 && air > WandHome.STEP_AIR && over(); i++) {
air = Math.max(WandHome.STEP_AIR, air - (need() - width(nav)) / (2 * words.length) - 0.1);
nav.style.setProperty('--step-x', `${air.toFixed(2)}px`);
}
for (let k = 1, i = 0; i < 6 && over(); i++) {
const fix = 2 * WandHome.STEP_AIR * words.length;
k = Math.max(0.3, k * 0.995 * (width(nav) - fix) / (need() - fix));
nav.style.setProperty('--step-k', k.toFixed(3));
}
WandHome.stepLine();
};
WandHome.fitSign = function () {
const sign = document.getElementById('save-state'), wall = document.getElementById('home-wall-pick');
if (!sign || !wall) return false;
const was = sign.classList.contains('is-below'), right = e => e.getBoundingClientRect().right;
sign.classList.remove('is-below');
const short = !sign.hidden && getComputedStyle(sign).position !== 'absolute' && (right(sign) > right(sign.parentElement) + 0.5 || right(wall.querySelector('span')) > right(wall) + 0.5);
sign.classList.toggle('is-below', short);
return was !== short;
};
function _whKeyOpens(e) {
const s = e.currentTarget, key = /^(Arrow(Up|Down|Left|Right)|Home|End|PageUp|PageDown)$/.test(e.key) || (e.key.length === 1 && e.key !== ' ');
if (!key || e.ctrlKey || e.metaKey || e.altKey || !s.showPicker) return;
try { if (s.matches(':open')) return; } catch { /* a browser that does not know ":open" gives its open list the keys itself */ }
e.preventDefault();
try { s.showPicker(); } catch { /* not allowed now: nothing opens and nothing changes */ }
}
WandHome.putAway = function () {
for (const [ids, box] of [['#home-size-all', '.home-sizes-row'], ['#studs-next', '.studs-field'], ['#hc-drop, #hc-side', '.nail-form']]) {
for (const i of document.querySelectorAll(ids)) {
if (box === '.nail-form' ? WandHome.view() === 'picture' && !!WandCard.frame() && 'homeSettings' in document.body.dataset : i.checkVisibility()) continue;
if (i.value !== i.defaultValue) i.value = i.defaultValue;
i._waTyped = false;
WandHome.fieldError(i, null, box);
}
}
};
WandHome.update = function () {
WandHome._fillNote();
if (window.zoneSaidCheck) zoneSaidCheck();                   // the message about a window ends with the wall it is on (zones-ui.js)
if (window.WandWarn) WandWarn.check();                       // job 38: signs, number and page
if (window.WandReady) WandReady.check();                     // H7: every picture measured, once per plan
if (!WandHome.on() || !document.getElementById('home-start')) return;
const view = WandHome.view();
if (document.body.dataset.homeView === 'picture' && view !== 'picture' && window.WandFull) WandFull.leave(document.querySelector('.app-body > .panel-right'), WandFull._vel);
document.body.dataset.homeView = view;
document.body.dataset.homePart = (view === 'settings' && WandHome._settings) || '';
if (view === 'settings') setLeftSidebarTab(WandHome._settings === 'types' ? 'assets' : 'project');
document.body.dataset.homeFigures = WandHome._figures ? 'on' : 'off';
document.body.dataset.homeSheet = WandHome._sheet || 'none';
document.body.dataset.homeSheetSize = WandHome._big ? 'large' : 'medium';
if (WandHome._wall && !document.getElementById('home-start').checkVisibility()) WandHome._wall = false;      // "Mehr" closed over the open form: "Fertig" there is not "Übernehmen"
const wall = document.getElementById('home-wall-pick');
if (wall) {
const name = `Wand ${WandRoom.letter(state, state.activeWallId) || 'A'}`, t = wall.querySelector('span'), c = WandHome.wallFill(), choice = wall.querySelector('select'), opts = _whWallPick();
if (t.textContent !== name) t.textContent = name;
if (choice._html !== opts) choice.innerHTML = choice._html = opts;
if (wall._color !== c) wall.firstElementChild.style.background = wall._color = c;
}
const pick = document.getElementById('home-idea-pick');
if (pick) {
const opts = _whIdeaPick();
if (pick._html !== opts) pick.innerHTML = pick._html = opts;
const v = WandVariants.list(state).find(x => x.id === state.activeVariantId);
pick.title = v ? v.name : 'Deine Wand';
}
const grab = document.querySelector('.home-sheet-grab');
if (grab) grab.setAttribute('aria-label', WandHome._big ? 'Blatt kleiner' : 'Blatt grösser');
if (WandHome._sheet === 'frames' || WandHome._sheet === 'poster') {
const own = document.querySelector('[data-home="own-size"]');
if (own && own.getAttribute('aria-expanded') !== String(!!WandHome._ownSize)) document.querySelector('#home-sheet .home-sheet-body').innerHTML = _whSheet(WandHome._sheet);
}
for (const [id, html] of [['home-start', _whStart()], ['home-ask', _whAsk()]]) {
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
if (window.WandFull) WandFull.bar();
if (window.WandRoomPage) WandRoomPage.draw();
for (const b of document.querySelectorAll('#home-sheet .hs-seg')) if (b.querySelector('[data-home^="as:"]')) b.hidden = WandMotifs.emptyFrames().length > 0;      // an empty one is filled first, as what it is
if (WandHome._sheet === 'pictures') {                 // the pictures stay in view on a computer: what hangs, and what waits, is said anew
const key = [state.imageAssets.length, ...state.frames.map(f => f.imageAssetId || '').sort()].join('|');
if (WandHome._poolKey !== key) { WandHome._poolKey = key; WandImagePool.renderStrip(); }
}
if (WandHome._sheet === 'ideas') WandIdeas.draw();
if (!WandHome._sheet && view === 'start' && getEditMode() !== 'zones' && window.WandFull && WandFull.wide() && !(window.WandSelect && WandSelect.on)) WandHome.tool('pictures', true);      // the column is never empty
WandHome.putAway();
WandTour.check();
};
WandHome.act = function (what) {
if (what === 'tool:ideas' && (!WandIdeas.open() || WandFull.wide())) WandIdeas.show('ideen');
else if (what.startsWith('tool:')) WandHome.tool(WandHome._sheet !== what.slice(5) || WandFull.wide() ? what.slice(5) : null);
else if (what === 'sheet-close') WandHome.tool(null);
else if (what === 'sheet-size') { WandHome._big = !WandHome._big; WandHome.update(); }
else if (what.startsWith('type:')) { const t = _whTypes().find(q => q.id === what.slice(5)); if (t) WandHome.addFrame(t.outerWidthCm || t.shortSide, t.outerHeightCm || t.longSide, t); }
else if (what.startsWith('size:')) { const [w, h] = what.slice(5).split('x').map(Number); WandHome.addFrame(w, h, null, WandHome._sheet === 'poster' ? WandHome._bare : 'frame'); }
else if (what.startsWith('bare:')) { WandHome._bare = what.slice(5); document.querySelector('#home-sheet .home-sheet-body').innerHTML = _whSheet('poster'); document.querySelector(`[data-home="${what}"]`).focus({ preventScroll: true }); }
else if (what.startsWith('as:')) { WandHome._as = what.slice(3); for (const b of document.querySelectorAll('[data-home^="as:"]')) b.setAttribute('aria-pressed', String(b.dataset.home === what)); }
else if (what === 'own-size') { WandHome._ownSize = !WandHome._ownSize; WandHome.update(); document.getElementById('hs-own-w')?.focus(); }
else if (what.startsWith('click:')) { const id = what.slice(6); if (WandHome._sheet === 'menu' && id !== 'btn-redo') WandHome.tool(null); document.getElementById(id)?.click(); }
else if (what === 'motifs') WandMotifs.open();
else if (what.startsWith('step:')) WandHome.step(what.slice(5));
else if (what === 'room') WandRoomPage.enter(WandRoomPage.first());
else if (what === 'select') { if (WandHome._sheet) WandHome.tool(null); WandSelect.start(); }
else if (what.startsWith('zone-tab:')) WandFull.zoneTab(what.slice(9));
else if (what === 'templates') WandIdeas.show('vorlagen');
else if (what === 'templates-all') WandTemplatesUI.open();
else if (what === 'furniture') WandFurnitureUI.open();
else if (what === 'upload') WandImagePool.openFilePicker();
else if (what === 'compare') { openVariantCompare(); setVariantCompareView('side'); }
else if (what === 'idea') createVariant();
else if (what === 'tour') WandTour.start();
else if (what.startsWith('tone-')) { WandTone.set(what.slice(5)); WandHome.toneMark(); }      // the menu stays open: the change is seen at once
else if (what === 'wall') { WandHome._wall = true; WandHome.update(); document.getElementById('home-wall-width')?.select(); }
else if (what === 'figures') {
if (WandHome._sheet === 'menu') WandHome.tool(null);
WandHome._figures = !WandHome._figures;
if (window.WandList && WandList.on() && (state.selectedFrameIds.size || state.selectedFrameId)) selectFrame(null);      // the list first, then a picture
WandHome.update(); render();
}
else if (what === 'pool') WandHome.tool('pictures');           // the pool is the sheet "Bilder"
else if (what === 'ideas') WandIdeas.show('ideen');
else if (what.startsWith('part:') || what === 'start') {
if (window.WandRoomPage && WandRoomPage.on && !WandRoomPage.leave()) return;
if (WandHome._sheet) WandHome.tool(null);
WandHome._settings = what === 'start' ? null : what.slice(5);
if (window.setEditMode && getEditMode() === 'zones') setEditMode('frames');
if (state.selectedFrameIds.size || state.selectedFrameId) selectFrame(null);
WandHome.update();
document.querySelector(what === 'start' ? '#btn-header-more' : '#btn-home-back')?.focus({ preventScroll: true });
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
ideas.id = 'home-ideas'; ideas.className = 'home-ideas'; ideas.hidden = true;      // never seen: the pool lives here while the sheet "Bilder" is closed
ideas.innerHTML = '<div id="home-pool-panel"></div>';
body.after(ideas);
const pool = document.getElementById('image-strip');
document.getElementById('home-pool-panel').append(pool);
pool.setAttribute('role', 'none'); pool.removeAttribute('aria-label');      // the sheet around it has the name
const back = label => {
const b = document.createElement('button');
b.type = 'button'; b.className = 'home-link home-back'; b.dataset.home = 'start'; b.textContent = label;
return b;
};
const toCards = back('Fertig'); toCards.id = 'btn-home-back';
left.prepend(toCards);
right.prepend(back('Fertig'));
document.querySelector('.canvas-toolbar').hidden = true;
document.querySelector('.wall3d-color-label')?.remove();                   // never to be seen here: the colour of the wall is chosen in "Dein Raum"
const more = document.getElementById('header-secondary'), fig = document.createElement('button');
fig.type = 'button'; fig.id = 'btn-home-figures'; fig.className = 'btn btn-secondary'; fig.dataset.home = 'figures';
fig.title = 'Masse, Bohrpunkte und Regeln auch ohne Auswahl zeigen'; fig.textContent = 'Masse anzeigen';
more.prepend(fig, document.getElementById('view-menu'));
const view = document.createElement('div'), space = document.createElement('button');
view.id = 'wall-view'; view.className = 'wall-view';
space.type = 'button'; space.id = 'btn-wall-3d'; space.className = 'btn btn-secondary'; space.textContent = '3D';
space.addEventListener('click', () => WandFull.look(Wand3D.wanted() ? 'ganz' : '3d'));      // what it says: WandFull.update
view.append(space);
document.getElementById('svg-wrapper').append(view);
const closeWall = () => { WandHome._wall = false; WandHome.update(); document.querySelector('[data-home="wall"]')?.focus({ preventScroll: true }); };
const takeWallSize = () => {
const at = (id, now) => { const t = document.getElementById(id); return t.value === t.defaultValue ? now : WandUnits.getInputValue(t); };      // untouched: the exact size stays
const w = at('home-wall-width', state.wall.width), h = at('home-wall-height', state.wall.height), bad = wallSizeProblem(w, h);
if (bad) { const i = document.getElementById(`home-wall-${bad.field}`); WandHome.fieldError(i, bad.text, '.home-wall'); i.select(); return false; }
return setWallSize(w, h, !!document.getElementById('home-wall-width').dataset.typed || w !== state.wall.width);
};
const onStartSubmit = e => {
e.preventDefault();
if (e.target.id === 'home-sizes') {
const i = document.getElementById('home-size-all'), cm = WandUnits.readFigure(i), no = WandHang.sizeAll(cm);
if (no) { WandHome.fieldError(i, no, '.home-sizes-row'); i.select(); }
return;
}
if (e.target.id === 'home-wall-form' && takeWallSize()) closeWall();      // the studs have forms of their own (studs.js)
};
document.addEventListener('input', e => { if (/^(home|room)-wall-width$/.test(e.target.id) || e.target.matches('#room-page [data-stud-width], #room-pane-ein :is([data-built-f="left"], [data-built-f="right"], [data-built-f="top"], [data-built-f="bottom"])')) { if (e.inputType === 'historyUndo' && e.target.value === e.target.defaultValue) delete e.target.dataset.typed; else e.target.dataset.typed = '1'; } });      // the browser took all of it back: nothing was typed
start.addEventListener('submit', onStartSubmit);
start.addEventListener('keydown', e => { if (e.key === 'Escape' && WandHome._wall) { e.stopPropagation(); closeWall(); } });
const onward = e => {
const t = document.getElementById('wand-toast-pool');
if (t && t.classList.contains('show') && !t.contains(e.target) && !(e.target.closest && e.target.closest('#home-task-guard')) && !((e.type === 'pointerdown' || e.key === 'Enter' || e.key === ' ') && window.WandIdeas && WandIdeas.again(e.target)) && e.key !== 'Tab' && e.key !== 'Shift' && !(_heldShown && /^Arrow/.test(e.key || ''))) WandImagePool._toastDismiss();      // the same arrow again: "Eine Regel hält …" stays instead of flickering (app.js closes it)
};
document.addEventListener('pointerdown', onward, true);
document.addEventListener('keydown', onward, true);
const FIGURE = 'input[type="number"], input[inputmode="decimal"], input[inputmode="numeric"], input[data-figure]';
let fresh = null, away = null, entered = null, due = null;      // fresh: marked by the app, and no key or click in it since
const mark = () => { const t = due; due = null; if (t && t === document.activeElement && !t.disabled) t.select(); };
window.addEventListener('blur', () => { away = document.activeElement; });
document.addEventListener('focusin', e => { const t = e.target, back = t === away; away = null; if (back) return; if (t.matches && t.matches(FIGURE) && !t.readOnly && !t.disabled) { fresh = t; entered = null; t.select(); } });
document.addEventListener('click', e => {
const t = fresh;
if (!t || e.target !== t) return;                    // a click elsewhere (the one that opened the field) does not use it up
fresh = null;
if (t === entered && e.pointerType === 'touch') return;      // after "Enter" a finger needs no help, marking again would cost it one tap more to the caret
due = t;
if (e.pointerType === 'touch') mark(); else setTimeout(mark, 0);
}, true);
window.addEventListener('keydown', () => { mark(); fresh = null; }, true);
document.addEventListener('change', e => { const t = e.target; if (t.matches && t.matches(FIGURE)) setTimeout(() => { if (t === document.activeElement && !t.disabled) { fresh = entered = t; t.select(); } }, 0); }, true);
document.addEventListener('click', e => {
const b = e.target.closest('[data-home]');
if (b) WandHome.act(b.dataset.home);
});
const dock = document.createElement('nav');
dock.id = 'home-dock'; dock.className = 'home-dock'; dock.setAttribute('aria-label', 'Werkzeuge');
dock.innerHTML = '<div class="home-tools">' + [['pictures', 'photo', 'Bilder'], ['frames', 'frame-add', 'Rahmen'], ['poster', 'poster', 'Poster'], ['furniture', 'furniture', 'Möbel'], ['ideas', 'ideas', 'Ideen']]
.map(([k, i, t]) => `<button type="button" class="home-tool" data-home="tool:${k}">${WandIcons.svg(i, 24)}<span>${t}</span></button>`).join('') + '</div>'
+ '<div class="zone-tabs" role="group" aria-label="Möbel einstellen">' + [['size', 'ruler', 'Grösse'], ['place', 'move', 'Lage']]
.map(([k, i, t]) => `<button type="button" data-zone-tab="${k}" data-home="zone-tab:${k}" aria-pressed="false">${WandIcons.svg(i, 24)}<span>${t}</span></button>`).join('')
+ `<button type="button" id="btn-focus" aria-pressed="false" title="Das Gewählte gross zeigen">${WandIcons.svg('focus', 24)}<span>Fokus</span></button></div>`;      // no tab: it opens no sheet (home-focus.js)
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
const wallPick = document.createElement('div');
wallPick.id = 'home-wall-pick'; wallPick.className = 'home-wall-pick';
wallPick.innerHTML = '<i aria-hidden="true"></i><span aria-hidden="true"></span><select id="home-wall-choice" aria-label="Wand"></select>';
document.querySelector('.app-header h1').after(wallPick, pick);
const choice = wallPick.querySelector('select');
choice.addEventListener('keydown', _whKeyOpens); pick.addEventListener('keydown', _whKeyOpens);
choice.addEventListener('change', () => {
const v = choice.value;
choice._html = null;                                        // what the list shows is told anew: "Neue Wand" may be refused (Gratis)
if (v === '+new') WandRoomUI.addSide('right');
else if (v) WandRoomUI.go(v);
WandHome.update();
});
const steps = document.createElement('nav');
steps.id = 'home-steps'; steps.className = 'home-steps'; steps.setAttribute('aria-label', 'Schritte');
steps.innerHTML = '<button type="button" id="btn-step-room" data-home="step:room">Messen</button><button type="button" id="btn-step-design" data-home="step:design">Gestalten</button><button type="button" id="btn-step-hang" data-home="step:hang" data-insight="hang-entry">Hängen</button>';
document.querySelector('.app-header').prepend(steps);
WandHome.stepMark();
const fits = new ResizeObserver(() => requestAnimationFrame(WandHome.fitSteps));      // in the next frame: an observer that changes what it observes reports an error
for (const e of [steps, ...steps.children]) fits.observe(e);
const sign = document.getElementById('save-state');             // the same for "Nicht gespeichert" beside wall and idea
if (sign) {
const signFits = new ResizeObserver(() => requestAnimationFrame(() => {
if (!WandHome.fitSign()) return;
if (window.WandFull) WandFull.task();                        // the small bar and a message keep clear of it
if (document.querySelector('.wand-pool-toast.show')) WandImagePool._toastPlace();
}));
for (const e of [sign, sign.parentElement, wallPick]) signFits.observe(e);
}
addEventListener('resize', WandHome.fitSteps);
document.fonts?.ready.then(WandHome.fitSteps);
WandHome.fitSteps();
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
if (WandHome.addFrame(w, h, null, WandHome._sheet === 'poster' ? WandHome._bare : 'frame')) { WandHome._ownSize = false; WandHome.update(); }
});
sheet.addEventListener('keydown', e => { if (e.key === 'Escape' && WandHome._sheet) { e.stopPropagation(); WandHome.tool(null); } });
document.getElementById('btn-header-more')?.addEventListener('click', e => {
if (!WandHome.small()) return;
e.preventDefault(); e.stopImmediatePropagation();
WandHome.tool(WandHome._sheet === 'menu' ? null : 'menu');
}, true);
WandImagePool.renderStrip();                           // drawn before this file was there: now with its own header
WandHome.update();
})();
