// ===========================================================================
// WANDKOMPOSITION — Bildpool Render Shell
// ===========================================================================
// Owns rendering of the Bildpool strip shell: header markup builder,
// per-render upload-button binding, per-render rating-bar click handler,
// per-render delete-button state + binding, scroll body delegation to
// the per-card renderer. One function on `WandImagePool`:
//
//   • `renderStrip()` — the only function that writes to the strip's
//     DOM (header `innerHTML` + the cards of the scroll body). Every state
//     mutation that should reflect in the UI ends with a
//     `renderStrip()` call. The header is rebuilt via
//     `headerEl.innerHTML = …` on every call, so per-render binding
//     (upload button `onclick`, rating bar `onclick`, delete button
//     state + `onclick`) is intentional — never assume listeners from
//     the previous render survive.
//
// Composition (preserved verbatim):
//
//   <aside id="image-strip" class="[expanded|collapsed]">
//     <div class="image-strip-header">
//       <button class="image-strip-toggle" …>▾/▴ Bildpool</button>
//       <span class="image-strip-stats">N Bilder · N verwendet · N offen</span>
//       ${_renderSelectionSummary()}                  ← selection module
//       ${_renderStarControl()}                       ← rating module
//       ${_renderImageStripFilterDropdown()}          ← filters module
//       <span class="image-strip-spacer"></span>
//       <button id="image-strip-delete-btn" …></button>
//       <button id="image-strip-upload-btn" …>+ Bilder</button>
//     </div>
//     <div class="image-strip-scroll">
//       … cards via _renderCard() OR empty-state hint OR ''
//     </div>
//   </aside>
//
// Per-render bindings (preserved verbatim):
//
//   1. Upload button — direct `newUploadBtn.onclick = (e) => {
//      e.preventDefault(); WandImagePool.openFilePicker(); };`
//      MUST stay direct (no delegation, no async wrapper, no
//      setTimeout) so the user gesture survives `showPicker()` /
//      `.click()`. The previous implementation routed clicks through
//      the strip-root delegated handler, which added a bubble step
//      that detached user-activation in some browsers and silently
//      no-op'd. The direct assignment keeps the call chain as short
//      as possible.
//
//   2. Star control — `starControl.onclick` decides intent at
//      click-time, two modes (no Alt-click escape hatch):
//      • Selection ≥ 1 → write rating N to selection via
//        `setRatingForAssets`. If ALL selected at N → click N clears
//        to 0 (toggle). Count-aware toast wording.
//      • No selection → toggle `state.ui.imageStripRatingMin`
//        between 0 and N. Re-render.
//      The control's visual `.rating-mode` class is decided in render
//      (`_renderStarControl()` lives in the rating module). The
//      handler is bound here because it's rebound per render
//      alongside upload + delete buttons.
//
//   3. Filter dropdown — `bindImageStripFilterDropdown(dropdownEl)`
//      from `image-strip-filters.js` owns open/close + menu-item
//      click. Bound here per render because the dropdown markup is
//      rebuilt on every header `innerHTML =`.
//
//   4. Delete button — label / `title` / `disabled` / `aria-disabled`
//      reflect the current selection size. Click routes through
//      `WandImagePool.deleteSelectedAssets()` — same chokepoint as
//      the keyboard Delete/Backspace + context-menu paths, so
//      confirm copy + undo toast wording stay consistent.
//
// Scroll body fork:
//   • collapsed → empty string
//   • visible.length === 0 → empty-state hint:
//       no assets at all → "Noch keine Bilder. Ziehe Bilder hier hin
//                            oder klicke auf „+ Bilder"."
//       filter='all' / ratingMin=0 → "Keine Bilder."
//       any active filter → "Keine Bilder, die zu den aktiven
//                            Filtern passen."
//   • else → `_drawCards()`: a card keeps its element, only what changed on it
//     is written (a tap: the mark), so scroll position, focus and photos stay
//
// Final step: `WandImagePool._bindStripEvents()` (idempotent — the
// `_bound` flag inside it ensures listeners are bound exactly once
// across all `renderStrip` calls).
//
// It does NOT:
//   • bind keyboard / click / drag / file-drop listeners directly
//     (those are owned by their respective modules and bound via
//     `_bindStripEvents` orchestration in core)
//   • mutate project state except for the rating-filter write
//     inside the rating-bar onclick (preserved verbatim — UI state
//     only, never undoable)
//   • call `saveToHistory`
//   • render individual cards (delegates to `_renderCard`)
//   • own the upload pipeline / file picker activation
//     (delegates to `openFilePicker`)
//
// Load order (index.html): MUST come AFTER every helper this module
// composes — lookup, view, rating, selection, card, plus the chokepoints
// `setRatingForAssets`, `_toast`, `deleteSelectedAssets`, `openFilePicker`.
// Loaded BEFORE `app.js` because `app.js` triggers `WandImagePool.init()`
// which calls `renderStrip()`. Defensive `window.WandImagePool ||= {}`
// keeps load-time errors away even if `image-strip.js` fails to load.
// ===========================================================================

window.WandImagePool = window.WandImagePool || {};

/** `is` becomes like `want`: attributes and texts are written where they differ, a part of another kind is replaced. */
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

/** The cards of `assets`, in this order. A card that is there already stays the same element (`_card`: what was written into it). */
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

  // Header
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
    // The hidden file input is intentionally NOT part of this innerHTML — it
    // lives in document.body and is created once via _ensureFileInput(). That
    // keeps a single bound change-listener and prevents the input from being
    // rebuilt mid-flight (e.g. while the OS file picker is still open).
    //
    // Wire the upload button DIRECTLY (no delegation hop). The previous
    // implementation routed clicks through the strip-root delegated handler,
    // which added a bubble step + a closest() resolution between the user
    // gesture and `showPicker()`. In some browsers this was enough to
    // detach the user-activation context and silently no-op. The direct
    // assignment keeps the call chain as short as possible:
    //   click handler → openFilePicker() → showPicker()/click()
    const newUploadBtn = headerEl.querySelector('#image-strip-upload-btn');
    if (newUploadBtn) {
      newUploadBtn.onclick = (e) => {
        e.preventDefault();
        WandImagePool.openFilePicker();
      };
    }

    const motifsBtn = headerEl.querySelector('#image-strip-motifs-btn');
    if (motifsBtn) motifsBtn.onclick = () => { if (window.WandMotifs) WandMotifs.open(); };

    // Lightroom-style 5-star control — single delegated handler.
    // Mode is decided fresh at click-time:
    //   • No selection → toggle `imageStripRatingMin` (0 if click matches
    //                    current filter, else N).
    //   • Selection ≥ 1 → write rating N to all selected assets via the
    //                    `setRatingForAssets` chokepoint. If ALL selected
    //                    are already at N, click N → clear to 0.
    //
    // The control's visual `.rating-mode` class is decided in render
    // (rating module's `_renderStarControl`). Hover-preview is pure CSS.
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
          // Filter mode: toggle ratingMin
          const cur = (typeof state.ui.imageStripRatingMin === 'number') ? state.ui.imageStripRatingMin : 0;
          state.ui.imageStripRatingMin = (cur === N) ? 0 : N;
          WandImagePool.renderStrip();
          return;
        }

        // Rating mode: detect "all selected at N" → toggle to 0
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
              ? `Bewertung von ${count} Bildern entfernt.`
              : 'Bewertung entfernt.');
          } else {
            WandImagePool._toast(count > 1
              ? `${newRating} ${newRating === 1 ? 'Stern' : 'Sterne'} auf ${count} Bilder angewendet.`
              : `${newRating} ${newRating === 1 ? 'Stern' : 'Sterne'} vergeben.`);
          }
        }
      };
    }

    // Filter dropdown — open/close lifecycle owned by the filters module.
    // Rebound per render because the dropdown markup is rebuilt on every
    // header `innerHTML =`.
    const filterDropdown = headerEl.querySelector('.image-strip-filter');
    if (filterDropdown && typeof WandImagePool.bindImageStripFilterDropdown === 'function') {
      WandImagePool.bindImageStripFilterDropdown(filterDropdown);
    }

    // Zuhause: one menu for stars and for what does not hang yet.
    for (const chip of headerEl.querySelectorAll('[data-pool-filter]')) chip.onclick = () => {
      const v = chip.dataset.poolFilter;
      state.ui.imageStripFilter = v === 'unused' ? 'unused' : 'all';
      state.ui.imageStripRatingMin = Number(v) || 0;
      WandImagePool.renderStrip();
      document.querySelector(`[data-pool-filter="${v}"]`)?.focus({ preventScroll: true });
    };

    // Delete button — label / title / disabled state reflect current
    // selection. Click routes through the same path as the keyboard delete
    // so the confirm copy stays consistent.
    const deleteBtn = headerEl.querySelector('#image-strip-delete-btn');
    if (deleteBtn) {
      WandImagePool._ensureSelectionState();
      const selCount = state.ui.selectedAssetIds.size;
      deleteBtn.textContent = selCount > 1 ? `${selCount} löschen` : 'Löschen';
      if (selCount === 0) {
        deleteBtn.disabled = true;
        deleteBtn.setAttribute('aria-disabled', 'true');
        deleteBtn.title = WandWords.say('Wähle Bilder im Bildpool aus');
      } else {
        deleteBtn.disabled = false;
        deleteBtn.removeAttribute('aria-disabled');
        deleteBtn.title = selCount === 1
          ? WandWords.say('Ausgewähltes Bild aus dem Bildpool löschen')
          : WandWords.say('Ausgewählte Bilder aus dem Bildpool löschen');
      }
      deleteBtn.onclick = (e) => {
        e.preventDefault();
        if (deleteBtn.disabled) return;
        WandImagePool.deleteSelectedAssets();
      };
    }
  }

  // Scroll body
  const scrollEl = root.querySelector('.image-strip-scroll');
  if (scrollEl) {
    if (!expanded) {
      scrollEl.innerHTML = '';
    } else if (visible.length === 0) {
      const ratingMin = (typeof state.ui.imageStripRatingMin === 'number') ? state.ui.imageStripRatingMin : 0;
      const noAssets = all.length === 0;
      const noActiveFilter = (filter === 'all' && ratingMin === 0);
      const hint = noAssets && window.WandHome && WandHome.on() ? (window.WandPlan && WandPlan.isFree() ? 'Noch keine eigenen Bilder. Hol dir Werke aus Museen, oder schalte mit dem Pass deine eigenen Fotos frei.' : 'Noch keine Bilder. Wähle Fotos, sie kommen sofort an die Wand.') : noAssets
        ? 'Noch keine Bilder. Ziehe Bilder hier hin, klicke auf „+ Bilder" oder nimm freie Museumsbilder unter „Motive".'
        : (noActiveFilter
            ? 'Keine Bilder.'
            : 'Keine Bilder, die zu den aktiven Filtern passen.');
      const asked = !noAssets && window.WandHome && WandHome.poolFind ? WandHome.poolFind.trim() : '';
      scrollEl.innerHTML = asked ? `<div class="image-strip-empty"><p>${noActiveFilter ? '' : 'In dieser Auswahl: '}Kein Bild mit „${WandImagePool._escape(asked)}“ im Namen.</p><button type="button" class="btn btn-secondary" data-home="pool-all">Alle zeigen</button></div>`
        : `<div class="image-strip-empty">${hint}</div>`;
    } else {
      WandImagePool._drawCards(scrollEl, visible);
    }
  }
  // Wire everything (idempotent)
  WandImagePool._bindStripEvents();
  if (window.WandHome) WandHome.update();
};
