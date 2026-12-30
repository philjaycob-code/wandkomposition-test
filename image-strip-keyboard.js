window.WandImagePool = window.WandImagePool || {};
WandImagePool.bindStripKeyboard = function(root) {
if (!root || root._wandKeyboardBound) return;
root.addEventListener('keydown', (e) => {
const t = e.target;
const isFormField = WandImagePool.isEditableTarget(t);
const focusedCard = (t && t.classList && t.classList.contains('image-asset-card')) ? t : null;
if (!isFormField && (e.key === 'ArrowRight' || e.key === 'ArrowLeft' ||
e.key === 'Home' || e.key === 'End')) {
if (e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); WandImagePool._focusVisibleCardByDelta(+1); return; }
if (e.key === 'ArrowLeft')  { e.preventDefault(); e.stopPropagation(); WandImagePool._focusVisibleCardByDelta(-1); return; }
if (e.key === 'Home')       { e.preventDefault(); e.stopPropagation(); WandImagePool._focusVisibleCardAtEdge('first'); return; }
if (e.key === 'End')        { e.preventDefault(); e.stopPropagation(); WandImagePool._focusVisibleCardAtEdge('last');  return; }
}
if (!isFormField && e.key === 'Enter' && e.shiftKey && focusedCard && focusedCard.querySelector('.image-asset-hang')) {
e.preventDefault(); e.stopPropagation();
const id = focusedCard.dataset.assetId;
WandHang.one(id); WandImagePool.focusAsset(id);
return;
}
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
if (!isFormField && (e.key === ' ' || e.code === 'Space') && focusedCard) {
e.preventDefault();
e.stopPropagation();
WandImagePool.openQuickLook(focusedCard.dataset.assetId);
return;
}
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
if (focusedId) WandImagePool.focusAsset(focusedId);
return;
}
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
? WandWords.or(`${targetIds.length} Bilder haben keine Sterne mehr.`, `Bewertung auf ${targetIds.length} Bildern entfernt.`)
: WandWords.or('Sterne gelöscht.', 'Bewertung entfernt.'));
} else {
WandImagePool._toast(targetIds.length > 1
? WandWords.or(`${targetIds.length} Bilder haben ${r} ${r === 1 ? 'Stern' : 'Sterne'}.`, `${r} ${r === 1 ? 'Stern' : 'Sterne'} auf ${targetIds.length} Bilder angewendet.`)
: `${r} ${r === 1 ? 'Stern' : 'Sterne'} vergeben.`);
}
}
if (focusedId) WandImagePool.focusAsset(focusedId);
return;
}
if ((e.key === 'a' || e.key === 'A') && (e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey) {
if (isFormField) return; // preserve native select-all in form fields
const ids = WandImagePool.getVisibleAssetIds();
if (ids.length === 0) return;
e.preventDefault();
e.stopPropagation();
const focusedId = focusedCard ? focusedCard.dataset.assetId : ids[0];
WandImagePool.setSelectedAssets(ids);
WandImagePool.renderStrip();
WandImagePool.focusAsset(focusedId);
}
});
root._wandKeyboardBound = true;
};
