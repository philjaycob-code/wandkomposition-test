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
// Outlets and switches also carry `cables`: where their cable probably runs
// ('vertical' up to the ceiling and down to the floor, 'both' = also along
// the wall, 'none'). Cables are laid upright or level, so a hole in such a
// lane gets a WARNING, never an error: nobody knows where the cable really
// is. Lanes are 20 cm wide like the upright installation zones of
// DIN 18015-3 (docs/ZONES.md).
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
  outlet:     { label: 'Steckdose',            color: '#f9a825', clearanceCm: 10, blocks: 'drill', cables: true },
  switch:     { label: 'Lichtschalter',        color: '#f9a825', clearanceCm: 10, blocks: 'drill', cables: true, reach: true },   // reach: no picture in front
  'no-drill': { label: 'Nicht bohren',         color: '#e53935', clearanceCm: 0,  blocks: 'drill' },
  custom:     { label: 'Sperrfläche',          color: '#78909c', clearanceCm: 0,  blocks: 'frame' },
};
WandZones.KIND_IDS = Object.keys(WandZones.KINDS);

WandZones.CABLES = { vertical: 'senkrecht', both: 'senkrecht und waagrecht', none: 'keine Leitung hier' };
WandZones.CABLE_LANE_CM = 20;

/** Where the cable of an outlet or switch probably runs: rectangles on the wall (cm). */
WandZones.cableLanes = function (z, wall) {
  if (!WandZones.kindOf(z).cables || !wall) return [];
  const mode = WandZones.CABLES[z.cables] ? z.cables : 'vertical';
  if (mode === 'none') return [];
  const w = Math.max(WandZones.CABLE_LANE_CM, z.width), h = Math.max(WandZones.CABLE_LANE_CM, z.height);
  const lanes = [{ dir: 'senkrecht', x: z.x + z.width / 2 - w / 2, y: 0, width: w, height: wall.height }];
  if (mode === 'both') lanes.push({ dir: 'waagrecht', x: 0, y: z.y + z.height / 2 - h / 2, width: wall.width, height: h });
  return lanes.map(l => ({ dir: l.dir, ...WandZones.clipToWall(l, wall) })).filter(l => l.width > 0);
};

/** The outlet or switch whose cable may run behind the point (cm), or null. */
WandZones.nearCable = function (zones, wall, x, y, tol = 0) {
  for (const z of zones || []) {
    for (const lane of WandZones.cableLanes(z, wall)) {
      const depth = _wzInsideDepth(x, y, lane);
      if (depth > tol) return { zone: z, dir: lane.dir, depth };
    }
  }
  return null;
};

WandZones.list = function (s) {
  return (s && s.wall && Array.isArray(s.wall.zones)) ? s.wall.zones : [];
};

WandZones.kindOf = function (z) {
  return WandZones.KINDS[z && z.kind] || WandZones.KINDS.custom;
};

/** Zone rectangle grown by its clearance. */
WandZones.expanded = function (z) {
  const c = Math.max(0, Number(z.clearanceCm) || 0);
  // Pictures stand on a picture ledge: no distance above it (ledge.js).
  const up = window.WandLedge && WandLedge.is(z) ? 0 : c;
  return { x: z.x - c, y: z.y - up, width: z.width + 2 * c, height: z.height + up + c };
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
    switch:     { width: Math.min(8, W),   height: Math.min(8, H) },
    'no-drill': { width: Math.min(20, W),  height: Math.min(60, H) },
    custom:     { width: Math.min(50, W),  height: Math.min(50, H) },
  };
  const p = presets[kind];
  // Furniture and doors stand on the floor; outlets sit 30 cm above it, the
  // middle of a switch 105 cm (usual heights, editable);
  // everything else starts centred.
  const y = (kind === 'furniture' || kind === 'door') ? H - p.height
          : kind === 'outlet' ? Math.max(0, H - 30 - p.height)
          : kind === 'switch' ? Math.max(0, H - 105 - p.height / 2)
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
    ...(kind === 'window' || kind === 'door' ? { look: null } : {}),          // schema 15: how it looks (furniture.js OPENINGS)
    ...(WandZones.KINDS[kind].cables ? { cables: 'vertical' } : {}),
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
      ...((kind === 'window' || kind === 'door') ? { look: window.WandFurniture ? WandFurniture.sanitizeLook(kind, z.look) : null } : {}),   // schema 15
      ...(WandZones.KINDS[kind].cables ? { cables: WandZones.CABLES[z.cables] ? z.cables : 'vertical' } : {}),   // schema 14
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
 * @param {{zones:object[], frames:object[], wall?:object}} input
 *   frames: {id, name, x, y, width, height, drillPoints:[{x, y}]} — cm,
 *   drill points ABSOLUTE on the wall.
 * @param {number} tol  ignore collisions up to this depth (cm)
 * @returns {{frameHits:object[], drillHits:object[], cableHits:object[]}}
 *   cableHits (needs `wall`): a hole where a cable may run — warnings
 *   each hit: {frameIds, zoneId, residual (cm), message}
 */
WandZones.findIssues = function (input, tol = 0) {
  const frameHits = [], drillHits = [], cableHits = [];
  for (const z of input.zones || []) {
    const kind = WandZones.kindOf(z);
    const r = WandZones.expanded(z);
    for (const f of input.frames || []) {
      if (kind.blocks === 'frame') {
        const d = _wzOverlapDepth(f, r);
        if (d > tol) frameHits.push({ frameIds: [f.id], zoneId: z.id, residual: d,
          message: `${f.name} ragt ${d.toFixed(1)} cm in „${z.label}“${_wzClearanceNote(z)}.` });
      } else {
        const covered = kind.reach ? _wzOverlapDepth(f, z) : 0;
        if (covered > tol) frameHits.push({ frameIds: [f.id], zoneId: z.id, residual: covered, message: `${f.name} verdeckt „${z.label}“.` });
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
  const blocked = new Set(drillHits.map(h => h.frameIds[0] + '|' + h.zoneId));   // already an error: say it once
  if (input.wall) for (const f of input.frames || []) {
    for (const p of f.drillPoints || []) {
      const c = WandZones.nearCable(input.zones, input.wall, p.x, p.y, tol);
      if (!c || blocked.has(f.id + '|' + c.zone.id)) continue;
      cableHits.push({ frameIds: [f.id], zoneId: c.zone.id, residual: c.depth,
        message: `Bohrpunkt von ${f.name}: Hier könnte die Leitung zu „${c.zone.label}“ liegen (${c.dir}).` });
      break;
    }
  }
  return { frameHits, drillHits, cableHits };
};

/** Frames of the app state in the shape findIssues expects (cm). */
WandZones.framesForCheck = function (frames, s) {          // s: the wall's state, when it is not the open one
  return (frames || []).map(f => {
    const edgeOnly = window.WandHardware ? !WandHardware.hasDrillPoints(f, s) : false;   // no nail
    const mounts = edgeOnly ? [] : (f.mounts && f.mounts.length) ? f.mounts : [{ x: f.width / 2, y: f.mountOffset }];
    return { id: f.id, name: f.name || f.id, x: f.x, y: f.y, width: f.width, height: f.height,
             drillPoints: mounts.filter(m => Number.isFinite(m.x) && Number.isFinite(m.y))
                                .map(m => ({ x: f.x + m.x, y: f.y + m.y })) };
  });
};
