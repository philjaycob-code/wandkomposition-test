window.WandImagePool = window.WandImagePool || {};
WandImagePool._toastEnsureNode = function() {
let el = document.getElementById('wand-toast-pool');
if (!el) {
el = document.createElement('div');
el.id = 'wand-toast-pool';
el.className = 'wand-pool-toast';
el.setAttribute('role', 'status');
el.setAttribute('aria-live', 'polite');
el.setAttribute('aria-atomic', 'true');
document.body.appendChild(el);
el.addEventListener('mouseenter', () => WandImagePool._toastPause());
el.addEventListener('mouseleave', () => WandImagePool._toastResume());
el.addEventListener('focusin',    () => WandImagePool._toastPause());
el.addEventListener('focusout',   (e) => {
if (!el.contains(e.relatedTarget)) WandImagePool._toastResume();
});
}
return el;
};
WandImagePool._toastSchedule = function(durationMs) {
clearTimeout(WandImagePool._toastTimer);
WandImagePool._toastEnds();                                  // another message takes its place
WandImagePool._toastPlace();
WandImagePool._toastDuration = durationMs;
WandImagePool._toastDeadline = Date.now() + durationMs;
WandImagePool._toastPaused   = false;
WandImagePool._toastTimer = Number.isFinite(durationMs) ? setTimeout(() => WandImagePool._toastDismiss(), durationMs) : null;
};
WandImagePool._toastPlace = function() {
const el = WandImagePool._toastEnsureNode();
if (document.documentElement.dataset.app !== 'home') return;
const wall = document.querySelector('.canvas-area'), full = window.WandFull && WandFull.on() ? WandFull : null;
el.style.setProperty('--toast-w', `${innerWidth - 32}px`);
el.classList.remove('is-tall');
const h = el.offsetHeight || 46, w = el.offsetWidth || 340, menu = document.getElementById('schnell');
const row = [...document.querySelectorAll('.view-more button, #rp-walk button:not([data-off])')].filter(e => e.checkVisibility()).map(e => e.getBoundingClientRect()).filter(q => q.height);
let y = Math.max(60, full ? full.headEnd() + 4 : 0), x = innerWidth / 2;
const end = wall ? wall.getBoundingClientRect().right - (full ? full.insets(true).right - 14 : 0) : innerWidth;
if (x + w / 2 > end - 8) x = Math.max(w / 2 + 16, end - 8 - w / 2);
if (menu && !menu.inert && menu.checkVisibility()) y = 3;
else for (const q of row.sort((a, b) => a.top - b.top)) if (q.left < x + w / 2 && q.right > x - w / 2 && q.top < y + h && q.bottom > y) y = q.bottom + 8;
if (y + h > innerHeight - 4) {
el.style.setProperty('--toast-w', `${innerWidth - 16}px`); x = innerWidth / 2;
el.classList.toggle('is-tall', innerWidth < 480);
y = Math.max(4, Math.min(y, innerHeight - 4 - el.offsetHeight));
}
el.style.setProperty('--toast-x', `${x}px`);
el.style.setProperty('--toast-y', `${y}px`);
};
WandImagePool._toastPause = function() {
if (WandImagePool._toastPaused) return;
if (!WandImagePool._toastTimer) return;
const remaining = Math.max(0, WandImagePool._toastDeadline - Date.now());
WandImagePool._toastRemainingMs = remaining;
WandImagePool._toastPaused = true;
clearTimeout(WandImagePool._toastTimer);
WandImagePool._toastTimer = null;
};
WandImagePool._toastResume = function() {
if (!WandImagePool._toastPaused) return;
WandImagePool._toastPaused = false;
const remaining = Math.max(0, WandImagePool._toastRemainingMs || 0);
if (remaining <= 0) { WandImagePool._toastDismiss(); return; }
WandImagePool._toastDeadline = Date.now() + remaining;
WandImagePool._toastTimer = setTimeout(() => WandImagePool._toastDismiss(), remaining);
};
WandImagePool._toastGone = null;
WandImagePool._toastEnds = function() {
const gone = WandImagePool._toastGone;
WandImagePool._toastGone = null;
if (gone) gone();
};
WandImagePool._toastDismiss = function() {
const el = document.getElementById('wand-toast-pool');
if (WandImagePool._fail && el && el.classList.contains('is-fail')) return;      // only its own button puts it away
WandImagePool._toastEnds();
clearTimeout(WandImagePool._toastTimer);
WandImagePool._toastTimer = null;
WandImagePool._toastPaused = false;
WandImagePool._toastRemainingMs = 0;
if (el) {
el.classList.remove('show');
el.classList.remove('has-action');
}
if (WandImagePool._fail) WandImagePool._failShow();          // the other message is done: what failed still waits to be read
};
WandImagePool._fail = '';
WandImagePool.failToast = function(msg, { after = false } = {}) {
msg = String(msg || '').trim();
if (!msg) return;
if (document.documentElement.dataset.app !== 'home') { WandImagePool._toast(msg); return; }
WandImagePool._fail = msg;
const el = document.getElementById('wand-toast-pool');
if (!after || !el || !el.classList.contains('show') || el.classList.contains('is-fail')) WandImagePool._failShow();
};
WandImagePool._failShow = function() {
const el = WandImagePool._toastEnsureNode(), span = document.createElement('span'), btn = document.createElement('button');
span.className = 'wand-pool-toast-msg'; span.textContent = WandImagePool._fail;
btn.type = 'button'; btn.className = 'wand-pool-toast-action wand-pool-toast-close'; btn.title = 'Schliessen'; btn.setAttribute('aria-label', 'Meldung schliessen');
btn.innerHTML = window.WandIcons ? WandIcons.svg('close', 20) : 'OK';
btn.addEventListener('click', () => WandImagePool.failDone());
el.replaceChildren(span, btn);
el.classList.add('show', 'has-action', 'is-fail');
WandImagePool._toastSchedule(Infinity);
};
WandImagePool.failDone = function(msg) {
if (msg !== undefined && msg !== WandImagePool._fail) return;
WandImagePool._fail = '';
const el = document.getElementById('wand-toast-pool');
if (el && el.classList.contains('is-fail')) { el.classList.remove('is-fail'); WandImagePool._toastDismiss(); }
};
window.showFailure = function(msg, opts) { WandImagePool.failToast(msg, opts); };
WandImagePool._toast = function(msg, ms = 0) {
const el = WandImagePool._toastEnsureNode();
msg = WandImagePool._toastLess(WandImagePool._toastAlso(msg));
if (!msg) { WandImagePool._toastDismiss(); return; }
el.textContent = String(msg || '');
el.classList.add('show');
el.classList.remove('has-action', 'is-fail');
WandImagePool._toastSchedule(Math.max(ms, WandImagePool._toastDurationFor(msg)));
};
WandImagePool._toastAlso = msg => msg;
WandImagePool._toastLess = msg => msg;
WandImagePool._toastDurationFor = function(msg) {
const words = String(msg || '').trim().split(/\s+/).filter(Boolean).length;
if (document.documentElement.dataset.app === 'home') return Math.min(10000, Math.max(2500, 2000 + 250 * words));
return Math.min(8000, Math.max(2500, 2000 + 60 * words));
};
window.showAppToast = function(msg, ms) { WandImagePool._toast(msg, ms); };
WandImagePool.showUndoToast = function(message, onUndo, timeout = 4500, label = '') {
const el = WandImagePool._toastEnsureNode();
el.classList.add('has-action');
el.classList.remove('is-fail');
el.innerHTML = '';
const span = document.createElement('span');
span.className = 'wand-pool-toast-msg';
const all = String(WandImagePool._toastAlso(message) || '');
span.textContent = WandImagePool._toastLess(all) || all;      // beside a button something has to stand
const btn = document.createElement('button');
btn.type = 'button';
btn.className = 'wand-pool-toast-action';
btn.textContent = label || 'Rückgängig';
if (!label) btn.setAttribute('aria-label', WandWords.or('Letzten Schritt rückgängig machen', 'Letzte Aktion rückgängig machen'));
el.appendChild(span);
el.appendChild(btn);
el.classList.add('show');
btn.addEventListener('click', () => {
if (typeof onUndo === 'function') onUndo();
WandImagePool._toastDismiss();
});
WandImagePool._toastSchedule(document.documentElement.dataset.app === 'home' ? Math.max(timeout, WandImagePool._toastDurationFor(span.textContent)) : timeout);
};
