window.WandImagePool = window.WandImagePool || {};
WandImagePool.isAssetCardTarget = function(target) {
return !!(target && target.closest && target.closest('.image-asset-card'));
};
WandImagePool.focusAsset = function(assetId) {
if (!assetId) return;
requestAnimationFrame(() => {
const card = document.querySelector(`.image-asset-card[data-asset-id="${CSS.escape(assetId)}"]`);
if (card && typeof card.focus === 'function') card.focus({ preventScroll: true });
});
};
