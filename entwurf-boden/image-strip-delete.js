// ===========================================================================
// WANDKOMPOSITION — Bildpool Asset Deletion
// ===========================================================================
// Owns metadata deletion of image assets from the Bildpool. Three helpers,
// one chokepoint:
//
//   • `WandImagePool.deleteSelectedAssets()` — single chokepoint for every
//     UI deletion path (toolbar Delete button, keyboard Delete/Backspace,
//     context menu "Aus Bildpool löschen", Quick Look delete action).
//     Computes the group-aware confirm copy, dispatches to `deleteAssets`,
//     shows the inline undo toast.
//
//   • `WandImagePool.deleteAssets(ids, opts)` — bulk chokepoint. Detaches
//     every frame that uses any of the deleted assets (frames remain on
//     the wall, only the image binding is cleared), removes asset
//     metadata from `state.imageAssets`, clears the Bildpool selection,
//     commits ONE history step, calls `render` + `updateFrameEditor` +
//     `renderStrip` so the UI reflects all changes.
//
//   • `WandImagePool.removeImageAsset(id, opts)` — legacy single-asset
//     helper kept on `window` for back-compat. UI no longer calls it.
//
// What deletion does NOT touch (intentional, contractual):
//   • Frames: never deleted, only their image binding is cleared.
//   • IndexedDB blobs: NEVER physically deleted. The imageId stays valid
//     so undo can restore the asset metadata pointing at the same cached
//     blob in one snapshot step. `WandLocalImages.deleteImage(imageId)`
//     is intentionally NOT called here. A future post-save vacuum pass
//     owns physical blob cleanup once the undo history can no longer
//     reference deleted assets.
//   • Selection helpers: deletion calls `_ensureSelectionState` and
//     `clearSelection` via the `WandImagePool` namespace; selection
//     ownership stays in `image-strip.js`.
//
// Confirm copy (four variants, byte-identical to the inline implementation):
//   • single unused asset    → "Bild aus dem Bildpool löschen?"
//   • single used asset      → "Dieses Bild wird aktuell in einem Rahmen
//                              verwendet. Trotzdem aus dem Bildpool
//                              löschen?\n\nDer Rahmen bleibt bestehen,
//                              die Bildzuweisung wird entfernt."
//   • N unused assets        → "N Bilder aus dem Bildpool löschen?"
//   • N (M used)             → "N Bilder aus dem Bildpool löschen?\nM davon
//                              {wird|werden} aktuell in Rahmen verwendet.
//                              Die Rahmen bleiben bestehen, die
//                              Bildzuweisung wird entfernt."
//
// Undo toast: single click reversal via `WandImagePool.showUndoToast` →
// the existing global `undo()`. Wording: "Bild gelöscht" (single) or
// "N Bilder gelöscht" (multi). When `undo` is unavailable (defensive
// fallback), the plain `_toast` is used with a trailing period to match
// the rest of the toast wording style.
//
// Load order (index.html): MUST come AFTER `image-strip.js` so the
// namespace + selection / usage / asset-lookup helpers exist; AFTER
// `image-strip-toast.js` so `showUndoToast` / `_toast` resolve at parse
// time. Loaded BEFORE `image-strip-quicklook.js` and
// `image-strip-context-menu.js` so those modules see
// `deleteSelectedAssets` on the namespace at parse time. Defensive
// `window.WandImagePool ||= {}` keeps load-time errors away even if
// `image-strip.js` fails to load.
// ===========================================================================

window.WandImagePool = window.WandImagePool || {};

WandImagePool.removeImageAsset = function(assetId, opts = {}) {
  const asset = WandImagePool.getAsset(assetId);
  if (!asset) return { removed: false };
  const usage = WandImagePool.getImageAssetUsage(assetId);
  if (usage.count > 0 && !opts.confirm) {
    return { removed: false, needsConfirm: true, usage };
  }
  // Detach all frames using this asset
  for (const fid of usage.frameIds) {
    const f = state.frames.find(fr => fr.id === fid);
    if (!f) continue;
    f.imageAssetId    = null;
    f.imageId         = null;
    f.imageDataUrl    = null;
    f.thumbnailDataUrl = null;
    delete f.crop;
  }
  // Remove from pool
  state.imageAssets = state.imageAssets.filter(a => a.id !== assetId);
  if (opts.commitHistory !== false && typeof saveToHistory === 'function') saveToHistory();
  if (opts.silent !== true) {
    if (typeof render === 'function') render();
    if (typeof updateFrameEditor === 'function') updateFrameEditor();
    WandImagePool.renderStrip();
  }
  return { removed: true, usage };
};

/**
 * Bulk-delete a list of image-asset ids. Detaches every frame using any of
 * the deleted assets (frames remain on the wall, only the image binding is
 * cleared) and removes the asset metadata from state.imageAssets.
 *
 * Physical IndexedDB cleanup is intentionally deferred so undo can
 * restore deleted assets — `WandLocalImages.deleteImage(imageId)` is NOT
 * called here. The imageId stays valid, so the next undo simply re-adds
 * the asset metadata pointing at the same cached blob. A "vacuum" pass
 * that runs only after save (or after the undo history can no longer
 * reference deleted assets) is tracked as a separate follow-up.
 *
 * Single saveToHistory() at the end so undo restores ALL asset+frame
 * detachments in one step.
 */
WandImagePool.deleteAssets = function(assetIds, opts = {}) {
  if (!Array.isArray(assetIds) || assetIds.length === 0) return { removed: 0 };
  const ids = new Set(assetIds);
  let removed = 0;
  // Every layout variant: an inactive one must not keep a binding to a
  // deleted asset (WandWalls.allFrames = every variant of every wall).
  const frames = window.WandWalls ? WandWalls.allFrames(state) : state.frames;
  for (const f of frames) {
    // Frame uses one of the deleted assets via the new imageAssetId path,
    // OR via the legacy imageId path (asset.imageId === f.imageId).
    let detach = false;
    if (f.imageAssetId && ids.has(f.imageAssetId)) detach = true;
    if (!detach && f.imageId) {
      for (const aid of ids) {
        const a = WandImagePool.getAsset(aid);
        if (a && a.imageId && a.imageId === f.imageId) { detach = true; break; }
      }
    }
    if (detach) {
      f.imageAssetId    = null;
      f.imageId         = null;
      f.imageDataUrl    = null;
      f.thumbnailDataUrl = null;
      delete f.crop;
    }
  }
  const before = state.imageAssets.length;
  state.imageAssets = state.imageAssets.filter(a => !ids.has(a.id));
  removed = before - state.imageAssets.length;

  WandImagePool.clearSelection();

  if (opts.commitHistory !== false && typeof saveToHistory === 'function') saveToHistory();
  if (opts.silent !== true) {
    if (typeof render === 'function') render();
    if (typeof updateFrameEditor === 'function') updateFrameEditor();
    WandImagePool.renderStrip();
  }
  return { removed };
};

/** True when a frame of an inactive layout variant uses one of the assets. */
WandImagePool._usedInOtherVariants = function(assetIds) {
  if (!window.WandVariants) return false;
  const ids = new Set(assetIds);
  const imageIds = new Set(assetIds.map(id => (WandImagePool.getAsset(id) || {}).imageId).filter(Boolean));
  // Everything that is not on screen: other variants and closed walls.
  const live = new Set(state.frames);
  for (const f of (window.WandWalls ? WandWalls.allFrames(state) : WandVariants.allFrames(state))) {
    if (live.has(f) || !f) continue;
    if ((f.imageAssetId && ids.has(f.imageAssetId)) || (f.imageId && imageIds.has(f.imageId))) return true;
  }
  return false;
};

/**
 * Confirm + delete every currently-selected Bildpool asset. Builds a
 * group-aware confirm copy so the user knows whether/which assets are
 * still referenced by frames before proceeding.
 *
 * Single entry point for the toolbar Delete button and the Bildpool
 * keyboard delete (Delete/Backspace).
 */
WandImagePool.deleteSelectedAssets = function() {
  WandImagePool._ensureSelectionState();
  const ids = [...state.ui.selectedAssetIds];
  if (ids.length === 0) return { removed: 0, confirmed: false };

  // Tally usage across the selection (per-asset, not per-frame, so two
  // frames using one asset count as one "used asset").
  let usedCount = 0;
  for (const aid of ids) {
    const u = WandImagePool.getImageAssetUsage(aid);
    if (u.count > 0) usedCount++;
  }
  const total = ids.length;

  // Confirm copy — four variants per the brief.
  let msg;
  if (total === 1 && usedCount === 0) {
    msg = 'Bild aus dem Bildpool löschen?';
  } else if (total === 1 && usedCount === 1) {
    msg = 'Dieses Bild wird aktuell in einem Rahmen verwendet. Trotzdem aus dem Bildpool löschen?\n\nDer Rahmen bleibt bestehen, die Bildzuweisung wird entfernt.';
  } else if (usedCount === 0) {
    msg = `${total} Bilder aus dem Bildpool löschen?`;
  } else {
    msg = `${total} Bilder aus dem Bildpool löschen?\n${usedCount} davon ${usedCount === 1 ? 'wird' : 'werden'} aktuell in Rahmen verwendet. Die Rahmen bleiben bestehen, die Bildzuweisung wird entfernt.`;
  }

  // Frames of inactive layout variants: undo only covers the wall, so say so.
  const elsewhere = WandImagePool._usedInOtherVariants(ids);
  if (elsewhere) {
    msg += '\n\nAuch in einer anderen Variante oder Wand verwendet — dort wird die Bildzuweisung ebenfalls entfernt (nicht rückgängig zu machen).';
  }

  msg = WandWords.say(msg);                              // counts only, no names in it
  // Zuhause asks only where undo could not bring everything back.
  const quiet = !elsewhere && !!(window.WandHome && WandHome.on());
  if (!quiet) {
    let done = null;                                                 // a test's window.confirm answers at once
    WandDialogs.ask(msg, { title: total === 1 ? 'Bild löschen?' : `${total} Bilder löschen?`, buttons: [{ id: 'ok', label: total === 1 ? 'Bild löschen' : `${total} Bilder löschen`, kind: 'danger' }] },
      a => { done = a === 'ok' ? _ipDelete(ids) : { removed: 0, confirmed: false }; });
    return done || { removed: 0, confirmed: false, asking: true };
  }
  return _ipDelete(ids);
};

function _ipDelete(ids) {
  const result = WandImagePool.deleteAssets(ids);
  // Inline undo affordance — single click reversal so users do not have
  // to find Cmd+Z. Routes through the existing global undo() so frame
  // detachments restore from the same snapshot in one step.
  const undoFn = (typeof undo === 'function') ? undo : null;
  const message = result.removed === 1 ? 'Bild gelöscht' : `${result.removed} Bilder gelöscht`;
  if (undoFn) {
    WandImagePool.showUndoToast(message, undoFn);
  } else {
    WandImagePool._toast(message + '.');
  }
  return { ...result, confirmed: true };
}
