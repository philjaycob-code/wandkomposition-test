// ===========================================================================
// WANDKOMPOSITION — Bildpool View Helpers
// ===========================================================================
// Owns three tiny pure string / HTML helpers used by Bildpool rendering:
//
//   • `_escape(s)`             — HTML-entity escape for unsafe text. Handles
//                                null/undefined as empty string. Escapes
//                                `& < > " '` to their numeric/named entities.
//                                Used by every render path that interpolates
//                                user-controlled strings (asset displayName,
//                                ARIA tooltip text, menu item labels, etc.).
//   • `_statusBadge(status, count)` — Returns the HTML for the per-card
//                                status badge:
//                                   • `'missing'`             → "Fehlt"
//                                   • `'used' && count > 1`   → "N× verwendet"
//                                   • `'used'`                → "Verwendet"
//                                   • else                    → "Nicht platziert"
//                                Class names: `.image-asset-badge` plus one of
//                                `.badge-missing` / `.badge-used` / `.badge-unused`.
//   • `_aspectLabel(asset)`    — Returns the German aspect-ratio label
//                                derived from asset width/height:
//                                   • missing dims  → "" (empty)
//                                   • ratio > 1.05  → "Quer"
//                                   • ratio < 0.95  → "Hoch"
//                                   • else          → "Quadrat"
//
// All three are byte-identical to the inline implementation. No HTML markup
// changed, no German labels changed, no class names changed, no escape
// rules changed.
//
// It does NOT:
//   • mutate state (no writes anywhere)
//   • access the DOM (returns strings only)
//   • bind events
//   • call `saveToHistory`, `renderStrip`, `_toast`
//   • touch IndexedDB
//   • depend on any other strip module
//
// Internal dependencies between the three helpers: NONE. They can be
// reordered freely. `_statusBadge` interpolates `count` (a number) without
// going through `_escape` — safe because `count` is always a non-negative
// integer derived from `getImageAssetUsage`. Preserved verbatim.
//
// Consumers (4 cross-module callers + 5 in-file uses):
//   • image-strip-rating.js — `_renderStarControl` uses `_escape`
//     for ARIA tooltip / aria-label.
//   • image-strip-quicklook.js — `_quickLookRefresh` uses `_escape` for
//     the asset displayName + filename.
//   • image-strip-context-menu.js — menu HTML build uses `_escape` for
//     the title attribute and label text.
//   • image-strip.js — `renderStrip` header (selection chip + filter pill
//     ARIA labels), `_renderCard` (displayName, filename, badge HTML,
//     aspect label).
//
// Load order (index.html): MUST come AFTER `image-strip.js` so the
// `WandImagePool` namespace exists. Loaded immediately after
// `image-strip-lookup.js` so the two foundational read/render helpers
// (lookup + view) sit together at the top of the strip module chain.
// Loaded BEFORE every module that consumes `_escape` / `_statusBadge` /
// `_aspectLabel`. Defensive `window.WandImagePool ||= {}` guard at top
// of the new module.
// ===========================================================================

window.WandImagePool = window.WandImagePool || {};

WandImagePool._escape = function(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
};

WandImagePool._statusBadge = function(status, count) {
  if (status === 'missing') return '<span class="image-asset-badge badge-missing">Fehlt</span>';
  if (status === 'used' && count > 1) return `<span class="image-asset-badge badge-used">${count}× verwendet</span>`;
  if (status === 'used')  return '<span class="image-asset-badge badge-used">Verwendet</span>';
  return '<span class="image-asset-badge badge-unused">Nicht platziert</span>';
};

WandImagePool._aspectLabel = function(asset) {
  if (!asset || !asset.widthPx || !asset.heightPx) return '';
  const r = asset.aspectRatio || (asset.widthPx / asset.heightPx);
  if (r > 1.05) return 'Quer';
  if (r < 0.95) return 'Hoch';
  return 'Quadrat';
};
