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
    list.innerHTML = `<li class="variant-empty">${WandWords.say('Eine Variante ist eine Kopie zum Ausprobieren. Das Original bleibt.')}</li>`;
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
        <input class="variant-name-input" value="${escHtml(v.name)}" aria-label="${WandWords.say('Name der Variante')}" maxlength="60">
        <div class="variant-meta">${active ? '<span class="variant-badge">auf der Wand</span> ' : ''}${_variantCountText(layout)}</div>
      </div>
      ${active ? '' : `<button class="variant-open btn btn-small btn-secondary" data-action="open" aria-label="${WandWords.say('Variante')} „${escHtml(v.name)}“ auf die Wand">Öffnen</button>`}
      <button class="variant-del" data-action="delete" aria-label="${WandWords.say('Variante')} „${escHtml(v.name)}“ löschen" title="Löschen"${variants.length < 2 ? ' disabled' : ''}>×</button>
    </li>`;
  }).join('');
}

// The layout on the wall changed wholesale: fresh history, no selection. Every other wall and every other idea comes through here.
function _afterVariantSwap() {
  state.selectedFrameId = null;
  state.selectedFrameIds = new Set();
  state.selectedGroupId = null;
  state.selectedGuideId = null;
  state.drag = null;
  state.marquee = null;
  if (state.ui) state.ui._lastSolvedPos = state.ui._ledge = null;
  letGoOfZone();                                           // the thing that was chosen, and its card (zones-ui.js)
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

// ---- Undo, idea by idea (docs/DECISIONS.md) ----------------
// Every variant keeps its own steps while the app is open. All variants share the wall, the furniture, the
// frame types, the settings and the picture pool; only LAYOUT_KEYS are a variant's own. So when one comes
// back on the wall its old steps are brought up to date first: they keep their layouts and take over
// everything shared as it is NOW. Undo can then never change another variant without anybody seeing it.
// Not for a wall joined to others at corners: there one step may change two walls (room-ui.js), and the
// history starts afresh as before.

const _vuParked = new Map();                               // variant id → { history, index }; only for the wall that is open

/** Nothing of this belongs to another wall or project. */
function forgetVariantHistories() { _vuParked.clear(); if (window.WandRoomUI && WandRoomUI.forget) WandRoomUI.forget(); }      // and the walls a step back set aside (room-ui.js)

const _vuJoined = () => !!(window.WandRoom && state.activeWallId && WandRoom.row(state, state.activeWallId));

/** One old step with the shared things of today. A picture it shows that has left the pool since comes back with it. */
function _vuRebase(step, now) {
  const d = JSON.parse(step), out = { ...now };
  layoutToHeight(d, d.wall.height, now.wall.height);       // the wall may have another height since: the floor stays
  for (const k of WandVariants.LAYOUT_KEYS) out[k] = d[k] || [];
  for (const k of Object.keys(now)) if (/^next[A-Z]\w*Id$/.test(k)) out[k] = Math.max(Number(now[k]) || 1, Number(d[k]) || 1);
  const missing = (key, ids) => (d[key] || []).filter(x => ids.has(x.id) && !now[key].some(y => y.id === x.id));
  out.imageAssets = [...now.imageAssets, ...missing('imageAssets', new Set(out.frames.map(f => f.imageAssetId)))];
  out.frameTypes = [...now.frameTypes, ...missing('frameTypes', new Set(out.frames.map(f => f.frameTypeId)))];
  return JSON.stringify(out);
}

/** After a swap: the steps of the variant now on the wall, around its present state. */
function _vuResume(kept) {
  if (!kept || _vuJoined()) return;
  const top = state.history[state.historyIndex], now = JSON.parse(top);
  // Only the steps taken on this wall, on its own: a step of another wall or of a row of walls (a side wall added and
  // undone, a wall separated again) would put that wall's pictures on this one. The run around the present step stays.
  const own = s => { const d = JSON.parse(s); return d.wallId === now.wallId && !d.room; };
  let from = kept.index, to = kept.index;
  while (from > 0 && own(kept.history[from - 1])) from--;
  while (to < kept.history.length - 1 && own(kept.history[to + 1])) to++;
  kept = { history: kept.history.slice(from, to + 1), index: kept.index - from };
  if (window.WandRoomUI && WandRoomUI.forget) WandRoomUI.forget();               // no step here can bring a set-aside wall back
  const list = kept.history.map((s, i) => (i === kept.index ? top : _vuRebase(s, now)));
  // Steps that only changed something shared are equal now: one press of undo must do something visible.
  const out = []; let index = 0;
  list.forEach((s, i) => { if (!out.length || out[out.length - 1] !== s) out.push(s); if (i === kept.index) index = out.length - 1; });
  state.history = out; state.historyIndex = index;
  updateUndoRedoButtons();
}

function _vuPark(id) { if (id && !_vuJoined()) _vuParked.set(id, { history: state.history.slice(), index: state.historyIndex }); }

/** Every step somebody can still go back to (project-storage.js keeps their pictures). */
function variantHistorySteps() { return [..._vuParked.values()].flatMap(p => p.history); }
/** Change every one of them in place, one for one (local-image-store.js: a base64 picture got its file). */
function mapVariantHistorySteps(fn) { for (const p of _vuParked.values()) p.history = p.history.map(fn); }

// ---- Another idea on the wall is seen to come (job 51; Zuhause, Gratis) ----
// A picture both ideas have glides to its new place, as after a step back (app.js _flyBack); with many changes the wall
// fades over. The state is final at once, this is only looks; nothing moves in 3D or with "Bewegung reduzieren".

const _VU_FEW = 8;                                         // as many as a step back lets fly
let _vuFading = null;

/** Which picture of `to` is which of `was`: the same frame with the same picture, then the same picture, then the same frame. */
function _vuPairs(was, to) {
  const left = new Set(was), out = new Map(), same = [(a, b) => a.id === b.id && (a.imageAssetId || null) === (b.imageAssetId || null), (a, b) => b.imageAssetId && a.imageAssetId === b.imageAssetId, (a, b) => a.id === b.id];
  for (const eq of same) for (const b of to) if (!out.has(b)) { const a = [...left].find(x => eq(x, b)); if (a) { out.set(b, a); left.delete(a); } }
  return { pairs: out, gone: left.size };
}

/** The wall as it was, lying over the new one and fading. It takes no tap, and the next touch or key ends it. */
function _vuFade(copy) {
  svg.after(copy);
  const end = () => { if (_vuFading === end) _vuFading = null; copy.remove(); for (const t of ['pointerdown', 'keydown', 'wheel']) removeEventListener(t, end, true); };
  _vuFading = end;
  for (const t of ['pointerdown', 'keydown', 'wheel']) addEventListener(t, end, { capture: true, passive: true });
  const a = copy.animate([{ opacity: 1 }, { opacity: 0 }], { duration: WandFeel.ms('spring-ms'), easing: 'linear', fill: 'forwards' });
  a.onfinish = a.oncancel = end;
}
function _vuCopy() {
  const copy = svg.cloneNode(true);
  // Its own names: the new wall may not cut its pictures by the old one's shapes, and nobody may take them for pictures.
  for (const e of copy.querySelectorAll('*')) for (const a of [...e.attributes]) {
    if (a.name === 'id') a.value = `was-${a.value}`;
    else if (a.name === 'data-frame-id') { e.removeAttribute(a.name); e.dataset.wasFrame = ''; }      // its shadow and moulding stay (theme-home.css)
    else if (/^(data-zone-id|data-key-for|tabindex)$/.test(a.name)) e.removeAttribute(a.name);
    else if (a.value.includes('url(')) a.value = a.value.replace(/url\((["']?)#/g, 'url($1#was-');
    else if (/href$/.test(a.name) && a.value[0] === '#') a.value = `#was-${a.value.slice(1)}`;
  }
  copy.setAttribute('aria-hidden', 'true'); copy.dataset.was = '';
  Object.assign(copy.style, { position: 'absolute', inset: '0', pointerEvents: 'none' });
  return copy;
}

/** Before the swap: look at both walls. Returns what to do once the new one is drawn. */
function _vuMove(next) {
  if (_vuFading) _vuFading();
  if (!_vcHome() || !window.WandFeel || !WandFeel.gliding() || !next || (window.Wand3D && Wand3D.active)) return () => {};
  const off = (a, b) => Math.abs(a - b) > 0.05, was = state.frames.map(f => ({ ...f })), { pairs, gone } = _vuPairs(was, next);
  const moved = [...pairs].filter(([b, a]) => off(a.x, b.x) || off(a.y, b.y) || off(a.width, b.width) || off(a.height, b.height)), fresh = next.filter(b => !pairs.has(b)), n = moved.length + fresh.length + gone;
  if (!n) return () => {};
  if (n > _VU_FEW || !pairs.size) { const copy = _vuCopy(); return () => _vuFade(copy); }
  return () => {
    for (const f of fresh) { const g = _frameEl(f.id); if (g) WandFeel.pop(g); }
    _glideFrom(new Map(moved.map(([f, a]) => [f.id, a])));
  };
}

function createVariant() {
  if (!WandPlan.allow('variants')) return null;
  const before = { history: state.history.slice(0, state.historyIndex + 1), index: state.historyIndex }, open = state.activeVariantId;
  const v = WandVariants.create(state);
  if (!v) { _variantToast(WandWords.say(`Höchstens ${WandVariants.MAX} Varianten pro Projekt.`)); return null; }
  _vuPark(open || WandVariants.list(state)[0].id);         // the first call made the wall itself the first variant
  _afterVariantSwap();
  _vuResume(before);                                       // the copy can go back the same way, for itself
  _variantToast(_vcHome() ? `Idee ${String.fromCharCode(65 + WandVariants.list(state).indexOf(v))} ist eine Kopie. Probier weiter.` : `„${v.name}“ angelegt — ${WandWords.say('Kopie des bisherigen Layouts')}.`);
  return v;
}

function switchVariant(id) {
  const from = state.activeVariantId, to = WandVariants.list(state).find(v => v.id === id), move = _vuMove(to && id !== from ? to.layout && to.layout.frames : null);
  if (!WandVariants.switchTo(state, id)) return false;
  _vuPark(from);
  const kept = _vuParked.get(id);
  _vuParked.delete(id);
  _afterVariantSwap();
  _vuResume(kept);
  move();
  const v = WandVariants.active(state);
  _variantToast(`„${_vcLabel(v)}“ ist jetzt auf der Wand.`);
  return true;
}

function deleteVariant(id, skipConfirm) {
  const v = WandVariants.list(state).find(x => x.id === id);
  if (!v) return false;
  if (!skipConfirm) {
    let gone = false;                                               // a test's window.confirm answers at once
    WandDialogs.confirm(`${_vcHome() ? '' : `${WandWords.say('Variante')} `}„${_vcLabel(v)}“ löschen?\n\nDas lässt sich nicht rückgängig machen.`, { ok: `${WandWords.say('Variante')} löschen`, danger: true }, () => { gone = deleteVariant(id, true); });
    return gone;
  }
  const wasActive = v.id === state.activeVariantId, list = WandVariants.list(state), i = list.indexOf(v), next = list[i + 1] || list[i - 1];      // the neighbour takes the wall (WandVariants.remove)
  const move = wasActive && next ? _vuMove(next.layout && next.layout.frames) : () => {};
  if (!WandVariants.remove(state, id)) return false;
  _vuParked.delete(id);                                    // the id may be given again
  if (wasActive) { const now = state.activeVariantId, kept = _vuParked.get(now); _vuParked.delete(now); _afterVariantSwap(); _vuResume(kept); move(); if (_vcHome()) _variantToast(`Gelöscht. Auf der Wand ist jetzt „${_vcLabel(WandVariants.active(state))}“.`); }      // the letters after it move up
  else { if (window.WandProjects) WandProjects.markProjectDirty(); renderVariantsPanel(); if (_vcHome()) WandHome.update(); }
  return true;
}

function renameVariant(id, name) {
  const ok = WandVariants.rename(state, id, name);
  if (ok && window.WandProjects) WandProjects.markProjectDirty();
  else if (!ok && String(name || '').trim()) _variantToast(WandWords.say('Diesen Namen hat schon eine andere Variante.'));
  _syncVariantRow(id);
  if (ok && _vcHome()) WandHome.update();                    // the card and the header say it, too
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
  if (open) open.setAttribute('aria-label', `${WandWords.say('Variante')} „${v.name}“ auf die Wand`);
  const del = li.querySelector('[data-action="delete"]');
  if (del) del.setAttribute('aria-label', `${WandWords.say('Variante')} „${v.name}“ löschen`);
}

// ------------------------------------------------------------------
// Compare dialog
// ------------------------------------------------------------------

// Job 10, Zuhause: an idea has one name everywhere ("Idee A", as in the header), whole centimetres are enough.
const _vcHome = () => !!(window.WandHome && WandHome.on());
function _vcLabel(v) {
  if (!_vcHome()) return v.name;
  return WandHome.ideaName(v, WandVariants.list(state).findIndex(x => x.id === v.id));
}
const _vcLen = x => WandUnits.formatValue(x, _vcHome() ? 0 : 1);

function _variantCompareCard(v) {
  const active = v.id === state.activeVariantId;
  const m = WandVariants.metrics(state, v);
  const f1 = _vcLen;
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
    <div class="vc-name">${escHtml(_vcLabel(v))}</div>
    <div class="vc-verdict ${m.allPass ? 'vc-ok' : 'vc-fail'}">${m.allPass ? `${WandIcons.svg('check', 13)} alle Prüfungen bestanden${m.warnings ? ` · ${m.warnings} Hinweis${m.warnings > 1 ? 'e' : ''}` : ''}` : `${WandIcons.svg('close', 12)} Abweichungen`}</div>
    <table class="vc-table">${rows.map(([k, val]) => `<tr><th>${k}</th><td>${val}</td></tr>`).join('')}</table>
    ${active ? '<div class="vc-current">auf der Wand</div>'
             : `<button type="button" class="btn btn-small btn-secondary" data-variant-open="${escHtml(v.id)}">Öffnen</button>`}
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

/**
 * The small copy of a photo that every project keeps for its pool (160 px, older ones 120), or null: there is none, or the file is no
 * photo (the copy is a JPEG and would fill what is transparent).
 */
function _vcSmall(f, url) {
  const a = f.imageAssetId ? (state.imageAssets || []).find(x => x.id === f.imageAssetId) : null;
  return (/^image\/(jpeg|heic|heif)$/.test(WandLocalImages.typeOf(url)) && (a || f).thumbnailDataUrl) || null;
}

/**
 * The wall as it would look: pictures, furniture, no measurements. Units: cm. `px`: it is shown only so wide (a card of "Ideen"):
 * photos that are hardly larger than a dot there come from their small copy, so a sheet of ideas does not unpack every original.
 */
function variantLookSvg(layout, prefix, px = 0) {
  const W = state.wall.width, H = state.wall.height;
  const line = Math.max(W, H) / 400;
  let out = `<svg class="vc-look" viewBox="0 0 ${W} ${H}" role="img" aria-label="Wand mit ${(layout.frames || []).length} Bildern">`;
  out += `<rect width="${W}" height="${H}" fill="${(window.Wand3D && state.wall.color) ? Wand3D.wallColor() : '#f7f5f0'}"/>`;
  if (window.WandHome && WandHome.on()) out += WandHome.roomSvg(z => [z.x, z.y, z.width, z.height]);
  else for (const z of (window.WandZones ? WandZones.list(state) : [])) {
    out += `<rect x="${z.x}" y="${z.y}" width="${z.width}" height="${z.height}" fill="#e4ddd1" stroke="#cfc5b5" stroke-width="${line}"/>`;
  }
  drawOrder(layout.frames || []).forEach((f, i) => {
    const id = `${prefix}-${i}`, imageId = _vcImageId(f);
    const full = (imageId && window.WandLocalImages && WandLocalImages.getCachedObjectUrl(imageId)) || null;
    const small = full && px && Math.max(f.width, f.height) * (WandCrop.clean(f.crop) || { zoom: 1 }).zoom / W * px * (window.devicePixelRatio || 1) <= 100 && _vcSmall(f, full);
    const url = small || full || f.imageDataUrl || f.thumbnailDataUrl || null;
    const round = f.shape === 'circle' || f.shape === 'oval';
    const shape = attrs => round
      ? `<ellipse cx="${f.x + f.width / 2}" cy="${f.y + f.height / 2}" rx="${f.width / 2}" ry="${f.height / 2}" ${attrs}/>`
      : `<rect x="${f.x}" y="${f.y}" width="${f.width}" height="${f.height}" ${attrs}/>`;
    const mat = url && !round && window.WandCard && WandCard.board(f);          // job 37: a passepartout in its own colour
    if (mat) out += `${shape(`fill="${mat.colour}"`)}${WandCrop.svg(f, escHtml(url), f.x + mat.inset, f.y + mat.inset, f.width - 2 * mat.inset, f.height - 2 * mat.inset, { id })}`;
    else if (url) {
      out += `<clipPath id="${id}">${shape('')}</clipPath>`
        + WandCrop.svg(f, escHtml(url), f.x, f.y, f.width, f.height, { clip: id });
    } else out += shape('fill="#fff"');
    out += shape(WandKind.bare(f) ? `fill="none" stroke="#b9b4aa" stroke-width="${line * 0.8}"` : `fill="none" stroke="#2b2b2b" stroke-width="${line * 1.6}"`);
  });
  return out + '</svg>';
}

function _vcPane(v, letter) {
  const m = WandVariants.metrics(state, v), active = v.id === state.activeVariantId;
  const f1 = _vcLen, unit = WandUnits.unitLabel();
  const facts = [`${m.frames} ${m.frames === 1 ? 'Bild' : 'Bilder'}`];
  if (m.bbox) facts.push(`Fläche ${f1(m.bbox.width)} × ${f1(m.bbox.height)} ${unit}`, `Mitte ${f1(m.centreFromFloor)} ${unit} über Boden`);
  return `<div class="vc-pane" data-letter="${letter}">
    ${variantLookSvg(WandVariants.layoutOf(state, v), `vc-${letter}`)}
    <div class="vc-pane-foot">
      <span class="vc-letter">${letter}</span>
      <div class="vc-pane-text"><div class="vc-name">${escHtml(_vcLabel(v))}</div>
        <div class="variant-meta">${escHtml(facts.join(' · '))} · <span class="${m.allPass ? 'vc-ok' : 'vc-fail'}">${m.allPass ? `${WandIcons.svg('check', 13)} alle Prüfungen bestanden${m.warnings ? ` · ${m.warnings} Hinweis${m.warnings > 1 ? 'e' : ''}` : ''}` : `${WandIcons.svg('close', 12)} Abweichungen`}</span></div></div>
      ${active ? '<span class="vc-current">auf der Wand</span>'
               : `<button type="button" class="btn btn-small btn-secondary" data-variant-open="${escHtml(v.id)}">Öffnen</button>`}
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
      `<option value="${escHtml(v.id)}"${v === cur ? ' selected' : ''}>${escHtml(_vcLabel(v))}</option>`).join('');
  }
  if (_vcHome()) {                                              // the slots' A and B would read like "Idee A" and "Idee B"
    const flip = document.getElementById('btn-vc-flip');
    if (!flip.dataset.home) { flip.dataset.home = '1'; flip.innerHTML = `${WandIcons.svg('swap', 15)} Andere zeigen`; }
    document.getElementById('vc-pick-a').setAttribute('aria-label', 'Erste Idee'); document.getElementById('vc-pick-b').setAttribute('aria-label', 'Zweite Idee');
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
  ['hs-compare', 'btn-ort', 'btn-variant-compare'].map(id => document.getElementById(id)).find(e => e && e.checkVisibility())?.focus({ preventScroll: true });      // where it was opened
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
