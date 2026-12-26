window.WandDialogs = window.WandDialogs || {};
WandDialogs.REGISTRY = {
'export-modal-overlay':    { close: 'btn-export-close' },
'export-calib-overlay':    { close: 'btn-calib-close' },
'print-overlay':           { close: 'btn-print-close' },
'project-manager-overlay': { close: 'btn-pm-close' },
'ikea-catalog-overlay':    { close: 'btn-ikea-close' },
'furniture-overlay':       { close: 'btn-furniture-close' },
'templates-overlay':       { close: 'btn-templates-close' },
'motifs-overlay':          { close: 'btn-motifs-close' },
'pass-overlay':            { close: 'btn-pass-close' },
'room-overlay':            { close: 'btn-room-close' },
'stairs-overlay':          { close: 'btn-stairs-close' },
'shape-overlay':           { close: 'btn-shape-close' },
'conflict-overlay':        { close: 'btn-conflict-later', ownEscape: true },
'variant-compare-overlay': { close: 'btn-variant-compare-close', ownEscape: true },
};
WandDialogs._openers = new Map();   // overlay → element focused before it opened
WandDialogs._stubbed = () => typeof window.confirm === 'function' && !/\[native code\]/.test(Function.prototype.toString.call(window.confirm));
WandDialogs.CALM_MS = 600;
WandDialogs._press = { down: 0, up: 0 };
addEventListener('pointerdown', () => { WandDialogs._press = { down: performance.now(), up: 0 }; }, true);
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, () => { WandDialogs._press.up = performance.now(); }, true);
WandDialogs.ask = function (text, opts, done) {
if (WandDialogs._stubbed()) { done(window.confirm(text) ? opts.buttons[0].id : 'cancel'); return; }
document.getElementById('wand-ask')?._answer('cancel');
const opener = document.activeElement;
const ov = document.createElement('div');
ov.id = 'wand-ask'; ov.className = `wand-ask${opts.calm ? ' is-calm' : ''}`;
const paras = String(text).split(/\n\s*\n/).map(p => `<p>${escHtml(p).replace(/\n/g, '<br>')}</p>`).join('');
const no = { id: 'cancel', label: opts.cancel || 'Abbrechen' };
const btn = b => `<button type="button" class="btn ${b.kind === 'danger' ? 'btn-danger' : b.kind === 'primary' ? 'btn-primary' : 'btn-secondary'}" data-answer="${escHtml(b.id)}">${escHtml(b.label)}</button>`;
ov.innerHTML = `<div class="wand-ask-box" role="alertdialog" aria-modal="true" aria-labelledby="wand-ask-title" aria-describedby="wand-ask-text">
      <h2 id="wand-ask-title">${escHtml(opts.title || String(text).split(/\n/)[0])}</h2>
      <div id="wand-ask-text">${opts.title ? paras : paras.replace(/^<p>[^]*?<\/p>/, '')}</div>
      <div class="wand-ask-acts">${(opts.calm ? [...opts.buttons, no] : [no, ...opts.buttons]).map(btn).join('')}</div></div>`;
document.body.append(ov);
let from = opts.calm ? Infinity : 0;                       // taps count from here on
if (opts.calm) {
const acts = ov.querySelector('.wand-ask-acts');
acts.style.pointerEvents = 'none';
setTimeout(() => { from = performance.now(); acts.style.pointerEvents = ''; }, WandDialogs.CALM_MS);
}
const early = e => {                                       // detail 0: a key or a screen reader, never too early
const p = WandDialogs._press, now = performance.now();
return e.detail > 0 && (now < from || (p.down > 0 && p.down < from && now - (p.up || p.down) < 1000));
};
ov._answer = id => {
ov.remove();
if (opener && document.contains(opener) && opener.focus) opener.focus({ preventScroll: true });
done(id);
};
ov.addEventListener('click', e => {
if (early(e)) return;
const b = e.target.closest('[data-answer]');
if (b) ov._answer(b.dataset.answer); else if (e.target === ov) ov._answer('cancel');
});
ov.addEventListener('keydown', e => {
if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); ov._answer('cancel'); return; }
if (e.key !== 'Tab') return;
const all = [...ov.querySelectorAll('button')], i = all.indexOf(document.activeElement);
e.preventDefault();
all[(i + (e.shiftKey ? -1 : 1) + all.length) % all.length].focus();
});
ov.querySelector('[data-answer="cancel"]').focus({ preventScroll: true });
};
WandDialogs.confirm = function (text, opts, yes, no) {
const o = opts || {};
WandDialogs.ask(text, { title: o.title, cancel: o.cancel, calm: o.calm, buttons: [{ id: 'ok', label: o.ok || 'OK', kind: o.danger ? 'danger' : 'primary' }] },
id => { if (id === 'ok') { if (yes) yes(); } else if (no) no(); });
};
WandDialogs.isOpen = function (ov) {
return !!ov && getComputedStyle(ov).display !== 'none';
};
WandDialogs.openOverlays = function () {
return Object.keys(WandDialogs.REGISTRY)
.map(id => document.getElementById(id))
.filter(WandDialogs.isOpen)
.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
};
WandDialogs.top = function () {
const open = WandDialogs.openOverlays();
return open[open.length - 1] || null;
};
WandDialogs.overWall = () => !!(window.WandHome && WandHome.on() && (WandDialogs.top() || document.getElementById('wand-ask')));
WandDialogs._focusable = function (ov) {
return [...ov.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')]
.filter(el => !el.disabled && el.offsetParent !== null);
};
WandDialogs.close = function (ov) {
const reg = ov && WandDialogs.REGISTRY[ov.id];
const btn = reg && document.getElementById(reg.close);
if (btn) btn.click();
};
WandDialogs.HOLD_MS = 400;
WandDialogs._onShown = function (ov) {
if (WandDialogs._openers.has(ov)) return;
ov._holdUntil = performance.now() + WandDialogs.HOLD_MS;
if (window.WandInsight) WandInsight.dialog(ov.id, true);
if (window.WandHome && WandHome.on()) WandImagePool._toastDismiss();      // the message belongs to the wall
const active = ov._from || document.activeElement;      // `_from`: noted by a dialog that takes the focus itself, before it did (room-ui.js)
ov._from = null;
WandDialogs._openers.set(ov, active && active !== document.body && !ov.contains(active) ? active : null);
if (ov.contains(document.activeElement)) return;
const panel = ov.firstElementChild || ov;
if (!panel.hasAttribute('tabindex')) panel.setAttribute('tabindex', '-1');
panel.focus({ preventScroll: true });
};
WandDialogs._onHidden = function (ov) {
if (!WandDialogs._openers.has(ov)) return;
if (window.WandInsight) WandInsight.dialog(ov.id, false);
const opener = WandDialogs._openers.get(ov);
WandDialogs._openers.delete(ov);
const a = document.activeElement;
if (opener && document.contains(opener) && (!a || a === document.body || ov.contains(a))) {
opener.focus({ preventScroll: true });
}
};
WandDialogs.init = function () {
let n = 0;
for (const id of Object.keys(WandDialogs.REGISTRY)) {
const ov = document.getElementById(id);
if (!ov) continue;
if (!ov.hasAttribute('role')) ov.setAttribute('role', 'dialog');
if (!ov.hasAttribute('aria-modal')) ov.setAttribute('aria-modal', 'true');
if (!ov.hasAttribute('aria-labelledby')) {
const h = ov.querySelector('h1, h2');
if (h) {
if (!h.id) h.id = `dialog-title-${++n}`;
ov.setAttribute('aria-labelledby', h.id);
}
}
new MutationObserver(() => {
if (WandDialogs.isOpen(ov)) WandDialogs._onShown(ov); else WandDialogs._onHidden(ov);
}).observe(ov, { attributes: true, attributeFilter: ['style', 'class'] });
ov.addEventListener('click', e => { if (e.target === ov && performance.now() < (ov._holdUntil || 0)) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
ov.addEventListener('mousedown', e => { ov._downOnBackdrop = e.target === ov; });
ov.addEventListener('click', e => {
if (e.target === ov && ov._downOnBackdrop && WandDialogs.isOpen(ov)) WandDialogs.close(ov);
});
}
document.addEventListener('keydown', e => {
const ov = WandDialogs.top();
if (!ov) return;
if (e.key === 'Escape') {
if (WandDialogs.REGISTRY[ov.id].ownEscape) return;
e.preventDefault();
e.stopImmediatePropagation();
WandDialogs.close(ov);
return;
}
if (e.key === 'Tab') {
const items = WandDialogs._focusable(ov);
if (!items.length) { e.preventDefault(); return; }
const first = items[0], last = items[items.length - 1];
const a = document.activeElement;
const beside = ov._beside ? ov._beside().filter(el => !el.disabled && el.checkVisibility()) : [], ring = [...beside, ...items], at = beside.indexOf(a);
const go = el => { e.preventDefault(); el.focus(); };
if (at >= 0) go(ring[(at + (e.shiftKey ? -1 : 1) + ring.length) % ring.length]);
else if (!ov.contains(a)) go(e.shiftKey ? last : first);
else if (e.shiftKey && (a === first || a === ov.firstElementChild)) go(beside[beside.length - 1] || last);
else if (!e.shiftKey && a === last) go(ring[0]);
}
}, true);
};
WandDialogs.init();
