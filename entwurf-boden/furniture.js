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
//               seats, seatHeightCm, cols, rows, round, headboardHeightCm,
//               boards, boardCm, screws, screwEndCm, screwDownCm) and `design`, the model's style (DESIGNS)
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
  // These hang on the wall: `hang` says where the middle or the lower edge goes (cm above the floor).
  tv:            { label: 'Fernseher',     w: 123.5, d: 8, h: 71, color: '#1b1b1e', params: {}, hang: { middle: 105 } },
  wandregal:     { label: 'Wandregal',     w: 110, d: 26, h: 5,   color: '#f1efea', params: { boards: 1, boardCm: 5 }, hang: { bottom: 150 } },
  // Pictures stand on this one (ledge.js): the zone's top edge is where they stand.
  bilderleiste:  { label: 'Bilderleiste',  w: 115, d: 12, h: 5,   color: '#f1efea', params: {}, hang: { bottom: 120 } },
  bett:          { label: 'Bett',          w: 160, d: 210, h: 100, color: '#f1efea', params: { headboardHeightCm: 100 } },
  // At the wall in many homes (owner, 21.12.2026). `free`: stands in front, blocks no picture.
  // `lanes`: where pipes or a cable may run behind it, like at a socket (a hint, not a measure).
  spiegel:       { label: 'Spiegel',       w: 60,  d: 3,  h: 80,  color: '#c9d2d6', params: { round: false }, hang: { middle: 150 } },
  lavabo:        { label: 'Lavabo',        w: 60,  d: 45, h: 30,  color: '#f4f4f2', params: {}, hang: { bottom: 82 }, lanes: 'pipes' },
  heizkoerper:   { label: 'Heizkörper',    w: 100, d: 10, h: 60,  color: '#f4f4f2', params: {}, hang: { bottom: 12 }, lanes: 'pipes' },
  cheminee:      { label: 'Cheminée',      w: 120, d: 45, h: 110, color: '#d6d0c6', params: {}, lanes: 'flue' },      // not a cable: the flue above it (zones.js flueLane)
  pflanze:       { label: 'Pflanze',       w: 50,  d: 50, h: 120, color: '#5f7f4e', params: {}, free: true },
  stehlampe:     { label: 'Stehlampe',     w: 40,  d: 40, h: 160, color: '#2b2b2e', params: {}, free: true },
  wandlampe:     { label: 'Wandlampe',     w: 18,  d: 16, h: 24,  color: '#2b2b2e', params: {}, hang: { middle: 175 }, lanes: 'cable' },
  garderobe:     { label: 'Garderobe',     w: 80,  d: 8,  h: 12,  color: '#b08a63', params: {}, hang: { bottom: 170 } },
};
WandFurniture.MODEL_IDS = Object.keys(WandFurniture.MODELS);

const _WF_PARAM_LIMITS = {
  doors: [0, 8], drawers: [0, 12], legHeightCm: [0, 60], seats: [1, 6], seatHeightCm: [15, 80],
  cols: [1, 8], rows: [1, 12], headboardHeightCm: [20, 220], boards: [1, 6], boardCm: [0.5, 12],
  screws: [1, 50], screwEndCm: [0, 200], screwDownCm: [0, 60],      // of a picture ledge (ledge.js); absent = not entered; as many as the user wants, 50 only stops typing errors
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
  // Holes of a picture ledge at uneven distances (cm from its left end; null = not entered yet), one per screw.
  if (Array.isArray(src.screwAt) && params.screws) params.screwAt = Array.from({ length: params.screws }, (_, i) => _wfNum(src.screwAt[i], 0, 1000));
  if ((WandFurniture.DESIGNS[f.model] || []).slice(1).some(([id]) => id === src.design)) params.design = src.design;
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

/** Styles of a form; the first is the default and is not stored. Sizes never depend on the style. */
WandFurniture.DESIGNS = {
  sofa:      [['klassisch', 'Klassisch'], ['leicht', 'Schmale Lehnen'], ['lounge', 'Lounge, bodennah']],
  sessel:    [['klassisch', 'Klassisch'], ['leicht', 'Schmale Lehnen'], ['lounge', 'Lounge, bodennah']],
  sideboard: [['glatt', 'Glatte Türen'], ['lamellen', 'Lamellen'], ['offen', 'Offenes Fach']],
  'tv-bank': [['glatt', 'Glatte Türen'], ['lamellen', 'Lamellen'], ['offen', 'Offenes Fach']],
  kommode:   [['griff', 'Griffleisten'], ['knopf', 'Knöpfe'], ['grifflos', 'Grifflos']],
  regal:     [['kasten', 'Mit Rückwand'], ['offen', 'Offen']],
  wandregal: [['gerade', 'Bretter gleich breit'], ['versetzt', 'Bretter versetzt']],
};

/** What a form lets you set besides its outer size and colour: [param, label]. */
WandFurniture.OPTIONS = {
  sofa: [['seats', 'Sitze'], ['seatHeightCm', 'Sitzhöhe']], sessel: [['seatHeightCm', 'Sitzhöhe']], stuhl: [['seatHeightCm', 'Sitzhöhe']],
  sideboard: [['doors', 'Türen'], ['legHeightCm', 'Beinhöhe']], 'tv-bank': [['doors', 'Türen'], ['legHeightCm', 'Beinhöhe']],
  kommode: [['drawers', 'Schubladen'], ['legHeightCm', 'Beinhöhe']], regal: [['cols', 'Spalten'], ['rows', 'Fächer']],
  bett: [['headboardHeightCm', 'Kopfteil']],
  bilderleiste: [['screws', 'Schrauben'], ['screwEndCm', 'Loch ab Ende'], ['screwDownCm', 'Loch von oben']],
};

/**
 * Windows and doors: the same idea, saved in `zone.look` (schema 15) as
 * {design, sashes, hinge (doors), glass, colorHex}; null = the default. Looks only.
 */
WandFurniture.OPENINGS = {
  window: { designs: [['glatt', 'Ohne Sprossen'], ['sprossen', 'Mit Sprossen'], ['oberlicht', 'Mit Oberlicht'], ['bogen', 'Rundbogen']], sashes: [2, 4], color: '#ffffff' },
  door:   { designs: [['kassette', 'Mit Füllungen'], ['glatt', 'Glatt'], ['glas', 'Mit Glas'], ['balkon', 'Balkontür'], ['schiebe', 'Schiebetür']], sashes: [1, 2], color: '#efe9de' },
};

/** Fewest and most sashes: a sliding door needs at least two. */
WandFurniture.sashRange = (kind, design) => design === 'schiebe' ? [2, 4] : [1, WandFurniture.OPENINGS[kind].sashes[1]];

/** Is there glass in it? (Then clear or frosted can be chosen.) */
WandFurniture.hasGlass = (kind, design) => kind === 'window' || ['glas', 'balkon', 'schiebe'].includes(design);

/** Height of the arch of a round-topped window (cm). */
WandFurniture.archOf = (w, h) => Math.min(w / 2, h * 0.45);

/** Clean a look (load / import / panel). Nothing usable → null. */
WandFurniture.sanitizeLook = function (kind, look) {
  const o = WandFurniture.OPENINGS[kind];
  if (!o || !look || typeof look !== 'object') return null;
  const n = Number(look.sashes), design = o.designs.some(([id]) => id === look.design) ? look.design : o.designs[0][0];
  const [min, max] = WandFurniture.sashRange(kind, design);
  return {
    design,
    sashes: look.sashes != null && Number.isInteger(n) && n >= min && n <= max ? n : Math.max(min, o.sashes[0]),
    ...(kind === 'door' ? { hinge: look.hinge === 'right' ? 'right' : 'left' } : {}),
    glass: look.glass === 'matt' ? 'matt' : 'klar',
    colorHex: /^#[0-9a-fA-F]{6}$/.test(look.colorHex || '') ? look.colorHex.toLowerCase() : o.color,
  };
};

/** The look of a window or door with its defaults filled in; null for other zones. */
WandFurniture.openingOf = z => WandFurniture.OPENINGS[z.kind] ? WandFurniture.sanitizeLook(z.kind, z.look || {}) : null;

/** Glazing bars of one pane (cm): how many upright and level ones look right. */
WandFurniture.barsOf = (w, h) => ({ v: Math.max(0, Math.min(4, Math.round(w / 45) - (w < 60 ? 1 : 0))) || (w > 30 ? 1 : 0), h: Math.max(1, Math.min(6, Math.round(h / 45) - 1)) });

/** Smallest and largest value of a param. */
WandFurniture.limits = p => _WF_PARAM_LIMITS[p] || null;

/** Proportions of a sofa or armchair (cm), shared by plan and 3D. */
WandFurniture.sofaShape = function (model, P, w, h) {
  const sofa = model === 'sofa', sh = Math.min((P && P.seatHeightCm) || 43, h * 0.7), d = P && P.design;
  if (d === 'leicht') return { sh, leg: Math.min(15, sh * 0.36), arm: Math.min(8, w * 0.1), armUp: 12, r: 3, legW: 2.4 };
  if (d === 'lounge') return { sh, leg: 0, arm: Math.min(sofa ? 28 : 20, w * 0.22), armUp: 8, r: 11, legW: 0 };
  return { sh, leg: Math.min(8, sh * 0.25), arm: Math.min(sofa ? 18 : 14, w * 0.18), armUp: 18, r: 6, legW: 4 };
};

/** Left edge and width of board i in a wall shelf of width w. */
WandFurniture.boardSpan = function (P, i, w) {
  return P && P.design === 'versetzt' && (P.boards || 1) > 1 ? { x: i % 2 ? w * 0.32 : 0, w: w * 0.68 } : { x: 0, w };
};

/** What of a thing fixed to the wall really lies on it (cm on the wall): the boards of a wall shelf, not the open wall between
 *  them; a round mirror as the ellipse in its box (`round`); anything else its whole box. */
WandFurniture.bodyOf = function (z) {
  const P = (z.furniture && z.furniture.params) || {}, model = z.furniture && z.furniture.model, all = { x: z.x, y: z.y, width: z.width, height: z.height };
  if (model === 'spiegel' && P.round) return [{ ...all, round: true }];
  if (model !== 'wandregal') return [all];
  const b = WandFurniture.boardsOf(P, z.height);
  return Array.from({ length: b.n }, (_, i) => { const s = WandFurniture.boardSpan(P, b.n - 1 - i, z.width); return { x: z.x + s.x, y: z.y + b.step * i, width: s.w, height: b.t }; });      // counted from below, as they are drawn
};

/** The open compartment of a sideboard (column), or -1. */
WandFurniture.openColumn = (P, cols) => P && P.design === 'offen' ? Math.floor(cols / 2) : -1;

/** Woods and fabrics to choose from. Own choice of common tones, no maker's colour card. */
WandFurniture.COLOURS = [
  { hex: '#dcc7a1', label: 'Esche hell', kind: 'wood' }, { hex: '#c8a878', label: 'Eiche', kind: 'wood' },
  { hex: '#9c6f48', label: 'Teak', kind: 'wood' },       { hex: '#6b4731', label: 'Nussbaum', kind: 'wood' },
  { hex: '#f1efea', label: 'Weiss', kind: 'wood' },      { hex: '#2b2b2e', label: 'Schwarz', kind: 'wood' },
  { hex: '#e4dccb', label: 'Creme', kind: 'fabric' },    { hex: '#c9b797', label: 'Sand', kind: 'fabric' },
  { hex: '#9a9488', label: 'Steingrau', kind: 'fabric' }, { hex: '#55585d', label: 'Anthrazit', kind: 'fabric' },
  { hex: '#6c6f4c', label: 'Olive', kind: 'fabric' },    { hex: '#a9583a', label: 'Rost', kind: 'fabric' },
  { hex: '#35465c', label: 'Nachtblau', kind: 'fabric' },
  { hex: '#ffffff', label: 'Weiss', kind: 'frame' },     { hex: '#efe9de', label: 'Creme', kind: 'frame' },
  { hex: '#8b8f93', label: 'Grau', kind: 'frame' },      { hex: '#3c4045', label: 'Anthrazit', kind: 'frame' },
  { hex: '#c8a878', label: 'Eiche', kind: 'frame' },     { hex: '#6b4731', label: 'Nussbaum', kind: 'frame' },
];

/** The colours that suit a form: fabric for upholstery, wood for the rest, both for a bed, none for a TV; own ones for 'window' and 'door'. */
WandFurniture.coloursFor = function (model) {
  if (WandFurniture.OPENINGS[model]) return WandFurniture.COLOURS.filter(c => c.kind === 'frame');
  if (!WandFurniture.MODELS[model] || model === 'tv') return [];
  const kinds = model === 'bett' ? ['wood', 'fabric'] : ['sofa', 'sessel'].includes(model) ? ['fabric'] : ['wood'];
  return WandFurniture.COLOURS.filter(c => kinds.includes(c.kind));
};

WandFurniture.TV_INCHES = [43, 50, 55, 65, 75];

/** Outer size of a 16:9 TV (cm, to 0.5): the picture plus a thin edge. Real sets differ by about 1 cm. */
WandFurniture.tvSize = function (inch) {
  const cm = inch * 2.54 / Math.hypot(16, 9), half = v => Math.round(v * 2) / 2;
  return { widthCm: half(cm * 16 + 1.5), heightCm: half(cm * 9 + 2.5) };
};

/** The usual screen size a TV zone has, or null when its size was changed freely. */
WandFurniture.tvInch = function (z) {
  return WandFurniture.TV_INCHES.find(i => {
    const s = WandFurniture.tvSize(i);
    return Math.abs(s.widthCm - z.width) < 0.3 && Math.abs(s.heightCm - z.height) < 0.3;
  }) || null;
};

/** Thickness of one board and the distance from board to board (cm) in a wall shelf of height h. */
WandFurniture.boardsOf = function (params, h) {
  const n = Math.max(1, (params && params.boards) || 1);
  const t = n === 1 ? h : Math.min((params && params.boardCm) || 5, h / n);
  return { n, t, step: n === 1 ? 0 : (h - t) / (n - 1) };
};

/** Where a piece that hangs goes: the usual height, higher when furniture is in the way below. */
function _wfHang(model, def, width, height, wall) {
  const zones = (wall.zones || []).filter(z => z.kind === 'furniture');
  const below = model !== 'tv' ? null : zones.filter(z => z.furniture && ['tv-bank', 'sideboard', 'kommode'].includes(z.furniture.model)).sort((a, b) => b.width - a.width)[0];
  const x = Math.max(0, Math.min(wall.width - width, (below ? below.x + below.width / 2 : wall.width / 2) - width / 2));
  const usual = def.hang.bottom != null ? def.hang.bottom : def.hang.middle - height / 2;
  const tops = zones.filter(z => z.x < x + width && z.x + z.width > x).map(z => wall.height - z.y + 15);
  const free = Math.max(usual, ...tops);
  const bottom = free + height <= wall.height ? free : usual;
  return { x, y: Math.max(0, Math.min(wall.height - height, wall.height - bottom - height)) };
}

/**
 * A furniture zone standing on the floor, centred on the wall; a TV or wall
 * shelf hangs at its usual height instead, the TV over a TV bench if there is one.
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
    ...(def.hang ? _wfHang(spec.model, def, width, height, wall)
                 : { x: (wall.width - width) / 2, y: wall.height - height }),
  });
  z.furniture = WandFurniture.sanitize({ model: spec.model, depthCm: spec.depthCm, colorHex: spec.colorHex,
    params: spec.params, catalog: spec.catalog });
  if (def.free) z.clearanceCm = 0;
  if (def.lanes) z.cables = 'vertical';
  return z;
};

/** Mix a colour with white (t > 0) or black (t < 0). */
function _wfTone(hex, t) {
  const to = t > 0 ? 255 : 0, k = Math.abs(t);
  return '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - k) + to * k).toString(16).padStart(2, '0')).join('');
}

/**
 * Furniture, window, door, outlet or switch seen from the front, filling the box x, y, w, h
 * (any unit). Uses the numbers of the 3D model (wall3d.js `_buildFurniture`):
 * seats, doors, drawers, shelves, legs. Looks only: the zone is the measure.
 */
WandFurniture.frontSvg = function (z, x, y, w, h) {
  const body = _wfFront(z, x, y, w, h);
  if (z.kind === 'window' || z.kind === 'door') return body;                     // they bring their own line
  const own = z.furniture && z.furniture.colorHex, model = z.furniture && WandFurniture.MODELS[z.furniture.model];
  const c = /^#[0-9a-fA-F]{6}$/.test(own || '') ? own : model ? model.color : '#b08a63';
  if ([1, 3, 5].reduce((s, i) => s + parseInt(c.slice(i, i + 2), 16), 0) < 640) return body;
  // White on a light wall: the same shapes with a grey line BEHIND the piece, so only its outer edge shows.
  return `<g class="furniture-outline" stroke="#b9b4aa" stroke-width="${+(1.2 * w / z.width).toFixed(2)}">${body}</g>` + body;
};

/**
 * Only its shapes, without a colour of their own: they take fill and stroke of the group around them (the glow, home-glow.js).
 * '' for an open shelf: its boards fill the box all around, and glowing one by one they would tint the wall in every compartment.
 */
WandFurniture.shapeSvg = (z, x, y, w, h) => z.furniture && z.furniture.model === 'regal' && (z.furniture.params || {}).design === 'offen' ? '' : _wfFront(z, x, y, w, h).replace(/ (?:fill|stroke|stroke-width|opacity)="[^"]*"/g, '');

function _wfFront(z, x, y, w, h) {
  const W = z.width, H = z.height, kx = w / W, ky = h / H;                       // inside: cm, y down
  const n = v => String(+(+v).toFixed(2));
  const box = (a, b, c, d, fill, r = 0, extra = '') => (c > 0 && d > 0)
    ? `<rect x="${n(x + a * kx)}" y="${n(y + b * ky)}" width="${n(c * kx)}" height="${n(d * ky)}"${r ? ` rx="${n(Math.min(r, c / 2, d / 2) * kx)}"` : ''} fill="${fill}"${extra}/>` : '';
  const dot = (a, b, r, fill) => `<circle cx="${n(x + a * kx)}" cy="${n(y + b * ky)}" r="${n(r * kx)}" fill="${fill}"/>`;
  const many = (count, draw) => Array.from({ length: count }, (_, i) => draw(i)).join('');

  const look = WandFurniture.openingOf(z);
  if (look) {
    // Frame, then one pane or leaf after the other. Glass and lines suit any frame colour.
    const col = look.colorHex, n1 = look.sashes, deep = [1, 3, 5].reduce((s, i) => s + parseInt(col.slice(i, i + 2), 16), 0) < 300;
    const line = deep ? _wfTone(col, 0.25) : '#b9b4aa', edge = ` stroke="${line}" stroke-width="${n(0.8 * kx)}"`, glass = look.glass === 'matt' ? '#e9edec' : '#d5e4ef';
    const bars = (a, b, c, d) => { const q = WandFurniture.barsOf(c, d);
      return many(q.v, i => box(a + c * (i + 1) / (q.v + 1) - 0.9, b, 1.8, d, col)) + many(q.h, i => box(a, b + d * (i + 1) / (q.h + 1) - 0.9, c, 1.8, col)); };
    if (z.kind === 'window') {
      const f = Math.min(6, W / 8, H / 8), m = f * 0.7, pw = (W - 2 * f - (n1 - 1) * m) / n1;
      if (look.design === 'bogen') {
        const arch = (i, fill, extra = '') => { const w2 = W - 2 * i, r = WandFurniture.archOf(W, H) - i;
          return `<path d="M${n(x + i * kx)} ${n(y + (H - i) * ky)}V${n(y + (r + i) * ky)}A${n(w2 / 2 * kx)} ${n(r * ky)} 0 0 1 ${n(x + (W - i) * kx)} ${n(y + (r + i) * ky)}V${n(y + (H - i) * ky)}z" fill="${fill}"${extra}/>`; };
        const r = WandFurniture.archOf(W, H), top = a => r - r * Math.sqrt(Math.max(0, 1 - ((a - W / 2) / (W / 2)) ** 2)) + f * 0.5;
        return arch(0, col, edge) + arch(f, glass) + many(n1 - 1, i => { const a = f + pw + (pw + m) * i, t = Math.max(top(a), top(a + m)); return box(a, t, m, H - f - t, col); })
          + box(f, r, W - 2 * f, m * 0.8, col) + box(0, H - f * 0.6, W, f * 0.6, deep ? _wfTone(col, 0.12) : _wfTone(col, -0.07), 0.5);
      }
      const over = look.design === 'oberlicht' ? f + (H - 2 * f) * 0.27 : f;                       // the sashes start below the top light
      return box(0, 0, W, H, col, 0.6, edge) + box(f, f, W - 2 * f, H - 2 * f, glass)
        + `<path d="M${n(x + (W * 0.6) * kx)} ${n(y + f * ky)}h${n(W * 0.14 * kx)}L${n(x + W * 0.36 * kx)} ${n(y + (H - f) * ky)}h${n(-W * 0.14 * kx)}z" fill="#fff" opacity="0.45"/>`
        + (look.design === 'sprossen' ? many(n1, i => bars(f + (pw + m) * i, f, pw, H - 2 * f)) : '')
        + many(n1 - 1, i => box(f + pw + (pw + m) * i, over, m, H - f - over, col)) + (over > f ? box(f, over - m / 2, W - 2 * f, m, col) : '') + box(0, H - f * 0.6, W, f * 0.6, deep ? _wfTone(col, 0.12) : _wfTone(col, -0.07), 0.5);
    }
    const f = Math.min(7, W / 8), pw = (W - 2 * f) / n1, inset = pw * 0.15, pane = deep ? _wfTone(col, 0.1) : _wfTone(col, -0.04), white = look.colorHex === '#efe9de';
    if (look.design === 'schiebe') {
      // Slim frames (75 mm on the widest systems), every second leaf in front, one bar handle.
      const e = Math.min(7.5, pw * 0.14);
      return box(0, 0, W, H, _wfTone(col, deep ? 0.14 : -0.05), 0.4, edge) + many(n1, i => { const a = f + pw * i, wide = i % 2 ? 0 : Math.min(e, pw * 0.1) * (i < n1 - 1 ? 1 : 0);
        return box(a, f, pw + wide, H - f - 1.5, col, 0, ` stroke="${line}" stroke-width="${n(0.4 * kx)}"`) + box(a + e, f + e, pw + wide - 2 * e, H - f - 1.5 - 2 * e, glass); })
        + box(f + e * 0.35, H - Math.min(125, H * 0.6), 1.8, Math.min(40, H * 0.2), deep ? '#c9c6bf' : '#8b8578', 0.9);
    }
    return box(0, 0, W, H, white ? '#fbfaf7' : _wfTone(col, deep ? 0.14 : -0.03), 0.6, edge) + many(n1, i => {
      const a = f + pw * i, right = n1 === 2 ? i === 1 : look.hinge === 'right';             // right: hinges on the right, handle on the left
      const hx = right ? a + inset * 0.18 : a + pw - inset * 0.8;
      return box(a, f, pw, H - f, col) + (i ? box(a - 0.3, f, 0.6, H - f, line) : '')
        + (look.design === 'kassette' ? box(a + inset, f + inset, pw - 2 * inset, H * 0.42, pane, 1) + box(a + inset, f + inset * 1.8 + H * 0.42, pw - 2 * inset, H * 0.58 - f - inset * 2.8, pane, 1) : '')
        + (look.design === 'balkon' ? box(a + inset * 0.7, f + inset * 0.7, pw - inset * 1.4, (H - f) * 0.7, glass, 0.4, ` stroke="${line}" stroke-width="${n(0.5 * kx)}"`) + box(a + inset * 0.7, f + inset * 1.4 + (H - f) * 0.7, pw - inset * 1.4, (H - f) * 0.3 - inset * 2.1, pane, 0.6) : '')
        + (look.design === 'glas' ? box(a + inset, f + inset, pw - 2 * inset, H - f - inset * 2.6, glass, 0.6, ` stroke="${line}" stroke-width="${n(0.5 * kx)}"`) : '')
        + box(hx, H - Math.min(105, H * 0.5), inset * 0.62, 2.4, deep ? '#c9c6bf' : '#8b8578', 1.2);
    });
  }

  if (z.kind === 'outlet' || z.kind === 'switch') {
    // A plate in its box: as many outlets or rockers side by side as fit.
    const r = Math.min(W, H), across = Math.max(1, Math.round(W / r)), part = W / across;
    return box(0, 0, W, H, '#fff', r * 0.12, ` stroke="#b9b4aa" stroke-width="${n(0.35 * kx)}"`) + many(across, i => {
      const mx = part * (i + 0.5), my = H / 2;
      return z.kind === 'outlet'
        ? dot(mx, my, r * 0.33, '#e6e2d9') + dot(mx - r * 0.13, my, r * 0.05, '#6d675c') + dot(mx + r * 0.13, my, r * 0.05, '#6d675c')
        : box(mx - part / 2 + r * 0.13, r * 0.13, part - r * 0.26, H - r * 0.26, '#f1eee7', r * 0.05, ` stroke="#d3cdc1" stroke-width="${n(0.25 * kx)}"`) + box(mx - part / 2 + r * 0.13, my - 0.12, part - r * 0.26, 0.24, '#d3cdc1');
    });
  }

  const model = (z.furniture && z.furniture.model) || 'plain', def = WandFurniture.MODELS[model] || { color: '#b08a63', params: {} };
  const P = { ...def.params, ...((z.furniture && z.furniture.params) || {}) };
  const own = z.furniture && z.furniture.colorHex, c = /^#[0-9a-fA-F]{6}$/.test(own || '') ? own : def.color;
  // Very dark pieces get lighter lines, all others darker ones.
  const dark = [1, 3, 5].reduce((s, i) => s + parseInt(c.slice(i, i + 2), 16), 0) < 210;
  const shade = t => _wfTone(c, dark ? t * 0.9 : -t), lift = _wfTone(c, dark ? 0.1 : 0.16), line = shade(0.3), wood = '#3a2e25';

  if (model === 'sofa' || model === 'sessel') {
    const { sh, leg, arm, armUp, r, legW } = WandFurniture.sofaShape(model, P, W, H), armTop = H - Math.min(H, sh + armUp), inner = W - 2 * arm;
    const seats = Math.max(1, model === 'sofa' ? (P.seats || 3) : 1), sw = inner / seats, seat = H - sh;
    return box(5, H - leg - 1, legW, leg + 1, wood) + box(W - 5 - legW, H - leg - 1, legW, leg + 1, wood)
      + box(arm - 4, 0, inner + 8, H - leg - 3, shade(0.1), 7)
      + many(seats, i => box(arm + sw * i + 0.7, 2.2, sw - 1.4, seat + 4, lift, 6) + box(arm + sw * i + 0.7, seat - 3.5, sw - 1.4, 5, shade(0.16)))
      + box(arm - 1, seat + 11, inner + 2, sh - leg - 11, shade(0.07))
      + many(seats, i => box(arm + sw * i + 0.4, seat, sw - 0.8, 13, c, 4) + box(arm + sw * i + 3, seat + 1.6, sw - 6, 1.3, lift, 0.6))
      + box(arm, seat + 12.6, inner, 1.6, shade(0.2))
      + [0, W - arm].map(a => box(a, armTop, arm, H - leg - armTop, c, r) + box(a + 2.6, armTop + 2, arm - 5.2, 1.4, lift, 0.7)).join('')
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
  if (model === 'tv') {
    const e = Math.min(1, W / 20, H / 20), sw = W - 2 * e, sh = H - 2.2 * e;
    return box(0, 0, W, H, c, 1) + box(e, e, sw, sh, _wfTone(c, 0.1))
      + `<path d="M${n(x + (e + sw * 0.62) * kx)} ${n(y + e * ky)}h${n(sw * 0.2 * kx)}L${n(x + (e + sw * 0.5) * kx)} ${n(y + (e + sh) * ky)}h${n(-sw * 0.2 * kx)}z" fill="#fff" opacity="0.05"/>`;
  }
  if (model === 'wandregal') {
    const b = WandFurniture.boardsOf(P, H);
    return many(b.n, i => { const s = WandFurniture.boardSpan(P, b.n - 1 - i, W);
      return box(s.x, b.step * i, s.w, b.t, c, 0.3) + box(s.x, b.step * i, s.w, b.t * 0.2, lift, 0.3) + box(s.x, b.step * i + b.t * 0.8, s.w, b.t * 0.2, shade(0.16)); });
  }
  if (model === 'bilderleiste') return box(0, 0, W, H, c, 0.3) + box(0, 0, W, H * 0.26, lift, 0.3) + box(0, H * 0.26, W, 0.4, line) + box(0, H * 0.86, W, H * 0.14, shade(0.16));
  if (model === 'spiegel') {
    const f = Math.min(3, W / 10, H / 10), glass = '#dfe8ec';
    if (P.round) return `<ellipse cx="${n(x + W / 2 * kx)}" cy="${n(y + H / 2 * ky)}" rx="${n(W / 2 * kx)}" ry="${n(H / 2 * ky)}" fill="${c}"/><ellipse cx="${n(x + W / 2 * kx)}" cy="${n(y + H / 2 * ky)}" rx="${n((W / 2 - f) * kx)}" ry="${n((H / 2 - f) * ky)}" fill="${glass}"/>`;
    return box(0, 0, W, H, c, 1) + box(f, f, W - 2 * f, H - 2 * f, glass)
      + `<path d="M${n(x + W * 0.62 * kx)} ${n(y + f * ky)}h${n(W * 0.12 * kx)}L${n(x + W * 0.38 * kx)} ${n(y + (H - f) * ky)}h${n(-W * 0.12 * kx)}z" fill="#fff" opacity="0.5"/>`;
  }
  if (model === 'lavabo') {
    const b = H * 0.6;                                                                                  // the basin below, the tap above it
    return box(W / 2 - 2, 0, 4, H - b + 2, '#b9bcc2', 1) + box(W / 2 - 2, 0, W * 0.12, 3, '#b9bcc2', 1) + box(0, H - b, W, b, c, 4) + box(3, H - b, W - 6, 1.4, shade(0.12)) + box(W * 0.2, H - b * 0.75, W * 0.6, b * 0.45, shade(0.06), 3);
  }
  if (model === 'heizkoerper') {
    const fins = Math.max(4, Math.round(W / 6));
    return box(0, 0, W, H, c, 1.5) + many(fins, i => box(W / fins * (i + 0.5) - 0.5, 3, 1, H - 6, shade(0.12))) + box(W - 5, H - 4, 4, 4, shade(0.3), 1);
  }
  if (model === 'cheminee') {
    const t = Math.min(12, H * 0.12), side = Math.min(18, W * 0.18), open = H - t - 6;
    return box(0, 0, W, t, lift, 1) + box(4, t, W - 8, H - t, c) + box(side, t + 6, W - 2 * side, open, '#2a2522', 2) + box(side + 4, H - 10, W - 2 * side - 8, 5, '#6b4a33', 1);
  }
  if (model === 'pflanze') {
    const pot = Math.min(30, H * 0.3), pw = Math.min(W * 0.6, 34);
    return box(W / 2 - pw / 2, H - pot, pw, pot, '#b5764f', 2) + box(W / 2 - pw / 2 - 1, H - pot, pw + 2, 3, '#a0663f', 1)
      // Leaves: a box of the full width and height above the pot (the zone is the measure), as overlapping ellipses.
      + [[0.5, 0.5, 0.5, 0.5], [0.25, 0.62, 0.25, 0.3], [0.75, 0.62, 0.25, 0.3], [0.38, 0.3, 0.26, 0.3], [0.62, 0.32, 0.26, 0.3]].map(([a, b, rx, ry]) => `<ellipse cx="${n(x + W * a * kx)}" cy="${n(y + (H - pot) * b * ky)}" rx="${n(W * rx * kx)}" ry="${n((H - pot) * ry * ky)}" fill="${c}" opacity="0.92"/>`).join('');
  }
  if (model === 'stehlampe') {
    const shadeH = Math.min(34, H * 0.22);
    return box(W / 2 - 1, shadeH, 2, H - shadeH - 2, c) + box(W * 0.2, H - 2.5, W * 0.6, 2.5, c, 1)
      + `<path d="M${n(x + W * 0.16 * kx)} ${n(y)}h${n(W * 0.68 * kx)}l${n(W * 0.16 * kx)} ${n(shadeH * ky)}h${n(-W * kx)}z" fill="#efe6d6"/>`;      // the shade is the widest part
  }
  if (model === 'wandlampe') {
    return box(W / 2 - 3, H * 0.45, 6, H * 0.55, c, 1) + `<path d="M${n(x + W * 0.15 * kx)} ${n(y)}h${n(W * 0.7 * kx)}l${n(W * 0.15 * kx)} ${n(H * 0.55 * ky)}h${n(-W * kx)}z" fill="#efe6d6"/>`;
  }
  if (model === 'garderobe') {
    const hooks = Math.max(2, Math.round(W / 16));
    return box(0, 0, W, H * 0.6, c, 1) + many(hooks, i => box(W / hooks * (i + 0.5) - 1, H * 0.35, 2, H * 0.65, '#2b2b2e', 1));
  }
  if (model === 'regal') {
    const t = 2, cols = Math.max(1, P.cols || 1), rows = Math.max(1, P.rows || 5), cw = (W - t) / cols, rh = (H - t) / rows;
    return (P.design === 'offen' ? '' : box(0, 0, W, H, shade(0.16)) + many(rows, r => box(t, t + rh * r, W - 2 * t, 2.6, shade(0.26))))      // back, shadow under each board
      + many(cols + 1, i => box(cw * i, 0, t, H, c)) + many(rows + 1, r => box(0, rh * r, W, t, lift));
  }
  // Sideboard, chest of drawers, TV bench, plain furniture: a body with a top, on legs or a plinth.
  const onFloor = !z.furniture, leg = Math.min(P.legHeightCm ?? (onFloor ? Math.min(12, H * 0.18) : model === 'sideboard' ? 10 : 0), H * 0.5);
  const drawers = model === 'kommode' ? Math.max(1, P.drawers || 4) : 1;
  const cols = model === 'kommode' ? (drawers > 4 && W >= 120 ? 2 : 1) : Math.max(1, P.doors || Math.round(W / (model === 'tv-bank' ? 60 : 55)));
  const rows = Math.max(1, Math.round(drawers / cols)), t = 2.2, bh = H - leg - t - (leg > 0.5 ? 0 : 1.6), cw = W / cols, rh = bh / rows;
  const open = WandFurniture.openColumn(P, cols), slats = P.design === 'lamellen' ? Math.min(120, Math.round(W / 3.2)) : 0;
  return (leg > 0.5 ? box(5, H - leg - 1, 3.2, leg + 1, wood) + box(W - 8.2, H - leg - 1, 3.2, leg + 1, wood) : box(1.5, H - 2, W - 3, 2, wood))
    + box(0, t, W, bh, c) + many(cols - 1, i => box(cw * (i + 1) - 0.4, t, 0.8, bh, line)) + many(rows - 1, r => box(0, t + rh * (r + 1) - 0.4, W, 0.8, line))
    + (slats ? `<path d="${Array.from({ length: slats - 1 }, (_, i) => `M${n(x + W / slats * (i + 1) * kx)} ${n(y + (t + 1) * ky)}v${n((bh - 1.5) * ky)}`).join('')}" fill="none" stroke="${shade(0.2)}" stroke-width="${n(0.7 * kx)}"/>` : '')
    + (open < 0 ? '' : box(cw * open + 1.8, t + 2.4, cw - 3.6, bh - 4.2, shade(0.34)) + box(cw * open + 1.8, t + bh / 2 - 0.8, cw - 3.6, 1.6, c))
    + (model === 'kommode' && P.design === 'knopf' ? many(cols * rows, i => dot(cw * (i % cols + 0.5), t + rh * (Math.floor(i / cols) + 0.5), 1.4, shade(0.5))) : '')
    + (model === 'kommode' && !P.design ? many(cols * rows, i => { const l = Math.min(14, cw * 0.3); return box(cw * (i % cols + 0.5) - l / 2, t + rh * (Math.floor(i / cols) + 0.28), l, 1.3, shade(0.5), 0.6); }) : '')
    + (model === 'sideboard' && !slats ? many(cols, i => i === open ? '' : dot(cw * (i + 0.5) + (cols > 1 ? (i < cols / 2 ? 1 : -1) * cw * 0.36 : 0), t + bh / 2, 1.2, shade(0.5))) : '')
    + box(0, 0, W, t, lift, 0.5) + box(0, t, W, 0.9, line);
}
