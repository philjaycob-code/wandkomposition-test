// ============================================================
// WANDKOMPOSITION — templates that arrange the pictures that are there
// (job 35; Zuhause, Gratis; owner 25.12. and 28.12.2026)
// ============================================================
// A template reckons with the real pictures and their sizes: any number works,
// none goes, no size changes. A tap arranges, another card changes over, the
// same one again brings back what was. All of it is ONE step of undo as long as
// nothing else was changed in between.
//
// What stays where it is and is gone round: locked pictures, pictures that hang
// already, pictures on a ledge; doors, windows, switches, furniture with their
// distance; the slope and the line of the stairs. With several pictures chosen
// only those are arranged. Rules and groups of an arranged picture are taken
// off, and the message says so (owner: "Regeln lösen").
//
// The place is exact, not tried out: for every height the widths where some
// picture would touch something are cut out, and the nearest free spot counts.
// Not on a wall with a gallery rail (job 79). The sheet: home-ideas.js.
// ============================================================

window.WandArrange = window.WandArrange || {};
WandArrange.GAPS = [3, 5, 6, 8, 12];
WandArrange.gap = 6;
WandArrange.place = null;                                       // null = the obvious one; 'wall' | 'over'
WandArrange.NAMES = { stairs: 'Treppe', tv: 'Um den Fernseher', cloud: 'Wolke', centre: 'Grosse Mitte', two: 'Zwei Reihen', grid: 'Raster', row: 'Reihe', line: 'Auf einer Linie' };
const _waEDGE = 5;                                              // cm to the edges of the wall

const _waSnap = () => getSnapshot();
/** Does the last arrangement still stand as it was laid? */
WandArrange.fresh = () => !!WandArrange._last && WandArrange._last.after === state.history[state.historyIndex] && WandArrange._last.after === _waSnap();

/** The pictures that may go, in the order they hung before: left to right. */
WandArrange.pictures = function () {
  if (window.WandRail && WandRail.isRail(state)) return [];
  const last = WandArrange.fresh() ? WandArrange._last : null;
  if (last) return last.was.map(q => ({ ...getFrame(q.id), x: q.x, y: q.y }));
  const some = (WandArrange._only || [...(state.selectedFrameIds || [])]).filter(id => getFrame(id)),      // _only: chosen when "Ideen" was opened, which takes the choice away
    only = some.length > 1 ? new Set(some) : null;
  return state.frames.filter(f => (!only || only.has(f.id)) && !f.locked && !WandExport.hangs(f, state) && !(window.WandLedge && WandLedge.under(f, state))
    && !((getGroupForFrame(f.id) || {}).locked)).sort((a, b) => a.x + a.width / 2 - b.x - b.width / 2 || a.y - b.y);
};

// ---- The arrangements: boxes round (0, 0), { id, x, y, w, h } ----

const _waHit = (a, b, g) => a.x < b.x + b.w + g - 0.01 && a.x + a.w > b.x - g + 0.01 && a.y < b.y + b.h + g - 0.01 && a.y + a.h > b.y - g + 0.01;
const _waSum = (L, k, g) => L.reduce((s, f) => s + f[k], 0) + g * (L.length - 1);
const _waRow = (L, g, y) => { let x = -_waSum(L, 'w', g) / 2; return L.map(f => { const q = { ...f, x, y: y(f) }; x += f.w + g; return q; }); };
const _waArea = L => [...L].sort((a, b) => b.w * b.h - a.w * a.h);

const _WA = {
  row: { min: 2, lay: (L, g) => _waRow(L, g, f => -f.h / 2) },
  line: { min: 2, lay: (L, g) => _waRow(L, g, f => -f.h) },
  two: { min: 4, lay: (L, g) => {
    const A = [], B = [], n = f => L.indexOf(f);
    let a = 0, b = 0;
    for (const f of [...L].sort((p, q) => q.w - p.w)) if (a <= b) { A.push(f); a += f.w; } else { B.push(f); b += f.w; }
    return [..._waRow(A.sort((p, q) => n(p) - n(q)), g, f => -g / 2 - f.h), ..._waRow(B.sort((p, q) => n(p) - n(q)), g, () => g / 2)];
  } },
  // Columns of like widths, the widest in the middle. Tried with several numbers of columns.
  grid: { min: 4, tries: L => { const n = Math.ceil(Math.sqrt(L.length)); return [n, n + 1, n - 1, n + 2].filter(c => c > 1 && c <= L.length); }, lay: (L, g, c) => {
    const rows = Math.ceil(L.length / c), o = [...L].sort((a, b) => b.w - a.w), C = [];
    for (let i = 0; i < o.length; i += rows) C.push(o.slice(i, i + rows).sort((a, b) => b.h - a.h));
    const big = C.shift();
    C.splice(Math.floor(C.length / 2), 0, big);
    const cw = C.map(k => Math.max(...k.map(f => f.w))), rh = Array.from({ length: rows }, (_, i) => Math.max(...C.map(k => (k[i] ? k[i].h : 0))));
    let x = 0;
    return C.flatMap((k, a) => { let y = 0; const q = k.map((f, i) => { const e = { ...f, x: x + (cw[a] - f.w) / 2, y: y + (rh[i] - f.h) / 2 }; y += rh[i] + g; return e; }); x += cw[a] + g; return q; });
  } },
  // The largest in the middle, the others stacked on both sides up to a height.
  centre: { min: 3, tries: () => [0, 110, 130, 150, 75], lay: (L, g, most) => {
    const [m, ...rest] = _waArea(L), lim = most || Math.max(m.h * 1.35, 90), out = [{ ...m, x: -m.w / 2, y: -m.h / 2 }], S = [[], []];
    rest.forEach((f, i) => S[i % 2].push(f));
    S.forEach((F, side) => {
      let x = m.w / 2 + g, i = 0;
      while (i < F.length) {
        const Z = []; let h = 0;
        while (i < F.length && (!Z.length || h + g + F[i].h <= lim)) { h += (Z.length ? g : 0) + F[i].h; Z.push(F[i++]); }
        const w = Math.max(...Z.map(f => f.w));
        let y = -h / 2;
        for (const f of Z) { out.push({ ...f, x: side ? -x - f.w : x, y }); y += f.h + g; }
        x += w + g;
      }
    });
    return out;
  } },
  // One after the other as near to the middle as it goes.
  cloud: { min: 4, lay: (L, g) => {
    const o = _waArea(L), P = [{ ...o[0], x: -o[0].w / 2, y: -o[0].h / 2 }];
    for (const f of o.slice(1)) {
      let best = null;
      for (const p of P) for (const t of [0, 0.5, 1]) for (const s of [0, 1, 2, 3]) {
        const q = { ...f, x: s === 0 ? p.x + p.w + g : s === 1 ? p.x - g - f.w : p.x + (p.w - f.w) * t, y: s === 2 ? p.y + p.h + g : s === 3 ? p.y - g - f.h : p.y + (p.h - f.h) * t };
        if (P.some(r => _waHit(q, r, g - 0.05))) continue;
        const A = [...P, q], x0 = Math.min(...A.map(r => r.x)), x1 = Math.max(...A.map(r => r.x + r.w)), y0 = Math.min(...A.map(r => r.y)), y1 = Math.max(...A.map(r => r.y + r.h));
        const k = Math.hypot((q.x + q.w / 2) / 1.25, q.y + q.h / 2) + 0.25 * (x1 - x0 + y1 - y0);
        if (!best || k < best.k) best = { k, q };
      }
      P.push(best.q);
    }
    return P;
  } },
};

// ---- Where it goes ----

/** The narrower of the plan's and the measured width: what fits there fits on both. */
const _waW = () => Math.min(state.wall.width, (state.wall.mounting && state.wall.mounting.width) || Infinity);
const _waTv = () => WandZones.list(state).find(z => z.kind === 'furniture' && z.furniture && z.furniture.model === 'tv') || null;
const _waOver = () => WandHang.over();
WandArrange.places = () => (isStaircaseWall() || !_waOver() ? ['wall'] : ['over', 'wall']);
const _waPlace = () => { const all = WandArrange.places(); return all.includes(WandArrange.place) ? WandArrange.place : all[0]; };

/** Everything no picture may touch, as boxes with their distance already in them. `moving`: the ids that are arranged. */
function _waTaken(moving) {
  const g = WandArrange.gap, H = state.wall.height, W = state.wall.width, out = [];
  for (const f of state.frames) if (!moving.has(f.id)) out.push({ x: f.x - g, y: f.y - g, w: f.width + 2 * g, h: f.height + 2 * g });
  for (const z of WandZones.list(state)) if (WandZones.kindOf(z).blocks === 'frame' || WandZones.kindOf(z).reach || z.kind === 'furniture') { const r = WandZones.expanded(z); out.push({ x: r.x, y: r.y, w: r.width, h: r.height }); }
  const step = 2;                                               // cm: slope and stairs as narrow strips, the worse end of each
  if (WandShape.slope(state.wall)) for (const wall of new Set([state.wall, WandMounting.asMeasured(state).wall])) for (let x = 0; x < W; x += step) {
    const low = Math.max(WandShape.ceilingY(wall, x), WandShape.ceilingY(wall, x + step));
    if (low > 0) out.push({ x, y: -H, w: step, h: H + low + WandShape.slope(wall).gap });      // as far from the slope as is set for it
  }
  if (isStaircaseWall()) for (let x = 0; x < W; x += step) {
    const at = [x, x + step].filter(isXWithinStaircaseSegment).map(getYOnStaircaseSafetyLine);
    if (at.length) out.push({ x, y: Math.min(...at), w: step, h: 3 * H });
  }
  return out;
}

/** The free spot for the whole arrangement nearest to where it belongs; null: there is none. */
function _waSeat(Q, taken) {
  const W = _waW(), H = state.wall.height, x0 = Math.min(...Q.map(q => q.x)), y0 = Math.min(...Q.map(q => q.y)), N = Q.map(q => ({ ...q, x: q.x - x0, y: q.y - y0 }));
  const w = Math.max(...N.map(q => q.x + q.w)), h = Math.max(...N.map(q => q.y + q.h)), maxX = W - _waEDGE - w, maxY = H - _waEDGE - h;
  if (maxX < _waEDGE || maxY < _waEDGE) return null;
  const over = _waPlace() === 'over' ? _waOver() : null, gx = (over ? over.x + over.width / 2 : W / 2) - w / 2, gy = over ? over.y - WandTemplates.RULES.aboveFurnitureCm - h : H - WandCentreLine.get(state) - h / 2;
  const kx = over ? 3 : 0.35, ky = over ? 1.5 : 1;
  let best = null;
  for (let y = _waEDGE; y <= maxY + 1e-6; y += 0.5) {
    const cy = Math.abs(y - gy) * ky;
    if (best && cy >= best.k) continue;
    const cut = [];
    for (const n of N) for (const t of taken) if (n.y + y < t.y + t.h - 0.01 && n.y + y + n.h > t.y + 0.01) cut.push([t.x - n.x - n.w, t.x + t.w - n.x]);
    cut.sort((a, b) => a[0] - b[0]);
    let from = _waEDGE;
    const free = [];
    for (const [a, b] of cut) { if (a > from + 1e-6) free.push([from, Math.min(a, maxX)]); from = Math.max(from, b); if (from > maxX) break; }
    if (from <= maxX + 1e-6) free.push([from, maxX]);
    for (const [a, b] of free) {
      const lo = Math.ceil(a * 10 - 1e-6) / 10, hi = Math.floor(b * 10 + 1e-6) / 10;
      if (lo > hi) continue;
      const x = Math.max(lo, Math.min(hi, Math.round(gx * 10) / 10)), k = cy + Math.abs(x - gx) * kx;
      if (!best || k < best.k - 1e-9) best = { k, x, y };
    }
  }
  return best && N.map(n => ({ ...n, x: n.x + best.x, y: n.y + best.y }));
}

/** Along the stairs: each middle as high above its step as eye height, the group in the middle of the stairs. */
function _waStairs(L, g) {
  const sc = state.wall.staircase, a = Math.min(sc.startXcm, sc.endXcm), b = Math.max(sc.startXcm, sc.endXcm);
  let x = (Math.max(a, 0) + Math.min(b, _waW())) / 2 - _waSum(L, 'w', g) / 2;
  return L.map(f => {
    const q = { ...f, x, y: getStaircaseYAtX(x + f.w / 2) - WandStairs.CENTRE_CM - f.h / 2 };
    q.y += Math.min(0, getDeltaToMoveFrameToStaircaseSafetyLine({ ...getFrame(f.id), x: q.x, y: q.y }));
    x += f.w + g;
    return q;
  });
}

/** Left and right of the television, from six pictures on also above it. */
function _waAround(L, g) {
  const r = WandZones.expanded(_waTv()), o = [...L].sort((a, b) => a.w - b.w), n = L.length > 5 ? Math.round(L.length / 3) : 0, top = o.slice(0, n), S = [[], []], hs = [0, 0], out = [], mid = r.x + r.width / 2;
  for (const f of o.slice(n).sort((a, b) => b.h - a.h)) { const k = hs[0] <= hs[1] ? 0 : 1; S[k].push(f); hs[k] += f.h + g; }
  const wide = n ? _waSum(top, 'w', g) : 0, half = Math.max(r.width / 2, wide ? wide / 2 + g : 0);
  let x = mid - wide / 2;
  for (const f of top) { out.push({ ...f, x, y: r.y - f.h }); x += f.w + g; }
  S.forEach((k, side) => { let y = r.y + r.height; for (const f of k) { y -= f.h; out.push({ ...f, x: side ? mid + half : mid - half - f.w, y }); y -= g; } });
  return out;
}

/** One arrangement on this wall: boxes, null when it has no room, undefined when it is none for these pictures. */
WandArrange.lay = function (id, L = WandArrange.pictures(), taken = null) {
  const g = WandArrange.gap, box = L.map(f => ({ id: f.id, w: f.width, h: f.height }));
  if (L.length < 2) return undefined;
  const not = taken || _waTaken(new Set(L.map(f => f.id)));
  if (id === 'stairs' || id === 'tv') {
    if (id === 'stairs' ? !isStaircaseWall() : !_waTv()) return undefined;
    const Q = id === 'stairs' ? _waStairs(box, g) : _waAround(box, g), W = _waW(), H = state.wall.height;
    const ok = Q.every(q => q.x >= _waEDGE - 0.01 && q.y >= _waEDGE - 0.01 && q.x + q.w <= W - _waEDGE + 0.01 && q.y + q.h <= H - _waEDGE + 0.01 && (id === 'stairs' ? _waClear(q, not) : !not.some(t => _waHit(q, t, 0))));
    return ok ? Q : null;
  }
  const p = _WA[id];
  if (L.length < p.min) return undefined;
  for (const t of p.tries ? p.tries(box) : [0]) { const Q = _waSeat(p.lay(box, g, t), not); if (Q) return Q; }
  return null;
};
/** On the stairs the strips are coarser than the line itself: there the app's own question counts. */
const _waClear = (q, taken) => !taken.some(t => t.h < 3 * state.wall.height && _waHit(q, t, 0)) && !getFrameStaircaseViolation({ ...getFrame(q.id), x: q.x, y: q.y - 0.02 });

/** The cards: { id, name, frames | null }, what has no room last. Reckoned once for one wall. */
WandArrange.cards = function () {
  const L = WandArrange.pictures();
  if (L.length < 2) return [];
  const w = state.wall, moving = new Set(L.map(f => f.id));
  const key = JSON.stringify([WandArrange.gap, _waPlace(), WandCentreLine.get(state), L.map(f => [f.id, f.x, f.y, f.width, f.height]), state.frames.filter(f => !moving.has(f.id)).map(f => [f.x, f.y, f.width, f.height]), w.width, w.height, w.slope, w.staircase, w.type, w.mounting && w.mounting.width, WandZones.list(state)]);
  if (!WandArrange._cards || WandArrange._cards.key !== key) {
    const taken = _waTaken(moving);
    WandArrange._cards = { key, list: Object.keys(WandArrange.NAMES).map(id => ({ id, name: WandArrange.NAMES[id], boxes: WandArrange.lay(id, L, taken) })).filter(c => c.boxes !== undefined).sort((a, b) => !a.boxes - !b.boxes) };
  }
  return WandArrange._cards.list;
};

/** Back to what was before the arrangement, without a step of its own. */
function _waBack() {
  state.historyIndex--;
  restoreSnapshot(state.history[state.historyIndex]);
}

/** @returns {boolean} laid */
WandArrange.apply = function (id) {
  const fresh = WandArrange.fresh(), last = WandArrange._last;
  if (fresh && last.id === id && !WandArrange._again) { WandArrange._last = null; undo(); WandImagePool._toast('Wieder wie vorher.'); return true; }
  const card = WandArrange.cards().find(c => c.id === id);
  if (!card || !card.boxes) { WandImagePool._toast(`„${WandArrange.NAMES[id]}“ hat hier keinen Platz.`); return false; }
  const seen = _framePlaces(), boxes = card.boxes;
  if (fresh) _waBack();
  const ids = new Set(boxes.map(b => b.id)), was = fresh ? last.was : WandArrange.pictures().map(f => ({ id: f.id, x: f.x, y: f.y })), tied = c => ids.has(c.frameA) || ids.has(c.frameB);
  const rules = state.constraints.filter(tied).length, groups = (state.groups || []).filter(g => g.frameIds.some(i => ids.has(i))).length, lines = (state.guideLocks || []).filter(l => ids.has(l.frameId)).length
    + state.frames.filter(f => ids.has(f.id) && f.staircaseLineLocked).length;
  state.constraints = state.constraints.filter(c => !tied(c));
  if (state.guideLocks) state.guideLocks = state.guideLocks.filter(l => !ids.has(l.frameId));
  for (const g of state.groups || []) g.frameIds = g.frameIds.filter(i => !ids.has(i));
  cleanupInvalidGroups();
  for (const b of boxes) { const f = getFrame(b.id); f.x = Math.round(b.x * 100) / 100; f.y = Math.round(b.y * 100) / 100; if (f.staircaseLineLocked) f.staircaseLineLocked = false; }
  saveToHistory();
  WandArrange._last = { id, was, after: state.history[state.historyIndex] };
  refreshUI();
  _flyBack(seen);
  if (!fresh) WandImagePool.showUndoToast(rules || groups || lines ? 'Bilder geordnet. Verbindungen und Gruppen sind dabei gelöst.' : `${boxes.length} Bilder geordnet.`, () => undo(), 9000);
  return true;
};
/** Another gap or place: what lies there follows at once. Has it no room so, the pictures stay and the app says it. */
WandArrange.set = function (what, to) {
  const was = WandArrange[what], fresh = WandArrange.fresh(), id = fresh && WandArrange._last.id;
  WandArrange[what] = to;
  if (!fresh) return;
  WandArrange._again = true;
  try { if (!WandArrange.apply(id)) WandArrange[what] = was; } finally { WandArrange._again = false; }
};
