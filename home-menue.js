window.WandMenue = window.WandMenue || {};
(function () {
if (!window.WandHome || !WandHome.on()) return;
const M = WandMenue, D = WandDinge, B = WandBlatt, F = WandFind, root = document.documentElement, body = document.body;
const byId = id => document.getElementById(id), $ = q => document.querySelector(q), ic = (n, s = 22) => WandIcons.svg(n, s);
M.on = () => !B.pc();
const zone = () => WandZones.list(state).find(z => z.id === state.ui.selectedZoneId) || null;
const rowOf = key => F.rows().find(r => r.key === key), can = key => () => { const r = rowOf(key); return !!r && !!F.can(r); };
const chosen = () => getSelectedFrames(), many = n => () => chosen().length >= n;
const do_ = word => () => WandSchnell.act(word, { treppe: 'einbau', schiene: 'einbau' }[M.thing()] || M.thing());
const flat = () => !(window.Wand3D && (Wand3D.active || Wand3D.wanted()));
const part = id => () => WandRoomPage.live() && WandRoomPage.parts().includes(id);
const stairs = () => WandRoomPage.stairsOn();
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
['Grösse', 'groesse', 'einbau/groesse', { at: /^einbau mass/ }],
['Lage', 'lage', 'einbau/richtung', { at: /^einbau way/ }],
['Podest', 'landing', 'einbau/podest', { at: /^einbau landing/ }],
['Handlauf', 'handrail', 'einbau/regel', { at: /^einbau rule/ }],
gone,
],
schiene: [
['Höhe', 'hoehe', 'einbau/groesse', { at: /^einbau mass/, word: () => 'Angaben' }],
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
['Wände', 'walls', 'messen/waende', { at: /^messen (wand|farbe|boden)/ }],
['Dazu', 'plus', 'messen/einbauen', { voll: true, at: /^messen ein(?!heit)/ }],
[...more.slice(0, 3), { at: /^messen (zeilen|decke|einheit)/ }],
],
haengen: [
['Zu klären', 'warning', hangs('Zu klären')[2], { at: /^own haengen (Zu klären|Zuerst klären|Plan abschliessen)/, when: hangs('Zu klären')[3].when, dot: hangs('Zu klären')[3].dot }],
['Womit', 'womit', hangs('Womit')[2], { at: /^own haengen Womit/, when: hangs('Womit')[3].when, lock: locked(hangs('Womit')) }],
['Drucken', 'print', 'haengen/drucken', { at: /^own haengen Drucken/, when: hangs('Drucken')[3].when, lock: locked(hangs('Drucken')) }],
['Loslegen', 'los', hangs('Loslegen')[2], { voll: true, begins: true, lock: locked(hangs('Loslegen')) }],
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
const sizes = ['Grösse', 'groesse', 'mehrere/groesse', { at: /^mehrere m-groesse/, when: many(2) }];
M.thing = () => {
if (WandSelect.on) return 'mehrere';
if (WandRoomPage.live()) return !WandRoomPage.picked() ? 'messen' : stairs() ? 'treppe' : WandRoomPage.railOn() ? 'schiene' : 'einbau';
return B.rooted() === 'haengen' || (B.own() && B.own().thing === 'haengen') ? 'haengen' : B.chosen() || 'wand';
};
const second = thing => (thing === 'mehrere' && !isStaircaseWall() ? [sizes, ...M.ROW.mehrere.slice(1)] : M.ROW[thing] || null);
const all = thing => [...(second(thing) || []), ...M.PLACES[thing]];
const go = (key, word, sign, o) => [key, word, sign, null, o];
const shows = (word, sign, id, was) => [null, word, sign, () => WandHome.see(id), { on: () => WandHome.sees(id), was }];
const lazy = k => ({ node: () => WandBild[k].node(), draw: () => WandBild[k].draw(), gone: () => WandBild[k].gone && WandBild[k].gone(), sel: w => (WandBild[k].sel ? WandBild[k].sel(w) : '') });
M.REST = {
wand: [
['Linien', 'align-middle', { node: () => WandOrt.lend('linien'), draw: () => WandOrt.lend('linien') }],
['Ansicht', 'ansicht', [shows('Bilder', 'motif', 'images'), shows('Löcher', 'drill-card', 'drills', 'Bohrpunkte'), shows('Hilfen beim Schieben', 'lage', 'smart-spacing'), shows('Linien', 'linie', 'guides')]],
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
[null, 'Masse kopieren', 'copy', () => copyDrillDataForSelection(), { lock: () => WandPlan.isFree(), was: 'Bohrdaten kopieren' }],
]],
],
moebel: [['Möbel', 'furniture', { node: () => D.sheet('moebel'), draw: () => D.draw() }], ['Schrauben', 'womit', { node: () => D.sheet('loch'), draw: () => D.draw() }, { when: () => WandLedge.is(zone()) }]],
einbau: [['Öffnung', 'window', { node: () => D.sheet('einbau'), draw: () => D.draw() }, { when: () => !!WandRoomPage.thing() }]],
treppe: [], schiene: [],
mehrere: [['Bilder', 'mehrere', [
[null, 'Auf eine Treppe legen', 'stairs', () => alignSelectedToStaircase(), { when: () => isStaircaseWall() && many(2)() }],
[null, 'Symmetrisch', 'mirror', () => WandBild.rule('mirror'), { on: () => WandBild.holds('mirror'), when: () => many(2)() && (chosen().length < 4 || WandBild.holds('mirror')) }],
[null, 'Breite und Höhe', 'groesse', () => B.go('mehrere/groesse'), { when: () => isStaircaseWall() && many(2)() }],      // on every other wall column 1 has it
[null, 'Zoom', 'zoom-in', () => WandFull.look(WandFull.nearOn() ? 'ganz' : 'fokus'), { on: () => WandFull.nearOn(), when: many(2) }],
[null, 'Lage und Rahmentyp', 'settings', () => B.go('mehrere/mehr'), { when: many(2) }],
go('mehrere/abstand:Regeln lösen', 'Regeln lösen', 'unlink')]]],
messen: [['Raum', 'room', { page: 'messen/zeilen' }, { when: () => !!WandRoomUI.sheet() }], ['Decke', 'decke', { page: 'messen/decke' }], ['Einheit', 'ruler', { page: 'messen/einheit' }]],      // pages of the room with these tabs in their head (room-page.js, DUO)
haengen: [
['Tabelle', 'table', { node: () => WandList.lend(), draw: () => WandList.lend() }, { when: () => state.frames.length > 0 }],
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
if (thing === 'messen') { const up = WandRoomPage.fromAbove() && B.level() === 'page'; WandRoomPage.front = !up; if (!tab) tab = up ? 'Raum' : seen.messen || 'Decke'; }      // from above it begins with what is chosen there, from the front where it was left
of = thing; at = (list.find(t => t[0] === tab) || list.find(t => t[0] === seen[thing]) || list[0])[0]; if (thing !== 'messen' || WandRoomPage.front) seen[thing] = at;
led = null;
const own = list.find(t => t[0] === at)[2].page;
if (own) return B.go(own) !== false;
if (moreOpen()) { fill(); return true; }
page._tab = '';
fill();
const f = WandCard.frame(), name = { bild: () => (f ? (WandChecks.autoName(f.name) ? WandChecks.title(f) : f.name) : 'Bild'), treppe: B.TITLE.einbau }[thing] || B.TITLE[thing];
return B.page(thing === 'treppe' ? 'einbau' : thing, name(), page, { gone: () => { nameHome(); leave(); } });
};
M.left = (thing, tab) => { seen[thing] = tab; };
function nameHome() { const n = box.querySelector('#hc-name'); if (n) { $('.bl-name').append(n); page._tab = ''; box._html = null; } }
const leave = () => { const t = page._open; page._open = null; if (t && t.gone) t.gone(); };
M.tab = () => (moreOpen() ? `${of} ${at}` : '');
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
if (t) { const was = at; at = seen[of] = t.dataset.mnTab; fill(); if (at !== was && WandFeel.wanted()) box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 140, easing: 'cubic-bezier(.23, 1, .32, 1)' }); return; }
const b = e.target.closest('[data-mn-row], [data-mn-lead]');      // data-mn-lead: a button of a made tab that leads away, its own listener has done it
if (!b) return;
const lead = 'mnLead' in b.dataset, r = !lead && tabsOf(of).flatMap(q => rowsOf(q) || []).find(q => tag(q) === b.dataset.mnRow);
if (!r && !lead) return;
const from = { thing: of, tab: at };
if (r && r[3]) r[3](); else if (r) F.go(r[0]);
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
M.quiet = () => { if (body.dataset.homeSettings) { WandBack.want = false; WandFull.settings(false); WandBack.sync(); } };
const dock = byId('home-dock'), steps = byId('home-steps'), plus = byId('btn-plus'), header = $('.app-header'), acts = $('.header-actions'), place = byId('btn-ort');
const nav = document.createElement('div');
nav.id = 'mn'; nav.setAttribute('role', 'toolbar'); nav.setAttribute('aria-label', 'Menü');
nav.innerHTML = `<div class="mn-line" hidden><span role="status"></span><i aria-hidden="true">${ic('warning', 14)}</i><button type="button"></button></div>${['two', 'one'].map(k => `<div class="mn-row" data-row="${k}">${'<button type="button"></button>'.repeat(5)}</div>`).join('')}`;
const say = nav.children[0], rows = { two: nav.children[1], one: nav.children[2] };
let last = null, came = null, thing = '', pressing = false, off = false;      // off: "Loslegen" is on its way;  pressing: a page is on its way, the word is kept until it stands
M.now = () => {
const where = B.at();
if (!where) { if (!pressing) last = null; return ''; }
const list = all(thing), hit = list.filter(([, , , o = {}]) => o.at && (typeof o.at === 'function' ? o.at() : o.at.test(where))), was = last && last.thing === thing && last.word;
if (was && (hit.some(p => p[0] === was) || (!hit.length && last.where === where))) return was;
return led ? 'Mehr' : ((hit.find(p => !p[3].soft) || hit[0] || [''])[0]);
};
function put(b, p, open, i = 0) {
const [word, mark, , o = {}] = p, sign = typeof mark === 'function' ? mark() : mark, name = o.word ? o.word() : word, dead = o.when ? !o.when() : false, lock = !!(o.lock && o.lock()), dot = !!(o.dot && !dead && o.dot());
const key = [name, sign, lock, dot].join('|');
let comes = () => {};
if (b._key !== key) {
const other = b._word !== undefined && b._word !== name;
if (other) comes = WandWandel.sign(b, i);                                 // what stood here goes while the new one comes (home-wandel.js)
b._key = key; b._word = name;
b.innerHTML = `${ic(sign, 22)}<span>${escHtml(name)}</span>${lock ? `<i role="img" aria-label="Mit dem Pass">${ic('lock', 13)}</i>` : ''}${dot ? '<i class="mn-dot"></i>' : ''}`;
if (other) comes();                                                       // only where the word changes, one after the other
}
b.dataset.mn = word; b.toggleAttribute('data-begins', !!o.begins);
if (b.classList.contains('is-voll') !== !!o.voll) { b.style.transition = 'none'; requestAnimationFrame(() => requestAnimationFrame(() => b.style.removeProperty('transition'))); }      // the green tile goes with its word, it does not fade out behind the next one
b.className = `${o.voll ? 'is-voll' : ''}${o.bad ? ' is-bad' : ''}`;
if (b.disabled !== dead) b.disabled = dead;
const attr = (n, v) => { if (v == null) b.removeAttribute(n); else if (b.getAttribute(n) !== String(v)) b.setAttribute(n, String(v)); };
attr('aria-expanded', o.at ? open === word : null); attr('aria-pressed', o.on ? !!o.on() : null);
}
const points = f => (window.WandWarn && WandWarn._list ? WandWarn.open_().filter(p => p.ids.includes(f.id)) : []);
function told() {
if (thing === 'mehrere') { const n = chosen().length; return [WandFull.chosenGroup() ? B.TITLE.mehrere() : n ? `${n} ${n === 1 ? 'Bild' : 'Bilder'}` : 'Bilder wählen', WandSelect.on ? 'Fertig' : '', () => { if (WandSelect.on) WandSelect.stop(); else selectFrame(null); }]; }
const f = thing === 'bild' && WandCard.frame(), p = f ? points(f) : [];
return p.length ? [p.length > 1 ? `${p.length} Punkte offen` : p[0].text.length < 41 ? p[0].text.replace(/\.$/, '') : '1 Punkt offen', 'Zu klären', () => WandWarn.open()] : null;      // the whole line leads there
}
let quiet = -1e9;
M.calm = () => { if (window.event && /^key/.test(window.event.type)) quiet = performance.now(); return performance.now() - quiet < 250; };      // asked while the key is still being answered: whoever answers first (home-blatt.js, Escape) may keep it from the line below
for (const t of ['keydown', 'keyup']) addEventListener(t, () => { quiet = performance.now(); }, true);
addEventListener('pointerdown', () => { quiet = -1e9; }, true);
addEventListener('click', e => { if (e.target.closest?.('#btn-undo, #btn-redo, .wand-pool-toast-action')) quiet = performance.now(); }, true);
const flag = (e, name, v) => { if (v == null || v === false) delete e.dataset[name]; else if (e.dataset[name] !== String(v === true ? '' : v)) e.dataset[name] = v === true ? '' : v; };
M.draw = function () {
seat();
if (!M.on()) return;
layout();
const next = thing && (off || WandHangMode.on()) ? thing : M.thing();      // while one hangs the row lies behind it and fades: it keeps its words
if (next !== thing) { last = null; if (led && led.thing !== next) led = null; thing = next; WandHome.stepMark(); }
const list = body.dataset.homeList === 'on', open = !!B.level() || list || WandHome.view() === 'settings', full = open && !list && isFull();
flag(body, 'mn', thing); flag(body, 'mnPage', open && !WandHangMode.on()); flag(body, 'mnFull', full); flag(body, 'mnBare', open && !full && /^(ort$|own ort )/.test(B.at()));      // the project is none of the five places: its pages have no row below them, and a cross
const now = M.now(), two = second(thing), said = told();
rows.two.hidden = !two;
if (two) two.forEach((p, i) => put(rows.two.children[i], p, now, i));
M.PLACES[thing].forEach((p, i) => put(rows.one.children[i], p, now, i));
say.hidden = !said;
if (said) { const [t, w, act] = said; if (say.firstChild.textContent !== t) say.firstChild.textContent = t; if (say.lastChild.textContent !== w) say.lastChild.textContent = w; say._act = act; say.classList.toggle('is-open', w === 'Zu klären'); }
if (moreOpen()) { if (of !== thing) B.drop(true); else fill(); }
if (!pressing) fit();                                                       // while a page is on its way it is measured once, by the last of these calls (`press`), and not by each
ends();
WandWandel.soon();
};
M.SNUG = /^(plus$|ort$|own (plus|ort|wand|haengen|messen|moebel|einbau|mehrere) |messen (material|size)|moebel |einbau |bild )/;
const LOW = () => /^messen (wand|boden)/.test(B.at()) && !!WandRoomUI.sheet() && !WandRoomUI.page();
const grown = new ResizeObserver(() => requestAnimationFrame(() => { fit(); ends(); })); let seenIn = '';
const fit = () => { const back = WandWandel.flat(); snug(); cut(); back(); };      // lines on their way would count as further down
function snug() {
if ('typing' in body.dataset || !geo.mh) return;
const it = !('mnPage' in body.dataset) || 'mnFull' in body.dataset || (moreOpen() && !tabs.hidden) || !(M.SNUG.test(B.at()) || LOW()) || (WandCard._own && thing === 'bild') ? null : moreOpen() ? box : /^(bild|moebel) /.test(B.at()) || (B.level() === 'page' && !B.own() && !WandRoomPage.live()) ? $('.app-body > .panel-right') : B.level() === 'page' && !B.own() ? $('#room-page .rp-pane[data-on] > .rp-scroll') : $('#blatt > :is(.bl-own, .bl-panes):not([hidden])');
const most = /^own ort Wände/.test(B.at()) ? (WandRoomPage.fromAbove() ? geo.up : Math.max(geo.mh, Math.min(geo.mv, 298))) : !WandRoomPage.front && /^messen (zeilen|decke|einheit)/.test(B.at()) ? geo.up : /^own (plus|bild) Museum/.test(B.at()) ? Math.max(geo.mh, Math.min(geo.mv, 386)) : geo.mh;      // rooms and letters are seen without scrolling, however high the wall behind is; over the room from above, and in "Mehr" opened there, the page has one height for all walls; the museum shows its three rows of topics and a row of works under them, on a low phone the page then lies over the foot of the wall
let h = most;
if (it) {
root.style.setProperty('--mh', '120px');
let inner = 0;                                                            // what a list inside it still hides ("Zu klären" has one of its own over its foot)
for (const l of it.querySelectorAll('.warn-list, #inspector-empty-zone')) inner += l.scrollHeight - l.clientHeight;
h = Math.min(most, Math.max(150, 48 + ('mnBare' in body.dataset ? 0 : 62) + it.scrollHeight + inner + (it.previousElementSibling && it.closest('#room-page') ? it.previousElementSibling.offsetHeight : 0)));
}
if (root.style.getPropertyValue('--mh') !== `${h}px`) root.style.setProperty('--mh', `${h}px`);
const key = it ? B.at() : '';
if (key !== seenIn) { seenIn = key; grown.disconnect(); if (it) for (const c of it.querySelectorAll(':scope > *, :scope > * > *, .bi')) grown.observe(c); }
}
const isFull = () => !!byId('blatt') && (byId('blatt').hasAttribute('data-tall') || WandHome._big);
const SCROLLS = '#blatt .bl-own, .mn-box, #home-sheet .home-sheet-body, .app-body > .panel, .app-body > .panel > .panel-content, #room-page, #room-page .rp-scroll, #home-list, #home-list .hl-body, #inspector-empty-zone';
let late = 0;
const ends = () => { if (!late) late = requestAnimationFrame(() => { late = 0; const back = WandWandel.flat(); flag(body, 'mnEnds', 'mnPage' in body.dataset && [...document.querySelectorAll(SCROLLS)].some(e => e.checkVisibility() && /auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight - e.scrollTop - e.clientHeight > 6)); back(); }); };
let cutFor = '';
function cut() {
if (!('mnPage' in body.dataset) || 'typing' in body.dataset) return;
const e = [...document.querySelectorAll(SCROLLS)].find(q => q.checkVisibility() && /auto|scroll/.test(getComputedStyle(q).overflowY) && q.scrollHeight - q.clientHeight > 6), key = [laid, B.at(), at, e && e.scrollHeight, e && e.clientHeight].join();
if (key === cutFor || (e && e.scrollTop > 0)) return;
const air = n => { if ((root.style.getPropertyValue('--air') || '0px') !== `${n}px`) root.style.setProperty('--air', `${n}px`); };      // written only when it is another: a value of the whole page is reckoned through everything on it
air(0);
if (e && e.scrollHeight - e.clientHeight > 6 && (innerHeight < 640 || innerWidth > innerHeight)) {
const lines = [...e.querySelectorAll('button, select, .bi-row, .hf-row, .hc-step, .dg-line, .way, .pl-row, .hc-line, .hc-look-sum > b')].filter(q => q.checkVisibility() && (q.offsetHeight >= 36 || q.localName === 'b') && q.offsetHeight < 110);
const good = () => { const edge = e.getBoundingClientRect().top + e.clientTop + e.clientHeight; return lines.some(q => { const r = q.getBoundingClientRect(), part = (edge - r.top) / r.height; return part > 0.58 && part < (r.height > 48 && q.localName === 'button' ? 0.86 : 0.8); }); };
let n = 0;
while (n <= 14 && !good()) air(++n);
if (n > 14) air(0);
}
cutFor = [laid, B.at(), at, e && e.scrollHeight, e && e.clientHeight].join();
}
addEventListener('scroll', ends, { capture: true, passive: true });
M.ends = ends;
let lately = null, dead = 0;
nav.addEventListener('click', e => {
const b = e.target.closest('button');
if (!b) return;
if (b.parentElement === say) { say._act(); return; }
const t = performance.now(), word = b.dataset.mn;
const p = all(thing).find(q => q[0] === word), turns = p && p[3] && p[3].at && lately && lately[2] === thing;      // a page on its way turns round at once, as in the draft; it takes nothing and gives nothing
if (e.detail && (t < dead || (!turns && lately && lately[0] === word && t - lately[1] < WandFull.TURN_MS))) return;      // the second half of a double tap does nothing twice and does not take the next thing
lately = [word, t, thing];
if (p) press(p, e.detail > 0);
});
function press([word, , target, o = {}], finger) {
const was = thing;
if (o.at) {
if (M.now() === word) { B.close(); return; }
if (window.WandList && WandList.on()) WandHome.act('figures');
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
off = word === 'Loslegen';
try { B.go(target); } finally { off = false; }
B.sync();
}
M.focus = () => { const b = came && came.thing === thing && [...nav.querySelectorAll('[data-mn]')].find(q => q.dataset.mn === came.word && !q.disabled); (b && b.checkVisibility() ? b : rows.one.querySelector('button:enabled') || $('#home-steps [aria-current]'))?.focus({ preventScroll: true }); };
const heads = () => [...byId('blatt-kopf').querySelectorAll('button')].filter(q => !q.disabled && q.checkVisibility({ visibilityProperty: true }));
byId('blatt-kopf').addEventListener('keydown', e => {
const above = B.level() === 'page' && !B.own() && WandRoomPage.fromAbove();
if (e.key !== 'Tab' || e.shiftKey || !M.on() || !(above ? heads().pop() === e.target : e.target.closest('.bl-sign'))) return;
const on = [...document.querySelectorAll('.app-body > .panel-right, #room-page, #home-sheet .home-sheet-body')].filter(q => q.checkVisibility()).flatMap(q => [...q.querySelectorAll('button, input, select, a[href], [tabindex="0"]')]).find(q => !q.disabled && q.tabIndex >= 0 && q.checkVisibility({ visibilityProperty: true }) && q.offsetHeight > 1);
if (on) { e.preventDefault(); on.focus(); }
});
const walk = (from, to) => from?.addEventListener('keydown', e => {
if (e.key !== 'Tab' || e.shiftKey || !M.on() || B.level() !== 'page' || B.own() || !WandRoomPage.fromAbove()) return;
const on = to(e.target);
if (on) { e.preventDefault(); on.focus({ preventScroll: true }); }
});
walk(byId('btn-ort'), () => document.querySelector('#room-above [tabindex="0"]'));
walk(nav, t => t === [...nav.querySelectorAll('button')].filter(q => !q.disabled && q.checkVisibility()).pop() && heads()[0]);
const WORDS = { wand: { Masse: 'Abstände' }, messen: { Einbauen: 'Dazu' }, moebel: { Farbe: 'Aussehen' }, einbau: { Farbe: 'Aussehen', Masse: 'Grösse' }, bild: { Tauschen: 'Foto', Rahmen: 'Aussehen' } };
M.sel = function (kind, word) {
if (!M.on()) return '';
const w = (WORDS[kind] || {})[word] || word;
if (kind === 'einbau' && WandRoomPage.live() && !WandRoomPage.thing()) kind = stairs() ? 'treppe' : WandRoomPage.railOn() ? 'schiene' : kind;
if (all(kind).some(p => p[0] === w)) { if (B.level()) B.close(); return `#mn [data-mn="${w}"]`; }
const made = tabsOf(kind).find(t => t[2].sel && t[2].sel(w));
if (made && M.more(kind, made[0])) return made[2].sel(w);
const tab = tabsOf(kind).find(t => Array.isArray(t[2]) && t[2].some(r => r[1] === w || (r[4] && r[4].was === w))), r = tab && tab[2].find(q => q[1] === w || (q[4] && q[4].was === w));
if (!tab || !M.more(kind, tab[0])) return '';
return `#mn-box [data-mn-row="${tag(r)}"]`;
};
const edge = n => parseFloat(getComputedStyle(root).getPropertyValue(`--edge-${n}`)) || 0;
const geo = M.geo = {};
function measure() {
const W = innerWidth, H = innerHeight, quer = W > H && W >= 560, head = Math.round(header.getBoundingClientRect().bottom) || 52, foot = Math.max(quer ? 12 : 14, edge('b'));
const mw = quer ? Math.round(Math.min(380, Math.max(W < 640 ? 270 : 316, W * 0.27))) : Math.min(W - 24, 420), mx = quer ? W - mw - 14 - edge('r') : Math.round((W - mw) / 2);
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
const over = sheet ? [...document.querySelectorAll(PAGES + ', #home-ask, #home-ready, #blatt-stapel')].filter(e => e.checkVisibility() && !('leaving' in e.dataset) && !e.closest('[aria-hidden="true"]')).map(e => { const r = e.getBoundingClientRect(); return { left: r.left, top: r.top - WandWandel.off(e), height: r.height }; }).filter(r => r.height > 4) : [];      // where a page stands in the end, not where it is seen on its way
if (geo.quer) return { top, bottom: 14, left: 14, right: Math.round(w.right - Math.min(geo.mx, ...over.map(r => r.left))) + 14 };
return { top, bottom: Math.round(w.bottom - Math.min(bar ? bar.top : w.bottom, ...over.map(r => r.top))) + 14, left: 14, right: 14 };
};
const PAGES = '#blatt, #home-sheet, .app-body > .panel, #room-page, #home-list';
let laid = '';
function layout() {
measure();
const { H, quer, head, foot, mw, mx } = geo, v = M.fit({ x: 0, y: 0, width: state.wall.width, height: state.wall.height }), low = byId('svg-wrapper').getBoundingClientRect().top + v.panY + state.wall.height * v.pxPerCm;
const mv = quer ? H - head - foot - 8 : H - head - foot - 10, mh = quer ? mv : Math.min(mv, Math.max(236, Math.round(H - low - foot - 14)));
const usual = M.fit({ x: 0, y: 0, width: 430, height: 242 });                 // the wall of the first start
Object.assign(geo, { mh, mv, low, up: quer ? mv : Math.min(mv, Math.max(298, Math.round(H - byId('svg-wrapper').getBoundingClientRect().top - usual.panY - 242 * usual.pxPerCm - foot - 14))) });
const key = [quer, mx, mw, foot, mh, mv].join();
if (key === laid) return;
laid = key;
root.dataset.handy = quer ? 'quer' : 'hoch';
for (const [n, x] of [['--mx', mx], ['--mw', mw], ['--mb', foot], ['--mh', mh], ['--mv', mv]]) root.style.setProperty(n, `${x}px`);
}
const SIGN = { room: ['tape', 'ruler'], design: ['bilderwand', 'motif'], hang: ['hammer', 'drill-card'] };
let seated = null;
function seat() {
const on = M.on();
if (seated === on) return;
seated = on;
for (const b of steps.querySelectorAll('button')) { const [a, c] = SIGN[b.dataset.home.slice(5)]; b.querySelector('svg').outerHTML = ic(on ? a : c, on ? 21 : 24); b.title = on ? b.textContent.trim() : ''; if (!on) b.removeAttribute('title'); }
const word = on ? 'Fertig' : 'Schliessen';
for (const b of document.querySelectorAll('#btn-blatt-close, #blatt-kopf > .bl-sign')) { b.setAttribute('aria-label', word); b.title = word; }
if (on) { header.prepend(steps); acts.after(place); dock.prepend(nav); plus.hidden = true; }
else {
delete root.dataset.handy; laid = '';
for (const n of ['--mx', '--mw', '--mb', '--mh', '--mv', '--air']) root.style.removeProperty(n);
for (const n of ['mn', 'mnPage', 'mnFull', 'mnEnds']) delete body.dataset[n];
dock.prepend(steps); plus.hidden = false; nav.remove(); header.querySelector('.header-left').querySelector('h1').after(place);
if (moreOpen()) B.drop(true);
}
if (window.WandBild && WandBild.seat) WandBild.seat();
}
addEventListener('resize', () => { if (!M.on()) { B.sync(); return; } layout(); B.sync(); });
matchMedia(B.PC).addEventListener('change', () => B.sync());
document.addEventListener('blatt', () => requestAnimationFrame(ends));
B.sync();
requestAnimationFrame(() => { if (M.on() && state.view.userAdjusted === false) fitView(); });
})();
