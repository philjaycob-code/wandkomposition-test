window.WandPull = window.WandPull || {};
WandPull.PX = 5;                             // px for one step
WandPull.now = null;                         // the pull that is on
WandPull.mount = function (root, field, how) {
let p = null;                              // pressed, not pulled yet
root.addEventListener('pointerdown', e => {
const el = !WandPull.now && e.button === 0 && e.isPrimary && e.target.matches(field) && e.target !== document.activeElement ? e.target : null;
p = el && { el, id: e.pointerId, x: e.clientX, y: e.clientY, mouse: e.pointerType === 'mouse' };
});
root.addEventListener('mousedown', e => { if (p && p.mouse && e.target === p.el) e.preventDefault(); });      // the mouse gets into the field when it is let go, else a pull would mark text
addEventListener('pointermove', e => {
const on = WandPull.now;
if (on && on.root === root && e.pointerId === on.id) { _wpMove(on, e.clientX - on.x); return; }
if (!p || e.pointerId !== p.id) return;
const dx = Math.abs(e.clientX - p.x), dy = Math.abs(e.clientY - p.y);
if (p.mouse && !e.buttons) { p = null; return; }
if (!p.mouse && dy > 8 && dy > dx) { p = null; return; }                 // it scrolls
if (dx < 6) return;
const press = p, q = how.begin(press.el);
p = null;
if (!q) return;
WandPull.now = { root, how, q, id: press.id, x: press.x, v: q.to(0), box: q.el.parentElement };
try { root.setPointerCapture(press.id); } catch (_) {}                    // the pull goes on beside the field, and when the field is written anew
root.dataset.pull = 'on';
_wpMove(WandPull.now, e.clientX - press.x);
});
const up = e => {
const on = WandPull.now;
if (on && on.root === root && e.pointerId === on.id) { _wpEnd(e.type === 'pointerup'); return; }
if (p && e.pointerId === p.id && e.type === 'pointerup' && p.mouse) p.el.focus();
if (p && e.pointerId === p.id) p = null;
};
addEventListener('pointerup', up); addEventListener('pointercancel', up);
};
function _wpMove(on, dx) {
const v = on.q.to(Math.trunc(dx / WandPull.PX));
on.box.style.setProperty('--pulled', `${Math.round(dx)}px`);                // the marks run along
if (v === on.v) return;
on.v = v;
on.how.move(on.q, v);
}
function _wpEnd(keep) {
const on = WandPull.now;
if (!on) return;
WandPull.now = null;
delete on.root.dataset.pull;
on.box.style.removeProperty('--pulled');
try { on.root.releasePointerCapture(on.id); } catch (_) {}
if (keep) on.how.end(on.q, on.v); else on.how.back(on.q);
}
WandPull.done = () => _wpEnd(true);
WandPull.cancel = () => _wpEnd(false);
addEventListener('keydown', e => {
if (!WandPull.now || e.key !== 'Escape') return;
e.preventDefault(); e.stopImmediatePropagation();
WandPull.cancel();
}, true);
