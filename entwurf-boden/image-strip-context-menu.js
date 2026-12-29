// ===========================================================================
// WANDKOMPOSITION — Bildpool Asset Context Menu
// ===========================================================================
// Owns the right-click / Shift+F10 / ContextMenu-key floating menu that
// appears over a Bildpool asset card. This module extends
// `window.WandImagePool` with `_openContextMenu` / `_closeContextMenu`
// and the internal keyboard-nav + dismissal closures that drive them.
//
// It does NOT own:
//   • the right-click event listener      — bound in image-strip.js (strip root)
//   • the Shift+F10 / ContextMenu key     — bound in image-strip.js (strip keydown)
//   • Bildpool selection state            — write through setSelectedAssets
//   • rating writes                       — route through setRatingForAssets
//   • deletion                            — route through deleteSelectedAssets
//   • frame assignment                    — route through applyAssetToFrame
//   • renames                             — route through renameAsset
//   • toasts                              — use WandImagePool._toast
//   • HTML escaping                       — use WandImagePool._escape
//
// Selection rule (enforced upstream by the right-click listener):
//   • If the right-clicked card is NOT in the Bildpool selection, REPLACE
//     the selection with just that card. If it IS already selected, KEEP
//     the multi-select set so the menu acts on all of it (matches Finder /
//     Figma behaviour). The Shift+F10 path applies the same rule.
//   • By the time `_openContextMenu` runs, `state.ui.selectedAssetIds` is
//     authoritative. The Delete item operates on that set via the shared
//     `deleteSelectedAssets` chokepoint.
//
// Keyboard contract inside the menu:
//   • ArrowDown / ArrowUp wrap across enabled items only.
//   • Home / End jump to first / last enabled item.
//   • Enter / Space activate via native <button> behaviour — we do NOT
//     duplicate by calling onClick() in the keydown handler (would
//     double-fire the action).
//   • Escape closes with preventDefault + stopPropagation so the canvas-
//     level Escape priority chain does not also clear frame selection.
//   • Outside mousedown (capture phase) closes the menu. Bound via
//     setTimeout(0) so the same mousedown that opened the menu doesn't
//     immediately dismiss it.
//
// Focus restoration:
//   • On close, focus returns to `.image-asset-card[data-asset-id=<openerId>]`
//     when present, else `#image-strip` (programmatic tabindex=-1).
//   • `restoreFocus: false` opt-out is reserved for future call sites
//     that want to suppress the focus return (e.g. when an item handler
//     opens a confirm dialog and we don't want to fight for focus).
//
// State slot:
//   • `WandImagePool._contextMenuOpenerAssetId` — set by the upstream
//     right-click / Shift+F10 paths to the asset id whose card opened
//     the menu. Cleared in `_closeContextMenu`.
//
// Load order (index.html): MUST come AFTER image-strip.js so the
// WandImagePool namespace and chokepoint helpers exist before this module
// extends them. Defensive `window.WandImagePool ||= {}` keeps load-time
// errors away even if image-strip.js fails to load.
// ===========================================================================

window.WandImagePool = window.WandImagePool || {};

WandImagePool._closeContextMenu = function(opts = {}) {
  const m = document.getElementById('wand-asset-ctxmenu');
  if (!m) return;
  m.remove();
  // Best-effort focus return so keyboard users do not lose context.
  // Default ON — every code path that calls this wants restoration unless
  // explicitly opting out (e.g. when the click on a menu item is about to
  // open a confirm dialog and we don't want to fight for focus).
  const restoreFocus = (opts.restoreFocus !== false);
  if (restoreFocus) {
    const openerId = WandImagePool._contextMenuOpenerAssetId;
    let target = null;
    if (openerId) {
      target = document.querySelector(`.image-asset-card[data-asset-id="${CSS.escape(openerId)}"]`);
    }
    if (!target) {
      target = document.getElementById('image-strip');
      // The strip root has no tabindex by default — set programmatic
      // focusability so .focus() actually moves the focus there.
      if (target && !target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
    }
    try { if (target && typeof target.focus === 'function') target.focus({ preventScroll: true }); }
    catch (_) { /* swallow — best-effort */ }
  }
  WandImagePool._contextMenuOpenerAssetId = null;
};

WandImagePool._openContextMenu = function(assetId, x, y) {
  WandImagePool._closeContextMenu();
  const asset = WandImagePool.getAsset(assetId);
  if (!asset) return;
  const usage = WandImagePool.getImageAssetUsage(assetId);
  const sel = state.selectedFrameIds || new Set();
  const oneSelected = sel.size === 1;

  // Bildpool selection at the moment the menu opens. The contextmenu
  // handler has already applied the "replace selection unless already
  // selected" rule, so this set is what the delete action will operate on.
  WandImagePool._ensureSelectionState();
  const selectedAssetCount = state.ui.selectedAssetIds.size;

  const items = [];

  // Apply to frame — enabled only when exactly one canvas frame is selected.
  items.push({
    label: oneSelected ? 'Auf ausgewählten Rahmen anwenden' : 'Auf Rahmen anwenden',
    disabled: !oneSelected,
    title: oneSelected
      ? 'Wendet dieses Bild auf den ausgewählten Rahmen an.'
      : 'Wähle einen Rahmen auf der Wand, um das Bild dort anzuwenden.',
    onClick: () => {
      if (!oneSelected) return;
      const fid = [...sel][0];
      WandImagePool.applyAssetToFrame(assetId, fid);
      WandImagePool._toast('Bild auf Rahmen angewendet.');
    },
  });

  // Verwendete Rahmen auswählen — always present, disabled when usage = 0
  // so the position of the menu items stays predictable across right-clicks.
  items.push({
    label: usage.count > 0
      ? `Verwendete Rahmen auswählen (${usage.count})`
      : 'Verwendete Rahmen auswählen',
    disabled: usage.count === 0,
    title: usage.count === 0
      ? 'Dieses Bild ist aktuell keinem Rahmen zugewiesen.'
      : `Wählt die ${usage.count} ${usage.count === 1 ? 'Rahmen' : 'Rahmen'} aus, die dieses Bild verwenden.`,
    onClick: () => {
      if (usage.count === 0) return;
      if (typeof selectFrame === 'function' && state.selectedFrameIds) {
        state.selectedFrameIds = new Set(usage.frameIds);
        state.selectedFrameId = usage.frameIds[0];
        if (typeof updateFrameList === 'function')   updateFrameList();
        if (typeof updateFrameEditor === 'function') updateFrameEditor();
        if (typeof render === 'function') render();
      }
    },
  });

  items.push({ separator: true });

  // Rename — operates on a single asset. Disable when a multi-select is
  // active so the user is not surprised that only the right-clicked card
  // is renamed.
  const renameMulti = selectedAssetCount > 1;
  items.push({
    label: 'Bild umbenennen…',
    disabled: renameMulti,
    title: renameMulti
      ? 'Mehrfach-Umbenennen kommt später. Wähle ein einzelnes Bild aus.'
      : 'Bild umbenennen.',
    onClick: () => {
      if (renameMulti) return;
      const name = prompt('Bildname:', asset.displayName || '');
      if (name && name.trim()) WandImagePool.renameAsset(assetId, name.trim());
    },
  });

  // Delete — single shared entry point with the toolbar Delete button and
  // the keyboard Delete/Backspace path. Confirm copy + frame detachment +
  // history snapshot all live in deleteSelectedAssets, so wording and
  // undo behavior are identical regardless of how the user invoked it.
  // Defensive disable when the selection is empty (the right-click handler
  // ensures it never is, but the guard keeps the menu safe under any
  // future call site).
  items.push({
    label: selectedAssetCount > 1
      ? `${selectedAssetCount} ausgewählte Bilder löschen`
      : WandWords.say('Aus Bildpool löschen'),
    danger: true,
    disabled: selectedAssetCount === 0,
    title: selectedAssetCount === 0
      ? WandWords.say('Wähle Bilder im Bildpool aus.')
      : (selectedAssetCount > 1
          ? WandWords.say(`${selectedAssetCount} ausgewählte Bilder aus dem Bildpool löschen.`)
          : WandWords.say('Dieses Bild aus dem Bildpool löschen.')),
    onClick: () => {
      WandImagePool.deleteSelectedAssets();
    },
  });

  const menu = document.createElement('div');
  menu.id = 'wand-asset-ctxmenu';
  menu.className = 'wand-asset-ctxmenu';
  menu.setAttribute('role', 'menu');
  menu.setAttribute('aria-label', WandWords.say('Bildpool Aktionen'));
  menu.setAttribute('tabindex', '-1');
  menu.style.position = 'fixed';
  menu.style.left = Math.min(x, window.innerWidth  - 230) + 'px';
  menu.style.top  = Math.min(y, window.innerHeight - 240) + 'px';
  const esc = WandImagePool._escape;
  menu.innerHTML = items.map((it, i) => {
    if (it.separator) return '<div class="wand-asset-ctxmenu-sep" role="separator"></div>';
    const cls = `wand-asset-ctxmenu-item${it.danger ? ' danger' : ''}${it.disabled ? ' is-disabled' : ''}`;
    const dis = it.disabled ? 'disabled aria-disabled="true"' : '';
    const tip = it.title ? ` title="${esc(it.title)}"` : '';
    // role="menuitem" on a <button> is valid and gives screen readers the
    // expected semantics. tabindex="-1" so only the actively focused item
    // is in the tab order — arrow keys move the focus, never Tab.
    return `<button type="button" role="menuitem" tabindex="-1" class="${cls}" data-idx="${i}" ${dis}${tip}>${esc(it.label)}</button>`;
  }).join('');
  document.body.appendChild(menu);

  // ── Keyboard navigation: ArrowUp/Down (with wrap), Home/End, Enter/Space.
  // Enter/Space are NOT handled here — the native <button> activation does
  // the right thing (and only fires once); we only block default for arrow
  // keys to avoid page scroll. Disabled items are skipped because the
  // querySelector excludes them; clicks on disabled items are also
  // blocked by the existing native + defensive guards.
  const enabledItems = () =>
    [...menu.querySelectorAll('button.wand-asset-ctxmenu-item:not([disabled])')];
  const focusByOffset = (delta) => {
    const list = enabledItems();
    if (list.length === 0) return;
    const active = document.activeElement;
    let idx = list.indexOf(active);
    if (idx < 0) idx = (delta > 0) ? -1 : 0; // pretend we're "before" the list when no item focused yet
    const next = (idx + delta + list.length) % list.length;
    list[next].focus({ preventScroll: true });
  };
  menu.addEventListener('keydown', (ev) => {
    switch (ev.key) {
      case 'ArrowDown':
        ev.preventDefault();
        focusByOffset(+1);
        return;
      case 'ArrowUp':
        ev.preventDefault();
        focusByOffset(-1);
        return;
      case 'Home': {
        ev.preventDefault();
        const list = enabledItems();
        if (list.length) list[0].focus({ preventScroll: true });
        return;
      }
      case 'End': {
        ev.preventDefault();
        const list = enabledItems();
        if (list.length) list[list.length - 1].focus({ preventScroll: true });
        return;
      }
      // Enter / Space → native button activation handles this; do NOT
      // duplicate by calling onClick() here (would double-fire the action).
    }
  });

  // Initial focus: first enabled menuitem, else the menu container.
  // Deferred via requestAnimationFrame so the browser's autofocus quirks
  // (some Chrome builds steal focus on contextmenu close) don't race us.
  requestAnimationFrame(() => {
    const list = enabledItems();
    if (list.length > 0) list[0].focus({ preventScroll: true });
    else menu.focus({ preventScroll: true });
  });

  menu.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-idx]');
    if (!btn) return;
    // Belt-and-suspenders: native disabled buttons swallow clicks already,
    // but a stray click bubbling up from a disabled item's children would
    // otherwise still trigger the handler.
    if (btn.disabled) return;
    const it = items[+btn.dataset.idx];
    if (!it || it.disabled) return;
    WandImagePool._closeContextMenu();
    if (typeof it.onClick === 'function') it.onClick();
  });

  // Outside-click dismiss + Escape dismiss. Both unbind themselves on close
  // to avoid leaks. Escape is captured at the document level and
  // stopPropagation()'d so the canvas-level Escape priority chain does not
  // also fire (otherwise it would clear frame selection right after the
  // user closed the menu).
  const cleanup = () => {
    document.removeEventListener('mousedown', dismiss, true);
    document.removeEventListener('keydown', escDismiss, true);
  };
  const dismiss = (ev) => {
    if (!menu.contains(ev.target)) {
      cleanup();
      WandImagePool._closeContextMenu();
    }
  };
  const escDismiss = (ev) => {
    if (ev.key !== 'Escape') return;
    if (!document.getElementById('wand-asset-ctxmenu')) { cleanup(); return; }
    ev.preventDefault();
    ev.stopPropagation();
    cleanup();
    WandImagePool._closeContextMenu();
  };
  setTimeout(() => {
    document.addEventListener('mousedown', dismiss, true);
    document.addEventListener('keydown', escDismiss, true);
  }, 0);
};
