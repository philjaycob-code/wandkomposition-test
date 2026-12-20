// ============================================================
// WANDKOMPOSITION — Fingers on the plan
// ============================================================
// The plan is written for a mouse. This file turns touches on #wall-svg
// into what the rest of the app already understands, on every page:
//
//   one finger on a picture, zone or label   = the mouse button held down
//   one finger on the bare wall              = move the view (a tap: deselect)
//   two fingers                              = zoom and move the view
//   two quick taps on the bare wall          = fit the wall
//
// A second finger during a drag cancels it (like Esc): a pinch must never
// move a picture. Pictures therefore go through exactly the same code —
// snapping, rules, one undo step — as with the mouse. 3D has its own
// handling (OrbitControls).
// ============================================================

window.WandTouch = window.WandTouch || {};

WandTouch.TAP_PX = 8;
WandTouch.DOUBLE_MS = 320;

(function initTouch() {
  const plan = document.getElementById('wall-svg');
  if (!plan) return;
  const OBJECT = '[data-frame-id], [data-zone-handle], [data-zone-id], .gap-label-click, [data-guide-id], [data-room-add], [data-room-seam]';
  let mode = null;          // 'mouse' | 'wait' | 'pan' | 'pinch'
  let start = null, last = null, moved = false, lastTap = 0;

  const local = t => { const r = plan.getBoundingClientRect(); return { x: t.clientX - r.left, y: t.clientY - r.top }; };
  const fire = (type, target, t) => (target.isConnected ? target : plan).dispatchEvent(new MouseEvent(type, {
    bubbles: true, cancelable: true, view: window, button: 0, buttons: type === 'mouseup' ? 0 : 1, detail: 1, clientX: t.clientX, clientY: t.clientY,
  }));
  const pair = e => {
    const a = local(e.touches[0]), b = local(e.touches[1]);
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) };
  };
  const pan = (dx, dy) => { state.view.panX += dx; state.view.panY += dy; state.view.userAdjusted = true; };

  // render() replaces everything inside the plan. Touch events keep going to
  // the element first touched, even when it is gone — then they no longer
  // bubble to the plan. So that element gets the listeners itself.
  const once = fn => e => { if (e._wandTouch) return; e._wandTouch = true; fn(e); };
  const follow = el => {
    if (el === plan || el._wandFollowed) return;
    el._wandFollowed = true;
    el.addEventListener('touchmove', move, { passive: false });
    el.addEventListener('touchend', end, { passive: false });
    el.addEventListener('touchcancel', end, { passive: false });
  };

  plan.addEventListener('touchstart', e => {
    e.preventDefault();                                   // no page zoom, no second, emulated click
    follow(e.target);
    if (window.cancelCameraAnimation) cancelCameraAnimation();
    if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
    if (e.touches.length > 1) {
      if (mode === 'mouse') { if (state.drag) cancelFrameDrag(); fire('mouseup', plan, e.touches[0]); }
      mode = 'pinch'; last = pair(e);
      return;
    }
    const t = e.touches[0];
    start = { clientX: t.clientX, clientY: t.clientY, target: e.target };
    last = local(t); moved = false;
    mode = e.target.closest && e.target.closest(OBJECT) ? 'mouse' : 'wait';
    if (mode === 'mouse') fire('mousedown', e.target, t);
  }, { passive: false });

  const move = once(e => {
    e.preventDefault();
    const t = e.touches[0];
    if (mode === 'pinch' && e.touches.length > 1) {
      const p = pair(e);
      zoomAtPoint(p.x, p.y, p.d / last.d);
      pan(p.x - last.x, p.y - last.y);
      if (window.WandFull) WandFull.keepWall();
      last = p;
      render();
      return;
    }
    if (!start) return;
    if (Math.hypot(t.clientX - start.clientX, t.clientY - start.clientY) > WandTouch.TAP_PX) moved = true;
    if (mode === 'mouse') { if (moved) fire('mousemove', plan, t); return; }
    if (mode === 'wait' && moved) mode = 'pan';
    if (mode === 'pan') { const p = local(t); pan(p.x - last.x, p.y - last.y); if (window.WandFull) WandFull.keepWall(); last = p; render(); }
  });

  const end = once(e => {
    e.preventDefault();
    if (e.touches.length) { if (mode === 'pinch') { mode = 'done'; } return; }     // a finger left over from a pinch does nothing
    const t = e.changedTouches[0];
    if (mode === 'mouse') {
      if (e.type === 'touchcancel' && state.drag) cancelFrameDrag();
      fire('mouseup', plan, t);
      if (!moved && e.type !== 'touchcancel') fire('click', start.target, t);
    } else if (mode === 'wait' && e.type !== 'touchcancel') {
      fire('mousedown', plan, t); fire('mouseup', plan, t); fire('click', plan, t);
      const now = performance.now();
      if (now - lastTap < WandTouch.DOUBLE_MS) { fitViewAnimated(); lastTap = 0; } else lastTap = now;
    }
    mode = null; start = null;
  });
  plan.addEventListener('touchmove', move, { passive: false });
  plan.addEventListener('touchend', end, { passive: false });
  plan.addEventListener('touchcancel', end, { passive: false });
})();
