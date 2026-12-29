// ============================================================
// WANDKOMPOSITION — Arrangement of the Zuhause app
// ============================================================
// Only on pages with <html data-app="home"> (zuhause.html, gratis.html);
// on every other page this file does nothing. Look: theme-home.css,
// reasons: docs/DESIGN.md.
//
// One column on the left shows one of three things (body[data-home-view]):
//
//   start     cards: own photos (Gratis: Motive), Vorlagen, Möbel, museum works
//   picture   the inspector of the selected picture or zone
//   settings  the full left panel (Projekt, Ebenen, Assets)
//
// The column keeps its width, so the wall never jumps. The tools stand in the
// bar (Bilder, Rahmen, Möbel, Ideen) and open one sheet, #home-sheet; the ideas
// in it are home-ideas.js, the picture pool image-strip*.js. The header has one
// row (job 51): the three steps, undo, menu; on its side and on a computer also
// the lists of walls and ideas. Nothing here holds data: it calls the same
// functions as the other pages and reads `state`.
// ============================================================

window.WandHome = window.WandHome || {};

WandHome.on = () => document.documentElement.dataset.app === 'home';
WandHome._settings = null;    // a part of the panel on the left, alone: 'insight' (what is counted). "Alle Einstellungen" is gone (job 35)

/** 'picture' while something is selected, else what the user chose. */
WandHome.view = function () {
  if (window.WandRoomPage && WandRoomPage.on) return 'start';      // what is chosen in "Dein Raum" has its figures in that sheet
  const zone = window.getEditMode && getEditMode() === 'zones';
  // Choosing several (home-select.js): the view stays as it was, so the wall does not jump between taps.
  if (window.WandSelect && WandSelect.on) return WandSelect._view || 'start';
  if (zone || (state.selectedFrameIds && state.selectedFrameIds.size) || state.selectedFrameId) return 'picture';
  return WandHome._settings ? 'settings' : 'start';
};

/** A wall's colour in the plan: its own (wall.color), else the usual off-white. `d`: another wall's data. */
WandHome.wallFill = function (d) {
  const c = WandHome.on() && (d || state).wall && (d || state).wall.color;
  return /^#[0-9a-fA-F]{6}$/.test(c || '') ? c : '#fdfbf5';
};
/** How light a wall's colour is (`d`: another wall's data, else the open one): relative luminance, 0 black to 1 white. Below WALL_DARK a light edge reads better on it than a dark one. */
WandHome.WALL_DARK = 0.18;
WandHome.wallLum = function (d) {
  const hex = WandHome.wallFill(d), c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};

/**
 * The plan shows the wall as it will look: no measures, drill points, rules
 * or name plates. A selected picture shows its own figures and its gaps to
 * the neighbours; everything appears with "Masse".
 * @param {object} [f] a picture; without it: the wall around the pictures
 */
WandHome._figures = false;
WandHome.calm = function (f) {
  if (!WandHome.on() || (WandHome._figures && !(window.WandList && WandList.on()) && !(window.WandRoomPage && WandRoomPage.on))) return false;      // "Dein Raum" never shows the figures of the pictures
  return !(f && state.selectedFrameIds.has(f.id));
};

/** Things in the room as seen, outlets and switches behind the furniture; planning aids are left out. */
WandHome.roomSvg = function (map) {
  const order = ['niche', 'outlet', 'switch', 'window', 'door', 'furniture'];          // a niche is part of the wall: behind everything
  return WandZones.list(state).filter(z => order.includes(z.kind)).sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))
    .map(z => (z.kind === 'niche' ? WandShape.nicheSvg(...map(z)) : WandFurniture.frontSvg(z, ...map(z)))).join('');
};

/** Say what is wrong right under the field (null: nothing is). Goes away with the next key. One message at a time: when it goes, the field beside it that is still wrong says its own again. */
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

/** Sizes nobody confirmed yet, for all pictures at once (home-hang.js). */
function _whSizes() {
  const n = WandHang.open().length;
  if (!n) return '';
  const long = Math.max(...WandHang.open().map(f => Math.max(f.width, f.height)));
  return `<form class="home-sizes" id="home-sizes" novalidate><h3>${n === 1 ? 'Wie gross ist dein Bild?' : `Wie gross sind deine ${n} Bilder?`}</h3>
      <p id="home-sizes-how">Angenommen sind ${WandUnits.formatLength(long, 0)} für die längere Seite, mit Rahmen. ${n === 1 ? 'Miss nach, bevor du bohrst.' : 'Sind sie verschieden gross, tippe sie einzeln an.'}</p>
      <div class="home-sizes-row"><label class="nail-field"><input ${WandUnits.tape() ? WandUnits.figureAttrs(long) : `type="number" step="0.1" value="${WandUnits.formatValue(long, 0)}"`} id="home-size-all" aria-label="Längere Seite" aria-describedby="home-sizes-how"><span>${WandUnits.fieldUnit()}</span></label><button type="submit" class="btn btn-primary">${n === 1 ? 'Übernehmen' : 'Für alle'}</button></div></form>`;
}

/** The open questions (sizes nobody confirmed, measuring) stand above the tools, not in a menu. */
function _whAsk() {
  const open = `${_whSizes()}${window.WandInsight ? WandInsight.card() : ''}`.trim();
  return open && `<h2 class="visually-hidden">Offene Fragen</h2>${open}`;
}

/* ------------------------------------------------------------
   The bar offers four tools (Bilder, Rahmen, Möbel, Vorlagen); a tool opens
   one sheet, only that sheet scrolls. Everything else (walls, projects,
   settings) is behind the place in the header (home-ort.js). Vorlagen and Möbel open their own dialogs. Computer
   and iPad on its side: the sheet is a column that is always there.
   ------------------------------------------------------------ */
WandHome._sheet = null;       // 'frames' | 'pictures' | 'ideas' while a sheet is open
WandHome._big = false;        // the sheet pulled up
WandHome.phone = () => matchMedia('(max-width: 760px)').matches;          // upright
/** Bar, sheets and "•••": every size of Zuhause and Gratis since the Studio look (home-full.js). */
WandHome.small = () => WandHome.on();
/** Usual frame sizes (cm, picture upright): a tap hangs an empty frame. */
WandHome.SIZES = [[13, 18], [21, 30], [30, 40], [40, 50], [50, 70], [70, 100], [21, 29.7, 'A4']];

/** An empty frame of w × h at the nearest free place; it is not selected, so the next size can follow. */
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

/** The one chosen frame, when it is empty (job 4). */
WandHome._emptyChosen = function () {
  const ids = state.selectedFrameIds && state.selectedFrameIds.size ? [...state.selectedFrameIds] : state.selectedFrameId ? [state.selectedFrameId] : [];
  const f = ids.length === 1 ? state.frames.find(fr => fr.id === ids[0]) : null;
  return f && !frameHasImage(f) ? f : null;
};

/** The empty frame a tap in "Deine Bilder" fills: the chosen one, or the one the phone's sheet was opened for. */
WandHome.fillTarget = function () {
  if (!WandHome.on()) return null;
  const f = WandHome._emptyChosen() || (WandHome._sheet === 'pictures' && WandHome._fillFor ? state.frames.find(fr => fr.id === WandHome._fillFor) : null);
  return f && (!frameHasImage(f) || (WandHome._sheet === 'pictures' && f.id === WandHome._swapFor)) ? f : null;      // _swapFor: opened from the card, to exchange its photo
};

/** Put a picture of "Deine Bilder" into that frame: one undo step, said with "Rückgängig"; the phone shows the picture's card. */
WandHome.fill = function (assetId) {
  const f = WandHome.fillTarget();
  const card = document.querySelector(`.image-asset-card[data-asset-id="${CSS.escape(assetId)}"] .image-asset-thumb`) || document.querySelector(`.image-asset-card[data-asset-id="${CSS.escape(assetId)}"]`);
  const from = card && card.checkVisibility() ? card.getBoundingClientRect() : null, img = card && card.querySelector('img');
  if (!f || !WandImagePool.applyAssetToFrame(assetId, f.id)) return false;
  WandHome._fillFor = WandHome._swapFor = null;
  WandImagePool.clearSelection();
  if (WandHome._sheet === 'pictures') WandHome.tool(null);
  selectFrame(f.id);
  refreshUI();
  WandHome._flyIn(from, img ? img.currentSrc || img.src : null, f.id);
  WandImagePool.showUndoToast(`Das Bild ist jetzt in ${WandChecks.called(f)}.`, () => undo(), 6000);
  return true;
};

/**
 * H8: the picture flies from its card into the frame: a copy of the thumbnail goes from the card's place to the
 * frame's and grows to its size (at most 300 ms, the spring). A tap, a key or a scroll ends it at once; with
 * reduced motion, or when the card was not on screen, nothing flies. Only the look: the frame is filled before.
 */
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

/** Over the pictures in the sheet "Bilder" (4a): which frame a tap fills. */
WandHome._fillNote = function () {
  const sheet = WandHome._sheet === 'pictures' && document.getElementById('hs-pool'), pool = document.getElementById('image-strip');
  const before = sheet || (pool && pool.closest('#home-pool-panel') ? pool : null);
  const find = document.getElementById('hs-find');
  if (find) find.hidden = !(state.imageAssets || []).length;
  let note = document.getElementById('hs-fill');
  const f = WandHome.on() ? WandHome.fillTarget() : null;
  if (!f || !before) { note?.remove(); return; }
  if (!note) { note = document.createElement('p'); note.id = 'hs-fill'; note.className = 'pool-fill'; }
  if (note.nextElementSibling !== before) before.before(note);
  const text = `Bild antippen, es kommt in ${WandChecks.called(f)}.`;
  if (note.textContent !== text) note.textContent = text;
};

/** What is typed in the field over "Deine Bilder"; it narrows the pool together with the chips. Gone when the sheet is opened anew. */
WandHome.poolFind = '';
const _whPlain = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss');
/** Every word typed is somewhere in the name, the file or the artist (image-strip-rating.js). */
WandHome.poolHas = function (a) {
  const words = _whPlain(WandHome.poolFind).split(/\s+/).filter(Boolean), m = words.length && a.motifId ? WandMotifs.find(a.motifId) : null, text = words.length ? _whPlain([a.displayName, a.fileName, m && m.title, m && m.artist].filter(Boolean).join(' ')) : '';
  return words.every(w => text.includes(w));
};
WandHome._findPool = function (text) {
  WandHome.poolFind = text;
  if (state.ui.selectedAssetIds && state.ui.selectedAssetIds.size) WandImagePool.clearSelection();      // what is chosen could be out of sight, and "Löschen" is about it
  WandImagePool.renderStrip();
  const n = WandImagePool.getVisibleAssetIds().length, said = document.getElementById('hs-find-said');
  if (said) said.textContent = !text.trim() ? '' : n === 1 ? '1 Bild gefunden' : `${n} Bilder gefunden`;
};
document.addEventListener('input', e => { if (e.target.id === 'hs-find-text') WandHome._findPool(e.target.value); });
document.addEventListener('focusin', e => { if (e.target.id === 'hs-find-text' && !WandHome._big && !WandFull.sideways()) { WandHome._big = true; WandHome.update(); } });      // what is found stands above the keyboard
document.addEventListener('keydown', e => {
  if (e.target.id !== 'hs-find-text') return;
  if (e.key === 'Enter') e.target.blur();
  else if (e.key === 'Escape' && e.target.value) { e.preventDefault(); e.stopPropagation(); e.target.value = ''; WandHome._findPool(''); }
}, true);

/** The frames somebody has made or taken over from IKEA: of this project, then those for all projects. */
const _whTypes = () => { const g = WandFrameTypes.findFrameTypesGroupedBySource(state); return [...(g.project || []), ...(g.user || [])]; };

/** A row of choices of which one holds ("Poster | Leinwand"). */
const _whSeg = (act, now, list, label) => `<div class="hs-seg" role="group" aria-label="${label}">${list.map(([id, t]) => `<button type="button" data-home="${act}:${id}" aria-pressed="${id === now}">${t}</button>`).join('')}</div>`;
/** The form for a size of one's own; `what`: whose width it is. */
const _whOwn = what => `<form class="hs-own" id="hs-own" novalidate><label>${what}breite (${WandUnits.fieldUnit()})<input ${WandUnits.figureAttrs(null)} id="hs-own-w" placeholder="z. B. ${WandUnits.tape() ? '1′ 6″' : '45'}"></label>
        <label>${what}höhe (${WandUnits.fieldUnit()})<input ${WandUnits.figureAttrs(null)} id="hs-own-h" placeholder="z. B. ${WandUnits.tape() ? '2′' : '60'}"></label><button type="submit" class="btn btn-primary">Platzieren</button></form>`;
WandHome._bare = 'poster';          // what the sheet "Poster" makes: 'poster' | 'canvas'
WandHome._as = 'frame';             // what a new picture of the pool comes in, when no empty one waits

/** A size as a small frame in its true proportion, the longer side always as long; then what one of one's own is. */
const _whLook = (w, h) => { const k = 52 / Math.max(w, h), r = v => Math.round(v * k * 10) / 10; return `<i style="width:${r(w)}px;height:${r(h)}px" aria-hidden="true"></i>`; };
const _whLooks = (kind, list, label) => `<div class="hs-sizes is-looks" data-look="${kind}" role="group" ${label}>${list.map(([w, h, text, say]) => `<button type="button" class="hs-size" data-home="size:${w}x${h}" aria-label="${escHtml(say)}">${_whLook(w, h)}<span>${text}</span></button>`).join('')}
        <button type="button" class="hs-size" data-home="own-size" aria-expanded="${WandHome._ownSize ? 'true' : 'false'}"><i class="is-own" aria-hidden="true">${WandIcons.svg('plus', 22)}</i><span>Eigene</span></button></div>`;

function _whSheet(kind) {
  if (kind === 'poster') {
    const k = WandHome._bare, own = WandHome._ownSize, sizes = WandUnits.isImperial() ? WandCard.FORMATS_INCH.map(([a, b]) => [a * 2.54, b * 2.54, `${a}×${b}`]) : WandKind.SIZES[k];
    return `${_whSeg('bare', k, [['poster', 'Poster'], ['canvas', 'Leinwand']], 'Art')}
      ${_whLooks(k, sizes.map(([w, h, name]) => [w, h, name || `${w}×${h}`, `${WandKind.WORD[k]} ${WandUnits.formatDimensions(w, h)}`]), 'aria-label="Grösse"')}
      ${own ? _whOwn(k === 'poster' ? 'Poster' : 'Bild') : ''}
      <p class="hs-note">${k === 'poster' ? 'Ein Poster wird geklebt und braucht kein Loch. Das Bild kommt später hinein.' : 'Eine Leinwand hat keinen Rahmen und braucht einen Aufhänger. Das Bild kommt später hinein.'}</p>`;
  }
  if (kind === 'frames') {
    return `<p class="hs-label" id="hs-sizes-label">Bildgrösse</p>
      ${_whLooks('frame', WandHome.SIZES.map(([w, h, name]) => [w, h, name || `${w}×${h}`, `${name ? name + ', ' : ''}${WandUnits.formatDimensions(w, h)}`]), 'aria-labelledby="hs-sizes-label"')}
      ${WandHome._ownSize ? _whOwn('Bild') : ''}
      ${_whTypes().length ? `<div class="hs-types hs-sizes is-looks" data-look="frame" role="group" aria-label="Eigene Rahmen">${_whTypes().map(t => { const w = t.outerWidthCm || t.shortSide, h = t.outerHeightCm || t.longSide; return `<button type="button" class="hs-size" data-home="type:${escHtml(t.id)}" title="${escHtml(t.name)}" aria-label="${escHtml(`${t.name}, ${WandUnits.formatDimensions(w, h)}`)}">${_whLook(w || 1, h || 1)}<span>${escHtml(t.name)}</span></button>`; }).join('')}</div>` : ''}
      <div class="hs-kinds pl-rows"><button type="button" class="hf-row" data-home="click:btn-ikea-catalog"><span>IKEA-Rahmen</span></button><button type="button" class="hf-row" data-home="part:types"><span>Eigene Rahmen</span></button></div>`;
  }
  if (kind === 'pictures') {
    const free = window.WandPlan && WandPlan.isFree();
    return `<div class="hs-acts"><button type="button" class="btn btn-secondary" data-home="motifs">Werke aus Museen</button>
      <button type="button" class="btn btn-primary" id="btn-home-upload" data-home="upload">${free ? 'Eigene Fotos' : '+ Fotos'}</button></div>${_whSeg('as', WandHome._as, [['frame', 'Im Rahmen'], ['poster', 'Als Poster'], ['canvas', 'Auf Leinwand']], 'So kommen neue Bilder an die Wand')}<label class="hs-find" id="hs-find" hidden>${WandIcons.svg('search', 20)}<input type="search" id="hs-find-text" placeholder="Name suchen" aria-label="In deinen Bildern suchen" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search"></label><p class="visually-hidden" role="status" id="hs-find-said"></p><div class="hs-pool" id="hs-pool"></div>`;
  }
  return WandIdeas.html();
}

const _WH_TITLE = { frames: 'Rahmen', poster: 'Poster', pictures: 'Deine Bilder', ideas: 'Ideen' };

/** Open a tool (null closes the sheet, `quiet`: without taking the focus). Vorlagen are a part of "Ideen", Möbel has its own dialog. */
WandHome.tool = function (kind, quiet) {
  if (kind === 'templates') { WandIdeas.show('vorlagen'); return; }
  if (kind === 'furniture') { WandHome.tool(null); WandFurnitureUI.open(); return; }
  if (kind === 'menu') { WandOrt.open(); return; }                // "•••" is gone; what it held is behind the place in the header
  const sheet = document.getElementById('home-sheet');
  if (!sheet) return;
  if (kind && !quiet && window.WandRoomPage && WandRoomPage.on && !WandRoomPage.leave()) return;      // "Mehr" from inside "Dein Raum": everything in it is about the wall with its pictures
  const up = !!window.WandBlatt && WandBlatt.up && WandBlatt.up();      // tiles are there: the sheet takes their place without rising
  if (kind && !quiet && window.WandBlatt && WandBlatt.tooled) WandBlatt.tooled(kind);
  // Job 4: "Deine Bilder" opened for an empty frame remembers it, so a tap on a picture fills it.
  const empty = WandHome._emptyChosen();
  WandHome._swapFor = null;
  if (WandHome.poolFind && !(kind === 'pictures' && WandHome._sheet === kind)) { WandHome.poolFind = ''; WandImagePool.renderStrip(); }      // the field is made anew, the pool is whole again
  if (kind !== 'pictures') WandHome._fillFor = null;
  else if (empty) WandHome._fillFor = empty.id;
  if (kind && window.setEditMode && getEditMode() === 'zones') setEditMode('frames');
  if (window.WandArrange && (kind !== 'ideas' || WandHome._sheet !== 'ideas')) WandArrange._only = kind === 'ideas' && state.selectedFrameIds.size > 1 ? [...state.selectedFrameIds] : null;
  if (kind && (state.selectedFrameIds.size || state.selectedFrameId)) selectFrame(null);
  if (!kind && WandHome._sheet) WandFull.leave(sheet, WandFull._vel);
  if (kind && WandHome._settings) WandHome._settings = null;
  // The pool only changes places; its node and its listeners stay.
  const pool = document.getElementById('image-strip');
  if (WandHome._sheet === 'pictures' && kind !== 'pictures') document.getElementById('home-pool-panel').append(pool);
  const was = WandHome._sheet;
  WandHome._sheet = kind || null;
  WandHome._atRest = !!(kind && quiet);                 // the computer's column showing the pictures by itself
  WandHome._ownSize = false;
  if (!kind || kind === 'ideas') WandHome._big = false;      // "Ideen" has one height
  else if (window.WandMenue && WandMenue.on && WandMenue.on()) WandHome._big = kind === 'pictures' && (state.imageAssets || []).length > 0 && Math.min(innerWidth, innerHeight) < 600;      // phone: pictures stand under the ways to add, find and filter them; on a tablet they are in sight beneath the wall
  if (kind && kind !== was) {
    sheet.querySelector('.home-sheet-title').textContent = _WH_TITLE[kind];
    sheet.dataset.kind = kind;                           // on the sheet itself: its picture that glides away keeps the form
    WandIdeas.head(kind === 'ideas');
    const body = sheet.querySelector('.home-sheet-body');
    body.innerHTML = _whSheet(kind); body.scrollTop = 0;
    if (kind === 'pictures') { document.getElementById('hs-pool').append(pool); if (!state.ui.imageStripExpanded) WandImagePool.toggleStrip(true); }
    WandHome._fillNote();
  }
  WandHome.update();
  if (kind && !was && !up) WandFull.enter(sheet);
  if (quiet) return;
  if (kind) (sheet.querySelector('.home-sheet-done').checkVisibility() ? sheet.querySelector('.home-sheet-done') : sheet.querySelector('.home-sheet-body button'))?.focus({ preventScroll: true });
  else if (was) [document.querySelector(`[data-home="tool:${was}"]`), document.getElementById(was === 'ideas' ? 'btn-ort' : 'btn-plus'), document.querySelector('html[data-handy] #mn [data-mn="Dazu"]')].find(e => e && e.checkVisibility())?.focus({ preventScroll: true });
};

/** An idea as people see it everywhere (header, compare): "Idee A", with a name of its own "Idee A · Sofa". */
WandHome.ideaName = function (v, i) {
  const own = WandHome.ideaOwn(v);
  return `Idee ${String.fromCharCode(65 + i)}${own ? ` · ${own}` : ''}`;
};
/** The name a user gave it, '' while it has the one it came with. */
WandHome.ideaOwn = v => (!v || !v.name || /^(Deine Wand|Variante \d+|Idee \d+|Aktuelles Layout)$/.test(v.name) ? '' : v.name);

/** The ideas as a choice in the header (phone): switch, add one, compare. */
function _whIdeaPick() {
  const list = WandVariants.list(state), now = state.activeVariantId;
  const items = list.length ? list : [{ id: '', name: 'Deine Wand' }];
  // "Idee A" alone while the idea has its first name; a name of its own follows, short enough for the header.
  return items.map((v, i) => `<option value="${escHtml(v.id)}"${!v.id || v.id === now ? ' selected' : ''}>${escHtml(WandHome.ideaName(v, i))}</option>`).join('')
    + '<option value="+new">Neue Idee</option>' + (list.length > 1 ? '<option value="+compare">Ideen vergleichen</option>' : '');
}

/** A wall as people see it: "Wand B"; with a name of its own "Wand B · Fenster"; in another room than the open one "Flur · Wand A". */
function _whWallName(w) {
  const alone = WandWalls.wallsOf(state, w.roomId).length === 1, letter = WandRoom.letter(state, w.id) || (alone ? 'A' : ''), plain = !w.name || /^(Wand( \d+)?|Aktuelle Wand)$/.test(w.name);
  const name = !letter ? w.name || 'Wand A' : plain ? `Wand ${letter}` : `Wand ${letter} · ${w.name}`, open = WandWalls.active(state);
  const room = open && open.roomId !== w.roomId && WandWalls.rooms(state).find(r => r.id === w.roomId);
  return room ? `${room.name} · ${name}` : name;
}
WandHome.wallName = _whWallName;                                              // "Wände" in "Dein Raum" (room-ui.js) says the same

/**
 * All walls of the project in the one order they are offered in: the row of this room, what stands alone beside it, the other
 * rooms. `part`: 'row', 'loose', or the id of the other room.
 */
WandHome.walls = function () {
  const list = WandWalls.list(state), rooms = WandWalls.rooms(state), open = WandWalls.active(state), home = open && rooms.find(r => r.id === open.roomId);
  const row = r => ((r && r.row) || {}).wallIds || [], out = [];
  for (const r of [home, ...rooms.filter(r => r !== home)].filter(Boolean)) {
    const ids = row(r), at = w => (ids.includes(w.id) ? ids.indexOf(w.id) : ids.length);
    for (const wall of list.filter(w => w.roomId === r.id).sort((a, b) => at(a) - at(b))) out.push({ wall, part: r !== home ? r.id : ids.includes(wall.id) ? 'row' : 'loose', room: r.name });
  }
  return out;
};

/** The walls as a choice in the header, like the ideas: go to another one, or add one beside the open wall (job 48: what "Wand A" does now). */
function _whWallPick() {
  const walls = WandHome.walls().map(q => q.wall);
  return (walls.length ? walls.map(w => `<option value="${escHtml(w.id)}"${w.id === state.activeWallId ? ' selected' : ''}>${escHtml(_whWallName(w))}</option>`).join('') : '<option value="" selected>Wand A</option>')
    + (window.WandRoomUI && WandRoomUI.canAdd() ? '<option value="+new">Neue Wand</option>' : '');
}

/** The tools of "Deine Bilder" (image-strip-shell.js wires them): add, delete the chosen, filter. */
WandHome.poolHeader = function () {
  const n = state.ui.selectedAssetIds ? state.ui.selectedAssetIds.size : 0, min = state.ui.imageStripRatingMin || 0;
  // One row of chips, exactly one active (owner: "A · Filter-Chips"); none while there is nothing to filter.
  if (![0, 4, 5].includes(min)) state.ui.imageStripRatingMin = 0;                       // "ab 3, 2, 1" are no chips: back to all
  const now = state.ui.imageStripFilter === 'unused' ? 'unused' : String(min >= 5 ? 5 : min >= 4 ? 4 : 0), all = (state.imageAssets || []).length;
  const stars = n => `<span class="pool-stars" aria-hidden="true">${WandIcons.svg('star', 12).repeat(n)}</span>`;      // drawn stars, no symbol characters
  const chip = (v, text, name) => `<button type="button" class="pool-chip" data-pool-filter="${v}" aria-pressed="${v === now}"${name ? ` aria-label="${name}"` : ''}>${text}</button>`;
  return `<button id="image-strip-upload-btn" class="home-idea is-new" type="button" title="Fotos von deinem Gerät">+ Fotos</button>${all && window.WandBild && WandBild.on && WandBild.on() ? `<button type="button" class="pool-chip" data-pool-pick aria-pressed="${!!WandBild.picking}">Auswählen</button>` : ''}
    <span class="image-strip-spacer"></span>
    ${n ? '<button id="image-strip-delete-btn" class="btn btn-small btn-danger" type="button"></button>' : ''}
    ${all ? `<div class="pool-chips" role="group" aria-label="Bilder filtern">${chip('0', `Alle ${all}`)}${chip('5', stars(5), '5 Sterne')}${chip('4', stars(4) + '<span aria-hidden="true">+</span>', 'ab 4 Sternen')}${chip('unused', 'Noch nicht platziert')}</div>` : ''}`;
};

/**
 * The three modes in the bar (jobs 48, 93 and 107): "Messen", "Gestalten", "Hängen", always there, also with a picture chosen; at their end "Plus".
 * "Messen" (its key is still `room`) is current in "Dein Raum" (room-page.js), else "Gestalten"; "Hängen" lies over all but the bar.
 */
WandHome.stepMark = function () {
  const now = window.WandHangMode && WandHangMode.on() || (window.WandBlatt && WandBlatt.route && WandBlatt.route() === 'haengen') ? 'hang' : window.WandRoomPage && WandRoomPage.on ? 'room' : 'design';
  for (const b of document.querySelectorAll('#home-steps button')) {
    const on = b.dataset.home === `step:${now}`;
    if (b.hasAttribute('aria-current') !== on) { if (on) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); }
  }
  if (window.WandBlatt && WandBlatt.sync) WandBlatt.sync();
};
WandHome.step = function (to) {
  if (window.WandHangMode && WandHangMode.on()) { if (to === 'hang') return; WandHangMode.close(); }      // the way back (job 94); what was done there is saved with every step
  if (to === 'room' && WandRoomPage.on) { WandBlatt.show('messen'); return; }      // it is open: back to its tiles
  if (to !== 'room' && WandRoomPage.on && !WandRoomPage.leave()) return;     // a typed size that can not be: "Grösse" says why
  document.getElementById(`btn-step-${to}`).focus({ preventScroll: true });  // where the focus comes back to; a finger on an iPhone sets none
  if (to === 'room') { if (WandBlatt.show('messen')) document.getElementById('btn-step-room').focus({ preventScroll: true }); }
  else if (to === 'hang') {
    if (WandHome._sheet && !WandHome._atRest) WandHome.tool(null, true);      // the column of a computer stays as it is
    WandBlatt.rest();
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

/** The word "Hängen" in the bar: first its tiles (print, all figures, what is still open); "Loslegen" there leads to the real wall (WandHome.step('hang')). */
WandHome.prepare = function () {
  if (WandRoomPage.on && !WandRoomPage.leave()) return;            // a typed size that can not be: its page says why
  if (window.WandList && WandList.on()) WandHome.act('figures');
  WandBlatt.show('haengen');
  document.getElementById('btn-step-hang').focus({ preventScroll: true });
};

/**
 * "Nicht gespeichert" stands beside the idea. With large type it can be wider than what is left there: then it hangs under the header,
 * as it always does upright, instead of being cut off. True: its place has changed.
 */
WandHome.fitSign = function () {
  const sign = document.getElementById('save-state'), wall = document.getElementById('btn-ort');
  if (!sign || !wall) return false;
  const was = sign.classList.contains('is-below'), right = e => e.getBoundingClientRect().right;
  sign.classList.remove('is-below');
  const short = !sign.hidden && getComputedStyle(sign).position !== 'absolute' && (right(sign) > right(sign.parentElement) + 0.5 || right(wall.querySelector('b')) > right(wall) + 0.5);
  sign.classList.toggle('is-below', short);
  return was !== short;
};

/**
 * A choice in the header that also holds actions ("Neue Wand", "Neue Idee"). In Chrome and Firefox on Windows and Linux an arrow
 * or a letter changes a closed list at once and would run them: such a key opens the list instead, and only what is picked there
 * counts. A browser without `showPicker` (Safari) opens the list by itself.
 */
function _whKeyOpens(e) {
  const s = e.currentTarget, key = /^(Arrow(Up|Down|Left|Right)|Home|End|PageUp|PageDown)$/.test(e.key) || (e.key.length === 1 && e.key !== ' ');
  if (!key || e.ctrlKey || e.metaKey || e.altKey || !s.showPicker) return;
  try { if (s.matches(':open')) return; } catch { /* a browser that does not know ":open" gives its open list the keys itself */ }
  e.preventDefault();
  try { s.showPicker(); } catch { /* not allowed now: nothing opens and nothing changes */ }
}

/**
 * A figure that waits for its button counts as long as it stands on the screen: then it is taken over with Cmd/Ctrl+S and when the
 * page goes away (autosave.js, _WA_FIGURES). Put away without the button (the sheet closed, another picture chosen) it was left
 * behind: it goes, or the next opening would bring it back and a reload would make it a measure nobody confirmed (SV-1).
 * Another tab of the same card is no putting away.
 */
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

/** Called whenever the selection, the mode or the project changes. */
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
  for (const [id, html] of [['home-ask', _whAsk()]]) {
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
  if (window.WandBlatt && WandBlatt.sync) WandBlatt.sync();
  for (const b of document.querySelectorAll('#home-sheet .hs-seg')) if (b.querySelector('[data-home^="as:"]')) b.hidden = WandMotifs.emptyFrames().length > 0;      // an empty one is filled first, as what it is
  if (WandHome._sheet === 'pictures') {                 // the pictures stay in view on a computer: what hangs, and what waits, is said anew
    const key = [state.imageAssets.length, ...state.frames.map(f => f.imageAssetId || '').sort()].join('|');
    if (WandHome._poolKey !== key) { WandHome._poolKey = key; WandImagePool.renderStrip(); }
  }
  if (WandHome._sheet === 'ideas') WandIdeas.draw();
  if (window.WandBoden && WandBoden.update) WandBoden.update();      // nothing chosen, no sheet: the pills and the pictures that wait (job 107)
  WandHome.putAway();
  WandTour.check();
  if (window.WandOrt && WandOrt.draw) WandOrt.draw();
  if (window.WandSeiten && WandSeiten.draw) WandSeiten.draw();
};

WandHome.act = function (what) {
  if (what === 'tool:ideas' && (!WandIdeas.open() || WandFull.wide())) WandIdeas.show('ideen');
  else if (what.startsWith('tool:')) WandHome.tool(WandHome._sheet !== what.slice(5) || WandFull.wide() ? what.slice(5) : null);
  else if (what === 'sheet-close') WandHome.tool(null);
  else if (what === 'sheet-size') { WandHome._big = !WandHome._big; WandHome.update(); }
  else if (what.startsWith('type:')) { const t = _whTypes().find(q => q.id === what.slice(5)); if (t) WandHome.addFrame(t.outerWidthCm || t.shortSide, t.outerHeightCm || t.longSide, t); }
  else if (what.startsWith('size:')) { const [w, h] = what.slice(5).split('x').map(Number); WandHome.addFrame(w, h, null, WandHome._sheet === 'poster' ? WandHome._bare : 'frame'); }
  else if (what.startsWith('bare:')) { WandHome._bare = what.slice(5); document.querySelector('#home-sheet .home-sheet-body').innerHTML = _whSheet('poster'); document.querySelector(`[data-home="${what}"]`).focus({ preventScroll: true }); WandBlatt.named?.(); }
  else if (what.startsWith('as:')) { WandHome._as = what.slice(3); for (const b of document.querySelectorAll('[data-home^="as:"]')) b.setAttribute('aria-pressed', String(b.dataset.home === what)); }
  else if (what === 'own-size') { WandHome._ownSize = !WandHome._ownSize; WandHome.update(); document.getElementById('hs-own-w')?.focus(); }
  else if (what.startsWith('click:')) { const id = what.slice(6); document.getElementById(id)?.click(); }
  else if (what === 'pool-all') { const i = document.getElementById('hs-find-text'); if (i) i.value = ''; state.ui.imageStripFilter = 'all'; state.ui.imageStripRatingMin = 0; WandHome._findPool(''); i?.focus({ preventScroll: true }); }
  else if (what === 'motifs') WandMotifs.open();
  else if (what === 'step:hang' && !WandHangMode.on()) WandHome.prepare();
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
  else if (what.startsWith('tone-')) { WandTone.set(what.slice(5)); WandHome.toneMark(); }      // the page stays open: the change is seen at once
  else if (what === 'menu') WandOrt.open();
  else if (what === 'figures') {
    WandHome._figures = !WandHome._figures;
    if (window.WandList && WandList.on() && (state.selectedFrameIds.size || state.selectedFrameId)) selectFrame(null);      // the list first, then a picture
    WandHome.update(); render();
  }
  else if (what === 'pool') WandHome.tool('pictures');           // the pool is the sheet "Bilder"
  else if (what === 'ideas') WandIdeas.show('ideen');
  else if (what === 'part:types') WandOrt.types();
  else if (what.startsWith('part:') || what === 'start') {
    if (window.WandBlatt) WandBlatt.rest();
    if (window.WandRoomPage && WandRoomPage.on && !WandRoomPage.leave()) return;
    if (WandHome._sheet) WandHome.tool(null);
    WandHome._settings = what === 'start' ? null : what.slice(5);
    if (window.setEditMode && getEditMode() === 'zones') setEditMode('frames');
    if (state.selectedFrameIds.size || state.selectedFrameId) selectFrame(null);
    WandHome.update();
    document.querySelector(what === 'start' ? '#btn-ort' : '#btn-home-back')?.focus({ preventScroll: true });
  }
};

(function initHome() {
  if (!WandHome.on()) return;
  document.getElementById('edit-mode-toggle')?.remove();      // no "Bilder / Möbel": a tap on the thing is enough (zones-ui.js)
  const body = document.querySelector('.app-body');
  const left = document.querySelector('.panel-left'), right = document.querySelector('.panel-right');

  const start = document.createElement('aside');
  start.id = 'home-start'; start.className = 'home-start'; start.hidden = true;      // empty since job 107: only the place where home-list.js puts its list
  body.insertBefore(start, left);

  const ideas = document.createElement('section');
  ideas.id = 'home-ideas'; ideas.className = 'home-ideas'; ideas.hidden = true;      // never seen: the pool lives here while the sheet "Bilder" is closed
  ideas.innerHTML = '<div id="home-pool-panel"></div>';
  body.after(ideas);
  // The pool keeps its node and its listeners; only its place is another one.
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

  // No second row over the wall (owner: "ich will keinen zweite reihe mit modes"): its functions moved. 2D/3D is one button at the
  // wall, the colour is in "Dein Raum" (the step "Raum" in the header), the figures and what else can be shown are under "Mehr".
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

  const onStartSubmit = e => {
    e.preventDefault();
    if (e.target.id === 'home-sizes') {
      const i = document.getElementById('home-size-all'), cm = WandUnits.readFigure(i), no = WandHang.sizeAll(cm);
      if (no) { WandHome.fieldError(i, no, '.home-sizes-row'); i.select(); }
      return;
    }
  };
  // Typed is measured, also when it is the figure that stood there (home-ready.js asks for the width otherwise). The field of "Dein Raum", too.
  document.addEventListener('input', e => { if (e.target.id === 'room-wall-width' || e.target.matches('#room-page [data-stud-width], #room-pane-ein :is([data-built-f="left"], [data-built-f="right"], [data-built-f="top"], [data-built-f="bottom"])')) { if (e.inputType === 'historyUndo' && e.target.value === e.target.defaultValue) delete e.target.dataset.typed; else e.target.dataset.typed = '1'; } });      // the browser took all of it back: nothing was typed

  // A message steps back as soon as the work goes on: a press outside it, a key (Tab leads to its button), a dialog.
  // The second press of a double press on a template's card is none of these, by finger, mouse, Enter or Space: the card does not answer it either.
  const onward = e => {
    const t = document.getElementById('wand-toast-pool');
    if (t && t.classList.contains('show') && !t.contains(e.target) && !(e.target.closest && e.target.closest('#home-task-guard')) && !((e.type === 'pointerdown' || e.key === 'Enter' || e.key === ' ') && window.WandIdeas && WandIdeas.again(e.target)) && e.key !== 'Tab' && e.key !== 'Shift' && !(_heldShown && /^Arrow/.test(e.key || ''))) WandImagePool._toastDismiss();      // the same arrow again: "Eine Regel hält …" stays instead of flickering (app.js closes it)
  };
  document.addEventListener('pointerdown', onward, true);
  document.addEventListener('keydown', onward, true);

  // A figure is typed over, not into (usability 25.12.: "385" in the field with 430 became 433850). The first tap, Tab or a tap on
  // the label marks the whole number; a second tap in the same field sets the caret. One place for every measure field of Zuhause
  // and Gratis. The press that brings the focus puts the caret under the finger after `focusin`, so its click marks once more.
  // After the click, not in it: a press on a figure that is already marked (a field a script opened, "Enter", back in the same
  // field) is answered by the browser only once the click is over, by taking the mark away ("33" into 400 became 40033, VIER-1).
  const FIGURE = 'input[type="number"], input[inputmode="decimal"], input[inputmode="numeric"], input[data-figure]';
  let fresh = null, away = null, entered = null, due = null;      // fresh: marked by the app, and no key or click in it since
  const mark = () => { const t = due; due = null; if (t && t === document.activeElement && !t.disabled) t.select(); };
  // Back from another tab or app the browser focuses the same field again: what is half typed there stays as it is.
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
  // A key can be faster than the timer. On window: "Aufhängen" stops the keys there, before the document hears them.
  window.addEventListener('keydown', () => { mark(); fresh = null; }, true);
  // Enter writes the figure and leaves the field open: the next one is typed over it as well.
  document.addEventListener('change', e => { const t = e.target; if (t.matches && t.matches(FIGURE)) setTimeout(() => { if (t === document.activeElement && !t.disabled) { fresh = entered = t; t.select(); } }, 0); }, true);

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-home]');
    if (b) WandHome.act(b.dataset.home);
  });
  // The bar: always the same four (job 107). What is done to a thing stands as tiles in the sheet (home-blatt.js).
  const dock = document.createElement('div');
  dock.id = 'home-dock'; dock.className = 'home-dock';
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
  // "Wand A" chooses the wall (job 48). The choice itself lies over colour and name, so the name keeps its short form and the
  // device shows its own list.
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
  steps.id = 'home-steps'; steps.className = 'home-steps'; steps.setAttribute('aria-label', 'Modus');
  steps.innerHTML = [['room', 'ruler', 'Messen', ''], ['design', 'motif', 'Gestalten', ''], ['hang', 'drill-card', 'Hängen', ' data-insight="hang-entry"']]
    .map(([k, i, t, more]) => `<button type="button" id="btn-step-${k}" data-home="step:${k}"${more}>${WandIcons.svg(i, 24)}<span>${t}</span></button>`).join('');
  const plus = document.createElement('button');
  plus.type = 'button'; plus.id = 'btn-plus'; plus.title = 'Neu an die Wand'; plus.setAttribute('aria-label', 'Neu an die Wand'); plus.setAttribute('aria-expanded', 'false');
  plus.innerHTML = WandIcons.svg('plus', 26);
  dock.append(steps, plus);
  WandHome.stepMark();
  const sign = document.getElementById('save-state');             // the same for "Nicht gespeichert" beside wall and idea
  if (sign) {
    const signFits = new ResizeObserver(() => requestAnimationFrame(() => {
      if (!WandHome.fitSign()) return;
      if (window.WandFull) WandFull.task();                        // the small bar and a message keep clear of it
      if (document.querySelector('.wand-pool-toast.show')) WandImagePool._toastPlace();
    }));
    for (const e of [sign, sign.parentElement]) signFits.observe(e);
  }
  addEventListener('resize', WandHome.fitSign);
  document.fonts?.ready.then(WandHome.fitSign);
  WandHome.fitSign();
  // Older ways into the mode "Aufhängen" (hang-mode.js), not shown: the step in the header is the one way.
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
  // "•••" is not shown any more; its press does what the place in the header does.
  document.getElementById('btn-header-more')?.addEventListener('click', e => {
    if (!WandHome.small()) return;
    e.preventDefault(); e.stopImmediatePropagation();
    document.getElementById('btn-ort').click();
  }, true);

  WandImagePool.renderStrip();                           // drawn before this file was there: now with its own header
  WandHome.update();
})();
