window.WandFirst = window.WandFirst || {};
WandFirst.KEY = 'wandkomposition.ui.firstStart';
WandFirst.on = WandFirst.waits = WandFirst.again = false;
WandFirst.due = function () {
if (!(window.WandHome && WandHome.on())) return false;
const q = new URLSearchParams(location.search);
if (q.has('test') && !q.has('first')) return false;
let seen = null;
try { seen = localStorage.getItem(WandFirst.KEY); } catch { /* private mode: ask, as a first start */ }
const saved = window.WandProjects && WandProjects.getProjectIndex ? WandProjects.getProjectIndex().length : 0;
return !seen && !saved;
};
(function () {
if (!window.WandHome || !WandHome.on()) return;
const W = WandFirst, form = () => document.getElementById('home-first'), field = k => document.getElementById(`first-${k}`), KEYS = ['width', 'height'];
const NAME = { width: 'Breite', height: 'Höhe' };
let typed = {}, tall = null;                 // typed: in the field, not counted yet. tall: the height somebody typed in this visit
const sure = k => (k === 'width' ? WandReady.widthSure(state) : tall !== null && Math.abs(tall - state.wall.height) < 0.01);
W.typedHeight = () => sure('height') || !!(real && real.height !== state.wall.height);
const html = () => `<form id="home-first" novalidate>
    <div class="first-sizes">${KEYS.map(k => `<label class="first-field" data-of="${k}"><span>${NAME[k]}<i hidden><b>, angenommen</b><b>, etwa</b></i></span><input type="text" inputmode="${WandUnits.tape() ? 'text' : 'decimal'}" enterkeyhint="done" autocomplete="off" data-figure id="first-${k}">${WandBlatt.handy() ? [-1, 1].map(d => `<button type="button" class="dg-pm" data-first-step="${k} ${d}" aria-label="${NAME[k]}: ${d > 0 ? 'mehr' : 'weniger'}">${WandIcons.svg(d > 0 ? 'plus' : 'minus', 22)}</button>`).join('') : ''}</label>`).join('')}<button type="button" class="first-unit" id="first-unit"></button></div>
    ${KEYS.every(sure) ? '' : '<button type="button" class="first-later" id="first-later">Später eingeben</button>'}
    <div class="first-acts">${WandRoomUI.sheet() ? `<button type="button" class="first-room" id="first-room"${WandPlan.isFree() ? ' aria-label="Ganzer Raum, mit Pass"' : ''}>${WandPlan.isFree() ? WandIcons.svg('lock', 14) : ''}<span>Ganzer Raum</span></button>` : ''}<button type="submit" class="btn btn-primary first-go">Weiter</button></div>
  </form>`;
function fill() {
if (!form()) return;
for (const k of KEYS) {
const i = field(k), box = i.closest('.first-field'), known = !!typed[k] || sure(k), unit = WandUnits.isImperial() ? 'Fuss und Zoll' : 'Zentimetern';
if (!typed[k] && !i.hasAttribute('aria-invalid')) { const v = WandUnits.formatInputValue(state.wall[k]); if (i.value !== v) i.value = v; }
box.toggleAttribute('data-assumed', !known);
box.toggleAttribute('data-tape', WandUnits.tape());
box.querySelector('i').hidden = known;
i.setAttribute('aria-label', `${NAME[k]}${known ? '' : ', angenommen,'} in ${unit}`);
}
const u = document.getElementById('first-unit'), inch = WandUnits.isImperial();
u.textContent = inch ? 'Zoll' : 'cm';
u.setAttribute('aria-label', inch ? 'Masse in Fuss und Zoll, zu Zentimetern wechseln' : 'Masse in Zentimetern, zu Fuss und Zoll wechseln');
}
let real = null;                             // the wall's own { width, height, widthConfirmed } while another size is seen
const unseen = () => { if (real) { Object.assign(state.wall, real); if (real.widthConfirmed === undefined) delete state.wall.widthConfirmed; real = null; } };
function show() {
const own = real || { width: state.wall.width, height: state.wall.height, widthConfirmed: state.wall.widthConfirmed }, was = document.querySelector('#wall-svg .wall-board')?.getBoundingClientRect(), now = { ...own };
for (const k of KEYS) { const v = typed[k] && field(k).value.trim() !== '' ? WandUnits.getInputValueOr(field(k), NaN) : NaN; if (Number.isFinite(v) && v >= WALL_SIZE_CM[k][0] && v <= WALL_SIZE_CM[k][1] && fits(k, v, own[k])) now[k] = v; }
unseen();
if (now.width !== own.width || now.height !== own.height) { real = own; Object.assign(state.wall, now, now.width !== own.width ? { widthConfirmed: now.width } : {}); }
if (state.wall.width !== show.at?.[0] || state.wall.height !== show.at?.[1]) { fitView(); glide(was); }
show.at = [state.wall.width, state.wall.height];
}
const fits = (k, v, own) => !WandPlan.isFree() || v <= Math.max(WandPlan.FREE[k === 'width' ? 'wallWidthCm' : 'wallHeightCm'], own);
function glide(from) {
const svg = document.getElementById('wall-svg'), to = svg.querySelector('.wall-board')?.getBoundingClientRect();
if (!from || !to || !to.width || !from.width || !WandFeel.gliding()) return;
const opts = { duration: WandFeel.ms('glide'), easing: 'cubic-bezier(.2, 0, 0, 1)' }, o = svg.getBoundingClientRect();
for (const e of svg.querySelectorAll('.wall-board, .wall-shade, .rp-squares')) {
e.style.transformBox = 'view-box'; e.style.transformOrigin = '0 0';
const x = to.left - o.left, y = to.top - o.top, sx = from.width / to.width, sy = from.height / to.height;
e.animate([{ transform: `translate(${from.left - o.left - x * sx}px, ${from.top - o.top - y * sy}px) scale(${sx}, ${sy})` }, { transform: 'none' }], opts);
}
for (const e of svg.querySelectorAll('.wall-size')) e.animate([{ opacity: 0 }, { opacity: 0, offset: 0.4 }, { opacity: 1 }], opts);
}
const write = WandProjects.serializeCurrentProject;
WandProjects.serializeCurrentProject = function () {
const seen = real && { width: state.wall.width, height: state.wall.height, widthConfirmed: state.wall.widthConfirmed }, own = real;
unseen();
try { return write.apply(this, arguments); } finally { if (seen) { Object.assign(state.wall, seen); real = own; } }
};
function take(out) {
const looked = !!real;
unseen(); show.at = null;
const done = count(out);
if (looked && !real) { const b = document.querySelector('#wall-svg .wall-board'); if (b && Math.abs(b.getAttribute('width') / b.getAttribute('height') - state.wall.width / state.wall.height) > 0.001) fitView(); }      // it did not count: the wall is seen as it was
return done;
}
function count(out) {
if (!form() || !KEYS.some(k => typed[k])) return true;
const v = Object.fromEntries(KEYS.map(k => [k, !typed[k] ? state.wall[k] : field(k).value.trim() === '' ? NaN : WandUnits.getInputValueOr(field(k), state.wall[k])]));
const bad = wallSizeProblem(v.width, v.height);
if (bad) {
if (out) { showRuleToast(`${bad.text} Die Wand bleibt, wie sie war.`); typed = {}; return true; }
WandHome.fieldError(field(bad.field), bad.text, '.first-sizes');
return false;
}
const was = typed;
typed = {};
if (!setWallSize(v.width, v.height, !!was.width || v.width !== state.wall.width)) { if (!out) typed = was; fill(); return !!out; }      // larger than Gratis allows: its sheet says so, the figure stays to be corrected
if (was.height) tall = v.height;
fill();
return true;
}
function over() {
W.on = false;
delete document.body.dataset.first;
try { localStorage.setItem(W.KEY, '1'); } catch { /* private mode */ }
}
function leave(keyboard) {
if (!W.on) return;
over();
WandHome.act('start');                     // the room closes, nothing lies over the wall
WandBoden.update();
const to = keyboard && document.querySelector('#blatt-stapel .bo-start');
if (to) to.focus({ preventScroll: true });
}
W.close = function (keyboard) { if (!W.on) return; take(true); softly(() => leave(keyboard)); };
function softly(act) {
if (!document.startViewTransition || !WandFeel.gliding() || document.hidden) { act(); return; }
const t = document.startViewTransition(act), stop = () => t.skipTransition();
t.ready.catch(() => {});
addEventListener('pointerdown', stop, { capture: true, once: true });
t.finished.finally(() => removeEventListener('pointerdown', stop, true));
}
W.over = () => W.on && !!document.getElementById('ort-pass')?.checkVisibility();
W.open = function () {
W.waits = false;
if (W.on) return;
if (WandHangMode.on()) return;
typed = {};
document.body.dataset.first = '';
W.on = W.again = true;
if (!WandBlatt.page('messen', 'Wie gross ist deine Wand?', () => { fill(); queueMicrotask(fill); return html(); })) { over(); return; }
fill();
};
document.addEventListener('input', e => {
const k = W.on && e.target.closest('#home-first') && KEYS.find(q => e.target.id === `first-${q}`);
if (!k) return;
typed[k] = true;
WandHome.fieldError(e.target, '', '.first-sizes');
show(); fill();
});
document.addEventListener('focusout', e => { if (W.on && e.target.matches?.('#home-first input')) take(); });
document.addEventListener('focusin', e => { if (W.on && e.target.matches?.('#home-first input')) e.target.select(); });
document.addEventListener('submit', e => {
if (e.target.id !== 'home-first') return;
e.preventDefault();
const key = !!document.activeElement?.matches('#home-first input, .first-go:focus-visible');
if (take()) softly(() => leave(key)); else { const i = form().querySelector('[aria-invalid]') || field('width'); i.focus(); i.select(); }
});
document.addEventListener('click', e => {
if (!W.on || !e.target.closest) return;
if (e.target.closest('#btn-blatt-close')) { e.stopPropagation(); if (W.over()) WandBlatt.back(); else W.close(!e.detail); return; }
if (e.target.closest('#first-later')) { W.close(!e.detail); return; }
const step = e.target.closest('[data-first-step]');
if (step) {                                                      // phone and tablet: one centimetre or one inch, as at every other figure
e.preventDefault();
if (!take()) return;
const [k, d] = step.dataset.firstStep.split(' ');
field(k).value = WandUnits.formatInputValue(state.wall[k] + d * (WandUnits.isImperial() ? 2.54 : 1));
typed[k] = true; take();
return;
}
if (e.target.closest('#first-room')) {
if (!WandPlan.allow('walls')) return;                          // the page with the Pass lies over this one; what is typed stays
if (!take()) { const i = form().querySelector('[aria-invalid]') || field('width'); i.focus(); i.select(); return; }
over(); WandBlatt.PAGES['messen/waende'](); WandBoden.update();
} else if (e.target.closest('#first-unit') && take()) {
handleUnitSystemChange(WandUnits.isImperial() ? 'metric' : 'imperial'); WandUnits.updateAllLabels(); WandHome.update(); fill();
document.getElementById('first-unit').focus({ preventScroll: true });
}
}, true);
addEventListener('keydown', e => {
if (e.key !== 'Escape' || !W.on || WandDialogs.top() || document.getElementById('wand-ask') || !document.getElementById('blatt').checkVisibility()) return;
e.preventDefault(); e.stopImmediatePropagation();
if (W.over()) WandBlatt.back(); else W.close(true);
}, true);
document.addEventListener('blatt', () => queueMicrotask(() => {
if (!W.on) return;
const seen = !!form()?.checkVisibility(), pass = W.over();
if (seen) document.body.dataset.first = ''; else if (pass) document.body.dataset.first = 'pass';
if (seen || pass) return;
take(true);
if (WandRoomPage.on && !WandBlatt.level()) leave(); else over();
WandBoden.update();
}));
W.waits = W.due();
if (W.waits) document.addEventListener('DOMContentLoaded', () => W.open());      // the sheet, the floor and the dialogs come after this file
})();
