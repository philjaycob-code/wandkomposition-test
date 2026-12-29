window.WandFeel = (function () {
const root = document.documentElement;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.userAgent.includes('Mac') && navigator.maxTouchPoints > 1);
const ms = name => parseFloat(getComputedStyle(root).getPropertyValue(`--feel-${name}`)) || { fast: 120, normal: 220, 'spring-ms': 300, glide: 460 }[name];
const spring = () => getComputedStyle(root).getPropertyValue('--feel-spring').trim() || 'cubic-bezier(.2, 1.2, .3, 1)';
const ease = () => getComputedStyle(root).getPropertyValue('--feel-ease').trim() || 'cubic-bezier(.2, 0, 0, 1)';
const last = new WeakMap();                                   // element → its running animation
function run(el, frames, opts) {
if (!el || !el.animate) return null;
drop(el);
const was = last.get(el);
if (was) was.cancel();
if (el instanceof SVGElement) { el.style.transformBox = 'fill-box'; el.style.transformOrigin = 'center'; }
let a;
try { a = el.animate(frames, opts); } catch (e) { a = el.animate(frames, { ...opts, easing: ease() }); }
last.set(el, a);
a.addEventListener('finish', () => { if (last.get(el) === a) last.delete(el); });
return a;
}
const glides = new Map();                                     // element → its glide, or the place it is held at
const STEPS = 46, DAMP = 7.636;                               // a spring that never swings over: 95 % of the way after 62 % of the time
const asked = new URLSearchParams(location.search);
let wanted = asked.has('glide') ? asked.get('glide') !== '0' : asked.get('test') !== '1';
const home = () => root.dataset.app === 'home';
const moves = () => wanted && !WandFeel.still && home() && !reduced() && document.visibilityState !== 'hidden';
const look = o => ({ ...('x' in o || 'y' in o ? { transform: `translate(${o.x || 0}px, ${o.y || 0}px)` } : {}), ...('o' in o ? { opacity: Math.min(1, Math.max(0, 1 + o.o)) } : {}) });
function spot(c, t, T) {
const w = DAMP / T, e = Math.exp(-w * t), rest = (c.a + c.b * T) * Math.exp(-DAMP);
return { p: (c.a + c.b * t) * e - rest * (t / T) ** 2, v: (c.b - w * (c.a + c.b * t)) * e - 2 * rest * t / (T * T) };
}
function channel(a, v, T) {
const b = v + DAMP / T * a;
return { a, b: a * b < 0 ? 0 : b };                         // too fast for the way left: it would swing over
}
function way(from, vel) {
const T = ms('glide') / 1000, ch = Object.keys(from).map(k => [k, channel(from[k], (vel && vel[k]) || 0, T)]);
return Array.from({ length: STEPS + 1 }, (_, i) => Object.fromEntries(ch.map(([k, c]) => [k, i === STEPS ? 0 : spot(c, i / STEPS * T, T).p])));
}
function seen(el) {
const g = glides.get(el), out = {};
if (!g) return out;
if (g.held) { for (const k in g.held) out[k] = { p: g.held[k], v: 0 }; return out; }
const t = Math.min(g.T, Math.max(0, (g.a.currentTime || 0) / 1000)), at = t / g.T * STEPS, i = Math.min(STEPS - 1, Math.floor(at));
for (const k in g.ch) {
const p = n => (n >= STEPS ? 0 : spot(g.ch[k], n / STEPS * g.T, g.T).p);       // between two steps the browser goes straight
out[k] = { p: g.to[k] + p(i) + (p(i + 1) - p(i)) * (at - i), v: spot(g.ch[k], t, g.T).v };
}
return out;
}
function drop(el, there = false) {
const g = glides.get(el);
if (!g) return;
glides.delete(el);
if (g.going) { el.inert = false; delete el.dataset.feelGoing; }
if (g.end) g.end(there);
if (g.a) g.a.cancel();
}
function glide(el, add = {}, { vel, to = {}, show, end, going, drawn } = {}) {
if (!el || !el.animate) { if (end) end(true); return null; }
const from = seen(el), T = ms('glide') / 1000, ch = {}, aim = {};
show = show || (glides.get(el) || {}).show || look;
let far = false;
for (const k of new Set([...Object.keys(from), ...Object.keys(add), ...Object.keys(to), ...Object.keys(vel || {})])) {
aim[k] = to[k] || 0;
const a = (from[k] ? from[k].p : 0) + (add[k] || 0) - aim[k], v = vel ? vel[k] || 0 : from[k] ? from[k].v : 0;
ch[k] = channel(a, v, T);
if (Math.abs(a) > 0.0005 || Math.abs(v) > 0.01) far = true;
}
drop(el);
const was = last.get(el);
if (was) { was.cancel(); last.delete(el); }
if (!far || !moves()) { if (end) end(true); return null; }
const frames = Array.from({ length: STEPS + 1 }, (_, i) => {
const o = {};
for (const k in ch) o[k] = aim[k] + (i === STEPS ? 0 : spot(ch[k], i / STEPS * T, T).p);
return show(o);
});
const a = el.animate(frames, { duration: T * 1000, easing: 'linear', fill: 'forwards' });
const g = { a, ch, T, to: aim, show, end, going };
glides.set(el, g);
if (going) { el.inert = true; el.dataset.feelGoing = ''; }
if (drawn && !vel) {
const begin = () => { if (glides.get(el) === g && a.playState === 'paused' && a.currentTime === 0) a.play(); };
a.pause(); a.currentTime = 0;
let was = 0, n = 0;                                       // from the third frame on, once two follow each other without a pause: some browsers paint in the background and stop a frame later
const frame = t => { if (n++ > 1 && t - was < 50) begin(); else { was = t; requestAnimationFrame(frame); } };
requestAnimationFrame(frame); setTimeout(begin, 400);
}
a.addEventListener('finish', () => { if (glides.get(el) === g) drop(el, true); });
return a;
}
function hold(el, at, show) {
if (!el || !el.animate || !home()) return null;
const o = {}, now = seen(el), old = glides.get(el);
for (const k in now) o[k] = now[k].p;
Object.assign(o, at);
show = show || (old && old.show) || look;
if (old && old.held) { old.held = o; old.show = show; old.a.effect.setKeyframes([show(o), show(o)]); return o; }
drop(el);
const was = last.get(el);
if (was) { was.cancel(); last.delete(el); }
const a = el.animate([show(o), show(o)], { duration: 1, fill: 'both' });
a.pause();
glides.set(el, { a, held: o, show });
return o;
}
const finish = () => { for (const el of [...glides.keys()]) drop(el, true); };
addEventListener('beforeprint', finish);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') finish(); });
matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', e => { if (e.matches) finish(); });
return {
reduced,
glide, hold, finish, way,
stop(el) { drop(el); },
seen,
go(el, to, end, opts) { return glide(el, {}, { ...opts, to, end, going: true }); },
change(els, act, opts) {
const list = [...els], was = moves() ? list.map(el => el.getBoundingClientRect()) : null, out = act();
if (was) list.forEach((el, i) => {
const r = el.getBoundingClientRect();
if (el.isConnected && r.width && was[i].width) glide(el, { x: was[i].left - r.left, y: was[i].top - r.top }, opts);
});
return out;
},
track() {
let l = [];
return {
add(x, y, t = performance.now()) { l.push({ x, y, t }); l = l.filter(p => t - p.t <= 80); },
speed(t = performance.now()) {
const p = l.filter(q => t - q.t <= 80), a = p[0], b = p[p.length - 1];
return p.length < 2 || b.t - a.t < 8 ? { x: 0, y: 0 } : { x: (b.x - a.x) / (b.t - a.t) * 1000, y: (b.y - a.y) / (b.t - a.t) * 1000 };
},
};
},
still: false,                                               // the browser glides itself (the back gesture, home-zurueck.js): nothing of ours on top of it
wanted: () => wanted && !WandFeel.still && home(),                             // also with "Bewegung reduzieren", for what only fades
gliding(on) { if (on !== undefined) { wanted = !!on; if (!wanted) finish(); } return moves(); },
tick() {
if (ios || reduced() || typeof navigator.vibrate !== 'function') return false;
try { return navigator.vibrate(8); } catch (e) { return false; }
},
pop(el) {
return reduced()
? run(el, [{ opacity: 0 }, { opacity: 1 }], { duration: ms('normal'), easing: 'linear' })
: run(el, [{ transform: 'scale(0.6)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: ms('spring-ms'), easing: spring() });
},
fly(el, dx, dy, heavy, size) {
return reduced() ? null
: run(el, [{ transform: `translate(${dx}px, ${dy}px)${size ? ` scale(${size[0]}, ${size[1]})` : ''}` }, { transform: `translate(0, 0)${size ? ' scale(1, 1)' : ''}` }], heavy ? { duration: ms('spring-ms'), easing: ease() } : { duration: ms('normal'), easing: spring() });
},
fade(el) { return run(el, [{ opacity: 0 }, { opacity: 1 }], { duration: ms('normal'), easing: 'linear' }); },
flash(el) {
return run(el, [{ opacity: 1 }, { opacity: 0.35 }, { opacity: 1 }], { duration: ms(reduced() ? 'normal' : 'spring-ms'), easing: ease() });
},
ms,
};
})();
