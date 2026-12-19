// ============================================================
// WANDKOMPOSITION — Keyboard helpers (shared)
// ============================================================
//
// One canonical answer to "is the user typing/editing text right now?"
// Used by every layer that gates keyboard shortcuts (Bildpool keydown,
// canvas keydown, context menu, Quick Look). Without this, each gate
// re-implements the same predicate and they can drift.
//
// Scope:
//   - This helper ONLY answers the typing-vs-shortcut question.
//   - It does NOT decide which surface owns a key, whether a menu is
//     open, or whether focus is on an asset card. Those checks stay
//     local to the surface that owns them.
//
// Load order:
//   Must be included BEFORE any consumer (image-strip.js, context-menu.js,
//   app.js). See index.html.
// ============================================================

window.WandKeyboard = window.WandKeyboard || {};

/**
 * True iff the given DOM target represents a text-editing context where
 * native keystrokes (typing, native Cmd+A select-all, native Backspace,
 * etc.) must be preserved. Keyboard shortcut handlers should bail out
 * early when this returns true.
 *
 * Semantics intentionally narrow:
 *   - <input>, <textarea>, <select> elements
 *   - any element with `isContentEditable === true`
 *
 * Notes:
 *   - <input type="checkbox"> and <input type="button"> also return
 *     true here; that is fine because Space/Enter on those elements
 *     should run the native default, not app shortcuts.
 *   - Custom roles like `role="textbox"` on a non-contenteditable div
 *     are NOT detected; if/when the app introduces them, extend here.
 */
WandKeyboard.isEditableTarget = function(target) {
  if (!target) return false;
  if (target.isContentEditable === true) return true;
  const tag = target.tagName;
  if (!tag) return false;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
};

/** Convenience: read the predicate straight from an Event. */
WandKeyboard.eventIsFromEditableTarget = function(e) {
  return WandKeyboard.isEditableTarget(e && e.target);
};
