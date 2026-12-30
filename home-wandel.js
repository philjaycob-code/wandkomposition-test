(function () {
if (!window.WandHome || !WandHome.on() || !window.WandMenue) return;
const W = WandWandel, root = document.documentElement, body = document.body, byId = id => document.getElementById(id);
const WIDE = { duration: 650, easing: 'cubic-bezier(.2, 0, 0, 1)' }, HIGH = { duration: 650, easing: 'cubic-bezier(.3, .65, .05, 1)' }, LINE = { duration: 1000, easing: 'cubic-bezier(.19, 1, .22, 1)' }, STEP = 60, WAIT = 120, SHUT = { duration: 500, wait: 70 }, NARROW = 326;      // the owner's figures; docs/DESIGN.md has the exception
W.IN = { duration: 180, delay: 60, easing: 'cubic-bezier(.23, 1, .32, 1)', fill: 'backwards' };
const PAGES = ['#blatt', '#home-list', '#room-page', '#home-sheet', '.app-body > .panel-right', '.app-body > .panel-left'];
const make = () => {
const e = document.createElement('div');
e.className = 'gr'; e.setAttribute('aria-hidden', 'true');
e.innerHTML = '<div class="gr-h"><div class="gr-x"><div class="gr-s"><i class="gr-ss"></i><i class="gr-so"><b></b></i></div><i class="gr-su"><b></b></i><i class="gr-m"></i><i class="gr-o"></i><i class="gr-u"></i></div></div>'.repeat(2);
const q = c => [...e.querySelectorAll(c)];                                 // twice: the left half is seen in one window, the right half in the other; both ends move in it, so the ground gets narrow without squeezing its corners
return { e, h: q('.gr-h'), x: q('.gr-x'), o: q('.gr-o'), m: q('.gr-m'), so: q('.gr-so'), ss: q('.gr-ss'), foot: q('.gr-su b') };
};
const A = make();
let B = null;                                                                 // the same once more in "Hängen, Schritt für Schritt", which lies over everything
document.querySelector('.app-body').append(A.e);
let r = 26;
const shape = (g, h) => [[g.o, `translateY(${-(h - r - 2)}px)`], [g.m, `scaleY(${Math.max(0, (h - 2 * r) / 100)})`], [g.so, `translateY(${-(h - 32)}px)`], [g.ss, `scaleY(${(h - 90) / 100})`]].flatMap(([l, t]) => l.map(e => [e, t]));      // below 90 the sides turn over and lie outside: only a straight line from there keeps to the cap on the way
let held = [], first = 0, tapped = -1e9, leads = false;
function hold(a, skip = 0) {
if (leads) return a;                                                        // before anything is drawn: it begins at once (`lead`)
const at = a.currentTime || 0;
held.push([a, skip, at]);
if (skip) { a.pause(); a.currentTime = at; }
if (first) return a;
const mine = first = {}, probe = tint.animate([{ orphans: 2 }, { orphans: 2 }], 1000), tap = tapped;      // probe: nothing is seen of it, it only tells whether this browser waits for the picture
let was = 0;
const begin = () => {
if (first !== mine) return;
first = 0; probe.cancel();
const waits = [], on = () => { const late = Math.max(0, performance.now() - tap); for (const [q, most] of waits) if (q.playState !== 'finished' && q.playState !== 'idle' && (q.currentTime || 0) < Math.min(most, late)) q.currentTime = Math.min(most, late); };
for (const [q, most] of held.splice(0)) if (q.playState === 'paused') { if (most) waits.push([q, most]); q.play(); }
on();
if (waits.length) waits[0][0].ready.then(on, () => {});                  // the picture itself took its time too: all of it is still before the first motion
};
const frame = () => {
if (!was && probe.pending) return begin();
const t = performance.now(), gap = t - was;
if (was && gap > 11) return begin();                                      // two that follow at once make up for a late one
if (!was) { was = t; for (const [q, most, at] of held) if (!most && q.playState === 'running' && !q.pending) { q.pause(); q.currentTime = at; } }
requestAnimationFrame(frame);
};
requestAnimationFrame(frame); setTimeout(begin, 300);                      // a page in the background draws nothing
return a;
}
for (const t of ['pointerup', 'click']) addEventListener(t, e => { if (!passed.has(e)) tapped = Math.min(e.timeStamp || Infinity, performance.now()); }, true);
let now = null, run = null, soon = false, resized = true, resizedNow = true;                      // now: { h, l, b, w, key, page, on }; run: the way there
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
if (!dock.checkVisibility()) return { h: 0, key: '' };
const d = dock.getBoundingClientRect(), full = [...byId('mn').children].some(e => e.dataset.row !== 'one' && e.checkVisibility());      // full: it shows more than its five places
return { l: d.left, w: d.width, b: d.bottom, h: d.height, key: 'k', page: null, all: [], full };
}
const grounds = () => (B ? [A, B] : [A]);
const part = () => (run ? run.ref.effect.getComputedTiming().progress ?? 1 : 1);
const high = () => (now && now.pulled ? now.h - now.pulled.y : run ? run.from + (now.h - run.from) * part() : now ? now.h : 0);
W.seen = () => ({ h: high(), to: now ? now.h : 0, key: now ? now.key : '', side: aside() });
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
const mid = Math.round(n.w / 2);
g.h.forEach((e, i) => { Object.assign(e.style, i ? { left: `${mid}px`, width: `${n.w - mid + 40}px` } : { left: '-40px', width: `${mid + 40}px` }); });
g.x.forEach((e, i) => { Object.assign(e.style, { left: `${i ? -mid : 40}px`, width: `${n.w}px`, transform: lean(i, side) }); });
for (const [e, t] of shape(g, n.h)) e.style.transform = t;
under(g, n.h);
};
const under = (g, h) => { for (const e of g.foot) e.style.height = `${Math.min(h, 300)}px`; };      // the shadow below
const dock = byId('home-dock'), one = () => byId('mn').querySelector('[data-row="one"]');
const lean = (i, d) => `translateX(${i ? -d : d}px)`, sides = d => `inset(-40px ${d}px 0)`;
let side = 0, sideRun = null, pitch = 0;                                      // side: how much is cut off on each side; pitch: from one place to the next;  sideRun: { from, gap, all, opts }
const aside = () => (sideRun ? sideRun.from + (side - sideRun.from) * shown(sideRun.all[0]) : side), spread = () => (sideRun ? sideRun.gap + (pitch - sideRun.gap) * shown(sideRun.all[0]) : pitch);
function widen(n, jump) {
const g = WandMenue.geo, to = n.key === 'k' && !n.full && !g.quer ? (g.mw - Math.min(g.mw - 12, NARROW)) / 2 : 0, from = aside(), gap = spread();
if (n.key === '') return;
if (to === side && pitch && !resizedNow) { if (sideRun && jump) sideRun.end(); else if (sideRun && !to) sideRun.strip(n.all); return; }
if (sideRun) sideRun.end();
side = to;
dock.toggleAttribute('data-schmal', to > 0); dock.style.setProperty('--schmal', `${to}px`);
for (const q of grounds()) q.x.forEach((e, i) => { e.style.transform = lean(i, to); });
const row = one(), list = [...row.children];
pitch = list[1].offsetLeft - list[0].offsetLeft;
if (jump || !WandFeel.gliding() || Math.abs(from - to) < 0.3) return;
const opts = { ...WIDE, duration: to ? SHUT.duration : WIDE.duration, fill: 'backwards' }, all = [], bare = [];
const mine = sideRun = { from, gap, all, opts, end() { if (sideRun !== mine) return; sideRun = null; for (const a of all) a.cancel(); for (const e of bare) e.style.removeProperty('background'); },
strip(l) { for (const e of l) if (!bare.includes(e)) { bare.push(e); e.style.setProperty('background', 'none', 'important'); } } };      // the page has its full width at once, the ground under it not yet
const play = (e, a, z) => all.push(hold(e.animate([a, z], opts)));
for (const q of grounds()) q.x.forEach((e, i) => play(e, { transform: lean(i, from) }, { transform: lean(i, to) }));
play(dock, { clipPath: sides(from) }, { clipPath: sides(to) });
if (!to) mine.strip(n.all);
list.forEach(apart);
all[0].addEventListener('finish', mine.end);
}
function apart(e) {
if (!sideRun) return;
const i = e.style.gridColumn ? parseInt(e.style.gridColumn, 10) - 1 : [...e.parentElement.children].indexOf(e), x = (i - 2) * (sideRun.gap - pitch);
if (Math.abs(x) < 0.3) return;
const a = e.animate([{ translate: `${x}px 0` }, { translate: '0 0' }], sideRun.opts), at = sideRun.all[0];
if (at.currentTime) a.currentTime = at.currentTime;
sideRun.all.push(hold(a));
}
const low = n => (n.hang || 'mnBare' in body.dataset ? 0 : 62);               // the row stands below every page but these
const cut = (d, n) => `inset(0 0 ${d}px${low(n) ? '' : ` round 0 0 ${r}px ${r}px`})`;      // what is on the sheet ends over the row, or where the ground ends, in its corners too
function go(from, n, back, wait, at = null, ms = HIGH.duration) {
const opts = { duration: ms * back, easing: HIGH.easing, delay: wait, fill: 'backwards' }, d = n.h - from, all = [];
const play = (e, a, z) => { const q = e.animate([a, z], opts); all.push(q); return q; };
for (const g of grounds()) { const a = shape(g, from), z = shape(g, n.h); a.forEach(([e, t], i) => play(e, { transform: t }, { transform: z[i][1] })); }
for (const [e, over] of n.all.map(e => [e, place(e).b - n.b + low(n)])) play(e, { transform: `translateY(${d}px)`, ...(d > 0 ? { clipPath: cut(over + d, n) } : {}) }, { transform: 'translateY(0)', ...(d > 0 ? { clipPath: cut(over, n) } : {}) });
const nav = byId('mn');
if (!n.page && d > 0 && nav) {                                             // rows come: they stand at their place and are uncovered
play(nav, { transform: `translateY(${d}px)` }, { transform: 'translateY(0)' });
for (const c of nav.children) play(c, { transform: `translateY(${-d}px)` }, { transform: 'translateY(0)' });
}
if (at !== null) for (const a of all) a.currentTime = at;                  // the same way with something else in it: it goes on
run = { from, all, ref: all[0], moved: n.all, back, ms, opts, tap: tapped };
const mine = run;
for (const g of grounds()) under(g, Math.max(from, n.h));      // the shadow below is that of the higher one until then
for (const a of all) hold(a, at < wait ? wait : 0);
all[0].addEventListener('finish', () => { if (run === mine) { stop(); for (const g of grounds()) under(g, now.h); } });
}
const shut = (was, n) => !!was && n.key === 'k' && (was.key !== 'k' || (was.full && !n.full));
let faded = [];
function fade(list, how = W.IN) {
for (const a of faded) a.cancel();
faded = list.filter(e => e && e.checkVisibility()).map(e => hold(e.animate([{ opacity: 0 }, { opacity: 1 }], how)));
}
function check() {
soon = false;
if (ahead) return;                                                          // the tap itself comes in a moment
untone();
if (wall) flow();
const on = WandMenue.on();
A.e.toggleAttribute('hidden', !on);
if (!on) { stop(); now = null; return; }
question();
const n = look(), was = now, jump = !was || !was.h || !n.h || resized || WandMenue.calm() || body.dataset.typing !== undefined || was.typing || was.w !== n.w || Math.abs(was.l - n.l) > 1 || Math.abs(was.b - n.b) > 1;
n.typing = body.dataset.typing !== undefined;
resizedNow = resized; resized = false;
const sideWas = sideRun; let joins = false;
if (n.hang ? !B || !n.hang.contains(B.e) : false) { const fresh = !B; B = B || make(); n.hang.prepend(B.e); joins = fresh; if (!fresh) n.again = true; }
if (!n.hang && B && !B.e.isConnected) B = null;
widen(n, jump);
if (joins && sideRun && sideRun === sideWas) B.x.forEach((e, i) => { const a = e.animate([{ transform: lean(i, sideRun.from) }, { transform: lean(i, side) }], sideRun.opts); a.currentTime = sideRun.all[0].currentTime || 0; sideRun.all.push(hold(a)); });      // it came while the bar was getting wide already
const same = was && !was.pulled && Math.abs(was.h - n.h) < 0.5 && was.page === n.page && !n.again && !jump && (!B || was.hang === n.hang);
if (!same || !now) {
r = parseFloat(getComputedStyle(A.o[0]).borderTopLeftRadius) || 0;
const from = high(), p = part(), old = run;
if (was && was.pulled) free(was.pulled.el);
const turned = old && Math.abs(old.start - n.h) < 1, back = turned ? Math.max(0.05, Math.abs(p * old.back + 1 - old.back)) : 1;
const on = old && !jump && Math.abs(was.h - n.h) < 0.5 ? old.ref.currentTime : null;
const wait = (old && (old.tap !== tapped || p > 0)) || (was && was.pulled) ? 0 : shut(was, n) ? SHUT.wait : WAIT;      // on its way already, or in the hand: it goes on without a stop
stop();
now = n;
for (const g of grounds()) stand(g, n);
const others = () => leaves.forEach(l => ride(l, n));
if (jump || Math.abs(from - n.h) < 0.5) others();
if (jump || !WandFeel.gliding() || Math.abs(from - n.h) < 0.5) return comes(was, n, jump ? n.h : from);
if (on !== null) { go(old.from, n, old.back, old.opts.delay, on, old.ms); run.start = old.start; } else { go(from, n, back, wait, null, shut(was, n) ? SHUT.duration : HIGH.duration); run.start = turned ? was.h : from; others(); }
return comes(was, n, from);
}
now = n;
comes(was, n, n.h);
}
function comes(was, n, from) {
const old = before, way = modes(n), to = foot(n), nav = byId('mn'), bar = nav ? [...nav.children].filter(e => e.dataset.row !== 'one') : [];
n.title = titleOf(n); n.place = to;
if (was && was.key === 'k' && !was.full && (n.page || n.full) && glides()) hold(one().animate([{ opacity: 0 }, {}], { duration: 240, delay: WAIT, easing: OUT, fill: 'backwards', pseudoElement: '::before' }), WAIT);      // the line over the places comes when the ground rises above it
if (was && was.key === n.key) {
if (way) { numbers(); wear(); }
if (n.key !== 'k' || !glides() || !was.h || !!was.full === !!n.full) return again(n);
before = null;
if (was.full) lay(was, n, from, old, 0, null, false, true);                // the choice is let go: its row goes while the ground gets lower, it is never empty
else bring(tiles(bar), 0, 150);
return;
}
coming = null;
if (way) numbers();
if (way || !was) wear();
if (was && WandFeel.wanted() && !n.typing && !was.typing) {
before = null;
if (glides() && was.key !== '' && n.h && !(n.hang && was.hang === n.hang)) return sheet(was, n, from, old, way || (was.page && n.page && was.place > -1 && to > -1 ? Math.sign(to - was.place) : 0));
if (n.hang && was.hang === n.hang) fade([n.page], { ...W.IN, duration: 140, delay: 0 });      // the next question: title and parts stand, as in the draft
else if (n.page) fade(n.all); else if (n.key === 'k' && was.key !== '') fade(bar);
}
}
W.soon = () => { if (!soon) { soon = true; queueMicrotask(() => { if (soon) check(); }); } };
W.check = check;
const TONES = [['--desk', '#fcfbf8'], ['--ink', '#141a16'], ['--blue', '#12472f'], ['--pick', '#d9e5dc'], ['--fill', '#12472f'], ['--on-fill', '#f3eee1'], ['--text-muted', '#565e58'], ['--hair', '#e4e1d9'], ['--quiet', '#f1efe9']];
const OUT = 'cubic-bezier(.23, 1, .32, 1)', glides = () => !blends && WandFeel.gliding() && !WandMenue.calm() && WandMenue.on();
const shown = a => (a ? a.effect.getComputedTiming().progress ?? (a.playState === 'finished' ? 1 : 0) : 1);
const moved = e => new DOMMatrixReadOnly(getComputedStyle(e).transform).m41;
const still = e => { e.inert = true; e.setAttribute('aria-hidden', 'true'); return e; };
let mode = null, modeRun = null, told = 0;                                              // mode: { i, l, w, s: [where the signs stand] };  modeRun: { all, mark, from, a }
function modes(n) {
const box = byId('home-steps'), list = [...box.querySelectorAll('button')], i = list.findIndex(b => b.hasAttribute('aria-current')), was = mode;
if (i < 0 || !box.checkVisibility()) { mode = null; return 0; }
const p = shown(modeRun && modeRun.a), seen = modeRun && { l: modeRun.from.l + (was.l - modeRun.from.l) * p, w: modeRun.from.w + (was.w - modeRun.from.w) * p }, off = list.map(b => (modeRun ? moved(b.firstElementChild) : 0));
const zero = box.getBoundingClientRect().left, b = list[i].getBoundingClientRect();
mode = { i, l: b.left - zero, w: b.width, s: list.map((q, k) => q.firstElementChild.getBoundingClientRect().left - off[k] - zero) };
const went = told; told = 0;                                               // the way it went when the finger let go (`lead`)
if (!was || (was.i === i && Math.abs(was.l - mode.l) + Math.abs(was.w - mode.w) < 0.5)) return went;
if (modeRun) modeRun.end();
if (was.i === i || resizedNow || !(blends === 'fade' || glides())) return Math.sign(i - was.i);
const from = seen || was, mark = still(document.createElement('i')), o = getComputedStyle(list[i]), r = Math.min(20, from.w / 2, mode.w / 2), all = [];
const go = (e, k, more) => { const a = e.animate(k, { ...WIDE, ...more }); all.push(hold(a)); return a; };
mark.className = 'hs-mark'; mark.innerHTML = '<b></b><b></b><b></b>';
mark.style.setProperty('--r', `${r}px`); mark.style.borderRadius = o.borderTopLeftRadius;
box.dataset.gleitet = ''; box.append(mark);
const at = q => [`translateX(${q.l}px)`, `translateX(${q.l + r - 1}px) scaleX(${(q.w - 2 * r + 2) / 100})`, `translateX(${q.l + q.w - r}px)`], a = at(from), z = at(mode);      // two ends that move and a middle that is stretched: the corners keep their form
const ends = [...mark.children].map((e, k) => go(e, [{ transform: a[k] }, { transform: z[k] }], { fill: 'forwards' }));
list.forEach((q, k) => { const x = was.s[k] + off[k] - mode.s[k]; if (Math.abs(x) > 0.5) for (const e of q.children) if (e.localName === 'svg' || k === i) go(e, [{ transform: `translateX(${x}px)` }, { transform: 'none' }]); });
const wears = getComputedStyle(box), old = list[was.i];
go(list[i], [{ color: wears.getPropertyValue('--text-muted') }, {}], { duration: 220, easing: 'ease' });
if (old !== list[i]) go(old, [{ color: wears.getPropertyValue('--on-fill') }, {}], { duration: 220, easing: 'ease' });
const word = list[i].querySelector('span');
if (word.offsetWidth > 1) go(word, rise(word.offsetHeight), { ...LINE, duration: 700, delay: 190, fill: 'backwards' });      // on the narrowest phone the word is only read out
const mine = modeRun = { from, a: ends[0], end() { if (modeRun !== mine) return; modeRun = null; for (const q of all) q.cancel(); mark.remove(); delete box.dataset.gleitet; } };
ends[0].addEventListener('finish', mine.end);
return Math.sign(i - was.i);
}
const numbers = () => { if (glides()) requestAnimationFrame(() => { for (const [q, v] of [['circle', '--fill'], ['text', '--on-fill']]) for (const [e, fill] of [...document.querySelectorAll(`#wall-svg .hang-no ${q}`)].map(e => [e, getComputedStyle(e).getPropertyValue(v)])) e.animate([{ fill }, {}], { duration: 280, easing: 'ease' }); }); };
let ahead = null;                                                            // { go }: a tap that goes on in a moment
function lead(e) {
if (ahead) ahead.go();
if (blend(e)) return;
if (passed.has(e) || !e.detail || !e.target.closest || !now || !now.h || now.hang || !glides() || WandHangMode.on() || body.dataset.typing !== undefined) return;
const b = e.target.closest('#home-steps button:not([aria-current]), #mn [data-row="one"] button:is([aria-expanded], [data-begins])'), work = b && b.hasAttribute('data-begins');
if (!b || b.disabled || (work && b.querySelector('i'))) return;            // with a lock it only says why
const box = b.parentElement, step = box.id === 'home-steps', name = step ? 'aria-current' : 'aria-expanded', was = [...box.children].filter(q => q.hasAttribute(name)).map(q => [q, q.getAttribute(name)]), shuts = !step && b.getAttribute(name) === 'true';
e.stopImmediatePropagation(); e.preventDefault();
before = null;
if (step) take(true);                                                       // before a colour is on its way
leads = true;
try {                                                                      // as it will stand: the control tells it, and has its own state back before the tap goes on
if (step) { was.forEach(([q]) => q.removeAttribute(name)); b.setAttribute(name, 'step'); told = modes(now); tone(b.dataset.home.slice(5)); }
else if (work) widen({ key: 'page', page: true, all: [] }, false);
else if (shuts) widen({ key: 'k', full: [...byId('mn').children].some(q => q !== box && !q.hidden), all: [] }, false);
else { was.forEach(([q]) => q.setAttribute(name, q === b)); const n = { key: 'page', page: true, all: [] }; widen(n, false); foot(n); }
} finally { leads = false; }
const mine = ahead = { go() {
if (ahead !== mine) return;
ahead = null;
if (before) before.at = performance.now();
if (step) b.removeAttribute(name);
was.forEach(([q, v]) => q.setAttribute(name, v));
const q = new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, view: window, detail: e.detail, clientX: e.clientX, clientY: e.clientY });
passed.add(q);
if (b.isConnected) b.dispatchEvent(q);
W.soon();
} };
requestAnimationFrame(() => setTimeout(mine.go, 0)); setTimeout(mine.go, 60);
}
const passed = new WeakSet();
let blends = false, fading = null;                                           // blends: the new page is being made, nothing in it may run ('fade': only the header glides, 'once': not even that);  fading: { act, t }
function blend(e) {
const b = e.target.closest && e.target.closest('#home-steps button:not([aria-current])'), eye = window.visualViewport;
if (!b || b.disabled || passed.has(e) || !now || !WandMenue.on() || !WandFeel.wanted()) return false;
const once = WandFeel.reduced() || !e.detail || WandMenue.calm();           // with "Bewegung reduzieren" and after a key: the same change, all at its end, and nothing fades
if (!once && (!document.startViewTransition || !glides() || body.dataset.typing !== undefined || (eye && eye.scale > 1.01))) return false;      // enlarged with two fingers, or with the keyboard on the screen, a phone may show the pictures somewhere else: then as without them
e.stopImmediatePropagation(); e.preventDefault();
if (once) arrive();                                                        // not beside one that is still on its way
const mine = fading = { act() {
if (mine.done) return;
mine.done = true;
const q = new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, view: window, detail: e.detail, clientX: e.clientX, clientY: e.clientY });
passed.add(q);
root.dataset.blendet = 'neu';
blends = once ? 'once' : 'fade'; WandFeel.still = true;
try { WandFeel.finish(); b.dispatchEvent(q); check(); } finally { blends = WandFeel.still = false; }
for (const a of document.getAnimations()) {                               // what was on its way, or thinks it has to be now
const on = a.effect && a.effect.target;
if (!on || header.contains(on) || on === tint || a.timeline !== document.timeline || a.effect.getComputedTiming().endTime === Infinity) continue;
try { a.finish(); } catch { /* one without an end */ }
}
if (once) return;
root.style.setProperty('--blende-grund', getComputedStyle(ground).backgroundColor);      // behind the two soft pictures lies the new colour: no light edge
if (!b.hasAttribute('aria-current')) mine.t.skipTransition();             // refused: nothing changed, so nothing fades
} };
const end = () => { if (fading !== mine) return; fading = null; delete root.dataset.blendet; root.style.removeProperty('--blende-grund'); };
if (once) { try { mine.act(); void getComputedStyle(header).color; } finally { end(); } return true; }      // what it wears now is asked for before the runs are allowed again, or they would start after all
root.dataset.blendet = '';
const t = mine.t = document.startViewTransition(mine.act);
t.ready.catch(() => {}); t.updateCallbackDone.catch(() => {}); t.finished.then(end, end);
return true;
}
const arrive = W.arrive = () => { if (fading && fading.t) { fading.act(); fading.t.skipTransition(); } };      // a key comes from home-full.js: whoever answers Escape before this file keeps it for itself; the browser's step back from home-zurueck.js, which knows its own steps
for (const t of ['wheel', 'resize']) addEventListener(t, arrive, { capture: true, passive: true });
let lent = null, lends = false;                                              // lent: { e, press, x, y, up }: whose finger this is, until it is gone
for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'touchstart', 'touchmove', 'touchend', 'touchcancel', 'mousedown', 'mouseup', 'click']) addEventListener(t, e => {
if (lends) return;
if (t === 'pointerdown') {
lent = null;
if (!fading) return;
arrive();
const hit = e.target === root && document.elementFromPoint(e.clientX, e.clientY);
if (hit && hit !== root) lent = { e: hit, press: hit.closest(PRESS), x: e.clientX, y: e.clientY };
}
if (lent && lent.up && performance.now() - lent.up > 700) lent = null;
if (!lent) return;
if (lent.up && lent.press && e.isTrusted && /^(mouse|click)/.test(t)) { e.stopImmediatePropagation(); if (e.cancelable) e.preventDefault(); return; }      // a control had its click with the finger that went up; the browser's own may come late, or on an iPhone never
if (e.target !== root) return;
let q;
try { q = new e.constructor(t, e); } catch { return; }                     // the event itself says what the same one needs
e.stopImmediatePropagation();
lends = true;
try {
if (!lent.e.dispatchEvent(q) && e.cancelable) e.preventDefault();
if (t !== 'pointerup') return;
lent.up = performance.now();
const b = lent.press;
if (!b || !b.isConnected || b.closest('[inert]') || Math.hypot(e.clientX - lent.x, e.clientY - lent.y) > 12) return;
if (b.matches('input, select, textarea')) b.focus({ preventScroll: true });
b.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, view: window, detail: 1, clientX: e.clientX, clientY: e.clientY }));
} finally { lends = false; }
}, { capture: true, passive: false });
const header = document.querySelector('.app-header'), ground = document.querySelector('.app-body > .canvas-area'), SETS = {}, STATE = { room: ['plan'], design: [], hang: [undefined, 'haengen'] };
let readAs = '', early = [];
function sets() {
const as = `${root.dataset.tone}|${root.dataset.partner}|${root.dataset.handy}`;
if (as === readAs || !WandMenue.on() || WandHangMode.on() || modeRun) return;
readAs = as;
const put = (room, blatt) => { for (const [k, v] of [['room', room], ['blatt', blatt]]) if (v === undefined) delete body.dataset[k]; else body.dataset[k] = v; };
const { room, blatt } = body.dataset, soft = root.hasAttribute('data-weich');
root.removeAttribute('data-weich');
for (const k in STATE) { put(...STATE[k]); const c = getComputedStyle(header); SETS[k] = [Object.fromEntries(TONES.map(([n]) => [n, c.getPropertyValue(n)])), c.color, getComputedStyle(ground).backgroundColor]; }
put(room, blatt);
void getComputedStyle(header).color;
root.toggleAttribute('data-weich', soft);
}
function tone(step) {
const set = SETS[step];
if (!set || early.length) return;
const wears = (e, all) => { early.push([e, Object.keys(all)]); for (const k in all) e.style.setProperty(k, all[k]); };
if (now.page) for (const e of now.all) { e.dataset.tont = ''; wears(e, set[0]); }      // the old page is still there for a moment: its words go with the ground
wears(header, { ...set[0], color: set[1] });
for (const e of [dock, tint]) wears(e, set[0]);
wears(A.e, { '--desk': set[0]['--desk'] }); wears(ground, { 'background-color': set[2] });
}
const untone = () => { for (const [e, l] of early.splice(0)) { delete e.dataset.tont; if (e !== tint) for (const k of l) e.style.removeProperty(k); } };
(window.requestIdleCallback || (f => setTimeout(f, 600)))(sets);
addEventListener('pointerdown', e => { if (e.target.closest && e.target.closest('#home-steps button')) sets(); }, true);
addEventListener('click', lead, true);
for (const t of ['pointerdown', 'keydown']) addEventListener(t, () => { if (ahead) ahead.go(); }, true);
let lit = null, footRun = null;                                            // place: { i, at }
function foot(n) {
const row = byId('mn') && byId('mn').querySelector('[data-row="one"]'), list = row ? [...row.children].slice(0, 5) : [], i = n.page && row.checkVisibility() ? list.findIndex(b => b.getAttribute('aria-expanded') === 'true' && !b.classList.contains('is-voll')) : -1, was = lit, b = list[i];
if (was && was.i === i) return i;
const seen = was && (footRun ? footRun.from + (was.at - footRun.from) * shown(footRun.a) : was.at);
lit = b ? { i, at: b.offsetLeft } : null;
if (footRun) { if (b) footRun.end(); else footRun.go(); }
if (!b || !was || resizedNow || !glides() || Math.abs(seen - lit.at) < 0.5) return i;
const mark = still(document.createElement('i')), o = getComputedStyle(b);
mark.className = 'mn-mark'; mark.style.gridColumn = `${i + 1} / ${i + 2}`; mark.style.borderRadius = o.borderTopLeftRadius;
row.dataset.gleitet = ''; row.append(mark);
apart(mark);
const a = hold(mark.animate([{ transform: `translateX(${seen - lit.at}px)` }, { transform: 'none' }], { ...WIDE, fill: 'forwards' }));
const mine = footRun = { from: seen, a, go() { mark.animate([{}, { opacity: 0 }], { duration: 160, easing: 'ease', fill: 'forwards' }).onfinish = mine.end; }, end() {      // go: its page is shut while it is under way, it fades where it is seen
if (footRun !== mine) return;
footRun = null;
list.forEach(q => { q.style.transition = 'none'; });                      // the button wears it itself again, at once and not in 160 ms
delete row.dataset.gleitet; mark.remove(); a.cancel();
void getComputedStyle(b).backgroundColor;
list.forEach(q => q.style.removeProperty('transition'));
} };
a.addEventListener('finish', mine.end);
return i;
}
const PART = { svg: 'translateY(1.7px) scale(.8)', span: 'translateY(-2.6px) scale(.8)' };      // as if the whole button got smaller about its middle
const FONT = ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'fontVariantNumeric', 'letterSpacing', 'lineHeight', 'textAlign', 'textTransform'], write = (c, more = []) => Object.fromEntries([...FONT, ...more].map(k => [k, c[k]]));      // `font` in one is empty as soon as the figures have a form of their own
let type = null;                                                             // the writing of the rows, read once for all that change together
W.sign = function (b, i) {
const row = b.parentElement, one = row.dataset.row === 'one';
if (!WandFeel.wanted() || WandMenue.calm() || !now || !now.h || (!one && !now.full) || !WandMenue.on()) return () => {};
if (WandFeel.reduced()) return () => b.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: OUT });
if (!glides()) return () => {};
if (!type) { const c = getComputedStyle(b); type = write(c, ['borderTopLeftRadius', 'borderTopRightRadius', 'borderBottomLeftRadius', 'borderBottomRightRadius']); queueMicrotask(() => { type = null; }); }
if (b._goes && b._comes && !shown(b._comes[0])) {                          // its turn had not come yet: what is seen there is still the sign before, and it stays that
const [g, a] = b._goes, all = b._comes;
return () => {
if (g.textContent === b.textContent && g.className.replace('mn-was', '').trim() === b.className) { for (const q of all) q.cancel(); b._comes = b._goes = null; delete b.dataset.neu; g.remove(); return; }
for (const q of [a, ...all]) { q.currentTime = 0; hold(q); }
};
}
const run = b._comes, p = run ? shown(run[0]) : 1, g = still(document.createElement('div')), full = (b.disabled ? 0.38 : 1) * p, s = 0.8 + 0.2 * p;
g.className = `mn-was${b.classList.contains('is-voll') ? ' is-voll' : ''}${b.classList.contains('is-bad') ? ' is-bad' : ''}`;
g.append(...b.cloneNode(true).childNodes);
for (const e of g.querySelectorAll('[id], [role]')) { e.removeAttribute('id'); e.removeAttribute('role'); }
Object.assign(g.style, type, { gridColumn: `${i + 1} / ${i + 2}` });
if (run) { b._comes = null; for (const a of run) a.cancel(); delete b.dataset.neu; }
const a = hold(g.animate([{ opacity: full, transform: `scale(${s})`, filter: `blur(${4 * (1 - p)}px)` }, { opacity: 0, transform: 'scale(.8)', filter: 'blur(4px)' }], { duration: 190, delay: i * STEP, easing: 'ease', fill: 'both' })), gone = () => { g.remove(); if (b._goes && b._goes[0] === g) b._goes = null; };      // it stands until its turn, the next one comes in its place
b._goes = [g, a];
a.onfinish = gone; setTimeout(gone, 1500);
return () => {
row.append(g);
apart(g);
b.dataset.neu = '';
const opts = { ...LINE, delay: i * STEP, fill: 'backwards' }, all = b._comes = [b.animate([{ opacity: 0 }, {}], opts)];
for (const e of b.children) if (PART[e.localName]) all.push(e.animate([{ transform: PART[e.localName], filter: 'blur(4px)' }, { transform: 'none', filter: 'blur(0)' }], opts));
if (b.hasAttribute('data-begins')) all.push(b.animate([{ transform: 'scale(.8)' }, { transform: 'none' }], { ...opts, pseudoElement: '::before' }));
all.forEach(hold);
all[0].addEventListener('finish', () => { if (b._comes === all) { b._comes = null; delete b.dataset.neu; } });
};
};
let before = null;                                                           // { head, rest, at }: pieces, measured from the upper edge
const HEAD = '.bl-top, #home-list > header';                                 // the line with the title, where the page has one of its own
const titleOf = n => { const h = n && n.all && n.all.map(e => (e.id === 'blatt-kopf' ? e : [...e.children].find(q => q.matches(HEAD)))).find(e => e && e.checkVisibility()); return h ? h.querySelector('h2').textContent : ''; };
function take(mode) {
before = null;
if (!now || !now.h || !glides() || body.dataset.typing !== undefined) return;
const nav = byId('mn'), h = high(), top = now.b - h, low = now.b - (now.page ? 62 : 0), at = { l: now.l, r: now.l + now.w, t: top, b: now.hang ? now.b : low };
const from = now.page ? now.all : [...nav.children].filter(e => e.dataset.row !== 'one' && e.checkVisibility()), head = [], rest = [];
let count = 0;
const tones = mode ? Object.entries(worn).filter(([, v]) => v).map(([k, v]) => [v, k]) : [], tone = css => { for (const [v, k] of tones) css = css.replaceAll(v, `var(${k})`); return css; };      // another mode is coming: what wears a colour of the mode runs over with it
const put = (list, r, css, text, kind = 'div', type) => { const e = document.createElement(kind); e.style.cssText = `position:absolute;box-sizing:border-box;margin:0;left:${r.left - at.l}px;top:${r.top - top}px;width:${r.width}px;height:${r.height}px;${tone(css)}`; if (type) Object.assign(e.style, type, { lineHeight: css.match(/line-height:([^;]+)/)[1] }); if (text) e.textContent = text; list.push(e); return e; };
const paint = (list, r, c, look) => {
if (c.backgroundImage !== 'none' || !/, 0\)$|^transparent$/.test(c.backgroundColor) || c.boxShadow !== 'none' || parseFloat(c.borderTopWidth) || parseFloat(c.borderBottomWidth))
put(list, r, `${look}background:${c.background};box-shadow:${c.boxShadow};border-radius:${c.borderRadius};corner-shape:${c.cornerShape || 'round'};border-style:${c.borderStyle};border-width:${c.borderWidth};border-color:${c.borderColor};`);
};
const walk = (e, seen, box, list) => {
if (++count > 500) return;
const c = getComputedStyle(e), o = seen * c.opacity;
if (c.display === 'none' || c.visibility !== 'visible' || o < 0.03) return;
const r = e.getBoundingClientRect(), none = c.display === 'contents';
if (!none && (r.width < 2 || r.height < 2 || r.bottom <= box.t || r.top >= box.b || r.right <= box.l || r.left >= box.r)) return;
const look = `opacity:${o};color:${c.color};`, type = write(c);
if (e.localName === 'svg') {
if (e.childElementCount > 40) return;
const g = e.cloneNode(true);
for (const q of [g, ...g.querySelectorAll('*')]) for (const k of ['id', 'class', 'role', 'style']) q.removeAttribute(k);
g.style.cssText = `position:absolute;left:${r.left - at.l}px;top:${r.top - top}px;width:${r.width}px;height:${r.height}px;${tone(look)}fill:${c.fill};stroke:${c.stroke};stroke-width:${c.strokeWidth};`;
list.push(g); return;
}
if (e.localName === 'img') { put(list, r, `${look}object-fit:${c.objectFit};object-position:${c.objectPosition};border-radius:${c.borderRadius};`, '', 'img').src = e.currentSrc || e.src; return; }
if (e.localName === 'canvas') { const g = put(list, r, look, '', 'canvas'); g.width = e.width; g.height = e.height; try { g.getContext('2d').drawImage(e, 0, 0); } catch { /* an empty one */ } return; }
if (!none && !from.includes(e)) {
paint(list, r, c, look);
if (e.matches('i, .hc-step, .hb-f')) for (const k of ['::before', '::after']) {                              // the knob of a switch, the ground of a figure; asked of these only, it costs as much as all the rest
const q = getComputedStyle(e, k), w = parseFloat(q.width), h = parseFloat(q.height);
if (q.content === 'none' || !(w > 0 && h > 0)) continue;
if (q.position !== 'absolute') { if (c.display === 'grid') paint(list, { left: r.right - w, top: r.top + (r.height - h) / 2, width: w, height: h }, q, `opacity:${o * q.opacity};`); }      // the ground of a figure in a line of the card
else paint(list, { left: r.left + e.clientLeft + (parseFloat(q.left) || 0), top: r.top + e.clientTop + (parseFloat(q.top) || 0), width: w, height: h }, q, `opacity:${o * q.opacity};transform:${q.transform};translate:${q.translate};rotate:${q.rotate};`);
}
}
if (e.matches('input, select, textarea')) {
const t = e.localName === 'select' ? (e.selectedOptions[0] || {}).textContent : /^(text|number|search|)$/.test(e.type) || e.localName === 'textarea' ? e.value || e.placeholder : '';
if (t) put(list, r, `${look}line-height:${r.height}px;padding:0 ${c.paddingRight} 0 ${c.paddingLeft};overflow:hidden;white-space:nowrap;`, t, 'div', type);
return;
}
const clip = !none && c.overflow !== 'visible' ? { l: Math.max(box.l, r.left), r: Math.min(box.r, r.right), t: Math.max(box.t, r.top), b: Math.min(box.b, r.bottom) } : box;
for (const q of e.childNodes) {
if (q.nodeType === 1) walk(q, o, clip, list);
else if (q.nodeType === 3 && q.data.trim()) {
const g = document.createRange(); g.selectNodeContents(q);
const t = g.getBoundingClientRect(), lines = g.getClientRects().length > 1 && t.height > parseFloat(c.fontSize) * 2;
if (!t.width || t.bottom <= clip.t || t.top >= clip.b) continue;
const short = !lines && t.right > clip.r + 1;                         // only what is cut off on the page is cut off here too: a box as wide as its word gets dots in Safari
put(list, { left: t.left, top: t.top, width: lines ? t.width + 1 : short ? clip.r - t.left : t.width, height: t.height }, `${look}line-height:${lines ? c.lineHeight : `${t.height}px`};${short ? `overflow:hidden;text-overflow:${c.textOverflow};` : ''}white-space:${lines ? c.whiteSpace : 'nowrap'};`, q.data.replace(/\s+/g, ' ').trim(), 'div', type);
}
}
};
for (const e of from) {
if (e.id === 'blatt-kopf') walk(e, 1, at, head);
else if (e === now.page) { const o = +getComputedStyle(e).opacity; for (const q of e.children) walk(q, o, at, q.matches(HEAD) ? head : rest); } else walk(e, 1, at, rest);
}
before = count > 500 ? null : { head, rest, at: performance.now() };
}
addEventListener('click', e => { if (e.target.closest && e.target.closest('#mn button, #home-steps button, #blatt-kopf button, #blatt .bl-top button, #home-list > header button, .hm-top button') && !(before && passed.has(e))) take(!!e.target.closest('#home-steps, .hm-top')); }, true);
addEventListener('pointerup', e => { if (now && (now.pulled || (e.target.closest && e.target.closest('#wall-svg')))) take(); }, true);
const rise = h => [{ translate: `0 ${h}px`, clipPath: 'inset(-8px -24px 100%)' }, { translate: '0 0', clipPath: 'inset(-16px -24px)' }];      // from behind its own lower edge
const tiles = rows => rows.filter(e => e.checkVisibility()).flatMap(e => (e.classList.contains('mn-row') ? [...e.children] : [e]));      // of a row every place by itself
let coming = null;                                                           // { r, base }: how the lines on the sheet are coming
function lines(n) {
const all = n.all.map(e => e.getBoundingClientRect()), box = { top: Math.min(...all.map(r => r.top)), bottom: Math.max(...all.map(r => r.bottom)) }, out = [];
const walk = e => {
const c = getComputedStyle(e), r = e.getBoundingClientRect(), kids = [...e.children];
if (c.display === 'none' || e.localName === 'i') return;
if (c.display !== 'contents') {                                           // a wrapper without a box cannot fade
if (!e.checkVisibility() || r.height < 1 || r.top >= box.bottom || r.bottom <= box.top) return;
const text = [...e.childNodes].some(q => q.nodeType === 3 && q.data.trim()), low = c.display === 'grid' && kids.length > 1 && kids[0].offsetHeight < 60 && kids[0].offsetWidth < r.width * 0.9;      // a field of small things is one line
if (!kids.length || text || low || r.height <= 64 || e.matches('button, a, label, p, svg, figure, table, h2, h3') || c.boxShadow !== 'none' || !/, 0\)$|^transparent$/.test(c.backgroundColor)) { out.push(e); return; }
}
kids.forEach(walk);
};
for (const e of n.all) if (e.id !== 'blatt-kopf' && !e.matches('.hm-top')) for (const q of e.children) if (!q.matches(HEAD)) walk(q);
return out;
}
function bring(list, r, base, at = 0) {
coming = { r, base };
let i = -1, last = null;
list.map(e => { const c = getComputedStyle(e); return [e, e.getBoundingClientRect(), c.translate === 'none', c.clipPath === 'none']; }).forEach(([e, q, free, whole]) => {
const h = q.height;
if (!last || h > 60 || Math.abs(q.top - last.top) > 2 || e.closest('#mn')) i++;      // small things beside each other are one line; tiles and places come one by one
last = q;
const a = e.animate(r || !free || !whole ? [{ opacity: 0, ...(free ? { translate: `${r * 34}px 0` } : {}) }, {}] : rise(h), { ...LINE, delay: base + Math.min(i, 9) * STEP, fill: 'backwards' });
a._free = free;
if (at) a.currentTime = at;
faded.push(hold(a, at < base ? base : 0));
});
if (faded.length) faded[faded.length - 1].addEventListener('finish', () => WandMenue.ends && WandMenue.ends());
}
W.flat = () => {
const l = coming ? faded.filter(a => a._free && a.playState !== 'finished' && a.playState !== 'idle').map(a => a.effect.target) : [];
for (const e of l) e.style.setProperty('translate', 'none', 'important');
return () => { for (const e of l) e.style.removeProperty('translate'); };
};
function again(n) {
if (!coming || !n.page) return;
const live = faded.filter(a => a.playState !== 'finished' && a.playState !== 'idle');
if (!live.length) { coming = null; return; }
if (live.every(a => a.effect.target.isConnected)) return;
const { r, base } = coming, at = Math.max(...live.map(a => a.currentTime || 0)), on = new Set(live.map(a => a.effect.target));
const fresh = lines(n).filter(e => !on.has(e));
faded = live.filter(a => a.effect.target.isConnected);
bring(fresh, r, base, at || 0.01);
}
let leaves = [];                                                             // { box, hung, top, run, all }: where an old one is laid
function sheet(was, n, from, old, r) {
const top = n.hang ? n.all[0] : n.page && (n.all.find(e => e.id === 'blatt-kopf') || [...n.page.children].find(e => e.matches(HEAD))), named = was.page && top && was.title === n.title, late = !n.page && was.key !== 'k';
const parts = n.page ? lines(n) : tiles([...byId('mn').children].filter(e => e.dataset.row !== 'one'));
for (const a of faded) a.cancel();
faded = [];
bring(parts, r, r ? 40 : n.page ? 90 : 150);      // never the page itself: it is measured
if (top && !named) faded.push(hold((was.page ? top.querySelector('h2') : top).animate([{ opacity: 0 }, {}], { duration: 240, easing: OUT, fill: 'backwards' })));      // "Fertig" stands beside another name too
lay(was, n, from, old, r, top, named, late);
}
function lay(was, n, from, old, r, top, named, late) {
for (const l of leaves) for (const a of l.all) if (!shown(a)) a.currentTime = a.effect.getComputedTiming().delay;      // one that still waits goes now: another one goes after it
if (!old || performance.now() - old.at > 1000 || !(old.rest.length || old.head.length)) return;
const most = Math.max(from, n.h), box = still(document.createElement('div')), hung = box.appendChild(document.createElement('div')), over = n.hang, o = over ? over.getBoundingClientRect() : { left: 0, top: 0 };      // over: the work lies above the plan until it has faded
const leaf = { box, hung, top: n.b - most, all: [] }, end = () => { box.remove(); leaves = leaves.filter(l => l !== leaf); };
box.className = 'gr-was';
Object.assign(box.style, { position: over ? 'absolute' : 'fixed', left: `${n.l - o.left}px`, top: `${leaf.top - o.top}px`, width: `${n.w}px`, height: `${most - low(n)}px` });
const go = (list, x) => {
if (!list.length) return;
const e = hung.appendChild(document.createElement('div')), a = e.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateX(${x}px)` }], { duration: late ? 210 : 110, delay: late ? WAIT : 0, easing: 'ease', fill: 'both' });
e.append(...list);
leaf.all.push(hold(a, late ? WAIT : 0));
a.onfinish = () => { e.remove(); if (!hung.childElementCount) end(); };
};
go(old.rest, -r * 26);
if (!top) go(old.head, 0); else if (!named) go(old.head.filter(e => e.textContent && e.textContent === was.title), 0);
if (!leaf.all.length) return;
if (sideRun) { const a = box.animate([{ clipPath: `inset(0 ${sideRun.from}px)` }, { clipPath: `inset(0 ${side}px)` }], { ...sideRun.opts, fill: 'both' }); a.currentTime = sideRun.all[0].currentTime; hold(a); }
leaves.push(leaf); ride(leaf, n, run ? run.from : from);
(over || tint).append(box);
setTimeout(end, 1500);
}
function ride(l, n, from) {
const a = from === undefined ? new DOMMatrixReadOnly(getComputedStyle(l.hung).transform).m42 : n.b - from - l.top, z = n.b - n.h - l.top;
if (l.run) l.run.cancel();
l.run = null;
l.hung.style.transform = `translateY(${z}px)`;
if (!run || Math.abs(a - z) < 0.5) return;
const at = run.ref.currentTime || 0, wait = run.opts.delay;
l.run = l.hung.animate([{ transform: `translateY(${a}px)` }, { transform: `translateY(${z}px)` }], run.opts);
l.run.currentTime = at;
hold(l.run, at < wait ? wait : 0);
}
const tint = document.createElement('div');                                  // the colours of the mode run on it as they do on the ground
tint.className = 'gr-ton';
let worn = {};                                                                // the colours of the mode that is
const wear = () => { const c = getComputedStyle(byId('blatt')); worn = Object.fromEntries(TONES.map(([k]) => [k, c.getPropertyValue(k)])); for (const k in worn) tint.style.setProperty(k, worn[k]); };      // the pages wear the new ones at once; first all is read, then written: in turns every one would cost the whole page once
document.querySelector('.app-body').append(tint);
const PRESS = 'button, a[href], input, select, textarea, label, summary, [role="button"], [role="switch"], [role="tab"]';
const line = e => faded.find(a => a.playState !== 'finished' && a.effect.target && a.effect.target.contains(e));
function reach(x, y, hit) {
if (!now || !now.h || !(run || faded.some(a => a.playState !== 'finished'))) return null;
const nav = byId('mn'), parts = now.page ? now.all : [nav], own = parts.some(p => p.contains(hit)) && hit.closest(PRESS);
if (!own && !hit.closest('.canvas-area, #blatt-stapel, #home-ask, .gr, #home-dock, .hm-view') && !parts.some(p => p.contains(hit)) && hit !== body && hit !== root) return null;      // a question or a message lies over it
if (hit.closest('[data-row="one"]')) return null;
if (x < now.l || x > now.l + now.w || y < now.b - now.h || y > now.b - (now.hang || 'mnBare' in body.dataset ? 0 : 62)) return null;
let best = null, stays = false;                                            // stays: what was met is on its place already
for (const p of parts) {
const y0 = shift(p);
for (const e of p.querySelectorAll(PRESS)) {
if (e.disabled || e.type === 'range' || !e.checkVisibility({ visibilityProperty: true })) continue;
const r = e.getBoundingClientRect(), l = line(e), t = l ? getComputedStyle(l.effect.target).translate.split(' ').map(parseFloat) : [], dx = t[0] || 0, dy = (t[1] || 0) + y0;
if (x >= r.left - dx && x <= r.right - dx && y >= r.top - dy && y <= r.bottom - dy) { best = e; stays = stays || e === own; }
}
}
return best && !stays && !best.closest('[inert]') ? best : null;
}
let sent = null;                                                             // { e, x, y, up }: a tap that belongs to another control than the one it met
addEventListener('pointerdown', e => { sent = null; const to = e.isPrimary && e.button === 0 && e.target.closest && reach(e.clientX, e.clientY, e.target); if (to) sent = { e: to, x: e.clientX, y: e.clientY }; if (sent) e.stopImmediatePropagation(); }, true);
addEventListener('pointercancel', () => { sent = null; }, true);
addEventListener('pointerup', e => {
if (!sent || sent.up) return;
const { e: to, x, y } = sent;
e.stopImmediatePropagation();
sent.up = performance.now();
if (Math.hypot(e.clientX - x, e.clientY - y) > 12 || !to.isConnected) return;
if (to.matches('input, select, textarea')) to.focus({ preventScroll: true });
to.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, view: window, detail: 1, clientX: x, clientY: y }));
}, true);
for (const t of ['touchstart', 'touchend', 'mousedown', 'mouseup', 'click']) addEventListener(t, e => {
if (!sent || !e.isTrusted || (sent.up && performance.now() - sent.up > 400)) return;
e.stopImmediatePropagation();
if (t !== 'touchstart' && e.cancelable) e.preventDefault();
}, { capture: true, passive: false });
const free = el => { el.style.removeProperty('transform'); el.style.removeProperty('clip-path'); };
W.pull = function (el, y) {
if (!WandMenue.on() || !now) return false;
if (!el) { if (now.pulled) check(); return true; }
if (now.page !== el) return true;
stop();
now.pulled = { el, y };
for (const g of grounds()) for (const [e, t] of shape(g, now.h - y)) e.style.transform = t;
el.style.transform = `translateY(${y}px)`; el.style.clipPath = y > 0 ? cut(y + low(now), now) : '';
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
const LOOK = ['display', 'visibility', 'fill', 'fill-opacity', 'stroke', 'stroke-opacity', 'opacity', 'filter'];
let wall = null, past = null;
const spot = () => { const v = state.view; return [v.pxPerCm, v.zoom, v.panX, v.panY].map(x => Math.round(x * 10)).join(); };
addEventListener('click', e => {
if (!e.target.closest || !e.target.closest('#home-steps button:not([aria-current]), #mn [data-begins]') || !WandMenue.on() || !WandFeel.wanted() || WandHangMode.on()) return;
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
const p = s.getBoundingClientRect(), z = c.getBoundingClientRect(), o = getComputedStyle(c), x = p.left - z.left + (parseFloat(o.left) || 0), y = p.top - z.top + (parseFloat(o.top) || 0);
c.style.left = `${x}px`; c.style.top = `${y}px`;
const end = () => { c.remove(); if (past === c) past = null; };
c.animate([{ opacity: 1 }, { opacity: work ? 1 : 0 }], { duration: 280, easing: 'ease', fill: 'forwards' }).onfinish = end; setTimeout(end, 700);
}
for (const [name, c] of TONES)
try { CSS.registerProperty({ name, syntax: '<color>', inherits: true, initialValue: c }); } catch { /* an older browser: they change at once */ }
root.toggleAttribute('data-weich', WandFeel.wanted());
addEventListener('resize', () => { resized = true; W.soon(); });
const seen = new ResizeObserver(check);                                      // it is told before the picture is drawn: whatever changes the height of a page, the ground is with it
for (const e of [byId('home-dock'), ...PAGES.map(q => document.querySelector(q))]) if (e) seen.observe(e);
W.watch = els => { for (const e of els) if (e) seen.observe(e); };
check();
})();
