(function () {
if (!(window.WandHome && WandHome.on())) return;
const root = document.documentElement;
const PALE = 0.6, BACK_MS = 120;
let held = null;                                              // { el, a, full }: pressed now
const go = () => {
if (!held) return;
const { el, a, full } = held;
held = null; a.cancel();
if (el.isConnected) el.animate([{ opacity: full * PALE }, { opacity: full }], { duration: BACK_MS, easing: 'ease-out' });
};
addEventListener('pointerdown', e => {
go();
const el = e.button === 0 && e.target.closest && e.target.closest('button, summary, a[href], [role="button"], .btn');
if (!el || el instanceof SVGElement || !el.animate || el.disabled || el.getAttribute('aria-disabled') === 'true' || el.closest('#wall-svg, [inert]')) return;
const full = Number(getComputedStyle(el).opacity);
held = { el, full, a: el.animate([{ opacity: full * PALE }, { opacity: full * PALE }], { duration: 1, fill: 'forwards' }) };
}, { capture: true, passive: true });
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, go, true);
addEventListener('blur', go);                                 // the window's own
document.addEventListener('touchstart', () => {}, { passive: true });      // Safari knows `:active` only on a page that listens to a finger
const notes = document.getElementById('hc-notes'), said = document.getElementById('fe-warnings');
if (notes && said) {
let step = null;
const place = () => {
notes.removeAttribute('data-low');
if (!step || !step.isConnected || !step.checkVisibility() || !said.checkVisibility()) return;
const b = step.getBoundingClientRect(), n = notes.getBoundingClientRect();
if (n.height && b.bottom > n.top - 4 && b.top < n.bottom) notes.setAttribute('data-low', '');
};
addEventListener('click', e => { const b = e.target.closest && e.target.closest('#home-card button'); if (b) step = b; }, true);
new MutationObserver(place).observe(said, { childList: true, attributes: true, attributeFilter: ['style'] });
}
if (!root.hasAttribute('data-partner')) {
const head = document.querySelector('.app-header'), bar = document.querySelector('meta[name="theme-color"]');
let was = '';
const ground = () => {
const own = document.body.hasAttribute('data-room') || root.classList.contains('is-hanging'), c = getComputedStyle(own ? head : root).getPropertyValue(own ? '--foot' : '--shell').trim();
if (!c || c === was) return;
was = c;
if (own) root.style.setProperty('--behind', c); else root.style.removeProperty('--behind');
if (bar) bar.setAttribute('content', c);
};
const watch = new MutationObserver(ground);
watch.observe(root, { attributes: true, attributeFilter: ['class', 'data-tone'] });
watch.observe(document.body, { attributes: true, attributeFilter: ['data-room'] });
ground();
}
root.removeAttribute('data-drawing');                         // home-full.js has put the wall to its place
const asked = () => root.removeAttribute('data-asking');
document.addEventListener('DOMContentLoaded', asked);         // after home-first.js, which opens its question then
addEventListener('load', asked);
})();
