window.WandLinien = window.WandLinien || {};
(function () {
const L = window.WandLinien, GRIP = 24, n1 = v => +(+v).toFixed(2);
L.on = () => !!window.WandHome && WandHome.on();
const blue = () => !!window.WandRoomPage && WandRoomPage.plan(), inRoom = () => !!window.WandRoomPage && WandRoomPage.on;
const upright = g => g.orientation === 'vertical', isMid = g => g.type === 'wall-center', isEye = g => g.type === 'eye-level', isRim = g => g.type === 'safe-zone';
const list = () => (state.showGuides ? (state.guides || []).filter(g => g.visible) : []);
L.named = () => { const e = document.getElementById('hc-lines'); return !!e && !inRoom() && e.checkVisibility(); };
let ruler = null;                                                     // a new line on its way from the ruler (computer)
L.fromRuler = id => { ruler = id; };
const held = () => (state._guideDrag ? state._guideDrag.guideId : ruler);
const strong = g => g.id === held() || (!held() && g.id === state.selectedGuideId);
L.rest = function (e) {
if (!L.on() || !state.selectedGuideId || held() || (e && e.target.closest('[data-guide-id]'))) return;
state.selectedGuideId = null;
queueMicrotask(render);
};
let last = { line: null, things: '' };
function settle() {
const line = state.selectedGuideId || null, things = [...(state.selectedFrameIds || []), state.ui && state.ui.selectedZoneId].filter(Boolean).join();
if (line && line === last.line && things && things !== last.things && !held()) state.selectedGuideId = null;
last = { line: state.selectedGuideId || null, things };
}
L.tone = fill => (WandHome.wallLum({ wall: { color: fill } }) < 0.25 ? 'ln is-cream' : 'ln');
L.ink = () => getComputedStyle(document.documentElement).getPropertyValue('--glow-wall').trim() || GUIDE_COLORS.custom;      // on the rulers, which are always light
L.cut = function (id, wall = state.wall, x = 0, y = 0) {
const way = pts => `M${pts.map(p => { const q = toSvg(x + p[0], y + p[1]); return `${n1(q.x)} ${n1(q.y)}`; }).join('L')}Z`;
const steps = window.WandStairs && wall === state.wall && isStaircaseWall() ? WandStairs.visible(wall) : null;
return `<clipPath id="${id}"><path clip-rule="evenodd" d="${way(WandShape.outline(wall))}${steps && steps.steps.length ? way(steps.steps) : ''}"/></clipPath>`;
};
const box = () => { const a = toSvg(0, 0), b = toSvg(state.wall.width, state.wall.height); return { l: a.x, t: a.y, r: b.x, b: b.y }; };
const at = g => (upright(g) ? toSvg(g.position, 0).x : toSvg(0, g.position).y);
function frameOf(all) {
const rim = all.filter(isRim), v = rim.filter(upright).sort((a, b) => a.position - b.position), h = rim.filter(g => !upright(g)).sort((a, b) => a.position - b.position);
return v.length === 2 && h.length === 2 && v[0].position < v[1].position && h[0].position < h[1].position ? { l: v[0], r: v[1], t: h[0], b: h[1], all: rim } : null;
}
const rimCm = g => { const size = upright(g) ? state.wall.width : state.wall.height; return Math.min(g.position, size - g.position); };
const middle = g => isMid(g) && Math.abs(g.position - (upright(g) ? state.wall.width : state.wall.height) / 2) <= 0.05;
const eye = g => isEye(g) && Math.abs(state.wall.height - g.position - WandCentreLine.get(state)) <= 0.05;
const floor = g => WandUnits.screen(state.wall.height - g.position);
L.word = g => (middle(g) ? 'Mitte' : eye(g) ? `Augenhöhe ${floor(g)}` : isRim(g) ? `Rand ${WandUnits.screen(rimCm(g))}` : upright(g) ? WandUnits.screen(g.position) : floor(g));
L.said = ({ snapPoint, guide: g }) => (middle(g) && /^center/.test(snapPoint) ? 'Mitte der Wand' : `${SNAP_POINT_LABELS[snapPoint]}: ${middle(g) ? 'Mitte der Wand' : eye(g) || isRim(g) ? L.word(g) : `Linie ${L.word(g)}`}`);
const ends = (g, q, o) => (upright(g) ? `x1="${n1(q)}" y1="${n1(o.t)}" x2="${n1(q)}" y2="${n1(o.b)}"` : `x1="${n1(o.l)}" y1="${n1(q)}" x2="${n1(o.r)}" y2="${n1(q)}"`);
const grip = (g, o) => { const [lo, hi] = upright(g) ? [o.l, o.r] : [o.t, o.b], m = GRIP / 2; return hi - lo > GRIP ? Math.max(lo + m, Math.min(hi - m, at(g))) : (lo + hi) / 2; };
const press = (g, o, wide) => `<line data-guide-id="${escHtml(g.id)}" ${ends(g, wide ? grip(g, o) : at(g), o)} stroke="transparent" stroke-width="${wide ? GRIP : 10}" style="cursor:${g.locked ? 'default' : upright(g) ? 'ew-resize' : 'ns-resize'};pointer-events:stroke"/>`;
L.grips = function () {
if (L.on()) settle();
if (!L.on() || inRoom()) return '';
const all = list(), o = box();
return all.length ? `<g class="ln-grips">${L.cut('ln-cut-grips')}<g clip-path="url(#ln-cut-grips)">${all.map(g => press(g, o, true)).join('')}</g></g>` : '';
};
L.near = function (e) {
const p = getSvgPoint(e), o = box();
let best = null;
for (const g of list()) {
const c = upright(g) ? p.x : p.y;
if (Math.abs(c - grip(g, o)) > GRIP / 2 + 0.5) continue;
const d = Math.abs(c - at(g)), same = best && Math.abs(d - best.d) < 0.5;
if (!best || (same ? !g.locked || best.g.locked : d < best.d)) best = { g, d };      // two at one place: the later one, as it is drawn, but never one that is locked before one that is not
}
return best && best.g;
};
const stroke = (g, q, o, cls) => `<line class="${cls}" ${ends(g, q, o)}/>`;
function lit(g, all, o, cls) {
const f = isRim(g) && frameOf(all);
return stroke(g, at(g), f ? (upright(g) ? { ...o, t: at(f.t), b: at(f.b) } : { ...o, l: at(f.l), r: at(f.r) }) : o, `${cls}${middle(g) ? ' is-mid' : ''}`);
}
L.svg = function () {
const all = list();
if (!all.length) return '';
const o = box(), f = frameOf(all), named = L.named() && !held(), soft = named ? ' is-named' : '';
let out = '';
if (f) { const x = at(f.l), y = at(f.t); out += `<rect class="ln-rim${soft}" x="${n1(x)}" y="${n1(y)}" width="${n1(at(f.r) - x)}" height="${n1(at(f.b) - y)}" rx="3"/>`; }
for (const g of all) if (!(f && isRim(g)) && !strong(g)) out += stroke(g, at(g), o, `ln-line${middle(g) ? ' is-mid' : isRim(g) ? ' is-rim' : ''}${soft}`);
for (const g of all) if (strong(g)) out += lit(g, all, o, 'ln-line is-lit');
return `<g class="guide-lines-layer ${L.tone(WandHome.wallFill())}">${L.cut('ln-cut')}<g clip-path="url(#ln-cut)"><g pointer-events="none">${out}</g>${inRoom() ? '' : all.map(g => press(g, o, false)).join('')}</g></g>`;
};
const H = 23, wideOf = (text, lock) => WandFocus.tagWide(text) + (WandUnits.isImperial() ? 12 : 4) + (lock ? 16 : 0);
const plate = (r, text, lock) => {
const x = (r.l + r.r) / 2, y = (r.t + r.b) / 2, tx = x + (lock ? 8 : 0);
return `<g class="focus-figure ln-name" pointer-events="none"><rect x="${n1(r.l)}" y="${n1(r.t)}" width="${n1(r.r - r.l)}" height="${H}" rx="7"/>${lock ? WandIcons.at('lock', n1(r.l + 7), n1(y - 6), 12, 'currentColor') : ''}<text x="${n1(tx)}" y="${n1(y)}" text-anchor="middle" dominant-baseline="central" font-size="13">${escHtml(text)}</text></g>`;
};
const taken = () => (window.WandDatums ? WandDatums.list(state) : []).map(d => {
const v = d.orientation === 'vertical', a = v ? toSvg(d.positionCm, 0) : toSvg(0, d.positionCm), w = datumWide(datumWords(d));
return v ? { l: a.x + 1, r: a.x + 1 + w, t: a.y + 3, b: a.y + 18 } : { l: a.x + 3, r: a.x + 3 + w, t: a.y - 16, b: a.y - 1 };
});
L.front = function () {
if (!L.on() || inRoom()) return '';
const all = list(), o = box(), snap = state._activeGuideSnap, wall = state.wall, tone = L.tone(WandHome.wallFill());
let out = '';
if (snap) { queueMicrotask(tip); const on = [snap.snapX, snap.snapY].filter(Boolean).map(s => s.guide); out += `<g class="ln-snap ${tone}" pointer-events="none">${L.cut('ln-cut-snap')}<g clip-path="url(#ln-cut-snap)">${on.map(g => lit(g, all.includes(g) ? all : [g], o, 'ln-line is-lit')).join('')}</g></g>`; }
const named = L.named() && !held(), mine = held() || L.named() ? all.filter(strong) : [], words = named && window.renderDatumsSvg ? renderDatumsSvg(true) : '', room = named && window.WandEcke && WandEcke.named ? WandEcke.named() : [];
out += words;                                                       // of a laser line or an edge of furniture, readable over the pictures as the names are
if (!mine.length && !(named && (all.length || room.length))) return out;
const svg = document.getElementById('svg-wrapper'), i = WandFocus.insets(), air = 6;
const s = { l: Math.max(o.l, i.left - 8) + air, r: Math.min(o.r, svg.clientWidth - i.right + 8) - air, t: Math.max(o.t, i.top - 8) + air, b: Math.min(o.b, svg.clientHeight - i.bottom + 8) - air };
const used = [...taken(), ..._wfoTaken(svg)], px = o.r > o.l ? wall.width / (o.r - o.l) : 1;
const stairs = isStaircaseWall() && window.WandStairs ? WandStairs.visible(wall) : null;
const under = r => [r.l, r.r].every(x => { const cm = Math.max(0, Math.min(wall.width, (x - o.l) * px)), step = stairs ? WandStairs.treadY(wall, cm) : null; return (r.t - o.t) * px >= WandShape.ceilingY(wall, cm) - 0.01 && (step == null || (r.b - o.t) * px <= step); });
const free = r => under(r) && !used.some(u => r.l < u.r + 4 && r.r > u.l - 4 && r.t < u.b + 4 && r.b > u.t - 4);
const put = (text, places, lock, must) => {
const w = wideOf(text, lock), k = (v, lo, hi) => (hi < lo ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, v)));
let first = null, r = null;
for (const [x, y] of places) {
const cx = k(x, s.l + w / 2, s.r - w / 2), cy = k(y, s.t + H / 2, s.b - H / 2);
r = { l: cx - w / 2, r: cx + w / 2, t: cy - H / 2, b: cy + H / 2 };
if (free(r)) break;
first = first || r; r = null;
}
if (!r && !must) return false;
r = r || first;
used.push(r); out += plate(r, text, lock);
return true;
};
const steps = (from, to, by = 8) => { const a = []; for (let v = from, d = Math.sign(to - from) || 1; (to - v) * d >= 0; v += d * by) a.push(v); return a; };
const right = y => steps(s.r, s.l).map(x => [x, y]), left = y => steps(s.l, s.r).map(x => [x, y]), down = x => steps(s.t, s.b).map(y => [x, y]), up = x => steps(s.b, s.t).map(y => [x, y]);
const beside = (places, across) => [0, -20, 20].flatMap(d => places.map(([x, y]) => (across ? [x + d, y] : [x, y + d])));
const seen = (v, up) => (up ? v >= s.l - air && v <= s.r + air : v >= s.t - air && v <= s.b + air);
for (const g of mine) {
const q = at(g);
if (!seen(q, upright(g))) continue;
if (middle(g)) put('Mitte', upright(g) ? down(q) : left(q), g.locked, true);
else if (eye(g)) put(L.word(g), right(q), g.locked, true);
else if (upright(g)) { put(WandUnits.screen(g.position), up((Math.max(o.l, s.l) + q) / 2), g.locked, true); put(WandUnits.screen(wall.width - g.position), up((q + Math.min(o.r, s.r)) / 2), false, true); }
else put(floor(g), right(q), g.locked, true);
}
if (named) {
const rest = all.filter(g => !strong(g) && seen(at(g), upright(g))), f = frameOf(all), one = f && f.all.every(g => Math.abs(rimCm(g) - rimCm(f.l)) < 0.05);
const order = g => (eye(g) ? 0 : middle(g) ? 1 : isRim(g) ? 3 : 2);
for (const l of room) if (seen(l.y, false)) put(l.text, beside(right(l.y)));
for (const g of rest.sort((a, b) => order(a) - order(b))) {
if (one && isRim(g)) continue;
put(L.word(g), beside(upright(g) ? down(at(g)) : middle(g) ? left(at(g)) : right(at(g)), upright(g)), g.locked);
}
if (one && !f.all.some(strong)) [f.b, f.t, f.r, f.l].some(side => seen(at(side), upright(side)) && put(L.word(side), upright(side) ? down(at(side)) : steps(Math.min(s.r, at(f.r)) - wideOf(L.word(side)) / 2 - 1, s.l).map(x => [x, at(side)])));
}
return out;
};
function tip() {
const el = document.getElementById('guide-snap-tooltip'), fs = getSelectedFrames(), svg = document.getElementById('wall-svg');
if (!el || el.style.display === 'none' || !fs.length) return;
const o = svg.getBoundingClientRect(), i = WandFocus.insets(), w = el.offsetWidth, h = el.offsetHeight, gap = 12;
const a = toSvg(Math.min(...fs.map(f => f.x)), Math.min(...fs.map(f => f.y))), b = toSvg(Math.max(...fs.map(f => f.x + f.width)), Math.max(...fs.map(f => f.y + f.height)));
const s = { l: o.left + i.left, r: o.right - i.right, t: o.top + i.top, b: o.bottom - i.bottom }, k = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const cx = k(o.left + (a.x + b.x - w) / 2, s.l, s.r - w), cy = k(o.top + (a.y + b.y - h) / 2, s.t, s.b - h), said = [...svg.querySelectorAll('.focus-figure')].map(e => e.getBoundingClientRect());
const rows = [o.top + a.y - gap - h, o.top + b.y + gap].flatMap(y => [cx, k(o.left + a.x - w - 8, s.l, s.r - w), k(o.left + b.x + 8, s.l, s.r - w)].map(x => [x, y]));
const cols = [o.left + b.x + gap, o.left + a.x - gap - w].flatMap(x => [cy - 24, cy + 24].map(y => [x, y]));
const free = ([x, y]) => x >= s.l && x + w <= s.r && y >= s.t && y + h <= s.b && !said.some(r => x < r.right + 4 && x + w > r.left - 4 && y < r.bottom + 4 && y + h > r.top - 4);
const p = [...rows, ...cols].find(free) || [cx, k(rows[0][1], s.t, s.b - h)];
el.style.left = `${p[0]}px`; el.style.top = `${p[1]}px`;
}
L.lights = (axis, v) => { const s = L.on() && state._activeGuideSnap, g = s && (axis === 'x' ? s.snapX : s.snapY); return !!g && Math.abs(g.guide.position - v) < 0.001; };
const page = document.getElementById('hc-lines');
if (page && L.on() && window.ResizeObserver) {
let was = false;
new ResizeObserver(() => { const now = L.named(); if (now === was) return; was = now; if (!now && !held()) state.selectedGuideId = null; if (list().length || WandDatums.list(state).length || (window.WandEcke && WandEcke.named && WandEcke.named().length)) render(); }).observe(page);
}
})();
