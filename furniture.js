// ============================================================
// WANDKOMPOSITION — Furniture ("Möbel")
// ============================================================
// A piece of furniture in front of the wall is a keep-clear zone of kind
// 'furniture' (zones.js) — that is what keeps frames away from it. This
// file adds what the zone needs to LOOK like a piece of furniture in the
// 3D view and to come from a library:
//
//   zone.furniture = {
//     model:    one of WandFurniture.MODELS (sideboard, kommode, …)
//     depthCm:  how far it stands into the room
//     colorHex: body colour
//     params:   small numbers the model uses (doors, drawers, legHeightCm,
//               seats, seatHeightCm, cols, rows, round, headboardHeightCm)
//     catalog:  origin, when it came from the library (ikea-furniture.js)
//   } | null     // null = a plain furniture zone (drawn as a sideboard)
//
// Width and height are the zone's own (its outline on the wall); with
// depthCm all three sizes stay editable — the 3D models are parametric and
// follow them. Nothing here is used for checks or measurements: the zone
// rectangle is. Saved since schema 9.
// ============================================================

window.WandFurniture = window.WandFurniture || {};

// label, default size (cm) and default params per model
WandFurniture.MODELS = {
  sideboard:     { label: 'Sideboard',     w: 160, d: 42, h: 75,  color: '#b08a63', params: { doors: 3, legHeightCm: 10 } },
  kommode:       { label: 'Kommode',       w: 80,  d: 48, h: 100, color: '#f1efea', params: { drawers: 4, legHeightCm: 0 } },
  esstisch:      { label: 'Esstisch',      w: 180, d: 90, h: 75,  color: '#c8a878', params: { round: false } },
  schreibtisch:  { label: 'Schreibtisch',  w: 140, d: 65, h: 74,  color: '#f1efea', params: { round: false } },
  beistelltisch: { label: 'Beistelltisch', w: 55,  d: 55, h: 45,  color: '#2b2b2e', params: { round: false } },
  stuhl:         { label: 'Stuhl',         w: 45,  d: 50, h: 85,  color: '#2b2b2e', params: { seatHeightCm: 45 } },
  sessel:        { label: 'Sessel',        w: 80,  d: 85, h: 95,  color: '#8a8f96', params: { seatHeightCm: 42 } },
  sofa:          { label: 'Sofa',          w: 210, d: 90, h: 80,  color: '#9a9488', params: { seats: 3, seatHeightCm: 44 } },
  regal:         { label: 'Regal',         w: 80,  d: 28, h: 200, color: '#f1efea', params: { cols: 1, rows: 5 } },
  'tv-bank':     { label: 'TV-Bank',       w: 180, d: 42, h: 40,  color: '#2b2b2e', params: { doors: 3, legHeightCm: 0 } },
  bett:          { label: 'Bett',          w: 160, d: 210, h: 100, color: '#f1efea', params: { headboardHeightCm: 100 } },
};
WandFurniture.MODEL_IDS = Object.keys(WandFurniture.MODELS);

const _WF_PARAM_LIMITS = {
  doors: [0, 8], drawers: [0, 12], legHeightCm: [0, 60], seats: [1, 6], seatHeightCm: [15, 80],
  cols: [1, 8], rows: [1, 12], headboardHeightCm: [20, 220],
};

function _wfNum(v, min, max) {
  const n = Number(v);
  return (v != null && Number.isFinite(n)) ? Math.min(max, Math.max(min, n)) : null;
}

/** Clean a zone's furniture object (load / import / library). Unknown model → null. */
WandFurniture.sanitize = function (f) {
  if (!f || typeof f !== 'object' || !WandFurniture.MODELS[f.model]) return null;
  const def = WandFurniture.MODELS[f.model];
  const params = {};
  const src = (f.params && typeof f.params === 'object') ? f.params : {};
  for (const [k, [min, max]] of Object.entries(_WF_PARAM_LIMITS)) {
    const v = _wfNum(src[k], min, max);
    if (v != null) params[k] = k.endsWith('Cm') ? v : Math.round(v);
  }
  if (src.round === true) params.round = true;
  const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
  let catalog = null;
  if (f.catalog && typeof f.catalog === 'object') {
    const url = str(f.catalog.url, 300);
    catalog = { source: str(f.catalog.source, 20) || 'ikea', article: str(f.catalog.article, 20),
      series: str(f.catalog.series, 40), name: str(f.catalog.name, 120),
      url: /^https:\/\/www\.ikea\.com\//.test(url) ? url : '', retrieved: str(f.catalog.retrieved, 10) };
  }
  return {
    model: f.model,
    depthCm: _wfNum(f.depthCm, 1, 400) || def.d,
    colorHex: /^#[0-9a-fA-F]{6}$/.test(f.colorHex || '') ? f.colorHex.toLowerCase() : def.color,
    params: { ...def.params, ...params },
    catalog,
  };
};

/** Furniture object for a model with its defaults. */
WandFurniture.defaults = function (model) {
  return WandFurniture.sanitize({ model });
};

/**
 * A furniture zone standing on the floor, centred on the wall.
 * @param {object} spec { model, label?, widthCm?, heightCm?, depthCm?, colorHex?, params?, catalog? }
 */
WandFurniture.createZone = function (spec, wall) {
  const def = WandFurniture.MODELS[spec.model];
  if (!def) return null;
  const width = Math.min(spec.widthCm || def.w, wall.width);
  const height = Math.min(spec.heightCm || def.h, wall.height);
  const z = WandZones.create('furniture', wall, {
    label: (spec.label || def.label).slice(0, 60),
    width, height,
    x: (wall.width - width) / 2,
    y: wall.height - height,
  });
  z.furniture = WandFurniture.sanitize({ model: spec.model, depthCm: spec.depthCm, colorHex: spec.colorHex,
    params: spec.params, catalog: spec.catalog });
  return z;
};
