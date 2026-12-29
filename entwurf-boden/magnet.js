// ============================================================
// NOKKOU – the magnet knows the furniture too (Zuhause, Gratis)
// ============================================================
// Pictures used to click onto pictures and the wall only, furniture onto the wall's edges only.
// Here the two know each other: edges, middles and equal distances count in both directions
// (owner: "prüfe ob die magnet funktion drin ist"; plan: Eine Wand statt Wand und Lupe).
// In "Dein Raum" only what is built in and the wall pull, also at the corners (job 32).
// The Galerie keeps its own way: WandMagnet.on() is false there.
// ============================================================

window.WandMagnet = window.WandMagnet || {};

/** Far out on a phone 8 px are 9 cm: with the furniture's lines too, nothing could be put down freely. */
WandMagnet.MAX_CM = 4;

WandMagnet.on = () => !!(window.WandHome && WandHome.on());

WandMagnet.tol = function () { const t = snapToleranceCm(); return WandMagnet.on() ? Math.min(t, WandMagnet.MAX_CM) : t; };

/** Furniture, windows, doors, outlets … as boxes {id, x, y, width, height}; none in the Galerie. */
WandMagnet.things = () => (WandMagnet.on() && window.WandZones ? WandZones.list(state) : []);

/**
 * An edge or a middle pulls, and an equal distance pulls elsewhere: the nearer one to the finger wins, so the
 * picture never leaves the line that is drawn for it. Equal places keep both.
 * @returns {'both'|'gap'|'line'}
 */
WandMagnet.choose = function (raw, line, gap) {
  if (Math.abs(line - gap) < 0.05) return 'both';
  return Math.abs(gap - raw) < Math.abs(line - raw) ? 'gap' : 'line';
};

/** Best line for a box edge or middle along one axis: {pos, guide} or null. `lines`: numbers. */
function _wmLine(v, size, lines, tol, max) {
  let best = null;
  for (const at of lines) for (const off of [0, size / 2, size]) {
    const pos = at - off, d = Math.abs(pos - v);
    if (d <= tol && pos >= -0.01 && pos + size <= max + 0.01 && (!best || d < best.d - 1e-9)) best = { pos, guide: at, d };
  }
  return best;
}

/** The same distance to the neighbour on both sides (Zuhause), in the shape smart-spacing.js draws. */
WandMagnet.halfway = function (box, others) {
  if (!WandMagnet.on()) return [];
  const tol = WandMagnet.tol(), out = [];
  for (const [direction, s, e, lo, hi] of [['horizontal', 'left', 'right', 'top', 'bottom'], ['vertical', 'top', 'bottom', 'left', 'right']]) {
    const beside = others.filter(o => o[lo] < box[hi] && o[hi] > box[lo]);
    const a = beside.filter(o => o[e] <= box[s] + tol).sort((p, q) => q[e] - p[e])[0];
    const b = beside.filter(o => o[s] >= box[e] - tol).sort((p, q) => p[s] - q[s])[0];
    if (!a || !b) continue;
    const size = box[e] - box[s], gap = (b[s] - a[e] - size) / 2, at = a[e] + gap, d = Math.abs(at - box[s]);
    if (gap < 1 || gap > 100 || d > tol) continue;
    const mid = o => (Math.max(box[lo], o[lo]) + Math.min(box[hi], o[hi])) / 2, flat = direction === 'horizontal';
    const me = { ...box, [s]: at, [e]: at + size };
    out.push({
      id: `ss_half_${direction}`, direction, gapCm: gap, matchedGapCm: gap, deltaCm: d,
      sourcePair: { frameAId: box.id, frameBId: b.id }, targetPair: { frameAId: a.id, frameBId: box.id },
      snapX: flat ? at : null, snapY: flat ? null : at,
      sourceGap: flat ? { direction, gapCm: gap, leftBox: me, rightBox: b, midY: mid(b) } : { direction, gapCm: gap, topBox: me, bottomBox: b, midX: mid(b) },
      targetGapLine: flat ? { x1: a[e], y1: mid(a), x2: at, y2: mid(a) } : { x1: mid(a), y1: a[e], x2: mid(a), y2: at },
    });
  }
  return out;
};

/** "Dein Raum" (job 32): the pictures and the furniture are at rest there and pale, so they pull nothing. Their ids; none elsewhere. */
WandMagnet.resting = () => (window.WandRoomPage && WandRoomPage.on ? [...state.frames, ...WandMagnet.things().filter(z => !WandZones.builtIn(z))].map(o => o.id) : []);

/**
 * "Dein Raum": a corner is pulled. Its edges click onto the edges and middles of the other built-in things and onto the middle of the wall; the wall's
 * own edges have caught before (zoneDragRect). `r` is changed. `low`: its lower edge does not move (a door). Gives the lines to be drawn.
 */
WandMagnet.pullCorner = function (z, r, handle, low) {
  const tol = WandMagnet.tol(), W = state.wall.width, H = state.wall.height, rest = new Set([z.id, ...WandMagnet.resting()]), out = { guideX: null, guideY: null };
  const others = WandMagnet.things().filter(o => !rest.has(o.id)), round = v => Math.round(v * 10) / 10;
  const near = (v, max, lines) => (v < 0.05 || v > max - 0.05 ? null : lines.filter(at => Math.abs(at - v) <= tol).sort((a, b) => Math.abs(a - v) - Math.abs(b - v))[0] ?? null);
  const xs = [W / 2, ...others.flatMap(o => [o.x, o.x + o.width / 2, o.x + o.width])], ys = [H / 2, ...others.flatMap(o => [o.y, o.y + o.height / 2, o.y + o.height])];
  const right = r.x + r.width, bottom = r.y + r.height, four = v => Math.round(v * 1e4) / 1e4;
  if (handle.includes('w')) { const at = near(r.x, W, xs); if (at !== null && right - at >= 1) { r.x = round(at); r.width = four(right - r.x); out.guideX = at; } }
  if (handle.includes('e')) { const at = near(right, W, xs); if (at !== null && at - r.x >= 1) { r.width = four(round(at) - r.x); out.guideX = at; } }
  if (handle.includes('n')) { const at = near(r.y, H, ys); if (at !== null && bottom - at >= 1) { r.y = round(at); r.height = four(bottom - r.y); out.guideY = at; } }
  if (handle.includes('s') && !low) { const at = near(bottom, H, ys); if (at !== null && at - r.y >= 1) { r.height = four(round(at) - r.y); out.guideY = at; } }
  return out;
};

/** A piece of furniture being moved (zones-ui.js): where it clicks in. `carried`: pictures that move with it, `orig`: where it stood. */
WandMagnet.pullZone = function (z, x, y, carried, orig) {
  const tol = WandMagnet.tol(), W = state.wall.width, H = state.wall.height, w = z.width, h = z.height;
  const skip = new Set([z.id, ...carried, ...WandMagnet.resting()]);
  const others = [...state.frames, ...WandMagnet.things()].filter(o => !skip.has(o.id));
  const out = { x, y, guideX: null, guideY: null, suggestions: [] };
  // The wall's edges first: a sofa that stands on the floor stays there, whatever hangs near its height.
  const near = snapToleranceCm();                                        // the wall catches from as far as it always did
  const wall = (v, size, max) => (Math.abs(max - size - v) <= near ? { pos: max - size, guide: max } : Math.abs(v) <= near ? { pos: 0, guide: 0 } : null);
  const wx = wall(x, w, W), wy = wall(y, h, H);
  const lx = wx || _wmLine(x, w, [W / 2, ...others.flatMap(o => [o.x, o.x + o.width / 2, o.x + o.width])], tol, W);
  const ly = wy || _wmLine(y, h, [H / 2, ...others.flatMap(o => [o.y, o.y + o.height / 2, o.y + o.height])], tol, H);
  if (lx) { out.x = lx.pos; out.guideX = lx.guide; }
  if (ly) { out.y = ly.pos; out.guideY = ly.guide; }
  if (wx && Math.abs(orig.x - wx.pos) < 0.05) out.guideX = null;           // it stood there already: nothing to announce
  if (wy && Math.abs(orig.y - wy.pos) < 0.05) out.guideY = null;
  ensureSmartSpacingState();
  if (!isSmartSpacingEnabled()) return out;
  const box = { id: z.id, left: out.x, top: out.y, right: out.x + w, bottom: out.y + h, width: w, height: h };
  const gap = findSmartSpacingSuggestionsForBox(box, skip);
  if (gap.bestH && !wx && gap.bestH.snapX >= 0 && gap.bestH.snapX + w <= W) {
    const c = lx ? WandMagnet.choose(x, lx.pos, gap.bestH.snapX) : 'gap';
    if (c === 'gap') { out.x = gap.bestH.snapX; out.guideX = null; }
    if (c !== 'line') out.suggestions.push(gap.bestH);
  }
  if (gap.bestV && !wy && gap.bestV.snapY >= 0 && gap.bestV.snapY + h <= H) {
    const c = ly ? WandMagnet.choose(y, ly.pos, gap.bestV.snapY) : 'gap';
    if (c === 'gap') { out.y = gap.bestV.snapY; out.guideY = null; }
    if (c !== 'line') out.suggestions.push(gap.bestV);
  }
  return out;
};

const _wmHeld = (boxes, r) => boxes.some(b => _overlapDepth(b, r) > _DROP_TOL);

/**
 * Windows, doors and the like keep a margin where no picture stays (settleDrop in app.js). It asks where the pictures would
 * come to lie when let go now (`_nearestFree`). As near to the finger as any other line catches from, they click onto that
 * place. Deeper in the margin and over the opening they follow the finger along the axes on which they will be moved, and no
 * line is drawn there that would not hold. Several pictures lose the lines of both axes there: searching the place of a
 * big block at every move of the finger would slow the drag down on a phone.
 * @param {{id, x, y, width, height}[]} boxes  the pictures that move, where they would hang
 * @param {number} pullX  how far a magnet has pulled them from the finger already
 * @returns {{dx, dy, offX, offY, guideX, guideY}|null}  the way, the axes whose lines go (settle), the lines of the margin
 */
WandMagnet.offMargin = function (boxes, pullX = 0, pullY = 0) {
  if (!WandMagnet.on() || !window.WandZones) return null;
  const open = _dropOpenings(), rects = open.map(WandZones.expanded), g = state.snapGuides;
  if (!rects.some(r => _wmHeld(boxes, r))) return null;
  const over = open.some(z => _wmHeld(boxes, z));
  if (over && !pullX && !pullY && g.x === null && g.y === null) return null;          // nothing pulls: it passes
  const tol = WandMagnet.tol(), many = boxes.length > 1;
  const way = many && over ? null : _nearestFree(boxes, '', false, many ? Math.hypot(tol + Math.abs(pullX), tol + Math.abs(pullY)) : Infinity);
  if (!way && !many) return null;
  const near = !!way && !over && (!way.dx || Math.abs(way.dx + pullX) <= tol) && (!way.dy || Math.abs(way.dy + pullY) <= tol);
  const line = (d, p, size) => {                                                      // the edge of a margin they lie on then
    if (!near || !d) return null;
    for (const r of rects) for (const at of [r[p], r[p] + r[size]]) if (boxes.some(b => Math.abs(b[p] + d - at) < 0.01 || Math.abs(b[p] + d + b[size] - at) < 0.01)) return at;
    return null;
  };
  if (many && !near) return { dx: -pullX, dy: -pullY, offX: 1, offY: 1, guideX: null, guideY: null };
  return { dx: near ? way.dx : way.dx ? -pullX : 0, dy: near ? way.dy : way.dy ? -pullY : 0, offX: way.dx, offY: way.dy, guideX: line(way.dx, 'x', 'width'), guideY: line(way.dy, 'y', 'height') };
};

/** After rules, slope and stairs had their say: pictures that will still slide off a window show no line on the way they will go. */
WandMagnet.keepTrue = function (frames) {
  const g = state.snapGuides, sp = state.smartSpacing;
  if (!WandMagnet.on() || !window.WandZones || (g.x === null && g.y === null && !(sp && sp.activeSnap))) return;
  if (!_dropOpenings().some(z => _wmHeld(frames, WandZones.expanded(z)))) return;
  if (frames.length > 1) { WandMagnet.settle(1, 1); return; }                         // as in offMargin
  const way = _nearestFree(frames), ids = new Set(frames.map(f => f.id));
  if (!way) return;                                                                   // it stays where it is
  if (state.constraints.some(c => c.enabled !== false && WandRules.referencesAny(c, ids))) WandMagnet.settle(1, 1);      // a rule may turn the way (settleDrop)
  else WandMagnet.settle(way.dx, way.dy);
};

/** The rules may push a picture off the line it clicked onto (10 cm above a sofa): then the line and the distance go too.
 *  `everywhere`: in the Galerie as well (a block that stops at the wall's edge, app.js). */
WandMagnet.settle = function (dx, dy, everywhere) {
  if (!everywhere && !WandMagnet.on()) return;
  const sp = state.smartSpacing, off = { horizontal: Math.abs(dx) > 0.05, vertical: Math.abs(dy) > 0.05 };
  if (off.horizontal) state.snapGuides.x = null;
  if (off.vertical) state.snapGuides.y = null;
  if (!(off.horizontal || off.vertical)) return;
  const g = state._activeGuideSnap;                                      // the guide line's own highlight and its small label
  if (g) {
    const left = { snapX: off.horizontal ? null : g.snapX, snapY: off.vertical ? null : g.snapY };
    state._activeGuideSnap = left.snapX || left.snapY ? left : null;
    if (!state._activeGuideSnap && window.hideGuideSnapTooltip) hideGuideSnapTooltip();
  }
  if (!sp) return;
  sp.currentSuggestions = (sp.currentSuggestions || []).filter(s => !off[s.direction]);
  const a = sp.activeSnap;
  if (a) sp.activeSnap = { snappedH: off.horizontal ? null : a.snappedH, snappedV: off.vertical ? null : a.snappedV };
};

/** Nothing pulls any more: lines and distances go. */
WandMagnet.clear = function () {
  state.snapGuides = { x: null, y: null };
  if (window.clearSmartSpacingFull) clearSmartSpacingFull();
};
