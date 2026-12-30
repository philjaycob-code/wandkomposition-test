window.WandRoomTilt = window.WandRoomTilt || {};
(function () {
if (!window.WandHome || !WandHome.on()) return;
const X = WandRoomTilt, MS = 460, LINE_PX = 5, byId = id => document.getElementById(id), body = document.body;
const part = (p, a, b) => { const t = Math.min(1, Math.max(0, (p - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t, r3 = v => Math.round(v * 1000) / 1000;
let p = 1, to = 1, frame = 0, last = 0, box = null, shot = null, nodes = [];
Object.defineProperty(X, 'on', { get: () => !!shot, configurable: true });
const front = () => { const e = byId('wall-svg'); return e && !document.querySelector('.canvas-area.is-3d') && !(window.WandHangMode && WandHangMode.on()) ? e : null; };
const able = s => !!(s && s.walls[s.open] && WandFeel.gliding() && !document.hidden && front());
X.up = s => { if (!able(s)) { X.stop(); return false; } if (!shot) p = 0; to = 1; last = 0; take(s); return true; };
X.down = s => { if (!able(s)) { X.stop(); return false; } if (!shot) p = 1; to = 0; last = 0; take(s); return true; };
X.leaving = () => { if (!('above' in body.dataset) || !WandFeel.gliding() || !front()) return; tones(); body.dataset.tilt = ''; void getComputedStyle(document.querySelector('.canvas-area')).backgroundColor; };
let hues = {};
const tones = () => { const c = getComputedStyle(byId('room-above')); hues = Object.fromEntries(['word', 'soft', 'ground', 'desk', 'wall', 'pick', 'chosen', 'line'].map(n => [`--room-${n}`, c.getPropertyValue(`--room-${n}`)])); };
X.again = s => { if (shot && s && s.walls[s.open]) take(s); };
X.stop = function () {
cancelAnimationFrame(frame); frame = last = 0; shot = null; nodes = []; if (box) box.remove(); box = null;
if (!('tilt' in body.dataset)) return;
delete body.dataset.tilt; const e = byId('wall-svg'), h = byId('room-above');
if (e) for (const k of ['translate', 'rotate', 'scale', 'opacity', '--tilt']) e.style.removeProperty(k);
if (h) h.style.removeProperty('--tilt');
};
function take(s) {
const area = document.querySelector('.canvas-area'), NS = 'http://www.w3.org/2000/svg', g = s.g.cloneNode(true), svg = document.createElementNS(NS, 'svg'), q = area.getBoundingClientRect(), names = new Map([...(s.g._kids || [])].map(([k, e]) => [e, k]));
if (!box) { box = document.createElement('div'); box.className = 'rd-away'; box.setAttribute('aria-hidden', 'true'); }
svg.append(s.defs.cloneNode(true), g); box.replaceChildren(svg);
if (box.parentNode !== area) area.append(box);
box.style.cssText = `left:${s.at.left - q.left}px;top:${s.at.top - q.top}px;width:${s.at.width}px;height:${s.at.height}px`;
if (body.dataset.room !== 'plan') for (const n in hues) box.style.setProperty(n, hues[n]);      // on the way to "Gestalten"
const ways = new Map(), i = s.open < s.n ? s.order.indexOf(s.open) : -1, long = j => Math.hypot(s.walls[j].b[0] - s.walls[j].a[0], s.walls[j].b[1] - s.walls[j].a[1]);
if (i >= 0) {
let right = s.order.slice(i + 1), left = s.order.slice(0, i).reverse();
if (s.closed) { const all = [...right, ...s.order.slice(0, i)], half = all.reduce((m, j) => m + long(j), 0) / 2; let m = 0; right = []; left = []; for (const j of all) { (m + long(j) / 2 <= half + 0.01 ? right : left).push(j); m += long(j); } left.reverse(); }
for (const [list, back] of [[right, false], [left, true]]) { const full = list.reduce((m, j) => m + long(j), 0); let m = 0; for (const j of list) { ways.set(s.walls[j].key, { w: s.walls[j], from: m, long: long(j), full, back }); m += long(j); } }
}
const mine = s.walls[s.open].key;
nodes = [...s.g.children].map((e, k) => {
const c = g.children[k], [kind, key] = String(names.get(e) || '').split('|'), wall = /^(e|d|s|o1|o2|p|gt|gw)$/.test(kind) ? key : null, had = c.getAttribute('opacity'), n = { c, had: had == null ? 1 : +had };
if (wall === mine) n.is = 'open';
else if (wall && ways.has(wall) && e.tagName === 'line') {
const { w, from, long: L, full, back } = ways.get(wall), d = [(w.b[0] - w.a[0]) / (L || 1), (w.b[1] - w.a[1]) / (L || 1)], v = n => +e.getAttribute(n), along = (x, y) => (x - w.a[0]) * d[0] + (y - w.a[1]) * d[1], u = [along(v('x1'), v('y1')), along(v('x2'), v('y2'))];
const jamb = Math.abs(u[1] - u[0]) < 0.5;
Object.assign(n, { is: 'grow', d, back, full, jamb, near: from + (back ? L - u[1] : u[0]), far: from + (back ? L - u[0] : u[1]), x: [v('x1'), v('y1'), v('x2'), v('y2')] });
} else n.is = wall || ['floor', 'r', 'b', 'gb', 'gd'].includes(kind) ? 'rest' : 'late';
return n;
});
shot = s; body.dataset.tilt = ''; show();
if (!frame) { last = 0; frame = requestAnimationFrame(step); }
}
function step(t) {
frame = 0; if (!shot) return;
p = Math.min(1, Math.max(0, p + (last ? Math.min(50, t - last) / MS : 0) * (to > p ? 1 : -1))); last = t;      // its time begins once the first picture of it is on the screen
if (p === to) { X.stop(); return; }
show(); frame = requestAnimationFrame(step);
}
function show() {
const e = byId('wall-svg'), w = shot.walls[shot.open], q = byId('svg-wrapper').getBoundingClientRect(), k = state.view.pxPerCm * state.view.zoom, W = state.wall.width * k, H = state.wall.height * k;
const u = part(p, 0, 0.6), grown = part(p, 0.35, 1), late = part(p, 0.8, 1), a = [w.a[0] + shot.at.left - q.left, w.a[1] + shot.at.top - q.top], b = [w.b[0] + shot.at.left - q.left, w.b[1] + shot.at.top - q.top];
const full = Math.atan2(b[1] - a[1], b[0] - a[0]), turn = full * u, sx = mix(1, Math.hypot(b[0] - a[0], b[1] - a[1]) / (W || 1), u), sy = mix(1, LINE_PX / (H || 1), u), cos = Math.cos(turn), sin = Math.sin(turn);
const m0 = [state.view.panX + W / 2, state.view.panY + H], x = m0[0] * sx, y = m0[1] * sy, m = [mix(m0[0], (a[0] + b[0]) / 2, u), mix(m0[1], (a[1] + b[1]) / 2, u)];
e.style.translate = `${r3(m[0] - x * cos + y * sin)}px ${r3(m[1] - x * sin - y * cos)}px`; e.style.rotate = `${r3(turn * 180 / Math.PI)}deg`; e.style.scale = `${sx} ${sy}`;
e.style.opacity = r3(1 - part(p, 0.5, 0.64)); e.style.setProperty('--tilt', r3(1 - part(p, 0, 0.16)));
const line = part(p, 0.44, 0.58);
for (const n of nodes) {
let o = n.is === 'open' ? line : n.is === 'late' ? late : n.is === 'rest' ? grown : 1;
if (n.is === 'grow') {
const reach = grown * n.full; if (reach <= n.near + 0.01) o = 0;
else if (!n.jamb) {                                                      // as far as it has come
const off = Math.max(0, n.far - reach), [x1, y1, x2, y2] = n.x;
if (n.back) { n.c.setAttribute('x1', x1 + n.d[0] * off); n.c.setAttribute('y1', y1 + n.d[1] * off); n.c.style.strokeDashoffset = `${off}px`; } else { n.c.setAttribute('x2', x2 - n.d[0] * off); n.c.setAttribute('y2', y2 - n.d[1] * off); }
}
}
o *= n.had; if (o >= 1) n.c.removeAttribute('opacity'); else n.c.setAttribute('opacity', r3(o));
}
}
addEventListener('beforeprint', X.stop); addEventListener('resize', X.stop); document.addEventListener('visibilitychange', () => { if (document.hidden) X.stop(); });
const pages = ['room-page', 'blatt'].map(byId).filter(Boolean), head = byId('blatt-kopf'), CURVE = 'cubic-bezier(.22, 1, .36, 1)';
const handy = () => WandRoomPage.on && document.documentElement.dataset.handy === 'hoch' && !('typing' in body.dataset);
let top = null, runs = [], about = '', there = null;
const offOf = e => { const m = getComputedStyle(e).transform; return m === 'none' ? 0 : new DOMMatrixReadOnly(m).m42; };
function stand() {
const e = pages.filter(q => q.checkVisibility() && q.offsetHeight).sort((a, b) => (+getComputedStyle(b).zIndex || 0) - (+getComputedStyle(a).zIndex || 0))[0];
if (!e) sink();
if (!e || !handy()) { top = there = null; return; }
const off = runs.length ? offOf(runs[0].e) : 0, own = offOf(e), now = e.getBoundingClientRect().top - own, was = top;
top = now; there = { e, top: now, box: e.getBoundingClientRect(), css: ['backgroundColor', 'borderRadius', 'cornerShape', 'boxShadow'].map(k => [k, getComputedStyle(e)[k]]), z: getComputedStyle(e).zIndex };
if (was === null || Math.abs(was - now) < 0.5 || !WandFeel.gliding()) return;
const y = was + off - now, low = Math.max(0, y), miss = Math.max(0, -y), hue = getComputedStyle(e).backgroundColor;
for (const r of runs) r.a.cancel(); runs = [];
const go = (q, from, end) => { const a = q.animate([from, end], { duration: 240, easing: CURVE }); runs.push({ e: q, a }); a.onfinish = () => { runs = runs.filter(r => r.a !== a); }; };
go(e, { transform: `translateY(${y}px)`, clipPath: `inset(-40px -40px ${low}px -40px)`, boxShadow: `0 ${miss / 2}px 0 0 ${hue}, 0 ${miss}px 0 0 ${hue}` }, { transform: 'none', clipPath: 'inset(-40px -40px 0 -40px)', boxShadow: `0 0 0 0 ${hue}, 0 0 0 0 ${hue}` });
if (head && head.checkVisibility()) go(head, { transform: `translateY(${y}px)` }, { transform: 'none' });
}
function sink() {
if (!there || !WandRoomPage.on || !WandFeel.gliding() || document.documentElement.dataset.handy !== 'hoch') return;
const g = document.createElement('div'), b = there.box; g.setAttribute('aria-hidden', 'true'); g.className = 'rd-sheet-away';
g.style.cssText = `left:${b.left}px;top:${there.top}px;width:${b.width}px;height:${b.height}px;z-index:${there.z}`; for (const [k, v] of there.css) if (v) g.style[k] = v;
(document.querySelector('.app-body') || body).append(g);
g.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(14px)' }], { duration: 160, easing: 'ease-out' }).onfinish = () => g.remove();
}
if (window.ResizeObserver) { const o = new ResizeObserver(stand); for (const e of pages) o.observe(e); }
X.page = function () {
const R = window.WandRoomSheet, s = R && R.sel, now = !WandRoomPage.on ? '' : [WandRoomPage.tab, WandRoomPage.page, WandRoomUI.page() && WandRoomUI.page().title, R && R.mode, R && R.wide, s && JSON.stringify(s)].join('|'), was = about;
about = now; if (!was || !now || was === now || !WandFeel.gliding() || !handy()) return;
const c = document.querySelector('#room-page .rp-pane[data-on] > .rp-scroll');
for (const e of [c, head && head.querySelector('h2')]) if (e && e.checkVisibility()) e.animate([{ opacity: 0.1 }, { opacity: 1 }], { duration: 160, easing: 'ease-out' });
};
})();
