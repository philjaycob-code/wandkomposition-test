window.WandImagePool = window.WandImagePool || {};
function _likeCard(is, want) {
for (const a of [...is.attributes]) if (!want.hasAttribute(a.name)) is.removeAttribute(a.name);
for (const a of want.attributes) if (is.getAttribute(a.name) !== a.value) is.setAttribute(a.name, a.value);
const now = [...is.childNodes], next = [...want.childNodes];
if (now.length !== next.length) { is.replaceChildren(...next); return; }
now.forEach((n, i) => {
const w = next[i];
if (n.nodeName !== w.nodeName) n.replaceWith(w);
else if (n.nodeType !== 1) { if (n.data !== w.data) n.data = w.data; }
else if (!n.isEqualNode(w)) _likeCard(n, w);
});
}
WandImagePool._drawCards = function(scrollEl, assets) {
const old = new Map(), tpl = document.createElement('template');
for (const el of scrollEl.children) if (el._card) old.set(el.dataset.assetId, el);
const html = new Map(assets.map(a => [String(a.id), WandImagePool._renderCard(a)]));
tpl.innerHTML = [...html].filter(([id, h]) => !old.has(id) || old.get(id)._card !== h).map(([, h]) => h).join('');
const fresh = new Map([...tpl.content.children].map(el => [el.dataset.assetId, el]));
for (const n of [...scrollEl.childNodes]) if (!n._card || !html.has(n.dataset.assetId)) n.remove();
let at = scrollEl.firstChild;
for (const [id, h] of html) {
const kept = old.get(id), el = kept || fresh.get(id);
if (kept && kept._card !== h) _likeCard(kept, fresh.get(id));
el._card = h;
if (el === at) at = at.nextSibling; else scrollEl.insertBefore(el, at);
}
};
WandImagePool.renderStrip = function() {
WandImagePool.ensureState();
const root = document.getElementById('image-strip');
if (!root) return;
const expanded = !!state.ui.imageStripExpanded;
root.classList.toggle('collapsed', !expanded);
root.classList.toggle('expanded',   expanded);
const all = state.imageAssets || [];
const usedCount = all.filter(a => WandImagePool.getImageAssetStatus(a.id) === 'used').length;
const unusedCount = all.length - usedCount;
const filter = state.ui.imageStripFilter || 'all';
const visible = WandImagePool._filterAssets(all, filter);
const headerEl = root.querySelector('.image-strip-header');
if (headerEl) {
const esc = WandImagePool._escape;
const home = !!(window.WandHome && WandHome.on());      // tabs, not a drawer: home-ui.js
headerEl.innerHTML = home ? WandHome.poolHeader() : `
      <button class="image-strip-toggle" type="button" aria-label="${expanded ? 'Bildpool einklappen' : 'Bildpool ausklappen'}" title="${expanded ? 'Einklappen' : 'Ausklappen'}">
        <span class="image-strip-toggle-arrow${expanded ? '' : ' is-up'}">${WandIcons.svg('down', 10)}</span>
        <span class="image-strip-title">Bildpool</span>
      </button>
      <span class="image-strip-stats">${all.length} Bilder · ${usedCount} verwendet · ${unusedCount} offen</span>
      ${WandImagePool._renderSelectionSummary()}
      ${typeof WandImagePool._renderStarControl === 'function' ? WandImagePool._renderStarControl() : ''}
      ${typeof WandImagePool._renderImageStripFilterDropdown === 'function' ? WandImagePool._renderImageStripFilterDropdown() : ''}
      <span class="image-strip-spacer"></span>
      <button id="image-strip-delete-btn" class="btn btn-small btn-danger-soft image-strip-delete-btn" type="button"></button>
      <button id="image-strip-motifs-btn" class="btn btn-small btn-secondary" type="button" title="Freie Bilder aus Museen als Motive">Motive</button>
      <button id="image-strip-upload-btn" class="btn btn-small btn-primary image-strip-upload-btn" type="button" title="Bilder vom Computer hinzufügen">+ Bilder</button>
    `;
const newUploadBtn = headerEl.querySelector('#image-strip-upload-btn');
if (newUploadBtn) {
newUploadBtn.onclick = (e) => {
e.preventDefault();
WandImagePool.openFilePicker();
};
}
const motifsBtn = headerEl.querySelector('#image-strip-motifs-btn');
if (motifsBtn) motifsBtn.onclick = () => { if (window.WandMotifs) WandMotifs.open(); };
const starControl = headerEl.querySelector('.image-strip-star-control');
if (starControl) {
starControl.onclick = (e) => {
const btn = e.target.closest('button[data-star]');
if (!btn) return;
e.preventDefault();
const N = parseInt(btn.dataset.star, 10);
if (!Number.isFinite(N) || N < 1 || N > 5) return;
WandImagePool._ensureSelectionState();
const sel = state.ui.selectedAssetIds;
const ratingMode = sel.size > 0;
if (!ratingMode) {
const cur = (typeof state.ui.imageStripRatingMin === 'number') ? state.ui.imageStripRatingMin : 0;
state.ui.imageStripRatingMin = (cur === N) ? 0 : N;
WandImagePool.renderStrip();
return;
}
let allAtN = true;
for (const id of sel) {
const a = WandImagePool.getAsset(id);
if (!a) { allAtN = false; break; }
if (WandImagePool.sanitizeRating(a.rating) !== N) { allAtN = false; break; }
}
const targetIds = [...sel];
const newRating = allAtN ? 0 : N;
const result = WandImagePool.setRatingForAssets(targetIds, newRating);
if (result.changed > 0) {
const count = targetIds.length;
if (newRating === 0) {
WandImagePool._toast(count > 1
? WandWords.or(`${count} Bilder haben keine Sterne mehr.`, `Bewertung von ${count} Bildern entfernt.`)
: WandWords.or('Sterne gelöscht.', 'Bewertung entfernt.'));
} else {
WandImagePool._toast(count > 1
? WandWords.or(`${count} Bilder haben ${newRating} ${newRating === 1 ? 'Stern' : 'Sterne'}.`, `${newRating} ${newRating === 1 ? 'Stern' : 'Sterne'} auf ${count} Bilder angewendet.`)
: `${newRating} ${newRating === 1 ? 'Stern' : 'Sterne'} vergeben.`);
}
}
};
}
const filterDropdown = headerEl.querySelector('.image-strip-filter');
if (filterDropdown && typeof WandImagePool.bindImageStripFilterDropdown === 'function') {
WandImagePool.bindImageStripFilterDropdown(filterDropdown);
}
for (const chip of headerEl.querySelectorAll('[data-pool-filter]')) chip.onclick = () => {
const v = chip.dataset.poolFilter;
state.ui.imageStripFilter = v === 'unused' ? 'unused' : 'all';
state.ui.imageStripRatingMin = Number(v) || 0;
WandImagePool.renderStrip();
document.querySelector(`[data-pool-filter="${v}"]`)?.focus({ preventScroll: true });
};
const deleteBtn = headerEl.querySelector('#image-strip-delete-btn');
if (deleteBtn) {
WandImagePool._ensureSelectionState();
const selCount = state.ui.selectedAssetIds.size;
deleteBtn.textContent = selCount > 1 ? `${selCount} löschen` : 'Löschen';
if (selCount === 0) {
deleteBtn.disabled = true;
deleteBtn.setAttribute('aria-disabled', 'true');
deleteBtn.title = WandWords.or('Wähl zuerst ein Bild', 'Wähle Bilder im Bildpool aus');
} else {
deleteBtn.disabled = false;
deleteBtn.removeAttribute('aria-disabled');
deleteBtn.title = selCount === 1
? WandWords.or('Gewähltes Bild löschen', 'Ausgewähltes Bild aus dem Bildpool löschen')
: WandWords.or('Gewählte Bilder löschen', 'Ausgewählte Bilder aus dem Bildpool löschen');
}
deleteBtn.onclick = (e) => {
e.preventDefault();
if (deleteBtn.disabled) return;
WandImagePool.deleteSelectedAssets();
};
}
}
const scrollEl = root.querySelector('.image-strip-scroll');
if (scrollEl) {
const list = { role: 'listbox', 'aria-label': WandWords.or('Deine Bilder', 'Bilder im Bildpool'), 'aria-multiselectable': 'true' }, filled = expanded && visible.length > 0;
for (const k in list) if (filled) scrollEl.setAttribute(k, list[k]); else scrollEl.removeAttribute(k);
if (!expanded) {
scrollEl.innerHTML = '';
} else if (visible.length === 0) {
const ratingMin = (typeof state.ui.imageStripRatingMin === 'number') ? state.ui.imageStripRatingMin : 0;
const noAssets = all.length === 0;
const noActiveFilter = (filter === 'all' && ratingMin === 0);
const hint = noAssets && window.WandHome && WandHome.on() ? (window.WandPlan && WandPlan.isFree() ? 'Noch keine Bilder. Nimm ein Beispielbild. Deine Fotos kommen mit dem Pass.' : 'Noch keine Bilder. Wähl eins, es kommt sofort an die Wand.') : noAssets
? 'Noch keine Bilder. Ziehe Bilder hier hin, klicke auf „+ Bilder" oder nimm freie Museumsbilder unter „Motive".'
: (noActiveFilter
? 'Keine Bilder.'
: WandWords.or('Kein Bild passt zu diesem Filter.', 'Keine Bilder, die zu den aktiven Filtern passen.'));
const asked = !noAssets && window.WandHome && WandHome.poolFind ? WandHome.poolFind.trim() : '';
scrollEl.innerHTML = asked ? `<div class="image-strip-empty"><p>${noActiveFilter ? `Kein Bild heisst „${WandImagePool._escape(asked)}“.` : `Hier heisst kein Bild „${WandImagePool._escape(asked)}“.`}</p><button type="button" class="btn btn-secondary" data-home="pool-all">Alle zeigen</button></div>`
: `<div class="image-strip-empty">${hint}</div>`;
} else {
WandImagePool._drawCards(scrollEl, visible);
}
}
WandImagePool._bindStripEvents();
if (window.WandHome) WandHome.update();
};
