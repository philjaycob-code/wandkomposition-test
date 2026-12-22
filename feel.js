window.WandFeel = (function () {
const root = document.documentElement;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.userAgent.includes('Mac') && navigator.maxTouchPoints > 1);
const ms = name => parseFloat(getComputedStyle(root).getPropertyValue(`--feel-${name}`)) || { fast: 120, normal: 220, 'spring-ms': 300 }[name];
const spring = () => getComputedStyle(root).getPropertyValue('--feel-spring').trim() || 'cubic-bezier(.2, 1.2, .3, 1)';
const ease = () => getComputedStyle(root).getPropertyValue('--feel-ease').trim() || 'cubic-bezier(.2, 0, 0, 1)';
const last = new WeakMap();                                   // element → its running animation
function run(el, frames, opts) {
if (!el || !el.animate) return null;
const was = last.get(el);
if (was) was.cancel();
if (el instanceof SVGElement) { el.style.transformBox = 'fill-box'; el.style.transformOrigin = 'center'; }
let a;
try { a = el.animate(frames, opts); } catch (e) { a = el.animate(frames, { ...opts, easing: ease() }); }
last.set(el, a);
a.addEventListener('finish', () => { if (last.get(el) === a) last.delete(el); });
return a;
}
return {
reduced,
tick() {
if (ios || reduced() || typeof navigator.vibrate !== 'function') return false;
try { return navigator.vibrate(8); } catch (e) { return false; }
},
pop(el) {
return reduced()
? run(el, [{ opacity: 0 }, { opacity: 1 }], { duration: ms('normal'), easing: 'linear' })
: run(el, [{ transform: 'scale(0.6)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: ms('spring-ms'), easing: spring() });
},
fly(el, dx, dy, heavy) {
return reduced() ? null
: run(el, [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0, 0)' }], heavy ? { duration: ms('spring-ms'), easing: ease() } : { duration: ms('normal'), easing: spring() });
},
flash(el) {
return run(el, [{ opacity: 1 }, { opacity: 0.35 }, { opacity: 1 }], { duration: ms(reduced() ? 'normal' : 'spring-ms'), easing: ease() });
},
rise(el) {
return reduced()
? run(el, [{ opacity: 0 }, { opacity: 1 }], { duration: ms('normal'), easing: 'linear' })
: run(el, [{ transform: 'translateY(40px)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }], { duration: ms('spring-ms'), easing: spring() });
},
sink(el, from, done) {
const a = reduced()
? run(el, [{ opacity: 1 }, { opacity: 0 }], { duration: ms('fast'), easing: 'linear' })
: run(el, [{ transform: `translateY(${from || 0}px)`, opacity: 1 }, { transform: 'translateY(100%)', opacity: 0 }], { duration: ms('normal'), easing: ease() });
if (!a) { done(); return null; }
a.addEventListener('finish', () => done()); a.addEventListener('cancel', () => done());
return a;
},
settle(el, from) {
return run(el, [{ transform: `translateY(${from}px)` }, { transform: 'translateY(0)' }], { duration: ms('spring-ms'), easing: spring() });
},
ms,
};
})();
