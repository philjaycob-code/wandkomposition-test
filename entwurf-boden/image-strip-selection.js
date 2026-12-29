// ===========================================================================
// WANDKOMPOSITION — Bildpool Selection
// ===========================================================================
// Owns transient UI selection state for image assets in the Bildpool.
// Selection is purely UI-state: NEVER persisted to project JSON, NEVER
// part of `getSnapshot()`, NEVER undoable. Saving / loading / undo /
// redo never touch it. The strip's keyboard shortcuts and the various
// callers (rating, deletion, context menu, Quick Look) reach selection
// helpers via `WandImagePool.*`.
//
// State shape:
//   • `state.ui.selectedAssetIds` — `Set` of asset ids in the current
//     selection. Single source of truth.
//   • `state.ui.selectedAssetId`  — singular, kept for backwards compat
//     with legacy single-selection callers. ALWAYS points at the most
//     recently added id in the Set, or null when the Set is empty.
//
// `_ensureSelectionState` is the normalizer: if a snapshot/load ever
// turns `selectedAssetIds` into an Array or object (or it's undefined),
// the helper restores it to a Set in place. The legacy singular id is
// pulled into the Set when the two are out of sync.
//
// Range / visible-list contract:
//   • `getVisibleAssetIds()` is the single source of truth for "what
//     the user can see right now" — used by Cmd/Ctrl+A select-all,
//     ArrowLeft/Right keyboard nav, Shift-click range select, and any
//     future caller that needs the on-screen ordering. Reads through
//     `WandImagePool._filterAssets` (rating module) which AND-combines
//     the status filter + rating filter.
//   • `_rangeSelect(toId)` walks the visible/filtered list between the
//     current `selectedAssetId` (anchor) and the target id. Falls back
//     to a single select if the anchor is missing or out of view.
//
// Render helpers:
//   • `_renderSelectionSummary()` returns the "N ausgewählt" chip used
//     by the strip header. Pure — reads selection size, returns HTML.
//
// Click-handler boundary:
//   • This module does NOT bind any DOM listeners. The card click
//     handler, Shift/Cmd-click branches, Cmd+A keyboard handler,
//     Escape clear, and Arrow/Home/End focus shortcuts all live in
//     `image-strip.js` inside `_bindStripEvents` / the strip keydown.
//     They CALL into the moved helpers via `WandImagePool.*`.
//
// Load order (index.html): MUST come AFTER `image-strip.js` so the
// namespace, `renderStrip`, and `focusAsset` exist; AFTER
// `image-strip-rating.js` so `_filterAssets` resolves at parse time
// (the dependency is at parse-time only via reference inside
// `getVisibleAssetIds` / `_rangeSelect`; runtime calls also work
// because rating loads before selection in the script order).
// Loaded BEFORE drag / delete / Quick Look / context menu so those
// modules see selection helpers on the namespace at parse time.
// Defensive `window.WandImagePool ||= {}` keeps load-time errors away
// even if `image-strip.js` fails to load.
// ===========================================================================

window.WandImagePool = window.WandImagePool || {};

// ---------------------------------------------------------------------------
// Core selection helpers — set, toggle, clear, ensure-shape.
// ---------------------------------------------------------------------------

WandImagePool._ensureSelectionState = function() {
  if (!state || !state.ui) return;
  if (!(state.ui.selectedAssetIds instanceof Set)) {
    state.ui.selectedAssetIds = new Set();
  }
  if (state.ui.selectedAssetId && !state.ui.selectedAssetIds.has(state.ui.selectedAssetId)) {
    state.ui.selectedAssetIds.add(state.ui.selectedAssetId);
  }
};

WandImagePool.getSelectedAssetIds = function() {
  WandImagePool._ensureSelectionState();
  return new Set(state.ui.selectedAssetIds);
};

WandImagePool.setSelectedAssets = function(ids) {
  WandImagePool._ensureSelectionState();
  const next = new Set(Array.isArray(ids) ? ids : (ids ? [...ids] : []));
  state.ui.selectedAssetIds = next;
  state.ui.selectedAssetId = next.size > 0 ? [...next][next.size - 1] : null;
};

WandImagePool.toggleAssetSelection = function(assetId) {
  WandImagePool._ensureSelectionState();
  const set = state.ui.selectedAssetIds;
  if (set.has(assetId)) {
    set.delete(assetId);
    if (state.ui.selectedAssetId === assetId) {
      const remaining = [...set];
      state.ui.selectedAssetId = remaining.length ? remaining[remaining.length - 1] : null;
    }
  } else {
    set.add(assetId);
    state.ui.selectedAssetId = assetId;
  }
};

WandImagePool.clearSelection = function() {
  if (state && state.ui) {
    state.ui.selectedAssetIds = new Set();
    state.ui.selectedAssetId = null;
  }
};

// ---------------------------------------------------------------------------
// Visible-list helpers — Cmd+A, range select, keyboard arrow nav across the
// currently filtered set.
// ---------------------------------------------------------------------------

/** Returns the asset ids currently visible in the strip — i.e. after the
 *  active filter (`all` / `unused` / `used`) has been applied. Mirrors the
 *  same `_filterAssets` call that renderStrip() makes, so Cmd/Ctrl+A
 *  selects exactly what the user can see. */
WandImagePool.getVisibleAssetIds = function() {
  const all = (state && state.imageAssets) || [];
  const filter = (state && state.ui && state.ui.imageStripFilter) || 'all';
  return WandImagePool._filterAssets(all, filter).map(a => a.id);
};

/** Replace the current selection with every visible asset. No-op if the
 *  visible list is empty. */
WandImagePool.selectAllVisibleAssets = function() {
  const ids = WandImagePool.getVisibleAssetIds();
  if (ids.length === 0) return;
  WandImagePool.setSelectedAssets(ids);
  WandImagePool.renderStrip();
};

/** Range-select between the previously-clicked anchor and the new id, using
 *  the order of the currently visible (filtered) asset list. Falls back to
 *  full state.imageAssets if no filter is active. */
WandImagePool._rangeSelect = function(toId) {
  WandImagePool._ensureSelectionState();
  const all = state.imageAssets || [];
  const filter = state.ui.imageStripFilter || 'all';
  const ordered = WandImagePool._filterAssets(all, filter);
  const ids = ordered.map(a => a.id);
  const anchorId = state.ui.selectedAssetId;
  const fromIdx = anchorId ? ids.indexOf(anchorId) : -1;
  const toIdx   = ids.indexOf(toId);
  if (fromIdx < 0 || toIdx < 0) {
    // No anchor or target not in current view → fall back to single select.
    WandImagePool.setSelectedAssets([toId]);
    return;
  }
  const [lo, hi] = fromIdx <= toIdx ? [fromIdx, toIdx] : [toIdx, fromIdx];
  const range = ids.slice(lo, hi + 1);
  state.ui.selectedAssetIds = new Set(range);
  state.ui.selectedAssetId = toId;
};

// ---------------------------------------------------------------------------
// Keyboard focus helpers across the visible/filtered list. Focus moves only
// — selection is unchanged. Mirrors design-tool asset-strip conventions
// (Lightroom, Apple Photos, Finder).
// ---------------------------------------------------------------------------

WandImagePool._focusVisibleCardByDelta = function(delta) {
  const ids = WandImagePool.getVisibleAssetIds();
  if (ids.length === 0) return;
  const active = document.activeElement;
  const activeId = (active && active.classList && active.classList.contains('image-asset-card'))
    ? active.dataset.assetId : null;
  let idx = activeId ? ids.indexOf(activeId) : -1;
  if (idx < 0) idx = (delta > 0) ? -1 : 0;
  const next = (idx + delta + ids.length) % ids.length;
  const card = document.querySelector(`.image-asset-card[data-asset-id="${CSS.escape(ids[next])}"]`);
  if (card && typeof card.focus === 'function') card.focus({ preventScroll: false });
};

/** Focus the first / last visible asset card. */
WandImagePool._focusVisibleCardAtEdge = function(edge /* 'first' | 'last' */) {
  const ids = WandImagePool.getVisibleAssetIds();
  if (ids.length === 0) return;
  const id = (edge === 'last') ? ids[ids.length - 1] : ids[0];
  const card = document.querySelector(`.image-asset-card[data-asset-id="${CSS.escape(id)}"]`);
  if (card && typeof card.focus === 'function') card.focus({ preventScroll: false });
};

// ---------------------------------------------------------------------------
// Strip header chip — "N ausgewählt" announcement.
// Pure: reads selection size, returns an HTML string. Returns empty string
// when nothing is selected (so the chip simply doesn't render). Called
// from `renderStrip()` while building the header markup.
// ---------------------------------------------------------------------------

WandImagePool._renderSelectionSummary = function() {
  WandImagePool._ensureSelectionState();
  const n = state.ui.selectedAssetIds.size;
  if (n === 0) return '';
  return `<span class="image-strip-selection-chip" aria-live="polite">${n} ausgewählt</span>`;
};
