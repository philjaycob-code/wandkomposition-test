window.WandFull = window.WandFull || {};
WandFull.SIDEWAYS = '(max-height: 500px) and (orientation: landscape) and (pointer: coarse), (min-width: 761px) and (orientation: landscape)';      // the bar on the right
WandFull.on = () => !!window.WandHome && WandHome.on();
WandFull.sideways = () => matchMedia(WandFull.SIDEWAYS).matches;
WandFull.WIDE = '(min-width: 761px) and (orientation: landscape) and (min-height: 501px)';
WandFull.wide = () => WandFull.on() && matchMedia(WandFull.WIDE).matches;
const _wfPlace = e => { const r = e.getBoundingClientRect(), g = WandFeel.seen(e); return new DOMRect(r.x - (g.x ? g.x.p : 0), r.y - (g.y ? g.y.p : 0), r.width, r.height); };
const _wfSheets = all => [...document.querySelectorAll('#home-sheet, .app-body > .panel, #home-ask, #home-list, #home-select-bar, #home-ready, #room-page')]
.filter(e => !('leaving' in e.dataset) && e.checkVisibility()).map(e => Object.assign(_wfPlace(e), { room: e.id === 'room-page' })).filter(r => r.height > 4 && r.left < document.getElementById('svg-wrapper').getBoundingClientRect().right - 1 && (all || r.room || WandFull.sideways() || r.top > innerHeight * 0.3));      // "Dein Raum" always counts: it never covers the wall
const _wfRoomBeside = () => !!window.WandRoomPage && WandRoomPage.on && !WandFull.sideways() && WandRoomPage.column();
const _wfBarAbove = r => !(r.height > innerHeight * 0.6) && !(r.width <= innerWidth * 0.6 && r.left >= 200 && r.right > innerWidth * 0.75 && r.bottom > innerHeight - 80 && WandFull.sideways());
WandFull.insets = function (sheet) {
if (!WandFull.on()) return null;
const w = document.getElementById('svg-wrapper').getBoundingClientRect(), h = document.querySelector('.app-header').getBoundingClientRect(), dock = document.getElementById('home-dock');
const px = (name, or) => { const v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name)); return v >= 0 ? v : or; };
const b = dock.checkVisibility() ? dock.getBoundingClientRect() : { top: w.bottom - px('--bar-h', 62) - px('--edge-b', 0), left: WandFull.wide() ? w.right : w.right - 80 };
const top = Math.max(0, Math.round(h.bottom - w.top)) + 8, side = WandFull.sideways(), over = _wfSheets();
const task = WandFull.taskRoom();
if (side) return { top, bottom: 14 + task, left: 14, right: Math.round(Math.max(0, w.right - Math.min(b.left, ...(sheet ? over.filter(r => r.top < w.bottom - 14 - task).map(r => r.left) : [])))) + 14 };
if (sheet && _wfRoomBeside()) return { top, bottom: Math.round(w.bottom - b.top) + 14 + task, left: 14, right: Math.round(w.right - Math.min(w.right, ...over.map(r => r.left))) + 14 };
return { top, bottom: Math.round(w.bottom - Math.min(b.top, ...(sheet ? over.map(r => r.top) : []))) + 14 + task, left: 14, right: 14 };
};
WandFull.SHEET = 224;
WandFull.fit = function (box) {
const el = document.getElementById('svg-wrapper'), w = el.getBoundingClientRect(), dock = document.getElementById('home-dock'), root = getComputedStyle(document.documentElement);
const px = (name, or) => { const v = parseFloat(root.getPropertyValue(name)); return v >= 0 ? v : or; };
const top = Math.max(0, Math.round(document.querySelector('.app-header').getBoundingClientRect().bottom - w.top)) + 8, left = 14, bar = px('--bar-h', 62) + px('--edge-b', 0), low = dock.checkVisibility() && !WandFull.sideways() ? w.bottom - dock.getBoundingClientRect().top : WandFull.sideways() ? 0 : bar;
const side = WandFull.sideways() || (window.WandRoomPage && WandRoomPage.column());
const right = !side ? 14 : WandFull.wide() ? 14 : 14 + Math.min(320, innerWidth * 0.46) + (WandFull.sideways() ? px('--bar-w', 80) : 0) + px('--edge-r', 0);
const end = side ? el.clientHeight - low - 14 : el.clientHeight - low - WandFull.SHEET - 10, W = el.clientWidth - left - right, H = Math.max(60, end - top);
let s = Math.min(W / box.width, H / box.height);
if (!(s > 0)) s = state.view.pxPerCm > 0 ? state.view.pxPerCm : 0.1;
const free = H - box.height * s, y = top + (free > 64 ? (free - 64) / 2 : 0);
return { pxPerCm: s, zoom: 1, panX: left + (W - box.width * s) / 2 - box.x * s, panY: y - box.y * s, userAdjusted: false };
};
const _wfSame = (a, b) => !!a && !!b && ['panX', 'panY'].every(k => Math.abs(a[k] - b[k]) < 0.5) && Math.abs(a.pxPerCm * a.zoom - b.pxPerCm * b.zoom) < 0.001;
WandFull.where = function () {
if (window.Wand3D && Wand3D.active) return Wand3D.view && !Wand3D.view.isHome() ? 'free' : 'whole';
if (window.WandFocus && WandFocus.on) return 'focus';
return state.view.userAdjusted === false ? 'whole' : 'free';
};
const _wfLook = o => ({ transform: `translate(${o.x || 0}px, ${o.y || 0}px) scale(${1 + (o.s || 0)})` });
const _wfSeen = () => { const q = WandFeel.seen(document.getElementById('wall-svg')), v = k => (q[k] ? q[k].p : 0); return { x: v('x'), y: v('y'), s: v('s') }; };
WandFull._far = null;
WandFull._beyond = function (way, far = false, grows = false) {
const svg = document.getElementById('wall-svg'), w = document.getElementById('svg-wrapper'), W = w.clientWidth, H = w.clientHeight;
if (!way) {
if (WandFull._out) { WandFull._out = null; WandFull._far = null; delete svg.dataset.beyond; delete svg.dataset.grows; svg.querySelector('.rp-far')?.remove(); if (window.WandWallPhoto) WandWallPhoto.pass(null); }
return null;
}
const at = (edge, k) => way.map(o => (edge - o[k]) / (1 + o.s)), x = Math.min(0, ...at(0, 'x')), y = Math.min(0, ...at(0, 'y'));
svg.dataset.beyond = ''; WandFull._far = far ? way[0] : null; svg.toggleAttribute('data-grows', grows);
return WandFull._out = { x, y, w: Math.max(W, ...at(W, 'x')) - x, h: Math.max(H, ...at(H, 'y')) - y };
};
const _wfThere = out => () => { if (WandFull._out === out) WandFull._beyond(null); };
WandFull.glideTo = function (to, vel) {
cancelCameraAnimation();
const v = state.view, k0 = v.pxPerCm * v.zoom, k1 = to.pxPerCm * to.zoom, o = _wfSeen(), s = (1 + o.s) * k0 / k1, run = WandFeel.seen(document.getElementById('wall-svg'));
const add = { x: (1 + o.s) * v.panX - s * to.panX, y: (1 + o.s) * v.panY - s * to.panY, s: s - 1 - o.s };
if (!vel && run.s) {
const vs = run.s.v * k0 / k1;
vel = { x: run.x.v + run.s.v * v.panX - vs * to.panX, y: run.y.v + run.s.v * v.panY - vs * to.panY, s: vs };
}
Object.assign(v, to);
if (window.WandGlow) WandGlow.viewRests(false);                  // drawn once, then only moved: the soft glow
const from = WandFeel.gliding() ? WandFeel.way({ x: o.x + add.x, y: o.y + add.y, s: s - 1 }, vel) : null;
const grows = Math.abs(Math.log(s)) > 0.2;
let out = WandFull._beyond(from, true, grows);
render();
if (WandFull._out !== out) out = WandFull._beyond(from, true, grows);         // the drawing itself sent the view somewhere (WandFocus.sync)
WandFeel.glide(document.getElementById('wall-svg'), add, { show: _wfLook, vel, end: _wfThere(out), drawn: !run.s });
};
WandFull.freeze = function () {
const el = document.getElementById('wall-svg'), o = _wfSeen(), v = state.view, held = _wfSame(WandFull._held, v), near = _wfSame(WandFull._near, v);
if (!WandFeel.seen(el).x) return;
WandFeel.stop(el); WandFull._beyond(null); WandFull._late = true;                        // it was on its way: it goes on when the finger is up
v.zoom *= 1 + o.s; v.panX = o.x + (1 + o.s) * v.panX; v.panY = o.y + (1 + o.s) * v.panY;
if (held) WandFull._held = { ...v };                             // still the finger's view: `settle` brings it home when nothing else happens
if (near) Object.assign(WandFull._near, v);
render();
};
WandFull.push = function (from, dx, dy) {
const v = state.view;
Object.assign(v, from, { panX: from.panX + dx, panY: from.panY + dy, userAdjusted: true });
const want = { x: v.panX, y: v.panY };
WandFull.afterFinger();
const soft = d => Math.sign(d) * 70 * (1 - 1 / (1 + Math.abs(d) * 0.45 / 70));
WandFull._over = { x: soft(want.x - v.panX), y: soft(want.y - v.panY) };
if (window.WandGlow) WandGlow.viewMoves();
WandFull._beyond(WandFull._over.x || WandFull._over.y ? [{ ...WandFull._over, s: 0 }] : null);
render();
WandFeel.hold(document.getElementById('wall-svg'), { ...WandFull._over, s: 0 }, _wfLook);
};
WandFull.letGo = function (speed, goesOn) {
const v = state.view, was = { ...v }, over = WandFull._over || { x: 0, y: 0 };
WandFull._over = null;
if (!goesOn && WandFull.comeHome(over.x || over.y ? null : speed)) return;
if (WandFeel.gliding() && !over.x && !over.y && Math.hypot(speed.x, speed.y) > 60) {
const to = { ...v, panX: v.panX + speed.x * 0.2, panY: v.panY + speed.y * 0.2 };
Object.assign(v, to); WandFull.afterFinger();
const end = { ...v };
Object.assign(v, was);
WandFull.glideTo(end, speed);
} else WandFeel.glide(document.getElementById('wall-svg'), {}, { show: _wfLook, end: _wfThere(WandFull._out) });
};
WandFull.FAR = 0.15;
WandFull.far = function () {
const v = state.view, w = document.getElementById('svg-wrapper');
if (v.userAdjusted === false || !w.clientWidth) return false;
const fit = computeFitView(), k = v.pxPerCm * v.zoom, k0 = fit.pxPerCm * fit.zoom;
if (_wfSame(fit, v)) return false;
if (k > k0 * (1 + WandFull.FAR) || k < k0 / (1 + WandFull.FAR)) return true;
const b = (window.WandRoomUI && WandRoomUI.fitBox()) || { x: 0, y: 0, width: state.wall.width, height: state.wall.height }, r = WandFull.room(b.height * k);
const out = (from, size, lo, hi) => Math.max(0, lo - from) + Math.max(0, from + size - hi) > size * WandFull.FAR;
return out(v.panX + b.x * k, b.width * k, r.left, r.right) || out(v.panY + b.y * k, b.height * k, r.top, r.bottom);
};
WandFull.comeHome = function (speed) {
if (!WandFull.on() || (window.WandFocus && WandFocus.on) || state.view.userAdjusted === false || WandFull.nearOn() || WandFull.far()) return false;
WandFull.glideTo(computeFitView(), speed || undefined);
return true;
};
WandFull.settle = function () {
if (!WandFull.on() || !document.getElementById('svg-wrapper').clientWidth) return;
if (WandFull._down) { WandFull._late = true; return; }
if (window.WandFocus && WandFocus.on) { WandFocus.sync(); return; }
let to;
if (state.view.userAdjusted !== false) {
const many = getEditMode() === 'zones' ? [] : getSelectedFrames();
if (_wfSame(WandFull._near, state.view) && many.map(f => f.id).join() === WandFull._near.ids) { WandFull.near(many); return; }
if (!_wfSame(WandFull._held, state.view)) return;
const was = { ...state.view };
WandFull.holdWall(); to = { ...state.view }; Object.assign(state.view, was);
} else to = computeFitView();
if (!_wfSame(to, state.view)) WandFull.glideTo(to);
};
WandFull.arrive = function () {
const w = document.getElementById('svg-wrapper'), v = state.view;
if (!WandFull.on() || !w.clientWidth) return;
cancelCameraAnimation();
if (WandFull._down || v.userAdjusted === false || (window.WandFocus && WandFocus.on)) { WandFull.settle(); return; }
const was = { ...v }, i = WandFull.insets(), k = v.pxPerCm * v.zoom, half = (pan, size, from, to) => Math.min(to, pan + size) - Math.max(from, pan) >= Math.min(size, to - from) / 2;
const far = !half(v.panX, state.wall.width * k, i.left, w.clientWidth - i.right) || !half(v.panY, state.wall.height * k, i.top, w.clientHeight - i.bottom);
if (!far && !_wfSame(WandFull._held, v)) return;
if (far) WandFull.holdWall({ x: 0, y: 0, width: state.wall.width, height: state.wall.height });      // "Ganzer Raum": first the wall itself, then the row
WandFull.holdWall();
const to = { ...v };
Object.assign(v, was);
if (!_wfSame(to, v)) WandFull.glideTo(to);
};
WandFull.keepWall = function () {
const w = document.getElementById('svg-wrapper'), v = state.view, W = w.clientWidth / 2, H = w.clientHeight / 2;
const fit = computeFitView().pxPerCm, s = v.pxPerCm * v.zoom;
if (s < fit * 0.7) zoomAtPoint(W, H, fit * 0.7 / s);
const k = v.pxPerCm * v.zoom;
v.panX = Math.min(W, Math.max(W - state.wall.width * k, v.panX));
v.panY = Math.min(H, Math.max(H - state.wall.height * k, v.panY));
};
WandFull._open = () => document.body.dataset.homeSettings === 'open' || !!document.getElementById('home-sheet')?.checkVisibility() || !!document.getElementById('room-page')?.checkVisibility();
WandFull.room = function (high) {
const open = WandFull._open();
const w = document.getElementById('svg-wrapper'), i = WandFull.insets(open), low = w.clientHeight - i.bottom, free = low + WandFull.taskRoom() + 4;
return { left: i.left, right: w.clientWidth - i.right, top: i.top, bottom: open && !WandFull.sideways() && high > low - i.top && high <= free - i.top ? free : low };
};
WandFull.holdWall = function (only, how) {
const w = document.getElementById('svg-wrapper'), v = state.view, fit = computeFitView();
if (v.pxPerCm * v.zoom <= fit.pxPerCm * 1.001) { Object.assign(v, fit); WandFull._held = WandFull._loose = null; return; }
const k = v.pxPerCm * v.zoom, box = only || (window.WandRoomUI && WandRoomUI.fitBox()) || { x: 0, y: 0, width: state.wall.width, height: state.wall.height };
const loose = how === 'finger' && WandFull._loose && Math.abs(WandFull._loose.k - k) < 1e-6 ? WandFull._loose : null;
const keep = (pan, at, size, from, to, rest, was, left) => {                      // the edge of the wall in px → allowed range
const edge = pan + at;
let a = Math.min(from, to - size), b = Math.max(from, to - size);
if (how === 'pinch' && !WandFull._open()) { a = Math.min(a, rest + was - size); b = Math.max(b, rest); } else if (loose) { a = Math.min(a, left + at); b = Math.max(b, left + at); }
return Math.min(b, Math.max(a, edge)) - at;
};
const r = WandFull.room(box.height * k), n = fit.pxPerCm * fit.zoom;
v.panX = keep(v.panX, box.x * k, box.width * k, r.left, r.right, fit.panX + box.x * n, box.width * n, loose && loose.x);
v.panY = keep(v.panY, box.y * k, box.height * k, r.top, r.bottom, fit.panY + box.y * n, box.height * n, loose && loose.y);
WandFull._loose = how ? { k, x: v.panX, y: v.panY } : null;
v.userAdjusted = true;
WandFull._held = { ...v };
};
WandFull.afterFinger = function (two) {
if (!(window.WandFocus && WandFocus.on) && WandFull.on()) WandFull.holdWall(null, two ? 'pinch' : 'finger'); else WandFull.keepWall();
};
WandFull.lastPlace = function () {
if (document.body.hasAttribute('data-look') || (window.WandHangMode && WandHangMode.on())) return null;
if (window.Wand3D && Wand3D.wanted()) return '2d';                          // also while it loads: a tap ends that
if (window.WandRoomPage && WandRoomPage.fromAbove()) return null;
if ((window.WandFocus && WandFocus.on) || WandFull.nearOn() || WandFull.far()) return 'ganz';
if ((window.WandRoomPage && WandRoomPage.on) || (window.WandSelect && WandSelect.on)) return null;
return '3d';
};
WandFull._seat = function (sw) {
const held = (window.WandRoomPage && WandRoomPage.on) || (window.WandSelect && WandSelect.on);
const to = WandFull.sideways() ? document.querySelector('.app-header') : held ? document.querySelector('.view-more') : document.getElementById('home-dock');
if (sw.parentElement === to) return;
const had = sw.contains(document.activeElement) ? document.activeElement : null;
if (to.matches('.app-header')) to.querySelector('.header-actions').before(sw); else if (held) to.prepend(sw); else to.append(sw);
if (had) had.focus({ preventScroll: true });                               // moving it takes the focus away
};
WandFull.TURN_MS = 350;      // WandTouch.DOUBLE_MS and a little more; touch.js comes later
const _wfMany = () => { const l = getEditMode() === 'zones' || (window.WandRoomPage && WandRoomPage.on) ? [] : getSelectedFrames(); return l.length > 1 ? l : null; };
WandFull.nearOn = function () { const l = _wfMany(); return !!l && !!WandFull._near && _wfSame(WandFull._near, state.view) && l.map(f => f.id).join() === WandFull._near.ids; };
WandFull.manyTitle = n => WandFull.sideways() && innerWidth <= 660 ? `${n} Bilder` : `${n} ausgewählt`;
WandFull.near = function (frames) {
const w = document.getElementById('svg-wrapper'), i = WandFull.insets(true), x = Math.min(...frames.map(f => f.x)), y = Math.min(...frames.map(f => f.y));
const bw = Math.max(...frames.map(f => f.x + f.width)) - x, bh = Math.max(...frames.map(f => f.y + f.height)) - y, W = w.clientWidth - i.left - i.right, H = w.clientHeight - i.top - i.bottom;
const s = Math.max(computeFitView().pxPerCm, Math.min(W / (bw * 1.15), H / (bh * 1.15)));
const to = { pxPerCm: s, zoom: 1, panX: i.left + W / 2 - (x + bw / 2) * s, panY: i.top + H / 2 - (y + bh / 2) * s, userAdjusted: true };
WandFull._near = { ...to, ids: frames.map(f => f.id).join() };      // which view, of which pictures (see `settle`)
if (!state.view.userAdjusted || !_wfSame(to, state.view)) WandFull.glideTo(to);
};
WandFull.look = async function (to) {
const in3d = window.Wand3D && Wand3D.wanted(), room = window.WandRoomPage && WandRoomPage.on;      // shown or on its way
if (to === 'fokus' && !WandFocus.thing() && !_wfMany()) return;             // only what is chosen comes near (owner, 26.12.2026); in 3D nothing is
if (room && to === '3d' && !WandRoomPage.leave()) return;
if (to === '3d') {
if (WandHome._sheet) WandHome.tool(null, document.getElementById('view-switch').contains(document.activeElement));      // Enter on "3D": the focus stays on the one button, or the second Enter would not end the loading (VX-1)
if (WandHome.view() === 'picture') { setEditMode('frames'); selectFrame(null); }
if (window.Wand3D && Wand3D.active) { if (Wand3D.view) Wand3D.view.goHome(null, _cameraAnimationEnabled()); } else await Wand3D.setViewMode('3d');
} else {
if (in3d) await Wand3D.setViewMode('2d');
if (to === 'fokus') {
const many = _wfMany();
if (many) { WandFull.near(many); WandFull.update(); return; }      // several: the wall comes up to them, no figures
if (!WandFocus.on) WandFocus.start();
} else if (WandFocus.on) WandFocus.stop();
else WandFull.glideTo(computeFitView());
}
WandFull.update();
};
WandFull.stepsOrder = function () {
const steps = document.getElementById('home-steps'), left = document.querySelector('.header-left'), side = WandFull.sideways();
if (!steps || (steps.previousElementSibling === left) === side) return;
const had = steps.contains(document.activeElement) ? document.activeElement : null;
if (side) left.after(steps); else left.before(steps);
if (had) had.focus({ preventScroll: true });                               // moving it takes the focus away
};
WandFull.step = function (id, dir) {
const f = WandCard.frame();
if (!f) return;
WandCard.setFigure(id, WandFull.stepTo(id, dir, f));
};
WandFull.nextUnit = function (cm, dir, by = 1) {
const u = (/in|"|″/.test(WandUnits.unitLabel()) ? 1.27 : 1) * by, v = cm / u;
return (dir > 0 ? Math.floor(v + 1.001) : Math.ceil(v - 1.001)) * u;
};
WandFull.stepTo = function (id, dir, f) {
const to = WandFull.nextUnit(WandCard.FIELDS[id].get(f), dir);
if (!WandCard.PLACES.includes(id)) return to;      // the size ends at 1 and 500 (WandCard.figures)
const [lo, hi] = WandCard.range(id, f);                      // the last step ends at the edge of the wall
return Math.max(lo, Math.min(hi, to));
};
WandFull.enter = function (el, from) { if (WandFull.on() && !WandFull.wide() && el && el.checkVisibility()) WandFeel.glide(el, { y: from == null ? el.offsetHeight + 24 : from }, { vel: { y: 0 } }); };
WandFull.leave = function (el, vel) {
if (!WandFull.on() || WandFull.wide() || !WandFeel.gliding() || !el || !el.checkVisibility()) return;
const copy = el.cloneNode(true), at = WandFeel.seen(el).y, was = el.querySelectorAll('input, select, textarea'), r = el.getBoundingClientRect();
copy.querySelectorAll('input, select, textarea').forEach((f, i) => { f.value = was[i].value; f.removeAttribute('name'); });
const box = document.createElement('div');
box.className = 'app-body sheet-leaving'; box.setAttribute('aria-hidden', 'true'); box.inert = true;
copy.dataset.leaving = '';
Object.assign(copy.style, { left: `${r.left}px`, top: `${r.top - (at ? at.p : 0)}px`, right: 'auto', bottom: 'auto', width: `${r.width}px`, height: `${r.height}px`, maxHeight: 'none' });
copy.style.setProperty('display', getComputedStyle(el).display, 'important');
box.append(copy);
document.body.append(box);
const inner = el.querySelector('.home-sheet-body') || el, to = copy.querySelector('.home-sheet-body') || copy;
to.scrollTop = inner.scrollTop;
WandFeel.stop(el);
if (at) WandFeel.hold(copy, { y: at.p });
WandFeel.go(copy, { y: el.offsetHeight + 24 }, () => box.remove(), vel && { vel });
};
WandFull.pull = function (el, grip, close) {
let p = null;
el.addEventListener('pointerdown', e => {
if (!WandFull.on() || WandFull.sideways() || !e.target.closest(grip) || e.target.closest('input, .home-sheet-done, .hc-title .btn, .hc-done, .home-back, .bl-more')) return;
const now = WandFeel.seen(el).y;
p = { y: e.clientY, id: e.pointerId, from: now ? now.p : 0, dy: 0, moved: false, way: WandFeel.track() };
if (now) WandFeel.hold(el);
p.way.add(0, e.clientY);
});
addEventListener('pointermove', e => {
if (!p || e.pointerId !== p.id) return;
p.way.add(0, e.clientY);
const raw = e.clientY - p.y + p.from;
if (Math.abs(e.clientY - p.y) > 6) p.moved = true;
if (!p.moved) return;
p.dy = raw > 0 ? raw : Math.max(-14, raw * 0.2);             // up: a rubber band, at most 14 px
WandFeel.hold(el, { y: p.dy });
});
const letGo = e => {
if (!p || e.pointerId !== p.id) return;
const q = p, v = q.way.speed(); p = null;
if (!q.moved) { if (q.from) WandFeel.glide(el); return; }
el._swiped = true; setTimeout(() => { el._swiped = false; }, 0);    // the click after it is not a tap on the grabber
if (e.type === 'pointerup' && v.y > -100 && q.dy + v.y * 0.12 > Math.min(120, el.offsetHeight * 0.34)) close({ y: Math.max(0, v.y) });
else WandFeel.glide(el, {}, { vel: { y: v.y } });
};
addEventListener('pointerup', letGo); addEventListener('pointercancel', letGo);
el.addEventListener('click', e => { if (el._swiped) { e.stopPropagation(); e.preventDefault(); } }, true);
};
WandFull.settings = function (open, vel) {
const el = document.querySelector('.app-body > .panel-right'), was = document.body.dataset.homeSettings === 'open';
open = !!open || (WandFull.wide() && ['picture', 'zone'].includes(document.body.dataset.homeBar));      // the column has room for them
if (open === was) return;
const before = el.checkVisibility() ? el.getBoundingClientRect() : null, seen = WandFeel.seen(el).y;
if (!open && before) WandFull.leave(el, vel);
if (open) document.body.dataset.homeSettings = 'open'; else { delete document.body.dataset.homeSettings; WandHome.putAway(); }
document.getElementById('home-many')?.setAttribute('aria-expanded', String(open));
el.scrollTop = 0;
const now = el.getBoundingClientRect();
if (open && before) WandFull.enter(el, now.height - before.height + (seen ? seen.p : 0));
WandFull.task();
};
WandFull.zoneTab = function (id) {
const same = document.body.dataset.homeSettings === 'open' && (document.body.dataset.homeZoneTab || 'size') === id;
document.body.dataset.homeZoneTab = id;
WandFull.settings(!same);
WandFull.bar();
};
WandFull._zoneAt = '';
WandFull._zoneTop = function (open) {
const box = document.getElementById('inspector-empty-zone'), at = open ? `${state.ui && state.ui.selectedZoneId} ${document.body.dataset.homeZoneTab || 'size'}` : '';
if (!box) return;
if (at && at !== WandFull._zoneAt) box.scrollTop = 0;
WandFull._zoneAt = at;
WandFull._zoneMore();
};
WandFull._zoneMore = () => { const e = document.getElementById('inspector-empty-zone'); e.toggleAttribute('data-more', e.scrollHeight - e.scrollTop - e.clientHeight > 8); };      // 8: the air at its end
WandFull.bar = function () {
const dock = document.getElementById('home-dock');
if (!dock) return;
if (window.WandRoomPage && WandRoomPage.on) { document.body.dataset.homeBar = dock.dataset.kind = 'room'; return; }      // what is chosen in there stands in its own sheet; the rest is as it was left
const t = WandHome.view() === 'picture' && (getEditMode() === 'zones' ? (state.ui && state.ui.selectedZoneId ? 'zone' : null) : WandCard.frame() ? 'picture' : null), kind = t || 'tools';
const was = document.body.dataset.homeBar;
document.body.dataset.homeBar = kind;
const many = !WandFull.wide() && !t && WandHome.view() === 'picture' && getEditMode() !== 'zones' && state.selectedFrameIds.size > 1, wasMany = 'homeMany' in document.body.dataset;
if (many !== wasMany) {
if (many) document.body.dataset.homeMany = 'on'; else delete document.body.dataset.homeMany;
if (!WandFull.wide()) {                              // from one to several and back: the line first, whatever was open before
delete document.body.dataset.homeSettings;
document.querySelector('.app-body > .panel-right').scrollTop = 0;
document.getElementById('home-many')?.setAttribute('aria-expanded', 'false');
}
}
if (was === 'tools' && t && !wasMany) WandFull.enter(document.querySelector('.app-body > .panel-right'));
if (!t && !many && document.body.dataset.homeSettings) WandFull.settings(false);
if (t && WandFull.wide()) WandFull.settings(true);
if (dock.dataset.kind !== kind) {
dock.dataset.kind = kind;
if (WandFull.on() && WandFeel.gliding()) for (const e of dock.children) if (e.id !== 'view-switch') e.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: WandFeel.ms('fast') });      // the last place stays as it is
}
const open = document.body.dataset.homeSettings === 'open';
for (const b of dock.querySelectorAll('[data-zone-tab]')) b.setAttribute('aria-pressed', String(open && b.dataset.zoneTab === (document.body.dataset.homeZoneTab || 'size')));
WandFull._zoneTop(kind === 'zone' && open);
for (const b of dock.querySelectorAll('[data-home^="tool:"]')) b.setAttribute('aria-expanded', String(WandHome.view() === 'start' && b.dataset.home === `tool:${WandHome._sheet}`));
};
WandFull.wholeGroup = false;
WandFull.chosenGroup = () => (WandFull.wholeGroup && getSelectedFrames().length > 1 && getGroupMatchingSelection()) || null;
WandFull.chooseGroup = function (frameId) {
const g = getGroupForFrame(frameId);
if (!g) return;
WandFull.wholeGroup = true;
state.selectedGroupId = g.id; state.selectedFrameIds = new Set(g.frameIds); state.selectedFrameId = frameId;      // the picture the sign leads back to
state.selectedGuideId = null;
updateFrameList(); updateFrameEditor(); renderSelectionActionBar(); renderSelectionAlignPanel(); render();
};
WandFull.groupPress = function () {
const g = WandFull.chosenGroup(), f = WandCard.frame();
if (g) { WandFull.wholeGroup = false; selectFrameInsideGroup(g.frameIds.includes(state.selectedFrameId) ? state.selectedFrameId : g.frameIds[0]); }
else if (f) WandFull.chooseGroup(f.id);
};
WandFull._groupEnds = function () {
if (!WandFull.wholeGroup) return;
const f = WandCard.frame();
if (f ? getGroupForFrame(f.id) : !WandFull.chosenGroup()) WandFull.wholeGroup = false;      // the choice itself: copies and the choosing rectangle leave selectedGroupId as it was
};
WandFull._taskAir = () => innerHeight <= 620 ? 10 : 16;
WandFull._taskDue = () => !!(window.WandCard && (WandCard.frame() || WandFull.chosenGroup())) && !(window.WandSelect && WandSelect.on) && !(window.Wand3D && Wand3D.active) && !document.body.hasAttribute('data-look');
WandFull.taskRoom = function () {
const bar = document.getElementById('home-task');
if (!bar || !WandFull.on() || (window.WandRoomPage && WandRoomPage.on) || (innerHeight < 520 && innerHeight > innerWidth)) return 0;      // only a low upright window; a low wide one (a zoomed computer window) keeps the strip
return 48 + WandFull._taskAir() + (innerHeight <= 620 ? 0 : 4);
};
WandFull.TASK_HOLD_MS = 600;
WandFull.headEnd = function () {
const b = document.getElementById('save-state');
return Math.max(document.querySelector('.app-header').getBoundingClientRect().bottom, b && b.checkVisibility() ? b.getBoundingClientRect().bottom : 0);
};
WandFull._guard = function (r, ms = WandFull.TASK_HOLD_MS) {          // a rectangle: lie there; true: stay a moment longer; null: away
const g = document.getElementById('home-task-guard');
if (!g) return;
clearTimeout(g._t);
if (!r) { g.hidden = true; return; }
if (r !== true) Object.assign(g.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
g.hidden = false;
g._t = setTimeout(() => WandFull._guard(null), ms);
};
WandFull.task = function (ask) {          // ask === true: only tell where the bar stands in the end (viewport px), touch nothing; null where it is not shown. For the figures (home-focus.js).
ask = ask === true;                     // it is also a listener for `resize`, which hands it an event
const bar = document.getElementById('home-task');
if (!bar) return null;
if (!ask) WandFull._groupEnds();
if (!ask && window.WandWarn) requestAnimationFrame(WandWarn.place);      // the button with the open points finds its place by the same sheets
let show = WandFull._taskDue() && !(state.drag && state.drag.active), bottom = innerHeight,      // not while its picture is being dragged
right = innerWidth, edge = innerWidth, x = 0, y = 0;
const one = WandCard.frame(), whole = one ? null : WandFull.chosenGroup(), five = !!whole || !!(one && getGroupForFrame(one.id));
let left = 0, tight = false;
if (show) {
for (const e of document.querySelectorAll('.app-body > .panel-right, #home-sheet, #home-ask, #home-list, #home-ready, #home-dock')) {
if (!e.checkVisibility() || 'leaving' in e.dataset) continue;
const q = _wfPlace(e);
if (!q.height || !q.width) continue;
if (_wfBarAbove(q)) bottom = Math.min(bottom, q.top); else right = Math.min(right, q.left);
if (q.height > innerHeight * 0.6) edge = Math.min(edge, q.left);              // a column hides what is behind it, a card in the corner does not
}
tight = five && right < 240;                                                  // a phone of 568 px on its side: the five just fit beside the sheet
const n = five ? 5 : 4, gap = tight ? 0 : 2, wide = parseFloat(getComputedStyle(bar).getPropertyValue('--task-w')) || 44, span = n * wide + (n - 1) * gap + 4, off = whole ? 3 * (wide + gap) / 2 : 0;      // `--task-w` stands in theme-home.css, with or without words; counted, because the bar may be hidden or still show the other signs
x = Math.round(Math.max(span / 2 + (tight ? 1 : 4), right / 2)); left = x + off; y = Math.round(bottom - WandFull._taskAir() - 48);
const top = document.querySelector('.app-header').getBoundingClientRect().bottom, w = document.getElementById('svg-wrapper').getBoundingClientRect();
const seen = (one ? [one] : whole.frameIds.map(getFrame).filter(Boolean)).filter(f => ask || document.querySelector(`#wall-svg [data-frame-id="${CSS.escape(f.id)}"]`))      // asked while the wall is being drawn: the picture's element may not be there yet
.map(f => { const a = toSvg(f.x, f.y), b = toSvg(f.x + f.width, f.y + f.height); return { left: w.left + a.x, top: w.top + a.y, right: w.left + b.x, bottom: w.top + b.y }; })
.filter(r => !(r.right < 0 || r.left > edge || r.bottom < top || r.top > bottom));
show = seen.length > 0;
const half = span / 2 - off, on = at => seen.some(r => r.left < left + half && r.right > left - half && r.top < at + 48 && r.bottom > at), up = Math.round(WandFull.headEnd() + WandFull._taskAir());
if (show && on(y) && !on(up)) y = up;
if (ask) return show ? { left: left - half, right: left + half, top: y, bottom: y + 48 } : null;
}
if (ask) return null;
if (bar.hidden === show) { if (show) WandFull._guard(null); bar.hidden = !show; bar._at = ''; }      // the bar is back: the place is its own again
if (!show) return;
const fo = document.getElementById('ht-focus'), on = !!(window.WandFocus && WandFocus.on);
if (fo.getAttribute('aria-pressed') !== String(on)) fo.setAttribute('aria-pressed', String(on));
const gs = document.getElementById('ht-group'), kind = `${whole ? 'group' : five} ${tight}`, other = bar._kind !== kind;
if (other && gs) {
bar._kind = kind;
for (const id of ['ht-swap', 'ht-focus', 'hc-copy']) document.getElementById(id).hidden = !!whole;
gs.hidden = !five; gs.setAttribute('aria-pressed', String(!!whole));
bar.setAttribute('aria-label', whole ? 'Gewählte Gruppe' : 'Gewähltes Bild');
bar.toggleAttribute('data-tight', tight);
}
const at = `${x}px ${y}px`;
if (bar._at === at && !other) return;
bar.style.transition = bar._at && !other && WandFeel.gliding() ? '' : 'none';    // it appears at its place, and moves with a sheet only where the app moves at all; with other signs it is there at once
bar._at = at; bar.style.left = `${left}px`; bar.style.top = `${y}px`;
const note = document.querySelector('.wand-pool-toast.show');                    // a message that shows makes room for the bar's new place
if (note && window.WandImagePool && WandImagePool._toastPlace) WandImagePool._toastPlace();
};
WandFull.update = function () {
WandFull.task();
const sw = document.getElementById('view-switch'), d3 = document.getElementById('btn-wall-3d');
if (!sw || !WandFull.on() || !sw.contains(d3)) return;
const in3d = !!(window.Wand3D && Wand3D.active), where = WandFull.where(), now = WandFull.lastPlace() || '', was = sw.dataset.now;
WandFull._seat(sw);
if (window.Wand3D && Wand3D.loading()) Wand3D.signPlace();
if (was !== now) {
const had = sw.contains(document.activeElement), whole = document.getElementById('btn-view-whole');
sw.dataset.now = now;
if (was && now) sw._turned = performance.now();
whole.hidden = now !== 'ganz'; d3.hidden = now === 'ganz';                // exactly one; with nothing to offer it is out of sight and keeps its place in the header (theme-home.css)
const flat = now === '2d', word = flat ? '2D' : '3D';
if (now !== 'ganz' && d3.textContent !== word) {
d3.innerHTML = `${WandIcons.svg(flat ? 'flat' : 'cube', 20)}<span>${word}</span>`;
d3.title = flat ? 'Zurück zur flachen Wand' : 'In 3D ansehen'; d3.setAttribute('aria-label', d3.title);
}
if (had) sw._had = true;
}
const many = document.getElementById('many-focus'), none = !_wfMany(), near = String(WandFull.nearOn());
if (many && many.hidden !== none) many.hidden = none;
if (many && many.getAttribute('aria-pressed') !== near) many.setAttribute('aria-pressed', near);
const back = document.getElementById('btn-view-back'), look = document.getElementById('btn-look');
if (back.hidden !== !(in3d && where === 'free')) back.hidden = !(in3d && where === 'free');
if (look && look.hidden === in3d) look.hidden = !in3d;
WandFull._float();
if (sw._had) {                                                             // pressed with a key: the focus goes on to what stands there now
sw._had = false;
(now === 'ganz' ? document.getElementById('btn-view-whole') : now ? d3 : document.querySelector('#rp-focus:not([hidden])') || document.querySelector('#home-steps [aria-current="step"]') || document.getElementById('btn-step-design')).focus({ preventScroll: true });
}
const a = toSvg(0, 0).y, b = toSvg(0, state.wall.height).y, room = `${Math.round(a)}px ${Math.round(b)}px`, svg = document.getElementById('wall-svg');
if (window.WandRoomPage) WandRoomPage.grid();
if (WandFull._far && window.WandWallPhoto) WandWallPhoto.pass(WandFull._far);
if (svg._room !== room) { svg._room = room; svg.style.setProperty('--room-top', `${Math.round(a)}px`); svg.style.setProperty('--room-floor', `${Math.round(b)}px`); }
};
WandFull._float = function () {
const more = document.querySelector('.view-more'), f = document.getElementById('rp-focus'), room = !!window.WandRoomPage && WandRoomPage.on;
const show = room && !!window.WandFocus && !WandFocus.on && !!WandFocus.thing() && !(state.zoneDrag && state.zoneDrag.moved);      // not while the thing is pulled: figures stand there then
if (f.hidden === show) {
const had = document.activeElement === f;
f.hidden = !show; more._at = '';
if (had && !show) (document.querySelector('#rp-walk:not([hidden]) button:not([data-off])') || document.getElementById('btn-view-whole')).focus({ preventScroll: true });      // pressed with a key: on to what stands there now
}
const sw = document.getElementById('view-switch'), whole = more.contains(sw) && !!sw.dataset.now;
if (!show && !whole) more._at = '';
if (!room || (!show && !whole)) { if (!room && more.style.left) more.style.left = more.style.top = ''; return; }
const i = WandFull.insets(true), r = document.getElementById('svg-wrapper').getBoundingClientRect(), w = more.offsetWidth, h = 44;
const x = r.left + i.left + (r.width - i.left - i.right) / 2, up = Math.max(r.top + i.top, WandFull.headEnd() + 8), low = r.bottom - i.bottom + 14 - 8 - h, box = WandRoomPage.chosenBox();
const on = y => !!box && box.left < x + w / 2 + 4 && box.right > x - w / 2 - 4 && box.top < y + h + 2 && box.bottom > y - 2;
const corner = WandFocus.on && !WandRoomPage.walkRoom();
const down = !WandFocus.on && low > up && (on(up) || (WandFull._aside && !on(low)));
const at = corner ? `${Math.round(r.left + i.left + w / 2)}px ${Math.round(low)}px` : `${Math.round(x)}px ${Math.round(down ? low : up)}px`;
if (more._at === at) return;
more._at = at; [more.style.left, more.style.top] = at.split(' ');
if (!state.zoneDrag && document.querySelector('.wand-pool-toast.show')) WandImagePool._toastPlace();      // a message makes room for it
};
WandFull.stepAside = function (down) {
const f = document.getElementById('rp-focus'), more = document.querySelector('.view-more');
if (!!WandFull._aside === down || !f || !more) return false;
if (!down && WandFull._pressed) { WandFull._backLater = true; return false; }
if (down && (f.hidden || state.zoneDrag || !document.querySelector('.wand-pool-toast.show'))) return false;
const was = more._at;
WandFull._aside = down;
WandFull._float();
return down && more._at !== was;
};
WandFull._pressEnds = function () {
clearTimeout(WandFull._pressTimer);
WandFull._pressed = false;
if (!WandFull._backLater) return;
WandFull._backLater = false;
if (!document.querySelector('.wand-pool-toast.show')) WandFull.stepAside(false);
};
(function initFull() {
if (!window.WandHome || !WandHome.on()) return;
const ic = (n, s = 20) => WandIcons.svg(n, s), wall = document.getElementById('svg-wrapper');
const ui = document.createElement('div');
ui.id = 'view-switch'; ui.className = 'view-switch';
ui.innerHTML = `<div class="view-seg"><button type="button" id="btn-view-whole" aria-label="Ganze Wand zeigen" title="Ganze Wand zeigen" hidden>${ic('fit', 20)}<span>Ganz</span></button></div>`;
document.querySelector('.header-actions').before(ui);      // its places: WandFull._seat
const tooSoon = e => { if (e.detail && performance.now() - (ui._turned || -1e9) < WandFull.TURN_MS) { e.stopPropagation(); e.preventDefault(); } };      // `detail`: a finger or a mouse, not a key
ui.addEventListener('click', tooSoon, true);
const task = document.createElement('div');
task.id = 'home-task'; task.hidden = true; task.setAttribute('role', 'toolbar'); task.setAttribute('aria-label', 'Gewähltes Bild');
task.innerHTML = `<button type="button" id="ht-swap" aria-label="Bild tauschen" title="Bild tauschen">${ic('swap', 20)}<span>Tauschen</span></button><button type="button" id="ht-focus" aria-label="Fokus" title="Fokus" aria-pressed="false">${ic('focus', 20)}<span>Fokus</span></button><button type="button" id="ht-group" aria-label="Ganze Gruppe" title="Ganze Gruppe" aria-pressed="false" hidden>${ic('group', 20)}<span>Gruppe</span></button>`;
document.querySelector('.app-body').after(task);
const float = document.createElement('div');
float.id = 'view-float';
float.innerHTML = `<div class="view-more"><button type="button" id="btn-view-back" hidden>${ic('fit', 18)}<span>Von vorn</span></button><button type="button" id="rp-focus" title="Das Gewählte gross zeigen" hidden>${ic('focus', 18)}<span>Fokus</span></button></div>`;
document.querySelector('.app-body').after(float);
let floatAt = null;
const lift = ms => { clearTimeout(WandFull._pressTimer); if (WandFull._pressed) WandFull._pressTimer = setTimeout(WandFull._pressEnds, ms); };
window.addEventListener('pointerdown', () => { clearTimeout(WandFull._pressTimer); WandFull._pressed = true; }, true);
for (const t of ['pointerup', 'pointercancel']) window.addEventListener(t, () => lift(350), true);
window.addEventListener('click', () => lift(0), true);
float.addEventListener('click', e => {
const b = e.target.closest('#rp-focus, .view-seg button');
floatAt = b && e.detail ? b.getBoundingClientRect() : null;
if (b) tooSoon(e);
}, true);
float.addEventListener('click', () => {
if (!floatAt) return;
ui._turned = performance.now();
const now = document.elementFromPoint(floatAt.left + floatAt.width / 2, floatAt.top + floatAt.height / 2);
if (!now || !now.closest('.view-more button')) WandFull._guard(floatAt, WandFull.TURN_MS);
floatAt = null;
});
const guard = document.createElement('div');
guard.id = 'home-task-guard'; guard.hidden = true; guard.setAttribute('aria-hidden', 'true');
task.after(guard);
for (const t of ['pointerdown', 'pointerup', 'pointercancel', 'lostpointercapture', 'mousedown', 'mouseup', 'click', 'dblclick', 'contextmenu', 'touchstart', 'touchend']) guard.addEventListener(t, e => {
const ends = /^(pointerup|pointercancel|lostpointercapture|mouseup|touchend)$/.test(e.type);
if (ends && !guard._own) return;                    // the end of a press that began elsewhere (a drag let go here) belongs to that press
if (e.type === 'pointerdown') { guard._own = true; clearTimeout(guard._t); guard._t = setTimeout(() => WandFull._guard(null), 3000); try { guard.setPointerCapture(e.pointerId); } catch (_) {} }      // not away while a finger is on it, and never for good
else if (e.type !== 'click' && /^(pointer|lost)/.test(e.type)) {
if (!guard.hidden) WandFull._guard(true);         // every swallowed press holds the place again; a guard already away stays away
clearTimeout(guard._o); guard._o = setTimeout(() => { guard._own = false; }, 80);      // the mouse and touch events of the same press still follow
}
e.stopPropagation(); if (e.cancelable) e.preventDefault();
});
let pressedAt = null;
task.addEventListener('click', e => {                 // before the button acts: where the bar stood under the finger; a key press has no finger
pressedAt = e.detail && e.target.closest('button') ? task._at : null;
if (pressedAt !== null) WandFull._guard(task.getBoundingClientRect());
}, true);
task.addEventListener('click', e => {
if (e.target.closest('#ht-swap')) { WandCard.showTab('bild'); WandFull.settings(true); }
if (e.target.closest('#ht-focus')) WandFull.look(WandFocus.on ? 'ganz' : 'fokus');      // pressed: a second tap leads back
if (e.target.closest('#ht-group')) WandFull.groupPress();
if (pressedAt !== null) WandFull.task();              // where the bar ends now, also when only the sheet's height changed ("Bild tauschen" with the settings open on another tab)
if (pressedAt !== null && !task.hidden && task._at === pressedAt) WandFull._guard(null);      // the bar is still there: no lock (Duplizieren twice lands twice)
pressedAt = null;
});
const place = () => {
const seg = ui.querySelector('.view-seg'), d3 = document.getElementById('btn-wall-3d');
if (!d3) return;
d3.className = ''; d3.textContent = ''; seg.append(d3);
delete ui.dataset.now;
const tabs = document.querySelector('.hc-tabs'), dock = document.getElementById('home-dock'), acts = document.querySelector('.hc-acts'), title = document.querySelector('.hc-title');
if (tabs) dock.append(tabs);
const task = document.getElementById('home-task');
if (acts && task && !task.contains(document.getElementById('hc-copy'))) task.append(document.getElementById('hc-copy'), document.getElementById('ht-group'), document.getElementById('hc-delete'));
if (window.Wand3D) Wand3D._syncUI();
if (window.WandCard && document.getElementById('home-card')) { WandCard.showTab(WandCard.tab); WandCard.update(); }
WandFull.update();
};
for (const q of [WandFull.SIDEWAYS, WandFull.WIDE]) matchMedia(q).addEventListener('change', () => { WandFull.stepsOrder(); if (!WandFull.wide() && WandHome._atRest) WandHome.tool(null, true); WandHome.update(); WandFull._seat(ui); if (_wfMany()) updateFrameEditor(); requestAnimationFrame(() => fitView()); });      // the screen was turned, the window reshaped
place();
WandFull.stepsOrder();
if (window.Wand3D && Wand3D.initLook) Wand3D.initLook();                 // "Umschauen" sits with these buttons
document.getElementById('btn-view-whole').addEventListener('click', () => WandFull.look('ganz'));
document.getElementById('btn-view-back').addEventListener('click', () => WandFull.look('3d'));
document.getElementById('rp-focus').addEventListener('click', () => WandFull.look('fokus'));
let wait = 0;
addEventListener('pointerdown', () => { WandFull._down = true; clearTimeout(wait); }, true);
const up = e => {
WandFull._down = false;
if (WandFull._late) { WandFull._late = false; wait = setTimeout(WandFull.settle, wall.contains(e.target) ? WandTouch.DOUBLE_MS + 20 : 0); }
};
addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true);
if (window.ResizeObserver) addEventListener('load', () => {
const ask = document.getElementById('home-ask');
let high = 0;
const room = () => { const h = ask.offsetHeight; if (h !== high) { high = h; document.body.style.setProperty('--ask-h', `${h}px`); } };
const ro = new ResizeObserver(() => { requestAnimationFrame(room); WandFull.settle(); WandFull.task(); if (window.WandFocus && !WandFull._down && WandFocus.stale()) render(); });      // the small bar keeps its place above whatever opened, also when the wall is not drawn again      // in the column the questions stand under the pictures
for (const e of document.querySelectorAll('#home-sheet, .app-body > .panel, #home-ask, #home-list, #home-select-bar, #home-dock, #room-page')) ro.observe(e);
addEventListener('resize', WandFull.task);
});
document.getElementById('inspector-empty-zone').addEventListener('scroll', WandFull._zoneMore, { passive: true }); addEventListener('resize', WandFull._zoneMore);
const many = document.createElement('button');
many.type = 'button'; many.id = 'home-many'; many.setAttribute('aria-label', 'Werkzeuge für die Auswahl'); many.setAttribute('aria-expanded', 'false');
many.innerHTML = ic('settings', 22);
many.addEventListener('click', () => WandFull.settings(document.body.dataset.homeSettings !== 'open'));
document.querySelector('#frame-editor > .inspector-header').append(many);
const near = document.createElement('button');
near.type = 'button'; near.id = 'many-focus'; near.hidden = true; near.title = 'Fokus'; near.setAttribute('aria-label', 'Fokus'); near.setAttribute('aria-pressed', 'false');
near.innerHTML = ic('focus', 22);
near.addEventListener('click', () => WandFull.look(WandFull.nearOn() ? 'ganz' : 'fokus'));      // pressed: a second tap leads back
many.before(near);
WandFull.pull(document.querySelector('.app-body > .panel-right'), '.hc-head, .hc-subs, .iez-title, #home-many', v => {
if (document.body.dataset.homeSettings === 'open') { WandFull.settings(false, v); return; }
WandFull._vel = v; WandHome.act('start'); WandFull._vel = null;
});
const sheet = document.getElementById('home-sheet');
WandFull.pull(sheet, '.home-sheet-grab, .home-sheet-head', v => { WandFull._vel = v; WandHome.tool(null); WandFull._vel = null; });
WandHome.update();
WandFull.update();
})();
