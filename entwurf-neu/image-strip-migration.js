window.WandImagePool = window.WandImagePool || {};
WandImagePool.migrateLegacyFrameImages = async function() {
WandImagePool.ensureState();
if (!Array.isArray(state.frames)) return 0;
let created = 0;
const byImageId = new Map();
for (const a of state.imageAssets) byImageId.set(a.imageId, a);
for (const f of state.frames) {
if (f.imageAssetId) continue;          // already linked
if (!f.imageId) continue;              // nothing to migrate
let asset = byImageId.get(f.imageId);
if (!asset) {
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
