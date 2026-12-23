window.WandImagePool = window.WandImagePool || {};
WandImagePool._ensureSelectionState = function() {
if (!state || !state.ui) return;
if (!(state.ui.selectedAssetIds instanceof Set)) {
state.ui.selectedAssetIds = new Set();
}
if (state.ui.selectedAssetId && !state.ui.selectedAssetIds.has(state.ui.selectedAssetId)) {
state.ui.selectedAssetIds.add(state.ui.selectedAssetId);
}
};
WandImagePool.getSelectedAssetIds = function() {
WandImagePool._ensureSelectionState();
return new Set(state.ui.selectedAssetIds);
};
WandImagePool.setSelectedAssets = function(ids) {
WandImagePool._ensureSelectionState();
const next = new Set(Array.isArray(ids) ? ids : (ids ? [...ids] : []));
state.ui.selectedAssetIds = next;
state.ui.selectedAssetId = next.size > 0 ? [...next][next.size - 1] : null;
};
WandImagePool.toggleAssetSelection = function(assetId) {
WandImagePool._ensureSelectionState();
const set = state.ui.selectedAssetIds;
if (set.has(assetId)) {
set.delete(assetId);
if (state.ui.selectedAssetId === assetId) {
const remaining = [...set];
state.ui.selectedAssetId = remaining.length ? remaining[remaining.length - 1] : null;
}
} else {
set.add(assetId);
state.ui.selectedAssetId = assetId;
}
};
WandImagePool.clearSelection = function() {
if (state && state.ui) {
state.ui.selectedAssetIds = new Set();
state.ui.selectedAssetId = null;
}
};
WandImagePool.getVisibleAssetIds = function() {
const all = (state && state.imageAssets) || [];
const filter = (state && state.ui && state.ui.imageStripFilter) || 'all';
return WandImagePool._filterAssets(all, filter).map(a => a.id);
};
WandImagePool.selectAllVisibleAssets = function() {
const ids = WandImagePool.getVisibleAssetIds();
if (ids.length === 0) return;
WandImagePool.setSelectedAssets(ids);
WandImagePool.renderStrip();
};
WandImagePool._rangeSelect = function(toId) {
WandImagePool._ensureSelectionState();
const all = state.imageAssets || [];
const filter = state.ui.imageStripFilter || 'all';
const ordered = WandImagePool._filterAssets(all, filter);
const ids = ordered.map(a => a.id);
const anchorId = state.ui.selectedAssetId;
const fromIdx = anchorId ? ids.indexOf(anchorId) : -1;
const toIdx   = ids.indexOf(toId);
if (fromIdx < 0 || toIdx < 0) {
WandImagePool.setSelectedAssets([toId]);
return;
}
const [lo, hi] = fromIdx <= toIdx ? [fromIdx, toIdx] : [toIdx, fromIdx];
const range = ids.slice(lo, hi + 1);
state.ui.selectedAssetIds = new Set(range);
state.ui.selectedAssetId = toId;
};
WandImagePool._focusVisibleCardByDelta = function(delta) {
const ids = WandImagePool.getVisibleAssetIds();
if (ids.length === 0) return;
const active = document.activeElement;
const activeId = (active && active.classList && active.classList.contains('image-asset-card'))
? active.dataset.assetId : null;
let idx = activeId ? ids.indexOf(activeId) : -1;
if (idx < 0) idx = (delta > 0) ? -1 : 0;
const next = (idx + delta + ids.length) % ids.length;
const card = document.querySelector(`.image-asset-card[data-asset-id="${CSS.escape(ids[next])}"]`);
if (card && typeof card.focus === 'function') card.focus({ preventScroll: false });
};
WandImagePool._focusVisibleCardAtEdge = function(edge /* 'first' | 'last' */) {
const ids = WandImagePool.getVisibleAssetIds();
if (ids.length === 0) return;
const id = (edge === 'last') ? ids[ids.length - 1] : ids[0];
const card = document.querySelector(`.image-asset-card[data-asset-id="${CSS.escape(id)}"]`);
if (card && typeof card.focus === 'function') card.focus({ preventScroll: false });
};
WandImagePool._renderSelectionSummary = function() {
WandImagePool._ensureSelectionState();
const n = state.ui.selectedAssetIds.size;
if (n === 0) return '';
return `<span class="image-strip-selection-chip" aria-live="polite">${n} ausgewählt</span>`;
};
