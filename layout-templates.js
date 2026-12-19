// ============================================================
// WANDKOMPOSITION — Composition templates ("Vorlagen")
// ============================================================
// A template is a small tree of rows and columns of frames. Laying the
// tree out with a gap gives exact rectangles; placing the result on the
// wall gives frame positions. Pure functions — no DOM, no state writes
// (applying a template to the project lives in layout-templates-ui.js).
//
//   F(w, h)                    a frame, outer size in cm
//   row(items, align)          side by side; align: 'top' | 'center' | 'bottom'
//   col(items, align)          stacked;      align: 'left' | 'center' | 'right'
//   row(items, align, k)       this stack uses k × the template gap
//
// A template has either such a `tree` or fixed `rects` [x, y, w, h] for
// arrangements that are not rows and columns (pinwheel, staircase).
//
// Because a stack's size follows from its children and the gap, the gap
// stays adjustable: the same template can be laid out at 3 cm or at 8 cm
// and every alignment still holds. Templates whose columns must end flush
// (mosaics) state sizes that are flush at their own default gap; at another
// gap the stacks stay centred or edge-aligned as written.
//
// The catalogue (WandTemplates.LIST) and the hanging rules it rests on are
// in layout-templates-data.js; sources in docs/TEMPLATES.md.
// ============================================================

window.WandTemplates = window.WandTemplates || {};

WandTemplates.F = (w, h) => ({ t: 'f', w, h });
WandTemplates.row = (items, align = 'center', gap = 1) => ({ t: 'row', items, align, gap });
WandTemplates.col = (items, align = 'center', gap = 1) => ({ t: 'col', items, align, gap });

/**
 * Lay a tree out. Returns the envelope and the frames inside it, cm,
 * origin top-left, y down. Frames come in reading order of the tree.
 */
WandTemplates.layout = function (node, gapCm) {
  if (node.t === 'f') return { w: node.w, h: node.h, frames: [{ x: 0, y: 0, w: node.w, h: node.h }] };
  const kids = node.items.map(n => WandTemplates.layout(n, gapCm));
  const g = gapCm * (node.gap == null ? 1 : node.gap);
  const horizontal = node.t === 'row';
  const main = k => (horizontal ? k.w : k.h), cross = k => (horizontal ? k.h : k.w);
  const size = kids.reduce((s, k) => s + main(k), 0) + g * (kids.length - 1);
  const thick = Math.max(...kids.map(cross));
  const frames = [];
  let at = 0;
  for (const k of kids) {
    const a = node.align;
    const off = (a === 'top' || a === 'left') ? 0 : (a === 'bottom' || a === 'right') ? thick - cross(k) : (thick - cross(k)) / 2;
    for (const f of k.frames) {
      frames.push(horizontal ? { x: f.x + at, y: f.y + off, w: f.w, h: f.h } : { x: f.x + off, y: f.y + at, w: f.w, h: f.h });
    }
    at += main(k) + g;
  }
  return horizontal ? { w: size, h: thick, frames } : { w: thick, h: size, frames };
};

/**
 * Lay a TEMPLATE out: its tree at the given gap, or — for templates made
 * of fixed rectangles, and for trees whose sizes only close flush at their
 * own gap — exactly as stored. Returns layout() plus the gap really used.
 */
WandTemplates.layoutOf = function (t, gapCm) {
  const gap = (t.gapAdjustable && gapCm > 0) ? gapCm : t.gapCm;
  if (t.tree) return { ...WandTemplates.layout(t.tree, gap), gap };
  const frames = t.rects.map(([x, y, w, h]) => ({ x, y, w, h }));
  return { w: Math.max(...frames.map(f => f.x + f.w)), h: Math.max(...frames.map(f => f.y + f.h)), frames, gap };
};

/** Number of frames in a tree. */
WandTemplates.count = function (node) {
  return node.t === 'f' ? 1 : node.items.reduce((n, k) => n + WandTemplates.count(k), 0);
};

const _WT_ROUND = v => Math.round(v * 10) / 10;

/**
 * Where a laid-out template goes on the wall.
 * @param {{w:number,h:number,frames:object[]}} lay  from layout()
 * @param {{width:number,height:number}} wall        cm, y down from the top
 * @param {object} [opts]
 *   centreHeightCm  height of the GROUP's centre above the floor (default 150)
 *   above           a zone {x, y, width} to hang over: centred on it,
 *                   lower edge `aboveGapCm` (default 20) above its top
 *   marginCm        smallest distance to the wall's edges (default 5)
 * @returns {{x,y,w,h, frames, fits, notes:string[]}}  x/y = envelope's
 *   top-left on the wall; frames in wall coordinates, rounded to 1 mm
 */
WandTemplates.place = function (lay, wall, opts = {}) {
  const margin = opts.marginCm == null ? 5 : opts.marginCm;
  const notes = [];
  let x, y;
  if (opts.above) {
    const gap = opts.aboveGapCm == null ? 20 : opts.aboveGapCm;
    x = opts.above.x + opts.above.width / 2 - lay.w / 2;
    y = opts.above.y - gap - lay.h;
  } else {
    const centre = opts.centreHeightCm == null ? 150 : opts.centreHeightCm;
    x = (wall.width - lay.w) / 2;
    y = wall.height - centre - lay.h / 2;
  }
  const fits = lay.w + 2 * margin <= wall.width && lay.h + 2 * margin <= wall.height;
  if (!fits) notes.push('Die Vorlage ist grösser als die Wand.');
  // Keep it on the wall where it fits; a group too large stays centred.
  const clamp = (v, size, total) => (size + 2 * margin > total) ? (total - size) / 2 : Math.min(Math.max(v, margin), total - margin - size);
  const cx = clamp(x, lay.w, wall.width), cy = clamp(y, lay.h, wall.height);
  if (fits && (Math.abs(cx - x) > 0.05 || Math.abs(cy - y) > 0.05)) notes.push('An den Wandrand angepasst.');
  return {
    x: _WT_ROUND(cx), y: _WT_ROUND(cy), w: _WT_ROUND(lay.w), h: _WT_ROUND(lay.h), fits, notes,
    frames: lay.frames.map(f => ({ x: _WT_ROUND(cx + f.x), y: _WT_ROUND(cy + f.y), width: f.w, height: f.h })),
  };
};

/** Smallest distance between any two frames of a layout (cm); Infinity for one frame. */
WandTemplates.minGap = function (frames) {
  let min = Infinity;
  for (let i = 0; i < frames.length; i++) for (let j = i + 1; j < frames.length; j++) {
    const a = frames[i], b = frames[j];
    const aw = a.w ?? a.width, ah = a.h ?? a.height, bw = b.w ?? b.width, bh = b.h ?? b.height;
    const dx = Math.max(b.x - (a.x + aw), a.x - (b.x + bw)), dy = Math.max(b.y - (a.y + ah), a.y - (b.y + bh));
    // Overlap on both axes → negative; otherwise the larger separating distance
    // when they face each other, the diagonal distance when they only touch corners.
    const d = (dx <= 0 && dy <= 0) ? Math.max(dx, dy) : (dx > 0 && dy > 0) ? Math.hypot(dx, dy) : Math.max(dx, dy);
    if (d < min) min = d;
  }
  return min;
};

WandTemplates.find = function (id) {
  return (WandTemplates.LIST || []).find(t => t.id === id) || null;
};

/** Templates for a number of pictures, in catalogue order. */
WandTemplates.forCount = function (n) {
  return (WandTemplates.LIST || []).filter(t => t.count === n);
};
