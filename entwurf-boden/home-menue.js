// ============================================================
// NOKKOU — the menu of phone and tablet (job 110; Zuhause and Gratis)
// ============================================================
// Everywhere a computer's column is not (WandBlatt.handy()): five fixed places below, a page grows above them, and the row and the wall
// stand still whatever opens. With something chosen a second row says what one does with it. "Mehr" has only what has no place below.
// The complete list of all functions is the search. The computer keeps its tiles (home-blatt.js) and never comes here.
//   WandMenue.PLACES[thing]   the five places: [[word, sign, target, more], …]. target = 'thing/page' (WandBlatt.PAGES) | 'place:Name' (a row of "Finden") | function
//        more:  at      RegExp on WandBlatt.at(), or function: this place's page is open. `soft`: two places share one page, this one only counts when it was pressed
//               on      function: a switch, pressed or not (a function as target without `on` and without `at` just does it)
//               when    function: false = pale and dead; the place stays, so the row is always full
//               word    function: another word;  lock  function: shows the lock (Gratis);  dot  function: something is open;  voll  filled;  bad  "Löschen"
//   WandMenue.ROW[thing]      the second row, the same form. Kopie, Zoom, Löschen stand in columns 3, 4, 5
//   WandMenue.REST[thing]     the tabs of "Mehr": [[word, sign, content, { when }], …]. content = a list of rows, or { node(), draw(box) }
//        or { page: 'thing/page' }: a page of today that has these tabs in its own head
//        a row: [key, word, sign, act, { on, value, when, bad }]   key: of "Finden" (its value, lock and "can it be"; without `act` the row leads there), or null
//   WandMenue.more(thing, tab)   opens "Mehr" at that tab
//   WandMenue.sel(thing, word)   where a function of the old tiles stands now, opened if needed; a selector for "Finden"
//   WandMenue.led()              the open page was reached from "Mehr"; led(true): back to it; led(null): forget it
//   WandMenue.fit / insets       the place of the wall and what is free of it (home-full.js asks); .geo: the measures in px
//   On <html>: data-handy="hoch" | "quer" and --mx --mw --mb --mh --mv (left, width, foot, height of a page, of a full page)
//   On <body>: data-mn="<thing>", data-mn-page (a page is open), data-mn-full (it is a full one), data-mn-ends (it goes on below)
// ============================================================

window.WandMenue = window.WandMenue || {};

(function () {
  if (!window.WandHome || !WandHome.on()) return;
  const M = WandMenue, D = WandDinge, B = WandBlatt, F = WandFind, root = document.documentElement, body = document.body;
  const byId = id => document.getElementById(id), $ = q => document.querySelector(q), ic = (n, s = 22) => WandIcons.svg(n, s);
  M.on = () => !B.pc();

  // ---- What the places need to know -----------------------------
  const zone = () => WandZones.list(state).find(z => z.id === state.ui.selectedZoneId) || null;
  const rowOf = key => F.rows().find(r => r.key === key), can = key => () => { const r = rowOf(key); return !!r && !!F.can(r); };
  const chosen = () => getSelectedFrames(), many = n => () => chosen().length >= n;
  const do_ = word => () => WandSchnell.act(word, { treppe: 'einbau', schiene: 'einbau' }[M.thing()] || M.thing());
  const flat = () => !(window.Wand3D && (Wand3D.active || Wand3D.wanted()));
  const part = id => () => WandRoomPage.live() && WandRoomPage.parts().includes(id);
  const stairs = () => WandRoomPage.on && WandRoomPage.stairsOn();
  const tile = (thing, word) => B.TILES[thing].find(t => t[0] === word), locked = t => () => !!(t && t[3] && t[3].lock && t[3].lock());
  const zoom = ['Zoom', 'zoom-in', do_('Zoom'), { on: () => !!WandFocus.on || WandFull.nearOn() }];
  const gone = ['Löschen', 'trash', do_('Löschen'), { bad: true }];
  const more = ['Mehr', 'more', () => M.more(), { at: () => moreOpen(), when: () => tabsOf(thing).length > 0 }];
  const hangs = n => tile('haengen', n);

  M.PLACES = {
    wand: [
      ['Aussehen', 'aussehen', 'wand/farbe', { at: /^own wand (Aussehen|Eigene Farbe)/ }],
      ['Abstände', 'masse', () => WandHome.act('figures'), { on: () => !!WandHome._figures, when: flat }],
      ['3D', 'cube', () => byId('btn-wall-3d').click(), { on: () => !flat() }],
      ['Dazu', 'plus', 'plus', { voll: true, at: /^(plus|tool|own plus)/ }],
      more,
    ],
    bild: [
      ['Aussehen', 'aussehen', 'bild/rahmen', { at: /^bild rahmen (?!groesse)/ }],
      ['Grösse', 'groesse', 'bild/groesse', { at: /^bild rahmen groesse/ }],
      ['Lage', 'lage', 'bild/lage', { at: /^bild lage/ }],
      ['Foto', 'motif', 'bild/tauschen', { at: /^(own bild Ausschnitt|bild bild)/ }],
      more,
    ],
    moebel: [
      ['Aussehen', 'aussehen', 'moebel/farbe', { at: /^moebel look/, when: () => D.has(zone(), 'look') }],
      ['Grösse', 'groesse', 'moebel/groesse', { at: /^moebel size/ }],
      ['Lage', 'lage', 'moebel/lage', { at: /^moebel place/ }],
      ['Modell', 'furniture', 'moebel/modell', { at: /^moebel model/, when: () => D.has(zone(), 'model') }],
      more,
    ],
    einbau: [
      ['Aussehen', 'aussehen', 'einbau/farbe', { at: /^einbau farbe/, when: part('farbe') }],
      ['Grösse', 'groesse', 'einbau/groesse', { at: /^einbau mass/ }],
      ['Lage', 'lage', 'einbau/lage', { at: /^einbau lage/ }],
      ['Form', 'form', 'einbau/form', { at: /^einbau form/, when: part('form') }],
      more,
    ],
    treppe: [
      ['Richtung', 'mirror', 'einbau/richtung', { at: /^einbau way/ }],
      ['Grösse', 'groesse', 'einbau/groesse', { at: /^einbau mass/ }],
      ['Podest', 'form', 'einbau/podest', { at: /^einbau landing/ }],
      ['Regel', 'list', 'einbau/regel', { at: /^einbau rule/ }],
      gone,
    ],
    // One rail over the whole wall: how high it is, by a figure or one step at a time, and what hangs from it.
    schiene: [
      ['Höhe', 'hoehe', 'einbau/groesse', { at: /^einbau mass/ }],
      ['Höher', 'align-top', () => WandRoomPage.railBy(-1), { when: () => WandRail.get(state).railYCm > 0 }],
      ['Tiefer', 'align-bottom', () => WandRoomPage.railBy(1)],
      ['Seile', 'print', 'haengen/drucken:Seile und Haken', { when: can('haengen/drucken:Seile und Haken'), lock: () => WandPlan.isFree() }],
      gone,
    ],
    mehrere: [
      ['Ausrichten', 'align-top', 'mehrere/ausrichten', { at: /^own mehrere Ausrichten/, when: many(2) }],
      ['Verteilen', 'distribute-h', 'mehrere/verteilen', { at: /^own mehrere Verteilen/, when: many(2) }],
      ['Abstand', 'spacing', 'mehrere/abstand', { at: /^own mehrere Abstand/, when: many(2) }],
      ['Gruppe', 'group', 'mehrere/gruppe', { at: /^own mehrere Gruppe/, when: many(2) }],
      more,
    ],
    messen: [
      ['Material', 'material', 'messen/material', { at: /^(messen material|own messen Ständer)/ }],
      ['Grösse', 'groesse', 'messen/groesse', { at: /^messen size/ }],
      ['Wände', 'walls', 'messen/waende', { at: /^messen (wand|farbe)/ }],
      ['Dazu', 'plus', 'messen/einbauen', { voll: true, at: /^messen ein/ }],
      [...more.slice(0, 3), { at: /^messen (decke|einheit)/ }],
    ],
    haengen: [
      ['Zu klären', 'warning', hangs('Zu klären')[2], { at: /^own haengen (Zu klären|Vor dem Bohren klären|Plan abschliessen)/, when: hangs('Zu klären')[3].when, dot: hangs('Zu klären')[3].dot }],
      ['Womit', 'womit', hangs('Womit')[2], { at: /^own haengen Womit/, when: hangs('Womit')[3].when, lock: locked(hangs('Womit')) }],
      ['Drucken', 'print', 'haengen/drucken', { at: /^own haengen Drucken/, when: hangs('Drucken')[3].when, lock: locked(hangs('Drucken')) }],
      ['Loslegen', 'los', hangs('Loslegen')[2], { voll: true, lock: locked(hangs('Loslegen')) }],
      more,
    ],
  };
  M.ROW = {
    bild: [
      ['Rückseite', 'rueckseite', 'bild/rueckseite', { word: () => tile('bild', 'Rückseite')[3].word(), dot: () => tile('bild', 'Rückseite')[3].dot() }],
      ['Auswählen', 'mehrere', do_('Auswählen')],
      ['Kopie', 'copy', do_('Kopie')], zoom, gone,
    ],
    moebel: [
      ['Abstand', 'spacing', () => M.more('moebel', 'Möbel'), { at: () => moreOpen(), soft: true }],
      ['Schrauben', 'womit', () => M.more('moebel', 'Schrauben'), { at: () => moreOpen(), soft: true, when: () => WandLedge.is(zone()) }],
      ['Kopie', 'copy', do_('Kopie')], zoom, gone,
    ],
    // The first two are lines of its "Mehr": what is most asked of that thing.
    einbau: [
      ['Leitung', () => { const z = WandRoomPage.thing(); return !z || !WandZones.kindOf(z).cables ? (z && z.kind === 'niche' ? 'motif' : 'spacing') : WandZones.isFlue(z) ? 'fireplace' : 'outlet'; }, () => M.more('einbau'), { at: () => moreOpen(), soft: true, when: () => !!WandRoomPage.thing(), word: () => { const z = WandRoomPage.thing(); return z && z.kind === 'niche' ? 'Bilder' : !z || !WandZones.kindOf(z).cables ? 'Abstand' : WandZones.isFlue(z) ? 'Kaminzug' : 'Leitung'; } }],
      ['Name', 'edit', () => { M.more('einbau'); box.querySelector('[data-f="label"]')?.focus(); }, { at: () => moreOpen(), soft: true, when: () => !!WandRoomPage.thing() }],
      ['Kopie', 'copy', do_('Kopie'), { when: () => !!WandRoomPage.thing() }],
      [...zoom.slice(0, 3), { ...zoom[3], when: () => !!WandFocus.thing() || WandFocus.on }], gone,
    ],
    mehrere: [
      ['Treppe', 'stairs', () => alignSelectedToStaircase(), { when: () => many(2)() && isStaircaseWall() }],
      ['Alle', 'for-all', do_('Alle'), { on: () => state.frames.length > 0 && chosen().length === state.frames.length }],
      ['Kopie', 'copy', do_('Kopie'), { when: many(1) }],
      ['Sperren', 'lock', do_('Sperren'), { on: () => many(1)() && chosen().every(f => f.locked), when: many(1) }],
      [...gone.slice(0, 3), { bad: true, when: many(1) }],
    ],
  };
  // On a wall without stairs that column says "Grösse": the page with one size for all of them.
  const sizes = ['Grösse', 'groesse', 'mehrere/groesse', { at: /^mehrere m-groesse/, when: many(2) }];

  /** Whose rows are there. */
  M.thing = () => {
    if (WandSelect.on) return 'mehrere';
    if (WandRoomPage.live()) return !WandRoomPage.picked() ? 'messen' : stairs() ? 'treppe' : WandRoomPage.railOn() ? 'schiene' : 'einbau';
    return B.rooted() === 'haengen' || (B.own() && B.own().thing === 'haengen') ? 'haengen' : B.chosen() || 'wand';
  };
  const second = thing => (thing === 'mehrere' && !isStaircaseWall() ? [sizes, ...M.ROW.mehrere.slice(1)] : M.ROW[thing] || null);
  const all = thing => [...(second(thing) || []), ...M.PLACES[thing]];

  // ---- "Mehr" -----------------------------------------------------
  const go = (key, word, sign, o) => [key, word, sign, null, o];
  /** What is shown on the wall: the boxes of the old menu "Ansicht" stay the truth. */
  const shows = (word, sign, id) => [null, word, sign, () => byId(`toggle-${id}`).click(), { on: () => byId(`toggle-${id}`).checked }];
  /** A tab that is no plain list (home-bild.js). `gone`: what was lent to it goes home; `sel`: where a word stands on it. */
  const lazy = k => ({ node: () => WandBild[k].node(), draw: () => WandBild[k].draw(), gone: () => WandBild[k].gone && WandBild[k].gone(), sel: w => (WandBild[k].sel ? WandBild[k].sel(w) : '') });
  M.REST = {
    wand: [
      ['Linien', 'linie', { node: () => WandOrt.lend('linien'), draw: () => WandOrt.lend('linien') }],
      ['Ansicht', 'ansicht', [shows('Bilder', 'motif', 'images'), shows('Bohrpunkte', 'drill-card', 'drills'), shows('Hilfen beim Schieben', 'spacing', 'smart-spacing'), shows('Linien', 'linie', 'guides')]],
      ['Wand', 'template', [
        [null, 'Auswählen', 'mehrere', () => { B.close(); WandHome.act('select'); }, { when: () => state.frames.length > 0 }],
        [null, 'Ganze Wand zeigen', 'fit', () => { B.close(); WandFull.look('ganz'); }, { was: 'Ganz' }],
        [null, 'Wand leeren', 'trash', () => { B.close(); byId('btn-clear').click(); }, { was: 'Leeren', bad: true, when: can('wand:Wand leeren') }],
      ]],
    ],
    bild: [
      ['Allgemein', 'settings', lazy('general')],
      ['Rückseite', 'rueckseite', lazy('back')],
      ['Für alle', 'for-all', [
        [null, 'Aussehen für alle', 'aussehen', () => WandCard.forAll('look'), { when: () => { const f = WandCard.frame(); return !!f && state.frames.length > 1 && !WandKind.bare(f); } }],
        [null, 'Aufhänger für andere', 'haken', () => WandBack.others(WandCard.frame(), false), { when: () => state.frames.length > 1 && WandBack.has(WandCard.frame()) }],
        [null, 'Tiefe für andere', 'leinwand', () => WandBack.others(WandCard.frame(), true), { when: () => { const f = WandCard.frame(); return !!f && state.frames.length > 1 && WandKind.of(f) !== 'poster'; } }],
        [null, 'Rückseite des nächsten', 'next', () => WandBack.go(WandBack.next(WandCard.frame()).id), { when: () => { const f = WandCard.frame(); return !!f && !!WandBack.next(f); } }],
        [null, 'Bohrdaten kopieren', 'copy', () => copyDrillDataForSelection(), { lock: () => WandPlan.isFree() }],
      ]],
    ],
    // Lines with − and + (home-dinge.js), nothing that leads on.
    moebel: [['Möbel', 'furniture', { node: () => D.sheet('moebel'), draw: () => D.draw() }], ['Schrauben', 'womit', { node: () => D.sheet('loch'), draw: () => D.draw() }, { when: () => WandLedge.is(zone()) }]],
    einbau: [['Öffnung', 'window', { node: () => D.sheet('einbau'), draw: () => D.draw() }, { when: () => !!WandRoomPage.thing() }]],
    treppe: [], schiene: [],
    mehrere: [['Bilder', 'mehrere', [
      [null, 'Auf eine Treppe legen', 'stairs', () => alignSelectedToStaircase(), { when: () => isStaircaseWall() && many(2)() }],
      [null, 'Symmetrisch', 'mirror', () => WandBild.rule('mirror'), { on: () => WandBild.holds('mirror'), when: () => many(2)() && (chosen().length < 4 || WandBild.holds('mirror')) }],
      [null, 'Breite und Höhe', 'groesse', () => B.go('mehrere/groesse'), { when: () => isStaircaseWall() && many(2)() }],      // on every other wall column 1 has it
      [null, 'Position und Rahmentyp', 'settings', () => B.go('mehrere/mehr'), { when: many(2) }],
      go('mehrere/abstand:Regeln lösen', 'Regeln lösen', 'unlink')]]],
    messen: [['Decke', 'decke', { page: 'messen/decke' }], ['Einheit', 'ruler', { page: 'messen/einheit' }]],      // two pages of the room with these tabs in their head (room-page.js, DUO)
    haengen: [
      ['Tabelle', 'table', { node: () => WandList.lend(), draw: () => WandList.lend() }, { when: () => state.frames.length > 0 }],
      // In Gratis the Pass says why not; else both answers stand in the tab itself.
      ['Höhe', 'hoehe', [[null, 'Höhe mit', 'hoehe', () => B.go(hangs('Höhe')[2]), { lock: () => true }], go('haengen:Gerade?', 'Gerade?', 'gerade')], { when: () => hangs('Höhe')[3].when() && !WandPlan.canHang() }],
      ['Höhe', 'hoehe', { node: () => WandOrt.lend('hoehe'), draw: () => WandOrt.lend('hoehe') }, { when: () => hangs('Höhe')[3].when() && WandPlan.canHang() }],
      ['Prüfen', 'check', [go('haengen/vorher:Breite der Wand', 'Breite der Wand', 'masse'), go('haengen/vorher:Sofa', 'Sofa', 'furniture')]],
      ['Ablauf', 'ablauf', [go('haengen/schritte:Anzeichnen', 'Anzeichnen', 'edit'), go('haengen/schritte:Kontrollieren', 'Kontrollieren', 'check'), go('haengen/schritte:Bohren', 'Bohren', 'womit')]],
    ],
  };

  const page = document.createElement('div');
  page.id = 'mn-more'; page.className = 'mn-more';
  page.innerHTML = '<div class="mn-tabs" role="tablist" aria-label="Mehr"></div><div class="mn-box" role="tabpanel" id="mn-box"></div>';
  const tabs = page.firstChild, box = page.lastChild, seen = {};      // seen: the tab each thing was left at
  let of = '', at = '';
  const moreOpen = () => { const o = B.own(); return !!o && o.what === page; };
  const tabsOf = thing => (M.REST[thing] || []).filter(t => (!t[3] || !t[3].when || t[3].when()) && (!Array.isArray(t[2]) || t[2].some(rowThere)));      // a tab with nothing in it does not stand there
  const rowsOf = t => (Array.isArray(t[2]) ? t[2].filter(r => rowThere(r)) : null);
  const rowThere = ([key, , , , o = {}]) => (!o.when || o.when()) && (!key || can(key)());
  const tag = r => r[0] || r[1];

  M.more = function (thing = M.thing(), tab) {
    const list = tabsOf(thing);
    if (!list.length) return false;
    of = thing; at = (list.find(t => t[0] === tab) || list.find(t => t[0] === seen[thing]) || list[0])[0]; seen[thing] = at;
    led = null;
    const own = list.find(t => t[0] === at)[2].page;
    if (own) return B.go(own) !== false;
    if (moreOpen()) { fill(); return true; }
    page._tab = '';
    fill();
    const f = WandCard.frame(), name = { wand: () => `Wand ${WandRoom.letter(state, state.activeWallId) || 'A'}`, bild: () => (f ? (WandChecks.autoName(f.name) ? WandChecks.title(f) : f.name) : 'Bild'), treppe: B.TITLE.einbau }[thing] || B.TITLE[thing];
    return B.page(thing === 'treppe' ? 'einbau' : thing, name(), page, { gone: () => { nameHome(); leave(); } });
  };
  /** The one field for the name is only lent to a row: back to its place before that row goes, or the card would look for it in vain. */
  function nameHome() { const n = box.querySelector('#hc-name'); if (n) { $('.bl-name').append(n); page._tab = ''; box._html = null; } }
  /** What a tab was lent goes back before the tab does. */
  const leave = () => { const t = page._open; page._open = null; if (t && t.gone) t.gone(); };
  /** The open tab as 'bild Rückseite', or ''. */
  M.tab = () => (moreOpen() ? `${of} ${at}` : '');
  /** The tab that is chosen now; written anew only where something else is so. */
  function fill() {
    const list = tabsOf(of), t = list.find(q => q[0] === at) || list[0];
    if (!t) return;
    at = t[0];
    const head = list.map(q => `<button type="button" role="tab" id="mn-tab-${list.indexOf(q)}" data-mn-tab="${q[0]}" aria-controls="mn-box" aria-selected="${q === t}" tabindex="${q === t ? 0 : -1}">${ic(q[1], 18)}<span>${q[0]}</span></button>`).join('');
    if (tabs._of !== of + list.map(q => q[0])) { tabs._of = of + list.map(q => q[0]); tabs.innerHTML = `<i aria-hidden="true"></i>${head}`; }
    else for (const b of tabs.querySelectorAll('button')) { const on = b.dataset.mnTab === at; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; }
    tabs.hidden = list.length < 2;
    tabs.style.setProperty('--n', list.length); tabs.style.setProperty('--at', list.indexOf(t));
    box.setAttribute('aria-labelledby', `mn-tab-${list.indexOf(t)}`);
    const key = `${of} ${at}`, rows = rowsOf(t);
    if (page._tab !== key) leave();
    if (rows) {
      const html = `<div class="or-rows">${rows.map(line).join('')}</div>`;
      if (page._tab !== key || box._html !== html) {
        const had = box.contains(document.activeElement) && document.activeElement.dataset.mnRow, name = byId('hc-name'), typing = name && document.activeElement === name;
        if (name && box.contains(name)) { if (typing && page._tab === key) return; nameHome(); }      // the name is being written: nothing under it changes
        box.innerHTML = box._html = html;
        const slot = box.querySelector('[data-mn-name]');
        if (slot && name) slot.append(name);
        if (had) box.querySelector(`[data-mn-row="${CSS.escape(had)}"]`)?.focus({ preventScroll: true });
      }
    } else {
      if (page._tab !== key) { nameHome(); box._html = null; page._open = t[2]; box.replaceChildren(t[2].node()); }
      else if (t[2].draw) t[2].draw(box);
    }
    if (page._tab !== key) { page._tab = key; box.scrollTop = 0; }
    ends();
  }
  function line(r) {
    const [key, word, sign, act, o = {}] = r, f = key && rowOf(key);
    if (act === 'name') return `<div class="hf-row mn-name">${ic(sign, 20)}<span>Name</span><b data-mn-name></b></div>`;      // the one field for it (home-card.js) is lent
    let now = '';
    B.asks = true; try { now = o.value ? o.value() : f && f.value ? f.value() : ''; } catch { /* a question that cannot be answered stays open */ } finally { B.asks = false; }
    const lock = (o.lock && o.lock()) || (f && F.locked(f)), on = o.on ? !!o.on() : null;
    return `<button type="button" class="hf-row${o.bad ? ' is-bad' : ''}" data-mn-row="${escHtml(tag(r))}"${on == null ? '' : ` role="switch" aria-checked="${on}"`}>${ic(sign, 20)}<span>${escHtml(word)}</span>${on == null ? `<small>${escHtml(String(now || ''))}</small>` : '<i class="hf-switch" aria-hidden="true"></i>'}${lock ? `<i role="img" aria-label="Mit dem Pass">${ic('lock', 16)}</i>` : ''}</button>`;
  }
  page.addEventListener('click', e => {
    const t = e.target.closest('[data-mn-tab]');
    if (t) { at = seen[of] = t.dataset.mnTab; fill(); return; }
    const b = e.target.closest('[data-mn-row], [data-mn-lead]');      // data-mn-lead: a button of a made tab that leads away, its own listener has done it
    if (!b) return;
    const lead = 'mnLead' in b.dataset, r = !lead && tabsOf(of).flatMap(q => rowsOf(q) || []).find(q => tag(q) === b.dataset.mnRow);
    if (!r && !lead) return;
    const from = { thing: of, tab: at };
    if (r && r[3]) r[3](); else if (r) F.go(r[0]);
    // What it led to has a sign back that leads here again.
    const mark = () => { if (!moreOpen() && B.level() && M.thing() === from.thing) { led = from; B.sync(); if (window.WandZurueck) WandZurueck.sync(); } };      // one level more for the gesture
    mark(); setTimeout(mark, 350);
    if (!e.detail) setTimeout(() => { if (B.level() && !moreOpen() && !document.activeElement.closest('#blatt, #home-sheet, .panel, #room-page')) B.toPage(); }, 360);
    if (e.detail && !moreOpen()) WandFull._guard(b.getBoundingClientRect(), WandFull.TURN_MS);
    if (moreOpen()) fill();
  });
  tabs.addEventListener('keydown', e => {
    const l = [...tabs.querySelectorAll('button')], i = l.indexOf(document.activeElement), to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: l.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const b = l[(to + l.length) % l.length];
    at = seen[of] = b.dataset.mnTab; fill(); b.focus({ preventScroll: true });
  });

  let led = null;
  M.led = function (v) {
    if (v === undefined) return !!led;
    const l = led; led = null;
    if (v && l) { B.drop(); if (WandHome.view() === 'picture' || WandRoomPage.live()) M.quiet(); return M.more(l.thing, l.tab); }
    return false;
  };
  /** The page of today that lies under "Mehr" goes, or it would be there again after it. */
  M.quiet = () => { if (body.dataset.homeSettings) { WandBack.want = false; WandFull.settings(false); WandBack.sync(); } };

  // ---- The rows ---------------------------------------------------
  const dock = byId('home-dock'), steps = byId('home-steps'), plus = byId('btn-plus'), header = $('.app-header'), acts = $('.header-actions'), place = byId('btn-ort');
  const nav = document.createElement('div');
  nav.id = 'mn'; nav.setAttribute('role', 'toolbar'); nav.setAttribute('aria-label', 'Menü');
  nav.innerHTML = `<div class="mn-line" hidden><span role="status"></span><button type="button"></button></div>${['two', 'one'].map(k => `<div class="mn-row" data-row="${k}">${'<button type="button"></button>'.repeat(5)}</div>`).join('')}`;
  const say = nav.children[0], rows = { two: nav.children[1], one: nav.children[2] };
  let last = null, came = null, thing = '', pressing = false;      // pressing: a page is on its way, the word is kept until it stands

  /** The word of the place whose page is open, or ''. */
  M.now = () => {
    const where = B.at();
    if (!where) { if (!pressing) last = null; return ''; }
    const list = all(thing), hit = list.filter(([, , , o = {}]) => o.at && (typeof o.at === 'function' ? o.at() : o.at.test(where))), was = last && last.thing === thing && last.word;
    if (was && (hit.some(p => p[0] === was) || (!hit.length && last.where === where))) return was;
    return led ? 'Mehr' : ((hit.find(p => !p[3].soft) || hit[0] || [''])[0]);
  };

  function put(b, p, open) {
    const [word, mark, , o = {}] = p, sign = typeof mark === 'function' ? mark() : mark, name = o.word ? o.word() : word, dead = o.when ? !o.when() : false, lock = !!(o.lock && o.lock()), dot = !!(o.dot && !dead && o.dot());
    const key = [name, sign, lock, dot].join('|');
    if (b._key !== key) {
      const other = b._word !== undefined && b._word !== name;
      b._key = key; b._word = name;
      b.innerHTML = `${ic(sign, 22)}<span>${escHtml(name)}</span>${lock ? `<i role="img" aria-label="Mit dem Pass">${ic('lock', 13)}</i>` : ''}${dot ? '<i class="mn-dot"></i>' : ''}`;
      if (other && WandFeel.gliding() && !calm()) b.animate([{ opacity: 0.15 }, { opacity: 1 }], { duration: 160, easing: 'ease-out' });      // only where the word changes
    }
    b.dataset.mn = word;
    b.className = `${o.voll ? 'is-voll' : ''}${o.bad ? ' is-bad' : ''}`;
    if (b.disabled !== dead) b.disabled = dead;
    const attr = (n, v) => { if (v == null) b.removeAttribute(n); else if (b.getAttribute(n) !== String(v)) b.setAttribute(n, String(v)); };
    attr('aria-expanded', o.at ? open === word : null); attr('aria-pressed', o.on ? !!o.on() : null);
  }
  const points = f => (window.WandWarn && WandWarn._list ? WandWarn.open_().filter(p => p.ids.includes(f.id)) : []);
  /** One line above the rows: how many are chosen, or what is to be settled at this picture. */
  function told() {
    if (thing === 'mehrere') { const n = chosen().length; return [WandFull.chosenGroup() ? B.TITLE.mehrere() : n ? `${n} ${n === 1 ? 'Bild' : 'Bilder'}` : 'Bilder antippen', 'Fertig', () => { if (WandSelect.on) WandSelect.stop(); else selectFrame(null); }]; }
    const f = thing === 'bild' && WandCard.frame(), p = f ? points(f) : [];
    return p.length ? [p.length === 1 ? '1 Punkt offen' : `${p.length} Punkte offen`, 'Zu klären', () => WandWarn.open()] : null;
  }

  let quiet = 0;
  const calm = () => performance.now() - quiet < 250;      // after a key or a step back nothing moves by itself
  addEventListener('keydown', () => { quiet = performance.now(); }, true);
  addEventListener('click', e => { if (e.target.closest?.('#btn-undo, #btn-redo, .wand-pool-toast-action')) quiet = performance.now(); }, true);
  M.calm = calm;

  const flag = (e, name, v) => { if (v == null || v === false) delete e.dataset[name]; else if (e.dataset[name] !== String(v === true ? '' : v)) e.dataset[name] = v === true ? '' : v; };
  /** Everything follows the app; it changes nothing in the plan. Called at the end of WandBlatt.sync. */
  M.draw = function () {
    seat();
    if (!M.on()) return;
    layout();
    const next = M.thing();
    if (next !== thing) { last = null; if (led && led.thing !== next) led = null; thing = next; WandHome.stepMark(); }
    const list = body.dataset.homeList === 'on', open = !!B.level() || list || WandHome.view() === 'settings', full = open && !list && isFull();
    flag(body, 'mn', thing); flag(body, 'mnPage', open && !WandHangMode.on()); flag(body, 'mnFull', full);
    const now = M.now(), two = second(thing), said = told();
    rows.two.hidden = !two;
    if (two) two.forEach((p, i) => put(rows.two.children[i], p, now));
    M.PLACES[thing].forEach((p, i) => put(rows.one.children[i], p, now));
    say.hidden = !said;
    if (said) { const [t, w, act] = said; if (say.firstChild.textContent !== t) say.firstChild.textContent = t; if (say.lastChild.textContent !== w) say.lastChild.textContent = w; say._act = act; }
    if (moreOpen()) { if (of !== thing) B.drop(true); else fill(); }
    snug();
    ends();
  };
  /** These pages are only as high as what they hold, as in the draft; pages with tabs keep the one height. Only the upper border moves: the row and the wall stand still. */
  M.SNUG = /^(ort$|own ort |own haengen |own messen |messen (material|size)|own mehrere |bild )/;
  const grown = new ResizeObserver(() => requestAnimationFrame(snug)); let seenIn = '';
  function snug() {
    if ('typing' in body.dataset || !geo.mh) return;
    const it = !('mnPage' in body.dataset) || 'mnFull' in body.dataset || (moreOpen() && !tabs.hidden) || !M.SNUG.test(B.at()) || (WandCard._own && thing === 'bild') ? null : moreOpen() ? (rowsOf(tabsOf(of)[0]) ? box : null) : /^bild /.test(B.at()) ? $('.app-body > .panel-right') : B.level() === 'page' && !B.own() ? $('#room-page .rp-pane[data-on] > .rp-scroll') : $('#blatt > :is(.bl-own, .bl-panes):not([hidden])');
    let h = geo.mh;
    if (it) {
      root.style.setProperty('--mh', '120px');
      let inner = 0;                                                            // what a list inside it still hides ("Zu klären" has one of its own over its foot)
      for (const l of it.querySelectorAll('.warn-list')) inner += l.scrollHeight - l.clientHeight;
      h = Math.min(geo.mh, Math.max(150, 48 + 62 + it.scrollHeight + inner + (it.previousElementSibling && it.closest('#room-page') ? it.previousElementSibling.offsetHeight : 0)));
    }
    if (root.style.getPropertyValue('--mh') !== `${h}px`) root.style.setProperty('--mh', `${h}px`);
    const key = it ? B.at() : '';
    if (key !== seenIn) { seenIn = key; grown.disconnect(); if (it) for (const c of it.querySelectorAll(':scope > *, :scope > * > *, .bi')) grown.observe(c); }
  }
  /** Pages that need the height: what is searched in, printed, or has cards. */
  const isFull = () => !!byId('blatt') && (byId('blatt').hasAttribute('data-tall') || WandHome._big);

  /** Goes the page on below? Then it ends softly over the row. */
  const SCROLLS = '#blatt .bl-own, .mn-box, #home-sheet .home-sheet-body, .app-body > .panel, .app-body > .panel > .panel-content, #room-page, #room-page .rp-scroll, #home-list, #home-list .hl-body, #inspector-empty-zone';
  let late = 0;
  const ends = () => { if (!late) late = requestAnimationFrame(() => { late = 0; flag(body, 'mnEnds', 'mnPage' in body.dataset && [...document.querySelectorAll(SCROLLS)].some(e => e.checkVisibility() && /auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight - e.scrollTop - e.clientHeight > 6)); }); };
  addEventListener('scroll', ends, { capture: true, passive: true });
  M.ends = ends;

  // ---- What a tap does ----------------------------------------------
  let lately = null, dead = 0;
  nav.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.parentElement === say) { say._act(); return; }
    const t = performance.now(), word = b.dataset.mn;
    if (e.detail && (t < dead || (lately && lately[0] === word && t - lately[1] < WandFull.TURN_MS))) return;      // the second half of a double tap: neither shuts the page again nor takes the next thing
    lately = [word, t];
    const p = all(thing).find(q => q[0] === word);
    if (p) press(p, e.detail > 0);
  });
  function press([word, , target, o = {}], finger) {
    const was = thing;
    if (o.at) {
      if (M.now() === word) { B.close(); return; }
      if (window.WandList && WandList.on()) WandHome.act('figures');
      // A page of the card needs the choice as it is, not the mode that ticks.
      if (WandSelect.on && typeof target === 'string' && !B.SUB[target]) { const ids = [...state.selectedFrameIds]; WandSelect.stop(); _wsSet(ids); }
      led = null; B.drop();
      last = came = { thing: was, word };
      pressing = true;
      try { if (B.go(target) === false) last = null; } finally { pressing = false; }
      if (last) last.where = B.at();
      B.sync();
      if (!finger && B.level()) requestAnimationFrame(() => B.toPage());
      return;
    }
    if (o.bad) dead = performance.now() + 400;
    if (B.level() && !o.on) B.close();
    B.go(target);
    B.sync();
  }
  /** The focus comes back to the place whose page went. */
  M.focus = () => { const b = came && came.thing === thing && [...nav.querySelectorAll('[data-mn]')].find(q => q.dataset.mn === came.word && !q.disabled); (b && b.checkVisibility() ? b : rows.one.querySelector('button:enabled') || $('#home-steps [aria-current]'))?.focus({ preventScroll: true }); };

  // Pages of the card, the furniture and the room stand elsewhere in the document than their head: Tab goes on into them.
  byId('blatt-kopf').addEventListener('keydown', e => {
    if (e.key !== 'Tab' || e.shiftKey || !M.on() || !e.target.closest('.bl-sign')) return;
    const on = [...document.querySelectorAll('.app-body > .panel-right, #room-page, #home-sheet .home-sheet-body')].filter(q => q.checkVisibility()).flatMap(q => [...q.querySelectorAll('button, input, select, a[href], [tabindex="0"]')]).find(q => !q.disabled && q.tabIndex >= 0 && q.checkVisibility({ visibilityProperty: true }) && q.offsetHeight > 1);
    if (on) { e.preventDefault(); on.focus(); }
  });

  /** Words of the old tiles that are called otherwise here. */
  const WORDS = { wand: { Masse: 'Abstände', Farbe: 'Aussehen' }, messen: { Einbauen: 'Dazu' }, moebel: { Farbe: 'Aussehen' }, einbau: { Farbe: 'Aussehen', Masse: 'Grösse' }, bild: { Tauschen: 'Foto', Rahmen: 'Aussehen' } };
  M.sel = function (kind, word) {
    if (!M.on()) return '';
    const w = (WORDS[kind] || {})[word] || word;
    if (kind === 'einbau' && WandRoomPage.on && !WandRoomPage.thing()) kind = stairs() ? 'treppe' : WandRoomPage.railOn() ? 'schiene' : kind;
    if (all(kind).some(p => p[0] === w)) { if (B.level()) B.close(); return `#mn [data-mn="${w}"]`; }
    const made = tabsOf(kind).find(t => t[2].sel && t[2].sel(w));
    if (made && M.more(kind, made[0])) return made[2].sel(w);
    const tab = tabsOf(kind).find(t => Array.isArray(t[2]) && t[2].some(r => r[1] === w || (r[4] && r[4].was === w))), r = tab && tab[2].find(q => q[1] === w || (q[4] && q[4].was === w));
    if (!tab || !M.more(kind, tab[0])) return '';
    return `#mn-box [data-mn-row="${tag(r)}"]`;
  };

  // ---- Where it all stands ------------------------------------------
  const edge = n => parseFloat(getComputedStyle(root).getPropertyValue(`--edge-${n}`)) || 0;
  const geo = M.geo = {};
  /** The measures of the draft. The wall has one place; the menu lies over the free ground below it, or beside it where the screen lies on its side. */
  function measure() {
    const W = innerWidth, H = innerHeight, quer = W > H && W >= 560, head = Math.round(header.getBoundingClientRect().bottom) || 52, foot = Math.max(quer ? 12 : 14, edge('b'));
    const mw = quer ? Math.round(Math.min(380, Math.max(W < 640 ? 270 : 316, W * 0.27))) : Math.min(W - (W < 351 ? 16 : 24), 420), mx = quer ? W - mw - 14 - edge('r') : Math.round((W - mw) / 2);
    Object.assign(geo, { W, H, quer, head, foot, mw, mx });
  }
  M.fit = function (b) {
    measure();
    const { W, H, quer, head, mx } = geo, wrap = byId('svg-wrapper').getBoundingClientRect(), left = quer ? 0 : 14;
    let s, x, y;
    if (quer) {
      const rw = mx - 0, rh = H - head;
      s = Math.min((rw - 32) / b.width, (rh - 60) / b.height); x = (rw - b.width * s) / 2; y = head + Math.max(12, (rh - 44 - b.height * s) / 2);
    } else {
      const free = H - head;
      s = Math.min((W - 28) / b.width, free * 0.52 / b.height); x = (W - b.width * s) / 2; y = head + free * (H < 600 ? 0.05 : 0.095);
    }
    if (!(s > 0)) s = state.view.pxPerCm > 0 ? state.view.pxPerCm : 0.1;
    return { pxPerCm: s, zoom: 1, panX: x - wrap.left - b.x * s, panY: y - wrap.top - b.y * s, userAdjusted: false };
  };
  M.insets = function (w, h, d, sheet) {
    measure();
    const top = Math.max(0, Math.round(h.bottom - w.top)) + 8, bar = d.checkVisibility() ? d.getBoundingClientRect() : null;
    const over = sheet ? [...document.querySelectorAll(PAGES + ', #home-ask, #home-ready, #blatt-stapel')].filter(e => e.checkVisibility() && !e.closest('[aria-hidden="true"]')).map(e => e.getBoundingClientRect()).filter(r => r.height > 4) : [];
    if (geo.quer) return { top, bottom: 14, left: 14, right: Math.round(w.right - Math.min(geo.mx, ...over.map(r => r.left))) + 14 };
    return { top, bottom: Math.round(w.bottom - Math.min(bar ? bar.top : w.bottom, ...over.map(r => r.top))) + 14, left: 14, right: 14 };
  };
  const PAGES = '#blatt, #home-sheet, .app-body > .panel, #room-page, #home-list';

  let laid = '';
  function layout() {
    measure();
    const { H, quer, head, foot, mw, mx } = geo, v = M.fit({ x: 0, y: 0, width: state.wall.width, height: state.wall.height }), low = byId('svg-wrapper').getBoundingClientRect().top + v.panY + state.wall.height * v.pxPerCm;
    const mv = quer ? H - head - foot - 8 : H - head - foot - 10, mh = quer ? mv : Math.min(mv, Math.max(236, Math.round(H - low - foot - 14)));
    Object.assign(geo, { mh, mv, low });
    const key = [quer, mx, mw, foot, mh, mv].join();
    if (key === laid) return;
    laid = key;
    root.dataset.handy = quer ? 'quer' : 'hoch';
    for (const [n, x] of [['--mx', mx], ['--mw', mw], ['--mb', foot], ['--mh', mh], ['--mv', mv]]) root.style.setProperty(n, `${x}px`);
  }

  /** The three modes stand in the header here, in the bar of the computer; the same buttons, so whoever looks for one finds it. */
  const SIGN = { room: ['tape', 'ruler'], design: ['bilderwand', 'motif'], hang: ['hammer', 'drill-card'] };
  let seated = null;
  function seat() {
    const on = M.on();
    if (seated === on) return;
    seated = on;
    for (const b of steps.querySelectorAll('button')) { const [a, c] = SIGN[b.dataset.home.slice(5)]; b.querySelector('svg').outerHTML = ic(on ? a : c, 24); b.title = on ? b.textContent.trim() : ''; if (!on) b.removeAttribute('title'); }
    const word = on ? 'Fertig' : 'Schliessen';
    for (const b of document.querySelectorAll('#btn-blatt-close, #blatt-kopf > .bl-sign')) { b.setAttribute('aria-label', word); b.title = word; }
    if (on) { header.prepend(steps); acts.after(place); dock.prepend(nav); plus.hidden = true; }
    else {
      delete root.dataset.handy; laid = '';
      for (const n of ['--mx', '--mw', '--mb', '--mh', '--mv']) root.style.removeProperty(n);
      for (const n of ['mn', 'mnPage', 'mnFull', 'mnEnds']) delete body.dataset[n];
      dock.prepend(steps); plus.hidden = false; nav.remove(); header.querySelector('.header-left').querySelector('h1').after(place);
      if (moreOpen()) B.drop(true);
    }
    if (window.WandBild && WandBild.seat) WandBild.seat();
  }

  /** A page comes: it is there at once, only its picture rises a little. */
  M.rise = function (el) {
    if (!el || !el.checkVisibility() || !WandFeel.gliding() || calm()) return;
    for (const e of new Set([el, byId('blatt-kopf')])) if (e.checkVisibility()) e.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.22, 1, .36, 1)' });
  };

  addEventListener('resize', () => { if (!M.on()) { B.sync(); return; } layout(); B.sync(); });
  matchMedia(B.PC).addEventListener('change', () => B.sync());
  document.addEventListener('blatt', () => requestAnimationFrame(ends));
  B.sync();
  requestAnimationFrame(() => { if (M.on() && state.view.userAdjusted === false) fitView(); });
})();
