// ============================================================
// WANDKOMPOSITION — Keep-clear zones ("Sperrzonen")
// ============================================================
// Areas of the wall that frames or drill holes must stay out of:
// furniture, windows, doors, outlets/switches, "do not drill" strips.
//
// Model: state.wall.zones[] (cm, wall origin top-left, y down)
//   { id, kind, label, x, y, width, height, clearanceCm }
// Living under `wall` means zones ride along with save, undo and copy
// of the wall without extra plumbing.
//
// Two kinds of blocking (KINDS[kind].blocks):
//   'frame' — no frame may overlap the zone grown by its clearance
//   'drill' — no drill point may lie inside the zone grown by its
//             clearance (a frame may hang in front of an outlet, but
//             the hole must not hit the cable behind it)
//
// Pure helpers only — no DOM. Used by the canvas (app.js), the check
// report (layout-checks.js), the preflight (export-preflight.js), the
// export model / PDFs and the Cassowary solver (frames keep clear of
// 'frame' zones like they keep clear of each other).
// ============================================================

window.WandZones = window.WandZones || {};

WandZones.KINDS = {
  furniture:  { label: 'Möbel',                color: '#8d6e63', clearanceCm: 10, blocks: 'frame' },
  window:     { label: 'Fenster',              color: '#29b6f6', clearanceCm: 5,  blocks: 'frame' },
  door:       { label: 'Tür',                  color: '#a1887f', clearanceCm: 5,  blocks: 'frame' },
  outlet:     { label: 'Steckdose / Schalter', color: '#f9a825', clearanceCm: 10, blocks: 'drill' },
  'no-drill': { label: 'Nicht bohren',         color: '#e53935', clearanceCm: 0,  blocks: 'drill' },
  custom:     { label: 'Sperrfläche',          color: '#78909c', clearanceCm: 0,  blocks: 'frame' },
};
WandZones.KIND_IDS = Object.keys(WandZones.KINDS);

WandZones.list = function (s) {
  return (s && s.wall && Array.isArray(s.wall.zones)) ? s.wall.zones : [];
};

WandZones.kindOf = function (z) {
  return WandZones.KINDS[z && z.kind] || WandZones.KINDS.custom;
};

/** Zone rectangle grown by its clearance. */
WandZones.expanded = function (z) {
  const c = Math.max(0, Number(z.clearanceCm) || 0);
  return { x: z.x - c, y: z.y - c, width: z.width + 2 * c, height: z.height + 2 * c };
};

/** Clearance rectangle clipped to the wall (for drawing); null if empty. */
WandZones.clipToWall = function (r, wall) {
  const x0 = Math.max(0, r.x), y0 = Math.max(0, r.y);
  const x1 = Math.min(wall.width, r.x + r.width), y1 = Math.min(wall.height, r.y + r.height);
  return (x1 > x0 && y1 > y0) ? { x: x0, y: y0, width: x1 - x0, height: y1 - y0 } : null;
};

/** Default size and place for a new zone of `kind` on `wall`. */
WandZones.create = function (kind, wall, overrides = {}) {
  if (!WandZones.KINDS[kind]) kind = 'custom';
  const W = wall.width, H = wall.height;
  const presets = {
    furniture:  { width: Math.min(200, W), height: Math.min(80, H) },
    window:     { width: Math.min(100, W), height: Math.min(120, H) },
    door:       { width: Math.min(90, W),  height: Math.min(205, H) },
    outlet:     { width: Math.min(8, W),   height: Math.min(8, H) },
    'no-drill': { width: Math.min(20, W),  height: Math.min(60, H) },
    custom:     { width: Math.min(50, W),  height: Math.min(50, H) },
  };
  const p = presets[kind];
  // Furniture and doors stand on the floor; outlets sit 30 cm above it;
  // everything else starts centred.
  const y = (kind === 'furniture' || kind === 'door') ? H - p.height
          : kind === 'outlet' ? Math.max(0, H - 30 - p.height)
          : (H - p.height) / 2;
  return {
    id: 'z' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    kind,
    label: WandZones.KINDS[kind].label,
    x: (W - p.width) / 2,
    y,
    width: p.width,
    height: p.height,
    clearanceCm: WandZones.KINDS[kind].clearanceCm,
    // Furniture zones always carry the field (null = plain), so a saved
    // project reads back identical (furniture.js, schema 9).
    ...(kind === 'furniture' ? { furniture: null } : {}),
    ...overrides,
  };
};

function _wzNum(v, min, max, fallback) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}

/** Clean a loaded zone list; drops entries that are not usable. */
WandZones.sanitize = function (zones, wall) {
  if (!Array.isArray(zones)) return [];
  const W = wall.width, H = wall.height;
  const seen = new Set();
  const out = [];
  for (const z of zones) {
    if (!z || typeof z !== 'object') continue;
    const id = typeof z.id === 'string' && z.id && !seen.has(z.id) ? z.id : null;
    if (!id) continue;
    seen.add(id);
    const kind = WandZones.KINDS[z.kind] ? z.kind : 'custom';
    const width = _wzNum(z.width, 0.5, 10000, NaN), height = _wzNum(z.height, 0.5, 10000, NaN);
    if (!Number.isFinite(width) || !Number.isFinite(height)) continue;
    out.push({
      id, kind,
      label: (typeof z.label === 'string' && z.label.trim() ? z.label.trim() : WandZones.KINDS[kind].label).slice(0, 60),
      x: _wzNum(z.x, -W, 2 * W, 0),
      y: _wzNum(z.y, -H, 2 * H, 0),
      width, height,
      clearanceCm: _wzNum(z.clearanceCm, 0, 200, WandZones.KINDS[kind].clearanceCm),
      // Look and origin of a piece of furniture (furniture.js, schema 9).
      ...((kind === 'furniture' && window.WandFurniture) ? { furniture: WandFurniture.sanitize(z.furniture) } : {}),
    });
  }
  return out;
};

function _wzOverlapDepth(a, b) {
  const ox = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const oy = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return (ox > 0 && oy > 0) ? Math.min(ox, oy) : 0;
}

// How far a point lies inside a rectangle (0 when outside or on the edge).
function _wzInsideDepth(px, py, r) {
  const d = Math.min(px - r.x, r.x + r.width - px, py - r.y, r.y + r.height - py);
  return d > 0 ? d : 0;
}

function _wzClearanceNote(z) {
  return z.clearanceCm > 0 ? ` (inkl. ${Number(z.clearanceCm).toFixed(1)} cm Abstand)` : '';
}

/**
 * Collisions between frames / drill points and zones.
 * @param {{zones:object[], frames:object[]}} input
 *   frames: {id, name, x, y, width, height, drillPoints:[{x, y}]} — cm,
 *   drill points ABSOLUTE on the wall.
 * @param {number} tol  ignore collisions up to this depth (cm)
 * @returns {{frameHits:object[], drillHits:object[]}}
 *   each hit: {frameIds, zoneId, residual (cm), message}
 */
WandZones.findIssues = function (input, tol = 0) {
  const frameHits = [], drillHits = [];
  for (const z of input.zones || []) {
    const kind = WandZones.kindOf(z);
    const r = WandZones.expanded(z);
    for (const f of input.frames || []) {
      if (kind.blocks === 'frame') {
        const d = _wzOverlapDepth(f, r);
        if (d > tol) frameHits.push({ frameIds: [f.id], zoneId: z.id, residual: d,
          message: `${f.name} ragt ${d.toFixed(1)} cm in „${z.label}“${_wzClearanceNote(z)}.` });
      } else {
        for (const p of f.drillPoints || []) {
          const d = _wzInsideDepth(p.x, p.y, r);
          if (d > tol) {
            drillHits.push({ frameIds: [f.id], zoneId: z.id, residual: d,
              message: `Bohrpunkt von ${f.name} liegt in „${z.label}“${_wzClearanceNote(z)}.` });
            break;   // one hit per frame and zone is enough
          }
        }
      }
    }
  }
  return { frameHits, drillHits };
};

/** Frames of the app state in the shape findIssues expects (cm). */
WandZones.framesForCheck = function (frames) {
  return (frames || []).map(f => {
    const edgeOnly = f.hardware && f.hardware.type === 'edge-only';   // no nail (hardware.js)
    const mounts = edgeOnly ? [] : (f.mounts && f.mounts.length) ? f.mounts : [{ x: f.width / 2, y: f.mountOffset }];
    return { id: f.id, name: f.name || f.id, x: f.x, y: f.y, width: f.width, height: f.height,
             drillPoints: mounts.filter(m => Number.isFinite(m.x) && Number.isFinite(m.y))
                                .map(m => ({ x: f.x + m.x, y: f.y + m.y })) };
  });
};
