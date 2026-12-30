window.WandImagePool = window.WandImagePool || {};
WandImagePool._renderCard = function(asset) {
WandImagePool._ensureSelectionState();
const esc = WandImagePool._escape;
const status = WandImagePool.getImageAssetStatus(asset.id);
const usage  = WandImagePool.getImageAssetUsage(asset.id);
const canHang = status === 'unused' && !!(window.WandHang && WandHang.on());
const badge  = canHang ? '<span class="image-asset-hang" aria-hidden="true">Platzieren</span>' : WandImagePool._statusBadge(status, usage.count);
const aspectLbl = canHang ? '' : WandImagePool._aspectLabel(asset);
const selected = state.ui.selectedAssetIds.has(asset.id);
const thumb = asset.thumbnailDataUrl;
const thumbHtml = thumb
? `<img class="image-asset-thumb" src="${esc(thumb)}" alt="${esc(asset.displayName)}" draggable="false">`
: `<div class="image-asset-thumb image-asset-thumb-placeholder">${WandIcons.svg('photo', 26)}</div>`;
const missingClass = status === 'missing' ? 'image-asset-missing' : '';
const rating = WandImagePool.sanitizeRating(asset.rating);
const sel = state.ui.selectedAssetIds;
const isInSelection = sel.has(asset.id);
const multiTargetCount = (isInSelection && sel.size > 1) ? sel.size : 1;
const starsHtml = [1, 2, 3, 4, 5].map(n => {
const filled = n <= rating;
const tip = (multiTargetCount > 1)
? WandWords.or(`${multiTargetCount} Bildern ${n} ${n === 1 ? 'Stern' : 'Sterne'} geben`, `${n} ${n === 1 ? 'Stern' : 'Sterne'} auf ${multiTargetCount} Bilder anwenden`)
: `${n} ${n === 1 ? 'Stern' : 'Sterne'} vergeben`;
return `<span class="image-asset-star${filled ? ' filled' : ''}" data-rating="${n}" title="${esc(tip)}" draggable="false">${WandIcons.svg('star', 14)}</span>`;
}).join('');
const starsContainer = `<div class="image-asset-stars" data-rating-current="${rating}" draggable="false" aria-hidden="true">${starsHtml}</div>`;
const ratingText = rating > 0
? `Bewertung: ${rating} von 5 ${rating === 1 ? 'Stern' : 'Sternen'}`
: 'Nicht bewertet';
return `
    <div class="image-asset-card ${selected ? 'selected' : ''} ${status === 'used' ? 'used' : status === 'unused' ? 'unused' : ''} ${missingClass}"
         data-asset-id="${esc(asset.id)}"
         data-testid="asset-card"
         draggable="true"
         role="option"
         aria-selected="${selected ? 'true' : 'false'}"
         aria-keyshortcuts="0 1 2 3 4 5${canHang ? ' Shift+Enter' : ''}"
         title="${esc(asset.fileName)}${asset.widthPx ? ' · ' + Number(asset.widthPx) + '×' + Number(asset.heightPx) + ' px' : ''}"
         tabindex="0">
      ${thumbHtml}
      <div class="image-asset-name">${esc(asset.displayName)}</div>
      <div class="image-asset-meta">
        ${badge}
        ${aspectLbl ? `<span class="image-asset-aspect">${aspectLbl}</span>` : ''}
      </div>
      <span class="visually-hidden">${ratingText}${canHang ? ', noch nicht platziert, Umschalt und Enter platziert es' : ''}</span>
      ${starsContainer}
    </div>`;
};
