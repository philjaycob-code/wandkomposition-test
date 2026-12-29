// ============================================================
// NOKKOU — windows that became pages of the one sheet (job 107; Zuhause and Gratis)
// ============================================================
// Furniture, museum, all templates and the IKEA catalogue have been windows over the whole screen. Here each of them is a page of the
// sheet (home-blatt.js), above the bar or in the column, and the wall stays to be seen. The window's own element moves in as a whole, with
// its id, its fields and its listeners; between two visits it rests, not shown, where index.html has it. In Galerie it stays a window.
//   open() and close() of the four stay the way in and out: open shows the page, close leads one level back.
//   With one picture chosen the museum is a page of that picture (a tap puts the work into it), else one of "Neu an die Wand".
//   Low, the page scrolls under its head. The sign beside "Schliessen", or a pull up, makes it as high as "Alles".
//   WandSeiten.isOpen(id)   is that page to be seen?
//   WandSeiten.part(id, title, back)   the open page shows another part of itself, `back` leads out of it; without a title it is the whole page again
//   WandSeiten.draw()       it says what is so now: undo and redo stay in reach while it is open (WandHome.update calls it)
// ============================================================

window.WandSeiten = window.WandSeiten || {};

(function () {
  if (!window.WandHome || !WandHome.on() || !window.WandBlatt || !WandBlatt.page) return;
  const P = WandSeiten, B = WandBlatt, byId = id => document.getElementById(id), sheet = byId('blatt'), box = sheet.querySelector('.bl-own');
  const fine = () => matchMedia('(pointer: fine)').matches;

  /** id of the element: [title, whose functions, open, close, what draws it, extra] */
  const ALL = {
    'furniture-overlay': ['Möbel', WandFurnitureUI, 'open', 'close', () => WandFurnitureUI._render()],
    'motifs-overlay': ['Museum', WandMotifs, 'open', 'close', () => WandMotifs._render(), { of: () => (B.route() === 'bild' ? 'bild' : 'plus') }],
    'templates-overlay': ['Alle Vorlagen', WandTemplatesUI, 'open', 'close', () => WandTemplatesUI._render()],
    'ikea-catalog-overlay': ['IKEA-Rahmen', WandIkea, 'openDialog', 'closeDialog', () => WandIkea._renderList(), { focus: 'ikea-search' }],
  };
  B.windows = Object.keys(ALL).filter(byId);                       // no dialogs any more (dialogs.js)
  const nodes = B.windows.map(byId);                               // kept: while one takes the place of the other its id is not to be found

  const seen = node => node.parentElement === box && !box.hidden && !sheet.hidden;
  P.isOpen = id => { const e = byId(id); return !!e && seen(e); };
  const here = () => { const e = box.firstElementChild; return e && ALL[e.id] && seen(e) ? e : null; };
  /** What the lists speak of: another step, another wall or another plan makes them anew, nothing else does. */
  const stand = () => [state.historyIndex, state.history.length, state.activeWallId, state.project && state.project.currentProjectId].join('|');

  let coming = null;                                               // on its way in: the sheet may turn to other tiles first
  for (const id of B.windows) {
    const [title, ui, open, close, , more = {}] = ALL[id], node = byId(id), rest = document.createComment(id), fill = ui[open], shut = ui[close];
    node.before(rest);
    node.classList.remove('print-overlay'); node.classList.add('bl-window');
    /** Back to its place in the document: what draws it looks for its parts by their ids. */
    node._park = () => { if (node === coming || seen(node)) return; if (window.WandInsight && node._shown) WandInsight.dialog(id, false); node._shown = false; if (node.style.display !== 'none') shut.call(ui); if (rest.nextSibling !== node) rest.after(node); };
    /** Another page lay over it ("Pass"): filled anew, it had gone to rest. */
    const again = node._again = () => { fill.call(ui); node._stand = stand(); node._shown = true; if (window.WandInsight) WandInsight.dialog(id, true); };
    ui[open] = function () {
      if (WandRoomPage.on && !WandRoomPage.leave()) return false;                     // it is about the wall with its pictures, as every tool; a figure that can not be: its page says why
      if (ui.fresh) ui.fresh();
      coming = node; fill.call(ui);
      const there = B.page(more.of ? more.of() : 'plus', title, node, { again });
      coming = null;
      if (!there) { node._park(); return false; }
      box.scrollTop = 0;                                          // only now it can roll: before it was not shown
      node._stand = stand(); node._shown = true;
      if (window.WandInsight) WandInsight.dialog(id, true);
      if (more.focus && fine()) byId(more.focus).focus({ preventScroll: true });                   // on a phone the keyboard would cover the list
      size(false); return true;
    };
    ui[close] = function () {
      const was = seen(node);
      shut.call(ui);
      if (was) B.back();
      node._park();
    };
  }

  P.part = function (id, title, back) {
    const node = byId(id);
    return !!node && seen(node) && B.page(B.route(), title || ALL[id][0], node, { again: node._again, back });
  };

  P.draw = function () {
    const e = here();
    if (!e || e._stand === stand()) return;
    e._stand = stand();
    const top = box.scrollTop;
    ALL[e.id][4]();
    box.scrollTop = top;
  };

  // ---- As high as it needs to be -------------------------------
  const sign = document.createElement('button');
  sign.type = 'button'; sign.className = 'bl-sign'; sign.id = 'btn-blatt-tall'; sign.hidden = true; sign.innerHTML = '<svg class="icon" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.500 15.500 12 8l7.500 7.500"/></svg>';
  byId('btn-blatt-close').before(sign);
  function size(tall) {
    const page = !!here(), was = 'tall' in sheet.dataset, h = sheet.offsetHeight;
    tall = tall && page;
    sign.hidden = !page;
    sign.setAttribute('aria-expanded', String(tall)); sign.setAttribute('aria-label', tall ? 'Blatt kleiner' : 'Blatt grösser'); sign.title = tall ? 'Kleiner' : 'Grösser';
    if (tall === was) return false;
    if (tall) sheet.dataset.tall = ''; else delete sheet.dataset.tall;
    if (tall) WandFull.enter(sheet, sheet.offsetHeight - h);
    return true;
  }
  sign.addEventListener('click', () => size(!('tall' in sheet.dataset)));
  P.tall = () => 'tall' in sheet.dataset;                          // it covers the wall then: no key moves or deletes what is behind it (dialogs.js, overWall)
  if (byId('tpl-gap')) byId('tpl-gap').placeholder = 'Auto';       // the long word does not fit beside its label
  /** For the finger on the head (home-blatt.js): up makes it high, down first low again. True: done. */
  B.higher = () => size(true);
  B.lower = () => { if (!('tall' in sheet.dataset)) return false; WandFeel.stop(sheet); return size(false); };

  document.addEventListener('blatt', () => {
    for (const n of nodes) n._park();
    size('tall' in sheet.dataset);
  });
  box.addEventListener('focusin', e => { if (e.target.id === 'ikea-search' && !fine() && !WandFull.sideways()) size(true); });      // what is found stands above the keyboard
  // The page rolls as a whole: another theme or another kind begins at its top.
  for (const [q, type] of [['#motifs-tabs [data-cat]', 'click'], ['#furniture-kind', 'change'], ['#tpl-counts', 'change'], ['#ikea-search', 'input'], ['#ikea-series', 'change']]) box.addEventListener(type, e => { if (e.target.closest(q)) box.scrollTop = 0; });
})();
