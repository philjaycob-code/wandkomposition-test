window.WandImagePool = window.WandImagePool || {};
WandImagePool.sanitizeRating = function(v) {
const n = Math.round(Number(v));
if (!Number.isFinite(n) || n < 0) return 0;
if (n > 5) return 5;
return n;
};
WandImagePool.setRatingForAssets = function(assetIds, rating) {
const r = WandImagePool.sanitizeRating(rating);
const ids = new Set(Array.isArray(assetIds) ? assetIds : [assetIds].filter(Boolean));
if (ids.size === 0) return { changed: 0 };
let changed = 0;
const before = new Map(state.imageAssets.filter(a => ids.has(a.id)).map(a => [a.id, WandImagePool.sanitizeRating(a.rating)]));
const nowIso = new Date().toISOString();
for (const a of state.imageAssets) {
if (!ids.has(a.id)) continue;
const prev = WandImagePool.sanitizeRating(a.rating);
if (prev === r) continue;
a.rating = r;
a.updatedAt = nowIso;
changed++;
}
if (changed > 0 && typeof saveToHistory === 'function') saveToHistory();
if (changed > 0) WandImagePool.renderStrip();
if (changed > 0 && document.querySelector('.wand-quicklook')?.checkVisibility()) WandImagePool._quickLookRefresh();      // large and small stars move together
if (changed > 0 && window.WandMoments && WandMoments.stars) WandMoments.stars(before, r);
return { changed };
};
WandImagePool._ratingTargetIds = function(clickTargetId) {
WandImagePool._ensureSelectionState();
const sel = state.ui.selectedAssetIds;
if (clickTargetId) {
if (sel.has(clickTargetId)) return [...sel];
if (window.WandHome && WandHome.on()) return [clickTargetId];      // Zuhause: a star rates, it does not choose ("Löschen" would appear)
WandImagePool.setSelectedAssets([clickTargetId]);
return [clickTargetId];
}
return [...sel];
};
WandImagePool._filterAssets = function(assets, filterIdMaybe, ratingMinMaybe) {
const filterId = (filterIdMaybe !== undefined)
? filterIdMaybe
: (state && state.ui && state.ui.imageStripFilter) || 'all';
const ratingMin = (ratingMinMaybe !== undefined)
? ratingMinMaybe
: ((state && state.ui && typeof state.ui.imageStripRatingMin === 'number')
? state.ui.imageStripRatingMin
: 0);
let out = assets;
if (filterId && filterId !== 'all' && typeof WandImagePool._assetMatchesImageStripFilter === 'function') {
out = out.filter(a => WandImagePool._assetMatchesImageStripFilter(a, filterId));
}
const min = Math.max(0, Math.min(5, Math.round(Number(ratingMin) || 0)));
if (min > 0) {
out = out.filter(a => WandImagePool.sanitizeRating(a.rating) >= min);
}
if (window.WandHome && WandHome.poolFind) out = out.filter(WandHome.poolHas);      // Zuhause: what is typed over the pool (home-ui.js)
return out;
};
WandImagePool._renderStarControl = function() {
WandImagePool._ensureSelectionState();
const esc = WandImagePool._escape;
const sel = state.ui.selectedAssetIds;
const selCount = sel.size;
const ratingMode = selCount > 0;
let activeLevel = 0;
if (ratingMode) {
let shared = null;
let mixed = false;
for (const id of sel) {
const a = WandImagePool.getAsset(id);
if (!a) continue;
const r = WandImagePool.sanitizeRating(a.rating);
if (shared === null) shared = r;
else if (shared !== r) { mixed = true; break; }
}
activeLevel = (mixed || shared === null) ? 0 : shared;
} else {
activeLevel = (typeof state.ui.imageStripRatingMin === 'number')
? Math.max(0, Math.min(5, state.ui.imageStripRatingMin))
: 0;
}
const labelText = ratingMode ? 'Auswahl bewerten' : 'Bewertung filtern';
const stars = [1, 2, 3, 4, 5].map(n => {
const filled = n <= activeLevel;
const isActiveExact = filled && n === activeLevel;
let tip;
if (ratingMode) {
tip = isActiveExact
? (selCount === 1
? WandWords.or('Sterne löschen', 'Bewertung entfernen')
: WandWords.or(`Sterne von ${selCount} Bildern löschen`, `Bewertung von ${selCount} ausgewählten Bildern entfernen`))
: (selCount === 1
? `${n} ${n === 1 ? 'Stern' : 'Sterne'} vergeben`
: WandWords.or(`${selCount} Bildern ${n} ${n === 1 ? 'Stern' : 'Sterne'} geben`, `${n} ${n === 1 ? 'Stern' : 'Sterne'} auf ${selCount} ausgewählte Bilder anwenden`));
} else {
tip = isActiveExact
? 'Bewertungsfilter zurücksetzen'
: `Mindestens ${n} ${n === 1 ? 'Stern' : 'Sterne'} anzeigen`;
}
return `<button type="button" class="image-strip-star-btn${filled ? ' filled' : ''}" data-star="${n}" data-testid="bildpool-star-${n}" title="${esc(tip)}" aria-label="${esc(tip)}">${WandIcons.svg('star', 17)}</button>`;
}).join('');
return `
    <div class="image-strip-star-control${ratingMode ? ' rating-mode' : ''}" role="group" aria-label="${esc(labelText)}" data-active-level="${activeLevel}">
      <span class="image-strip-star-label">${esc(labelText)}</span>
      <span class="image-strip-stars-row">${stars}</span>
    </div>
  `;
};
