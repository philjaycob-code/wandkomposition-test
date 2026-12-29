// ===========================================================================
// WANDKOMPOSITION — Bildpool Ratings
// ===========================================================================
// Owns rating sanitization, rating writes, rating-target resolution, the
// combined status+rating filter, and the adaptive rating-bar renderer.
// This module extends `window.WandImagePool`.
//
// Persistence rule:
//   • `asset.rating` (0..5; 0 = unrated) is PROJECT metadata — saved on
//     state.imageAssets, sanitized on load by `project-storage.js`,
//     written through `setRatingForAssets` so every change is undoable.
//   • `state.ui.imageStripRatingMin` (0..5; 0 = no filter) is TRANSIENT
//     UI state — never saved to JSON, never undoable.
//
// Single-chokepoint rule:
//   • Every rating write — mouse star, keyboard 0..5, header star
//     control in rating mode, Quick Look 0..5 — goes through
//     `WandImagePool.setRatingForAssets`. That function:
//       - clamps + integer-coerces via `sanitizeRating`,
//       - skips no-op writes (no history if nothing changed),
//       - commits ONE history step per batch (multi-select rates as one
//         undoable step),
//       - updates `asset.updatedAt`,
//       - calls `WandImagePool.renderStrip()` so cards + control refresh.
//
// Click-handler boundary:
//   • This module does NOT bind any DOM listeners. The header star
//     control click handler is rebound per render in
//     `image-strip-shell.js`. Card star clicks live in
//     `image-strip-click.js`. Keyboard 0..5 lives in
//     `image-strip-keyboard.js`. They CALL into the moved helpers
//     (`_ratingTargetIds`, `setRatingForAssets`, `_renderStarControl`)
//     but the wiring stays adjacent to the rest of the strip event
//     surface.
//
// Lightroom-style star control — ONE 5-star row, two modes:
//   • No selection                → filter mode. Click star N sets
//                                   `imageStripRatingMin = N` (visible
//                                   list narrows to rating ≥ N).
//                                   Click currently-active star N → 0.
//   • Selection ≥ 1               → rating mode. Click star N applies
//                                   rating N to all selected assets.
//                                   If ALL selected already have rating
//                                   N, click N → 0 (toggle clear).
//   The `.rating-mode` class drives the visual swap. Hover preview is
//   pure CSS (`:has`). No Alt-click escape hatch — drop selection
//   first to filter while a selection exists.
//
// Load order (index.html): MUST come AFTER image-strip.js so the
// WandImagePool namespace and chokepoints (`renderStrip`,
// `_ensureSelectionState`, `setSelectedAssets`, `getImageAssetStatus`,
// `_escape`) exist; AFTER image-strip-toast.js so callers of this
// module's helpers can reach `_toast`; BEFORE image-strip-quicklook.js
// (which calls `setRatingForAssets` and `sanitizeRating`). Defensive
// `window.WandImagePool ||= {}` keeps load-time errors away even if
// image-strip.js fails to load.
// ===========================================================================

window.WandImagePool = window.WandImagePool || {};

/** Clamp + integer-coerce a rating value to the valid 0..5 range.
 *  Used both at load time (sanitize stored projects) and at write time
 *  (defensive — no caller can poison state with a bad value). */
WandImagePool.sanitizeRating = function(v) {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n) || n < 0) return 0;
  if (n > 5) return 5;
  return n;
};

/**
 * Apply a 0..5 rating to one or many assets. Single chokepoint used by
 * the mouse star control today and (in Phase 3) by the keyboard 1..5 / 0
 * shortcuts. The applied value is sanitized via WandImagePool.sanitizeRating
 * so callers never need to clamp.
 *
 * History: a single `saveToHistory()` is committed at the end so undo
 * restores the entire batch (e.g. 8 selected assets rated to 3 in one
 * step → one undo call rolls all 8 back). No-op if no rating actually
 * changed; in that case nothing is pushed to history.
 *
 * Multi-select rule (mirrors the deletion path):
 *   - the caller decides which assetIds to pass.
 *   - the entry-point shortcut for the star control resolves the target
 *     set in WandImagePool._ratingTargetIds() right before calling here.
 */
WandImagePool.setRatingForAssets = function(assetIds, rating) {
  const r = WandImagePool.sanitizeRating(rating);
  const ids = new Set(Array.isArray(assetIds) ? assetIds : [assetIds].filter(Boolean));
  if (ids.size === 0) return { changed: 0 };
  let changed = 0;
  const nowIso = new Date().toISOString();
  for (const a of state.imageAssets) {
    if (!ids.has(a.id)) continue;
    const prev = WandImagePool.sanitizeRating(a.rating);
    if (prev === r) continue;
    a.rating = r;
    a.updatedAt = nowIso;
    changed++;
  }
  if (changed > 0 && typeof saveToHistory === 'function') saveToHistory();
  if (changed > 0) WandImagePool.renderStrip();
  return { changed };
};

/**
 * Resolve which asset ids a rating action should apply to, given a
 * "click target" (the asset whose star was clicked, or the focused asset
 * for keyboard rating). Mirrors deletion semantics:
 *
 *   - if the click target is in the current Bildpool selection, apply
 *     to the WHOLE selection (the user is acting on the multi-select).
 *   - if the click target is NOT in the selection, replace selection
 *     with just that asset and apply to it.
 *   - if no click target is given, fall back to the current selection.
 */
WandImagePool._ratingTargetIds = function(clickTargetId) {
  WandImagePool._ensureSelectionState();
  const sel = state.ui.selectedAssetIds;
  if (clickTargetId) {
    if (sel.has(clickTargetId)) return [...sel];
    if (window.WandHome && WandHome.on()) return [clickTargetId];      // Zuhause: a star rates, it does not choose ("Löschen" would appear)
    WandImagePool.setSelectedAssets([clickTargetId]);
    return [clickTargetId];
  }
  return [...sel];
};

/**
 * Apply BOTH the non-rating filter (`state.ui.imageStripFilter` — see
 * `image-strip-filters.js` for the registry) AND the rating-min filter
 * (`state.ui.imageStripRatingMin`) to the asset list. The two filters
 * compose with AND — a card is visible only if it passes both.
 *
 * Both args are optional. When omitted, the function reads the current
 * UI state slots so every existing call site (renderStrip /
 * getVisibleAssetIds / _rangeSelect / arrow-nav helpers) inherits the
 * filters automatically.
 *
 * Backwards-compat: callers that pass `'used'` / `'unused'` as the
 * second arg still work because those are valid filter ids in the new
 * registry.
 */
WandImagePool._filterAssets = function(assets, filterIdMaybe, ratingMinMaybe) {
  const filterId = (filterIdMaybe !== undefined)
    ? filterIdMaybe
    : (state && state.ui && state.ui.imageStripFilter) || 'all';
  const ratingMin = (ratingMinMaybe !== undefined)
    ? ratingMinMaybe
    : ((state && state.ui && typeof state.ui.imageStripRatingMin === 'number')
        ? state.ui.imageStripRatingMin
        : 0);

  let out = assets;
  if (filterId && filterId !== 'all' && typeof WandImagePool._assetMatchesImageStripFilter === 'function') {
    out = out.filter(a => WandImagePool._assetMatchesImageStripFilter(a, filterId));
  }
  const min = Math.max(0, Math.min(5, Math.round(Number(ratingMin) || 0)));
  if (min > 0) {
    out = out.filter(a => WandImagePool.sanitizeRating(a.rating) >= min);
  }
  if (window.WandHome && WandHome.poolFind) out = out.filter(WandHome.poolHas);      // Zuhause: what is typed over the pool (home-ui.js)
  return out;
};

/**
 * Render a single Lightroom-style 5-star control. Two modes decided
 * by selection state:
 *
 *   • No selection → filter mode. Active level = `imageStripRatingMin`.
 *                    Click star N sets ratingMin = N. Click active star
 *                    N → ratingMin = 0.
 *   • Selection ≥ 1 → rating mode. Active level = the rating shared by
 *                     ALL selected assets, or 0 if mixed. Click star N
 *                     applies rating N to selection. Click already-
 *                     active N (i.e. all selected at N) → 0.
 *
 * The dispatch + state mutation live in the per-render onclick rebind
 * inside `image-strip-shell.js`. This function returns markup only.
 *
 * Markup contract (consumed by the shell's onclick rebind):
 *   • `.image-strip-star-control[data-active-level="N"]`
 *   • `.image-strip-star-btn[data-star="1..5"]`
 *   • `.image-strip-star-btn.filled` for stars ≤ active level
 *   • `.image-strip-star-control.rating-mode` when selection ≥ 1
 */
WandImagePool._renderStarControl = function() {
  WandImagePool._ensureSelectionState();
  const esc = WandImagePool._escape;
  const sel = state.ui.selectedAssetIds;
  const selCount = sel.size;
  const ratingMode = selCount > 0;

  let activeLevel = 0;
  if (ratingMode) {
    // Compute rating shared by ALL selected assets (or 0 if mixed/none).
    let shared = null;
    let mixed = false;
    for (const id of sel) {
      const a = WandImagePool.getAsset(id);
      if (!a) continue;
      const r = WandImagePool.sanitizeRating(a.rating);
      if (shared === null) shared = r;
      else if (shared !== r) { mixed = true; break; }
    }
    activeLevel = (mixed || shared === null) ? 0 : shared;
  } else {
    activeLevel = (typeof state.ui.imageStripRatingMin === 'number')
      ? Math.max(0, Math.min(5, state.ui.imageStripRatingMin))
      : 0;
  }

  const labelText = ratingMode ? 'Auswahl bewerten' : 'Bewertung filtern';

  const stars = [1, 2, 3, 4, 5].map(n => {
    const filled = n <= activeLevel;
    const isActiveExact = filled && n === activeLevel;
    let tip;
    if (ratingMode) {
      tip = isActiveExact
        ? (selCount === 1
            ? 'Bewertung entfernen'
            : `Bewertung von ${selCount} ausgewählten Bildern entfernen`)
        : (selCount === 1
            ? `${n} ${n === 1 ? 'Stern' : 'Sterne'} vergeben`
            : `${n} ${n === 1 ? 'Stern' : 'Sterne'} auf ${selCount} ausgewählte Bilder anwenden`);
    } else {
      tip = isActiveExact
        ? 'Bewertungsfilter zurücksetzen'
        : `Mindestens ${n} ${n === 1 ? 'Stern' : 'Sterne'} anzeigen`;
    }
    return `<button type="button" class="image-strip-star-btn${filled ? ' filled' : ''}" data-star="${n}" data-testid="bildpool-star-${n}" title="${esc(tip)}" aria-label="${esc(tip)}">${WandIcons.svg('star', 17)}</button>`;
  }).join('');

  return `
    <div class="image-strip-star-control${ratingMode ? ' rating-mode' : ''}" role="group" aria-label="${esc(labelText)}" data-active-level="${activeLevel}">
      <span class="image-strip-star-label">${esc(labelText)}</span>
      <span class="image-strip-stars-row">${stars}</span>
    </div>
  `;
};
