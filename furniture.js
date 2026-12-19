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

/** Mix a colour with white (t > 0) or black (t < 0). */
function _wfTone(hex, t) {
  const to = t > 0 ? 255 : 0, k = Math.abs(t);
  return '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - k) + to * k).toString(16).padStart(2, '0')).join('');
}

/**
 * Furniture, window or door seen from the front, filling the box x, y, w, h
 * (any unit). Uses the numbers of the 3D model (wall3d.js `_buildFurniture`):
 * seats, doors, drawers, shelves, legs. Looks only: the zone is the measure.
 */
WandFurniture.frontSvg = function (z, x, y, w, h) {
  const W = z.width, H = z.height, kx = w / W, ky = h / H;                       // inside: cm, y down
  const n = v => String(+(+v).toFixed(2));
  const box = (a, b, c, d, fill, r = 0, extra = '') => (c > 0 && d > 0)
    ? `<rect x="${n(x + a * kx)}" y="${n(y + b * ky)}" width="${n(c * kx)}" height="${n(d * ky)}"${r ? ` rx="${n(Math.min(r, c / 2, d / 2) * kx)}"` : ''} fill="${fill}"${extra}/>` : '';
  const dot = (a, b, r, fill) => `<circle cx="${n(x + a * kx)}" cy="${n(y + b * ky)}" r="${n(r * kx)}" fill="${fill}"/>`;
  const many = (count, draw) => Array.from({ length: count }, (_, i) => draw(i)).join('');

  if (z.kind === 'window') {
    const f = Math.min(6, W / 8, H / 8), glass = '#d5e4ef';
    return box(0, 0, W, H, '#fff', 0.6, ` stroke="#b9b4aa" stroke-width="${n(0.8 * kx)}"`) + box(f, f, W - 2 * f, H - 2 * f, glass)
      + `<path d="M${n(x + (W * 0.6) * kx)} ${n(y + f * ky)}h${n(W * 0.14 * kx)}L${n(x + W * 0.36 * kx)} ${n(y + (H - f) * ky)}h${n(-W * 0.14 * kx)}z" fill="#fff" opacity="0.45"/>`
      + box(W / 2 - f * 0.35, f, f * 0.7, H - 2 * f, '#fff') + box(0, H - f * 0.6, W, f * 0.6, '#ece8e0', 0.5);
  }
  if (z.kind === 'door') {
    const f = Math.min(7, W / 8), pw = W - 2 * f, pane = '#e6dfd2', inset = pw * 0.15;
    return box(0, 0, W, H, '#fbfaf7', 0.6, ` stroke="#b9b4aa" stroke-width="${n(0.8 * kx)}"`) + box(f, f, pw, H - f, '#efe9de')
      + box(f + inset, f + inset, pw - 2 * inset, H * 0.42, pane, 1) + box(f + inset, f + inset * 1.8 + H * 0.42, pw - 2 * inset, H * 0.58 - f - inset * 2.8, pane, 1)
      + box(W - f - inset * 0.8, H - Math.min(105, H * 0.5), inset * 0.62, 2.4, '#8b8578', 1.2);
  }

  const model = (z.furniture && z.furniture.model) || 'plain', def = WandFurniture.MODELS[model] || { color: '#b08a63', params: {} };
  const P = { ...def.params, ...((z.furniture && z.furniture.params) || {}) };
  const own = z.furniture && z.furniture.colorHex, c = /^#[0-9a-fA-F]{6}$/.test(own || '') ? own : def.color;
  // Very dark pieces get lighter lines, all others darker ones.
  const dark = [1, 3, 5].reduce((s, i) => s + parseInt(c.slice(i, i + 2), 16), 0) < 210;
  const shade = t => _wfTone(c, dark ? t * 0.9 : -t), lift = _wfTone(c, dark ? 0.1 : 0.16), line = shade(0.3), wood = '#3a2e25';

  if (model === 'sofa' || model === 'sessel') {
    const sh = Math.min(P.seatHeightCm || 43, H * 0.7), leg = Math.min(8, sh * 0.25);
    const arm = Math.min(model === 'sofa' ? 18 : 14, W * 0.18), armTop = H - Math.min(H, sh + 18), inner = W - 2 * arm;
    const seats = Math.max(1, model === 'sofa' ? (P.seats || 3) : 1), sw = inner / seats, seat = H - sh;
    return box(5, H - leg - 1, 4, leg + 1, wood) + box(W - 9, H - leg - 1, 4, leg + 1, wood)
      + box(arm - 4, 0, inner + 8, H - leg - 3, shade(0.1), 7)
      + many(seats, i => box(arm + sw * i + 0.7, 2.2, sw - 1.4, seat + 4, lift, 6) + box(arm + sw * i + 0.7, seat - 3.5, sw - 1.4, 5, shade(0.16)))
      + box(arm - 1, seat + 11, inner + 2, sh - leg - 11, shade(0.07))
      + many(seats, i => box(arm + sw * i + 0.4, seat, sw - 0.8, 13, c, 4) + box(arm + sw * i + 3, seat + 1.6, sw - 6, 1.3, lift, 0.6))
      + box(arm, seat + 12.6, inner, 1.6, shade(0.2))
      + [0, W - arm].map(a => box(a, armTop, arm, H - leg - armTop, c, 6) + box(a + 2.6, armTop + 2, arm - 5.2, 1.4, lift, 0.7)).join('')
      + box(arm - 0.4, armTop + 6, 0.8, H - leg - armTop - 8, shade(0.24)) + box(W - arm - 0.4, armTop + 6, 0.8, H - leg - armTop - 8, shade(0.24));
  }
  if (/tisch$/.test(model)) {
    const top = Math.min(4, H * 0.08);
    if (P.round) return box(W / 2 - 3.5, top, 7, H - top - 2, shade(0.12)) + box(W * 0.28, H - 2.6, W * 0.44, 2.6, shade(0.12), 1.2) + box(0, 0, W, top, c, 1.4);
    return box(8, top, W - 16, 6, shade(0.16)) + box(3, top, 4.6, H - top, c) + box(W - 7.6, top, 4.6, H - top, c)
      + box(7.6, top, 0.7, H - top, shade(0.2)) + box(W - 8.3, top, 0.7, H - top, shade(0.2)) + box(0, 0, W, top, lift, 0.8) + box(0, top, W, 0.9, line);
  }
  if (model === 'stuhl') {
    const sh = Math.min(P.seatHeightCm || 45, H * 0.7), seat = H - sh;
    return box(3, 4, 3, H - 4, shade(0.12)) + box(W - 6, 4, 3, H - 4, shade(0.12)) + box(1.5, 0, W - 3, Math.max(8, seat * 0.5), c, 4)
      + box(0.6, seat + 3, 3.4, sh - 3, c) + box(W - 4, seat + 3, 3.4, sh - 3, c) + box(0, seat, W, 4, lift, 1.6) + box(1, seat + 4, W - 2, 0.9, line);
  }
  if (model === 'bett') {
    // From the foot end: headboard, two pillows, the blanket over the mattress, the frame.
    const hb = Math.min(P.headboardHeightCm || H, H), frame = Math.min(30, hb * 0.35), top = H - frame - 24, pw = W * 0.36;
    return box(6, H - 5, 5, 5, wood) + box(W - 11, H - 5, 5, 5, wood) + box(0, H - hb, W, hb - 4, c, 3) + box(3, H - hb + 2.4, W - 6, 1.2, lift, 0.6)
      + [0.27, 0.73].map(t => box(W * t - pw / 2, top - 11, pw, 17, '#fff', 6, ` stroke="#dcd7cc" stroke-width="${n(0.6 * kx)}"`)).join('')
      + box(1.5, top, W - 3, 24, '#f7f5f0', 5) + box(1.5, top + 9, W - 3, 16, '#e3ded3', 3) + box(1.5, top + 9, W - 3, 1, '#cfc8ba')
      + box(0, H - 4 - frame, W, frame, shade(0.08), 1.5) + box(0, H - 4 - frame, W, 1, line);
  }
  if (model === 'regal') {
    const t = 2, cols = Math.max(1, P.cols || 1), rows = Math.max(1, P.rows || 5), cw = (W - t) / cols, rh = (H - t) / rows;
    return box(0, 0, W, H, shade(0.16)) + many(rows, r => box(t, t + rh * r, W - 2 * t, 2.6, shade(0.26)))      // shadow under each board
      + many(cols + 1, i => box(cw * i, 0, t, H, c)) + many(rows + 1, r => box(0, rh * r, W, t, lift));
  }
  // Sideboard, chest of drawers, TV bench, plain furniture: a body with a top, on legs or a plinth.
  const onFloor = !z.furniture, leg = Math.min(P.legHeightCm ?? (onFloor ? Math.min(12, H * 0.18) : model === 'sideboard' ? 10 : 0), H * 0.5);
  const drawers = model === 'kommode' ? Math.max(1, P.drawers || 4) : 1;
  const cols = model === 'kommode' ? (drawers > 4 && W >= 120 ? 2 : 1) : Math.max(1, P.doors || Math.round(W / (model === 'tv-bank' ? 60 : 55)));
  const rows = Math.max(1, Math.round(drawers / cols)), t = 2.2, bh = H - leg - t - (leg > 0.5 ? 0 : 1.6), cw = W / cols, rh = bh / rows;
  return (leg > 0.5 ? box(5, H - leg - 1, 3.2, leg + 1, wood) + box(W - 8.2, H - leg - 1, 3.2, leg + 1, wood) : box(1.5, H - 2, W - 3, 2, wood))
    + box(0, t, W, bh, c) + many(cols - 1, i => box(cw * (i + 1) - 0.4, t, 0.8, bh, line)) + many(rows - 1, r => box(0, t + rh * (r + 1) - 0.4, W, 0.8, line))
    + (model === 'kommode' ? many(cols * rows, i => { const l = Math.min(14, cw * 0.3); return box(cw * (i % cols + 0.5) - l / 2, t + rh * (Math.floor(i / cols) + 0.28), l, 1.3, shade(0.5), 0.6); }) : '')
    + (model === 'sideboard' ? many(cols, i => dot(cw * (i + 0.5) + (cols > 1 ? (i < cols / 2 ? 1 : -1) * cw * 0.36 : 0), t + bh / 2, 1.2, shade(0.5))) : '')
    + box(0, 0, W, t, lift, 0.5) + box(0, t, W, 0.9, line);
};
