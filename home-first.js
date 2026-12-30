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
W.typedHeight = () => sure('height');
const html = () => `<form id="home-first" novalidate>
    <div class="first-sizes">${KEYS.map(k => `<label class="first-field" data-of="${k}"><span>${NAME[k]}<i hidden><b>, angenommen</b><b>, etwa</b></i></span><input type="text" inputmode="${WandUnits.tape() ? 'text' : 'decimal'}" enterkeyhint="done" autocomplete="off" data-figure id="first-${k}">${WandBlatt.handy() ? [-1, 1].map(d => `<button type="button" class="dg-pm" data-first-step="${k} ${d}" aria-label="${NAME[k]}: ${d > 0 ? 'mehr' : 'weniger'}">${WandIcons.svg(d > 0 ? 'plus' : 'minus', 22)}</button>`).join('') : ''}</label>`).join('')}<button type="button" class="first-unit" id="first-unit"></button></div>
    <div class="first-made"><p id="first-material-q">Woraus ist die Wand?</p><div class="first-seg" role="group" aria-labelledby="first-material-q">${WandStuds.MATERIALS.map(([v, t]) => `<button type="button" data-first-material="${v}">${t}</button>`).join('')}</div></div>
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
const u = document.getElementById('first-unit'), inch = WandUnits.isImperial(), made = WandStuds.of();
u.textContent = inch ? 'Zoll' : 'cm';
u.setAttribute('aria-label', inch ? 'Masse in Fuss und Zoll, zu Zentimetern wechseln' : 'Masse in Zentimetern, zu Fuss und Zoll wechseln');
for (const b of form().querySelectorAll('[data-first-material]')) b.setAttribute('aria-pressed', String(!!made && made.material === b.dataset.firstMaterial));
}
function take(out) {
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
W.close = function (keyboard) { if (!W.on) return; take(true); leave(keyboard); };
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
fill();
});
document.addEventListener('focusout', e => { if (W.on && e.target.matches?.('#home-first input')) take(); });
document.addEventListener('focusin', e => { if (W.on && e.target.matches?.('#home-first input')) e.target.select(); });
document.addEventListener('submit', e => {
if (e.target.id !== 'home-first') return;
e.preventDefault();
const key = !!document.activeElement?.matches('#home-first input, .first-go:focus-visible');
if (take()) leave(key); else { const i = form().querySelector('[aria-invalid]') || field('width'); i.focus(); i.select(); }
});
document.addEventListener('click', e => {
if (!W.on || !e.target.closest) return;
if (e.target.closest('#btn-blatt-close')) { e.stopPropagation(); if (W.over()) WandBlatt.back(); else W.close(!e.detail); return; }
const m = e.target.closest('[data-first-material]'), step = e.target.closest('[data-first-step]');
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
} else if (m) {
const now = WandStuds.of();
if (now && now.material === m.dataset.firstMaterial) return;
state.wall.studs = WandStuds.sanitize({ ...(now || {}), material: m.dataset.firstMaterial });
saveToHistory(); WandHome.update(); fill();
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
