window.WandImagePool = window.WandImagePool || {};
WandImagePool._closeContextMenu = function(opts = {}) {
const m = document.getElementById('wand-asset-ctxmenu');
if (!m) return;
m.remove();
const restoreFocus = (opts.restoreFocus !== false);
if (restoreFocus) {
const openerId = WandImagePool._contextMenuOpenerAssetId;
let target = null;
if (openerId) {
target = document.querySelector(`.image-asset-card[data-asset-id="${CSS.escape(openerId)}"]`);
}
if (!target) {
target = document.getElementById('image-strip');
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
WandImagePool._ensureSelectionState();
const selectedAssetCount = state.ui.selectedAssetIds.size;
const items = [];
items.push({
label: WandWords.or('In den Rahmen', oneSelected ? 'Auf ausgewählten Rahmen anwenden' : 'Auf Rahmen anwenden'),
disabled: !oneSelected,
title: oneSelected
? WandWords.or('Das Bild kommt in den gewählten Rahmen.', 'Wendet dieses Bild auf den ausgewählten Rahmen an.')
: WandWords.or('Wähl dafür genau einen Rahmen.', 'Wähle einen Rahmen auf der Wand, um das Bild dort anzuwenden.'),
onClick: () => {
if (!oneSelected) return;
const fid = [...sel][0];
WandImagePool.applyAssetToFrame(assetId, fid);
WandImagePool._toast(WandWords.or('Das Bild ist im Rahmen.', 'Bild auf Rahmen angewendet.'));
},
});
items.push({
label: usage.count > 0
? WandWords.or(`An der Wand auswählen (${usage.count})`, `Verwendete Rahmen auswählen (${usage.count})`)
: WandWords.or('An der Wand auswählen', 'Verwendete Rahmen auswählen'),
disabled: usage.count === 0,
title: usage.count === 0
? WandWords.or('Das Bild ist noch nicht an dieser Wand.', 'Dieses Bild ist aktuell keinem Rahmen zugewiesen.')
: WandWords.or(usage.count === 1 ? 'Das Bild ist einmal an dieser Wand.' : `Das Bild ist ${usage.count} Mal an dieser Wand.`, `Wählt die ${usage.count} Rahmen aus, die dieses Bild verwenden.`),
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
const renameMulti = selectedAssetCount > 1;
items.push({
label: WandWords.or('Umbenennen', 'Bild umbenennen…'),
disabled: renameMulti,
title: renameMulti
? WandWords.or('Umbenennen geht nur einzeln. Wähl ein Bild aus.', 'Mehrfach-Umbenennen kommt später. Wähle ein einzelnes Bild aus.')
: 'Bild umbenennen.',
onClick: () => {
if (renameMulti) return;
WandProjects.askName({ title: 'Bild umbenennen', value: asset.displayName || '', old: 'Bildname:' }, name => { if (name.trim()) WandImagePool.renameAsset(assetId, name.trim()); });
},
});
items.push({
label: selectedAssetCount > 1
? WandWords.or(`${selectedAssetCount} Bilder löschen`, `${selectedAssetCount} ausgewählte Bilder löschen`)
: WandWords.or('Bild löschen', 'Aus Bildpool löschen'),
danger: true,
disabled: selectedAssetCount === 0,
title: selectedAssetCount === 0
? WandWords.or('Wähl zuerst ein Bild.', 'Wähle Bilder im Bildpool aus.')
: (selectedAssetCount > 1
? WandWords.or(`Löscht die ${selectedAssetCount} gewählten Bilder.`, `${selectedAssetCount} ausgewählte Bilder aus dem Bildpool löschen.`)
: WandWords.or('Löscht dieses Bild.', 'Dieses Bild aus dem Bildpool löschen.')),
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
return `<button type="button" role="menuitem" tabindex="-1" class="${cls}" data-idx="${i}" ${dis}${tip}>${esc(it.label)}</button>`;
}).join('');
document.body.appendChild(menu);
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
}
});
requestAnimationFrame(() => {
const list = enabledItems();
if (list.length > 0) list[0].focus({ preventScroll: true });
else menu.focus({ preventScroll: true });
});
menu.addEventListener('click', (e) => {
const btn = e.target.closest('button[data-idx]');
if (!btn) return;
if (btn.disabled) return;
const it = items[+btn.dataset.idx];
if (!it || it.disabled) return;
WandImagePool._closeContextMenu();
if (typeof it.onClick === 'function') it.onClick();
});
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
