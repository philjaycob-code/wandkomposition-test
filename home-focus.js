window.WandFocus = window.WandFocus || {};
WandFocus.on = false;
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
best[dir] = { dir, cm: Math.max(0, cm), from, to, at, word: zone ? WandFocus.word(q) : '', other: zone ? null : q.id };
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
const L = side(p.x, 0), R = side(p.x + p.width, W), top = cut(cx);
edge('l', p.x, L, cy, L > 0.05 ? 'Schräge' : 'Wand');
edge('r', p.x + p.width, R, cy, R < W - 0.05 ? 'Schräge' : 'Wand');
edge('o', p.y, top, cx, top > 0.05 ? 'Schräge' : 'Decke');
const step = isStaircaseWall() && isXWithinStaircaseSegment(cx) ? Math.min(H, getStaircaseYAtX(cx)) : H;
edge('u', p.y + p.height, step, cx, step < H - 0.05 ? 'Stufe' : 'Boden');
return Object.values(best);
};
WandFocus.four = function (t) {
const z = t.box, s = WandZones.sides(z, state.wall), cut = x => WandShape.ceilingY(state.wall, x), end = z.x + z.width;
const out = WandFocus.around(t, true).filter(d => d.dir !== 'o').map(d => ({ ...d, cm: d.word === 'Schräge' || d.word === 'Stufe' ? null : d.cm }));
if (z.kind !== 'door' && s.top > 0.05) out.push({ dir: 'o', from: z.y, to: z.y - s.top, at: !s.slope ? z.x + z.width / 2 : cut(z.x) >= cut(end) ? z.x : end, cm: s.top });
return out;
};
WandFocus.insets = function () {
const i = (window.WandFull && WandFull.insets(true)) || { top: 4, bottom: WandHome.small() ? 60 : 72, left: 0, right: 0 };
return WandFocus.on && window.WandRoomPage ? { ...i, top: i.top + WandRoomPage.walkRoom() } : i;
};
WandFocus.svg = function () {
const t = WandFocus.thing(), wrap = document.getElementById('svg-wrapper');
if (!t || !WandHome.calm() || (window.WandRoomPage && WandRoomPage.on && !WandRoomPage.plan()) || (t.dirs && !WandFocus.on)) return '';      // at the colour of a thing: the wall as it looks, no lines
const p = t.box, VW = wrap.clientWidth, VH = wrap.clientHeight, H = state.wall.height, X = v => toSvg(v, 0).x, Y = v => toSvg(0, v).y;
const ink = 'var(--ink, #111)', gap = 5, size = WandFocus.on ? 15 : 13, room = WandFocus.insets(), low = WandFocus.on ? VH - room.bottom : Math.min(VH, Math.max(Y(H) + 4, VH - room.bottom)), used = [];      // outside Fokus: above the small bar's strip, or inside the wall where it reaches further down (LAY-6)
const boxes = state.frames.filter(f => f.id !== t.id).concat([p]).map(q => ({ l: X(q.x), t: Y(q.y), r: X(q.x + q.width), b: Y(q.y + q.height) }));
let lines = '', plates = '';
const seg = (x0, y0, x1, y1) => { const a = `x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}"`; lines += `<line ${a} stroke="#fff" stroke-width="4" opacity="0.7"/><line ${a} stroke="${ink}" stroke-width="1.5"/>`; };
const wide = text => Math.round(text.length * size * 0.56 + 14), h = size + 9;
const plate = (dir, text, places, pair) => {
const w = wide(text), keep = ([x, y]) => [Math.max(room.left + w / 2 + 4, Math.min(VW - room.right - w / 2 - 4, x)), Math.max(room.top + h / 2, Math.min(low - h / 2 - 4, y))];
const hits = ([x, y], q, m) => x - w / 2 < q.r + m && x + w / 2 > q.l - m && y - h / 2 < q.b + m && y + h / 2 > q.t - m;
const at = places.map(keep), [x, y] = at.find(c => !used.some(q => hits(c, q, 2)) && !boxes.some(q => hits(c, q, 0))) || at.find(c => !used.some(q => hits(c, q, 2))) || at[0];
used.push({ l: x - w / 2, r: x + w / 2, t: y - h / 2, b: y + h / 2 });
const edit = pair ? ` gap-label-click" data-gap-dir="${pair.dir}" data-gap-a="${escHtml(pair.a)}" data-gap-b="${escHtml(pair.b)}" data-gap-val="${pair.cm.toFixed(1)}" style="cursor:pointer` : '" pointer-events="none';
plates += `<g data-focus-figure="${dir}" class="focus-figure${edit}"><rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="6" fill="#fff"/><text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" font-size="${size}" font-weight="600" fill="${ink}" pointer-events="none">${escHtml(text)}</text></g>`;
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
} else if (!WandFocus.on) {
const y = Y(p.y + p.height / 2), x = X(p.x + p.width / 2), under = H - p.y - p.height;
if (p.x > 0.05) { seg(X(0), y, X(p.x) - gap, y); plate('l', WandUnits.screenLength(p.x), [[Math.min(X(0) + 34, X(p.x / 2)), y]]); }
if (under > 0.05) {
const text = WandUnits.screenLength(under), yu = Math.max(Y(p.y + p.height) + 18, Y(H) - 16), dx = wide(text) / 2 + 8;
const spot = window.WandFull && WandFull.on() ? WandFull.task(true) : null, wr = wrap.getBoundingClientRect(), bar = spot && { l: spot.left - wr.left, r: spot.right - wr.left, t: spot.top - wr.top, b: spot.bottom - wr.top };
const ya = bar ? bar.t - h / 2 - 4 : yu, more = bar ? [[x, ya], [bar.r + dx, yu], [bar.l - dx, yu], [X(p.x + p.width) + dx, ya], [X(p.x) - dx, ya]] : [];
if (bar) used.push(bar);
seg(x, Y(p.y + p.height) + gap, x, Y(H)); plate('u', text, [[x, yu], [X(p.x + p.width) + dx, yu], [X(p.x) - dx, yu], ...more]);
}
} else for (const d of WandFocus.around(t).filter(q => !t.dirs || t.dirs.includes(q.dir)).sort((a, b) => !!a.other - !!b.other)) {      // those with one place first
const hz = d.dir === 'l' || d.dir === 'r', s = d.dir === 'l' || d.dir === 'o' ? -1 : 1, P = hz ? X : Y, at = hz ? Y(d.at) : X(d.at);
const a = P(d.from) + s * gap, b = P(d.to), max = hz ? VW - room.right : low, m = (Math.max(hz ? room.left : room.top, Math.min(a, b)) + Math.min(max, Math.max(a, b))) / 2;
if (s * (b - a) > 2) { if (hz) seg(a, at, b, at); else seg(at, a, at, b); }
if (WandFocus._said(t, d)) continue;                                       // the line, but not the same figure twice
const first = d.dir === 'l' || d.dir === 'o';
const pair = d.other && !t.zone ? { dir: hz ? 'h' : 'v', a: first ? d.other : t.id, b: first ? t.id : d.other, cm: d.cm } : null;
const text = `${d.word ? `${d.word} ` : ''}${WandUnits.screenLength(d.cm)}`, w = wide(text), q = d.other && getFrame(d.other), places = [hz ? [m, at] : [at, m]];
if (q && hz) { const x = a + s * w / 2, y0 = Y(q.y), y1 = Y(q.y + q.height); places.push([x, y1 + h / 2 + 5], [x, y0 - h / 2 - 5], [x + s * 14, y1 + h / 2 + 5], [x + s * 14, y0 - h / 2 - 5], [x, Math.max(y1, Y(p.y + p.height)) + h / 2 + 8], [x, Math.min(y0, Y(p.y)) - h / 2 - 8]); }
if (q && !hz) places.push([Math.max(X(q.x + q.width), X(p.x + p.width)) + w / 2 + 8, m], [Math.min(X(q.x), X(p.x)) - w / 2 - 8, m]);
plate(d.dir, text, places, pair);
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
WandFocus.toggle = () => (WandFocus.on ? WandFocus.stop() : WandFocus.start());
WandFocus.sync = function () {
WandFocus._follow();
if (window.WandRoomPage) WandRoomPage.noteStays();
};
WandFocus._follow = function () {
WandFocus.button();
if (window.WandRoomPage) WandRoomPage.walk();
if (!WandFocus.on || (state.drag && state.drag.active) || (state.zoneDrag && state.zoneDrag.moved)) return;
const t = WandFocus.thing();
if (!t) { WandFocus.stop(); return; }
const w = document.getElementById('svg-wrapper'), p = t.box, key = [t.id, p.x, p.y, p.width, p.height, w.clientWidth, w.clientHeight, ...Object.values(WandFocus.insets())].join();
if (key === WandFocus._key) { if (state.view.userAdjusted === false) { WandFocus.on = false; WandFocus.button(); render(); } return; }
WandFocus._key = key;
if (!w.clientWidth) return;
state.view.userAdjusted = true;
if (window.WandFull && WandFull.on()) WandFull.glideTo(WandFocus.view(p)); else animateViewTo(WandFocus.view(p));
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
const phone = window.WandFull && WandFull.on(), text = WandFocus.on && !phone ? 'Ganz' : 'Fokus', chosen = !!WandFocus.thing(), hide = !chosen && !phone;      // on a phone: one of three in the switch (home-full.js)
if (b.textContent !== text) { b.textContent = text; b.title = text === 'Ganz' ? 'Die ganze Wand zeigen' : 'Das Gewählte gross zeigen'; }
if (b.hidden !== hide) b.hidden = hide;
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
const b = document.createElement('button');
b.type = 'button'; b.id = 'btn-focus'; b.className = 'btn btn-secondary'; b.hidden = true;
b.addEventListener('click', () => (window.WandFull && WandFull.on() ? WandFull.look('fokus') : WandFocus.toggle()));
document.getElementById('btn-wall-3d').before(b);
if (window.WandFull && WandFull._place) WandFull._place();
document.addEventListener('mousemove', e => {
WandFocus._move = { x: e.clientX, y: e.clientY, alt: e.altKey };
if (WandFocus.on && !WandFocus._raf && (state.drag || state.zoneDrag)) WandFocus._raf = requestAnimationFrame(WandFocus._along);
});
document.getElementById('svg-wrapper').addEventListener('dblclick', e => {
if (!e.target.closest('#wall-svg') || e.target.closest('.gap-label-click, [data-room-add], [data-room-seam], [data-room-strip], [data-room-pill]')) return;
const t = WandFocus.thing();
if (!t) return;
e.stopPropagation();
WandFocus.toggle();
}, true);
WandFocus.button();
})();
