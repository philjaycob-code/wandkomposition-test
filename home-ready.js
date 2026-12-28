window.WandReady = window.WandReady || {};
WandReady.KEY = 'wandkomposition.ui.readyShown';
WandReady._was = null;            // the last look (null: not looked yet): 0 not ready, 1 only the width is missing, 2 a picture is not whole on the wall, 3 ready
WandReady._ctx = null;            // the project, wall and idea of that look
WandReady._visit = new Set();     // shown in this visit, for projects without an id
WandReady._asked = new Set();     // asked for the width in this visit
WandReady._waiting = false;       // the plan's scripts are on their way
WandReady.widthSure = s => Math.abs((s.wall.widthConfirmed || 0) - s.wall.width) < 0.01 && WandMounting.otherWidth(s) == null;
WandReady.status = function () {
const frames = state.frames;
if (!frames.length || (window.WandRail && WandRail.isRail(state))) return { ready: false };
const st = f => window.WandHardware ? WandHardware.frameStatus(f) : 'unmeasured';
const up = f => WandExport.hangs(f, state), ready = !frames.every(up) && frames.every(f => up(f) || !(window.WandHang && WandHang.assumed(f)) && (st(f) === 'measured' || st(f) === 'standing'));        // what hangs already asks for nothing
if (!ready) return { ready: false };
if (!WandExport.ready) return { ready: null };
const out = WandReady.outside(), sure = WandReady.widthSure(state), bad = WandExport.wallCheck(state).critical;
const lock = bad.filter(i => !(out.length && ['frame-outside-wall', 'drill-point-outside-wall', 'frame-above-slope'].includes(i.type)));      // what is outside is said by name
if (lock.length) return lock.every(i => i.measured && !i.also) && WandMounting.otherWidth(state) != null ? { ready: false, ask: 'width' } : { ready: false };      // only the measured width is in the way: then that is the question (RS-1)
if (out.length && sure) return { ready: false, ask: 'outside', out };
const holes = frames.filter(f => !up(f) && st(f) === 'measured').reduce((k, f) => k + getFrameDrillMounts(f).length, 0);
const top = Math.min(...frames.map(f => f.y)), bottom = Math.max(...frames.map(f => f.y + f.height));
return { ready: sure, holes, middle: state.wall.height - (top + bottom) / 2, ...(sure ? {} : { ask: 'width' }) };
};
WandReady.outside = function (but) {
const wall = WandMounting.asMeasured(state).wall, hits = [...WandChecks.outside(state.frames, wall, but), ...WandChecks.outside(window.WandLedge ? WandLedge.list(state) : [], wall)]
.map(h => ({ ...h, up: !!(WandExport.hangs && WandExport.hangs(h.i, state)), unknown: WandMounting.placeUnknown(h.i) }));
return [...hits.filter(h => !h.up), ...hits.filter(h => h.up)];
};
WandReady.thingsText = (wall = WandMounting.asMeasured(state).wall, put) => WandChecks.outsideText(WandChecks.outside(WandZones.list(put ? state : WandMounting.asMeasured(state)).filter(z => z.kind !== 'no-drill' && !(window.WandLedge && WandLedge.is(z))).map(put || (z => z)), wall));
WandReady.besidesAt = function (width, put) {
const wall = { ...state.wall, width };
return [WandReady.thingsText(wall, put), WandChecks.ideasOutsideText({ variants: state.variants, activeVariantId: state.activeVariantId, wall })].filter(Boolean).join(' ');
};
const _wrHere = () => `${state.activeWallId}|${state.activeVariantId}|${state.wall.width}`;
WandReady.narrowed = () => { WandReady._narrow = _wrHere(); WandReady._told = _wrInRoom() ? _wrHere() : null; };
WandReady._told = null;           // the width that was set in "Dein Raum": there a message has named what is outside
const _wrInRoom = () => !!window.WandRoomPage && WandRoomPage.on;
WandReady.seen = () => !!document.getElementById('home-ready') && !_wrInRoom();
WandReady._besides = () => [WandReady.thingsText(), WandReady._narrow === _wrHere() ? WandChecks.ideasOutsideText(state) : ''].filter(Boolean).join(' ');
WandReady.outsideText = function (but) {
const out = WandReady.outside(but), open = out.filter(h => !h.up), one = open.length === 1;
const back = _wrInRoom() ? (one ? 'Schieb es unter „Gestalten“ zurück auf die Wand.' : 'Schieb sie unter „Gestalten“ zurück auf die Wand.')      // in the room the pictures are at rest
: one ? 'Schieb es zurück auf die Wand.' : 'Schieb sie zurück auf die Wand.';
return [WandChecks.outsideText(open), open.length && back, WandChecks.hungOutsideText(out.filter(h => h.up)), WandReady._besides()].filter(Boolean).join(' ');
};
WandReady._now = () => `${WandReady._id()}|${state.activeWallId}|${state.activeVariantId}`;
WandReady._id = () => (state.project && state.project.currentProjectId) || null;
WandReady._shown = function () {
const id = WandReady._id();
if (!id) return WandReady._visit.has(`${state.activeWallId}`);
try { return (JSON.parse(localStorage.getItem(WandReady.KEY) || '[]')).includes(id); } catch { return false; }
};
WandReady._remember = function () {
const id = WandReady._id();
if (!id) { WandReady._visit.add(`${state.activeWallId}`); return; }
try { const list = JSON.parse(localStorage.getItem(WandReady.KEY) || '[]'); if (!list.includes(id)) localStorage.setItem(WandReady.KEY, JSON.stringify([...list, id].slice(-200))); } catch { /* private mode */ }
};
WandReady._wait = function () {
if (WandReady._waiting) return;
WandReady._waiting = true;
const go = () => WandExport.load().then(() => WandReady.check(), () => { /* no connection: no card; opening the plan says so */ });
if (document.readyState === 'complete') go(); else addEventListener('load', go, { once: true });
};
WandReady.check = function () {
if (!(window.WandHome && WandHome.on())) return;
const ctx = WandReady._now();
if (ctx !== WandReady._ctx) { WandReady._ctx = ctx; WandReady._was = null; }
const box = document.getElementById('home-ready');
if (!box && WandReady._shown()) return;                           // said already: nothing left to look for
const s = WandReady.status(), was = WandReady._was;
if (s.ready === null) { WandReady._wait(); return; }
const now = WandReady._was = s.ready ? 3 : s.ask === 'outside' ? 2 : s.ask ? 1 : 0, is = !box ? 0 : { width: 1, outside: 2 }[box.dataset.ask] || 3;
if (box && (now !== is || (is === 1 && box._width !== state.wall.width))) WandReady.close();      // 8a: no longer ready (a frame without a measure added); or the question is answered
else if (is > 1) WandReady._say(box, s);                             // moved while it is open: it says how it is now
if (was === null || now <= was || WandReady._shown()) return;
const hanging = !!(window.WandHangMode && WandHangMode.on());      // the last hanger measured in the mode: no card behind the dark screen
const room = _wrInRoom();                                            // in "Dein Raum" the card waits unseen: it counts as said when one is back at the wall (WandReady.back)
if (now === 1) {
const key = `${WandReady._id()}|${state.activeWallId}`;
if (!hanging && !WandReady._asked.has(key)) { if (!room) WandReady._asked.add(key); WandReady.ask(); }
return;
}
if (now === 2) {
const key = `${WandReady._id()}|${state.activeWallId}|outside`;
if (!hanging && (was === 1 || !WandReady._asked.has(key))) { if (!room) WandReady._asked.add(key); WandReady.showOutside(s); if (room) document.getElementById('home-ready')._told = WandReady._told === _wrHere(); }      // always as the answer to the width, else once per visit
return;
}
if (!room) WandReady._remember();
if (hanging) return;
WandReady.show(s);
};
WandReady.back = function () {
const box = document.getElementById('home-ready');
WandReady._told = null;
if (!box) return;
if (box.dataset.ask) WandReady._asked.add(`${WandReady._id()}|${state.activeWallId}${box.dataset.ask === 'outside' ? '|outside' : ''}`); else WandReady._remember();
if (box._told) WandReady.close(); else WandReady._place(box);
};
WandReady.NOTE_MAX = 110;                                              // letters; more would cover the wall of a phone held sideways
WandReady._note = function () {
const no = new Map(WandList.order().map((f, i) => [f, i + 1])), name = f => (WandExport.autoName(f.name) ? `Nummer ${no.get(f)}` : WandChecks.called(f.name));
const zones = WandZones.list(WandMounting.asMeasured(state)), pairs = WandChecks.overlapPairs(state.frames), near = WandChecks.nearFurniture(state.frames, zones), up = WandChecks.hungOver(state.frames, zones, f => WandExport.hangs(f, state)), rim = WandChecks.nearRim(state.frames, zones, f => WandExport.hangs(f, state), name);
const ledges = window.WandLedge ? WandLedge.list(state).filter(z => WandExport.noDrill(z, state)) : [], off = [...ledges.map(z => WandChecks.called(z.label)), ...[...no.keys()].filter(f => WandExport.noDrill(f, state)).map(name)];
const stop = off.length ? `${WandExport.noDrillText({ noDrill: true })}: ${off.join(', ')}.` : '';      // its holes are counted above
const things = WandReady._besides();
const said = [stop, things, ...WandChecks.hungOverTexts(up, name), ...rim.map(h => h.text), ...WandChecks.overlapTexts(pairs, name), ...WandChecks.nearTexts(near, name)].filter(Boolean), text = said.join(' ');
if (said.length < 3 && text.length <= WandReady.NOTE_MAX) return text;
const over = new Set(pairs.flat()).size, close = new Set(near.map(n => n.f)).size, may = near.some(n => n.maybe) ? 'vielleicht ' : '', edge = new Set(rim.map(h => h.f)).size;
return [stop && (off.length === 1 ? `An einer Stelle hast du „${WandExport.noDrillText({ noDrill: true })}“ gesagt.` : `An ${off.length} Stellen hast du „${WandExport.noDrillText({ noDrill: true })}“ gesagt.`), things, over && `${over} Bilder liegen übereinander.`, close && (close === 1 ? `Ein Bild hängt ${may}nah an einem Möbel.` : `${close} Bilder hängen ${may}nah an Möbeln.`), WandChecks.hungOverCount(up), edge && (edge === 1 ? 'Ein Bild hängt vielleicht über den Rand einer Nische.' : `${edge} Bilder hängen vielleicht über den Rand einer Nische.`), 'Der Plan nennt sie.'].filter(Boolean).join(' ');
};
WandReady._say = function (box, s) {
const holes = s.holes === 1 ? '1 Loch' : `${s.holes} Löcher`, note = s.out ? WandReady._besides() : WandReady._note(), open = (s.out || []).filter(h => !h.up);
const html = s.out ? `<p>${escHtml(`${[WandChecks.outsideText(open), WandChecks.hungOutsideText(s.out.filter(h => h.up)) || 'Sonst ist alles gemessen.'].filter(Boolean).join(' ')}`)}</p>${note ? `<p class="ready-note">${escHtml(note)}</p>` : ''}` : `<p>${escHtml(`Alles ist gemessen: ${holes}.`)} <span class="ready-middle">${escHtml(`Die Mitte der Bilder liegt ${WandUnits.formatLength(s.middle, 0)} über dem Boden.`)}</span></p>${note ? `<p class="ready-note">${escHtml(note)}</p>` : ''}`;
if (box._said === html) return;
box._said = html;
for (const p of box.querySelectorAll('p')) p.remove();
box.querySelector('h2').insertAdjacentHTML('afterend', html);
WandReady._place(box);
};
WandReady.show = function (s) {
WandReady.close();
const box = document.createElement('div');
box.id = 'home-ready'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-labelledby', 'ready-title');
box.innerHTML = `<h2 id="ready-title">Bereit zum Aufhängen</h2>
    <div class="ready-acts">${WandPlan.canHang()
? '<button type="button" class="btn btn-primary" data-ready="hang" data-insight="ready-hang">Jetzt aufhängen</button><button type="button" class="btn btn-secondary" data-ready="print">Plan drucken</button><button type="button" class="btn btn-secondary" data-ready="later">Später</button>'
: '<button type="button" class="btn btn-secondary" data-ready="later">Später</button><button type="button" class="btn btn-primary" data-ready="print">Plan drucken</button>'}</div>`;
document.body.append(box);
WandReady._say(box, s);
if (window.WandFeel) WandFeel.pop(box);
box.addEventListener('click', e => {
const b = e.target.closest('[data-ready]'); if (!b) return;
WandReady.close();
if (b.dataset.ready === 'hang') WandHangMode.enter(null);          // the card is gone: the focus comes back to "Mehr"
if (b.dataset.ready === 'print' && window.WandExport) WandExport.openExportModal();
});
box.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); WandReady.close(); } });
box.querySelector('.btn-primary').focus({ preventScroll: true });
};
WandReady.showOutside = function (s) {
WandReady.close();
const box = document.createElement('div');
box.id = 'home-ready'; box.dataset.ask = 'outside'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-labelledby', 'ready-title');
box.innerHTML = `<h2 id="ready-title">Noch nicht ganz auf der Wand</h2>
    <div class="ready-acts"><button type="button" class="btn btn-secondary" data-ready="later">Später</button><button type="button" class="btn btn-primary" data-ready="outside">Zeigen</button></div>`;
document.body.append(box);
WandReady._say(box, s);
if (window.WandFeel) WandFeel.pop(box);
box.addEventListener('click', e => {
const b = e.target.closest('[data-ready]'); if (!b) return;
WandReady.close();
if (b.dataset.ready === 'outside') WandReady._toOutside();
});
box.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); WandReady.close(); } });
box.querySelector('.btn-primary').focus({ preventScroll: true });
};
WandReady._toOutside = function () {
const [h] = WandReady.outside(); if (!h) return;
if (h.i.kind) { selectZone(h.i.id); WandCard.toSlope('#inspector-empty-zone'); return; }
setEditMode('frames'); selectFrame(h.i.id);
if (h.by === 'slope' && WandCard.toSlope()) return;        // one press puts it right, as from the plan
const at = document.getElementById('hc-left');
if (at) { WandCard.reveal(at); document.getElementById('hc-tab-lage')?.focus({ preventScroll: true }); }
if (h.whole) { state.view.userAdjusted = true; bringIntoView([h.i]); }      // "Ganz" shows the wall only
};
WandReady.ask = function () {
WandReady.close();
const box = document.createElement('div'), w = state.wall.width, other = WandMounting.otherWidth(state), len = cm => (WandUnits.isImperial() ? WandUnits.feetInches(cm) : WandUnits.formatLength(cm));      // as on the tape
box.id = 'home-ready'; box.dataset.ask = 'width'; box._width = w; box.setAttribute('role', 'dialog'); box.setAttribute('aria-labelledby', 'ready-title');
if (other != null) {                                                  // measured at the wall and not taken over: both figures, and nothing that takes one of them unseen (KW-2)
box.innerHTML = `<h2 id="ready-title">Welche Breite stimmt?</h2><p id="ready-how">Du hast ${len(other)} gemessen, im Plan stehen ${len(w)}. Bist du nicht sicher, miss nochmals.</p>
      <div class="ready-acts" data-widths><button type="button" class="btn btn-secondary" data-ready="later">Später</button><button type="button" class="btn btn-secondary" data-ready="planned">${len(w)}</button><button type="button" class="btn btn-primary" data-ready="measured">${len(other)}</button></div>`;
document.body.append(box);
WandReady._place(box);
if (window.WandFeel) WandFeel.pop(box);
box.addEventListener('click', e => {
const b = e.target.closest('[data-ready]'); if (!b) return;
WandReady.close();
if (b.dataset.ready === 'later') return;
WandReady._ctx = WandReady._now(); WandReady._was = 1;          // as below
setWallSize(b.dataset.ready === 'planned' ? w : other, state.wall.height, true);
});
box.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); WandReady.close(); } });
box.querySelector('.btn-primary').focus({ preventScroll: true });
return;
}
box.innerHTML = `<form novalidate><h2 id="ready-title">Stimmt die Breite der Wand?</h2>
    <p id="ready-how">${window.WandRail && WandRail.isRail(state) ? 'Miss die Wand' : 'Deine Bilder sind gemessen. Miss noch die Wand'}, von ganz links bis ganz rechts.</p>
    <div class="ready-width"><label class="nail-field"><input ${WandUnits.figureAttrs(w)} id="ready-width" aria-label="Breite der Wand" aria-describedby="ready-how"><span>${WandUnits.fieldUnit()}</span></label></div>
    <div class="ready-acts"><button type="button" class="btn btn-secondary" data-ready="later">Später</button><button type="submit" class="btn btn-primary" data-ready="width">Stimmt</button></div></form>`;
document.body.append(box);
WandReady._place(box);
if (window.WandFeel) WandFeel.pop(box);
const input = box.querySelector('input');
box.addEventListener('submit', e => {
e.preventDefault();
const cm = WandUnits.readFigure(input), bad = wallSizeProblem(cm, state.wall.height);
if (bad) { WandHome.fieldError(input, bad.text, '.ready-width'); WandReady._place(box); input.select(); return; }
WandReady._ctx = WandReady._now(); WandReady._was = 1;          // the question stood here: also when saving gave the project its id meanwhile
setWallSize(cm, state.wall.height, true);                       // its refresh looks again: "Bereit", or what hangs over the new end, takes the place of this one
});
box.querySelector('[data-ready="later"]').addEventListener('click', () => WandReady.close());
box.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); WandReady.close(); } });
box.querySelector('.btn-primary').focus({ preventScroll: true });      // no keyboard popping up on a phone before anyone asked
};
WandReady._place = function (box) {
const area = document.querySelector('.canvas-area');
if (!area || _wrInRoom()) return;                                       // not seen in there: WandReady.back places it
const r = area.getBoundingClientRect(), w = Math.min(420, r.width - 16);
Object.assign(box.style, { left: `${Math.round(r.left + (r.width - w) / 2)}px`, width: `${Math.round(w)}px` });
if (WandFull.sideways() && !WandFull.wide()) Object.assign(box.style, { left: `${innerWidth - 328}px`, width: '320px' });
box.style.top = `${Math.round(innerHeight - box.offsetHeight - 8)}px`;               // home-full.js counts it as a sheet
if (window.WandFull) { WandFull.settle(); WandFull.task(); }      // the small bar finds its place above the card also when the wall keeps its own (audit of 84e0af2, LAY-3)
};
window.addEventListener('resize', () => requestAnimationFrame(() => { const box = document.getElementById('home-ready'); if (box) WandReady._place(box); }));
WandReady.close = function () { const box = document.getElementById('home-ready'); if (box) { box.remove(); if (window.WandFull) { WandFull.settle(); WandFull.task(); } } };
