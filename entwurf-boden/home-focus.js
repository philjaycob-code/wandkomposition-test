// ============================================================
// WANDKOMPOSITION — "Ganz" and "Fokus": one wall, two ways to look
// ============================================================
// Zuhause and Gratis. The chosen picture or piece of furniture carries its
// figures on the wall itself; there is no second, magnified copy of it.
//
//   Ganz    the whole wall. Lines to all four walls (job 36), a figure only where its line has a free gap for it; all four
//           stand in the sheet, under "Lage" (home-card.js, zones-ui.js).
//   Fokus   the chosen thing large, with what is around it. Figures: to the
//           nearest neighbour on each side (pictures, furniture, windows …),
//           else to the wall's edge. Where a neighbour stands between, a second line leads to the wall and has its figure
//           beyond the neighbour; where that is off the screen, the line leaves the picture at its corner and passes the
//           neighbour, so both figures can be read (`data-focus-wall`). No line crosses another picture. A figure between two pictures can be
//           tapped and changed, as before (.gap-label-click, app.js).
//
// "Näher zeigt mehr" (job 36): a chosen picture that was pulled large shows after letting go what "Fokus" shows. Its own
// flag (`near`), never `on`: with `on` the view would follow by itself. Pulled smaller, the figures to the walls come back.
//
// "Dein Raum" (job 32): what is chosen there, and only that: what is built in, and the stairs, which are no zone
// (`WandRoomPage.aim`). Two buttons lead to the thing before and after it (`WandRoomPage.walk`). Figures only to what the
// sheet does not say: the nearest built-in thing, a slope beside it, a step; while it is dragged all four.
//
// Two quick taps on the chosen thing go there and back, or the button, which stands where the thing is chosen (job 51): in the
// small bar of a picture, in the bar of furniture, in the line of several pictures, in "Dein Raum" over the wall (`#rp-focus`).
// While it is dragged the figures follow; near the edge of the screen the
// view moves along. Choosing something else takes the view there; choosing
// nothing ends it. Nothing here is saved: the view is state.view.
// ============================================================

window.WandFocus = window.WandFocus || {};

WandFocus.on = false;
WandFocus.near = false;          // the wall was pulled so large that the chosen picture shows its neighbours; the view stays the hand's
WandFocus.IN = 0.75; WandFocus.OUT = 0.45;      // how far from "Ganz" (0) to "Fokus" (1): over IN it begins, under OUT it ends; between them it stays as it is, so it does not flicker
WandFocus.WORTH = 1.4;           // "Fokus" enlarges this picture at least so much, else it is near already and nothing changes
WandFocus._key = '';             // what the view was last set for
WandFocus._raf = 0;
WandFocus._move = null;          // the last pointer position of a drag
WandFocus._tap = { at: 0, id: null };

/** The one chosen thing, or null (nothing, several, 3D, choosing several). */
WandFocus.thing = function () {
  if (!window.WandHome || !WandHome.on() || (window.Wand3D && Wand3D.active) || (window.WandSelect && WandSelect.on)) return null;
  if (window.WandRoomPage && WandRoomPage.on) {                              // what is built in: in "Dein Raum", and on a computer on the wall as well (jobs 32 and 109); as a neighbour it counts everywhere
    const z = WandRoomPage.thing();
    return z ? { id: z.id, box: z, zone: true } : WandRoomPage.aim();
  }
  if (getEditMode() === 'zones') {
    const z = WandZones.list(state).find(q => q.id === (state.ui && state.ui.selectedZoneId));
    return z && (!WandZones.builtIn(z) || (window.WandRoomPage && WandRoomPage.guest())) ? { id: z.id, box: z, zone: true } : null;
  }
  const f = WandCard.frame();
  return f ? { id: f.id, box: f, zone: false } : null;
};

WandFocus._WORD = { furniture: 'Möbel', window: 'Fenster', door: 'Tür', outlet: 'Steckdose', switch: 'Schalter', niche: 'Nische' };
/** What a neighbour is called at a figure: the word of its kind, a basin, a radiator and a fireplace by their own. None: an area, it is no neighbour. */
WandFocus.word = z => (z.kind === 'furniture' && WandZones.builtIn(z) ? WandFurniture.MODELS[z.furniture.model].label : WandFocus._WORD[z.kind] || '');

/** Nearest neighbour or wall edge on each side: { dir, from, to, at, cm, word, other } in cm of the wall. `walls`: the edges only. */
WandFocus.around = function (t, walls) {
  const p = t.box, W = state.wall.width, H = state.wall.height, best = {};
  const take = (dir, cm, from, to, at, q, zone) => {
    if (cm < -0.05 || (best[dir] && best[dir].cm <= cm)) return;
    const far = { l: q.x, r: q.x + q.width, o: q.y, u: q.y + q.height }[dir];      // where it ends: the way to the wall goes on from there
    best[dir] = { dir, cm: Math.max(0, cm), from, to, at, word: zone ? WandFocus.word(q) : '', other: zone ? null : q.id, far, box: q };
  };
  const room = !!window.WandRoomPage && WandRoomPage.on;                    // the room is measured without what stands and hangs in it
  const others = walls ? [] : [...(room ? [] : state.frames).map(q => [q, false]), ...WandZones.list(state).filter(z => WandFocus.word(z) && (!room || WandZones.builtIn(z))).map(z => [z, true])];
  for (const [q, zone] of others) {
    if (q.id === t.id) continue;
    const y0 = Math.max(p.y, q.y), y1 = Math.min(p.y + p.height, q.y + q.height), x0 = Math.max(p.x, q.x), x1 = Math.min(p.x + p.width, q.x + q.width);
    if (y1 > y0) {
      take('l', p.x - q.x - q.width, p.x, q.x + q.width, (y0 + y1) / 2, q, zone);
      take('r', q.x - p.x - p.width, p.x + p.width, q.x, (y0 + y1) / 2, q, zone);
    }
    if (x1 > x0) {
      take('o', p.y - q.y - q.height, p.y, q.y + q.height, (x0 + x1) / 2, q, zone);
      take('u', q.y - p.y - p.height, p.y + p.height, q.y, (x0 + x1) / 2, q, zone);
    }
  }
  const cx = p.x + p.width / 2, cy = p.y + p.height / 2, edge = (dir, from, to, at, word) => {
    if (!best[dir] && Math.abs(from - to) >= 0.05 && (dir === 'l' || dir === 'o' ? to < from : to > from)) best[dir] = { dir, cm: Math.abs(from - to), from, to, at, word, other: null };
  };
  // Under a sloped ceiling the line ends at the slope, not at the corner that is not there.
  const cut = x => WandShape.ceilingY(state.wall, x), side = (x0, x1) => {
    if (cut(x1) <= cy) return x1;
    let a = x0, b = x1;
    for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (cut(m) <= cy) a = m; else b = m; }
    return a;
  };
  const L = side(p.x, 0), R = side(p.x + p.width, W), up = WandZones.sides(p, state.wall);
  edge('l', p.x, L, cy, L > 0.05 ? 'Schräge' : 'Wand');
  edge('r', p.x + p.width, R, cy, R < W - 0.05 ? 'Schräge' : 'Wand');
  // Up: the figure of the sheet, under a slope at the corner that meets it first. The same in "Ganz", "Fokus" and "Dein Raum".
  const at = up.slope ? WandShape.reach(p, state.wall) : { x: cx, y: p.y };
  edge('o', at.y, at.y - up.top, at.x, up.slope ? 'Schräge' : 'Decke');
  // On stairs the line down ends at the step under the middle of the thing.
  const step = isStaircaseWall() && isXWithinStaircaseSegment(cx) ? Math.min(H, getStaircaseYAtX(cx)) : H;
  edge('u', p.y + p.height, step, cx, step < H - 0.05 ? 'Stufe' : 'Boden');
  return Object.values(best);
};

/**
 * The way from the chosen thing to the four walls (job 36), under a slope to the slope. A door stands on the floor and has none
 * to the ceiling. `cm` is the figure of the sheet; null where the line ends before the wall, at a slope beside the thing or at a step.
 */
WandFocus.four = function (t) {
  return WandFocus.around(t, true).filter(d => d.dir !== 'o' || t.box.kind !== 'door')
    .map(d => ({ ...d, cm: d.dir !== 'o' && (d.word === 'Schräge' || d.word === 'Stufe') ? null : d.cm }));
};

/** Where the view stands between "Ganz" (0) and "Fokus" (1) of this thing, reckoned as the hand zooms (each step a factor); null when the two are nearly the same. */
WandFocus.nearness = function (p) {
  const fit = computeFitView().pxPerCm, to = WandFocus.view(p), most = to.pxPerCm * to.zoom / fit;
  return most < WandFocus.WORTH ? null : Math.log(state.view.pxPerCm * state.view.zoom / fit) / Math.log(most);
};
/** Does the chosen picture show its neighbours without "Fokus"? Asked while it is drawn, decided only when the view rests; at least half of the picture must be on screen. */
WandFocus._nearer = function (t) {
  if (WandFocus.on || !t || t.zone || t.dirs || (window.WandRoomPage && WandRoomPage.on) || state.view.userAdjusted === false) return false;
  if (window.WandGlow && WandGlow.moving()) return WandFocus.near;
  const at = WandFocus.nearness(t.box), p = t.box, w = document.getElementById('svg-wrapper'), i = WandFocus.insets(), a = toSvg(p.x, p.y), b = toSvg(p.x + p.width, p.y + p.height);
  if (at === null || at < (WandFocus.near ? WandFocus.OUT : WandFocus.IN)) return false;
  const seen = Math.max(0, Math.min(b.x, w.clientWidth - i.right) - Math.max(a.x, i.left)) * Math.max(0, Math.min(b.y, w.clientHeight - i.bottom) - Math.max(a.y, i.top));
  return seen >= (b.x - a.x) * (b.y - a.y) / 2;
};
/** Two fingers let go: "Fokus" that was pulled small again is over, without a glide of its own (touch.js). */
WandFocus.pinched = function () {
  const t = WandFocus.on && !(window.WandRoomPage && WandRoomPage.on) && WandFocus.thing(), at = t ? WandFocus.nearness(t.box) : null;
  if (at === null || at >= WandFocus.OUT) return;
  WandFocus.on = false; WandFocus._key = '';
  render();
};

/** How wide a figure is really drawn (px): a guess by its letters made every plate too wide, and names found no room that had it. */
const _wfoPen = document.createElement('canvas').getContext('2d');
function _wfoWide(text, size) { _wfoPen.font = `600 ${size}px ${getComputedStyle(document.getElementById('wall-svg')).fontFamily}`; return _wfoPen.measureText(text).width; }

/** Room taken from the wall by the buttons on it (px). In "Dein Raum" also by the two that lead on. */
WandFocus.insets = function () {
  const i = (window.WandFull && WandFull.insets(true)) || { top: 4, bottom: WandHome.small() ? 60 : 72, left: 0, right: 0 };
  return WandFocus.on && window.WandRoomPage ? { ...i, top: i.top + WandRoomPage.walkRoom() } : i;
};

WandFocus._drawn = '';
/** The figures were drawn for another free room than there is now: a sheet took its place or its height after the drawing. */
WandFocus.stale = () => WandHome.calm() && !!WandFocus.thing() && WandFocus._drawn !== JSON.stringify(WandFocus.insets());

/** "Ganz" over an enlarged wall, outside the room (WandFull._seat): no figure lies on it. */
const _wfoTaken = wrap => {
  const b = document.querySelector('.view-more #view-switch:not([data-spare]) button:not([hidden])');
  if (!b || (window.WandRoomPage && WandRoomPage.on) || !b.checkVisibility()) return [];
  const r = b.getBoundingClientRect(), w = wrap.getBoundingClientRect();
  return [{ l: r.left - w.left, r: r.right - w.left, t: r.top - w.top, b: r.bottom - w.top }];
};

/** The figures of the chosen thing, drawn last on the wall (app.js); in "Dein Raum" lines to the four walls. Empty while "Masse" in "Mehr" shows all of them. */
WandFocus.svg = function () {
  const t = WandFocus.thing(), wrap = document.getElementById('svg-wrapper'), near = WandHome.calm() && WandFocus._nearer(t);
  WandFocus._fresh = near !== WandFocus.near; WandFocus.near = near;
  if (!t || !WandHome.calm() || (window.WandRoomPage && WandRoomPage.on && (WandRoomPage.tinted() || WandRoomPage.coloured())) || (t.dirs && !WandFocus.on)) return '';      // at a colour: no lines
  const p = t.box, large = WandFocus.on || near, VW = wrap.clientWidth, VH = wrap.clientHeight, H = state.wall.height, X = v => toSvg(v, 0).x, Y = v => toSvg(0, v).y;
  const ink = 'var(--ink, #111)', gap = 5, size = large ? 15 : 13, room = WandFocus.insets(), low = large ? VH - room.bottom : Math.min(VH, Math.max(Y(H) + 4, VH - room.bottom)), used = _wfoTaken(wrap);      // outside Fokus: above the small bar's strip, or inside the wall where it reaches further down (LAY-6)
  WandFocus._drawn = JSON.stringify(room);
  const hung = window.WandRoomPage && WandRoomPage.on ? [] : state.frames.filter(f => f.id !== t.id);      // in "Dein Raum" the pictures are faint outlines: they hide no line and are in no figure's way
  const boxes = hung.concat([p]).map(q => ({ l: X(q.x), t: Y(q.y), r: X(q.x + q.width), b: Y(q.y + q.height) }));
  let lines = '', plates = '';
  const seg = (x0, y0, x1, y1) => { const a = `x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}"`; lines += `<line ${a} stroke="#fff" stroke-width="4" opacity="0.7"/><line ${a} stroke="${ink}" stroke-width="1.5"/>`; };
  const wide = text => Math.ceil(_wfoWide(text, size)) + 16, h = size + 9, tall = text => h + (text.split('\n').length - 1) * (size + 2);      // a line break: the word over its figure
  // The first place that covers nothing; none is free: the one that covers least, and never rather another figure than a picture (VA-5). `texts`: the
  // whole figure, then with the word over it, then without the word, where only that has room. `spots`: the places, or how they follow from its width; { on, beside }: those on its own line come first,
  // with both texts, then those beside it, the nearest to the line first (`far`: px from it).
  const plate = (dir, texts, spots, pair, as = 'data-focus-figure', strict = false) => {
    let w = 0, hh = h, best = null;
    const keep = ([x, y]) => [Math.max(room.left + w / 2 + 4, Math.min(VW - room.right - w / 2 - 4, x)), Math.max(room.top + hh / 2, Math.min(low - hh / 2 - 4, y))];
    const over = ([x, y], q, m) => Math.max(0, Math.min(x + w / 2, q.r + m) - Math.max(x - w / 2, q.l - m)) * Math.max(0, Math.min(y + hh / 2, q.b + m) - Math.max(y - hh / 2, q.t - m));
    const cost = (c, own) => used.reduce((n, q) => n + 100 * over(c, q, 2), 0) + things().reduce((n, q) => n + (own && ['l', 't', 'r', 'b'].every(k => Math.abs(q[k] - own[k]) < 0.01) ? 0 : over(c, q, 0)), 0);
    const all = [].concat(texts), tries = [];
    for (const [i, text] of all.entries()) {
      w = wide(text); hh = tall(text);
      const s = typeof spots === 'function' ? spots(w, hh) : { on: spots, beside: [] };
      for (const c of s.on) tries.push({ text, w, c: keep(c), rank: s.name && i === all.length - 1 ? s.name : i - all.length });
      if (s.own) tries.push({ text, w, c: keep(s.own.at), rank: i === all.length - 1 && s.name ? s.name : 60 + i, own: s.own.box });      // no free place within 60 px of its line: on the door it is measured to, at the end of the line, with its name where that has room (KB-5)
      for (const c of s.beside) { const k = keep(c); tries.push({ text, w, c: k, rank: s.far(k) + (s.name && i === all.length - 1 ? s.name : i * 12) }); }      // "Wand" is worth 12 px, the name of a neighbour more: it may be off the screen (`name`)
    }
    for (const t of tries.sort((m, n) => m.rank - n.rank)) { w = t.w; hh = tall(t.text); const n = cost(t.c, t.own); if (!best || n < best.n - 0.5) best = { ...t, n }; if (n < 0.5) break; }
    if (strict && best.n >= 0.5) return false;
    const [x, y] = best.c, rows = best.text.split('\n'); w = best.w; hh = tall(best.text);
    used.push({ l: x - w / 2, r: x + w / 2, t: y - hh / 2, b: y + hh / 2 });
    const edit = pair ? ` gap-label-click" data-gap-dir="${pair.dir}" data-gap-a="${escHtml(pair.a)}" data-gap-b="${escHtml(pair.b)}" data-gap-val="${pair.cm.toFixed(1)}" style="cursor:pointer` : '" pointer-events="none';
    plates += `<g ${as}="${dir}" class="focus-figure${edit}"><rect x="${x - w / 2}" y="${y - hh / 2}" width="${w}" height="${hh}" rx="6" fill="#fff"/><text x="${x}" y="${y - (rows.length - 1) * (size + 2) / 2}" text-anchor="middle" dominant-baseline="central" font-size="${size}" font-weight="600" fill="${ink}" pointer-events="none">${rows.map((t, i) => (i ? ` <tspan x="${x}" dy="${size + 2}">${escHtml(t)}</tspan>` : escHtml(t))).join('')}</text></g>`;
    return true;
  };
  // Along a line from a to b (px): the middle of the largest free piece that takes the figure with 4 px of air, or null. In the way: pictures, furniture, windows, other figures, the small bar, the edge of what can be seen.
  const things = () => boxes.concat(WandZones.list(state).filter(z => z.id !== t.id && z.kind !== 'niche' && WandFocus.word(z)).map(z => ({ l: X(z.x), t: Y(z.y), r: X(z.x + z.width), b: Y(z.y + z.height) })));
  const free = (hz, at, a, b, w, solid, h = size + 9) => {
    const half = (hz ? w : h) / 2 + 4, side = (hz ? h : w) / 2 + 4, over = hz ? [room.top, low] : [room.left, VW - room.right];
    if (at - side < over[0] - 4 || at + side > over[1] + 4) return null;
    const end = Math.min(Math.max(a, b), hz ? VW - room.right : low) - half;
    let from = Math.max(Math.min(a, b), hz ? room.left : room.top) + half, best = null;
    const cuts = solid.concat(used).filter(q => (hz ? q.t < at + side && q.b > at - side : q.l < at + side && q.r > at - side)).map(q => (hz ? [q.l - half, q.r + half] : [q.t - half, q.b + half])).sort((m, n) => m[0] - n[0]);
    for (const [c, d] of [...cuts, [end, end]]) {
      const to = Math.min(c, end);
      if (to >= from && (!best || to - from > best[1] - best[0])) best = [from, to];
      from = Math.max(from, d);
    }
    return best && (best[0] + best[1]) / 2;
  };
  if (!WandFocus.on && window.WandRoomPage && WandRoomPage.on) {      // the figures stand in the sheet; on the wall only while it is dragged, and only where one has room
    const drag = !!state.zoneDrag && state.zoneDrag.moved, seen = (v, hz) => Math.max(hz ? room.left : room.top, Math.min(hz ? VW - room.right : VH - room.bottom, v));
    for (const d of WandFocus.four(t)) {
      const hz = d.dir === 'l' || d.dir === 'r', s = d.dir === 'l' || d.dir === 'o' ? -1 : 1, P = hz ? X : Y, at = hz ? Y(d.at) : X(d.at), a = P(d.from) + s * gap, b = P(d.to), long = s * (b - a);
      if (long <= 2) continue;
      if (hz) seg(a, at, b, at); else seg(at, a, at, b);
      const text = d.cm === null ? '' : WandUnits.screenLength(d.cm);
      const a1 = seen(a, hz), b1 = seen(b, hz), m = (a1 + b1) / 2;                // only the part on screen counts: on an enlarged wall the figure would be pushed back onto the thing
      if (drag && text && seen(at, !hz) === at && s * (b1 - a1) >= (hz ? wide(text) : h) + 4) plate(d.dir, text, [hz ? [m, at] : [at, m]]);
    }
  } else if (!large) {
    // The small bar may float over the wall (WandFull.task): no figure under it (audit of d9c4485, extra 1).
    const spot = window.WandFull && WandFull.on() ? WandFull.task(true) : null, wr = wrap.getBoundingClientRect(), solid = things();
    if (spot) solid.push({ l: spot.left - wr.left, r: spot.right - wr.left, t: spot.top - wr.top, b: spot.bottom - wr.top });
    for (const d of WandFocus.four(t)) {
      const hz = d.dir === 'l' || d.dir === 'r', s = d.dir === 'l' || d.dir === 'o' ? -1 : 1, P = hz ? X : Y, at = hz ? Y(d.at) : X(d.at), a = P(d.from) + s * gap, b = P(d.to);
      if (s * (b - a) <= 2) continue;
      if (hz) seg(a, at, b, at); else seg(at, a, at, b);
      const text = d.cm === null ? '' : WandUnits.screenLength(d.cm), m = text ? free(hz, at, a, b, wide(text), solid) : null;
      if (m !== null) plate(d.dir, text, [hz ? [m, at] : [at, m]]);
    }
  } else {
    const later = [];                                                          // who has no place on its own line: after all others, so that nobody is pushed off a line for it
    for (const d of WandFocus.around(t).filter(q => !t.dirs || t.dirs.includes(q.dir)).sort((a, b) => !!a.other - !!b.other)) {      // those with one place first
      const hz = d.dir === 'l' || d.dir === 'r', s = d.dir === 'l' || d.dir === 'o' ? -1 : 1, P = hz ? X : Y, at = hz ? Y(d.at) : X(d.at);
      const a = P(d.from) + s * gap, b = P(d.to), max = hz ? VW - room.right : low, m = (Math.max(hz ? room.left : room.top, Math.min(a, b)) + Math.min(max, Math.max(a, b))) / 2;
      if (s * (b - a) > 2) { if (hz) seg(a, at, b, at); else seg(at, a, at, b); }
      if (near && (Math.min(max, Math.max(a, b)) - Math.max(hz ? room.left : room.top, Math.min(a, b)) < 2 || at < (hz ? room.top : room.left) || at > (hz ? low : VW - room.right))) continue;      // nothing of this gap is on screen: no figure for it at the edge
      if (WandFocus._said(t, d)) continue;                                       // the line, but not the same figure twice
      const first = d.dir === 'l' || d.dir === 'o';
      const pair = d.other && !t.zone ? { dir: hz ? 'h' : 'v', a: first ? d.other : t.id, b: first ? t.id : d.other, cm: d.cm } : null;
      // A gap narrower than its figure: beside the neighbour's end instead of over both edges.
      const cm = WandUnits.screenLength(d.cm), q = d.other && getFrame(d.other), n = d.box ? { l: X(d.box.x), r: X(d.box.x + d.box.width), t: Y(d.box.y), b: Y(d.box.y + d.box.height) } : null;
      const opening = !!n && !q && WandZones.list(state).some(z => z.kind !== 'furniture' && z.x === d.box.x && z.y === d.box.y && z.width === d.box.width);
      const spots = (w, tall) => { const f = free(hz, at, a, b, w, things(), tall), on = [hz ? [m, at] : [at, m]], places = [];
      if (q && hz) { const x = a + s * w / 2, y0 = Y(q.y), y1 = Y(q.y + q.height); places.push([x, y1 + h / 2 + 5], [x, y0 - h / 2 - 5], [x + s * 14, y1 + h / 2 + 5], [x + s * 14, y0 - h / 2 - 5], [x, Math.max(y1, Y(p.y + p.height)) + h / 2 + 8], [x, Math.min(y0, Y(p.y)) - h / 2 - 8]); }
      if (q && !hz) places.push([Math.max(X(q.x + q.width), X(p.x + p.width)) + w / 2 + 8, m], [Math.min(X(q.x), X(p.x)) - w / 2 - 8, m]);
      if (f !== null) on.push(hz ? [f, at] : [at, f]);
      if (d.box) on.push(hz ? [(P(d.from) + b) / 2, at] : [at, (P(d.from) + b) / 2]);      // the exact middle of a gap that just takes it
      // Furniture, a window or the wall as near as that: the same, above or below the edge of the chosen thing, or beside it.
      if (hz) { const e = P(d.from), x = a + s * w / 2, tops = [Y(p.y), n && n.t], ends = [Y(p.y + p.height), n && n.b].filter(v => v !== null); for (const y of [Math.max(...ends) + h / 2 + 8, Math.min(...tops.filter(v => v !== null)) - h / 2 - 8, ends[0] + h / 2 + 8, tops[0] - h / 2 - 8]) places.push([m, y], [x, y], [e - s * w / 2, y]); }
      else { const e = P(d.from), y = a + s * h / 2; for (const x of [Math.max(X(p.x + p.width), n ? n.r : 0) + w / 2 + 8, Math.min(X(p.x), n ? n.l : Infinity) - w / 2 - 8, X(p.x + p.width) + w / 2 + 8, X(p.x) - w / 2 - 8]) places.push([x, m], [x, y], [x, e - s * h / 2]); }
      if (hz && d.word === 'Wand' && (first ? b > room.left : b < max)) places.unshift([b + s * (w / 2 + 6), at]);      // beyond the edge of the wall, where that is in sight: at the end of its line
      const lo = Math.min(a, b), hi = Math.max(a, b);
      return { on, beside: places, own: hz && opening && d.word ? { at: [b + s * (w / 2 + 6), at], box: n } : null, name: d.box && d.word ? 90 : 0, far: ([x, y]) => { const [v, u] = hz ? [x, y] : [y, x]; return Math.hypot(Math.max(0, lo - v, v - hi), u - at); } }; };
      const texts = d.word ? [`${d.word} ${cm}`, cm] : cm;
      if (!plate(d.dir, d.box && d.word ? texts.slice(0, -1) : texts, (w, tall) => ({ ...spots(w, tall), beside: [], own: null }), pair, undefined, true)) later.push(() => plate(d.dir, texts, spots, pair));
    }
    for (const fn of later) fn();
  }
  // Fokus: a neighbour stands between, so the line goes on to the wall, and its figure stands beyond the neighbour where there is room.
  if (large && !t.dirs && !(window.WandRoomPage && WandRoomPage.on)) {
    const next = WandFocus.around(t), solid = things();
    // A way to the wall past the neighbour: at the corner of the picture, else past both. { at, side: the edge it leaves, m: middle of the figure, text }, or null.
    // Only to an upright or level edge: at a slope or a step the way would be longer or shorter there.
    const past = (d, n, texts, solid) => {
      const hz = d.dir === 'l' || d.dir === 'r', s = d.dir === 'l' || d.dir === 'o' ? -1 : 1, P = hz ? X : Y, Q = hz ? Y : X, lo = hz ? p.y : p.x, hi = hz ? p.y + p.height : p.x + p.width, q = n.box, u = hz ? q.y : q.x, v = hz ? q.y + q.height : q.x + q.width;
      if (!['Wand', 'Boden', 'Decke'].includes(d.word) || (d.word !== 'Wand' && isStaircaseWall())) return null;
      const across = hz ? H : state.wall.width, e = P(d.from), b = P(d.to), min = hz ? room.left : room.top, max = hz ? VW - room.right : low;
      for (const text of texts) {
        const w = wide(text), half = (hz ? h : w) / 2 + 8;
        for (const [side, edge] of [[1, hi], [-1, lo], [1, Math.max(hi, v)], [-1, Math.min(lo, u)]]) {
          const at = Q(edge) + side * (hz ? half : 14), cm = lo + (at - Q(lo)) * (hi - lo) / (Q(hi) - Q(lo));
          if (cm < 0.5 || cm > across - 0.5 || (hz ? WandShape.ceilingY(state.wall, d.to) > cm : d.dir === 'o' && WandShape.ceilingY(state.wall, cm) > 0.05)) continue;
          const x0 = Math.max(min, Math.min(e, b)), x1 = Math.min(max, Math.max(e, b));
          if (x1 - x0 < 24 || solid.some(z => (hz ? z.t < at + 2 && z.b > at - 2 && z.l < x1 - 1 && z.r > x0 + 1 : z.l < at + 2 && z.r > at - 2 && z.t < x1 - 1 && z.b > x0 + 1))) continue;
          const m = free(hz, at, e - s * (hz ? w : h), b, w, solid);
          if (m !== null) return { at, side: Q(side > 0 ? hi : lo), m, text };
        }
      }
      return null;
    };
    for (const d of WandFocus.around(t, true)) {
      const n = next.find(q => q.dir === d.dir);
      if (!n || n.far === undefined) continue;
      const hz = d.dir === 'l' || d.dir === 'r', s = d.dir === 'l' || d.dir === 'o' ? -1 : 1, P = hz ? X : Y, own = hz ? Y(d.at) : X(d.at), theirs = hz ? Y(n.at) : X(n.at);
      const at = Math.abs(own - theirs) < 14 && ['Wand', 'Boden', 'Decke'].includes(d.word) ? theirs : own;      // two lines side by side would look like a mistake: one
      const a = P(d.from) + s * gap, b = P(d.to), on = P(n.far) + s * gap;
      if (s * (b - on) <= 2) continue;
      const cm = WandUnits.screenLength(d.cm), text = `${d.word} ${cm}`, m = free(hz, at, on, b, wide(text), solid), way = m === null ? past(d, n, [text, cm], solid) : null;
      if (way) {                                                                 // from the corner of the picture: a short stroke, and the line at its end
        const e = P(d.from), c = way.at, k = way.side;
        if (hz) { seg(e, k + Math.sign(c - k) * 3, e, c + Math.sign(c - k) * 5); seg(e, c, b, c); } else { seg(k + Math.sign(c - k) * 3, e, c + Math.sign(c - k) * 5, e); seg(c, e, c, b); }
        plate(d.dir, way.text, [hz ? [way.m, c] : [c, way.m]], null, 'data-focus-wall'); continue;
      }
      if (hz) seg(a, at, b, at); else seg(at, a, at, b);
      if (m !== null) plate(d.dir, text, [hz ? [m, at] : [at, m]], null, 'data-focus-wall');
    }
  }
  // Behind the other pictures (none in "Dein Raum"), as a tape on the wall would run (VA-8). A mask, so the lines stay whole in the drawing.
  const hang = hung.map(f => `<rect x="${X(f.x)}" y="${Y(f.y)}" width="${X(f.x + f.width) - X(f.x)}" height="${Y(f.y + f.height) - Y(f.y)}" fill="black"/>`).join('');
  return `<g class="focus-figures" font-family="system-ui" style="user-select:none"><mask id="focus-behind" maskUnits="userSpaceOnUse" x="0" y="0" width="${VW}" height="${VH}"><rect width="${VW}" height="${VH}" fill="white"/>${hang}</mask><g pointer-events="none" mask="url(#focus-behind)">${lines}</g>${plates}</g>`;
};

/** "Dein Raum": does the sheet say this figure already? How far the four walls are, of a thing; of the stairs only the way from the left. Not while it is dragged. */
WandFocus._said = (t, d) => !!window.WandRoomPage && WandRoomPage.on && !(state.zoneDrag && state.zoneDrag.moved)
  && (['Wand', 'Decke', 'Boden'].includes(d.word) || (d.word === 'Schräge' && d.dir === 'o')) && (!t.dirs || d.dir === 'l');

/** The view for the chosen thing: large, with room for the figures and what is around it. */
WandFocus.view = function (p) {
  const w = document.getElementById('svg-wrapper'), i = WandFocus.insets();
  const menu = window.WandSchnell && WandSchnell.room && w.clientHeight - i.top - i.bottom > 320 ? WandSchnell.room() : 0;      // the menu at the thing stands above it, on a computer
  const W = w.clientWidth - i.left - i.right, H = w.clientHeight - i.top - i.bottom - menu, fit = computeFitView();
  const air = Math.max(60, Math.min(84, H - 100));      // room for the figures above and below; on a low band the picture comes first (audit of 84e0af2, LAY-7)
  const s = Math.max(fit.pxPerCm, Math.min((W - (W < 480 ? 150 : 240)) / p.width, (H - air) / p.height, fit.pxPerCm * 8));
  // Larger than the band (the scale of "Ganz" is the floor): it starts at the band's top and left instead of reaching under the header.
  return { pxPerCm: fit.pxPerCm, zoom: s / fit.pxPerCm, panX: i.left + Math.max(0, (W - p.width * s) / 2) - p.x * s, panY: i.top + menu + Math.max(0, (H - p.height * s) / 2) - p.y * s, userAdjusted: true };
};

WandFocus.start = function () {
  const t = WandFocus.thing();
  if (!t) return;
  WandFocus.on = true; WandFocus._key = '';
  WandFocus.sync();
};

WandFocus.stop = function () {
  if (!WandFocus.on) return;
  WandFocus.on = false; WandFocus._key = '';
  if (window.Wand3D && Wand3D.active) Object.assign(state.view, computeFitView()); else if (window.WandFull && WandFull.on()) WandFull.glideTo(computeFitView()); else fitViewAnimated();
  WandFocus.button();
  if (window.WandRoomPage) WandRoomPage.walk();
};

WandFocus.toggle = () => (WandFocus.on ? WandFocus.stop() : WandFocus.near ? WandFull.look('ganz') : WandFocus.start());      // large already by hand: two taps lead back

/** Called after every drawing: the view follows the chosen thing once it rests; a view fitted elsewhere ends it. In "Dein Raum" a message that shows makes room then. */
WandFocus.sync = function () {
  if (WandFocus._fresh && window.WandFeel && WandFeel.gliding()) document.querySelector('#wall-svg .focus-figures')?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: WandFeel.ms('fast'), easing: 'ease-out' });      // other figures: they fade in, once
  WandFocus._fresh = false;
  WandFocus._follow();
  if (window.WandRoomPage) WandRoomPage.noteStays();
};
const _wfoKey = t => { const w = document.getElementById('svg-wrapper'), p = t.box; return [t.id, p.x, p.y, p.width, p.height, w.clientWidth, w.clientHeight, ...Object.values(WandFocus.insets())].join(); };
WandFocus._still = false;
/** What `fn` chooses and draws moves nothing on the wall, also in "Fokus": two fingers lie on it (touch.js). The view is theirs, "Fokus" stays. */
WandFocus.still = function (fn) {
  WandFocus._still = true;
  try { fn(); } finally { WandFocus._still = false; }
  const t = WandFocus.on && WandFocus.thing();
  if (t) WandFocus._key = _wfoKey(t);
};
WandFocus._follow = function () {
  WandFocus.button();
  if (window.WandRoomPage) WandRoomPage.walk();
  if (!WandFocus.on || WandFocus._still || (state.drag && state.drag.active) || (state.zoneDrag && state.zoneDrag.moved)) return;
  const t = WandFocus.thing();
  if (!t) { WandFocus.stop(); return; }
  const w = document.getElementById('svg-wrapper'), key = _wfoKey(t);
  if (key === WandFocus._key) { if (state.view.userAdjusted === false) { WandFocus.on = false; WandFocus.button(); render(); } return; }
  WandFocus._key = key;
  if (!w.clientWidth) return;
  state.view.userAdjusted = true;
  if (window.WandFull && WandFull.on()) WandFull.glideTo(WandFocus.view(t.box)); else animateViewTo(WandFocus.view(t.box));
};

/** A tap that chose something: the second one on the same thing within a moment goes there or back. */
WandFocus.tapped = function () {
  const t = WandFocus.thing(), now = performance.now(), last = WandFocus._tap;
  WandFocus._tap = { at: now, id: t && t.id };
  if (!t || last.id !== t.id || now - last.at > WandTouch.DOUBLE_MS) return false;
  WandFocus._tap = { at: 0, id: null };
  WandFocus.toggle();
  return true;
};

WandFocus.button = function () {
  const chosen = !!WandFocus.thing();
  if (window.WandBlatt && WandBlatt.sync) WandBlatt.sync();                   // its tile and its sign say whether it is on
  if (document.body.dataset.homeChosen !== (chosen ? 'on' : 'off')) document.body.dataset.homeChosen = chosen ? 'on' : 'off';
};

/** While a thing is dragged in "Fokus" and reaches the edge of the screen, the view moves along under it. */
WandFocus._along = function () {
  WandFocus._raf = -1;                                                     // running: the move sent below starts no second one
  const d = state.drag && state.drag.active ? state.drag : null, z = state.zoneDrag && state.zoneDrag.moved, t = WandFocus.on && (d || (z && !state.zoneDrag.pull)) && WandFocus.thing(), e = WandFocus._move;
  if (!t || !e) { WandFocus._raf = 0; return; }
  const w = document.getElementById('svg-wrapper'), p = t.box, a = toSvg(p.x, p.y), b = toSvg(p.x + p.width, p.y + p.height), m = 10, v = n => Math.max(-6, Math.min(6, n * 0.12));
  const i = WandFocus.insets();
  const move = (lo, hi, from, to) => (lo < from + m ? v(from + m - lo) : hi > to - m ? v(to - m - hi) : 0);
  const dx = move(a.x, b.x, i.left, w.clientWidth - i.right), dy = move(a.y, b.y, i.top, w.clientHeight - i.bottom);
  if (Math.abs(dx) > 0.3 || Math.abs(dy) > 0.3) {
    state.view.panX += dx; state.view.panY += dy;
    if (d) { d.startSvgX += dx; d.startSvgY += dy; }                       // the finger stays, the wall moves: the picture goes on
    document.getElementById('wall-svg').dispatchEvent(new MouseEvent('mousemove', { bubbles: true, cancelable: true, view: window, buttons: 1, clientX: e.x, clientY: e.y, altKey: e.alt }));
  }
  WandFocus._raf = requestAnimationFrame(WandFocus._along);
};

(function initFocus() {
  if (!window.WandHome || !WandHome.on()) return;
  document.addEventListener('mousemove', e => {
    WandFocus._move = { x: e.clientX, y: e.clientY, alt: e.altKey };
    if (WandFocus.on && !WandFocus._raf && (state.drag || state.zoneDrag)) WandFocus._raf = requestAnimationFrame(WandFocus._along);
  });
  // With a mouse: the second click of a double click (app.js would jump into the field X of the Galerie's inspector).
  const wrap = document.getElementById('svg-wrapper'), NOT = '.gap-label-click, [data-room-add], [data-room-seam], [data-room-strip]';
  wrap.addEventListener('dblclick', e => {
    if (e.target.closest('#wall-svg') && !e.target.closest(NOT) && WandFocus.thing()) { e.stopPropagation(); WandFocus.toggle(); }
  }, true);
  // On the bare wall, also in "Dein Raum": the whole wall, as two taps of a finger do (touch.js). Not with `dblclick`: letting go there draws the wall
  // anew, and a browser sends no click for a piece that is no longer there. So the second press itself counts, if it was no pull.
  let down = null;
  wrap.addEventListener('mousedown', e => { down = e.button === 0 && !state.isPanning ? [e.clientX, e.clientY] : null; }, true);
  wrap.addEventListener('mouseup', e => {
    const at = down; down = null;
    if (e.detail !== 2 || !at || state.isPanning || Math.hypot(e.clientX - at[0], e.clientY - at[1]) > 3 || !e.target.closest('#wall-svg') || e.target.closest(NOT)) return;
    if (WandFocus.thing() || (window.WandSelect && WandSelect.on)) return;
    if (!e.target.closest('[data-frame-id], [data-zone-handle], [data-zone-id], [data-guide-id], [data-rail], [data-stairs], [data-stud-seek]')) WandFull.look('ganz');
  });
  WandFocus.button();
})();
