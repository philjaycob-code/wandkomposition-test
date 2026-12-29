// ============================================================
// WANDKOMPOSITION — Picture card of the Zuhause app
// ============================================================
// Zuhause and Gratis only. With one picture selected the left column shows
// what people change all the time: picture, size, height above the floor,
// distance to the left wall, frame colour. Everything else of the inspector
// (type, orientation, hanging, weight, drill table …) stays where it was,
// behind "Details".
//
// Figures are what one measures at home: the CENTRE above the floor and the
// left edge from the left wall — not x / y from the top left.
// ============================================================

window.WandCard = window.WandCard || {};

WandCard.COLORS = [['#26262a', 'Schwarz'], ['#c79a5b', 'Eiche'], ['#f4f1ea', 'Weiss']];
/** Colours of the passepartout (owner, 26.12.: "Ja, diese drei"); the first one is also what a new passepartout gets. */
WandCard.MAT_COLORS = [['#fbfaf6', 'Weiss'], ['#efe6d2', 'Creme'], ['#2a2a2c', 'Schwarz']];
WandCard.MAT_BEFORE = '#f6f3ec';      // the off-white drawn while no colour is saved: a project from before looks as it did
WandCard.SEEN_KEY = 'wandkomposition.ui.measureSeen';
WandCard._exact = false;

WandCard.frame = () => (state.selectedFrameIds.size === 1 && getFrame([...state.selectedFrameIds][0])) || null;

/** Colour of the moulding: the picture's own, else its type's, else null. */
WandCard.moulding = function (f) {
  if (WandKind.bare(f)) return '#cfc9bd';                    // no moulding: the quiet edge of paper or canvas
  const ok = c => /^#[0-9a-fA-F]{6}$/.test(c || '');
  const t = f.frameTypeId ? getFrameType(f.frameTypeId) : null;
  return ok(f.mouldingHex) ? f.mouldingHex : (t && ok(t.colorHex)) ? t.colorHex : null;
};

/** Colour of the passepartout: the picture's own, else the off-white from before (job 37). */
WandCard.mat = f => (/^#[0-9a-fA-F]{6}$/.test((f && f.matHex) || '') ? f.matHex : WandCard.MAT_BEFORE);

/**
 * For drawings that show a picture without its frame's parts (sheets, ideas, neighbour walls): the passepartout
 * when it has a colour of its own, { colour, bar, inset } in cm. Null = drawn as before job 37.
 */
WandCard.board = function (f) {
  if (!f || !f.matHex || !f.look) return null;
  const l = WandCard.look(f), inset = l.bar + l.mat;
  return l.mat > 0 && f.width - 2 * inset >= 1 && f.height - 2 * inset >= 1 ? { colour: WandCard.mat(f), bar: l.bar, inset } : null;
};

// ------------------------------------------------------------------
// F3 (wireframe 9): the frame's moulding width, passepartout and corners.
// The picture keeps its size; moulding and passepartout are added outside it,
// the app computes the outer size. The plan works with the outer size
// (f.width, f.height), as before. Saved as the optional f.look; absent = the
// frame type's moulding and opening, or the defaults.
// ------------------------------------------------------------------
WandCard.BARS = [1, 2, 3, 5];
WandCard.MATS = [0, 3, 6, 8];
WandCard.MIN_PICTURE_CM = 5;
/** Usual picture sizes (short and long side, cm); in an inch project the usual ones there, in inches. */
WandCard.FORMATS = [[30, 40], [50, 70], [61, 91.5], [70, 100]];
WandCard.FORMATS_INCH = [[12, 16], [16, 20], [18, 24], [24, 36]];

/** Moulding width, passepartout and corners of a frame (cm). */
WandCard.look = function (f) {
  if (WandKind.bare(f)) return { bar: 0, mat: 0, round: false };
  const t = f.frameTypeId && typeof getFrameType === 'function' ? getFrameType(f.frameTypeId) : null, own = f.look || {};
  const bar = Number.isFinite(own.barCm) ? own.barCm : (t && t.profileCm) || (window.Wand3D ? Wand3D.DEFAULTS.frameProfileCm : 2);
  let mat = Number.isFinite(own.matCm) ? own.matCm : 0;
  if (!Number.isFinite(own.matCm) && t && t.imageWidthCm && t.imageHeightCm) {          // the type's opening, turned with the frame
    const iw = f.orientation === 'landscape' ? t.imageHeightCm : t.imageWidthCm;
    mat = Math.max(0, Math.round(((f.width - iw) / 2 - bar) * 10) / 10);
  }
  return { bar, mat, round: !!own.round };
};

/** The picture inside moulding and passepartout (cm). */
WandCard.picture = function (f) {
  const l = WandCard.look(f), m = 2 * (l.bar + l.mat);
  return { width: Math.round((f.width - m) * 10) / 10, height: Math.round((f.height - m) * 10) / 10 };
};

/** Does a new outer width or height leave at least 1 cm of picture inside moulding and passepartout? A side that is already too small may grow, never shrink. */
WandCard.roomFor = function (f, id, cm) {
  const k = window.WandHang && WandHang.assumed(f) ? cm / (id === 'hc-width' ? f.width : f.height) : null;
  const w = id === 'hc-width' ? cm : k ? f.width * k : f.width, h = id === 'hc-height' ? cm : k ? f.height * k : f.height;
  const was = WandCard.picture(f), p = WandCard.picture({ ...f, width: w, height: h });
  const wOk = p.width >= 1 || p.width >= was.width, hOk = p.height >= 1 || p.height >= was.height;
  // Only the side that is typed is judged (both when an assumed size scales with it): a frame type's
  // passepartout follows the width, so a wider frame must not be refused for the height it leaves.
  return k ? wOk && hOk : id === 'hc-width' ? wOk : hOk;
};

/**
 * Change moulding ('bar'), passepartout ('mat') or corners ('round') of this picture or all;
 * the picture keeps its size, the frame grows or shrinks around its middle. One undo step.
 * @returns {boolean} false when the value is out of range or nothing would change
 */
WandCard.setLook = function (part, value, all, f) { return WandCard.setLooks({ [part]: value }, all, null, null, f); };

/** What a frame type draws (its moulding, its opening) becomes this picture's own, so that a colour or a size can be set on it. */
WandCard._pin = function (f) {
  if (f.look) return;
  const l = WandCard.look(f);
  if (l.mat > 0 && l.mat <= 30 && l.bar >= 0.5 && l.bar <= 20) f.look = { barCm: l.bar, matCm: l.mat, round: false };
};

/**
 * Several parts of the look at once ({ bar, mat, round }, any of them), and a colour of the moulding or of the
 * passepartout if given: one commit, one undo step ("Für alle"). Locked pictures are left out, colours included, and so is
 * whoever would push a locked one, or somebody out of the wall or onto a window, by its new size (`WandCard.setLooks.left`; `.went`: who went back onto the wall; false when nobody else is there to get it).
 */
WandCard.setLooks = function (change, all, colour, matColour, f = WandCard.frame()) {
  WandCard.setLooks.left = []; WandCard.setLooks.went = [];
  if (!f) return false;
  if ('bar' in change && !(change.bar >= 0.5 && change.bar <= 20)) return false;
  if ('mat' in change && !(change.mat >= 0 && change.mat <= 30)) return false;
  const sized = 'bar' in change || 'mat' in change;
  const frames = (all ? state.frames : [f]).filter(x => !x.locked && !WandKind.bare(x)), back = _noteFrames();
  const at = new Map(state.frames.map(x => [x, { x: x.x, y: x.y, width: x.width, height: x.height }]));
  let went = [];                                             // who went back onto the wall
  const put = some => { went = []; for (const x of some) {
    const was = { x: x.x, y: x.y, w: x.width, h: x.height }, open = !!window.WandHang && WandHang.assumed(x);
    const l = WandCard.look(x), p = WandCard.picture(x);
    const small = sized && (p.width < WandCard.MIN_PICTURE_CM || p.height < WandCard.MIN_PICTURE_CM);      // too small to say where the picture is
    if (colour) x.mouldingHex = colour;
    if (matColour) { WandCard._pin(x); x.matHex = matColour; }
    if (small && !('round' in change)) continue;
    const next = small ? { ...l, round: change.round } : { ...l, ...change };
    if (next.bar === l.bar && next.mat === l.mat && !!next.round === !!l.round) continue;      // as it is: reckoning the frame anew from a rounded size would let it creep
    if (sized && !small && (next.bar !== l.bar || next.mat !== l.mat)) {      // corners alone change no size
      const cx = x.x + x.width / 2, cy = x.y + x.height / 2, m = 2 * (next.bar + next.mat);
      x.width = Math.round((p.width + m) * 10) / 10; x.height = Math.round((p.height + m) * 10) / 10;
      if (open) x.assumedSize = { width: x.width, height: x.height };             // another frame around it confirms no size
      x.x = cx - x.width / 2; x.y = cy - x.height / 2;
      if (_fitOnWall(x, at.get(x))) went.push(x);
    }
    if (next.mat && !l.mat && !x.matHex) x.matHex = WandCard.MAT_COLORS[0][0];      // a new passepartout is the white its tile shows
    x.look = { barCm: next.bar, matCm: next.mat, round: !!next.round };
    WandCard._makeRoom(x, was, some);
  }
    if (all && sized) for (const x of some) if (_backOnWall(x, at.get(x)) && !went.includes(x)) went.push(x);      // somebody who made room was sent into the slope
    if (all && sized && some.length < frames.length) WandCard._keepOff(some, frames.filter(x => !some.includes(x)), at);
  };
  let left = [];
  if (all && sized) left = _putSizes(frames, put); else put(frames);
  // Who has this look already was not left out, whatever its rules say: the picture it was taken from above all (RG-6).
  const has = x => { const l = WandCard.look(x); return ['bar', 'mat', 'round'].every(k => !(k in change) || (k === 'round' ? !!l[k] === !!change[k] : l[k] === change[k])) && (x === f || ((!colour || x.mouldingHex === colour) && (!matColour || x.matHex === matColour))); };
  const named = Object.assign(left.filter(x => !has(x)), { why: (left.why || []).filter(q => !q.of || !has(q.of)) });
  if (left.length && frames.every(x => x === f || left.includes(x))) { back(); WandCard.setLooks.left = named; return false; }
  applyAndCommit(frames.filter(x => !left.includes(x)).map(x => x.id));
  if (!all && _refusedSize(f, back)) return false;
  WandCard.setLooks.left = named; WandCard.setLooks.went = went;
  saveToHistory(); refreshUI(); _flyBack(back.at);
  if (!all && sized) _saySized(f, went.includes(f));
  return true;
};
WandCard.setLooks.left = []; WandCard.setLooks.went = [];

/**
 * "Für alle": every frame grew or shrank around its middle. Those of them beside this one in its row move aside by half
 * the change, those above or below it in its column too, so the gaps between them stay as they were. Only pictures that
 * got the new frame themselves (`frames`): all others stay where they are (owner, 26.12.2026), and so do locked ones.
 */
WandCard._makeRoom = function (x, was, frames) {
  const dw = (x.width - was.w) / 2, dh = (x.height - was.h) / 2, cx = was.x + was.w / 2, cy = was.y + was.h / 2;
  if (Math.abs(dw) < 0.01 && Math.abs(dh) < 0.01) return;
  for (const o of frames) {
    if (o === x) continue;
    const ox = o.x + o.width / 2, oy = o.y + o.height / 2;
    const row = o.y < was.y + was.h && o.y + o.height > was.y, column = o.x < was.x + was.w && o.x + o.width > was.x;
    let mx = 0, my = 0;
    if (row && !column) mx = ox > cx ? dw : -dw;
    if (column && !row) my = oy > cy ? dh : -dh;
    if (!mx && !my) continue;
    o.x = Math.max(0, Math.min(state.wall.width - o.width, o.x + mx)); o.y = Math.max(0, Math.min(state.wall.height - o.height, o.y + my));
  }
};

/**
 * Somebody was left out ("Für alle"): it did not grow and made no room, so its neighbours grew towards it. Whoever is now nearer to it
 * than before, and nearer than 6 cm, goes back to the old gap, at most 6 cm; whoever stands behind that one makes room in the same way.
 * @param {object[]} got  who got the new frame, already in their new place
 * @param {object[]} left  who was left out
 * @param {Map<object, {x: number, y: number, width: number, height: number}>} at  every picture before the step
 */
WandCard._keepOff = function (got, left, at) {
  const gap = (a, b) => ({ x: Math.max(b.x - a.x - a.width, a.x - b.x - b.width), y: Math.max(b.y - a.y - a.height, a.y - b.y - b.height) });      // under 0: they share that stretch
  const wall = { x: state.wall.width, y: state.wall.height }, side = { x: 'width', y: 'height' };
  const far = x => Math.min(...left.map(q => { const g = gap(at.get(x), at.get(q)); return Math.hypot(Math.max(0, g.x), Math.max(0, g.y)); })), dist = new Map(got.map(x => [x, far(x)]));
  const fast = [...left];                                  // who does not give way any more
  for (const x of [...got].sort((a, b) => dist.get(a) - dist.get(b))) {
    let went = false;
    for (const p of fast) {
      const was = gap(at.get(x), at.get(p)), now = gap(x, p), short = {};
      for (const k of ['x', 'y']) if (was[k] >= -0.005) short[k] = Math.min(6, Math.max(0, was[k])) - now[k];
      const ways = Object.keys(short), o = { x: 'y', y: 'x' };
      if (!ways.length || ways.some(k => short[k] < 0.005) || (ways.length === 1 && now[o[ways[0]]] > 0)) continue;      // they lay over each other before, or are far enough apart
      const k = ways.sort((a, b) => short[a] - short[b])[0], to = x[k] + (at.get(x)[k] < at.get(p)[k] ? -short[k] : short[k]);
      x[k] = Math.max(0, Math.min(wall[k] - x[side[k]], to)); went = true;
    }
    if (went) fast.push(x);
  }
};

/**
 * Studio look, step 2: a corner of the frame as a small picture, in place of a word on a button (44 × 36 px).
 * The moulding is drawn three times its size, at most 16 px, the passepartout two and a half times, at most 22:
 * whatever the widths, some of the picture stays in the corner.
 */
WandCard._preview = function (colour, barCm, matCm, matColour = WandCard.MAT_COLORS[0][0]) {
  const bar = Math.max(2, Math.min(16, barCm * 3)), mat = Math.max(0, Math.min(22, matCm * 2.5, 28 - bar));
  return `<i class="hc-prev" aria-hidden="true" style="--col:${colour};--paper:${matColour};--bar:${bar}px;--mat:${mat}px"><b><u><em></em></u></b></i>`;
};

/**
 * The topics of a tab. On an upright phone one at a time, in a sheet that has the same height for all of them;
 * beside the wall (a phone on its side, a computer) the column shows them all, one under the other.
 */
WandCard.SUBS = {
  bild: [['museum', 'Museum'], ['fotos', 'Deine Fotos']],
  rahmen: [['leiste', 'Leiste'], ['mat', 'Passepartout'], ['groesse', 'Grösse'], ['form', 'Art']],
  haengen: [['haken', 'Aufhänger'], ['tiefe', 'Tiefe']],
  lage: [['abstand', 'Abstände'], ['mitte', 'Mitte'], ['ausrichten', 'Ausrichten'], ['linien', 'Linien'], ['fest', 'Fest']],
};
WandCard.sub = { bild: 'museum', rahmen: 'leiste', haengen: 'haken', lage: 'abstand' };

/** Show one topic of a tab; the choice stays for the next picture. With no id: draw the choice again. */
WandCard.showSub = function (tab, id) {
  const list = WandCard.SUBS[tab], pane = document.getElementById(`hc-pane-${tab}`);
  if (!list || !pane) return;
  if (id && list.some(([s]) => s === id)) { WandCard.sub[tab] = id; WandCard.closeOwn(); }
  const bare = tab === 'rahmen' && WandKind.bare(WandCard.frame()), gone = s => bare && (s === 'leiste' || s === 'mat');      // no moulding, no passepartout
  if (tab === 'haengen' && WandKind.of(WandCard.frame()) === 'poster') WandCard.sub.haengen = 'haken';      // paper has no depth to set
  const now = gone(WandCard.sub[tab]) ? 'groesse' : WandCard.sub[tab];
  if (tab === 'rahmen') for (const b of pane.querySelectorAll('[data-sub]')) b.hidden = gone(b.dataset.sub);
  for (const b of pane.querySelectorAll('[data-sub]')) b.setAttribute('aria-pressed', String(b.dataset.sub === now));
  // What is said about a field belongs to its topic: it goes when another topic comes.
  if (id) for (const i of pane.querySelectorAll('[aria-invalid]')) WandHome.fieldError(i, null, '.hc-figures');
  for (const s of pane.querySelectorAll('[data-sec]')) s.classList.toggle('hc-off', s.dataset.sec !== now);
  if (id === 'museum') WandCard._bringPic();
  if (window.WandBild && WandBild.show) WandBild.show();
  WandCard._page();
};

/** Which page is in front: "Details" stands in the head only where "Für alle" does not (theme-home.css). */
WandCard._page = function () {
  const card = document.getElementById('home-card');
  if (card) card.dataset.page = WandCard._own ? 'eigene' : [WandCard.tab, WandCard.sub[WandCard.tab]].filter(Boolean).join('-');
  if (window.WandBack) WandBack.sync();
  if (window.WandBlatt && WandBlatt.named) WandBlatt.named();
};

const _hcTape = () => WandUnits.compact() && WandUnits.isImperial();      // feet and inches carry their own signs
const _hcInch = () => (_hcTape() ? '' : ` in ${WandUnits.unitLabel()}`);
/** One tile. key: what the focus finds again after the row was drawn anew. */
const _hcTile = (key, attrs, on, inner, cls = '') => `<button type="button" class="hc-tile${cls}" data-key="${key}" ${attrs} aria-pressed="${!!on}">${inner}</button>`;
/** "Eigene": the colour or the width in force when it is none of the row, else a plus. */
const _hcOwn = (kind, name, on, inner) => _hcTile(`own-${kind}`, `data-own="${kind}" aria-label="${name}"`, on, inner);
const _hcEmpty = '<i class="hc-prev is-empty" aria-hidden="true"></i>';

/** Moulding and passepartout: a row of colours and a row of widths each. */
WandCard._lookHtml = function (f) {
  if (window.WandBild && WandBild.look && WandBild.on()) return WandBild.look(f);      // phone and tablet have their own order
  const l = WandCard.look(f), colour = (WandCard.moulding(f) || '#26262a').toLowerCase(), paper = f.matHex ? WandCard.mat(f) : WandCard.MAT_COLORS[0][0], len = WandUnits.screenLength;
  const known = (list, c) => list.some(([x]) => x === c);
  const row = (part, name, list, now, word) => {
    const own = !list.includes(now), long = own && _hcTape() && WandUnits.formatInputValue(now).length > 6;      // 10 3/4″: its tile needs more room than the others
    return `<div class="hc-field" role="group" aria-label="${name}"><span>Breite${_hcInch()}</span><div class="hc-tiles is-5${long ? ' is-long' : ''}">${list.map(v => _hcTile(`${part}-${v}`, `data-look="${part}" data-value="${v}" aria-label="${word(v)}"`, !own && v === now, v || part === 'bar' ? escHtml(WandUnits.formatInputValue(v)) : 'Ohne', v || part === 'bar' ? ' is-number' : '')).join('')}`
      + `${_hcOwn(part, own ? `${name}: ${escHtml(len(now))}, eigene` : `${name}: Eigene`, own, own ? `<span class="hc-number">${escHtml(WandUnits.formatInputValue(now))}</span>` : 'Eigene')}</div></div>`;
  };
  const head = (id, title, part, what) => `<h2><span>${title}</span>${WandCard._forAll(id, part, what)}</h2>`;
  const shut = WandCard._matShut(f), matTile = html => (shut ? html.replace('<button ', '<button disabled ') : html);
  const matPrev = c => WandCard._preview(colour, l.bar, Math.max(l.mat, 5), c);      // without a passepartout its colours still show
  return `<section class="hc-sec" data-sec="leiste">${head('id="hc-all"', 'Leiste', 'bar', 'diese Leiste')}<div class="hc-grid">
      <div id="hc-colors" class="hc-tiles is-4" role="group" aria-label="Rahmenfarbe">${WandCard.COLORS.map(([c, n]) => _hcTile(`c-${c}`, `data-color="${c}" aria-label="Rahmen ${n}"`, c === colour, `${WandCard._preview(c, l.bar, l.mat, paper)}<span>${n}</span>`, ' hc-color')).join('')}${_hcOwn('c', 'Rahmen: Eigene Farbe', !known(WandCard.COLORS, colour), `${known(WandCard.COLORS, colour) ? _hcEmpty : WandCard._preview(colour, l.bar, l.mat, paper)}<span>Eigene</span>`)}</div>
      ${row('bar', 'Breite der Leiste', WandCard.BARS, l.bar, v => `Leiste ${escHtml(len(v))}`)}</div></section>
    <section class="hc-sec" data-sec="mat">${head('id="hc-all-mat"', 'Passepartout', 'mat', 'dieses Passepartout')}<div class="hc-grid">
      <div id="hc-mat-colors" class="hc-tiles is-4" role="group" aria-label="Farbe des Passepartouts">${WandCard.MAT_COLORS.map(([c, n]) => matTile(_hcTile(`pc-${c}`, `data-mat-color="${c}" aria-label="Passepartout ${n}"`, l.mat > 0 && c === paper, `${matPrev(c)}<span>${n}</span>`, ' hc-color'))).join('')}${matTile(_hcOwn('pc', 'Passepartout: Eigene Farbe', l.mat > 0 && !known(WandCard.MAT_COLORS, paper), `${known(WandCard.MAT_COLORS, paper) ? _hcEmpty : matPrev(paper)}<span>Eigene</span>`))}</div>
      ${row('mat', 'Breite des Passepartouts', WandCard.MATS, l.mat, v => (v ? `Passepartout ${escHtml(len(v))}` : 'Ohne Passepartout'))}</div></section>`;
};

/** "Für alle" in the head of a topic. Narrow: the sign alone, the word stays for screen readers. */
WandCard._forAll = (id, part, what) => `<button type="button" class="hc-forall" ${id} data-key="all-${part}" data-all="${part}" aria-description="Alle Bilder bekommen ${what}">${WandIcons.svg('for-all', 20)}<span>Für alle</span></button>`;

/** Outer size and picture size in one sentence; a line may end before "aussen", never inside a measure. */
WandCard._sum = function (f) {
  const p = WandCard.picture(f), dim = (w, h) => WandUnits.formatDimensions(w, h).replace(/ /g, '\u00a0');
  if (WandKind.bare(f)) return `<b>${WandKind.WORD[WandKind.of(f)]} ${dim(f.width, f.height)}</b><span>Das Bild geht bis zum Rand.</span>`;
  return p.width >= 1 && p.height >= 1
    ? `<b>Bild ${dim(p.width, p.height)} · aussen\u00a0${dim(f.width, f.height)}</b><span>Der Plan rechnet mit der Aussengrösse.</span>`
    : `<b>Aussen ${dim(f.width, f.height)}</b><span>Leiste und Passepartout sind zusammen breiter als der Rahmen. Wähle unter Grösse ein grösseres Mass.</span>`;
};

/** The usual sizes of the picture itself, turned as the frame is. */
WandCard._formatsHtml = function (f) {
  const p = WandCard.picture(f), land = f.width > f.height, inch = _hcTape();
  return (inch ? WandCard.FORMATS_INCH : WandCard.FORMATS).map(([a, b]) => {
    const k = inch ? 2.54 : 1, [w, h] = land ? [b, a] : [a, b], l = WandCard.look(f), m = 2 * (l.bar + l.mat);
    const fits = !f.locked && w * k + m <= Math.min(500, state.wall.width) && h * k + m <= Math.min(500, state.wall.height);
    return _hcTile(`f-${a}`, `data-format="${a * k}x${b * k}"${fits ? '' : ' disabled'}`, Math.abs(p.width - w * k) < 0.2 && Math.abs(p.height - h * k) < 0.2, `${w} × ${h}`, ' is-number');
  }).join('');
};

/** The picture gets a usual size, the frame around it follows; its middle stays where it is. One undo step. */
WandCard.setFormat = function (a, b) {
  const f = WandCard.frame();
  if (!f || f.locked || !(a > 0) || !(b > 0)) return false;
  const t = !f.look && f.frameTypeId ? getFrameType(f.frameTypeId) : null, l = WandCard.look(f), m = 2 * (l.bar + l.mat), land = f.width > f.height, cx = f.x + f.width / 2, cy = f.y + f.height / 2;
  const w = Math.round(((land ? Math.max(a, b) : Math.min(a, b)) + m) * 100) / 100, h = Math.round(((land ? Math.min(a, b) : Math.max(a, b)) + m) * 100) / 100;
  if (w > 500 || h > 500 || (!f.assumedSize && Math.abs(w - f.width) < 0.01 && Math.abs(h - f.height) < 0.01)) return false;
  const back = _noteFrames();
  // A type's passepartout is reckoned from the width of the frame: at another width it would invent one. What was in force is saved.
  if (t && t.imageWidthCm) {
    const [bar, mat] = [WandCard.LIMITS.bar, WandCard.LIMITS.mat];
    if (l.bar < bar[0] || l.bar > bar[1] || l.mat < mat[0] || l.mat > mat[1]) return false;
    f.look = { barCm: l.bar, matCm: l.mat, round: l.round };
  }
  f.width = w; f.height = h; f.orientation = land ? 'landscape' : 'portrait';
  delete f.assumedSize;
  f.x = cx - w / 2; f.y = cy - h / 2;
  const went = _fitOnWall(f, back.at.get(f.id));
  if (f.staircaseLineLocked && isStaircaseWall()) enforceStaircaseLineLock(f);
  applyAndCommit([f.id]);
  if (_refusedSize(f, back)) return false;
  saveToHistory(); refreshUI(); _flyBack(back.at);
  _saySized(f, went);
  return true;
};

// ------------------------------------------------------------------
// "Eigene" (job 37): one page for one value, in the same sheet, with a way back in its head.
// 'c' and 'pc': colour of the moulding and of the passepartout (colour.js), 'bar' and 'mat': their widths.
// ------------------------------------------------------------------
WandCard._own = null;
WandCard._ownFor = null;      // the picture this page was opened on
WandCard.OWN = { c: 'Farbe der Leiste', pc: 'Farbe des Passepartouts', bar: 'Breite der Leiste', mat: 'Breite des Passepartouts' };
const _hcColourOf = (f, kind) => (kind === 'c' ? WandCard.moulding(f) || '#26262a' : f.matHex ? WandCard.mat(f) : WandCard.MAT_COLORS[0][0]).toLowerCase();

WandCard.openOwn = function (kind) {
  const f = WandCard.frame(), page = document.getElementById('hc-own-page');
  if (!f || !page || !WandCard.OWN[kind]) return;
  WandCard._own = kind; WandCard._ownFor = f.id;
  const back = `<h2><button type="button" class="hc-back" data-own-back aria-label="Zurück, ${WandCard.OWN[kind]}">${WandCard.OWN[kind]}</button></h2>`;
  if (kind === 'c' || kind === 'pc') {
    page.innerHTML = `${back}<div class="hc-colour"></div>`;
    // Drawn on the way, without an undo step: `was` brings it back when nothing comes of it (not after an undo: that made the picture anew).
    const id = f.id, keep = x => ({ of: x, mouldingHex: x.mouldingHex, matHex: x.matHex, look: x.look && { ...x.look } });
    let was = null;
    const undone = () => { const x = getFrame(id), w = was; was = null; if (!x || !w || w.of !== x) return; for (const k of ['mouldingHex', 'matHex', 'look']) if (w[k] === undefined) delete x[k]; else x[k] = w[k]; render(); };
    const put = hex => { const x = getFrame(id); if (!x || (kind === 'pc' && WandCard._matShut(x))) return false; if (!was || was.of !== x) was = keep(x); if (kind === 'c') x.mouldingHex = hex; else { WandCard._pin(x); x.matHex = hex; } return true; };
    WandColour.mount(page.querySelector('.hc-colour'), {
      value: _hcColourOf(f, kind), label: WandCard.OWN[kind],
      onInput: hex => { if (put(hex)) render(); },                          // while the finger is on it: drawn, not saved
      onDone: hex => {                                                       // let go: one undo step
        const x = getFrame(id);
        if (kind === 'pc' && x && WandCard._matShut(x)) { undone(); if (WandCard._own === kind) WandCard._ownUpdate(x); showRuleToast(WandCard.MAT_SHUT); return; }      // locked while the page was open
        if (kind === 'pc') WandCard.setMatColor(hex, x); else if (put(hex)) { saveToHistory(); refreshUI(); }
        was = null;
      },
      onBack: undone,
    });
  } else {
    // Feet and inches need a text field: a number field cannot show 1 1/4″ (it would stay empty), and the value carries its own sign.
    const pm = dir => `<button type="button" class="hc-pm" data-own-step="${dir}" aria-label="${WandCard.OWN[kind]}: ${dir > 0 ? 'mehr' : 'weniger'}">${dir > 0 ? '+' : '−'}</button>`;
    page.innerHTML = `${back}<div class="hc-grid"><div class="hc-figures"><div class="hc-step">${pm(-1)}<label><span>${_hcTape() ? 'Zoll' : 'Zentimeter'}</span><span class="hc-value"><input ${_hcTape() ? 'type="text" inputmode="text" data-figure autocomplete="off"' : 'type="number" step="0.1" min="0" inputmode="decimal"'} data-look-own="${kind}" aria-label="${WandCard.OWN[kind]}"></span></label>${pm(1)}</div></div><p class="hc-own-sum"></p></div>`;
  }
  page.hidden = false;
  document.getElementById('hc-pane-rahmen').classList.add('has-own');
  WandCard._ownUpdate(f); WandCard._page();
  page.closest('.hc-pane').scrollTop = 0;
};

/** The page shows what is in force (also after an undo). */
WandCard._ownUpdate = function (f) {
  const kind = WandCard._own, page = document.getElementById('hc-own-page');
  if (!kind || !page) return;
  const box = page.querySelector('.hc-colour'), i = page.querySelector('[data-look-own]');
  if (box) { box._colour.set(_hcColourOf(f, kind)); return; }
  if ((i.type === 'text') !== _hcTape()) { WandCard.openOwn(kind); return; }      // centimetres or feet and inches chosen meanwhile: the other kind of field
  const now = WandCard.look(f)[kind], text = WandUnits.formatInputValue(now);
  if (i !== document.activeElement || !i._typing) { i.value = i.defaultValue = text; i._typing = false; }
  const [lo, hi] = WandCard.LIMITS[kind];
  for (const b of page.querySelectorAll('[data-own-step]')) b.disabled = f.locked || (Number(b.dataset.ownStep) < 0 ? now <= lo : now >= hi);
  i.disabled = !!f.locked;
  page.querySelector('.hc-own-sum').innerHTML = WandCard._sum(f);
};

/** @param {boolean} [focus]  back to the tile it was opened from  @param {boolean} [undo]  Escape: nothing half done is saved */
WandCard.closeOwn = function (focus, undo) {
  const kind = WandCard._own, page = document.getElementById('hc-own-page');
  if (!kind || !page) return;
  if (undo) {                                                // Escape: what is half dragged or half typed is not taken over
    const box = page.querySelector('.hc-colour'), i = page.querySelector('[data-look-own]');
    if (box) box._colour.back();
    if (i) { i.value = i.defaultValue; i._typing = false; }
  }
  WandCard._own = null;                                      // first: what the blur saves draws the card anew and comes by here again
  if (page.contains(document.activeElement)) document.activeElement.blur();      // a figure half typed, a colour by the arrow keys: taken over for its own picture, one step
  page.hidden = true; page.innerHTML = '';
  document.getElementById('hc-pane-rahmen').classList.remove('has-own');
  WandCard._page();
  if (focus) document.querySelector(`#hc-look [data-own="${kind}"]`)?.focus();
};

/** Moulding 0.5 to 20 cm, passepartout 0 to 30 cm; one tap is half a centimetre (a quarter inch). */
WandCard.LIMITS = { bar: [0.5, 20], mat: [0, 30] };
WandCard.stepOwn = function (dir) {
  const f = WandCard.frame(), kind = WandCard._own;
  if (!f || !WandCard.LIMITS[kind]) return;
  const [lo, hi] = WandCard.LIMITS[kind], d = _hcTape() ? 0.635 : 0.5, now = WandCard.look(f)[kind];
  WandCard.setLook(kind, Math.max(lo, Math.min(hi, Math.round((now + dir * d) * 1000) / 1000)));
};

/** The card's pages (F1): id, label. Their tiles are in home-blatt.js. */
WandCard.TABS = [['bild', 'Bild'], ['rahmen', 'Rahmen'], ['haengen', 'Rückseite'], ['lage', 'Lage']];
WandCard.tab = 'rahmen';

/** Show one tab; the choice stays for the next picture. */
WandCard.showTab = function (id) {
  if (!WandCard.TABS.some(([t]) => t === id)) return;
  if (WandCard.tab !== id) WandCard.closeOwn();
  if (WandCard.tab !== id) {                                   // another tab begins at its top ("Details" had scrolled the sheet)
    for (let e = document.getElementById(`hc-pane-${id}`); e && e !== document.body; e = e.parentElement) if (e.scrollTop) e.scrollTop = 0;      // whichever box scrolls: the pane, the card, the sheet
  }
  WandCard.tab = id;
  for (const [t] of WandCard.TABS) {
    const p = document.getElementById(`hc-pane-${t}`);
    if (!p) continue;
    p.hidden = t !== id;
  }
  WandCard._museum(); WandCard._page();
  if (id === 'bild') WandCard._bringPic();
};

/** The museum pictures as a strip, made the first time the tab is seen; the one that hangs here is marked. */
WandCard._museum = function () {
  const box = document.getElementById('hc-museum'), f = WandCard.frame();
  if (!box || !f || WandCard.tab !== 'bild' || !window.WandMotifs) return;
  if (box.children.length < 2) box.insertAdjacentHTML('afterbegin', WandMotifs.list().map(m =>
    `<button type="button" class="hc-pic" data-hc-motif="${escHtml(m.id)}" aria-pressed="false" aria-label="${escHtml(`${m.title}, ${m.artist}`)}" title="${escHtml(`${m.title}, ${m.artist}`)}"><img src="motifs/thumb/${escHtml(m.id)}.jpg" alt="" loading="lazy" draggable="false" style="aspect-ratio:${Number(m.width) || 1} / ${Number(m.height) || 1}"><span>${escHtml(m.title)}</span></button>`).join(''));
  const a = f.imageAssetId && window.WandImagePool ? WandImagePool.getAsset(f.imageAssetId) : null, now = (a && a.motifId) || '';
  for (const b of box.querySelectorAll('[data-hc-motif]')) b.setAttribute('aria-pressed', String(b.dataset.hcMotif === now));
  if (box._now === now) return;
  if (box._tap !== now) WandCard._bringPic();                 // chosen in "Alle", undone: not in the strip itself
  box._now = now; box._tap = null;
};

/** The strip begins at the picture that hangs here (a frame without one: at the start). Never after a tap in the strip itself: nothing may move away under the finger. */
WandCard._bringPic = () => requestAnimationFrame(() => {                    // the sheet may open only after the tab was chosen
  const box = document.getElementById('hc-museum'), b = box && box.querySelector('[data-hc-motif][aria-pressed="true"]');
  if (!box || !box.clientWidth) return;
  const a = box.getBoundingClientRect(), r = b && b.getBoundingClientRect();
  box.scrollLeft = r ? box.scrollLeft + r.left - a.left - 60 : 0; box.scrollTop = r ? box.scrollTop + r.top - a.top - 20 : 0;
});

/** A page of the card opens (its tile, home-blatt.js). "Rückseite" turns the picture round (home-back.js). */
WandCard.tapTab = function (id) {
  if (id === 'haengen' && window.WandBild && WandBild.toBack && WandBild.on()) { WandCard._fold(); WandBild.toBack(); return; }      // phone and tablet: a tab of "Mehr"
  WandCard.showTab(id);
  WandCard.closeOwn(); WandCard._fold();
  if (window.WandFull && WandFull.on()) WandFull.settings(true);
  if (window.WandBild && WandBild.on && WandBild.on()) document.querySelector('.app-body > .panel-right').scrollTop = 0;      // one box scrolls for all pages there: a new page begins at its top
  if (window.WandBack) { WandBack.want = id === 'haengen'; WandBack.sync(); }
};

/** An upright phone: "Details" stands in the place of the page it was opened on (theme-home.css); another page, picture or question shows itself again. */
WandCard._upright = () => !!window.WandFull && WandFull.on() && !WandFull.sideways();
WandCard._fold = function () {
  if (!WandCard._exact || !WandCard._upright()) return;
  WandCard._exact = false; WandCard.update();
};

/** Bring the tab forward that holds this element (a question someone is sent to answer). */
WandCard.reveal = function (el) {
  const p = el && el.closest && el.closest('.hc-pane');
  if (p && p.id === 'hc-pane-haengen' && window.WandBild && WandBild.toBack && WandBild.on()) { WandCard._fold(); WandBild.toBack(); return el; }
  if (p) { WandCard.showTab(p.id.replace('hc-pane-', '')); WandCard._fold(); }
  const sec = el && el.closest && el.closest('[data-sec]');
  const own = el && el.closest && el.closest('.bi[data-bi]');
  if (p && own && p.id === 'hc-pane-rahmen') WandCard.showSub('rahmen', own.dataset.bi === 'groesse' ? 'groesse' : 'leiste');
  if (p && sec) WandCard.showSub(p.id.replace('hc-pane-', ''), sec.dataset.sec);
  if (p && window.WandFull && WandFull.on()) WandFull.settings(true);
  if (p && window.WandBack && p.id === 'hc-pane-haengen') { WandBack.want = true; WandBack.sync(); }
  return el;
};

WandCard.FIELDS = {
  'hc-width':  { label: 'Breite', say: 'Breite mit Rahmen', get: f => f.width },
  'hc-height': { label: 'Höhe', say: 'Höhe mit Rahmen', get: f => f.height },
  'hc-centre': { label: 'Bildmitte ab Boden', get: f => state.wall.height - f.y - f.height / 2 },
  'hc-left':   { label: 'Links', get: f => f.x },
  'hc-right':  { label: 'Rechts', get: f => WandZones.sides(f, state.wall).right },
  'hc-top':    { label: 'Bis Decke', slope: 'Bis Schräge', get: f => WandZones.sides(f, state.wall).top },      // under a slope to the slope, at its nearer corner
  'hc-bottom': { label: 'Bis Boden', get: f => WandZones.sides(f, state.wall).bottom },
};
/** The figures that say where the picture hangs: typing one moves it, its size stays (job 36). The first four are the page "Abstände". */
WandCard.SIDES = ['hc-left', 'hc-right', 'hc-top', 'hc-bottom'];
WandCard.PLACES = [...WandCard.SIDES, 'hc-centre'];
const _hcUp = id => id === 'hc-top' || id === 'hc-bottom' || id === 'hc-centre';

/**
 * Where a figure may stand. Position: the picture stays on the wall, the limits a drag has.
 * A typed figure up to EDGE outside counts as the edge (a shown limit is rounded).
 */
WandCard.EDGE = 0.2;
WandCard.range = function (id, f) {
  const W = state.wall.width, H = state.wall.height;
  if (id === 'hc-left' || id === 'hc-right') return [0, Math.max(0, W - f.width)];
  if (id === 'hc-top' || id === 'hc-bottom') { const s = WandZones.sides(f, state.wall); return [0, Math.max(0, s.top + s.bottom)]; }      // the room between the floor and the ceiling or slope above it
  if (id === 'hc-centre') return [H - Math.max(0, H - f.height) - f.height / 2, H - f.height / 2];
  return [1, 500];
};

/** Write one figure. One undo step; pictures at a fixed distance come along. */
WandCard.setFigure = function (id, cm) {
  const f = WandCard.frame();
  let places;
  if (!f || !Number.isFinite(cm)) return false;
  if (id === 'hc-width' || id === 'hc-height') {
    if (cm < 1 || cm > 500 || !WandCard.roomFor(f, id, cm)) return false;
    // Grow from the middle: the picture stays where the eye put it.
    // While the size is only assumed, the picture's own proportions count: the other side goes along.
    const back = _noteFrames(), k = window.WandHang && WandHang.assumed(f) ? cm / (id === 'hc-width' ? f.width : f.height) : null, set = (side, at, v) => { f[at] += (f[side] - v) / 2; f[side] = Math.round(v * 100) / 100; };
    if (k && Math.max(f.width, f.height) * k > 500) return false;
    if (id === 'hc-width' || k) set('width', 'x', id === 'hc-width' ? cm : f.width * k);
    if (id === 'hc-height' || k) set('height', 'y', id === 'hc-height' ? cm : f.height * k);
    delete f.assumedSize;
    if (f.staircaseLineLocked && isStaircaseWall()) enforceStaircaseLineLock(f);
    if (_lockedOut(f, back)) return false;
    const went = _backOnWall(f, back.at.get(f.id));                           // only as far as it must (owner, 27.12.2026)
    applyAndCommit([f.id]);
    if (_refusedSize(f, back)) return false;
    saveToHistory(); refreshUI(); _flyBack(back.at);
    _saySized(f, went);
    return true;
  } else {
    const [lo, hi] = WandCard.range(id, f);
    if (cm < lo - WandCard.EDGE || cm > hi + WandCard.EDGE) return false;      // not off the wall
    cm = Math.max(lo, Math.min(hi, cm));
    const can = canNudgeSelection([f]);
    if (f.locked || !can.ok) { if (!f.locked) showSelectionBlockedToast(can); return false; }
    const by = cm - WandCard.FIELDS[id].get(f), dx = _hcUp(id) ? 0 : id === 'hc-left' ? by : -by, dy = !_hcUp(id) ? 0 : id === 'hc-top' ? by : -by;
    places = _framePlaces();
    f.x += dx; f.y += dy;
    const moved = [f.id];
    for (const [cid, d] of Object.entries(computeDistanceClusterCoMovement(moved, dx, dy))) {
      const c = getFrame(cid);
      if (!c || c.locked || moved.includes(cid)) continue;
      c.x = Math.max(0, Math.min(state.wall.width - c.width, c.x + d.dx)); c.y = Math.max(0, Math.min(state.wall.height - c.height, c.y + d.dy)); moved.push(cid);
    }
    applyAndCommit(moved);
  }
  saveToHistory();
  refreshUI();
  _flyBack(places);
  if (Math.abs(WandCard.FIELDS[id].get(f) - cm) > 0.05) sayAfter(_inTheWay(f, _hcUp(id) ? 'v' : 'h'));
  return true;
};

/** Frame colour of the selected picture, or of every picture on the wall. */
WandCard.setColor = function (hex, all) {
  const f = WandCard.frame();
  if (!f || !/^#[0-9a-fA-F]{6}$/.test(hex || '')) return false;
  for (const x of all ? state.frames : [f]) if (!WandKind.bare(x)) x.mouldingHex = hex.toLowerCase();
  saveToHistory();
  refreshUI();
  return true;
};

/**
 * Colour of the passepartout of one picture. Without a passepartout there would be nothing to see: it gets one of a
 * usual width with it, in the same undo step.
 */
WandCard.NEW_MAT_CM = 6;
/** A locked picture keeps its size, so it gets no passepartout: without one there is nothing to colour. */
WandCard._matShut = f => !!f.locked && !(WandCard.look(f).mat > 0);
WandCard.MAT_SHUT = 'Das Bild ist gesperrt und hat kein Passepartout. Entsperre es zuerst.';
WandCard.setMatColor = function (hex, f = WandCard.frame()) {
  if (!f || !/^#[0-9a-fA-F]{6}$/.test(hex || '')) return false;
  if (!(WandCard.look(f).mat > 0)) return WandCard._matShut(f) ? false : WandCard.setLooks({ mat: WandCard.NEW_MAT_CM }, false, null, hex.toLowerCase(), f);
  WandCard._pin(f); f.matHex = hex.toLowerCase();
  saveToHistory();
  refreshUI();
  return true;
};

/** The pool opens for this picture: a tap there puts a photo into its frame, also into one that has a photo already. */
WandCard.fromPool = function () {
  const f = WandCard.frame();
  WandHome.tool('pictures');
  if (f) { WandHome._fillFor = WandHome._swapFor = f.id; WandHome._fillNote(); }
};

function _hcPicture(f) {
  const a = f.imageAssetId && window.WandImagePool ? WandImagePool.getAsset(f.imageAssetId) : null;
  const m = a && a.motifId ? WandMotifs.find(a.motifId) : null;
  const url = getFrameImageUrl(f) || f.thumbnailDataUrl;
  return { url, text: m ? `${m.title}, ${m.artist}, ${m.year}` : frameHasImage(f) ? (a && a.displayName) || 'Eigenes Foto' : 'Noch kein Bild' };
}

/** To the question of the card about the sloped ceiling; false: there is none. `card`: where it stands, that of a picture ledge is in zones-ui.js. */
WandCard.toSlope = function (card = '#home-card') {
  const at = document.querySelector(`${card} .hc-slope-out [data-slope-under]`);
  if (!at) return false;
  WandCard.reveal(at); at.scrollIntoView({ block: 'center' }); at.focus({ preventScroll: true });
  return true;
};

WandCard.measured = function () {                       // the hint has done its job
  try { localStorage.setItem(WandCard.SEEN_KEY, '1'); } catch { /* private mode */ }
  document.getElementById('hc-hint')?.remove();
};

/**
 * "Fest" (job 35): what holds this picture and the way out of it: its own lock first, always there; then its group, every rule it is part of and every line it is fixed to,
 * each with one button. Before, what a right click had tied could be loosened only when it was in the way, and a phone could not take off a lock at all.
 */
WandCard._ties = function (f) {
  const group = getGroupForFrame(f.id), guide = l => (state.guides || []).find(g => g.id === l.guideId);
  return [
    { do: 'lock', text: f.locked ? 'Gesperrt: Das Bild bleibt, wo es ist.' : (group && group.locked) || (f.staircaseLineLocked && isStaircaseWall()) ? 'Das Bild selbst ist nicht gesperrt.' : 'Das Bild lässt sich verschieben.', way: f.locked ? 'Entsperren' : 'Sperren', icon: f.locked ? 'unlock' : 'lock' },
    ...(group ? [{ do: 'group', id: group.id, text: `Gehört zur Gruppe „${group.name}“.`, way: 'Auflösen' }] : []),
    ...(group && group.locked ? [{ do: 'group-lock', id: group.id, text: `Die Gruppe „${group.name}“ ist gesperrt.`, way: 'Entsperren', icon: 'unlock' }] : []),
    ...(state.constraints || []).filter(c => c.enabled !== false && WandRules.referencesAny(c, new Set([f.id]))).map(c => ({ do: 'rule', id: c.id, text: `${_ruleInWords(c)}.`, way: 'Lösen' })),
    ...(state.guideLocks || []).filter(l => l.frameId === f.id && l.enabled !== false && guide(l)).map(l => ({ do: 'guide', id: l.id, text: 'Bleibt an einer Hilfslinie.', way: 'Lösen' })),
    ...(f.staircaseLineLocked && isStaircaseWall() ? [{ do: 'stairs', text: 'Bleibt auf der Linie über der Treppe.', way: 'Lösen' }] : []),
  ];
};
WandCard._tied = function (f) {
  const box = document.getElementById('hc-ties');
  if (!box) return;
  const html = WandCard._ties(f).filter(t => !(window.WandBild && WandBild.on && WandBild.on() && (t.do === 'lock' || WandBild.covers(f, t.id)))).map(t => `<li><span>${escHtml(t.text)}</span><button type="button" class="btn btn-secondary" data-tie="${t.do}"${t.id ? ` data-tie-id="${escHtml(t.id)}"` : ''} aria-label="${escHtml(`${t.way}: ${t.text}`)}">${t.icon ? WandIcons.svg(t.icon, 17) : ''}<span>${t.way}</span></button></li>`).join('');
  if (box._html === html) return;
  const at = [...box.querySelectorAll('button')].indexOf(document.activeElement);
  box.innerHTML = box._html = html;
  if (at >= 0) { const l = box.querySelectorAll('button'); l[Math.min(at, l.length - 1)].focus({ preventScroll: true }); }
};
/**
 * "Linien" (job 35): the guide lines of this wall. The known ones are there or not, with one tap; a line of one's own is added in the middle and pulled on the wall.
 * They only help to look and to snap, nothing is printed.
 */
WandCard.LINES = [
  ['eye', 'Augenhöhe', g => g.type === 'eye-level', () => addEyeLevelGuide()],
  ['rim', 'Rand', g => g.type === 'safe-zone', () => WandCard._addRim(10)],
  ['mid-v', 'Mitte senkrecht', g => g.type === 'wall-center' && g.orientation === 'vertical', () => addWallCenterGuide('vertical')],
  ['mid-h', 'Mitte waagrecht', g => g.type === 'wall-center' && g.orientation === 'horizontal', () => addWallCenterGuide('horizontal')],
];
/** How far the lines along the rim are from it, when all four are equally far; else null. */
WandCard._rimCm = function () {
  const w = state.wall, all = (state.guides || []).filter(g => g.type === 'safe-zone').map(g => { const size = g.orientation === 'vertical' ? w.width : w.height; return Math.min(g.position, size - g.position); });
  return all.length && all.every(v => Math.abs(v - all[0]) < 0.05) ? all[0] : null;
};
WandCard._addRim = function (cm) {
  const w = state.wall, line = (orientation, position, word) => createGuide({ orientation, position, type: 'safe-zone', color: GUIDE_COLORS['safe-zone'], name: `Rand ${word} ${WandUnits.formatLength(cm)}` });
  state.guides = [...(state.guides || []), line('vertical', cm, 'links'), line('vertical', w.width - cm, 'rechts'), line('horizontal', cm, 'oben'), line('horizontal', w.height - cm, 'unten')];
};
WandCard._dropLines = function (is) {
  const gone = new Set(state.guides.filter(is).map(g => g.id));
  state.guides = state.guides.filter(g => !gone.has(g.id));
  state.guideLocks = (state.guideLocks || []).filter(l => !gone.has(l.guideId));
  if (gone.has(state.selectedGuideId)) state.selectedGuideId = null;
};
WandCard._line = function (what, id) {
  const known = WandCard.LINES.find(l => l[0] === what), before = state.historyIndex;
  if (known) { if ((state.guides || []).some(known[2])) WandCard._dropLines(known[2]); else known[3](); }
  else if (what === 'own-h') addGuide('horizontal', state.wall.height / 2, { name: 'Waagrechte Linie' });
  else if (what === 'own-v') addGuide('vertical', state.wall.width / 2, { name: 'Senkrechte Linie' });
  else if (what === 'drop') WandCard._dropLines(g => g.id === id);
  if (state.historyIndex === before) saveToHistory();                          // the functions of guides.js save by themselves
  refreshUI();
};
/** Another distance for all four: a figure that does not fit is refused, the old one comes back. */
WandCard._rim = function (el) {
  const cm = WandUnits.sayUnread(el) ? null : WandUnits.parseNumberInput(el.value), most = Math.min(state.wall.width, state.wall.height) / 2;
  if (Number.isFinite(cm) && cm > 0 && cm < most) { WandCard._dropLines(g => g.type === 'safe-zone'); WandCard._addRim(cm); saveToHistory(); refreshUI(); }
  else if (cm !== null) showRuleToast(`Der Abstand zum Rand geht von ${WandUnits.formatLength(1, 0)} bis ${WandUnits.formatLength(Math.floor(most - 0.1), 0)}.`);
  WandCard._lined(true);
};
WandCard._lined = function (anew) {
  const box = document.getElementById('hc-lines'), list = state.guides || [];
  if (!box) return;
  const own = list.filter(g => !WandCard.LINES.some(l => l[2](g))), rim = list.some(g => g.type === 'safe-zone'), cm = WandCard._rimCm();
  const tile = (key, word, on) => `<button type="button" class="btn btn-secondary" data-line="${key}"${on == null ? '' : ` aria-pressed="${on}"`}>${word}</button>`;
  const html = `<div class="hc-places">${WandCard.LINES.map(l => tile(l[0], l[1], list.some(l[2]))).join('')}${tile('own-h', '+ Waagrecht')}${tile('own-v', '+ Senkrecht')}</div>
    ${rim ? `<div class="hc-line"><label for="hc-rim-cm">Abstand zum Rand</label><span class="hc-value"><input id="hc-rim-cm" ${WandUnits.figureAttrs(cm)}>${_hcTape() ? '' : `<span>${WandUnits.unitLabel()}</span>`}</span></div>` : ''}
    ${own.length ? `<ul class="hc-ties">${own.map(g => { const v = g.orientation === 'vertical', text = `${v ? 'Senkrecht' : 'Waagrecht'}, ${WandUnits.formatLength(v ? g.position : state.wall.height - g.position)} ${v ? 'von links' : 'vom Boden'}`; return `<li><span>${escHtml(text)}</span><button type="button" class="btn btn-secondary" data-line="drop" data-line-id="${escHtml(g.id)}" aria-label="${escHtml(`Linie entfernen: ${text}`)}">Entfernen</button></li>`; }).join('')}</ul>` : ''}`;
  if (box._html === html && !anew) return;
  const at = document.activeElement, key = box.contains(at) ? (at.id ? `#${at.id}` : `[data-line="${at.dataset.line}"]`) : null;
  box.innerHTML = box._html = html;
  if (key) (box.querySelector(key) || box.querySelector('button')).focus({ preventScroll: true });
};
/** One of them is loosened: one step to undo, said with the way back. The picture stays where it is. */
WandCard._loosen = function (what, id) {
  const f = WandCard.frame();
  if (!f) return;
  if (what === 'rule') { releaseRules([id]); return; }
  const group = id && state.groups.find(g => g.id === id);
  let text = '';
  if (what === 'lock') { f.locked = !f.locked; text = f.locked ? 'Das Bild ist gesperrt.' : 'Das Bild ist entsperrt.'; }
  else if (what === 'group' && group) { state.groups = state.groups.filter(g => g !== group); if (state.selectedGroupId === id) state.selectedGroupId = null; text = `Die Gruppe „${group.name}“ ist aufgelöst.`; }
  else if (what === 'group-lock' && group) { group.locked = false; text = `Die Gruppe „${group.name}“ ist entsperrt.`; }
  else if (what === 'guide') { state.guideLocks = state.guideLocks.filter(l => l.id !== id); text = 'Die Verbindung zur Hilfslinie ist gelöst.'; }
  else if (what === 'stairs') { f.staircaseLineLocked = false; text = 'Das Bild ist von der Linie gelöst.'; }
  if (!text) return;
  saveToHistory(); refreshUI();
  const step = state.history[state.historyIndex];
  WandImagePool.showUndoToast(text, () => { if (state.history[state.historyIndex] === step) undo(); }, 7000);
};

/** Figures only — also during a drag, when nothing else of the card changes. */
WandCard.figures = function () {
  const f = WandCard.frame();
  if (!f || !document.getElementById('home-card')) return;
  for (const [id, d] of Object.entries(WandCard.FIELDS)) {
    const el = document.getElementById(id);
    const typing = el === document.activeElement && el._wandShown && el.value !== el._wandShown.text;
    if (!typing) WandUnits.setInputValue(el, d.get(f));
    el.disabled = f.locked && WandCard.PLACES.includes(id);
    // − and + stop where the figure ends (1 to 500 cm and never less than moulding plus passepartout; the edge of the wall): a sign that does nothing is grey.
    const size = id === 'hc-width' || id === 'hc-height', to = dir => (window.WandFull && WandFull.stepTo ? WandFull.stepTo(id, dir, f) : d.get(f) + dir);
    const dead = dir => (size ? to(dir) < 1 || to(dir) > 500 || !WandCard.roomFor(f, id, to(dir)) : (to(dir) - d.get(f)) * dir < 0.005);
    const signs = document.querySelectorAll(`#home-card [data-step][data-for="${id}"]`);
    for (const b of signs) b.disabled = el.disabled || dead(Number(b.dataset.step));
    if (!d.slope) continue;
    const name = WandZones.sides(f, state.wall).slope ? d.slope : d.label, word = el.closest('label').firstElementChild;
    if (word.textContent !== name) { word.textContent = name; for (const b of signs) b.setAttribute('aria-label', `${name}: ${b.dataset.step > 0 ? 'mehr' : 'weniger'}`); }
  }
};

/**
 * Job 6: what a drag onto a neighbour wall does, as a button ("An Wand B platzieren"). The picture keeps its
 * height above the floor and its distance from the corner it goes round. Null when it does not fit there.
 */
WandCard.acrossTo = function (f, side) {
  if (!f || f.locked || !window.WandRoom || !window.WandRoomUI) return null;
  const n = WandRoom.neighbours(state, state.activeWallId)[side], flat = WandRoomUI.flat();
  const u = n && flat && flat.find(q => q.wallId === n.wallId && !q.open);
  if (!u || f.width > u.width || f.height > u.height) return null;
  const fit = (v, max) => Math.round(Math.max(0, Math.min(max, v)) * 10) / 10;
  const fromCorner = side === 'left' ? f.x : state.wall.width - f.x - f.width;
  const x = side === 'left' ? u.width - f.width - fromCorner : fromCorner;
  return { wallId: n.wallId, letter: WandRoom.letter(state, n.wallId), x: fit(x, u.width - f.width), y: fit(u.height - (state.wall.height - f.y), u.height - f.height) };
};

WandCard.across = function (side) {
  const f = WandCard.frame(), t = WandCard.acrossTo(f, side);
  if (t) WandRoomUI.moveAcross(f.id, t.wallId, t.x, t.y);
};

/**
 * "Für alle" in the head of a topic: only what this topic shows goes to every picture. 'bar': colour and width of
 * the moulding, 'mat': of the passepartout, 'round': the corners, 'look': all of it. One undo step; locked pictures are left out, and by name whoever would push one.
 */
WandCard.forAll = function (part) {
  const f = WandCard.frame();
  if (!f) return false;
  const l = WandCard.look(f), change = {};
  const whole = part === 'look', ok = k => l[k] >= WandCard.LIMITS[k][0] && l[k] <= WandCard.LIMITS[k][1];
  if (whole) { change.round = l.round; for (const k of ['bar', 'mat']) if (ok(k)) change[k] = l[k]; }
  else if (part === 'round') change.round = l.round;
  else if (l[part] >= WandCard.LIMITS[part][0] && l[part] <= WandCard.LIMITS[part][1]) change[part] = l[part];      // a type's own figure may lie outside what the card offers: it is left as it is
  if (!WandCard.setLooks(change, true, part === 'bar' || whole ? _hcColourOf(f, 'c') : null, part === 'mat' || (whole && l.mat > 0) ? _hcColourOf(f, 'pc') : null)) {
    if (WandCard.setLooks.left.length) showRuleToast(_stayAsTheyAre(WandCard.setLooks.left));
    return false;
  }
  const who = state.frames.some(x => x.locked && x !== f) ? 'Alle Bilder ausser den gesperrten haben jetzt' : 'Alle Bilder haben jetzt', but = _butNot(WandCard.setLooks.left), went = _backText(WandCard.setLooks.went.filter(x => !WandCard.setLooks.left.includes(x))), size = but || went ? '' : ' Die Bilder behalten ihre Grösse.';      // with a name in it the sentence is long enough for a phone
  const done = whole ? `${who} dieses Aussehen${but}.${size}` : part === 'bar' ? `${who} diese Leiste${but}.${size}` : part === 'mat' ? `${who} dieses Passepartout${but}.${size}` : `${who} diese Form.`, said = applyAndCommit.said;
  sayHeld({ rules: [], ...said, text: _andOver([done, part !== 'round' && went, said && said.text].filter(Boolean).join(' ')) });
  return true;
};

WandCard.update = function () {
  const card = document.getElementById('home-card'), editor = document.getElementById('frame-editor');
  if (!card) return;
  const f = WandCard.frame();
  if (!f) WandCard.closeOwn();                               // while its field is still there: a figure half typed is taken over
  const other = !!f && WandCard._for !== f.id;
  if ((other || !f) && WandCard._upright()) WandCard._exact = false;
  card.hidden = !f;
  editor.classList.toggle('has-card', !!f);
  editor.classList.toggle('is-exact', WandCard._exact);
  document.getElementById('hc-exact').setAttribute('aria-expanded', String(WandCard._exact));
  if (!f) return;
  if (other) { WandCard._for = f.id; WandCard.closeOwn(); WandCard._bringPic(); for (const id of Object.keys(WandCard.FIELDS)) WandHome.fieldError(document.getElementById(id), null, '.hc-figures'); }      // another picture: its own errors
  const name = document.getElementById('hc-name');
  name.placeholder = WandChecks.title(f);                    // no name of its own: what it is and its size
  if (name !== document.activeElement) name.value = WandChecks.autoName(f.name) ? '' : f.name;
  const p = _hcPicture(f), img = document.getElementById('hc-img');
  document.getElementById('hc-sub').textContent = p.text;
  img.hidden = !p.url;
  if (p.url && img.getAttribute('src') !== p.url) img.src = p.url;
  img.style.aspectRatio = `${f.width} / ${f.height}`;
  const own = WandCard.moulding(f);
  img.style.borderColor = own || '#26262a';
  const across = document.getElementById('hc-across'), sides = ['left', 'right'].map(side => [side, WandCard.acrossTo(f, side)]).filter(([, t]) => t);
  const acrossHtml = sides.map(([side, t]) => `<button type="button" class="btn btn-secondary" data-across="${side}">${escHtml(`An Wand ${t.letter} platzieren`)}</button>`).join('');
  if (across._html !== acrossHtml) { across.innerHTML = across._html = acrossHtml; across.hidden = !sides.length; }
  const turn = document.getElementById('hc-turn'), up_ = f.width > f.height;
  turn.setAttribute('aria-label', up_ ? 'Hoch drehen' : 'Quer drehen');
  turn.querySelector('i').className = `hc-shape ${up_ ? 'is-up' : 'is-wide'}`;
  WandCard._tied(f);
  WandCard._lined();
  const eye = document.getElementById('hc-eye-cm');
  if (eye !== document.activeElement) WandUnits.setInputValue(eye, WandCentreLine.get(state));
  document.getElementById('hc-eye').disabled = !!f.locked;
  document.getElementById('hc-turn').disabled = !!f.locked || f.width === f.height;
  document.getElementById('hc-pool').hidden = !(state.imageAssets || []).length;
  for (const b of card.querySelectorAll('#hc-crop, #hc-out')) b.hidden = !frameHasImage(f);
  document.getElementById('hc-photos').dataset.n = document.querySelectorAll('#hc-photos > :not([hidden])').length;
  if (window.WandCrop && WandCrop.sync) WandCrop.sync();
  for (const el of card.querySelectorAll('[data-unit]')) el.textContent = WandUnits.compact() && WandUnits.isImperial() ? '' : WandUnits.unitLabel();      // 4′ 9″ carries its own signs
  card.toggleAttribute('data-tape', _hcTape());
  // Moulding and passepartout are drawn anew when something of them changed; the focus stays on the same tile.
  const look = document.getElementById('hc-look'), lookHtml = WandCard._lookHtml(f);
  if (look._html !== lookHtml) {
    const key = look.contains(document.activeElement) ? document.activeElement.dataset.key : null;
    look.innerHTML = look._html = lookHtml;
    if (key) [...look.querySelectorAll('[data-key]')].find(b => b.dataset.key === key)?.focus({ preventScroll: true });
  }
  const formats = document.getElementById('hc-formats'), formatsHtml = WandCard._formatsHtml(f);
  document.querySelector('.hc-formats > span').textContent = _hcTape() ? 'Bild in Zoll' : `Bild${_hcInch()}`;
  if (formats._html !== formatsHtml) {
    const key = formats.contains(document.activeElement) ? document.activeElement.dataset.key : null;
    formats.innerHTML = formats._html = formatsHtml;
    if (key) formats.querySelector(`[data-key="${key}"]`)?.focus({ preventScroll: true });
  }
  const kind = WandKind.of(f), bare = kind !== 'frame';
  card.dataset.kind = kind;
  look.hidden = bare;
  for (const b of card.querySelectorAll('[data-kind]')) { b.setAttribute('aria-pressed', String(b.dataset.kind === kind)); b.disabled = !!f.locked; }
  for (const b of card.querySelectorAll('#hc-pane-rahmen button[data-look="round"], #hc-all-form')) b.hidden = bare;
  for (const id of ['hc-width', 'hc-height']) document.getElementById(id).closest('label').querySelector('span').textContent = bare || (window.WandBild && WandBild.on && WandBild.on()) ? WandCard.FIELDS[id].label : WandCard.FIELDS[id].say;      // phone and tablet: the heading above says "mit Rahmen"
  document.getElementById('hc-pane-rahmen').setAttribute('aria-label', WandKind.WORD[kind]);
  document.getElementById('hc-pane-haengen').setAttribute('aria-label', kind === 'poster' ? 'Befestigen' : 'Rückseite');
  const round = WandCard.look(f).round;
  for (const b of document.querySelectorAll('#hc-pane-rahmen [data-look="round"]')) b.setAttribute('aria-pressed', String((b.dataset.value === 'true') === round));
  document.querySelector('.hc-look-sum').innerHTML = WandCard._sum(f);
  WandCard._ownUpdate(f);
  WandCard._museum();
  const on = WandLedge.under(f), ledge = document.getElementById('hc-ledge');
  ledge.hidden = !WandLedge.list(state).length;
  ledge.querySelector('span').textContent = on ? `Steht auf „${on.label}“, kein eigenes Bohrloch.` : '';
  document.getElementById('hc-stand').hidden = !!on;
  const size = document.getElementById('hc-size'), open = window.WandHang && WandHang.assumed(f) ? WandHang.open().length : 0;
  const ask = !open ? '' : `<div class="nail-box is-open"><h2>Grösse angenommen: ${WandUnits.compact() && WandUnits.isImperial() ? WandUnits.formatDimensions(f.width, f.height) : `${WandUnits.formatValue(f.width, 0)} × ${WandUnits.formatValue(f.height, 0)} ${WandUnits.unitLabel()}`}. Stimmt das?</h2>
    <p>${WandKind.bare(f) ? 'Miss das Bild.' : 'Miss das Bild mit Rahmen.'} Stimmt es nicht, ändere oben Breite oder Höhe.</p><p class="is-short">Angenommen. Miss dein Bild, wie es hängt.</p>
    <div class="hc-size-acts"><button type="button" class="btn btn-primary" data-size="one">Ja, stimmt</button>${open > 1 ? `<button type="button" class="btn btn-secondary" data-size="all">Stimmt für alle ${open}</button>` : ''}</div></div>`;
  if (size._html !== ask) size.innerHTML = size._html = ask;
  // Over a stair (stairs-ui.js): too low says why, one button puts it where the rule of thumb begins.
  const low = window.WandStairs && WandStairs.on() && typeof getFrameStaircaseViolation === 'function' ? getFrameStaircaseViolation(f) : null, up = low ? Math.max(1, Math.ceil(-getDeltaToMoveFrameToStaircaseSafetyLine(f))) : 0;
  const stairs = !low ? '' : `<div class="nail-box is-open hc-stairs-low" role="status"><h2>Zu tief über der Treppe</h2>
    <p>Unterkante ${WandUnits.screenLength(Math.max(0, Math.round(low.minBottomCornerDistanceCm)))} über ${state.wall.staircase.handrail ? 'den Stufen, der Handlauf liegt dazwischen' : 'den Stufen'}. Frei bleiben sollen ${WandUnits.screenLength(low.requiredSafetyDistanceCm)} (Faustregel, keine Norm).</p>
    <div class="hc-size-acts"><button type="button" class="btn btn-primary" data-stairs-up>${WandUnits.screenLength(up)} hochschieben</button></div></div>`;
  // Above a sloped ceiling (wall-shape.js): red, which corner and how far, one button. One that hangs already is only said: the button would move it in the plan, and the sheets would give it a second hole (GSW-1).
  const out = window.WandShape ? WandShape.over(f, WandMounting.asMeasured(state).wall) : { cm: 0 };      // the ceiling that keeps the holes back (WandShape.insteadOfHoles)
  const slope = !out.cm ? '' : WandExport.hangs(f, state) ? `<div class="nail-box" role="status"><p>${escHtml(WandChecks.hungSlopeText(f, out))}</p></div>` : `<div class="nail-box is-open hc-stairs-low hc-slope-out" role="alert"><h2>Ragt über die Schräge</h2>
    <p>${WandShape.overText(f, out)} So kann das Bild nicht hängen.</p>
    <div class="hc-size-acts"><button type="button" class="btn btn-primary" data-slope-under>Unter die Schräge schieben</button></div></div>`;
  const st = document.getElementById('hc-stairs');
  if (st && st._html !== slope + stairs) st.innerHTML = st._html = slope + stairs;
  if (window.WandNail && WandNail.update) WandNail.update(f);
  if (window.WandBack && WandBack.update) WandBack.update(f);
  // Another picture whose size is only assumed: that question in front. An open nail question marks its tile (home-blatt.js).
  if (other && document.querySelector('#hc-size .nail-box') && !(window.WandBack && WandBack.want)) { WandCard.showTab('rahmen'); WandCard.sub.rahmen = 'groesse'; }
  for (const tab of Object.keys(WandCard.SUBS)) WandCard.showSub(tab);
  if (window.WandBild && WandBild.draw) WandBild.draw(f);
  WandCard._page();
  WandCard.figures();
};

(function initCard() {
  if (!window.WandHome || !WandHome.on()) return;
  const editor = document.getElementById('frame-editor'), single = document.getElementById('fe-single-content');
  const card = document.createElement('div');
  card.id = 'home-card'; card.hidden = true;
  let seen = null;
  try { seen = localStorage.getItem(WandCard.SEEN_KEY); } catch { /* private mode */ }
  // − and + stand beside every figure: one tap, one whole centimetre (home-full.js WandFull.step).
  const step = (id, d, dir) => `<button type="button" class="hc-pm" data-step="${dir}" data-for="${id}" aria-label="${d.label}: ${dir > 0 ? 'mehr' : 'weniger'}">${dir > 0 ? '+' : '−'}</button>`;
  const subs = tab => `<div class="hc-subs" role="group" aria-label="Thema">${WandCard.SUBS[tab].map(([id, t]) => `<button type="button" data-sub="${id}" data-sub-of="${tab}">${t}</button>`).join('')}</div>`;
  const fields = ids => `<div class="hc-figures">${ids.map(id => [id, WandCard.FIELDS[id]]).map(([id, d]) =>
    `<div class="hc-step">${step(id, d, -1)}<label><span>${d.say || d.label}</span><span class="hc-value"><input type="number" step="0.1" id="${id}"><span data-unit></span></span></label>${step(id, d, 1)}</div>`).join('')}</div>`;
  const sec = (id, title, inner, all = '') => `<section class="hc-sec" data-sec="${id}"><h2><span>${title}</span>${all}</h2>${inner}</section>`;
  // F1 (wireframes 5, 6, 9): a head that stays (name, size, Fertig); what is wrong shows on every page.
  card.innerHTML = `<div class="hc-head"><div class="hc-title"><input type="text" id="hc-name" aria-label="Name des Bildes" maxlength="80"><button type="button" class="home-link hc-done" data-home="start">Fertig</button></div>
      <div id="hc-sub"></div></div>
    <div id="hc-stairs"></div>
    <div id="hc-notes"></div>
    <div class="hc-body">
    <div class="hc-pane" id="hc-pane-bild" role="group" aria-label="Bild tauschen">
      ${subs('bild')}
      <div class="hc-stage"><img id="hc-img" alt=""></div>
      ${sec('museum', 'Museum', `<div class="hc-strip" id="hc-museum"><button type="button" class="hc-pic is-all" id="hc-swap" aria-label="Alle Museumsbilder nach Themen">${WandIcons.svg('motif', 22)}<span>Alle</span></button></div>`)}
      ${sec('fotos', 'Deine Fotos', `<div class="hc-tiles is-2" id="hc-photos"><button type="button" class="hc-tile" id="hc-own">${WandIcons.svg('photo', 22)}<span>Eigenes Foto</span>${WandPlan.isFree() ? `<i class="hc-lock" role="img" aria-label="Mit dem Pass">${WandIcons.svg('lock', 13)}</i>` : ''}</button><button type="button" class="hc-tile" id="hc-pool" hidden>${WandIcons.svg('pool', 22)}<span>Aus deinen Bildern</span></button><button type="button" class="hc-tile" id="hc-crop" hidden>${WandIcons.svg('zoom-in', 22)}<span>Ausschnitt</span></button><button type="button" class="hc-tile" id="hc-out" hidden>${WandIcons.svg('niche', 22)}<span>Herausnehmen</span></button></div>`)}
    </div>
    <div class="hc-pane" id="hc-pane-rahmen" role="group" aria-label="Rahmen">
      ${subs('rahmen')}
      <div id="hc-look"></div>
      ${sec('groesse', 'Grösse', `<div class="hc-grid">${fields(['hc-width', 'hc-height']).replace('hc-figures', 'hc-figures is-pair')}<div id="hc-size"></div><div class="hc-field hc-formats" role="group" aria-label="Übliche Grössen des Bildes"><span>Bild</span><div class="hc-tiles is-4" id="hc-formats"></div></div></div>`)}
      ${sec('form', 'Art', `<div class="hc-grid"><div class="hc-tiles is-3" id="hc-kind" role="group" aria-label="Art">${WandKind.ALL.map(k => _hcTile(`kind-${k}`, `data-kind="${k}"`, false, `<i class="hc-kind-${k}" aria-hidden="true"></i><span>${WandKind.WORD[k]}</span>`)).join('')}</div><div class="hc-tiles is-3" role="group" aria-label="Ecken und Richtung">${[[false, 'Eckig', ''], [true, 'Rund', ' is-round']].map(([v, t, c]) => `<button type="button" class="hc-tile" data-look="round" data-value="${v}" aria-pressed="false"><i class="hc-shape${c}" aria-hidden="true"></i><span>${t}</span></button>`).join('')}<button type="button" class="hc-tile" id="hc-turn"><i class="hc-shape" aria-hidden="true"></i><span>Drehen</span></button></div><p class="hc-look-sum"></p></div>`, WandCard._forAll('id="hc-all-form"', 'round', 'diese Form'))}
      <section class="hc-sec" id="hc-own-page" hidden></section>
    </div>
    <div class="hc-pane" id="hc-pane-haengen" role="group" aria-label="Rückseite">
      ${subs('haengen').replace('</div>', `<button type="button" class="hc-forall hb-others" data-back="others" aria-label="Für andere übernehmen">${WandIcons.svg('copy', 20)}<span>Für andere</span></button></div>`)}
      <section class="hc-sec" data-sec="haken"><h2><span>Aufhänger</span></h2>
        <div id="hc-hang"></div>
        <div class="hc-ledge" id="hc-ledge" hidden><span></span><button type="button" class="btn btn-secondary" id="hc-stand">Auf die Leiste stellen</button></div></section>
      ${sec('tiefe', 'Tiefe', '<div id="hc-depth"></div>')}
    </div>
    <div class="hc-pane" id="hc-pane-lage" role="group" aria-label="Lage">
      ${subs('lage')}
      ${sec('abstand', 'Abstände', fields(WandCard.SIDES).replace('hc-figures', 'hc-figures is-pair'))}
      ${sec('mitte', 'Mitte', `${fields(['hc-centre'])}<div class="hc-eye"><label><span>Augenhöhe</span><span class="hc-value"><input id="hc-eye-cm" aria-label="Augenhöhe ab Boden, für alle Wände"><span data-unit></span></span></label><button type="button" class="btn btn-secondary" id="hc-eye" aria-description="Die Mitte des Bildes kommt auf Augenhöhe">Auf Augenhöhe</button></div>`)}
      ${sec('ausrichten', 'Ausrichten', `<div class="hc-places"><button type="button" class="btn btn-secondary" id="hc-middle">Auf Wandmitte</button><div id="hc-across" hidden></div></div>
      <div id="hc-gaps"></div>
      ${seen ? '' : `<p id="hc-hint">Abstand messen: <kbd>${window._isMac ? '⌥' : 'Alt'}</kbd> halten und auf ein anderes Bild zeigen.</p>`}`)}
      ${sec('linien', 'Linien', '<div id="hc-lines"></div>')}
      ${sec('fest', 'Fest', '<ul class="hc-ties" id="hc-ties"></ul>')}
    </div>
    <button type="button" id="hc-exact" aria-expanded="false" aria-controls="fe-single-content" aria-description="Rahmentyp, Format, Aufhängung, Gewicht">${WandIcons.svg('settings', 20)}<span>Details</span></button>
    </div>
`;
  editor.insertBefore(card, single);
  // Moved, not copied: warnings and fixed distances keep their own code.
  document.getElementById('hc-notes').append(document.getElementById('fe-warnings'));
  document.getElementById('fe-warnings').setAttribute('role', 'status');      // the message on the wall leaves out what stands here (_notTwice in app.js)
  document.getElementById('hc-gaps').append(document.getElementById('fe-distance-rules-section'));

  const on = (id, type, fn) => document.getElementById(id).addEventListener(type, fn);
  // A refused figure in "Lage" goes back at once, so its message is over with the next figure, in whatever field: one at a time, also with every topic open.
  const noWrong = but => { for (const i of document.querySelectorAll('#hc-pane-lage [aria-invalid]')) if (i !== but) WandHome.fieldError(i, null, '.hc-figures'); };
  // On a phone it stands where the other two fields are: they are back as soon as the field is left (KB-7). Left by the same tap that refused it, it stays to be read until the next one.
  let refused = 0;
  const covers = () => [...document.querySelectorAll('#hc-pane-lage .hc-figures:has([aria-invalid]) > *')].some(q => !q.checkVisibility());
  document.getElementById('hc-pane-lage').addEventListener('focusout', e => { if (e.target.matches('[aria-invalid]') && performance.now() - refused > 50 && covers()) noWrong(null); });
  document.addEventListener('click', e => { if (performance.now() - refused > 400 && !(e.target.closest && e.target.closest('[aria-invalid]')) && covers()) noWrong(null); });
  for (const id of Object.keys(WandCard.FIELDS)) on(id, 'change', e => {
    const f = WandCard.frame();
    if (!f) return;
    const before = WandCard.FIELDS[id].get(f), cm = WandUnits.getInputValueOr(e.target, before);
    const size = id === 'hc-width' ? 'Breite' : id === 'hc-height' ? 'Höhe' : null;
    const [lo, hi] = WandCard.range(id, f), off = !size && cm !== before && !(cm >= lo - WandCard.EDGE && cm <= hi + WandCard.EDGE), L = WandUnits.screenLength;
    const why = !size && Number.isNaN(cm) ? WandUnits.unreadText()           // no figure at all: that is said, not a limit (VA-6). Width and height say from where to where, as before
      : size && !(cm >= 1 && cm <= 500) ? `Die ${size} muss zwischen ${WandUnits.formatLength(1, 0)} und ${WandUnits.formatLength(500, 0)} liegen.`
      : size && cm !== before && !WandCard.roomFor(f, id, cm) ? 'So bleibt kein Platz für das Bild: Leiste und Passepartout sind zusammen breiter. Wähle ein grösseres Mass oder zuerst eine schmalere Leiste.'
      : off && id === 'hc-left' ? `Links müssen es zwischen ${L(lo)} und ${L(hi)} sein, sonst hängt das Bild neben der Wand.`
      : off && id === 'hc-right' ? `Rechts müssen es zwischen ${L(lo)} und ${L(hi)} sein, sonst hängt das Bild neben der Wand.`
      : off && id === 'hc-top' && WandZones.sides(f, state.wall).slope ? `Bis zur Schräge müssen es zwischen ${L(lo)} und ${L(hi)} sein, sonst hängt das Bild nicht mehr ganz an der Wand.`
      : off && id === 'hc-top' ? `Bis zur Decke müssen es zwischen ${L(lo)} und ${L(hi)} sein, sonst hängt das Bild nicht mehr ganz an der Wand.`
      : off && id === 'hc-bottom' ? `Bis zum Boden müssen es zwischen ${L(lo)} und ${L(hi)} sein, sonst hängt das Bild nicht mehr ganz an der Wand.`
      : off ? `Die Bildmitte muss zwischen ${L(lo)} und ${L(hi)} ab Boden liegen, sonst hängt das Bild nicht mehr ganz an der Wand.` : null;
    noWrong(e.target);
    WandHome.fieldError(e.target, why, '.hc-figures');
    if (why) refused = performance.now();
    if (why && window.WandFull && (WandFull.sideways() || e.target.closest('.bi'))) {                       // the figures stand under each other: right under its own row, and in sight (VA-2). Upright it takes the place of the other row (theme-home.css)
      const p = document.getElementById('field-error'), row = [...e.target.closest('.hc-figures').children].filter(q => q.contains(e.target) || q.offsetTop === e.target.closest('.hc-figures > *').offsetTop);
      row[row.length - 1].after(p); p.scrollIntoView({ block: 'nearest' });
    }
    e.target._wandShown = null;                          // complete: written out again, also after Enter
    if (cm === before || !WandCard.setFigure(id, cm)) WandUnits.setInputValue(e.target, WandCard.FIELDS[id].get(f));
  });
  on('hc-name', 'change', e => {
    const f = WandCard.frame(), v = e.target.value.trim();
    if (!f) return;
    if (v === f.name || (!v && WandChecks.autoName(f.name))) { e.target.value = v; return; }
    f.name = v || `Bild ${state.frames.indexOf(f) + 1}`; saveToHistory(); refreshUI();
  });
  on('fe-warnings', 'click', e => { if (e.target.closest('[data-ask-width]')) WandReady.ask(); });      // something is in the way only on the wall as it was measured (RS-1)
  on('hc-stairs', 'click', e => {
    if (e.target.closest('[data-slope-under]')) { const f = WandCard.frame(); if (f) WandShape.tuck(f); return; }
    if (!e.target.closest('[data-stairs-up]')) return;
    const f = WandCard.frame(); if (!f) return;
    moveFrameToStaircaseSafetyLine(f); f.y = Math.floor(f.y);                     // whole cm, a little higher rather than lower
    applyAndCommit([f.id]); saveToHistory(); refreshUI();
  });
  on('hc-size', 'click', e => {
    const b = e.target.closest('[data-size]'); if (!b) return;
    WandHang.confirm(b.dataset.size === 'all' ? WandHang.open() : [WandCard.frame()]);
    if (document.querySelector('#hc-nail .nail-box.is-open')) { if (window.WandBild && WandBild.on && WandBild.on()) WandBild.toBack(); else WandCard.showTab('haengen'); }      // the next question: the nail
  });
  on('hc-swap', 'click', () => WandMotifs.open());
  // Job 4: an empty frame takes a picture of "Deine Bilder"; the tap there fills it (home-ui.js WandHome.fill).
  on('hc-pool', 'click', () => WandCard.fromPool());
  on('hc-out', 'click', () => { const kept = document.activeElement === document.getElementById('hc-out'); document.getElementById('fe-image-remove').click(); if (kept) document.getElementById('hc-own').focus({ preventScroll: true }); });
  on('hc-crop', 'click', () => WandCrop.open());
  card.addEventListener('click', e => {
    const b = e.target.closest('[data-step]'), s = e.target.closest('[data-sub]');
    if (b) { noWrong(); WandHome.fieldError(document.getElementById(b.dataset.for), null, '.hc-figures'); WandFull.step(b.dataset.for, Number(b.dataset.step)); }
    if (s) { WandCard.showSub(s.dataset.subOf, s.dataset.sub); WandCard._fold(); }
    const own = e.target.closest('[data-own]'), dir = e.target.closest('[data-own-step]'), all = e.target.closest('[data-all]'), format = e.target.closest('[data-format]'), look = e.target.closest('[data-look]'), colour = e.target.closest('[data-color]'), paper = e.target.closest('[data-mat-color]'), motif = e.target.closest('[data-hc-motif]');
    if (own) { WandCard.openOwn(own.dataset.own); document.querySelector('#hc-own-page .hc-back')?.focus(); }
    if (e.target.closest('[data-own-back]')) WandCard.closeOwn(true);
    if (dir) WandCard.stepOwn(Number(dir.dataset.ownStep));
    const kind = e.target.closest('button[data-kind]');                    // the card itself carries data-kind too
    if (kind) { WandKind.change(WandCard.frame(), kind.dataset.kind); return; }
    if (format) WandCard.setFormat(...format.dataset.format.split('x').map(Number));
    if (look) WandCard.setLook(look.dataset.look, look.dataset.look === 'round' ? look.dataset.value === 'true' : Number(look.dataset.value));
    if (colour) WandCard.setColor(colour.dataset.color);
    if (paper) WandCard.setMatColor(paper.dataset.matColor);
    if (all) WandCard.forAll(all.dataset.all);
    if (motif) { const f = WandCard.frame(); if (f && motif.getAttribute('aria-pressed') !== 'true') { document.getElementById('hc-museum')._tap = motif.dataset.hcMotif; _moRun(() => WandMotifs.add(motif.dataset.hcMotif, f.id)); } }
  });
  card.addEventListener('keydown', e => { if (e.key === 'Escape' && WandCard._own) { e.stopPropagation(); WandCard.closeOwn(true, true); } });      // one step back, the picture stays chosen
  on('hc-ties', 'click', e => { const b = e.target.closest('[data-tie]'); if (b) WandCard._loosen(b.dataset.tie, b.dataset.tieId); });
  on('hc-eye', 'click', () => { const f = WandCard.frame(); if (f && !f.locked) placeFramesOnCentreLine([f]); });
  on('hc-eye-cm', 'change', e => { if (!WandUnits.sayUnread(e.target)) setCentreLine(e.target.value); WandUnits.setInputValue(e.target, WandCentreLine.get(state)); });
  on('hc-lines', 'click', e => { const b = e.target.closest('[data-line]'); if (b) WandCard._line(b.dataset.line, b.dataset.lineId); });
  on('hc-lines', 'change', e => { if (e.target.id === 'hc-rim-cm') WandCard._rim(e.target); });
  on('hc-middle', 'click', () => { const f = WandCard.frame(); if (f && !f.locked) centerFrameOnWallOnce(f.id); });      // P1: also in the card, not only in the toolbar
  on('hc-across', 'click', e => { const b = e.target.closest('[data-across]'); if (b) WandCard.across(b.dataset.across); });
  on('hc-turn', 'click', () => {                                            // the same picture turned: width and height change places
    const f = WandCard.frame(); if (!f || f.locked) return;
    const back = _noteFrames(), cx = f.x + f.width / 2, cy = f.y + f.height / 2;
    [f.width, f.height] = [f.height, f.width];
    f.orientation = f.width > f.height ? 'landscape' : 'portrait';
    const again = WandHardware.turned(f, f.height);                         // job 21: the hanger was measured from another edge
    f.x = cx - f.width / 2; f.y = cy - f.height / 2;
    const went = _fitOnWall(f, back.at.get(f.id));
    applyAndCommit([f.id]);
    if (_refusedSize(f, back)) return;
    saveToHistory(); refreshUI(); _flyBack(back.at);
    const held = applyAndCommit.said, said = [_sizeText(f, went), again && WandHardware.TURNED, held && held.text, WandChecks.saidAt(state, [f.id])].filter(Boolean).join(' ');      // turned onto its neighbour or close to the sofa
    if (said) sayHeld({ rules: [], ...held, text: said });
  });
  on('hc-own', 'click', () => { if (WandPlan.allow('images')) document.getElementById('fe-image-file').click(); });
  on('hc-stand', 'click', () => placeFramesOnLedge([WandCard.frame()]));
  on('hc-own-page', 'input', e => { if (e.target.matches('[data-look-own]')) e.target._typing = true; });
  on('hc-own-page', 'change', e => {
    const i = e.target.closest('[data-look-own]'), f = getFrame(WandCard._ownFor); if (!i || !f) return;      // typed for the picture it was opened on, also when another one (or none) was chosen since
    if (!WandUnits.unread(i) && (i.value.trim() === '' || i.value === i.defaultValue)) { i.value = i.defaultValue; i._typing = false; return; }      // emptied, or as it is: the value in force
    const part = i.dataset.lookOwn, cm = WandUnits.getInputValueOr(i, NaN);
    i._typing = false;
    const ok = WandCard.setLook(part, cm, false, f);
    if (i.isConnected) i.value = i.defaultValue;      // not redrawn (refused, locked, too small, same value): the value in force again, or empty
    if (!ok) showRuleToast(part === 'bar' ? 'Eine Leiste ist 0,5 bis 20 cm breit.' : 'Ein Passepartout ist 0 bis 30 cm breit.');
  });
  on('hc-exact', 'click', () => {
    WandCard._exact = !WandCard._exact;
    WandCard.update();
    if (WandCard._exact) document.getElementById('hc-exact').scrollIntoView({ block: 'start' });
  });
  WandCard.showTab(WandCard.tab);
  for (const tab of Object.keys(WandCard.SUBS)) WandCard.showSub(tab);
  WandCard.update();
  if (state.frames.length) render();                       // a saved project was drawn before this file was there, without its frame colours
})();
