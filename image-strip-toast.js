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
  const el = WandImagePool._toastEnsureNode();
  WandImagePool._toastDuration = durationMs;
  WandImagePool._toastDeadline = Date.now() + durationMs;
  WandImagePool._toastPaused   = false;
  WandImagePool._toastTimer = setTimeout(() => WandImagePool._toastDismiss(), durationMs);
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

WandImagePool._toastDismiss = function() {
  const el = document.getElementById('wand-toast-pool');
  clearTimeout(WandImagePool._toastTimer);
  WandImagePool._toastTimer = null;
  WandImagePool._toastPaused = false;
  WandImagePool._toastRemainingMs = 0;
  if (el) {
    el.classList.remove('show');
    el.classList.remove('has-action');
  }
};

WandImagePool._toast = function(msg) {
  const el = WandImagePool._toastEnsureNode();
  // Plain text toast — wipe any prior action button content.
  el.textContent = String(msg || '');
  el.classList.add('show');
  el.classList.remove('has-action');
  WandImagePool._toastSchedule(WandImagePool._toastDurationFor(msg));
};

/** Reading time: 2 s + 60 ms per word, at least 2.5 s, at most 8 s. */
WandImagePool._toastDurationFor = function(msg) {
  const words = String(msg || '').trim().split(/\s+/).filter(Boolean).length;
  return Math.min(8000, Math.max(2500, 2000 + 60 * words));
};

/**
 * The app's single toast: rule hints (showRuleToast), project messages
 * (WandProjects._showToast) and Bildpool messages all end up here.
 */
window.showAppToast = function(msg) { WandImagePool._toast(msg); };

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
 */
WandImagePool.showUndoToast = function(message, onUndo, timeout = 4500) {
  const el = WandImagePool._toastEnsureNode();
  el.classList.add('has-action');
  el.innerHTML = '';
  const span = document.createElement('span');
  span.className = 'wand-pool-toast-msg';
  span.textContent = String(message || '');
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'wand-pool-toast-action';
  btn.textContent = 'Rückgängig';
  btn.setAttribute('aria-label', 'Letzte Aktion rückgängig machen');
  el.appendChild(span);
  el.appendChild(btn);
  el.classList.add('show');

  btn.addEventListener('click', () => {
    if (typeof onUndo === 'function') onUndo();
    WandImagePool._toastDismiss();
  });

  WandImagePool._toastSchedule(timeout);
};
