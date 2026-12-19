// ============================================================
// WANDKOMPOSITION — Keep-clear zones: canvas layer + sidebar panel
// ============================================================
// Data model and checks live in zones.js; this file only draws zones on
// the wall canvas (called from render() in app.js) and runs the
// "Sperrzonen" section of the sidebar. Zones are drawn behind the frames.
//
// Edit mode (toolbar "Bilder | Sperrzonen", state.ui.editMode): in the
// default 'frames' mode zones never catch the mouse. In 'zones' mode the
// frames are dimmed and locked, zones can be dragged, resized at their
// corners (edges snap to the wall edges) and nudged with the arrow keys;
// the selected zone shows its size and its distances to the wall edges
// live on the canvas (renderZoneDimsSvg). Esc returns to 'frames'. Selecting a frame anywhere switches back to
// 'frames', selecting or adding a zone switches to 'zones' — so a drag can
// never move the wrong kind of thing. The mode is not saved.
// ============================================================

function getEditMode() {
  return (state.ui && state.ui.editMode) === 'zones' ? 'zones' : 'frames';
}

function setEditMode(mode) {
  mode = mode === 'zones' ? 'zones' : 'frames';
  state.ui = state.ui || {};
  const changed = getEditMode() !== mode;
  state.ui.editMode = mode;
  state.zoneDrag = null;
  if (changed && mode === 'zones') {
    state.drag = null;
    state.marquee = null;
    state.selectedGuideId = null;
    selectFrame(null);
  }
  if (changed && mode === 'frames') state.ui.selectedZoneId = null;
  _syncEditModeUI();
  if (changed) { render(); renderZonesPanel(); }
}

/**
 * Right panel while zones are edited: instead of "Wähle einen Rahmen …"
 * (frames cannot be picked in this mode) it shows the selected zone's
 * figures — live during a drag — or how to pick one.
 */
function renderZoneInspector() {
  const text = document.getElementById('inspector-empty-text');
  const box = document.getElementById('inspector-empty-zone');
  const actions = document.getElementById('inspector-empty-actions');
  if (!text || !box) return;
  const zones = getEditMode() === 'zones';
  if (actions) actions.style.display = zones ? 'none' : '';
  const icon = document.querySelector('#frame-edit-hint .inspector-empty-icon');
  if (icon) icon.style.display = zones ? 'none' : '';
  if (!zones) {
    box.hidden = true;
    text.hidden = false;
    text.textContent = 'Wähle einen Rahmen auf der Wand oder in den Ebenen.';
    return;
  }
  const z = WandZones.list(state).find(x => x.id === (state.ui && state.ui.selectedZoneId));
  if (!z) {
    box.hidden = true;
    text.hidden = false;
    text.textContent = WandZones.list(state).length
      ? 'Sperrzonen-Modus: Klicke eine Zone auf der Wand an, um sie zu verschieben oder ihre Grösse zu ändern.'
      : 'Sperrzonen-Modus: Lege links unter „Sperrzonen“ mit „+ Zone“ ein Fenster, eine Tür oder ein Möbel an.';
    return;
  }
  const k = WandZones.kindOf(z);
  const f = cm => WandUnits.formatLength(Math.max(0, cm));
  const W = state.wall.width, H = state.wall.height;
  text.hidden = true;
  box.hidden = false;
  box.innerHTML = `<div class="iez-title"><span class="iez-swatch" style="background:${k.color}"></span>${escHtml(z.label)}</div>
    <dl>
      <dt>Art</dt><dd>${escHtml(k.label)}</dd>
      <dt>Breite × Höhe</dt><dd>${f(z.width)} × ${f(z.height)}</dd>
      <dt>Abstand links</dt><dd>${f(z.x)}</dd>
      <dt>Abstand rechts</dt><dd>${f(W - z.x - z.width)}</dd>
      <dt>Abstand Decke</dt><dd>${f(z.y)}</dd>
      <dt>Über Boden</dt><dd>${f(H - z.y - z.height)}</dd>
    </dl>
    <div class="iez-hint">Werte genau eingeben: links unter „Sperrzonen“. Esc = zurück zu Bildern.</div>`;
}

function _syncEditModeUI() {
  const zones = getEditMode() === 'zones';
  document.getElementById('btn-mode-frames')?.setAttribute('aria-pressed', String(!zones));
  document.getElementById('btn-mode-zones')?.setAttribute('aria-pressed', String(zones));
  document.getElementById('svg-wrapper')?.classList.toggle('is-zone-mode', zones);
  if (window.WandHome) WandHome.update();
  const banner = document.getElementById('zone-mode-banner');
  if (banner) banner.hidden = !zones;
  renderZoneInspector();
}

/** SVG for all zones (behind frames). Uses app.js view helpers. */
function renderZonesSvg() {
  const zones = WandZones.list(state);
  if (!zones.length) return '';
  if (window.WandHome && WandHome.calm()) {
    return `<g class="wall-zones" pointer-events="none">${WandHome.roomSvg(z => { const p = toSvg(z.x, z.y); return [p.x, p.y, scale(z.width), scale(z.height)]; })}</g>`;
  }
  const selId = state.ui && state.ui.selectedZoneId;
  const editing = getEditMode() === 'zones';
  let out = `<g class="wall-zones"${editing ? '' : ' pointer-events="none"'}>`;
  for (const z of zones) {
    const k = WandZones.kindOf(z);
    const p = toSvg(z.x, z.y), w = scale(z.width), h = scale(z.height);
    const sel = z.id === selId;
    const r = z.clearanceCm > 0 ? WandZones.clipToWall(WandZones.expanded(z), state.wall) : null;
    if (r) {
      const q = toSvg(r.x, r.y);
      out += `<rect x="${q.x}" y="${q.y}" width="${scale(r.width)}" height="${scale(r.height)}" fill="none" ` +
             `stroke="${k.color}" stroke-width="1" stroke-dasharray="4 3" opacity="0.75"/>`;
    }
    let fill = hexToRgba(k.color, 0.16);
    if (k.blocks === 'drill') {
      // Hatched: "do not drill here".
      const pid = `zone-hatch-${escHtml(z.id)}`;
      out += `<defs><pattern id="${pid}" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">` +
             `<rect width="8" height="8" fill="${hexToRgba(k.color, 0.12)}"/>` +
             `<line x1="0" y1="0" x2="0" y2="8" stroke="${k.color}" stroke-width="2" opacity="0.55"/></pattern></defs>`;
      fill = `url(#${pid})`;
    }
    out += `<rect class="wall-zone" data-zone-id="${escHtml(z.id)}" x="${p.x}" y="${p.y}" width="${w}" height="${h}" ` +
           `fill="${fill}" stroke="${k.color}" stroke-width="${sel ? 2.5 : 1.2}"/>`;
    const fs = 11;
    const inside = h >= fs + 8 && w >= Math.min(140, z.label.length * fs * 0.6 + 8);
    const ty = inside ? p.y + fs + 3 : p.y - 4;
    out += `<text x="${p.x + 4}" y="${ty}" font-size="${fs}" font-family="system-ui" fill="${k.color}" ` +
           `font-weight="${sel ? 700 : 600}" pointer-events="none">${escHtml(z.label)}</text>`;
    if (editing && sel) {
      const hs = 9;
      for (const [hid, hx, hy] of [['nw', p.x, p.y], ['ne', p.x + w, p.y], ['sw', p.x, p.y + h], ['se', p.x + w, p.y + h]]) {
        out += `<rect class="zone-handle zone-handle-${hid}" data-zone-handle="${hid}" data-zone-id="${escHtml(z.id)}" ` +
               `x="${hx - hs / 2}" y="${hy - hs / 2}" width="${hs}" height="${hs}" fill="#fff" stroke="${k.color}" stroke-width="1.5"/>`;
      }
    }
  }
  return out + '</g>';
}

/**
 * Live measurements of the selected zone in 'zones' mode, drawn ON TOP of
 * the frames (render() calls this after the frames): width on the top
 * edge, height on the right edge, and dashed distance lines to the left
 * and right wall, the ceiling and the floor — each with its value on the
 * line. Re-drawn on every drag step, so the numbers follow the mouse.
 */
function renderZoneDimsSvg() {
  if (getEditMode() !== 'zones') return '';
  const z = WandZones.list(state).find(x => x.id === (state.ui && state.ui.selectedZoneId));
  if (!z) return '';
  const W = state.wall.width, H = state.wall.height;
  const color = WandZones.kindOf(z).color;
  const fmt = cm => WandUnits.formatLength(Math.max(0, cm));
  const midX = z.x + z.width / 2, midY = z.y + z.height / 2;
  let out = '<g class="zone-dims" pointer-events="none" font-family="system-ui" font-size="11">';

  const label = (cm, at, kind, c) => {
    const text = fmt(cm);
    const w = text.length * 6.2 + 10, h = 16;
    return `<g class="zone-dim-label" data-dim="${kind}">` +
      `<rect x="${at.x - w / 2}" y="${at.y - h / 2}" width="${w}" height="${h}" rx="3" fill="#fff" stroke="${c}" stroke-width="1"/>` +
      `<text x="${at.x}" y="${at.y + 4}" text-anchor="middle" fill="${c}" font-weight="600">${escHtml(text)}</text></g>`;
  };
  // Dashed distance line between two wall points with end ticks and its value.
  const dist = (kind, x1, y1, x2, y2) => {
    if (Math.abs(x2 - x1) + Math.abs(y2 - y1) < 0.05) return '';
    const a = toSvg(x1, y1), b = toSvg(x2, y2), t = 4;
    const vert = x1 === x2;
    const tick = p => vert ? `<line x1="${p.x - t}" y1="${p.y}" x2="${p.x + t}" y2="${p.y}" stroke="#495057"/>`
                           : `<line x1="${p.x}" y1="${p.y - t}" x2="${p.x}" y2="${p.y + t}" stroke="#495057"/>`;
    return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#495057" stroke-width="1" stroke-dasharray="4 3"/>` +
      tick(a) + tick(b) + label(vert ? Math.abs(y2 - y1) : Math.abs(x2 - x1), { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, kind, '#343a40');
  };
  out += dist('left', 0, midY, z.x, midY);
  out += dist('right', z.x + z.width, midY, W, midY);
  out += dist('top', midX, 0, midX, z.y);
  out += dist('bottom', midX, z.y + z.height, midX, H);
  // Size on the zone's own edges.
  const top = toSvg(midX, z.y), right = toSvg(z.x + z.width, midY);
  out += label(z.width, { x: top.x, y: top.y }, 'width', color);
  out += label(z.height, { x: right.x, y: right.y }, 'height', color);
  return out + '</g>';
}

// ------------------------------------------------------------------
// Canvas editing (only in 'zones' mode; hooks called from app.js)
// ------------------------------------------------------------------

const _ZONE_MIN_CM = 1;
const _ZONE_SNAP_PX = 8;

function _zoneRound(v) { return Math.round(v * 10) / 10; }

/** Snap a value to any of the targets within the threshold (cm). */
function _zoneSnap(v, targets, tol) {
  for (const t of targets) if (Math.abs(v - t) <= tol) return t;
  return v;
}

/** New rectangle for a drag by (dx, dy) cm: move or corner resize, inside the wall. */
function zoneDragRect(orig, handle, dx, dy, wall, tol = 0) {
  const W = wall.width, H = wall.height;
  if (!handle) {
    let x = Math.min(Math.max(0, orig.x + dx), Math.max(0, W - orig.width));
    let y = Math.min(Math.max(0, orig.y + dy), Math.max(0, H - orig.height));
    x = _zoneSnap(x, [0, W - orig.width], tol);
    y = _zoneSnap(y, [0, H - orig.height], tol);
    return { x: _zoneRound(x), y: _zoneRound(y), width: orig.width, height: orig.height };
  }
  let left = orig.x, top = orig.y, right = orig.x + orig.width, bottom = orig.y + orig.height;
  if (handle.includes('w')) left = Math.min(Math.max(0, _zoneSnap(left + dx, [0], tol)), right - _ZONE_MIN_CM);
  if (handle.includes('e')) right = Math.max(Math.min(W, _zoneSnap(right + dx, [W], tol)), left + _ZONE_MIN_CM);
  if (handle.includes('n')) top = Math.min(Math.max(0, _zoneSnap(top + dy, [0], tol)), bottom - _ZONE_MIN_CM);
  if (handle.includes('s')) bottom = Math.max(Math.min(H, _zoneSnap(bottom + dy, [H], tol)), top + _ZONE_MIN_CM);
  left = _zoneRound(left); top = _zoneRound(top); right = _zoneRound(right); bottom = _zoneRound(bottom);
  return { x: left, y: top, width: _zoneRound(right - left), height: _zoneRound(bottom - top) };
}

function onZoneSvgMouseDown(e) {
  if (getEditMode() !== 'zones' || e.button !== 0) return false;
  e.preventDefault();
  const el = e.target.closest('[data-zone-id]');
  if (!el) { selectZone(null); return true; }
  const z = WandZones.list(state).find(x => x.id === el.dataset.zoneId);
  if (!z) return true;
  selectZone(z.id);
  const pt = getSvgPoint(e);
  state.zoneDrag = {
    id: z.id, handle: el.dataset.zoneHandle || null,
    start: toWall(pt.x, pt.y), orig: { x: z.x, y: z.y, width: z.width, height: z.height }, moved: false,
  };
  return true;
}

function onZoneMouseMove(e) {
  const d = state.zoneDrag;
  if (!d) return false;
  const z = WandZones.list(state).find(x => x.id === d.id);
  if (!z) { state.zoneDrag = null; return false; }
  const pt = getSvgPoint(e);
  const w = toWall(pt.x, pt.y);
  const dx = w.x - d.start.x, dy = w.y - d.start.y;
  if (!d.moved && Math.hypot(scale(dx), scale(dy)) < 3) return true;   // click, not drag
  d.moved = true;
  Object.assign(z, zoneDragRect(d.orig, d.handle, dx, dy, state.wall, _ZONE_SNAP_PX / scale(1)));
  render();
  renderZonesPanel();   // the panel's numbers follow too
  renderZoneInspector();
  return true;
}

function onZoneMouseUp() {
  const d = state.zoneDrag;
  if (!d) return false;
  state.zoneDrag = null;
  if (d.moved) _commitZones(); else renderZonesPanel();
  return true;
}

/** Arrow keys move the selected zone (Shift = 10 cm); Esc / Delete. Capture phase. */
function _onZoneKeyDown(e) {
  if (getEditMode() !== 'zones') return;
  const t = e.target;
  if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
  if (e.metaKey || e.ctrlKey) return;   // undo / redo etc. stay global
  // An open dialog handles its own keys.
  const open = el => el && getComputedStyle(el).display !== 'none';
  if ([...document.querySelectorAll('.print-overlay, .nudge-modal-overlay, .inline-edit-overlay')].some(open)) return;
  const z = WandZones.list(state).find(x => x.id === (state.ui && state.ui.selectedZoneId));
  if (e.key === 'Escape') {
    e.preventDefault(); e.stopImmediatePropagation();
    if (state.zoneDrag) {
      const d = state.zoneDrag;
      const dz = WandZones.list(state).find(x => x.id === d.id);
      if (dz) Object.assign(dz, d.orig);
      state.zoneDrag = null;
      render();
      return;
    }
    setEditMode('frames');
    return;
  }
  const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  if (arrows[e.key]) {
    e.preventDefault(); e.stopImmediatePropagation();
    if (!z) return;
    const step = e.shiftKey ? 10 : 1;
    Object.assign(z, zoneDragRect({ x: z.x, y: z.y, width: z.width, height: z.height }, null,
      arrows[e.key][0] * step, arrows[e.key][1] * step, state.wall));
    _commitZones();
    return;
  }
  if (e.key === 'Delete' || e.key === 'Backspace') {
    e.preventDefault(); e.stopImmediatePropagation();   // never deletes frames in this mode
    if (z && confirm(`Sperrzone „${z.label}“ löschen?`)) deleteZone(z.id);
  }
}

// ------------------------------------------------------------------
// Sidebar panel
// ------------------------------------------------------------------

function _zoneKindOptions(selected) {
  return WandZones.KIND_IDS.map(id =>
    `<option value="${id}"${id === selected ? ' selected' : ''}>${escHtml(WandZones.KINDS[id].label)}</option>`).join('');
}

function _zoneFieldValue(z, field) {
  if (field === 'left') return z.x;
  if (field === 'bottom') return state.wall.height - (z.y + z.height);
  if (field === 'width') return z.width;
  if (field === 'height') return z.height;
  if (field === 'clearance') return z.clearanceCm;
  return '';
}

const _ZONE_FIELDS = [
  ['left', 'Links'], ['bottom', 'Über Boden'], ['width', 'Breite'], ['height', 'Höhe'], ['clearance', 'Abstand'],
];

/** Per-zone collision count for the panel badges. */
function _zoneHitCounts() {
  const counts = {};
  if (!window.WandChecks) return counts;
  for (const c of WandChecks.evaluate(state).implicit) {
    if (c.check !== 'zones-frames' && c.check !== 'zones-drill') continue;
    for (const f of c.failures) counts[f.zoneId] = (counts[f.zoneId] || 0) + 1;
  }
  return counts;
}

function renderZonesPanel() {
  const list = document.getElementById('zone-list');
  if (!list) return;
  const zones = WandZones.list(state);
  const selId = state.ui && state.ui.selectedZoneId;
  if (!zones.length) {
    list.innerHTML = '<li class="zone-empty">Keine Sperrzonen. Möbel, Fenster oder Steckdosen hier eintragen, damit Bilder und Bohrlöcher Abstand halten.</li>';
    return;
  }
  // Do not rebuild while the user is typing in the list (would drop focus).
  if (list.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return;
  const hits = _zoneHitCounts();
  const unit = WandUnits.unitLabelParen();
  list.innerHTML = zones.map(z => {
    const k = WandZones.kindOf(z);
    const n = hits[z.id] || 0;
    const what = k.blocks === 'drill' ? 'Bohrpunkt' : 'Rahmen';
    const status = n ? `<div class="zone-status zone-status-fail">${WandIcons.svg('close', 12)} ${n} ${what}${n > 1 ? (k.blocks === 'drill' ? 'e' : '') : ''} in der Zone</div>`
                     : `<div class="zone-status zone-status-ok">${WandIcons.svg('check', 13)} frei</div>`;
    return `<li class="zone-item${z.id === selId ? ' selected' : ''}" data-zone-id="${escHtml(z.id)}">
      <div class="zone-head">
        <span class="zone-swatch" style="background:${k.color}" aria-hidden="true"></span>
        <input class="zone-label-input" data-f="label" value="${escHtml(z.label)}" aria-label="Name der Sperrzone" maxlength="60">
        <button class="zone-del" data-action="delete" aria-label="Sperrzone „${escHtml(z.label)}“ löschen" title="Löschen">×</button>
      </div>
      <div class="zone-grid">
        <label class="zone-kind">Art <select data-f="kind">${_zoneKindOptions(z.kind)}</select></label>
        ${_ZONE_FIELDS.map(([f, lbl]) =>
          `<label><span>${lbl} <span class="zone-unit">${unit}</span></span><input type="number" data-f="${f}" step="${WandUnits.inputStep()}" ` +
          `value="${WandUnits.formatValue(_zoneFieldValue(z, f), 1)}"></label>`).join('')}
      </div>
      ${z.kind === 'furniture' ? `<div class="zone-grid zone-furniture">
        <label>Form (3D) <select data-f="model">
          <option value=""${z.furniture ? '' : ' selected'}>Einfach</option>
          ${WandFurniture.MODEL_IDS.map(id => `<option value="${id}"${z.furniture && z.furniture.model === id ? ' selected' : ''}>${escHtml(WandFurniture.MODELS[id].label)}</option>`).join('')}
        </select></label>
        <label><span>Tiefe <span class="zone-unit">${unit}</span></span><input type="number" data-f="depth" step="${WandUnits.inputStep()}" ` +
          `value="${WandUnits.formatValue(z.furniture ? z.furniture.depthCm : Wand3D.DEFAULTS.furnitureDepthCm, 1)}"></label>
      </div>${z.furniture && z.furniture.catalog && z.furniture.catalog.url
        ? `<div class="zone-hint">${escHtml(z.furniture.catalog.name || z.furniture.catalog.series)} · <a href="${escHtml(z.furniture.catalog.url)}" target="_blank" rel="noopener noreferrer">IKEA-Produktseite ${WandIcons.svg('external', 12)}</a></div>` : ''}` : ''}
      <div class="zone-hint">${k.blocks === 'drill' ? 'Bohrpunkte müssen ausserhalb bleiben.' : 'Rahmen müssen ausserhalb bleiben.'}</div>
      ${status}
    </li>`;
  }).join('');
}

function _commitZones() {
  applyAndCommit();
  saveToHistory();
  refreshUI();
  renderZoneInspector();
}

function addZone(kind) {
  if (!Array.isArray(state.wall.zones)) state.wall.zones = [];
  const z = WandZones.create(kind, state.wall);
  state.wall.zones.push(z);
  state.ui = state.ui || {};
  state.ui.selectedZoneId = z.id;
  setEditMode('zones');
  _commitZones();
  return z;
}

function deleteZone(id) {
  state.wall.zones = WandZones.list(state).filter(z => z.id !== id);
  if (state.ui && state.ui.selectedZoneId === id) state.ui.selectedZoneId = null;
  _commitZones();
}

function selectZone(id) {
  state.ui = state.ui || {};
  if (id) setEditMode('zones');
  if (state.ui.selectedZoneId === id) return;
  state.ui.selectedZoneId = id;
  render();
  document.querySelectorAll('#zone-list .zone-item').forEach(li =>
    li.classList.toggle('selected', li.dataset.zoneId === id));
  renderZoneInspector();
}

/** Apply one edited field (display units) to a zone. Returns false if invalid. */
function updateZoneField(id, field, raw) {
  const z = WandZones.list(state).find(x => x.id === id);
  if (!z) return false;
  if (field === 'label') {
    const t = String(raw).trim().slice(0, 60);
    z.label = t || WandZones.kindOf(z).label;
  } else if (field === 'model') {
    // The 3D form of a piece of furniture; sizes stay as they are.
    if (z.kind !== 'furniture') return false;
    if (!raw) { z.furniture = null; return true; }
    if (!WandFurniture.MODELS[raw]) return false;
    const keep = z.furniture || {};
    z.furniture = WandFurniture.sanitize({ model: raw, depthCm: keep.depthCm, colorHex: keep.model ? keep.colorHex : null,
      params: keep.model === raw ? keep.params : null, catalog: keep.model === raw ? keep.catalog : null });
  } else if (field === 'depth') {
    if (z.kind !== 'furniture') return false;
    const v = WandUnits.parseNumberInput(raw);
    if (!Number.isFinite(v) || v < 1 || v > 400) return false;
    z.furniture = WandFurniture.sanitize({ ...(z.furniture || { model: 'sideboard' }), depthCm: v });
  } else if (field === 'kind') {
    if (!WandZones.KINDS[raw]) return false;
    const old = WandZones.kindOf(z);
    // Follow the new kind's defaults unless the user changed them.
    if (z.label === old.label) z.label = WandZones.KINDS[raw].label;
    if (z.clearanceCm === old.clearanceCm) z.clearanceCm = WandZones.KINDS[raw].clearanceCm;
    z.kind = raw;
    if (raw !== 'furniture') delete z.furniture;
  } else {
    const v = WandUnits.parseNumberInput(raw);
    if (!Number.isFinite(v)) return false;
    if (field === 'left') z.x = v;
    else if (field === 'bottom') z.y = state.wall.height - z.height - v;
    else if (field === 'width') { if (v < 0.5) return false; z.width = v; }
    else if (field === 'height') {
      if (v < 0.5) return false;
      const bottom = state.wall.height - (z.y + z.height);   // keep the bottom edge where it is
      z.height = v; z.y = state.wall.height - bottom - v;
    } else if (field === 'clearance') { if (v < 0 || v > 200) return false; z.clearanceCm = v; }
    else return false;
  }
  return true;
}

function initZonesUI() {
  const sel = document.getElementById('zone-kind-select');
  const btn = document.getElementById('btn-add-zone');
  const list = document.getElementById('zone-list');
  if (!sel || !btn || !list) return;
  sel.innerHTML = _zoneKindOptions('furniture');
  btn.addEventListener('click', () => addZone(sel.value));
  document.getElementById('btn-mode-frames')?.addEventListener('click', () => setEditMode('frames'));
  document.getElementById('btn-mode-zones')?.addEventListener('click', () => setEditMode('zones'));
  document.addEventListener('keydown', _onZoneKeyDown, true);
  _syncEditModeUI();
  list.addEventListener('click', e => {
    const li = e.target.closest('.zone-item');
    if (!li) return;
    if (e.target.closest('[data-action="delete"]')) { deleteZone(li.dataset.zoneId); return; }
    selectZone(li.dataset.zoneId);
  });
  list.addEventListener('focusin', e => {
    const li = e.target.closest('.zone-item');
    if (li) selectZone(li.dataset.zoneId);
  });
  list.addEventListener('change', e => {
    const li = e.target.closest('.zone-item');
    const field = e.target.dataset.f;
    if (!li || !field) return;
    const ok = updateZoneField(li.dataset.zoneId, field, e.target.value);
    e.target.blur();   // let the panel rebuild with the stored value
    if (ok) _commitZones(); else renderZonesPanel();
  });
  renderZonesPanel();
}

initZonesUI();
