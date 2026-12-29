// ============================================================
// WANDKOMPOSITION — A chosen picture hangs at once (Zuhause, Gratis)
// ============================================================
// Only on pages with <html data-app="home">; elsewhere a picture goes into
// the pool and waits for a frame. Reasons: docs/DECISIONS.md.
//
// Own photos and museum works first fill the empty frames, each the one
// that crops it least. The rest hang as a row: longer side 60 cm, 6 cm
// apart, above the biggest piece of furniture (on a picture ledge: standing
// on it), else on the centre line. A row never covers a picture, furniture,
// a window or a door, and never leaves the wall: it moves to the nearest
// free place, or becomes shorter. What finds no place stays in "Deine
// Bilder" and can be hung from there. Everything is one undo step.
// ============================================================

window.WandHang = window.WandHang || {};

WandHang.LONG_CM = 60;
WandHang.GAP_CM = 6;
WandHang.on = () => document.documentElement.dataset.app === 'home';

/** Size on the wall: the picture's own proportions. */
WandHang.sizeOf = function (asset) {
  const r = asset.widthPx > 0 && asset.heightPx > 0 ? asset.widthPx / asset.heightPx : (asset.aspectRatio > 0 ? asset.aspectRatio : 1);
  const L = WandHang.LONG_CM, cm = v => Math.max(8, Math.round(v * 10) / 10);
  return r >= 1 ? { width: L, height: cm(L / r) } : { width: cm(L * r), height: L };
};

// ---- Sizes nobody confirmed --------------------------------

/**
 * True while a picture still has the size it was hung with (another moulding or passepartout takes that size along). The frame remembers that size, so ANY change
 * (card, inspector, frame type, undo) ends it; projects from before have no such note and never ask.
 */
WandHang.assumed = f => !!(f && f.assumedSize) && Math.abs(f.width - f.assumedSize.width) < 0.01 && Math.abs(f.height - f.assumedSize.height) < 0.01;
WandHang.open = s => (s || state).frames.filter(WandHang.assumed);

/** "Ja, stimmt": the size is right, for these pictures. One undo step. */
WandHang.confirm = function (frames) {
  for (const f of frames) delete f.assumedSize;
  saveToHistory();
  refreshUI();
};

/**
 * One longer side for all pictures whose size is still assumed, each in its own proportions. They grow as a
 * group, from the bottom edge over furniture, else from the middle, so that no two of them meet.
 * @returns {string|null} why not, or null when done (one undo step)
 */
WandHang.sizeAll = function (cm) {
  const F = WandHang.open(), all = F.filter(f => !f.locked);
  if (!(cm >= 5 && cm <= 300)) return `Die längere Seite muss zwischen ${WandUnits.formatLength(5, 0)} und ${WandUnits.formatLength(300, 0)} liegen.`;
  if (!all.length) return 'Diese Bilder sind gesperrt.';
  const k = cm / Math.max(...all.map(f => Math.max(f.width, f.height)));
  const L = Math.min(...all.map(f => f.x)), R = Math.max(...all.map(f => f.x + f.width)), T = Math.min(...all.map(f => f.y)), B = Math.max(...all.map(f => f.y + f.height));
  const over = WandHang.over(), x0 = (L + R) / 2, y0 = over && B <= over.y + 0.01 ? B : (T + B) / 2, cm2 = v => Math.round(v * 100) / 100;
  const next = all.map(f => ({ x: cm2(x0 + (f.x - x0) * k), y: cm2(y0 + (f.y - y0) * k), width: cm2(f.width * k), height: cm2(f.height * k) }));
  const others = [...state.frames.filter(f => !all.includes(f)), ...WandZones.list(state).filter(z => WandZones.kindOf(z).blocks === 'frame')];
  if (next.some(n => n.x < 0 || n.y < 0 || n.x + n.width > state.wall.width || n.y + n.height > state.wall.height || others.some(o => _hgHits(n, o)))) return `Mit ${WandUnits.formatLength(cm, 0)} haben sie zusammen keinen Platz. Ändere sie einzeln.`;
  const back = _noteFrames(), put = some => some.forEach(f => { const i = all.indexOf(f), drop = f.mountOffset / f.height; Object.assign(f, next[i]); if (!(f.hardware && f.hardware.measured)) f.mountOffset = Math.min(10, Math.round(drop * f.height)); delete f.assumedSize; });
  put.keeps = 'place';                                     // the group grows from its middle: each hangs where that puts it
  // Whoever would push a locked picture, or somebody over the edge of the wall or onto a window, keeps its size; not when another one would grow over it, the group belongs together.
  const left = _putSizes(all, put), kept = all.filter(f => !left.includes(f));
  if (!kept.length || kept.some(f => left.some(q => _hgHits(f, q)))) { back.quiet(); return `Mit ${WandUnits.formatLength(cm, 0)} ${_whyLeft(left, true)}. Ändere die Bilder einzeln.`; }
  applyAndCommit(kept.map(f => f.id));
  const said = applyAndCommit.said;
  saveToHistory();
  refreshUI();
  _flyBack(back.at);
  if (left.length) sayHeld({ rules: [], ...said, text: _andOver([_stayAsTheyAre(left), said && said.text].filter(Boolean).join(' ')) });
  return null;
};

/** The furniture pictures go over: the biggest piece, not a TV. */
WandHang.over = () => WandZones.list(state).filter(z => z.kind === 'furniture' && !(z.furniture && z.furniture.model === 'tv')).sort((a, b) => b.width - a.width)[0] || null;

/** Where no picture may go (cm): pictures with the gap around them, furniture, windows, doors, switches. */
function _hgTaken() {
  const g = WandHang.GAP_CM;
  return [...state.frames.map(f => ({ x: f.x - g, y: f.y - g, width: f.width + 2 * g, height: f.height + 2 * g })),
    ...WandZones.list(state).filter(z => WandZones.kindOf(z).blocks === 'frame' || WandZones.kindOf(z).reach).map(WandZones.expanded)];
}
const _hgHits = (a, b) => a.x < b.x + b.width - 1e-6 && b.x < a.x + a.width - 1e-6 && a.y < b.y + b.height - 1e-6 && b.y < a.y + a.height - 1e-6;

/** Top left corner for a block of w × h: the free place nearest to where it belongs, or null. */
WandHang.spot = function (w, h) {
  const W = state.wall.width, H = state.wall.height, m = 5, zone = WandHang.over(), taken = _hgTaken();
  if (w + 2 * m > W || h + 2 * m > H) return null;
  const x0 = zone ? zone.x + zone.width / 2 - w / 2 : (W - w) / 2;
  const y0 = zone ? zone.y - WandTemplates.RULES.aboveFurnitureCm - h : H - WandCentreLine.get(state) - h / 2;
  // The nearest free place touches something: an edge of the wall, of a picture or of a zone.
  const xs = [x0, m, W - m - w, ...taken.flatMap(t => [t.x + t.width, t.x - w])];
  const ys = [y0, m, H - m - h, ...taken.flatMap(t => [t.y + t.height, t.y - h]), ...state.frames.map(f => f.y + f.height / 2 - h / 2)];
  const stairs = typeof isStaircaseWall === 'function' && isStaircaseWall();
  // Under a slope the nearest place may touch nothing else: every few cm, as high as the slope lets it (SG-5).
  const slope = !!window.WandShape && !!WandShape.slope(state.wall), roof = slope ? WandShape.both() : null, under = x => Math.ceil(WandShape.needY({ x, y: 0, width: w, height: h }, roof) * 10) / 10;
  if (slope) for (let x = m; x <= roof.width - m - w; x += 5) xs.push(x);
  let best = null;
  for (const x of xs) for (const y of slope ? [...ys, under(x)] : ys) {
    if (slope && (x + w > roof.width - m + 1e-6 || y < under(x) - 1e-6)) continue;
    if (x < m - 1e-6 || y < m - 1e-6 || x + w > W - m + 1e-6 || y + h > H - m + 1e-6) continue;
    const d = Math.hypot(x - x0, y - y0);
    if (best && d >= best.d - 1e-6) continue;
    const box = { x, y, width: w, height: h };
    if (taken.some(t => _hgHits(box, t)) || (stairs && getFrameStaircaseViolation({ name: '', ...box }))) continue;
    best = { x, y, d };
  }
  return best && { x: best.x, y: best.y };
};

function _hgFrame(asset, size, x, y) {
  const m = asset.motifId && window.WandMotifs ? WandMotifs.find(asset.motifId) : null, cm = v => Math.round(v * 100) / 100;
  const f = createFrame({ name: m ? m.title : `Bild ${state.frames.length + 1}`, x: cm(x), y: cm(y), ...size,
    orientation: size.width > size.height ? 'landscape' : 'portrait', shape: size.width === size.height ? 'square' : 'rectangle',
    mountOffset: Math.min(10, Math.round(size.height / 4)) });
  if (WandHome._as !== 'frame') WandKind.dress(f, WandHome._as);      // chosen in "Deine Bilder": as a poster, on canvas (kind.js)
  f.assumedSize = { ...size };                            // nobody measured it yet: WandHang.assumed
  state.frames.push(f);
  WandImagePool.applyAssetToFrame(asset.id, f.id, { commitHistory: false, silent: true });
  return f;
}

/** Rows of the pictures, as many in one as find a place together. @returns {object[]} the new frames */
function _hgRows(assets) {
  const made = [];
  const ledge = WandHang.over();
  if (ledge && window.WandLedge && WandLedge.is(ledge)) {
    for (const a of assets.splice(0)) {
      const f = _hgFrame(a, WandHang.sizeOf(a), ledge.x, Math.max(0, ledge.y - WandHang.sizeOf(a).height));
      if (WandLedge.place([f]).placed.length) made.push(f);
      else { state.frames.pop(); assets.push(a); }
    }
    return made;
  }
  let n = assets.length;
  while (assets.length && n) {
    const row = assets.slice(0, n).map(a => ({ a, s: WandHang.sizeOf(a) }));
    const w = row.reduce((t, r) => t + r.s.width, (row.length - 1) * WandHang.GAP_CM), h = Math.max(...row.map(r => r.s.height)), at = WandHang.spot(w, h);
    if (!at) { n--; continue; }
    let x = at.x;
    for (const { a, s } of row) { made.push(_hgFrame(a, s, x, at.y + (h - s.height) / 2)); x += s.width + WandHang.GAP_CM; }
    assets.splice(0, n);
    n = assets.length;
  }
  return made;
}

/**
 * Hang pictures of the pool. One undo step, one message with "Rückgängig".
 * @param {object[]} assets
 * @param {{at?:{x:number,y:number}, failed?:string}} [opts] at: the middle of the (one) picture on the wall, in cm;
 *   failed: what to add about files chosen along with them that could not be read or stored (handleImageFiles)
 * @returns {{hung:number, left:number}}
 */
WandHang.hang = function (assets, opts = {}) {
  const todo = assets.filter(Boolean), total = todo.length;
  if (!total) return { hung: 0, left: 0 };
  let filled = 0;
  if (!opts.at) {
    const empty = WandMotifs.emptyFrames();
    for (const a of todo.slice()) {
      if (!empty.length) break;
      const s = WandHang.sizeOf(a), loss = f => Math.abs(Math.log((f.width / f.height) / (s.width / s.height)));
      const f = empty.reduce((p, q) => (loss(q) < loss(p) - 1e-9 ? q : p));
      empty.splice(empty.indexOf(f), 1);
      todo.splice(todo.indexOf(a), 1);
      WandImagePool.applyAssetToFrame(a.id, f.id, { commitHistory: false, silent: true });
      filled++;
    }
  }
  const limit = WandPlan.isFree() ? Math.max(0, WandPlan.FREE.frames - state.frames.length) : Infinity, over = todo.splice(limit);
  let made;
  if (opts.at && todo.length) {
    const a = todo.shift(), s = WandHang.sizeOf(a), in_ = (v, size, all) => Math.min(Math.max(v - size / 2, 0), Math.max(0, all - size));
    made = [_hgFrame(a, s, in_(opts.at.x, s.width, state.wall.width), in_(opts.at.y, s.height, state.wall.height))];
  } else made = _hgRows(todo);
  const hung = filled + made.length, left = todo.length + over.length;
  if (hung) {
    if (window.setEditMode && getEditMode() === 'zones') setEditMode('frames');
    applyAndCommit(made.map(f => f.id));
  }
  saveToHistory();                                       // also when nothing found a place: the pool has new pictures
  refreshUI();
  WandImagePool.renderStrip();
  const wait = left === 1 ? 'Ein Bild hat keinen Platz mehr und wartet in deinen Bildern.' : `${left} Bilder haben keinen Platz mehr und warten in deinen Bildern.`;
  // Let go by hand on another picture or close to the sofa: it stays there, and that is said (as after a drag, settleDrop).
  const near = opts.at ? [WandChecks.saidAt(state, made.map(f => f.id)), _tooHigh(made)].filter(Boolean).join(' ') : '';
  const failed = (near && ` ${near}`) + (opts.failed || '');
  if (!hung) WandImagePool._toast((over.length ? 'Gratis hat eine Wand Platz für 9 Bilder.' : wait) + failed);
  else {
    const short = matchMedia('(max-width: 760px)').matches;
    WandImagePool.showUndoToast((left ? `${hung === 1 ? 'Ein Bild ist an der Wand' : `${hung} Bilder sind an der Wand`}. ${wait}`
      : hung === 1 ? (short || failed ? 'Dein Bild ist an der Wand.' : 'Dein Bild ist an der Wand. Zieh es, wohin du willst.') : (short || failed ? `${hung} Bilder sind an der Wand.` : `${hung} Bilder sind an der Wand. Zieh sie, wohin du willst.`)) + failed, () => undo(), failed ? 12000 : 9000);
  }
  return { hung, left };
};

/** From the pool: one picture, or explain the limit of Gratis. */
WandHang.one = function (assetId, opts) {
  const a = WandImagePool.getAsset(assetId);
  if (!a || (!(opts && opts.at ? 0 : WandMotifs.emptyFrames().length) && !WandPlan.allowFrames(1))) return null;
  return WandHang.hang([a], opts);
};
