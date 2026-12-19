// ===========================================================================
// WANDKOMPOSITION — Bildpool Legacy Migration
// ===========================================================================
// Owns the one-shot migration that converts legacy projects (where image
// data lived directly on `state.frames[i].imageId`) into the modern
// Bildpool model (`state.imageAssets[]` + `frame.imageAssetId`).
//
// Migration runs at app init time (called from `app.js` after
// `WandLocalImages.preloadProjectImages`) on every project load. It is
// idempotent — frames that already have `imageAssetId` are skipped, and
// frames whose `imageId` already maps to an existing asset reuse that
// asset rather than creating a duplicate.
//
// Per-frame logic (preserved verbatim):
//   1. If `frame.imageAssetId` is set, skip.
//   2. If `frame.imageId` is missing, skip (nothing to migrate).
//   3. If an existing asset already has the same `imageId`, link the
//      frame to it (`frame.imageAssetId = asset.id`).
//   4. Otherwise, build a minimal asset record from frame metadata:
//        • thumbnail comes from the frame's existing `thumbnailDataUrl`
//          if present, else generated lazily from the IndexedDB blob via
//          `WandImagePool.createImageThumbnail`,
//        • dimensions captured from the thumbnail when generated, else
//          left null,
//        • mimeType assumed `image/png` (the legacy export pipeline),
//        • fileName / displayName derived from the frame's `name`,
//        • sizeBytes = 0 (legacy projects didn't track this),
//        • timestamps both set to now.
//      Push to `state.imageAssets`, link the frame.
//
// It does NOT own:
//   • upload UI / thumbnail generation        — image-strip-upload.js
//   • renderStrip / re-render after migration — caller (app.js init)
//                                                handles render +
//                                                renderStrip after the
//                                                returned count is read
//   • normal asset deletion                   — image-strip-delete.js
//   • frame assignment UX                     — `applyAssetToFrame` in
//                                                image-strip.js
//   • history / undo                          — migration NEVER calls
//                                                `saveToHistory`. Legacy
//                                                project state is loaded
//                                                from JSON and migrated
//                                                in-place; the next user
//                                                edit creates the first
//                                                history entry.
//
// Returns:
//   • `Promise<number>` — count of newly-created assets (0 if nothing
//     to migrate). app.js logs `[Init] Migrated N legacy frame images
//     into Bildpool.` only when `created > 0`.
//
// Load order (index.html): MUST come AFTER `image-strip.js` (namespace,
// `_generateAssetId`, `ensureState`) and AFTER `image-strip-upload.js`
// (`createImageThumbnail`). Loaded BEFORE `app.js` so the init flow can
// call this helper. Defensive `window.WandImagePool ||= {}` guard keeps
// load-time errors away even if `image-strip.js` fails to load.
// ===========================================================================

window.WandImagePool = window.WandImagePool || {};

/**
 * Walk frames; create image assets for any legacy imageId without an asset.
 * Idempotent: safe to call on every project load.
 */
WandImagePool.migrateLegacyFrameImages = async function() {
  WandImagePool.ensureState();
  if (!Array.isArray(state.frames)) return 0;
  let created = 0;
  // Index by imageId so multiple frames sharing the same blob share the asset.
  const byImageId = new Map();
  for (const a of state.imageAssets) byImageId.set(a.imageId, a);

  for (const f of state.frames) {
    if (f.imageAssetId) continue;          // already linked
    if (!f.imageId) continue;              // nothing to migrate
    let asset = byImageId.get(f.imageId);
    if (!asset) {
      // Build a minimal asset record from frame metadata. Thumbnail is
      // either the frame's existing thumbnail (legacy) or generated lazily
      // from the IndexedDB blob.
      let thumb = f.thumbnailDataUrl || null;
      let widthPx = null, heightPx = null, aspect = 1;
      try {
        if (window.WandLocalImages) {
          const blob = await WandLocalImages.getImageBlob(f.imageId);
          if (blob && (!thumb || !thumb.startsWith('data:image'))) {
            const info = await WandImagePool.createImageThumbnail(blob);
            thumb = info.thumbnailDataUrl;
            widthPx = info.widthPx; heightPx = info.heightPx; aspect = info.aspectRatio;
          }
        }
      } catch (e) { /* keep going — thumbnail is best-effort */ }

      const now = new Date().toISOString();
      asset = {
        id:                WandImagePool._generateAssetId(),
        imageId:           f.imageId,
        fileName:          (f.name || 'Bild') + '.png',
        displayName:       f.name || 'Bild',
        mimeType:          'image/png',
        sizeBytes:         0,
        widthPx, heightPx, aspectRatio: aspect,
        thumbnailDataUrl:  thumb,
        createdAt:         now, updatedAt: now,
      };
      state.imageAssets.push(asset);
      byImageId.set(f.imageId, asset);
      created++;
    }
    f.imageAssetId = asset.id;
  }
  return created;
};
