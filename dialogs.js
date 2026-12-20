// ============================================================
// WANDKOMPOSITION — Modal dialogs: keyboard and focus behaviour
// ============================================================
// One place for what every modal overlay owes a keyboard user. The
// dialogs themselves stay where they are (export-modal.js, project-
// storage.js, app.js) and keep opening / closing by toggling the
// overlay's `display`; this file watches that and adds:
//
//   • role="dialog", aria-modal, aria-labelledby (the dialog's heading)
//   • focus moves into the dialog when it opens and back to the control
//     that opened it when it closes
//   • Tab / Shift+Tab stay inside the open dialog
//   • Esc closes the topmost dialog (by pressing its own close button, so
//     each dialog's close logic runs) and goes no further — the app's own
//     Escape chain would otherwise also clear the selection behind it
//   • a click on the dimmed backdrop closes it
//
// "Regeln widersprechen sich" and "Varianten vergleichen" already handle
// Esc themselves; they only get the focus trap and focus return here.
//
// Loaded last (after every script that owns a dialog).
// ============================================================

window.WandDialogs = window.WandDialogs || {};

// overlay id → { close: id of its close button, ownEscape }
WandDialogs.REGISTRY = {
  'export-modal-overlay':    { close: 'btn-export-close' },
  'export-calib-overlay':    { close: 'btn-calib-close' },
  'print-overlay':           { close: 'btn-print-close' },
  'project-manager-overlay': { close: 'btn-pm-close' },
  'ikea-catalog-overlay':    { close: 'btn-ikea-close' },
  'furniture-overlay':       { close: 'btn-furniture-close' },
  'templates-overlay':       { close: 'btn-templates-close' },
  'motifs-overlay':          { close: 'btn-motifs-close' },
  'pass-overlay':            { close: 'btn-pass-close' },
  'room-overlay':            { close: 'btn-room-close' },
  'conflict-overlay':        { close: 'btn-conflict-later', ownEscape: true },
  'variant-compare-overlay': { close: 'btn-variant-compare-close', ownEscape: true },
};

WandDialogs._openers = new Map();   // overlay → element focused before it opened

WandDialogs.isOpen = function (ov) {
  return !!ov && getComputedStyle(ov).display !== 'none';
};

/** Open registered overlays in document order; the last one is on top. */
WandDialogs.openOverlays = function () {
  return Object.keys(WandDialogs.REGISTRY)
    .map(id => document.getElementById(id))
    .filter(WandDialogs.isOpen)
    .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
};

WandDialogs.top = function () {
  const open = WandDialogs.openOverlays();
  return open[open.length - 1] || null;
};

WandDialogs._focusable = function (ov) {
  return [...ov.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')]
    .filter(el => !el.disabled && el.offsetParent !== null);
};

WandDialogs.close = function (ov) {
  const reg = ov && WandDialogs.REGISTRY[ov.id];
  const btn = reg && document.getElementById(reg.close);
  if (btn) btn.click();
};

WandDialogs._onShown = function (ov) {
  if (WandDialogs._openers.has(ov)) return;
  if (window.WandInsight) WandInsight.dialog(ov.id, true);
  const active = document.activeElement;
  WandDialogs._openers.set(ov, active && active !== document.body && !ov.contains(active) ? active : null);
  // A dialog that focused something itself (e.g. its first action) keeps it.
  if (ov.contains(document.activeElement)) return;
  const panel = ov.firstElementChild || ov;
  if (!panel.hasAttribute('tabindex')) panel.setAttribute('tabindex', '-1');
  panel.focus({ preventScroll: true });
};

WandDialogs._onHidden = function (ov) {
  if (!WandDialogs._openers.has(ov)) return;
  if (window.WandInsight) WandInsight.dialog(ov.id, false);
  const opener = WandDialogs._openers.get(ov);
  WandDialogs._openers.delete(ov);
  // Only pull focus back if it was left in the closed dialog (or nowhere).
  const a = document.activeElement;
  if (opener && document.contains(opener) && (!a || a === document.body || ov.contains(a))) {
    opener.focus({ preventScroll: true });
  }
};

WandDialogs.init = function () {
  let n = 0;
  for (const id of Object.keys(WandDialogs.REGISTRY)) {
    const ov = document.getElementById(id);
    if (!ov) continue;
    if (!ov.hasAttribute('role')) ov.setAttribute('role', 'dialog');
    if (!ov.hasAttribute('aria-modal')) ov.setAttribute('aria-modal', 'true');
    if (!ov.hasAttribute('aria-labelledby')) {
      const h = ov.querySelector('h1, h2');
      if (h) {
        if (!h.id) h.id = `dialog-title-${++n}`;
        ov.setAttribute('aria-labelledby', h.id);
      }
    }
    new MutationObserver(() => {
      if (WandDialogs.isOpen(ov)) WandDialogs._onShown(ov); else WandDialogs._onHidden(ov);
    }).observe(ov, { attributes: true, attributeFilter: ['style', 'class'] });
    // Backdrop click (the overlay itself, not the panel inside it).
    ov.addEventListener('mousedown', e => { ov._downOnBackdrop = e.target === ov; });
    ov.addEventListener('click', e => {
      if (e.target === ov && ov._downOnBackdrop && WandDialogs.isOpen(ov)) WandDialogs.close(ov);
    });
  }

  // Capture phase: runs before the app's own key handling.
  document.addEventListener('keydown', e => {
    const ov = WandDialogs.top();
    if (!ov) return;
    if (e.key === 'Escape') {
      if (WandDialogs.REGISTRY[ov.id].ownEscape) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      WandDialogs.close(ov);
      return;
    }
    if (e.key === 'Tab') {
      const items = WandDialogs._focusable(ov);
      if (!items.length) { e.preventDefault(); return; }
      const first = items[0], last = items[items.length - 1];
      const a = document.activeElement;
      if (!ov.contains(a) || (e.shiftKey && (a === first || a === ov.firstElementChild))) {
        e.preventDefault(); (e.shiftKey ? last : first).focus();
      } else if (!e.shiftKey && a === last) {
        e.preventDefault(); first.focus();
      }
    }
  }, true);
};

WandDialogs.init();
