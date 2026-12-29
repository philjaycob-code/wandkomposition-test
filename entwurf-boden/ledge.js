// ============================================================
// WANDKOMPOSITION — Picture ledge ("Bilderleiste")
// ============================================================
// A narrow board pictures STAND on. It is a piece of furniture (furniture.js,
// model 'bilderleiste'), so a keep-clear zone like the others. What is
// different lives here:
//
//   - the top edge of its zone is the surface the pictures stand on; a lip in
//     front of them is not counted
//   - a picture stands on it when its lower edge lies on that edge and its
//     middle is over the board. That is READ from the positions, never saved:
//     undo, variants and deleting the ledge need no extra care
//   - a standing picture has no drill point of its own (hardware.js)
//   - the ledge's own screw holes are known only when the user entered them
//     (params screws, screwDownCm and screwEndCm, or screwAt for uneven
//     distances); the app never guesses them
//   - when the ledge moves, or a standing picture changes its height, the
//     pictures stay on it (follow), except locked ones: they stay on the wall
//
// Pure functions of state; no DOM.
// ============================================================

window.WandLedge = window.WandLedge || {};

WandLedge.MODEL = 'bilderleiste';
WandLedge.TOL_CM = 0.05;
WandLedge.GAP_CM = 3;           // between pictures put on the ledge by the button

WandLedge.is = z => !!(z && z.kind === 'furniture' && z.furniture && z.furniture.model === WandLedge.MODEL);

WandLedge.list = s => (window.WandZones ? WandZones.list(s || window.state) : []).filter(WandLedge.is);

function _wlOver(z, x, width) { const m = x + width / 2; return m >= z.x && m <= z.x + z.width; }

/** The ledge a picture stands on, or null. */
WandLedge.under = function (f, s) {
  return WandLedge.list(s).find(z => Math.abs(f.y + f.height - z.y) <= WandLedge.TOL_CM && _wlOver(z, f.x, f.width)) || null;
};

/** The pictures standing on a ledge, left to right. */
WandLedge.standing = (z, frames) => (frames || []).filter(f => Math.abs(f.y + f.height - z.y) <= WandLedge.TOL_CM && _wlOver(z, f.x, f.width)).sort((a, b) => a.x - b.x);

/** Upper edge a dragged picture snaps to, or null when no ledge is near. */
WandLedge.snapY = function (f, x, y, tol, s) {
  const near = WandLedge.list(s).filter(z => _wlOver(z, x, f.width) && z.y >= f.height).map(z => z.y - f.height)
    .sort((a, b) => Math.abs(a - y) - Math.abs(b - y))[0];
  return near != null && Math.abs(near - y) <= tol ? near : null;
};

/**
 * Put pictures on the nearest ledge, each at the free place closest to where
 * it is now. Changes x and y only; locked pictures are left alone.
 * @returns {{placed:object[], full:object[]}}  full: no room left for these
 */
WandLedge.place = function (frames, s) {
  s = s || window.state;
  const out = { placed: [], full: [] }, ledges = WandLedge.list(s);
  for (const f of [...frames].filter(f => !f.locked).sort((a, b) => a.x - b.x)) {
    const spots = ledges.filter(z => z.y >= f.height && z.width >= f.width).flatMap(z => {
      // Free stretches between the pictures that stand there already.
      let from = z.x;
      const free = [];
      for (const o of WandLedge.standing(z, s.frames.filter(o => o !== f))) { free.push([from, o.x - WandLedge.GAP_CM]); from = Math.max(from, o.x + o.width + WandLedge.GAP_CM); }
      free.push([from, z.x + z.width]);
      // Under a slope where there is room for it, else as it comes (who puts it there says so).
      const y = z.y - f.height, [lo, hi] = window.WandShape && WandShape.slope(s.wall) ? WandShape.between(y, f, 0, s.wall) : [-Infinity, Infinity], fits = free.filter(([a, b]) => b - a >= f.width - 1e-6).map(([a, b]) => [a, b - f.width]);
      const low = fits.map(([a, b]) => [Math.max(a, lo), Math.min(b, hi)]).filter(([a, b]) => a <= b);
      return (low.length ? low : fits).map(([a, b]) => ({ x: Math.max(a, Math.min(b, f.x)), y, high: !low.length }));
    }).sort((p, q) => p.high - q.high || Math.hypot(p.x - f.x, p.y - f.y) - Math.hypot(q.x - f.x, q.y - f.y));
    if (!spots.length) { out.full.push(f); continue; }
    f.x = spots[0].x; f.y = spots[0].y;
    out.placed.push(f);
  }
  return out;
};

/** Note who stands where (after every commit). Not saved; cleared with the solver's memory. */
WandLedge.remember = function (s) {
  const on = {};
  for (const z of WandLedge.list(s)) for (const f of WandLedge.standing(z, s.frames)) {
    on[f.id] = { ledge: z.id, zx: z.x, zy: z.y, zw: z.width, x: f.x, height: f.height };
  }
  s.ui = s.ui || {};
  s.ui._ledge = on;
  s.ui._ledgeMoved = null;
};

/** The locked pictures that stood on a ledge which has moved since the note: they stay on the wall. */
WandLedge.leaves = function (s) {
  const on = (s.ui && s.ui._ledge) || {};
  return s.frames.filter(f => { const m = f.locked && on[f.id], z = m && WandLedge.list(s).find(q => q.id === m.ledge); return z && (z.x !== m.zx || z.y !== m.zy); });
};

/** The ledge that gives this picture its height at the next commit (`follow`), or null: it stood on it after the last one and is not locked. */
WandLedge.holds = function (f, s) {
  const m = !f.locked && s.ui && s.ui._ledge && s.ui._ledge[f.id];
  return (m && WandLedge.list(s).find(z => z.id === m.ledge)) || null;
};

/** Keep pictures on a ledge that moved, or after their height changed. Works from the note, so a drag can be taken back. */
WandLedge.follow = function (s) {
  const on = s.ui && s.ui._ledge;
  if (!on) return;
  for (const f of s.frames) {
    const m = on[f.id], z = m && WandLedge.list(s).find(q => q.id === m.ledge);
    if (!z) continue;
    const moved = z.x !== m.zx || z.y !== m.zy || z.width !== m.zw || s.ui._ledgeMoved === z.id;
    if (f.locked || (!moved && f.height === m.height)) continue;             // a locked picture never moves
    f.y = z.y - f.height;
    if (moved) f.x = m.x + (z.width === m.zw ? z.x - m.zx : 0);          // a longer ledge leaves the pictures where they are
    if (moved) s.ui._ledgeMoved = z.id;                                    // so that Esc brings them back too
  }
};

/** Standing pictures that reach over the end of their ledge (WandChecks failure shape). */
WandLedge.findIssues = function (s, tol = 0) {
  return WandLedge.list(s).flatMap(z => WandLedge.standing(z, s.frames).map(f => ({ f, z, over: Math.max(z.x - f.x, f.x + f.width - z.x - z.width) })))
    .filter(h => h.over > tol).map(({ f, z, over }) => ({ frameIds: [f.id], zoneId: z.id, residual: over,
      message: `${f.name || f.id} ragt ${over.toFixed(1)} cm über das Ende von „${z.label}“.` }));
};

/**
 * Screw holes of a ledge, absolute on the wall (cm): the outer ones `screwEndCm` from each
 * end, the others evenly between (a single one in the middle); with `screwAt` each at its own distance from the left end.
 * All `screwDownCm` below the top edge. [] until every value is entered and fits the ledge.
 */
WandLedge.screws = function (z) {
  const P = (WandLedge.is(z) && z.furniture.params) || {}, n = P.screws, end = P.screwEndCm, down = P.screwDownCm;
  if (!(n >= 1) || down == null) return [];
  if (P.screwAt) {
    const at = P.screwAt.slice(0, n);
    return at.length === n && at.every(v => v != null && v <= z.width) && new Set(at).size === n ? at.sort((a, b) => a - b).map(v => ({ x: z.x + v, y: z.y + down })) : [];
  }
  if (n === 1) return [{ x: z.x + z.width / 2, y: z.y + down }];
  if (end == null || 2 * end >= z.width) return [];
  return Array.from({ length: n }, (_, i) => ({ x: z.x + end + i * (z.width - 2 * end) / (n - 1), y: z.y + down }));
};

/** Ledges as the checks see frames (zones.js findIssues): no area, only their holes (`ledge`: how large it is, for the question whether it lies whole in a niche); none for one that hangs already. */
WandLedge.asFrames = (s, only) => WandLedge.list(s).filter(z => !only || only(z)).map(z => ({ id: z.id, name: z.label, x: z.x, y: z.y, width: 0, height: 0, ledge: { width: z.width, height: z.height }, drillPoints: window.WandExport && WandExport.hangs && WandExport.hangs(z, s) ? [] : WandLedge.screws(z) }))
  .filter(f => f.drillPoints.length);

/** Without entered holes the app cannot check them: say so wherever holes are checked. */
WandLedge.SCREWS = 'Die Löcher der Bilderleiste sind nicht geprüft, die App kennt ihre Lage nicht: dort jede Stelle mit dem Ortungsgerät prüfen. Trag sie bei der Leiste ein, dann prüft die App sie mit.';

/** For the exports: how to put up the ledges the pictures of this model stand on. Text lines. */
WandLedge.notes = function (model, len) {
  const W = model.wall.widthMm, H = model.wall.heightMm;
  return (model.ledges || []).map(l => l.noDrill ? `„${l.label}“ noch nicht montieren: zuerst in der App verschieben, dann neu drucken.` : (l.drillPoints || []).length
    ? `Zuerst „${l.label}“ montieren: Oberkante ${len(H - l.yMm)} über dem Boden, linkes Ende ${len(l.xMm)} von links. Ihre ${l.drillPoints.length} Löcher stehen in der Tabelle (L).`
    : `Zuerst „${l.label}“ montieren: Oberkante ${len(H - l.yMm)} über dem Boden, linkes Ende ${len(l.xMm)} von links, rechtes Ende ${len(W - l.xMm - l.widthMm)} von rechts. `
    + 'Löcher nach der Anleitung der Leiste, auch dort vorher mit dem Ortungsgerät prüfen.' + (l.elsewhere ? ` ${WandExport.ELSEWHERE}.` : ''));      // with screws its rows say it (riskNotes)
};
