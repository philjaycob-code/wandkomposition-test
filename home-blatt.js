window.WandBlatt = window.WandBlatt || {};
WandBlatt.PC = '(min-width: 1000px) and (orientation: landscape)';      // the same line as in theme-home.css
WandBlatt.pc = () => !!window.WandHome && WandHome.on() && matchMedia(WandBlatt.PC).matches;
WandBlatt.handy = () => !!window.WandHome && WandHome.on() && !!window.WandMenue && !WandBlatt.pc();      // phone and tablet: no tiles, a menu of two rows (home-menue.js, job 110)
(function () {
if (!window.WandHome || !WandHome.on()) return;
const B = WandBlatt, F = WandFind, body = document.body, thingOf = r => r.key.split(/[/:]/)[0], placeOf = r => r.key.slice(0, r.key.indexOf(':'));
const $ = q => document.querySelector(q), byId = id => document.getElementById(id);
const stacked = () => WandRoomPage.column() && !B.pc();
let root = null, own = null, from = null, rm = 'tiles', was = '', sel = '', shown = null;
const toolOpen = () => !!WandHome._sheet && !WandHome._atRest && WandHome.view() !== 'picture', settingsOpen = () => body.dataset.homeSettings === 'open';
const zone = () => (getEditMode() === 'zones' && WandZones.list(state).find(z => z.id === state.ui.selectedZoneId)) || null;
const things = () => (WandRoomPage.guest() ? null : state.selectedFrameIds.size > 1 ? 'mehrere' : zone() ? 'moebel' : state.selectedFrameId || state.selectedFrameIds.size ? 'bild' : null);
const toolOf = kind => (kind === 'ideas' && WandIdeas.tab !== 'vorlagen' ? 'ort' : 'plus');      // whose tiles lead to this sheet
let marked = '';                             // the route the bar was last marked for
B.route = () => {
if (WandHangMode.on()) return 'haengen';
if (root || own) return root || own.thing;
if (WandRoomPage.live()) return WandRoomPage.picked() ? 'einbau' : 'messen';
return things() || (toolOpen() ? from || toolOf(WandHome._sheet) : 'wand');
};
function due() {
if (WandHangMode.on() || own) return null;
if (B.handy()) return root === 'plus' || root === 'ort' ? root : null;      // the rest stands in the rows of the menu
if (root) return root;
if (WandSelect.on || (window.Wand3D && Wand3D.active)) return null;
if (WandRoomPage.live()) return rm === 'page' || (rm === 'none' && !stacked()) ? null : WandRoomPage.picked() ? 'einbau' : 'messen';
if (toolOpen() || WandHome.view() === 'settings' || settingsOpen()) return null;
return things();
}
B.level = () => (due() ? 'tiles' : own || B.today() ? 'page' : null);
B.today = () => !root && !WandHangMode.on() && !WandSelect.on && (WandRoomPage.live() ? rm === 'page' : toolOpen() || (settingsOpen() && !!things()));
B.deep = () => (due() ? 0 : B.handy() ? pile().reduce((n, p) => n + (p.back ? 2 : 1), 0) - (own ? 1 : 0) + (inner() ? 1 : 0) + (root === 'plus' || root === 'ort' || (toolOpen() && !own) || WandMenue.led() ? 1 : 0) : pile().reduce((n, p) => n + (p.back ? 2 : 1), 0) + (B.today() ? 1 : 0) + (inner() ? 1 : 0));
const inner = () => !own && B.today() && (WandRoomPage.live() ? WandRoomPage.own : things() === 'bild' ? !!WandCard._own : things() === 'moebel' && WandDinge.own);
const leaf = t => () => {
WandCard.showSub(t[0], t[1] === 'leiste' && WandKind.bare(WandCard.frame()) ? 'form' : t[1]); WandCard.tapTab(t[0]);
if (!WandFull.sideways() || B.pc()) return;                                         // the column shows all topics below each other: the one that was asked for comes under the head
const e = $(`#hc-pane-${t[0]} [data-sec="${t[1]}"]`), first = $(`#hc-pane-${t[0]} [data-sec]`);
if (e && e !== first && e.checkVisibility()) $('.app-body > .panel-right').scrollTop += e.getBoundingClientRect().top - $('.hc-head').getBoundingClientRect().bottom;
};
const many = id => () => { body.dataset.manyPart = id; WandFull.settings(true); for (const k of id === 'm-mehr' ? MANY : [id]) { const h = $(`#fe-multi-content [data-section-key="${k}"] .inspector-section-toggle[aria-expanded="false"]`); if (h) h.click(); } }, MANY = ['m-groesse', 'm-position', 'm-rahmentyp', 'm-status'];
const part = id => () => {
WandRoomPage.showPart(id); B.paged();
if (!stacked()) return;
const box = byId('room-page'), e = $(`#room-pane-ein .rp-part[data-part="${id}"]`), first = !$('#room-pane-ein .rp-part').contains(e);
box.scrollTop += (first ? e : byId('room-pane-ein')).getBoundingClientRect().top - box.querySelector('.rp-top').getBoundingClientRect().bottom - (first ? 12 : 0);
}, hasPart = id => () => WandRoomPage.live() && WandRoomPage.parts().includes(id);
const focus = () => WandFull.look(WandFocus.on ? 'ganz' : 'fokus'), focused = () => WandFocus.on, home = a => ({ attrs: `data-home="${a}"` }), room = tab => ({ id: `room-tab-${tab}`, attrs: `data-room-tab="${tab}"` });
const goRoom = (tab, face) => () => { if (!WandRoomPage.on && !B.show('messen')) return; if (face && WandRoomPage.on && WandRoomPage.tab === 'masse' && face !== WandRoomPage.face && !WandRoomPage.keep()) return; if (face) WandRoomPage.face = face; WandRoomUI.leavePage(); WandRoomPage.mark = null; WandRoomUI._sheet = null; WandRoomPage.page = null; WandRoomPage.show(tab); };
const above = go => () => { const R = WandRoomUI.sheet(), was = !WandRoomPage.fromAbove() && R && R.last; go(); if (was) { R.last = null; if (WandWalls.list(state).some(w => w.id === was)) R.choose({ wall: was }); } };
const chosen = () => getSelectedFrames(), can = key => { const r = F.rows().find(q => q.key === key); return !!r && F.can(r); };
const sub = (key, name) => () => B.page(key.split('/')[0], name, () => (window.WandBild && WandBild.many && WandBild.many(key)) || `<div class="bl-tiles">${asked(() => B.SUB[key].map((t, i) => tile(key, t, i)).join(''))}</div>`, B.handy() ? { shown: () => TITLE.mehrere() } : {});      // `shown`: phone and tablet say whom it is about, the place below says what
const holds = type => () => { const ids = new Set(chosen().map(f => f.id)); return (state.constraints || []).some(c => c.enabled !== false && c.type.startsWith(type) && WandRules.referencesAny(c, ids)); };
const hold = (type, make) => () => (holds(type)() ? F.go('mehrere/abstand:Regeln lösen') : make());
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
'bild/ausschnitt': () => { WandCrop.open(); },
'mehrere/ausrichten': sub('mehrere/ausrichten', 'Ausrichten'), 'mehrere/verteilen': sub('mehrere/verteilen', 'Verteilen'), 'mehrere/abstand': sub('mehrere/abstand', 'Abstand'), 'mehrere/gruppe': sub('mehrere/gruppe', 'Gruppe'), 'mehrere/groesse': many('m-groesse'), 'mehrere/mehr': many('m-mehr'),
'moebel/groesse': () => WandFull.zoneTab('size'), 'moebel/lage': () => WandFull.zoneTab('place'), 'moebel/modell': () => WandFull.zoneTab('model'), 'moebel/farbe': () => { WandDinge.own = false; WandFull.zoneTab('look'); },
'einbau/groesse': part('mass'), 'einbau/lage': part('lage'), 'einbau/form': part('form'), 'einbau/farbe': part('farbe'), 'einbau/leitung': part('lane'), 'einbau/name': part('name'), 'einbau/richtung': part('way'), 'einbau/podest': part('landing'), 'einbau/regel': part('rule'),
'messen/groesse': goRoom('masse', 'size'), 'messen/material': goRoom('masse', 'material'), 'messen/einheit': () => goRoom('einheit')(), 'messen/einbauen': goRoom('ein'), 'messen/decke': goRoom('decke'), 'messen/waende': above(goRoom('wand')),
'messen/boden': goRoom('boden'), 'messen/farbe': goRoom('farbe'), 'messen/zeilen': () => (B.handy() ? WandRoomPage.lines('zeilen') : goRoom('wand')()),      // on a computer the lines stand under the row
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
['Ausschnitt', 'fit', 'bild/ausschnitt', { when: () => { const f = WandCard.frame(); return !B.handy() && !!f && frameHasImage(f); } }],      // a phone has it in "Mehr"
],
mehrere: [
['Ausrichten', 'align-top', 'mehrere/ausrichten'],
['Verteilen', 'distribute-h', 'mehrere/verteilen', { when: () => chosen().length > 2 }],
['Abstand', 'fixed', 'mehrere/abstand'],
['Gruppe', 'group', () => { if (getGroupMatchingSelection()) ungroupSelected(); else createGroupFromSelection(); }, { on: () => !!getGroupMatchingSelection() }],
['Kopie', 'copy', () => duplicateSelectedFrames()],
['Sperren', 'lock', () => toggleSelectedFramesLocked(), { on: () => chosen().length > 0 && chosen().every(f => f.locked) }],
['Alle', 'for-all', () => { for (const f of state.frames) if (!state.selectedFrameIds.has(f.id)) toggleFrameSelection(f.id); }, { when: () => state.selectedFrameIds.size < state.frames.length }],
['Zoom', 'focus', () => WandFull.look(WandFull.nearOn() ? 'ganz' : 'fokus'), { on: () => WandFull.nearOn(), when: () => !B.handy() }],
['Löschen', 'trash', () => deleteSelectedFrames(), { bad: true }],
],
moebel: [
['Grösse', 'ruler', 'moebel/groesse', { attrs: 'data-zone-tab="size"' }],
['Modell', 'furniture', 'moebel/modell', { when: () => !!window.WandDinge && WandDinge.has(zone(), 'model') }],
['Farbe', 'roller', 'moebel/farbe', { when: () => !!window.WandDinge && WandDinge.has(zone(), 'look') }],
['Lage', 'spacing', 'moebel/lage', { attrs: 'data-zone-tab="place"' }],
['Zoom', 'focus', focus, { id: 'btn-focus', on: focused }],
['Löschen', 'trash', null, { attrs: () => `data-zone-delete="${escHtml(state.ui.selectedZoneId || '')}"`, bad: true }],
],
einbau: [
['Grösse', 'ruler', 'einbau/groesse'],
['Lage', 'spacing', 'einbau/lage', { when: hasPart('lage') }],
['Form', 'window', 'einbau/form', { when: hasPart('form') }],
['Farbe', 'roller', 'einbau/farbe', { when: hasPart('farbe') }],
['Leitung', 'outlet', 'einbau/leitung', { when: hasPart('lane'), word: () => { const z = WandRoomPage.thing(); return z && WandZones.isFlue(z) ? 'Kaminzug' : 'Leitung'; } }],
['Name', 'more', 'einbau/name', { when: hasPart('name') }],
['Lage', 'spacing', 'einbau/richtung', { when: hasPart('way') }],
['Podest', 'landing', 'einbau/podest', { when: hasPart('landing') }],
['Handlauf', 'handrail', 'einbau/regel', { when: hasPart('rule') }],
['Zoom', 'focus', focus, { on: focused, when: () => !!WandFocus.thing() || WandFocus.on }],
['Löschen', 'trash', () => { const z = WandRoomPage.thing(); if (z) { deleteZone(z.id); WandImagePool.showUndoToast(`„${z.label}“ ist gelöscht.`, () => undo(), 7000); } else if (WandRoomPage.railOn()) WandRoomPage.dropRail(); else WandRoomPage.dropStairs(); }, { bad: true }],
],
wand: [
...(B.handy() ? [['Aussehen', 'aussehen', 'wand/farbe']] : [['Farbe', 'roller', () => WandFloorPage.show(false)], ['Boden', 'grid', () => WandFloorPage.show(true)]]), ['Linien', 'align-middle', 'wand/linien'],
['Ansicht', 'layers', () => WandOrt.page('ansicht'), { when: () => WandFull.wide() }],
['Masse', 'tape', () => { B.close(); WandHome.act('figures'); }, { on: () => !!WandHome._figures }],
['Auswählen', 'cursor', () => { B.close(); WandHome.act('select'); }, { when: () => state.frames.length > 0 }],
['Ganz', 'fit', () => { B.close(); WandFull.look('ganz'); }],
['Leeren', 'trash', () => { B.close(); byId('btn-clear').click(); }, { bad: true, when: () => can('wand:Wand leeren') }],
],
plus: [
['Bilder', 'photo', null, home('tool:pictures')], ['Rahmen', 'frame-add', null, home('tool:frames')], ['Möbel', 'furniture', null, home('tool:furniture')], ['Einbauen', 'door', 'plus/einbauen'],
['Vorlagen', 'template', null, home('tool:templates')], ['Poster', 'poster', null, home('tool:poster')], ['Leinwand', 'leinwand', 'plus/leinwand'], ['Museum', 'museum', 'plus/museum', { word: () => 'Beispiele', attrs: 'title="Beispielbilder"' }],
],
messen: [
['Grösse', 'ruler', 'messen/groesse', room('masse')], ['Einbauen', 'door', 'messen/einbauen', room('ein')], ['Decke', 'ceiling', 'messen/decke', room('decke')], ['Wände', 'walls', 'messen/waende', room('wand')],
['Material', 'layers', 'messen/material:Woraus ist die Wand'], ['Einheit', 'tape', 'messen/einheit:Einheit'], ['Ständer', 'spacing', () => (WandStuds.cardsHtml() ? WandOrt.page('staender') : F.go('messen/material:Ständer suchen')), { when: () => can('messen/material:Ständer suchen') || !!WandStuds.cardsHtml() }], ['Ecke', 'room', 'messen/waende:Ecke'],
],
haengen: [
['Drucken', 'print', 'haengen/drucken', { lock: () => WandPlan.isFree() }], ['Masse', 'table', 'haengen/masse:Alle Masse'], ['Womit', 'switch', tool('womit'), { when: () => can('haengen/womit:Befestigung'), lock: () => !WandPlan.canHang() }], ['Höhe', 'align-middle', tool('hoehe'), { when: () => can('haengen/hoehe:Höhe mit'), lock: () => !WandPlan.canHang() }],
['Prüfen', 'check', 'haengen/vorher:Breite der Wand'], ['Zu klären', 'warning', () => (WandConflicts.current(state).length ? openConflictDialog() : B.go('haengen/offen')), { when: () => state.frames.length > 0, dot: () => WandConflicts.current(state).length > 0, word: () => (B.handy() ? 'Zu klären' : 'Offen') }], ['Gerade?', 'minus', 'haengen:Gerade?'],
['Loslegen', 'drill-card', () => (WandPlan.canHang() ? WandHome.step('hang') : WandPlan.refuse('hang')), { wide: true, lock: () => !WandPlan.canHang() }],
],
};
const groupName = () => { const g = getGroupMatchingSelection(); return g && !/^Gruppe \d+$/.test(g.name) ? g.name : ''; };
const wallName = () => `Wand ${WandRoom.letter(state, state.activeWallId) || 'A'}`;
function holes() {
const all = state.frames, f = all.filter(q => !WandExport.hangs(q, state)), known = !WandRail.isRail(state) && f.every(q => ['measured', 'standing', 'glued'].includes(WandHardware.frameStatus(q))), n = known ? f.reduce((k, q) => k + (WandHardware.frameStatus(q) === 'measured' ? getFrameDrillMounts(q).length : 0), 0) : 0;
return n ? (n === 1 ? '1 Loch' : `${n} Löcher`) : !all.length ? 'Hängen' : all.length === 1 ? '1 Bild' : `${all.length} Bilder`;
}
const ofPlace = () => !!own && B.handy() && !(window.WandFirst && WandFirst.on) && !own.shown && !B.deeper() && ['wand', 'messen', 'haengen'].includes(own.thing);
const TITLE = { mehrere: () => groupName() || `${state.selectedFrameIds.size} Bilder`, moebel: () => (zone() || {}).label || 'Möbel', einbau: () => (WandRoomPage.thing() || {}).label || (WandRoomPage.railOn() ? 'Schiene' : 'Treppe'), wand: () => (B.handy() ? wallName() : 'Diese Wand'), messen: () => (B.handy() ? wallName() : 'Diese Wand'), plus: () => (B.handy() ? 'Was kommt dazu?' : 'Neu an die Wand'), ort: () => (B.handy() ? state.project && state.project.currentProjectName : $('#project-name-display')?.textContent) || 'Projekt', haengen: () => { if (B.handy()) return holes(); const n = !WandRail.isRail(state) && state.frames.length ? WandSafety.check(state).holes : 0; return !n ? 'Hängen' : n === 1 ? '1 Loch' : `${n} Löcher`; } };
B.TITLE = TITLE;
const line = d => `<svg class="icon" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const backSign = () => `<button type="button" class="bl-back" aria-label="Zurück" title="Zurück">${line('M15 4.5 7.5 12l7.500 7.500')}</button>`;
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
const atThing = (thing, word) => !!window.WandSchnell && !!WandSchnell.has && WandSchnell.has(thing, word);
const isRow = t => typeof t === 'string' && t.includes(':');
function tile(thing, [word, sign, target, o = {}], i) {
if (atThing(thing, word)) return '';
const row = isRow(target) && F.rows().find(r => r.key === target), attrs = typeof o.attrs === 'function' ? o.attrs() : o.attrs || '';
if (o.when ? !o.when() : isRow(target) && !(row && F.can(row))) return o.id ? `<button type="button" id="${o.id}" data-tile="${thing}:${i}" ${attrs} hidden></button>` : '';
const on = o.on ? ` aria-pressed="${!!o.on()}"` : '';
return `<button type="button" class="bl-tile${o.bad ? ' is-bad' : ''}${o.wide ? ' is-wide' : ''}${o.dot && o.dot() ? ' has-open' : ''}" data-tile="${thing}:${i}"${o.id ? ` id="${o.id}"` : ''} ${attrs}${on}>${WandIcons.svg(sign, 24)}<span${o.span ? ` id="${o.span}"` : ''}>${escHtml(o.word ? o.word() : word)}</span>${(row && F.locked(row)) || (o.lock && o.lock()) ? `<i role="img" aria-label="Mit dem Pass">${WandIcons.svg('lock', 13)}</i>` : ''}</button>`;
}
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
const head = document.createElement('div');
head.id = 'blatt-kopf'; head.hidden = true;
head.innerHTML = `${backSign()}<div><h2 tabindex="-1"></h2><small></small></div>${[[-1, 'Vorige Wand', 'M15 4.5 7.500 12l7.500 7.500'], [1, 'Nächste Wand', 'M9 4.500 16.500 12 9 19.500']].map(([n, word, d]) => `<button type="button" class="bl-next" data-wall-next="${n}" aria-label="${word}" title="${word}" hidden>${line(d)}</button>`).join('')}<button type="button" class="home-link bl-more" hidden>Alles</button><button type="button" class="bl-sign" aria-label="Schliessen" title="Schliessen">${B.cross()}</button><p class="visually-hidden" id="blatt-said" role="status"></p>`;
$('.app-body').prepend(head);
head.querySelector('.bl-more').addEventListener('click', () => { if (WandRoomUI.sheet()?.all()) B.toPage(); });      // from above on a phone: what is chosen, line by line, as "Mehr"
const parts = () => WandHome.view() === 'settings' && !things() && !WandRoomPage.live();      // what is counted
const sheetR = () => (WandRoomPage.fromAbove() && !own && !WandRoomUI.page() && WandRoomUI.sheet()) || null;      // the low page from above, room-sheet.js
head.querySelector('.bl-sign').addEventListener('click', () => { const R = sheetR(); if (R && R.done()) return; if (parts()) WandHome.act('start'); else B.close(); });
const beside = n => { const R = sheetR(), w = R && R.sel && R.sel.wall; return w ? R.beside(n) : null; };
for (const b of head.querySelectorAll('.bl-next')) b.addEventListener('click', () => {
const R = sheetR(), id = beside(+b.dataset.wallNext);
if (!id) return;
if (R.mode === 'zahl') { if (R.take() !== false) R.figure(id); } else R.choose({ wall: id });
if (b.disabled) head.querySelector('.bl-next:not(:disabled)')?.focus({ preventScroll: true });
});
const word = (thing, target) => { const t = B.TILES[thing].find(q => q[2] === target); return t ? (t[3] && t[3].word ? t[3].word() : t[0]) : ''; };
const PART = { mass: 'groesse', lage: 'lage', form: 'form', farbe: 'farbe', lane: 'leitung', name: 'name', way: 'richtung', landing: 'podest', rule: 'regel' };
function called() {
if (parts()) return [WandHome._settings === 'insight' ? 'Nutzung messen' : 'Alle Einstellungen', ''];
if (B.handy() && WandRoomPage.live() && WandRoomPage.picked()) return [WandRoomPage.own ? 'Eigene Farbe' : TITLE.einbau(), ''];      // as with a picture: the word of the page is lit in the row below
if (B.handy() && things() === 'moebel') return [WandDinge.own ? 'Eigene Farbe' : TITLE.moebel(), ''];
if (WandRoomPage.live()) {
if (WandRoomPage.picked()) return [WandRoomPage.own ? 'Eigene Farbe' : word('einbau', `einbau/${PART[WandRoomPage.part] || 'groesse'}`), TITLE.einbau()];
const h = $('#room-page .rp-pane[data-on] h2');
if (B.handy() && !B.deeper() && !WandRoomPage.fromAbove() && /^(material|size|decke|einheit)/.test(WandRoomPage.where())) return [wallName(), ''];
return [(h && h.textContent) || '', ''];
}
const t = things(), sub = WandCard.sub[WandCard.tab], f = WandCard.frame();
if (t === 'bild' && B.handy() && !WandCard._own && f) return [WandChecks.autoName(f.name) ? WandChecks.title(f) : f.name, ''];
if (t === 'bild') return [WandCard._own ? WandCard.OWN[WandCard._own] : WandCard.tab === 'rahmen' ? (sub === 'groesse' ? 'Grösse' : word(t, 'bild/rahmen')) : word(t, { bild: 'bild/tauschen', haengen: 'bild/rueckseite', lage: 'bild/lage' }[WandCard.tab]), f ? (WandChecks.autoName(f.name) ? WandChecks.title(f) : f.name) : ''];
if (t === 'moebel') return [WandDinge.own ? 'Eigene Farbe' : { look: 'Farbe', place: 'Lage', model: 'Modell' }[WandDinge.tab()] || 'Grösse', TITLE.moebel()];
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
hide(s, !who || B.handy()); hide(head.querySelector('.bl-back'), B.handy() && !B.deeper()); const R = sheetR(), tight = innerWidth < 360 || (document.documentElement.dataset.handy === 'quer' && innerWidth < 640);      // the smallest phone, upright or on its side
hide(head.querySelector('.bl-more'), !B.handy() || !R || !R.hasLines() || (document.documentElement.dataset.handy === 'quer' && !tight && !!R.sel && !!R.sel.wall && R.many()));      // only the low page from above, on phone and tablet; on a computer its lines stand in the column anyway
const two = !!R && !!R.sel && !!R.sel.wall && ['raum', 'zahl'].includes(R.mode) && R.many() && WandRoomPage.tab === (B.handy() && tight ? 'zeilen' : 'wand');      // from above, a wall chosen: the one before and the next; on the smallest phone they stand over the lines, where "Alles" is not
for (const b of head.querySelectorAll('.bl-next')) { hide(b, !two); const off = two && !beside(+b.dataset.wallNext); if (b.disabled !== off) b.disabled = off; }
hide(head.querySelector('.bl-sign'), !!R && B.handy() && WandRoomPage.tab === 'wand' && ['zahl', 'winkel', 'dicke'].includes(R.mode));      // there "Weiter" or "Fertig" stands in the row
if (fresh && (!a || a === body || !a.checkVisibility())) h.focus({ preventScroll: true });      // the tile that was pressed is gone
}
B.named = () => { if (!busy) headed(); };
let busy = false;
B.sync = function () {
if (busy || !state || !byId('home-dock')) return;
busy = true;
try {
if (!WandRoomPage.on && 'gast' in document.body.dataset && !WandRoomPage.guest()) WandRoomPage.draw();      // from a window to the sofa: its page goes with it
if (!WandRoomPage.live()) rm = 'tiles';
if (rm !== 'page' && !own && !B.below() && WandRoomPage.fromAbove()) WandRoomPage.toFront();      // no view from above without its page
if (!WandRoomPage.on) { if (own && own.thing === 'messen') own = null; }      // the back gesture led out of the room: its page goes with it
const now = WandRoomPage.live() ? (WandRoomPage.thing() || {}).id || (WandRoomPage.railOn() ? 'rail' : WandRoomPage.stairsOn() ? 'stairs' : '') : [things(), zone() ? zone().id : [...state.selectedFrameIds].join()].filter(Boolean).join(' ');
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
const name = byId('hc-name'), named = key === 'bild' && !own, text = own ? (own.shown ? own.shown() : ofPlace() ? TITLE[own.thing]() : own.title) : named ? 'Bild' : (TITLE[key] || (() => ''))();
if (title.textContent !== text) title.textContent = text;
title.classList.toggle('is-heard', named); hide(nameBox, !named);
if (named && name && !nameBox.contains(name)) nameBox.append(name);
const f = WandCard.frame();
for (const e of top.querySelectorAll('[data-of]')) hide(e, e.dataset.of !== key || !!own || (e.id === 'ht-focus' && atThing('bild', 'Zoom')));
if (key === 'bild') { hide(byId('ht-group'), !f || !getGroupForFrame(f.id)); press(byId('ht-group'), false); press(byId('ht-focus'), WandFocus.on); }
if (key === 'mehrere' && WandFull.chosenGroup()) { hide(byId('ht-group'), false); press(byId('ht-group'), true); }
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
else if (next !== was && open && WandFeel.gliding() && !B.handy()) (own ? ownBox : panes).animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: WandFeel.ms('fast') });
if (next !== was || thing !== shown) {
was = next; shown = thing;
if (document.querySelector('.wand-pool-toast.show')) requestAnimationFrame(() => WandImagePool._toastPlace());      // a message never lies on the tiles
document.dispatchEvent(new CustomEvent('blatt', { detail: { route: B.route(), level } }));
}
} finally { busy = false; }
if (marked !== B.route()) { marked = B.route(); WandHome.stepMark(); }      // also where no sheet changes: from "Hängen" to "Messen" on a phone both stand in the menu
parted();
if (window.WandWarn) WandHome.follow();
if (window.WandMenue && WandMenue.draw) WandMenue.draw();
};
B.up = () => was !== '';
const settled = popped => { if (!WandRoomPage.live() || rm !== 'page') return true; WandRoomPage.take(); WandRoomPage.colourTake(); return WandRoomPage.keep(popped) !== false; };
const letGo = () => { WandBack.want = false; WandFull.settings(false); if (getEditMode() === 'zones' || WandRoomPage.guest()) setEditMode('frames'); if (state.selectedFrameIds.size || state.selectedFrameId) selectFrame(null); };
const calm = f => { WandFull._still = true; try { return f(); } finally { WandFull._still = false; } };      // one sheet takes the place of the other: nothing glides away or rises
let kept = false;                            // the room from above lies under the tiles and pages of the place
B.below = () => kept && root === 'ort' && WandRoomPage.fromAbove();
B.covers = () => !!own && !root && rm === 'page' && WandRoomPage.fromAbove();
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
if (thing === 'messen') { if (!WandRoomPage.on) { const z = WandRoomPage.thing(), to = z ? 'ein' : WandRoomPage.first(); entering = to !== 'wand'; try { if (!WandRoomPage.enter(to, z ? z.id : null)) return false; } finally { entering = false; } if (to === 'wand') return true; } else if (WandRoomPage.picked()) { WandRoomPage.take(); WandRoomPage.unpick(); } }
root = own = null; rm = 'tiles'; WandRoomPage.page = null; WandRoomPage.toFront(); WandHome.update(); WandFull.update();
return true;
}
const over = thing === 'ort' && (B.below() || (rm === 'page' && WandRoomPage.fromAbove()));   // the place lies over the room from above, which stays to be seen and is there again afterwards
calm(() => {
if (WandSelect.on) WandSelect.stop();
if (thing !== 'ort' && window.Wand3D && Wand3D.wanted()) Wand3D.setViewMode('2d');
if (toolOpen()) WandHome.tool(null, true);
WandHome._settings = null;
if (thing === 'haengen' && !WandRoomPage.on && ['bild', 'mehrere'].includes(things())) { WandBack.want = false; WandFull.settings(false); }      // chosen pictures stay: "Nur ausgewählte Bilder" is about them
else if (!WandRoomPage.on && !(thing === 'plus' && WandHome._emptyChosen())) letGo();      // an empty frame stays chosen: the next picture fills it
});
root = B.handy() && thing === 'wand' ? null : thing; own = null; if (rm === 'page') rm = 'tiles';
kept = over; if (!over) WandRoomPage.toFront();
WandHome.update();
return true;
};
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
if (popped && !own && !(WandRoomPage.fromAbove() && roomDeep())) settled(true);      // from above each level takes what is its own (room-sheet.js): the back gesture out of the L means no L
if (parts() && !own) { WandHome.act('start'); B.show('ort'); return true; }
if (inner()) { if (WandRoomPage.live()) WandRoomPage.showOwn(false); else if (things() === 'moebel') WandDinge.showOwn(false); else WandCard.closeOwn(true); return true; }
if (own && own.back) { own.back(); return true; }
if (own) {
const { under, at } = own, covers = B.covers();
own = under;
if (!own && B.handy() && root !== 'plus' && root !== 'ort') return covers ? shutPage({ covers }) : shutPage(popped);      // nothing lies under a page of the menu, but for the room from above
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
const R = WandRoomUI.sheet();
if (R && WandRoomPage.tab === 'farbe') {
if (WandRoomPage.tones === 'eigen' && !WandRoomPage.column()) { WandRoomPage.showTones('farben', '[data-wall-own]'); return true; }
WandRoomPage.colourTake(); WandRoomPage.show(WandRoomPage.back || 'wand'); B.toPage(); return true;
}
if (R && WandRoomPage.fromAbove() && WandRoomPage.deepAbove() > 0) {
if (R.back(popped) === false) { if (WandRoomPage.tab === 'boden') WandRoomPage.show(WandRoomPage.back || 'wand'); else if (popped) WandRoomPage.unchoose(); else return false; }
if (!document.activeElement?.checkVisibility() || document.activeElement === body) B.toPage();
return true;
}
if (!settled(popped)) return false;
WandRoomUI.leavePage(); WandRoomUI._sheet = null; WandRoomPage.page = null; WandRoomPage.toFront();
rm = 'tiles'; WandHome.update(); toTile();
return true;
}
if (toolOpen()) { const to = from || 'plus'; calm(() => { WandHome.tool(null, true); root = to; WandHome.update(); }); toTile(); return true; }
WandBack.want = false; calm(() => WandFull.settings(false)); WandBack.sync(); WandCard.update(); B.sync(); toTile();
return true;
};
B.deeper = () => !!window.WandMenue && (own ? !!(own.back || own.under) || root === 'plus' || root === 'ort' || WandMenue.led() : inner() || toolOpen() || parts() || roomDeep() || WandMenue.led());
const roomDeep = () => WandRoomPage.on && ((WandRoomPage.tab === 'masse' && !!WandRoomPage.page) || WandRoomPage.deepAbove() > 0);
B.at = () => (own ? `own ${own.thing} ${own.title}` : root === 'plus' || root === 'ort' ? root : !B.today() ? (parts() ? 'teil' : '') : WandRoomPage.live() ? (WandRoomPage.picked() ? `einbau ${WandRoomPage.part}` : `messen ${WandRoomPage.where()}`)
: toolOpen() ? `tool ${WandHome._sheet}` : things() === 'bild' ? `bild ${WandCard.tab} ${WandCard.sub[WandCard.tab] || ''}` : things() === 'moebel' ? `moebel ${body.dataset.homeZoneTab || 'size'}` : `mehrere ${body.dataset.manyPart || ''}`);
B.chosen = things; B.rooted = () => root; B.own = () => own;
B.drop = now => { own = null; if (root === 'plus' || root === 'ort') root = null; if (now) B.sync(); };
function shutPage(popped) {
const covers = !!popped && popped.covers;                                  // a page over the room from above goes: what is typed there stays as it was left
if (!covers && !settled(popped)) return false;
const to = root === 'ort' || from === 'ort' ? byId('btn-ort') : null;
WandMenue.led(null);
const again = B.below() || covers; kept = false;
own = null; if (root === 'plus' || root === 'ort') root = null;
if (again) { rm = 'page'; WandHome.update(); if (to) to.focus({ preventScroll: true }); return true; }
if (WandHome.view() === 'settings' && !things()) WandHome.act('start');
if (toolOpen()) WandHome.tool(null, true);
if (settingsOpen()) { WandBack.want = false; WandFull.settings(false); WandBack.sync(); WandCard.update(); }
if (WandRoomPage.on) { WandRoomUI.leavePage(); WandRoomUI._sheet = null; WandRoomPage.page = null; if (WandRoomPage.own) WandRoomPage.showOwn(false); WandRoomPage.toFront(); }
rm = 'tiles';
WandHome.update();
if (to) to.focus({ preventScroll: true }); else WandMenue.focus();
return true;
}
B.close = function (popped) {
B.shut();
if (own && own.stays) return B.back(popped);
if (B.handy() && (B.level() || root === 'plus' || root === 'ort')) return shutPage(popped);      // only the page: what is chosen stays, its rows are there again
const had = sheet.contains(document.activeElement) || !!document.activeElement?.closest('.bl-back, #blatt-kopf, #room-pane-wand'), to = root || from;
if (!settled(popped)) return false;
const again = B.below(); kept = false;
root = own = null;
if (again) { rm = 'page'; WandHome.update(); byId('btn-ort').focus({ preventScroll: true }); return true; }
if (WandRoomPage.on) { WandRoomPage.toFront(); if (WandRoomPage.picked()) { WandRoomPage.take(); WandRoomPage.unpick(); } rm = stacked() ? 'tiles' : 'none'; } else { if (WandHome._sheet && !WandHome._atRest) WandHome.tool(null, true); if (things() || WandRoomPage.guest()) letGo(); }
WandHome.update();
if (had) ((to === 'plus' && byId('btn-plus')) || (to === 'ort' && byId('btn-ort')) || $('#home-steps [aria-current]'))?.focus({ preventScroll: true });
return true;
};
B.paged = () => { if (!entering && WandRoomPage.live() && (rm !== 'page' || root || own)) { rm = 'page'; root = own = null; B.sync(); } };
B.chose = (on, had) => { if (on ? !(had && rm === 'page') : rm !== 'none') rm = 'tiles'; if (on) root = own = null; };
B.tooled = kind => { from = root === 'ort' || root === 'plus' ? root : from && WandHome._sheet ? from : toolOf(kind); root = own = null; };
B.rest = () => { if (root || own) { root = own = null; B.sync(); } };
B.go = t => {
const went = typeof t === 'function' ? t() : isRow(t) ? F.go(t) : B.PAGES[t] ? B.PAGES[t]() : B.show(String(t).split('/')[0]);
if (window.WandMenue && WandMenue.draw) WandMenue.draw();      // a page that changes only its part tells nobody: the row of places lights the right one
return went;
};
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
B.toPage = () => pageBack()?.focus({ preventScroll: true });
const pageBack = () => ['.bl-back', '#blatt-kopf h2, #blatt-title'].map(q => [...document.querySelectorAll(q)].find(b => b.checkVisibility())).find(Boolean);      // phone and tablet: a page of a place has no sign back, its name takes the focus
document.addEventListener('click', e => { if (e.target.closest('.bl-back')) { const r = e.target.closest('.bl-back').getBoundingClientRect(); if (B.back() && e.detail) WandFull._guard(r, WandFull.TURN_MS); } });
const sign = () => { const t = document.createElement('template'); t.innerHTML = backSign(); return t.content.firstChild; };
for (const h of document.querySelectorAll('.hc-title, .hc-subs, .home-sheet-head, .app-body > .panel-right, #room-page .rp-h, #room-page > .rp-top')) h.prepend(sign());
WandFull.pull(sheet, '.bl-top', v => { if (B.lower && B.lower()) return; WandFull._vel = v; B.close(); WandFull._vel = null; }, () => { if (!own) B.all(); else if (B.higher) B.higher(); });
const FIGURE = '.app-body > .panel-right :is(input[inputmode], input[type="number"]):not(.wc *)';
addEventListener('focusin', e => { if (e.target.matches?.(FIGURE)) e.target._before = e.target.value; }, true);
addEventListener('keydown', e => {
if (e.key === 'Escape' && B.handy() && e.target.matches?.(FIGURE)) { const i = e.target; e.preventDefault(); e.stopImmediatePropagation(); i.value = i.defaultValue || i._before || ''; B.toPage(); if (document.activeElement === i) i.blur(); WandCard.update(); return; }      // the card writes what counts now: a figure given with Enter stays
if (e.key !== 'Escape' || WandRoomPage.on && !root && !own || WandDialogs.top() || byId('wand-ask') || e.target.closest?.('input, select, textarea, .wand-pool-toast')) return;
if (root || own) { e.preventDefault(); e.stopImmediatePropagation(); if (own) B.back(); else B.close(); return; }
if (B.handy() && toolOpen()) { e.preventDefault(); e.stopImmediatePropagation(); B.back(); return; }
if (settingsOpen() && things() && !WandCard._own && !WandBack.want && !WandFocus.on && !(state.drag && state.drag.active) && !document.querySelector('.ctx-menu')) { e.preventDefault(); e.stopImmediatePropagation(); B.back(); }
}, true);
B.asks = false;
const asked = f => { B.asks = true; try { return f(); } finally { B.asks = false; } };
const ADDS = new Set(['moebel/groesse:Masse von IKEA']);                    // puts another one on the wall: "Finden" leads there
B.rows = thing => asked(() => F.rows().filter(r => thingOf(r) === thing && !ADDS.has(r.key) && F.can(r)));
const page = document.createElement('div');
page.id = 'alles-overlay'; page.className = 'bl-all'; page.style.display = 'none';
page.innerHTML = `<section class="bl-page"><div class="bl-head">${backSign()}<h2></h2><button type="button" id="btn-alles-close" class="home-link">${B.cross()}</button></div><div class="bl-rows hf-hits"></div></section>`;
body.append(page);
const list = page.querySelector('.bl-rows');
const now = r => asked(() => { try { return (r.value && r.value()) || ''; } catch { return ''; } });
const row = r => `<button type="button" class="hf-row" data-alles="${escHtml(r.key)}"><span>${escHtml(r.name)}</span><small>${escHtml(String(now(r)))}</small>${F.locked(r) ? `<i role="img" aria-label="Mit dem Pass">${WandIcons.svg('lock', 16)}</i>` : ''}</button>`;
B.all = (thing = B.route()) => {
if (B.handy()) return false;                                                // there the complete list is the search, and "Mehr" has what is in no row (job 110)
const rows = B.rows(thing);
if (!rows.length) return false;
page.querySelector('h2').textContent = (thing === 'bild' && (WandCard.frame() || {}).name) || (TITLE[thing] || (() => ''))() || F.PLACES[thing][0];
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
B.shut = () => { const on = page.style.display !== 'none'; page.style.display = 'none'; return on; };
page.addEventListener('click', e => {
const b = e.target.closest('[data-alles]');
if (b) { B.shut(); F.go(b.dataset.alles); } else if (e.target === page || e.target.closest('#btn-alles-close')) { B.shut(); if (e.isTrusted && B.pc()) B.close(); }      // on a computer the cross closes all, the sign back the list alone
});
const button = (thing, before) => {
const b = document.createElement('button');
b.type = 'button'; b.className = 'home-link bl-more'; b.dataset.blatt = thing; b.textContent = 'Alles'; b.setAttribute('aria-haspopup', 'dialog');
before?.before(b);
b.addEventListener('click', e => { e.stopPropagation(); B.all(B.route()); });
};
button('bild', $('.hc-title .hc-done'));
button('moebel', $('.app-body > .panel-right > .home-back'));
button('plus', $('.home-sheet-done'));
byId('btn-plus')?.addEventListener('click', e => { if (e.currentTarget.getAttribute('aria-expanded') === 'true') B.close(); else B.show('plus'); });
for (const q of [WandFull.SIDEWAYS, B.PC]) matchMedia(q).addEventListener('change', () => B.sync());
document.addEventListener('blatt', WandHome.stepMark);      // "Hängen" is current while its tiles are open
B.redraw = () => { for (const t of Object.keys(B.TILES)) draw(t); };
B.redraw();
B.sync();
})();
