window.WandGlow = window.WandGlow || {};
WandGlow.LAYERS = [{ out: 4, blur: 12, opacity: 0.62 }, { out: 1, blur: 6, opacity: 0.32 }];      // px, the owner's choice ("beide weicher")
WandGlow.STEPS = [{ out: 11, opacity: 0.1 }, { out: 7.5, opacity: 0.14 }, { out: 4.5, opacity: 0.18 }, { out: 2, opacity: 0.24 }];      // while dragging
WandGlow._AIR = 40;            // px a blur of 12 reaches (three times 12, and the layer's own 4)
WandGlow._BEYOND = 120;        // px drawn beyond the screen: a pinch moves the drawing before it is drawn anew
WandGlow.on = () => !!(window.WandHome && WandHome.on());
WandGlow.SEEN = 13;            // how far the glow stands off the wall 3 px beside a picture (CIE Lab), at least; the ready-made wall colours have 18 and more
WandGlow._COVER = 0.41;        // how much of the glow's colour lies there, both layers together
const _wgShades = new Map();
WandGlow.shade = function (wall) {
if (_wgShades.has(wall)) return _wgShades.get(wall);
const lum = WandHome.wallLum({ wall: { color: wall } }), usual = lum > 0.36 ? 'on-light' : lum > 0.17 ? 'on-mid' : 'on-dark', css = getComputedStyle(document.documentElement);
const tones = [['on-light', '--glow'], ['on-mid', '--glow-mid'], ['on-dark', '--glow-dark']].map(([k, v]) => [k, css.getPropertyValue(v).trim()]);
if (!window.WandColour || !WandColour.lab || tones.some(([, c]) => !/^#[0-9a-fA-F]{6}$/.test(c))) return usual;
const at = (c, i) => parseInt(c.slice(i, i + 2), 16), hex = v => Math.round(v).toString(16).padStart(2, '0'), a = WandColour.lab(wall);
const off = tones.map(([k, c]) => { const b = WandColour.lab('#' + [1, 3, 5].map(i => hex(at(wall, i) * (1 - WandGlow._COVER) + at(c, i) * WandGlow._COVER)).join('')); return [k, Math.hypot(...a.map((v, i) => v - b[i]))]; });
const shade = off.find(([k]) => k === usual)[1] >= WandGlow.SEEN ? usual : off.reduce((p, q) => (q[1] > p[1] ? q : p))[0];
_wgShades.set(wall, shade);
return shade;
};
WandGlow.moving = () => WandGlow._view || !!((state.drag && state.drag.active) || (state.zoneDrag && state.zoneDrag.moved));
WandGlow.REST_MS = 160;        // after the last step of a wheel, which has no "let go"
WandGlow._view = false;
let _wgTimer = 0;
WandGlow.viewMoves = function (rest) {
clearTimeout(_wgTimer);
if (!WandGlow.on()) return;
WandGlow._view = true;
const wait = () => { _wgTimer = setTimeout(() => (window.WandFull && WandFull._down ? wait() : WandGlow.viewRests()), rest); };
if (rest) wait();
};
WandGlow.viewRests = function (draw = true) {
clearTimeout(_wgTimer);
if (!WandGlow._view) return;
WandGlow._view = false;
if (draw && document.querySelector('#wall-svg .wall-glow')) render();
};
const _wgNum = v => String(+(+v).toFixed(2));
WandGlow.shapeOf = function (f, ox = 0, oy = 0) {
const p = toSvg(ox + f.x, oy + f.y), w = scale(f.width), h = scale(f.height), round = f.shape === 'circle' || f.shape === 'oval';
const look = !round && f.look && window.WandCard ? WandCard.look(f) : null;
return { x: p.x, y: p.y, w, h, round, corner: look && look.round ? Math.min(w, h) * 0.08 : 0 };
};
function _wgShape(s, out, attrs) {
if (s.svg) return `<g stroke="currentColor" stroke-width="${_wgNum(2 * out)}" stroke-linejoin="round"${attrs}>${s.svg}</g>`;
if (s.pts) return `<polygon points="${s.pts}"${out ? ` stroke="currentColor" stroke-width="${_wgNum(2 * out)}" stroke-linejoin="round"` : ''}${attrs}/>`;
const ex = out + (s.lift || 0) * s.w, ey = out + (s.lift || 0) * s.h;
return s.round ? `<ellipse cx="${_wgNum(s.x + s.w / 2)}" cy="${_wgNum(s.y + s.h / 2)}" rx="${_wgNum(s.w / 2 + ex)}" ry="${_wgNum(s.h / 2 + ey)}"${attrs}/>`
: `<rect x="${_wgNum(s.x - ex)}" y="${_wgNum(s.y - ey)}" width="${_wgNum(s.w + 2 * ex)}" height="${_wgNum(s.h + 2 * ey)}"${s.corner || out ? ` rx="${_wgNum(s.corner + (out ? out + 2 : 0))}"` : ''}${attrs}/>`;
}
WandGlow.inHand = function (f) {
const d = state.drag;
if (!d || !d.active || !(d.frameId === f.id || d.others.some(o => o.id === f.id))) return null;
const o = d.frameId === f.id && d._over;
return { x: o ? o.x : 0, y: o ? o.y : 0, lift: _isHeavy(f) ? 0.0075 : 0.015 };
};
WandGlow._pictures = function (skip) {
if (window.WandRoomPage && WandRoomPage.plan()) return [];      // on the blueprint a picture is an outline: nothing to leave free
const own = state.frames.filter(f => !skip || !skip.has(f.id)).map(f => WandGlow.shapeOf(f)), flat = window.WandRoomUI ? WandRoomUI.flat() : null;
return own.concat((flat || []).filter(u => !u.open).flatMap(u => WandRoom.stateOf(state, u.wallId).frames.map(f => WandGlow.shapeOf(f, u.x, u.y))));
};
WandGlow._area = function (shapes) {
const el = document.getElementById('wall-svg'), W = (el && el.clientWidth) || Infinity, H = (el && el.clientHeight) || Infinity, air = WandGlow._AIR, far = WandGlow._BEYOND;
const x = Math.max(-far, Math.min(...shapes.map(s => s.x)) - air), y = Math.max(-far, Math.min(...shapes.map(s => s.y)) - air);
const w = Math.min(W + far, Math.max(...shapes.map(s => s.x + s.w)) + air) - x, h = Math.min(H + far, Math.max(...shapes.map(s => s.y + s.h)) + air) - y;
return w > 0 && h > 0 ? { x, y, w, h } : null;
};
function _wgWrap(name, shapes, holes, kind, cls, body) {
const a = WandGlow._area(shapes);
if (!a) return '';
const box = `x="${_wgNum(a.x)}" y="${_wgNum(a.y)}" width="${_wgNum(a.w)}" height="${_wgNum(a.h)}"`, blurs = [];
const near = holes.filter(s => s.x < a.x + a.w && s.x + s.w > a.x && s.y < a.y + a.h && s.y + s.h > a.y);
const drawn = body(px => { blurs.push(px); return ` filter="url(#glow-${name}-${px})"`; });
return `<g data-glow="${name}" class="wall-glow is-${kind} ${WandGlow.shade(WandHome.wallFill())}${cls}" pointer-events="none"><defs>${blurs.map(px => `<filter id="glow-${name}-${px}" filterUnits="userSpaceOnUse" ${box} color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="${px}"/></filter>`).join('')}` +
`<mask id="glow-${name}-cut" maskUnits="userSpaceOnUse" ${box}><rect ${box} fill="#fff"/>${near.map(s => _wgShape(s, 0, ' fill="#000"')).join('')}</mask></defs>` +
`<g mask="url(#glow-${name}-cut)">${drawn}</g></g>`;
}
WandGlow.around = function (name, shapes, kind = 'chosen') {
if (!WandGlow.on() || !shapes.length) return '';
return _wgWrap(name, shapes, WandGlow._pictures(new Set(shapes.map(s => s.id))).concat(shapes.filter(s => !s.svg).map(s => ({ ...s, lift: 0 }))), kind, '', blur => (WandGlow.moving()
? WandGlow.STEPS.map(l => `<g class="glow-step" fill="currentColor" opacity="${l.opacity}">${shapes.map(s => _wgShape(s, l.out, '')).join('')}</g>`)
: WandGlow.LAYERS.map(l => `<g class="glow-layer" fill="currentColor" opacity="${l.opacity}"${blur(l.blur)}>${shapes.map(s => _wgShape(s, l.out, '')).join('')}</g>`)).join(''));
};
WandGlow.chosen = function () {
if (!WandGlow.on() || !state.selectedFrameIds || !state.selectedFrameIds.size) return '';
return WandGlow.around('chosen', state.frames.filter(f => state.selectedFrameIds.has(f.id)).map(f => {
const s = { ...WandGlow.shapeOf(f), id: f.id }, h = WandGlow.inHand(f);
return h ? { ...s, lift: h.lift, x: s.x + h.x, y: s.y + h.y } : s;
}));
};
WandGlow.fly = function (id, dx, dy, heavy) {
const ids = state.selectedFrameIds, g = document.querySelector('#wall-svg [data-glow="chosen"]');
if (g && ids.size === 1 && ids.has(id)) WandFeel.fly(g, dx, dy, heavy);       // one drawing for all chosen: with more it stays, and only a locked one can be chosen beside it
};
WandGlow.thing = (box, name = 'thing', svg = '') => WandGlow.around(name, [{ ...box, round: false, corner: 0, svg }]);
WandGlow.group = function (box) {
const s = { ...box, round: false, corner: 6 };
const line = (width, opacity, more) => _wgShape(s, 0, ` fill="none" stroke="currentColor" stroke-width="${width}" opacity="${opacity}"${more}`);
return _wgWrap('group', [s], WandGlow._pictures(), 'chosen', ' group-context-outline', blur => (WandGlow.moving() ? line(12, 0.04, '') + line(7, 0.06, '') + line(3, 0.08, '') : line(8, 0.36, blur(4))));
};
WandGlow.tick = function (s, over = [], warn = false) {
const { x, y, w, h } = s, k = warn ? Math.min(0.7, Math.min(w, h) * 0.34 / 16) : Math.min(1, Math.min(w, h) * 0.5 / 17), d = (warn ? 11 : 11.5) * k, r = (warn ? 8 : 8.6) * k, mx = x + w / 2, my = y + h / 2;
const a = Math.max(0.1, w / 2 - d), b = Math.max(0.1, h / 2 - d), c = s.round ? Math.SQRT1_2 : 1, home = [mx + (warn ? 1 : -1) * a * c, my + b * c];
const near = over.filter(q => q.x < x + w && q.x + q.w > x && q.y < y + h && q.y + q.h > y);
const free = ([px, py]) => !near.some(q => px + r > q.x && px - r < q.x + q.w && py + r > q.y && py - r < q.y + q.h);
const inside = ([px, py]) => (s.round ? Math.hypot((px - mx) / a, (py - my) / b) : Math.max(Math.abs(px - mx) / a, Math.abs(py - my) / b)) <= 1.001;
let at = home;
if (!free(at)) {
const xs = [home[0], mx, 2 * mx - home[0], ...near.flatMap(q => [q.x - r - 1, q.x + q.w + r + 1])], ys = [home[1], my, 2 * my - home[1], ...near.flatMap(q => [q.y - r - 1, q.y + q.h + r + 1])];
const away = p => Math.hypot(p[0] - home[0], p[1] - home[1]);
at = xs.flatMap(px => ys.map(py => [px, py])).filter(p => inside(p) && free(p)).sort((p, q) => away(p) - away(q))[0];
}
return at ? { cx: at[0], cy: at[1], k } : null;
};
