// ============================================================
// NOKKOU — the one sheet (job 107; Zuhause and Gratis)
// ============================================================
// One rule everywhere: a tap shows what is used often as tiles, a tile leads to a page or does it, "Alles" shows every option there
// is, with what it is set to now. That list is made of the same directory as "Finden" (home-find-rows.js), so nothing can be in one
// and missing in the other. Opening anything here changes nothing in the plan. What stays chosen stays chosen.
//   WandBlatt.route()        what the app is about now: 'bild', 'mehrere', 'moebel', 'einbau', 'messen', 'plus', 'ort', 'haengen' or 'wand'
//   WandBlatt.show(thing)    its tiles; false when there are none (nothing of the kind is chosen, or a typed figure in "Messen" can not be)
//   WandBlatt.TILES[thing]   [[word, sign, target, more], …]; target = 'thing/page' (WandBlatt.PAGES, else a page of its own) | 'place:Name' (a row of "Finden") | function
//   WandBlatt.SUB['thing/page']   the same for a page that is made of tiles itself
//   WandBlatt.page(thing, title, node|render, more)   a page of its own inside the sheet; back leads to the tiles of `thing`. `more`:
//        back      where the sign back leads instead
//        over      it lies over what is there now, and back leads to that again (nothing is let go); `stays`: closing it does the same
//        gone()    once it is over, whatever the way out was; rests() while another page lies over it, again() when it is back
//   WandBlatt.back() / close()   one level / all; false: a figure that can not be holds one there. `popped`: the back gesture, which nothing holds (home-zurueck.js)
//   WandBlatt.pc()           a computer: the column holds one page at a time, under one head for every page (#blatt-kopf: back, its name, "Alles", the cross)
//   WandBlatt.deep()         how many pages lie over the tiles or over each other: as often leads the sign back to another one
//   WandBlatt.rows(thing), all(thing)   "Alles", pulled up over the sheet; the header and the bar stay to be seen
//   event 'blatt' on document   after every change of what the sheet shows
// The pages of today stay where they are (the card, furniture, the sheets of the tools, "Messen"): the tiles stand in their place
// (`data-blatt` on the body), and in the head of each page stands the sign that leads back to them (`.bl-back`).
// ============================================================

window.WandBlatt = window.WandBlatt || {};
WandBlatt.PC = '(min-width: 1000px) and (orientation: landscape)';      // the same line as in theme-home.css
WandBlatt.pc = () => !!window.WandHome && WandHome.on() && matchMedia(WandBlatt.PC).matches;
WandBlatt.handy = () => !!window.WandHome && WandHome.on() && !!window.WandMenue && !WandBlatt.pc();      // phone and tablet: no tiles, a menu of two rows (home-menue.js, job 110)

(function () {
  if (!window.WandHome || !WandHome.on()) return;
  const B = WandBlatt, F = WandFind, body = document.body, thingOf = r => r.key.split(/[/:]/)[0], placeOf = r => r.key.slice(0, r.key.indexOf(':'));
  const $ = q => document.querySelector(q), byId = id => document.getElementById(id);

  // ---- What the app is about ------------------------------------
  // `root`: tiles somebody opened, of nothing that is chosen. `own`: a page of its own. `from`: the tiles a tool's sheet was opened from.
  // `rm`: what "Messen" shows: 'tiles' | 'page' | 'none' (closed, only where it is no column).
  /** Does "Messen" show all its parts below each other now? */
  const stacked = () => WandRoomPage.column() && !B.pc();
  let root = null, own = null, from = null, rm = 'tiles', was = '', sel = '', shown = null;
  /** A tool's sheet is seen. A picture tapped meanwhile covers it: that has its own tiles, not an empty page. */
  const toolOpen = () => !!WandHome._sheet && !WandHome._atRest && WandHome.view() !== 'picture', settingsOpen = () => body.dataset.homeSettings === 'open';
  const zone = () => (getEditMode() === 'zones' && WandZones.list(state).find(z => z.id === state.ui.selectedZoneId)) || null;
  /** What is chosen on the wall with its pictures. Something built in is none of these: it has the page of "Messen" (WandRoomPage.guest). */
  const things = () => (WandRoomPage.guest() ? null : state.selectedFrameIds.size > 1 ? 'mehrere' : zone() ? 'moebel' : state.selectedFrameId || state.selectedFrameIds.size ? 'bild' : null);

  const toolOf = kind => (kind === 'ideas' && WandIdeas.tab !== 'vorlagen' ? 'ort' : 'plus');      // whose tiles lead to this sheet
  B.route = () => {
    if (WandHangMode.on()) return 'haengen';
    if (root || own) return root || own.thing;
    if (WandRoomPage.live()) return WandRoomPage.picked() ? 'einbau' : 'messen';
    return things() || (toolOpen() ? from || toolOf(WandHome._sheet) : 'wand');
  };
  /** Whose tiles are due now; null: none (the wall alone, a page of today, "Hängen", "Auswählen"). */
  function due() {
    if (WandHangMode.on() || own) return null;
    if (B.handy()) return root === 'plus' || root === 'ort' ? root : null;      // the rest stands in the rows of the menu
    if (root) return root;
    if (WandSelect.on || (window.Wand3D && Wand3D.active)) return null;
    if (WandRoomPage.live()) return rm === 'page' || (rm === 'none' && !stacked()) ? null : WandRoomPage.picked() ? 'einbau' : 'messen';
    if (toolOpen() || WandHome.view() === 'settings' || settingsOpen()) return null;
    return things();
  }
  /** 'tiles', 'page' (one of today or its own) or null. */
  B.level = () => (due() ? 'tiles' : own || B.today() ? 'page' : null);
  /** A page of today is there, seen or under one of its own. */
  B.today = () => !root && !WandHangMode.on() && !WandSelect.on && (WandRoomPage.live() ? rm === 'page' : toolOpen() || (settingsOpen() && !!things()));
  B.deep = () => (due() ? 0 : B.handy() ? pile().reduce((n, p) => n + (p.back ? 2 : 1), 0) - (own ? 1 : 0) + (inner() ? 1 : 0) + (root === 'plus' || root === 'ort' || (toolOpen() && !own) || WandMenue.led() ? 1 : 0) : pile().reduce((n, p) => n + (p.back ? 2 : 1), 0) + (B.today() ? 1 : 0) + (inner() ? 1 : 0));
  /** On a computer "Eigene", of a frame or of a thing built in, is a page under the same head. */
  const inner = () => !own && B.today() && (WandRoomPage.live() ? WandRoomPage.own : things() === 'bild' ? !!WandCard._own : things() === 'moebel' && B.handy() && WandDinge.own);

  // ---- The tiles --------------------------------------------------
  // more: { id, span (an id on its word), attrs, when(), on() → pressed, word(), dot(), bad, wide }
  const leaf = t => () => {
    WandCard.showSub(t[0], t[1] === 'leiste' && WandKind.bare(WandCard.frame()) ? 'form' : t[1]); WandCard.tapTab(t[0]);
    if (!WandFull.sideways() || B.pc()) return;                                         // the column shows all topics below each other: the one that was asked for comes under the head
    const e = $(`#hc-pane-${t[0]} [data-sec="${t[1]}"]`), first = $(`#hc-pane-${t[0]} [data-sec]`);
    if (e && e !== first && e.checkVisibility()) $('.app-body > .panel-right').scrollTop += e.getBoundingClientRect().top - $('.hc-head').getBoundingClientRect().bottom;
  };
  /** Several pictures: one part of their tools alone, or 'm-mehr': size, place, type and state of all of them on one page. */
  const many = id => () => { body.dataset.manyPart = id; WandFull.settings(true); for (const k of id === 'm-mehr' ? MANY : [id]) { const h = $(`#fe-multi-content [data-section-key="${k}"] .inspector-section-toggle[aria-expanded="false"]`); if (h) h.click(); } }, MANY = ['m-groesse', 'm-position', 'm-rahmentyp', 'm-status'];
  /** In the column all parts stand below each other: the one that was asked for comes under the head. */
  const part = id => () => {
    WandRoomPage.showPart(id); B.paged();
    if (!stacked()) return;
    const box = byId('room-page'), e = $(`#room-pane-ein .rp-part[data-part="${id}"]`), first = !$('#room-pane-ein .rp-part').contains(e);
    box.scrollTop += (first ? e : byId('room-pane-ein')).getBoundingClientRect().top - box.querySelector('.rp-top').getBoundingClientRect().bottom - (first ? 12 : 0);
  }, hasPart = id => () => WandRoomPage.live() && WandRoomPage.parts().includes(id);
  const focus = () => WandFull.look(WandFocus.on ? 'ganz' : 'fokus'), focused = () => WandFocus.on, home = a => ({ attrs: `data-home="${a}"` }), room = tab => ({ id: `room-tab-${tab}`, attrs: `data-room-tab="${tab}"` });
  const goRoom = (tab, face) => () => { if (face && WandRoomPage.on && WandRoomPage.tab === 'masse' && face !== WandRoomPage.face && !WandRoomPage.keep()) return; if (face) WandRoomPage.face = face; WandRoomUI.leavePage(); WandRoomPage.mark = null; WandRoomUI._sheet = null; WandRoomPage.page = null; WandRoomPage.show(tab); };
  const chosen = () => getSelectedFrames(), can = key => { const r = F.rows().find(q => q.key === key); return !!r && F.can(r); };

  /** A page made of tiles itself (B.SUB): what it is about stays in the hand, every tap is one step. */
  const sub = (key, name) => () => B.page(key.split('/')[0], name, () => (window.WandBild && WandBild.many && WandBild.many(key)) || `<div class="bl-tiles">${asked(() => B.SUB[key].map((t, i) => tile(key, t, i)).join(''))}</div>`, B.handy() ? { shown: () => TITLE.mehrere() } : {});      // `shown`: phone and tablet say whom it is about, the place below says what
  const holds = type => () => { const ids = new Set(chosen().map(f => f.id)); return (state.constraints || []).some(c => c.enabled !== false && c.type.startsWith(type) && WandRules.referencesAny(c, ids)); };
  /** Holds already: the tap leads to where it is loosened. */
  const hold = (type, make) => () => (holds(type)() ? F.go('mehrere/abstand:Regeln lösen') : make());
  /** With what it hangs, how the height gets there: a page each (home-ort.js); in Gratis the Pass says why not. */
  const tool = name => () => (WandPlan.canHang() ? WandOrt.page(name) : WandPlan.refuse('hang'));
  B.SUB = {
    'mehrere/ausrichten': [
      ['Links', 'align-left', () => alignSelectedFramesOnce('ALIGN_LEFT')], ['Mitte', 'align-center', () => alignSelectedFramesOnce('ALIGN_CENTER_H'), { attrs: 'aria-label="Mitte, seitlich"' }], ['Rechts', 'align-right', () => alignSelectedFramesOnce('ALIGN_RIGHT')],
      ['Wandmitte', 'fit', () => centerSelectedGroupOnWallOnce()],
      ['Oben', 'align-top', () => alignSelectedFramesOnce('ALIGN_TOP')], ['Mitte', 'align-middle', () => alignSelectedFramesOnce('ALIGN_CENTER_V'), { attrs: 'aria-label="Mitte, in der Höhe"' }], ['Unten', 'align-bottom', () => alignSelectedFramesOnce('ALIGN_BOTTOM')],
      ['Treppe', 'stairs', () => alignSelectedToStaircase(), { when: () => isStaircaseWall() }],
    ],
    'mehrere/verteilen': [['Quer', 'distribute-h', () => distributeSelectedFramesOnce('h'), { attrs: 'aria-label="Nebeneinander verteilen"' }], ['Hoch', 'distribute-v', () => distributeSelectedFramesOnce('v'), { attrs: 'aria-label="Übereinander verteilen"' }]],
    'mehrere/abstand': [
      ['Fest', 'fixed', hold('GAP_', () => createGapRuleFromSelection(getSelectedFrames())), { on: holds('GAP_'), when: () => chosen().length === 2 }],
      ['Quer', 'distribute-h', hold('EQUAL_GAPS_H', () => createEqualGapsRules(getSelectedFrames(), 'h')), { attrs: 'aria-label="Gleiche Lücken nebeneinander"', on: holds('EQUAL_GAPS_H'), when: () => chosen().length > 2 }],
      ['Hoch', 'distribute-v', hold('EQUAL_GAPS_V', () => createEqualGapsRules(getSelectedFrames(), 'v')), { attrs: 'aria-label="Gleiche Lücken übereinander"', on: holds('EQUAL_GAPS_V'), when: () => chosen().length > 2 }],
      ['Spiegeln', 'align-center', hold('SYMMETRIC_H', () => createSymmetryRule(getSelectedFrames())), { on: holds('SYMMETRIC_H'), when: () => chosen().length < 4 }],
      ['Lösen', 'unlock', () => F.go('mehrere/abstand:Regeln lösen'), { when: () => can('mehrere/abstand:Regeln lösen') && holds('')() }],
    ],
  };
  B.PAGES = {
    'bild/tauschen': () => WandCard.tapTab('bild'), 'bild/rahmen': leaf(['rahmen', 'leiste']), 'bild/groesse': leaf(['rahmen', 'groesse']), 'bild/lage': () => WandCard.tapTab('lage'), 'bild/rueckseite': leaf(['haengen', 'haken']),
    'mehrere/ausrichten': sub('mehrere/ausrichten', 'Ausrichten'), 'mehrere/verteilen': sub('mehrere/verteilen', 'Verteilen'), 'mehrere/abstand': sub('mehrere/abstand', 'Abstand halten'), 'mehrere/gruppe': sub('mehrere/gruppe', 'Gruppe'), 'mehrere/groesse': many('m-groesse'), 'mehrere/mehr': many('m-mehr'),
    'moebel/groesse': () => WandFull.zoneTab('size'), 'moebel/lage': () => WandFull.zoneTab('place'), 'moebel/modell': () => WandFull.zoneTab('model'), 'moebel/farbe': () => { if (B.handy()) { WandDinge.own = false; WandFull.zoneTab('look'); return; } WandFull.zoneTab('size'); const e = $('#inspector-empty-zone .furniture-colours'); if (e) e.scrollIntoView({ block: 'nearest' }); },
    'einbau/groesse': part('mass'), 'einbau/lage': part('lage'), 'einbau/form': part('form'), 'einbau/farbe': part('farbe'), 'einbau/leitung': part('lane'), 'einbau/name': part('name'), 'einbau/richtung': part('way'), 'einbau/podest': part('landing'), 'einbau/regel': part('rule'),
    'messen/groesse': goRoom('masse', 'size'), 'messen/material': goRoom('masse', 'material'), 'messen/einheit': () => goRoom(B.handy() ? 'einheit' : 'masse')(), 'messen/einbauen': goRoom('ein'), 'messen/decke': goRoom('decke'), 'messen/waende': goRoom('wand'),
    'plus/einbauen': () => WandRoomPage.enter('ein'), 'plus/leinwand': () => { WandHome._bare = 'canvas'; WandHome.tool('poster'); }, 'plus/museum': () => WandMotifs.open(),
    'haengen/drucken': () => WandExport.openExportModal(), 'haengen/offen': () => WandWarn.tile(),
  };
  B.TILES = {
    bild: [
      ['Tauschen', 'swap', 'bild/tauschen', { id: 'hc-tab-bild', span: 'ht-swap' }],
      ['Rahmen', 'niche', 'bild/rahmen', { id: 'hc-tab-rahmen', word: () => { const f = WandCard.frame(); return f ? WandKind.WORD[WandKind.of(f)] : 'Rahmen'; } }],
      ['Grösse', 'ruler', 'bild/groesse'],
      ['Lage', 'spacing', 'bild/lage', { id: 'hc-tab-lage' }],
      ['Rückseite', 'rail', 'bild/rueckseite', { id: 'hc-tab-haengen', word: () => { const f = WandCard.frame(); return f && WandKind.of(f) === 'poster' ? 'Befestigen' : 'Rückseite'; }, dot: () => !!$('#hc-nail .nail-box.is-open') }],
      ['Kopie', 'copy', () => duplicateSelectedFrames(), { id: 'hc-copy' }],
      ['Sperren', 'lock', () => toggleSelectedFramesLocked(), { on: () => chosen().length > 0 && chosen().every(f => f.locked) }],
      ['Löschen', 'trash', () => deleteSelectedFrames(), { id: 'hc-delete', bad: true }],
    ],
    mehrere: [
      ['Ausrichten', 'align-top', 'mehrere/ausrichten'],
      ['Verteilen', 'distribute-h', 'mehrere/verteilen', { when: () => chosen().length > 2 }],
      ['Abstand', 'fixed', 'mehrere/abstand'],
      ['Gruppe', 'group', () => { if (getGroupMatchingSelection()) ungroupSelected(); else createGroupFromSelection(); }, { on: () => !!getGroupMatchingSelection() }],
      ['Kopie', 'copy', () => duplicateSelectedFrames()],
      ['Sperren', 'lock', () => toggleSelectedFramesLocked(), { on: () => chosen().length > 0 && chosen().every(f => f.locked) }],
      ['Alle', 'for-all', () => { for (const f of state.frames) if (!state.selectedFrameIds.has(f.id)) toggleFrameSelection(f.id); }, { when: () => state.selectedFrameIds.size < state.frames.length }],
      ['Löschen', 'trash', () => deleteSelectedFrames(), { bad: true }],
    ],
    moebel: [
      ['Grösse', 'ruler', 'moebel/groesse', { attrs: 'data-zone-tab="size"' }],
      ['Modell', 'furniture', 'moebel/modell:Modell'],
      ['Farbe', 'roller', 'moebel/farbe', { when: () => { const z = zone(); return !!z && !!z.furniture && WandFurniture.coloursFor(z.furniture.model).length > 0; } }],
      ['Lage', 'spacing', 'moebel/lage', { attrs: 'data-zone-tab="place"' }],
      ['Zoom', 'focus', focus, { id: 'btn-focus', on: focused }],
      ['Löschen', 'trash', null, { attrs: () => `data-zone-delete="${escHtml(state.ui.selectedZoneId || '')}"`, bad: true }],
    ],
    einbau: [
      ['Masse', 'ruler', 'einbau/groesse'],
      ['Form', 'window', 'einbau/form', { when: hasPart('form') }],
      ['Farbe', 'roller', 'einbau/farbe', { when: hasPart('farbe') }],
      ['Leitung', 'outlet', 'einbau/leitung', { when: hasPart('lane'), word: () => { const z = WandRoomPage.thing(); return z && WandZones.isFlue(z) ? 'Kaminzug' : 'Leitung'; } }],
      ['Name', 'more', 'einbau/name', { when: hasPart('name') }],
      ['Richtung', 'stairs', 'einbau/richtung', { when: hasPart('way') }],
      ['Podest', 'landscape', 'einbau/podest', { when: hasPart('landing') }],
      ['Regel', 'list', 'einbau/regel', { when: hasPart('rule') }],
      ['Zoom', 'focus', focus, { on: focused, when: () => !!WandFocus.thing() || WandFocus.on }],
      ['Löschen', 'trash', () => { const z = WandRoomPage.thing(); if (z) { deleteZone(z.id); WandImagePool.showUndoToast(`„${z.label}“ ist weg.`, () => undo(), 7000); } else if (WandRoomPage.railOn()) WandRoomPage.dropRail(); else WandRoomPage.dropStairs(); }, { bad: true }],
    ],
    wand: [
      ['Farbe', 'roller', 'wand/farbe'], ['Linien', 'align-middle', 'wand/linien'],
      ['Ansicht', 'layers', () => WandOrt.page('ansicht'), { when: () => WandFull.wide() }],
      ['Masse', 'tape', () => { B.close(); WandHome.act('figures'); }, { on: () => !!WandHome._figures }],
      ['Auswählen', 'cursor', () => { B.close(); WandHome.act('select'); }, { when: () => state.frames.length > 0 }],
      ['Ganz', 'fit', () => { B.close(); WandFull.look('ganz'); }],
      ['Leeren', 'trash', () => { B.close(); byId('btn-clear').click(); }, { bad: true, when: () => can('wand:Wand leeren') }],
    ],
    plus: [
      ['Bilder', 'photo', null, home('tool:pictures')], ['Rahmen', 'frame-add', null, home('tool:frames')], ['Möbel', 'furniture', null, home('tool:furniture')], ['Einbauen', 'door', 'plus/einbauen'],
      ['Vorlagen', 'template', null, home('tool:templates')], ['Poster', 'poster', null, home('tool:poster')], ['Leinwand', 'flat', 'plus/leinwand'], ['Museum', 'motif', 'plus/museum'],
    ],
    messen: [
      ['Grösse', 'ruler', 'messen/groesse', room('masse')], ['Einbauen', 'door', 'messen/einbauen', room('ein')], ['Decke', 'ceiling', 'messen/decke', room('decke')], ['Wände', 'walls', 'messen/waende', room('wand')],
      ['Material', 'layers', 'messen/material:Woraus ist die Wand'], ['Einheit', 'tape', 'messen/einheit:Einheit'], ['Ständer', 'spacing', () => (WandStuds.cardsHtml() ? WandOrt.page('staender') : F.go('messen/material:Ständer suchen')), { when: () => can('messen/material:Ständer suchen') || !!WandStuds.cardsHtml() }], ['Ecke', 'room', 'messen/waende:Ecke'],
    ],
    // `ort`: home-ort.js
    haengen: [
      ['Drucken', 'print', 'haengen/drucken', { when: () => can('haengen/drucken:Plan mit allen Massen') || can('haengen/drucken:Seile und Haken'), lock: () => WandPlan.isFree() }], ['Masse', 'table', 'haengen/masse:Alle Masse'], ['Womit', 'switch', tool('womit'), { when: () => can('haengen/womit:Befestigung'), lock: () => !WandPlan.canHang() }], ['Höhe', 'align-middle', tool('hoehe'), { when: () => can('haengen/hoehe:Höhe mit'), lock: () => !WandPlan.canHang() }],
      ['Prüfen', 'check', 'haengen/vorher:Breite der Wand'], ['Zu klären', 'warning', () => (WandConflicts.current(state).length ? openConflictDialog() : B.go('haengen/offen')), { when: () => state.frames.length > 0, dot: () => WandConflicts.current(state).length > 0 }], ['Gerade?', 'minus', 'haengen:Gerade?'],
      ['Loslegen', 'drill-card', () => (WandPlan.canHang() ? WandHome.step('hang') : WandPlan.refuse('hang')), { wide: true, lock: () => !WandPlan.canHang() }],
    ],
  };
  /** A group somebody named is called by it; "Gruppe 1" says less than how many there are. */
  const groupName = () => { const g = getGroupMatchingSelection(); return g && !/^Gruppe \d+$/.test(g.name) ? g.name : ''; };
  const TITLE = { mehrere: () => groupName() || `${state.selectedFrameIds.size} Bilder`, moebel: () => (zone() || {}).label || 'Möbel', einbau: () => (WandRoomPage.thing() || {}).label || (WandRoomPage.railOn() ? 'Schiene' : 'Treppe'), wand: () => 'Diese Wand', messen: () => 'Diese Wand', plus: () => (B.handy() ? 'Was kommt dazu?' : 'Neu an die Wand'), ort: () => 'Projekt', haengen: () => 'Hängen' };
  B.TITLE = TITLE;

  // ---- The sheet --------------------------------------------------
  const line = d => `<svg class="icon" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const backSign = () => `<button type="button" class="bl-back" aria-label="Zurück" title="Zurück">${line('M15 4.5 7.5 12l7.500 7.500')}</button>`;
  /** "Fertig" is a cross on a computer (theme-home.css). */
  B.cross = () => `<span class="bl-word">Fertig</span>${WandIcons.svg('close', 20)}`;
  const sheet = document.createElement('section');
  sheet.id = 'blatt'; sheet.className = 'bl-sheet'; sheet.hidden = true; sheet.setAttribute('aria-labelledby', 'blatt-title');
  sheet.innerHTML = `<div class="bl-top">${backSign()}<h2 id="blatt-title" tabindex="-1"></h2><span class="bl-name"></span>
      <button type="button" class="bl-sign" id="ht-group" data-of="bild" aria-label="Ganze Gruppe" title="Ganze Gruppe" aria-pressed="false">${WandIcons.svg('group', 20)}</button>
      <button type="button" class="bl-sign" id="ht-focus" data-of="bild" aria-label="Zoom" title="Zoom" aria-pressed="false">${WandIcons.svg('focus', 20)}</button>
      <button type="button" class="home-link bl-more" id="btn-blatt-all" aria-haspopup="dialog">Alles</button>
      <button type="button" class="bl-sign" id="btn-blatt-close" aria-label="Schliessen" title="Schliessen">${B.cross()}</button></div>
    <div class="bl-panes"></div><div class="bl-own" hidden></div>`;
  $('.app-body').append(sheet);
  const top = sheet.querySelector('.bl-top'), title = sheet.querySelector('h2'), panes = sheet.querySelector('.bl-panes'), ownBox = sheet.querySelector('.bl-own'), nameBox = sheet.querySelector('.bl-name');
  if (byId('many-focus')) { const m = byId('many-focus'); m.className = 'bl-sign'; m.dataset.of = 'mehrere'; byId('btn-blatt-all').before(m); }

  /** A computer: room beside the wall for the menu at the chosen thing (home-schnell.js). */
  /** The one place that decides which tiles leave the column because they stand in the menu at the chosen thing. The numbers of the others (`data-tile`) stay. */
  const atThing = (thing, word) => !!window.WandSchnell && !!WandSchnell.has && WandSchnell.has(thing, word);

  const isRow = t => typeof t === 'string' && t.includes(':');
  function tile(thing, [word, sign, target, o = {}], i) {
    if (atThing(thing, word)) return '';
    const row = isRow(target) && F.rows().find(r => r.key === target), attrs = typeof o.attrs === 'function' ? o.attrs() : o.attrs || '';
    if (o.when ? !o.when() : isRow(target) && !(row && F.can(row))) return o.id ? `<button type="button" id="${o.id}" data-tile="${thing}:${i}" ${attrs} hidden></button>` : '';
    const on = o.on ? ` aria-pressed="${!!o.on()}"` : '';
    return `<button type="button" class="bl-tile${o.bad ? ' is-bad' : ''}${o.wide ? ' is-wide' : ''}${o.dot && o.dot() ? ' has-open' : ''}" data-tile="${thing}:${i}"${o.id ? ` id="${o.id}"` : ''} ${attrs}${on}>${WandIcons.svg(sign, 24)}<span${o.span ? ` id="${o.span}"` : ''}>${escHtml(o.word ? o.word() : word)}</span>${(row && F.locked(row)) || (o.lock && o.lock()) ? `<i role="img" aria-label="Mit dem Pass">${WandIcons.svg('lock', 13)}</i>` : ''}</button>`;
  }
  /** Every thing has its own pane that stays: the old ids are there from the start, and once. */
  function draw(thing) {
    let pane = panes.querySelector(`[data-for="${thing}"]`);
    if (!pane) { pane = document.createElement('div'); pane.className = 'bl-tiles'; pane.dataset.for = thing; pane.hidden = true; panes.append(pane); }
    const html = asked(() => (B.TILES[thing] || []).map((t, i) => tile(thing, t, i)).join(''));
    if (pane._html !== html) {
      const had = pane.contains(document.activeElement) && document.activeElement.dataset.tile;
      pane.innerHTML = pane._html = html;
      const n = pane.querySelectorAll('.bl-tile:not(.is-wide)').length;
      pane.dataset.cols = n === 6 || n === 5 || n === 3 ? 3 : n > 8 ? 5 : 4;
      if (had) (pane.querySelector(`[data-tile="${had}"]:not([hidden])`) || title).focus({ preventScroll: true });
    }
    return pane;
  }
  const hide = (e, off) => { if (e && e.hidden !== off) e.hidden = off; }, press = (e, on) => { if (e && e.getAttribute('aria-pressed') !== String(on)) e.setAttribute('aria-pressed', String(on)); };
  const flag = (name, v) => { if (v == null) delete body.dataset[name]; else if (body.dataset[name] !== v) body.dataset[name] = v; };

  // ---- The head on a computer -------------------------------------
  const head = document.createElement('div');
  head.id = 'blatt-kopf'; head.hidden = true;
  head.innerHTML = `${backSign()}<div><h2 tabindex="-1"></h2><small></small></div><button type="button" class="home-link bl-more" aria-haspopup="dialog">Alles</button>
    <button type="button" class="bl-sign" aria-label="Schliessen" title="Schliessen">${B.cross()}</button>`;
  $('.app-body').prepend(head);
  head.querySelector('.bl-more').addEventListener('click', () => B.all());
  const parts = () => WandHome.view() === 'settings' && !things() && !WandRoomPage.live();      // what is counted
  head.querySelector('.bl-sign').addEventListener('click', () => { if (parts()) WandHome.act('start'); else B.close(); });
  const word = (thing, target) => { const t = B.TILES[thing].find(q => q[2] === target); return t ? (t[3] && t[3].word ? t[3].word() : t[0]) : ''; };
  const PART = { mass: 'groesse', form: 'form', farbe: 'farbe', lane: 'leitung', name: 'name', way: 'richtung', landing: 'podest', rule: 'regel' };
  /** [what this page of today is called, whom it is about where that is not to be seen in its name] */
  function called() {
    if (parts()) return ['Nutzung messen', ''];
    if (B.handy() && WandRoomPage.live() && WandRoomPage.picked()) return [WandRoomPage.own ? 'Eigene Farbe' : TITLE.einbau(), ''];      // as with a picture: the word of the page is lit in the row below
    if (B.handy() && things() === 'moebel') return [WandDinge.own ? 'Eigene Farbe' : TITLE.moebel(), ''];
    if (WandRoomPage.live()) {
      if (WandRoomPage.picked()) return [WandRoomPage.own ? 'Eigene Farbe' : word('einbau', `einbau/${PART[WandRoomPage.part] || 'groesse'}`), TITLE.einbau()];
      const h = $('#room-page .rp-pane[data-on] h2');
      return [(h && h.textContent) || '', ''];
    }
    const t = things(), sub = WandCard.sub[WandCard.tab], f = WandCard.frame();
    if (t === 'bild' && B.handy() && !WandCard._own && f) return [WandCard._exact ? 'Details' : WandChecks.autoName(f.name) ? WandChecks.title(f) : f.name, ''];
    if (t === 'bild') return [WandCard._own ? WandCard.OWN[WandCard._own] : WandCard.tab === 'rahmen' ? (sub === 'groesse' ? 'Grösse' : word(t, 'bild/rahmen')) : word(t, { bild: 'bild/tauschen', haengen: 'bild/rueckseite', lage: 'bild/lage' }[WandCard.tab]), f ? (WandChecks.autoName(f.name) ? WandChecks.title(f) : f.name) : ''];
    if (t === 'moebel') return [body.dataset.homeZoneTab === 'place' ? 'Lage' : 'Grösse', TITLE.moebel()];
    if (t === 'mehrere' && B.handy()) return [TITLE.mehrere(), ''];
    if (t === 'mehrere') return [body.dataset.manyPart === 'm-groesse' ? 'Grösse' : 'Bearbeiten', TITLE.mehrere()];
    return [WandHome._sheet === 'ideas' && WandIdeas.alone ? 'Vorlagen' : WandHome._sheet === 'poster' && WandHome._bare === 'canvas' ? 'Leinwand' : $('#home-sheet .home-sheet-title').textContent, ''];
  }
  function headed() {
    const on = !WandHangMode.on() && !own && (B.today() || parts());
    const fresh = on && head.hidden, a = document.activeElement;
    flag('kopf', on ? 'on' : null); hide(head, !on);
    if (!on) return;
    const [name, who] = called(), h = head.querySelector('h2'), s = head.querySelector('small');
    if (h.textContent !== name) h.textContent = name;
    if (s.textContent !== who) s.textContent = who;
    hide(s, !who || B.handy()); hide(head.querySelector('.bl-back'), B.handy() && !B.deeper()); hide(head.querySelector('.bl-more'), B.handy() || parts() || !F.PLACES[B.route()]);
    if (fresh && (!a || a === body || !a.checkVisibility())) h.focus({ preventScroll: true });      // the tile that was pressed is gone
  }
  /** The page changed inside itself (another part, "Eigene"): its name follows. */
  B.named = () => { if (!busy) headed(); };

  /** The sheet follows the app. Called whenever the choice, the mode or a page changed; it changes nothing itself. */
  let busy = false;
  B.sync = function () {
    if (busy || !state || !byId('home-dock')) return;
    busy = true;
    try {
      if (!WandRoomPage.on && 'gast' in document.body.dataset && !WandRoomPage.guest()) WandRoomPage.draw();      // from a window to the sofa: its page goes with it
      if (!WandRoomPage.live()) rm = 'tiles';
      if (!WandRoomPage.on) { if (own && own.thing === 'messen') own = null; }      // the back gesture led out of the room: its page goes with it
      const now = WandRoomPage.live() ? (WandRoomPage.thing() || {}).id || (WandRoomPage.picked() ? 'x' : '') : [things(), zone() ? zone().id : [...state.selectedFrameIds].join()].filter(Boolean).join(' ');
      if (now !== sel) { sel = now; if (now) root = own = null; }              // something was chosen: it is about that now
      if (own && ['bild', 'mehrere', 'moebel'].includes(own.thing) && things() !== own.thing) own = null;      // a step back let go of them: a page about nothing would have dead buttons
      if (WandSelect.on) WandSelect.follow();
      if (!root && !own && !toolOpen()) from = null;
      if (!settingsOpen()) flag('manyPart', null);
      const thing = due(), key = own ? own.thing : thing, seen = !sheet.hidden, open = !!key;
      const held = !open && seen && sheet.contains(document.activeElement);
      if (!open && seen && !B.level()) WandFull.leave(sheet, WandFull._vel);
      const level = B.level(), rose = open && !seen && was === '';
      flag('blatt', key || (B.handy() && root) || null); flag('blPage', level === 'page' ? 'on' : null); flag('blRoom', WandRoomPage.on && (B.handy() ? level !== 'page' || !!own : rm === 'none' && !stacked()) ? 'none' : null); flag('blFrom', from);
      hide(sheet, !open);
      if (held && !B.level() && !WandHangMode.on()) ((WandSelect.on && $('#home-select-bar button:enabled')) || $('#home-steps [aria-current]'))?.focus({ preventScroll: true });      // the keyboard goes on where one is, not at the top of the page
      if (open) {
        const pane = thing && draw(thing);
        if (own && own.live) {
          const html = own.what(ownBox);
          if (html !== own.live) {
            const at = ownBox.contains(document.activeElement) && document.activeElement.dataset.tile;
            ownBox.innerHTML = own.live = html;
            if (at) (ownBox.querySelector(`[data-tile="${at}"]:not([hidden])`) || title).focus({ preventScroll: true });
          }
        }
        for (const p of panes.children) hide(p, p !== pane);
        hide(panes, !thing); hide(ownBox, !own);
        hide(top.querySelector('.bl-back'), !own || (B.handy() && !B.deeper()));
        const name = byId('hc-name'), named = key === 'bild' && !own, text = own ? (own.shown ? own.shown() : own.title) : named ? 'Bild' : (TITLE[key] || (() => ''))();
        if (title.textContent !== text) title.textContent = text;
        title.classList.toggle('is-heard', named); hide(nameBox, !named);
        if (named && name && !nameBox.contains(name)) nameBox.append(name);
        const f = WandCard.frame();
        for (const e of top.querySelectorAll('[data-of]')) if (e.id !== 'many-focus') hide(e, e.dataset.of !== key || !!own || (e.id === 'ht-focus' && atThing('bild', 'Zoom')));
        if (key === 'bild') { hide(byId('ht-group'), !f || !getGroupForFrame(f.id)); press(byId('ht-group'), false); press(byId('ht-focus'), WandFocus.on); }
        if (key === 'mehrere' && WandFull.chosenGroup()) { hide(byId('ht-group'), false); press(byId('ht-group'), true); }
        hide(byId('many-focus'), key !== 'mehrere' || !!own);
        hide(byId('btn-blatt-all'), B.handy() || !!own || !F.PLACES[key]);
        byId('btn-blatt-all').dataset.blatt = key;
      } else if (level === 'page' && things() === 'bild') {
        const name = byId('hc-name'), line = $('.hc-title');
        if (name && !B.handy() && !line.contains(name)) line.querySelector('.bl-back').after(name);
      }
      headed();
      const plus = byId('btn-plus');
      if (plus) { const on = String(root === 'plus' || from === 'plus'); if (plus.getAttribute('aria-expanded') !== on) plus.setAttribute('aria-expanded', on); }
      const next = own ? `own ${own.thing} ${own.title}` : thing ? `tiles ${thing}` : level === 'page' ? `page ${B.route()}` : '';
      if (rose) WandFull.enter(sheet);
      else if (next !== was && open && WandFeel.gliding()) (own ? ownBox : panes).animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: WandFeel.ms('fast') });
      if (next !== was || thing !== shown) {
        was = next; shown = thing;
        if (window.WandWarn) requestAnimationFrame(WandWarn.place);
        if (document.querySelector('.wand-pool-toast.show')) requestAnimationFrame(() => WandImagePool._toastPlace());      // a message never lies on the tiles
        document.dispatchEvent(new CustomEvent('blatt', { detail: { route: B.route(), level } }));
      }
    } finally { busy = false; }
    parted();
    if (window.WandMenue && WandMenue.draw) WandMenue.draw();
  };
  /** Is a sheet of any kind there (then another one takes its place without rising)? */
  B.up = () => was !== '';

  // ---- The ways ---------------------------------------------------
  /** What is typed in "Messen" counts first. False: it can not be, its page says why and stays. */
  const settled = popped => { if (!WandRoomPage.live() || rm !== 'page') return true; WandRoomPage.take(); WandRoomPage.colourTake(); return WandRoomPage.keep(popped) !== false; };
  const letGo = () => { WandBack.want = false; WandFull.settings(false); if (getEditMode() === 'zones') setEditMode('frames'); if (state.selectedFrameIds.size || state.selectedFrameId) selectFrame(null); };
  const calm = f => { WandFull._still = true; try { return f(); } finally { WandFull._still = false; } };      // one sheet takes the place of the other: nothing glides away or rises

  let entering = false;                        // the way into "Messen" by its button: its tiles, no page
  B.show = function (thing) {
    if (!B.TILES[thing] || WandHangMode.on()) return false;
    B.shut();
    if (['bild', 'mehrere', 'moebel'].includes(thing)) {
      if (WandRoomPage.on || things() !== thing) return false;
      root = own = null; WandBack.want = false; WandFull.settings(false); B.sync();
      return true;
    }
    if (thing === 'einbau' && !(WandRoomPage.live() && WandRoomPage.picked())) return false;
    if (!settled()) return false;
    if (window.WandList && WandList.on()) WandHome.act('figures');               // the list of figures of a phone would stand behind the tiles
    if (thing === 'einbau' || thing === 'messen') {
      if (thing === 'messen') { if (!WandRoomPage.on) { entering = true; try { const z = WandRoomPage.thing(); if (!(z ? WandRoomPage.enter('ein', z.id) : WandRoomPage.enter(WandRoomPage.first()))) return false; } finally { entering = false; } } else if (WandRoomPage.picked()) { WandRoomPage.take(); WandRoomPage.unpick(); } }
      root = own = null; rm = 'tiles'; WandRoomPage.page = null; WandHome.update(); WandFull.update();
      return true;
    }
    calm(() => {
      if (WandSelect.on) WandSelect.stop();
      if (thing !== 'ort' && window.Wand3D && Wand3D.wanted()) Wand3D.setViewMode('2d');
      if (toolOpen()) WandHome.tool(null, true);
      WandHome._settings = null;
      if (thing === 'haengen' && !WandRoomPage.on && ['bild', 'mehrere'].includes(things())) { WandBack.want = false; WandFull.settings(false); }      // chosen pictures stay: "Nur ausgewählte Bilder" is about them
      else if (!WandRoomPage.on && !(thing === 'plus' && WandHome._emptyChosen())) letGo();      // an empty frame stays chosen: the next picture fills it
    });
    root = B.handy() && thing === 'wand' ? null : thing; own = null; if (rm === 'page') rm = 'tiles';
    WandHome.update();
    return true;
  };
  /** The page of its own that is there and those it lies over, the upper one first. Each is told when it is over, or that another one covers it. */
  const pile = () => { const all = []; for (let p = own; p; p = p.under) all.push(p); return all; };
  let stood = [];
  const parted = () => {
    const had = stood, now = stood = pile();
    for (const p of had) if (!now.some(q => q === p || q.what === p.what)) { if (p.gone) p.gone(); } else if (had[0] === p && now.indexOf(p) > 0 && p.rests) p.rests();
  };
  B.page = function (thing, name, what, { back = null, gone = null, over = false, stays = false, rests = null, again = null, shown: whom = null } = {}) {
    if (over ? WandHangMode.on() : root !== thing && B.route() !== thing && !B.show(thing)) return false;
    B.shut();
    const under = !over || !own ? null : own.what === what ? own.under : own, at = document.activeElement;
    if (!over) root = !root && toolOpen() ? null : B.TILES[thing] && !['bild', 'mehrere', 'moebel', 'einbau', 'messen', ...(B.handy() ? ['wand'] : [])].includes(thing) ? thing : root;      // a page over a tool's sheet leads back to that sheet
    own = { thing, title: name, shown: whom, what, back, gone, under, stays, rests, again, at: over ? at : null };
    parted();
    put();
    B.sync();
    title.focus({ preventScroll: true });
    return true;
  };
  /** What the page of its own holds, into the sheet. */
  function put() {
    const what = own.what, made = typeof what === 'function' ? what(ownBox) : what;
    own.live = typeof made === 'string' && typeof what === 'function' ? made : null;      // a page written as text says what is so now (sync)
    if (typeof made === 'string') ownBox.innerHTML = made; else if (made instanceof Node) ownBox.replaceChildren(made);
    ownBox.scrollTop = 0;
  }
  let led = null;                              // the tile that led to the page: the focus comes back to it
  const toTile = () => { if (B.handy() && !due()) { WandMenue.focus(); return; } const e = led && panes.querySelector(`[data-tile="${led}"]`); (e && e.checkVisibility() ? e : title).focus({ preventScroll: true }); };
  B.back = function (popped) {
    if (B.shut()) return true;
    if (B.handy() && !(own && (own.back || own.under)) && !inner() && !roomDeep() && WandMenue.led()) return WandMenue.led(true);      // from "Mehr": there again
    if (popped && !own) settled(true);
    if (parts() && !own) { WandHome.act('start'); B.show('ort'); return true; }
    if (inner()) { if (WandRoomPage.live()) WandRoomPage.showOwn(false); else if (things() === 'moebel') WandDinge.showOwn(false); else WandCard.closeOwn(true); return true; }
    if (own && own.back) { own.back(); return true; }
    if (own) {
      const { under, at } = own;
      own = under;
      if (!own && B.handy() && root !== 'plus' && root !== 'ort') return shutPage(popped);      // nothing lies under a page of the menu
      if (own) { put(); if (own.again) own.again(); }
      B.sync();
      if (at && at !== body && at.isConnected && at.checkVisibility()) at.focus({ preventScroll: true }); else toTile();
      return true;
    }
    if (B.level() !== 'page') return false;
    if (WandRoomPage.guest()) { if (!settled()) return false; rm = 'tiles'; WandHome.update(); toTile(); return true; }
    if (WandRoomPage.on) {
      if (WandRoomPage.tab === 'masse' && WandRoomPage.page && !stacked()) { WandRoomPage.showPage(WandRoomPage.page === 'hilfe' ? 'suchen' : null); return true; }
      if (WandRoomPage.tab === 'wand' && WandRoomUI.page() && !stacked()) { WandRoomUI.back(); return true; }
      if (!settled()) return false;
      WandRoomUI.leavePage(); WandRoomUI._sheet = null; WandRoomPage.page = null;
      rm = 'tiles'; WandHome.update(); toTile();
      return true;
    }
    if (toolOpen()) { const to = from || 'plus'; calm(() => { WandHome.tool(null, true); root = to; WandHome.update(); }); toTile(); return true; }
    WandBack.want = false; calm(() => WandFull.settings(false)); WandBack.sync(); WandCard.update(); B.sync(); toTile();
    return true;
  };
  /** Phone and tablet: is there a page before this one, so that a sign back has something to say beside "Fertig"? */
  B.deeper = () => !!window.WandMenue && (own ? !!(own.back || own.under) || root === 'plus' || root === 'ort' || WandMenue.led() : inner() || toolOpen() || parts() || roomDeep() || WandMenue.led());
  const roomDeep = () => WandRoomPage.on && ((WandRoomPage.tab === 'masse' && !!WandRoomPage.page) || (WandRoomPage.tab === 'wand' && !!WandRoomUI.page()));
  /** What the open page is, as the places of the menu know it: 'own wand Farbe', 'bild rahmen leiste', 'moebel size', 'einbau mass', 'messen masse', 'mehrere m-mehr', 'plus', 'ort', 'tool pictures' or ''. */
  B.at = () => (own ? `own ${own.thing} ${own.title}` : root === 'plus' || root === 'ort' ? root : !B.today() ? (parts() ? 'teil' : '') : WandRoomPage.live() ? (WandRoomPage.picked() ? `einbau ${WandRoomPage.part}` : `messen ${WandRoomPage.where()}`)
    : toolOpen() ? `tool ${WandHome._sheet}` : things() === 'bild' ? `bild ${WandCard.tab} ${WandCard.sub[WandCard.tab] || ''}` : things() === 'moebel' ? `moebel ${body.dataset.homeZoneTab || 'size'}` : `mehrere ${body.dataset.manyPart || ''}`);
  /** What is chosen on the wall: 'bild', 'mehrere', 'moebel' or null; `root` 'haengen': "Hängen" before the first hole. */
  B.chosen = things; B.rooted = () => root; B.own = () => own;
  /** The page of its own goes before another one takes its place; with `now` the sheet follows at once. */
  B.drop = now => { own = null; if (root === 'plus' || root === 'ort') root = null; if (now) B.sync(); };
  function shutPage(popped) {
    if (!settled(popped)) return false;
    const to = root === 'ort' || from === 'ort' ? byId('btn-ort') : null;
    WandMenue.led(null);
    own = null; if (root === 'plus' || root === 'ort') root = null;
    if (WandHome.view() === 'settings' && !things()) WandHome.act('start');
    if (toolOpen()) WandHome.tool(null, true);
    if (settingsOpen()) { WandBack.want = false; WandFull.settings(false); WandBack.sync(); WandCard.update(); }
    if (WandRoomPage.on) { WandRoomUI.leavePage(); WandRoomUI._sheet = null; WandRoomPage.page = null; if (WandRoomPage.own) WandRoomPage.showOwn(false); }
    rm = 'tiles';
    WandHome.update();
    if (to) to.focus({ preventScroll: true }); else WandMenue.focus();
    return true;
  }
  B.close = function (popped) {
    B.shut();
    if (own && own.stays) return B.back(popped);
    if (B.handy() && (B.level() || root === 'plus' || root === 'ort')) return shutPage(popped);      // only the page: what is chosen stays, its rows are there again
    const had = sheet.contains(document.activeElement) || !!document.activeElement?.closest('.bl-back, #blatt-kopf'), to = root || from;
    if (!settled(popped)) return false;
    root = own = null;
    if (WandRoomPage.on) { if (WandRoomPage.picked()) { WandRoomPage.take(); WandRoomPage.unpick(); } rm = stacked() ? 'tiles' : 'none'; } else { if (WandHome._sheet && !WandHome._atRest) WandHome.tool(null, true); if (things() || WandRoomPage.guest()) letGo(); }
    WandHome.update();
    if (had) ((to === 'plus' && byId('btn-plus')) || (to === 'ort' && byId('btn-ort')) || $('#home-steps [aria-current]'))?.focus({ preventScroll: true });
    return true;
  };
  /** For the others: "Messen" shows a page (of its own accord, or somebody was led there); something built in was chosen or let go; a tool's sheet opens; all of it goes. */
  B.paged = () => { if (!entering && WandRoomPage.live() && (rm !== 'page' || root || own)) { rm = 'page'; root = own = null; B.sync(); } };
  B.chose = (on, had) => { if (on ? !(had && rm === 'page') : rm !== 'none') rm = 'tiles'; if (on) root = own = null; };
  B.tooled = kind => { from = root === 'ort' || root === 'plus' ? root : from && WandHome._sheet ? from : toolOf(kind); root = own = null; };
  B.rest = () => { if (root || own) { root = own = null; B.sync(); } };

  /** One target, wherever it stands. */
  B.go = t => (typeof t === 'function' ? t() : isRow(t) ? F.go(t) : B.PAGES[t] ? B.PAGES[t]() : B.show(String(t).split('/')[0]));

  sheet.addEventListener('click', e => {
    const b = e.target.closest('[data-tile]');
    if (b) {
      const [thing, i] = b.dataset.tile.split(':'), t = (B.TILES[thing] || B.SUB[thing])[i], r = b.getBoundingClientRect(), at = was;
      if (B.TILES[thing]) led = b.dataset.tile;
      if (t[2]) B.go(t[2]);
      queueMicrotask(() => {                                                    // the ones of the page (data-home) act after this
        if (e.detail && was !== at) WandFull._guard(r, WandFull.TURN_MS);       // the second tap of a double tap meets nothing of the page that came
        if (!e.detail && was !== at && B.level() === 'page') pageBack()?.focus({ preventScroll: true });
      });
      return;
    }
    if (e.target.closest('#btn-blatt-close')) B.close();
    else if (e.target.closest('#btn-blatt-all')) B.all();
    else if (e.target.closest('#ht-focus')) { focus(); B.sync(); }
    else if (e.target.closest('#ht-group')) WandFull.groupPress();
  });
  /** The focus goes into the page that is open now, to its first sign. */
  B.toPage = () => pageBack()?.focus({ preventScroll: true });
  const pageBack = () => ['.bl-back', '#blatt-kopf h2, #blatt-title'].map(q => [...document.querySelectorAll(q)].find(b => b.checkVisibility())).find(Boolean);      // phone and tablet: a page of a place has no sign back, its name takes the focus
  document.addEventListener('click', e => { if (e.target.closest('.bl-back')) { const r = e.target.closest('.bl-back').getBoundingClientRect(); if (B.back() && e.detail) WandFull._guard(r, WandFull.TURN_MS); } });

  // The sign back stands in the head of every page of today.
  const sign = () => { const t = document.createElement('template'); t.innerHTML = backSign(); return t.content.firstChild; };
  for (const h of document.querySelectorAll('.hc-title, .hc-subs, .home-sheet-head, .app-body > .panel-right, #room-page .rp-h, #room-page > .rp-top')) h.prepend(sign());

  // Pulled down it closes, pulled up it shows all there is.
  WandFull.pull(sheet, '.bl-top', v => { if (B.lower && B.lower()) return; WandFull._vel = v; B.close(); WandFull._vel = null; }, () => { if (!own) B.all(); else if (B.higher) B.higher(); });

  // Escape: one level, before anything on the wall is let go. "Messen" has its own order (room-page.js).
  addEventListener('keydown', e => {
    if (e.key !== 'Escape' || WandRoomPage.on && !root && !own || WandDialogs.top() || byId('wand-ask') || e.target.closest?.('input, select, textarea, .wand-pool-toast')) return;
    if (root || own) { e.preventDefault(); e.stopImmediatePropagation(); if (own) B.back(); else B.close(); return; }
    if (B.handy() && toolOpen()) { e.preventDefault(); e.stopImmediatePropagation(); B.back(); return; }
    if (settingsOpen() && things() && !WandCard._own && !WandBack.want && !WandFocus.on && !(state.drag && state.drag.active) && !document.querySelector('.ctx-menu')) { e.preventDefault(); e.stopImmediatePropagation(); B.back(); }
  }, true);

  // ---- "Alles" ----------------------------------------------------
  /** While "Alles" asks, a row speaks of the chosen piece, not of any that is there (home-find-rows.js, `loose`). */
  B.asks = false;
  const asked = f => { B.asks = true; try { return f(); } finally { B.asks = false; } };
  const ADDS = new Set(['moebel/groesse:Masse von IKEA']);                    // puts another one on the wall: "Finden" leads there
  B.rows = thing => asked(() => F.rows().filter(r => thingOf(r) === thing && !ADDS.has(r.key) && F.can(r)));

  const page = document.createElement('div');
  page.id = 'alles-overlay'; page.className = 'bl-all'; page.style.display = 'none';
  page.innerHTML = `<section class="bl-page"><div class="bl-head">${backSign()}<h2></h2><button type="button" id="btn-alles-close" class="home-link">${B.cross()}</button></div><div class="bl-rows hf-hits"></div></section>`;
  body.append(page);
  const list = page.querySelector('.bl-rows');

  /** What it is set to now. A question that cannot be answered stays open: the row leads there all the same. */
  const now = r => asked(() => { try { return (r.value && r.value()) || ''; } catch { return ''; } });
  const row = r => `<button type="button" class="hf-row" data-alles="${escHtml(r.key)}"><span>${escHtml(r.name)}</span><small>${escHtml(String(now(r)))}</small>${F.locked(r) ? `<i role="img" aria-label="Mit dem Pass">${WandIcons.svg('lock', 16)}</i>` : ''}</button>`;
  B.all = (thing = B.route()) => {
    if (B.handy()) return false;                                                // there the complete list is the search, and "Mehr" has what is in no row (job 110)
    const rows = B.rows(thing);
    if (!rows.length) return false;
    page.querySelector('h2').textContent = F.PLACES[thing][0];
    let html = '', at = null;
    for (const r of rows) {
      const p = placeOf(r);
      if (p !== at) { at = p; if (F.PLACES[p][1]) html += `<h3>${escHtml(F.PLACES[p][1])}</h3>`; }
      html += row(r);
    }
    list.innerHTML = html;
    page.style.display = 'block';
    list.scrollTop = 0;
    return true;
  };
  /** Only the list goes; true: it was there. */
  B.shut = () => { const on = page.style.display !== 'none'; page.style.display = 'none'; return on; };

  page.addEventListener('click', e => {
    const b = e.target.closest('[data-alles]');
    if (b) { B.shut(); F.go(b.dataset.alles); } else if (e.target === page || e.target.closest('#btn-alles-close')) { B.shut(); if (e.isTrusted && B.pc()) B.close(); }      // on a computer the cross closes all, the sign back the list alone
  });

  // The button in the head of the pages of today, left of "Fertig".
  const button = (thing, before) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'home-link bl-more'; b.dataset.blatt = thing; b.textContent = 'Alles'; b.setAttribute('aria-haspopup', 'dialog');
    before?.before(b);
    b.addEventListener('click', e => { e.stopPropagation(); B.all(B.route()); });
  };
  button('bild', $('.hc-title .hc-done'));
  button('moebel', $('.app-body > .panel-right > .home-back'));
  button('plus', $('.home-sheet-done'));

  // ---- The bar ----------------------------------------------------
  byId('btn-plus')?.addEventListener('click', e => { if (e.currentTarget.getAttribute('aria-expanded') === 'true') B.close(); else B.show('plus'); });
  for (const q of [WandFull.SIDEWAYS, B.PC]) matchMedia(q).addEventListener('change', () => B.sync());
  document.addEventListener('blatt', WandHome.stepMark);      // "Hängen" is current while its tiles are open

  B.redraw = () => { for (const t of Object.keys(B.TILES)) draw(t); };
  B.redraw();
  B.sync();
})();
