window.WandWallPhoto = (function () {
const STEPS = [1280, 1920, 2560, 3200];      // px of the longer edge; few sizes, so one copy also fits the next frame
const WORTH = 1.3;                            // the original must be at least this much longer, else it stays
const WAIT = 500, SOON = 120;                 // ms of quiet before the next one; for one that is seen soft now
const AS = { 'image/jpeg': 'image/jpeg', 'image/heic': 'image/jpeg', 'image/heif': 'image/jpeg', 'image/png': 'image/png', 'image/webp': 'image/png', 'image/avif': 'image/png' };
const all = new Map();
const line = [], old = [];                    // photos to look at; copies that were replaced and may still be on the wall
let timer = 0, busy = false, due = 0;
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('picture')); i.src = src; });
const quiet = () => document.visibilityState !== 'hidden' && !state.drag && !state.zoneDrag && !(window.WandFull && (WandFull._down || WandFull._out)) && !(window.WandGlow && WandGlow.moving());
const long = (p, w, h) => Math.max(p.w, p.h) * Math.max(w / p.w, h / p.h);
const same = (a, b) => Math.abs(a / b - 1) < 1e-4;
const pick = (p, n) => { const e = STEPS.find(s => s >= n - 1) || STEPS[STEPS.length - 1]; return e * WORTH <= Math.max(p.w, p.h) ? e : 0; };
function next() {
clearTimeout(timer);
if (line.length) timer = setTimeout(async () => {
if (busy || !quiet()) { next(); return; }
busy = true;
const [original, p] = line.shift();
p.queued = false;
try { if (all.get(original) === p) await look(original, p); } catch (e) { p.whole = true; }      // cannot be read or drawn: the original
busy = false;
next();
}, line[0][1].soft ? SOON : WAIT);
}
function queue(original, p, soft) {
if (soft && !p.soft && p.queued) { p.queued = false; line.splice(line.findIndex(([, q]) => q === p), 1); }
if (p.queued) return;
p.queued = true; p.soft = !!soft;
line[soft ? 'unshift' : 'push']([original, p]); next();
}
const hanging = () => [...document.querySelectorAll('#wall-svg image')].map(e => ({ e, href: e.getAttribute('href') }));
function needed(original, p) {
const a = document.getElementById('svg-wrapper').getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
return Math.max(0, ...hanging().filter(q => q.href === original || (p.url && q.href === p.url)).map(q => q.e.getBoundingClientRect())
.filter(r => r.width && r.right > a.left && r.left < a.right && r.bottom > a.top && r.top < a.bottom).map(r => long(p, r.width, r.height) * dpr));
}
function inFocus() {
const t = window.WandFocus && WandFocus.on && WandFocus.thing(), v = t && WandFocus.view(t.box);
return !!v && same(v.pxPerCm * v.zoom, scale(1));
}
async function look(original, p) {
let img = null;
if (!p.w) {
img = await load(original);
p.w = img.naturalWidth; p.h = img.naturalHeight;
p.base = Math.max(...p.boxes.map(b => long(p, ...b))); p.boxes = null;
if (all.get(original) !== p) return;
}
const base = pick(p, p.base);
if (!base) {                                                   // a copy that has become too small goes, the original stays
p.whole = true;
if (p.url) { old.push(p.url); p.url = p.img = null; redraw(); }
return;
}
const at = scale(1), need = needed(original, p), edge = p.stuck ? p.edge : Math.max(base, (need <= STEPS[STEPS.length - 1] && inFocus() && pick(p, need)) || 0);
if (edge > (p.edge || 0)) {
const had = p.edge;
await make(original, p, edge, img || await load(original));
if (all.get(original) !== p || p.whole) return;
if (had && had !== p.edge) redraw();
}
if (need <= p.edge + 1) return;
const full = await load(original);
await full.decode().catch(() => {});                           // unpacked before the wall asks
if (all.get(original) !== p) return;
p.full = full; p.at = at; redraw();
}
async function make(original, p, edge, img) {
await img.decode();
const c = document.createElement('canvas'), k = edge / Math.max(p.w, p.h), type = AS[WandLocalImages.typeOf(original)];
c.width = Math.round(p.w * k); c.height = Math.round(p.h * k);
const g = c.getContext('2d');
g.imageSmoothingQuality = 'high';
g.drawImage(img, 0, 0, c.width, c.height);
const blob = await new Promise(ok => c.toBlob(ok, type, 0.92));
c.width = c.height = 0;                                        // Safari keeps the memory of a canvas for a while otherwise
const url = blob && URL.createObjectURL(blob);
let small = null;
try { if (url) { small = await load(url); await small.decode(); } } catch (e) { small = null; }      // unpacked before the wall asks: it is there at once
if (!small || all.get(original) !== p) {
if (url) URL.revokeObjectURL(url);
if (p.url) p.stuck = true; else p.whole = true;      // the smaller one it has is still good
return;
}
if (p.url) old.push(p.url);
p.edge = edge; p.img = small; p.url = url;                     // `img` keeps it loaded for every drawing
tidy(original);
}
function tidy(now) {
const made = [...all].filter(([, p]) => p.url);
if (made.length <= api.KEEP) return;
const seen = new Set(hanging().map(q => q.href));
made.filter(([original, p]) => original !== now && !seen.has(p.url) && !seen.has(original)).slice(0, made.length - api.KEEP).forEach(([original]) => forget(original));
}
function redraw() {
clearTimeout(due);
due = setTimeout(() => {
if (!quiet()) { redraw(); return; }
render();
old.splice(0).forEach(u => URL.revokeObjectURL(u));          // nothing on the wall shows them any more
}, 60);
}
function url(original, w, h) {
if (!original || !(window.WandHome && WandHome.on()) || !AS[WandLocalImages.typeOf(original)] || !(w > 0 && h > 0)) return original;
const wall = document.getElementById('svg-wrapper'), W = wall.clientWidth, H = wall.clientHeight, dpr = window.devicePixelRatio || 1, k = scale(1);
let p = all.get(original);
if (p && p.whole) return original;
if (!W || !H) return (p && p.url) || original;                 // the wall is not on screen: nothing to go by
if (!p) all.set(original, p = { boxes: [], base: 0 });
if (p.full && !same(p.at, k)) p.full = null;                   // the wall is at another size: the copy again, until it rests
const whole = Math.min(W / state.wall.width, H / state.wall.height), s = Math.max(Math.min((W - 150) * k / w, (H - 60) * k / h, whole * 8), whole) * dpr / k, box = [w * s, h * s];
if (p.w) p.base = Math.max(p.base, long(p, ...box));
else if (!p.boxes.some(b => b[0] >= box[0] - 0.5 && b[1] >= box[1] - 0.5)) p.boxes.push(box);
if (!p.url) { queue(original, p); return original; }
const soft = long(p, w, h) * dpr > p.edge + 1;
if (soft && p.full) return original;
if (soft) queue(original, p, true);
else if (!p.stuck && p.base > p.edge + 1 && pick(p, p.base) !== p.edge) queue(original, p);
return p.url;
}
function forget(original) {
const p = all.get(original);
if (!p) return;
all.delete(original);
if (p.url) URL.revokeObjectURL(p.url);
}
const api = { KEEP: 40, url, forget };
return api;
})();
