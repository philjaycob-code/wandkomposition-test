window.WandImagePool = window.WandImagePool || {};
WandImagePool.IMAGE_STRIP_FILTERS = [
{ id: 'all',         label: 'Alle Bilder',        group: 'all' },
{ id: 'used',        label: 'Verwendet',          group: 'status' },
{ id: 'multi-used',  label: 'Mehrfach verwendet', group: 'status' },
{ id: 'unused',      label: 'Nicht platziert',    group: 'status' },
{ id: 'missing',     label: 'Fehlend',            group: 'status' },
{ id: 'selected',    label: 'Ausgewählt',         group: 'state' },
{ id: 'unrated',     label: 'Ohne Bewertung',     group: 'state' },
{ id: 'landscape',   label: 'Querformat',         group: 'aspect' },
{ id: 'portrait',    label: 'Hochformat',         group: 'aspect' },
{ id: 'square',      label: 'Quadrat',            group: 'aspect' },
];
WandImagePool.getImageStripFilterLabel = function(filterId) {
const entry = WandImagePool.IMAGE_STRIP_FILTERS.find(f => f.id === filterId);
return entry ? entry.label : 'Alle Bilder';
};
WandImagePool._assetMatchesImageStripFilter = function(asset, filterId) {
if (!asset) return false;
switch (filterId) {
case 'all':
return true;
case 'used':
return WandImagePool.getImageAssetStatus(asset.id) === 'used';
case 'multi-used':
return WandImagePool.getImageAssetUsage(asset.id).count > 1;
case 'unused':
return WandImagePool.getImageAssetStatus(asset.id) === 'unused';
case 'missing':
return WandImagePool.getImageAssetStatus(asset.id) === 'missing';
case 'selected':
return !!(state && state.ui && state.ui.selectedAssetIds && state.ui.selectedAssetIds.has(asset.id));
case 'unrated':
return WandImagePool.sanitizeRating(asset.rating) === 0;
case 'landscape':
case 'portrait':
case 'square': {
if (!asset.widthPx || !asset.heightPx) return false;
const r = asset.aspectRatio || (asset.widthPx / asset.heightPx);
if (filterId === 'landscape') return r > 1.05;
if (filterId === 'portrait')  return r < 0.95;
return r >= 0.95 && r <= 1.05;
}
default:
return true;
}
};
WandImagePool._renderImageStripFilterDropdown = function() {
WandImagePool.ensureState();
const esc = WandImagePool._escape;
const active = state.ui.imageStripFilter || 'all';
const activeLabel = WandImagePool.getImageStripFilterLabel(active);
const order = ['all', 'status', 'state', 'aspect'];
const grouped = order.map(g =>
WandImagePool.IMAGE_STRIP_FILTERS.filter(f => f.group === g)
);
const renderItem = (f) => {
const isActive = (active === f.id);
const cls = `image-strip-filter-item${isActive ? ' active' : ''}`;
const aria = isActive ? ' aria-current="true"' : '';
return `<button type="button" class="${cls}" role="menuitem" data-filter-id="${esc(f.id)}"${aria}>` +
`<span class="image-strip-filter-check" aria-hidden="true">${isActive ? WandIcons.svg('check', 12) : ''}</span>` +
`<span class="image-strip-filter-label">${esc(f.label)}</span>` +
`</button>`;
};
const sectionHtml = grouped.map((group, i) => {
if (group.length === 0) return '';
const sep = (i > 0) ? '<div class="image-strip-filter-sep" role="separator"></div>' : '';
return sep + group.map(renderItem).join('');
}).join('');
return `
    <div class="image-strip-filter" data-testid="bildpool-filter">
      <button type="button" class="image-strip-filter-button" data-testid="bildpool-filter-button" aria-haspopup="menu" aria-expanded="false" title="Bildpool filtern" aria-label="Bildpool filtern: aktuell ${esc(activeLabel)}">
        <span class="image-strip-filter-button-label">${esc(activeLabel)}</span>
        <span class="image-strip-filter-button-chevron" aria-hidden="true">${WandIcons.svg('down', 9)}</span>
      </button>
      <div class="image-strip-filter-menu" data-testid="bildpool-filter-menu" role="menu" aria-label="Bildpool-Filter" hidden>
        ${sectionHtml}
      </div>
    </div>
  `;
};
WandImagePool.bindImageStripFilterDropdown = function(dropdownEl) {
if (!dropdownEl) return;
const button = dropdownEl.querySelector('.image-strip-filter-button');
const menu   = dropdownEl.querySelector('.image-strip-filter-menu');
if (!button || !menu) return;
let isOpen = false;
let outsideHandler = null;
let escHandler = null;
const closeMenu = () => {
if (!isOpen) return;
isOpen = false;
menu.hidden = true;
button.setAttribute('aria-expanded', 'false');
if (outsideHandler) document.removeEventListener('mousedown', outsideHandler, true);
if (escHandler)     document.removeEventListener('keydown',   escHandler,     true);
outsideHandler = null;
escHandler = null;
};
const openMenu = () => {
if (isOpen) return;
isOpen = true;
menu.hidden = false;
button.setAttribute('aria-expanded', 'true');
outsideHandler = (e) => {
if (!dropdownEl.contains(e.target)) closeMenu();
};
escHandler = (e) => {
if (e.key !== 'Escape' || !isOpen) return;
e.preventDefault();
e.stopPropagation();
closeMenu();
try { button.focus({ preventScroll: true }); } catch (_) { /* swallow */ }
};
setTimeout(() => {
document.addEventListener('mousedown', outsideHandler, true);
document.addEventListener('keydown',   escHandler,     true);
}, 0);
};
button.onclick = (e) => {
e.preventDefault();
e.stopPropagation();
if (isOpen) closeMenu(); else openMenu();
};
menu.onclick = (e) => {
const item = e.target.closest('button[data-filter-id]');
if (!item) return;
e.preventDefault();
const id = item.dataset.filterId || 'all';
state.ui.imageStripFilter = id;
closeMenu();
WandImagePool.renderStrip();
};
};
