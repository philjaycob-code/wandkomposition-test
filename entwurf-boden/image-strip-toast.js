// ===========================================================================
// WANDKOMPOSITION — Bildpool Toasts
// ===========================================================================
// Owns the Bildpool toast surface and the inline undo toast. This module
// extends `window.WandImagePool` with `_toast` and `showUndoToast`, plus
// the lifecycle helpers (`_toastEnsureNode`, `_toastSchedule`,
// `_toastPause`, `_toastResume`, `_toastDismiss`) that drive them.
//
// It does NOT own:
//   • deletion             — caller routes through deleteSelectedAssets
//   • rating               — caller routes through setRatingForAssets
//   • upload pipeline      — caller routes through handleImageFiles
//   • undo                 — `showUndoToast` accepts an `onUndo` callback;
//                            callers (e.g. deleteSelectedAssets) provide
//                            the actual undo action. The toast just
//                            invokes the callback and dismisses itself.
//
// Apple-level details preserved from the inline implementation:
//   • Container is announced as a polite live region (role="status" +
//     aria-live="polite" + aria-atomic="true") so screen readers read the
//     latest message without stealing focus.
//   • The auto-dismiss timer is paused while the user hovers OR focuses
//     anything inside the toast (typically the Rückgängig button).
//     Resuming uses the *remaining* time, not a fresh timeout, so a
//     near-expired toast doesn't suddenly extend itself just because the
//     cursor passed over.
//   • A new toast that arrives while one is visible cleanly replaces the
//     content and resets the timer; old timers can never dismiss a fresh
//     toast because the timer state lives in one shared slot.
//   • The toast node is built lazily on first call and reused thereafter.
//     All four pause/resume listeners are bound exactly once per node.
//
// State slots (all on WandImagePool):
//   _toastTimer        — current setTimeout id (or null when paused/idle)
//   _toastDuration     — most recent scheduled duration (ms)
//   _toastDeadline     — Date.now() + remaining (ms)
//   _toastPaused       — true while hovered/focused
//   _toastRemainingMs  — captured on pause, consumed on resume
//
// Load order (index.html): MUST come AFTER image-strip.js so the
// WandImagePool namespace exists, and BEFORE image-strip-quicklook.js
// and image-strip-context-menu.js so those modules can rely on
// `WandImagePool._toast` being attached at parse time. Defensive
// `window.WandImagePool ||= {}` keeps load-time errors away even if
// image-strip.js fails to load.
// ===========================================================================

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

    // Pause-on-hover / pause-on-focus listeners are bound ONCE per node
    // (the node is reused for every toast) so we never leak listeners.
    el.addEventListener('mouseenter', () => WandImagePool._toastPause());
    el.addEventListener('mouseleave', () => WandImagePool._toastResume());
    el.addEventListener('focusin',    () => WandImagePool._toastPause());
    el.addEventListener('focusout',   (e) => {
      // Only resume when focus actually leaves the toast subtree.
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
  WandImagePool._toastTimer = setTimeout(() => WandImagePool._toastDismiss(), durationMs);
};

/** Zuhause: where the message stands. Also called when the small bar takes another place while a message shows (home-full.js). */
WandImagePool._toastPlace = function() {
  const el = WandImagePool._toastEnsureNode();
  // Zuhause: inside the wall's area, where it covers neither the tools below nor the fields on a phone,
  // and no frame: at the top, else at the bottom edge (just above the sheet), whichever is free.
  const wall = document.documentElement.dataset.app === 'home' && document.querySelector('.canvas-area');
  if (wall) {
    const r = wall.getBoundingClientRect(), bar = wall.querySelector('.canvas-toolbar');
    const room = window.WandFull && WandFull.on() ? WandFull.insets(true) : null;                 // between the header and the bar or the sheet, and left of a column or a bar on the right
    const end = r.right - (room ? room.right - 14 : 0), wide = end - r.left;                       // a message belongs over the wall, never on the column beside it
    el.style.setProperty('--toast-w', `${Math.round(Math.min(Math.max(280, wide - 32), wide - 16))}px`);      // not wider than the wall it is centred on
    el.classList.remove('is-tall');
    el.removeAttribute('data-narrow');
    const above = window.WandRoomPage && WandRoomPage.fromAbove() && document.getElementById('room-above');
    if (above && above.childElementCount) {                                     // the room from above: the walls stay in sight, the new one first of all
      const most = parseFloat(el.style.getPropertyValue('--toast-w')), top = Math.max(r.top + room.top - 8, WandFull.headEnd()) + 8;
      const spot = WandRoomUI.noteSpot(above, { left: r.left + 8, top, right: end - 8, bottom: r.bottom - room.bottom + 14 - 8 }, w => {
        el.style.setProperty('--toast-w', `${Math.min(most, w)}px`); el.toggleAttribute('data-narrow', w < 240);
        return [el.offsetWidth, el.offsetHeight];
      });
      if (spot) { el.style.setProperty('--toast-x', `${spot.x}px`); el.style.setProperty('--toast-y', `${spot.y}px`); return; }
    }
    const h = el.offsetHeight || 56, w = el.offsetWidth || 340;
    // What floats over the wall (compare, look) stays free as well.
    const row = [...document.querySelectorAll('.view-more button, #rp-walk button:not([data-off]), #home-task-guard')].filter(e => e.checkVisibility && e.checkVisibility()).map(e => e.getBoundingClientRect()).filter(q => q.height);
    const floor = Math.min(r.bottom - (room ? room.bottom - 14 : 0), ...row.map(q => q.top).filter(y => y > r.top + r.height / 2));
    const phone = room ? Math.max(r.top + room.top - 8, WandFull.headEnd()) : 0;
    const top = Math.max(r.top, phone, bar ? bar.getBoundingClientRect().bottom : 0) + 8, bottom = floor - 8 - h;
    const x = Math.max(r.left + w / 2 + 8, Math.min(end - w / 2 - 8, r.left + wide / 2));          // whole over the wall's area, whatever the width
    // In 3D the flat wall behind it says nothing, and the pictures hang in the middle: at the top, else right under "Umschauen" (VK-2).
    const in3d = !!(window.Wand3D && Wand3D.active);
    const frames = (in3d ? [] : [...document.querySelectorAll('#wall-svg :is([data-frame-id], .rp-pale)')]).filter(g => !g.closest('.rp-next')).map(g => g.getBoundingClientRect()).concat(row);
    const on = (f, y, at = x) => f.left < at + w / 2 && at - w / 2 < f.right && f.top < y + h && y < f.bottom;
    const free = y => !frames.some(f => on(f, y));
    // Last, right under or over each button that floats there: at 320 px with "Voriges" and "Nächstes" at the top and "Ganz" at the bottom neither end is free.
    const spots = [top, ...(in3d ? row.map(q => q.bottom + 8) : []), bottom, ...row.flatMap(q => [q.bottom + 8, q.top - 8 - h])].filter(y => y >= top && y + h <= floor + 8);      // under the header, and at most up to the sheet's edge
    let y = spots.find(free) ?? spots.find(v => !row.some(f => on(f, v))) ?? top, left = x;
    // A message about a thing on the wall leaves that thing in sight: over or under it, else beside it; where there is a choice, on no picture either.
    // In "Dein Raum" it is about what is chosen there, or about the slope (room-page.js); outside, about what was tapped (`zoneSaidBox`, zones-ui.js).
    const thing = (window.zoneSaidBox && zoneSaidBox()) || (window.WandRoomPage && WandRoomPage.chosenBox()) || null;
    if (thing) {
      const ys = [...spots, thing.bottom + 8, thing.top - 8 - h].filter(v => v >= top && v + h <= floor);
      const xs = [x, thing.right + 8 + w / 2, thing.left - 8 - w / 2].filter(v => v === x || (v - w / 2 >= r.left + 8 && v + w / 2 <= end - 8));
      const places = xs.flatMap(a => ys.map(b => ({ x: a, y: b }))).filter(p => !on(thing, p.y, p.x));
      const best = places.find(p => !frames.some(f => on(f, p.y, p.x))) || places.find(p => !row.some(f => on(f, p.y, p.x)));
      if (!best && room && WandFull.stepAside(true)) return;                     // "Fokus" went down to the edge and had the message placed again
      if (best) { y = best.y; left = best.x; }
    }
    // Too tall for the wall's area (long picture names on a small phone): across the whole screen, also over the column, on a narrow one with the button below the text, and never past its edges.
    if (y < 4 || y + h > innerHeight - 4 || h > floor - top) {
      el.style.setProperty('--toast-w', `${innerWidth - 16}px`); left = innerWidth / 2;
      el.classList.toggle('is-tall', innerWidth < 480);
      const tall = el.offsetHeight, most = innerHeight - 4 - tall;
      y = top >= 4 && top <= most ? top : Math.max(4, Math.min(y, most));
    }
    el.style.setProperty('--toast-x', `${left}px`);
    el.style.setProperty('--toast-y', `${y}px`);
  }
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

/** `_toastGone`: run once when the message on screen goes or another one takes its place (zones-ui.js). */
WandImagePool._toastGone = null;
WandImagePool._toastEnds = function() {
  const gone = WandImagePool._toastGone;
  WandImagePool._toastGone = null;
  if (gone) gone();
};

WandImagePool._toastDismiss = function() {
  WandImagePool._toastEnds();
  const el = document.getElementById('wand-toast-pool');
  clearTimeout(WandImagePool._toastTimer);
  WandImagePool._toastTimer = null;
  WandImagePool._toastPaused = false;
  WandImagePool._toastRemainingMs = 0;
  if (el) {
    el.classList.remove('show');
    el.classList.remove('has-action');
  }
  if (window.WandFull && WandFull.stepAside) WandFull.stepAside(false);
};

WandImagePool._toast = function(msg, ms = 0) {
  const el = WandImagePool._toastEnsureNode();
  msg = WandImagePool._toastLess(WandImagePool._toastAlso(msg));
  if (!msg) { WandImagePool._toastDismiss(); return; }
  // Plain text toast — wipe any prior action button content.
  el.textContent = String(msg || '');
  el.classList.add('show');
  el.classList.remove('has-action');
  WandImagePool._toastSchedule(Math.max(ms, WandImagePool._toastDurationFor(msg)));
};

/** What this message has to say as well (app.js: a picture a rule brought back in the same step). */
WandImagePool._toastAlso = msg => msg;
/** The message without what can be read elsewhere on the screen; '' when nothing is left (app.js). */
WandImagePool._toastLess = msg => msg;

/** Reading time: 2 s + 60 ms per word, at least 2.5 s, at most 8 s. */
WandImagePool._toastDurationFor = function(msg) {
  const words = String(msg || '').trim().split(/\s+/).filter(Boolean).length;
  return Math.min(8000, Math.max(2500, 2000 + 60 * words));
};

/**
 * The app's single toast: rule hints (showRuleToast), project messages
 * (WandProjects._showToast) and Bildpool messages all end up here.
 */
window.showAppToast = function(msg, ms) { WandImagePool._toast(msg, ms); };

/**
 * Action toast — the same surface as `_toast` but with a trailing
 * "Rückgängig" button that calls `onUndo()` (and dismisses the toast).
 * Used by deleteSelectedAssets to give the user a single-click reversal
 * affordance without burying it behind Cmd+Z.
 *
 *   message  — short user-facing text, e.g. "3 Bilder gelöscht"
 *   onUndo   — function called when the user clicks "Rückgängig"
 *   timeout  — auto-dismiss in ms (default 4500; longer than the plain
 *              toast because the user needs time to react). Paused while
 *              the user hovers or focuses the toast.
 *   label    — another word on the button when it leads on instead of back
 *              ("Im Raum ändern", zones-ui.js)
 */
WandImagePool.showUndoToast = function(message, onUndo, timeout = 4500, label = '') {
  const el = WandImagePool._toastEnsureNode();
  el.classList.add('has-action');
  el.innerHTML = '';
  const span = document.createElement('span');
  span.className = 'wand-pool-toast-msg';
  const all = String(WandImagePool._toastAlso(message) || '');
  span.textContent = WandImagePool._toastLess(all) || all;      // beside a button something has to stand
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'wand-pool-toast-action';
  btn.textContent = label || 'Rückgängig';
  if (!label) btn.setAttribute('aria-label', 'Letzte Aktion rückgängig machen');
  el.appendChild(span);
  el.appendChild(btn);
  el.classList.add('show');

  btn.addEventListener('click', () => {
    if (typeof onUndo === 'function') onUndo();
    WandImagePool._toastDismiss();
  });

  WandImagePool._toastSchedule(timeout);
};
