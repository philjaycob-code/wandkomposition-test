window.WandImagePool = window.WandImagePool || {};
WandImagePool.bindAssetDragSource = function(root) {
if (!root || root._wandAssetDragBound) return;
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
WandImagePool._toast(WandWords.or('Zieh das Bild auf einen Rahmen.', 'Ziehe das Bild auf einen Rahmen.'));
return;
}
const frameId = fg.getAttribute('data-frame-id');
if (WandImagePool.applyAssetToFrame(assetId, frameId)) {
WandImagePool._toast(WandWords.or('Das Bild ist im Rahmen.', 'Bild auf Rahmen angewendet.'));
}
});
svg._wandPoolDropBound = true;
};
