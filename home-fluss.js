window.WandFluss = (function () {
'use strict';
const NS = 'http://www.w3.org/2000/svg', MS = 420, FADE = 160, EASE = 'cubic-bezier(.3, .6, .3, 1)';
const on = () => !!(window.WandHome && WandHome.on() && window.WandFeel && WandFeel.wanted() && !(window.Wand3D && Wand3D.active) && document.visibilityState !== 'hidden');
const el = (name, attrs = {}) => { const e = document.createElementNS(NS, name); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
let seen = new Map(), may = false, pulled = null, tap = null, count = 0;
const flows = new Map();                                       // wall → { was: colour under the circles, list: [{ hex, at, a }] }
addEventListener('click', e => { const b = e.target.closest && e.target.closest('button, [role="button"]'); tap = b ? { b: b.getBoundingClientRect(), t: performance.now() } : null; }, true);
function shapes() {
const out = new Map(), blue = !!window.WandRoomPage && WandRoomPage.plan(), root = document.getElementById('wall-svg');
if (blue) { if (WandRoomPage.tinted()) for (const g of root.querySelectorAll('.rp-tint')) out.set(g.dataset.tintWall, g.querySelector('.rp-tint-wall')); return out; }
const board = root.querySelector('.wall-board');
if (board) out.set(state.activeWallId || '', board);
for (const g of root.querySelectorAll('.room-neighbour')) { const r = g.querySelector(':scope > g > rect'); if (r) out.set(g.dataset.roomWall, r); }
return out;
}
function source(list) {
const wall = list.map(s => s.getBoundingClientRect()), view = document.getElementById('svg-wrapper').getBoundingClientRect();
const box = { left: Math.max(view.left, Math.min(...wall.map(r => r.left))), top: Math.max(view.top, Math.min(...wall.map(r => r.top))), right: Math.min(view.right, Math.max(...wall.map(r => r.right))), bottom: Math.min(view.bottom, Math.max(...wall.map(r => r.bottom))) };
const field = document.activeElement && document.activeElement.closest('.wc'), from = tap && performance.now() - tap.t < 400 ? tap.b : field ? field.getBoundingClientRect() : null;
const x = from ? (from.left + from.right) / 2 : (box.left + box.right) / 2, y = from ? (from.top + from.bottom) / 2 : box.bottom, p = { x: Math.max(box.left, Math.min(box.right, x)), y: Math.max(box.top, Math.min(box.bottom, y)) };
return { ...p, r: Math.hypot(Math.max(p.x - box.left, box.right - p.x), Math.max(p.y - box.top, box.bottom - p.y)) + 8 };
}
function within(shape, p) { const r = shape.getBoundingClientRect(); return { x: (p.x - r.left) / r.width, y: (p.y - r.top) / r.height, r: p.r / r.width }; }
function lay(id, shape) {
const f = flows.get(id), b = shape.getBBox(), name = `wall-flow-${++count}`, calm = WandFeel.reduced(), g = el('g', { class: 'wall-flow', 'aria-hidden': 'true', 'pointer-events': 'none' });
const copy = fill => { const c = shape.cloneNode(false); c.removeAttribute('class'); c.setAttribute('stroke', 'none'); if (c.hasAttribute('rx')) c.removeAttribute('rx'); if (fill) c.setAttribute('fill', fill); return c; };
const clip = el('clipPath', { id: name }), inner = el('g', { 'clip-path': `url(#${name})` });
clip.append(copy()); inner.append(copy(f.was)); g.append(clip, inner);
for (const q of f.list) {
const c = calm ? copy(q.hex) : el('circle', { cx: b.x + q.at.x * b.width, cy: b.y + q.at.y * b.height, r: q.at.r * b.width, fill: q.hex }), t = q.a ? q.a.currentTime : 0;
if (!calm) { c.style.transformBox = 'fill-box'; c.style.transformOrigin = 'center'; }
inner.append(c);
if (q.a) q.a.onfinish = null;
q.a = c.animate(calm ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: 'scale(0)' }, { transform: 'scale(1)' }], { duration: calm ? FADE : MS, easing: calm ? 'ease' : EASE, fill: 'forwards' });
q.a.currentTime = t || 0;
q.a.onfinish = () => {
const i = f.list.indexOf(q);
if (i < 0 || flows.get(id) !== f) return;
f.was = q.hex; f.list.splice(0, i + 1);                    // it covers what was before it
if (!f.list.length) { flows.delete(id); g.remove(); return; }
for (const e of [...inner.children]) { if (e === c) break; e.remove(); }
};
}
shape.after(g);
}
function next() { if (!on()) return; may = true; setTimeout(() => { may = false; }); }
function stop() {
for (const f of flows.values()) for (const q of f.list) if (q.a) { q.a.onfinish = null; q.a.cancel(); }
flows.clear();
for (const g of document.querySelectorAll('#wall-svg .wall-flow')) g.remove();
}
function pull(hex) { if (hex) { if (flows.size) stop(); pulled = hex.toLowerCase(); } }
function drawn() {
if (!window.WandHome || !WandHome.on()) return;
const here = shapes(), now = new Map(), fresh = [];
let other = false;
for (const [id, s] of here) {
const hex = s.getAttribute('fill'), was = seen.get(id);
now.set(id, hex);
if (was === undefined || was === hex) continue;
other = true;
if (may && on() && hex !== pulled) fresh.push([id, s, was, hex]); else flows.delete(id);
}
for (const id of [...flows.keys()]) if (!here.has(id) || !on()) flows.delete(id);
seen = now;
if (fresh.length) {
const p = source(fresh.map(q => q[1]));
for (const [id, s, was, hex] of fresh) { const f = flows.get(id) || { was, list: [] }; f.list.push({ hex, at: within(s, p), a: null }); flows.set(id, f); }
}
if (may && other) { may = false; pulled = null; }
for (const [id] of flows) lay(id, here.get(id));
}
const HALF = 38, AWAY = 72, EDGE = 8;                            // px: half of the drop with its line; from the finger to its middle; to the edge of the screen
let drop = null, held = null, lean = 0;
function place(x, y) {
const fits = d => { const r = d * Math.PI / 180, cx = x + Math.sin(r) * AWAY, cy = y - Math.cos(r) * AWAY, m = HALF + EDGE; return cx >= m && cx <= innerWidth - m && cy >= m && cy <= innerHeight - m; };
const side = lean < 0 || (!lean && x > innerWidth / 2) ? -1 : 1;
let to = 0;
for (let d = 0; d <= 180; d += 2) { if (fits(side * d)) { to = side * d; break; } if (fits(-side * d)) { to = -side * d; break; } }
lean = to;
drop.style.transform = `translate(${x}px, ${y}px) rotate(${to}deg)`;
}
const module = t => t.closest && t.closest('.wc-field, .wc-hue');
function colour() {
const wc = held.on.closest('.wc'), dot = wc && wc.querySelector('.wc-field i');
if (dot) drop.style.setProperty('--c', dot.style.background);
}
const over = e => { const r = held.on.getBoundingClientRect(); return held.on.matches('.wc-hue') ? [Math.max(r.left + 14, Math.min(r.right - 14, e.clientX)), r.top + r.height / 2] : [Math.max(r.left, Math.min(r.right, e.clientX)), Math.max(r.top, Math.min(r.bottom, e.clientY))]; };
function leave() {
held = null;
if (!drop) return;
const d = drop; d.removeAttribute('data-on');
clearTimeout(d._gone); d._gone = setTimeout(() => { if (drop === d && !held) { d.remove(); drop = null; } }, 240);
}
if (window.WandHome && WandHome.on()) {
document.addEventListener('pointerdown', e => {
const t = module(e.target);
if (!t || e.button || held) return;
held = { on: t, id: e.pointerId };
if (!drop) { drop = document.createElement('div'); drop.className = 'wc-drop'; drop.setAttribute('aria-hidden', 'true'); drop.innerHTML = '<i></i>'; document.body.append(drop); }
lean = 0; colour(); place(...over(e)); void drop.offsetWidth; drop.setAttribute('data-on', '');
});
document.addEventListener('pointermove', e => {
if (!held || e.pointerId !== held.id) return;
const m = held.on.closest('.wc'), given = held.on.matches('.wc-field') && m._colour && !m._colour.busy;
if (given || !held.on.checkVisibility()) { leave(); return; }      // the colour was given back, or the page closed, under the finger
colour(); place(...over(e));
});
document.addEventListener('input', e => { if (held && e.target === held.on) colour(); });
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (held && e.pointerId === held.id) leave(); }, true);
for (const t of ['keydown', 'keyup']) addEventListener(t, e => { if (e.key === 'Escape' && held) leave(); }, true);      // the colour goes back (colour.js, back); who opened the module may keep the first of the two for itself
addEventListener('blur', () => { if (held) leave(); });
}
return { next, drawn, pull, stop };
})();
