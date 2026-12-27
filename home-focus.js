window.WandFocus = window.WandFocus || {};
WandFocus.on = false;
WandFocus.near = false;          // the wall was pulled so large that the chosen picture shows its neighbours; the view stays the hand's
WandFocus.IN = 0.75; WandFocus.OUT = 0.45;      // how far from "Ganz" (0) to "Fokus" (1): over IN it begins, under OUT it ends; between them it stays as it is, so it does not flicker
WandFocus.WORTH = 1.4;           // "Fokus" enlarges this picture at least so much, else it is near already and nothing changes
WandFocus._key = '';             // what the view was last set for
WandFocus._raf = 0;
WandFocus._move = null;          // the last pointer position of a drag
WandFocus._tap = { at: 0, id: null };
WandFocus.thing = function () {
if (!window.WandHome || !WandHome.on() || (window.Wand3D && Wand3D.active) || (window.WandSelect && WandSelect.on)) return null;
if (window.WandRoomPage && WandRoomPage.on) {                              // what is built in: in "Dein Raum" only (job 32); as a neighbour it counts everywhere
const z = WandRoomPage.thing();
return z ? { id: z.id, box: z, zone: true } : WandRoomPage.aim();
}
if (getEditMode() === 'zones') {
const z = WandZones.list(state).find(q => q.id === (state.ui && state.ui.selectedZoneId));
return z && !WandZones.builtIn(z) ? { id: z.id, box: z, zone: true } : null;
}
const f = WandCard.frame();
return f ? { id: f.id, box: f, zone: false } : null;
};
WandFocus._WORD = { furniture: 'Möbel', window: 'Fenster', door: 'Tür', outlet: 'Steckdose', switch: 'Schalter', niche: 'Nische' };
WandFocus.word = z => (z.kind === 'furniture' && WandZones.builtIn(z) ? WandFurniture.MODELS[z.furniture.model].label : WandFocus._WORD[z.kind] || '');
WandFocus.around = function (t, walls) {
const p = t.box, W = state.wall.width, H = state.wall.height, best = {};
const take = (dir, cm, from, to, at, q, zone) => {
if (cm < -0.05 || (best[dir] && best[dir].cm <= cm)) return;
const far = { l: q.x, r: q.x + q.width, o: q.y, u: q.y + q.height }[dir];      // where it ends: the way to the wall goes on from there
best[dir] = { dir, cm: Math.max(0, cm), from, to, at, word: zone ? WandFocus.word(q) : '', other: zone ? null : q.id, far };
};
const room = !!window.WandRoomPage && WandRoomPage.on;                    // the room is measured without what stands and hangs in it
const others = walls ? [] : [...(room ? [] : state.frames).map(q => [q, false]), ...WandZones.list(state).filter(z => WandFocus.word(z) && (!room || WandZones.builtIn(z))).map(z => [z, true])];
for (const [q, zone] of others) {
if (q.id === t.id) continue;
const y0 = Math.max(p.y, q.y), y1 = Math.min(p.y + p.height, q.y + q.height), x0 = Math.max(p.x, q.x), x1 = Math.min(p.x + p.width, q.x + q.width);
if (y1 > y0) {
take('l', p.x - q.x - q.width, p.x, q.x + q.width, (y0 + y1) / 2, q, zone);
take('r', q.x - p.x - p.width, p.x + p.width, q.x, (y0 + y1) / 2, q, zone);
}
if (x1 > x0) {
take('o', p.y - q.y - q.height, p.y, q.y + q.height, (x0 + x1) / 2, q, zone);
take('u', q.y - p.y - p.height, p.y + p.height, q.y, (x0 + x1) / 2, q, zone);
}
}
const cx = p.x + p.width / 2, cy = p.y + p.height / 2, edge = (dir, from, to, at, word) => {
if (!best[dir] && Math.abs(from - to) >= 0.05 && (dir === 'l' || dir === 'o' ? to < from : to > from)) best[dir] = { dir, cm: Math.abs(from - to), from, to, at, word, other: null };
};
const cut = x => WandShape.ceilingY(state.wall, x), side = (x0, x1) => {
if (cut(x1) <= cy) return x1;
let a = x0, b = x1;
for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (cut(m) <= cy) a = m; else b = m; }
return a;
};
const L = side(p.x, 0), R = side(p.x + p.width, W), up = WandZones.sides(p, state.wall);
edge('l', p.x, L, cy, L > 0.05 ? 'Schräge' : 'Wand');
edge('r', p.x + p.width, R, cy, R < W - 0.05 ? 'Schräge' : 'Wand');
edge('o', p.y, p.y - up.top, !up.slope ? cx : cut(p.x) >= cut(p.x + p.width) ? p.x : p.x + p.width, up.slope ? 'Schräge' : 'Decke');
const step = isStaircaseWall() && isXWithinStaircaseSegment(cx) ? Math.min(H, getStaircaseYAtX(cx)) : H;
edge('u', p.y + p.height, step, cx, step < H - 0.05 ? 'Stufe' : 'Boden');
return Object.values(best);
};
WandFocus.four = function (t) {
return WandFocus.around(t, true).filter(d => d.dir !== 'o' || t.box.kind !== 'door')
.map(d => ({ ...d, cm: d.dir !== 'o' && (d.word === 'Schräge' || d.word === 'Stufe') ? null : d.cm }));
};
WandFocus.nearness = function (p) {
const fit = computeFitView().pxPerCm, to = WandFocus.view(p), most = to.pxPerCm * to.zoom / fit;
return most < WandFocus.WORTH ? null : Math.log(state.view.pxPerCm * state.view.zoom / fit) / Math.log(most);
};
WandFocus._nearer = function (t) {
if (WandFocus.on || !t || t.zone || t.dirs || (window.WandRoomPage && WandRoomPage.on) || state.view.userAdjusted === false) return false;
if (window.WandGlow && WandGlow.moving()) return WandFocus.near;
const at = WandFocus.nearness(t.box), p = t.box, w = document.getElementById('svg-wrapper'), i = WandFocus.insets(), a = toSvg(p.x, p.y), b = toSvg(p.x + p.width, p.y + p.height);
if (at === null || at < (WandFocus.near ? WandFocus.OUT : WandFocus.IN)) return false;
const seen = Math.max(0, Math.min(b.x, w.clientWidth - i.right) - Math.max(a.x, i.left)) * Math.max(0, Math.min(b.y, w.clientHeight - i.bottom) - Math.max(a.y, i.top));
return seen >= (b.x - a.x) * (b.y - a.y) / 2;
};
WandFocus.pinched = function () {
const t = WandFocus.on && !(window.WandRoomPage && WandRoomPage.on) && WandFocus.thing(), at = t ? WandFocus.nearness(t.box) : null;
if (at === null || at >= WandFocus.OUT) return;
WandFocus.on = false; WandFocus._key = '';
render();
};
WandFocus.insets = function () {
const i = (window.WandFull && WandFull.insets(true)) || { top: 4, bottom: WandHome.small() ? 60 : 72, left: 0, right: 0 };
return WandFocus.on && window.WandRoomPage ? { ...i, top: i.top + WandRoomPage.walkRoom() } : i;
};
WandFocus._drawn = '';
WandFocus.stale = () => WandHome.calm() && !!WandFocus.thing() && WandFocus._drawn !== JSON.stringify(WandFocus.insets());
WandFocus.svg = function () {
const t = WandFocus.thing(), wrap = document.getElementById('svg-wrapper'), near = WandHome.calm() && WandFocus._nearer(t);
WandFocus._fresh = near !== WandFocus.near; WandFocus.near = near;
if (!t || !WandHome.calm() || (window.WandRoomPage && WandRoomPage.on && (WandRoomPage.tinted() || WandRoomPage.coloured())) || (t.dirs && !WandFocus.on)) return '';      // at a colour: no lines
const p = t.box, large = WandFocus.on || near, VW = wrap.clientWidth, VH = wrap.clientHeight, H = state.wall.height, X = v => toSvg(v, 0).x, Y = v => toSvg(0, v).y;
const ink = 'var(--ink, #111)', gap = 5, size = large ? 15 : 13, room = WandFocus.insets(), low = large ? VH - room.bottom : Math.min(VH, Math.max(Y(H) + 4, VH - room.bottom)), used = [];      // outside Fokus: above the small bar's strip, or inside the wall where it reaches further down (LAY-6)
WandFocus._drawn = JSON.stringify(room);
const boxes = state.frames.filter(f => f.id !== t.id).concat([p]).map(q => ({ l: X(q.x), t: Y(q.y), r: X(q.x + q.width), b: Y(q.y + q.height) }));
let lines = '', plates = '';
const seg = (x0, y0, x1, y1) => { const a = `x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}"`; lines += `<line ${a} stroke="#fff" stroke-width="4" opacity="0.7"/><line ${a} stroke="${ink}" stroke-width="1.5"/>`; };
const wide = text => Math.round(text.length * size * 0.56 + 14), h = size + 9;
const plate = (dir, text, places, pair, as = 'data-focus-figure') => {
const w = wide(text), keep = ([x, y]) => [Math.max(room.left + w / 2 + 4, Math.min(VW - room.right - w / 2 - 4, x)), Math.max(room.top + h / 2, Math.min(low - h / 2 - 4, y))];
const hits = ([x, y], q, m) => x - w / 2 < q.r + m && x + w / 2 > q.l - m && y - h / 2 < q.b + m && y + h / 2 > q.t - m;
const at = places.map(keep), [x, y] = at.find(c => !used.some(q => hits(c, q, 2)) && !boxes.some(q => hits(c, q, 0))) || at.find(c => !used.some(q => hits(c, q, 2))) || at[0];
used.push({ l: x - w / 2, r: x + w / 2, t: y - h / 2, b: y + h / 2 });
const edit = pair ? ` gap-label-click" data-gap-dir="${pair.dir}" data-gap-a="${escHtml(pair.a)}" data-gap-b="${escHtml(pair.b)}" data-gap-val="${pair.cm.toFixed(1)}" style="cursor:pointer` : '" pointer-events="none';
plates += `<g ${as}="${dir}" class="focus-figure${edit}"><rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="6" fill="#fff"/><text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" font-size="${size}" font-weight="600" fill="${ink}" pointer-events="none">${escHtml(text)}</text></g>`;
};
const things = () => boxes.concat(WandZones.list(state).filter(z => z.id !== t.id && z.kind !== 'niche' && WandFocus.word(z)).map(z => ({ l: X(z.x), t: Y(z.y), r: X(z.x + z.width), b: Y(z.y + z.height) })));
const free = (hz, at, a, b, w, solid) => {
const half = (hz ? w : h) / 2 + 4, side = (hz ? h : w) / 2 + 4, over = hz ? [room.top, low] : [room.left, VW - room.right];
if (at - side < over[0] - 4 || at + side > over[1] + 4) return null;
const end = Math.min(Math.max(a, b), hz ? VW - room.right : low) - half;
let from = Math.max(Math.min(a, b), hz ? room.left : room.top) + half, best = null;
const cuts = solid.concat(used).filter(q => (hz ? q.t < at + side && q.b > at - side : q.l < at + side && q.r > at - side)).map(q => (hz ? [q.l - half, q.r + half] : [q.t - half, q.b + half])).sort((m, n) => m[0] - n[0]);
for (const [c, d] of [...cuts, [end, end]]) {
const to = Math.min(c, end);
if (to >= from && (!best || to - from > best[1] - best[0])) best = [from, to];
from = Math.max(from, d);
}
return best && (best[0] + best[1]) / 2;
};
if (!WandFocus.on && window.WandRoomPage && WandRoomPage.on) {      // the figures stand in the sheet; on the wall only while it is dragged, and only where one has room
const drag = !!state.zoneDrag && state.zoneDrag.moved, seen = (v, hz) => Math.max(hz ? room.left : room.top, Math.min(hz ? VW - room.right : VH - room.bottom, v));
for (const d of WandFocus.four(t)) {
const hz = d.dir === 'l' || d.dir === 'r', s = d.dir === 'l' || d.dir === 'o' ? -1 : 1, P = hz ? X : Y, at = hz ? Y(d.at) : X(d.at), a = P(d.from) + s * gap, b = P(d.to), long = s * (b - a);
if (long <= 2) continue;
if (hz) seg(a, at, b, at); else seg(at, a, at, b);
const text = d.cm === null ? '' : WandUnits.screenLength(d.cm);
const a1 = seen(a, hz), b1 = seen(b, hz), m = (a1 + b1) / 2;                // only the part on screen counts: on an enlarged wall the figure would be pushed back onto the thing
if (drag && text && seen(at, !hz) === at && s * (b1 - a1) >= (hz ? wide(text) : h) + 4) plate(d.dir, text, [hz ? [m, at] : [at, m]]);
}
} else if (!large) {
const spot = window.WandFull && WandFull.on() ? WandFull.task(true) : null, wr = wrap.getBoundingClientRect(), solid = things();
if (spot) solid.push({ l: spot.left - wr.left, r: spot.right - wr.left, t: spot.top - wr.top, b: spot.bottom - wr.top });
for (const d of WandFocus.four(t)) {
const hz = d.dir === 'l' || d.dir === 'r', s = d.dir === 'l' || d.dir === 'o' ? -1 : 1, P = hz ? X : Y, at = hz ? Y(d.at) : X(d.at), a = P(d.from) + s * gap, b = P(d.to);
if (s * (b - a) <= 2) continue;
if (hz) seg(a, at, b, at); else seg(at, a, at, b);
const text = d.cm === null ? '' : WandUnits.screenLength(d.cm), m = text ? free(hz, at, a, b, wide(text), solid) : null;
if (m !== null) plate(d.dir, text, [hz ? [m, at] : [at, m]]);
}
} else for (const d of WandFocus.around(t).filter(q => !t.dirs || t.dirs.includes(q.dir)).sort((a, b) => !!a.other - !!b.other)) {      // those with one place first
const hz = d.dir === 'l' || d.dir === 'r', s = d.dir === 'l' || d.dir === 'o' ? -1 : 1, P = hz ? X : Y, at = hz ? Y(d.at) : X(d.at);
const a = P(d.from) + s * gap, b = P(d.to), max = hz ? VW - room.right : low, m = (Math.max(hz ? room.left : room.top, Math.min(a, b)) + Math.min(max, Math.max(a, b))) / 2;
if (s * (b - a) > 2) { if (hz) seg(a, at, b, at); else seg(at, a, at, b); }
if (near && (Math.min(max, Math.max(a, b)) - Math.max(hz ? room.left : room.top, Math.min(a, b)) < 2 || at < (hz ? room.top : room.left) || at > (hz ? low : VW - room.right))) continue;      // nothing of this gap is on screen: no figure for it at the edge
if (WandFocus._said(t, d)) continue;                                       // the line, but not the same figure twice
const first = d.dir === 'l' || d.dir === 'o';
const pair = d.other && !t.zone ? { dir: hz ? 'h' : 'v', a: first ? d.other : t.id, b: first ? t.id : d.other, cm: d.cm } : null;
const text = `${d.word ? `${d.word} ` : ''}${WandUnits.screenLength(d.cm)}`, w = wide(text), q = d.other && getFrame(d.other), places = [hz ? [m, at] : [at, m]];
if (q && hz) { const x = a + s * w / 2, y0 = Y(q.y), y1 = Y(q.y + q.height); places.push([x, y1 + h / 2 + 5], [x, y0 - h / 2 - 5], [x + s * 14, y1 + h / 2 + 5], [x + s * 14, y0 - h / 2 - 5], [x, Math.max(y1, Y(p.y + p.height)) + h / 2 + 8], [x, Math.min(y0, Y(p.y)) - h / 2 - 8]); }
if (q && !hz) places.push([Math.max(X(q.x + q.width), X(p.x + p.width)) + w / 2 + 8, m], [Math.min(X(q.x), X(p.x)) - w / 2 - 8, m]);
plate(d.dir, text, places, pair);
}
if (large && !t.dirs && !(window.WandRoomPage && WandRoomPage.on)) {
const next = WandFocus.around(t), solid = things();
for (const d of WandFocus.around(t, true)) {
const n = next.find(q => q.dir === d.dir);
if (!n || n.far === undefined) continue;
const hz = d.dir === 'l' || d.dir === 'r', s = d.dir === 'l' || d.dir === 'o' ? -1 : 1, P = hz ? X : Y, own = hz ? Y(d.at) : X(d.at), theirs = hz ? Y(n.at) : X(n.at);
const at = Math.abs(own - theirs) < 14 && ['Wand', 'Boden', 'Decke'].includes(d.word) ? theirs : own;      // two lines side by side would look like a mistake: one
const a = P(d.from) + s * gap, b = P(d.to), on = P(n.far) + s * gap;
if (s * (b - on) <= 2) continue;
if (hz) seg(a, at, b, at); else seg(at, a, at, b);
const text = `${d.word} ${WandUnits.screenLength(d.cm)}`, m = free(hz, at, on, b, wide(text), solid);
if (m !== null) plate(d.dir, text, [hz ? [m, at] : [at, m]], null, 'data-focus-wall');
}
}
return `<g class="focus-figures" font-family="system-ui" style="user-select:none"><g pointer-events="none">${lines}</g>${plates}</g>`;
};
WandFocus._said = (t, d) => !!window.WandRoomPage && WandRoomPage.on && !(state.zoneDrag && state.zoneDrag.moved)
&& (['Wand', 'Decke', 'Boden'].includes(d.word) || (d.word === 'Schräge' && d.dir === 'o')) && (!t.dirs || d.dir === 'l');
WandFocus.view = function (p) {
const w = document.getElementById('svg-wrapper'), i = WandFocus.insets();
const W = w.clientWidth - i.left - i.right, H = w.clientHeight - i.top - i.bottom, fit = computeFitView();
const air = Math.max(60, Math.min(84, H - 100));      // room for the figures above and below; on a low band the picture comes first (audit of 84e0af2, LAY-7)
const s = Math.max(fit.pxPerCm, Math.min((W - (W < 480 ? 150 : 240)) / p.width, (H - air) / p.height, fit.pxPerCm * 8));
return { pxPerCm: fit.pxPerCm, zoom: s / fit.pxPerCm, panX: i.left + Math.max(0, (W - p.width * s) / 2) - p.x * s, panY: i.top + Math.max(0, (H - p.height * s) / 2) - p.y * s, userAdjusted: true };
};
WandFocus.start = function () {
const t = WandFocus.thing();
if (!t) return;
WandFocus.on = true; WandFocus._key = '';
WandFocus.sync();
};
WandFocus.stop = function () {
if (!WandFocus.on) return;
WandFocus.on = false; WandFocus._key = '';
if (window.Wand3D && Wand3D.active) Object.assign(state.view, computeFitView()); else if (window.WandFull && WandFull.on()) WandFull.glideTo(computeFitView()); else fitViewAnimated();
WandFocus.button();
if (window.WandRoomPage) WandRoomPage.walk();
};
WandFocus.toggle = () => (WandFocus.on ? WandFocus.stop() : WandFocus.near ? WandFull.look('ganz') : WandFocus.start());      // large already by hand: two taps lead back
WandFocus.sync = function () {
if (WandFocus._fresh && window.WandFeel && WandFeel.gliding()) document.querySelector('#wall-svg .focus-figures')?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: WandFeel.ms('fast'), easing: 'ease-out' });      // other figures: they fade in, once
WandFocus._fresh = false;
WandFocus._follow();
if (window.WandRoomPage) WandRoomPage.noteStays();
};
const _wfoKey = t => { const w = document.getElementById('svg-wrapper'), p = t.box; return [t.id, p.x, p.y, p.width, p.height, w.clientWidth, w.clientHeight, ...Object.values(WandFocus.insets())].join(); };
WandFocus._still = false;
WandFocus.still = function (fn) {
WandFocus._still = true;
try { fn(); } finally { WandFocus._still = false; }
const t = WandFocus.on && WandFocus.thing();
if (t) WandFocus._key = _wfoKey(t);
};
WandFocus._follow = function () {
WandFocus.button();
if (window.WandRoomPage) WandRoomPage.walk();
if (!WandFocus.on || WandFocus._still || (state.drag && state.drag.active) || (state.zoneDrag && state.zoneDrag.moved)) return;
const t = WandFocus.thing();
if (!t) { WandFocus.stop(); return; }
const w = document.getElementById('svg-wrapper'), key = _wfoKey(t);
if (key === WandFocus._key) { if (state.view.userAdjusted === false) { WandFocus.on = false; WandFocus.button(); render(); } return; }
WandFocus._key = key;
if (!w.clientWidth) return;
state.view.userAdjusted = true;
if (window.WandFull && WandFull.on()) WandFull.glideTo(WandFocus.view(t.box)); else animateViewTo(WandFocus.view(t.box));
};
WandFocus.tapped = function () {
const t = WandFocus.thing(), now = performance.now(), last = WandFocus._tap;
WandFocus._tap = { at: now, id: t && t.id };
if (!t || last.id !== t.id || now - last.at > WandTouch.DOUBLE_MS) return false;
WandFocus._tap = { at: 0, id: null };
WandFocus.toggle();
return true;
};
WandFocus.button = function () {
const b = document.getElementById('btn-focus');
if (!b) return;
const chosen = !!WandFocus.thing(), on = String(WandFocus.on);
if (b.getAttribute('aria-pressed') !== on) b.setAttribute('aria-pressed', on);      // furniture; the picture's own is set by WandFull.task
if (document.body.dataset.homeChosen !== (chosen ? 'on' : 'off')) document.body.dataset.homeChosen = chosen ? 'on' : 'off';
};
WandFocus._along = function () {
WandFocus._raf = -1;                                                     // running: the move sent below starts no second one
const d = state.drag && state.drag.active ? state.drag : null, z = state.zoneDrag && state.zoneDrag.moved, t = WandFocus.on && (d || (z && !state.zoneDrag.pull)) && WandFocus.thing(), e = WandFocus._move;
if (!t || !e) { WandFocus._raf = 0; return; }
const w = document.getElementById('svg-wrapper'), p = t.box, a = toSvg(p.x, p.y), b = toSvg(p.x + p.width, p.y + p.height), m = 10, v = n => Math.max(-6, Math.min(6, n * 0.12));
const i = WandFocus.insets();
const move = (lo, hi, from, to) => (lo < from + m ? v(from + m - lo) : hi > to - m ? v(to - m - hi) : 0);
const dx = move(a.x, b.x, i.left, w.clientWidth - i.right), dy = move(a.y, b.y, i.top, w.clientHeight - i.bottom);
if (Math.abs(dx) > 0.3 || Math.abs(dy) > 0.3) {
state.view.panX += dx; state.view.panY += dy;
if (d) { d.startSvgX += dx; d.startSvgY += dy; }                       // the finger stays, the wall moves: the picture goes on
document.getElementById('wall-svg').dispatchEvent(new MouseEvent('mousemove', { bubbles: true, cancelable: true, view: window, buttons: 1, clientX: e.x, clientY: e.y, altKey: e.alt }));
}
WandFocus._raf = requestAnimationFrame(WandFocus._along);
};
(function initFocus() {
if (!window.WandHome || !WandHome.on()) return;
document.getElementById('btn-focus').addEventListener('click', () => WandFull.look(WandFocus.on ? 'ganz' : 'fokus'));      // pressed: a second tap leads back
document.addEventListener('mousemove', e => {
WandFocus._move = { x: e.clientX, y: e.clientY, alt: e.altKey };
if (WandFocus.on && !WandFocus._raf && (state.drag || state.zoneDrag)) WandFocus._raf = requestAnimationFrame(WandFocus._along);
});
const wrap = document.getElementById('svg-wrapper'), NOT = '.gap-label-click, [data-room-add], [data-room-seam], [data-room-strip]';
wrap.addEventListener('dblclick', e => {
if (e.target.closest('#wall-svg') && !e.target.closest(NOT) && WandFocus.thing()) { e.stopPropagation(); WandFocus.toggle(); }
}, true);
let down = null;
wrap.addEventListener('mousedown', e => { down = e.button === 0 && !state.isPanning ? [e.clientX, e.clientY] : null; }, true);
wrap.addEventListener('mouseup', e => {
const at = down; down = null;
if (e.detail !== 2 || !at || state.isPanning || Math.hypot(e.clientX - at[0], e.clientY - at[1]) > 3 || !e.target.closest('#wall-svg') || e.target.closest(NOT)) return;
if (WandFocus.thing() || (window.WandSelect && WandSelect.on)) return;
if (!e.target.closest('[data-frame-id], [data-zone-handle], [data-zone-id], [data-guide-id], [data-rail], [data-stairs], [data-stud-seek]')) WandFull.look('ganz');
});
WandFocus.button();
})();
