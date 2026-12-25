window.WandFull = window.WandFull || {};
WandFull.SIDEWAYS = '(max-height: 500px) and (orientation: landscape) and (pointer: coarse), (min-width: 761px) and (orientation: landscape)';      // the bar on the right
WandFull.on = () => !!window.WandHome && WandHome.on();
WandFull.sideways = () => matchMedia(WandFull.SIDEWAYS).matches;
WandFull.WIDE = '(min-width: 761px) and (orientation: landscape) and (min-height: 501px)';
WandFull.wide = () => WandFull.on() && matchMedia(WandFull.WIDE).matches;
const _wfPlace = e => { const r = e.getBoundingClientRect(), g = WandFeel.seen(e); return new DOMRect(r.x - (g.x ? g.x.p : 0), r.y - (g.y ? g.y.p : 0), r.width, r.height); };
const _wfSheets = all => [...document.querySelectorAll('#home-sheet, .app-body > .panel, #home-ask, #home-list, #home-select-bar, #home-ready')]
.filter(e => !('leaving' in e.dataset) && e.checkVisibility()).map(_wfPlace).filter(r => r.height > 4 && r.left < document.getElementById('svg-wrapper').getBoundingClientRect().right - 1 && (all || WandFull.sideways() || r.top > innerHeight * 0.3));
WandFull.insets = function (sheet) {
if (!WandFull.on()) return null;
const w = document.getElementById('svg-wrapper').getBoundingClientRect(), h = document.querySelector('.app-header').getBoundingClientRect(), dock = document.getElementById('home-dock');
const b = dock.checkVisibility() ? dock.getBoundingClientRect() : { top: w.bottom - 62, left: WandFull.wide() ? w.right : w.right - 80 };
const top = Math.max(0, Math.round(h.bottom - w.top)) + 8, side = WandFull.sideways(), over = _wfSheets();
if (side) return { top, bottom: 14, left: 14, right: Math.round(Math.max(0, w.right - Math.min(b.left, ...(sheet ? over.map(r => r.left) : [])))) + 14 };
return { top, bottom: Math.round(w.bottom - Math.min(b.top, ...(sheet ? over.map(r => r.top) : []))) + 14, left: 14, right: 14 };
};
WandFull.fit = function (box) {
const w = document.getElementById('svg-wrapper'), W = w.clientWidth, H = w.clientHeight, i = WandFull.insets(), side = WandFull.sideways();
let s = Math.min((W - i.left - i.right) / box.width, (H - i.top - i.bottom) / box.height), left = i.left, right = i.right, end = H - 8;
const sheets = _wfSheets(), top = w.getBoundingClientRect().top;
if (sheets.length) {
const up = Math.min(end, ...sheets.map(r => r.top - top - 10)), aside = Math.max(right, ...sheets.map(r => W - r.left + 10));
const above = Math.min(s, Math.max(60, up - i.top) / box.height), beside = side ? Math.min(s, (W - left - aside) / box.width) : 0;
if (beside > above) { right = aside; s = beside; } else { end = up; s = above; }
}
if (!(s > 0)) s = state.view.pxPerCm > 0 ? state.view.pxPerCm : 0.1;
const roomH = H - i.top - i.bottom, y = i.top + Math.max(0, (roomH - box.height * s) / 2);
return { pxPerCm: s, zoom: 1, panX: left + (W - left - right - box.width * s) / 2 - box.x * s, panY: Math.max(i.top, Math.min(y, end - box.height * s)) - box.y * s, userAdjusted: false };
};
const _wfSame = (a, b) => !!a && !!b && ['panX', 'panY'].every(k => Math.abs(a[k] - b[k]) < 0.5) && Math.abs(a.pxPerCm * a.zoom - b.pxPerCm * b.zoom) < 0.001;
WandFull.where = function () {
if (window.Wand3D && Wand3D.active) return Wand3D.view && !Wand3D.view.isHome() ? 'free' : 'whole';
if (window.WandFocus && WandFocus.on) return 'focus';
return state.view.userAdjusted === false ? 'whole' : 'free';
};
const _wfLook = o => ({ transform: `translate(${o.x || 0}px, ${o.y || 0}px) scale(${1 + (o.s || 0)})` });
const _wfSeen = () => { const q = WandFeel.seen(document.getElementById('wall-svg')), v = k => (q[k] ? q[k].p : 0); return { x: v('x'), y: v('y'), s: v('s') }; };
WandFull.glideTo = function (to, vel) {
cancelCameraAnimation();
const v = state.view, k0 = v.pxPerCm * v.zoom, k1 = to.pxPerCm * to.zoom, o = _wfSeen(), s = (1 + o.s) * k0 / k1;
const add = { x: (1 + o.s) * v.panX - s * to.panX, y: (1 + o.s) * v.panY - s * to.panY, s: s - 1 - o.s };
Object.assign(v, to);
render();
WandFeel.glide(document.getElementById('wall-svg'), add, { show: _wfLook, vel });
};
WandFull.freeze = function () {
const el = document.getElementById('wall-svg'), o = _wfSeen(), v = state.view;
if (!WandFeel.seen(el).x) return;
WandFeel.stop(el); WandFull._late = true;                        // it was on its way: it goes on when the finger is up
v.zoom *= 1 + o.s; v.panX = o.x + (1 + o.s) * v.panX; v.panY = o.y + (1 + o.s) * v.panY;
render();
};
WandFull.push = function (from, dx, dy) {
const v = state.view;
Object.assign(v, from, { panX: from.panX + dx, panY: from.panY + dy, userAdjusted: true });
const want = { x: v.panX, y: v.panY };
WandFull.afterFinger();
const soft = d => Math.sign(d) * 70 * (1 - 1 / (1 + Math.abs(d) * 0.45 / 70));
WandFull._over = { x: soft(want.x - v.panX), y: soft(want.y - v.panY) };
render();
WandFeel.hold(document.getElementById('wall-svg'), { ...WandFull._over, s: 0 }, _wfLook);
};
WandFull.letGo = function (speed) {
const v = state.view, was = { ...v }, over = WandFull._over || { x: 0, y: 0 };
WandFull._over = null;
if (WandFeel.gliding() && !over.x && !over.y && Math.hypot(speed.x, speed.y) > 60) {
const to = { ...v, panX: v.panX + speed.x * 0.2, panY: v.panY + speed.y * 0.2 };
Object.assign(v, to); WandFull.afterFinger();
const end = { ...v };
Object.assign(v, was);
WandFull.glideTo(end, speed);
} else WandFeel.glide(document.getElementById('wall-svg'), {}, { show: _wfLook });
};
WandFull.settle = function () {
if (!WandFull.on() || !document.getElementById('svg-wrapper').clientWidth) return;
if (WandFull._down) { WandFull._late = true; return; }
if (window.WandFocus && WandFocus.on) { WandFocus.sync(); return; }
if (state.view.userAdjusted !== false) return;
const to = computeFitView();
if (!_wfSame(to, state.view)) WandFull.glideTo(to);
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
const k = v.pxPerCm * v.zoom, i = WandFull.insets(), box = (window.WandRoomUI && WandRoomUI.fitBox()) || { x: 0, y: 0, width: state.wall.width, height: state.wall.height };
const keep = (pan, at, size, from, to) => {                      // the edge of the wall in px → allowed range
const edge = pan + at;
return (size <= to - from ? Math.min(to - size, Math.max(from, edge)) : Math.min(from, Math.max(to - size, edge))) - at;
};
v.panX = keep(v.panX, box.x * k, box.width * k, i.left, w.clientWidth - i.right);
v.panY = keep(v.panY, box.y * k, box.height * k, i.top, w.clientHeight - i.bottom);
v.userAdjusted = true;
};
WandFull.afterFinger = function () {
if (!(window.WandFocus && WandFocus.on) && WandFull.on()) WandFull.holdWall(); else WandFull.keepWall();
};
WandFull._nearest = function () {
const w = document.getElementById('svg-wrapper'), i = WandFull.insets(), c = toWall(i.left + (w.clientWidth - i.left - i.right) / 2, i.top + (w.clientHeight - i.top - i.bottom) / 2);
const by = q => Math.hypot(q.x + q.width / 2 - c.x, q.y + q.height / 2 - c.y), first = l => l.slice().sort((a, b) => by(a) - by(b))[0];
const f = first(state.frames), z = !f && first(WandZones.list(state).filter(q => WandFocus._WORD[q.kind]));
return f ? { frame: f.id } : z ? { zone: z.id } : null;
};
WandFull.near = function (frames) {
const w = document.getElementById('svg-wrapper'), i = WandFull.insets(true), x = Math.min(...frames.map(f => f.x)), y = Math.min(...frames.map(f => f.y));
const bw = Math.max(...frames.map(f => f.x + f.width)) - x, bh = Math.max(...frames.map(f => f.y + f.height)) - y, W = w.clientWidth - i.left - i.right, H = w.clientHeight - i.top - i.bottom;
const s = Math.max(computeFitView().pxPerCm, Math.min(W / (bw * 1.15), H / (bh * 1.15)));
WandFull.glideTo({ pxPerCm: s, zoom: 1, panX: i.left + W / 2 - (x + bw / 2) * s, panY: i.top + H / 2 - (y + bh / 2) * s, userAdjusted: true });
};
WandFull.look = async function (to) {
const in3d = window.Wand3D && Wand3D.active;
if (to === '3d') {
if (WandHome._sheet) WandHome.tool(null);
if (WandHome.view() === 'picture') { setEditMode('frames'); selectFrame(null); }
if (in3d) { if (Wand3D.view) Wand3D.view.goHome(null, _cameraAnimationEnabled()); } else await Wand3D.setViewMode('3d');
} else {
if (in3d) await Wand3D.setViewMode('2d');
if (to === 'fokus') {
const many = getEditMode() === 'zones' ? [] : getSelectedFrames();
if (many.length > 1) { WandFull.near(many); WandFull.update(); return; }      // several: the wall comes up to them, no figures
if (!WandFocus.thing()) {
const n = WandFull._nearest();
if (!n) return;
if (WandHome._sheet) WandHome.tool(null);
if (n.frame) selectFrame(n.frame); else { setEditMode('zones'); selectZone(n.zone); }
}
if (!WandFocus.on) WandFocus.start();
} else if (WandFocus.on) WandFocus.stop();
else WandFull.glideTo(computeFitView());
}
WandFull.update();
};
WandFull.bare = function (on) {
if (!WandFull.on()) return;
if (on === undefined) on = document.body.dataset.homeBare !== 'on';
if (on && (WandHome.view() !== 'start' || WandHome._sheet || (window.WandList && WandList.on()) || (window.WandTour && WandTour.running()))) on = false;
if (on) document.body.dataset.homeBare = 'on'; else delete document.body.dataset.homeBare;
for (const e of document.querySelectorAll('.app-header, #home-dock, #view-switch')) e.inert = on;
};
WandFull.step = function (id, dir) {
const f = WandCard.frame();
if (!f) return;
WandCard.setFigure(id, WandFull.stepTo(id, dir, f));
};
WandFull.stepTo = function (id, dir, f) {
const u = /in|"|″/.test(WandUnits.unitLabel()) ? 1.27 : 1, v = WandCard.FIELDS[id].get(f) / u;
const to = (dir > 0 ? Math.floor(v + 1.001) : Math.ceil(v - 1.001)) * u;
if (id !== 'hc-centre' && id !== 'hc-left') return to;      // the size ends at 1 and 500 (WandCard.figures)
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
if (!WandFull.on() || WandFull.sideways() || !e.target.closest(grip) || e.target.closest('input, .home-sheet-done, .hc-title .btn, .hc-done, .home-back')) return;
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
if (open) document.body.dataset.homeSettings = 'open'; else delete document.body.dataset.homeSettings;
el.scrollTop = 0;
const now = el.getBoundingClientRect();
if (open && before) WandFull.enter(el, now.height - before.height + (seen ? seen.p : 0));
};
WandFull.zoneTab = function (id) {
const same = document.body.dataset.homeSettings === 'open' && (document.body.dataset.homeZoneTab || 'size') === id;
document.body.dataset.homeZoneTab = id;
WandFull.settings(!same);
WandFull.bar();
};
WandFull.bar = function () {
const dock = document.getElementById('home-dock');
if (!dock) return;
const t = WandHome.view() === 'picture' && (getEditMode() === 'zones' ? (state.ui && state.ui.selectedZoneId ? 'zone' : null) : WandCard.frame() ? 'picture' : null), kind = t || 'tools';
const was = document.body.dataset.homeBar;
document.body.dataset.homeBar = kind;
if (was === 'tools' && t) WandFull.enter(document.querySelector('.app-body > .panel-right'));
if (WandHome.view() !== 'start') WandFull.bare(false);
if (!t && document.body.dataset.homeSettings) WandFull.settings(false);
if (t && WandFull.wide()) WandFull.settings(true);
if (dock.dataset.kind !== kind) {
dock.dataset.kind = kind;
if (WandFull.on() && WandFeel.gliding()) dock.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: WandFeel.ms('fast') });
}
const open = document.body.dataset.homeSettings === 'open';
for (const b of dock.querySelectorAll('[data-zone-tab]')) b.setAttribute('aria-pressed', String(open && b.dataset.zoneTab === (document.body.dataset.homeZoneTab || 'size')));
for (const b of dock.querySelectorAll('[data-home^="tool:"]')) b.setAttribute('aria-expanded', String(WandHome.view() === 'start' && b.dataset.home === `tool:${WandHome._sheet}`));
};
WandFull.task = function (again) {
const bar = document.getElementById('home-task');
if (!bar) return;
const hide = () => { if (!bar.hidden) bar.hidden = true; };
const f = window.WandCard && WandCard.frame(), g = f && (!WandFull._down || WandFull._downBar) && !(window.Wand3D && Wand3D.active) && document.querySelector(`#wall-svg [data-frame-id="${CSS.escape(f.id)}"]`);
if (!g) return hide();
const wall = document.getElementById('svg-wrapper');
const gliding = document.getAnimations().some(a => a.playState === 'running' && a.effect && a.effect.target instanceof Element && (a.effect.target.contains(wall) || wall.contains(a.effect.target) || a.effect.target.matches('.app-body > .panel-right, #home-sheet, #home-ask, #home-list')));
if (gliding) { hide(); cancelAnimationFrame(WandFull._taskWait); WandFull._taskWait = requestAnimationFrame(WandFull.task); return; }
if (bar.hidden) bar.hidden = false;
const fo = document.getElementById('ht-focus'), on = !!(window.WandFocus && WandFocus.on);
if (fo.getAttribute('aria-pressed') !== String(on)) fo.setAttribute('aria-pressed', String(on));
const box = e => (e.querySelector('rect, ellipse') || e).getBoundingClientRect(), r = box(g), w = bar.offsetWidth, h = bar.offsetHeight, GAP = 8;
let top = document.querySelector('.app-header').getBoundingClientRect().bottom + 4, bottom = innerHeight - 4, right = innerWidth - 4;
const small = [];
for (const e of document.querySelectorAll('.app-body > .panel-right, #home-sheet, #home-ask, #home-list, #home-dock, #view-switch .view-more')) {
if (!e.checkVisibility()) continue;
const q = e.getBoundingClientRect();
if (!q.height || !q.width) continue;
if (q.bottom <= top + 60 && q.width < innerWidth * 0.9) top = Math.max(top, q.bottom + 4);      // "Von vorn" under the header
else if (q.width > innerWidth * 0.6) bottom = Math.min(bottom, q.top - 4);                     // a sheet from below
else if (q.height > innerHeight * 0.6) right = Math.min(right, q.left - 4);                    // a column or a sheet at the side, wherever it begins
else small.push(q);                                                                            // a closed card in a corner
}
if (r.right < 0 || r.left > right || r.bottom < top || r.top > bottom) return hide();
const hit = (o, x, y) => Math.max(0, Math.min(o.right, x + w) - Math.max(o.left, x)) * Math.max(0, Math.min(o.bottom, y + h) - Math.max(o.top, y));
const others = [...document.querySelectorAll('#wall-svg [data-frame-id]')].filter(e => e !== g).map(box);
const figures = [...document.querySelectorAll('#wall-svg .focus-figure')].map(e => e.getBoundingClientRect());
const cost = ([x, y]) => others.reduce((s, o) => s + hit(o, x, y), 0) + 8 * figures.reduce((s, o) => s + hit(o, x, y), 0) + 100 * small.reduce((s, o) => s + hit(o, x, y), 0) + 0.25 * hit(r, x, y);
const cx = Math.round(Math.max(4, Math.min(right - w, r.left + r.width / 2 - w / 2))), fits = ([x, y]) => x >= 4 && x + w <= right && y >= top && y + h <= bottom;
const inY = Math.max(top, Math.min(bottom - h, r.top + GAP));
const ways = [[cx, r.top - GAP - h], [cx, r.bottom + GAP], [r.right + GAP, inY], [r.left - GAP - w, inY], [cx, Math.min(bottom - h, r.bottom - GAP - h)], [cx, inY]].map(([x, y]) => [Math.round(x), Math.round(y)]).filter(fits);
const best = ways.map((p, i) => [cost(p) + i * 0.001, p]).sort((a, b) => a[0] - b[0])[0];
const [x, y] = best ? best[1] : [cx, Math.round(Math.max(top, Math.min(bottom - h, r.top - GAP - h)))];
const at = `${x}px ${y}px`;
if (bar._at !== at) { bar._at = at; bar.style.left = `${x}px`; bar.style.top = `${y}px`; }
if (again !== true && !WandFull._taskAgain) { WandFull._taskAgain = true; requestAnimationFrame(() => { WandFull._taskAgain = false; WandFull.task(true); }); }
};
WandFull.update = function () {
WandFull.task();
const sw = document.getElementById('view-switch');
if (!sw || !WandFull.on() || !document.getElementById('btn-focus')) return;
const in3d = !!(window.Wand3D && Wand3D.active), where = WandFull.where(), now = in3d ? '3d' : where === 'focus' ? 'fokus' : where === 'whole' ? 'ganz' : '';
if (sw.dataset.now !== now) {
sw.dataset.now = now;
for (const [id, k] of [['btn-view-whole', 'ganz'], ['btn-focus', 'fokus'], ['btn-wall-3d', '3d']]) document.getElementById(id).setAttribute('aria-pressed', String(k === now));
}
const none = !state.frames.length && !WandZones.list(state).some(z => WandFocus._WORD[z.kind]), f = document.getElementById('btn-focus');
if (f.disabled !== none) f.disabled = none;
const back = document.getElementById('btn-view-back'), look = document.getElementById('btn-look');
if (back.hidden !== !(in3d && where === 'free')) back.hidden = !(in3d && where === 'free');
if (look && look.hidden === in3d) look.hidden = !in3d;
const a = toSvg(0, 0).y, b = toSvg(0, state.wall.height).y, room = `${Math.round(a)}px ${Math.round(b)}px`, svg = document.getElementById('wall-svg');
if (svg._room !== room) { svg._room = room; svg.style.setProperty('--room-top', `${Math.round(a)}px`); svg.style.setProperty('--room-floor', `${Math.round(b)}px`); }
};
(function initFull() {
if (!window.WandHome || !WandHome.on()) return;
const ic = (n, s = 20) => WandIcons.svg(n, s), wall = document.getElementById('svg-wrapper');
const ui = document.createElement('div');
ui.id = 'view-switch'; ui.className = 'view-switch';
ui.innerHTML = `<div class="view-more"><button type="button" id="btn-view-back" hidden>${ic('fit', 18)}<span>Von vorn</span></button></div>
    <div class="view-seg" role="group" aria-label="Ansicht der Wand"><i class="view-thumb" aria-hidden="true"></i><button type="button" id="btn-view-whole" aria-pressed="true">Ganz</button></div>`;
document.querySelector('.app-body').after(ui);
const task = document.createElement('div');
task.id = 'home-task'; task.hidden = true; task.setAttribute('role', 'toolbar'); task.setAttribute('aria-label', 'Gewähltes Bild');
task.innerHTML = `<button type="button" id="ht-swap" aria-label="Bild tauschen" title="Bild tauschen">${ic('swap', 22)}</button><button type="button" id="ht-focus" aria-label="Fokus" title="Fokus" aria-pressed="false">${ic('focus', 22)}</button>`;
ui.after(task);
task.addEventListener('click', e => {
if (e.target.closest('#ht-swap')) { WandCard.showTab('bild'); WandFull.settings(true); }
if (e.target.closest('#ht-focus')) document.getElementById(window.WandFocus && WandFocus.on ? 'btn-view-whole' : 'btn-focus').click();      // pressed: a second tap leads back
});
const place = () => {
const seg = ui.querySelector('.view-seg'), d3 = document.getElementById('btn-wall-3d'), f = document.getElementById('btn-focus');
if (!d3) return;
seg.append(...[f, d3].filter(Boolean));
delete ui.dataset.now;
const tabs = document.querySelector('.hc-tabs'), dock = document.getElementById('home-dock'), acts = document.querySelector('.hc-acts'), title = document.querySelector('.hc-title');
if (tabs) dock.append(tabs);
const task = document.getElementById('home-task');
if (acts && task && !task.contains(document.getElementById('hc-copy'))) task.append(document.getElementById('hc-copy'), document.getElementById('hc-delete'));
if (window.Wand3D) Wand3D._syncUI();
if (window.WandCard && document.getElementById('home-card')) { WandCard.showTab(WandCard.tab); WandCard.update(); }
WandFull.update();
};
WandFull._place = place;
for (const q of [WandFull.SIDEWAYS, WandFull.WIDE]) matchMedia(q).addEventListener('change', () => { if (!WandFull.wide() && WandHome._atRest) WandHome.tool(null, true); WandHome.update(); requestAnimationFrame(() => fitView()); });      // the screen was turned, the window reshaped
place();
if (window.Wand3D && Wand3D.initLook) Wand3D.initLook();                 // "Umschauen" sits with these buttons
document.getElementById('btn-view-whole').addEventListener('click', () => WandFull.look('ganz'));
document.getElementById('btn-view-back').addEventListener('click', () => WandFull.look('3d'));
let wait = 0;
addEventListener('pointerdown', e => { WandFull._down = true; WandFull._downBar = e.target instanceof Element && !!e.target.closest('#home-task'); clearTimeout(wait); if (e.target instanceof Node && wall.contains(e.target)) WandFull.task(); }, true);
const up = e => {
WandFull._down = false; WandFull._downBar = false;
requestAnimationFrame(WandFull.task);
if (WandFull._late) { WandFull._late = false; wait = setTimeout(WandFull.settle, wall.contains(e.target) ? WandTouch.DOUBLE_MS + 20 : 0); }
};
addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true);
if (window.ResizeObserver) addEventListener('load', () => {
const ask = document.getElementById('home-ask');
let high = 0;
const room = () => { const h = ask.offsetHeight; if (h !== high) { high = h; document.body.style.setProperty('--ask-h', `${h}px`); } };
const ro = new ResizeObserver(() => { requestAnimationFrame(room); WandFull.settle(); });      // in the column the questions stand under the pictures
for (const e of document.querySelectorAll('#home-sheet, .app-body > .panel, #home-ask, #home-list, #home-select-bar, #home-dock')) ro.observe(e);
});
WandFull.pull(document.querySelector('.app-body > .panel-right'), '.hc-head, .iez-title', v => {
if (document.body.dataset.homeSettings === 'open') { WandFull.settings(false, v); return; }
WandFull._vel = v; WandHome.act('start'); WandFull._vel = null;
});
const sheet = document.getElementById('home-sheet');
WandFull.pull(sheet, '.home-sheet-grab, .home-sheet-head', v => { WandFull._vel = v; WandHome.tool(null); WandFull._vel = null; });
WandHome.update();
WandFull.update();
})();
