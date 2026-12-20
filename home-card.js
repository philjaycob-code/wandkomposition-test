// ============================================================
// WANDKOMPOSITION — Picture card of the Zuhause app
// ============================================================
// Zuhause and Gratis only. With one picture selected the left column shows
// what people change all the time: picture, size, height above the floor,
// distance to the left wall, frame colour. Everything else of the inspector
// (type, orientation, hanging, weight, drill table …) stays where it was,
// behind "Genauer einstellen".
//
// Figures are what one measures at home: the CENTRE above the floor and the
// left edge from the left wall — not x / y from the top left.
// ============================================================

window.WandCard = window.WandCard || {};

WandCard.COLORS = [['#26262a', 'Schwarz'], ['#c79a5b', 'Eiche'], ['#f4f1ea', 'Weiss']];
WandCard.SEEN_KEY = 'wandkomposition.ui.measureSeen';
WandCard._exact = false;

WandCard.frame = () => (state.selectedFrameIds.size === 1 && getFrame([...state.selectedFrameIds][0])) || null;

/** Colour of the moulding: the picture's own, else its type's, else null. */
WandCard.moulding = function (f) {
  const ok = c => /^#[0-9a-fA-F]{6}$/.test(c || '');
  const t = f.frameTypeId ? getFrameType(f.frameTypeId) : null;
  return ok(f.mouldingHex) ? f.mouldingHex : (t && ok(t.colorHex)) ? t.colorHex : null;
};

WandCard.FIELDS = {
  'hc-width':  { label: 'Breite', get: f => f.width },
  'hc-height': { label: 'Höhe', get: f => f.height },
  'hc-centre': { label: 'Mitte ab Boden', get: f => state.wall.height - f.y - f.height / 2 },
  'hc-left':   { label: 'Ab linker Wand', get: f => f.x },
};

/** Write one figure. One undo step; pictures at a fixed distance come along. */
WandCard.setFigure = function (id, cm) {
  const f = WandCard.frame();
  if (!f || !Number.isFinite(cm)) return false;
  if (id === 'hc-width' || id === 'hc-height') {
    if (cm < 1 || cm > 500) return false;
    // Grow from the middle: the picture stays where the eye put it.
    if (id === 'hc-width') { f.x += (f.width - cm) / 2; f.width = cm; } else { f.y += (f.height - cm) / 2; f.height = cm; }
    if (f.staircaseLineLocked && isStaircaseWall()) enforceStaircaseLineLock(f);
    applyAndCommit([f.id]);
  } else {
    const can = canNudgeSelection([f]);
    if (f.locked || !can.ok) { if (!f.locked) showSelectionBlockedToast(can); return false; }
    const dx = id === 'hc-left' ? cm - f.x : 0;
    const dy = id === 'hc-centre' ? (state.wall.height - cm - f.height / 2) - f.y : 0;
    f.x += dx; f.y += dy;
    const moved = [f.id];
    for (const [cid, d] of Object.entries(computeDistanceClusterCoMovement(moved, dx, dy))) {
      const c = getFrame(cid);
      if (!c || c.locked || moved.includes(cid)) continue;
      c.x += d.dx; c.y += d.dy; moved.push(cid);
    }
    applyAndCommit(moved);
  }
  saveToHistory();
  refreshUI();
  if (Math.abs(WandCard.FIELDS[id].get(f) - cm) > 0.05) showRuleToast('Eine Regel oder ein Möbel hält das Bild an dieser Stelle.');
  return true;
};

/** Frame colour of the selected picture, or of every picture on the wall. */
WandCard.setColor = function (hex, all) {
  const f = WandCard.frame();
  if (!f || !/^#[0-9a-fA-F]{6}$/.test(hex || '')) return false;
  for (const x of all ? state.frames : [f]) x.mouldingHex = hex.toLowerCase();
  saveToHistory();
  refreshUI();
  return true;
};

function _hcPicture(f) {
  const a = f.imageAssetId && window.WandImagePool ? WandImagePool.getAsset(f.imageAssetId) : null;
  const m = a && a.motifId ? WandMotifs.find(a.motifId) : null;
  const url = getFrameImageUrl(f) || f.thumbnailDataUrl;
  return { url, text: m ? `${m.title}, ${m.artist}, ${m.year}` : frameHasImage(f) ? (a && a.displayName) || 'Eigenes Foto' : 'Noch kein Bild' };
}

WandCard.measured = function () {                       // the hint has done its job
  try { localStorage.setItem(WandCard.SEEN_KEY, '1'); } catch { /* private mode */ }
  document.getElementById('hc-hint')?.remove();
};

/** Figures only — also during a drag, when nothing else of the card changes. */
WandCard.figures = function () {
  const f = WandCard.frame();
  if (!f || !document.getElementById('home-card')) return;
  for (const [id, d] of Object.entries(WandCard.FIELDS)) {
    const el = document.getElementById(id);
    const typing = el === document.activeElement && el._wandShown && el.value !== el._wandShown.text;
    if (!typing) WandUnits.setInputValue(el, d.get(f));
    el.disabled = f.locked && (id === 'hc-centre' || id === 'hc-left');
  }
};

WandCard.update = function () {
  const card = document.getElementById('home-card'), editor = document.getElementById('frame-editor');
  if (!card) return;
  const f = WandCard.frame();
  card.hidden = !f;
  editor.classList.toggle('has-card', !!f);
  editor.classList.toggle('is-exact', WandCard._exact);
  document.getElementById('hc-exact').setAttribute('aria-expanded', String(WandCard._exact));
  if (!f) return;
  const name = document.getElementById('hc-name');
  if (name !== document.activeElement) name.value = f.name;
  const p = _hcPicture(f), img = document.getElementById('hc-img');
  document.getElementById('hc-sub').textContent = p.text;
  img.hidden = !p.url;
  if (p.url && img.getAttribute('src') !== p.url) img.src = p.url;
  img.style.aspectRatio = `${f.width} / ${f.height}`;
  const own = WandCard.moulding(f);
  img.style.borderColor = own || '#26262a';
  document.getElementById('hc-swap').innerHTML = frameHasImage(f) ? `${WandIcons.svg('swap', 17)} Bild tauschen` : `${WandIcons.svg('motif', 17)} Motiv wählen`;
  for (const el of card.querySelectorAll('[data-unit]')) el.textContent = WandUnits.unitLabel();
  const colors = WandCard.COLORS.slice();
  if (own && !colors.some(c => c[0] === own.toLowerCase())) colors.push([own, 'Aktuelle Farbe']);
  document.getElementById('hc-colors').innerHTML = colors.map(([c, n]) =>
    `<button type="button" class="hc-color" style="background:${c}" data-color="${c}" aria-label="Rahmen ${n}" title="${n}" aria-pressed="${c === (own || '#26262a').toLowerCase()}"></button>`).join('');
  const on = WandLedge.under(f), ledge = document.getElementById('hc-ledge');
  ledge.hidden = !WandLedge.list(state).length;
  ledge.querySelector('span').textContent = on ? `Steht auf „${on.label}“, kein eigenes Bohrloch.` : '';
  document.getElementById('hc-stand').hidden = !!on;
  WandCard.figures();
};

(function initCard() {
  if (!window.WandHome || !WandHome.on()) return;
  const editor = document.getElementById('frame-editor'), single = document.getElementById('fe-single-content');
  const card = document.createElement('div');
  card.id = 'home-card'; card.hidden = true;
  let seen = null;
  try { seen = localStorage.getItem(WandCard.SEEN_KEY); } catch { /* private mode */ }
  card.innerHTML = `<input type="text" id="hc-name" aria-label="Name des Bildes" maxlength="80">
    <div id="hc-sub"></div>
    <div class="hc-stage"><img id="hc-img" alt=""></div>
    <div class="hc-row"><button type="button" class="btn btn-secondary" id="hc-swap"></button><button type="button" class="btn btn-secondary" id="hc-own">${WandIcons.svg('photo', 17)} Eigenes Foto</button></div>
    <div id="hc-notes"></div>
    <div class="hc-ledge" id="hc-ledge" hidden><span></span><button type="button" class="btn btn-secondary" id="hc-stand">Auf die Leiste stellen</button></div>
    <div class="hc-figures">${Object.entries(WandCard.FIELDS).map(([id, d]) =>
      `<label><span>${d.label}</span><span class="hc-value"><input type="number" step="0.1" id="${id}"><span data-unit></span></span></label>`).join('')}</div>
    <div class="hc-frame"><span>Rahmen</span><div id="hc-colors" role="group" aria-label="Rahmenfarbe"></div><button type="button" class="home-link" id="hc-all">Für alle</button></div>
    <div id="hc-gaps"></div>
    ${seen ? '' : `<p id="hc-hint">Abstand messen: <kbd>${window._isMac ? '⌥' : 'Alt'}</kbd> halten und auf ein anderes Bild zeigen.</p>`}
    <div class="hc-row"><button type="button" class="btn btn-secondary" id="hc-copy">${WandIcons.svg('copy', 17)} Duplizieren</button><button type="button" class="btn btn-secondary hc-delete" id="hc-delete">${WandIcons.svg('trash', 17)} Löschen</button></div>
    <button type="button" id="hc-exact" aria-expanded="false" aria-controls="fe-single-content"><span>Genauer einstellen<small>Rahmentyp, Format, Aufhängung, Gewicht</small></span></button>`;
  editor.insertBefore(card, single);
  // Moved, not copied: warnings and fixed distances keep their own code.
  document.getElementById('hc-notes').append(document.getElementById('fe-warnings'));
  document.getElementById('hc-gaps').append(document.getElementById('fe-distance-rules-section'));

  const on = (id, type, fn) => document.getElementById(id).addEventListener(type, fn);
  for (const id of Object.keys(WandCard.FIELDS)) on(id, 'change', e => {
    const f = WandCard.frame();
    if (!f) return;
    const before = WandCard.FIELDS[id].get(f), cm = WandUnits.getInputValueOr(e.target, before);
    e.target._wandShown = null;                          // complete: written out again, also after Enter
    if (cm === before || !WandCard.setFigure(id, cm)) WandUnits.setInputValue(e.target, WandCard.FIELDS[id].get(f));
  });
  on('hc-name', 'change', e => {
    const f = WandCard.frame(), v = e.target.value.trim();
    if (!f) return;
    if (!v || v === f.name) { e.target.value = f.name; return; }
    f.name = v; saveToHistory(); refreshUI();
  });
  on('hc-swap', 'click', () => WandMotifs.open());
  on('hc-own', 'click', () => { if (WandPlan.allow('images')) document.getElementById('fe-image-file').click(); });
  on('hc-stand', 'click', () => placeFramesOnLedge([WandCard.frame()]));
  on('hc-copy', 'click', () => duplicateSelectedFrames());
  on('hc-delete', 'click', () => deleteSelectedFrames());
  on('hc-colors', 'click', e => { const b = e.target.closest('[data-color]'); if (b) WandCard.setColor(b.dataset.color); });
  on('hc-all', 'click', () => {
    const f = WandCard.frame();
    if (f && WandCard.setColor(WandCard.moulding(f) || '#26262a', true)) showRuleToast('Alle Bilder haben jetzt diese Rahmenfarbe.');
  });
  on('hc-exact', 'click', () => {
    WandCard._exact = !WandCard._exact;
    WandCard.update();
    if (WandCard._exact) document.getElementById('hc-exact').scrollIntoView({ block: 'start' });
  });
  WandCard.update();
})();
