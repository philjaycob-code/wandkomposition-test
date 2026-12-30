window.WandDialogs = window.WandDialogs || {};
WandDialogs.REGISTRY = {
'export-modal-overlay':    { close: 'btn-export-close' },
'print-overlay':           { close: 'btn-print-close' },
'project-manager-overlay': { close: 'btn-pm-close' },
'ikea-catalog-overlay':    { close: 'btn-ikea-close' },
'furniture-overlay':       { close: 'btn-furniture-close' },
'templates-overlay':       { close: 'btn-templates-close' },
'motifs-overlay':          { close: 'btn-motifs-close' },
'pass-overlay':            { close: 'btn-pass-close' },
'find-overlay':            { close: 'btn-find-close' },
'alles-overlay':           { close: 'btn-alles-close' },
'room-overlay':            { close: 'btn-room-close' },
'stairs-overlay':          { close: 'btn-stairs-close' },
'shape-overlay':           { close: 'btn-shape-close' },
'conflict-overlay':        { close: 'btn-conflict-later', ownEscape: true },
'variant-compare-overlay': { close: 'btn-variant-compare-close', ownEscape: true },
};
for (const id of (window.WandBlatt && WandBlatt.windows) || []) delete WandDialogs.REGISTRY[id];      // Zuhause, Gratis: pages of the sheet (home-seiten.js)
WandDialogs._openers = new Map();   // overlay → element focused before it opened
WandDialogs._stubbed = () => typeof window.confirm === 'function' && !/\[native code\]/.test(Function.prototype.toString.call(window.confirm));
WandDialogs.CALM_MS = 600;
WandDialogs._press = { down: 0, up: 0 };
addEventListener('pointerdown', () => { WandDialogs._press = { down: performance.now(), up: 0 }; }, true);
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, () => { WandDialogs._press.up = performance.now(); }, true);
WandDialogs.ask = function (text, opts, done) {
if (WandDialogs._stubbed()) { done(window.confirm(text) ? opts.buttons[0].id : 'cancel', opts.field && opts.field.value); return; }
document.getElementById('wand-ask')?._answer('cancel');
const opener = document.activeElement, field = opts.field;
const ov = document.createElement('div');
ov.id = 'wand-ask'; ov.className = `wand-ask${opts.calm ? ' is-calm' : ''}${field ? ' has-field' : ''}`;
const paras = String(text).split(/\n\s*\n/).map(p => `<p>${escHtml(p).replace(/\n/g, '<br>')}</p>`).join('');
const no = { id: 'cancel', label: opts.cancel || 'Abbrechen' };
const btn = b => `<button type="button" class="btn ${b.kind === 'danger' ? 'btn-danger' : b.kind === 'primary' ? 'btn-primary' : 'btn-secondary'}" data-answer="${escHtml(b.id)}">${escHtml(b.label)}</button>`;
ov.innerHTML = `<div class="wand-ask-box" role="${field ? 'dialog' : 'alertdialog'}" aria-modal="true" aria-labelledby="wand-ask-title" aria-describedby="wand-ask-text">
      <h2 id="wand-ask-title">${escHtml(opts.title || String(text).split(/\n/)[0])}</h2>
      <div id="wand-ask-text">${opts.title ? paras : paras.replace(/^<p>[^]*?<\/p>/, '')}</div>${field ? `
      <label class="wand-ask-field"><span>${escHtml(field.label)}</span><input id="wand-ask-input" type="text" autocomplete="off" maxlength="${field.max || 60}" value="${escHtml(field.value || '')}" aria-describedby="wand-ask-bad"></label>
      <p id="wand-ask-bad" class="wand-ask-bad" role="alert"></p>` : ''}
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
const input = ov.querySelector('#wand-ask-input');
ov._answer = id => {
const typed = input ? input.value.trim() : undefined, bad = input && id !== 'cancel' && field.check ? field.check(typed) : '';
if (bad) { ov.querySelector('#wand-ask-bad').textContent = bad; input.setAttribute('aria-invalid', 'true'); input.focus(); return; }
ov.remove();
if (opener && document.contains(opener) && opener.focus) opener.focus({ preventScroll: true });
done(id, typed);
};
ov.addEventListener('click', e => {
if (early(e)) return;
const b = e.target.closest('[data-answer]');
if (b) ov._answer(b.dataset.answer); else if (e.target === ov) ov._answer('cancel');
});
ov.addEventListener('keydown', e => {
if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); ov._answer('cancel'); return; }
if (e.key === 'Enter' && e.target === input && !e.isComposing) { e.preventDefault(); ov._answer(opts.buttons[0].id); return; }
if (input) e.stopPropagation();                            // what is typed is no shortcut of the app
if (e.key !== 'Tab') return;
const all = [...ov.querySelectorAll('input, button')], i = all.indexOf(document.activeElement);
e.preventDefault();
all[(i + (e.shiftKey ? -1 : 1) + all.length) % all.length].focus();
});
if (input) { input.focus({ preventScroll: true }); input.select(); } else ov.querySelector('[data-answer="cancel"]').focus({ preventScroll: true });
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
.filter(ov => WandDialogs.isOpen(ov) && !ov.closest('#blatt'))      // a page of the one sheet (home-blatt.js) lies over nothing
.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
};
WandDialogs.top = function () {
const open = WandDialogs.openOverlays();
return open[open.length - 1] || null;
};
WandDialogs.overWall = () => !!(window.WandHome && WandHome.on() && (WandDialogs.top() || document.getElementById('wand-ask') || (window.WandSeiten && WandSeiten.tall && WandSeiten.tall()) || (!!window.WandBlatt && WandBlatt.route && WandBlatt.route() === 'haengen')));      // while "Hängen" is open a chosen picture only says what is printed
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
if (ov.closest('#blatt')) { WandDialogs._openers.set(ov, null); return; }      // it has the head, the focus and the way back of the sheet
const active = document.activeElement;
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
if (document.getElementById('wand-ask')) return;      // a question over an open window: Escape and Tab are its own (job 106)
const ov = WandDialogs.top();
if (!ov || document.getElementById('wand-ask')) return;      // the question on top of it takes its keys itself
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
if (!ov.contains(a)) { e.preventDefault(); (e.shiftKey ? last : first).focus(); }
else if (e.shiftKey && (a === first || a === ov.firstElementChild)) { e.preventDefault(); last.focus(); }
else if (!e.shiftKey && a === last) { e.preventDefault(); first.focus(); }
}
}, true);
};
WandDialogs.init();
