// ============================================================
// WANDKOMPOSITION — the sheet "Ideen" (job 51, S4; Zuhause, Gratis)
// ============================================================
// Upright two tabs of one height, "Ideen" and "Vorlagen": a strip of cards
// that rolls sideways. On its side and in the column of a computer no tabs:
// both parts stand under each other, their cards wrap.
//
// An idea is a card with the wall as it looks and its name; the open one
// glows, has a tick and three dots (Umbenennen, Löschen). A tap puts one on
// the wall, the sheet stays open.
// A template is a card with its drawing and a short name; a tap hangs it, one
// step back, and never replaces what hangs there. Below the cards: how many
// pictures, the gap, the place, round the corner, and the dialog with all
// templates (layout-templates-ui.js), which holds the same number, gap and place.
//
// The sheet follows the project (WandHome.update calls draw), and it keeps
// where it is rolled to and where the keyboard is. Nothing here is a step to
// undo. The ideas themselves: variants.js, variants-ui.js.
// ============================================================

window.WandIdeas = window.WandIdeas || {};
WandIdeas.TABS = [['ideen', 'Ideen'], ['vorlagen', 'Vorlagen']];
WandIdeas.tab = 'ideen';

const _wiUp = () => !WandFull.sideways();
const _wiEl = id => document.getElementById(id);
/** "Bilder" and "Abstand": − n + */
const _wiStep = (id, word, less, more) => `<div class="pl-row" id="hs-${id}" role="group" aria-label="${word}"><span>${word}</span><div class="pl-step"><button type="button" id="hs-${id === 'count' ? '' : `${id}-`}less" data-step="${id}:-1" aria-label="${less}">${WandIcons.svg('minus', 18)}</button><output></output><button type="button" id="hs-${id === 'count' ? '' : `${id}-`}more" data-step="${id}:1" aria-label="${more}">${WandIcons.svg('plus', 18)}</button></div></div>`;

/** What goes into the empty sheet (home-ui.js _whSheet). */
WandIdeas.html = () => WandIdeas.TABS.map(([id, word]) => `<div class="hs-part" id="hs-part-${id}">${id === 'ideen' ? '' : `<div class="hs-part-head"><h3 id="hs-part-title-${id}">${word}</h3></div>`}${id === 'ideen' ? '' : '<div class="hs-mode" id="hs-mode"></div>'}<div class="hs-strip" id="hs-strip-${id}"></div>${id === 'ideen' ? '' : `<div class="pl-rows">${_wiStep('count', 'Bilder', 'Weniger Bilder', 'Mehr Bilder')}${_wiStep('gap', 'Abstand', 'Kleinerer Abstand', 'Grösserer Abstand')}<div class="pl-where" id="hs-where" role="group" aria-label="Wo"></div><div id="hs-ways"></div></div>`}</div>`).join('');

/** Is the sheet to be seen? Its name stays while something is chosen: the settings are in its place then. */
WandIdeas.open = () => WandHome._sheet === 'ideas' && WandHome.view() === 'start';

/** The head: tabs and "Vergleichen" stand there only for this sheet. Called when another sheet is opened, before its body is written anew. */
WandIdeas.head = function (on) {
  _wiEl('hs-tabs').hidden = _wiEl('hs-side').hidden = !on;
  WandIdeas._seen = null;
};

/** "Vorlagen" out of "Neu an die Wand" is a page of its own: no tabs, the ideas have theirs behind the place in the header (home-ort.js). `both`: the tabs, for whoever stands in them. */
WandIdeas.alone = false;

/** Open the sheet at a part; open already it only goes there. In the column it rolls to it. */
WandIdeas.show = function (tab, quiet, both) {
  WandIdeas.tab = tab; WandIdeas.alone = tab === 'vorlagen' && !both;
  if (WandIdeas.open()) WandHome.update(); else WandHome.tool('ideas', quiet);
  if (WandHome._sheet !== 'ideas') return;                      // "Dein Raum" kept a figure that can not be
  const part = _wiEl(`hs-part-${tab}`), body = part.parentElement;
  if (!_wiUp()) body.scrollTop += part.getBoundingClientRect().top - body.getBoundingClientRect().top;
};

/** One card: `key` tells it from the others, `look` is its picture, `sign` lies on it. */
function _wiCard({ key, attrs = '', now, look, name, more = '', sign = '', cls = '' }) {
  return { key, html: `<div class="hs-card${cls}" data-card="${escHtml(key)}"><button type="button" class="hs-tap" ${attrs}${now ? ' aria-current="true"' : ''}><i aria-hidden="true">${look}${now ? `<b class="hs-tick">${WandIcons.svg('check', 12)}</b>` : ''}</i><span>${escHtml(name)}</span>${more}</button>${sign}</div>` };
}

/** The ideas; while none is saved the wall itself is "Idee A". */
function _wiIdeas() {
  const list = WandVariants.list(state), items = list.length ? list : [{ id: '', name: 'Deine Wand' }];
  return items.map((v, i) => {
    const name = WandHome.ideaName(v, i), open = !!v.id && v.id === state.activeVariantId;
    return _wiCard({ key: `idea-${v.id}`, now: !v.id || v.id === state.activeVariantId, name, look: variantLookSvg(WandVariants.layoutOf(state, v), `hs-idea-${i}`, 124),
      attrs: `data-idea="${escHtml(v.id)}" data-insight="idea-card" title="${escHtml(name)}"`,
      sign: open ? `<button type="button" class="hs-dots" id="hs-idea-more" aria-haspopup="menu" aria-label="${escHtml(name)}: umbenennen oder löschen">${WandIcons.svg('more', 18)}</button>` : '' });
  }).concat(_wiCard({ key: '+new', cls: ' is-new', name: 'Neue Idee', look: WandIcons.svg('plus', 24), attrs: 'id="hs-idea-new" data-home="idea"' }));
}

/** Only what changed is exchanged: the rest keeps its place, a finger on it and the keyboard's focus. */
function _wiFill(strip, cards) {
  const at = document.activeElement, card = strip.contains(at) ? at.closest('.hs-card') : null;
  const nth = card ? [...card.querySelectorAll('button')].indexOf(at) : -1, left = strip.scrollLeft;
  const old = new Map([...strip.children].map(e => [e.dataset.card, e])), box = document.createElement('template');
  for (const [k, e] of old) if (!cards.some(c => c.key === k)) e.remove();
  cards.forEach((c, i) => {
    let e = old.get(c.key);
    if (!e || e._html !== c.html) { box.innerHTML = c.html; const n = box.content.firstElementChild; n._html = c.html; if (e) e.replaceWith(n); e = n; }
    if (strip.children[i] !== e) strip.insertBefore(e, strip.children[i] || null);
  });
  if (strip.scrollLeft !== left) strip.scrollLeft = left;
  if (!card || strip.contains(document.activeElement)) return;
  const back = [...strip.children].find(e => e.dataset.card === card.dataset.card) || strip.querySelector('.hs-card:has([aria-current])') || strip.firstElementChild;
  (back.querySelectorAll('button')[nth] || back.querySelector('button')).focus({ preventScroll: true });
}

/** The open idea in view: when the sheet opens, and when another one or another number of them is there. */
function _wiReveal() {
  const e = document.querySelector('#hs-strip-ideen .hs-card:has([aria-current])'), key = `${state.activeVariantId}|${WandVariants.list(state).length}|${_wiUp()}`;
  if (!e || !e.offsetWidth || WandIdeas._seen === key) return;
  WandIdeas._seen = key;
  const box = _wiUp() ? e.parentElement : _wiEl('home-sheet').querySelector('.home-sheet-body'), r = e.getBoundingClientRect(), b = box.getBoundingClientRect();
  if (_wiUp()) { if (r.left < b.left + 16 || r.right > b.right - 16) box.scrollLeft += (r.left + r.right - b.left - b.right) / 2; }
  else if (r.top < b.top || r.bottom > b.bottom) box.scrollTop += (r.top + r.bottom - b.top - b.bottom) / 2;
}

/** The pictures of ideas that are not open may not be loaded yet. */
function _wiLoad() {
  if (!window.WandLocalImages) return;
  const ids = [...new Set(WandVariants.allFrames(state).map(_vcImageId).filter(Boolean))].filter(id => !WandLocalImages.getCachedObjectUrl(id)), key = ids.join('|');
  if (!key || WandIdeas._asked === key) return;                 // once: a file that is gone would be asked for with every step
  WandIdeas._asked = key;
  WandLocalImages.preloadProjectImages(ids.map(imageId => ({ imageId })))
    .then(n => { if (n > 0) WandIdeas.draw(); })
    .catch(err => console.warn('[Ideas] Image preload failed:', err));
}

/** After every change while the sheet is open; not while something is dragged. */
WandIdeas.draw = function () {
  if (WandHome._sheet !== 'ideas' || document.body.dataset.homeView !== 'start' || state.drag || !window.WandFull) return;
  const alone = WandIdeas.alone, up = _wiUp(), many = WandVariants.list(state).length > 1, title = _wiEl('home-sheet-title'), word = alone ? 'Vorlagen' : 'Ideen';
  if (title.textContent !== word) title.textContent = word;
  _wiEl('home-sheet').toggleAttribute('data-alone', alone);
  for (const [id] of WandIdeas.TABS) {
    const on = WandIdeas.tab === id, t = _wiEl(`hs-tab-${id}`), part = _wiEl(`hs-part-${id}`);
    t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1;
    part.hidden = (up || alone) && !on;
    part.setAttribute('role', up && !alone ? 'tabpanel' : 'group');
    part.setAttribute('aria-labelledby', alone ? 'home-sheet-title' : up ? `hs-tab-${id}` : id === 'ideen' ? 'home-sheet-title' : `hs-part-title-${id}`);
  }
  _wiEl('hs-tabs').hidden = !up || alone;
  _wiEl('hs-compare').hidden = !many || ((up || alone) && WandIdeas.tab !== 'ideen');
  if (!(up || alone) || WandIdeas.tab === 'ideen') _wiFill(_wiEl('hs-strip-ideen'), _wiIdeas());
  const t = WandTemplatesUI.cards();
  if (!up || WandIdeas.tab === 'vorlagen') { _wiFill(_wiEl('hs-strip-vorlagen'), WandIdeas.own() ? _wiArranged() : _wiTemplates(t)); _wiRows(t); }
  _wiReveal();
  _wiLoad();
};

// ---- The three dots of the open idea: "Umbenennen", "Löschen" ----

/** A menu of three dots, one for the page: `items` = [{ id, text, off, bad, go }]. On the page, not in the sheet: that would cut it off. Above the dots, or under them where there is no room. */
WandHome.dotsShut = function (back) {
  const m = document.querySelector('.hs-idea-menu');
  if (!m) return;
  m.remove();
  const dots = _wiEl(m.dataset.of);
  if (dots) { dots.removeAttribute('aria-expanded'); if (back) dots.focus({ preventScroll: true }); }
};
WandHome.dotsMenu = function (dots, id, label, items) {
  if (_wiEl(id)) { WandHome.dotsShut(true); return; }
  WandHome.dotsShut();
  const m = document.createElement('div');
  m.id = id; m.className = 'hs-idea-menu'; m.dataset.of = dots.id; m.setAttribute('role', 'menu'); m.setAttribute('aria-label', label);
  m.innerHTML = items.map(q => `<button type="button" role="menuitem" id="${q.id}"${q.bad ? ' data-bad' : ''}${q.off ? ' aria-disabled="true"' : ''}>${escHtml(q.text)}</button>`).join('');
  document.body.append(m); dots.setAttribute('aria-expanded', 'true');
  const d = dots.getBoundingClientRect(), r = m.getBoundingClientRect(), up = d.top - r.height - 4;
  m.style.left = `${Math.max(8, Math.min(innerWidth - r.width - 8, d.right - r.width))}px`;
  m.style.top = `${up > 8 ? up : Math.min(innerHeight - r.height - 8, d.bottom + 4)}px`;
  m.firstElementChild.focus({ preventScroll: true });
  m.addEventListener('keydown', e => {
    const all = [...m.children], to = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    e.stopPropagation();                                        // the arrows would move a picture, Escape close the sheet
    if (e.key === 'Escape') { e.preventDefault(); WandHome.dotsShut(true); }
    else if (e.key === 'Tab') WandHome.dotsShut(true);
    else if (to || e.key === 'Home' || e.key === 'End') { e.preventDefault(); all[to ? (all.indexOf(document.activeElement) + to + all.length) % all.length : e.key === 'Home' ? 0 : all.length - 1].focus(); }
  });
  m.addEventListener('click', e => {
    const b = e.target.closest('button'), q = b && items.find(x => x.id === b.id);
    if (!q || q.off) return;
    WandHome.dotsShut(true);
    q.go();
  });
};
function _wiMenu() {
  const id = state.activeVariantId, last = WandVariants.list(state).length < 2;      // the last idea is the wall itself
  WandHome.dotsMenu(_wiEl('hs-idea-more'), 'hs-idea-menu', 'Idee', [
    { id: 'hs-idea-rename', text: 'Umbenennen', go: () => _wiRename(id) },
    { id: 'hs-idea-delete', text: 'Löschen', bad: true, off: last, go: () => deleteVariant(id) }]);
}

function _wiRename(id) {
  const list = WandVariants.list(state), v = list.find(x => x.id === id), i = list.indexOf(v), was = WandHome.ideaOwn(v);
  WandDialogs.ask(`Idee ${String.fromCharCode(65 + i)} umbenennen`, {
    buttons: [{ id: 'ok', label: 'Speichern', kind: 'primary' }],
    field: { label: 'Name', value: was, max: 60, check: t => (t && list.some(x => x !== v && x.name === t) ? 'Diesen Namen hat schon eine andere Idee.' : '') },
  }, (answer, typed) => {
    if (answer !== 'ok' || typed === was) return;
    let n = i + 1;                                              // emptied: the name it came with
    if (!typed) while (list.some(x => x !== v && x.name === `Idee ${n}`)) n++;
    renameVariant(id, typed || `Idee ${n}`);
  });
}

/** Are the cards those that arrange the pictures that are there (home-arrange.js)? Else templates with empty frames. */
WandIdeas.own = () => !WandIdeas._empty && WandArrange.cards().length > 0;

/** The user's own pictures, arranged. */
function _wiArranged() {
  const last = WandArrange.fresh() && WandArrange._last.id;
  return WandArrange.cards().map((c, i) => {
    const at = c.boxes && new Map(c.boxes.map(b => [b.id, b])), layout = at && { frames: state.frames.map(f => (at.has(f.id) ? { ...f, x: at.get(f.id).x, y: at.get(f.id).y } : f)) };
    return _wiCard({ key: `own-${c.id}`, name: c.name, now: last === c.id, cls: at ? '' : ' is-off', look: at ? variantLookSvg(layout, `hs-own-${i}`, 124) : WandIcons.svg('template', 24), more: at ? '' : '<small>Zu wenig Platz</small>',
      attrs: `data-arrange="${c.id}" data-insight="arrange-card" aria-label="${escHtml(`${c.name}${at ? '' : ', zu wenig Platz'}`)}"${at ? '' : ' aria-disabled="true"'}` });
  });
}

/** The templates for the shown number of pictures. */
function _wiTemplates(t) {
  return t.list.map(c => {
    const said = [c.name, c.full !== c.name ? c.full : '', c.locked ? 'mit Pass' : c.notes].filter(Boolean).join(', '), off = !c.locked && !c.fits;
    return _wiCard({ key: `tpl-${c.id}`, name: c.name, cls: c.locked ? ' is-locked' : off ? ' is-off' : '', look: c.look + (c.locked ? `<b class="hs-tick is-lock">${WandIcons.svg('lock', 12)}</b>` : ''),
      more: off ? `<small>${escHtml(c.why)}</small>` : '', attrs: `data-template="${escHtml(c.id)}" data-insight="template-card" title="${escHtml(c.full)}" aria-label="${escHtml(said)}"${off ? ' aria-disabled="true"' : ''}` });
  });
}

/** Written anew only when it says something else; the keyboard stays on the button it was on. */
function _wiPut(box, html) {
  if (box._html === html) return;
  const at = box.contains(document.activeElement) ? [...box.querySelectorAll('button')].indexOf(document.activeElement) : -1;
  box.innerHTML = box._html = html; box.hidden = !html;
  if (at >= 0) (box.querySelectorAll('button')[at] || box.querySelector('button'))?.focus({ preventScroll: true });
}
/** The gaps between empty frames: none = each template's own; one typed in the dialog stands in its place among them. */
const _wiGaps = own => (own ? WandArrange.GAPS : [...new Set([0, ...WandArrange.GAPS, WandTemplatesUI._state.gap || 0])].sort((a, b) => a - b));

/** What stands round the cards: whose pictures; how many, how far apart, where, and the ways on. At an end the sign of a step stays, for the keyboard. */
function _wiRows(t) {
  const own = WandIdeas.own(), st = WandTemplatesUI._state, places = WandArrange.places(), G = _wiGaps(own), gap = own ? WandArrange.gap : st.gap || 0;
  _wiPut(_wiEl('hs-mode'), !WandArrange.cards().length ? '' : `<div class="hs-seg" role="group" aria-label="Womit">${[['own', 'Deine Bilder', own], ['empty', 'Leere Rahmen', !own]].map(([id, word, on]) => `<button type="button" data-arrange-mode="${id}" aria-pressed="${on}">${word}</button>`).join('')}</div>`);
  const step = (id, text, i, n) => {
    const box = _wiEl(`hs-${id}`), say = box.querySelector('output'), [less, more] = box.querySelectorAll('button');
    if (say.textContent !== text) say.textContent = text;
    less.setAttribute('aria-disabled', String(i <= 0)); more.setAttribute('aria-disabled', String(i >= n - 1));
  };
  _wiEl('hs-count').hidden = own;                                // the own ones are all arranged
  step('count', String(t.count), t.available.indexOf(t.count), t.available.length);
  step('gap', gap ? WandUnits.formatLength(gap, WandUnits.isImperial() || gap % 1 ? 1 : 0) : 'Auto', G.indexOf(gap), G.length);
  const chip = (attr, id, word, on) => `<button type="button" class="pl-chip" ${attr}="${escHtml(id)}" aria-pressed="${on}"><span>${escHtml(word)}</span></button>`, now = WandArrange.place && places.includes(WandArrange.place) ? WandArrange.place : places[0];
  const where = own ? places.map(p => ['data-arrange-place', p, p === 'over' ? 'Über dem Möbel' : 'Freie Wand', p === now]) : WandTemplatesUI.places().map(([p, word]) => ['data-template-place', p, word, p === t.place]);
  _wiPut(_wiEl('hs-where'), where.length < 2 ? '' : `<span>Wo</span><div>${where.map(q => chip(...q)).join('')}</div>`);
  _wiPut(_wiEl('hs-ways'), `${window.WandRoom && WandRoom.row(state, state.activeWallId) ? '<button type="button" class="hf-row" id="hs-band"><span>Über die Ecke</span></button>' : ''}<button type="button" class="hf-row" id="hs-templates-all" data-home="templates-all"><span>Alle Vorlagen</span></button>`);
}

/** The second tap of a double tap on a template's card: the first one has hung it. It hangs nothing, and the message with "Rückgängig" stays (home-ui.js). */
WandIdeas.again = el => performance.now() - (WandIdeas._hung || -1e9) < 600 && !!(el && el.closest && el.closest('[data-template], [data-arrange]'));

function _wiHang(id) {
  const c = WandTemplatesUI.cards().list.find(x => x.id === id);
  if (!c) { WandIdeas.draw(); return; }                         // a card of before: the ones of now
  if (c.locked) { WandPlan.allowTemplate(id); return; }
  if (!c.fits) { WandImagePool._toast(c.notes); return; }
  if (WandTemplatesUI.hang(id)) WandIdeas._hung = performance.now();
}

(function initIdeas() {
  const sheet = _wiEl('home-sheet');
  if (!WandHome.on() || !sheet) return;
  const title = _wiEl('home-sheet-title'), tabs = document.createElement('div'), side = document.createElement('div');
  tabs.id = 'hs-tabs'; tabs.className = 'hs-tabs'; tabs.setAttribute('role', 'tablist'); tabs.setAttribute('aria-label', 'Ideen und Vorlagen');
  tabs.innerHTML = WandIdeas.TABS.map(([id, word]) => `<button type="button" role="tab" id="hs-tab-${id}" data-ideas-tab="${id}" aria-controls="hs-part-${id}">${word}</button>`).join('');
  side.id = 'hs-side'; side.className = 'hs-side';
  side.innerHTML = '<button type="button" id="hs-compare" data-home="compare">Vergleichen</button>';
  tabs.hidden = side.hidden = true;
  title.after(tabs, side);
  tabs.addEventListener('click', e => { const b = e.target.closest('[data-ideas-tab]'); if (b) WandIdeas.show(b.dataset.ideasTab, false, true); });
  tabs.addEventListener('keydown', e => {
    const ids = WandIdeas.TABS.map(t => t[0]), i = ids.indexOf(WandIdeas.tab), to = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: ids.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault(); e.stopPropagation();                    // the arrows would move a picture on the wall
    WandIdeas.show(ids[(to + ids.length) % ids.length], false, true);
    _wiEl(`hs-tab-${WandIdeas.tab}`).focus({ preventScroll: true });
  });
  sheet.addEventListener('click', e => {
    const b = e.target.closest('[data-idea]');
    if (b && b.dataset.idea && b.dataset.idea !== state.activeVariantId) switchVariant(b.dataset.idea);
    if (e.target.closest('#hs-idea-more')) _wiMenu();
    const t = e.target.closest('[data-template]'), n = e.target.closest('[data-step]');
    if (t && !WandIdeas.again(t)) _wiHang(t.dataset.template);
    const a = e.target.closest('[data-arrange]'), mode = e.target.closest('[data-arrange-mode]'), place = e.target.closest('[data-arrange-place]');
    if (a && !WandIdeas.again(a)) { if (WandArrange.apply(a.dataset.arrange)) WandIdeas._hung = performance.now(); WandIdeas.draw(); }
    const at = e.target.closest('[data-template-place]');
    if (at) { WandTemplatesUI._state.where = at.dataset.templatePlace; WandIdeas.draw(); _wiEl('hs-strip-vorlagen').scrollLeft = 0; }
    if (e.target.closest('#hs-band')) _wiEl('btn-tpl-band').click();
    if (place) { WandArrange.set('place', place.dataset.arrangePlace); WandIdeas.draw(); }
    if (mode) { WandIdeas._empty = mode.dataset.arrangeMode === 'empty'; WandIdeas.draw(); _wiEl('hs-strip-vorlagen').scrollLeft = 0; }
    if (!n || n.getAttribute('aria-disabled') === 'true') return;
    const [what, by] = n.dataset.step.split(':'), own = WandIdeas.own();
    if (what === 'gap') {
      const G = _wiGaps(own), to = G[G.indexOf(own ? WandArrange.gap : WandTemplatesUI._state.gap || 0) + Number(by)];
      if (own) WandArrange.set('gap', to); else WandTemplatesUI._state.gap = to || null;
      WandIdeas.draw();
    } else if (WandTemplatesUI.step(Number(by))) { WandIdeas.draw(); _wiEl('hs-strip-vorlagen').scrollLeft = 0; }
  });
  // A press beside the menu, a rolled strip or another size closes it.
  document.addEventListener('pointerdown', e => { if (!e.target.closest('.hs-idea-menu, [aria-haspopup="menu"]')) WandHome.dotsShut(); }, true);
  sheet.addEventListener('scroll', () => WandHome.dotsShut(), true); addEventListener('resize', () => WandHome.dotsShut());
  // A mouse without a sideways wheel reaches the cards at the end of an upright strip, too.
  sheet.addEventListener('wheel', e => {
    const s = _wiUp() && e.target.closest('.hs-strip');
    if (!s || !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY) || s.scrollWidth <= s.clientWidth || (e.deltaY > 0 ? s.scrollLeft + s.clientWidth >= s.scrollWidth - 1 : s.scrollLeft <= 0)) return;      // at its end the page rolls
    e.preventDefault(); s.scrollLeft += e.deltaY;
  }, { passive: false });
})();
