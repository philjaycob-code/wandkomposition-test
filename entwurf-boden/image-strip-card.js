// ===========================================================================
// WANDKOMPOSITION — Bildpool Card Renderer
// ===========================================================================
// Owns the per-asset HTML-string renderer used by `renderStrip()` to build
// the bottom Bildpool's scroll body. Single function on `WandImagePool`:
//
//   • `_renderCard(asset)` — returns the complete HTML string for one
//     asset card. Pure: no DOM access, no event binding, no state writes.
//     Reads asset metadata + selection + rating + usage state through
//     the namespace-resolved helpers below.
//
// Composition (preserved verbatim from the inline implementation):
//
//   <div class="image-asset-card [selected] [used|unused] [image-asset-missing]"
//        data-asset-id="…" draggable="true" role="option"
//        aria-selected="…" title="…" tabindex="0">
//     <img class="image-asset-thumb" …>           ← OR placeholder div
//     <div class="image-asset-name">…</div>
//     <div class="image-asset-meta">
//       <span class="image-asset-badge …">…</span>      ← _statusBadge HTML
//       <span class="image-asset-aspect">…</span>       ← optional, _aspectLabel
//     </div>
//     <span class="visually-hidden">Bewertung: N von 5 Sternen</span>
//     <div class="image-asset-stars" data-rating-current="…" draggable="false"
//          aria-hidden="true">
//       <span class="image-asset-star [filled]" data-rating="N" …>★</span>
//       … 5 spans (decorative; clicks are delegated, not focusable)
//     </div>
//   </div>
//
// Event-selector contract (consumed by `_bindStripEvents` in image-strip.js
// + image-strip-drag.js + image-strip-selection.js + image-strip-quicklook.js
// + image-strip-context-menu.js — all preserved verbatim):
//
//   • `.image-asset-card`         — card root, click/keydown/drag target
//   • `.image-asset-star`         — individual star (click target only)
//   • `.image-asset-stars`        — star container (drag bail-out hook)
//   • `data-asset-id`             — card identity, used by selection +
//                                   focus restoration + drop resolution
//   • `data-rating`               — star rating value
//   • `data-rating-current`       — current rating on the container
//   • `draggable="true"`          — card root (asset-to-frame drag)
//   • `draggable="false"`         — thumb + stars (prevents ghost drag
//                                   when grabbing within the card)
//   • `tabindex="0"`              — card focus unit
//   • `role="option"` + `aria-selected` — ARIA listbox semantics. Options
//     must not contain interactive children, so stars are aria-hidden
//     spans with no tabindex; the rating is announced via the
//     visually-hidden text and set via the 0–5 keys (`aria-keyshortcuts`).
//
// Multi-target rating tooltip rule:
//   • If the card is in the current Bildpool selection AND selection
//     size > 1, star tooltips read "N {Stern|Sterne} auf M Bilder
//     anwenden" (M = selection size). Otherwise: "N {Stern|Sterne}
//     vergeben" for a single-card rate.
//   • This is purely a tooltip-string difference. The actual rating
//     write (delegated handler in `_bindStripEvents`) routes through
//     `_ratingTargetIds` which decides single-vs-multi at click time.
//
// Helpers used (all reached via `WandImagePool.*` namespace):
//   • _ensureSelectionState (selection)         — normalises Set state
//   • _escape (view)                            — HTML-entity escape
//   • getImageAssetStatus / getImageAssetUsage (lookup)
//   • _statusBadge / _aspectLabel (view)
//   • sanitizeRating (rating)
//
// It does NOT:
//   • mutate state
//   • bind events
//   • call renderStrip / _toast / saveToHistory
//   • access the DOM
//   • touch IndexedDB
//   • know about Quick Look, context menu, drag/drop, deletion, upload
//
// Load order (index.html): MUST come AFTER `image-strip-lookup.js`,
// `image-strip-view.js`, `image-strip-rating.js`, and
// `image-strip-selection.js` (every helper this module calls). Loaded
// BEFORE `app.js` because `app.js` triggers `WandImagePool.init()` which
// calls `renderStrip()` which calls `_renderCard`. Defensive
// `window.WandImagePool ||= {}` keeps load-time errors away even if
// `image-strip.js` fails to load.
// ===========================================================================

window.WandImagePool = window.WandImagePool || {};

WandImagePool._renderCard = function(asset) {
  WandImagePool._ensureSelectionState();
  const esc = WandImagePool._escape;
  const status = WandImagePool.getImageAssetStatus(asset.id);
  const usage  = WandImagePool.getImageAssetUsage(asset.id);
  // A card is an option and must not hold a button (axe): a hidden span for the pointer, Shift+Enter for the keys.
  const canHang = status === 'unused' && !!(window.WandHang && WandHang.on());
  const badge  = canHang ? '<span class="image-asset-hang" aria-hidden="true">Platzieren</span>' : WandImagePool._statusBadge(status, usage.count);
  const aspectLbl = canHang ? '' : WandImagePool._aspectLabel(asset);
  const selected = state.ui.selectedAssetIds.has(asset.id);
  const thumb = asset.thumbnailDataUrl;
  const thumbHtml = thumb
    ? `<img class="image-asset-thumb" src="${esc(thumb)}" alt="${esc(asset.displayName)}" draggable="false">`
    : `<div class="image-asset-thumb image-asset-thumb-placeholder">${WandIcons.svg('photo', 26)}</div>`;
  const missingClass = status === 'missing' ? 'image-asset-missing' : '';

  // 5-star rating row. Calm — empty stars are subtle outlines, filled
  // stars are a neutral warm gold (not loud yellow). Stars are plain
  // <span>s hidden from assistive tech: a `role="option"` must not contain
  // interactive children (axe `nested-interactive`), so mouse rating is a
  // delegated click on `.image-asset-star` (image-strip-click.js) and
  // keyboard rating is the 0–5 shortcut on the focused card
  // (image-strip-keyboard.js). Screen readers get the rating through the
  // visually-hidden text in the card's accessible name + `aria-keyshortcuts`.
  // The whole row is draggable={false} so users can grab the rest of the
  // card to drag the asset onto a frame without accidentally rating.
  const rating = WandImagePool.sanitizeRating(asset.rating);
  const sel = state.ui.selectedAssetIds;
  const isInSelection = sel.has(asset.id);
  const multiTargetCount = (isInSelection && sel.size > 1) ? sel.size : 1;
  const starsHtml = [1, 2, 3, 4, 5].map(n => {
    const filled = n <= rating;
    const tip = (multiTargetCount > 1)
      ? `${n} ${n === 1 ? 'Stern' : 'Sterne'} auf ${multiTargetCount} Bilder anwenden`
      : `${n} ${n === 1 ? 'Stern' : 'Sterne'} vergeben`;
    return `<span class="image-asset-star${filled ? ' filled' : ''}" data-rating="${n}" title="${esc(tip)}" draggable="false">${WandIcons.svg('star', 14)}</span>`;
  }).join('');
  const starsContainer = `<div class="image-asset-stars" data-rating-current="${rating}" draggable="false" aria-hidden="true">${starsHtml}</div>`;
  const ratingText = rating > 0
    ? `Bewertung: ${rating} von 5 ${rating === 1 ? 'Stern' : 'Sternen'}`
    : 'Nicht bewertet';

  return `
    <div class="image-asset-card ${selected ? 'selected' : ''} ${status === 'used' ? 'used' : status === 'unused' ? 'unused' : ''} ${missingClass}"
         data-asset-id="${esc(asset.id)}"
         data-testid="asset-card"
         draggable="true"
         role="option"
         aria-selected="${selected ? 'true' : 'false'}"
         aria-keyshortcuts="0 1 2 3 4 5${canHang ? ' Shift+Enter' : ''}"
         title="${esc(asset.fileName)}${asset.widthPx ? ' · ' + Number(asset.widthPx) + '×' + Number(asset.heightPx) + ' px' : ''}"
         tabindex="0">
      ${thumbHtml}
      <div class="image-asset-name">${esc(asset.displayName)}</div>
      <div class="image-asset-meta">
        ${badge}
        ${aspectLbl ? `<span class="image-asset-aspect">${aspectLbl}</span>` : ''}
      </div>
      <span class="visually-hidden">${ratingText}${canHang ? ', noch nicht platziert, Umschalt und Enter platziert es' : ''}</span>
      ${starsContainer}
    </div>`;
};
