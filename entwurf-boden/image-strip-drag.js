// ===========================================================================
// WANDKOMPOSITION — Bildpool Asset Drag/Drop
// ===========================================================================
// Owns the user gesture of dragging an existing Bildpool asset card onto a
// frame on the canvas. Two halves of the same gesture, both moved here:
//
//   • SOURCE side (Bildpool strip): `bindAssetDragSource(root)` binds
//     `dragstart` / `dragend` on the strip element. Dragstart populates
//     `e.dataTransfer` with the asset id (custom MIME + text/plain
//     fallback) and stamps `WandImagePool._dragAssetId` so the canvas
//     drop target can resolve the asset before `dataTransfer.getData`
//     becomes available (some browsers reveal getData only on drop).
//
//   • TARGET side (canvas SVG): `attachCanvasDropTarget(svg)` binds
//     `dragover` / `dragleave` / `drop` on the wall SVG. Drop walks
//     `e.target.closest('[data-frame-id]')` to resolve the frame, then
//     routes the assignment through `WandImagePool.applyAssetToFrame`
//     (which stays in `image-strip.js` — frame metadata writes are a
//     core responsibility, not drag/drop).
//
// It does NOT own:
//   • desktop file drop into the Bildpool strip — that listener stays
//     in `image-strip.js` and routes through
//     `WandImagePool.handleImageFiles` (image-strip-upload.js).
//   • file upload / ingestion / thumbnail creation — image-strip-upload.js.
//   • frame image assignment internals (`applyAssetToFrame`) —
//     image-strip.js.
//   • Quick Look "Auf Rahmen anwenden" or context menu "Auf
//     ausgewählten Rahmen anwenden" — those route through
//     `applyAssetToFrame` directly without dragging.
//
// State slot:
//   • `WandImagePool._dragAssetId` — mirrors the asset id that's
//     currently being dragged. Cleared on `dragend`. The redundancy
//     vs. `e.dataTransfer.getData(...)` is intentional: some browsers
//     restrict `getData` to `drop` events only (security model), so
//     the in-memory mirror lets `dragover` decide drop-effect + hover
//     styling without reading the DataTransfer.
//
// Idempotency:
//   • Both binders set a flag on the bound element
//     (`root._wandAssetDragBound`, `svg._wandPoolDropBound`) so a
//     re-call from a re-render or re-init cannot double-bind.
//
// Load order (index.html): MUST come AFTER `image-strip.js` so the
// `WandImagePool` namespace and `applyAssetToFrame` exist; AFTER
// `image-strip-toast.js` so callers can reach `_toast`. Defensive
// `window.WandImagePool ||= {}` keeps load-time errors away even if
// `image-strip.js` fails to load.
// ===========================================================================

window.WandImagePool = window.WandImagePool || {};

WandImagePool.bindAssetDragSource = function(root) {
  if (!root || root._wandAssetDragBound) return;

  // Drag start from a thumbnail. Bail out if the user grabbed a star
  // rating button — the stars are inside the draggable card so a naive
  // closest() match would otherwise turn a mis-aimed drag into a
  // ghost-image drag of the asset.
  root.addEventListener('dragstart', (e) => {
    if (e.target.closest('.image-asset-star, .image-asset-stars')) {
      e.preventDefault();
      return;
    }
    const card = e.target.closest('.image-asset-card, .bo-pic');      // .bo-pic: a picture on the floor (home-boden.js)
    if (!card) return;
    e.dataTransfer.effectAllowed = 'copy';
    try { e.dataTransfer.setData('application/x-wand-asset-id', card.dataset.assetId); } catch {}
    try { e.dataTransfer.setData('text/plain', card.dataset.assetId); } catch {}
    WandImagePool._dragAssetId = card.dataset.assetId;
    document.body.classList.add('wand-asset-dragging');
  });
  root.addEventListener('dragend', () => {
    WandImagePool._dragAssetId = null;
    document.body.classList.remove('wand-asset-dragging');
  });

  root._wandAssetDragBound = true;
};

// ===========================================================================
// DROP ON FRAME — wired by app.js render() through dataset.assetId hand-off.
// We attach a single listener on the SVG canvas after each render that
// inspects e.dataTransfer to find an asset id, then maps the event target's
// nearest data-frame-id to a frame.
// ===========================================================================

WandImagePool.attachCanvasDropTarget = function(svg) {
  if (!svg || svg._wandPoolDropBound) return;
  svg.addEventListener('dragover', (e) => {
    if (!WandImagePool._dragAssetId &&
        !(e.dataTransfer && e.dataTransfer.types && e.dataTransfer.types.includes('application/x-wand-asset-id'))) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
    const fg = e.target.closest('[data-frame-id]');
    if (fg) fg.classList.add('frame-drop-hover');
  });
  svg.addEventListener('dragleave', (e) => {
    const fg = e.target.closest('[data-frame-id]');
    if (fg) fg.classList.remove('frame-drop-hover');
  });
  svg.addEventListener('drop', (e) => {
    let assetId = WandImagePool._dragAssetId;
    if (!assetId && e.dataTransfer) {
      try { assetId = e.dataTransfer.getData('application/x-wand-asset-id') || null; } catch {}
      if (!assetId) { try { assetId = e.dataTransfer.getData('text/plain') || null; } catch {} }
    }
    if (!assetId) return;
    e.preventDefault();
    const fg = e.target.closest('[data-frame-id]');
    document.querySelectorAll('.frame-drop-hover').forEach(el => el.classList.remove('frame-drop-hover'));
    if (!fg && window.WandHang && WandHang.on()) {          // dropped on the bare wall: it hangs there
      const p = getSvgPoint(e);
      WandHang.one(assetId, { at: toWall(p.x, p.y) });
      return;
    }
    if (!fg) {
      WandImagePool._toast('Ziehe das Bild auf einen Rahmen.');
      return;
    }
    const frameId = fg.getAttribute('data-frame-id');
    if (WandImagePool.applyAssetToFrame(assetId, frameId)) {
      WandImagePool._toast('Bild auf Rahmen angewendet.');
    }
  });
  svg._wandPoolDropBound = true;
};
