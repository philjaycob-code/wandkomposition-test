window.WandBoden = window.WandBoden || {};
(function () {
if (!window.WandHome || !WandHome.on()) return;
const B = WandBoden, ic = (n, s = 20) => WandIcons.svg(n, s);
B.ROW = 60;            // the row of the pills
B.HIGH = 104;          // a picture on the floor, at most; under LOW px no finger meets it: then none is shown
B.LOW = 44;
B.MANY = 80;           // more than six in the column of a computer: so high, they stand there without scrolling
B.MOST = 12;           // so many stand there, the rest is behind "Alle"
B.at = '';
const pills = document.createElement('div'), pile = document.createElement('div');
pills.id = 'blatt-boden'; pills.setAttribute('role', 'group'); pills.setAttribute('aria-label', 'Unter der Wand');
pills.innerHTML = `<button type="button" id="btn-wand" class="bo-pill" aria-haspopup="dialog">${ic('roller')}<span>Wand</span></button>`;
pile.id = 'blatt-stapel'; pile.setAttribute('role', 'group');
document.querySelector('.app-body').append(pile, pills);
B.waiting = () => state.imageAssets.filter(a => WandImagePool.getImageAssetStatus(a.id) === 'unused').reverse();
const bare = () => !state.frames.length && !WandZones.list(state).some(z => z.kind === 'furniture');
const design = () => !WandFirst.waits && !(handy() && WandBlatt.rooted() === 'haengen') && !WandRoomPage.on && !WandHangMode.on() && !WandSelect.on && !WandHome._sheet && WandHome.view() === 'start' && !WandList.on()
&& !document.getElementById('blatt')?.checkVisibility();
const box = () => (window.WandRoomUI && WandRoomUI.fitBox()) || { x: 0, y: 0, width: state.wall.width, height: state.wall.height };
const handy = () => !!window.WandMenue && WandMenue.on(), quer = () => handy() && WandMenue.geo.quer;      // phone and tablet: the row of the menu has what the pills say (home-menue.js)
B.low = () => (handy() && (pile.hidden || quer()) ? null : B.at === 'rest' && !WandFull.sideways() ? (pile.hidden ? pills : pile).getBoundingClientRect().top : null);
B.column = () => (B.at === 'rest' && WandFull.sideways() ? pills.getBoundingClientRect().left : null);
B.place = function () {
const was = B._key, side = WandFull.sideways() || quer(), row = handy() ? 0 : B.ROW, wide = WandFull.wide(), css = document.body.style;
let at = design() ? 'rest' : '', room = 0, high = 0, quiet = true;
if (at) {
const ask = document.getElementById('home-ask'), w = document.getElementById('svg-wrapper').getBoundingClientRect(), b = box(), v = state.view, k = v.pxPerCm * v.zoom;
const end = side && !handy() ? innerHeight - (parseFloat(getComputedStyle(pills).marginBottom) || 0) : document.getElementById('home-dock').getBoundingClientRect().top;
const fit = side ? null : computeFitView(), top = side ? document.querySelector('.app-header').getBoundingClientRect().bottom : w.top + fit.panY + (b.y + b.height) * fit.pxPerCm * fit.zoom;
if (handy()) css.setProperty('--floor-low', `${Math.round(innerHeight - end)}px`);
room = Math.floor(end - row - top - 8);
css.setProperty('--floor-room', `${Math.max(0, room)}px`);
delete document.body.dataset.floorLater;
let asks = ask.checkVisibility() && !('leaving' in ask.dataset) ? ask.offsetHeight : 0;
if (asks && pile._kind === 'pics' && room - asks - 14 < B.LOW && room - 14 >= B.LOW) { document.body.dataset.floorLater = ''; asks = 0; }
css.setProperty('--floor-ask', `${asks}px`);
quiet = !asks;
high = room - asks - 14 - (handy() ? 22 : 0);      // phone and tablet: the pictures lie a little above the menu
if (pile._kind === 'start') { high -= 52; high = Math.min(92, side && !handy() && innerWidth <= 660 ? Math.floor((high - 8) / 2) : high); }
else high = Math.min(wide && pile.childElementCount > 6 ? B.MANY : handy() && !side ? 124 : B.HIGH, high);
pile.hidden = !pile.childElementCount || high < B.LOW;
css.setProperty('--floor-high', `${Math.max(0, high)}px`);
if (window.Wand3D && (Wand3D.active || (wide && Wand3D._out))) at = 'view';      // a computer: also on the way back to the wall, the column comes after it
else if (!wide && v.userAdjusted !== false) {                          // does the enlarged wall come over the floor?
const over = side ? w.left + v.panX + (b.x + b.width) * k > (handy() ? WandMenue.geo.mx : pills.getBoundingClientRect().left) + 1 : w.top + v.panY + (b.y + b.height) * k > end - row - (pile.hidden ? 0 : high + 14) + 1;
if (over) at = 'view';
}
if (at === 'view' && !wide) document.body.dataset.floorLater = '';      // the question waits until the wall is whole again: here it would lie on what one looks at
}
B.at = at;
if (handy() && document.body.dataset.floor === 'rest' && at !== 'rest' && !pile.hidden) WandWandel.leave(pile); else if (at === 'rest') WandWandel.stay(pile);
if (at) document.body.dataset.floor = at; else delete document.body.dataset.floor;
document.body.toggleAttribute('data-floor-open', at === 'view' && wide && quiet);      // a computer in 3D with nothing in the column: the room reaches up to the bar (theme-home.css)
B._key = [at, pile.hidden, high, room].join();
if (B._key === was) return;
const note = document.querySelector('.wand-pool-toast.show');
if (note) requestAnimationFrame(() => note.classList.contains('show') && WandImagePool._toastPlace());      // a message makes room for it
};
const STARTS = [['pictures', 'photo', 'Bilder'], ['frames', 'frame-add', 'Rahmen'], ['templates', 'template', 'Vorlage'], ['furniture', 'furniture', 'Möbel']];
const start = () => `<p>${WandFirst.again ? '<button type="button" class="bo-back" aria-label="Zurück zur Grösse der Wand" title="Zurück"><svg class="icon" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 4.5 7.5 12l7.500 7.500"/></svg></button>' : ''}Womit fängst du <em>an?</em></p>${STARTS.map(([k, i, t]) => `<button type="button" class="bo-start" data-boden-start="${k}">${ic(i, 24)}<span>${t}</span></button>`).join('')}`;
const card = a => `<button type="button" class="bo-pic" data-asset-id="${escHtml(a.id)}" draggable="true" aria-label="${escHtml(`${a.displayName || 'Bild'} platzieren`)}" title="${escHtml(a.displayName || '')}">${a.thumbnailDataUrl ? `<img src="${escHtml(a.thumbnailDataUrl)}" alt="" draggable="false"${a.widthPx > 0 && a.heightPx > 0 ? ` style="aspect-ratio:${+a.widthPx}/${+a.heightPx}"` : ''}>` : `<i>${ic('photo', 26)}</i>`}</button>`;
B.update = function () {
const list = B.waiting(), kind = list.length ? 'pics' : bare() ? 'start' : 'none', key = [kind + (kind === 'start' && WandFirst.again ? '+' : ''), ...list.map(a => a.id + (a.thumbnailDataUrl ? '' : '-'))].join('|');
if (pile._key !== key) {
const old = [...pile.children], had = old.indexOf(document.activeElement), to = pile.scrollLeft;
pile._key = key; pile._kind = pile.dataset.kind = kind;
pile.setAttribute('aria-label', kind === 'start' ? 'Womit fängst du an?' : 'Noch nicht platziert');
pile.innerHTML = kind === 'start' ? start() : list.slice(0, B.MOST).map(card).join('') + (list.length > B.MOST ? '<button type="button" class="bo-all" aria-label="Alle deine Bilder">Alle</button>' : '');
pile.scrollLeft = to;
if (had >= 0) (pile.children[Math.min(had, pile.childElementCount - 1)] || document.getElementById('btn-wand')).focus({ preventScroll: true });      // the next one is under the key
}
B.place();
};
let last = -1e9;
pile.addEventListener('click', e => {
const b = e.target.closest('button');
if (!b) return;
if (b.matches('.bo-back')) { WandFirst.open(); return; }                    // the first start: once more to the size of the wall
if (b.dataset.bodenStart) { WandHome.tool(b.dataset.bodenStart); return; }
if (b.matches('.bo-all')) { WandHome.tool('pictures'); return; }
if (e.detail && performance.now() - last < WandFull.TURN_MS) return;      // the second half of a double tap: the next picture stands under the finger now
if (e.detail) last = performance.now();
const id = b.dataset.assetId, r = b.getBoundingClientRect(), img = b.querySelector('img'), had = new Set(WandImagePool.getImageAssetUsage(id).frameIds);
const done = WandHang.one(id), f = done && done.hung && WandImagePool.getImageAssetUsage(id).frameIds.find(q => !had.has(q));
if (f) WandHome._flyIn(r, img && img.src, f);
});
document.getElementById('btn-wand').addEventListener('click', () => { if (!WandBlatt.show || !WandBlatt.show('wand')) WandBlatt.all('wand'); });
WandImagePool.bindAssetDragSource(pile);
WandPoolDrag.bind(pile, '.bo-pic', () => !WandFull.wide());      // one row scrolls sideways, so a move up takes the picture; in the rows of a computer's column a move sideways, as in the pool
if (window.ResizeObserver) { const ro = new ResizeObserver(() => requestAnimationFrame(B.place)); for (const e of [document.getElementById('home-ask'), document.getElementById('home-dock')]) ro.observe(e); }
addEventListener('resize', () => requestAnimationFrame(B.place));
document.addEventListener('blatt', () => WandFull.update());
B.update();
WandFull.update();
})();
