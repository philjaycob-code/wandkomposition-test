window.WandMoments = window.WandMoments || {};
(function () {
if (!window.WandHome || !WandHome.on()) return;
const M = WandMoments, F = WandFeel, OUT = 'cubic-bezier(.23, 1, .32, 1)';
const shown = el => el.checkVisibility ? el.checkVisibility() : !!el.getClientRects().length;
M.SWING = { ms: 820, last: 4.2, rest: 2.4, after: 300, step: 80 };      // degrees; ms
const nail = p => (p.f && !p.holes.none && !p.holes.open && p.holes.holes.length === 1 ? { x: p.holes.holes[0].left, y: WandMounting.asMeasured(state).wall.height - p.holes.holes[0].floor } : null);
M.finale = function (root, id) {
if (!F.gliding()) return false;
const all = WandGuide.items().pics.map(p => ({ id: p.id, at: nail(p), el: root.querySelector(`[data-hang-item="${CSS.escape(p.id)}"]`) })).filter(p => p.at && p.el);
const swing = ({ at, el }, deg, delay) => el.animate([0, -1, 0.52, -0.24, 0.09, 0].map((k, i) => ({ transform: `translate(${at.x}px, ${at.y}px) rotate(${k * deg}deg) translate(${-at.x}px, ${-at.y}px)`, offset: [0, 0.16, 0.4, 0.64, 0.84, 1][i], easing: 'cubic-bezier(.37, 0, .63, 1)' })), { duration: M.SWING.ms, delay });
const last = all.find(p => p.id === id), rest = all.filter(p => p !== last).sort((a, b) => a.at.x - b.at.x);
if (last) swing(last, M.SWING.last, 0);
rest.forEach((p, i) => swing(p, M.SWING.rest, (last ? M.SWING.after : 0) + i * M.SWING.step));
return all.length > 0;
};
M.HOLD_MS = 1100;
const project = id => (id ? { name: (WandProjects.getProjectIndex().find(p => p.id === id) || {}).name || state.project.currentProjectName, go: () => WandProjects._pmDeleteNow(id), gone: `.pm-item[data-project-id="${CSS.escape(id)}"], [data-ort-project="${CSS.escape(id)}"]` } : null);
const idea = () => { const id = state.activeVariantId; return id && WandVariants.list(state).length > 1 ? { name: WandHome.ideaName(WandVariants.active(state), WandVariants.list(state).findIndex(v => v.id === id)), go: () => { if (window.WandHome.dotsShut) WandHome.dotsShut(true); deleteVariant(id, true); }, gone: `[data-ort-idea="${CSS.escape(id)}"], [data-idea="${CSS.escape(id)}"]` } : null; };
M.HOLD = [
['.pm-item .btn-danger', b => project(b.closest('.pm-item').dataset.projectId)],
['[data-ort="project-delete"]', () => project(state.project && state.project.currentProjectId)],
['[data-ort="idea-delete"], #hs-idea-delete:not([aria-disabled="true"])', idea],
];
let held = null, deaf = 0;      // deaf: the click that follows a hold is no tap
function begin(b, what, e) {
const veil = document.createElement('span'), css = getComputedStyle(b), hint = b.querySelector(':scope > small[aria-hidden]'), text = hint && hint.textContent;
if (hint) hint.textContent = what.name;                      // "Halten" becomes what goes: the row with its name may be scrolled away
veil.className = 'mo-fill'; veil.setAttribute('aria-hidden', 'true');
veil.append(...[...b.childNodes].map(n => n.cloneNode(true)));
for (const k of ['justifyContent', 'gap', 'padding']) veil.style[k] = css[k];
const air = Math.max(0, 8 - parseFloat(css.paddingLeft));    // a line without a margin of its own: the colour begins 8 px before the word
b.style.setProperty('--mo-air', `${air}px`); veil.style.paddingInline = `${parseFloat(css.paddingLeft) + air}px`;
b.querySelector('.mo-fill')?.remove();
b.append(veil); b.classList.add('is-held');
const run = veil.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: M.HOLD_MS, easing: 'linear', fill: 'both' });
const h = held = { b, what, veil, run, pointer: e.pointerId, since: e.timeStamp, rest() { b.classList.remove('is-held'); if (hint) hint.textContent = text; } };
run.onfinish = () => {
if (held !== h) return;
held = null; deaf = Infinity;
h.rest(); veil.remove();
if (b.isConnected) done(what);
};
}
function stop() {
const h = held;
if (!h) return;
held = null; h.rest();
const { clipPath } = getComputedStyle(h.veil);
h.run.onfinish = null; h.run.cancel();
const a = h.veil.animate([{ clipPath }, { clipPath: 'inset(0 100% 0 0)' }], { duration: 200, easing: OUT, fill: 'both' });
a.onfinish = a.oncancel = () => h.veil.remove();
}
function done(what) {
const el = F.wanted() && [...document.querySelectorAll(what.gone)].find(shown), box = el && el.parentElement, r = el && el.getBoundingClientRect(), ghost = el && el.cloneNode(true);
what.go();
if (window.WandOrt && WandOrt.draw) WandOrt.draw();
if (!ghost || !box.isConnected || document.querySelector(what.gone)) return;
ghost.inert = true; ghost.setAttribute('aria-hidden', 'true');
for (const n of [ghost, ...ghost.querySelectorAll('*')]) for (const k of ['id', 'data-project-id', 'data-ort-project', 'data-ort-idea', 'data-idea', 'data-key']) n.removeAttribute(k);
Object.assign(ghost.style, { position: 'fixed', zIndex: 3, margin: 0, left: 0, top: 0, width: `${r.width}px`, height: `${r.height}px`, boxSizing: 'border-box', pointerEvents: 'none' });
box.append(ghost);
const o = ghost.getBoundingClientRect();                     // a sheet that is moved carries its own zero
ghost.style.left = `${r.left - o.left}px`; ghost.style.top = `${r.top - o.top}px`;
const a = ghost.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: F.reduced() ? 'none' : 'scale(.96)' }], { duration: 200, easing: OUT, fill: 'both' });
a.onfinish = a.oncancel = () => ghost.remove();
}
addEventListener('pointerdown', e => {
if (held) { stop(); return; }                                // a second finger
deaf = 0;
if (!e.isPrimary || e.button || e.ctrlKey || !e.target.closest) return;
for (const [q, of] of M.HOLD) { const b = e.target.closest(q), what = b && !b.disabled && of(b); if (what) { begin(b, what, e); return; } }
}, true);
addEventListener('pointermove', e => {
if (!held || e.pointerId !== held.pointer) return;
const r = held.b.getBoundingClientRect(), air = 12;
if (e.clientX < r.left - air || e.clientX > r.right + air || e.clientY < r.top - air || e.clientY > r.bottom + air) { deaf = Infinity; stop(); }
}, true);
addEventListener('pointerup', e => { if (held) { if (e.timeStamp - held.since > 350) deaf = Infinity; stop(); } if (deaf) setTimeout(() => { deaf = 0; }, 400); }, true);      // held and thought better of it: that was no tap, so nothing is asked
addEventListener('pointercancel', stop, true);
addEventListener('scroll', stop, true);
addEventListener('blur', stop);
document.addEventListener('visibilitychange', stop);
addEventListener('keydown', e => { if (held && e.key === 'Escape') { deaf = Infinity; e.preventDefault(); e.stopImmediatePropagation(); stop(); } }, true);
addEventListener('contextmenu', e => { if (held) e.preventDefault(); }, true);
addEventListener('click', e => { if (deaf && e.detail) { deaf = 0; e.preventDefault(); e.stopImmediatePropagation(); } }, true);      // detail 0: a key or a screen reader
const plan = () => document.getElementById('wall-svg'), signs = id => [...plan().querySelectorAll(`[data-lock-sign-for="${CSS.escape(id)}"]`)];
const SHUT = 'path[d^="M8 10.5V7a4 4 0 0 1 8 0"]';                // the shackle of the sign "lock" (icons.js)
M.locks = function (frames) {
if (!F.wanted()) return () => {};
const was = new Map(frames.map(f => [f.id, f.locked])), left = frames.filter(f => f.locked).flatMap(f => signs(f.id));
return () => {
const calm = F.reduced(), fade = { duration: 160, easing: 'ease' }, shut = frames.length > 0 && frames.every(f => f.locked);
for (const f of frames) if (f.locked && !was.get(f.id)) for (const s of signs(f.id)) {
s.animate([{ opacity: 0 }, { opacity: 1 }], fade);
if (!calm) s.animate([{ scale: 0.9 }, { scale: 1 }], { duration: 200, easing: OUT });
}
if (!shut) for (const s of left) {                             // the sign is gone from the drawing: its picture fades
const g = s.cloneNode(true); g.removeAttribute('data-lock-sign-for'); plan().append(g);
const a = g.animate([{ opacity: 1, scale: 1 }, { opacity: 0, scale: calm ? 1 : 0.9 }], { ...fade, fill: 'both' });
a.onfinish = a.oncancel = () => g.remove();
}
const seen = new Set(), snap = () => { for (const p of document.querySelectorAll(`:is([aria-checked], [aria-pressed]) > svg ${SHUT}`)) {
if (seen.has(p) || !shown(p.closest('svg'))) continue;
seen.add(p);
if (calm) p.closest('svg').animate([{ opacity: 0.35 }, { opacity: 1 }], fade);
else p.animate([{ translate: shut ? '0 -3px' : '0 0' }, { translate: shut ? '0 0' : '0 -3px' }], { duration: 240, easing: 'cubic-bezier(.3, 1.5, .5, 1)' });
} };
snap(); requestAnimationFrame(snap);                           // the small menu at the picture is drawn with the next frame (home-schnell.js)
};
};
M.TUG = 9;                                                          // px
let pull = null;
const parts = id => [...plan().querySelectorAll(['data-frame-id', 'data-lock-sign-for', 'data-warn-sign-for', 'data-hang-no-for'].map(k => `[${k}="${CSS.escape(id)}"]`).join())].concat(state.selectedFrameIds.size === 1 && state.selectedFrameIds.has(id) ? [...plan().querySelectorAll('[data-glow="chosen"]')] : []);
const backs = new Set();
M.tug = function (id, e) {
let from = { x: 0, y: 0 };
const g = plan().querySelector(`[data-frame-id="${CSS.escape(id)}"]`), seen = g && getComputedStyle(g).translate.match(/-?[\d.]+/g);      // caught on its way back: on from there
if (seen) from = { x: +seen[0], y: +(seen[1] || 0) };
for (const a of backs) a.cancel();
pull = { id, x: e.clientX, y: e.clientY, from, at: from, said: false };
if (from.x || from.y) lean(from);
};
function lean(at) { pull.at = at; for (const el of parts(pull.id)) el.style.translate = `${at.x.toFixed(2)}px ${at.y.toFixed(2)}px`; }
function letGo() {
const p = pull;
if (!p) return;
pull = null;
for (const el of parts(p.id)) {
el.style.removeProperty('translate');
if (!(p.at.x || p.at.y)) continue;
const a = el.animate([{ translate: `${p.at.x}px ${p.at.y}px` }, { translate: '0 0' }], { duration: 260, easing: OUT });
backs.add(a); a.onfinish = a.oncancel = () => backs.delete(a);
}
}
document.addEventListener('mousemove', e => {
if (!pull) return;
const dx = e.clientX - pull.x, dy = e.clientY - pull.y, l = Math.hypot(dx, dy), give = F.gliding() && l ? M.TUG * (1 - Math.exp(-l / 40)) / l : 0;
let x = pull.from.x + dx * give, y = pull.from.y + dy * give;
const far = Math.hypot(x, y) / M.TUG;
if (far > 1) { x /= far; y /= far; }
if (x !== pull.at.x || y !== pull.at.y) lean({ x, y });
if (l > 8 && !pull.said && F.wanted()) {
pull.said = true;
for (const s of signs(pull.id)) s.animate(F.reduced() ? [{ opacity: 1 }, { opacity: 0.35 }, { opacity: 1 }] : [{ scale: 1 }, { scale: 1.28 }, { scale: 1 }], { duration: 260, easing: OUT });
}
});
document.addEventListener('mouseup', letGo);
addEventListener('blur', letGo);
addEventListener('keydown', e => { if (e.key === 'Escape') letGo(); }, true);
M.STAR = { ms: 220, step: 35 };
M.stars = function (was, now) {
if (!F.wanted()) return;
for (const box of document.querySelectorAll('.image-asset-stars')) {
const card = box.closest('[data-asset-id]'), id = card ? card.dataset.assetId : box.closest('.wand-quicklook, #wand-quicklook, [class*="quicklook"]') ? WandImagePool._quickLookAssetId : null;
if (!id || !was.has(id) || was.get(id) === now || !shown(box)) continue;
const old = was.get(id), all = [...box.querySelectorAll('.image-asset-star')], full = getComputedStyle(all[now > old ? now - 1 : 0]).color;
all.forEach((s, i) => {
const on = i >= old && i < now, off = i >= now && i < old, path = s.querySelector('path');
if (!(on || off) || !path) return;
const calm = F.reduced(), delay = on && !calm ? (i - old) * M.STAR.step : 0;      // back to fewer: all at once, as in the draft
path.animate([{ fill: full, fillOpacity: on ? 0 : 1 }, { fill: full, fillOpacity: on ? 1 : 0 }], { duration: 120, delay, easing: 'ease', fill: 'backwards' });
if (on && !calm) s.querySelector('svg').animate([{ scale: 0.82 }, { scale: 1.1, offset: 0.55 }, { scale: 1 }], { duration: M.STAR.ms, delay, easing: 'ease-out', fill: 'backwards' });
});
}
};
})();
