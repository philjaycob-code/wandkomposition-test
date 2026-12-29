// ===========================================================================
// WANDKOMPOSITION — Bildpool Asset Lookup
// ===========================================================================
// Owns read-only lookup, usage, and status helpers for image assets.
// Four pure helpers, all on `WandImagePool`:
//
//   • `getAsset(assetId)`             — returns the asset object whose
//                                        `id === assetId`, or null.
//   • `getAssetByImageId(imageId)`    — returns the asset whose
//                                        `imageId` matches (legacy path
//                                        for frame-image lookups), or null.
//   • `getImageAssetUsage(assetId)`   — returns `{ frameIds, count }`
//                                        across `state.frames` using
//                                        BOTH the new `frame.imageAssetId`
//                                        path AND the legacy
//                                        `frame.imageId === asset.imageId`
//                                        path (only when the frame has
//                                        no `imageAssetId` set).
//   • `getImageAssetStatus(assetId)`  — returns `'missing' | 'used' | 'unused'`.
//                                        `'missing'` when the asset
//                                        doesn't exist OR when both the
//                                        `thumbnailDataUrl` is empty AND
//                                        the in-memory Object URL cache
//                                        has no entry for the asset's
//                                        `imageId`. Otherwise returns
//                                        `'used'` when usage count > 0,
//                                        else `'unused'`.
//
// It does NOT:
//   • mutate state (project state stays read-only)
//   • render UI (no DOM, no template strings)
//   • call `saveToHistory`
//   • touch IndexedDB (the only `WandLocalImages` call is the
//     synchronous in-memory cache lookup `getCachedObjectUrl(imageId)`,
//     which is purely a Map lookup — see local-image-store.js:670)
//   • emit toasts or console output
//   • know about selection, rating, deletion, drag, or rendering
//
// Consumers (24 cross-module callers, all reach via namespace):
//   • image-strip.js — frame assignment, focus helpers, render pipeline,
//     `_renderCard` badges, contextmenu rule check
//   • image-strip-rating.js — `_filterAssets` status × rating filter
//   • image-strip-delete.js — `removeImageAsset` usage check, `deleteAssets`
//     legacy `imageId` detach loop, `deleteSelectedAssets` confirm count
//   • image-strip-quicklook.js — Quick Look open path, status badge,
//     usage label
//   • image-strip-context-menu.js — "Verwendete Rahmen auswählen" label
//     + apply branch
//   • app.js — render loop frame → asset lookup, deletion side-effects
//
// Status semantics preserved verbatim. The `'missing'` branch trusts
// the cache, not IndexedDB — meaning a project with valid blobs that
// were never preloaded via `WandLocalImages.preloadProjectImages` would
// briefly report `'missing'` until preload completes. This matches
// existing behavior; do not "fix" it in this refactor pass.
//
// Load order (index.html): MUST come immediately AFTER `image-strip.js`
// so the namespace + `state` exist; BEFORE every other strip module
// because all of them consume these helpers. Defensive
// `window.WandImagePool ||= {}` guard at the top of the new module.
// ===========================================================================

window.WandImagePool = window.WandImagePool || {};

WandImagePool.getAsset = function(assetId) {
  if (!window.state || !Array.isArray(state.imageAssets)) return null;
  return state.imageAssets.find(a => a.id === assetId) || null;
};

WandImagePool.getAssetByImageId = function(imageId) {
  if (!window.state || !Array.isArray(state.imageAssets) || !imageId) return null;
  return state.imageAssets.find(a => a.imageId === imageId) || null;
};

/**
 * Return the frame ids currently using an image asset.
 * Resolution: a frame "uses" an asset when frame.imageAssetId matches OR
 * the frame's legacy imageId equals the asset's imageId.
 */
WandImagePool.getImageAssetUsage = function(assetId) {
  if (!window.state || !state.frames) return { frameIds: [], count: 0 };
  const asset = WandImagePool.getAsset(assetId);
  const frameIds = [];
  for (const f of state.frames) {
    if (f.imageAssetId === assetId) { frameIds.push(f.id); continue; }
    if (asset && asset.imageId && f.imageId === asset.imageId && !f.imageAssetId) {
      frameIds.push(f.id);
    }
  }
  return { frameIds, count: frameIds.length };
};

/** "unused" | "used" | "missing" */
WandImagePool.getImageAssetStatus = function(assetId) {
  const a = WandImagePool.getAsset(assetId);
  if (!a) return 'missing';
  // Missing blob check: if cache says no URL and no thumbnail at all, treat as missing.
  if (!a.thumbnailDataUrl && window.WandLocalImages && !WandLocalImages.getCachedObjectUrl(a.imageId)) {
    return 'missing';
  }
  const { count } = WandImagePool.getImageAssetUsage(assetId);
  return count > 0 ? 'used' : 'unused';
};
