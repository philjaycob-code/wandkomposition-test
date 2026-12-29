// ===========================================================================
// WANDKOMPOSITION — Bildpool Quick Look / Preview
// ===========================================================================
// Owns the preview lightbox opened by Space on a focused asset card. This
// module extends `window.WandImagePool` with `openQuickLook` /
// `closeQuickLook` and the two private renderers that drive the dialog.
//
// It does NOT own:
//   • image asset data       — lives in state.imageAssets / image-strip.js
//   • ratings                — write through WandImagePool.setRatingForAssets
//   • deletion               — route through WandImagePool.deleteSelectedAssets
//   • frame assignment       — route through WandImagePool.applyAssetToFrame
//   • toasts                 — use WandImagePool._toast
//   • selection state        — Quick Look does NOT change selection
//
// Lifecycle:
//   • The overlay node is built lazily on first `openQuickLook(id)` call
//     and reused thereafter. All listeners (backdrop, action delegation,
//     rating stars, keydown) are bound exactly once per node.
//   • State is held on three WandImagePool slots:
//       _quickLookAssetId        — currently previewed asset
//       _quickLookOpenerAssetId  — asset card to focus on close (preferred)
//       _quickLookOpenerEl       — fallback element if opener wasn't a card
//
// Load order (index.html): MUST come AFTER image-strip.js so the
// WandImagePool namespace and helper chokepoints exist before this
// module extends them. Defensive `window.WandImagePool ||= {}` keeps
// load-time errors away even if image-strip.js fails to load.
// ===========================================================================

window.WandImagePool = window.WandImagePool || {};

WandImagePool._quickLookEnsureNode = function() {
  let overlay = document.getElementById('wand-quicklook-overlay');
  if (overlay) return overlay;
  overlay = document.createElement('div');
  overlay.id = 'wand-quicklook-overlay';
  overlay.className = 'wand-quicklook-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-labelledby', 'wand-quicklook-title');
  overlay.style.display = 'none';
  overlay.innerHTML = `
    <div class="wand-quicklook">
      <div class="wand-quicklook-image-wrap">
        <img class="wand-quicklook-image" alt="" draggable="false">
      </div>
      <div class="wand-quicklook-side">
        <h2 id="wand-quicklook-title" class="wand-quicklook-title"></h2>
        <div class="wand-quicklook-status"></div>
        <div class="wand-quicklook-rating"></div>
        <div class="wand-quicklook-actions">
          <button type="button" class="btn btn-small btn-primary" data-ql-action="apply"></button>
          <button type="button" class="btn btn-small btn-secondary" data-ql-action="rename">Umbenennen</button>
          <button type="button" class="btn btn-small btn-danger-soft" data-ql-action="delete">${WandWords.say('Aus Bildpool löschen')}</button>
          <button type="button" class="btn btn-small btn-secondary" data-ql-action="close">Schliessen</button>
        </div>
        <div class="wand-quicklook-future">
          <div class="wand-quicklook-future-label">Bearbeitung (kommt später)</div>
          <div class="wand-quicklook-future-row">
            <button type="button" class="btn btn-tiny btn-secondary" disabled aria-disabled="true" title="Bald verfügbar — Crop wird pro Rahmen-Instanz gespeichert.">Zuschneiden</button>
            <button type="button" class="btn btn-tiny btn-secondary" disabled aria-disabled="true" title="Bald verfügbar — Anpassung wird pro Rahmen-Instanz gespeichert.">Einpassen</button>
            <button type="button" class="btn btn-tiny btn-secondary" disabled aria-disabled="true" title="Bald verfügbar — Anpassung wird pro Rahmen-Instanz gespeichert.">Füllen</button>
            <button type="button" class="btn btn-tiny btn-secondary" disabled aria-disabled="true" title="Bald verfügbar.">Drehen</button>
          </div>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  // Click on the dim backdrop (but not on the inner card) → close.
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) WandImagePool.closeQuickLook();
  });

  // Action delegation — bound once per node.
  overlay.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-ql-action]');
    if (!btn || btn.disabled) return;
    const action = btn.dataset.qlAction;
    const assetId = WandImagePool._quickLookAssetId;
    if (!assetId) return;
    if (action === 'close')  { WandImagePool.closeQuickLook(); return; }
    if (action === 'rename') {
      const a = WandImagePool.getAsset(assetId);
      const name = prompt('Bildname:', (a && a.displayName) || '');
      if (name && name.trim()) {
        WandImagePool.renameAsset(assetId, name.trim());
        WandImagePool._quickLookRefresh();
      }
      return;
    }
    if (action === 'apply') {
      const sel = state.selectedFrameIds || new Set();
      if (sel.size !== 1) return;
      const fid = [...sel][0];
      WandImagePool.applyAssetToFrame(assetId, fid);
      WandImagePool._toast('Bild auf Rahmen angewendet.');
      WandImagePool.closeQuickLook();
      return;
    }
    if (action === 'delete') {
      // Replace selection with just this asset, then route through the
      // shared deletion path. Same confirm copy + undo toast as the
      // toolbar/keyboard paths.
      WandImagePool.setSelectedAssets([assetId]);
      const result = WandImagePool.deleteSelectedAssets();
      if (result && result.confirmed) WandImagePool.closeQuickLook();
      return;
    }
  });

  // Rating row — delegated click on stars.
  overlay.addEventListener('click', (e) => {
    const star = e.target.closest('.image-asset-star[data-rating]');
    if (!star) return;
    const r = parseInt(star.dataset.rating, 10);
    const assetId = WandImagePool._quickLookAssetId;
    if (!assetId || !Number.isFinite(r)) return;
    WandImagePool.setRatingForAssets([assetId], r);
    WandImagePool._quickLookRefresh();
  });

  // Keyboard inside the modal: Escape closes; rating shortcuts 0–5 still
  // apply to the previewed asset (only when not in a form field).
  overlay.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault(); e.stopPropagation();
      WandImagePool.closeQuickLook();
      return;
    }
    if (WandImagePool.isEditableTarget(e.target)) return;
    if (!e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey && /^[0-5]$/.test(e.key)) {
      const assetId = WandImagePool._quickLookAssetId;
      if (!assetId) return;
      e.preventDefault(); e.stopPropagation();
      WandImagePool.setRatingForAssets([assetId], parseInt(e.key, 10));
      WandImagePool._quickLookRefresh();
    }
  });

  return overlay;
};

WandImagePool._quickLookRefresh = function() {
  const assetId = WandImagePool._quickLookAssetId;
  if (!assetId) return;
  const overlay = document.getElementById('wand-quicklook-overlay');
  if (!overlay) return;
  const asset = WandImagePool.getAsset(assetId);
  if (!asset) { WandImagePool.closeQuickLook(); return; }
  const esc = WandImagePool._escape;

  // Image — try the cached/sync object URL first, else the thumbnail
  // dataURL as an immediate fallback while the full blob loads async.
  const imgEl = overlay.querySelector('.wand-quicklook-image');
  let url = null;
  if (window.WandLocalImages && asset.imageId) {
    url = WandLocalImages.getCachedObjectUrl(asset.imageId);
    if (!url) {
      WandLocalImages.getImageObjectUrl(asset.imageId).then(u => {
        if (u && WandImagePool._quickLookAssetId === assetId) imgEl.src = u;
      });
    }
  }
  imgEl.src = url || asset.thumbnailDataUrl || '';
  imgEl.alt = asset.displayName || asset.fileName || 'Bild';

  // Title
  const titleEl = overlay.querySelector('#wand-quicklook-title');
  titleEl.textContent = asset.displayName || asset.fileName || 'Bild';

  // Status / usage
  const statusEl = overlay.querySelector('.wand-quicklook-status');
  const status = WandImagePool.getImageAssetStatus(assetId);
  const usage  = WandImagePool.getImageAssetUsage(assetId);
  let statusText = 'Nicht platziert';
  if (status === 'missing') statusText = 'Fehlt';
  else if (usage.count === 1) statusText = 'Verwendet';
  else if (usage.count > 1)   statusText = `${usage.count}× verwendet`;
  const dimText = (asset.widthPx && asset.heightPx) ? `${asset.widthPx} × ${asset.heightPx} px` : '';
  statusEl.innerHTML = `<span class="wand-quicklook-status-pill">${esc(statusText)}</span>${dimText ? `<span class="wand-quicklook-dim">${esc(dimText)}</span>` : ''}`;

  // Rating row — same star buttons as the asset card; reuse classes so
  // styling and hover preview just work.
  const ratingEl = overlay.querySelector('.wand-quicklook-rating');
  const r = WandImagePool.sanitizeRating(asset.rating);
  ratingEl.innerHTML = '<div class="image-asset-stars">' +
    [1,2,3,4,5].map(n => {
      const filled = n <= r;
      const tip = `${n} ${n === 1 ? 'Stern' : 'Sterne'} vergeben`;
      return `<button type="button" class="image-asset-star${filled ? ' filled' : ''}" data-rating="${n}" title="${esc(tip)}" aria-label="${esc(tip)}">${WandIcons.svg('star', 14)}</button>`;
    }).join('') + '</div>';

  // Apply button — enabled only when exactly one canvas frame is selected.
  const applyBtn = overlay.querySelector('button[data-ql-action="apply"]');
  const sel = state.selectedFrameIds || new Set();
  const oneFrame = sel.size === 1;
  applyBtn.disabled = !oneFrame;
  if (oneFrame) applyBtn.removeAttribute('aria-disabled'); else applyBtn.setAttribute('aria-disabled', 'true');
  applyBtn.textContent = oneFrame ? 'In ausgewählten Rahmen setzen' : 'Rahmen wählen, um anzuwenden';
  applyBtn.title = oneFrame
    ? 'Wendet dieses Bild auf den ausgewählten Rahmen an.'
    : 'Wähle einen Rahmen auf der Wand.';
};

/** Open the Quick Look preview for an asset. Tracks the opener asset id
 *  so focus can return to the rebuilt card on close (re-rendering the
 *  strip detaches the original DOM node, so we look it up by id rather
 *  than holding a stale element reference). Selection is NOT changed. */
WandImagePool.openQuickLook = function(assetId) {
  if (!assetId) return;
  const asset = WandImagePool.getAsset(assetId);
  if (!asset) return;
  WandImagePool._quickLookAssetId = assetId;
  // Capture the opener as an asset id (most common case: a focused asset
  // card triggered Space). Fall back to the literal element only when the
  // active element isn't a card (e.g. opened from the future preview
  // shortcut on the toolbar).
  const active = document.activeElement;
  const activeCard = active && active.classList && active.classList.contains('image-asset-card');
  WandImagePool._quickLookOpenerAssetId = activeCard ? active.dataset.assetId : null;
  WandImagePool._quickLookOpenerEl      = activeCard ? null : active;
  const overlay = WandImagePool._quickLookEnsureNode();
  overlay.style.display = 'flex';
  WandImagePool._quickLookRefresh();
  // Initial focus on the close button — predictable, won't immediately
  // trigger a destructive action even if the user holds Enter.
  const closeBtn = overlay.querySelector('button[data-ql-action="close"]');
  if (closeBtn) closeBtn.focus({ preventScroll: true });
};

WandImagePool.closeQuickLook = function() {
  const overlay = document.getElementById('wand-quicklook-overlay');
  if (!overlay) return;
  overlay.style.display = 'none';
  // Restore focus. Prefer the live card matching the opener's asset id
  // (renderStrip may have rebuilt the original DOM node mid-flight) so
  // arrow-key navigation continues from the correct visible position.
  const openerId = WandImagePool._quickLookOpenerAssetId;
  let target = openerId
    ? document.querySelector(`.image-asset-card[data-asset-id="${CSS.escape(openerId)}"]`)
    : null;
  if (!target) {
    const el = WandImagePool._quickLookOpenerEl;
    if (el && document.body.contains(el)) target = el;
  }
  if (!target) {
    target = document.getElementById('image-strip');
    if (target && !target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
  }
  try { if (target && typeof target.focus === 'function') target.focus({ preventScroll: true }); }
  catch (_) {}
  WandImagePool._quickLookAssetId        = null;
  WandImagePool._quickLookOpenerAssetId  = null;
  WandImagePool._quickLookOpenerEl       = null;
};
