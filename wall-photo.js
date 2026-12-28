window.WandWallPhoto = (function () {
const STEPS = [1280, 1600, 1920, 2240, 2560, 3200];      // px of the longer edge; few sizes, so one copy also fits the next frame, but near each other: Safari unpacks the whole copy in the first frame of a glide
const WORTH = 1.3;                            // the original must be at least this much longer, else it stays
const WAIT = 400, NEXT = 60, SOON = 120;      // ms before the first of a line; between two; before one that is seen soft now
const STILL = 400;                            // ms since the last press, key or wheel
const AGAIN = [2000, 8000, 30000, 120000];    // ms until another try after the first, second … failure; the first three come by themselves, then a drawing asks
const LIGHT = STEPS[0] * WORTH;               // px: an original up to here is unpacked quickly
const SMALL = 480;                            // px of the longer edge of what glides past (`pass`)
const AS = { 'image/jpeg': 'image/jpeg', 'image/heic': 'image/jpeg', 'image/heif': 'image/jpeg', 'image/png': 'image/png', 'image/webp': 'image/png', 'image/avif': 'image/png' };
const all = new Map();
const line = [], old = [];                    // photos to look at; copies that were replaced and may still be on the wall
let timer = 0, busy = false, due = 0, wait = WAIT, touched = -1e9;
for (const t of ['pointerdown', 'pointerup', 'keydown', 'wheel']) addEventListener(t, () => { touched = performance.now(); }, { capture: true, passive: true });
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('picture')); i.src = src; });
const quiet = () => performance.now() - touched > STILL && document.visibilityState !== 'hidden' && !state.drag && !state.zoneDrag && !(window.WandFull && (WandFull._down || WandFull._out)) && !(window.WandGlow && WandGlow.moving());
const long = (p, w, h) => Math.max(p.w, p.h) * Math.max(w / p.w, h / p.h);
const same = (a, b) => Math.abs(a / b - 1) < 1e-4;
const pick = (p, n) => { const e = STEPS.find(s => s >= n - 1) || STEPS[STEPS.length - 1]; return e * WORTH <= Math.max(p.w, p.h) ? e : 0; };
function first() {
const a = document.getElementById('svg-wrapper').getBoundingClientRect(), chosen = new Set(), seen = new Set();
for (const { e, href } of hanging()) {
const g = e.closest('[data-frame-id]'), r = e.getBoundingClientRect();
if (g && state.selectedFrameIds.has(g.dataset.frameId)) chosen.add(href);
if (r.width && r.right > a.left && r.left < a.right && r.bottom > a.top && r.top < a.bottom) seen.add(href);
}
const rank = ([original, p]) => (p.soft ? 3 : chosen.has(original) ? 2 : seen.has(original) ? 1 : 0), best = Math.max(...line.map(rank));
return line.splice(line.findIndex(q => rank(q) === best), 1)[0];
}
function next() {
clearTimeout(timer);
if (line.length) timer = setTimeout(async () => {
if (busy || !quiet()) { wait = SOON; next(); return; }
busy = true;
const [original, p] = first();
p.queued = false;
try { if (all.get(original) === p) await look(original, p); } catch (e) { failed(original, p); }
busy = false; wait = NEXT;
next();
}, line.some(([, p]) => p.soft) ? Math.min(SOON, wait) : wait);
else wait = WAIT;
}
function failed(original, p) {
if (all.get(original) !== p) return;
p.fails = (p.fails || 0) + 1;
const ms = AGAIN[Math.min(p.fails, AGAIN.length) - 1];
p.again = performance.now() + ms;
if (p.fails < AGAIN.length) setTimeout(() => { if (all.get(original) === p) queue(original, p); }, ms);
came(original, p);
if (p.url) redraw();                                            // a copy too small for what is seen now: the original instead
}
const barred = p => performance.now() < (p.again || 0);
function queue(original, p, soft) {
if (p.queued) { if (soft && !p.soft) { p.soft = true; next(); } return; }
p.queued = true; p.soft = !!soft;
line.push([original, p]); next();
}
const lates = new Map();                      // small picture → original of the photos that are `late`
const hanging = () => [...document.querySelectorAll('#wall-svg image')].map(e => { const href = e.getAttribute('href'); return { e, href: lates.get(href) || href }; });
function came(original, p) {
if (!p.late) return;
const was = p.late; p.late = null; lates.delete(was);
for (const e of document.querySelectorAll('#wall-svg image')) if (e.getAttribute('href') === was) e.setAttribute('href', p.url || original);
}
function needed(original, p) {
const a = document.getElementById('svg-wrapper').getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
return Math.max(0, ...hanging().filter(q => q.href === original || (p.url && (q.href === p.url || q.href === p.small))).map(q => q.e.getBoundingClientRect())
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
p.whole = true; came(original, p);
if (p.url) { old.push(p.url); p.url = p.img = null; redraw(); }
if (!p.small && Math.max(p.w, p.h) > LIGHT) {                 // it is passed in a glide as well
const from = img || await load(original);
await free(from);
if (all.get(original) !== p) return;
const wide = await colours(original), mini = shrink(from, p.w, p.h, AS[WandLocalImages.typeOf(original)], wide);
if (all.get(original) !== p) { URL.revokeObjectURL(mini); return; }
p.small = mini; p.hold = held(mini);
tidy(original);
}
return;
}
const at = scale(1), need = needed(original, p), edge = Math.max(base, (need <= STEPS[STEPS.length - 1] && inFocus() && pick(p, need)) || 0);
if (edge > (p.edge || 0)) {
const had = p.edge;
await make(original, p, edge, img || await load(original));
if (all.get(original) !== p) return;
came(original, p);
if (had && had !== p.edge) redraw();
}
if (need <= p.edge + 1) return;
const full = await load(original);
await full.decode().catch(() => {});                           // unpacked before the wall asks
if (all.get(original) !== p) return;
p.full = full; p.at = at; redraw();
}
async function free(img) { await img.decode(); while (!quiet()) await new Promise(ok => setTimeout(ok, SOON)); }
const colours = async original => (await WandLocalImages.isWide(original).catch(() => false) ? { colorSpace: 'display-p3' } : undefined);
function shrink(from, w, h, type, wide) {
const m = document.createElement('canvas'), q = SMALL / Math.max(w, h);
m.width = Math.max(1, Math.round(w * q)); m.height = Math.max(1, Math.round(h * q));
const g = m.getContext('2d', wide); g.imageSmoothingQuality = 'high'; g.drawImage(from, 0, 0, m.width, m.height);
const mini = URL.createObjectURL(WandLocalImages.dataUrlToBlob(m.toDataURL(type, 0.9)));
m.width = m.height = 0;                                        // Safari keeps the memory of a canvas for a while otherwise
return mini;
}
async function make(original, p, edge, img) {
await free(img);
if (all.get(original) !== p) return;
const c = document.createElement('canvas'), k = edge / Math.max(p.w, p.h), type = AS[WandLocalImages.typeOf(original)];
c.width = Math.round(p.w * k); c.height = Math.round(p.h * k);
const wide = await colours(original), g = c.getContext('2d', wide);
g.imageSmoothingQuality = 'high';
g.drawImage(img, 0, 0, c.width, c.height);
const blob = await new Promise(ok => c.toBlob(ok, type, 0.92));
const mini = shrink(c, c.width, c.height, type, wide);
c.width = c.height = 0;
const url = blob && URL.createObjectURL(blob), drop = () => { for (const u of [url, mini]) if (u) URL.revokeObjectURL(u); };
let small = null;
try { if (!url) throw new Error('copy'); small = await load(url); await small.decode(); } catch (e) { drop(); throw e; }      // unpacked before the wall asks: it is there at once
if (all.get(original) !== p) { drop(); return; }
for (const u of [p.url, p.small]) if (u) old.push(u);
p.small = mini; p.hold = held(mini);
p.edge = edge; p.img = small; p.url = url; p.fails = p.again = 0;      // `img` keeps it loaded for every drawing
tidy(original);
}
function tidy(now) {
const made = [...all].filter(([, p]) => p.url || p.small);
if (made.length <= api.KEEP) return;
const seen = new Set(hanging().map(q => q.href));
made.filter(([original, p]) => original !== now && !seen.has(p.url) && !seen.has(p.small) && !seen.has(original)).slice(0, made.length - api.KEEP).forEach(([original]) => forget(original));
}
function redraw() {
clearTimeout(due);
due = setTimeout(() => {
if (!quiet()) { redraw(); return; }
render();
old.splice(0).forEach(u => URL.revokeObjectURL(u));          // nothing on the wall shows them any more
}, 60);
}
function url(original, w, h, frame) {
if (!original || !(window.WandHome && WandHome.on()) || !AS[WandLocalImages.typeOf(original)] || !(w > 0 && h > 0)) return original;
const wall = document.getElementById('svg-wrapper'), W = wall.clientWidth, H = wall.clientHeight, dpr = window.devicePixelRatio || 1, k = scale(1);
let p = all.get(original);
if (p && p.whole) return original;
if (!W || !H) return (p && p.url) || original;                 // the wall is not on screen: nothing to go by
if (!p) {
const q = p = { boxes: [], base: 0, solid: AS[WandLocalImages.typeOf(original)] === 'image/jpeg' };
all.set(original, q);
if (!q.solid) WandLocalImages.isSolid(original).then(yes => { q.solid = yes; }, () => {});
}
if (p.full && !same(p.at, k)) p.full = null;                   // the wall is at another size: the copy again, until it rests
if (!p.thumb && !p.url && frame && (p.thumb = preview(frame))) p.hold = held(p.thumb);
const whole = Math.min(W / state.wall.width, H / state.wall.height), s = Math.max(Math.min((W - 150) * k / w, (H - 60) * k / h, whole * 8), whole) * dpr / k, box = [w * s, h * s];
if (p.w) p.base = Math.max(p.base, long(p, ...box));
else if (!p.boxes.some(b => b[0] >= box[0] - 0.5 && b[1] >= box[1] - 0.5)) p.boxes.push(box);
if (!p.url) { if (!barred(p)) queue(original, p); return p.late || original; }
const soft = long(p, w, h) * dpr > p.edge + 1;
if (soft && (p.full || barred(p))) return original;
if (soft) queue(original, p, true);
else if (!barred(p) && p.base > p.edge + 1 && pick(p, p.base) !== p.edge) queue(original, p);
return p.url;
}
const held = src => { const i = new Image(); i.src = src; return i; };
function preview(f) {
const a = f.imageAssetId && window.WandImagePool && WandImagePool.getAsset(f.imageAssetId);
return (a && a.thumbnailDataUrl) || f.thumbnailDataUrl || null;
}
const CLEAR = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
function pass(from) {
const svg = document.getElementById('wall-svg');
if (!from) { for (const e of svg.querySelectorAll('image[data-own]')) { e.setAttribute('href', e.dataset.own); delete e.dataset.own; } for (const g of svg.querySelectorAll('[data-passing]')) delete g.dataset.passing; return; }
const w = document.getElementById('svg-wrapper'), W = w.clientWidth, H = w.clientHeight, dpr = window.devicePixelRatio || 1, n = (e, k) => +e.getAttribute(k), copies = new Map([...all.values()].filter(p => p.url).map(p => [p.url, p]));
const gone = (x, y, wide, high) => x >= W || y >= H || x + wide <= 0 || y + high <= 0, k = 1 + (from.s || 0), near = k > 0.7;
const begins = (x, y, wide, high) => !gone((from.x || 0) + k * x, (from.y || 0) + k * y, k * wide, k * high);      // in sight at the first frame
for (const f of state.frames) {
const at = toSvg(f.x, f.y), air = 24, box = [at.x - air, at.y - air, scale(f.width) + 2 * air, scale(f.height) + 2 * air];      // px its shadow reaches
if (gone(...box) && !(near && begins(...box))) svg.querySelector(`[data-frame-id="${CSS.escape(f.id)}"]`)?.setAttribute('data-passing', '');
}
if (!near && (scale(state.wall.width) > W * 1.2 || scale(state.wall.height) > H * 1.2)) svg.querySelector('.wall-board')?.setAttribute('data-passing', '');
for (const { e, href } of hanging()) {
const p = all.get(href) || copies.get(href);
if (!p || (p.w && Math.max(p.w, p.h) <= LIGHT)) continue;
const m = e.getCTM(), box = [n(e, 'x') * m.a + m.e, n(e, 'y') * m.d + m.f, n(e, 'width') * m.a, n(e, 'height') * m.d];      // in px of the drawing: where it is when the wall stands
const px = (p.w ? long(p, box[2], box[3]) : Math.max(box[2], box[3])) * dpr, first = begins(...box);
if (first && px * k > SMALL + 1) continue;                    // large on the screen now
const enough = p.small && p.edge > STEPS[0] && px <= SMALL + 1;
const away = gone(...box), late = k > 1.05 && !away && !p.url;
if (!enough && !away && !late) continue;
const light = p.small || (p.solid && p.thumb) || (first || late ? '' : CLEAR);
if (!light) continue;
if (late && !p.whole && !barred(p)) { p.late = light; lates.set(light, href); queue(href, p, true); e.setAttribute('href', light); continue; }
if (!enough) e.dataset.own = href;
e.setAttribute('href', light);
}
}
function forget(original) {
const p = all.get(original);
if (!p) return;
all.delete(original); lates.delete(p.late);
for (const u of [p.url, p.small]) if (u) URL.revokeObjectURL(u);
}
const api = { KEEP: 40, url, forget, pass };
return api;
})();
