// ============================================================
// WANDKOMPOSITION — Layout variants: sidebar panel + compare dialog
// ============================================================
// Model in variants.js. The panel lists the variants with a mini wall,
// renames inline, switches on click and deletes after a confirm. The
// compare dialog shows every variant side by side with the figures that
// decide between them: rules and checks met, drill points, plan kind,
// size of the arrangement and its centre height.
// ============================================================

/** Mini wall: zones light, frames in their colour; width in px. */
function variantPreviewSvg(layout, width) {
  const W = state.wall.width, H = state.wall.height;
  const vw = width, vh = Math.max(24, Math.round(vw * H / W));
  const k = vw / W;
  const n = v => (v * k).toFixed(1);
  let out = `<svg class="variant-preview" viewBox="0 0 ${vw} ${vh}" width="${vw}" height="${vh}" aria-hidden="true">`;
  out += `<rect x="0" y="0" width="${vw}" height="${vh}" fill="#fff" stroke="#cfd6df"/>`;
  for (const z of (window.WandZones ? WandZones.list(state) : [])) {
    out += `<rect x="${n(z.x)}" y="${n(z.y)}" width="${n(z.width)}" height="${n(z.height)}" fill="#f1ece4" stroke="#d8cdbd" stroke-width="0.6"/>`;
  }
  for (const f of layout.frames || []) {
    const c = /^#[0-9a-fA-F]{6}$/.test(f.color || '') ? f.color : '#4361ee';
    out += `<rect x="${n(f.x)}" y="${n(f.y)}" width="${n(f.width)}" height="${n(f.height)}" fill="${hexToRgba(c, 0.22)}" stroke="${c}" stroke-width="0.8"/>`;
  }
  return out + '</svg>';
}

function _variantCountText(layout) {
  const nf = (layout.frames || []).length;
  const nr = (layout.constraints || []).filter(c => c && c.enabled !== false).length;
  return `${nf} ${nf === 1 ? 'Bild' : 'Bilder'} · ${nr} ${nr === 1 ? 'Regel' : 'Regeln'}`;
}

function renderVariantsPanel() {
  const list = document.getElementById('variant-list');
  if (!list) return;
  const variants = WandVariants.list(state);
  const cmp = document.getElementById('btn-variant-compare');
  if (cmp) cmp.disabled = variants.length < 2;
  const add = document.getElementById('btn-variant-new');
  if (add) add.disabled = variants.length >= WandVariants.MAX;
  if (!variants.length) {
    list.innerHTML = '<li class="variant-empty">Noch keine Varianten. „+ Variante“ legt eine Kopie des aktuellen Layouts an — so lässt sich eine Alternative ausprobieren, ohne das Original zu verlieren.</li>';
    return;
  }
  // Do not rebuild while the user is typing a name (would drop focus).
  if (list.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return;
  list.innerHTML = variants.map(v => {
    const active = v.id === state.activeVariantId;
    const layout = WandVariants.layoutOf(state, v);
    return `<li class="variant-item${active ? ' active' : ''}" data-variant-id="${escHtml(v.id)}"${active ? ' aria-current="true"' : ''}>
      ${variantPreviewSvg(layout, 64)}
      <div class="variant-body">
        <input class="variant-name-input" value="${escHtml(v.name)}" aria-label="Name der Variante" maxlength="60">
        <div class="variant-meta">${active ? '<span class="variant-badge">auf der Wand</span> ' : ''}${_variantCountText(layout)}</div>
      </div>
      ${active ? '' : `<button class="variant-open btn btn-small btn-secondary" data-action="open" aria-label="Variante „${escHtml(v.name)}“ auf die Wand">Öffnen</button>`}
      <button class="variant-del" data-action="delete" aria-label="Variante „${escHtml(v.name)}“ löschen" title="Löschen"${variants.length < 2 ? ' disabled' : ''}>×</button>
    </li>`;
  }).join('');
}

// The layout on the wall changed wholesale: fresh history, no selection.
function _afterVariantSwap() {
  state.selectedFrameId = null;
  state.selectedFrameIds = new Set();
  state.selectedGroupId = null;
  state.selectedGuideId = null;
  state.drag = null;
  state.marquee = null;
  if (state.ui) state.ui._lastSolvedPos = state.ui._ledge = null;
  if (window.clearSmartSpacingFull) clearSmartSpacingFull();
  if (window.WandLocalImages) {
    WandLocalImages.preloadProjectImages(state.frames)
      .then(count => { if (count > 0) render(); })
      .catch(err => console.warn('[Variants] Image preload failed:', err));
  }
  state.history = [];
  state.historyIndex = -1;
  saveToHistory();
  if (window.WandProjects) WandProjects.markProjectDirty();
  refreshUI();
}

function _variantToast(msg) {
  if (window.WandProjects && WandProjects._showToast) WandProjects._showToast(msg);
}

function createVariant() {
  if (!WandPlan.allow('variants')) return null;
  const v = WandVariants.create(state);
  if (!v) { _variantToast(`Höchstens ${WandVariants.MAX} Varianten pro Projekt.`); return null; }
  _afterVariantSwap();
  _variantToast(`„${v.name}“ angelegt — Kopie des bisherigen Layouts.`);
  return v;
}

function switchVariant(id) {
  if (!WandVariants.switchTo(state, id)) return false;
  _afterVariantSwap();
  const v = WandVariants.active(state);
  _variantToast(`„${v.name}“ ist jetzt auf der Wand.`);
  return true;
}

function deleteVariant(id, skipConfirm) {
  const v = WandVariants.list(state).find(x => x.id === id);
  if (!v) return false;
  if (!skipConfirm && !confirm(`Variante „${v.name}“ löschen? Das lässt sich nicht rückgängig machen.`)) return false;
  const wasActive = v.id === state.activeVariantId;
  if (!WandVariants.remove(state, id)) return false;
  if (wasActive) _afterVariantSwap();
  else { if (window.WandProjects) WandProjects.markProjectDirty(); renderVariantsPanel(); }
  return true;
}

function renameVariant(id, name) {
  const ok = WandVariants.rename(state, id, name);
  if (ok && window.WandProjects) WandProjects.markProjectDirty();
  else if (!ok && String(name || '').trim()) _variantToast('Diesen Namen hat schon eine andere Variante.');
  _syncVariantRow(id);
  return ok;
}

// Update one row in place after a rename. Rebuilding the list here would
// swallow the click that ended the edit (the button under the mouse is
// replaced between mousedown and click).
function _syncVariantRow(id) {
  const v = WandVariants.list(state).find(x => x.id === id);
  const li = [...document.querySelectorAll('#variant-list .variant-item')].find(el => el.dataset.variantId === id);
  if (!v || !li) { renderVariantsPanel(); return; }
  const input = li.querySelector('.variant-name-input');
  if (input && input.value !== v.name) input.value = v.name;
  const open = li.querySelector('[data-action="open"]');
  if (open) open.setAttribute('aria-label', `Variante „${v.name}“ auf die Wand`);
  const del = li.querySelector('[data-action="delete"]');
  if (del) del.setAttribute('aria-label', `Variante „${v.name}“ löschen`);
}

// ------------------------------------------------------------------
// Compare dialog
// ------------------------------------------------------------------

function _variantCompareCard(v) {
  const active = v.id === state.activeVariantId;
  const m = WandVariants.metrics(state, v);
  const f1 = x => WandUnits.formatValue(x, 1);
  const unit = WandUnits.unitLabel();
  const ok = (a, b) => `<span class="${a === b ? 'vc-ok' : 'vc-fail'}">${a} / ${b}</span>`;
  const rows = [
    ['Bilder', m.frames],
    ['Regeln erfüllt', m.rules ? ok(m.rulesPassed, m.rules) : '–'],
    ['Prüfungen', m.checks ? ok(m.checksPassed, m.checks) : '–'],
    ['Bohrpunkte', m.drillPoints],
    ['Plan', m.planKind === 'drill' ? 'Bohrplan' : '<span class="vc-fail">Rahmenkanten-Plan</span>'],
    ['Fläche', m.bbox ? `${f1(m.bbox.width)} × ${f1(m.bbox.height)} ${unit}` : '–'],
    ['Mitte über Boden', m.centreFromFloor != null ? `${f1(m.centreFromFloor)} ${unit}` : '–'],
  ];
  return `<div class="vc-card${active ? ' active' : ''}" data-variant-id="${escHtml(v.id)}">
    ${variantPreviewSvg(WandVariants.layoutOf(state, v), 220)}
    <div class="vc-name">${escHtml(v.name)}</div>
    <div class="vc-verdict ${m.allPass ? 'vc-ok' : 'vc-fail'}">${m.allPass ? `${WandIcons.svg('check', 13)} alle Prüfungen bestanden${m.warnings ? ` · ${m.warnings} Hinweis${m.warnings > 1 ? 'e' : ''}` : ''}` : `${WandIcons.svg('close', 12)} Abweichungen`}</div>
    <table class="vc-table">${rows.map(([k, val]) => `<tr><th>${k}</th><td>${val}</td></tr>`).join('')}</table>
    ${active ? '<div class="vc-current">auf der Wand</div>'
             : `<button type="button" class="btn btn-small btn-primary" data-variant-open="${escHtml(v.id)}">Öffnen</button>`}
  </div>`;
}

// Large comparison of two variants, A and B: side by side, or one at a time
// in the same place ("Umschalten") — a change is easiest to see when the
// wall does not move. View only; nothing here writes to the project.
const _vc = { view: 'grid', a: null, b: null, showB: false };

function _vcImageId(f) {
  const a = f.imageAssetId ? (state.imageAssets || []).find(x => x.id === f.imageAssetId) : null;
  return (a && a.imageId) || f.imageId || null;
}

/** The wall as it would look: pictures, furniture, no measurements. Units: cm. */
function variantLookSvg(layout, prefix) {
  const W = state.wall.width, H = state.wall.height;
  const line = Math.max(W, H) / 400;
  let out = `<svg class="vc-look" viewBox="0 0 ${W} ${H}" role="img" aria-label="Wand mit ${(layout.frames || []).length} Bildern">`;
  out += `<rect width="${W}" height="${H}" fill="${(window.Wand3D && state.projectSettings && state.projectSettings.wallColor) ? Wand3D.wallColor() : '#f7f5f0'}"/>`;
  if (window.WandHome && WandHome.on()) out += WandHome.roomSvg(z => [z.x, z.y, z.width, z.height]);
  else for (const z of (window.WandZones ? WandZones.list(state) : [])) {
    out += `<rect x="${z.x}" y="${z.y}" width="${z.width}" height="${z.height}" fill="#e4ddd1" stroke="#cfc5b5" stroke-width="${line}"/>`;
  }
  (layout.frames || []).forEach((f, i) => {
    const id = `${prefix}-${i}`, imageId = _vcImageId(f);
    const url = (imageId && window.WandLocalImages && WandLocalImages.getCachedObjectUrl(imageId))
      || f.imageDataUrl || f.thumbnailDataUrl || null;
    const round = f.shape === 'circle' || f.shape === 'oval';
    const shape = attrs => round
      ? `<ellipse cx="${f.x + f.width / 2}" cy="${f.y + f.height / 2}" rx="${f.width / 2}" ry="${f.height / 2}" ${attrs}/>`
      : `<rect x="${f.x}" y="${f.y}" width="${f.width}" height="${f.height}" ${attrs}/>`;
    if (url) {
      out += `<clipPath id="${id}">${shape('')}</clipPath>`
        + `<image href="${escHtml(url)}" x="${f.x}" y="${f.y}" width="${f.width}" height="${f.height}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id})"/>`;
    } else out += shape('fill="#fff"');
    out += shape(`fill="none" stroke="#2b2b2b" stroke-width="${line * 1.6}"`);
  });
  return out + '</svg>';
}

function _vcPane(v, letter) {
  const m = WandVariants.metrics(state, v), active = v.id === state.activeVariantId;
  const f1 = x => WandUnits.formatValue(x, 1), unit = WandUnits.unitLabel();
  const facts = [`${m.frames} ${m.frames === 1 ? 'Bild' : 'Bilder'}`];
  if (m.bbox) facts.push(`Fläche ${f1(m.bbox.width)} × ${f1(m.bbox.height)} ${unit}`, `Mitte ${f1(m.centreFromFloor)} ${unit} über Boden`);
  return `<div class="vc-pane" data-letter="${letter}">
    ${variantLookSvg(WandVariants.layoutOf(state, v), `vc-${letter}`)}
    <div class="vc-pane-foot">
      <span class="vc-letter">${letter}</span>
      <div class="vc-pane-text"><div class="vc-name">${escHtml(v.name)}</div>
        <div class="variant-meta">${escHtml(facts.join(' · '))} · <span class="${m.allPass ? 'vc-ok' : 'vc-fail'}">${m.allPass ? `${WandIcons.svg('check', 13)} alle Prüfungen bestanden${m.warnings ? ` · ${m.warnings} Hinweis${m.warnings > 1 ? 'e' : ''}` : ''}` : `${WandIcons.svg('close', 12)} Abweichungen`}</span></div></div>
      ${active ? '<span class="vc-current">auf der Wand</span>'
               : `<button type="button" class="btn btn-small btn-primary" data-variant-open="${escHtml(v.id)}">Öffnen</button>`}
    </div>
  </div>`;
}

function _renderVariantCompare() {
  const list = WandVariants.list(state), large = _vc.view !== 'grid';
  const grid = document.getElementById('variant-compare-grid'), box = document.getElementById('variant-compare-large');
  document.querySelector('.variant-compare-dialog').classList.toggle('is-large', large);
  document.querySelectorAll('[data-vc-view]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.vcView === _vc.view)));
  grid.hidden = large;
  box.hidden = !large;
  document.getElementById('vc-picks').hidden = !large;
  document.getElementById('btn-vc-flip').hidden = _vc.view !== 'flip';
  grid.innerHTML = large ? '' : list.map(_variantCompareCard).join('');
  if (!large) { box.innerHTML = ''; return; }
  const a = list.find(v => v.id === _vc.a), b = list.find(v => v.id === _vc.b);
  for (const [id, cur] of [['vc-pick-a', a], ['vc-pick-b', b]]) {
    document.getElementById(id).innerHTML = list.map(v =>
      `<option value="${escHtml(v.id)}"${v === cur ? ' selected' : ''}>${escHtml(v.name)}</option>`).join('');
  }
  box.classList.toggle('is-flip', _vc.view === 'flip');
  box.innerHTML = _vc.view === 'flip' ? _vcPane(_vc.showB ? b : a, _vc.showB ? 'B' : 'A') : _vcPane(a, 'A') + _vcPane(b, 'B');
}

function setVariantCompareView(view) {
  _vc.view = view;
  _vc.showB = false;
  _renderVariantCompare();
  if (view === 'grid' || !window.WandLocalImages) return;
  // Stored variants' pictures may not be loaded yet: thumbnails first, then sharp.
  const frames = WandVariants.allFrames(state).map(f => ({ imageId: _vcImageId(f) }));
  WandLocalImages.preloadProjectImages(frames)
    .then(n => { if (n > 0 && _vc.view !== 'grid') _renderVariantCompare(); })
    .catch(err => console.warn('[Variants] Image preload failed:', err));
}

/** Choosing the variant that is on the other side swaps the two. */
function pickCompareVariant(side, id) {
  const other = side === 'a' ? 'b' : 'a';
  if (_vc[other] === id) _vc[other] = _vc[side];
  _vc[side] = id;
  _vc.showB = side === 'b';
  _renderVariantCompare();
}

function flipVariantCompare() {
  if (_vc.view !== 'flip') return;
  _vc.showB = !_vc.showB;
  _renderVariantCompare();
}

function openVariantCompare() {
  const ov = document.getElementById('variant-compare-overlay');
  const list = WandVariants.list(state);
  if (!ov || list.length < 2) return;
  _vc.a = state.activeVariantId;
  _vc.b = list.find(v => v.id !== _vc.a).id;
  setVariantCompareView('grid');
  ov.style.display = 'flex';
  ov.querySelector('[data-variant-open]')?.focus({ preventScroll: true });
}

function closeVariantCompare() {
  const ov = document.getElementById('variant-compare-overlay');
  if (!ov || ov.style.display === 'none') return;
  ov.style.display = 'none';
  document.getElementById('btn-variant-compare')?.focus({ preventScroll: true });
}

function initVariantsUI() {
  const list = document.getElementById('variant-list');
  if (!list) return;
  document.getElementById('btn-variant-new')?.addEventListener('click', createVariant);
  document.getElementById('btn-variant-compare')?.addEventListener('click', openVariantCompare);
  document.getElementById('btn-variant-compare-close')?.addEventListener('click', closeVariantCompare);
  for (const id of ['variant-compare-grid', 'variant-compare-large']) {
    document.getElementById(id)?.addEventListener('click', e => {
      const btn = e.target.closest('[data-variant-open]');
      if (!btn) return;
      closeVariantCompare();
      switchVariant(btn.dataset.variantOpen);
    });
  }
  document.querySelectorAll('[data-vc-view]').forEach(b => b.addEventListener('click', () => setVariantCompareView(b.dataset.vcView)));
  document.getElementById('vc-pick-a')?.addEventListener('change', e => pickCompareVariant('a', e.target.value));
  document.getElementById('vc-pick-b')?.addEventListener('change', e => pickCompareVariant('b', e.target.value));
  document.getElementById('btn-vc-flip')?.addEventListener('click', flipVariantCompare);
  // Capture phase: Escape closes the dialog and goes no further (the app's
  // own Escape would otherwise also clear the selection behind it).
  document.addEventListener('keydown', e => {
    const ov = document.getElementById('variant-compare-overlay');
    if (e.key === 'Escape' && ov && ov.style.display !== 'none') {
      e.stopImmediatePropagation();
      e.preventDefault();
      closeVariantCompare();
    } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && ov && ov.style.display !== 'none'
               && _vc.view === 'flip' && e.target.tagName !== 'SELECT') {
      e.stopImmediatePropagation();   // would nudge the selected frame behind the dialog
      e.preventDefault();
      flipVariantCompare();
    }
  }, true);
  list.addEventListener('click', e => {
    const li = e.target.closest('.variant-item');
    if (!li) return;
    const action = e.target.closest('[data-action]');
    if (action && action.dataset.action === 'delete') { deleteVariant(li.dataset.variantId); return; }
    if (action && action.dataset.action === 'open') { switchVariant(li.dataset.variantId); return; }
  });
  list.addEventListener('change', e => {
    const li = e.target.closest('.variant-item');
    if (!li || !e.target.classList.contains('variant-name-input')) return;
    renameVariant(li.dataset.variantId, e.target.value);
  });
  renderVariantsPanel();
}

initVariantsUI();
