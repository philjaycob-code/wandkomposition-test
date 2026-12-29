// ===========================================================================
// WANDKOMPOSITION — Bildpool Filter Registry + Dropdown
// ===========================================================================
// Owns the non-rating filter set for the Bildpool strip:
//   • registry of filter ids + German labels + group keys
//   • per-id matcher (asset → boolean)
//   • dropdown HTML render
//   • open/close lifecycle (button + click-outside + Escape)
//
// The registry is the single source of truth for what filters exist. The
// rating module's `_filterAssets` calls into `_assetMatchesImageStripFilter`
// for the non-rating pass; the rating-min pass stays in the rating module.
//
// State slot (UI-only, never persisted, never undoable):
//   • `state.ui.imageStripFilter`  — one of the registry ids (default 'all')
//
// Module boundary:
//   • This module renders the dropdown and decides what to render. It does
//     NOT bind keyboard / drag / card / star-control listeners. The
//     header click that opens the menu is the only listener it owns.
//   • State writes happen here when a menu item is chosen — that's UI
//     state only (never undoable, never saved). Rating writes do NOT
//     pass through this module.
//
// Load order (index.html): MUST come AFTER `image-strip-lookup.js` (the
// matcher uses `getImageAssetStatus` + `getImageAssetUsage`) and AFTER
// `image-strip-rating.js`'s `sanitizeRating` (used for the 'unrated'
// matcher) — but `_renderImageStripFilterDropdown` is only CALLED at
// render time, so a runtime-availability ordering is sufficient. Loaded
// before `image-strip-rating.js` whose `_filterAssets` calls back into
// `_assetMatchesImageStripFilter`. Defensive `window.WandImagePool ||= {}`.
// ===========================================================================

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

/**
 * Returns true iff the asset matches the given filter id.
 * Falls back to true for unknown ids (treated as 'all').
 *
 * Aspect filters use the same threshold logic as `_aspectLabel`:
 *   ratio > 1.05 → landscape (Quer)
 *   ratio < 0.95 → portrait  (Hoch)
 *   else         → square    (Quadrat)
 * Assets without dimensions never match an aspect filter.
 */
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

  // Group filters into ordered sections (separators inserted between groups).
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

/**
 * Bind the dropdown's open/close lifecycle. Called per render from the
 * shell after the header innerHTML has been replaced.
 *   • button click → toggle open/close
 *   • menu item click → set filter id, close, re-render
 *   • outside mousedown (capture) → close
 *   • Escape (capture) → close + restore focus to button
 *
 * Listener cleanup happens on close so we never leak global handlers.
 */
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
    // Defer binding so the same mousedown that opened the menu doesn't
    // immediately dismiss it.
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
