window.WandImagePool = window.WandImagePool || {};
WandImagePool._escape = function(s) {
return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
};
WandImagePool._statusBadge = function(status, count) {
if (status === 'missing') return '<span class="image-asset-badge badge-missing">Fehlt</span>';
if (status === 'used' && count > 1) return `<span class="image-asset-badge badge-used">${count}× ${WandWords.or('platziert', 'verwendet')}</span>`;
if (status === 'used')  return `<span class="image-asset-badge badge-used">${WandWords.or('Platziert', 'Verwendet')}</span>`;
return '<span class="image-asset-badge badge-unused">Nicht platziert</span>';
};
WandImagePool._aspectLabel = function(asset) {
if (!asset || !asset.widthPx || !asset.heightPx) return '';
const r = asset.aspectRatio || (asset.widthPx / asset.heightPx);
if (r > 1.05) return 'Quer';
if (r < 0.95) return 'Hoch';
return 'Quadrat';
};
