(function () {
const root = document.documentElement, WAIT = 700;
if (root.dataset.app !== 'home' || !('onpagereveal' in window) || !('CSSViewTransitionRule' in window)) return;
let from;
try { from = new URL(document.referrer); } catch (e) { return; }
if (from.origin !== location.origin || !/\/(start\.html)?$/.test(from.pathname)) return;
if ((performance.getEntriesByType('navigation')[0] || {}).type !== 'navigate' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
const style = document.createElement('style');
style.textContent = '@view-transition { navigation: auto; }';
document.head.append(style);
document.write('<script type="module" blocking="render" id="app-hold">window._arrived = true;<\/script>');
const hold = document.getElementById('app-hold');
const late = setTimeout(() => hold.remove(), WAIT);
addEventListener('pagereveal', e => {
clearTimeout(late); hold.remove(); style.remove();
const t = e.viewTransition, board = document.querySelector('#wall-svg .wall-board'), r = board && board.getBoundingClientRect();
if (!t) return;
if (!r || !r.width || !window._arrived) { t.skipTransition(); return; }      // never a fade into a page that is half there
const place = document.createElement('div');      // an SVG shape can not take part itself: an empty box where the wall stands does
place.style.cssText = `position:fixed;pointer-events:none;view-transition-name:wand;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
document.body.append(place);
const stop = () => t.skipTransition();
addEventListener('pointerdown', stop, { capture: true, once: true });
t.finished.finally(() => { place.remove(); removeEventListener('pointerdown', stop, true); });
}, { once: true });
})();
