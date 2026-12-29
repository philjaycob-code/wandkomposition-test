// ============================================================
// WANDKOMPOSITION — "Masse" on a phone: a list instead of figures on pictures
// ============================================================
// On a small screen figures on the wall cannot be read. There "Masse" puts a
// number on every picture and lists below, large, where each nail goes. A
// cross and a figure appear only for a measured hanger (home-nail.js); the
// others say in yellow what is missing. A tap opens the picture. On a wider
// screen "Masse" stays what it is.
// ============================================================

window.WandList = window.WandList || {};

const _wlPhone = matchMedia('(max-width: 760px)');

/** Is the list what "Masse" shows right now? */
WandList.on = () => !!window.WandHome && WandHome.on() && WandHome._figures && _wlPhone.matches && getEditMode() !== 'zones' && !(window.WandRoomPage && WandRoomPage.on);

/** The pictures in the order of their numbers (WandMounting.numbers). */
WandList.order = () => { const no = WandMounting.numbers(); return [...state.frames].sort((a, b) => no.get(a.id) - no.get(b.id)); };

/** The sentence instead of the figures: the picture sticks out above the slope, or a hole of it (the nail of a picture hook) has no wall there. */
const _wlHigh = f => (WandExport.hangs(f, state) ? '' : (WandHoles.slope(f, state) || {}).text || (WandNail.points(f).length ? WandShape.noHoles(f) : ''));

/** Numbers and measured nails over the pictures (SVG, app.js draws it last). */
WandList.marks = () => {
  const no = WandMounting.numbers(), list = WandList.order(), at = f => (_wlHigh(f) || WandExport.hangs(f, state) ? [] : WandNail.points(f)).map(n => { const c = toSvg(n.left, state.wall.height - n.nail); return [c.x, c.y]; }), all = list.map(f => ({ off: WandExport.noDrill(f, state), holes: at(f), half: 12, arm: 9 }));
  return list.map((f, i) => {
    const p = toSvg(f.x + f.width / 2, f.y + f.height), r = 11, y = p.y - Math.min(r + 4, scale(f.height) / 2);
    return all[i].holes.map(([x, y]) => `<g class="list-nail" pointer-events="none"><circle cx="${x}" cy="${y}" r="6"/><path d="M${x - 9} ${y}h18M${x} ${y - 9}v18"/></g>`).join('')
      + `<g class="list-no" pointer-events="none"><circle cx="${p.x}" cy="${y}" r="${r}"/><text x="${p.x}" y="${y + 0.5}" text-anchor="middle" dominant-baseline="central">${no.get(f.id)}</text></g>`;
  }).join('') + noDrillFramesSvg(all);
};

const _WL_OPEN = { size: 'Grösse noch nicht bestätigt. Antippen und bestätigen.', ask: 'Aufhänger noch nicht gemessen. Antippen und messen.', wire: 'Draht noch nicht gemessen. Antippen und messen.', again: 'Andere Grösse als beim Messen. Antippen und Aufhänger bestätigen.', copy: 'Kopie: Aufhänger noch nicht bestätigt. Antippen und bestätigen.', two: 'Aufhänger noch nicht gemessen. Antippen und messen.', outside: 'Der Aufhänger liegt ausserhalb des Bildes. Antippen und neu messen.' };
const _WL_NONE = { up: 'Hängt schon, kein Loch nötig.', rail: 'Hängt an der Galerieschiene.', standing: 'Steht auf der Leiste, kein eigenes Bohrloch.', none: 'Ohne Aufhänger geplant, es zählt die Bildkante.' };

/** What speaks against the holes of a picture ("Nicht bohren", a cable, a flue): beside the figures, as on every sheet. */
const _wlRisks = f => (window.WandSafety ? WandSafety.said(WandSafety.check(state, [f], false).findings) : []);

// "Hier nicht bohren" comes before the first hole: it is said of all holes of the picture, not only of the last.
WandList.html = function (bare) {
  const v = cm => WandUnits.formatValue(cm, 1).replace(/\.0$/, ''), no = WandMounting.numbers(), items = WandList.order().map(f => {
    const up = WandExport.hangs(f, state), high = _wlHigh(f), kind = up ? 'up' : WandNail.later(f) ? 'size' : WandNail.kind(f), pts = up || high ? [] : WandNail.points(f), p = WandCard.picture(f), size = `${WandKind.bare(f) ? WandKind.WORD[WandKind.of(f)] : 'Bild'} ${v(p.width)} × ${v(p.height)} ${WandUnits.unitLabel()}`;
    return `<li><button type="button" class="list-item" data-list-frame="${escHtml(f.id)}"><span class="list-dot" aria-hidden="true">${no.get(f.id)}</span><span class="list-body">
      <span class="visually-hidden">Bild ${no.get(f.id)}${WandChecks.autoName(f.name) ? '' : `, ${escHtml(f.name)}`}. </span>
      ${WandExport.noDrill(f, state) ? `<b class="off-note">${WandExport.noDrillText({ noDrill: true })}</b>` : ''}${WandExport.hungElsewhere(f, state) ? `<span class="list-open list-went">${WandExport.ELSEWHERE}.</span>` : ''}
      ${high ? `<span class="list-open list-risk">${escHtml(high)}</span>` : pts.length ? pts.map(WandNail.figures).join('') + _wlRisks(f).map(t => `<span class="list-open list-risk">${escHtml(t)}</span>`).join('') : _WL_OPEN[kind] ? `<span class="list-open">${_WL_OPEN[kind]}</span>` : `<span>${_WL_NONE[kind]}</span>`}
      <span class="list-size">${size}${!up && WandHang.assumed(f) ? ', <b>Grösse nur angenommen</b>' : ''}</span></span></button></li>`;
  });
  const list = items.length ? `<ol>${items.join('')}</ol>` : '<p>Noch ist kein Bild an der Wand.</p>';
  return bare ? list : `<header><h2>Abstände</h2><button type="button" class="home-link" data-home="figures">Fertig</button></header>
    ${list}`;
};

/** The same list as the tab "Tabelle" of "Hängen", "Mehr" (home-menue.js): written anew only where a figure changed. */
WandList.lend = function () {
  let n = WandList._lent;
  if (!n) { n = WandList._lent = document.createElement('div'); n.className = 'home-list is-lent'; n.addEventListener('click', _wlTap); }
  const html = WandList.html(true);
  if (n._html !== html) n.innerHTML = n._html = html;
  return n;
};

/** A tap leads to what is still open on the card: the size, else the nail (else the top of the card). */
function _wlTap(e) {
  const b = e.target.closest('[data-list-frame]');
  if (!b) return;
  if (b.closest('.is-lent')) WandBlatt.close();                               // out of "Hängen", to the picture
  selectFrame(b.dataset.listFrame);
  if (WandCard.toSlope()) return;                                             // above the slope: that comes first
  const at = document.querySelector('#hc-size [data-size="one"]') || document.getElementById('hc-drop') || document.querySelector('#hc-nail .hb-f:not([data-known]) input') || document.querySelector('#hc-nail .nail-box.is-open [data-nail]');
  if (at) { WandCard.reveal(at); at.scrollIntoView({ block: 'center' }); at.focus({ preventScroll: true }); }      // on its tab (home-card.js)
}

/** Called by WandHome.update. */
WandList.update = function () {
  const el = document.getElementById('home-list'), on = WandList.on() && WandHome.view() !== 'picture' && !WandHome._sheet;      // a sheet ("Mehr", "Bilder") takes the place while it is open: it was empty
  document.body.dataset.homeList = on ? 'on' : 'off';
  const html = on ? WandList.html() : '';
  if (el._html !== html) el.innerHTML = el._html = html;
};

(function initList() {
  if (!window.WandHome || !WandHome.on()) return;
  const el = document.createElement('section');
  el.id = 'home-list'; el.className = 'home-list'; el.setAttribute('aria-label', 'Masse zum Aufhängen');
  document.getElementById('home-start').after(el);
  el.addEventListener('click', _wlTap);
  _wlPhone.addEventListener('change', () => { WandHome.update(); render(); });      // turned or resized: list or figures
  WandHome.update();
})();
