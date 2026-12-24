window.WandFull = window.WandFull || {};
WandFull.PHONE = '(max-width: 760px), (max-height: 500px) and (pointer: coarse)';
WandFull.SIDEWAYS = '(max-height: 500px) and (orientation: landscape) and (pointer: coarse)';
WandFull.active = false;
WandFull._auto = false;       // opened by turning the phone: turning back closes it
WandFull._near = null;        // the view "Näher ran" went to
WandFull._near3d = false;
WandFull.sideways = () => matchMedia(WandFull.SIDEWAYS).matches;
WandFull.insets = function () {
if (!WandFull.active) return null;
return WandFull.sideways() ? { top: 12, bottom: 24, left: 84, right: 84 } : { top: 84, bottom: 210, left: 12, right: 12 };
};
WandFull.pictures = function () {
const f = state.frames;
if (!f.length) return null;
const x = Math.min(...f.map(q => q.x)), y = Math.min(...f.map(q => q.y));
const r = Math.max(...f.map(q => q.x + q.width)), b = Math.max(...f.map(q => q.y + q.height)), pad = 12;
return { x: x - pad, y: y - pad, width: r - x + 2 * pad, height: b - y + 2 * pad };
};
WandFull.nearView = function () {
const box = WandFull.pictures(), w = document.getElementById('svg-wrapper'), i = WandFull.insets() || { top: 12, bottom: 12, left: 12, right: 12 };
if (!box || !w.clientWidth) return null;
const W = w.clientWidth - i.left - i.right, H = w.clientHeight - i.top - i.bottom, fit = computeFitView();
const s = Math.max(fit.pxPerCm, Math.min(W / box.width, H / box.height, fit.pxPerCm * 5));
return { pxPerCm: fit.pxPerCm, zoom: s / fit.pxPerCm, panX: i.left + W / 2 - (box.x + box.width / 2) * s, panY: i.top + H / 2 - (box.y + box.height / 2) * s, userAdjusted: true };
};
const _wfSame = (a, b) => !!a && !!b && ['zoom', 'panX', 'panY'].every(k => Math.abs(a[k] - b[k]) < 0.5) && Math.abs(a.pxPerCm - b.pxPerCm) < 0.001;
WandFull.where = function () {
if (window.Wand3D && Wand3D.active) return Wand3D.view && !Wand3D.view.isHome() ? 'free' : WandFull._near3d ? 'near' : 'whole';
if (window.WandFocus && WandFocus.on) return 'focus';
return state.view.userAdjusted === false ? 'whole' : _wfSame(state.view, WandFull._near) ? 'near' : 'free';
};
WandFull.go = function (to, jump) {
if (window.Wand3D && Wand3D.active) {
const box = to === 'near' ? WandFull.pictures() : null;
WandFull._near3d = !!box;
if (Wand3D.view) Wand3D.view.goHome(box, !jump && _cameraAnimationEnabled());
} else {
const view = to === 'near' && WandFull.nearView();
WandFull._near = view || null;
if (jump) { cancelCameraAnimation(); Object.assign(state.view, view || computeFitView()); render(); } else animateViewTo(view || computeFitView());
}
WandFull.update();
};
WandFull.keepWall = function () {
const w = document.getElementById('svg-wrapper'), v = state.view, W = w.clientWidth / 2, H = w.clientHeight / 2;
const fit = computeFitView().pxPerCm, s = v.pxPerCm * v.zoom;
if (s < fit * 0.7) zoomAtPoint(W, H, fit * 0.7 / s);
const k = v.pxPerCm * v.zoom;
v.panX = Math.min(W, Math.max(W - state.wall.width * k, v.panX));
v.panY = Math.min(H, Math.max(H - state.wall.height * k, v.panY));
};
WandFull.holdWall = function () {
const w = document.getElementById('svg-wrapper'), v = state.view, fit = computeFitView();
if (v.pxPerCm * v.zoom <= fit.pxPerCm * 1.001) { Object.assign(v, fit); return; }
const k = v.pxPerCm * v.zoom, m = 12, box = (window.WandRoomUI && WandRoomUI.fitBox()) || { x: 0, y: 0, width: state.wall.width, height: state.wall.height };
const keep = (pan, at, size, room) => {                      // the edge of the wall in px → allowed range
const lo = room - m - size, hi = m, edge = pan + at;
return (size + 2 * m <= room ? Math.min(room - m - size, Math.max(m, edge)) : Math.min(hi, Math.max(lo, edge))) - at;
};
v.panX = keep(v.panX, box.x * k, box.width * k, w.clientWidth);
v.panY = keep(v.panY, box.y * k, box.height * k, w.clientHeight);
v.userAdjusted = true;
};
WandFull.alignRow = function () {
const row = document.querySelector('#full-ui .full-small'), pill = document.querySelector('#wall-svg [data-room-pill]'), svg = document.getElementById('wall-svg');
if (!row || !pill || document.body.dataset.full !== undefined) return;
const btn = [...row.querySelectorAll('button')].find(b => b.checkVisibility());
if (!btn) return;
pill.removeAttribute('transform');
const a = pill.getBoundingClientRect(), r = btn.getBoundingClientRect(), k = (svg.getScreenCTM && svg.getScreenCTM() && svg.getScreenCTM().d) || 1;
const d = (r.top + r.height / 2) - (a.top + a.height / 2);
const wrap = document.getElementById('svg-wrapper'), x0 = wrap ? wrap.getBoundingClientRect().left + 14 : a.left;
const dx = a.right > r.left - 4 && a.left > x0 ? x0 - a.left : 0;
const dy = d > 0.5 && d < 40 ? d : 0;
if (dx || dy) pill.setAttribute('transform', `translate(${Math.round(dx / k * 2) / 2} ${Math.round(dy / k * 2) / 2})`);
};
WandFull.afterFinger = function () {
if (!WandFull.active && !(window.WandFocus && WandFocus.on) && window.WandHome && WandHome.on() && WandHome.small()) WandFull.holdWall(); else WandFull.keepWall();
};
WandFull.open = function (auto) {
if (!window.WandHome || !WandHome.on() || WandFull.active) return;
WandFull.active = true; WandFull._auto = !!auto;
document.body.dataset.full = 'on';
if (WandFull.sideways() || !state.frames.length) WandFull.go('whole', true); else WandFull.go('near', true);
if (!auto) document.getElementById('full-close').focus({ preventScroll: true });
};
WandFull.close = function () {
if (!WandFull.active) return;
WandFull.active = false;
delete document.body.dataset.full;
WandFull.go('whole', true);
document.getElementById('btn-full')?.focus({ preventScroll: true });
};
WandFull.addPicture = function () {
if (!WandPlan.allowFrames(1)) return;
const w = document.getElementById('svg-wrapper'), i = WandFull.insets(), wall = state.wall;
const c = toWall(i.left + (w.clientWidth - i.left - i.right) / 2, i.top + (w.clientHeight - i.top - i.bottom) / 2);
const f = createFrame({});
f.x = Math.round(Math.max(0, Math.min(wall.width - f.width, c.x - f.width / 2)));
f.y = Math.round(Math.max(0, Math.min(wall.height - f.height, c.y - f.height / 2)));
const g = 6, free = (x, y) => x >= 0 && x + f.width <= wall.width && !state.frames.some(o => x < o.x + o.width + g && o.x < x + f.width + g && y < o.y + o.height + g && o.y < y + f.height + g);
if (!free(f.x, f.y)) {
const step = f.width + g, at = [];
for (let i = 1; i <= 12; i++) at.push(f.x + i * step, f.x - i * step);
const x = at.find(x => free(x, f.y)), spot = x == null && WandHang.spot(f.width, f.height);
if (x != null) f.x = Math.round(x);
else if (spot) { f.x = Math.round(spot.x); f.y = Math.round(spot.y); }
else { const l = state.frames[state.frames.length - 1]; f.x = Math.min(wall.width - f.width, l.x + 8); f.y = Math.min(wall.height - f.height, l.y + 8); }
}
state.frames.push(f);
applyAndCommit([f.id]);
selectFrame(f.id);
saveToHistory();
refreshUI();
const a = toSvg(f.x, f.y), b = toSvg(f.x + f.width, f.y + f.height);   // beside the last may be off the screen: show it
if (a.x < 0 || a.y < 0 || b.x > w.clientWidth || b.y > w.clientHeight) WandFull.go('whole');
};
WandFull.step = function (id, dir) {
const f = WandCard.frame();
if (!f) return;
const u = /in|"|″/.test(WandUnits.unitLabel()) ? 1.27 : 1, v = WandCard.FIELDS[id].get(f) / u;
WandCard.setFigure(id, (dir > 0 ? Math.floor(v + 1.001) : Math.ceil(v - 1.001)) * u);
};
function _wfMap() {
const w = document.getElementById('svg-wrapper'), W = state.wall.width, H = state.wall.height;
const a = toWall(0, 0), b = toWall(w.clientWidth, w.clientHeight), n = v => +v.toFixed(1);
const x = Math.max(0, a.x), y = Math.max(0, a.y), x2 = Math.min(W, b.x), y2 = Math.min(H, b.y);
if (x2 - x >= W - 1 && y2 - y >= H - 1) return '';                   // all of it is on screen: nothing to explain
const t = Math.max(W / 96, H / 60);
return `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><rect width="${W}" height="${H}" fill="${WandHome.wallFill()}"/>${WandZones.list(state).filter(z => z.kind === 'furniture' || z.kind === 'window' || z.kind === 'door').map(z => `<rect x="${n(z.x)}" y="${n(z.y)}" width="${n(z.width)}" height="${n(z.height)}" fill="${WandBrand.colors.ink}" opacity="0.18"/>`).join('')}${state.frames.map(f => `<rect x="${n(f.x)}" y="${n(f.y)}" width="${n(f.width)}" height="${n(f.height)}" fill="${state.selectedFrameIds.has(f.id) ? WandBrand.colors.blue : WandBrand.colors.ink}"/>`).join('')}<rect x="${n(x + t)}" y="${n(y + t)}" width="${n(Math.max(t, x2 - x - 2 * t))}" height="${n(Math.max(t, y2 - y - 2 * t))}" fill="none" stroke="${WandBrand.colors.red}" stroke-width="${n(2.5 * t)}"/></svg>`;
}
WandFull.update = function () {
const box = document.getElementById('full-ui');
if (!box || !matchMedia(WandFull.PHONE).matches) return;
const in3d = !!(window.Wand3D && Wand3D.active), where = WandFull.where(), set = (el, k, v) => { if (el[k] !== v) el[k] = v; };
const back = document.getElementById('full-view'), small = document.getElementById('btn-view-back');
const text = where !== 'whole' ? (in3d && where === 'free' ? 'Von vorn' : 'Ganze Wand') : 'Näher ran';
if (back.dataset.text !== text) { back.dataset.text = text; back.innerHTML = `${WandIcons.svg(text === 'Näher ran' ? 'zoom-in' : 'fit', 20)}<span>${text}</span>`; }
set(back, 'disabled', where === 'whole' && !state.frames.length);
set(small, 'hidden', where !== 'free');
const look = document.getElementById('btn-look');
if (look) set(look, 'hidden', !in3d);
const st = in3d ? 'Von vorn' : 'Ganze Wand';
if (small.lastChild.textContent !== st) small.lastChild.textContent = st;
if (!WandFull.active) return;
for (const [id, on] of [['full-2d', !in3d], ['full-3d', in3d]]) document.getElementById(id).setAttribute('aria-pressed', String(on));
set(document.getElementById('full-undo'), 'disabled', state.historyIndex <= 0);
set(document.getElementById('full-redo'), 'disabled', state.historyIndex >= state.history.length - 1);
set(document.getElementById('full-add'), 'hidden', in3d);
set(document.getElementById('full-turn'), 'hidden', in3d || where !== 'whole' || WandFull.sideways() || !!WandCard.frame());
const map = document.getElementById('full-map'), svg = in3d ? '' : _wfMap();
if (map._html !== svg) { map.innerHTML = map._html = svg; map.hidden = !svg; }
const f = in3d ? null : WandCard.frame(), sheet = document.getElementById('full-picture');
set(sheet, 'hidden', !f);
document.getElementById('full-bar').hidden = !!f;
if (!f) { sheet._id = null; return; }
if (sheet._id !== f.id) {                                             // on its side: next to the picture, not on it
sheet._id = f.id;
sheet.classList.toggle('is-left', toSvg(f.x + f.width / 2, 0).x > document.getElementById('svg-wrapper').clientWidth / 2);
}
set(document.getElementById('full-name'), 'textContent', f.name);
for (const b of sheet.querySelectorAll('[data-figure]')) {
const v = WandUnits.screenLength(WandCard.FIELDS[b.dataset.figure].get(f));           // whole cm, or feet and inches (units.js)
set(b, 'textContent', v);
}
for (const b of sheet.querySelectorAll('[data-step]')) set(b, 'disabled', !!f.locked);
set(document.getElementById('full-swap').lastChild, 'textContent', frameHasImage(f) ? 'Tauschen' : 'Motiv');
};
(function initFull() {
if (!window.WandHome || !WandHome.on()) return;
const area = document.getElementById('svg-wrapper'), ic = (n, s = 20) => WandIcons.svg(n, s);
const stepper = (id, label) => `<div class="full-step"><button type="button" data-step="-1" data-id="${id}" aria-label="${label}: 1 cm weniger">−</button><span><b data-figure="${id}"></b><small>${label}</small></span><button type="button" data-step="1" data-id="${id}" aria-label="${label}: 1 cm mehr">+</button></div>`;
const ui = document.createElement('div');
ui.id = 'full-ui';
ui.innerHTML = `
    <div class="full-small"><button type="button" id="btn-view-back" hidden>${ic('fit', 18)}<span>Ganze Wand</span></button><button type="button" id="btn-full">${ic('focus', 18)}<span>Gross</span></button></div>
    <div class="full-top"><button type="button" id="full-close">${ic('close', 18)}<span>Schliessen</span></button>
      <button type="button" id="full-map" aria-label="Übersicht: antippen springt an diese Stelle" hidden></button>
      <div class="full-pair"><button type="button" id="full-undo" aria-label="Rückgängig">${ic('undo')}</button><button type="button" id="full-redo" aria-label="Wiederholen">${ic('redo')}</button></div></div>
    <p class="full-turn" id="full-turn" hidden>Dreh das Handy für mehr Platz.</p>
    <div class="full-bar" id="full-bar"><div class="full-mode" role="group" aria-label="Ansicht der Wand"><button type="button" id="full-2d">2D</button><button type="button" id="full-3d">3D</button></div>
      <button type="button" id="full-view"></button><button type="button" id="full-add">${ic('frame-add')}<span>Bild</span></button></div>
    <div class="full-picture" id="full-picture" hidden><div class="full-head"><b id="full-name"></b><button type="button" id="full-done">Fertig</button></div>
      <div class="full-steps">${stepper('hc-centre', 'Mitte ab Boden')}${stepper('hc-left', 'Kante ab links')}</div>
      <div class="full-acts"><button type="button" id="full-swap">${ic('motif')}<span>Motiv</span></button><button type="button" id="full-copy">${ic('copy')}<span>Duplizieren</span></button><button type="button" id="full-delete">${ic('trash')}<span>Löschen</span></button></div></div>`;
area.append(ui);
const phone = matchMedia(WandFull.PHONE), place = () => {
const b = document.getElementById('btn-wall-3d');
if (!b) return;
if (phone.matches) document.getElementById('btn-full').before(b); else document.getElementById('wall-view').append(b);
const f = document.getElementById('btn-focus');                         // home-focus.js: always beside it
if (f) b.before(f);
};
phone.addEventListener('change', place); place();
if (window.Wand3D && Wand3D.initLook) Wand3D.initLook();                 // "Umschauen" sits with these buttons
const on = (id, fn) => document.getElementById(id).addEventListener('click', fn);
on('btn-full', () => WandFull.open());
on('btn-view-back', () => WandFull.go('whole'));
on('full-close', WandFull.close);
on('full-view', () => WandFull.go(WandFull.where() === 'whole' ? 'near' : 'whole'));
on('full-add', WandFull.addPicture);
on('full-undo', () => { undo(); WandFull.update(); });
on('full-redo', () => { redo(); WandFull.update(); });
on('full-done', () => selectFrame(null));
on('full-swap', () => WandMotifs.open());
on('full-copy', () => duplicateSelectedFrames());
on('full-delete', () => deleteSelectedFrames());
on('full-2d', () => Wand3D.setViewMode('2d').then(WandFull.update));
on('full-3d', () => { WandFull._near3d = false; selectFrame(null); Wand3D.setViewMode('3d').then(() => WandFull.go('whole', true)); });
on('full-picture', e => { const b = e.target.closest('[data-step]'); if (b) WandFull.step(b.dataset.id, +b.dataset.step); });
on('full-map', e => {
const r = e.currentTarget.querySelector('svg').getBoundingClientRect(), s = state.view.pxPerCm * state.view.zoom;
const x = (e.clientX - r.left) / r.width * state.wall.width, y = (e.clientY - r.top) / r.height * state.wall.height;
animateViewTo({ ...state.view, panX: area.clientWidth / 2 - x * s, panY: area.clientHeight / 2 - y * s, userAdjusted: true });
});
for (const t of ['mousedown', 'dblclick', 'contextmenu']) ui.addEventListener(t, e => e.stopPropagation());
const turned = () => {
if (window.WandHangMode && WandHangMode.on()) return;                    // at the wall the phone may lie on its side
const side = WandFull.sideways(), was = WandFull.active && WandFull.where();
if (side && !WandFull.active && state.frames.length) WandFull.open(true);
else if (!side && WandFull._auto && WandFull.active) WandFull.close();
else if (WandFull.active) requestAnimationFrame(() => WandFull.go(was === 'near' && !side ? 'near' : 'whole', true));
};
matchMedia(WandFull.SIDEWAYS).addEventListener('change', turned);
matchMedia(WandFull.PHONE).addEventListener('change', e => { if (!e.matches) WandFull.close(); });
addEventListener('load', () => { if (WandFull.sideways()) turned(); });
WandFull.update();
})();
