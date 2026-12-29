// ===========================================================================
// WANDKOMPOSITION — Bildpool Click Delegation
// ===========================================================================
// Owns delegated pointer / click and right-click behavior for the
// Bildpool strip. Three listeners attached to `#image-strip` via
// `bindStripClicks(root)`, idempotent via `root._wandClickBound`. All
// branches delegate to existing helpers via `WandImagePool.*`. The
// listener stays bound on the strip root, NOT on `document` — Bildpool
// pointer gestures fire only when the click lands inside the strip.
//
// Listener 1 — `click` (delegated, 3 branches in fixed order):
//
//   1. Toggle button `.image-strip-toggle` — calls
//      `WandImagePool.toggleStrip()` (collapse / expand).
//      (The header status tabs were replaced by the filter dropdown
//      in `image-strip-filters.js`, which owns its own listener; the
//      header star control is bound per-render in `image-strip-shell.js`.)
//   2. Star `.image-asset-star` (decorative span) — rates the target set:
//      • `WandImagePool._ratingTargetIds(cardId)` decides whether the
//        click rates the entire selection (when the card is in
//        selection) or replaces selection with just the clicked card.
//      • `setRatingForAssets(targetIds, r)` writes the rating, with
//        the count-aware toast wording byte-identical to the inline
//        implementation.
//      • `preventDefault + stopPropagation` so the click does NOT
//        fall through to the card-click branch below (otherwise a
//        star click would also re-select the card / clear a multi-
//        selection).
//   3. Card click `.image-asset-card` — multi-select aware:
//      • Cmd/Ctrl-click → `toggleAssetSelection(id)`
//      • Shift-click   → `_rangeSelect(id)` (visible/filtered order)
//      • plain click   → `setSelectedAssets([id])` (replace)
//      • `renderStrip()` rebuilds the card DOM, then `focusAsset(id)`
//        re-focuses the live card so the keyboard listener bound on
//        `#image-strip` continues to receive subsequent keys.
//
//   Branch order is significant: filter pill before toggle (in case
//   they ever share a parent), star before card (so star click does
//   not fall through to card selection), card last (catches every
//   remaining card-area click).
//
// Listener 2 — `dblclick` (single branch):
//   • `.image-asset-card` — if the asset is currently used by any
//     frame, the FIRST using frame is selected via the bare-word
//     `selectFrame(firstFid)` global (typeof-guarded). If the asset
//     is NOT used and exactly one canvas frame is selected, the
//     asset is applied to that frame via `applyAssetToFrame` plus
//     a "Bild auf Rahmen angewendet." toast. Otherwise: a "Wähle
//     einen Rahmen, um dieses Bild dort anzuwenden." toast.
//   • This is the keyboard-equivalent of the context-menu "Auf
//     Rahmen anwenden" item, but triggered by a fast double-click
//     gesture. Preserved verbatim.
//
// Listener 3 — `contextmenu` (right-click, single branch):
//   • `.image-asset-card` — applies the professional asset-panel
//     selection rule:
//       - if the right-clicked asset is ALREADY in the selection,
//         KEEP the selection (the menu acts on the multi-select);
//       - if the right-clicked asset is NOT in the selection,
//         REPLACE the selection with just that asset (Finder /
//         Figma convention).
//   • `preventDefault()` blocks the browser's native context menu.
//   • Sets `WandImagePool._contextMenuOpenerAssetId` so the menu's
//     focus-restoration on close points at the right card.
//   • Calls `WandImagePool._openContextMenu(id, e.clientX, e.clientY)`
//     to open at the click coordinate.
//   • Right-clicks outside `.image-asset-card` fall through (no
//     `preventDefault`) — the browser's native context menu shows.
//
// Selection-state writes are UI-only (no `saveToHistory`, no
// project-write). The right-click selection rule is identical to the
// rule in the Shift+F10 / ContextMenu-key keyboard branch in
// `image-strip-keyboard.js`.
//
// It does NOT:
//   • bind `keydown` (image-strip-keyboard.js)
//   • bind `dragstart` / `dragend` (image-strip-drag.js via
//     `bindAssetDragSource(root)` from core)
//   • bind `dragover` / `dragleave` / `drop` (desktop file drop
//     stays in core's `_bindStripEvents`, routes to
//     `handleImageFiles`)
//   • bind the upload button (direct `onclick` inside
//     `renderStrip()` per the user-gesture-context comment in
//     image-strip.js)
//   • own selection / rating / context-menu / Quick Look
//     IMPLEMENTATIONS — only the WIRING that calls into them
//
// Public API:
//   • `WandImagePool.bindStripClicks(root)` — attach all three
//     listeners once to `root`. Idempotent via `root._wandClickBound`.
//     No-op when `root` is missing.
//
// Load order (index.html): MUST come AFTER every helper this module
// calls — selection, rating, focus, lookup, context-menu, toast,
// plus the core helpers (`renderStrip`, `toggleStrip`,
// `applyAssetToFrame`). Loaded BEFORE `app.js` because
// `_bindStripEvents` (called from init via `renderStrip`) delegates
// the click binding here. Defensive `window.WandImagePool ||= {}`
// keeps load-time errors away even if `image-strip.js` fails to load.
// ===========================================================================

window.WandImagePool = window.WandImagePool || {};

WandImagePool.bindStripClicks = function(root) {
  if (!root || root._wandClickBound) return;

  // Header collapse + card-area delegation. Header status tabs were
  // replaced by the filter dropdown (`image-strip-filters.js`), so the
  // `.image-strip-tab` branch is no longer needed. The filter dropdown
  // owns its own listener; the header star control is bound per-render
  // in `image-strip-shell.js`.
  root.addEventListener('click', (e) => {
    const toggleBtn = e.target.closest('.image-strip-toggle');
    if (toggleBtn) {
      WandImagePool.toggleStrip();
      return;
    }
    // The upload button is wired DIRECTLY in renderStrip() (see comment
    // there). It is intentionally NOT handled here so the click chain is
    // as short as possible — direct onclick on the button is more robust
    // across browsers w.r.t. preserving the user-gesture context required
    // by HTMLInputElement.showPicker().

    // "Platzieren" on a picture that hangs nowhere (Zuhause; home-hang.js)
    const hang = e.target.closest('.image-asset-hang');
    if (hang && !(window.WandHome && WandHome._swapFor)) { WandHang.one(hang.closest('.image-asset-card').dataset.assetId); return; }

    // Star (aria-hidden span) → set rating for the current target set (selected
    // assets if the clicked card is part of the selection, else just that
    // card). Bail out before the card-selection branch so a star click
    // does NOT also re-select the card / clear a multi-selection.
    const starBtn = e.target.closest('.image-asset-star');
    if (starBtn) {
      e.preventDefault();
      e.stopPropagation();
      const cardEl = starBtn.closest('.image-asset-card');
      const cardId = cardEl && cardEl.dataset.assetId;
      const r = parseInt(starBtn.dataset.rating, 10);
      if (cardId && Number.isFinite(r)) {
        const targetIds = WandImagePool._ratingTargetIds(cardId);
        const result = WandImagePool.setRatingForAssets(targetIds, r);
        if (result.changed > 0) {
          WandImagePool._toast(targetIds.length > 1
            ? `${r} ${r === 1 ? 'Stern' : 'Sterne'} auf ${targetIds.length} Bilder angewendet.`
            : `${r} ${r === 1 ? 'Stern' : 'Sterne'} vergeben.`);
        }
      }
      return;
    }

    // Card click → multi-select aware:
    //   Cmd/Ctrl-click → toggle this card in selection
    //   Shift-click    → range from anchor to clicked card (visible order)
    //   plain click    → replace selection with [this card]
    // Selection is UI state only — no saveToHistory(), no project-write.
    //
    // BUGFIX: clicking a <div tabindex="0"> does NOT auto-focus it in
    // modern browsers (only natively-focusable elements like <a>, <button>,
    // <input> self-focus on click). Without explicit .focus() the keydown
    // listener bound on #image-strip never sees the user's key events
    // because document.activeElement stays on <body>, outside the strip's
    // ancestor chain. Calling focus() here is the missing piece — every
    // Bildpool keyboard shortcut depends on it.
    const card = e.target.closest('.image-asset-card');
    if (card) {
      const id = card.dataset.assetId;
      // Job 4 (Zuhause): one empty frame is chosen, a plain tap puts the picture into it.
      const pick = !!window.WandBild && !!WandBild.picking;      // phone and tablet, job 110: "Auswählen" is what Cmd is with a mouse
      if (!pick && !e.metaKey && !e.ctrlKey && !e.shiftKey && window.WandHome && WandHome.fillTarget && WandHome.fillTarget() && WandHome.fill(id)) return;
      if (pick || e.metaKey || e.ctrlKey) {
        WandImagePool.toggleAssetSelection(id);
      } else if (e.shiftKey) {
        WandImagePool._rangeSelect(id);
      } else if (window.WandHome && WandHome.on() && state.ui.selectedAssetIds.size === 1 && state.ui.selectedAssetIds.has(id)) {
        WandImagePool.clearSelection();                  // a second tap lets go
      } else {
        WandImagePool.setSelectedAssets([id]);
      }
      WandImagePool.renderStrip();
      // By id: with "Noch nicht platziert" chosen the card may be gone.
      WandImagePool.focusAsset(id);
    }
  });

  // Double-click on a card: focus first frame using the image, or apply if exactly one frame selected.
  root.addEventListener('dblclick', (e) => {
    const card = e.target.closest('.image-asset-card');
    if (!card) return;
    const assetId = card.dataset.assetId;
    const usage = WandImagePool.getImageAssetUsage(assetId);
    if (usage.count > 0) {
      const firstFid = usage.frameIds[0];
      if (typeof selectFrame === 'function') selectFrame(firstFid);
      return;
    }
    const sel = state.selectedFrameIds || new Set();
    if (sel.size === 1) {
      const fid = [...sel][0];
      WandImagePool.applyAssetToFrame(assetId, fid);
      WandImagePool._toast('Bild auf Rahmen angewendet.');
    } else if (window.WandHang && WandHang.on()) {
      WandHang.one(assetId);
    } else {
      WandImagePool._toast('Wähle einen Rahmen, um dieses Bild dort anzuwenden.');
    }
  });

  // Right-click → professional asset-panel selection rule + context menu.
  //
  //   - If the right-clicked asset is already in the selection, KEEP the
  //     selection so the menu acts on the multi-select set.
  //   - If it is NOT in the selection, REPLACE the selection with just
  //     that asset (matches Finder, Figma, etc.).
  //
  // Selection changes here are UI state only — never write to history.
  root.addEventListener('contextmenu', (e) => {
    const card = e.target.closest('.image-asset-card');
    if (!card) return;
    e.preventDefault();
    const id = card.dataset.assetId;
    WandImagePool._ensureSelectionState();
    if (!state.ui.selectedAssetIds.has(id)) {
      WandImagePool.setSelectedAssets([id]);
      WandImagePool.renderStrip();
    }
    // Track the opener card so focus can return to it on close. We use the
    // asset id rather than the DOM element directly because renderStrip()
    // will rebuild the card after the selection change above.
    WandImagePool._contextMenuOpenerAssetId = id;
    WandImagePool._openContextMenu(id, e.clientX, e.clientY);
  });

  root._wandClickBound = true;
};
