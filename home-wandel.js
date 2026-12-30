(function () {
if (!window.WandHome || !WandHome.on() || !window.WandMenue) return;
const W = WandWandel, root = document.documentElement, body = document.body, byId = id => document.getElementById(id);
W.MS = 340; W.EASE = 'cubic-bezier(.32, .72, 0, 1)';                          // the owner's draft; docs/DESIGN.md has the exception
W.IN = { duration: 180, delay: 60, easing: 'cubic-bezier(.23, 1, .32, 1)', fill: 'backwards' };
const PAGES = ['#blatt', '#home-list', '#room-page', '#home-sheet', '.app-body > .panel-right', '.app-body > .panel-left'];
const make = () => {
const e = document.createElement('div');
e.className = 'gr'; e.setAttribute('aria-hidden', 'true');
e.innerHTML = '<div class="gr-s"><i class="gr-ss"></i><i class="gr-so"><b></b></i></div><i class="gr-su"><b></b></i><i class="gr-m"></i><i class="gr-o"></i><i class="gr-u"></i>';
const q = c => e.querySelector(c);
return { e, o: q('.gr-o'), m: q('.gr-m'), so: q('.gr-so'), ss: q('.gr-ss'), foot: q('.gr-su b') };
};
const A = make();
let B = null;                                                                 // the same once more in "Hängen, Schritt für Schritt", which lies over everything
document.querySelector('.app-body').append(A.e);
let r = 26;
const shape = (g, h) => [[g.o, `translateY(${-(h - r - 2)}px)`], [g.m, `scaleY(${Math.max(0, (h - 2 * r) / 100)})`], [g.so, `translateY(${-(h - 32)}px)`], [g.ss, `scaleY(${(h - 90) / 100})`]];      // below 90 the sides turn over and lie outside: only a straight line from there keeps to the cap on the way
let held = [], first = 0;
function hold(a) {
a.pause();
if (a.currentTime === null) a.currentTime = 0;
held.push(a);
if (first) return a;
const mine = first = {};
let was = 0;
const begin = () => {
if (first !== mine) return;
first = 0;
for (const q of held.splice(0)) if (q.playState === 'paused') q.play();
};
const frame = () => { const t = performance.now(), gap = t - was; if (was && gap > 11) begin(); else { was = was || t; requestAnimationFrame(frame); } };      // two that follow at once make up for a late one
requestAnimationFrame(frame); setTimeout(begin, 300);                      // a page in the background draws nothing
return a;
}
let now = null, run = null, soon = false, resized = true;                      // now: { h, l, b, w, key, page, on }; run: the way there
const shift = el => (run && run.moved.includes(el) ? new DOMMatrixReadOnly(getComputedStyle(el).transform).m42 : 0);
W.off = el => (now && now.pulled && now.pulled.el === el ? now.pulled.y : shift(el));
const place = el => { const q = el.getBoundingClientRect(), y = W.off(el); return { l: q.left, w: q.width, t: q.top - y, b: q.bottom - y }; };
function look() {
const hang = document.querySelector('#hang-mode:not([data-gone])');
if (hang) {
const top = hang.querySelector('.hm-top'), low = hang.querySelector('.hm-body');
if (hang.hasAttribute('data-done') || !top || !low) return { h: 0, key: 'end', hang };
const a = place(top), z = place(low);
return { l: a.l, w: a.w, b: z.b, h: z.b - a.t, key: `hang ${hang._key}`, page: low, all: [top, low], hang };
}
const page = 'mnPage' in body.dataset && PAGES.map(q => document.querySelector(q)).find(e => e && e.checkVisibility()) || byId('blatt');
if (page.checkVisibility()) {
const p = place(page), head = byId('blatt-kopf');
return { l: p.l, w: p.w, b: p.b, h: p.b - p.t, key: WandBlatt.at() || 'page', page, all: head.checkVisibility() ? [page, head] : [page] };
}
const dock = byId('home-dock');
if (!dock.checkVisibility()) return { h: 0, key: '' };
const d = dock.getBoundingClientRect();
return { l: d.left, w: d.width, b: d.bottom, h: d.height, key: 'k', page: null, all: [] };
}
const grounds = () => (B ? [A, B] : [A]);
const part = () => (run ? run.ref.effect.getComputedTiming().progress ?? 1 : 1);
const high = () => (now && now.pulled ? now.h - now.pulled.y : run ? run.from + (now.h - run.from) * part() : now ? now.h : 0);
W.seen = () => ({ h: high(), to: now ? now.h : 0, key: now ? now.key : '' });
function stop() {
if (!run) return;
const old = run; run = null;
for (const a of old.all) a.cancel();
}
const stand = (g, n) => {
const o = n.hang && g === B ? n.hang.getBoundingClientRect() : { left: 0, bottom: innerHeight };
g.e.toggleAttribute('data-on', n.h > 0);
if (!n.h) return;
Object.assign(g.e.style, { left: `${n.l - o.left}px`, bottom: `${o.bottom - n.b}px`, width: `${n.w}px` });
for (const [e, t] of shape(g, n.h)) e.style.transform = t;
g.foot.style.height = `${Math.min(n.h, 300)}px`;
};
const cut = d => `inset(0 0 ${d}px round 0 0 ${r}px ${r}px)`;                  // a page ends where the ground ends, in its corners too
function go(from, n, back, at = null) {
const opts = { duration: W.MS * back, easing: W.EASE, fill: 'none' }, d = n.h - from, all = [];
const play = (e, a, z) => { const q = e.animate([a, z], opts); all.push(q); return q; };
for (const g of grounds()) { const a = shape(g, from), z = shape(g, n.h); a.forEach(([e, t], i) => play(e, { transform: t }, { transform: z[i][1] })); }
for (const e of n.all) play(e, { transform: `translateY(${d}px)`, ...(e === n.page && d > 0 ? { clipPath: cut(d) } : {}) }, { transform: 'translateY(0)', ...(e === n.page && d > 0 ? { clipPath: cut(0) } : {}) });
const nav = byId('mn');
if (!n.page && d > 0 && nav) {                                             // rows come: they stand at their place and are uncovered
play(nav, { transform: `translateY(${d}px)` }, { transform: 'translateY(0)' });
for (const c of nav.children) play(c, { transform: `translateY(${-d}px)` }, { transform: 'translateY(0)' });
}
if (at !== null) for (const a of all) a.currentTime = at;                  // the same way with something else in it: it goes on
run = { from, all, ref: all[0], moved: n.all, back };
const mine = run;
for (const g of grounds()) g.foot.style.height = `${Math.min(Math.max(from, n.h), 300)}px`;      // the shadow below is that of the higher one until then
for (const a of all) hold(a);
all[0].addEventListener('finish', () => { if (run === mine) { stop(); for (const g of grounds()) g.foot.style.height = `${Math.min(now.h, 300)}px`; } });
}
let faded = [];
function fade(list, how = W.IN) {
for (const a of faded) a.cancel();
faded = list.filter(e => e && e.checkVisibility()).map(e => hold(e.animate([{ opacity: 0 }, { opacity: 1 }], how)));
}
function check() {
soon = false;
if (wall) flow();
const on = WandMenue.on();
A.e.toggleAttribute('hidden', !on);
if (!on) { stop(); now = null; return; }
question();
const n = look(), was = now, jump = !was || !was.h || !n.h || resized || body.dataset.typing !== undefined || was.typing || was.w !== n.w || Math.abs(was.l - n.l) > 1 || Math.abs(was.b - n.b) > 1;
n.typing = body.dataset.typing !== undefined;
resized = false;
if (n.hang ? !B || !n.hang.contains(B.e) : false) { const fresh = !B; B = B || make(); n.hang.prepend(B.e); if (!fresh) n.again = true; }
if (!n.hang && B && !B.e.isConnected) B = null;
const same = was && !was.pulled && Math.abs(was.h - n.h) < 0.5 && was.page === n.page && !n.again && !jump && (!B || was.hang === n.hang);
if (!same || !now) {
r = parseFloat(getComputedStyle(A.o).borderTopLeftRadius) || 0;
const from = high(), p = part(), old = run;
if (was && was.pulled) free(was.pulled.el);
const turned = old && Math.abs(old.start - n.h) < 1, back = turned ? Math.max(0.05, Math.abs(p * old.back + 1 - old.back)) : 1;
const on = old && !jump && Math.abs(was.h - n.h) < 0.5 ? old.ref.currentTime : null;
stop();
now = n;
for (const g of grounds()) stand(g, n);
if (jump || !WandFeel.gliding() || Math.abs(from - n.h) < 0.5) return comes(was, n);
if (on !== null) { go(old.from, n, old.back, on); run.start = old.start; } else { go(from, n, back); run.start = turned ? was.h : from; }
} else now = n;
comes(was, n);
}
function comes(was, n) {
if (was && was.key !== n.key && WandFeel.wanted() && !n.typing && !was.typing) {
const nav = byId('mn');
if (n.hang && was.hang === n.hang) fade([n.page], { ...W.IN, duration: 140, delay: 0 });      // the next question: title and parts stand, as in the draft
else if (n.page) fade(n.all); else if (n.key === 'k' && was.key !== '') fade(nav ? [...nav.children].filter(e => e.dataset.row !== 'one') : []);
}
}
W.soon = () => { if (!soon) { soon = true; queueMicrotask(() => { if (soon) check(); }); } };
W.check = check;
const free = el => { el.style.removeProperty('transform'); el.style.removeProperty('clip-path'); };
W.pull = function (el, y) {
if (!WandMenue.on() || !now) return false;
if (!el) { if (now.pulled) check(); return true; }
if (now.page !== el) return true;
stop();
now.pulled = { el, y };
for (const g of grounds()) for (const [e, t] of shape(g, now.h - y)) e.style.transform = t;
el.style.transform = `translateY(${y}px)`; el.style.clipPath = y > 0 ? cut(y) : '';
return true;
};
let gone = null;
W.leave = function (el) {
if (el.dataset.leaving !== undefined || !WandMenue.on() || !WandFeel.wanted() || !el.checkVisibility()) return;
const o = getComputedStyle(el).opacity;
el.getAnimations().filter(a => a.timeline === document.timeline).forEach(a => a.cancel());      // not the soft edge that goes with its scrolling
el.dataset.leaving = ''; el.inert = true;
gone = el.animate([{ opacity: o }, { opacity: 0 }], { duration: 200, easing: 'ease', fill: 'forwards' });
const mine = gone, end = () => { if (gone !== mine) return; gone = null; delete el.dataset.leaving; el.inert = false; mine.cancel(); };
mine.onfinish = end; setTimeout(end, 400);
};
W.stay = function (el) {
if (!gone) return;
const o = getComputedStyle(el).opacity, a = gone; gone = null;
delete el.dataset.leaving; el.inert = false; a.cancel();
el.animate([{ opacity: o }, { opacity: 1 }], { duration: 200, easing: 'ease' });
};
const ask = byId('home-ask');
let asked = null, asks = null;                                                // asked: where it was seen last
function question() {
if (!ask) return;
ask.style.removeProperty('display');
const there = ask.checkVisibility(), leaving = 'leaving' in ask.dataset;
if (there) {
const fresh = !asked || leaving, o = leaving ? getComputedStyle(ask).opacity : 0;
if (leaving) { delete ask.dataset.leaving; ask.inert = false; ask.removeAttribute('style'); }
const q = ask.getBoundingClientRect();
if (fresh && asked !== null && WandFeel.wanted()) { if (asks) asks.cancel(); asks = ask.animate([{ opacity: o }, { opacity: 1 }], { duration: 200, easing: 'ease' }); }
asked = { l: q.left, t: q.top, w: q.width };
return;
}
if (leaving) { ask.style.setProperty('display', 'grid', 'important'); return; }
const q = asked; asked = false;
if (!q || !WandFeel.wanted() || !ask.childElementCount || WandHangMode.on() || resized) return;
const o = asks && asks.playState === 'running' ? getComputedStyle(ask).opacity : 1;
ask.dataset.leaving = ''; ask.inert = true;
for (const [k, v] of [['display', 'grid'], ['left', `${q.l}px`], ['top', `${q.t}px`], ['right', 'auto'], ['bottom', 'auto'], ['width', `${q.w}px`]]) ask.style.setProperty(k, v, 'important');
if (asks) asks.cancel();
const mine = asks = ask.animate([{ opacity: o }, { opacity: 0 }], { duration: 200, easing: 'ease', fill: 'forwards' });
const end = () => { if (asks !== mine) return; asks = null; mine.cancel(); delete ask.dataset.leaving; ask.inert = false; ask.removeAttribute('style'); };
mine.onfinish = end; setTimeout(end, 400);
}
const LOOK = ['display', 'fill', 'fill-opacity', 'stroke', 'stroke-opacity', 'opacity', 'filter'];
let wall = null, past = null;
const spot = () => { const v = state.view; return [v.pxPerCm, v.zoom, v.panX, v.panY].map(x => Math.round(x * 10)).join(); };
addEventListener('click', e => {
if (!e.target.closest || !e.target.closest('#home-steps button:not([aria-current]), #mn [data-mn="Loslegen"]') || !WandMenue.on() || !WandFeel.wanted() || WandHangMode.on()) return;
const s = byId('wall-svg');
if (!s.checkVisibility() || s.getAnimations().length) return;
const copy = s.cloneNode(true), old = s.querySelectorAll(':not(defs, defs *)'), fresh = copy.querySelectorAll(':not(defs, defs *)');
if (old.length > 700) return;                                               // a very full wall changes at once rather than late
old.forEach((e, i) => { const c = getComputedStyle(e), t = fresh[i].style; for (const k of LOOK) t.setProperty(k, c.getPropertyValue(k), 'important'); });      // it keeps what it wore: the stylesheet gives the blueprint other colours
wall = { copy, at: spot(), room: body.dataset.room };
setTimeout(() => { wall = null; }, 0);
}, true);
function flow() {
const q = wall, s = byId('wall-svg');
const work = WandHangMode.on();                                             // Loslegen: the wall of the work comes over it, so it stays as it was until then, with its numbers
if (!work && q.room === body.dataset.room) return;
wall = null;
if (q.at !== spot() || 'above' in body.dataset) return;
if (past) past.remove();
const c = past = q.copy;
c.classList.add('wall-was'); c.setAttribute('aria-hidden', 'true'); c.inert = true;
s.after(c);
const p = s.getBoundingClientRect(), z = c.getBoundingClientRect();
c.style.left = `${p.left - z.left + (parseFloat(getComputedStyle(c).left) || 0)}px`; c.style.top = `${p.top - z.top + (parseFloat(getComputedStyle(c).top) || 0)}px`;
const end = () => { c.remove(); if (past === c) past = null; };
c.animate([{ opacity: 1 }, { opacity: work ? 1 : 0 }], { duration: 280, easing: 'ease', fill: 'forwards' }).onfinish = end; setTimeout(end, 700);
}
for (const [name, c] of [['--desk', '#fcfbf8'], ['--ink', '#141a16'], ['--blue', '#12472f'], ['--pick', '#d9e5dc'], ['--fill', '#12472f'], ['--on-fill', '#f3eee1'], ['--text-muted', '#565e58'], ['--hair', '#e4e1d9'], ['--quiet', '#f1efe9']])
try { CSS.registerProperty({ name, syntax: '<color>', inherits: true, initialValue: c }); } catch { /* an older browser: they change at once */ }
root.toggleAttribute('data-weich', WandFeel.wanted());
addEventListener('resize', () => { resized = true; W.soon(); });
const seen = new ResizeObserver(check);                                      // it is told before the picture is drawn: whatever changes the height of a page, the ground is with it
for (const e of [byId('home-dock'), ...PAGES.map(q => document.querySelector(q))]) if (e) seen.observe(e);
W.watch = els => { for (const e of els) if (e) seen.observe(e); };
check();
})();
