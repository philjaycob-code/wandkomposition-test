// ============================================================
// WANDKOMPOSITION — Arrangement of the Zuhause app
// ============================================================
// Only on pages with <html data-app="home"> (zuhause.html, gratis.html);
// on every other page this file does nothing. Look: theme-home.css,
// reasons: docs/DESIGN.md.
//
// One column on the left shows one of three things (body[data-home-view]):
//
//   start     cards: Motive, Vorlagen, Möbel, own pictures
//   picture   the inspector of the selected picture or zone
//   settings  the full left panel (Projekt, Ebenen, Assets)
//
// The column keeps its width, so the wall never jumps. Under the wall lie
// the variants as photos ("Deine Ideen"); the opened picture pool takes
// their place. Nothing here holds data: it calls the same functions as the
// other pages and reads `state`.
// ============================================================

window.WandHome = window.WandHome || {};

WandHome.on = () => document.documentElement.dataset.app === 'home';
WandHome._settings = false;   // the user opened "Alle Einstellungen"

/** 'picture' while something is selected, else what the user chose. */
WandHome.view = function () {
  const zone = window.getEditMode && getEditMode() === 'zones';
  if (zone || (state.selectedFrameIds && state.selectedFrameIds.size) || state.selectedFrameId) return 'picture';
  return WandHome._settings ? 'settings' : 'start';
};

/** The wall's colour in the plan: the user's, else the usual off-white. */
WandHome.wallFill = function () {
  const c = WandHome.on() && state.projectSettings && state.projectSettings.wallColor;
  return /^#[0-9a-fA-F]{6}$/.test(c || '') ? c : '#fdfbf5';
};

/**
 * The plan shows the wall as it will look: no measures, drill points, rules
 * or name plates. A selected picture shows its own figures and its gaps to
 * the neighbours; everything appears in Sperrzonen mode and with "Masse".
 * @param {object} [f] a picture; without it: the wall around the pictures
 */
WandHome._figures = false;
WandHome.calm = function (f) {
  if (!WandHome.on() || WandHome._figures || (window.getEditMode && getEditMode() === 'zones')) return false;
  return !(f && state.selectedFrameIds.has(f.id));
};

/**
 * A piece of furniture, window or door as a simple front view in the box
 * x, y, w, h (any unit). Looks only — the zone's own size is the measure.
 */
WandHome.objectSvg = function (z, x, y, w, h) {
  const n = v => (+v).toFixed(2);
  const u = Math.min(w, h);
  const box = (a, b, c, d, r, fill, extra = '') => `<rect x="${n(x + a * w)}" y="${n(y + b * h)}" width="${n(c * w)}" height="${n(d * h)}" rx="${n(r * u)}" fill="${fill}" ${extra}/>`;
  const seam = (a, b, c, d) => `<line x1="${n(x + a * w)}" y1="${n(y + b * h)}" x2="${n(x + c * w)}" y2="${n(y + d * h)}" stroke="rgba(0,0,0,0.2)" stroke-width="${n(u * 0.012)}"/>`;
  if (z.kind === 'window' || z.kind === 'door') {
    const glass = z.kind === 'window' ? '#cfe0ee' : '#efe9de';
    return box(0, 0, 1, 1, 0.01, '#fff', `stroke="#b9b4aa" stroke-width="${n(u * 0.02)}"`) + box(0.05, 0.05, 0.9, 0.9, 0.005, glass)
      + (z.kind === 'window' ? seam(0.5, 0.05, 0.5, 0.95) : box(0.84, 0.5, 0.06, 0.02, 0.01, '#8b8578'));
  }
  const model = (z.furniture && z.furniture.model) || 'sideboard';
  const c = /^#[0-9a-fA-F]{6}$/.test((z.furniture && z.furniture.colorHex) || '') ? z.furniture.colorHex
    : (WandFurniture.MODELS[model] || { color: '#b08a63' }).color;
  const leg = '#2b2018';
  if (model === 'sofa' || model === 'sessel') {
    return box(0.07, 0.8, 0.02, 0.2, 0, leg) + box(0.91, 0.8, 0.02, 0.2, 0, leg)
      + box(0.07, 0, 0.86, 0.7, 0.1, c) + box(0.07, 0.4, 0.86, 0.48, 0.02, c)
      + box(0, 0.28, 0.12, 0.6, 0.09, c) + box(0.88, 0.28, 0.12, 0.6, 0.09, c)
      + seam(0.12, 0.45, 0.88, 0.45) + seam(0.12, 0.72, 0.88, 0.72) + seam(0.12, 0.4, 0.12, 0.88) + seam(0.88, 0.4, 0.88, 0.88)
      + (model === 'sofa' ? seam(0.5, 0.04, 0.5, 0.72) : '');
  }
  if (/tisch/.test(model)) return box(0.06, 0.06, 0.035, 0.94, 0, c) + box(0.905, 0.06, 0.035, 0.94, 0, c) + box(0, 0, 1, 0.07, 0.01, c) + seam(0, 0.07, 1, 0.07);
  if (model === 'stuhl') return box(0.1, 0, 0.8, 0.4, 0.06, c) + box(0.05, 0.5, 0.9, 0.07, 0.02, c) + box(0.1, 0.4, 0.07, 0.6, 0, c) + box(0.83, 0.4, 0.07, 0.6, 0, c);
  if (model === 'bett') return box(0, 0, 1, 0.9, 0.04, c) + box(0.06, 0.42, 0.4, 0.2, 0.06, '#fff') + box(0.54, 0.42, 0.4, 0.2, 0.06, '#fff') + box(0.02, 0.58, 0.96, 0.34, 0.03, '#e9e5dc');
  // Sideboard, Kommode, Regal, TV-Bank: a body on legs with doors, drawers or boards.
  const tall = model === 'regal' || model === 'kommode';
  const lines = tall ? [0.25, 0.5, 0.75].map(t => seam(0, t * 0.92, 1, t * 0.92)).join('') : [1 / 3, 2 / 3].map(t => seam(t, 0, t, 0.84)).join('');
  return (tall ? '' : box(0.05, 0.84, 0.02, 0.16, 0, leg) + box(0.93, 0.84, 0.02, 0.16, 0, leg)) + box(0, 0, 1, tall ? 1 : 0.84, 0.015, c) + lines;
};

/** Things in the room as seen; planning aids (outlets, no-drill areas …) are left out. */
WandHome.roomSvg = function (map) {
  return WandZones.list(state).filter(z => ['furniture', 'window', 'door'].includes(z.kind))
    .map(z => WandHome.objectSvg(z, ...map(z))).join('');
};

/** "Was kommt über das Sofa?" — the biggest piece of furniture names it. */
WandHome.question = function () {
  const ART = { sofa: 'das Sofa', sideboard: 'das Sideboard', kommode: 'die Kommode', esstisch: 'den Esstisch',
                schreibtisch: 'den Schreibtisch', bett: 'das Bett', 'tv-bank': 'die TV-Bank', sessel: 'den Sessel' };
  const z = WandZones.list(state).filter(x => x.kind === 'furniture' && x.furniture && ART[x.furniture.model])
    .sort((a, b) => b.width - a.width)[0];
  return z ? ['über', ART[z.furniture.model]] : ['an', 'die Wand'];
};

function _whStart() {
  const [word, what] = WandHome.question();
  const free = window.WandPlan && WandPlan.isFree();
  return `<h2 class="home-question">Was kommt <i>${word}</i> ${what}?</h2>
    <button type="button" class="home-card is-red" data-home="motifs"><b>Motive</b><span>${WandMotifs.list().length} Werke <br>aus Museen</span>
      <span class="home-pics" aria-hidden="true">${['redon-strauss', 'hokusai-welle', 'vangogh-iris'].map(id => `<img src="motifs/thumb/${id}.jpg" alt="">`).join('')}</span></button>
    <div class="home-pair">
      <button type="button" class="home-card is-blue" data-home="templates"><b>Vorlagen</b><span>3 bis ${free ? 9 : 15} Bilder</span>
        <svg viewBox="0 0 110 92" aria-hidden="true"><path d="M4 20h26v36H4zM38 4h34v52H38zM80 20h26v36H80zM14 64h40v26H14zM62 64h40v26H62z"/></svg></button>
      <button type="button" class="home-card is-yellow" data-home="furniture"><b>Möbel</b><span>Echte Masse</span>
        <svg viewBox="0 0 220 80" aria-hidden="true"><path d="M23 0h174a9 9 0 0 1 9 9v13h6a8 8 0 0 1 8 8v30a8 8 0 0 1-8 8h-6v12h-5V70H19v10h-5V68H8a8 8 0 0 1-8-8V30a8 8 0 0 1 8-8h6V9a9 9 0 0 1 9-9z"/></svg></button>
    </div>
    <div class="home-own"><b>Eigene Bilder</b><p>Aus deinen Fotos wählen<span class="not-phone"> oder unten in den Bildpool ziehen</span>.</p>
      <button type="button" class="btn btn-secondary" id="btn-home-upload" data-home="upload">Bilder wählen</button></div>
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
  const n = (state.imageAssets || []).length;
  return `<div class="home-ideas-head"><h2>Deine Ideen</h2>
      ${list.length > 1 ? `<button type="button" class="btn btn-small btn-secondary" data-home="compare">${WandIcons.svg('compare', 16)} Vergleichen</button>` : '<p>Leg eine zweite an und vergleiche.</p>'}</div>
    <div class="home-photos">${photos}<button type="button" class="home-idea is-new" id="btn-home-idea" data-home="idea">${WandIcons.svg('idea', 22)}Neue Idee</button></div>
    <button type="button" class="btn btn-small btn-secondary home-pool-btn" data-home="pool">${WandIcons.svg('pool', 17)} Bildpool${n ? ` (${n})` : ''}</button>`;
}

/** Called whenever the selection, the mode or the project changes. */
WandHome.update = function () {
  if (!WandHome.on() || !document.getElementById('home-start')) return;
  document.body.dataset.homeView = WandHome.view();
  document.body.dataset.homeFigures = WandHome._figures ? 'on' : 'off';
  document.body.dataset.homePool = state.ui && state.ui.imageStripExpanded ? 'open' : 'closed';
  for (const [id, html] of [['home-start', _whStart()], ['home-ideas', _whIdeas()]]) {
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
  else if (what === 'figures') { WandHome._figures = !WandHome._figures; WandHome.update(); render(); }
  else if (what === 'pool') { WandImagePool.toggleStrip(true); WandHome.update(); }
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
  ideas.id = 'home-ideas'; ideas.className = 'home-ideas'; ideas.setAttribute('aria-label', 'Deine Ideen');
  body.after(ideas);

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

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-home]');
    if (b) { WandHome.act(b.dataset.home); return; }
    const idea = e.target.closest('.home-idea[data-variant-id]');
    if (idea && idea.dataset.variantId && idea.dataset.variantId !== state.activeVariantId) switchVariant(idea.dataset.variantId);
  });
  WandHome.update();
})();
