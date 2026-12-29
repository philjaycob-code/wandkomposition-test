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
// And `body`: a lamp, a radiator, a fireplace, a mirror … is fixed to the
// wall. Pictures go by its 'frame' rule; a HOLE inside it is an error like
// one at an outlet, close to it only a warning. A sofa has none. Of a wall
// shelf only the boards are body, not the wall between them (bodyOf).
//
// Outlets and switches, and furniture with `lanes` (furniture.js: lamp,
// basin, radiator), also carry `cables`: where cable or pipes probably run
// ('vertical' up to the ceiling and down to the floor, 'both' = also along
// the wall, 'none'). Cables are laid upright or level, so a hole in such a
// lane gets a WARNING, never an error: nobody knows where the cable really
// is. Lanes are 20 cm wide like the upright installation zones of
// DIN 18015-3 (docs/ZONES.md). A zone without a lane may still carry
// cables: 'both' (said before it became a sofa): whether there is a lane
// is always asked with cableLanes or kindOf(z).cables, never by the field.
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
  niche:      { label: 'Nische',               color: '#6d7a99', clearanceCm: 0,  blocks: 'frame' },   // a recess in the wall (W2, schema 20)
};
WandZones.KIND_IDS = Object.keys(WandZones.KINDS);
/** Part of the room, not of what stands in it (job 48): changed in "Dein Raum", a tap on it opens nothing. */
WandZones.builtIn = z => z.kind !== 'furniture' || !!(z.furniture && WandZones.BUILT_IN_MODELS.includes(z.furniture.model));
/** Saved as furniture (its depth, colour, pipes and flue hang on that), but fixed to the house (job 32). A wall lamp is not: it has a cable, but one takes it along. */
WandZones.BUILT_IN_MODELS = ['lavabo', 'heizkoerper', 'cheminee'];
/** "Nicht bohren", "Frei halten": an area, not a thing one can see. */
WandZones.isArea = z => z.kind === 'no-drill' || z.kind === 'custom';

/**
 * How far a box is from the two ends of the wall, the ceiling and the floor (cm): the one calculation for these four.
 * Under a slope `top` is the way up to it, over the corner (of a round picture the place of its edge) that meets it first, and `slope` is true. Below zero: it sticks out.
 */
WandZones.sides = function (b, wall) {
  const r = window.WandShape ? WandShape.reach(b, wall) : null, top = r ? Math.min(b.y, -r.cm) : b.y;
  return { left: b.x, right: wall.width - b.x - b.width, top, bottom: wall.height - b.y - b.height, slope: top < b.y - 0.05 };
};
/** Set one of the four, or the width or height (cm). The four move it and keep its size; a width keeps the left edge, a height the lower one, or the side it was measured from (`from`). */
WandZones.place = function (b, what, cm, wall) {
  const s = WandZones.sides(b, wall);
  if (what === 'left') b.x = cm;
  else if (what === 'right') b.x += s.right - cm;
  else if (what === 'top') b.y += cm - s.top;
  else if (what === 'bottom') b.y += s.bottom - cm;
  else if (what === 'width') {
    const up = _wzFrom(b, 'top') ? _wzHeld(b, 'top', wall) : null;            // under a slope another width meets another piece of it: the figure stays (DM-3)
    if (_wzFrom(b, 'right')) b.x = wall.width - _wzHeld(b, 'right', wall) - cm; else if (_wzFrom(b, 'left')) b.x = _wzHeld(b, 'left', wall);
    b.width = cm;
    if (up !== null) { const at = { ...b, width: Math.min(cm, wall.width) }; at.x = Math.max(0, Math.min(b.x, wall.width - at.width)); b.y += up - WandZones.sides(at, wall).top; }
  }
  else if (what === 'height') {
    if (_wzFrom(b, 'top')) b.y += _wzHeld(b, 'top', wall) - s.top; else b.y = wall.height - (_wzFrom(b, 'bottom') ? _wzHeld(b, 'bottom', wall) : s.bottom) - cm;
    b.height = cm;
  }
};

// ---- Measured from the right or from the ceiling (BR-1) -----
// `z.from`: { right?, top? } in cm, only when somebody typed that figure (schema 24). Without it the left end and the floor count.
// When the wall gets another size the figure stays, not the place: else a cable is thought to be where it is not.
// `left` and `bottom` stand there only for a while: a width or height typed too large pushed it to the end of the wall, and the right one brings it back (DM-2).
// Only another width or height of the thing itself asks for them: another size of the wall leaves it at the place that is shown, and the note stays.
const _WZ_SIDES = ['right', 'top', 'left', 'bottom'];
const _WZ_SAME = 0.06;                        // a drag rounds to a millimetre: that is no move
const _wzFrom = (z, side) => !!z.from && Number.isFinite(z.from[side]);
/** Where the ceiling or the slope is that it is measured to (cm, y down). */
const _wzCeiling = (z, wall) => z.y - WandZones.sides(z, wall).top;
/** The typed figure as long as it is true, else null: nobody measured another one. At the end of a wall that is too small just now it counts on: the right size brings it back. */
function _wzFigure(z, side, wall) {
  const now = WandZones.sides(z, wall)[side], said = z.from[side], end = side === 'right' ? z.x <= 0.05 : side === 'top' ? z.y + z.height >= wall.height - 0.05 : true;      // a note counts until it is moved or measured anew (`measured`)
  return Math.abs(now - said) < _WZ_SAME || (end && said > now) ? said : null;
}
/** From where it is measured now, for another width or height of the thing itself: the typed figure, also while it stands at the end of the wall because it was typed too large (380 for 38, GM-1). */
function _wzHeld(z, side, wall) {
  const now = WandZones.sides(z, wall)[side], said = _wzFigure(z, side, wall);
  return said === null || Math.abs(now - said) < _WZ_SAME ? now : said;      // within the rounding: the exact edge stays
}
/** The figures that stay when the wall gets another size (`sides`: right and top), or null. Asked before it does. */
WandZones.kept = function (z, wall, sides = ['right', 'top']) {
  const out = {};
  for (const side of sides) {
    const cm = _wzFrom(z, side) ? _wzFigure(z, side, wall) : null;
    if (cm !== null && !((side === 'left' || side === 'bottom') && Math.abs(WandZones.sides(z, wall)[side] - cm) < _WZ_SAME)) out[side] = Math.round(cm * 1e4) / 1e4;      // back at its place: from the left and from the floor needs no note
  }
  return Object.keys(out).length ? out : null;
};
/** After it was moved or measured: `right` and `top` true = measured from there, false = no longer; left out = as it was. `was`: its place before; when another piece of the slope is above it now, the way up is no longer the one that was measured. */
WandZones.measured = function (z, wall, said, was) {
  const floor = said.top !== undefined;
  if (was && said.top === undefined && Math.abs(_wzCeiling(z, wall) - _wzCeiling(was, wall)) > _WZ_SAME) said = { ...said, top: false };
  const from = { ...z.from };                                            // `left`, `bottom`: a figure = the place a slip pushed it from (DM-2); another place typed or pulled ends that
  if (said.right !== undefined) delete from.left;
  if (floor) delete from.bottom;
  for (const side of ['right', 'top']) if (said[side] === false) delete from[side]; else if (said[side]) from[side] = Math.round(WandZones.sides(z, wall)[side] * 1e3) / 1e3;
  z.from = from;                                                          // a new object: whoever keeps the old one can put it back
  for (const side of ['left', 'bottom']) if (Number.isFinite(said[side])) from[side] = said[side];
  const kept = WandZones.kept(z, wall, _WZ_SIDES);
  if (kept) z.from = kept; else delete z.from;
};
/** Dragged or moved with the keys from `was`: where it went, no typed figure counts any more. */
WandZones.dragged = function (z, was, wall) {
  const moved = (...keys) => keys.some(k => Math.abs(z[k] - was[k]) > _WZ_SAME);
  if (z.from) WandZones.measured(z, wall, { ...(moved('x', 'width') ? { right: false } : {}), ...(moved('y', 'height') ? { top: false } : {}) }, was);
};
/** `change` gives the wall another ceiling. The things stay; where it is another one above them, the way up that was typed is no longer true. */
WandZones.underNewCeiling = function (wall, change) {
  const had = (wall.zones || []).filter(z => _wzFrom(z, 'top')).map(z => [z, _wzCeiling(z, wall)]);
  change();
  for (const [z, at] of had) if (Math.abs(_wzCeiling(z, wall) - at) > _WZ_SAME) WandZones.measured(z, wall, { top: false });
};
/** Those of the figures (`kept`) that are not true just now: it stands at the end of a wall that is too small. */
WandZones.unmet = (z, kept, wall) => Object.keys(kept).filter(side => Math.abs(WandZones.sides(z, wall)[side] - kept[side]) > 0.05);
/** Another size of the wall: back to its figures (`kept`), never out of the wall. False: it stayed where it was. 'edge': it went only as far as the wall goes,
 *  and that is new (`stuck`: what `unmet` said before). */
WandZones.keep = function (z, kept, wall, stuck = []) {
  const was = { x: z.x, y: z.y };
  if (kept.right !== undefined) { WandZones.place(z, 'right', kept.right, wall); z.x = Math.round(Math.max(0, Math.min(z.x, wall.width - z.width)) * 1e4) / 1e4; }
  if (kept.top !== undefined) { WandZones.place(z, 'top', kept.top, wall); z.y = Math.round(Math.min(wall.height - z.height, Math.max(0, z.y)) * 1e4) / 1e4; }
  z.from = { ...Object.fromEntries(['left', 'bottom'].filter(side => _wzFrom(z, side)).map(side => [side, z.from[side]])), ...kept };
  if (WandZones.unmet(z, kept, wall).some(side => !stuck.includes(side))) return 'edge';
  return Math.abs(z.x - was.x) > 0.05 || Math.abs(z.y - was.y) > 0.05;
};
/** Their names in a sentence; many of them, or two of the same name, are counted. `after`: „bei“, „von“ stand before it. */
WandZones.names = function (list, after = false) {
  const n = list.map(z => `„${z.label}“`);
  return n.length < 2 ? n.join('') : n.length > 3 || new Set(n).size < n.length ? `${n.length} ${after ? 'eingebauten Dingen' : 'eingebaute Dinge'}` : `${n.slice(0, -1).join(', ')} und ${n[n.length - 1]}`;
};
/** What the app says about them: `went` moved with the wall, `edge` stand at its end now. '' = nothing. `short`: there is something else to say as well. */
WandZones.keptText = function (went, edge, short = false) {
  const names = WandZones.names;
  if (short) return [went.length ? `${names(went)} ${went.length === 1 ? 'ist' : 'sind'} mitgegangen.` : '', edge.length ? `${names(edge)} ${edge.length === 1 ? 'steht' : 'stehen'} jetzt am Rand der Wand.` : ''].filter(Boolean).join(' ');
  return [went.length === 1 ? `${names(went)} ist mitgegangen, der gemessene Abstand bleibt.` : went.length ? `${names(went)} sind mitgegangen, die gemessenen Abstände bleiben.` : '',
    edge.length === 1 ? `${names(edge)} steht jetzt am Rand der Wand, weiter geht es nicht.` : edge.length ? `${names(edge)} stehen jetzt am Rand der Wand, weiter geht es nicht.` : ''].filter(Boolean).join(' ');
};

/** Those of `moved` that lie over another built-in thing now and did not before, and the things they lie over (NR-3): one of the measures is wrong then. `was`: id -> place before the wall
 *  got another size. Areas and niches do not count: an outlet may be in them. */
WandZones.meeting = function (moved, zones, was) {
  const solid = z => WandZones.builtIn(z) && !WandZones.isArea(z) && z.kind !== 'niche', over = (a, b) => _wzOverlapDepth(a, b) > 0.05;
  const place = z => was.get(z.id) || z, hit = new Set();
  for (const a of moved.filter(solid)) for (const b of zones.filter(solid)) if (a !== b && over(a, b) && !over(place(a), place(b))) { hit.add(a); hit.add(b); }
  return [...hit];
};
WandZones.meetingText = list => (list.length ? `${WandZones.names(list)} liegen jetzt übereinander. Prüf die Masse.` : '');

/** Where a new thing goes at its usual height (cm from the left): never over something built in or in the slope as long as there is another place, else it is the middle. Of the rest: behind as few pictures as
 *  can be, then as little furniture, then 4 cm beside what is built in or as much of it as there is, then with the distance the check asks for or as much of it as there is (NR-1), then nearest to the middle. */
WandZones.freeX = function (z, wall, pictures = []) {
  const end = Math.max(0, wall.width - z.width), mid = end / 2, others = (wall.zones || []).filter(q => q.id !== z.id);
  const near = Math.max(2, z.clearanceCm || 0), tall = WandZones.kindOf(z).blocks === 'frame';      // what the check asks for around it, so its first place is not "zu nah" already (UR-1); up and down it asks that only where the picture itself counts, not its hole (NR-3)
  const fixed = others.filter(WandZones.builtIn), loose = others.filter(q => !WandZones.builtIn(q));
  const side = (q, x) => Math.max(q.x - x - z.width, x - q.x - q.width), level = q => Math.max(q.y - z.y - z.height, z.y - q.y - q.height);      // cm between them, below zero: they share that stretch
  const hidden = (q, x) => side(q, x) < 0 && level(q) < 0, behind = (list, x) => list.filter(q => hidden(q, x)).length;
  const gap = (q, x) => (tall && pictures.includes(q) ? Math.max(side(q, x), level(q)) : level(q) < 0 ? side(q, x) : near);
  const lacks = x => Math.max(0, ...[...pictures, ...loose].filter(q => !hidden(q, x)).map(q => near - gap(q, x)));      // the cm that are missing beside those it does not lie behind
  const shut = x => WandZones.sides({ ...z, x }, wall).top < 0 || fixed.some(q => side(q, x) < -1e-6 && level(q) < 0);
  const tight = x => Math.max(0, ...fixed.filter(q => level(q) < 0).map(q => 4 - side(q, x)));      // 4 cm beside what is built in: a wish, better than behind a picture or over a thing (DM-1)
  let best = mid, least = null;
  const ask = x => {
    if (x < 0 || x > end || shut(x)) return;
    const cost = [behind(pictures, x), behind(loose, x), tight(x), lacks(x), Math.abs(x - mid)], i = least ? cost.findIndex((c, k) => Math.abs(c - least[k]) > 1e-6) : 0;
    if (!least || (i >= 0 && cost[i] < least[i])) { least = cost; best = x; }
  };
  for (let d = 0; d <= mid + 2; d += 2) { ask(Math.max(0, mid - d)); ask(Math.min(end, mid + d)); }
  // A gap that is hardly wider than the thing lies between those steps: the places right beside the others, with their distance and without (GN-1).
  if (!least || least.slice(0, 4).some(c => c > 1e-6)) for (const q of [...others, ...pictures]) for (const gap of [0, near, 4]) { ask(q.x - gap - z.width); ask(q.x + q.width + gap); }
  return Math.round(best * 10) / 10;
};

WandZones.CABLES = { vertical: 'senkrecht', both: 'senkrecht und waagrecht', none: 'keine Leitung hier' };
WandZones.CABLE_LANE_CM = 20;
/** A hole counts as inside a zone or a cable lane from this depth on (0.5 mm, rounding only). One value for the whole app,
 *  never the project's "Prüftoleranz": that is for rules and frames. */
WandZones.HOLE_TOL_CM = 0.05;

/**
 * What a zone says about its cable. Nothing said = upright, as for a new one. Said, but not a word this version
 * knows ('horizontal' of a foreign or a later file) = 'both', the safe side: every lane there is gets its
 * warning. A missing lane may cost a cable, one too many only a look with the detector.
 * null too: the cleaning of a file (project-storage.js, cleanFile) puts it in the place of a word it does not let through.
 */
WandZones.cablesOf = function (z) {
  return z.cables === undefined ? 'vertical' : Object.keys(WandZones.CABLES).includes(z.cables) ? z.cables : 'both';
};

/** A fireplace: it has no cable but a flue. Said in the same field (`cables`): 'none' = no flue here, all else = there may be one. */
WandZones.isFlue = z => WandZones.kindOf(z).lanes === 'flue';
WandZones.FLUE_COLOR = '#a4572a';                                    // brick, so that nobody takes it for a cable zone
WandZones.FLUES = { vertical: 'bis zur Decke', none: 'kein Kaminzug hier' };

/**
 * Where the flue of a fireplace may run: from the ceiling down to its lower edge, as wide as the whole fireplace, or null.
 * Nobody knows where in its body the flue sits, and there is no usual measure for it: so the width is the one thing the
 * plan does know, and no figure is made up. A flue leading away at an angle is not seen: the sentence asks, it never clears.
 */
WandZones.flueLane = function (z, wall) {
  if (!wall || !WandZones.isFlue(z) || WandZones.cablesOf(z) === 'none') return null;
  return WandZones.clipToWall({ x: z.x, y: 0, width: z.width, height: Math.max(...WandZones.places(z).map(q => q.y)) + z.height }, wall);
};

/** The fireplace whose flue may lie behind the point (cm), or null. */
WandZones.nearFlue = (zones, wall, x, y, tol = 0) => (zones || []).find(z => { const l = WandZones.flueLane(z, wall); return !!l && _wzInsideDepth(x, y, l) > tol; }) || null;

/** The one sentence about it. No word of the detector: it looks for cables and pipes. */
WandZones.flueText = label => `Hier kann der Kaminzug über „${label}“ liegen. Klär vor dem Bohren, wo er verläuft.`;

/** Where the cable of an outlet or switch probably runs: rectangles on the wall (cm). None for a fireplace (flueLane). */
WandZones.cableLanes = function (z, wall) {
  if (!WandZones.kindOf(z).cables || !wall || WandZones.isFlue(z)) return [];
  const mode = WandZones.cablesOf(z);
  if (mode === 'none') return [];
  const w = Math.max(WandZones.CABLE_LANE_CM, z.width), h = Math.max(WandZones.CABLE_LANE_CM, z.height);
  const lanes = [{ dir: 'senkrecht', x: z.x + z.width / 2 - w / 2, y: 0, width: w, height: wall.height }];
  if (mode === 'both') for (const q of WandZones.places(z)) lanes.push({ dir: 'waagrecht', x: 0, y: q.y + z.height / 2 - h / 2, width: wall.width, height: h });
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
  const k = WandZones.KINDS[z && z.kind] || WandZones.KINDS.custom;
  // A piece of furniture as its model says (furniture.js): a plant or a floor lamp stands in front and blocks
  // nothing; a basin, a radiator or a wall lamp brings a lane where pipes or a cable may run.
  const m = z && z.kind === 'furniture' && z.furniture && window.WandFurniture && WandFurniture.MODELS[z.furniture.model];
  // A niche where pictures may hang (W2): a picture belongs inside it or outside, never across its edge.
  if (z && z.kind === 'niche') return z.niche && z.niche.pictures ? { ...k, blocks: 'edge' } : k;
  if (!m || !(m.free || m.lanes || m.hang)) return k;
  // `body`: it is fixed to the wall (or pipes, a cable or the flue end behind it), so nobody can drill where it is.
  return { ...k, ...(m.lanes || m.hang ? { body: true } : {}), ...(m.free ? { blocks: null, clearanceCm: 0 } : {}), ...(m.lanes ? { cables: true, lanes: m.lanes } : {}) };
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
    niche:      { width: Math.min(60, W),  height: Math.min(80, H) },
  };
  const p = presets[kind];
  // Furniture and doors stand on the floor; outlets sit 30 cm above it, the
  // middle of a switch 105 cm (usual heights, editable);
  // everything else starts centred.
  const y = (kind === 'furniture' || kind === 'door') ? H - p.height
          : kind === 'outlet' ? Math.max(0, H - 30 - p.height)
          : kind === 'switch' ? Math.max(0, H - 105 - p.height / 2)
          : kind === 'niche' ? Math.max(0, H - 100 - p.height)                                        // its lower edge 100 cm above the floor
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
    ...(kind === 'niche' ? { niche: { depthCm: 20, pictures: true } } : {}),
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
    // Look and origin of a piece of furniture (furniture.js, schema 9). First, because kindOf needs it below.
    const own = kind === 'furniture' && window.WandFurniture ? { furniture: WandFurniture.sanitize(z.furniture) } : {};
    out.push({
      id, kind,
      label: (typeof z.label === 'string' && z.label.trim() ? z.label.trim() : WandZones.KINDS[kind].label).slice(0, 60),
      x: _wzNum(z.x, -10000, 10000, 0),                                    // not by the wall: it may be too small just now (DR-1)
      y: _wzNum(z.y, -10000, 10000, 0),
      width, height,
      clearanceCm: _wzNum(z.clearanceCm, 0, 200, WandZones.KINDS[kind].clearanceCm),
      ...(from => (Object.keys(from).length ? { from } : {}))(Object.fromEntries(_WZ_SIDES.filter(k => z.from && typeof z.from === 'object' && typeof z.from[k] === 'number' && Math.abs(z.from[k]) <= 10000).map(k => [k, z.from[k]]))),   // schema 24
      ...own,
      ...((kind === 'window' || kind === 'door') ? { look: window.WandFurniture ? WandFurniture.sanitizeLook(kind, z.look) : null } : {}),   // schema 15
      ...(WandZones.kindOf({ kind, ...own }).cables ? { cables: WandZones.cablesOf(z) }   // schema 14; kindOf, not KINDS: a lamp, a basin and a radiator have it from their model
        : z.cables === 'both' ? { cables: 'both' } : {}),                                        // the careful answer waits here for the next lamp or outlet; no lane without kindOf(z).cables
      ...(kind === 'niche' ? { niche: { depthCm: _wzNum(z.niche && z.niche.depthCm, 1, 100, 20), pictures: !(z.niche && z.niche.pictures === false) } } : {}),   // schema 20
    });
  }
  return out;
};

function _wzOverlapDepth(a, b) {
  const ox = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const oy = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return (ox > 0 && oy > 0) ? Math.min(ox, oy) : 0;
}

// How far a point lies inside a rectangle, or with `round` inside the ellipse in it (0 when outside or on the edge).
function _wzInsideDepth(px, py, r) {
  if (r.round) { const a = r.width / 2, b = r.height / 2; return Math.max(0, 1 - Math.hypot((px - r.x - a) / a, (py - r.y - b) / b)) * Math.max(a, b); }
  const d = Math.min(px - r.x, r.x + r.width - px, py - r.y, r.y + r.height - py);
  return d > 0 ? d : 0;
}

/** Where this thing may be: at its place, and with `orY` (WandMounting.asMeasured) at another height as well, because nobody knows where the slope is that it was measured up to (SW-3). */
WandZones.places = z => (z.orY === undefined ? [z] : [z, { ...z, y: z.orY, orY: undefined }]);

/** The same thing where the plan has it: another place than here only when the wall was measured otherwise (WandMounting.asMeasured). */
WandZones.inPlan = z => (z.moved ? { ...z, x: z.moved.x, y: z.moved.y, orY: undefined, moved: undefined } : z);
/** Marks the hits that are there only because the wall was measured otherwise: `measured` (cm), and `also` when the plan has them, too, but not that deep. The message says it (WandShape.widthWhy). */
function _wzWhy(hits, zones, inPlan) {
  const of = new Map(zones.filter(z => z.moved).map(z => [z.id, z]));
  if (of.size) for (const [k, list] of Object.entries(hits)) for (const h of list) {
    const z = of.get(h.zoneId), p = z && inPlan()[k].find(q => q.zoneId === h.zoneId && q.frameIds[0] === h.frameIds[0]);
    if (!z || (p && (k !== 'frameHits' || p.message === h.message))) continue;
    Object.assign(h, { measured: z.moved.to }, p ? { also: true } : {});
    h.message += WandShape.widthWhy(h);
  }
  return hits;
}

/** Where at this zone no hole may be (cm), as boxes: an outlet with its distance, a thing fixed to the wall only itself (near to it, or between the boards of a shelf, is a warning), or none.
 *  In a window, a door, a niche and an area that is kept free there is no hole either, whoever it is for: the nail of a picture hook may lie in one that begins above the picture (HK-5).
 *  Its distance is one for pictures: beside a window one can drill. Furniture stands in front, a picture can hang above it. */
const _wzNoHoleAt = z => { const k = WandZones.kindOf(z); return k.blocks === 'drill' ? [WandZones.expanded(z)] : k.body ? WandFurniture.bodyOf(z) : k.blocks && z.kind !== 'furniture' ? [z] : []; };
WandZones.noHole = z => WandZones.places(z).flatMap(_wzNoHoleAt);
const _wzWithin = (f, z, tol = 0.05) => f.x >= z.x - tol && f.y >= z.y - tol && f.x + f.width <= z.x + z.width + tol && f.y + f.height <= z.y + z.height + tol;
/** The places (WandZones.places) where `f` hangs whole in a niche that takes pictures: [] when it does not. Then its hole belongs in there, too. One of two places is enough: it was
 *  planned in the niche, and that nobody measured the slope again does not take it out. Where the niche is, anybody at the wall sees, other than a pipe (`rimHits`). */
const _wzInNiche = (f, z, tol) => (f.ledge || WandZones.kindOf(z).blocks !== 'edge' ? [] : WandZones.places(z).filter(q => _wzWithin(f, tol === undefined ? q : WandZones.expanded(q), tol)));
/** Does `f` hang across the rim of this niche, neither whole in it nor beside it? Asked of one place. */
WandZones.across = (f, q, tol = 0) => { const r = WandZones.expanded(q); return _wzOverlapDepth(f, r) > tol && !_wzWithin(f, r, tol); };
/** How deep `f` lies in this thing at the worse (d) and at the better (least) of the places it may have. grown: the thing with or without its distance. */
const _wzDepths = (f, z, grown) => { const all = WandZones.places(z).map(q => _wzOverlapDepth(f, grown(q))); return { d: Math.max(...all), least: Math.min(...all) }; };
/** A ledge that lies whole in a niche or in a kept-free area was put up there on purpose: its screws go into the back of the niche, or into the wall (a window and a door have none). */
const _wzLedgeIn = (f, z) => !!f.ledge && (z.kind === 'niche' || z.kind === 'custom') && WandZones.places(z).some(q => _wzWithin({ ...f, ...f.ledge }, q));
/** Is the place of the hanger only assumed (not measured, a wire without its load, the size not confirmed)? Then nobody can say that its hole is NOT in the niche. */
WandZones.guessed = (f, s) => !!(window.WandHang && WandHang.assumed(f)) || !!(window.WandHardware && ['unmeasured', 'estimated', 'invalid'].includes(WandHardware.frameStatus(f, s)));
/** What a hit of a hole (findIssues, `at`) says about the place: "Das Loch liegt …". */
WandZones.holeAt = (at, label) => (at === 'in' ? `in „${label}“` : at === 'off' ? `nicht in „${label}“, das Bild schon` : at === 'maybe' ? `vielleicht zu nah an „${label}“` : `zu nah an „${label}“`);
const _wzHoleDepth = (parts, p) => Math.max(0, ...parts.map(r => _wzInsideDepth(p.x, p.y, r)));
/** Does a hole of `f` lie there? A picture ledge is held by its own screws. */
const _wzNoHole = (f, z) => { const parts = f.id === z.id || _wzLedgeIn(f, z) ? [] : WandZones.noHole(z), own = f.id === z.id ? [] : _wzInNiche(f, z), tol = WandZones.HOLE_TOL_CM;
  return p => (own.length ? !f.guess && own.some(q => !(p.x > q.x - tol && p.x < q.x + q.width + tol && p.y > q.y - tol && p.y < q.y + q.height + tol)) : _wzHoleDepth(parts, p) > tol); };

const _wzLen = cm => `${cm.toFixed(1)} cm`;
function _wzClearanceNote(z, len = _wzLen) {
  return z.clearanceCm > 0 ? ` (inkl. ${len(Number(z.clearanceCm))} Abstand)` : '';
}

/**
 * Collisions between frames / drill points and zones.
 * @param {{zones:object[], frames:object[], wall?:object, len?:function}} input   len: a length (cm) in the sentences, else "4.0 cm"
 *   frames: {id, name, x, y, width, height, drillPoints:[{x, y}]} — cm,
 *   drill points ABSOLUTE on the wall.
 *   `ledge`: { width, height } of a picture ledge, whose own box is left empty; `guess`: its hanger is only assumed (WandZones.guessed), so "not in the niche" is not said
 *   holes: true: only the holes are asked about, one is told also where its picture is over the same thing (drillHits)
 * @param {number} tol  ignore collisions of FRAMES up to this depth (cm); holes always go by HOLE_TOL_CM
 * @returns {{frameHits:object[], drillHits:object[], cableHits:object[], rimHits:object[]}}
 *   rimHits: across the rim of a niche at only one of its two possible places — warnings; `own`: whole in it at the other.
 *   frameHits, `maybe`: over the thing at only one of its two possible places (HM-1): locked all the same, as a hole is, and the sentence says "vielleicht". Over it at both: the larger figure, "bis zu" where they differ.
 *   cableHits (needs `wall`): a hole where a cable may run — warnings. Every zone is asked by itself; only a hole
 *   that is already an error at this very zone is left out.
 *   One hit per frame and zone: {frameIds, zoneId, residual (cm), message}, for holes also `holes`: how many of them, and in drillHits
 *   `measured`, `also`: _wzWhy.
 *   `at`: 'near' (within the distance of an outlet), 'maybe' (only at its other possible place, WandZones.places), 'in' the thing itself, 'off' (the picture hangs in the niche, its hole does not).
 */
WandZones.findIssues = function (input, tol = 0) {
  const frameHits = [], drillHits = [], cableHits = [], rimHits = [], len = input.len || _wzLen, holeTol = WandZones.HOLE_TOL_CM;
  for (const z of input.zones || []) {
    const kind = WandZones.kindOf(z);
    const r = WandZones.expanded(z);
    for (const f of (kind.blocks ? input.frames || [] : [])) {             // a plant or a floor lamp blocks nothing
      if (kind.blocks === 'edge') {                                           // a niche that takes pictures: inside or outside, not across
        const at = WandZones.places(z).map(q => (WandZones.across(f, q, tol) ? _wzOverlapDepth(f, WandZones.expanded(q)) : 0)), d = Math.max(...at);
        if (d && at.includes(0)) rimHits.push({ frameIds: [f.id], zoneId: z.id, residual: d, ...(_wzInNiche(f, z, tol).length ? { own: true } : {}), message: `${f.name} hängt vielleicht über den Rand von „${z.label}“. Miss nach, wie hoch „${z.label}“ liegt.` });
        else if (d) frameHits.push({ frameIds: [f.id], zoneId: z.id, residual: d, message: `${f.name} hängt über den Rand von „${z.label}“.` });
      } else if (kind.blocks === 'frame') {
        const { d, least } = _wzDepths(f, z, WandZones.expanded), maybe = least <= tol;
        if (d > tol) frameHits.push({ frameIds: [f.id], zoneId: z.id, residual: d, ...(maybe ? { maybe } : {}),
          message: `${f.name} ragt ${maybe ? 'vielleicht ' : len(least) !== len(d) ? 'bis zu ' : ''}${len(d)} in „${z.label}“${_wzClearanceNote(z, len)}.` });
      } else {
        const { d: covered, least } = kind.reach ? _wzDepths(f, z, q => q) : { d: 0 }, maybe = least <= tol;
        if (covered > tol) frameHits.push({ frameIds: [f.id], zoneId: z.id, residual: covered, ...(maybe ? { maybe } : {}), message: `${f.name} verdeckt ${maybe ? 'vielleicht ' : ''}„${z.label}“.` });
        const deep = (f.drillPoints || []).map(p => _wzHoleDepth(WandZones.noHole(z), p)).filter(d => d > holeTol), sure = (f.drillPoints || []).some(p => _wzInsideDepth(p.x, p.y, r) > holeTol);
        if (deep.length) drillHits.push({ frameIds: [f.id], zoneId: z.id, residual: deep[0], holes: deep.length, at: sure ? 'near' : 'maybe',
          message: sure ? `Bohrpunkt von ${f.name} liegt in „${z.label}“${_wzClearanceNote(z, len)}.` : `Bohrpunkt von ${f.name} liegt ${WandZones.holeAt('maybe', z.label)}.` });
      }
      if (kind.blocks !== 'drill') {                                          // in the thing itself; a sofa stands in front and has no body in the wall
        const bad = (f.drillPoints || []).filter(_wzNoHole(f, z)), at = _wzInNiche(f, z).length ? 'off' : bad.some(p => _wzHoleDepth(_wzNoHoleAt(z), p) > holeTol) ? 'in' : 'maybe';
        // The picture itself lies over the window: that is said, and its hole in there is the same mistake. Asked only about the hole (`holes`) it is told.
        const said = !input.holes && !kind.body && frameHits.some(h => h.zoneId === z.id && h.frameIds[0] === f.id && (!h.maybe || at === 'maybe'));      // a hole that is in there for sure is more than a picture that perhaps is
        if (bad.length && !said) drillHits.push({ frameIds: [f.id], zoneId: z.id, residual: _wzHoleDepth(WandZones.noHole(z), bad[0]), holes: bad.length, at, message: `Bohrpunkt von ${f.name} liegt ${WandZones.holeAt(at, z.label)}.` });
      }
    }
  }
  if (input.wall) for (const f of input.frames || []) {
    for (const z of input.zones || []) {
      const kind = WandZones.kindOf(z), bad = _wzNoHole(f, z);
      const near = (f.drillPoints || []).filter(p => !bad(p))      // this hole is an error here already: say it once
        .map(p => WandZones.nearCable([z], input.wall, p.x, p.y, holeTol)).filter(Boolean), c = near[0];
      if (c) cableHits.push({ frameIds: [f.id], zoneId: z.id, residual: c.depth, holes: near.length,
        message: kind.lanes === 'pipes'                                      // basin, radiator: a careful hint, not a measure
          ? `Bohrpunkt von ${f.name}: Hier können Leitungen zu „${z.label}“ liegen (${c.dir}).`
          : `Bohrpunkt von ${f.name}: Hier könnte die Leitung zu „${z.label}“ liegen (${c.dir}).` });
    }
  }
  let plan = null;
  const out = { rimHits, ..._wzWhy({ frameHits, drillHits, cableHits }, input.zones || [], () => (plan ??= WandZones.findIssues({ ...input, zones: input.zones.map(WandZones.inPlan) }, tol))) };      // rimHits: their sentence says already what to measure
  for (const h of frameHits) if (h.maybe) h.message += ` Miss nach, wie hoch „${input.zones.find(z => z.id === h.zoneId).label}“ liegt.`;
  return out;
};

/** Holes in front of a flue, in the shape of findIssues' hits (same input, needs `wall`): warnings, one per frame and fireplace. */
WandZones.flueHits = function (input) {
  const flueHits = (input.frames || []).flatMap(f => (input.zones || []).flatMap(z => {
    const l = WandZones.flueLane(z, input.wall), bad = _wzNoHole(f, z), deep = l ? (f.drillPoints || []).filter(p => !bad(p)).map(p => _wzInsideDepth(p.x, p.y, l)).filter(d => d > WandZones.HOLE_TOL_CM) : [];
    return deep.length ? [{ frameIds: [f.id], zoneId: z.id, residual: deep[0], holes: deep.length, message: `Bohrpunkt von ${f.name}: ${WandZones.flueText(z.label)}` }] : [];
  }));
  return _wzWhy({ flueHits }, input.zones || [], () => ({ flueHits: WandZones.flueHits({ ...input, zones: input.zones.map(WandZones.inPlan) }) })).flueHits;
};

/** The hits to say: two things of the same name ("Steckdose" twice) give one picture the same sentence twice. The hits themselves
 *  stay, one per zone: the zone list counts them. */
WandZones.once = function (hits) {
  const said = new Set(), key = h => JSON.stringify([h.frameIds, h.message]);
  return hits.filter(h => !said.has(key(h)) && said.add(key(h)));
};

/** Frames of the app state in the shape findIssues expects (cm). On a wall with a gallery rail they have no holes: they hang on cords.
 *  What hangs already is not drilled any more (WandExport.hangs): no hole either, so no check says anything about it. The frame stays.
 *  The screws of a picture ledge are drilled there, too: WandLedge.asFrames. */
WandZones.framesForCheck = function (frames, s) {          // s: the wall's state, when it is not the open one
  const rail = !!(window.WandRail && WandRail.isRail(s)), hook = window.WandMounting ? WandMounting.hookCm(s || window.state) : 0;      // a picture hook's nail sits higher: there is the hole
  return (frames || []).map(f => {
    const edgeOnly = rail || (window.WandExport && WandExport.hangs && WandExport.hangs(f, s || window.state)) ? true : window.WandHardware ? !WandHardware.hasDrillPoints(f, s) : false;   // no nail
    const mounts = edgeOnly ? [] : (f.mounts && f.mounts.length) ? f.mounts : [{ x: f.width / 2, y: f.mountOffset }];
    return { id: f.id, name: f.name || f.id, x: f.x, y: f.y, width: f.width, height: f.height, ...(!edgeOnly && WandZones.guessed(f, s) ? { guess: true } : {}),
             drillPoints: mounts.filter(m => Number.isFinite(m.x) && Number.isFinite(m.y))
                                .map(m => ({ x: f.x + m.x, y: f.y + m.y - hook })) };
  });
};
