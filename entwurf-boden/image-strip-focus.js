// ===========================================================================
// WANDKOMPOSITION — Bildpool Focus Helpers
// ===========================================================================
// Owns focus restoration and focused-card detection for Bildpool asset
// cards. Two pure helpers, both on `WandImagePool`:
//
//   • `isAssetCardTarget(target)` — returns true iff the event target is
//     an `.image-asset-card` (or a descendant of one). Lets event
//     handlers cheaply ask "is this gesture happening inside a card?".
//
//   • `focusAsset(assetId)` — programmatically focuses the card with
//     `data-asset-id={assetId}`, surviving renderStrip() rebuilds. The
//     focus call is `requestAnimationFrame`-deferred because most
//     callers run immediately after a render and the new card node may
//     not be in the DOM yet. Uses `preventScroll: true` so the strip
//     does not jump when focus moves. No-ops on falsy `assetId` or when
//     the card cannot be found (defensive — render race is harmless).
//
// Why focus restoration matters:
//   • Asset cards are the keyboard-focus unit (`tabindex="0"`); stars
//     are non-focusable aria-hidden spans, so the card owns navigation.
//   • A click on a `<div tabindex="0">` does NOT auto-focus the element
//     in modern browsers — only natively-focusable elements (a, button,
//     input, …) self-focus on click. Without an explicit
//     `focusAsset()` call, the strip's keydown listener bound on
//     `#image-strip` would never receive the user's key events.
//   • Every Bildpool path that runs after `renderStrip()` rebuilds card
//     DOM (rating writes, deletion-related selection clears, Cmd+A,
//     Enter selection, etc.) must call `focusAsset(id)` afterwards or
//     the user loses keyboard navigation entirely.
//
// It does NOT:
//   • bind events
//   • mutate state (selection, rating, etc.)
//   • call `renderStrip` / `_toast` / `saveToHistory`
//   • read project state
//   • touch IndexedDB
//
// Related helpers that intentionally stay in `image-strip.js`:
//   • `WandImagePool.isEditableTarget(target)` — delegates to the
//     shared `WandKeyboard.isEditableTarget` helper (with an inline
//     fallback). Used by the strip keydown handler and by Quick Look
//     to gate "user is typing" branches. Stays in core so the inline
//     fallback survives any future failure of `keyboard-helpers.js`.
//   • `WandImagePool.getFocusedAssetCard()` — returns the currently-
//     focused asset card element (or null). Public-API surface for
//     future callers; currently has no consumers.
//
// Consumers (5 in-file callers, all inside `_bindStripEvents`):
//   • image-strip.js card click — after `setSelectedAssets` + `renderStrip`
//   • image-strip.js Enter handler — after `setSelectedAssets` + `renderStrip`
//   • image-strip.js keyboard 0–5 — after `setRatingForAssets` (which
//     itself calls `renderStrip`)
//   • image-strip.js Cmd/Ctrl+A — after `setSelectedAssets` + `renderStrip`
//   • image-strip.js Escape — after `clearSelection` + `renderStrip`
//
// Future consumers (anticipated for the upcoming Stage 18a keyboard
// extraction): the moved keyboard handler will continue to call
// `WandImagePool.focusAsset` via the namespace; no rewiring required.
//
// Load order (index.html): MUST come AFTER `image-strip.js` so the
// `WandImagePool` namespace exists. Loaded after `image-strip-card.js`
// because the helpers query the markup contract that the card module
// produces (`.image-asset-card[data-asset-id="..."]`). Loaded BEFORE
// `image-strip-quicklook.js` and `image-strip-context-menu.js` because
// their focus-restoration paths use `data-asset-id` lookup directly
// (without `focusAsset`), so the runtime order doesn't strictly matter
// — but parsing the focus helpers earlier keeps the module dependency
// direction obvious. Defensive `window.WandImagePool ||= {}` keeps
// load-time errors away even if `image-strip.js` fails to load.
// ===========================================================================

window.WandImagePool = window.WandImagePool || {};

/** True iff the event target is an asset card (or descendant of one). */
WandImagePool.isAssetCardTarget = function(target) {
  return !!(target && target.closest && target.closest('.image-asset-card'));
};

/** Programmatically focus an asset card by id, surviving renderStrip()
 *  rebuilds. Defers via requestAnimationFrame because most callers run
 *  immediately after a render and the new card node may not be in DOM
 *  yet. preventScroll keeps the strip from jumping. */
WandImagePool.focusAsset = function(assetId) {
  if (!assetId) return;
  requestAnimationFrame(() => {
    const card = document.querySelector(`.image-asset-card[data-asset-id="${CSS.escape(assetId)}"]`);
    if (card && typeof card.focus === 'function') card.focus({ preventScroll: true });
  });
};
