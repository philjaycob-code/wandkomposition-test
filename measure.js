// ============================================================
// WANDKOMPOSITION — Hold ⌥ / Alt to measure
// ============================================================
// With a picture selected, holding ⌥ (Alt) shows its distances to whatever
// the pointer is on: another picture, a piece of furniture, a window — or,
// over the bare wall, to the four edges of the wall. The gesture designers
// know from their tools. ⌥ + arrow keys still moves by 0.1 mm, so a distance
// can be watched while it is adjusted.
//
// Looking only: nothing is written, no undo step. While dragging, ⌥ keeps
// its meaning "no snapping" and nothing is measured.
// Geometry is WandMeasure.between (cm, y down); drawing is a separate SVG
// on top of the plan, so render() never has to know about it.
// ============================================================

window.WandMeasure = window.WandMeasure || {};

WandMeasure._alt = false;
WandMeasure._pt = null;        // pointer in the plan, px

/** Bounding box of pictures, cm: { left, top, right, bottom }. */
WandMeasure.boxOf = function (items) {
  return {
    left: Math.min(...items.map(i => i.x)), top: Math.min(...items.map(i => i.y)),
    right: Math.max(...items.map(i => i.x + i.width)), bottom: Math.max(...items.map(i => i.y + i.height)),
  };
};

/**
 * Distances from box a to box b.
 * Apart: the gap sideways and / or up and down (at most one each).
 * One inside or across the other: the distance of all four edges.
 * @returns {{axis:'h'|'v', from:number, to:number, at:number, cm:number, guide?:[number,number]}[]}
 *   a line along `axis` from → to, at height / position `at`; `guide` = the
 *   stretch along b's edge where the line does not meet b itself.
 */
WandMeasure.between = function (a, b) {
  const out = [];
  const mid = (a1, a2, b1, b2) => {                 // middle of the shared stretch, else middle of a
    const lo = Math.max(a1, b1), hi = Math.min(a2, b2);
    return hi > lo ? [(lo + hi) / 2, null] : [(a1 + a2) / 2, (a1 + a2) / 2 < b1 ? b1 : b2];
  };
  const apartH = a.right <= b.left || b.right <= a.left, apartV = a.bottom <= b.top || b.bottom <= a.top;
  const add = (axis, from, to, at, edge) => {
    const cm = Math.abs(to - from);
    if (cm < 0.005) return;
    out.push({ axis, from, to, at, cm, ...(edge != null ? { guide: [at, edge] } : {}) });
  };
  if (!apartH && !apartV) {
    const [y] = mid(a.top, a.bottom, b.top, b.bottom), [x] = mid(a.left, a.right, b.left, b.right);
    add('h', a.left, b.left, y); add('h', a.right, b.right, y);
    add('v', a.top, b.top, x); add('v', a.bottom, b.bottom, x);
    return out;
  }
  if (apartH) {
    const [y, edge] = mid(a.top, a.bottom, b.top, b.bottom);
    if (a.right <= b.left) add('h', a.right, b.left, y, edge); else add('h', a.left, b.right, y, edge);
  }
  if (apartV) {
    const [x, edge] = mid(a.left, a.right, b.left, b.right);
    if (a.bottom <= b.top) add('v', a.bottom, b.top, x, edge); else add('v', a.top, b.bottom, x, edge);
  }
  return out;
};

/** What lies under a point of the wall (cm): the top picture, else a thing in the room, else the wall. */
WandMeasure.targetAt = function (x, y) {
  const hit = i => x >= i.x && x <= i.x + i.width && y >= i.y && y <= i.y + i.height;
  const f = [...state.frames].reverse().find(i => !state.selectedFrameIds.has(i.id) && hit(i));
  if (f) return f;
  const z = (window.WandZones ? WandZones.list(state) : []).find(hit);
  return z || { x: 0, y: 0, width: state.wall.width, height: state.wall.height };
};

WandMeasure.active = function () {
  return WandMeasure._alt && !!WandMeasure._pt && !state.drag && !state.marquee && !state.isPanning
    && !(window.Wand3D && Wand3D.active) && !(window.getEditMode && getEditMode() === 'zones')
    && state.frames.some(f => state.selectedFrameIds.has(f.id));
};

/** Draw or clear. Called by the key and pointer handlers and after every render(). */
WandMeasure.draw = function () {
  let layer = document.getElementById('measure-layer');
  if (!WandMeasure.active()) { if (layer) layer.remove(); return; }
  if (!layer) {
    layer = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    layer.id = 'measure-layer';
    layer.setAttribute('aria-hidden', 'true');
    document.getElementById('svg-wrapper').append(layer);
  }
  const p = toWall(WandMeasure._pt.x, WandMeasure._pt.y), t = WandMeasure.targetAt(p.x, p.y);
  const b = WandMeasure.boxOf([t]);
  const a = WandMeasure.boxOf(state.frames.filter(f => state.selectedFrameIds.has(f.id)));
  const q = toSvg(b.left, b.top);
  let out = `<rect class="measure-target" x="${q.x}" y="${q.y}" width="${scale(b.right - b.left)}" height="${scale(b.bottom - b.top)}"/>`;
  for (const l of WandMeasure.between(a, b)) {
    const h = l.axis === 'h';
    const s = h ? toSvg(l.from, l.at) : toSvg(l.at, l.from), e = h ? toSvg(l.to, l.at) : toSvg(l.at, l.to);
    out += `<line x1="${s.x}" y1="${s.y}" x2="${e.x}" y2="${e.y}"/>`;
    if (l.guide) {
      const g = h ? toSvg(l.to, l.guide[1]) : toSvg(l.guide[1], l.to);
      out += `<line class="measure-guide" x1="${e.x}" y1="${e.y}" x2="${g.x}" y2="${g.y}"/>`;
    }
    const text = WandUnits.formatLength(l.cm), w = text.length * 7 + 14;
    // Short stretches get their label beside the line, not over it.
    const len = Math.hypot(e.x - s.x, e.y - s.y), off = h ? (len < w + 8 ? 18 : 0) : (len < 30 ? w / 2 + 8 : 0);
    const cx = (s.x + e.x) / 2 + (h ? 0 : off), cy = (s.y + e.y) / 2 - (h ? off : 0);
    out += `<g data-measure="${l.axis}" data-cm="${l.cm}"><rect class="measure-tag" x="${cx - w / 2}" y="${cy - 11}" width="${w}" height="22" rx="6"/><text x="${cx}" y="${cy + 4}" text-anchor="middle">${text}</text></g>`;
  }
  layer.innerHTML = out;
  if (window.WandCard) WandCard.measured();
};

(function initMeasure() {
  const typing = e => window.WandKeyboard && WandKeyboard.eventIsFromEditableTarget(e);
  const set = on => { if (WandMeasure._alt !== on) { WandMeasure._alt = on; WandMeasure.draw(); } };
  document.addEventListener('keydown', e => {
    if (e.key !== 'Alt' || typing(e)) return;
    set(true);
    if (WandMeasure.active()) e.preventDefault();       // Windows: do not jump to the menu bar
  });
  document.addEventListener('keyup', e => { if (e.key === 'Alt') set(false); });
  window.addEventListener('blur', () => set(false));    // ⌥Tab: the key-up never arrives
  document.addEventListener('mousemove', e => {
    const wrap = document.getElementById('svg-wrapper');
    const inside = wrap && wrap.contains(e.target);
    WandMeasure._pt = inside ? getSvgPoint(e) : null;
    if (WandMeasure._alt && !e.altKey) WandMeasure._alt = false;
    if (WandMeasure._alt || document.getElementById('measure-layer')) WandMeasure.draw();
  });
})();
