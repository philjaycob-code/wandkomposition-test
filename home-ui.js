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

/** Things in the room as seen, outlets and switches behind the furniture; planning aids are left out. */
WandHome.roomSvg = function (map) {
  const order = ['outlet', 'switch', 'window', 'door', 'furniture'];
  return WandZones.list(state).filter(z => order.includes(z.kind)).sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))
    .map(z => WandFurniture.frontSvg(z, ...map(z))).join('');
};

/** "Was kommt über das Sofa?" — the biggest piece of furniture names it. */
WandHome.question = function () {
  const ART = { sofa: 'das Sofa', sideboard: 'das Sideboard', kommode: 'die Kommode', esstisch: 'den Esstisch',
                schreibtisch: 'den Schreibtisch', bett: 'das Bett', 'tv-bank': 'die TV-Bank', sessel: 'den Sessel', wandregal: 'das Wandregal', bilderleiste: 'die Bilderleiste' };
  // A TV is what people look at: the pictures go next to it, whatever stands below.
  if (WandZones.list(state).some(x => x.kind === 'furniture' && x.furniture && x.furniture.model === 'tv')) return ['neben', 'den Fernseher'];
  const z = WandZones.list(state).filter(x => x.kind === 'furniture' && x.furniture && ART[x.furniture.model])
    .sort((a, b) => b.width - a.width)[0];
  return z ? [z.furniture.model === 'bilderleiste' ? 'auf' : 'über', ART[z.furniture.model]] : ['an', 'die Wand'];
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
