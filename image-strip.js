window.WandImagePool = window.WandImagePool || {};
const _POOL_LSK_EXPANDED = (window.WandConstants && WandConstants.LS_KEYS && WandConstants.LS_KEYS.UI_IMAGE_STRIP_OPEN)
|| 'wandkomposition.imageStripExpanded';
WandImagePool._nextAssetSeq = 1;
WandImagePool._generateAssetId = function() {
return 'ia_' + Date.now().toString(36) + '_' + (WandImagePool._nextAssetSeq++).toString(36);
};
WandImagePool.ensureState = function() {
if (!window.state) return;
if (!Array.isArray(state.imageAssets)) state.imageAssets = [];
if (!state.ui) state.ui = {};
if (!state.ui.imageStripFilter) state.ui.imageStripFilter = 'all';
if (typeof state.ui.imageStripRatingMin !== 'number') state.ui.imageStripRatingMin = 0;
if (typeof state.ui.imageStripExpanded !== 'boolean') {
try { state.ui.imageStripExpanded = localStorage.getItem(_POOL_LSK_EXPANDED) === '1'; }
catch { state.ui.imageStripExpanded = false; }
}
};
WandImagePool.applyAssetToFrame = function(assetId, frameId, opts = {}) {
const asset = WandImagePool.getAsset(assetId);
if (!asset) return false;
const f = state.frames.find(fr => fr.id === frameId);
if (!f) return false;
if (f.imageId !== asset.imageId) delete f.crop;          // another photo: seen as it comes (crop.js)
f.imageAssetId    = asset.id;
f.imageId         = asset.imageId;
f.imageDataUrl    = null;
f.thumbnailDataUrl = asset.thumbnailDataUrl || f.thumbnailDataUrl || null;
if (opts.commitHistory !== false && typeof saveToHistory === 'function') saveToHistory();
if (opts.silent !== true) {
if (typeof render === 'function') render();
if (typeof updateFrameEditor === 'function') updateFrameEditor();
WandImagePool.renderStrip();
}
return true;
};
WandImagePool.isEditableTarget = function(target) {
if (window.WandKeyboard && typeof WandKeyboard.isEditableTarget === 'function') {
return WandKeyboard.isEditableTarget(target);
}
if (!target) return false;
if (target.isContentEditable === true) return true;
const tag = target.tagName;
return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
};
WandImagePool.getFocusedAssetCard = function() {
const a = document.activeElement;
if (!a || !a.classList || !a.classList.contains('image-asset-card')) return null;
return a;
};
WandImagePool.renameAsset = function(assetId, newName) {
const a = WandImagePool.getAsset(assetId);
if (!a) return false;
const safe = String(newName || '').trim().slice(0, 80);
if (!safe) return false;
a.displayName = safe;
a.updatedAt = new Date().toISOString();
if (typeof saveToHistory === 'function') saveToHistory();
WandImagePool.renderStrip();
return true;
};
WandImagePool._bound = false;
WandImagePool._bindStripEvents = function() {
const root = document.getElementById('image-strip');
if (!root) return;
WandImagePool._ensureFileInput();
if (WandImagePool._bound) return;
if (typeof WandImagePool.bindStripClicks === 'function') {
WandImagePool.bindStripClicks(root);
}
if (typeof WandImagePool.bindAssetDragSource === 'function') {
WandImagePool.bindAssetDragSource(root);
}
if (typeof WandImagePool.bindDesktopFileDrop === 'function') {
WandImagePool.bindDesktopFileDrop(root);
}
if (typeof WandImagePool.bindStripKeyboard === 'function') {
WandImagePool.bindStripKeyboard(root);
}
WandImagePool._bound = true;
};
WandImagePool.toggleStrip = function(forceExpanded) {
WandImagePool.ensureState();
const target = (typeof forceExpanded === 'boolean') ? forceExpanded : !state.ui.imageStripExpanded;
state.ui.imageStripExpanded = target;
try { localStorage.setItem(_POOL_LSK_EXPANDED, target ? '1' : '0'); } catch {}
WandImagePool.renderStrip();
if (typeof render === 'function') render();
};
WandImagePool.init = function() {
WandImagePool.ensureState();
WandImagePool._ensureFileInput();   // create the persistent off-screen input up front
WandImagePool.renderStrip();
const svg = document.getElementById('wall-svg');
if (svg) WandImagePool.attachCanvasDropTarget(svg);
};
