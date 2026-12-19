// ============================================================
// WANDKOMPOSITION — Datums ("Bezugslinien")
// ============================================================
// Extra reference lines to measure from when the wall edges are a bad
// yardstick (spec §13, v1.1): a laser line, the top edge of a piece of
// furniture, a plumb line. They add measurements — they never move a frame
// and are no rule and no keep-clear zone.
//
//   state.wall.datums  [{ id, kind, label, orientation, positionCm }]
//
//   orientation 'horizontal' → positionCm = distance from the CEILING (wall
//                              y, cm). Shown and edited as "über Boden".
//               'vertical'   → positionCm = distance from the LEFT edge.
//
// A drill point is given relative to each datum as a signed length:
//   horizontal: + above the line, − below it
//   vertical:   + right of the line, − left of it
//
// Part of the wall (like zones): shared by all layout variants, in undo
// snapshots, saved since schema 7. No datums → every output is exactly as
// before (the columns only exist when a datum does).
// ============================================================

window.WandDatums = window.WandDatums || {};

WandDatums.MAX = 4;

WandDatums.KINDS = {
  laser:      { label: 'Laserlinie',            orientation: 'horizontal', color: '#d6336c' },
  furniture:  { label: 'Möbeloberkante',        orientation: 'horizontal', color: '#8d6e63' },
  horizontal: { label: 'Bezugslinie waagrecht', orientation: 'horizontal', color: '#0b7285' },
  vertical:   { label: 'Bezugslinie senkrecht', orientation: 'vertical',   color: '#0b7285' },
};
WandDatums.KIND_IDS = Object.keys(WandDatums.KINDS);

WandDatums.list = function (s) {
  s = s || window.state;
  return (s && s.wall && Array.isArray(s.wall.datums)) ? s.wall.datums : [];
};

WandDatums.kindOf = function (d) {
  return WandDatums.KINDS[d && d.kind] || WandDatums.KINDS.horizontal;
};

function _wdId(existing) {
  const used = new Set(existing.map(d => d.id));
  let n = existing.length + 1;
  while (used.has('d' + n)) n++;
  return 'd' + n;
}

/**
 * A new datum with a sensible start position: a laser line 100 cm above the
 * floor, the furniture edge on top of the first furniture zone (80 cm if
 * there is none), a vertical line in the middle of the wall.
 */
WandDatums.create = function (kind, s) {
  s = s || window.state;
  const k = WandDatums.KINDS[kind] ? kind : 'horizontal';
  const def = WandDatums.KINDS[k];
  const wall = s.wall;
  let pos;
  if (def.orientation === 'vertical') pos = wall.width / 2;
  else if (k === 'furniture') {
    const zone = (Array.isArray(wall.zones) ? wall.zones : []).find(z => z && z.kind === 'furniture');
    pos = zone ? zone.y : wall.height - 80;
  } else pos = wall.height - 100;
  const max = def.orientation === 'vertical' ? wall.width : wall.height;
  return { id: _wdId(WandDatums.list(s)), kind: k, label: def.label, orientation: def.orientation,
           positionCm: Math.min(Math.max(0, Math.round(pos * 10) / 10), max) };
};

/** Clean stored datums (load / import): valid kind, position inside the wall, at most MAX. */
WandDatums.sanitize = function (datums, wall) {
  const out = [];
  const seen = new Set();
  for (const d of Array.isArray(datums) ? datums : []) {
    if (!d || typeof d !== 'object' || out.length >= WandDatums.MAX) continue;
    const kind = WandDatums.KINDS[d.kind] ? d.kind : (d.orientation === 'vertical' ? 'vertical' : 'horizontal');
    const orientation = WandDatums.KINDS[kind].orientation;
    const max = orientation === 'vertical' ? wall.width : wall.height;
    const pos = Number(d.positionCm);
    if (!Number.isFinite(pos) || pos < 0 || pos > max) continue;
    let id = (typeof d.id === 'string' && d.id) ? d.id : _wdId(out);
    if (seen.has(id)) id = _wdId(out);
    seen.add(id);
    const label = (typeof d.label === 'string' && d.label.trim()) ? d.label.trim().slice(0, 40) : WandDatums.KINDS[kind].label;
    out.push({ id, kind, label, orientation, positionCm: pos });
  }
  return out;
};

/**
 * Signed distance of a point from a datum, in the datum's unit (works for
 * cm and for the export model's mm alike).
 *   horizontal: + above the line · vertical: + right of the line
 */
WandDatums.measure = function (orientation, position, x, y) {
  return orientation === 'vertical' ? x - position : position - y;
};

/** Column heading, e.g. "über Laserlinie (cm)" / "rechts von Lot (cm)". */
WandDatums.columnLabel = function (d, unit) {
  return `${d.orientation === 'vertical' ? 'rechts von' : 'über'} ${d.label}${unit ? ` (${unit})` : ''}`;
};

/** "+12.3" / "−4.0": the sign is part of the measurement, zero has none. */
WandDatums.formatSigned = function (text) {
  const n = Number(String(text).replace(',', '.'));
  if (!Number.isFinite(n) || n === 0) return String(text).replace(/^-/, '');
  return n > 0 ? `+${text}` : String(text).replace(/^-/, '−');
};
