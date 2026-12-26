window.WandReady = window.WandReady || {};
WandReady.KEY = 'wandkomposition.ui.readyShown';
WandReady._was = null;            // the last look (null: not looked yet): 0 not ready, 1 only the width is missing, 2 ready
WandReady._ctx = null;            // the project, wall and idea of that look
WandReady._visit = new Set();     // shown in this visit, for projects without an id
WandReady._asked = new Set();     // asked for the width in this visit
WandReady._waiting = false;       // the plan's scripts are on their way
WandReady.widthSure = s => Math.abs((s.wall.widthConfirmed || 0) - s.wall.width) < 0.01;
WandReady.status = function () {
const frames = state.frames;
if (!frames.length || (window.WandRail && WandRail.isRail(state))) return { ready: false };
const st = f => window.WandHardware ? WandHardware.frameStatus(f) : 'unmeasured';
const up = f => WandExport.hangs(f, state), ready = !frames.every(up) && frames.every(f => up(f) || !(window.WandHang && WandHang.assumed(f)) && (st(f) === 'measured' || st(f) === 'standing'));        // what hangs already asks for nothing
if (!ready) return { ready: false };
if (!WandExport.ready) return { ready: null };
if (WandExport.wallCheck(state).hasCritical) return { ready: false };
const holes = frames.filter(f => !up(f) && st(f) === 'measured').reduce((k, f) => k + getFrameDrillMounts(f).length, 0);
const top = Math.min(...frames.map(f => f.y)), bottom = Math.max(...frames.map(f => f.y + f.height));
return { ready: WandReady.widthSure(state), holes, middle: state.wall.height - (top + bottom) / 2, ...(WandReady.widthSure(state) ? {} : { ask: 'width' }) };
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
const now = WandReady._was = s.ready ? 2 : s.ask ? 1 : 0;
if (box && (box.dataset.ask ? now !== 1 || box._width !== state.wall.width : now !== 2)) WandReady.close();   // 8a: no longer ready (a frame without a measure added); or the width is answered
if (was === null || now <= was || WandReady._shown()) return;
const hanging = !!(window.WandHangMode && WandHangMode.on());      // the last hanger measured in the mode: no card behind the dark screen
if (now === 1) {
const key = `${WandReady._id()}|${state.activeWallId}`;
if (!hanging && !WandReady._asked.has(key)) { WandReady._asked.add(key); WandReady.ask(); }
return;
}
WandReady._remember();
if (hanging) return;
WandReady.show(s);
};
WandReady.show = function (s) {
WandReady.close();
const box = document.createElement('div');
box.id = 'home-ready'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-labelledby', 'ready-title');
const holes = s.holes === 1 ? '1 Loch' : `${s.holes} Löcher`;
box.innerHTML = `<h2 id="ready-title">Bereit zum Aufhängen</h2>
    <p>${escHtml(`Alles ist gemessen: ${holes}.`)} <span class="ready-middle">${escHtml(`Die Mitte der Bilder liegt ${WandUnits.formatLength(s.middle, 0)} über dem Boden.`)}</span></p>
    <div class="ready-acts">${WandPlan.canHang()
? '<button type="button" class="btn btn-primary" data-ready="hang" data-insight="ready-hang">Jetzt aufhängen</button><button type="button" class="btn btn-secondary" data-ready="print">Plan drucken</button><button type="button" class="btn btn-secondary" data-ready="later">Später</button>'
: '<button type="button" class="btn btn-secondary" data-ready="later">Später</button><button type="button" class="btn btn-primary" data-ready="print">Plan drucken</button>'}</div>`;
document.body.append(box);
WandReady._place(box);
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
WandReady.ask = function () {
WandReady.close();
const box = document.createElement('div'), w = state.wall.width;
box.id = 'home-ready'; box.dataset.ask = 'width'; box._width = w; box.setAttribute('role', 'dialog'); box.setAttribute('aria-labelledby', 'ready-title');
box.innerHTML = `<form novalidate><h2 id="ready-title">Stimmt die Breite der Wand?</h2>
    <p id="ready-how">Deine Bilder sind gemessen. Miss noch die Wand, von ganz links bis ganz rechts.</p>
    <div class="ready-width"><label class="nail-field"><input type="number" inputmode="decimal" step="0.1" id="ready-width" aria-label="Breite der Wand" aria-describedby="ready-how" value="${escHtml(WandUnits.formatInputValue(w))}"><span>${WandUnits.fieldUnit()}</span></label></div>
    <div class="ready-acts"><button type="button" class="btn btn-secondary" data-ready="later">Später</button><button type="submit" class="btn btn-primary" data-ready="width">Stimmt</button></div></form>`;
document.body.append(box);
WandReady._place(box);
if (window.WandFeel) WandFeel.pop(box);
const input = box.querySelector('input');
box.addEventListener('submit', e => {
e.preventDefault();
const cm = input.value === input.defaultValue ? w : WandUnits.getInputValue(input), bad = wallSizeProblem(cm, state.wall.height);      // untouched: the exact width stays
if (bad) { WandHome.fieldError(input, bad.text, '.ready-width'); WandReady._place(box); input.select(); return; }
WandReady._ctx = WandReady._now(); WandReady._was = 1;          // the question stood here: also when saving gave the project its id meanwhile
setWallSize(cm, state.wall.height, true);                       // its refresh looks again: the card "Bereit" takes the place of this one
});
box.querySelector('[data-ready="later"]').addEventListener('click', () => WandReady.close());
box.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); WandReady.close(); } });
box.querySelector('.btn-primary').focus({ preventScroll: true });      // no keyboard popping up on a phone before anyone asked
};
WandReady._place = function (box) {
const area = document.querySelector('.canvas-area');
if (!area) return;
const r = area.getBoundingClientRect(), w = Math.min(420, r.width - 16);
Object.assign(box.style, { left: `${Math.round(r.left + (r.width - w) / 2)}px`, width: `${Math.round(w)}px` });
if (WandFull.sideways() && !WandFull.wide()) Object.assign(box.style, { left: `${innerWidth - 328}px`, width: '320px' });
box.style.top = `${Math.round(innerHeight - box.offsetHeight - 8)}px`;               // home-full.js counts it as a sheet
if (window.WandFull) { WandFull.settle(); WandFull.task(); }      // the small bar finds its place above the card also when the wall keeps its own (audit of 84e0af2, LAY-3)
};
WandReady.close = function () { const box = document.getElementById('home-ready'); if (box) { box.remove(); if (window.WandFull) { WandFull.settle(); WandFull.task(); } } };
