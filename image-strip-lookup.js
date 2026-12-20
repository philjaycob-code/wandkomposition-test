window.WandImagePool = window.WandImagePool || {};
WandImagePool.getAsset = function(assetId) {
if (!window.state || !Array.isArray(state.imageAssets)) return null;
return state.imageAssets.find(a => a.id === assetId) || null;
};
WandImagePool.getAssetByImageId = function(imageId) {
if (!window.state || !Array.isArray(state.imageAssets) || !imageId) return null;
return state.imageAssets.find(a => a.imageId === imageId) || null;
};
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
WandImagePool.getImageAssetStatus = function(assetId) {
const a = WandImagePool.getAsset(assetId);
if (!a) return 'missing';
if (!a.thumbnailDataUrl && window.WandLocalImages && !WandLocalImages.getCachedObjectUrl(a.imageId)) {
return 'missing';
}
const { count } = WandImagePool.getImageAssetUsage(assetId);
return count > 0 ? 'used' : 'unused';
};
