window.WandFindRows = window.WandFindRows || [];
(function () {
const $ = q => document.querySelector(q), byId = id => document.getElementById(id);
const len = cm => WandUnits.screenLength(cm), one = q => () => $(q);
const sleep = ms => new Promise(done => setTimeout(done, ms)), frame = () => new Promise(done => { requestAnimationFrame(done); setTimeout(done, 60); });      // a page in the background draws no frames
const calmly = (fn, or) => { try { const v = fn(); return v === undefined ? or : v; } catch { return or; } };
const chosen = () => { const ids = state.selectedFrameIds; return (ids && ids.size && (getFrame(state.selectedFrameId) || getFrame([...ids][0]))) || null; };
const target = (ok, best) => { const f = chosen(); if (f) return ok(f) ? f : null; return (best && state.frames.find(q => ok(q) && best(q))) || state.frames.find(q => ok(q) && !q.locked) || state.frames.find(ok) || null; };
async function clear() {
if (window.WandHangMode && WandHangMode.on()) WandHangMode.close();
if (window.WandRoomPage && WandRoomPage.on && !WandRoomPage.leave()) return false;
if (byId('wand-ask')) byId('wand-ask')._answer('cancel');
for (const d of document.querySelectorAll('dialog[open]')) d.close();
for (let n = 0, ov = WandDialogs.top(); ov && n < 9; ov = WandDialogs.top(), n++) WandDialogs.close(ov);
if (WandImagePool.closeQuickLook && byId('wand-quicklook-overlay')) WandImagePool.closeQuickLook();
closeContextMenu(); closeFloatingMenus(); closeInlineEdit();
if (window.WandPopover) WandPopover.close();
if (byId('home-level')) WandLevel.close();
if (byId('home-ready')) WandReady.close();
if (window.WandTour && WandTour.running()) WandTour.stop();
if (window.WandSelect && WandSelect.on) WandSelect.stop();
if (window.Wand3D && Wand3D.wanted()) await Wand3D.setViewMode('2d');
if (WandHome._sheet && !WandHome._atRest) WandHome.tool(null, true);
WandImagePool._toastDismiss();                             // it lies where the sheet opens
return !WandDialogs.top();
}
function choose(f) {
if (WandCard.frame() !== f || getEditMode() === 'zones') selectFrame(f.id);
WandCard.closeOwn(false, true);                            // half typed there: not taken over, a search saves nothing
}
const inner = e => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, r }; };
const free = e => { const { x, y, r } = inner(e), top = document.elementFromPoint(x, y); return !!top && r.top >= 0 && r.bottom <= innerHeight && (e === top || e.contains(top) || top.contains(e)); };
async function seen(at, wall) {
let was = '', e = null, still = 0, tries = wall ? 0 : 2;
for (let n = 0; n < 60 && still < 4; n++) {
e = at();
if (!e) { was = ''; still = 0; if (n > 25) return null; await sleep(20); continue; }
const { r } = inner(e), now = [r.left, r.top, r.width].map(Math.round).join();
still = now === was ? still + 1 : 0; was = now;
if (still === 2 && tries && !free(e)) { e.scrollIntoView({ block: 'center', inline: 'nearest' }); tries--; still = 0; }
await frame(); await sleep(16);
}
return e && e.checkVisibility({ visibilityProperty: true }) ? e : null;
}
const row = (key, also, ids, o) => {
const ok = f => calmly(() => !o.ok || !!o.ok(f), false), best = o.best && (f => calmly(() => !!o.best(f), false));
WandFindRows.push({
key, name: key.slice(key.indexOf(':') + 1), also, ids: ids.split(' '), needs: 'picture',
...(o.act ? { act: true } : {}),
value: () => calmly(() => { const f = chosen(); return !f || state.selectedFrameIds.size > 1 || !o.say || !ok(f) ? null : o.say(f) || null; }, null),
when: () => calmly(() => !o.none && (!o.when || !!o.when()) && !!target(ok, best), false),
async go() {
const id = !o.none && (!o.when || calmly(o.when, false)) && (target(ok, best) || {}).id;
if (!id || !await clear()) return null;
const f = getFrame(id);
if (!f) return null;
choose(f);
if (o.open) { if (await o.open(f) === false) return null; } else { const e = o.at(f); if (e) WandCard.reveal(e); }
return seen(() => o.at(getFrame(id)), o.wall);
},
});
};
const framed = f => !WandKind.bare(f), poster = f => WandKind.of(f) === 'poster', back = f => WandBack.has(f);
const colour = (list, hex) => (list.find(([c]) => c === String(hex).toLowerCase()) || [0, 'Eigene'])[1];
const rules = (f, types) => (state.constraints || []).filter(c => c.enabled !== false && types.includes(c.type) && WandRules.referencesAny(c, new Set([f.id])));
const GAPS = ['GAP_H', 'GAP_V'], holds = f => rules(f, ['CENTER_AT_FLOOR']).concat(rules(f, ['MIN_DIST_EDGE']).filter(c => c.edge === 'top'));
const spot = f => { const r = byId('svg-wrapper').getBoundingClientRect(), p = toSvg(f.x + f.width / 2, f.y + f.height / 2); return { x: r.left + p.x, y: r.top + p.y }; };
const hooks = f => (back(f) ? WandBack.read(f) : { pts: [], known: [] });
const beside = f => (WandRoomPage.on ? { other: (state.frames.find(q => q !== f && ((q.x < f.x + f.width && q.x + q.width > f.x) || (q.y < f.y + f.height && q.y + q.height > f.y))) || {}).id, cm: null } : WandFocus.around({ id: f.id, box: f, zone: false }).filter(q => q.other && q.cm != null).sort((a, b) => a.cm - b.cm)[0] || {});
const handy = () => !!window.WandMenue && WandMenue.on(), rest = word => () => $(WandMenue.sel('bild', word) || '#none');
const onPage = of => () => (handy() ? wallOnly() : !!WandCard.reveal(byId(of)));
const field = (id, word) => { const e = byId(id); return e && e.checkVisibility() ? e : rest(word)(); };
const wallOnly = () => { WandFull.settings(false); WandBack.want = false; WandBack.sync(); };
const menu = pair => f => {
wallOnly();
const p = spot(f), frames = [f, ...(pair ? [getFrame(pair(f))] : [])];
if (frames.length > 1) {
if (!frames[1]) return false;
state.selectedGroupId = null; state.selectedFrameId = f.id; state.selectedFrameIds = new Set(frames.map(q => q.id));
updateFrameList(); updateFrameEditor(); renderSelectionActionBar(); render();
}
const { header, items } = frames.length > 1 ? buildMultiFrameMenu(frames) : buildSingleFrameMenu(f);
openContextMenu(p.x, p.y, items, header);
return true;
};
const item = (...words) => () => [...document.querySelectorAll('.ctx-menu button:not(.disabled)')].find(b => words.some(w => b.textContent.startsWith(w))) || null;      // a second word: as the menu says it since job 59
const turned = f => {
WandCard.reveal(byId('hc-nail'));
const { pts } = hooks(f), kind = WandBack.kind(f);
if (pts.length && WandBack._at(f) == null && !['again', 'copy', 'outside', 'none'].includes(kind)) { WandBack._of = f.id; WandBack.sel = 0; WandCard.update(); }
};
const ask = () => $('#hc-nail .hc-tiles') || $('#hc-nail .nail-fix') || $('#hc-nail .nail-box :is(input, button)');
const hook = q => () => $(`#hc-nail ${q}`) || ($('#hc-nail .hb-f') ? null : ask());
const hooked = f => hooks(f).pts.length > 0;
const aside = f => { const { pts, wire } = hooks(f); return !wire && pts.length === 1 && Math.abs(pts[0].x - f.width / 2) >= 0.05; };      // the page offers "Spiegeln" for it, else "Noch einer"
const atThing = (thing, word) => ((window.WandSchnell && WandSchnell.sel ? WandSchnell.sel(thing, word) : '') || (window.WandMenue ? WandMenue.sel(thing, word) : ''));      // on a computer it stands in the menu at the thing
const small = (q, word) => ({ open: () => { wallOnly(); if (WandFull.far()) WandFull.glideTo(computeFitView()); WandFull.task(); }, at: () => $((word && atThing('bild', word)) || q), wall: true });
row('bild:Zoom', 'fokus gross zeigen heranholen', 'b78', { ...small('#ht-focus', 'Zoom'), say: () => (WandFocus.on ? 'An' : null) });
row('bild:Umbenennen', 'name titel', 'b29', { open: wallOnly, at: () => $((window.WandMenue && WandMenue.sel('bild', 'Umbenennen')) || '#hc-name'), say: f => WandChecks.title(f) });
row('bild:Kopie', 'duplizieren verdoppeln', 'b61', { ...small('#hc-copy', 'Kopie'), act: true });
row('bild:Sperren', 'fest schloss', 'b54 b42', { ...small('#blatt [data-tile="bild:6"]', 'Sperren'), act: true, say: f => (f.locked ? 'Gesperrt' : 'Frei') });
row('bild:Verschieben', 'bewegen', 'b24 b23 b58', { open: small('').open, at: f => $(`#wall-svg [data-frame-id="${CSS.escape(f.id)}"]`), wall: true });
row('bild:Löschen', 'entfernen weg', 'b62', { ...small('#hc-delete', 'Löschen'), act: true });
row('bild/tauschen:Deine Bilder', 'ersetzen wechseln foto', 'b25 b27', {
when: () => (state.imageAssets || []).length > 0, best: f => !frameHasImage(f), say: f => _hcPicture(f).text,
open: f => { if (frameHasImage(f)) WandCard.fromPool(); else WandCard.reveal(byId('hc-pool')); },
at: f => (frameHasImage(f) ? $('#home-sheet #hs-pool .image-asset-card') : byId('hc-pool')),
});
row('bild/tauschen:Museum', 'kunst werk', 'b26', { open: () => { WandCard.reveal(byId('hc-museum')); }, at: one('#hc-museum') });
row('bild/tauschen:Neues Foto', 'hochladen eigenes', 'b27', { at: one('#hc-own'), act: true });
row('bild/tauschen:Ausschnitt', 'zuschneiden beschneiden crop', 'b40', { ok: frameHasImage, open: () => WandCrop.open(), at: one('#blatt-ausschnitt .cr-view'), say: f => (f.crop ? 'Angepasst' : 'Mitte') });
row('bild/tauschen:Herausnehmen', 'leerer rahmen', 'b28', { ok: frameHasImage, act: true, at: one('#hc-out') });
row('bild/rahmen:Farbe', 'rahmenfarbe leiste holz', 'b30 b31', { ok: framed, at: one('#hc-colors'), say: f => colour(WandCard.COLORS, WandCard.moulding(f) || '#26262a') });
row('bild/rahmen:Breite der Leiste', 'dick schmal rahmenbreite', 'b32', { ok: framed, at: one('#hc-look [role="group"][aria-label="Breite der Leiste"]'), say: f => len(WandCard.look(f).bar) });
row('bild/rahmen:Passepartout', 'karton', 'b33 b31', { ok: framed, at: one('#hc-mat-colors'), say: f => (WandCard.look(f).mat > 0 ? colour(WandCard.MAT_COLORS, f.matHex ? WandCard.mat(f) : WandCard.MAT_COLORS[0][0]) : 'Ohne') });
row('bild/rahmen:Breite des Passepartouts', 'karton rand', 'b33', { ok: framed, at: one('#hc-look [role="group"][aria-label="Breite des Passepartouts"]'), say: f => (WandCard.look(f).mat > 0 ? len(WandCard.look(f).mat) : 'Ohne') });
row('bild/rahmen:Art', 'ohne rahmen', 'b37', { at: one('#hc-kind'), say: f => WandKind.WORD[WandKind.of(f)] });
row('bild/rahmen:Form', 'oval kreis', 'b37', { ok: framed, at: one('#hc-pane-rahmen button[data-look="round"][aria-pressed="true"]'), say: f => (WandCard.look(f).round ? 'Rund' : 'Eckig') });
row('bild/rahmen:Für alle Bilder', 'überall gleich übernehmen', 'b39', { ok: framed, when: () => state.frames.length > 1, at: one('#hc-all'), act: true });
row('bild/groesse:Übliche Grössen', 'format standard', 'b34', {
best: f => !WandHang.assumed(f), at: () => { const q = byId('hc-formats'); return !byId('hc-size').childElementCount || WandFull.sideways() ? q : byId('hc-width'); },      // upright the question about the size stands in their place
say: f => { const p = WandCard.picture(f); return WandUnits.formatDimensions(p.width, p.height); },
});
row('bild/groesse:Breite', 'bildbreite', 'b34 b35 b36', { at: one('#hc-width'), say: f => len(f.width) });
row('bild/groesse:Höhe', 'bildhöhe', 'b34 b35 b36', { at: one('#hc-height'), say: f => len(f.height) });
row('bild/groesse:Hoch oder quer', 'drehen querformat hochformat', 'b38 b42', { ok: f => f.width !== f.height, at: () => $('.bi [data-bi-turn][aria-pressed="false"]'), act: true, say: f => (f.width > f.height ? 'Quer' : 'Hoch') });
row('bild/groesse:Rahmentyp', 'ikea typ', 'b41', { open: onPage('hc-width'), at: () => (handy() ? field('bi-type', 'Rahmentyp') : $('.bi [data-bi-type][aria-pressed="true"]')), say: f => (f.frameTypeId && (getFrameType(f.frameTypeId) || {}).name) || 'Keiner' });
row('bild/groesse:Grösse stimmt', 'gemessen bestätigen', 'w40', { ok: f => WandHang.assumed(f), at: one('#hc-size [data-size="one"]'), act: true, say: () => 'Angenommen' });
for (const [name, id, also] of [['Von links', 'hc-left', 'abstand wand'], ['Bis zum Boden', 'hc-bottom', 'höhe'], ['Bis zur Decke', 'hc-top', 'abstand decke'], ['Von rechts', 'hc-right', 'abstand wand']])
row(`bild/lage:${name}`, also, 'b48 b49', { at: () => byId(id), say: f => { const v = WandCard.FIELDS[id].get(f); return v < 0 ? null : len(v); } });      // below 0: it reaches into the slope, and the warning says that
let stood = '';
const gapAt = f => {
const find = () => { const n = beside(f), all = [...document.querySelectorAll('#wall-svg .gap-label-click')].filter(g => [g.dataset.gapA, g.dataset.gapB].includes(f.id)); return all.find(g => [g.dataset.gapA, g.dataset.gapB].includes(n.other)) || all[0] || null; };
const g = find(), v = state.view, now = JSON.stringify(v), rests = now === stood;
stood = now;
if (!g || !rests || WandHome.calm()) return g;
const r = g.getBoundingClientRect(), w = byId('svg-wrapper').getBoundingClientRect(), i = WandFocus.insets(), off = (a, b, lo, hi) => (b > hi ? hi - b : a < lo ? lo - a : 0);
const dx = off(r.left, r.right, w.left + i.left + 8, w.right - i.right - 8), dy = off(r.top, r.bottom, w.top + i.top + 8, w.bottom - i.bottom - 8);
if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return g;
v.panX += dx; v.panY += dy; render();
return find();
};
row('bild/lage:Abstand zum Nachbarn', 'abstand messen lücke', 'b84 b56', {
ok: f => !!beside(f).other, say: f => len(beside(f).cm), wall: true,
open: () => { wallOnly(); if (!WandFocus.on) WandFocus.start(); },
at: gapAt,
});
const partner = f => { const n = beside(f); return n.other && canCreateDistanceRule([f, getFrame(n.other)]).ok ? n.other : null; };
const tie = c => c && $(`:is(#hc-ties, #bi-hold) [data-tie="rule"][data-tie-id="${CSS.escape(c.id)}"]`);
const kept = (of, begin, ...words) => ({
act: true,
open: f => { const b = tie(of(f)[0]); if (!b) return begin(f); WandCard.reveal(b); return true; },
at: f => ($('.ctx-menu') ? item(...words)() : tie(of(f)[0])),
});
const ruled = (q, o) => ({ ...o, open: () => !!WandCard.reveal(byId('hc-left')), at: () => $(`#bi-hold ${q}`) });
const gaps = f => rules(f, GAPS);
row('bild/lage:Abstand halten', 'fixieren fest binden', 'b56', { ...ruled('[data-bi-gap]', kept(gaps, menu(partner), 'Abstand halten', 'Abstand fixieren')), ok: f => gaps(f).length > 0 || !!partner(f), say: f => (gaps(f).length ? 'Ein' : 'Aus') });
row('bild/lage:Höhe halten', 'regel fix deckenabstand', 'b57 b50', { ...ruled('[data-bi-hold="eye"]', kept(holds, menu(), 'Auf Augenhöhe halten', 'Mitte auf Augenhöhe halten')), say: f => { const c = holds(f)[0]; return !c ? 'Frei' : c.type === 'CENTER_AT_FLOOR' ? 'Augenhöhe' : 'Decke'; } });
row('bild/lage:Auf Augenhöhe', 'bildmitte 150', 'b50', { at: one('#hc-eye'), act: true, say: () => len(WandCentreLine.get(state)) });
row('bild/lage:Auf Wandmitte', 'zentrieren mitte', 'b51', { at: one('#hc-middle'), act: true });
row('bild/lage:Gleich weit zur Ecke', 'abstand über eck eckabstand', 'neu', { ok: f => WandEcke.at(f).some(c => !c.same), at: one('#hc-corner [data-ec-ask]'), act: true });
row('bild/lage:Andere Wand', 'umziehen', 'b52', { ok: f => !!(WandCard.acrossTo(f, 'left') || WandCard.acrossTo(f, 'right')), at: one('#hc-across button'), act: true, say: () => { const w = WandWalls.active(state); return w ? WandHome.wallName(w) : null; } });
row('bild/lage:Auf die Bilderleiste', 'leiste stellen', 'b63', { when: () => WandLedge.list(state).length > 0, ok: f => !WandLedge.under(f), at: one('#hc-stand'), act: true });
const high = f => WandShape.over(f, WandMounting.asMeasured(state).wall).cm > 0 && !WandExport.hangs(f, state), low = f => !!window.WandStairs && WandStairs.on() && !WandExport.hangs(f, state) && !!getFrameStaircaseViolation(f);
row('bild/lage:Unter die Schräge', 'dachschräge treppe zurück', 'b64', { ok: f => high(f) || low(f), open: () => { WandFull.settings(true); }, at: one('#hc-stairs :is([data-slope-under], [data-stairs-up])'), act: true });
row('bild/lage:Regeln lösen', 'bindung auflösen', 'b55', { ok: f => WandCard._ties(f).length > 1, at: () => $(':is(#hc-ties, #bi-hold) [data-tie]:not([data-tie="lock"])'), open: () => { WandCard.reveal(byId('hc-ties')); WandCard.showSub('lage', 'fest'); }, act: true, say: f => String(WandCard._ties(f).length - 1) });
WandFindRows.push({
key: 'bild/regeln:Welche Regel gilt', name: 'Welche Regel gilt', also: 'widerspruch passt nicht zusammen', ids: ['b55', 'b57'], needs: null, act: true,
value: () => calmly(() => { const n = WandConflicts.current(state).length; return n ? `${n} Regeln` : null; }, null),
when: () => calmly(() => WandConflicts.current(state).length > 0, false),
async go() {
if (!WandConflicts.current(state).length || !await clear()) return null;
openConflictDialog();
return seen(() => $('#blatt [data-rule]') || $('#conflict-options [data-conflict-option]'));
},
});
const b = (name, also, ids, o) => row(`bild/rueckseite:${name}`, also, ids, { ok: back, best: hooked, open: turned, ...o });
const KIND = { none: 'Nichts', wire: 'Draht' };
b('Aufhänger', 'haken öse', 'b43', {
ok: f => back(f) || poster(f), best: null, at: () => $('#hc-nail .hc-tiles') || $('#hc-nail .nail-fix') || $('#hc-nail :is([data-back="again"], [data-back="delete"])') || ask(),
say: f => { if (!back(f)) return WandHardware.above(f) ? 'Posterleiste' : 'Geklebt'; const how = WandBack.chosen(f), n = hooks(f).pts.length; return !how ? 'Offen' : KIND[how] || (n === 1 ? 'Einer' : n === 2 ? 'Zwei' : String(n)); },
});
const figure = (axis, get) => f => { const { pts, known } = hooks(f), i = Math.max(0, WandBack._of === f.id && WandBack.sel != null ? WandBack.sel : 0); return !pts[i] ? null : known[i][axis] ? get(f, pts[i]) : 'Noch messen'; };
b('Von oben', 'aufhänger messen ab oberkante', 'b44', { at: hook('#hb-y'), say: figure('y', (f, p) => len(p.y)) });
b('Von der linken Kante', 'aufhänger messen ab linker kante', 'b44', { ok: f => back(f) && !hooks(f).wire, at: hook('#hb-x'), say: figure('x', (f, p) => (Math.abs(p.x - f.width / 2) < 0.05 ? 'Mitte' : len(WandBack.seen(f, p.x)))) });
b('In die Mitte', 'aufhänger zentrieren', 'b44', { ok: f => back(f) && !hooks(f).wire, at: hook('[data-back="middle"]'), act: true });
b('Spiegeln', 'aufhänger andere seite', 'b44', { ok: f => back(f) && (!hooked(f) || aside(f)), best: aside, at: hook('[data-back="mirror"]'), act: true });
b('Noch ein Aufhänger', 'dazu', 'b44', { ok: f => back(f) && !hooks(f).wire && !aside(f), at: hook('[data-back="add"]'), act: true });
b('Tiefe', 'dicke wie dick', 'b47', { ok: f => !poster(f), best: null, open: onPage('hc-hang'), at: () => field('bi-depth', 'Tiefe'), say: f => len(WandKind.depth(f)) });
b('Gewicht', 'schwer kilo', 'b42 h51', { ok: null, best: null, open: onPage('hc-hang'), at: () => field('bi-weight', 'Gewicht'), say: f => (f.weightKg != null ? `${f.weightKg} kg` : null) });
b('Für andere Bilder', 'aufhänger übernehmen gleich', 'b46 b39', { ok: f => !poster(f), when: () => state.frames.length > 1, open: () => { if (handy()) wallOnly(); else WandCard.reveal(byId('hc-nail')); }, at: () => (handy() ? [$('#mn-box [data-mn-row^="Aufhänger"]')].find(e => e && e.checkVisibility()) || rest('Aufhänger für andere')() || rest('Tiefe für andere')() : $('#hc-pane-haengen [data-back="others"]')) });
b('Nagel an der Wand', 'nagel von links ab boden bohrpunkt', 'b43', { ok: null, best: null, open: onPage('hc-hang'), at: () => (handy() ? rest('Loch')() || rest('Nagel')() : $('#hc-pane-haengen .is-nail')) });
b('Verbundene auswählen', 'abstand verbund', 'b51', { ok: f => frameHasDistanceRule(f.id), best: null, open: onPage('hc-left'), at: () => (handy() ? rest('Verbundene auswählen')() : $('#hc-pane-lage [data-bi-tied]')) });
b('Nächstes Bild', 'weiter', 'b45', { when: () => state.frames.length > 1, best: null, open: () => { WandCard.reveal(byId('hc-nail')); }, at: () => $('#hc-nail [data-back="next"]') || $('.hb-view:not([data-gone]) .hb-name'), wall: true });
b('Bohrdaten kopieren', 'zwischenablage', 'b58', { ok: null, best: null, act: true, open: menu(), at: item('Masse kopieren', 'Bohrdaten kopieren') });
})();
(function () {
const q = s => document.querySelector(s), wait = ms => new Promise(r => setTimeout(r, ms));
const len = cm => (Number.isFinite(cm) ? WandUnits.screenLength(cm) : null);
const wide = () => WandFull.wide(), handy = () => !!window.WandMenue && WandMenue.on();
async function clear() {
q('#wand-ask')?._answer('cancel');
for (const ov of WandDialogs.openOverlays().reverse()) WandDialogs.close(ov);
closeContextMenu(); closeFloatingMenus();
if (window.WandTour && WandTour.running()) WandTour.stop();
if (WandHangMode.on()) WandHangMode.close();
if (window.WandReady) WandReady.close();
if (window.Wand3D && Wand3D.wanted()) await Wand3D.setViewMode('2d');
return !(window.Wand3D && Wand3D.active);
}
async function toWall() {
if (!await clear()) return false;
if (WandRoomPage.on && !WandRoomPage.leave()) return false;                // a typed size that can not be: the room says why
if (WandFocus.on) WandFocus.stop();
if (WandHome._figures && matchMedia('(max-width: 760px)').matches) { const held = [...state.selectedFrameIds]; WandHome.act('figures'); choose(held); }      // on a phone the list of figures lies over the wall, and closing it lets go of the choice
if (WandHome._settings) { WandHome._settings = null; WandHome.update(); }
if (WandHome._sheet && !WandHome._atRest) WandHome.tool(null, true);
return true;
}
function bring(el) {
for (let e = el.parentElement; e && e !== document.body; e = e.parentElement) {
if (e.scrollHeight <= e.clientHeight + 1 || !/auto|scroll/.test(getComputedStyle(e).overflowY)) continue;
const a = el.getBoundingClientRect(), b = e.getBoundingClientRect();
if (a.top < b.top + 56 || a.bottom > b.bottom - 16) e.scrollTop += (a.top + a.bottom) / 2 - (b.top + b.bottom) / 2;
}
}
async function shown(sel) {
const get = typeof sel === 'function' ? sel : () => q(sel);
let was = '', same = 0;
for (let i = 0; i < 40; i++) {
const el = get();
if (el && el.checkVisibility({ visibilityProperty: true })) {
const fold = el.closest('.inspector-section')?.querySelector('.inspector-section-toggle[aria-expanded="false"]');
if (fold) fold.click();
bring(el);
const r = el.getBoundingClientRect(), now = [r.x, r.y, r.width, r.height].map(Math.round).join();
same = now === was ? same + 1 : 0; was = now;
if (same >= 3) return el;
} else same = 0;
await wait(25);
}
const el = get();
return el && el.checkVisibility({ visibilityProperty: true }) ? el : null;
}
const chosen = () => (getEditMode() === 'zones' ? [] : getSelectedFrames());
const weight = f => 2 * !!f.locked + rules().some(c => /^GAP_/.test(c.type) && about(c, [f.id]));
function some(min, max = Infinity, ok = () => true) {
const now = chosen().filter(ok), rest = state.frames.filter(f => ok(f) && !now.includes(f)).sort((a, b) => weight(a) - weight(b));
const list = now.length >= min ? now.slice(0, max) : [...now, ...rest].slice(0, min);
return list.length < min ? null : list.map(f => f.id);
}
function choose(ids) {
const now = chosen().map(f => f.id);
if (getEditMode() !== 'zones' && now.length === ids.length && ids.every(id => now.includes(id))) return;
selectFrame(ids[0] || null);
for (const id of ids.slice(1)) toggleFrameSelection(id);
}
async function ticked(ids, sel) {
if (!ids || !await toWall()) return null;
if (getEditMode() === 'zones') setEditMode('frames');
if (!WandSelect.on) WandSelect.start();
_wsSet(ids);
if (!q('#home-select-align').hidden) WandSelect._closeAlign();
return shown(typeof sel === 'function' ? sel() : sel);
}
const tile = (thing, word) => (window.WandSchnell && WandSchnell.sel && WandSchnell.sel(thing, word)) || (window.WandMenue && WandMenue.sel(thing, word)) || `#blatt [data-tile="${thing}:${WandBlatt.TILES[thing].findIndex(t => t[0] === word)}"]`;
async function tiles(ids, word, page, sel) {      // a word on a page: one of its tiles
if (!ids || !await toWall()) return null;
if (WandSelect.on) WandSelect.stop();
choose(ids); WandBlatt.show('mehrere');
if (page) WandBlatt.go(`mehrere/${page}`);
return shown(sel || (page ? `#blatt [data-tile="mehrere/${page}:${WandBlatt.SUB[`mehrere/${page}`].findIndex(t => t[0] === word)}"]` : () => q(tile('mehrere', word))));
}
async function menu(ids, starts, before) {
if (!ids || !await toWall()) return null;
if (WandSelect.on) WandSelect.stop();
choose(ids);
if (before) before();
if (!wide()) WandFull.settings(false);
const fs = getSelectedFrames(), { header, items } = fs.length > 1 ? buildMultiFrameMenu(fs) : buildSingleFrameMenu(fs[0]);
openContextMenu(innerWidth / 2 - 110, innerHeight / 4, items, header);
const word = b => [...b.querySelectorAll(':scope > span')].map(s => s.textContent.trim());
return shown(() => [...document.querySelectorAll('.ctx-menu button')].find(b => word(b).some(starts)) || null);
}
async function tie(id, sel) {
if (!id || !await toWall()) return null;
if (WandSelect.on) WandSelect.stop();
if (getEditMode() === 'zones' || state.selectedFrameIds.size !== 1 || !state.selectedFrameIds.has(id)) selectFrameInsideGroup(id);
WandCard.showTab('lage'); WandCard.showSub('lage', 'fest');
if (window.WandBack) { WandBack.want = false; WandBack.sync(); }
WandFull.settings(true);
return shown(`:is(#hc-ties, #bi-hold) ${sel}`);
}
const rules = () => (state.constraints || []).filter(c => c.enabled !== false);
const about = (c, ids) => WandRules.referencesAny(c, new Set(ids));
const ofRule = c => state.frames.filter(f => about(c, [f.id]));
const gapOf = ids => rules().find(c => /^GAP_[HV]$/.test(c.type) && ids.includes(c.frameA) && ids.includes(c.frameB));
const pair = () => { const l = chosen(); return l.length === 2 ? l.map(f => f.id) : null; };
const group = () => { const l = chosen(), g = l.length ? getGroupForFrame(l[0].id) : null; return g && l.every(f => g.frameIds.includes(f.id)) ? g : null; };
const alone = f => !getGroupForFrame(f.id);
function fixable() {
const now = pair();
if (now) return now;
const l = state.frames.filter(f => !f.locked).slice(0, 12), first = chosen()[0];
for (const a of first ? [first] : l) for (const b of l) if (a !== b && canCreateDistanceRule([a, b]).ok) return [a.id, b.id];
return some(2, 2);
}
const zones = () => WandZones.list(state), loose = () => zones().filter(z => !WandZones.builtIn(z) && (!(window.WandBlatt && WandBlatt.asks) || z.id === state.ui.selectedZoneId));      // "Alles" (home-blatt.js) is about the chosen piece only
const held = () => (getEditMode() === 'zones' ? loose().find(z => z.id === state.ui.selectedZoneId) : null) || null;
const params = z => (z.furniture && WandFurniture.OPTIONS[z.furniture.model]) || [];
const piece = (ok = () => true) => { const h = held(); return h && ok(h) ? h : loose().find(ok) || null; };
const known = (h, all) => h || (all.length === 1 ? all[0] : null);
const its = (ok, say) => () => { const h = held(), z = known(h && ok(h) ? h : null, loose().filter(ok)); return z ? say(z) : null; };
async function furniture(z, tab, sel) {
if (!z || !await toWall()) return null;
if (WandSelect.on) WandSelect.stop();
selectZone(z.id);
const f = tab !== 'tiles' && window.WandDinge && WandDinge.on() && (typeof sel === 'function' ? 'colour' : (/data-f="([^"]+)"/.exec(sel) || [])[1]);
if (f) return shown(WandDinge.open(z, f));                               // its page there (home-dinge.js)
if (tab === 'tiles') { WandBlatt.show('moebel'); return shown(sel); }
const open = document.body.dataset.homeSettings === 'open' && (document.body.dataset.homeZoneTab || 'size') === tab;
if (tab && !open) WandFull.zoneTab(tab);
return shown(sel);
}
const own = f => `#inspector-empty-zone [data-f="${f}"]`;
const colourWord = (model, hex) => { const c = WandFurniture.palette(model).find(x => x.hex === hex); return c ? c.label : hex ? 'Eigene' : null; };
const any = () => true, isLedge = z => WandLedge.is(z), hasSeats = z => params(z).some(p => p[0] === 'seats');
const PARTS = ['doors', 'drawers', 'legHeightCm', 'cols'], partOf = z => (params(z).find(p => PARTS.includes(p[0])) || [])[0], hasParts = z => !!partOf(z);
const designs = z => (z.furniture && WandFurniture.DESIGNS[z.furniture.model]) || null;
const hasColour = z => !!z.furniture && WandFurniture.palette(z.furniture.model).length > 0;
const ikea = m => WandFurnitureUI.items().some(x => x.model === m);
const inRoom = () => WandRoomPage.thing(), built = () => zones().filter(z => WandZones.builtIn(z) && (!(window.WandBlatt && WandBlatt.asks) || !WandRoomPage.guest() || z === inRoom()));
const thing = (ok = any) => { const h = inRoom(); return h && ok(h) ? h : built().find(ok) || null; };
const room = (ok, say) => () => { const h = inRoom(), z = known(h && ok(h) ? h : null, built().filter(ok)); return z ? say(z) : null; };
async function build(z, part, sel, stairs) {
const up = stairs && WandStairs.on() && (WandRoomPage.stairsOn() || !z);      // the stairs are no zone: only when they are chosen, or nothing else is there
if ((!z && !up) || !await clear()) return null;
if (WandFocus.on) WandFocus.stop();
if (WandHome._settings) WandHome._settings = null;
if (!(WandRoomPage.guest() && (up ? WandRoomPage.stairsOn() : !!inRoom() && inRoom().id === z.id)) && (!WandRoomPage.on || WandRoomPage.tab !== 'ein')) WandRoomPage.enter('ein', up ? null : z.id);
if (up) { if (!WandRoomPage.stairsOn()) WandRoomPage.chooseStairs(); } else if (!inRoom() || inRoom().id !== z.id) selectZone(z.id);
if (WandRoomPage.own) WandRoomPage.showOwn(false);
if (!part) { WandBlatt.show('einbau'); return shown(sel); }              // its tiles
if (!up && window.WandDinge && WandDinge.on()) {                         // "Lage" is a page of its own, on phone and tablet the rest is under "Mehr"
const f = (/data-(?:built-(?:f|set)|dg-turn)="([^"]+)"/.exec(sel) || [])[1], more = WandDinge.openBuilt(f);
if (more) return shown(more);
if (['left', 'right', 'top', 'bottom', 'clearance', 'pictures'].includes(f)) part = 'lage';
if (part === 'farbe') sel = '.dg-tones [aria-pressed="true"]';
}
WandRoomPage.showPart(up ? stairs[0] : part);
return shown(up ? `#room-pane-ein ${stairs[1]}` : sel.startsWith('#') ? sel : `#room-pane-ein ${sel}`);
}
const fig = f => `[data-built-f="${f}"]`, on = f => `[data-built-set="${f}"][aria-pressed="true"]`;
const look = z => WandFurniture.openingOf(z), sides = z => WandZones.sides(z, state.wall);
const LANES = { vertical: 'Senkrecht', both: 'Auch quer', none: 'Keine hier' };
const deep = z => z.kind === 'niche' || !!z.furniture, niche = z => z.kind === 'niche', lane = z => !!WandZones.kindOf(z).cables && !WandZones.isFlue(z);
const lifted = z => z.kind !== 'door' || WandStairs.on() || Math.abs(sides(z).bottom) > 0.05;      // a door that stands on the floor has no height above it
const area = z => WandZones.isArea(z), flue = z => WandZones.isFlue(z);
const toned = z => !!zoneColourOf(z);
const row = (place, name, also, ids, needs, go, more = {}) => window.WandFindRows.push({
key: `${place}:${name}`, name, also, ids, needs,
value: () => { try { return (more.value && more.value()) || null; } catch { return null; } },
go, act: !!more.act, when: more.when || (needs === 'furniture' ? () => !!piece() : needs === 'opening' ? () => !!thing() : undefined) });
const two = () => state.frames.length > 1, three = () => state.frames.length > 2;
row('mehrere', 'Kopie', 'duplizieren', ['b59'], 'pictures', () => tiles(some(2), 'Kopie'), { act: true, when: two });
row('mehrere', 'Sperren', 'fest schloss', ['b59'], 'pictures', () => tiles(some(2), 'Sperren'),
{ act: true, when: two, value: () => { const l = chosen(); return l.length < 2 ? null : l.every(f => f.locked) ? 'Ein' : 'Aus'; } });
row('mehrere', 'Zoom', 'fokus gross zeigen', ['b59'], 'pictures', () => tiles(some(2), 'Zoom'), { act: true, when: two });
row('mehrere', 'Löschen', 'entfernen', ['b59'], 'pictures', () => tiles(some(2), 'Löschen'), { act: true, when: two });
row('mehrere/ausrichten', 'In der Höhe', 'linie bündig', ['b66', 'b71'], 'pictures', () => tiles(some(2), 'Oben', 'ausrichten'), { when: two });
row('mehrere/ausrichten', 'Seitlich', 'bündig', ['b66', 'b71'], 'pictures', () => tiles(some(2), 'Links', 'ausrichten'), { when: two });
row('mehrere/ausrichten', 'Auf Wandmitte', 'zentrieren', ['b59'], 'pictures', () => tiles(some(2), 'Wandmitte', 'ausrichten'), { when: two });
row('mehrere/verteilen', 'Gleiche Lücken', 'gleichmässig', ['b67', 'b71'], 'pictures', () => tiles(some(3), 'Quer', 'verteilen'), { when: three });      // the bar of "Auswählen" takes the direction by itself, here one says it
row('mehrere/verteilen', 'Gleich gross', 'angleichen', ['b67', 'b71'], 'pictures', () => handy() ? tiles(some(2), null, 'verteilen', '#blatt [data-bi-same]') : ticked(some(2), () => '[data-select="size"]'), { when: two });
row('mehrere/verteilen', 'Auf eine Treppe legen', 'stufen', ['b59'], 'pictures', () => (!isStaircaseWall() ? null : handy() ? tiles(some(2), 'Treppe') : tiles(some(2), 'Treppe', 'ausrichten')), { when: () => two() && isStaircaseWall() });
row('mehrere/abstand', 'Abstand halten', 'fixieren fest zwei', ['b56'], 'pictures', () => {
const ids = fixable(), g = ids && gapOf(ids);
return handy() || !g ? tiles(ids, null, 'abstand', '#blatt [data-bi-rule="gap"]') : tie(ids[0], `[data-tie-id="${CSS.escape(g.id)}"]`);      // fixed already: where it is loosened
}, { when: two, value: () => { const p = pair(), g = p && gapOf(p); return !p ? null : g ? len(g.value) : 'Aus'; } });
row('mehrere/abstand', 'Gleiche Abstände', 'regel', ['b57'], 'pictures', () => tiles(some(3), null, 'abstand', '#blatt [data-bi-rule="h"]'), { when: three, value: () => {
const l = chosen().map(f => f.id), r = rules().find(c => /^EQUAL_GAPS_/.test(c.type) && about(c, l));
return l.length < 3 ? null : !r ? 'Aus' : r.type.endsWith('H') ? 'Quer' : 'Hoch';
} });
row('mehrere/abstand', 'Symmetrisch', 'spiegeln mitte regel', ['b57'], 'pictures', () => (handy() ? tiles(some(2, 3), 'Symmetrisch') : tiles(some(2, 3), null, 'abstand', '#blatt [data-bi-rule="mirror"]')), { when: two, value: () => {
const l = chosen().map(f => f.id);
return l.length < 2 || l.length > 3 ? null : rules().some(c => c.type === 'SYMMETRIC_H' && l.includes(c.frameA) && l.includes(c.frameB)) ? 'Ein' : 'Aus';
} });
row('mehrere/abstand', 'Regeln lösen', 'auflösen', ['b55'], 'pictures', () => {
const l = chosen(), of = l.length === 1 && rules().some(c => about(c, [l[0].id])) ? l[0] : l.find(f => rules().some(c => about(c, [f.id]))) || rules().flatMap(ofRule)[0];
return of ? tie(of.id, '[data-tie="rule"]') : null;
}, { act: true, when: () => rules().some(c => ofRule(c).length), value: () => { const n = rules().filter(c => ofRule(c).length).length; return n ? (n === 1 ? '1 Regel' : `${n} Regeln`) : null; } });
row('mehrere/gruppe', 'Zusammen bewegen', 'gruppieren auflösen', ['b68', 'b69', 'b70'], 'pictures', () => {
const free = !group() && some(2, Infinity, alone), g = group() || (!free && state.groups[0]);
if (handy()) return free || g ? tiles(free || g.frameIds, null, 'gruppe', '#bi-group') : null;
return free ? tiles(free, 'Gruppe') : g ? tiles(g.frameIds, 'Gruppe') : null;
}, { when: two, value: () => (chosen().length ? (group() ? 'Ein' : 'Aus') : null) });
row('mehrere/gruppe', 'Name der Gruppe', 'umbenennen', ['b71'], 'pictures', async () => {
const g = group() || state.groups[0];
if (!g || !await (handy() ? tiles(g.frameIds, null, 'gruppe', '#bi-group') : tiles(g.frameIds, 'Gruppe'))) return null;
askGroupName(g.id);
return shown('#wand-ask-input');
}, { act: true, when: () => (WandBlatt.asks ? !!group() : state.groups.length > 0), value: () => (group() || {}).name });
row('mehrere/gruppe', 'Breite und Höhe', 'gruppe grösse', ['b71'], 'pictures', () => { const g = group() || (chosen().length < 2 && state.groups[0]); return tiles(g ? g.frameIds : some(2), null, 'groesse', '#fe-multi-content #fe-m-width'); },
{ when: two, value: () => { const l = chosen(); return l.length < 2 ? null : l.every(f => f.width === l[0].width && f.height === l[0].height) ? WandUnits.formatDimensions(l[0].width, l[0].height) : 'Gemischt'; } });
const mehr = sel => () => { const g = group() || (chosen().length < 2 && state.groups[0]); return tiles(g ? g.frameIds : some(2), null, 'mehr', `#fe-multi-content ${sel}`); }, all = say => () => { const l = chosen(); if (l.length < 2) return null; const w = l.map(say); return w.every(v => v === w[0]) ? w[0] : 'Gemischt'; };
row('mehrere/mehr', 'Position', 'ort x y verschieben', ['b71'], 'pictures', mehr('#fe-m-x'), { when: two, value: () => { const l = chosen(); return l.length < 2 ? null : `${len(Math.min(...l.map(f => f.x)))} von links`; } });
row('mehrere/mehr', 'Rahmentyp', 'typ vorlage', ['b71'], 'pictures', mehr('#fe-m-type'), { when: two, value: all(f => (((state.frameTypes || []).find(t => t.id === f.typeId)) || {}).name || 'Kein Typ') });
row('mehrere/mehr', 'Status', 'zustand gesperrt', ['b71'], 'pictures', mehr('#fe-m-status'), { when: two, value: all(f => (f.locked ? 'Gesperrt' : 'Frei')) });
row('mehrere/gruppe', 'Bild dazunehmen', 'hinzufügen entfernen', ['b70'], 'pictures', () => {
const g = group() || getGroupById(state.selectedGroupId) || state.groups[0], f = chosen().find(alone) || state.frames.find(alone);
return g && f ? menu([f.id], t => t.endsWith('hinzufügen'), () => {        // the menu offers it for a chosen group with one more picture ticked
selectGroup(g.id); state.selectedFrameIds.add(f.id); updateFrameList(); updateFrameEditor(); render();
}) : null;
}, { when: () => state.groups.length > 0 && state.frames.some(alone) });
row('moebel', 'Zoom', 'fokus gross zeigen', ['r47'], 'furniture', () => furniture(piece(), 'tiles', () => q(tile('moebel', 'Zoom'))));
row('moebel', 'Löschen', 'entfernen', ['r46'], 'furniture', () => furniture(piece(), 'tiles', () => q(tile('moebel', 'Löschen'))), { act: true });
row('moebel/groesse', 'Breite', 'sofa breit', ['r44'], 'furniture', () => furniture(piece(), 'size', own('width')), { value: its(any, z => len(z.width)) });
row('moebel/groesse', 'Höhe', 'lehne', ['r44'], 'furniture', () => furniture(piece(), 'size', own('height')), { value: its(any, z => len(z.height)) });
row('moebel/groesse', 'Tiefe', 'tief', ['r44'], 'furniture', () => furniture(piece(), 'size', own('depth')), { value: its(z => !!z.furniture, z => len(z.furniture.depthCm)) });
row('moebel/groesse', 'Sitze', 'plätze', ['r44'], 'furniture', () => furniture(piece(hasSeats), 'size', own('param:seats')), { when: () => loose().some(hasSeats), value: its(hasSeats, z => { const n = z.furniture.params.seats; return n ? String(n) : null; }) });
row('moebel/groesse', 'Masse von IKEA', 'ikea sofa', ['r43'], null, async () => {
const z = held(), m = z && z.furniture && z.furniture.model;
if (!await toWall()) return null;
WandFurnitureUI.open();
WandFurnitureUI.show('ikea', m && ikea(m) ? m : 'sofa');
return shown('#furniture-list [data-item-id] [data-action="add"]');
}, { act: true });      // it puts one more piece on the wall: the person chooses which
row('moebel/modell', 'Modell', 'form design', ['r44'], 'furniture', () => furniture(piece(designs), 'size', own('design')), { when: () => loose().some(designs), value: its(designs, z => { const d = designs(z); return (d.find(x => x[0] === z.furniture.params.design) || d[0])[1]; }) });
row('moebel/modell', 'Türen und Beine', 'schublade boden', ['r44'], 'furniture', () => { const z = piece(hasParts); return z ? furniture(z, 'size', own(`param:${partOf(z)}`)) : null; }, { when: () => loose().some(hasParts), value: its(hasParts, z => { const p = partOf(z), v = z.furniture.params[p]; return v == null ? null : p.endsWith('Cm') ? len(v) : String(v); }) });
row('moebel/modell', 'Schrauben', 'bilderleiste löcher', ['h52'], 'furniture', () => furniture(piece(isLedge), 'size', own('param:screws')), { when: () => loose().some(isLedge), value: its(isLedge, z => (z.furniture.params.screws ? String(z.furniture.params.screws) : null)) });
row('moebel/farbe', 'Farbe', 'stoff holz', ['r44'], 'furniture', () => furniture(piece(hasColour), 'size', () => q('#inspector-empty-zone .furniture-colour[aria-pressed="true"]') || q('#inspector-empty-zone .furniture-colour')), { when: () => loose().some(hasColour), value: its(hasColour, z => colourWord(z.furniture.model, z.furniture.colorHex)) });
row('moebel/farbe', 'Eigene Farbe', 'farbcode hex rgb hlc', ['r44'], 'furniture', async () => {
if (!await furniture(piece(hasColour), 'size', () => null)) return null;
WandDinge.showOwn(true);
return shown('#inspector-empty-zone .wc-code input');
}, { when: () => loose().some(hasColour), value: its(hasColour, z => WandColour.code(z.furniture.colorHex)) });
for (const [name, also, f, get] of [['Von links', 'abstand', 'left', z => sides(z).left], ['Von rechts', 'abstand', 'right', z => sides(z).right], ['Bis zum Boden', 'hängend', 'bottom', z => sides(z).bottom], ['Luft bis zum Bild', 'bildabstand', 'clearance', z => z.clearanceCm || 0]])
row('moebel/lage', name, also, ['r45'], 'furniture', () => furniture(piece(), 'place', own(f)), { value: its(any, z => len(get(z))) });
row('einbau', 'Zoom', 'fokus gross zeigen', ['r27'], 'opening', () => build(thing(), null, () => q(tile('einbau', 'Zoom'))));
row('einbau', 'Löschen', 'entfernen', ['r25'], 'opening', () => build(thing(), null, () => q(tile('einbau', 'Löschen')), [null, '']), { act: true });
const railed = f => async () => { if (!WandRail.isRail(state) || !await clear()) return null; if (WandFocus.on) WandFocus.stop(); if (!WandRoomPage.on || WandRoomPage.tab !== 'ein') WandRoomPage.enter('ein', null); WandRoomPage.chooseRail(); WandRoomPage.showPart('mass'); return shown(`#room-pane-ein ${fig(f)}`); };
const onRail = { when: () => WandRail.isRail(state) }, carries = k => ({ ...onRail, value: () => { const v = WandRail.get(state)[k]; return v == null ? 'Offen' : `${v} kg`; } });
row('einbau/groesse', 'Schiene ab Decke', 'galerieschiene höhe', ['h50'], null, railed('rail'), { ...onRail, value: () => (WandRail.isRail(state) ? `${len(WandRail.get(state).railYCm)}${WandRail.sure(state) ? '' : ', angenommen'}` : null) });
row('einbau/groesse', 'Traglast Seil', 'tragkraft gewicht last kilo haken schiene', ['h51'], null, railed('cordMaxKg'), carries('cordMaxKg'));
row('einbau/groesse', 'Traglast Schiene', 'tragkraft gewicht last kilo seil galerieschiene', ['h51'], null, railed('railMaxKgPerM'), carries('railMaxKgPerM'));
row('einbau/groesse', 'Breite', 'fensterbreite', ['r25'], 'opening', () => build(thing(), 'mass', fig('width'), ['mass', fig('stairs:length')]), { value: room(any, z => len(z.width)) });
row('einbau/groesse', 'Höhe', 'fensterhöhe', ['r25'], 'opening', () => build(thing(), 'mass', fig('height'), ['mass', fig('stairs:rise')]), { value: room(any, z => len(z.height)) });
row('einbau/groesse', 'Tiefe', 'nische heizkörper', ['r14', 'r18'], 'opening', () => build(thing(deep), 'mass', fig('depth')), { when: () => built().some(deep), value: room(deep, z => len(niche(z) ? z.niche.depthCm : z.furniture.depthCm)) });
row('einbau/lage', 'Von links', 'abstand', ['r25'], 'opening', () => build(thing(), 'mass', fig('left'), ['way', fig('stairs:left')]), { value: room(any, z => len(sides(z).left)) });
row('einbau/lage', 'Bis zum Boden', 'brüstung', ['r25'], 'opening', () => build(thing(lifted), 'mass', fig('bottom')), { when: () => built().some(lifted), value: room(lifted, z => len(sides(z).bottom)) });
row('einbau/lage', 'Luft bis zum Bild', 'bildabstand', ['r12'], 'opening', () => build(thing(z => !niche(z)), 'mass', fig('clearance')), { when: () => built().some(z => !niche(z)), value: room(z => !niche(z), z => len(z.clearanceCm || 0)) });
row('einbau/lage', 'Name', 'fläche beschriften', ['r22', 'r23'], 'opening', () => build(thing(area), 'name', fig('label')), { when: () => built().some(area), value: room(area, z => z.label) });
row('einbau/form', 'Form', 'flügel füllung glas scharnier anschlag', ['r12', 'r13'], 'opening', () => build(thing(look), 'form', on('look:design')), { when: () => built().some(look), value: room(look, z => { const l = look(z); return (_RP_FORMS[z.kind][l.design] || [l.design])[0]; }) });
row('einbau/form', 'Bilder darin', 'nische', ['r14'], 'opening', () => build(thing(niche), 'mass', '[data-dg-turn="pictures"]'), { when: () => built().some(niche), value: room(niche, z => (z.niche.pictures ? 'Ja' : 'Nein')) });
row('einbau/farbe', 'Farbe', 'fensterfarbe türfarbe', ['r24'], 'opening', () => build(thing(toned), 'farbe', '.rp-tones [aria-pressed="true"]'), { when: () => built().some(toned), value: room(toned, z => colourWord(z.furniture ? z.furniture.model : 'window', zoneColourOf(z))) });
row('einbau/leitung', 'Leitung', 'strom kabel rohr', ['r16', 'r17', 'r18', 'r19'], 'opening', () => build(thing(lane), 'lane', on('cables')), { when: () => built().some(lane), value: room(lane, z => LANES[z.cables || 'vertical']) });
row('einbau/leitung', 'Kaminzug', 'cheminée', ['r20'], 'opening', () => build(thing(flue), 'lane', on('cables')), { when: () => built().some(flue), value: room(flue, z => (z.cables === 'none' ? 'Keiner hier' : 'Bis zur Decke')) });
const stair = (name, also, part, sel, say) => row('einbau/treppe', name, `treppe ${also}`, ['r15'], 'opening', () => { if (WandRoomPage.live() && inRoom()) WandRoomPage.unpick(); return build(null, part, sel, [part, sel]); },
{ when: () => WandStairs.on() && !(WandBlatt.asks && inRoom()), value: () => (WandStairs.on() ? say(WandStairs.figures()) : null) });
const told = (k, text) => f => `${text(f)}${f.guessed.includes(k) ? ', angenommen' : ''}`, turned = k => `[data-built-set="stairs:${k}"]`;
stair('Länge der Treppe', 'lauf', 'mass', fig('stairs:length'), told('length', f => len(f.length)));
stair('Höhe der Treppe', 'stockwerk', 'mass', fig('stairs:rise'), told('rise', f => len(f.rise)));
stair('Stufen', 'tritte anzahl zählen', 'mass', fig('stairs:steps'), told('steps', f => f.steps));
stair('Richtung der Treppe', 'steigt hinauf', 'way', on('stairs:right'), f => (f.right ? 'Rechts' : 'Links'));
stair('Anfang der Treppe', 'von links neben der wand', 'way', ':is([data-built-f="stairs:left"], [data-built-f="stairs:out"])', told('left', f => (f.left < 0 ? `${len(f.out)} daneben` : len(f.left))));
stair('Podest', 'absatz zwischenpodest', 'landing', turned('landing'), f => (f.landing ? 'Ja' : 'Nein'));
stair('Handlauf', 'geländer', 'rule', turned('handrail'), f => (f.handrail ? len(f.handrailCm) : 'Nein'));
stair('Bilder über der Treppe', 'faustregel abstand höhe', 'rule', '#rp-rule-name', () => null);
})();
(function () {
const rows = window.WandFindRows = window.WandFindRows || [];
const $ = (q, box = document) => box.querySelector(q), id = q => document.getElementById(q), wait = ms => new Promise(r => setTimeout(r, ms));
const seen = el => !!el && el.checkVisibility({ visibilityProperty: true });
function shut() {
if (id('wand-ask')) id('wand-ask')._answer('cancel');
if (id('warn-page')) WandBlatt.rest();
for (let ov, i = 0; i < 6 && (ov = WandDialogs.top()); i++) WandDialogs.close(ov);
if (id('wand-quicklook-overlay')?.style.display === 'flex') WandImagePool.closeQuickLook();
if (id('wand-asset-ctxmenu')) WandImagePool._closeContextMenu();
if (WandHome.dotsShut) WandHome.dotsShut();
if (id('home-level')) WandLevel.close();
if (WandHangMode.on()) WandHangMode.close();
shutConflict();
}
function shutConflict() { const ov = id('conflict-overlay'); if (WandDialogs.isOpen(ov)) WandDialogs.close(ov); }
function wall() {
shut();
if (WandRoomPage.on && !WandRoomPage.leave()) return false;
if (WandSelect.on) WandSelect.stop();
if (window.WandFocus && WandFocus.on) WandFocus.stop();
if (window.Wand3D && Wand3D.wanted()) Wand3D.setViewMode('2d');
setEditMode('frames');
if (state.selectedFrameIds.size || state.selectedFrameId) selectFrame(null);
if (WandList.on()) WandHome.act('figures');                // the list of figures of a phone lies over the wall and the sheets
return true;
}
const sheet = kind => { if (!wall()) return false; WandHome.tool(kind); return WandHome._sheet === kind; };
function reveal(el) {
for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
const s = getComputedStyle(p), e = el.getBoundingClientRect(), b = p.getBoundingClientRect(), top = b.top + p.clientTop, left = b.left + p.clientLeft;
if (/auto|scroll/.test(s.overflowY) && p.scrollHeight > p.clientHeight + 1 && (e.top < top + 8 || e.bottom > top + p.clientHeight - 8)) p.scrollTop += e.height > p.clientHeight - 16 ? e.top - top - 8 : (e.top + e.bottom) / 2 - top - p.clientHeight / 2;
if (/auto|scroll/.test(s.overflowX) && p.scrollWidth > p.clientWidth + 1 && (e.left < left + 8 || e.right > left + p.clientWidth - 8)) p.scrollLeft += e.width > p.clientWidth - 16 ? e.left - left - 8 : (e.left + e.right) / 2 - left - p.clientWidth / 2;
}
}
function free(el) {
const r = el.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
return r.width > 0 && r.top >= -1 && r.left >= -1 && r.bottom <= innerHeight + 1 && r.right <= innerWidth + 1 && !!hit && el.contains(hit);
}
async function there(find) {
let was = '', el = null;
for (let i = 0; i < 40; i++) {
el = find();
if (seen(el)) {
reveal(el);
const r = el.getBoundingClientRect(), now = `${r.left}|${r.top}|${r.width}`;
if (now === was && free(el)) return el;
was = now;
}
await wait(40);
}
return seen(el) ? el : null;
}
const row = (key, ids, also, { go = () => null, ...more }) => rows.push({ key, name: key.slice(key.indexOf(':') + 1), also, ids: ids.split(' '), needs: null, value: () => null, ...more,
go: async () => { try { return await go() || null; } catch (e) { console.warn(`[finden] ${key}`, e); return null; } } });
const safe = f => () => { try { return f() || null; } catch { return null; } };
const many = (n, one, more) => (n ? `${n} ${n === 1 ? one : more}` : null);
function pool() {
if (!sheet('pictures')) return false;
if (state.ui.selectedAssetIds && state.ui.selectedAssetIds.size) { WandImagePool.clearSelection(); WandImagePool.renderStrip(); }
return true;
}
const card = () => $('#image-strip .image-asset-card'), assets = () => state.imageAssets || [], fine = () => matchMedia('(any-pointer: fine)').matches;
const AS = { frame: 'Im Rahmen', poster: 'Als Poster', canvas: 'Auf Leinwand' };
row('plus/bilder:Deine Bilder', 'b1 b3 b5 b13', 'vorrat fotos aufhängen platzieren', {
value: safe(() => many(assets().length, 'Bild', 'Bilder')),
go: () => pool() && there(() => card() || $('#image-strip .image-strip-empty')) });
row('plus/bilder:Neue Fotos', 'b2', 'hochladen kamera dazu plus', { act: true, go: () => pool() && there(() => id('btn-home-upload')) });
row('plus/bilder:Aufhängen als', 'b4', 'art', {
value: safe(() => AS[WandHome._as]),
when: () => !WandMotifs.emptyFrames().length,             // an empty frame is filled first, as what it is
go: () => (!WandMotifs.emptyFrames().length && pool() ? there(() => $('#home-sheet [data-home^="as:"]')?.parentElement) : null) });
row('plus/bilder:Zeigen', 'b7 b6', 'sterne filter bewerten', {
value: safe(() => (state.ui.imageStripFilter === 'unused' ? 'Noch frei' : { 4: 'Ab 4 Sternen', 5: '5 Sterne' }[state.ui.imageStripRatingMin] || 'Alle')),
when: () => assets().length > 0,
go: () => (assets().length && pool() ? there(() => $('#image-strip .pool-chips [aria-pressed="true"]')) : null) });
row('plus/bilder:Suchen', 'b8', 'finden name', {
value: safe(() => WandHome.poolFind.trim()), when: () => assets().length > 0,
go: () => (assets().length && pool() ? there(() => { id('hs-find-text')?.focus({ preventScroll: true }); return id('hs-find'); }) : null) });
row('plus/bilder:Gross ansehen', 'b11 b12 b13', 'vorschau sterne umbenennen löschen', {
when: () => assets().length > 0,
go() {
const now = state.ui.selectedAssetId, a = WandImagePool.getAsset(now) || WandImagePool.getAsset(WandImagePool.getVisibleAssetIds()[0]) || assets()[0];
if (!a || !pool()) return null;
WandImagePool.openQuickLook(a.id);
return there(() => $('#wand-quicklook-overlay .wand-quicklook-image'));
} });
const several = () => assets().length > 1 && (fine() || !!(window.WandBild && WandBild.on && WandBild.on()));                   // "Auswählen" beside the filters (home-bild.js), or Cmd and Shift with a click
row('plus/bilder:Mehrere wählen', 'b10 b9', 'löschen bewerten', {
when: several, go: () => (several() && pool() ? there(() => $('#image-strip [data-pool-pick]') || card()) : null) });
const museum = () => { if (!wall()) return false; WandMotifs.open(); return WandMotifs.isOpen(); };
row('plus/museum:Werke', 'b15', 'kunst gemälde', { act: true, go: () => museum() && there(() => $('#motifs-list [data-action="add"]:not(:disabled)') || $('#motifs-list .motif-card')) });
row('plus/museum:Thema', 'b15', 'filter', {
value: safe(() => (WandMotifs._cat === 'alle' ? 'Alle' : (WandMotifData.categories.find(c => c[0] === WandMotifs._cat) || [])[1])),
go: () => museum() && there(() => $('#motifs-tabs [aria-selected="true"]')) });
row('plus/museum:Leere Rahmen füllen', 'b16', 'alle', { act: true,
value: safe(() => many(WandMotifs.emptyFrames().length, 'leer', 'leer')),
when: () => WandMotifs.emptyFrames().length > 0,
go: () => (WandMotifs.emptyFrames().length && museum() ? there(() => id('btn-motifs-fill')) : null) });
const sizes = () => $('#home-sheet .hs-sizes .hs-size');
row('plus/rahmen:Leerer Rahmen', 'b17 b18', 'neu grösse eigene dazu plus', { act: true, go: () => sheet('frames') && there(sizes) });
row('plus/rahmen:IKEA-Rahmen', 'b19', 'ribba knoppäng serie', { act: true,
go() { if (!sheet('frames')) return null; WandIkea.openDialog(); return there(() => $('#ikea-list [data-action="add"]:not(:disabled)') || id('ikea-search')); } });
function typeForm() {
if (!wall()) return false;
WandHome.act('part:types');
WandOrt.newType();
return true;
}
const typeOpen = () => seen(id('frame-type-editor'));
const field = (key, el, also, more = {}) => row(key, 'b20', also, {
value: safe(() => { const e = typeOpen() && id(el); return !e || e.tagName === 'BUTTON' ? null : e.type === 'checkbox' ? (e.checked ? 'Ja' : 'Nein') : e.tagName === 'SELECT' ? e.selectedOptions[0].textContent : e.value; }),
go: () => typeForm() && there(() => id(el)), ...more });
row('plus/rahmen:Neuer Rahmentyp', 'b20', 'eigene typ anlegen', {
value: safe(() => many((state.frameTypes || []).length + WandFrameTypes.getUserFrameTypes().length, 'eigener', 'eigene')),
go: () => typeForm() && there(() => id('fte-name')) });
row('plus/rahmen:Rahmenliste einlesen', 'b20', 'csv tabelle excel import liste eigene typ', { go: () => wall() && WandOrt.list() && there(() => $('#ort-liste [data-ort="list-take"], #ort-liste [data-ort="list-file"]')) });
field('plus/typ:Name des Typs', 'fte-name', 'bezeichnung');
field('plus/typ:Form des Typs', 'fte-shape', 'rund');
field('plus/typ:Aussen breit', 'fte-short', 'aussenmass');
field('plus/typ:Aussen hoch', 'fte-long', 'aussenmass');
field('plus/typ:Bild breit', 'fte-img-w', 'bildmass');
field('plus/typ:Bild hoch', 'fte-img-h', 'bildmass');
field('plus/typ:Aufhänger des Typs', 'fte-hw-type', 'haken');
field('plus/typ:Gewicht des Typs', 'fte-weight', 'schwer');
field('plus/typ:Am Rahmen gemessen', 'fte-hw-measured', 'geprüft', { when: () => !typeOpen() || id('fte-hw-type').value !== 'edge-only' });      // without a hanger there is nothing to measure
field('plus/typ:Gilt für', 'fte-source', 'bibliothek');
field('plus/typ:Typ sichern', 'btn-type-save', 'speichern', { act: true });
const bare = kind => { if (!sheet('poster')) return false; if (WandHome._bare !== kind) WandHome.act(`bare:${kind}`); return true; };
row('plus/poster:Poster', 'b21', 'plakat ohne rahmen', { act: true, go: () => bare('poster') && there(sizes) });
row('plus/leinwand:Leinwand', 'b22', 'keilrahmen canvas', { act: true, go: () => bare('canvas') && there(sizes) });
function furniture(ikea) {
if (!wall()) return false;
WandHome.tool('furniture');
if (ikea) WandFurnitureUI.show('ikea');
return true;
}
const onWall = f => WandZones.list(state).filter(z => z.kind === 'furniture' && !WandZones.builtIn(z) && f(z)).length;
row('plus/moebel:Möbel', 'r42', 'sofa tisch bett regal neu dazu plus', { act: true,
value: safe(() => many(onWall(z => !WandLedge.is(z)), 'Möbel', 'Möbel')),
go: () => furniture() && there(() => $('#furniture-kinds .fu-kind')) });
row('plus/moebel:IKEA-Möbel', 'r43', 'masse übernehmen', { act: true,
go: () => furniture(true) && there(() => $('#furniture-list [data-item-id] [data-action="add"]')) });
row('plus/moebel:Bilderleiste', 'h52', 'leiste brett', { act: true,
value: safe(() => many(WandLedge.list(state).length, 'Bilderleiste', 'Bilderleisten')),
go: () => furniture() && there(() => $(`#furniture-kinds [data-kind-add="${WandLedge.MODEL}"]`)) });
function build() {
shut();
if (WandRoomPage.on && WandRoomPage.picked()) { WandRoomPage.take(); WandRoomPage.unpick(); }      // a typed figure counts, as on every way on
if (!WandRoomPage.on && WandList.on()) WandHome.act('figures');
return WandRoomPage.enter('ein');
}
const built = i => {
const all = WandZones.list(state), has = k => (k === 'stairs' ? WandStairs.on() : k === 'rail' ? WandRail.isRail(state) : all.some(z => z.kind === k || (z.furniture && z.furniture.model === k)));
return WandRoomPage.TILE_ROWS[i][1].filter(t => has(t[0])).map(t => t[1]).join(', ');
};
[['Öffnungen', 'r12 r13 r14 r15 r26', 'fenster tür nische treppe'], ['Technik', 'r16 r17 r18 r19', 'steckdose schalter heizkörper lavabo waschbecken'],
['Weiteres', 'r20 r21 r22 r23 h50', 'cheminée kamin galerieschiene nicht bohren frei halten']].forEach(([name, ids, also], i) => row(`plus/einbauen:${name}`, ids, also, { act: true,
value: safe(() => built(i)),
go: () => build() && there(() => $(`#room-pane-ein [data-built-add="${WandRoomPage.TILE_ROWS[i][1][0][0]}"]`)) }));
function templates(empty) {
if (!wall()) return false;
WandIdeas.show('vorlagen');
if (WandHome._sheet !== 'ideas') return false;
if (empty != null && WandIdeas.own() === empty) $(`#hs-mode [data-arrange-mode="${empty ? 'empty' : 'own'}"]`)?.click();
return true;
}
const dialog = el => { if (!templates()) return null; WandTemplatesUI.open(); return there(() => id(el)); };
const arranges = () => WandArrange.pictures().length > 1, len = cm => WandUnits.formatLength(cm, WandUnits.isImperial() ? 1 : 0);
row('plus/vorlagen:Vorlagen', 'b72 b73', 'komposition anordnung layout schiene seil säulen untereinander', { act: true,
value: safe(() => (WandArrange.fresh() ? WandArrange.nameOf(WandArrange._last.id) : null)),
go: () => templates() && there(() => $('#hs-strip-vorlagen :is([data-arrange], [data-template])')) });
row('plus/vorlagen:Bilder', 'b73 b74', 'anzahl', {
value: safe(() => `${WandTemplatesUI._state.count}`),
go: () => templates(true) && there(() => id('hs-count')) });
row('plus/vorlagen:Abstand', 'b72 b74', 'lücke', {
value: safe(() => (arranges() ? len(WandArrange.gap) : WandTemplatesUI._state.gap ? len(WandTemplatesUI._state.gap) : 'Automatisch')),
go: () => templates(arranges() ? false : null) && there(() => id('hs-gap')) });
const both = () => arranges() && WandArrange.places().length > 1;
row('plus/vorlagen:Wo', 'b74', 'platz', {
value: safe(() => {
const w = WandTemplatesUI._state.where;
if (arranges()) return both() && (WandArrange.place || WandArrange.places()[0]) === 'over' ? 'Über dem Möbel' : 'Freie Wand';
return !w ? 'Automatisch' : w === 'wall' ? 'Freie Wand' : w === 'stairs' ? 'Treppe' : w.startsWith('around:') ? 'Rundherum' : 'Über dem Möbel';
}),
go: () => (both() || (!arranges() && WandTemplatesUI.places().length > 1) ? templates(arranges() ? false : null) && there(() => id('hs-where')) : dialog('tpl-where')) });
const joined = () => !!WandRoom.row(state, state.activeWallId);
row('plus/vorlagen:Über die Ecke', 'r34', 'zwei wände reihe bilderreihe über eck', {
when: joined,
go() {
if (!joined()) return null;
shut();
if (WandRoomPage.on && WandRoomPage.picked()) { WandRoomPage.take(); WandRoomPage.unpick(); }
if (WandList.on()) WandHome.act('figures');
return WandRoomUI.openSheet({ mode: 'band' }) && there(() => id('band-count'));
} });
const alone = () => WandWalls.list(state).length < 2 && WandVariants.list(state).length < 2;      // it brings a wall of its own, so the app refuses it beside others
row('plus/vorlagen:Beispiel ansehen', 'w30 w38', 'probieren start', { act: true,
when: alone, go: () => (alone() && wall() && WandOrt.page('hilfe') ? there(() => $('#ort-hilfe [data-ort="example"]')) : null) });
})();
(function () {
const rows = (window.WandFindRows = window.WandFindRows || []);
const $ = q => document.querySelector(q), wait = ms => new Promise(r => setTimeout(r, ms));
const seen = e => !!e && e.checkVisibility() && e.getBoundingClientRect().height > 0;
function closeOver() {
$('#wand-ask')?._answer('cancel');
for (let n = 0, ov; n < 6 && (ov = WandDialogs.top()); n++) WandDialogs.close(ov);
if (window.WandTour && WandTour.running()) WandTour.stop();                // its bubble would lie over what is looked for
}
function design() {
closeOver();
if (WandFocus.on) WandFocus.stop();
WandHome.step('design');
return !WandRoomPage.on;
}
function room(tab) {
closeOver();
if (WandHangMode.on()) WandHangMode.close();
if (!WandRoomPage.enter(tab)) return false;
if (tab === 'masse' && WandRoomPage.page) WandRoomPage.showPage(null);
return true;
}
async function page(name, q) {
if (!design() || !WandOrt.page(name)) return null;
return show(q);
}
async function wall(word) {
if (!design() || !WandBlatt.show('wand')) return null;
const here = window.WandMenue && WandMenue.sel('wand', word);              // phone and tablet: a place of the menu, or a row of "Mehr"
if (here) return show(here);
return show(() => [...document.querySelectorAll('#blatt [data-tile^="wand:"]')].find(b => b.textContent.trim() === word));
}
async function lage(q) {
const was = WandCard.frame();
if (!was && !state.frames.length) return null;
if (!design()) return null;
selectFrame((was || state.frames[0]).id);
const pane = $('#hc-pane-lage');
if (!pane) return null;
await wait(0);                                                           // the card is filled for the picture that was just chosen
WandCard.reveal(typeof q === 'function' ? q() : $(q));
return show(q);
}
async function show(q) {
const get = () => (typeof q === 'function' ? q() : $(q));
let e = null, was = '', same = 0;
for (const end = performance.now() + 1600; performance.now() < end && same < 3; await wait(30)) {
e = get();
const r = seen(e) ? e.getBoundingClientRect() : null, now = r ? `${Math.round(r.x)}|${Math.round(r.y)}|${Math.round(r.width)}` : '';
same = now && now === was ? same + 1 : 0; was = now;
}
e = get();
if (!seen(e)) return null;
for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) {
const c = getComputedStyle(p), r = e.getBoundingClientRect(), b = p.getBoundingClientRect();
if (/auto|scroll/.test(c.overflowY) && p.scrollHeight > p.clientHeight + 1 && (r.top < b.top + 40 || r.bottom > b.bottom - 12)) p.scrollTop += r.top + r.height / 2 - (b.top + b.height / 2);      // 40: a head may stick to the top
if (/auto|scroll/.test(c.overflowX) && p.scrollWidth > p.clientWidth + 1 && (r.left < b.left || r.right > b.right)) p.scrollLeft += r.left + r.width / 2 - (b.left + b.width / 2);
}
await wait(0);
return e;
}
const add = (ort, name, also, ids, more) => rows.push({
key: `${ort}:${name}`, name, also, ids: ids.split(' '), needs: more.needs || null, act: !!more.act,
value: () => { try { const v = more.value ? more.value() : null; return v == null || v === '' ? null : String(v); } catch { return null; } },
go: async () => { try { return (await more.go()) || null; } catch (err) { console.warn('[Finden]', ort, name, err); return null; } },
...(more.when ? { when: () => { try { return !!more.when(); } catch { return false; } } } : {}),
});
const onOff = v => (v ? 'An' : 'Aus'), len = cm => WandUnits.screenLength(cm);
add('wand', 'Masse zeigen', 'zahlen abstände bemassung', 'b80 w27 h40', { value: () => onOff(WandHome._figures), go: () => wall('Masse') });
add('wand', 'Auswählen', 'mehrere wählen alle', 'w26 b65', {
when: () => state.frames.length > 0,
go: () => (state.frames.length ? wall('Auswählen') : null) });
add('wand', 'Ganze Wand zeigen', 'zoom einpassen grösser kleiner', 'b79 r51 b60 w43', {
go: () => wall('Ganz') });
add('wand', 'Wand leeren', 'alles löschen neu', 'w31', { act: true, when: () => state.frames.length > 0 || state.guides.length > 0, go: () => wall('Leeren') });
const ofWall = async (name, q) => (design() && WandOrt.page(name) ? show(q) : null);
add('wand/farbe', 'Wandfarbe', 'streichen anstrich', 'r40 r41', { value: () => _rpToneName(state.wall.color || null), go: () => ofWall('farbe', () => $('#ort-farbe .or-dot[aria-pressed="true"]') || $('#ort-farbe .or-dot')) });
add('wand/farbe', 'Farbcode', 'hex rgb hsl hlc eigene', 'r41', { value: () => (state.wall.color ? WandColour.code(state.wall.color) : null), go: async () => (design() && WandOrt.page('farbe') && WandOrt.page('eigen') ? show('#ort-eigen .wc-code input') : null) });
add('wand/farbe', 'Für', 'überall', 'r40', { when: () => _rpRow().length > 1, value: () => (WandOrt.toneAll() ? 'Alle Wände' : 'Diese Wand'), go: () => (_rpRow().length > 1 ? ofWall('farbe', '#ort-farbe :is([data-ort="tone-all"], [data-ort="tone-row"])') : null) });
add('wand/boden', 'Boden', 'holz fussboden parkett dielen fischgrat fliesen platten teppich beton laminat', 'neu', { value: () => WandFloorPage.say(), go: async () => (design() && WandFloorPage.show(true) ? show('#ort-farbe .fb-kind[aria-pressed="true"]') : null) });
const loose = () => $('#hc-lines [data-line="drop"]') || $('#hc-lines [data-line][aria-pressed="true"]');
add('wand/linien', 'Augenhöhe', 'bildmitte höhe', 'b50 b53', { value: () => len(WandCentreLine.get(state)), go: () => ofWall('linien', '#or-eye') });
add('wand/linien', 'Linie zeigen', 'hilfslinie', 'b53', { value: () => WandCard.LINES.filter(l => (state.guides || []).some(l[2]) || (l[0] === 'eye' && WandEcke.eye())).map(l => l[1]).join(', ') || 'Keine', go: () => ofWall('linien', '#hc-lines [data-line="eye"]') });
add('wand/linien', 'Neue Linie', 'hilfslinie eigene', 'b53', { go: () => ofWall('linien', '#hc-lines [data-line="own-h"]') });
add('wand/linien', 'Messen ab Linie', 'laser laserlinie möbelkante möbeloberkante bezugslinie bezug', 'neu', { value: () => WandBezug.said(), go: () => ofWall('linien', '#hc-lines [data-line="datum-laser"]') });
add('wand/linien', 'Linie für alle Wände', 'raum ecke höhe durchgehend', 'neu', { act: true, when: () => !!WandEcke.row(), go: () => (WandEcke.row() ? ofWall('linien', '#hc-lines [data-line="all-new"]') : null) });
add('wand/linien', 'Linie lösen', 'entfernen', 'b55 b53', { act: true, when: () => (state.guides || []).length > 0, go: () => ((state.guides || []).length ? ofWall('linien', loose) : null) });
const handy = () => !!window.WandMenue && WandMenue.on();
const part = id => async () => {
if (handy()) return design() && WandBlatt.show('wand') ? show(WandMenue.sel('wand', { '#toggle-images': 'Bilder', '#toggle-drills': 'Löcher', '#toggle-smart-spacing': 'Hilfen beim Schieben', '#toggle-guides': 'Linien' }[id]) || (id === '#toggle-drills' ? WandMenue.sel('wand', 'Bohrpunkte') : '')) : null;
if (!WandFull.wide() || !design()) return null;
return WandOrt.page('ansicht') ? show(`#ort-ansicht [data-ort="see-${id.slice(8)}"]`) : null;
};
const parts = (name, also, id) => add('wand/ansicht', name, also, 'b81 w28', { value: () => onOff(WandHome.sees(id.slice(8))), when: () => WandFull.wide() || handy(), go: part(id) });
parts('Bilder', 'ausblenden', '#toggle-images');
parts('Bohrpunkte', 'löcher', '#toggle-drills');
parts('Hilfen beim Schieben', 'layout smart abstände magnet', '#toggle-smart-spacing');
parts('Linien', 'hilfslinien', '#toggle-guides');
add('messen', 'Schutz', 'sperre schloss entsperren festhalten', 'r2 r1', { value: () => 'Nur durch Tippen', when: () => false, go: () => null });      // a rule, no button: what is measured stays when a finger pulls
add('messen/groesse', 'Breite', 'wandbreite', 'r3 r4 w5 w37 w39 h34', { value: () => `${len(state.wall.width)}${WandReady.widthSure(state) ? '' : ', angenommen'}`, go: () => (room('masse') ? show('#room-wall-width') : null) });
add('messen/groesse', 'Höhe', 'wandhöhe raumhöhe', 'r3 r4 w5 w37', { value: () => len(state.wall.height), go: () => (room('masse') ? show('#room-wall-height') : null) });
const slope = () => WandShape.slope(state.wall);
add('messen/decke', 'Decke', 'dachschräge schräge', 'r28', { value: () => _RP_CEILINGS.find(c => c[0] === WandShape.kind(state.wall))[1], go: () => (room('decke') ? show('#room-pane-decke [data-room-shape][aria-pressed="true"]') : null) });
add('messen/decke', 'Höhe am Ende', 'kniestock', 'r28', { when: slope, value: () => (slope() ? len(slope().low) : null), go: () => (slope() && room('decke') ? show('#room-pane-decke [data-ceil="low"]') : null) });
add('messen/decke', 'Danach gerade', 'decke flach am ende treppenhaus', 'r28', { when: () => !!slope() && !slope().gable, value: () => (slope() ? len(slope().flat) : null), go: () => (slope() && room('decke') ? show('#room-pane-decke [data-ceil="flat"]') : null) });
add('messen/decke', 'Neigung', 'winkel grad', 'r28', { when: slope, value: () => (slope() ? `${_rpDegrees(slope().angle)}°` : null), go: () => (slope() && room('decke') ? show('#room-pane-decke [data-ceil="angle"]') : null) });
const corners = () => {
const near = WandRoom.neighbours(state, state.activeWallId), row = WandRoom.row(state, state.activeWallId);
return [...new Set([near.right && state.activeWallId, near.left && near.left.wallId, ...(row ? row.wallIds : [])].filter(id => id && _ruCorner(id)))];
};
const uneven = () => corners().find(id => { const g = WandRoomUI.cornerGaps(id); return g.left && g.right && Math.abs(g.left.gap - g.right.gap) >= 0.05; });
const ends = () => { const own = corners().find(id => _ruCorner(id).off.includes(state.activeWallId)); return own || corners().find(id => _ruCorner(id).off.length); };
const corner = async (id, q) => { if (!id || !room('wand') || WandRoomUI.openSheet({ mode: 'corner', wallId: id }) === false) return null; return show(q); };
const canOpen = () => { const r = WandRoom.row(state, state.activeWallId); return !!r && r.closed && r.wallIds.length < WandRoom.MAX_WALLS && WandRoom.closingGap(state, state.activeWallId) > WandRoom.MEET_CM; };
const R = () => WandRoomUI.sheet(), plan = () => (R() && R().plan ? R().plan() : WandForm.read()), named = (...w) => show(() => WandRoomPage.named(...w));
const up = (sel, lines) => {
if (!room('wand') || R().choose(sel) === false) return false;
if (lines && handy()) WandRoomPage.lines('zeilen');
return true;
};
const openWall = () => ({ wall: (plan().walls.find(w => w.id === state.activeWallId) || plan().walls[0]).id }), rooms = () => WandWalls.rooms(state), here = () => (WandWalls.active(state) || {}).roomId;
const old = () => !R(), canShape = () => !!R() && plan().walls.length === 1 && WandGeo.onlyA(plan()) === null, assumed = () => plan().walls.filter(w => !w.sure).length, gap = () => WandGeo.gap(plan());
const shaped = (name, also) => add('messen/waende', name, also, 'neu', { act: true, when: canShape, go: () => (canShape() && up(null) ? named(name) : null) });
add('messen/waende', 'Von oben', 'plan grundriss zeichnen ganzer raum zimmer', 'r29', { value: () => { const n = Math.max(1, WandWalls.list(state).length); return n === 1 ? '1 Wand' : `${n} Wände`; }, go: () => (!old() ? (up(null) ? show(() => $('#room-pane-wand .rp-scroll button')) : null) : room('wand') ? show('#room-pane-wand .rp-walls .rp-wall[aria-pressed="true"]') : null) });
shaped('Rechteck', 'viereck vier wände');
shaped('L-Form', 'winkelraum ecke');
add('messen/waende', 'Wand dazu', 'anfügen neue eine wand links rechts', 'r30 r31', { when: () => WandRoomUI.offers('right').length > 0, go: async () => (!WandRoomUI.offers('right').length ? null : !old() ? (up(null) && (WandRoomPage.named('Eine Wand') ? named('Eine Wand') : up(null, true) ? named(/^(Wand dazu, )?Rechts/, 'Wand dazu') : null)) : WandRoomUI.offers('right').length && room('wand') ? show('#room-pane-wand [data-room-add-side="right"]') : null) });
add('messen/waende', 'Mit eigenen Massen', 'breite höhe eingeben einzelne wand anfügen', 'neu', { when: () => !old() && WandRoomUI.offers('right').length > 0, go: () => (up(null, true) ? named('Mit eigenen Massen') : null) });
add('messen/waende', 'Länge der Wände', 'breite gemessen nachmessen angenommen', 'neu', { when: () => !old(), value: () => { const n = assumed(); return n ? `${n} angenommen` : 'Gemessen'; },
go: () => { if (!up(null)) return null; if (WandRoomPage.named(/^Wand \S+ messen/)) return named(/^Wand \S+ messen/); return up(openWall()) ? named(/^Länge|^\d/) : null; } });
add('messen/waende', 'Nach aussen', 'schieben verschieben parallel', 'neu', { when: () => !old() && plan().walls.length > 1, go: () => (up(openWall(), true) ? named('Nach aussen', /^Nach aussen/) : null) });
add('messen/waende', 'Höhe aller Wände', 'raumhöhe', 'neu', { when: () => !old(), value: () => { const h = [...new Set(plan().walls.map(w => len((w.id === '*' ? state : WandRoom.stateOf(state, w.id)).wall.height)))]; return h.length > 1 ? 'Verschieden' : h[0]; }, go: () => (up(null, true) ? named('Höhe', /^Höhe/) : null) });
add('messen/waende', 'Ecke', 'winkel grad zimmerecke vorsprung schräg', 'r32', { when: () => corners().length, value: () => { const id = corners()[0]; return id ? `${_ruNum(_ruCorner(id).angle)}°` : null; }, go: () => { const id = corners()[0]; return old() || !id ? corner(id, '#room-pane-wand [data-room-angle][aria-pressed="true"]') : up({ corner: id }) ? show(() => $('#room-pane-wand .rp-scroll [aria-pressed="true"]') || $('#room-pane-wand .rp-scroll button')) : null; } });
add('messen/waende', 'Aus drei Längen', 'winkel messen marke winkelmesser', 'neu', { when: () => !old() && corners().length > 0, go: () => (corners().length && up({ corner: corners()[0] }, true) ? named('Aus drei Längen') : null) });
add('messen/waende', 'Ecken anpassen', 'lücke offen geht nicht auf', 'neu', { act: true, when: () => !old() && gap() > 0, value: () => (gap() > 0 ? `${len(gap())} offen` : null), go: () => (gap() > 0 && up(null) ? named('Ecken anpassen', 'Nachmessen') : null) });
add('messen/waende', 'Raum schliessen', 'öffnen', 'r36', { when: () => (old() ? canOpen() || WandRoomUI.canClose() : plan().walls.length > 1), value: () => { const r = WandRoom.row(state, state.activeWallId); return r ? (r.closed ? 'Geschlossen' : 'Offen') : null; },
go: () => {
if (!old()) return !up(null) ? null : WandRoomPage.named('Raum schliessen') ? named('Raum schliessen') : up(null, true) ? named('Raum schliessen') : null;
const open = canOpen();
if ((!open && !WandRoomUI.canClose()) || !room('wand')) return null;
if (open) return show('#btn-room-open');
return WandRoomUI.openSheet({ mode: 'add', side: 'right' }) === false ? null : show('#room-pane-wand [data-room-take="close"]');
} });
const tied = () => { const id = state.activeWallId, k = id && R().how(id); return k === 'part' || (k === 'row' && plan().walls.length > 1) ? id : plan().walls.length > 1 ? plan().walls[0].id : null; };
const lying = (...how) => { if (old() || rooms().length < 2) return null; const l = rooms().map(r => r.id).filter(id => how.includes(R().lies(id))); return l.includes(here()) ? here() : l[0] || null; };
const flat = (id, q) => (room('wand') && R().flat(id) !== false ? (typeof q === 'string' ? named(q) : show(q)) : null), strayed = () => (old() ? null : R().stray());
const more = () => (!room('wand') ? null : !WandPlan.isFree() && R().canBehind() ? (R().behind() === false ? null : show(() => $('#room-pane-wand .rp-scroll button'))) : up(null) && WandRoomPage.named('Raum dazu') ? named('Raum dazu') : up(null, true) ? named('Raum dazu') : null);
const moreRooms = () => !old() && rooms().length < WandWalls.MAX_ROOMS;
add('messen/waende', 'Wand verbinden', 'lose ecke zusammen', 'neu', { act: true, when: () => !!strayed(), go: () => (strayed() && up({ wall: strayed() }) ? named('Verbinden') : null) });
add('messen/waende', 'Wand drehen', 'lose schräg', 'neu', { act: true, when: () => !!strayed(), go: () => (strayed() && up({ wall: strayed() }, true) ? named(/^15° rechts/) : null) });
add('messen/waende', 'Wohnung', 'alle räume grundriss übersicht', 'neu', { when: () => !old() && rooms().length > 1, value: () => `${rooms().length} Räume`, go: () => (rooms().length > 1 ? flat(undefined, () => $('#room-pane-wand .rp-scroll button')) : null) });
add('messen/waende', 'Raum dazu', 'neuer raum anbauen zimmer dahinter', 'neu', { act: true, when: moreRooms, go: more });
add('messen/waende', 'Dicke der Wand', 'wandstärke zwischen räumen', 'neu', { when: () => !!here() && ['at', 'off'].includes(!old() && rooms().length > 1 && R().lies(here())), value: () => { const p = rooms().find(r => r.id === here()).place; return p ? len(p.thick) : null; }, go: () => (room('wand') && up(null) && R().thick(here()) ? show('#rs-thick') : null) });
add('messen/waende', 'Räume trennen', 'lösen abstand', 'neu', { act: true, when: () => !!lying('at', 'off'), go: () => { const id = lying('at', 'off'); if (!id) return null; if (!room('wand') || R().flat(id) === false) return null; if (!WandRoomPage.named('Trennen') && handy()) WandRoomPage.lines('zeilen'); return named('Trennen'); } });
add('messen/waende', 'Raum drehen', '90 grad quer', 'neu', { act: true, when: () => !!lying('free'), go: () => (lying('free') ? flat(lying('free'), 'Drehen') : null) });
add('messen/waende', 'Türen ausrichten', 'passen nicht zusammen', 'neu', { act: true, when: () => !!lying('off'), go: () => (lying('off') ? flat(lying('off'), 'Ausrichten') : null) });
add('messen/waende', 'Wand abtrennen', 'einzeln lösen', 'r33', { act: true, when: () => (old() ? ends() : !!tied()), go: () => !old() ? (tied() && up({ wall: tied() }) ? named('Abtrennen') : null) : corner(ends(), () => $(`#room-pane-wand [data-room-separate="${CSS.escape(state.activeWallId)}"]`) || $('#room-pane-wand [data-room-separate]')) });
add('messen/waende', 'Abstand zur Ecke', 'angleichen beide seiten', 'r35', { act: true, when: uneven, value: () => { const id = uneven(), g = id && WandRoomUI.cornerGaps(id); return g ? `${len(g.left.gap)} und ${len(g.right.gap)}` : null; }, go: () => (old() ? corner(uneven(), '#room-pane-wand [data-room-equal]') : uneven() && up({ corner: uneven() }, true) ? named('Abstand zur Ecke') : null) });
add('messen/waende', 'Fläche', 'quadratmeter m2 grösse', 'neu', { when: () => !old() && plan().closed && WandGeo.area(plan()) > 0, value: () => { const m2 = WandGeo.area(plan()); return assumed() ? `etwa ${Math.round(m2)} m²` : `${m2.toFixed(1)} m²`; }, go: () => (up(null, true) ? named('Fläche', /^Fläche/) : null) });
add('messen/boden', 'Boden', 'parkett dielen fischgrat fliesen teppich beton', 'neu', { when: () => !old() && plan().closed, value: () => WandFloor.name(WandFloor.of(state)) || null, go: () => (up(null) && WandRoomPage.show('boden') !== false ? show(() => $('#room-pane-boden .rp-scroll [aria-pressed="true"]') || $('#room-pane-boden .rp-scroll button')) : null) });
const made = () => WandStuds.of() || WandStuds.blank(), board = () => made().material === 'drywall';
const answer = () => $('#room-pane-masse [data-studs="material:drywall"]');
const material = key => ($(`.rp-face[data-of="material"] [data-studs^="${key}"][aria-pressed="true"]`) || $(`.rp-face[data-of="material"] [data-studs^="${key}"]`));
const made_ = () => { if (!room('masse')) return false; WandBlatt.PAGES['messen/material'](); return true; };
const studs = async (page, q) => { if (made().material === 'solid' || !made_()) return null; if (!board()) return show(answer); WandRoomPage.showPage(page); return show(q); };
const word = m => (m ? WandStuds.MATERIALS.find(q => q[0] === m)[1] : null), soft = () => made().material !== 'solid';
add('messen/material', 'Woraus ist die Wand', 'beton ziegel klopfprobe trockenbau', 'r6 r4 w5', { value: () => { const m = word(made().material); return m && made().guess ? `${m}, wahrscheinlich` : m; }, go: () => (made_() ? show(() => $('#room-pane-masse [data-studs^="material:"][aria-pressed="true"]') || $('#room-pane-masse [data-studs^="material:"]')) : null) });
add('messen/material', 'Ständer suchen', 'dübel hohl', 'r7 r8', { when: soft, value: () => (board() ? `${made().found.length} gefunden` : null), go: () => studs('suchen', '#room-pane-masse [data-seek-set]') });
add('messen/material', 'Abstand der Ständer', 'raster', 'r9', { when: soft, value: () => { const v = board() && WandStuds.spacing(made()); return v ? WandStuds.short(v) : made().spacing === 0 ? 'Unklar' : null; }, go: () => studs('abstand', () => material('spacing:') || material('snap:') || $('#room-stud-abstand-box [data-studs][aria-pressed="true"]') || $('#room-stud-abstand-box [data-studs]') || $(':is(#room-stud-abstand-box, .rp-face[data-of="material"]) .rp-fixed')) });
add('messen/material', 'Art der Ständer', 'profil', 'r10', { when: soft, value: () => (board() ? { wood: 'Holz', metal: 'Metall', unknown: 'Unklar' }[made().kind] : null), go: () => studs('wand', () => material('kind:') || $('#room-stud-wand-box [data-studs^="kind:"][aria-pressed="true"]') || $('#room-stud-wand-box [data-studs^="kind:"]')) });
add('messen/material', 'Bilder auf Ständer rücken', 'halt tragfähig', 'r11', { act: true, when: board, go: () => (board() && WandStuds.suggest() ? page('staender', '#ort-staender [data-studs^="shift:"]') : null) });
add('messen/einheit', 'Einheit', 'inch fuss', 'r5 w6', { value: () => (WandUnits.isImperial() ? 'Zoll' : 'cm'), go: () => (room('einheit') ? show('#room-pane-einheit .room-unit[aria-pressed="true"]') : null) });
const space = async () => {
closeOver();
if (WandHangMode.on()) WandHangMode.close();
if (!Wand3D.active) { if (!design()) return false; await WandFull.look('3d'); }
return Wand3D.active;
};
add('3d', '3D', 'raum räumlich', 'r48', { value: () => onOff(Wand3D.active), go: async () => ((await space()) ? show('#wall3d-stage') : null) });
add('3d', 'Umschauen', 'bewegen sensor', 'r50', { act: true, go: async () => ((await space()) ? show('#btn-look') : null) });
add('3d', 'In die Ecke', 'schauen eck nachbarwand', 'neu', { act: true, when: () => ['left', 'right'].some(s => WandRoom.neighbours(state, state.activeWallId)[s]), go: async () => ((await space()) ? show('#btn-look-corner') : null) });
add('3d', 'Tag und Abend', 'licht lampe nacht dunkel dämmerung stimmung', 'neu', { value: () => (WandAbend.on() ? 'Abend' : 'Tag'), go: async () => ((await space()) ? show('#btn-light') : null) });
add('3d', 'Von vorn', 'drehen zurück', 'r49', { go: async () => { if (!(await space())) return null; Wand3D.lookStop(); await WandFull.look('3d'); return show('#wall3d-stage'); } });      // its button is there only after a turn, so it is done here
})();
(function () {
'use strict';
const rows = window.WandFindRows = window.WandFindRows || [];
const $ = q => document.querySelector(q);
const seen = el => !!el && el.checkVisibility({ visibilityProperty: true });
const frame = () => new Promise(r => requestAnimationFrame(r));
const hiddenPage = () => document.visibilityState === 'hidden';
async function until(get, ms = 1200) {
for (const end = performance.now() + ms; ;) {
const v = get();
if (v || performance.now() > end || hiddenPage()) return v || null;
await frame();
}
}
async function shown(q) {
const el = await until(() => { const e = typeof q === 'function' ? q() : $(q); return seen(e) ? e : null; });
if (!el) return null;
el.scrollIntoView({ block: 'center', inline: 'nearest' });      // not at the edge: there the sign with the number of open points lies over the sheet
let was = '', still = 0;
for (const end = performance.now() + 1500; still < 4 && performance.now() < end && !hiddenPage();) {
const r = el.getBoundingClientRect(), now = `${r.left}|${r.top}|${r.width}`;
still = now === was ? still + 1 : 0; was = now;
await frame();
}
return el.isConnected ? el : null;
}
function clear() {
if ($('#home-first')) WandFirst.close();
$('#wand-ask')?._answer('cancel');
WandHome.dotsShut();
if (isContextMenuOpen()) closeContextMenu();
closeFloatingMenus();
closeNudgeModal();
$('#insight-view')?.remove();
for (const ov of WandDialogs.openOverlays().reverse()) document.getElementById(WandDialogs.REGISTRY[ov.id].close)?.click();
WandImagePool._toastDismiss();
}
function atWall() {
clear();
const busy = WandHangMode.on() || WandRoomPage.on || (window.Wand3D && Wand3D.wanted()) || WandSelect.on || WandList.on();
if (busy) WandHome.step('design');
clear();                                                    // on the way out of "Hängen" the question about two rules can come
return !WandRoomPage.on && !WandHangMode.on();
}
const row = (key, name, also, ids, more) => rows.push({ key: `${key}:${name}`, name, also, ids: ids.split(' '), needs: null, value: () => null, ...more });
const safe = f => () => { try { return f() ?? null; } catch { return null; } };
async function page(name, q) {
return atWall() && WandOrt.page(name) ? shown(q) : null;
}
async function panel(part, q) {
if (!atWall()) return null;
WandHome.act(`part:${part}`);
return shown(q);
}
function oldPanel(q) {
const away = $(q).closest('.profile-hidden');
return panel('project', () => {
if (away) { away.classList.remove('profile-hidden'); if (away.tagName === 'DETAILS') away.open = true; }
return $(q);
});
}
const ideaList = () => WandVariants.list(state);
const wallList = () => WandWalls.list(state);
const projectList = () => WandProjects.getProjectIndex();
const saved = () => !!(state.project && state.project.currentProjectId);
row('ort', 'Ganzer Raum', 'alle wände nebeneinander', 'r39 w29', {
value: safe(() => (WandRoomUI.whole() ? 'Alle Wände' : 'Diese Wand')),
when: () => !!WandRoom.row(state, state.activeWallId),
go: () => (WandRoom.row(state, state.activeWallId) ? (atWall() && WandOrt.open() ? shown(() => [...document.querySelectorAll('#blatt button')].find(b => /^(Raum|Nur diese)$/.test(b.textContent.trim()))) : null) : null),
});
row('ort/waende', 'Wand', 'wechseln andere', 'r37 r38 w42', {
value: safe(() => { const w = WandWalls.active(state); return w ? WandHome.wallName(w) : 'Wand A'; }),
go: () => page('waende', () => $('#ort-waende [data-ort-wall]:not([aria-current])') || $('#ort-waende [data-ort-wall]')),
});
const roomNow = () => { const w = WandWalls.active(state); return (w && WandWalls.rooms(state).find(q => q.id === w.roomId)) || null; };
row('ort/waende', 'Raum', 'wechseln küche zimmer', 'neu', {
value: safe(() => (roomNow() ? roomNow().name : null)),
go: () => page('waende', () => $('#ort-waende .hs-card:not(:has([aria-current])):not(.is-new) .hs-tap') || $('#ort-waende [data-ort="room-new"]') || $('#ort-waende .hs-tap')),
});
row('ort/waende', 'Neuer Raum', 'zimmer', 'r37', {
act: true,
value: safe(() => { const w = WandWalls.active(state), r = w && WandWalls.rooms(state).find(q => q.id === w.roomId); return r ? r.name : null; }),
when: () => WandWalls.rooms(state).length < WandWalls.MAX_ROOMS && wallList().length < WandWalls.MAX_WALLS,
go: () => { const q = WandFindRows.find(r => r.key === 'messen/waende:Raum dazu'); return WandRoomUI.sheet() && q ? q.go() : page('waende', '#ort-waende [data-ort="room-new"]'); },
});
row('ort/waende', 'Raum umbenennen', 'zimmer name', 'neu', { when: () => !!roomNow(), value: safe(() => (roomNow() ? roomNow().name : null)), go: () => (roomNow() ? page('waende', '#ort-waende [data-ort="room-rename"]') : null) });
row('ort/waende', 'Raum löschen', 'zimmer entfernen', 'neu', { act: true, when: () => WandWalls.rooms(state).length > 1, go: () => (WandWalls.rooms(state).length > 1 ? page('waende', '#ort-waende [data-ort="room-delete"]') : null) });
row('ort/waende', 'Umbenennen', 'wand raum name', 'r37', {
value: safe(() => { const w = WandWalls.active(state); return w ? WandHome.wallName(w) : 'Wand A'; }),
go: () => page('waende', '#ort-waende [data-ort="wall-rename"]'),
});
row('ort/waende', 'Wand löschen', 'raum entfernen', 'r37', {
act: true,
when: () => wallList().length > 1,
go: () => (wallList().length > 1 ? page('waende', '#ort-waende [data-ort="wall-delete"]') : null),
});
const ideaName = safe(() => { const l = ideaList(), i = l.findIndex(v => v.id === state.activeVariantId); return i < 0 ? 'Idee A' : WandHome.ideaName(l[i], i); });
row('ort/ideen', 'Idee', 'variante entwurf', 'b75 w42', {
value: ideaName,
go: () => page('ideen', () => $('#ort-ideen .hs-card:not(:has([aria-current])):not(.is-new) .hs-tap') || $('#ort-ideen [data-ort="idea-new"]')),
});
row('ort/ideen', 'Vergleichen', 'nebeneinander', 'b77', {
value: safe(() => (ideaList().length > 1 ? `${ideaList().length} Ideen` : null)),
when: () => ideaList().length > 1,
go: () => (ideaList().length > 1 ? page('ideen', '#ort-ideen [data-ort="idea-compare"]') : null),
});
row('ort/ideen', 'Zwei Ideen mit Schieber', 'vergleichen übereinander vorher nachher wischen', 'neu', {
when: () => ideaList().length > 1,
go: () => (ideaList().length > 1 ? page('ideen', '#ort-ideen [data-ort="idea-compare"]') : null),
});
row('ort/ideen', 'Umbenennen', 'name', 'b76', {
value: ideaName,
when: () => ideaList().length > 0,                          // before the first "Neue Idee" there is nothing that could hold a name
go: () => (ideaList().length ? page('ideen', '#ort-ideen [data-ort="idea-rename"]') : null),
});
row('ort/ideen', 'Idee löschen', 'variante entfernen', 'b76', {
act: true,
when: () => ideaList().length > 1,                          // the last idea is the wall itself
go: () => (ideaList().length > 1 ? page('ideen', '#ort-ideen [data-ort="idea-delete"]') : null),
});
const projectName = safe(() => (state.project && state.project.currentProjectName) || 'Unbenanntes Projekt');
row('ort/projekte', 'Projekt', 'öffnen wechseln', 'w10 w12', {
value: projectName,
go: () => page('projekte', () => $('#ort-projekte .hs-card:not(:has([aria-current])):not(.is-new) .hs-tap') || $('#ort-projekte .hs-tap')),
});
row('ort/projekte', 'Neues Projekt', 'anlegen', 'w11', { act: true, go: () => page('projekte', '#ort-projekte [data-ort="project-new"]') });
row('ort/projekte', 'Umbenennen', 'name', 'w13', { value: projectName, when: saved, go: () => page('projekte', '#ort-projekte [data-ort="project-rename"]') });
row('ort/projekte', 'Kopie daneben', 'duplizieren', 'w14', { act: true, when: saved, go: () => page('projekte', '#ort-projekte [data-ort="project-copy"]') });
row('ort/projekte', 'Als Kopie weiter', 'speichern unter', 'w15', { act: true, go: () => page('projekte', '#ort-projekte [data-ort="project-save-as"]') });
row('ort/projekte', 'Projekt löschen', 'entfernen', 'w17', { act: true, when: saved, go: () => page('projekte', '#ort-projekte [data-ort="project-delete"]') });
row('ort/sichern', 'Gespeichert', 'stand konflikt', 'w8 w9', {
when: safe(() => seen($('#save-state')) || !!WandProjects.savedText()),
value: safe(() => WandProjects.savedText().replace('Gespeichert: ', '') || (WandAutosave.on() ? 'Von selbst' : null)),
go: () => (seen($('#save-state')) && atWall() ? shown('#save-state') : page('sichern', '#home-saved')),      // while saving fails, the answers are behind the words in the header
});
row('ort/sichern', 'Jetzt speichern', 'sofort', 'w16', { act: true, go: () => page('sichern', '#ort-sichern [data-ort="save-now"]') });
row('ort/sichern', 'Als Datei sichern', 'exportieren herunterladen', 'w18', { act: true, go: () => page('sichern', '#ort-sichern [data-ort="save-file"]') });
row('ort/sichern', 'Mit allen Bildern sichern', 'backup', 'w20', { act: true, go: () => page('sichern', '#ort-sichern [data-ort="save-all"]') });
row('ort/sichern', 'Datei öffnen', 'importieren zurückholen wiederherstellen', 'w19 w21', { act: true, go: () => page('sichern', '#ort-sichern [data-ort="save-open"]') });
row('ort/sichern', 'Platz für Bilder', 'speicher voll bereinigen', 'w22', {
act: true,
value: safe(() => $('#pm-storage-text').textContent.trim() || null),      // the browser tells the space only later: null until "Sichern" or "Alle Projekte" was open once
go: async () => { await WandProjects.updateStorageInfo(); return page('sichern', '#ort-sichern [data-ort="save-tidy"]'); },      // told first, else the page is drawn anew under the row
});
row('ort/einstellungen', 'Aussehen', 'dunkel nacht', 'w32', {
value: safe(() => ({ light: 'Hell', dark: 'Dunkel' }[WandTone.get()] || 'Wie das Gerät')),
when: () => WandTone.on(),
go: () => (WandTone.on() ? page('einstellungen', '.home-tone [aria-pressed="true"]') : null),
});
row('ort/einstellungen', 'Ton bei fertigem Plan', 'klang geräusch stumm leise', 'w50', {
value: safe(() => (WandSpiel.sound() ? 'An' : 'Aus')),
go: () => page('einstellungen', '#ort-einstellungen [data-ort="sound"]'),
});
row('ort/einstellungen', 'Nutzung messen', 'statistik bericht ansehen', 'w33 w34 w47', {
value: safe(() => (WandInsight.allowed() ? 'An' : 'Aus')),
go: () => page('einstellungen', '#ort-einstellungen [data-ort="insight-on"]'),
});
row('ort/einstellungen', 'Datenschutz', 'daten', 'w35', {
when: () => WandPlan.isFree(),                              // only Gratis says a word about it today
go: () => (WandPlan.isFree() ? page('einstellungen', '#ort-einstellungen .home-local') : null),
});
row('ort/einstellungen', 'Schritt der Pfeiltasten', 'tastatur', 'w48', {
value: safe(() => WandUnits.screenLength(state.ui.nudge.smallCm)),
go: () => { if (!atWall()) return null; openNudgeModal(); return shown('#nudge-small'); },
});
row('ort/einstellungen', 'Prüftoleranz', 'genau profil löser', 'w49', {
value: safe(() => `${$('#tolerance-input').value} mm`),
go: () => oldPanel('#tolerance-input'),
});
row('ort/einstellungen', 'Werkliste', 'csv tabelle import', 'w49', { act: true, go: () => oldPanel('#btn-works-import') });
row('ort/hilfe', 'Ausprobieren', 'tour anleitung', 'w7', {
act: true,                                                  // on an empty wall it hangs three pictures
value: safe(() => (WandTour.running() ? 'Läuft' : null)),
go: () => (WandTour.running() ? (atWall() ? shown('#home-tour') : null) : page('hilfe', '#ort-hilfe [data-ort="tour"]')),
});
row('ort/hilfe', 'Tasten', 'tastatur kürzel', 'w44 b14 b85 r52', { when: () => false, go: () => null });      // no page of the app lists them
row('ort/hilfe', 'Startseite', 'preise fragen', 'w46', { when: () => false, go: () => null });                // no way leads from the app to start.html
row('ort/pass', 'Der Pass', 'gratis sperre preis kosten', 'w36', {
value: safe(() => (WandPlan.isFree() ? 'Gratis' : null)),
when: () => WandPlan.isFree(),
go: () => (WandPlan.isFree() ? page('pass', '#ort-pass .or-say') : null),
});
const head = q => { clear(); if (WandHangMode.on() && !atWall()) return null; return shown(q); };
row('kopf', 'Rückgängig', 'zurück', 'b82 w2 w41', { act: true, when: () => !$('#btn-undo').disabled, go: () => head('#btn-undo') });
row('kopf', 'Wiederholen', 'nochmals vor', 'b83 w3', {
act: true, when: () => !$('#btn-redo').disabled,
go: () => ($('#btn-redo').disabled ? null : head('#btn-redo')),
});
row('kopf', 'Zurück-Geste', 'wischen', 'w45 w4', { when: () => false, go: () => null });      // a gesture: nothing on the screen does it
row('kopf', 'Messen, Gestalten, Hängen', 'modus wechseln', 'w1', {
value: safe(() => $('#home-steps [aria-current]').textContent),
go: () => { clear(); return shown('#home-steps [aria-current]'); },
});
})();
(function () {
const $ = (q, from = document) => from.querySelector(q), $$ = q => [...document.querySelectorAll(q)];
const seen = e => !!e && e.checkVisibility({ visibilityProperty: true });
const first = (...qs) => qs.flatMap($$).find(seen) || null;
const wait = ms => new Promise(done => setTimeout(done, ms));
const safe = (fn, or = null) => () => { try { const v = fn(); return v === undefined ? or : v; } catch { return or; } };
const root = '#hang-mode:not([data-gone])', G = () => WandGuide.session();
async function still(find) {
let e = null, was = '', same = 0;
for (let i = 0; i < (e ? 50 : 20) && same < 4; i++) {
await wait(30);
e = find();
const r = e && e.getBoundingClientRect(), now = r ? [r.left, r.top, r.width, r.height].map(Math.round).join() : '';
same = now && now === was ? same + 1 : 0; was = now;
if (same === 2 && !e.closest('.export-actions')) e.scrollIntoView({ block: e.closest('.export-modal, .hm-body') ? 'center' : 'nearest' });      // there the buttons stand over the lower edge; they are always in sight, and scrolled to they would take the chosen format out of it
}
return seen(e) ? e : null;
}
function clear() {
if ($('#home-level')) WandLevel.close();
for (const d of $$('dialog[open]')) d.close();
if ($('#warn-page')) WandBlatt.rest();
const ask = $('#wand-ask'); if (ask && ask._answer) ask._answer('cancel');
for (let n = 0, ov; n < 6 && (ov = WandDialogs.top()); n++) WandDialogs.close(ov);
}
function toWall() { clear(); WandHome.step('design'); return !WandRoomPage.on && !WandHangMode.on(); }
const free = kind => () => (WandPlan.isFree() ? kind : null);
function refused(kind) { clear(); WandPlan.refuse(kind); return still(() => $('#blatt #ort-pass .or-say') || $('#pass-overlay').firstElementChild); }
const can = safe(() => !WandGuide.blocked(), false);
const main = () => first(`${root} .hm-body .is-main`, `${root} .hm-choices button`, `${root} .hm-body button`);
const ahead = () => (['material', 'knock', 'fastener', 'hook', 'leveling', 'place', 'nothing', 'off', 'width', 'widthDiff', 'cross', 'line'].includes($(root).dataset.screen) ? first(`${root} .hm-body h1`, `${root} .hm-item`) : null);
function show(change) { WandHangMode._waits = false; WandHangMode._row = null; change(); WandHangMode.render('.is-main'); }
async function hang(then, find) {
if (WandPlan.isFree()) return refused('hang');
if (!can()) return null;
clear();
if (!WandHangMode.on()) {
WandHome.step('hang');
const page = WandWarn._page();
if (page) {
page.addEventListener('close', () => setTimeout(() => { if (WandHangMode.on()) then(); }, 0));
return still(() => first('#warn-page [data-warn-go]', '#warn-page .warn-row'));
}
if (!WandHangMode.on()) return null;
}
then();
return still(find);
}
const kind = () => WandGuide.screen().kind;
const part = (i, act) => ({
go: () => hang(() => show(() => { if (G().sub) WandGuide.cancel(); if (WandGuide.step() !== i) WandGuide.toTab(i); }), () => first(`${root} .hm-body ${act}`, `${root} .hm-steps [data-note="${i}"]`)),
});
const states = () => state.frames.map(f => WandMounting.status(f).state);
const count = (...which) => { const n = states().filter(s => which.includes(s)).length; return n || null; };
const openItem = () => WandGuide.items().pics.find(p => WandGuide.stateOf(p) === 'open');
const danger = () => WandGuide.items().pics.find(p => WandGuide.stateOf(p) === 'open' && p.holes.holes.some(h => h.findings.some(q => q.level === 'danger')));
const pick = item => show(() => { if (G().sub) WandGuide.cancel(); const p = item(); if (p) WandGuide.pick(p.id); });
function sofa() {
const a = WandMounting.get(state).answers, z = WandGuide.place().z, notes = WandGuide.notes();
if (notes.some(n => n.what === 'shift')) { WandGuide.reopen('place'); return; }      // only then: for every other answer it would delete it
if (notes.some(n => n.what === 'missing')) { G().sub = { kind: 'missing' }; return; }
G().sub = null; G().later.place = false;
if (!(a && z && a.zoneId === z.id)) {                      // not asked yet: its question comes after the two about the tools, they come again
const was = { ...G().later };
G().later.fastener = G().later.leveling = true;
if (['place', 'nothing', 'off'].includes(kind())) return;
Object.assign(G().later, was);
}
if (z) WandGuide.placeForm();                               // answered already, or not asked because the pictures are not over its middle
}
const rail = () => WandRail.isRail(state), holes = safe(() => (state.frames.length > 0 || WandLedge.list(state).length > 0) && (!rail() || !!WandRail.toScrew(state)), false), cords = safe(() => rail() && state.frames.length > 0, false);
async function plan(view) {
clear();
if (WandHangMode.on()) WandHangMode.close();
if (WandRoomPage.on && !WandRoomPage.leave()) return false;
if (WandHome._sheet && !WandFull.wide()) WandHome.tool(null, true);
try { await WandExport.load(); } catch { return false; }
WandExport.openExportModal();
if (view === 'more') WandWays.show('more', 'printshop');
return true;
}
const inPlan = (view, may, find) => async () => (WandPlan.isFree() ? refused('export') : (!may || may()) && await plan(view) ? still(find) : null);
const way = id => inPlan('ways', id === 'plan' ? null : ['rail', 'railcsv'].includes(id) ? cords : holes, () => first(`#export-ways [data-way="${id}"]:enabled`, '#export-ways .ways-state'));      // locked: what locks it, with the way there
const format = may => inPlan('more', may, () => first('#btn-export-go:enabled', '#export-warning', '#btn-export-go'));
const warnOpen = () => WandWarn.open_().length, len = cm => WandUnits.formatLength(cm);
async function points(any, ...find) {
if (!toWall()) return null;
try { await WandExport.load(); } catch { return null; }
WandWarn.check();
return any() && WandWarn.open(null, null, true) ? still(() => first(...find)) : null;
}
const row = (key, also, ids, more) => { const r = { key, name: key.slice(key.indexOf(':') + 1), also, ids, needs: null, ...more }; r.value = safe(more.value || (() => null)); if (more.when) r.when = safe(more.when, false); WandFindRows.push(r); };
const some = () => state.frames.length > 0 || WandLedge.list(state).length > 0;
row('haengen:Loslegen', 'aufhängen bohren montage start', ['h1', 'h2', 'h29', 'w25', 'h33'], { locked: free('hang'), when: can,
value: () => { const n = count('hung'); return n ? `${n} von ${state.frames.length} hängen` : null; }, go: () => hang(() => {}, main) });
row('haengen:Gerade?', 'wasserwaage', ['h24'], { locked: free('hang'), when: () => WandLevel.available() && can(),
go: () => (WandPlan.isFree() ? refused('hang') : !WandLevel.available() ? null
: hang(() => { if (!first(`${root} [data-hang="level"]`)) WandLevel.open(); }, () => first('#home-level .level-done', `${root} [data-hang="level"]`))) });      // no wait before it: an iPhone gives the sensor only right after a tap
row('haengen/drucken:Plan mit allen Massen', 'pdf laden exportieren drucker', ['h36', 'h38', 'w23'], { locked: free('export'), act: true, go: way('plan') });      // always: without a picture the page says what is missing, as the button in the header did before job 112
row('haengen/drucken:Bohrkarten', 'schablone', ['h41', 'w24'], { locked: free('export'), act: true, when: holes, go: way('cards') });
row('haengen/drucken:Schablone 1:1', 'druckerei plot gross', ['h42', 'w24'], { locked: free('export'), act: true, when: holes, go: format(holes) });
row('haengen/drucken:Messanleitung', 'pdf', ['h43', 'w24'], { locked: free('export'), act: true, when: holes, go: way('noprintpdf') });
row('haengen/drucken:Tabelle', 'csv excel bohrtabelle', ['h44', 'w24'], { locked: free('export'), act: true, when: () => holes() || cords(), go: () => way(holes() ? 'csv' : 'railcsv')() });      // on a wall with a gallery rail only: the list of its cords
row('haengen/drucken:Seile und Haken', 'montageblatt galerieschiene seilliste', ['h48', 'h49'], { locked: free('export'), act: true, when: cords, go: way('rail') });
row('haengen/drucken:Welche Wände', 'raum', ['h47'], { locked: free('export'), when: () => some() && (WandRoom.row(state, state.activeWallId) || { wallIds: [] }).wallIds.length > 1,
value: () => ($('input[name="export-scope"][value="all"]').checked ? 'Alle' : 'Diese'), go: inPlan('ways', some, () => first('#export-scope .export-scope-row')) });
row('haengen/drucken:Nur gewählte Bilder', 'auswahl', ['h45'], { locked: free('export'), needs: 'picture', when: () => state.frames.length > 0,
value: () => (WandExport._loadExportOptions && WandExport._loadExportOptions().selectedOnly ? 'Ein' : 'Aus'),
go: () => {
if (!WandPlan.isFree() && state.frames.length && !state.selectedFrameIds.size) { if (!toWall()) return null; selectFrame(state.frames[0].id); }
return inPlan('ways', () => state.frames.length > 0, () => { const c = $('#export-sel-only').closest('label'); return seen(c) ? c : null; })();
} });
row('haengen/drucken:Land', 'sicherheit regeln', ['h46'], { locked: free('export'),
value: () => WandSafety.COUNTRIES[WandSafety.country(state)].label, go: inPlan('ways', null, () => first('#export-safety .safety-picks [aria-pressed="true"]', '#safety-country')) });
row('haengen/masse:Alle Masse', 'ohne drucker bildschirm liste', ['h39', 'h40'], { when: () => state.frames.length > 0,
go: () => {
if (!state.frames.length || !toWall()) return null;
if (window.WandMenue && WandMenue.on()) return WandBlatt.show('haengen') && WandMenue.more('haengen', 'Tabelle') ? still(() => first('#mn-box .list-item')) : null;      // phone and tablet: a tab of "Mehr"
return WandBlatt.show('haengen') && WandBlatt.page('haengen', 'Masse', WandList.lend()) ? still(() => first('#blatt .list-item')) : null;      // on a wide screen the figures on the wall itself are "Masse" of the wall
} });
const pictures = () => can() && WandGuide.wall().frames.length > 0, fastener = () => WandMounting.get(state).fastener;
function tool(page, may, act) {
if (WandPlan.isFree()) return refused('hang');
clear();
if (WandHangMode.on()) WandHangMode.close();
const tab = page === 'hoehe' && window.WandMenue && WandMenue.on();        // there it is a tab of "Mehr"
if (tab && !toWall()) return null;                                       // from "Messen" there is no such tab
return may() && (tab ? WandBlatt.show('haengen') && WandMenue.more('haengen', 'Höhe') : WandOrt.page(page)) ? still(() => first(`#ort-${page} [data-ort="${act}"]`)) : null;
}
row('haengen/womit:Befestigung', 'dübel', ['h3', 'h6'], { locked: free('hang'), when: pictures, value: () => { const f = fastener(); return f ? WandMounting.FASTENERS[f.kind] : null; },
go: () => tool('womit', pictures, `fast-${(fastener() || { kind: 'nail' }).kind}`) });
row('haengen/womit:Mass des Hakens', 'mulde', ['h4'], { locked: free('hang'), when: pictures, value: () => { const f = fastener(); return f && f.kind === 'hook' ? len(f.hookCm) : null; },
go: () => hang(() => show(WandGuide.askHook), () => first('#hm-hook')) });
row('haengen/hoehe:Höhe mit', 'werkzeug', ['h5', 'h6'], { locked: free('hang'), when: can, value: () => ({ level: 'Wasserwaage', laser: 'Laser' }[WandGuide.leveling()] || null),
go: () => tool('hoehe', can, `by-${WandGuide.leveling() === 'laser' ? 'laser' : 'level'}`) });
const line = () => can() && WandGuide.leveling() === 'laser' && !!WandGuide.reference();      // without a first cross there is nothing to set it at
row('haengen/hoehe:Laserlinie', 'einstellen', ['h20'], { locked: free('hang'), when: line, go: () => (WandPlan.isFree() || line() ? hang(() => show(WandGuide.lineAgain), () => first(`${root} [data-hang="line-set"]`)) : null) });
row('haengen/vorher:Breite der Wand', 'bestätigen treffen', ['h9', 'h10', 'w39', 'h34'], { value: () => (WandReady.widthSure(state) ? 'Stimmt' : WandMounting.otherWidth(state) != null ? 'Anders' : 'Offen'),
go: () => {
if (!WandPlan.isFree() && can()) return hang(() => show(() => WandGuide.reopen('width')), main);
if (!toWall()) return null;
if (rail() || WandReady.status().ask === 'width') { WandReady.ask(); return still(() => first('#home-ready .btn-primary')); }
WandRoomPage.enter('masse');
return still(() => first('#room-wall-width'));
} });
row('haengen/vorher:Sofa', 'möbel fehlt', ['h7', 'h8'], { locked: free('hang'), when: () => can() && (!!WandGuide.place().z || !['none'].includes(WandMounting.get(state).answers)) && WandGuide.wall().frames.length > 0,
value: () => { const a = WandMounting.get(state).answers, z = WandGuide.place().z; if (a === 'other') return 'Fehlt im Plan'; if (a === 'none' && !z) return 'Kein Möbel'; if (!a || !z || a.zoneId !== z.id) return 'Offen'; return Math.abs((a.measured.left + a.measured.right) / 2 - (z.x + z.width / 2)) <= WandGuide.tol() + 1e-6 ? 'Steht so' : 'Anders'; },
go: () => hang(() => show(sofa), () => (['place', 'placeForm', 'nothing', 'missing', 'shift', 'off'].includes($(root).dataset.screen) ? main() : null)) });
row('haengen/reihenfolge:Reihenfolge', 'montage', ['h53'], { when: () => false, value: () => (((WandExport._loadExportOptions && WandExport._loadExportOptions().installOrder) || $('#export-install-order').value) === 'left-to-right' ? 'Von links' : 'Aus der Mitte'),
go: () => null });                                          // its field is hidden in Zuhause (theme-home.css); a saved choice still counts
row('haengen/offen:Offene Punkte', 'warnung prüfen fehler', ['b86', 'h30', 'h32', 'h35', 'h37', 'w25'], { when: () => state.frames.length > 0, value: () => (WandWarn._list && state.frames.length ? (warnOpen() ? `${warnOpen()} offen` : 'Keine') : null),
go: () => (state.frames.length ? points(() => true, '#warn-page [data-warn-go]', '#warn-page .warn-row', '#warn-page footer button', '#warn-page footer p', '#warn-page [data-warn-measure]', '#warn-page .warn-lead') : null) });
const leavable = () => WandWarn.open_().some(p => !p.stop || p.hole) || (WandWarn._list || []).some(p => p.ok);
row('haengen/offen:So lassen', 'ignorieren gewollt', ['h31'], { act: true, when: leavable, value: () => { const n = (WandWarn._list || []).filter(p => p.ok).length; return n ? `${n} gelassen` : null; },
go: () => (state.frames.length ? points(leavable, '#warn-page [data-warn-ok]', '#warn-page [data-warn-ask]', '#warn-page [data-warn-back]') : null) });
row('haengen/schritte:Anzeichnen', 'kreuz masse', ['h11', 'h12', 'h13', 'h14', 'h15', 'h16', 'h19'], { locked: free('hang'), when: can, value: () => { const n = count('open'); return n && `${n} offen`; }, ...part(0, '[data-hang="marked"]') });
row('haengen/schritte:Kontrollieren', 'prüfen stimmt nicht', ['h21', 'h22'], { locked: free('hang'), when: can, value: () => { const n = count('marked'); return n && `${n} angezeichnet`; }, ...part(1, '.hm-row') });
row('haengen/schritte:Bohren', 'hängt poster', ['h23', 'h26', 'h25'], { locked: free('hang'), when: () => can() && count('checked') > 0, value: () => { const n = count('checked'); return n && `${n} bereit`; }, ...part(2, '[data-hang="hung"]') });
row('haengen/schritte:Hier nicht bohren', 'strom gefahr', ['h17'], { locked: free('hang'), when: () => can() && !!danger(), value: () => { const n = count('putOff'); return n && `${n} festgelegt`; }, go: () => (WandPlan.isFree() || danger() ? hang(() => pick(danger), () => first(`${root} .hm-warn`) || ahead()) : null) });
row('haengen/schritte:Hängt schon', 'fertig', ['h18'], { locked: free('hang'), when: () => can() && !!openItem(), value: () => { const n = count('hung'); return n && `${n} hängen`; },
go: () => (WandPlan.isFree() || openItem() ? hang(() => { if (WandHangMode._waits || !first(`${root} [data-hang="already"]`)) pick(openItem); }, () => first(`${root} [data-hang="already"]`) || ahead()) : null) });
const later = [`${root} .hm-body [data-hang$="later"]`, `${root} .is-notes button`, `${root} [data-hang="all"]`];
row('haengen/schritte:Später', 'zurückgestellt', ['h27', 'h28'], { locked: free('hang'), when: can,
go: () => hang(() => { if (WandHangMode._waits || !first(...later)) pick(openItem); }, () => first(...later) || ahead()) });
})();
