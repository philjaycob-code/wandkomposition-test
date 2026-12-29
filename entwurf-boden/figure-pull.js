// ============================================================
// NOKKOU – a figure is pulled sideways to change it (job 32, R13)
// ============================================================
// As in picture programs: a finger or the mouse goes sideways over a figure's field, every 5 px are one step.
// A tap types, as ever. A finger that goes up or down scrolls (`touch-action: pan-y` on the field), and a field
// that is being typed in is not pulled: there the mouse marks text.
// This file knows the gesture only. What a figure is, how far it goes and what one step is, says the place it
// stands in (room-page.js for "Dein Raum"; the picture's card can use it as it is). Let go is one step to undo,
// Escape puts everything back.
// A short pull is a tap for the browser: up to its own limit (Chrome on a computer 15 px, phones otherwise) a click follows, the
// field gets the focus and the keyboard opens. So what decides is not a distance but whether the figure was pulled (`hush`).
// ============================================================

window.WandPull = window.WandPull || {};

WandPull.PX = 5;                             // px for one step
WandPull.now = null;                         // the pull that is on

/**
 * @param {Element} root      where the fields are; it hears for them, so they may be written anew
 * @param {string} field      which fields
 * @param {object} how        begin(el) → { el, to(n) → the figure n steps on, … } or null: this one can not be pulled now
 *                            move(q, v) shows it, end(q, v) keeps it, back(q) takes it back
 */
WandPull.mount = function (root, field, how) {
  let p = null;                              // pressed, not pulled yet
  let far = null, hush = false;              // the finger that pulled, { id, dx }, also when its pull has ended already; it was lifted: what the browser still sends about it is no tap
  const still = e => { if (hush && e.cancelable && (e.type === 'touchend' || root.contains(e.target))) e.preventDefault(); };
  addEventListener('pointerdown', () => { hush = false; }, true);             // the next touch is a new one
  root.addEventListener('touchend', still, { passive: false });               // Safari and Chrome: then there is no tap at all
  addEventListener('mousedown', still, true);                                 // where one comes all the same: no focus …
  addEventListener('click', e => { if (hush && e.isTrusted && e.detail && root.contains(e.target)) { hush = false; e.preventDefault(); e.stopImmediatePropagation(); } }, true);      // … and no click; one by a key is meant
  root.addEventListener('pointerdown', e => {
    const el = !WandPull.now && e.button === 0 && e.isPrimary && e.target.matches(field) && e.target !== document.activeElement ? e.target : null;
    p = el && { el, id: e.pointerId, x: e.clientX, y: e.clientY, mouse: e.pointerType === 'mouse' };
  });
  root.addEventListener('mousedown', e => { if (p && p.mouse && e.target === p.el) e.preventDefault(); });      // the mouse gets into the field when it is let go, else a pull would mark text
  addEventListener('pointermove', e => {
    const on = WandPull.now;
    if (on && on.root === root && e.pointerId === on.id) { if (far) far.dx = e.clientX - on.x; _wpMove(on, e.clientX - on.x); return; }
    if (!p || e.pointerId !== p.id) return;
    const dx = Math.abs(e.clientX - p.x), dy = Math.abs(e.clientY - p.y);
    if (p.mouse && !e.buttons) { p = null; return; }
    if (!p.mouse && dy > 8 && dy > dx) { p = null; return; }                 // it scrolls
    if (dx < 6) return;
    const press = p, q = how.begin(press.el);
    p = null;
    if (!q) return;
    if (!press.mouse) { far = { id: press.id, dx: 0 }; press.el.addEventListener('touchend', still, { passive: false, once: true }); }      // the field may be written anew before the touch ends: then only it hears that
    WandPull.now = { root, how, q, id: press.id, x: press.x, v: q.to(0), box: q.el.parentElement };
    try { root.setPointerCapture(press.id); } catch (_) {}                    // the pull goes on beside the field, and when the field is written anew
    root.dataset.pull = 'on';
    if (far) far.dx = e.clientX - press.x;
    _wpMove(WandPull.now, e.clientX - press.x);
  });
  const up = e => {
    const on = WandPull.now;
    if (far && e.pointerId === far.id) { hush = e.type === 'pointerup' && Math.abs(far.dx) >= WandPull.PX; far = null; setTimeout(() => { hush = false; }, 500); }      // back where it was pressed: the finger only trembled, that is a tap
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
/** It counts as it stands now (something else is done meanwhile). */
WandPull.done = () => _wpEnd(true);
/** Everything as it was. */
WandPull.cancel = () => _wpEnd(false);
addEventListener('keydown', e => {
  if (!WandPull.now || e.key !== 'Escape') return;
  e.preventDefault(); e.stopImmediatePropagation();
  WandPull.cancel();
}, true);
