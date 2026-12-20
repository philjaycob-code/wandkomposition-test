// ============================================================
// WANDKOMPOSITION — Composition templates: dialog and apply
// ============================================================
// Engine in layout-templates.js, catalogue in layout-templates-data.js.
// The dialog shows the templates for a number of pictures (3–15) as small
// drawings; "Anwenden" puts that many NEW frames on the wall at the exact
// template positions — one undo step. Nothing is tied together: no rules,
// no group. The frames are ordinary frames afterwards and can be resized,
// retyped, moved and constrained like any other.
// ============================================================

window.WandTemplatesUI = window.WandTemplatesUI || {};

WandTemplatesUI._state = { count: 5, gap: null, where: null, replace: false };      // where: null = not chosen yet

/** TVs and windows: pictures can be hung around them. */
WandTemplatesUI.centres = () => WandZones.list(state).filter(z => z.kind === 'window' || (z.kind === 'furniture' && z.furniture && z.furniture.model === 'tv'));

/** A template around an object: placed like place(), with what stands in the way. Null when it cannot reach around it. */
function _wtAround(id, zone, gapCm) {
  const t = WandTemplates.find(id), hung = WandTemplates.around(id, zone, { gapCm: gapCm > 0 ? gapCm : t.gapCm, distCm: zone.clearanceCm });
  if (!hung) return null;
  const f = hung.frames, m = WandTemplates.RULES.wallMarginCm, W = state.wall.width, H = state.wall.height, notes = [];
  const x = Math.min(...f.map(q => q.x)), y = Math.min(...f.map(q => q.y)), w = Math.max(...f.map(q => q.x + q.width)) - x, h = Math.max(...f.map(q => q.y + q.height)) - y;
  if (x < m || y < m || x + w > W - m || y + h > H - m) notes.push(`Braucht mehr Platz: ${y < m ? 'bis zur Decke' : y + h > H - m ? 'bis zum Boden' : 'neben dem Rand'} fehlt Raum.`);
  const others = WandZones.list(state).filter(z => z.id !== zone.id);
  const hit = WandZones.findIssues({ zones: others, frames: f.map((q, i) => ({ id: String(i), name: '', ...q, drillPoints: [] })), wall: state.wall }, 0.05).frameHits[0];
  if (hit) notes.push(`„${others.find(z => z.id === hit.zoneId).label}“ ist im Weg.`);
  return { template: t, gap: hung.gap, around: zone, placed: { x, y, w, h, fits: !notes.length, notes, frames: f } };
}

function _wtFmt(v) { return (Math.round(v * 10) / 10).toString().replace('.', ','); }

/** Options → placement of a template on the current wall. */
WandTemplatesUI.preview = function (id, opts = {}) {
  const t = WandTemplates.find(id);
  if (!t) return null;
  if (opts.aroundZoneId) {
    const zone = WandTemplatesUI.centres().find(z => z.id === opts.aroundZoneId);
    return zone ? _wtAround(id, zone, opts.gapCm) : null;
  }
  const lay = WandTemplates.layoutOf(t, opts.gapCm);
  const gap = lay.gap;
  const zone = opts.aboveZoneId ? WandZones.list(state).find(z => z.id === opts.aboveZoneId) : null;
  const R = WandTemplates.RULES;
  return { template: t, gap, placed: WandTemplates.place(lay, state.wall, zone
    ? { above: zone, aboveGapCm: R.aboveFurnitureCm, marginCm: R.wallMarginCm }
    : { centreHeightCm: WandCentreLine.get(state), marginCm: R.wallMarginCm }) };
};

/**
 * Put a template's frames on the wall. One undo step.
 * @param {string} id
 * @param {{gapCm?:number, aboveZoneId?:string, aroundZoneId?:string, replace?:boolean}} [opts]
 * @returns {object[]|null} the new frames, or null (unknown id / does not fit)
 */
WandTemplatesUI.apply = function (id, opts = {}) {
  const p = WandTemplatesUI.preview(id, opts);
  if (!p || !p.placed.fits) return null;
  if (!WandPlan.allowTemplate(id) || !WandPlan.allowFrames(p.placed.frames.length, opts.replace)) return null;
  if (opts.replace) {
    state.frames = [];
    state.constraints = [];
    state.groups = [];
  }
  const made = p.placed.frames.map((f, i) => {
    const fr = createFrame({
      name: `${p.template.short || p.template.name} ${i + 1}`,
      x: f.x, y: f.y, width: f.width, height: f.height,
      orientation: f.width > f.height ? 'landscape' : 'portrait',
      shape: f.width === f.height ? 'square' : 'rectangle',
      // A centred hanger a quarter down, at most 10 cm — a placeholder like any untyped frame's.
      mountOffset: Math.min(10, Math.round(f.height / 4)),
    });
    state.frames.push(fr);
    return fr;
  });
  state.selectedIds = made.map(f => f.id);
  if (typeof setEditMode === 'function') setEditMode('frames');
  applyAndCommit();
  saveToHistory();
  refreshUI();
  return made;
};

function _wtThumb(t, gap) {
  const lay = WandTemplates.layoutOf(t, gap);
  const W = 168, H = 104, pad = 6, s = Math.min((W - 2 * pad) / lay.w, (H - 2 * pad) / lay.h);
  const ox = (W - lay.w * s) / 2, oy = (H - lay.h * s) / 2;
  return `<svg class="tpl-thumb" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">` +
    lay.frames.map(f => `<rect x="${(ox + f.x * s).toFixed(1)}" y="${(oy + f.y * s).toFixed(1)}" width="${(f.w * s).toFixed(1)}" height="${(f.h * s).toFixed(1)}" rx="1"/>`).join('') +
    `</svg>`;
}

/** The drawing of a template around an object, with the object in it. */
function _wtAroundThumb(p) {
  const { x, y, w, h, frames } = p.placed, z = p.around, W = 168, H = 104, pad = 6, s = Math.min((W - 2 * pad) / w, (H - 2 * pad) / h);
  const X = v => (W - w * s) / 2 + (v - x) * s, Y = v => (H - h * s) / 2 + (v - y) * s;
  return `<svg class="tpl-thumb" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true"><g class="tpl-object">${WandFurniture.frontSvg(z, X(z.x), Y(z.y), z.width * s, z.height * s)}</g>` +
    frames.map(f => `<rect x="${X(f.x).toFixed(1)}" y="${Y(f.y).toFixed(1)}" width="${(f.width * s).toFixed(1)}" height="${(f.height * s).toFixed(1)}" rx="1"/>`).join('') + '</svg>';
}

/** "3× 40×30, 2× 30×30" */
function _wtSizes(frames) {
  const n = new Map();
  for (const f of frames) { const k = `${_wtFmt(f.width)}×${_wtFmt(f.height)}`; n.set(k, (n.get(k) || 0) + 1); }
  return [...n].map(([k, c]) => `${c}× ${k}`).join(', ');
}

/** The dialog's choice of place → options for preview() and apply(). */
function _wtPlace(where) {
  return where && where.startsWith('around:') ? { aroundZoneId: where.slice(7) } : { aboveZoneId: !where || where === 'wall' ? null : where };
}

WandTemplatesUI._render = function () {
  const st = WandTemplatesUI._state;
  const counts = document.getElementById('tpl-counts'), list = document.getElementById('tpl-list');
  if (!counts || !list) return;
  const centres = WandTemplatesUI.centres(), zones = WandZones.list(state).filter(z => z.kind === 'furniture' && !(window.WandLedge && WandLedge.is(z)));      // on a ledge pictures stand
  const tv = centres.find(z => z.kind === 'furniture');
  if (st.where && st.where !== 'wall' && !zones.some(z => z.id === st.where) && !centres.some(z => `around:${z.id}` === st.where)) st.where = null;
  const place = st.where || (tv ? `around:${tv.id}` : 'wall'), around = place.startsWith('around:');       // a TV is the obvious centre
  const usable = around ? WandTemplates.LIST.filter(t => WandTemplates.AROUND[t.id] && WandTemplatesUI.preview(t.id, { gapCm: st.gap, ..._wtPlace(place) })) : WandTemplates.LIST;
  WandTemplatesUI._place = place;
  const available = [...new Set(usable.map(t => t.count))].sort((a, b) => a - b);
  if (available.length && !available.includes(st.count)) st.count = available[0];
  counts.innerHTML = available.map(n =>
    `<button type="button" role="tab" class="furniture-tab tpl-count" data-count="${n}" aria-selected="${n === st.count}" aria-label="${n} Bilder">${n}</button>`).join('');

  const where = document.getElementById('tpl-where');
  where.innerHTML = centres.map(z => `<option value="around:${escHtml(z.id)}">Rund um „${escHtml(z.label)}“ · mindestens ${_wtFmt(z.clearanceCm)} cm Abstand</option>`).join('') +
    `<option value="wall">Freie Wand · Mitte der Gruppe auf ${WandUnits.formatLength(WandCentreLine.get(state), 0)}</option>` +
    zones.map(z => `<option value="${escHtml(z.id)}">Über „${escHtml(z.label)}“ · ${WandTemplates.RULES.aboveFurnitureCm} cm darüber</option>`).join('');
  where.value = place;
  const rep = document.getElementById('tpl-replace');
  rep.checked = st.replace;
  rep.closest('label').style.display = state.frames.length ? '' : 'none';
  const gapIn = document.getElementById('tpl-gap');
  gapIn.value = st.gap ? _wtFmt(st.gap) : '';

  list.innerHTML = !usable.length ? '<li class="zone-empty">Dafür reicht keine Vorlage. Wähle „Freie Wand“.</li>' : usable.filter(t => t.count === st.count).map(t => {
    const has = WandPlan.hasTemplate(t.id);
    const p = WandTemplatesUI.preview(t.id, { gapCm: st.gap, ..._wtPlace(place) });
    const pl = p.placed;
    return `<li class="tpl-item${has ? '' : ' is-locked'}" data-template-id="${escHtml(t.id)}">
      ${around ? _wtAroundThumb(p) : _wtThumb(t, p.gap)}
      <div class="tpl-body">
        <div class="ikea-name">${escHtml(t.name)} <span class="ikea-colour">${t.name.startsWith(t.familyLabel) ? '' : escHtml(t.familyLabel) + ' · '}${escHtml(t.character)}</span></div>
        <div class="ikea-meta">${around ? `Berechnet für „${escHtml(p.around.label)}“ (${_wtFmt(p.around.width)} × ${_wtFmt(p.around.height)} cm), mit üblichen Bildformaten.` : escHtml(t.description)}</div>
        <div class="ikea-meta ikea-art">Gesamt ${_wtFmt(pl.w)} × ${_wtFmt(pl.h)} cm · Abstand ${_wtFmt(p.gap)} cm${around || t.gapAdjustable ? '' : ' (fest)'} · ${around ? _wtSizes(pl.frames) : escHtml(t.sizes)}</div>
        ${around ? '<div class="ikea-meta ikea-art">Eigene Berechnung, keine Regel aus der Galeriepraxis</div>' : `<div class="ikea-meta ikea-art">Passt: ${escHtml(t.suits)} · ${escHtml(t.evidence)}</div>`}
        ${pl.notes.length ? `<div class="tpl-note${pl.fits ? '' : ' is-bad'}">${escHtml(pl.notes.join(' '))}</div>` : ''}
      </div>
      <button type="button" class="btn btn-small btn-primary" data-action="apply"${pl.fits || !has ? '' : ' disabled'}>${has ? 'Anwenden' : 'Mit Pass'}</button>
    </li>`;
  }).join('');
};

WandTemplatesUI.open = function () {
  const ov = document.getElementById('templates-overlay');
  if (!ov) return;
  WandTemplatesUI._render();
  ov.style.display = 'flex';
};

WandTemplatesUI.close = function () {
  const ov = document.getElementById('templates-overlay');
  if (ov) ov.style.display = 'none';
};

(function initTemplatesUI() {
  const btn = document.getElementById('btn-templates');
  if (!btn) return;
  const st = WandTemplatesUI._state;
  btn.addEventListener('click', WandTemplatesUI.open);
  document.getElementById('btn-templates-close').addEventListener('click', WandTemplatesUI.close);
  document.getElementById('tpl-counts').addEventListener('click', e => {
    const b = e.target.closest('[data-count]');
    if (!b) return;
    st.count = Number(b.dataset.count);
    WandTemplatesUI._render();
    document.querySelector(`#tpl-counts [data-count="${st.count}"]`)?.focus();
  });
  document.getElementById('tpl-where').addEventListener('change', e => { st.where = e.target.value; WandTemplatesUI._render(); });
  document.getElementById('tpl-replace').addEventListener('change', e => { st.replace = e.target.checked; });
  document.getElementById('tpl-gap').addEventListener('change', e => {
    const v = WandUnits.parseNumberInput(e.target.value);
    const gap = (Number.isFinite(v) && v >= 1 && v <= 30) ? v : null;   // empty / invalid = each template's own gap
    // Unchanged (the field only lost focus): do not rebuild the list — a
    // rebuild between mouse-down and mouse-up would swallow the click on "Anwenden".
    if (gap === st.gap) return;
    st.gap = gap;
    WandTemplatesUI._render();
  });
  document.getElementById('tpl-list').addEventListener('click', e => {
    const li = e.target.closest('.tpl-item');
    if (!li || !e.target.closest('[data-action="apply"]')) return;
    if (!WandPlan.allowTemplate(li.dataset.templateId)) return;   // before the question below
    if (st.replace && state.frames.length && !confirm(`Alle ${state.frames.length} bestehenden Bilder und ihre Regeln durch die Vorlage ersetzen?`)) return;
    const made = WandTemplatesUI.apply(li.dataset.templateId,
      { gapCm: st.gap, ..._wtPlace(WandTemplatesUI._place), replace: st.replace });
    if (!made) return;
    WandTemplatesUI.close();
    showRuleToast(`${made.length} Bilder nach Vorlage gesetzt. Grössen und Positionen sind frei änderbar; Rückgängig nimmt alles zurück.`);
  });
})();
