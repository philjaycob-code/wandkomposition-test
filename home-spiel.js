window.WandSpiel = window.WandSpiel || {};
(function () {
'use strict';
if (!window.WandHome || !WandHome.on()) return;
const S = WandSpiel, F = WandFeel;
S.ROLL_MS = 240;
const STEP = ':is(.hc-pm, .rs-pm, .dg-pm, [data-step], [data-own-step], [data-bi-step], [data-back="less"], [data-back="more"])';
const figures = () => [...document.querySelectorAll('output, input:is([type="text"], [type="number"])')].filter(e => /\d/.test(says(e)) && e.checkVisibility());
const says = e => (e.matches('input') ? e.value : e.textContent).trim();
const named = e => e.id || e.dataset.key || e.getAttribute('aria-label') || (e.closest('label, [role="group"]') || e).textContent.replace(/[\d.,\s]+/g, '') + (e.closest('[id]') || {}).id;
const rolls = new Map();                                       // field → { ghost, end }
document.addEventListener('click', e => {
const b = e.target.closest && e.target.closest(STEP);
if (!b || b.disabled || b.getAttribute('aria-disabled') === 'true' || !F.gliding()) return;
const was = figures().map(el => ({ el, key: named(el), text: says(el) }));
requestAnimationFrame(() => {                                // before the next picture on the screen: the new value is never seen standing first
if (state.drag && state.drag.active) return;
for (const el of figures()) { const q = was.find(p => p.el === el) || was.find(p => !p.el.isConnected && p.key === named(el)); if (q && q.text !== says(el)) roll(el, q.text, says(el)); }
});
}, true);
function pairs(from, to) {
const cut = t => t.match(/\d+|\D+/g) || [], a = cut(from), b = cut(to), digit = /^\d/;
if (a.length !== b.length || a.some((t, i) => digit.test(t) !== digit.test(b[i]))) {      // "13" and "12,5": the whole part rolls, what is new behind it comes in
const x = a.find(t => digit.test(t)) || '', i = b.findIndex(t => digit.test(t));
return b.flatMap((t, n) => (n === i ? right(x, t) : [...t].map(c => [n > i && /[\d.,/]/.test(c) ? '' : c, c])));
}
let comma = false;
return b.flatMap((t, i) => {
if (!digit.test(t)) { comma = /[.,]$/.test(t); return [...t].map(c => [c, c]); }
return comma ? [...t].map((c, k) => [a[i][k] || '', c]) : right(a[i], t);
});
}
const right = (a, b) => [...b].map((c, i) => [a[a.length - b.length + i] || '', c]);
function roll(el, from, to) {
if (el === document.activeElement) return;
rolls.get(el)?.end();
const r = el.getBoundingClientRect(), css = getComputedStyle(el), num = t => parseFloat(t.replace(/[^\d.,]/g, '').replace(',', '.')), up = num(to) >= num(from), ghost = document.createElement('div'), high = Math.round(parseFloat(css.fontSize) * 1.5);
ghost.className = 'sp-roll'; ghost.setAttribute('aria-hidden', 'true');
for (const k of ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'letterSpacing', 'fontVariantNumeric', 'fontFeatureSettings', 'color', 'paddingLeft', 'paddingRight']) ghost.style[k] = css[k];
const edge = k => parseFloat(css[`border${k}Width`]) || 0;
Object.assign(ghost.style, { left: `${r.left + edge('Left')}px`, top: `${r.top}px`, width: `${r.width - edge('Left') - edge('Right')}px`, height: `${r.height}px`, justifyContent: { center: 'center', right: 'flex-end', end: 'flex-end' }[css.textAlign] || 'flex-start' });
const line = document.createElement('span'), anims = [], opts = { duration: S.ROLL_MS, easing: 'cubic-bezier(.23, 1, .32, 1)', fill: 'both' };
line.style.cssText = `height:${high}px;line-height:${high}px`;
for (const [was, now] of pairs(from, to)) {
const c = document.createElement('i'), n = document.createElement('b');
n.textContent = now; c.append(n); line.append(c);
if (was === now) continue;
const way = up ? high : -high;
anims.push(n.animate([{ transform: `translateY(${way}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], opts));
if (!was) continue;
const o = document.createElement('b');
o.className = 'is-old'; o.textContent = was; c.append(o);
anims.push(o.animate([{ transform: 'none', opacity: 1 }, { transform: `translateY(${-way}px)`, opacity: 0 }], opts));
}
if (!anims.length) return;
ghost.append(line); document.body.append(ghost);
const veil = el.animate([{ color: 'transparent' }, { color: 'transparent' }], { duration: S.ROLL_MS + 400 });      // the field keeps its ground and its glow, only its figure waits
const end = () => { if (rolls.get(el) !== me) return; rolls.delete(el); veil.cancel(); ghost.remove(); }, me = { end };
rolls.set(el, me);
anims[0].onfinish = end; setTimeout(end, S.ROLL_MS + 200);
}
const still = () => { for (const q of [...rolls.values()]) q.end(); };
for (const k of ['pointerdown', 'focusin', 'scroll', 'resize', 'keydown']) addEventListener(k, still, true);
document.addEventListener('visibilitychange', still);
S.KEY = 'wandkomposition.ui.sound';
let held = null, air = null;                                   // held: the storage refused, it holds until the page closes
S.sound = function (on) {
if (on !== undefined) { try { if (on) localStorage.removeItem(S.KEY); else localStorage.setItem(S.KEY, 'off'); held = null; } catch (e) { held = !!on; } }
if (held !== null) return held;
try { return localStorage.getItem(S.KEY) !== 'off'; } catch (e) { return true; }
};
let ctx = null, was = null, ids = [];                          // the plan of the last look, whether it was finished, and its pictures
const said = new Set();
const finished = () => { if (!WandWarn._list || !WandExport.ready) return state.frames.length ? null : false; return !WandWarn.open_().length && WandReady.status().ready === true; };
S.check = function () {
if (state.drag && state.drag.active) return;
const now = WandReady._now();
if (now !== ctx) {
const tail = t => t.slice(t.indexOf('|')), same = !!ctx && ctx.startsWith('null|') && tail(ctx) === tail(now) && state.frames.some(f => ids.includes(f.id));      // saving gave a new plan its name: it is the same one
if (!same) was = null; else if (said.has(ctx)) said.add(now);
ctx = now;
}
ids = state.frames.map(f => f.id);
if (said.has(now)) return;
const is = finished();
if (is === null) return;
const moment = is && was === false, tapped = !navigator.userActivation || navigator.userActivation.isActive;
was = is;
if (is) said.add(now);                                       // also when it was finished on opening, or gets so in "Aufhängen"
if (moment && tapped && S.sound() && !(window.WandHangMode && WandHangMode.on()) && document.visibilityState === 'visible') S.play();
};
S.play = function () {
const Air = window.AudioContext || window.webkitAudioContext;
if (!Air) return;
const session = navigator.audioSession, before = session && session.type;
try {
if (session) session.type = 'ambient';                     // music that is playing goes on, and the switch for silence counts
air = air || new Air();
const go = () => {
if (air.state !== 'running') return;
const out = air.createGain(), dull = air.createBiquadFilter(), t0 = air.currentTime + 0.02;
out.gain.value = 0.05; dull.type = 'lowpass'; dull.frequency.value = 2200; dull.connect(out); out.connect(air.destination);
[[523.25, 0], [783.99, 0.11]].forEach(([hz, at]) => { for (const [k, part, long] of [[1, 1, 0.75], [4, 0.12, 0.12]]) {
const o = air.createOscillator(), g = air.createGain(), t = t0 + at;
o.frequency.value = hz * k;
g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(part, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + long); g.gain.linearRampToValueAtTime(0, t + long + 0.02);
o.connect(g); g.connect(dull); o.start(t); o.stop(t + long + 0.05);
} });
S.played = (S.played || 0) + 1;
setTimeout(() => { air.suspend(); if (session) session.type = before; }, 1200);      // nothing of it runs on
};
if (air.state === 'running') go(); else { const asked = performance.now(); air.resume().then(() => { if (performance.now() - asked < 400) go(); else air.suspend(); }, () => {}); }      // late it would be about nothing
} catch (e) { /* no sound here: nothing is missing */ }
};
S.LEAN = 5;                                                    // degrees at the edge
let card = null;
const rest = () => { if (!card) return; card.style.removeProperty('transform'); card = null; };
document.addEventListener('pointermove', e => {
const tap = e.pointerType === 'mouse' && !e.buttons && e.target.closest && e.target.closest('.hs-card:is([data-card^="idea-"], [data-card^="own-"], [data-card^="tpl-"]):not(.is-off, .is-locked) .hs-tap'), i = tap && F.gliding() ? tap.querySelector(':scope > i') : null;
if (i !== card) rest();
if (!i) return;
card = i;
const r = tap.getBoundingClientRect(), h = i.offsetHeight, x = Math.max(-1, Math.min(1, (e.clientX - r.left) / r.width * 2 - 1)), y = Math.max(-1, Math.min(1, (e.clientY - r.top) / h * 2 - 1));
i.style.transform = `perspective(420px) rotateX(${(-y * S.LEAN).toFixed(2)}deg) rotateY(${(x * S.LEAN).toFixed(2)}deg)`;
}, { passive: true });
addEventListener('pointerdown', rest, true); addEventListener('scroll', rest, true); addEventListener('blur', rest);
document.documentElement.addEventListener('pointerleave', rest);
})();
