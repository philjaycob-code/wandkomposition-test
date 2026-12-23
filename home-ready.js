window.WandReady = window.WandReady || {};
WandReady.KEY = 'wandkomposition.ui.readyShown';
WandReady._was = null;            // ready at the last look (null: not looked yet)
WandReady._ctx = null;            // the project, wall and idea of that look
WandReady._visit = new Set();     // shown in this visit, for projects without an id
WandReady.status = function () {
const frames = state.frames;
if (!frames.length || (window.WandRail && WandRail.isRail(state))) return { ready: false };
const st = f => window.WandHardware ? WandHardware.frameStatus(f) : 'unmeasured';
const ready = frames.every(f => !(window.WandHang && WandHang.assumed(f)) && (st(f) === 'measured' || st(f) === 'standing'));
if (!ready) return { ready: false };
const holes = frames.filter(f => st(f) === 'measured').reduce((k, f) => k + getFrameDrillMounts(f).length, 0);
const top = Math.min(...frames.map(f => f.y)), bottom = Math.max(...frames.map(f => f.y + f.height));
return { ready: true, holes, middle: state.wall.height - (top + bottom) / 2 };
};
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
WandReady.check = function () {
if (!(window.WandHome && WandHome.on())) return;
const ctx = `${WandReady._id()}|${state.activeWallId}|${state.activeVariantId}`;
if (ctx !== WandReady._ctx) { WandReady._ctx = ctx; WandReady._was = null; }
const s = WandReady.status(), was = WandReady._was;
WandReady._was = s.ready;
if (!s.ready) WandReady.close();                                  // 8a: no longer ready (a frame without a measure added)
if (was === null || !s.ready || was || WandReady._shown()) return;
WandReady._remember();
if (window.WandHangMode && WandHangMode.on()) return;              // the last hanger measured in the mode: no card behind the dark screen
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
WandReady._place = function (box) {
const area = document.querySelector('.canvas-area'), bar = area && area.querySelector('.canvas-toolbar');
if (!area) return;
const r = area.getBoundingClientRect(), w = Math.min(420, r.width - 16);
let top = Math.max(r.top, bar && bar.checkVisibility() ? bar.getBoundingClientRect().bottom : 0) + 8;
Object.assign(box.style, { left: `${Math.round(r.left + (r.width - w) / 2)}px`, width: `${Math.round(w)}px` });
if (WandHome.small()) {
const h = box.offsetHeight, right = innerWidth - r.right - 16, left = r.left - 16;
if (innerHeight - r.bottom - 16 >= h) top = innerHeight - h - 8;                  // upright: at the screen's bottom edge, under the wall (the list of holes opens right under the wall)
else if (Math.max(right, left) >= 240) {                                         // sideways: beside the wall, over the tiles
const w2 = Math.min(420, Math.max(right, left)), x = right >= left ? r.right + 8 + (right - w2) / 2 : 8 + (left - w2) / 2;
Object.assign(box.style, { left: `${Math.round(x)}px`, width: `${Math.round(w2)}px` });
top = Math.max(8, Math.min(innerHeight - box.offsetHeight - 8, r.top));
} else top = innerHeight - h - 8;                                                // no room beside it: the screen's bottom edge
}
box.style.top = `${Math.round(top)}px`;
};
WandReady.close = function () { document.getElementById('home-ready')?.remove(); };
