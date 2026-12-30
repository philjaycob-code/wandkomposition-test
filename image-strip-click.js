window.WandImagePool = window.WandImagePool || {};
WandImagePool.bindStripClicks = function(root) {
if (!root || root._wandClickBound) return;
root.addEventListener('click', (e) => {
const toggleBtn = e.target.closest('.image-strip-toggle');
if (toggleBtn) {
WandImagePool.toggleStrip();
return;
}
const hang = e.target.closest('.image-asset-hang');
if (hang && !(window.WandHome && WandHome._swapFor)) { WandHang.one(hang.closest('.image-asset-card').dataset.assetId); return; }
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
? WandWords.or(`${targetIds.length} Bilder haben ${r} ${r === 1 ? 'Stern' : 'Sterne'}.`, `${r} ${r === 1 ? 'Stern' : 'Sterne'} auf ${targetIds.length} Bilder angewendet.`)
: `${r} ${r === 1 ? 'Stern' : 'Sterne'} vergeben.`);
}
}
return;
}
const card = e.target.closest('.image-asset-card');
if (card) {
const id = card.dataset.assetId;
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
WandImagePool.focusAsset(id);
}
});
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
WandImagePool._toast(WandWords.or('Das Bild ist im Rahmen.', 'Bild auf Rahmen angewendet.'));
} else if (window.WandHang && WandHang.on()) {
WandHang.one(assetId);
} else {
WandImagePool._toast(WandWords.or('Wähl dafür genau einen Rahmen.', 'Wähle einen Rahmen, um dieses Bild dort anzuwenden.'));
}
});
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
WandImagePool._contextMenuOpenerAssetId = id;
WandImagePool._openContextMenu(id, e.clientX, e.clientY);
});
root._wandClickBound = true;
};
