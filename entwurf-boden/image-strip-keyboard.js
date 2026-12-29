// ===========================================================================
// WANDKOMPOSITION — Bildpool Keyboard Handler
// ===========================================================================
// Owns keydown behavior for the Bildpool strip. One listener bound on
// `#image-strip`, idempotent via `root._wandKeyboardBound`. The handler
// delegates to existing helpers via `WandImagePool.*` and never mutates
// project state directly. Click handling, contextmenu listener, drag
// handlers, upload binding, and the desktop file-drop listener all stay
// in `image-strip.js` (`_bindStripEvents`).
//
// Listener scope:
//   • Bound on `#image-strip` (the strip element), NOT on `document`.
//     Bildpool keyboard shortcuts only fire when focus is inside the
//     strip — anywhere else, the canvas-level global keydown handler
//     in `app.js` owns the gesture. The Bildpool listener
//     `stopPropagation()`s only on branches that actually act so the
//     global handler doesn't double-fire.
//
// Editable-target guard:
//   • `WandImagePool.isEditableTarget(target)` (which delegates to
//     `WandKeyboard.isEditableTarget`) returns true for input /
//     textarea / select / contentEditable targets. Branches that gate
//     on `!isFormField` preserve native typing for those targets.
//   • Branches that DO NOT gate (Delete/Backspace at the top of their
//     block, Escape at the top of theirs) preserve existing behavior
//     verbatim. The Bildpool today has no form fields inside its
//     container, so the gate is academic — but extracted as-is to keep
//     this a mechanical move.
//
// Branch summary (all preserved verbatim, byte-for-byte):
//
//   • Arrow nav (Right / Left / Home / End)
//       — focus moves only, selection unchanged
//       — `_focusVisibleCardByDelta(±1)` / `_focusVisibleCardAtEdge('first'|'last')`
//       — preventDefault + stopPropagation
//       — gated by `!isFormField`
//
//   • Enter on focused card
//       — `setSelectedAssets([id])` + `renderStrip()` + `focusAsset(id)`
//       — gated by `!isFormField` AND focused card present
//
//   • Space on focused card
//       — `openQuickLook(id)`
//       — preventDefault (no page scroll) + stopPropagation
//       — gated by `!isFormField` AND focused card present
//       — does NOT change selection (Enter sets selection, Space previews)
//
//   • Shift+F10 / ContextMenu key
//       — opens context menu on focused card with selection-replace-
//         unless-already-in-selection rule (mirrors right-click)
//       — anchors menu near card rect (left+8, bottom+4)
//       — sets `WandImagePool._contextMenuOpenerAssetId` so the menu's
//         focus-restoration on close points at the right card
//       — gated by `!isFormField` AND focused card present
//
//   • Delete / Backspace
//       — `deleteSelectedAssets()` (which shows the undo toast)
//       — bails out when `selectedAssetIds.size === 0`
//       — preventDefault + stopPropagation when acting
//
//   • Escape
//       — `clearSelection()` + `renderStrip()` + `focusAsset(focusedId)`
//       — bails out when `selectedAssetIds.size === 0`
//       — preventDefault + stopPropagation when acting
//
//   • 0–5 rating (Lightroom-style)
//       — gated by `!isFormField` AND no modifier keys
//         (Cmd/Ctrl/Alt/Shift) so `Cmd/Ctrl+0` (canvas zoom-100) is
//         NOT hijacked
//       — target set: selection if non-empty, else focused card
//       — `setRatingForAssets(targetIds, r)` + count-aware toast
//       — `focusAsset(focusedId)` after to keep keyboard nav alive
//         (renderStrip detaches the focused node)
//
//   • Cmd/Ctrl+A
//       — `getVisibleAssetIds()` + `setSelectedAssets(ids)` + render
//       — preserves native select-all in form fields (in-handler
//         `isFormField` short-circuit)
//
// It does NOT:
//   • bind `document.keydown` — that's the canvas-level handler in app.js
//   • own click delegation, dragstart/dragend, upload button
//   • mutate state directly — every state change routes through helpers
//   • render the strip itself
//   • add capture-phase handling
//   • introduce a focus trap
//   • change Tab behavior or roving-tabindex semantics
//
// Public API:
//   • `WandImagePool.bindStripKeyboard(root)` — attach the keydown
//     listener once to `root` (the strip element). Idempotent via
//     `root._wandKeyboardBound`. No-op if `root` is missing.
//
// Load order (index.html): MUST come AFTER every helper this module
// calls — focus, selection, rating, delete, lookup (transitively),
// Quick Look, context menu, toast. Loaded BEFORE `app.js` because
// `_bindStripEvents` (called from init via `renderStrip`) delegates the
// keydown binding here. Defensive `window.WandImagePool ||= {}` keeps
// load-time errors away even if `image-strip.js` fails to load.
// ===========================================================================

window.WandImagePool = window.WandImagePool || {};

WandImagePool.bindStripKeyboard = function(root) {
  if (!root || root._wandKeyboardBound) return;

  // Keyboard handling for the Bildpool — only fires when focus is inside
  // #image-strip (cards have tabindex=0). We stopPropagation() so the
  // canvas-level document keydown handler does not also fire (delete /
  // Cmd+A / numeric keys would otherwise leak into canvas shortcuts).
  //
  // Native select-all + native typing in form fields
  // (input/textarea/select/contenteditable) is preserved by checking the
  // event target before claiming any of these shortcuts.
  //
  // Phase 1 model:
  //   - Arrow keys / Home / End move FOCUS across visible cards.
  //   - Enter SELECTS the focused card (mirrors a plain click).
  //   - Space is RESERVED for Bild Quick Look (Phase 4) — preventDefault
  //     today so the page does not scroll while the surface is wired up.
  //   - Shift+F10 + ContextMenu key open the same context menu as
  //     right-click, with the same selection-replace-if-not-selected rule.
  root.addEventListener('keydown', (e) => {
    const t = e.target;
    const isFormField = WandImagePool.isEditableTarget(t);
    const focusedCard = (t && t.classList && t.classList.contains('image-asset-card')) ? t : null;

    // ── Arrow navigation across visible (filtered) cards. Focus moves
    // only — selection stays put.
    if (!isFormField && (e.key === 'ArrowRight' || e.key === 'ArrowLeft' ||
                         e.key === 'Home' || e.key === 'End')) {
      // Only act when focus is actually on a card OR on the strip root.
      // (Inside a form field this branch is skipped above; inside the
      // toolbar we still want keyboard nav to work, so we permit it.)
      if (e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); WandImagePool._focusVisibleCardByDelta(+1); return; }
      if (e.key === 'ArrowLeft')  { e.preventDefault(); e.stopPropagation(); WandImagePool._focusVisibleCardByDelta(-1); return; }
      if (e.key === 'Home')       { e.preventDefault(); e.stopPropagation(); WandImagePool._focusVisibleCardAtEdge('first'); return; }
      if (e.key === 'End')        { e.preventDefault(); e.stopPropagation(); WandImagePool._focusVisibleCardAtEdge('last');  return; }
    }

    // ── Shift+Enter: hang a picture that hangs nowhere (Zuhause; the mouse has "Platzieren" on the card).
    if (!isFormField && e.key === 'Enter' && e.shiftKey && focusedCard && focusedCard.querySelector('.image-asset-hang')) {
      e.preventDefault(); e.stopPropagation();
      const id = focusedCard.dataset.assetId;
      WandHang.one(id); WandImagePool.focusAsset(id);
      return;
    }

    // ── Enter on a focused card: replace selection with that card.
    if (!isFormField && e.key === 'Enter' && focusedCard) {
      e.preventDefault();
      e.stopPropagation();
      const id = focusedCard.dataset.assetId;
      if (window.WandHome && WandHome.fillTarget && WandHome.fillTarget() && WandHome.fill(id)) return;     // job 6: as a tap, into the chosen empty frame
      WandImagePool.setSelectedAssets([id]);
      WandImagePool.renderStrip();
      WandImagePool.focusAsset(id);
      return;
    }

    // ── Space → Bild Quick Look / Preview (Phase 4).
    // Selection is intentionally NOT changed — Space is a viewer gesture,
    // not a selection gesture (Enter sets selection, Space previews).
    if (!isFormField && (e.key === ' ' || e.code === 'Space') && focusedCard) {
      e.preventDefault();
      e.stopPropagation();
      WandImagePool.openQuickLook(focusedCard.dataset.assetId);
      return;
    }

    // ── Shift+F10 / ContextMenu key → open context menu on focused card.
    // Selection rule mirrors right-click: replace selection unless the
    // focused card is already in the selection.
    const isShiftF10 = (e.shiftKey && e.key === 'F10');
    const isContextKey = (e.key === 'ContextMenu');
    if (!isFormField && (isShiftF10 || isContextKey) && focusedCard) {
      e.preventDefault();
      e.stopPropagation();
      const id = focusedCard.dataset.assetId;
      WandImagePool._ensureSelectionState();
      if (!state.ui.selectedAssetIds.has(id)) {
        WandImagePool.setSelectedAssets([id]);
        WandImagePool.renderStrip();
      }
      WandImagePool._contextMenuOpenerAssetId = id;
      // Anchor the menu near the card. Inset a few px so it visually
      // attaches to the card rather than appearing on top of it.
      const r = (document.querySelector(`.image-asset-card[data-asset-id="${CSS.escape(id)}"]`) || focusedCard).getBoundingClientRect();
      WandImagePool._openContextMenu(id, r.left + 8, r.bottom + 4);
      return;
    }

    if (e.key === 'Delete' || e.key === 'Backspace') {
      WandImagePool._ensureSelectionState();
      if (state.ui.selectedAssetIds.size === 0) return;
      e.preventDefault();
      e.stopPropagation();
      WandImagePool.deleteSelectedAssets();
      return;
    }
    if (e.key === 'Escape') {
      WandImagePool._ensureSelectionState();
      if (state.ui.selectedAssetIds.size === 0) return;
      e.preventDefault();
      e.stopPropagation();
      const focusedId = focusedCard ? focusedCard.dataset.assetId : null;
      WandImagePool.clearSelection();
      WandImagePool.renderStrip();
      // Keep keyboard navigation alive — refocus the card the user was
      // on so subsequent Arrow keys / Space / etc. still reach the strip.
      if (focusedId) WandImagePool.focusAsset(focusedId);
      return;
    }
    // ── Lightroom-style rating shortcuts: 0–5 set rating on the current
    // target set (selection if non-empty, else focused asset). Skipped
    // inside form fields and when modifier keys are held (Cmd/Ctrl+0
    // is the canvas zoom-100 shortcut and must not be hijacked).
    if (!isFormField &&
        !e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey &&
        /^[0-5]$/.test(e.key)) {
      WandImagePool._ensureSelectionState();
      const focusedId = focusedCard ? focusedCard.dataset.assetId : null;
      const targetIds = (state.ui.selectedAssetIds.size > 0)
        ? [...state.ui.selectedAssetIds]
        : (focusedId ? [focusedId] : []);
      if (targetIds.length === 0) return;
      e.preventDefault();
      e.stopPropagation();
      const r = parseInt(e.key, 10);
      const result = WandImagePool.setRatingForAssets(targetIds, r);
      if (result.changed > 0) {
        if (r === 0) {
          WandImagePool._toast(targetIds.length > 1
            ? `Bewertung auf ${targetIds.length} Bildern entfernt.`
            : 'Bewertung entfernt.');
        } else {
          WandImagePool._toast(targetIds.length > 1
            ? `${r} ${r === 1 ? 'Stern' : 'Sterne'} auf ${targetIds.length} Bilder angewendet.`
            : `${r} ${r === 1 ? 'Stern' : 'Sterne'} vergeben.`);
        }
      }
      // Restore focus on the same card the user was on so the NEXT key
      // (e.g. ArrowRight after rating) still routes through the strip
      // listener. setRatingForAssets() called renderStrip() which
      // detached the focused node.
      if (focusedId) WandImagePool.focusAsset(focusedId);
      return;
    }

    // Cmd/Ctrl+A → select all visible Bildpool assets.
    if ((e.key === 'a' || e.key === 'A') && (e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey) {
      if (isFormField) return; // preserve native select-all in form fields
      const ids = WandImagePool.getVisibleAssetIds();
      if (ids.length === 0) return;
      e.preventDefault();
      e.stopPropagation();
      const focusedId = focusedCard ? focusedCard.dataset.assetId : ids[0];
      WandImagePool.setSelectedAssets(ids);
      WandImagePool.renderStrip();
      // renderStrip detached the focused card; refocus so the next key
      // (typically Escape, ArrowRight, or 0–5) routes through the strip.
      WandImagePool.focusAsset(focusedId);
    }
  });

  root._wandKeyboardBound = true;
};
